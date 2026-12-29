import JSZip from "jszip";
import { loadImageElement } from "./canvasComposer";

export interface RawImageEntry {
  path: string;
  name: string;
}

export interface GroupedImageSet<T extends RawImageEntry = RawImageEntry> {
  label: string;
  items: T[];
}

export interface ExtractedImageItem extends RawImageEntry {
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
}

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp)$/i;
const ZIP_EXT_REGEX = /\.zip$/i;

const MAIN_SHOT_HINT_REGEX =
  /(tampak[\s_-]*depan|kotak[\s_-]*terbuka|utama|main|front|depan|cover|hero)/i;
const GALLERY_SHOT_HINT_REGEX =
  /(serong|kemasan|dalam[\s_-]*kemasan|detail|samping|belakang|back|side|angle|box|packaging)/i;

export function isZipFile(file: Pick<File, "name" | "type">): boolean {
  return (
    ZIP_EXT_REGEX.test(file.name) ||
    file.type === "application/zip" ||
    file.type === "application/x-zip-compressed" ||
    file.type === "multipart/x-zip"
  );
}

export function isSupportedImagePath(rawPath: string): boolean {
  const normalized = rawPath.replace(/\\/g, "/").trim();
  if (!normalized || normalized.endsWith("/")) return false;
  const segments = normalized.split("/").filter(Boolean);
  if (segments.length === 0) return false;

  for (const seg of segments) {
    if (
      seg === "__MACOSX" ||
      seg.startsWith(".") ||
      seg.toLowerCase() === "thumbs.db" ||
      seg.toLowerCase() === "desktop.ini"
    ) {
      return false;
    }
  }

  const fileName = segments[segments.length - 1];
  return IMAGE_EXT_REGEX.test(fileName);
}

export function getMimeTypeFromFilename(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

function normalizePath(rawPath: string): string {
  return rawPath
    .replace(/\\/g, "/")
    .replace(/^(\.\/)+/, "")
    .replace(/^\/+/, "");
}

function stripCommonWrapperDirs(paths: string[]): string[] {
  let current = paths.map((p) => p.split("/").filter(Boolean));
  while (current.length > 0) {
    const allHaveDir = current.every((parts) => parts.length >= 2);
    if (!allHaveDir) break;
    const firstDir = current[0][0];
    if (!current.every((parts) => parts[0] === firstDir)) break;
    current = current.map((parts) => parts.slice(1));
  }
  return current.map((parts) => parts.join("/"));
}

function extractFilenamePrefix(filename: string): string | null {
  const stem = filename.replace(/\.[^.]+$/, "").trim();
  const dashParts = stem.split(/\s+-\s+/).map((p) => p.trim()).filter(Boolean);
  if (dashParts.length >= 2) {
    // Drop the last descriptor segment (e.g. "Detail Serong" / "Dalam Kemasan" / "Tampak Depan")
    return dashParts.slice(0, dashParts.length - 1).join(" - ");
  }
  return null;
}

function scoreMainCandidate(name: string): number {
  let score = 0;
  if (MAIN_SHOT_HINT_REGEX.test(name)) score += 10;
  if (GALLERY_SHOT_HINT_REGEX.test(name)) score -= 5;
  return score;
}

function sortSetItemsForSlots<T extends RawImageEntry>(items: T[]): T[] {
  const naturallySorted = [...items].sort((a, b) => naturalCompare(a.name, b.name));
  if (naturallySorted.length <= 1) return naturallySorted;

  let bestIndex = 0;
  let bestScore = scoreMainCandidate(naturallySorted[0].name);
  for (let i = 1; i < naturallySorted.length; i++) {
    const s = scoreMainCandidate(naturallySorted[i].name);
    if (s > bestScore) {
      bestScore = s;
      bestIndex = i;
    }
  }

  if (bestIndex === 0 || bestScore <= 0) return naturallySorted;
  const chosen = naturallySorted[bestIndex];
  return [chosen, ...naturallySorted.filter((_, i) => i !== bestIndex)];
}

function chunkIntoSets<T extends RawImageEntry>(
  items: T[],
  baseLabel: string
): GroupedImageSet<T>[] {
  const sorted = [...items].sort((a, b) => naturalCompare(a.name, b.name));
  if (sorted.length <= 3) {
    return [{ label: baseLabel, items: sortSetItemsForSlots(sorted) }];
  }

  const result: GroupedImageSet<T>[] = [];
  let part = 1;
  for (let i = 0; i < sorted.length; i += 3) {
    const slice = sorted.slice(i, i + 3);
    const label = baseLabel ? `${baseLabel} #${part}` : `Produk ${part}`;
    result.push({ label, items: sortSetItemsForSlots(slice) });
    part += 1;
  }
  return result;
}

/**
 * Pure grouping logic for multi-image or ZIP imports.
 * - Filters unsupported/system files (__MACOSX, dotfiles, non-images).
 * - Strips single top-level wrapper folder(s) inside ZIPs.
 * - Groups by subdirectory when multiple product folders exist.
 * - For flat lists of >3 images, groups by structured " - " filename prefix when available,
 *   otherwise chunks sequentially into 3-photo product sets.
 * - Prioritizes main-shot filename hints (e.g. "Tampak Depan", "Utama") into Slot 1.
 */
export function groupImageEntriesIntoSets<T extends RawImageEntry>(
  entries: T[]
): GroupedImageSet<T>[] {
  const valid = entries.filter((entry) => isSupportedImagePath(entry.path || entry.name));
  if (valid.length === 0) return [];

  const normalizedPaths = valid.map((e) => normalizePath(e.path || e.name));
  const strippedPaths = stripCommonWrapperDirs(normalizedPaths);

  const enriched = valid.map((item, idx) => {
    const relPath = strippedPaths[idx];
    const parts = relPath.split("/").filter(Boolean);
    const dir = parts.length > 1 ? parts.slice(0, -1).join("/") : "";
    return { item, dir, relPath };
  });

  const uniqueDirs = Array.from(new Set(enriched.map((e) => e.dir))).sort(naturalCompare);

  // Case 1: Multiple distinct folders inside ZIP (e.g. 1 folder per product)
  if (uniqueDirs.length > 1) {
    const groups: GroupedImageSet<T>[] = [];
    for (const dir of uniqueDirs) {
      const folderItems = enriched
        .filter((e) => e.dir === dir)
        .map((e) => e.item);
      const cleanLabel = dir.split("/").pop() || "Produk";
      groups.push(...chunkIntoSets(folderItems, cleanLabel));
    }
    return groups;
  }

  // Case 2: Flat list of images (or all inside one folder)
  const flatItems = enriched.map((e) => e.item);
  if (flatItems.length <= 3) {
    const folderLabel = uniqueDirs[0]?.split("/").pop() || "Produk 1";
    return [{ label: folderLabel, items: sortSetItemsForSlots(flatItems) }];
  }

  // Try grouping flat multi-product files by structured " - " prefix
  const prefixMap = new Map<string, T[]>();
  let matchedPrefixCount = 0;
  for (const item of flatItems) {
    const prefix = extractFilenamePrefix(item.name);
    if (prefix) {
      matchedPrefixCount += 1;
      const list = prefixMap.get(prefix) ?? [];
      list.push(item);
      prefixMap.set(prefix, list);
    }
  }

  const distinctPrefixes = Array.from(prefixMap.keys()).sort(naturalCompare);
  const hasGroupedPrefixes =
    matchedPrefixCount === flatItems.length &&
    distinctPrefixes.length >= 2 &&
    distinctPrefixes.some((p) => (prefixMap.get(p)?.length ?? 0) >= 2);

  if (hasGroupedPrefixes) {
    const groups: GroupedImageSet<T>[] = [];
    for (const prefix of distinctPrefixes) {
      const list = prefixMap.get(prefix) ?? [];
      groups.push(...chunkIntoSets(list, prefix));
    }
    return groups;
  }

  // Default fallback: natural sort and chunk into sets of 3
  return chunkIntoSets(flatItems, "");
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Gagal membaca data gambar."));
    };
    reader.onerror = () => reject(new Error("Gagal membaca data gambar."));
    reader.readAsDataURL(blob);
  });
}

async function prepareImageItem(
  path: string,
  name: string,
  blob: Blob
): Promise<ExtractedImageItem> {
  const mimeType =
    blob.type && blob.type.startsWith("image/")
      ? blob.type
      : getMimeTypeFromFilename(name);
  const typedBlob = blob.type === mimeType ? blob : new Blob([blob], { type: mimeType });
  const dataUrl = await blobToDataUrl(typedBlob);
  const img = await loadImageElement(dataUrl);
  return {
    path,
    name,
    dataUrl,
    naturalWidth: img?.naturalWidth ?? 1000,
    naturalHeight: img?.naturalHeight ?? 1250,
  };
}

export interface ExtractUploadResult {
  groups: GroupedImageSet<ExtractedImageItem>[];
  totalImages: number;
  hasZipSource: boolean;
}

/**
 * Extracts images from any combination of raw image files and .ZIP archives,
 * grouping them cleanly into 1..N product sets (up to 3 photos per set).
 */
export async function extractImagesFromFiles(
  fileList: FileList | File[]
): Promise<ExtractUploadResult> {
  const files = Array.from(fileList);
  const zipFiles = files.filter(isZipFile);
  const imageFiles = files.filter(
    (f) => !isZipFile(f) && (f.type.startsWith("image/") || isSupportedImagePath(f.name))
  );

  const rawExtracted: ExtractedImageItem[] = [];

  for (const zipFile of zipFiles) {
    const zip = await JSZip.loadAsync(zipFile);
    const zipEntries: Array<{ path: string; name: string; entry: JSZip.JSZipObject }> = [];

    zip.forEach((relativePath, zipEntry) => {
      if (zipEntry.dir) return;
      if (!isSupportedImagePath(relativePath)) return;
      const parts = relativePath.replace(/\\/g, "/").split("/");
      const name = parts[parts.length - 1] || relativePath;
      zipEntries.push({ path: relativePath, name, entry: zipEntry });
    });

    zipEntries.sort((a, b) => naturalCompare(a.path, b.path));

    for (const item of zipEntries) {
      const blob = await item.entry.async("blob");
      const prepared = await prepareImageItem(item.path, item.name, blob);
      rawExtracted.push(prepared);
    }
  }

  for (const imgFile of imageFiles) {
    const webkitRel = (imgFile as File & { webkitRelativePath?: string }).webkitRelativePath;
    const relPath = webkitRel && webkitRel.length > 0 ? webkitRel : imgFile.name;
    const prepared = await prepareImageItem(relPath, imgFile.name, imgFile);
    rawExtracted.push(prepared);
  }

  const groups = groupImageEntriesIntoSets(rawExtracted);
  return {
    groups,
    totalImages: rawExtracted.length,
    hasZipSource: zipFiles.length > 0,
  };
}

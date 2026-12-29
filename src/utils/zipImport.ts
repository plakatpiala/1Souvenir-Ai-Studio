import JSZip from "jszip";
import { loadImageElement } from "./canvasComposer";
import {
  extractProductKeyFromFilename,
  normalizeFilenameStem,
} from "./filenameDetector";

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

const PRIMARY_FRONT_HINT_REGEX =
  /(tampak[\s_-]*depan|(?:set[\s_-]*)?tampak[\s_-]*atas|utama|main|front|\bdepan\b|cover|hero)/i;
const SECONDARY_OPEN_BOX_HINT_REGEX = /(kotak[\s_-]*terbuka)/i;
const GALLERY_SHOT_HINT_REGEX =
  /(serong|kemasan|dalam[\s_-]*kemasan|dalam[\s_-]*kotak|detail|samping|belakang|back|side|angle|box|packaging)/i;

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

function scoreMainCandidate(name: string): number {
  let score = 0;
  if (PRIMARY_FRONT_HINT_REGEX.test(name)) score += 12;
  if (SECONDARY_OPEN_BOX_HINT_REGEX.test(name)) score += 8;
  if (GALLERY_SHOT_HINT_REGEX.test(name)) score -= 6;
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

function isGenericCameraName(key: string): boolean {
  return /^(img|dsc|pxl|mvimg|photo|image|pic|whatsapp\s*image|screenshot)$/i.test(
    key.trim()
  );
}

function groupFlatItemsByFilename<T extends RawImageEntry>(
  flatItems: T[]
): GroupedImageSet<T>[] | null {
  const keyMap = new Map<string, { displayLabel: string; items: T[] }>();
  let nonGenericCount = 0;

  for (const item of flatItems) {
    const key = extractProductKeyFromFilename(item.name);
    const canonical = key.toLowerCase();
    if (!canonical || isGenericCameraName(canonical)) continue;
    nonGenericCount += 1;
    const existing = keyMap.get(canonical);
    if (existing) {
      existing.items.push(item);
    } else {
      keyMap.set(canonical, { displayLabel: key, items: [item] });
    }
  }

  const distinctKeys = Array.from(keyMap.keys()).sort(naturalCompare);
  // Group by filename whenever multiple products are cleanly distinguished by filename
  // (e.g., 2+ distinct keys where at least one product has 2+ shots OR multiple distinct products)
  const hasStructuredMultiProduct =
    nonGenericCount === flatItems.length &&
    distinctKeys.length >= 2 &&
    distinctKeys.some((k) => (keyMap.get(k)?.items.length ?? 0) >= 2);

  if (!hasStructuredMultiProduct) return null;

  const groups: GroupedImageSet<T>[] = [];
  for (const key of distinctKeys) {
    const entry = keyMap.get(key)!;
    groups.push(...chunkIntoSets(entry.items, entry.displayLabel));
  }
  return groups;
}

/**
 * Pure grouping logic for multi-image or ZIP imports.
 * - Filters unsupported/system files (__MACOSX, dotfiles, non-images).
 * - Strips single top-level wrapper folder(s) inside ZIPs.
 * - Groups by subdirectory when multiple product folders exist.
 * - For flat lists (or within a single folder), groups per product directly from filenames
 *   (handling spaces, underscores, " - " view suffixes, and trailing numbers), falling back
 *   to sequential sets of 3 for generic camera filenames like IMG_1..IMG_6.
 * - Prioritizes main-shot filename hints (e.g. "Tampak Depan", "Kotak Terbuka", "Utama") into Slot 1.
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
      const byFilename =
        folderItems.length > 3 ? groupFlatItemsByFilename(folderItems) : null;
      if (byFilename) {
        groups.push(...byFilename);
      } else {
        const cleanLabel = normalizeFilenameStem(dir.split("/").pop() || "Produk");
        groups.push(...chunkIntoSets(folderItems, cleanLabel));
      }
    }
    return groups;
  }

  // Case 2: Flat list of images (or all inside one folder)
  const flatItems = enriched.map((e) => e.item);

  // Check filename-based product grouping even for <= 3 images if 2+ distinct products exist!
  const byFilename = groupFlatItemsByFilename(flatItems);
  if (byFilename) return byFilename;

  if (flatItems.length <= 3) {
    const keyLabel = extractProductKeyFromFilename(flatItems[0].name);
    const folderLabel =
      uniqueDirs[0]?.split("/").pop() ||
      (keyLabel && !isGenericCameraName(keyLabel) ? keyLabel : "Produk 1");
    return [{ label: folderLabel, items: sortSetItemsForSlots(flatItems) }];
  }

  // Default fallback for generic camera names (IMG_1..IMG_7): natural sort and chunk into sets of 3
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

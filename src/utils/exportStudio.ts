import JSZip from "jszip";
import type {
  BrandAssets,
  ExportFormat,
  PhotoSlot,
  ProductMeta,
  TemplateConfig,
} from "../types/studio";
import { exportSlotToBlob } from "./canvasComposer";
import { buildExportFilename, sanitizeSeoSlug } from "./studioLogic";

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadSingleSlot(
  slot: PhotoSlot,
  meta: ProductMeta,
  template: TemplateConfig,
  assets: BrandAssets,
  format: ExportFormat
): Promise<string> {
  if (!slot.imageUrl) {
    throw new Error("Slot ini belum memiliki foto untuk diunduh.");
  }
  const blob = await exportSlotToBlob(slot, meta, template, assets, format, 0.9);
  const filename = buildExportFilename(
    meta.categoryCode,
    meta.sequenceNumber,
    meta.seoSlug,
    slot.index,
    format
  );
  triggerBrowserDownload(blob, filename);
  return filename;
}

export async function downloadProductZip(
  slots: PhotoSlot[],
  meta: ProductMeta,
  template: TemplateConfig,
  assets: BrandAssets,
  format: ExportFormat
): Promise<{ zipName: string; count: number }> {
  const populated = slots.filter((s) => Boolean(s.imageUrl));
  if (populated.length === 0) {
    throw new Error("Unggah minimal 1 foto produk sebelum mengunduh paket ZIP.");
  }

  const zip = new JSZip();

  for (const slot of populated) {
    const blob = await exportSlotToBlob(slot, meta, template, assets, format, 0.9);
    const filename = buildExportFilename(
      meta.categoryCode,
      meta.sequenceNumber,
      meta.seoSlug,
      slot.index,
      format
    );
    zip.file(filename, blob);
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const codePart = meta.categoryCode.trim().toLowerCase().replace(/[^a-z0-9]/g, "") || "pk";
  const slugPart = sanitizeSeoSlug(meta.seoSlug) || "produk-souvenir";
  const zipName = `${codePart}${Math.max(1, Math.floor(meta.sequenceNumber))}-${slugPart}.zip`;

  triggerBrowserDownload(zipBlob, zipName);
  return { zipName, count: populated.length };
}

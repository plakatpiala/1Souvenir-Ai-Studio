import JSZip from "jszip";
import type {
  BrandAssets,
  ExportFormat,
  PhotoSlot,
  ProductBatchItem,
  ProductMeta,
  TemplateConfig,
} from "../types/studio";
import type { CompanyId } from "./companies";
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
  format: ExportFormat,
  companyId: CompanyId = "1souvenir"
): Promise<string> {
  if (!slot.imageUrl) {
    throw new Error("Slot ini belum memiliki foto untuk diunduh.");
  }
  const blob = await exportSlotToBlob(slot, meta, template, assets, format, 0.9, companyId);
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
  format: ExportFormat,
  companyId: CompanyId = "1souvenir"
): Promise<{ zipName: string; count: number }> {
  const populated = slots.filter((s) => Boolean(s.imageUrl));
  if (populated.length === 0) {
    throw new Error("Unggah minimal 1 foto produk sebelum mengunduh paket ZIP.");
  }

  const zip = new JSZip();

  for (const slot of populated) {
    const blob = await exportSlotToBlob(slot, meta, template, assets, format, 0.9, companyId);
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
  const defaultCode = companyId === "souvenirminiatur" ? "mc" : "pk";
  const codePart =
    meta.categoryCode.trim().toLowerCase().replace(/[^a-z0-9]/g, "") || defaultCode;
  const slugPart =
    sanitizeSeoSlug(meta.seoSlug) ||
    (companyId === "souvenirminiatur" ? "souvenir-miniatur" : "produk-souvenir");
  const zipName = `${codePart}${Math.max(1, Math.floor(meta.sequenceNumber))}-${slugPart}.zip`;

  triggerBrowserDownload(zipBlob, zipName);
  return { zipName, count: populated.length };
}

export async function downloadAllBatchZip(
  products: ProductBatchItem[],
  template: TemplateConfig,
  assets: BrandAssets,
  format: ExportFormat,
  companyId: CompanyId = "1souvenir"
): Promise<{ zipName: string; productCount: number; photoCount: number }> {
  const validProducts = products.filter((p) => p.slots.some((s) => Boolean(s.imageUrl)));
  if (validProducts.length === 0) {
    throw new Error("Belum ada foto produk untuk diunduh.");
  }

  const zip = new JSZip();
  let photoCount = 0;
  const usedFolderNames = new Set<string>();
  const defaultCode = companyId === "souvenirminiatur" ? "mc" : "pk";
  const defaultSlug =
    companyId === "souvenirminiatur" ? "souvenir-miniatur" : "produk-souvenir";

  for (const product of validProducts) {
    const codePart =
      product.meta.categoryCode.trim().toLowerCase().replace(/[^a-z0-9]/g, "") || defaultCode;
    const numPart = Math.max(1, Math.floor(product.meta.sequenceNumber));
    const slugPart = sanitizeSeoSlug(product.meta.seoSlug) || defaultSlug;
    let folderName = `${codePart}${numPart}-${slugPart}`;
    let suffix = 2;
    while (usedFolderNames.has(folderName)) {
      folderName = `${codePart}${numPart}-${slugPart}-${suffix}`;
      suffix += 1;
    }
    usedFolderNames.add(folderName);

    const folder = zip.folder(folderName);
    if (!folder) continue;

    for (const slot of product.slots) {
      if (!slot.imageUrl) continue;
      const blob = await exportSlotToBlob(
        slot,
        product.meta,
        template,
        assets,
        format,
        0.9,
        companyId
      );
      const filename = buildExportFilename(
        product.meta.categoryCode,
        product.meta.sequenceNumber,
        product.meta.seoSlug,
        slot.index,
        format
      );
      folder.file(filename, blob);
      photoCount += 1;
    }
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const dateStamp = new Date().toISOString().slice(0, 10);
  const brandPrefix = companyId === "souvenirminiatur" ? "souvenirminiatur" : "1souvenir";
  const zipName = `${brandPrefix}-batch-${validProducts.length}produk-${dateStamp}.zip`;

  triggerBrowserDownload(zipBlob, zipName);
  return { zipName, productCount: validProducts.length, photoCount };
}

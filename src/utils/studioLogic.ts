import type {
  AiAnalysisResult,
  BoundingBox,
  CategoryConfig,
  ExportFormat,
  PhotoSlot,
  SlotAdjustments,
  SlotIndex,
  TemplateConfig,
} from "../types/studio";

export const CANVAS_WIDTH = 1000;
export const CANVAS_HEIGHT = 1250;

export const DEFAULT_WHATSAPP = "0851 5888 7675";

export const DEFAULT_SOUVENIRMINIATUR_ASSETS = {
  watermarkLogoDataUrl: null as string | null,
  colorLogoDataUrl: null as string | null,
  whatsappNumber: "0822 805 805 56",
  secondaryPhone: "0877 805 805 56",
  callLabel: "call us now",
  email: "souvmin@gmail.com",
  watermarkText: "www.souvenirminiatur.com",
};

export const DEFAULT_CATEGORIES: CategoryConfig[] = [
  { code: "PK", name: "Plakat Kayu", lastNumber: 859 },
  { code: "PA", name: "Plakat Akrilik", lastNumber: 958 },
  { code: "PAK", name: "Plakat Kayu Akrilik", lastNumber: 415 },
  { code: "PF", name: "Plakat Bingkai / Frame", lastNumber: 366 },
  { code: "PJH", name: "Plakat Jam & Pen Holder", lastNumber: 323 },
  { code: "PKR", name: "Plakat Kristal", lastNumber: 365 },
  { code: "PL", name: "Plakat Logam", lastNumber: 489 },
  { code: "PR", name: "Plakat Resin", lastNumber: 370 },
  { code: "PP", name: "Piala Penghargaan", lastNumber: 412 },
  { code: "TB", name: "Piala Bergilir", lastNumber: 299 },
  { code: "TG", name: "Piala Golf", lastNumber: 235 },
  { code: "TO", name: "Piala Olahraga", lastNumber: 289 },
  { code: "MTQ", name: "Piala MTQ", lastNumber: 249 },
  { code: "SM", name: "Souvenir Miniatur", lastNumber: 682 },
  { code: "MED", name: "Medali", lastNumber: 411 },
  { code: "PIN", name: "Pin & Emblem", lastNumber: 263 },
  { code: "PRA", name: "Produk Akrilik", lastNumber: 232 },
  { code: "KL", name: "Kerajinan Logam", lastNumber: 225 },
  { code: "KR", name: "Kalung Rektor", lastNumber: 204 },
  { code: "GC", name: "Corporate Gift / Gift Box", lastNumber: 210 },
];

export const DEFAULT_SOUVENIRMINIATUR_CATEGORIES: CategoryConfig[] = [
  { code: "MP", name: "Miniatur Pertambangan Minyak & Gas", lastNumber: 146 },
  { code: "MB", name: "Miniatur Bangunan", lastNumber: 160 },
  { code: "MK", name: "Miniatur Kendaraan", lastNumber: 99 },
  { code: "MC", name: "Miniatur Custom", lastNumber: 59 },
  { code: "MT", name: "Miniatur Tower dan Crane", lastNumber: 46 },
  { code: "MJ", name: "Miniatur Jembatan", lastNumber: 17 },
];

export function getDefaultCategoriesForCompany(companyId: string): CategoryConfig[] {
  if (companyId === "souvenirminiatur") {
    return DEFAULT_SOUVENIRMINIATUR_CATEGORIES.map((c) => ({ ...c }));
  }
  return DEFAULT_CATEGORIES.map((c) => ({ ...c }));
}

export const DEFAULT_TEMPLATE_CONFIG: TemplateConfig = {
  showProductCode: true,
  showWatermark: true,
  showFooterLogo: true,
  showGalleryLogo: true,
  watermarkOpacity: 22,
  watermarkScale: 100,
};

export function createDefaultAdjustments(_slotIndex: SlotIndex): SlotAdjustments {
  return {
    rotation: 0,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    brightness: 100,
    contrast: 100,
    shadowIntensity: 0,
    autoBrighten: false,
  };
}

export function createEmptySlots(): PhotoSlot[] {
  return ([0, 1, 2] as SlotIndex[]).map((index) => ({
    index,
    id: `slot-${index}`,
    imageUrl: null,
    fileName: null,
    naturalWidth: 0,
    naturalHeight: 0,
    adjustments: createDefaultAdjustments(index),
    detectedBox: null,
  }));
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeSeoSlug(input: string): string {
  const cleaned = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned.slice(0, 80);
}

export function formatProductCode(categoryCode: string, sequenceNumber: number): string {
  const code = categoryCode.trim().toUpperCase() || "PK";
  const num = Number.isFinite(sequenceNumber) && sequenceNumber > 0 ? Math.floor(sequenceNumber) : 1;
  return `${code} ${num}`;
}

export function buildExportFilename(
  categoryCode: string,
  sequenceNumber: number,
  seoSlug: string,
  slotIndex: SlotIndex,
  format: ExportFormat
): string {
  const codePart = (categoryCode.trim().toLowerCase().replace(/[^a-z0-9]/g, "") || "pk");
  const numPart = Number.isFinite(sequenceNumber) && sequenceNumber > 0 ? Math.floor(sequenceNumber) : 1;
  const slugPart = sanitizeSeoSlug(seoSlug) || "produk-souvenir";
  const ext = format === "jpg" ? "jpg" : format === "png" ? "png" : "webp";
  return `${codePart}${numPart}-${slugPart}-${slotIndex + 1}.${ext}`;
}

export function normalizeBoundingBox(raw: unknown): BoundingBox {
  if (!Array.isArray(raw) || raw.length !== 4) {
    return [100, 100, 900, 900];
  }
  const nums = raw.map((n) => clamp(Number(n), 0, 1000));
  const ymin = Math.min(nums[0], nums[2]);
  const ymax = Math.max(nums[0], nums[2]);
  const xmin = Math.min(nums[1], nums[3]);
  const xmax = Math.max(nums[1], nums[3]);

  // Prevent degenerate tiny boxes
  if (ymax - ymin < 60 || xmax - xmin < 60) {
    return [100, 100, 900, 900];
  }
  return [ymin, xmin, ymax, xmax];
}

/**
 * Computes optimal scale and offsetX/offsetY so that the detected product bounding box
 * fits proportionally inside the Slot 1 (Main) or Slot 2/3 (Gallery) target safe area.
 */
export function computeAutoFrameFromBox(
  box: BoundingBox,
  imgWidth: number,
  imgHeight: number,
  isMainSlot: boolean,
  canvasWidth = CANVAS_WIDTH,
  canvasHeight = CANVAS_HEIGHT
): { scale: number; offsetX: number; offsetY: number } {
  if (imgWidth <= 0 || imgHeight <= 0) {
    return { scale: 1, offsetX: 0, offsetY: 0 };
  }

  const [ymin, xmin, ymax, xmax] = normalizeBoundingBox(box);

  // All 3 slots use full-bleed 100% cover baseline matching 1SOUVENIR catalog standard
  const baseFitScale = Math.max(canvasWidth / imgWidth, canvasHeight / imgHeight);
  const baseDrawW = imgWidth * baseFitScale;
  const baseDrawH = imgHeight * baseFitScale;

  // Always keep automatic zoom at 100% (scale = 1) while centering the detected object
  const fixedScale = 1;

  // Center of the bounding box relative to the image center (in normalized -0.5..+0.5 coords)
  const boxCenterXNorm = (xmin + xmax) / 2000 - 0.5;
  const boxCenterYNorm = (ymin + ymax) / 2000 - 0.5;

  // On Slot 1 (Main), aim object center slightly above dead center (~46% height) to clear bottom logo & WhatsApp cleanly
  const targetCenterYShift = isMainSlot ? -canvasHeight * 0.04 : 0;

  const offsetX = Math.round(
    clamp(-boxCenterXNorm * baseDrawW * fixedScale, -220, 220)
  );
  const offsetY = Math.round(
    clamp(-boxCenterYNorm * baseDrawH * fixedScale + targetCenterYShift, -220, 220)
  );

  return { scale: fixedScale, offsetX, offsetY };
}

export function getSlotSafeRect(
  isMainSlot: boolean,
  canvasWidth = CANVAS_WIDTH,
  canvasHeight = CANVAS_HEIGHT
): { x: number; y: number; width: number; height: number; centerX: number; centerY: number } {
  if (isMainSlot) {
    // 12% top margin (for product code), 18% bottom margin (for color logo + WhatsApp), 8% sides
    const top = Math.round(canvasHeight * 0.12);
    const bottom = Math.round(canvasHeight * 0.18);
    const side = Math.round(canvasWidth * 0.08);
    const width = canvasWidth - side * 2;
    const height = canvasHeight - top - bottom;
    return {
      x: side,
      y: top,
      width,
      height,
      centerX: canvasWidth / 2,
      centerY: top + height / 2,
    };
  }

  // Gallery slots: fuller frame with minimal edge padding
  const padX = Math.round(canvasWidth * 0.02);
  const padY = Math.round(canvasHeight * 0.02);
  const width = canvasWidth - padX * 2;
  const height = canvasHeight - padY * 2;
  return {
    x: padX,
    y: padY,
    width,
    height,
    centerX: canvasWidth / 2,
    centerY: canvasHeight / 2,
  };
}

/**
 * Swaps slot `fromIndex` (1 or 2) with Slot 0 (Main), preserving image data
 * and resetting template-specific framing cleanly.
 */
export function swapSlotToMain(slots: PhotoSlot[], fromIndex: 1 | 2): PhotoSlot[] {
  if (slots.length !== 3) return slots;
  const next = slots.map((s) => ({
    ...s,
    adjustments: { ...s.adjustments },
  }));

  const currentMain = next[0];
  const promoted = next[fromIndex];

  const newMain: PhotoSlot = {
    ...promoted,
    index: 0,
    id: "slot-0",
    adjustments: {
      ...promoted.adjustments,
      shadowIntensity: Math.max(promoted.adjustments.shadowIntensity, 40),
    },
  };

  const demotedGallery: PhotoSlot = {
    ...currentMain,
    index: fromIndex,
    id: `slot-${fromIndex}`,
    adjustments: {
      ...currentMain.adjustments,
      rotation: 0,
      shadowIntensity: Math.min(currentMain.adjustments.shadowIntensity, 20),
    },
  };

  next[0] = newMain;
  next[fromIndex] = demotedGallery;
  return next;
}

export function reorderSlots(
  slots: PhotoSlot[],
  fromIndex: SlotIndex,
  toIndex: SlotIndex
): PhotoSlot[] {
  if (fromIndex === toIndex || slots.length !== 3) return slots;
  const next = slots.map((s) => ({
    ...s,
    adjustments: { ...s.adjustments },
  }));
  const a = next[fromIndex];
  const b = next[toIndex];

  next[toIndex] = {
    ...a,
    index: toIndex,
    id: `slot-${toIndex}`,
    adjustments: {
      ...a.adjustments,
      shadowIntensity: toIndex === 0 ? Math.max(a.adjustments.shadowIntensity, 40) : Math.min(a.adjustments.shadowIntensity, 20),
    },
  };
  next[fromIndex] = {
    ...b,
    index: fromIndex,
    id: `slot-${fromIndex}`,
    adjustments: {
      ...b.adjustments,
      shadowIntensity: fromIndex === 0 ? Math.max(b.adjustments.shadowIntensity, 40) : Math.min(b.adjustments.shadowIntensity, 20),
    },
  };
  return next;
}

export function parseAndValidateAnalysisResponse(
  raw: unknown,
  validCodes: string[],
  categoryNames?: Record<string, string>
): AiAnalysisResult {
  const rec = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawCode = typeof rec.categoryCode === "string" ? rec.categoryCode.trim().toUpperCase() : "PK";
  const fallbackCode = validCodes[0] || "PK";
  const categoryCode = validCodes.includes(rawCode) ? rawCode : fallbackCode;

  const fallbackTypeName =
    categoryNames?.[categoryCode] ||
    DEFAULT_CATEGORIES.find((c) => c.code === categoryCode)?.name ||
    "Plakat Souvenir";

  const detectedPlaqueType =
    typeof rec.detectedPlaqueType === "string" && rec.detectedPlaqueType.trim().length > 0
      ? rec.detectedPlaqueType.trim().slice(0, 60)
      : fallbackTypeName;

  const mainRotationAngle = Number(
    clamp(Number(rec.mainRotationAngle ?? 0), -20, 20).toFixed(1)
  );
  const mainBoundingBox = normalizeBoundingBox(rec.mainBoundingBox);

  const galleryBoundingBoxes: Array<{
    slotIndex: 1 | 2;
    box: BoundingBox;
    rotationAngle: number;
  }> = [];
  if (Array.isArray(rec.galleryBoundingBoxes)) {
    for (const entry of rec.galleryBoundingBoxes) {
      if (entry && typeof entry === "object") {
        const e = entry as Record<string, unknown>;
        const idx = Number(e.slotIndex);
        if (idx === 1 || idx === 2) {
          galleryBoundingBoxes.push({
            slotIndex: idx,
            box: normalizeBoundingBox(e.box),
            rotationAngle: Number(clamp(Number(e.rotationAngle ?? 0), -15, 15).toFixed(1)),
          });
        }
      }
    }
  }

  const seoSlug =
    sanitizeSeoSlug(typeof rec.seoSlug === "string" ? rec.seoSlug : "") ||
    "produk-souvenir-custom";

  const detectedSummary =
    typeof rec.detectedSummary === "string" && rec.detectedSummary.trim().length > 0
      ? rec.detectedSummary.trim()
      : "Produk souvenir terdeteksi otomatis.";

  return {
    categoryCode,
    detectedPlaqueType,
    mainRotationAngle,
    mainBoundingBox,
    galleryBoundingBoxes,
    seoSlug,
    detectedSummary,
  };
}

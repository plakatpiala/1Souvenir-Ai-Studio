export type SlotIndex = 0 | 1 | 2;

export type ExportFormat = "webp" | "jpg" | "png";

export type BoundingBox = [number, number, number, number]; // [ymin, xmin, ymax, xmax] in 0..1000

export interface SlotAdjustments {
  rotation: number; // -25 to +25 degrees
  scale: number; // 0.5 to 1.8 (1.0 = fit baseline)
  offsetX: number; // -250 to +250 px in 1000x1250 space
  offsetY: number; // -250 to +250 px in 1000x1250 space
  brightness: number; // 70 to 140 (%)
  contrast: number; // 70 to 140 (%)
  shadowIntensity: number; // 0 to 100 (%)
  autoBrighten: boolean; // Local instant studio light boost
}

export interface PhotoSlot {
  index: SlotIndex;
  id: string;
  imageUrl: string | null;
  fileName: string | null;
  naturalWidth: number;
  naturalHeight: number;
  adjustments: SlotAdjustments;
  detectedBox: BoundingBox | null;
}

export interface ProductMeta {
  categoryCode: string;
  sequenceNumber: number;
  seoSlug: string;
  detectedSummary: string;
  detectedPlaqueType?: string;
}

export type BatchProductStatus = "idle" | "queued" | "analyzing" | "done" | "error";

export interface ProductBatchItem {
  id: string;
  label: string;
  slots: PhotoSlot[];
  meta: ProductMeta;
  status: BatchProductStatus;
  error: string | null;
}

export interface TemplateConfig {
  showProductCode: boolean; // Slot 1 top-left code
  showWatermark: boolean; // Center monochrome watermark (all 3 slots)
  showFooterLogo: boolean; // Slot 1 bottom color logo + WhatsApp
  showGalleryLogo: boolean; // Slot 2 & 3 top-left small color logo
  watermarkOpacity: number; // 0 to 60 (%)
  watermarkScale: number; // 50 to 150 (%)
}

export interface CategoryConfig {
  code: string;
  name: string;
  lastNumber: number;
}

export interface BrandAssets {
  watermarkLogoDataUrl: string | null; // Custom monochrome PNG (1SOUVENIR)
  colorLogoDataUrl: string | null; // Custom color PNG
  whatsappNumber: string; // Primary WhatsApp / phone number
  secondaryPhone?: string; // Secondary phone number (e.g. SouvenirMiniatur)
  callLabel?: string; // Call-to-action label above phones (e.g. "call us now")
  email?: string; // Brand contact email (e.g. "souvmin@gmail.com")
  watermarkText?: string; // Horizontal text watermark (e.g. "www.souvenirminiatur.com")
}

export interface AiAnalysisResult {
  categoryCode: string;
  detectedPlaqueType: string;
  mainRotationAngle: number;
  mainBoundingBox: BoundingBox;
  galleryBoundingBoxes: Array<{
    slotIndex: 1 | 2;
    box: BoundingBox;
    rotationAngle: number;
  }>;
  seoSlug: string;
  detectedSummary: string;
}

export interface WordPressSyncConfig {
  endpointUrl: string;
  apiKey: string;
}

export interface WordPressCodeEntry {
  prefix: string;
  last: number;
  next: number;
  last_code: string;
  next_code: string;
}

export interface WordPressSyncResponse {
  status: "success";
  updated_at: string;
  codes: Record<string, WordPressCodeEntry>;
}

export type WordPressSyncStatus = "local" | "syncing" | "synced" | "error";

export interface WordPressSyncState {
  status: WordPressSyncStatus;
  updatedAt: string | null;
  codes: Record<string, WordPressCodeEntry>;
  errorMessage: string | null;
}


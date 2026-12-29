import type {
  BrandAssets,
  ExportFormat,
  PhotoSlot,
  ProductMeta,
  TemplateConfig,
} from "../types/studio";
import { drawDefaultBrandLogo, drawWhatsAppRow } from "./brandVector";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  formatProductCode,
  getSlotSafeRect,
} from "./studioLogic";
import {
  OFFICIAL_COLOR_LOGO_URL,
  OFFICIAL_WATERMARK_LOGO_URL,
} from "./sampleSet";

export function resolveColorLogoUrl(assets: BrandAssets): string {
  return assets.colorLogoDataUrl || OFFICIAL_COLOR_LOGO_URL;
}

export function resolveWatermarkLogoUrl(assets: BrandAssets): string {
  return assets.watermarkLogoDataUrl || OFFICIAL_WATERMARK_LOGO_URL;
}

export interface LoadedImages {
  productImg: HTMLImageElement | null;
  watermarkImg: HTMLImageElement | null;
  colorLogoImg: HTMLImageElement | null;
}

export interface ComposeOptions {
  showBefore?: boolean;
  showGrid?: boolean;
}

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImageElement(src: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const existing = imageCache.get(src);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      reject(new Error(`Gagal memuat gambar: ${src}`));
    };
    img.src = src;
  });

  imageCache.set(src, promise);
  return promise;
}

/**
 * Renders the 1000 x 1250 px catalog photo onto a Canvas 2D context.
 * Automatically applies Template Slot 1 (Main Photo) or Template Slot 2/3 (Gallery Photo).
 */
export function renderSlotToCanvas(
  ctx: CanvasRenderingContext2D,
  slot: PhotoSlot,
  meta: ProductMeta,
  template: TemplateConfig,
  assets: BrandAssets,
  loaded: LoadedImages,
  options: ComposeOptions = {}
): void {
  const { showBefore = false, showGrid = false } = options;
  const W = CANVAS_WIDTH;
  const H = CANVAS_HEIGHT;
  const isMainSlot = slot.index === 0;

  ctx.save();
  ctx.clearRect(0, 0, W, H);

  // 1. BEFORE MODE — show raw unprocessed original photo for instant comparison
  if (showBefore) {
    ctx.fillStyle = "#ECEEF2";
    ctx.fillRect(0, 0, W, H);
    if (loaded.productImg) {
      const img = loaded.productImg;
      const fit = Math.min((W * 0.94) / img.naturalWidth, (H * 0.94) / img.naturalHeight);
      const dw = img.naturalWidth * fit;
      const dh = img.naturalHeight * fit;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
    }
    if (showGrid) {
      drawAlignmentGrid(ctx, W, H, isMainSlot);
    }
    ctx.restore();
    return;
  }

  // 2. STUDIO BACKGROUND (#F9FAFB to #FFFFFF clean sweep)
  drawStudioBackground(ctx, W, H, isMainSlot);

  // 3. PRODUCT IMAGE + CONTACT SHADOW
  const safe = getSlotSafeRect(isMainSlot, W, H);
  const {
    rotation,
    scale,
    offsetX,
    offsetY,
    brightness,
    contrast,
    shadowIntensity,
    autoBrighten,
  } = slot.adjustments;

  if (loaded.productImg) {
    const img = loaded.productImg;
    // Full-bleed 100% cover framing for all 3 slots matching 1SOUVENIR catalog standard
    const baseFit = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const drawW = img.naturalWidth * baseFit * scale;
    const drawH = img.naturalHeight * baseFit * scale;
    const cx = W / 2 + offsetX;
    const cy = H / 2 + offsetY;

    // 3a. Optional studio contact shadow underneath product base (0% default when raw photo already has natural shadow)
    if (shadowIntensity > 0) {
      const shadowY = cy + drawH * 0.36;
      const shadowRx = Math.min(W * 0.42, drawW * 0.38);
      const shadowRy = Math.max(18, drawH * 0.045);
      const alpha = (shadowIntensity / 100) * 0.3;

      ctx.save();
      const grad = ctx.createRadialGradient(cx, shadowY, 4, cx, shadowY, shadowRx);
      grad.addColorStop(0, `rgba(17, 24, 39, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(17, 24, 39, ${(alpha * 0.42).toFixed(3)})`);
      grad.addColorStop(1, "rgba(17, 24, 39, 0)");

      ctx.translate(cx, shadowY);
      ctx.scale(1, shadowRy / Math.max(1, shadowRx));
      ctx.beginPath();
      ctx.arc(0, 0, shadowRx, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    }

    // 3b. Draw product full-bleed with transforms + local Auto-Brighten Studio tone polish
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((rotation * Math.PI) / 180);

    const effBrightness = autoBrighten ? Math.min(155, brightness + 5) : brightness;
    const effContrast = autoBrighten ? Math.min(155, contrast + 4) : contrast;
    const effSaturate = autoBrighten ? 104 : 100;

    ctx.filter = `brightness(${effBrightness}%) contrast(${effContrast}%) saturate(${effSaturate}%)`;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);

    ctx.restore();
  } else {
    // Empty canvas state visual hint (never exported since export checks for image)
    drawEmptyCanvasHint(ctx, W, H, isMainSlot);
  }

  // 4. TEMPLATE OVERLAYS (100% crisp PNG / vector compositing)
  if (isMainSlot) {
    // --- TEMPLATE SLOT 1: FOTO UTAMA (matched to official 1SOUVENIR web photo proportions) ---
    // 4A. Top-Left Product Code (bold #111827, padding 48px top & 52px left)
    if (template.showProductCode) {
      const codeLabel = formatProductCode(meta.categoryCode, meta.sequenceNumber);
      ctx.save();
      ctx.font = `800 36px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = "#111827";
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(codeLabel, 52, 48);
      ctx.restore();
    }

    // 4B. Center Transparent White Watermark — strictly locked at fixed canvas center (57% width, never moves with product)
    if (template.showWatermark && template.watermarkOpacity > 0) {
      const wmWidth = 570 * (template.watermarkScale / 100);
      drawWatermarkLayer(ctx, W / 2, H / 2, wmWidth, template.watermarkOpacity / 100, loaded.watermarkImg);
    }

    // 4C. Bottom-Center Color Logo (~39% width) + WhatsApp Number (~31px, aligned cleanly below wordmark)
    if (template.showFooterLogo) {
      const logoTargetW = 390;
      const logoCenterY = Math.round(H * 0.852);
      if (loaded.colorLogoImg) {
        drawContainedImage(ctx, loaded.colorLogoImg, W / 2, logoCenterY, logoTargetW, 105);
      } else {
        drawDefaultBrandLogo(ctx, W / 2, logoCenterY, logoTargetW, { monochrome: false });
      }
      drawWhatsAppRow(ctx, W / 2 + 34, Math.round(H * 0.912), assets.whatsappNumber, 31);
    }
  } else {
    // --- TEMPLATE SLOT 2 & 3: FOTO GALERI ---
    // 4A. Top-Left Small Color Logo (~18.5% width = 185px, padding 40px top & 40px left) — NO product code!
    if (template.showGalleryLogo) {
      const smallLogoW = 185;
      const padLeft = 40;
      const padTop = 40;
      if (loaded.colorLogoImg) {
        const aspect = loaded.colorLogoImg.naturalHeight / Math.max(1, loaded.colorLogoImg.naturalWidth);
        const h = Math.min(62, smallLogoW * aspect);
        const w = h / Math.max(0.01, aspect);
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(loaded.colorLogoImg, padLeft, padTop, w, h);
        ctx.restore();
      } else {
        drawDefaultBrandLogo(ctx, padLeft + smallLogoW / 2, padTop + 26, smallLogoW, {
          monochrome: false,
        });
      }
    }

    // 4B. Center Transparent White Watermark — strictly locked at fixed canvas center (57% width, never moves with product)
    if (template.showWatermark && template.watermarkOpacity > 0) {
      const wmWidth = 570 * (template.watermarkScale / 100);
      drawWatermarkLayer(ctx, W / 2, H / 2, wmWidth, template.watermarkOpacity / 100, loaded.watermarkImg);
    }

    // 4C. Bottom-Center intentionally EMPTY for Gallery templates!
  }

  // 5. OPTIONAL ALIGNMENT GRID (Preview only, never exported)
  if (showGrid) {
    drawAlignmentGrid(ctx, W, H, isMainSlot);
  }

  ctx.restore();
}

function drawStudioBackground(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isMainSlot: boolean
): void {
  // Subtle studio white cyclorama gradient (#FFFFFF center to #F3F4F6 outer corners)
  const rad = ctx.createRadialGradient(W * 0.5, H * 0.44, W * 0.08, W * 0.5, H * 0.5, H * 0.78);
  rad.addColorStop(0, "#FFFFFF");
  rad.addColorStop(0.68, "#FBFBFD");
  rad.addColorStop(1, isMainSlot ? "#F1F3F6" : "#F3F4F6");
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, W, H);

  if (isMainSlot) {
    // Gentle horizon floor sweep under the product
    const floorGrad = ctx.createLinearGradient(0, H * 0.74, 0, H);
    floorGrad.addColorStop(0, "rgba(241, 243, 246, 0)");
    floorGrad.addColorStop(0.45, "rgba(236, 239, 244, 0.45)");
    floorGrad.addColorStop(1, "rgba(238, 240, 244, 0.72)");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, H * 0.74, W, H * 0.26);
  }
}

function drawSoftFeatheredImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  // Draw image onto an offscreen canvas with subtle 3% edge vignette feather so bright
  // studio edges dissolve softly into the studio cyclorama without altering the product.
  if (typeof document === "undefined") {
    ctx.drawImage(img, x, y, w, h);
    return;
  }
  const off = document.createElement("canvas");
  const ow = Math.max(2, Math.round(w));
  const oh = Math.max(2, Math.round(h));
  off.width = ow;
  off.height = oh;
  const octx = off.getContext("2d");
  if (!octx) {
    ctx.drawImage(img, x, y, w, h);
    return;
  }

  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = "high";
  octx.drawImage(img, 0, 0, ow, oh);

  // Subtle corner/border feather using destination-in
  const edge = Math.round(Math.min(ow, oh) * 0.045);
  if (edge > 2) {
    octx.globalCompositeOperation = "destination-in";

    // Horizontal mask
    const hGrad = octx.createLinearGradient(0, 0, ow, 0);
    hGrad.addColorStop(0, "rgba(0,0,0,0)");
    hGrad.addColorStop(edge / ow, "rgba(0,0,0,1)");
    hGrad.addColorStop(1 - edge / ow, "rgba(0,0,0,1)");
    hGrad.addColorStop(1, "rgba(0,0,0,0)");
    octx.fillStyle = hGrad;
    octx.fillRect(0, 0, ow, oh);

    // Vertical mask
    const vGrad = octx.createLinearGradient(0, 0, 0, oh);
    vGrad.addColorStop(0, "rgba(0,0,0,0)");
    vGrad.addColorStop(edge / oh, "rgba(0,0,0,1)");
    vGrad.addColorStop(1 - edge / oh, "rgba(0,0,0,1)");
    vGrad.addColorStop(1, "rgba(0,0,0,0)");
    octx.fillStyle = vGrad;
    octx.fillRect(0, 0, ow, oh);
  }

  ctx.drawImage(off, x, y, w, h);
}

function drawWatermarkLayer(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  targetWidth: number,
  opacity: number,
  customImg: HTMLImageElement | null
): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
  if (customImg) {
    drawContainedImage(ctx, customImg, cx, cy, targetWidth, targetWidth * 0.45);
  } else {
    drawDefaultBrandLogo(ctx, cx, cy, targetWidth, { monochrome: true });
  }
  ctx.restore();
}

function drawContainedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number
): void {
  const ratio = Math.min(maxW / Math.max(1, img.naturalWidth), maxH / Math.max(1, img.naturalHeight));
  const w = img.naturalWidth * ratio;
  const h = img.naturalHeight * ratio;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
  ctx.restore();
}

function drawEmptyCanvasHint(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isMainSlot: boolean
): void {
  ctx.save();
  const safe = getSlotSafeRect(isMainSlot, W, H);
  ctx.strokeStyle = "#D1D5DB";
  ctx.lineWidth = 2;
  ctx.setLineDash([12, 10]);
  ctx.strokeRect(safe.x + 28, safe.y + 28, safe.width - 56, safe.height - 56);
  ctx.setLineDash([]);

  ctx.fillStyle = "#9CA3AF";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 24px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(
    isMainSlot ? "Slot 1 — Foto Utama (4:5)" : "Slot Galeri — Detail / Angle / Box",
    W / 2,
    safe.centerY - 14
  );
  ctx.font = `400 18px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText("Unggah foto produk di panel kiri untuk melihat preview", W / 2, safe.centerY + 24);
  ctx.restore();
}

function drawAlignmentGrid(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isMainSlot: boolean
): void {
  ctx.save();
  // Rule of thirds lines
  ctx.strokeStyle = "rgba(255, 160, 0, 0.38)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);

  for (const x of [W / 3, (W * 2) / 3]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (const y of [H / 3, (H * 2) / 3]) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // Center crosshair
  ctx.strokeStyle = "rgba(17, 24, 39, 0.32)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(W / 2, 0);
  ctx.lineTo(W / 2, H);
  ctx.moveTo(0, H / 2);
  ctx.lineTo(W, H / 2);
  ctx.stroke();

  // Safe area border for Slot 1
  if (isMainSlot) {
    const safe = getSlotSafeRect(true, W, H);
    ctx.strokeStyle = "rgba(230, 143, 0, 0.55)";
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    ctx.strokeRect(safe.x, safe.y, safe.width, safe.height);
  }
  ctx.restore();
}

export async function exportSlotToBlob(
  slot: PhotoSlot,
  meta: ProductMeta,
  template: TemplateConfig,
  assets: BrandAssets,
  format: ExportFormat,
  quality = 0.9
): Promise<Blob> {
  const [productImg, watermarkImg, colorLogoImg] = await Promise.all([
    loadImageElement(slot.imageUrl),
    loadImageElement(resolveWatermarkLogoUrl(assets)).catch(() => null),
    loadImageElement(resolveColorLogoUrl(assets)).catch(() => null),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D tidak didukung pada browser ini.");

  renderSlotToCanvas(
    ctx,
    slot,
    meta,
    template,
    assets,
    { productImg, watermarkImg, colorLogoImg },
    { showBefore: false, showGrid: false }
  );

  const mime =
    format === "jpg" ? "image/jpeg" : format === "png" ? "image/png" : "image/webp";

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Gagal mengekspor gambar kanvas."));
          return;
        }
        resolve(blob);
      },
      mime,
      format === "png" ? undefined : quality
    );
  });
}

/**
 * Downscales an image URL to a compact JPEG base64 payload (~900px max edge)
 * for fast Gemini Vision analysis.
 */
export async function imageUrlToAnalysisPayload(
  url: string
): Promise<{ data: string; mimeType: string }> {
  const img = await loadImageElement(url);
  if (!img) throw new Error("Gambar tidak ditemukan.");

  const maxEdge = 960;
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Gagal membuat kanvas analisis.");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  const base64 = dataUrl.split(",")[1] || "";
  return { data: base64, mimeType: "image/jpeg" };
}

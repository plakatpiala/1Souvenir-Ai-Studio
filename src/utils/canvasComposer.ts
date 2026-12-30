import type {
  BrandAssets,
  ExportFormat,
  PhotoSlot,
  ProductMeta,
  TemplateConfig,
} from "../types/studio";
import { drawDefaultBrandLogo, drawWhatsAppRow } from "./brandVector";
import {
  getCompanyById,
  SOUVENIRMINIATUR_LOGO_URL,
  type CompanyId,
} from "./companies";
import {
  DEFAULT_SOUVENIRMINIATUR_ASSETS,
  formatProductCode,
  getSlotSafeRect,
} from "./studioLogic";
import {
  OFFICIAL_COLOR_LOGO_URL,
  OFFICIAL_WATERMARK_LOGO_URL,
} from "./sampleSet";

export function resolveColorLogoUrl(
  assets: BrandAssets,
  companyId: CompanyId = "1souvenir"
): string {
  if (assets.colorLogoDataUrl) return assets.colorLogoDataUrl;
  return companyId === "souvenirminiatur"
    ? SOUVENIRMINIATUR_LOGO_URL
    : OFFICIAL_COLOR_LOGO_URL;
}

export function resolveWatermarkLogoUrl(
  assets: BrandAssets,
  companyId: CompanyId = "1souvenir"
): string | null {
  if (companyId === "souvenirminiatur") return null;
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
  companyId?: CompanyId;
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
 * Renders the company catalog photo onto a Canvas 2D context:
 * - 1SOUVENIR: 1000 x 1250 px (4:5)
 * - SouvenirMiniatur: 1000 x 1000 px (1:1)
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
  const { showBefore = false, showGrid = false, companyId = "1souvenir" } = options;
  const company = getCompanyById(companyId);
  const W = company.canvas.width;
  const H = company.canvas.height;
  const isMainSlot = slot.index === 0;
  const isSouvenirMiniatur = companyId === "souvenirminiatur";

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
    // Full-bleed 100% cover framing for all 3 slots
    const baseFit = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const drawW = img.naturalWidth * baseFit * scale;
    const drawH = img.naturalHeight * baseFit * scale;
    const cx = W / 2 + offsetX;
    const cy = H / 2 + offsetY;

    // 3a. Optional studio contact shadow underneath product base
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
    drawEmptyCanvasHint(ctx, W, H, isMainSlot, isSouvenirMiniatur);
  }

  // 4. TEMPLATE OVERLAYS (100% crisp PNG / vector compositing)
  if (isSouvenirMiniatur) {
    renderSouvenirMiniaturOverlays(ctx, W, H, isMainSlot, meta, template, assets, loaded);
  } else if (isMainSlot) {
    // --- 1SOUVENIR TEMPLATE SLOT 1: FOTO UTAMA ---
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

    // 4B. Center Transparent White Watermark — strictly locked at fixed canvas center
    if (template.showWatermark && template.watermarkOpacity > 0) {
      const wmWidth = 570 * (template.watermarkScale / 100);
      drawWatermarkLayer(ctx, W / 2, H / 2, wmWidth, template.watermarkOpacity / 100, loaded.watermarkImg);
    }

    // 4C. Bottom-Center Color Logo (~39% width) + WhatsApp Number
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
    // --- 1SOUVENIR TEMPLATE SLOT 2 & 3: FOTO GALERI ---
    // 4A. Top-Left Small Color Logo — NO product code!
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

    // 4B. Center Transparent White Watermark — strictly locked at fixed canvas center
    if (template.showWatermark && template.watermarkOpacity > 0) {
      const wmWidth = 570 * (template.watermarkScale / 100);
      drawWatermarkLayer(ctx, W / 2, H / 2, wmWidth, template.watermarkOpacity / 100, loaded.watermarkImg);
    }
  }

  // 5. OPTIONAL ALIGNMENT GRID (Preview only, never exported)
  if (showGrid) {
    drawAlignmentGrid(ctx, W, H, isMainSlot);
  }

  ctx.restore();
}

function drawCrispOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  haloWidth = 3.2
): void {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  ctx.lineWidth = haloWidth;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = "#0A0A0A";
  ctx.fillText(text, x, y);
  ctx.restore();
}

function renderSouvenirMiniaturOverlays(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  isMainSlot: boolean,
  meta: ProductMeta,
  template: TemplateConfig,
  assets: BrandAssets,
  loaded: LoadedImages
): void {
  // 1. Top-Left Product Code — Slot 1 (Foto Utama) ONLY, hidden on Gallery 2 & 3
  if (isMainSlot && template.showProductCode) {
    const codeLabel = formatProductCode(meta.categoryCode, meta.sequenceNumber);
    ctx.save();
    ctx.font = `700 38px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    drawCrispOutlinedText(ctx, codeLabel, 41, 62, 2.4);
    ctx.restore();
  }

  // 2. Top-Right SouvenirMiniatur Logo (all 3 slots, calibrated from live MP145/MC58 photos)
  if (loaded.colorLogoImg) {
    const maxW = 258;
    const maxH = 122;
    const ratio = Math.min(
      maxW / Math.max(1, loaded.colorLogoImg.naturalWidth),
      maxH / Math.max(1, loaded.colorLogoImg.naturalHeight)
    );
    const drawW = loaded.colorLogoImg.naturalWidth * ratio;
    const drawH = loaded.colorLogoImg.naturalHeight * ratio;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(loaded.colorLogoImg, W - 38 - drawW, 26, drawW, drawH);
    ctx.restore();
  }

  // 3. Center Horizontal Website Watermark ("www.souvenirminiatur.com") across ~55.2% height
  // Calibrated from real souvenirminiatur.com photos: neutral translucent gray visible on BOTH white studio & dark bases
  const watermarkText = (
    assets.watermarkText ?? DEFAULT_SOUVENIRMINIATUR_ASSETS.watermarkText
  ).trim();
  if (template.showWatermark && watermarkText.length > 0) {
    ctx.save();
    const maxWmWidth = W * 0.72;
    let fontSize = 50;
    ctx.font = `400 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
    const measured = ctx.measureText(watermarkText).width;
    if (measured > maxWmWidth) {
      fontSize = Math.max(24, Math.floor((fontSize * maxWmWidth) / measured));
      ctx.font = `400 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const wmY = Math.round(H * 0.552);
    ctx.fillStyle = "rgba(148, 148, 148, 0.36)";
    ctx.fillText(watermarkText, W / 2, wmY);
    ctx.restore();
  }

  // 4. Bottom-Left Contact Block ("call us now" italic underlined + 2 bold italic phone numbers)
  const callLabel = (
    assets.callLabel ?? DEFAULT_SOUVENIRMINIATUR_ASSETS.callLabel
  ).trim();
  const phone1 = (
    assets.whatsappNumber || DEFAULT_SOUVENIRMINIATUR_ASSETS.whatsappNumber
  ).trim();
  const phone2 = (
    assets.secondaryPhone ?? DEFAULT_SOUVENIRMINIATUR_ASSETS.secondaryPhone
  ).trim();

  ctx.save();
  ctx.textAlign = "left";
  ctx.textBaseline = "top";

  if (callLabel) {
    ctx.font = `italic 400 29px "Plus Jakarta Sans", sans-serif`;
    const labelX = 41;
    const labelY = 856;
    drawCrispOutlinedText(ctx, callLabel, labelX, labelY, 3.4);
    const labelWidth = ctx.measureText(callLabel).width;
    const underlineY = labelY + 32;
    // White halo under dark underline for dark close-ups
    ctx.beginPath();
    ctx.moveTo(labelX, underlineY);
    ctx.lineTo(labelX + labelWidth, underlineY);
    ctx.lineWidth = 4.2;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(labelX, underlineY);
    ctx.lineTo(labelX + labelWidth, underlineY);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#0A0A0A";
    ctx.stroke();
  }

  ctx.font = `italic 700 29px "Plus Jakarta Sans", sans-serif`;
  if (phone1) {
    drawCrispOutlinedText(ctx, phone1, 41, 905, 3.5);
  }
  if (phone2) {
    drawCrispOutlinedText(ctx, phone2, 41, 944, 3.5);
  }
  ctx.restore();

  // 5. Bottom-Right Email ("souvmin@gmail.com")
  const email = (assets.email ?? DEFAULT_SOUVENIRMINIATUR_ASSETS.email).trim();
  if (email) {
    ctx.save();
    ctx.font = `400 31px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    drawCrispOutlinedText(ctx, email, W - 41, 938, 3.4);
    ctx.restore();
  }

  // 6. Full-Width Bright Yellow Bottom Accent Bar (#FFD400, 12px tall)
  ctx.save();
  ctx.fillStyle = "#FFD400";
  ctx.fillRect(0, H - 12, W, 12);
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
  isMainSlot: boolean,
  isSouvenirMiniatur = false
): void {
  ctx.save();
  const safe = isSouvenirMiniatur
    ? {
        x: 64,
        y: 158,
        width: W - 128,
        height: H - 332,
        centerX: W / 2,
        centerY: 158 + (H - 332) / 2,
      }
    : getSlotSafeRect(isMainSlot, W, H);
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
    isMainSlot ? "Foto Utama" : "Foto Galeri",
    W / 2,
    safe.centerY - 12
  );
  ctx.font = `400 18px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText("Unggah foto di panel kiri", W / 2, safe.centerY + 22);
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
  quality = 0.9,
  companyId: CompanyId = "1souvenir"
): Promise<Blob> {
  const company = getCompanyById(companyId);
  const [productImg, watermarkImg, colorLogoImg] = await Promise.all([
    loadImageElement(slot.imageUrl),
    loadImageElement(resolveWatermarkLogoUrl(assets, companyId)).catch(() => null),
    loadImageElement(resolveColorLogoUrl(assets, companyId)).catch(() => null),
  ]);

  const canvas = document.createElement("canvas");
  canvas.width = company.canvas.width;
  canvas.height = company.canvas.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D tidak didukung pada browser ini.");

  renderSlotToCanvas(
    ctx,
    slot,
    meta,
    template,
    assets,
    { productImg, watermarkImg, colorLogoImg },
    { showBefore: false, showGrid: false, companyId }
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

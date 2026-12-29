/**
 * Crisp high-resolution Canvas 2D vector renderer for the default 1SOUVENIR brand identity:
 * - Hexagonal orange/amber ribbon "1/S" mark + "1SOUVENIR®" + "BETTER ENGAGEMENT"
 * - Both Colored (footer & gallery top-left) and Monochrome (center watermark) modes
 * - Crisp vector WhatsApp outline icon
 */

export function drawHexRibbonMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  monochrome: boolean
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const r = size / 2;

  // Outer rounded hexagon shape
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 90);
    pts.push([Math.cos(angle) * r, Math.sin(angle) * r]);
  }

  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const curr = pts[i];
    const next = pts[(i + 1) % 6];
    const prev = pts[(i + 5) % 6];
    const cornerRatio = 0.22;
    const p1x = curr[0] + (prev[0] - curr[0]) * cornerRatio;
    const p1y = curr[1] + (prev[1] - curr[1]) * cornerRatio;
    const p2x = curr[0] + (next[0] - curr[0]) * cornerRatio;
    const p2y = curr[1] + (next[1] - curr[1]) * cornerRatio;
    if (i === 0) {
      ctx.moveTo(p1x, p1y);
    } else {
      ctx.lineTo(p1x, p1y);
    }
    ctx.quadraticCurveTo(curr[0], curr[1], p2x, p2y);
  }
  ctx.closePath();

  if (monochrome) {
    ctx.fillStyle = "#6B7280";
    ctx.fill();
  } else {
    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, "#FFB020");
    grad.addColorStop(0.55, "#F58220");
    grad.addColorStop(1, "#DC6803");
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // Stylized white/cutout "1" / "S" ribbon inner stroke matching 1SOUVENIR mark
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Subtle darker facet ribbon on right side (colored mode only)
  if (!monochrome) {
    ctx.save();
    ctx.clip();
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, -r * 0.45);
    ctx.lineTo(r, r * 0.6);
    ctx.lineTo(-r * 0.15, r);
    ctx.closePath();
    ctx.fillStyle = "rgba(180, 68, 0, 0.16)";
    ctx.fill();
    ctx.restore();
  }

  // Inner dynamic diagonal S-1 negative-space slash
  ctx.strokeStyle = monochrome ? "rgba(255,255,255,0.85)" : "#FFFFFF";
  ctx.lineWidth = size * 0.135;

  ctx.beginPath();
  ctx.moveTo(-r * 0.26, -r * 0.34);
  ctx.lineTo(r * 0.08, -r * 0.52);
  ctx.lineTo(r * 0.08, r * 0.42);
  ctx.stroke();

  // Bottom subtle wing accent
  ctx.lineWidth = size * 0.095;
  ctx.beginPath();
  ctx.moveTo(-r * 0.34, r * 0.28);
  ctx.quadraticCurveTo(-r * 0.06, r * 0.56, r * 0.3, r * 0.18);
  ctx.stroke();

  ctx.restore();
}

export function drawDefaultBrandLogo(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  targetWidth: number,
  options: { monochrome: boolean }
): { width: number; height: number } {
  const { monochrome } = options;
  ctx.save();

  // Compute proportional dimensions relative to targetWidth
  const iconSize = targetWidth * 0.205;
  const gap = targetWidth * 0.036;
  const mainFontSize = targetWidth * 0.125;
  const subFontSize = targetWidth * 0.039;

  ctx.font = `800 ${mainFontSize}px "Plus Jakarta Sans", sans-serif`;
  const titleText = "1SOUVENIR";
  const titleMetrics = ctx.measureText(titleText);
  const totalWidth = iconSize + gap + titleMetrics.width;

  const startX = centerX - totalWidth / 2;
  const iconCx = startX + iconSize / 2;

  // Draw emblem
  drawHexRibbonMark(ctx, iconCx, centerY, iconSize, monochrome);

  // Draw "1SOUVENIR" wordmark
  const textX = startX + iconSize + gap;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = monochrome ? "#52525B" : "#1F2937";
  ctx.font = `800 ${mainFontSize}px "Plus Jakarta Sans", sans-serif`;
  const titleBaselineY = centerY + mainFontSize * 0.16;
  ctx.fillText(titleText, textX, titleBaselineY);

  // Small ® symbol
  ctx.font = `600 ${mainFontSize * 0.32}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = monochrome ? "#71717A" : "#6B7280";
  ctx.fillText("®", textX + titleMetrics.width + mainFontSize * 0.04, titleBaselineY - mainFontSize * 0.56);

  // Draw "BETTER ENGAGEMENT" tracked subtitle
  const subText = "BETTER ENGAGEMENT";
  ctx.font = `700 ${Math.max(7.5, subFontSize)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillStyle = monochrome ? "#71717A" : "#374151";
  const subY = titleBaselineY + Math.max(7.5, subFontSize) * 1.48;
  drawTrackedText(ctx, subText, textX, subY, titleMetrics.width * 0.99);

  ctx.restore();
  return { width: totalWidth, height: iconSize };
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  desiredWidth: number
): void {
  const chars = text.split("");
  const rawWidth = chars.reduce((sum, ch) => sum + ctx.measureText(ch).width, 0);
  const extraSpace = chars.length > 1 ? Math.max(0, (desiredWidth - rawWidth) / (chars.length - 1)) : 0;

  let cursorX = x;
  for (const ch of chars) {
    ctx.fillText(ch, cursorX, y);
    cursorX += ctx.measureText(ch).width + extraSpace;
  }
}

export function drawWhatsAppRow(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  phoneNumber: string,
  fontSize = 31
): void {
  const text = phoneNumber.trim();
  if (!text) return;

  ctx.save();
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
  const textWidth = ctx.measureText(text).width;
  const iconSize = fontSize * 0.96;
  const gap = fontSize * 0.28;
  const totalWidth = iconSize + gap + textWidth;
  const startX = centerX - totalWidth / 2;

  // Draw clean outline WhatsApp icon
  const r = iconSize / 2;
  const icx = startX + r;
  const icy = centerY;

  ctx.strokeStyle = "#111827";
  ctx.lineWidth = Math.max(2, fontSize * 0.085);
  ctx.beginPath();
  ctx.arc(icx, icy, r * 0.88, 0.72 * Math.PI, 2.48 * Math.PI);
  ctx.lineTo(icx - r * 0.88, icy + r * 0.88);
  ctx.closePath();
  ctx.stroke();

  // Inner phone receiver curve
  ctx.fillStyle = "#111827";
  ctx.beginPath();
  ctx.arc(icx - r * 0.24, icy - r * 0.2, r * 0.16, 0, Math.PI * 2);
  ctx.arc(icx + r * 0.24, icy + r * 0.22, r * 0.16, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#111827";
  ctx.lineWidth = Math.max(2, fontSize * 0.095);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(icx - r * 0.25, icy - r * 0.2);
  ctx.quadraticCurveTo(icx - r * 0.18, icy + r * 0.2, icx + r * 0.24, icy + r * 0.22);
  ctx.stroke();

  // Draw phone text
  ctx.fillStyle = "#111827";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(text, startX + iconSize + gap, centerY + 1);
  ctx.restore();
}

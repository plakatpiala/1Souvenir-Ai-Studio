import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Eye,
  Grid3X3,
  Loader2,
  RotateCcw,
} from "lucide-react";
import type {
  BrandAssets,
  PhotoSlot,
  ProductMeta,
  SlotIndex,
  TemplateConfig,
} from "../types/studio";
import {
  loadImageElement,
  renderSlotToCanvas,
  resolveColorLogoUrl,
  resolveWatermarkLogoUrl,
} from "../utils/canvasComposer";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  clamp,
  formatProductCode,
} from "../utils/studioLogic";

interface CenterCanvasStageProps {
  slots: PhotoSlot[];
  activeSlotIndex: SlotIndex;
  meta: ProductMeta;
  template: TemplateConfig;
  assets: BrandAssets;
  showBefore: boolean;
  showGrid: boolean;
  isAnalyzing: boolean;
  isDownloadingSingle: boolean;
  onSelectSlot: (index: SlotIndex) => void;
  onToggleBefore: () => void;
  onToggleGrid: () => void;
  onPanActiveSlot: (offsetX: number, offsetY: number) => void;
  onZoomActiveSlot: (scale: number) => void;
  onResetActivePosition: () => void;
  onDownloadCurrent: () => void;
}

const THUMB_LABELS: Record<SlotIndex, string> = {
  0: "Foto Utama",
  1: "Galeri 2",
  2: "Galeri 3",
};

interface MiniThumbCanvasProps {
  slot: PhotoSlot;
  meta: ProductMeta;
  template: TemplateConfig;
  assets: BrandAssets;
  isActive: boolean;
  onSelect: () => void;
}

function MiniThumbCanvas({
  slot,
  meta,
  template,
  assets,
  isActive,
  onSelect,
}: MiniThumbCanvasProps) {
  const thumbRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [productImg, watermarkImg, colorLogoImg] = await Promise.all([
          loadImageElement(slot.imageUrl),
          loadImageElement(resolveWatermarkLogoUrl(assets)).catch(() => null),
          loadImageElement(resolveColorLogoUrl(assets)).catch(() => null),
        ]);
        if (cancelled || !thumbRef.current) return;
        const ctx = thumbRef.current.getContext("2d");
        if (!ctx) return;

        ctx.save();
        ctx.scale(0.2, 0.2); // 1000x1250 -> 200x250 crisp thumbnail
        renderSlotToCanvas(
          ctx,
          slot,
          meta,
          template,
          assets,
          { productImg, watermarkImg, colorLogoImg },
          { showBefore: false, showGrid: false }
        );
        ctx.restore();
      } catch {
        // Fallback silently on transient image load issue
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [slot, meta, template, assets]);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={`Pilih preview ${THUMB_LABELS[slot.index]}`}
      aria-pressed={isActive}
      className="group flex flex-col items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000] rounded-lg"
    >
      <div
        className={`w-[56px] aspect-[4/5] rounded-md overflow-hidden transition-all bg-[#FFFFFF] ${
          isActive
            ? "ring-2 ring-[#FFA000] ring-offset-2 ring-offset-[#F5F6F8] shadow-xs"
            : "border border-[#E5E7EB] opacity-80 group-hover:opacity-100 group-hover:border-[#9CA3AF]"
        }`}
      >
        <canvas
          ref={thumbRef}
          width={200}
          height={250}
          className="w-full h-full block"
        />
      </div>
      <span
        className={`text-[11px] whitespace-nowrap transition-colors ${
          isActive
            ? "text-[#111827] font-bold"
            : "text-[#6B7280] font-medium group-hover:text-[#374151]"
        }`}
      >
        {THUMB_LABELS[slot.index]}
      </span>
    </button>
  );
}

export function CenterCanvasStage({
  slots,
  activeSlotIndex,
  meta,
  template,
  assets,
  showBefore,
  showGrid,
  isAnalyzing,
  isDownloadingSingle,
  onSelectSlot,
  onToggleBefore,
  onToggleGrid,
  onPanActiveSlot,
  onZoomActiveSlot,
  onResetActivePosition,
  onDownloadCurrent,
}: CenterCanvasStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeSlot = slots[activeSlotIndex];
  const productCode = formatProductCode(meta.categoryCode, meta.sequenceNumber);

  const [isDragging, setIsDragging] = useState(false);
  const dragOriginRef = useRef<{
    clientX: number;
    clientY: number;
    startOffsetX: number;
    startOffsetY: number;
  } | null>(null);

  // Render main 1000 x 1250 preview canvas whenever state updates
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [productImg, watermarkImg, colorLogoImg] = await Promise.all([
          loadImageElement(activeSlot.imageUrl),
          loadImageElement(resolveWatermarkLogoUrl(assets)).catch(() => null),
          loadImageElement(resolveColorLogoUrl(assets)).catch(() => null),
        ]);
        if (cancelled || !canvasRef.current) return;
        const ctx = canvasRef.current.getContext("2d");
        if (!ctx) return;

        renderSlotToCanvas(
          ctx,
          activeSlot,
          meta,
          template,
          assets,
          { productImg, watermarkImg, colorLogoImg },
          { showBefore, showGrid }
        );
      } catch {
        // Ignore transient load error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeSlot, meta, template, assets, showBefore, showGrid]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeSlot.imageUrl || showBefore) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startOffsetX: activeSlot.adjustments.offsetX,
      startOffsetY: activeSlot.adjustments.offsetY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDragging || !dragOriginRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / Math.max(1, rect.width);
    const scaleY = CANVAS_HEIGHT / Math.max(1, rect.height);

    const dx = (e.clientX - dragOriginRef.current.clientX) * scaleX;
    const dy = (e.clientY - dragOriginRef.current.clientY) * scaleY;

    const nextX = Math.round(clamp(dragOriginRef.current.startOffsetX + dx, -250, 250));
    const nextY = Math.round(clamp(dragOriginRef.current.startOffsetY + dy, -250, 250));
    onPanActiveSlot(nextX, nextY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsDragging(false);
      dragOriginRef.current = null;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (!activeSlot.imageUrl || showBefore) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.04 : -0.04;
      const nextScale = Number(clamp(activeSlot.adjustments.scale + delta, 0.5, 1.8).toFixed(2));
      onZoomActiveSlot(nextScale);
    }
  };

  return (
    <main className="studio-dot-grid flex-1 min-w-0 flex flex-col items-center justify-between px-4 py-4 overflow-y-auto">
      {/* Sleek 36px Floating Pill Canvas Toolbar */}
      <div className="h-9 inline-flex items-center gap-1 bg-[#FFFFFF]/95 backdrop-blur-xs border border-[#E5E7EB] rounded-full px-1.5 shadow-[0_1px_3px_rgba(17,24,39,0.06)] max-w-full">
        {/* View Toggles Group */}
        <div className="flex items-center gap-0.5 min-w-0">
          <button
            type="button"
            onClick={onToggleBefore}
            aria-pressed={showBefore}
            className={`inline-flex items-center gap-1.5 h-7 px-2.5 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
              showBefore
                ? "bg-[#111827] text-[#FFFFFF]"
                : "text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827]"
            }`}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span className="hidden sm:inline">
              {showBefore ? "Asli (Sebelum)" : "Sebelum / Sesudah"}
            </span>
            <span className="sm:hidden">{showBefore ? "Asli" : "Banding"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleGrid}
            aria-pressed={showGrid}
            className={`inline-flex items-center gap-1.5 h-7 px-2.5 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
              showGrid
                ? "bg-[#111827] text-[#FFFFFF]"
                : "text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827]"
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>
              Grid<span className="hidden sm:inline"> Bantu</span>
            </span>
          </button>
        </div>

        <span className="w-px h-4 bg-[#E5E7EB] mx-0.5 shrink-0" aria-hidden="true" />

        {/* Reset Action */}
        <button
          type="button"
          onClick={onResetActivePosition}
          disabled={!activeSlot.imageUrl}
          title="Kembalikan posisi & rotasi ke tengah"
          aria-label="Reset posisi foto"
          className="inline-flex items-center gap-1.5 h-7 px-2.5 text-xs font-medium text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] disabled:bg-transparent disabled:text-[#9CA3AF] disabled:hover:bg-transparent disabled:cursor-not-allowed rounded-full transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden sm:inline">Reset</span>
        </button>

        <span className="w-px h-4 bg-[#E5E7EB] mx-0.5 shrink-0" aria-hidden="true" />

        {/* Single Download Action */}
        <button
          type="button"
          onClick={onDownloadCurrent}
          disabled={!activeSlot.imageUrl || isDownloadingSingle}
          className="studio-btn-secondary inline-flex items-center gap-1.5 h-7 px-3 text-xs font-semibold rounded-full cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FFA000]"
        >
          {isDownloadingSingle ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Download className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
          )}
          <span className="hidden sm:inline">Download Foto Ini</span>
          <span className="sm:hidden">Unduh</span>
        </button>
      </div>

      {/* Live 4:5 Studio Artboard Canvas */}
      <div className="my-3.5 flex flex-col items-center justify-center w-full">
        <div className="studio-artboard-frame relative w-full max-w-[440px] aspect-[4/5] rounded-xl overflow-hidden bg-[#FFFFFF]">
          <canvas
            ref={canvasRef}
            data-testid="studio-main-canvas"
            data-slot-index={activeSlotIndex}
            data-template-mode={activeSlotIndex === 0 ? "main" : "gallery"}
            data-has-image={Boolean(activeSlot.imageUrl)}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onWheel={handleWheel}
            className={`w-full h-full block touch-none select-none ${
              activeSlot.imageUrl && !showBefore
                ? isDragging
                  ? "cursor-grabbing"
                  : "cursor-grab"
                : "cursor-default"
            }`}
          />
        </div>

        {/* Minimalist Neutral Monospace Metadata */}
        <div
          data-testid="canvas-metadata-line"
          className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono text-[11px] text-[#6B7280] tabular-nums"
        >
          {isAnalyzing && (
            <>
              <span
                data-testid="canvas-detecting-status"
                className="inline-flex items-center gap-1.5 font-sans font-medium text-[#374151] whitespace-nowrap"
              >
                <Loader2 className="w-3 h-3 animate-spin text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
                Menganalisis...
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="font-medium whitespace-nowrap">{productCode}</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">1000 × 1250 px</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">4:5</span>
        </div>
      </div>

      {/* 3-Thumbnail Gallery Switcher */}
      <div
        className="flex items-start justify-center gap-3.5 pb-1"
        aria-label="Switcher Galeri 3 Foto Produk"
      >
        {slots.map((slot) => (
          <MiniThumbCanvas
            key={slot.id}
            slot={slot}
            meta={meta}
            template={template}
            assets={assets}
            isActive={slot.index === activeSlotIndex}
            onSelect={() => onSelectSlot(slot.index)}
          />
        ))}
      </div>
    </main>
  );
}

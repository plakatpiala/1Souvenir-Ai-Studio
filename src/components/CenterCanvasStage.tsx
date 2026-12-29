import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  Eye,
  Grid3X3,
  Loader2,
  Move,
  RotateCcw,
  Sparkles,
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
import { CANVAS_HEIGHT, CANVAS_WIDTH, clamp } from "../utils/studioLogic";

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
      className={`group flex flex-col items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA000] rounded-lg`}
    >
      <div
        className={`w-[60px] h-[75px] rounded-lg overflow-hidden border-2 transition-all bg-[#FFFFFF] ${
          isActive
            ? "border-[#FFA000] shadow-xs"
            : "border-[#E5E7EB] opacity-75 group-hover:opacity-100 group-hover:border-[#9CA3AF]"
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
        className={`text-[11px] font-medium whitespace-nowrap ${
          isActive ? "text-[#111827] font-semibold" : "text-[#6B7280]"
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
    <main className="flex-1 min-w-0 bg-[#F4F5F7] flex flex-col items-center justify-between px-4 py-4 overflow-y-auto">
      {/* Floating Canvas Toolbar */}
      <div className="w-full max-w-[540px] flex items-center justify-between gap-1.5 bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl px-2 py-1.5 shadow-xs">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={onToggleBefore}
            aria-pressed={showBefore}
            className={`inline-flex items-center gap-1.5 h-8 px-2 sm:px-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              showBefore
                ? "bg-[#111827] text-[#FFFFFF]"
                : "text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827]"
            }`}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">
              {showBefore ? "Asli (Sebelum)" : "Sebelum / Sesudah"}
            </span>
            <span className="sm:hidden">{showBefore ? "Asli" : "Banding"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleGrid}
            aria-pressed={showGrid}
            className={`inline-flex items-center gap-1.5 h-8 px-2 sm:px-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              showGrid
                ? "bg-[#FEF3C7] text-[#92400E]"
                : "text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827]"
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Grid</span>
            <span className="hidden sm:inline">Bantu</span>
          </button>

          <button
            type="button"
            onClick={onResetActivePosition}
            disabled={!activeSlot.imageUrl}
            title="Kembalikan posisi & rotasi ke tengah"
            aria-label="Reset posisi foto"
            className="inline-flex items-center gap-1 h-8 px-2 text-xs font-medium text-[#4B5563] hover:text-[#111827] hover:bg-[#F3F4F6] disabled:opacity-40 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Reset</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onDownloadCurrent}
          disabled={!activeSlot.imageUrl || isDownloadingSingle}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 text-xs font-semibold text-[#111827] bg-[#F9FAFB] border border-[#E5E7EB] hover:border-[#D1D5DB] hover:bg-[#F3F4F6] disabled:opacity-45 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {isDownloadingSingle ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">Download Foto Ini</span>
          <span className="sm:hidden">Unduh</span>
        </button>
      </div>

      {/* Live 4:5 Studio Canvas Frame */}
      <div className="my-3.5 flex flex-col items-center justify-center w-full">
        <div className="relative w-full max-w-[440px] aspect-[4/5] rounded-xl overflow-hidden bg-[#FFFFFF] border border-[#E5E7EB] shadow-sm">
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

        {/* Quiet Metadata Line + Auto-Detected Plaque Type below Canvas */}
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-[#6B7280]">
          {isAnalyzing ? (
            <span
              data-testid="canvas-detecting-status"
              className="inline-flex items-center gap-1.5 font-semibold text-[#92400E] whitespace-nowrap"
            >
              <Loader2 className="w-3 h-3 animate-spin text-[#FFA000]" aria-hidden="true" />
              Mendeteksi jenis plakat otomatis...
            </span>
          ) : meta.detectedPlaqueType ? (
            <span
              data-testid="canvas-detected-plaque"
              className="inline-flex items-center gap-1 font-semibold text-[#92400E] whitespace-nowrap"
            >
              <Sparkles className="w-3 h-3 text-[#FFA000]" aria-hidden="true" />
              {meta.detectedPlaqueType} ({meta.categoryCode})
            </span>
          ) : (
            <span className="font-semibold text-[#374151] whitespace-nowrap">
              {activeSlotIndex === 0 ? "Template Foto Utama" : `Template Foto Galeri ${activeSlotIndex + 1}`}
            </span>
          )}
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums whitespace-nowrap">1000 × 1250 px (4:5)</span>
          {activeSlot.imageUrl && !showBefore && (
            <>
              <span className="hidden sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[#6B7280] whitespace-nowrap">
                <Move className="w-3 h-3" aria-hidden="true" />
                Tarik kanvas untuk geser
              </span>
            </>
          )}
        </div>
      </div>

      {/* WooCommerce-Style 3-Thumbnail Gallery Switcher */}
      <div
        className="flex items-start justify-center gap-3 pb-1"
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

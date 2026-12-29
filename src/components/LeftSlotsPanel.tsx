import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpToLine,
  CheckCircle2,
  FolderArchive,
  GripVertical,
  ImagePlus,
  Loader2,
  Sparkles,
  SunMedium,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { PhotoSlot, ProductBatchItem, SlotIndex } from "../types/studio";
import { formatProductCode } from "../utils/studioLogic";

interface LeftSlotsPanelProps {
  slots: PhotoSlot[];
  activeSlotIndex: SlotIndex;
  batchItems: ProductBatchItem[];
  activeProductId: string;
  isExtractingZip: boolean;
  isAnalyzing: boolean;
  detectedPlaqueType?: string;
  aiSummary: string;
  aiError: string | null;
  allAutoBrighten: boolean;
  onSelectProduct: (productId: string) => void;
  onRemoveProduct: (productId: string) => void;
  onSelectSlot: (index: SlotIndex) => void;
  onUploadFiles: (files: FileList | File[], targetSlot?: SlotIndex) => void;
  onSwapToMain: (fromIndex: 1 | 2) => void;
  onReorderSlots: (fromIndex: SlotIndex, toIndex: SlotIndex) => void;
  onRemoveSlot: (index: SlotIndex) => void;
  onAnalyzeAll: () => void;
  onToggleAllAutoBrighten: (enabled: boolean) => void;
}

const SLOT_LABELS: Record<SlotIndex, { short: string; desc: string }> = {
  0: { short: "UTAMA", desc: "Kode produk + footer logo & WA" },
  1: { short: "GALERI 2", desc: "Logo kiri atas, tanpa footer" },
  2: { short: "GALERI 3", desc: "Logo kiri atas, tanpa footer" },
};

export function LeftSlotsPanel({
  slots,
  activeSlotIndex,
  batchItems,
  activeProductId,
  isExtractingZip,
  isAnalyzing,
  detectedPlaqueType,
  aiSummary,
  aiError,
  allAutoBrighten,
  onSelectProduct,
  onRemoveProduct,
  onSelectSlot,
  onUploadFiles,
  onSwapToMain,
  onReorderSlots,
  onRemoveSlot,
  onAnalyzeAll,
  onToggleAllAutoBrighten,
}: LeftSlotsPanelProps) {
  const multiInputRef = useRef<HTMLInputElement | null>(null);
  const singleInputRef = useRef<HTMLInputElement | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<SlotIndex>(0);
  const [isDraggingOverDropzone, setIsDraggingOverDropzone] = useState(false);
  const [draggedSlot, setDraggedSlot] = useState<SlotIndex | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<SlotIndex | null>(null);

  const populatedCount = slots.filter((s) => Boolean(s.imageUrl)).length;
  const hasMultipleBatch = batchItems.length > 1;
  const analyzingBatchCount = batchItems.filter(
    (item) => item.status === "analyzing" || item.status === "queued"
  ).length;

  const handleDropzoneDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOverDropzone(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const triggerReplaceSlot = (idx: SlotIndex) => {
    setReplaceTarget(idx);
    if (singleInputRef.current) {
      singleInputRef.current.value = "";
      singleInputRef.current.click();
    }
  };

  return (
    <aside
      aria-label="Manajemen Set 3 Foto Produk"
      className="w-full lg:w-[280px] shrink-0 bg-[#FFFFFF] border-b lg:border-b-0 lg:border-r border-[#E5E7EB] flex flex-col h-full overflow-y-auto"
    >
      <div className="p-4 flex flex-col gap-4">
        {/* Section Heading */}
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold tracking-tight text-[#111827]">
            Set 3 Foto Produk
          </h2>
          <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
            {populatedCount}/3 terisi
          </span>
        </div>

        {/* Multi-upload & .ZIP Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOverDropzone(true);
          }}
          onDragLeave={() => setIsDraggingOverDropzone(false)}
          onDrop={handleDropzoneDrop}
          className={`rounded-xl border border-dashed p-3.5 text-center transition-colors ${
            isDraggingOverDropzone
              ? "border-[#FFA000] bg-[#FFA000]/5"
              : "border-[#D1D5DB] bg-[#F9FAFB] hover:border-[#9CA3AF]"
          }`}
        >
          <input
            ref={multiInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,.zip,application/zip,application/x-zip-compressed"
            multiple
            className="hidden"
            aria-label="Unggah foto produk atau file ZIP sekaligus"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(e.target.files);
                e.target.value = "";
              }
            }}
          />
          <input
            ref={singleInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            aria-label="Ganti foto pada slot terpilih"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(e.target.files, replaceTarget);
                e.target.value = "";
              }
            }}
          />

          <button
            type="button"
            disabled={isExtractingZip}
            onClick={() => multiInputRef.current?.click()}
            className="w-full flex flex-col items-center gap-1.5 cursor-pointer disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-[#FFA000] rounded-lg py-1"
          >
            <div className="w-8 h-8 rounded-lg bg-[#FFFFFF] border border-[#E5E7EB] flex items-center justify-center text-[#374151]">
              {isExtractingZip ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#FFA000]" aria-hidden="true" />
              ) : (
                <Upload className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
            <span className="text-xs font-semibold text-[#111827]">
              {isExtractingZip ? "Mengekstrak File .ZIP..." : "Unggah Foto atau .ZIP"}
            </span>
            <span className="text-[11px] text-[#6B7280] leading-snug">
              JPG, PNG, WEBP, atau .ZIP banyak gambar — deteksi jenis plakat otomatis
            </span>
          </button>
        </div>

        {/* Multi-Product Batch Queue (shown when ZIP / multi-upload produces 2+ products) */}
        {hasMultipleBatch && (
          <div
            data-testid="batch-product-queue"
            className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-2.5 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <FolderArchive className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />
                <span className="text-[11px] font-bold text-[#111827] truncate">
                  Antrean Batch ({batchItems.length} Produk)
                </span>
              </div>
              {analyzingBatchCount > 0 && (
                <span className="text-[10px] font-medium text-[#B45309] whitespace-nowrap">
                  AI memproses...
                </span>
              )}
            </div>

            <div
              role="list"
              aria-label="Daftar Produk dalam Batch ZIP"
              className="flex flex-col gap-1 max-h-44 overflow-y-auto pr-0.5"
            >
              {batchItems.map((item, idx) => {
                const active = item.id === activeProductId;
                const thumb = item.slots.find((s) => Boolean(s.imageUrl))?.imageUrl;
                const count = item.slots.filter((s) => Boolean(s.imageUrl)).length;
                const code = formatProductCode(item.meta.categoryCode, item.meta.sequenceNumber);

                return (
                  <div
                    key={item.id}
                    role="listitem"
                    className={`rounded-lg border flex items-center gap-2 p-1.5 transition-colors ${
                      active
                        ? "border-[#FFA000] bg-[#FFFFFF]"
                        : "border-transparent bg-[#FFFFFF]/70 hover:border-[#D1D5DB]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProduct(item.id)}
                      className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                    >
                      <div className="w-8 h-10 rounded overflow-hidden bg-[#F4F5F7] border border-[#E5E7EB] shrink-0 flex items-center justify-center">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={`Produk ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImagePlus className="w-3 h-3 text-[#9CA3AF]" aria-hidden="true" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-[#111827] tabular-nums">
                            {code}
                          </span>
                          <span className="text-[10px] text-[#9CA3AF]">·</span>
                          <span className="text-[10px] text-[#6B7280] tabular-nums">
                            {count} foto
                          </span>
                        </div>
                        <p className="text-[11px] font-medium text-[#374151] truncate">
                          {item.meta.detectedPlaqueType || item.label}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {item.status === "analyzing" || item.status === "queued" ? (
                          <Loader2
                            className="w-3.5 h-3.5 animate-spin text-[#FFA000]"
                            aria-label="Sedang mendeteksi"
                          />
                        ) : item.status === "done" ? (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-[#16A34A]"
                            aria-label="Terdeteksi"
                          />
                        ) : item.status === "error" ? (
                          <AlertCircle
                            className="w-3.5 h-3.5 text-[#DC2626]"
                            aria-label="Gagal deteksi"
                          />
                        ) : null}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onRemoveProduct(item.id)}
                      aria-label={`Hapus ${item.label} dari antrean`}
                      className="p-1 text-[#9CA3AF] hover:text-[#DC2626] rounded hover:bg-[#FEF2F2] transition-colors cursor-pointer shrink-0"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3 Slot Cards */}
        <div className="flex flex-col gap-2" role="list" aria-label="Daftar 3 Slot Foto">
          {slots.map((slot) => {
            const isSelected = activeSlotIndex === slot.index;
            const info = SLOT_LABELS[slot.index];
            const isDropTarget = dragOverSlot === slot.index && draggedSlot !== slot.index;

            return (
              <div
                key={slot.id}
                role="listitem"
                draggable={Boolean(slot.imageUrl)}
                onDragStart={() => setDraggedSlot(slot.index)}
                onDragEnd={() => {
                  setDraggedSlot(null);
                  setDragOverSlot(null);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggedSlot !== null && draggedSlot !== slot.index) {
                    setDragOverSlot(slot.index);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverSlot === slot.index) setDragOverSlot(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                    onUploadFiles(e.dataTransfer.files, slot.index);
                  } else if (draggedSlot !== null && draggedSlot !== slot.index) {
                    onReorderSlots(draggedSlot, slot.index);
                  }
                  setDraggedSlot(null);
                  setDragOverSlot(null);
                }}
                className={`rounded-xl border transition-colors ${
                  isDropTarget
                    ? "border-[#FFA000] bg-[#FFFBEB]"
                    : isSelected
                    ? "border-[#FFA000] bg-[#FFFBF2]"
                    : "border-[#E5E7EB] bg-[#FFFFFF] hover:border-[#D1D5DB]"
                }`}
              >
                <div className="p-2.5 flex items-start gap-2.5">
                  {/* Drag handle */}
                  <div
                    className="pt-1 text-[#9CA3AF] cursor-grab active:cursor-grabbing shrink-0"
                    title="Tarik untuk menukar urutan slot"
                    aria-hidden="true"
                  >
                    <GripVertical className="w-3.5 h-3.5" />
                  </div>

                  {/* Selectable Thumbnail + Info */}
                  <button
                    type="button"
                    onClick={() => onSelectSlot(slot.index)}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA000] rounded"
                  >
                    <div className="w-12 h-15 shrink-0 rounded-md overflow-hidden border border-[#E5E7EB] bg-[#F4F5F7] flex items-center justify-center">
                      {slot.imageUrl ? (
                        <img
                          src={slot.imageUrl}
                          alt={`Foto ${info.short}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImagePlus className="w-4 h-4 text-[#9CA3AF]" aria-hidden="true" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-[11px] font-bold tracking-wide ${
                            slot.index === 0 ? "text-[#B45309]" : "text-[#374151]"
                          }`}
                        >
                          {info.short}
                        </span>
                        <span className="text-[11px] text-[#9CA3AF]" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-[10px] text-[#6B7280] tabular-nums">
                          #{slot.index + 1}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B7280] truncate mt-0.5">
                        {slot.fileName || info.desc}
                      </p>
                      {slot.imageUrl && (
                        <p className="font-mono text-[10px] text-[#9CA3AF] mt-0.5 tabular-nums">
                          {slot.naturalWidth}×{slot.naturalHeight}
                        </p>
                      )}
                    </div>
                  </button>
                </div>

                {/* Slot Quick Action Strip */}
                <div className="px-2.5 pb-2 pt-1 border-t border-[#F3F4F6] flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => triggerReplaceSlot(slot.index)}
                      className="text-[11px] font-medium text-[#4B5563] hover:text-[#111827] px-1.5 py-0.5 rounded hover:bg-[#F3F4F6] transition-colors cursor-pointer"
                    >
                      {slot.imageUrl ? "Ganti" : "Pilih Foto"}
                    </button>

                    {slot.index !== 0 && slot.imageUrl && (
                      <button
                        type="button"
                        onClick={() => onSwapToMain(slot.index as 1 | 2)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309] hover:text-[#92400E] px-1.5 py-0.5 rounded hover:bg-[#FEF3C7] transition-colors cursor-pointer"
                      >
                        <ArrowUpToLine className="w-3 h-3" aria-hidden="true" />
                        Jadikan Utama
                      </button>
                    )}
                  </div>

                  {slot.imageUrl && (
                    <button
                      type="button"
                      onClick={() => onRemoveSlot(slot.index)}
                      aria-label={`Hapus foto ${info.short}`}
                      className="p-1 text-[#9CA3AF] hover:text-[#DC2626] rounded hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* AI Auto-Detect Status & Manual Re-Run CTA */}
        <div className="pt-1 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onAnalyzeAll}
            disabled={populatedCount === 0 || isAnalyzing}
            className="w-full h-10 px-3.5 rounded-lg bg-[#111827] hover:bg-[#1F2937] disabled:opacity-45 disabled:cursor-not-allowed text-[#FFFFFF] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000]"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#FFA000]" aria-hidden="true" />
                <span>Mendeteksi Jenis Plakat...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-[#FFA000]" aria-hidden="true" />
                <span>
                  {detectedPlaqueType
                    ? `Analisis Ulang AI (${populatedCount} Foto)`
                    : `Deteksi & Proses AI (${populatedCount > 0 ? populatedCount : 3} Foto)`}
                </span>
              </>
            )}
          </button>

          <p className="text-[11px] text-[#6B7280] leading-relaxed">
            Otomatis berjalan saat unggah: deteksi jenis plakat, luruskan foto, atur posisi tengah 100%, dan buat SEO slug.
          </p>

          {/* AI Result Summary or Real Error Feedback */}
          {aiError && (
            <div
              role="alert"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[11px] text-[#991B1B] leading-relaxed"
            >
              {aiError}
            </div>
          )}

          {!aiError && (detectedPlaqueType || aiSummary) && (
            <div
              data-testid="left-detected-plaque"
              className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-[11px] text-[#374151] leading-relaxed flex flex-col gap-1"
            >
              {detectedPlaqueType && (
                <div className="font-semibold text-[#111827]">
                  Terdeteksi: <span className="text-[#B45309]">{detectedPlaqueType}</span>
                </div>
              )}
              {aiSummary && <p>{aiSummary}</p>}
            </div>
          )}
        </div>

        {/* Fast Local Auto-Brighten Toggle */}
        <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
              <SunMedium className="w-3.5 h-3.5 text-[#FFA000] shrink-0" aria-hidden="true" />
              <span className="truncate">Auto-Brighten Studio</span>
            </div>
            <p className="text-[11px] text-[#6B7280] mt-0.5 leading-snug">
              Mode lokal instan untuk foto berlatar terang
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={allAutoBrighten}
            aria-label="Aktifkan Auto-Brighten Studio Lokal untuk semua foto"
            onClick={() => onToggleAllAutoBrighten(!allAutoBrighten)}
            className={`w-9 h-5 rounded-full transition-colors p-0.5 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA000] ${
              allAutoBrighten ? "bg-[#FFA000]" : "bg-[#D1D5DB]"
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-[#FFFFFF] shadow-xs transition-transform ${
                allAutoBrighten ? "translate-x-4" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>
    </aside>
  );
}

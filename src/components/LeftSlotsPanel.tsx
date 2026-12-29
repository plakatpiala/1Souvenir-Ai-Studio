import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpToLine,
  CheckCircle2,
  FolderArchive,
  GripVertical,
  ImagePlus,
  Loader2,
  RefreshCw,
  Trash2,
  Upload,
  Wand2,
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
  aiSummary: string;
  aiError: string | null;
  onSelectProduct: (productId: string) => void;
  onRemoveProduct: (productId: string) => void;
  onSelectSlot: (index: SlotIndex) => void;
  onUploadFiles: (files: FileList | File[], targetSlot?: SlotIndex) => void;
  onSwapToMain: (fromIndex: 1 | 2) => void;
  onReorderSlots: (fromIndex: SlotIndex, toIndex: SlotIndex) => void;
  onRemoveSlot: (index: SlotIndex) => void;
  onAnalyzeAll: () => void;
}

const SLOT_LABELS: Record<SlotIndex, { short: string; desc: string }> = {
  0: { short: "UTAMA", desc: "Klik untuk pilih foto" },
  1: { short: "GALERI 2", desc: "Klik untuk pilih foto" },
  2: { short: "GALERI 3", desc: "Klik untuk pilih foto" },
};

export function LeftSlotsPanel({
  slots,
  activeSlotIndex,
  batchItems,
  activeProductId,
  isExtractingZip,
  isAnalyzing,
  aiSummary,
  aiError,
  onSelectProduct,
  onRemoveProduct,
  onSelectSlot,
  onUploadFiles,
  onSwapToMain,
  onReorderSlots,
  onRemoveSlot,
  onAnalyzeAll,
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
      className="w-full lg:w-[280px] shrink-0 bg-[#FFFFFF] border-b lg:border-b-0 lg:border-r border-[#EAECEF] flex flex-col h-full overflow-y-auto"
    >
      <div className="p-4 flex flex-col gap-3.5">
        {/* Section Heading */}
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B7280]">
            Set 3 Foto Produk
          </h2>
          <span className="font-mono text-[11px] font-medium text-[#6B7280] tabular-nums">
            {populatedCount}/3 terisi
          </span>
        </div>

        {/* Compact Multi-upload & .ZIP Dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDraggingOverDropzone(true);
          }}
          onDragLeave={() => setIsDraggingOverDropzone(false)}
          onDrop={handleDropzoneDrop}
          className={`rounded-xl border border-dashed px-3 py-2.5 transition-colors ${
            isDraggingOverDropzone
              ? "border-[#FFA000] bg-[#FFFBF2]"
              : "border-[#D1D5DB] bg-[#FAFAFB] hover:border-[#9CA3AF] hover:bg-[#F5F6F8]"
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
            className="w-full flex items-center gap-2.5 text-left cursor-pointer disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-[#FFA000] rounded-lg py-0.5"
          >
            <div className="w-8 h-8 rounded-lg bg-[#FFFFFF] border border-[#E5E7EB] shadow-xs flex items-center justify-center text-[#374151] shrink-0">
              {isExtractingZip ? (
                <Loader2
                  className="w-4 h-4 animate-spin text-[#FFA000]"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              ) : (
                <Upload className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-[#111827] leading-tight">
                {isExtractingZip ? "Mengekstrak .ZIP..." : "Unggah Foto atau .ZIP"}
              </span>
              <span className="block text-[11px] text-[#6B7280] mt-0.5">
                JPG, PNG, WEBP, atau .ZIP
              </span>
            </div>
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
                <FolderArchive
                  className="w-3.5 h-3.5 text-[#B45309] shrink-0"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span className="text-[11px] font-semibold text-[#111827] truncate">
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
                        ? "border-[#FFA000] bg-[#FFFFFF] shadow-xs"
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
                          <ImagePlus
                            className="w-3 h-3 text-[#9CA3AF]"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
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
                            strokeWidth={1.75}
                            aria-label="Sedang mendeteksi"
                          />
                        ) : item.status === "done" ? (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-[#16A34A]"
                            strokeWidth={1.75}
                            aria-label="Terdeteksi"
                          />
                        ) : item.status === "error" ? (
                          <AlertCircle
                            className="w-3.5 h-3.5 text-[#DC2626]"
                            strokeWidth={1.75}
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
                      <X className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 3 Compact Slot Cards */}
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
                className={`group rounded-xl border transition-all ${
                  isDropTarget
                    ? "border-[#FFA000] bg-[#FFFBF2] ring-2 ring-[#FFA000]/20"
                    : isSelected
                    ? "border-[#FFA000] bg-[#FFFBF2] shadow-[0_1px_2px_rgba(255,160,0,0.08)]"
                    : "border-[#E5E7EB] bg-[#FFFFFF] hover:border-[#D1D5DB] hover:bg-[#FAFAFB]"
                }`}
              >
                <div className="px-2 py-2 flex items-center gap-1.5">
                  {/* Vertically centered 6-dot Drag Handle */}
                  <div
                    className={`flex items-center justify-center shrink-0 transition-colors ${
                      slot.imageUrl
                        ? "text-[#9CA3AF] group-hover:text-[#6B7280] cursor-grab active:cursor-grabbing"
                        : "text-[#D1D5DB]"
                    }`}
                    title={slot.imageUrl ? "Tarik untuk menukar urutan slot" : undefined}
                    aria-hidden="true"
                  >
                    <GripVertical className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </div>

                  {/* Clickable Thumbnail + Info (selects slot; triggers upload immediately if empty) */}
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSlot(slot.index);
                      if (!slot.imageUrl) {
                        triggerReplaceSlot(slot.index);
                      }
                    }}
                    className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA000] rounded-md"
                  >
                    <div
                      className={`w-10 h-[50px] shrink-0 rounded-md overflow-hidden border flex items-center justify-center transition-colors ${
                        slot.imageUrl
                          ? "border-[#E5E7EB] bg-[#F5F6F8]"
                          : "border-dashed border-[#D1D5DB] bg-[#F9FAFB] group-hover:border-[#9CA3AF]"
                      }`}
                    >
                      {slot.imageUrl ? (
                        <img
                          src={slot.imageUrl}
                          alt={`Foto ${info.short}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ImagePlus
                          className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[#6B7280] transition-colors"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span
                          className={`text-[11px] font-semibold tracking-wide whitespace-nowrap ${
                            slot.index === 0 ? "text-[#B45309]" : "text-[#374151]"
                          }`}
                        >
                          {info.short}
                        </span>
                        <span className="text-[10px] text-[#D1D5DB] shrink-0" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono text-[10px] text-[#6B7280] tabular-nums whitespace-nowrap shrink-0">
                          #{slot.index + 1}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B7280] truncate mt-0.5 leading-snug">
                        {slot.fileName || info.desc}
                      </p>
                      {slot.imageUrl && (
                        <p className="font-mono text-[10px] text-[#9CA3AF] mt-0.5 tabular-nums leading-none">
                          {slot.naturalWidth}×{slot.naturalHeight}
                        </p>
                      )}
                    </div>
                  </button>

                  {/* Compact Right-Side Quick Actions */}
                  {slot.imageUrl ? (
                    <div className="flex items-center gap-0.5 shrink-0 opacity-80 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      {slot.index !== 0 && (
                        <button
                          type="button"
                          onClick={() => onSwapToMain(slot.index as 1 | 2)}
                          title="Jadikan Foto Utama"
                          aria-label={`Jadikan ${info.short} sebagai Foto Utama`}
                          className="p-1 text-[#B45309] hover:text-[#92400E] hover:bg-[#FEF3C7] rounded-md transition-colors cursor-pointer"
                        >
                          <ArrowUpToLine className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => triggerReplaceSlot(slot.index)}
                        title="Ganti foto"
                        aria-label={`Ganti foto ${info.short}`}
                        className="p-1 text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-md transition-colors cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveSlot(slot.index)}
                        title="Hapus foto"
                        aria-label={`Hapus foto ${info.short}`}
                        className="p-1 text-[#9CA3AF] hover:text-[#DC2626] hover:bg-[#FEF2F2] rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSlot(slot.index);
                        triggerReplaceSlot(slot.index);
                      }}
                      className="text-[11px] font-medium text-[#6B7280] group-hover:text-[#111827] px-2 py-1 rounded-md hover:bg-[#F3F4F6] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      Pilih
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* AI Auto-Detect CTA */}
        <div className="pt-1 flex flex-col gap-2">
          <button
            type="button"
            onClick={onAnalyzeAll}
            disabled={populatedCount === 0 || isAnalyzing}
            className="studio-btn-primary w-full h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000]"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-[15px] h-[15px] animate-spin" strokeWidth={1.75} aria-hidden="true" />
                <span>Mendeteksi Jenis Plakat...</span>
              </>
            ) : (
              <>
                <Wand2 className="w-[15px] h-[15px]" strokeWidth={1.75} aria-hidden="true" />
                <span>
                  Luruskan &amp; Analisis AI ({populatedCount > 0 ? populatedCount : 3} Foto)
                </span>
              </>
            )}
          </button>

          {/* AI Error Feedback */}
          {aiError && (
            <div
              role="alert"
              className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[11px] text-[#991B1B] leading-relaxed"
            >
              {aiError}
            </div>
          )}

          {!aiError && aiSummary && (
            <div
              data-testid="left-detected-plaque"
              className="rounded-lg border border-[#EAECEF] bg-[#F9FAFB] px-3 py-2 text-[11px] text-[#4B5563] leading-relaxed"
            >
              {aiSummary}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

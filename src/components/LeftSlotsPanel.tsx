import React, { useRef, useState } from "react";
import {
  ArrowUpToLine,
  GripVertical,
  ImagePlus,
  Loader2,
  Sparkles,
  SunMedium,
  Trash2,
  Upload,
} from "lucide-react";
import type { PhotoSlot, SlotIndex } from "../types/studio";

interface LeftSlotsPanelProps {
  slots: PhotoSlot[];
  activeSlotIndex: SlotIndex;
  isAnalyzing: boolean;
  aiSummary: string;
  aiError: string | null;
  allAutoBrighten: boolean;
  onSelectSlot: (index: SlotIndex) => void;
  onUploadFiles: (files: FileList | File[], targetSlot?: SlotIndex) => void;
  onSwapToMain: (fromIndex: 1 | 2) => void;
  onReorderSlots: (fromIndex: SlotIndex, toIndex: SlotIndex) => void;
  onRemoveSlot: (index: SlotIndex) => void;
  onAnalyzeAll: () => void;
  onToggleAllAutoBrighten: (enabled: boolean) => void;
  onLoadSampleSet: () => void;
}

const SLOT_LABELS: Record<SlotIndex, { short: string; desc: string }> = {
  0: { short: "UTAMA", desc: "Kode produk + footer logo & WA" },
  1: { short: "GALERI 2", desc: "Logo kiri atas, tanpa footer" },
  2: { short: "GALERI 3", desc: "Logo kiri atas, tanpa footer" },
};

export function LeftSlotsPanel({
  slots,
  activeSlotIndex,
  isAnalyzing,
  aiSummary,
  aiError,
  allAutoBrighten,
  onSelectSlot,
  onUploadFiles,
  onSwapToMain,
  onReorderSlots,
  onRemoveSlot,
  onAnalyzeAll,
  onToggleAllAutoBrighten,
  onLoadSampleSet,
}: LeftSlotsPanelProps) {
  const multiInputRef = useRef<HTMLInputElement | null>(null);
  const singleInputRef = useRef<HTMLInputElement | null>(null);
  const [replaceTarget, setReplaceTarget] = useState<SlotIndex>(0);
  const [isDraggingOverDropzone, setIsDraggingOverDropzone] = useState(false);
  const [draggedSlot, setDraggedSlot] = useState<SlotIndex | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<SlotIndex | null>(null);

  const populatedCount = slots.filter((s) => Boolean(s.imageUrl)).length;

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

        {/* Multi-upload Dropzone */}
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
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            aria-label="Unggah 3 foto produk sekaligus"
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
            onClick={() => multiInputRef.current?.click()}
            className="w-full flex flex-col items-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA000] rounded-lg py-1"
          >
            <div className="w-8 h-8 rounded-lg bg-[#FFFFFF] border border-[#E5E7EB] flex items-center justify-center text-[#374151]">
              <Upload className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="text-xs font-semibold text-[#111827]">
              Unggah 3 Foto Sekaligus
            </span>
            <span className="text-[11px] text-[#6B7280] leading-snug">
              Tarik & lepas JPG, PNG, atau WEBP ke sini
            </span>
          </button>

          {populatedCount === 0 && (
            <div className="mt-2.5 pt-2.5 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={onLoadSampleSet}
                className="text-[11px] font-semibold text-[#B45309] hover:text-[#92400E] underline underline-offset-2 cursor-pointer"
              >
                Muat contoh 3 foto (PK 822)
              </button>
            </div>
          )}
        </div>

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

        {/* Primary AI Analysis CTA */}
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
                <span>Menganalisis Set Foto...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-[#FFA000]" aria-hidden="true" />
                <span>
                  Proses Semua dengan AI ({populatedCount > 0 ? populatedCount : 3} Foto)
                </span>
              </>
            )}
          </button>

          <p className="text-[11px] text-[#6B7280] leading-relaxed">
            Deteksi kategori, luruskan Foto Utama, atur auto-center 3 foto, dan buat SEO slug otomatis.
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

          {!aiError && aiSummary && (
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] px-3 py-2 text-[11px] text-[#374151] leading-relaxed">
              <span className="font-semibold text-[#111827]">Hasil AI: </span>
              {aiSummary}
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

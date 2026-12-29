import { useCallback, useEffect, useMemo, useState } from "react";
import { CheckCircle2, Image as ImageIcon, Layers, SlidersHorizontal } from "lucide-react";
import type {
  BrandAssets,
  CategoryConfig,
  ExportFormat,
  PhotoSlot,
  ProductMeta,
  SlotAdjustments,
  SlotIndex,
  TemplateConfig,
} from "./types/studio";
import {
  computeAutoFrameFromBox,
  createDefaultAdjustments,
  createEmptySlots,
  DEFAULT_TEMPLATE_CONFIG,
  formatProductCode,
  parseAndValidateAnalysisResponse,
  reorderSlots,
  swapSlotToMain,
} from "./utils/studioLogic";
import {
  loadBrandAssets,
  loadCategories,
  loadExportFormat,
  saveBrandAssets,
  saveCategories,
  saveExportFormat,
} from "./utils/storage";
import { imageUrlToAnalysisPayload, loadImageElement } from "./utils/canvasComposer";
import { downloadProductZip, downloadSingleSlot } from "./utils/exportStudio";
import { SAMPLE_PK822_SET, SAMPLE_SEO_SLUG } from "./utils/sampleSet";
import { TopHeader } from "./components/TopHeader";
import { LeftSlotsPanel } from "./components/LeftSlotsPanel";
import { CenterCanvasStage } from "./components/CenterCanvasStage";
import { RightInspectorPanel } from "./components/RightInspectorPanel";
import { BrandAssetsModal } from "./components/BrandAssetsModal";

type MobileTab = "slots" | "canvas" | "inspector";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Gagal membaca berkas gambar."));
    };
    reader.onerror = () => reject(new Error("Gagal membaca berkas gambar."));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [categories, setCategories] = useState<CategoryConfig[]>(() => loadCategories());
  const [brandAssets, setBrandAssets] = useState<BrandAssets>(() => loadBrandAssets());
  const [exportFormat, setExportFormat] = useState<ExportFormat>(() => loadExportFormat());

  const [slots, setSlots] = useState<PhotoSlot[]>(() => createEmptySlots());
  const [activeSlotIndex, setActiveSlotIndex] = useState<SlotIndex>(0);
  const [template, setTemplate] = useState<TemplateConfig>(DEFAULT_TEMPLATE_CONFIG);

  const [meta, setMeta] = useState<ProductMeta>(() => {
    const cats = loadCategories();
    const first = cats[0] ?? { code: "PK", name: "Plakat Kayu", lastNumber: 821 };
    return {
      categoryCode: first.code,
      sequenceNumber: first.lastNumber + 1,
      seoSlug: SAMPLE_SEO_SLUG,
      detectedSummary: "",
    };
  });

  const [showBefore, setShowBefore] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isDownloadingSingle, setIsDownloadingSingle] = useState(false);
  const [isAssetsModalOpen, setIsAssetsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>("canvas");

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3400);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const loadSampleProductSet = useCallback(async () => {
    setAiError(null);
    const loadedSlots: PhotoSlot[] = await Promise.all(
      SAMPLE_PK822_SET.map(async (sample, idx) => {
        const slotIdx = idx as SlotIndex;
        let width = 1000;
        let height = 1333;
        try {
          const img = await loadImageElement(sample.url);
          if (img) {
            width = img.naturalWidth;
            height = img.naturalHeight;
          }
        } catch {
          // Keep default ratio if offline
        }
        return {
          index: slotIdx,
          id: `slot-${slotIdx}`,
          imageUrl: sample.url,
          fileName: sample.fileName,
          naturalWidth: width,
          naturalHeight: height,
          detectedBox: null,
          adjustments: {
            ...createDefaultAdjustments(slotIdx),
            rotation: sample.initialRotation,
            scale: sample.initialScale,
            offsetX: sample.initialOffsetX,
            offsetY: sample.initialOffsetY,
            shadowIntensity: sample.initialShadow,
          },
        };
      })
    );

    setSlots(loadedSlots);
    setActiveSlotIndex(0);
    setShowBefore(false);
    setMeta((prev) => ({
      ...prev,
      categoryCode: "PK",
      sequenceNumber: Math.max(822, prev.sequenceNumber),
      seoSlug: SAMPLE_SEO_SLUG,
      detectedSummary: "",
    }));
  }, []);

  // Load crisp sample set on first boot so the user immediately sees both templates live
  useEffect(() => {
    void loadSampleProductSet();
  }, [loadSampleProductSet]);

  const populatedCount = useMemo(
    () => slots.filter((s) => Boolean(s.imageUrl)).length,
    [slots]
  );

  const allAutoBrighten = useMemo(
    () => slots.every((s) => s.adjustments.autoBrighten),
    [slots]
  );

  const productCode = formatProductCode(meta.categoryCode, meta.sequenceNumber);

  const persistCategoryNumber = useCallback(
    (code: string, seqNum: number) => {
      setCategories((prev) => {
        const updated = prev.map((cat) =>
          cat.code === code
            ? { ...cat, lastNumber: Math.max(cat.lastNumber, seqNum) }
            : cat
        );
        saveCategories(updated);
        return updated;
      });
    },
    []
  );

  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[], targetSlot?: SlotIndex) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
      if (files.length === 0) return;
      setAiError(null);

      // Single-slot replacement
      if (targetSlot !== undefined && files.length === 1) {
        const file = files[0];
        const dataUrl = await readFileAsDataUrl(file);
        const img = await loadImageElement(dataUrl);
        setSlots((prev) =>
          prev.map((slot) =>
            slot.index === targetSlot
              ? {
                  ...slot,
                  imageUrl: dataUrl,
                  fileName: file.name,
                  naturalWidth: img?.naturalWidth ?? 1000,
                  naturalHeight: img?.naturalHeight ?? 1250,
                  detectedBox: null,
                  adjustments: createDefaultAdjustments(targetSlot),
                }
              : slot
          )
        );
        setActiveSlotIndex(targetSlot);
        setShowBefore(false);
        return;
      }

      // Multi-upload (up to 3 photos filling Slot 1, 2, 3 in order)
      const batch = files.slice(0, 3);
      const prepared = await Promise.all(
        batch.map(async (file) => {
          const dataUrl = await readFileAsDataUrl(file);
          const img = await loadImageElement(dataUrl);
          return {
            dataUrl,
            fileName: file.name,
            naturalWidth: img?.naturalWidth ?? 1000,
            naturalHeight: img?.naturalHeight ?? 1250,
          };
        })
      );

      setSlots((prev) => {
        const next = prev.map((s) => ({ ...s, adjustments: { ...s.adjustments } }));
        prepared.forEach((item, idx) => {
          const targetIdx = (
            targetSlot !== undefined ? (targetSlot + idx) % 3 : idx
          ) as SlotIndex;
          next[targetIdx] = {
            ...next[targetIdx],
            imageUrl: item.dataUrl,
            fileName: item.fileName,
            naturalWidth: item.naturalWidth,
            naturalHeight: item.naturalHeight,
            detectedBox: null,
            adjustments: createDefaultAdjustments(targetIdx),
          };
        });
        return next;
      });

      setActiveSlotIndex(targetSlot ?? 0);
      setShowBefore(false);
      showToast(`${prepared.length} foto berhasil dimuat ke set produk.`);
    },
    [showToast]
  );

  const handleNewProduct = useCallback(() => {
    setSlots(createEmptySlots());
    setActiveSlotIndex(0);
    setShowBefore(false);
    setAiError(null);
    setMeta((prev) => {
      const cat = categories.find((c) => c.code === prev.categoryCode);
      const nextNum = cat ? Math.max(cat.lastNumber + 1, prev.sequenceNumber + 1) : prev.sequenceNumber + 1;
      return {
        ...prev,
        sequenceNumber: nextNum,
        seoSlug: "",
        detectedSummary: "",
      };
    });
    showToast("Set 3 slot direset. Siap untuk produk baru.");
  }, [categories, showToast]);

  const handleSwapToMain = useCallback(
    (fromIndex: 1 | 2) => {
      setSlots((prev) => swapSlotToMain(prev, fromIndex));
      setActiveSlotIndex(0);
      showToast(`Foto dari Slot ${fromIndex + 1} dijadikan Foto Utama.`);
    },
    [showToast]
  );

  const handleReorderSlots = useCallback(
    (fromIndex: SlotIndex, toIndex: SlotIndex) => {
      setSlots((prev) => reorderSlots(prev, fromIndex, toIndex));
      setActiveSlotIndex(toIndex);
    },
    []
  );

  const handleRemoveSlot = useCallback((index: SlotIndex) => {
    setSlots((prev) =>
      prev.map((slot) =>
        slot.index === index
          ? {
              ...slot,
              imageUrl: null,
              fileName: null,
              naturalWidth: 0,
              naturalHeight: 0,
              detectedBox: null,
              adjustments: createDefaultAdjustments(index),
            }
          : slot
      )
    );
  }, []);

  const handleChangeCategory = useCallback(
    (code: string) => {
      const found = categories.find((c) => c.code === code);
      setMeta((prev) => ({
        ...prev,
        categoryCode: code,
        sequenceNumber: found ? found.lastNumber + 1 : 1,
      }));
    },
    [categories]
  );

  const handleIncrementSequence = useCallback(() => {
    setMeta((prev) => {
      const nextNum = prev.sequenceNumber + 1;
      persistCategoryNumber(prev.categoryCode, nextNum - 1);
      return { ...prev, sequenceNumber: nextNum };
    });
  }, [persistCategoryNumber]);

  const handleChangeAdjustment = useCallback(
    <K extends keyof SlotAdjustments>(key: K, value: SlotAdjustments[K]) => {
      setSlots((prev) =>
        prev.map((slot) =>
          slot.index === activeSlotIndex
            ? {
                ...slot,
                adjustments: {
                  ...slot.adjustments,
                  [key]: value,
                },
              }
            : slot
        )
      );
    },
    [activeSlotIndex]
  );

  const handlePanActiveSlot = useCallback(
    (offsetX: number, offsetY: number) => {
      setSlots((prev) =>
        prev.map((slot) =>
          slot.index === activeSlotIndex
            ? {
                ...slot,
                adjustments: {
                  ...slot.adjustments,
                  offsetX,
                  offsetY,
                },
              }
            : slot
        )
      );
    },
    [activeSlotIndex]
  );

  const handleResetActiveAdjustments = useCallback(() => {
    setSlots((prev) =>
      prev.map((slot) =>
        slot.index === activeSlotIndex
          ? {
              ...slot,
              adjustments: createDefaultAdjustments(activeSlotIndex),
            }
          : slot
      )
    );
  }, [activeSlotIndex]);

  const handleToggleAllAutoBrighten = useCallback((enabled: boolean) => {
    setSlots((prev) =>
      prev.map((slot) => ({
        ...slot,
        adjustments: {
          ...slot.adjustments,
          autoBrighten: enabled,
        },
      }))
    );
  }, []);

  const handleAnalyzeAll = useCallback(async () => {
    const populated = slots.filter((s) => Boolean(s.imageUrl));
    if (populated.length === 0) return;

    setIsAnalyzing(true);
    setAiError(null);

    try {
      const imagePayloads = await Promise.all(
        populated.map(async (slot) => {
          const payload = await imageUrlToAnalysisPayload(slot.imageUrl!);
          return {
            slotIndex: slot.index,
            data: payload.data,
            mimeType: payload.mimeType,
          };
        })
      );

      const response = await fetch("/api/analyze-set", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: imagePayloads,
          categories: categories.map((c) => ({ code: c.code, name: c.name })),
        }),
      });

      const json = (await response.json()) as { result?: unknown; error?: string };
      if (!response.ok || !json.result) {
        throw new Error(json.error || `Gagal memproses analisis AI (HTTP ${response.status}).`);
      }

      const parsed = parseAndValidateAnalysisResponse(
        json.result,
        categories.map((c) => c.code)
      );

      // Auto-increment sequence number based on detected category's lastNumber
      const matchedCat = categories.find((c) => c.code === parsed.categoryCode);
      const nextSequence = matchedCat ? matchedCat.lastNumber + 1 : 1;

      setCategories((prev) => {
        const nextCats = prev.map((cat) =>
          cat.code === parsed.categoryCode
            ? { ...cat, lastNumber: nextSequence }
            : cat
        );
        saveCategories(nextCats);
        return nextCats;
      });

      setMeta({
        categoryCode: parsed.categoryCode,
        sequenceNumber: nextSequence,
        seoSlug: parsed.seoSlug,
        detectedSummary: parsed.detectedSummary,
      });

      // Apply auto-straighten + auto-center to Slot 1, and proportional auto-center (without forced extreme rotation) to Gallery slots
      setSlots((prev) =>
        prev.map((slot) => {
          if (!slot.imageUrl) return slot;
          if (slot.index === 0) {
            const frame = computeAutoFrameFromBox(
              parsed.mainBoundingBox,
              slot.naturalWidth,
              slot.naturalHeight,
              true
            );
            return {
              ...slot,
              detectedBox: parsed.mainBoundingBox,
              adjustments: {
                ...slot.adjustments,
                rotation: parsed.mainRotationAngle,
                scale: frame.scale,
                offsetX: frame.offsetX,
                offsetY: frame.offsetY,
              },
            };
          }

          const galleryEntry = parsed.galleryBoundingBoxes.find(
            (g) => g.slotIndex === slot.index
          );
          if (galleryEntry) {
            const frame = computeAutoFrameFromBox(
              galleryEntry.box,
              slot.naturalWidth,
              slot.naturalHeight,
              false
            );
            return {
              ...slot,
              detectedBox: galleryEntry.box,
              adjustments: {
                ...slot.adjustments,
                rotation: galleryEntry.rotationAngle,
                scale: 1,
                offsetX: frame.offsetX,
                offsetY: frame.offsetY,
              },
            };
          }
          return slot;
        })
      );

      setShowBefore(false);
      showToast(
        `Analisis AI selesai: ${formatProductCode(parsed.categoryCode, nextSequence)} (${parsed.seoSlug}).`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Terjadi kesalahan saat menganalisis foto.";
      setAiError(msg);
    } finally {
      setIsAnalyzing(false);
    }
  }, [slots, categories, showToast]);

  const handleDownloadCurrent = useCallback(async () => {
    const active = slots[activeSlotIndex];
    if (!active.imageUrl) return;
    setIsDownloadingSingle(true);
    try {
      const filename = await downloadSingleSlot(
        active,
        meta,
        template,
        brandAssets,
        exportFormat
      );
      showToast(`Foto diunduh: ${filename}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal mengunduh foto.");
    } finally {
      setIsDownloadingSingle(false);
    }
  }, [slots, activeSlotIndex, meta, template, brandAssets, exportFormat, showToast]);

  const handleDownloadZip = useCallback(async () => {
    if (populatedCount === 0) return;
    setIsExportingZip(true);
    try {
      const { zipName, count } = await downloadProductZip(
        slots,
        meta,
        template,
        brandAssets,
        exportFormat
      );
      persistCategoryNumber(meta.categoryCode, meta.sequenceNumber);
      showToast(`Berhasil mengemas ${count} foto ke ${zipName}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal membuat file ZIP.");
    } finally {
      setIsExportingZip(false);
    }
  }, [
    populatedCount,
    slots,
    meta,
    template,
    brandAssets,
    exportFormat,
    persistCategoryNumber,
    showToast,
  ]);

  const handleSaveAssets = useCallback(
    (next: BrandAssets) => {
      setBrandAssets(next);
      saveBrandAssets(next);
      showToast("Aset logo & nomor WhatsApp tersimpan.");
    },
    [showToast]
  );

  const handleSaveCategories = useCallback(
    (next: CategoryConfig[]) => {
      setCategories(next);
      saveCategories(next);
      if (!next.some((c) => c.code === meta.categoryCode) && next[0]) {
        setMeta((prev) => ({
          ...prev,
          categoryCode: next[0].code,
          sequenceNumber: next[0].lastNumber + 1,
        }));
      }
      showToast("Daftar kode kategori & nomor urut diperbarui.");
    },
    [meta.categoryCode, showToast]
  );

  const handleChangeExportFormat = useCallback((fmt: ExportFormat) => {
    setExportFormat(fmt);
    saveExportFormat(fmt);
  }, []);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F4F5F7] text-[#111827] lg:overflow-hidden">
      {/* 56px Top Header */}
      <TopHeader
        productCode={productCode}
        populatedCount={populatedCount}
        isExportingZip={isExportingZip}
        onNewProduct={handleNewProduct}
        onOpenAssetsModal={() => setIsAssetsModalOpen(true)}
        onDownloadZip={handleDownloadZip}
      />

      {/* Mobile / Tablet Panel Switcher (hidden on desktop >= 1024px) */}
      <nav
        aria-label="Navigasi Panel Studio"
        className="lg:hidden bg-[#FFFFFF] border-b border-[#E5E7EB] px-3 py-1.5 grid grid-cols-3 gap-1 shrink-0"
      >
        {(
          [
            { id: "slots", label: `Slot (${populatedCount}/3)`, icon: Layers },
            { id: "canvas", label: "Kanvas", icon: ImageIcon },
            { id: "inspector", label: "Pengaturan", icon: SlidersHorizontal },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`h-9 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? "bg-[#FEF3C7] text-[#92400E]"
                  : "text-[#6B7280] hover:bg-[#F3F4F6]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Main 3-Column Studio Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Panel (280px) */}
        <div
          className={`${
            mobileTab === "slots" ? "flex" : "hidden"
          } lg:flex flex-col lg:h-full min-h-0`}
        >
          <LeftSlotsPanel
            slots={slots}
            activeSlotIndex={activeSlotIndex}
            isAnalyzing={isAnalyzing}
            aiSummary={meta.detectedSummary}
            aiError={aiError}
            allAutoBrighten={allAutoBrighten}
            onSelectSlot={(idx) => {
              setActiveSlotIndex(idx);
              setMobileTab("canvas");
            }}
            onUploadFiles={handleUploadFiles}
            onSwapToMain={handleSwapToMain}
            onReorderSlots={handleReorderSlots}
            onRemoveSlot={handleRemoveSlot}
            onAnalyzeAll={handleAnalyzeAll}
            onToggleAllAutoBrighten={handleToggleAllAutoBrighten}
            onLoadSampleSet={loadSampleProductSet}
          />
        </div>

        {/* Center Live 4:5 Canvas Stage */}
        <div
          className={`${
            mobileTab === "canvas" ? "flex" : "hidden"
          } lg:flex flex-1 min-w-0 min-h-0`}
        >
          <CenterCanvasStage
            slots={slots}
            activeSlotIndex={activeSlotIndex}
            meta={meta}
            template={template}
            assets={brandAssets}
            showBefore={showBefore}
            showGrid={showGrid}
            isDownloadingSingle={isDownloadingSingle}
            onSelectSlot={setActiveSlotIndex}
            onToggleBefore={() => setShowBefore((v) => !v)}
            onToggleGrid={() => setShowGrid((v) => !v)}
            onPanActiveSlot={handlePanActiveSlot}
            onZoomActiveSlot={(scale) => handleChangeAdjustment("scale", scale)}
            onResetActivePosition={handleResetActiveAdjustments}
            onDownloadCurrent={handleDownloadCurrent}
          />
        </div>

        {/* Right Inspector Panel (320px) */}
        <div
          className={`${
            mobileTab === "inspector" ? "flex" : "hidden"
          } lg:flex flex-col lg:h-full min-h-0`}
        >
          <RightInspectorPanel
            activeSlot={slots[activeSlotIndex]}
            meta={meta}
            categories={categories}
            template={template}
            exportFormat={exportFormat}
            onChangeMeta={(patch) => setMeta((prev) => ({ ...prev, ...patch }))}
            onIncrementSequence={handleIncrementSequence}
            onChangeCategory={handleChangeCategory}
            onChangeAdjustment={handleChangeAdjustment}
            onResetAdjustments={handleResetActiveAdjustments}
            onChangeTemplate={(patch) =>
              setTemplate((prev) => ({ ...prev, ...patch }))
            }
            onChangeExportFormat={handleChangeExportFormat}
          />
        </div>
      </div>

      {/* Modal Kelola Kode & Aset */}
      <BrandAssetsModal
        key={isAssetsModalOpen ? "open" : "closed"}
        isOpen={isAssetsModalOpen}
        assets={brandAssets}
        categories={categories}
        onClose={() => setIsAssetsModalOpen(false)}
        onSaveAssets={handleSaveAssets}
        onSaveCategories={handleSaveCategories}
      />

      {/* Quiet Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-40 max-w-sm bg-[#111827] text-[#FFFFFF] text-xs font-medium px-3.5 py-2.5 rounded-xl shadow-lg flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#FFA000] shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

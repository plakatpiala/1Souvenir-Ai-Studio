import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Image as ImageIcon, Layers, SlidersHorizontal } from "lucide-react";
import type {
  BrandAssets,
  CategoryConfig,
  ExportFormat,
  PhotoSlot,
  ProductBatchItem,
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
import {
  downloadAllBatchZip,
  downloadProductZip,
  downloadSingleSlot,
} from "./utils/exportStudio";
import {
  extractImagesFromFiles,
  isZipFile,
  type ExtractedImageItem,
} from "./utils/zipImport";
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

function createInitialProduct(
  categories: CategoryConfig[],
  id = "prod-1",
  label = "Produk 1",
  sequenceOffset = 1
): ProductBatchItem {
  const first = categories[0] ?? { code: "PK", name: "Plakat Kayu", lastNumber: 821 };
  return {
    id,
    label,
    slots: createEmptySlots(),
    meta: {
      categoryCode: first.code,
      sequenceNumber: first.lastNumber + sequenceOffset,
      seoSlug: "",
      detectedSummary: "",
      detectedPlaqueType: "",
    },
    status: "idle",
    error: null,
  };
}

function buildSlotsFromExtracted(items: ExtractedImageItem[]): PhotoSlot[] {
  const slots = createEmptySlots();
  items.slice(0, 3).forEach((item, idx) => {
    const slotIdx = idx as SlotIndex;
    slots[slotIdx] = {
      ...slots[slotIdx],
      imageUrl: item.dataUrl,
      fileName: item.name,
      naturalWidth: item.naturalWidth,
      naturalHeight: item.naturalHeight,
      detectedBox: null,
      adjustments: createDefaultAdjustments(slotIdx),
    };
  });
  return slots;
}

export default function App() {
  const [categories, setCategories] = useState<CategoryConfig[]>(() => loadCategories());
  const categoriesRef = useRef<CategoryConfig[]>(categories);
  useEffect(() => {
    categoriesRef.current = categories;
  }, [categories]);

  const [brandAssets, setBrandAssets] = useState<BrandAssets>(() => ({
    ...loadBrandAssets(),
    watermarkLogoDataUrl: null,
  }));
  const [exportFormat, setExportFormat] = useState<ExportFormat>(() => loadExportFormat());

  const [batchItems, setBatchItems] = useState<ProductBatchItem[]>(() => [
    createInitialProduct(loadCategories(), "prod-1", "Produk 1", 1),
  ]);
  const [activeProductId, setActiveProductId] = useState<string>("prod-1");
  const [activeSlotIndex, setActiveSlotIndex] = useState<SlotIndex>(0);
  const [template, setTemplate] = useState<TemplateConfig>(DEFAULT_TEMPLATE_CONFIG);

  const [showBefore, setShowBefore] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [isExtractingZip, setIsExtractingZip] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isExportingAllBatch, setIsExportingAllBatch] = useState(false);
  const [isDownloadingSingle, setIsDownloadingSingle] = useState(false);
  const [isAssetsModalOpen, setIsAssetsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>("canvas");

  const analysisRunIdRef = useRef(0);
  const batchIdCounterRef = useRef(2);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const activeProduct = useMemo(
    () => batchItems.find((item) => item.id === activeProductId) ?? batchItems[0],
    [batchItems, activeProductId]
  );

  const slots = activeProduct.slots;
  const meta = activeProduct.meta;
  const isAnalyzing =
    activeProduct.status === "analyzing" || activeProduct.status === "queued";
  const aiError = activeProduct.error;

  const populatedCount = useMemo(
    () => slots.filter((s) => Boolean(s.imageUrl)).length,
    [slots]
  );

  const allAutoBrighten = useMemo(
    () => slots.every((s) => s.adjustments.autoBrighten),
    [slots]
  );

  const productCode = formatProductCode(meta.categoryCode, meta.sequenceNumber);

  // Enforce locked default watermark in template passed to canvas/export
  const effectiveTemplate = useMemo<TemplateConfig>(
    () => ({
      ...template,
      showWatermark: true,
      watermarkOpacity: DEFAULT_TEMPLATE_CONFIG.watermarkOpacity,
      watermarkScale: DEFAULT_TEMPLATE_CONFIG.watermarkScale,
    }),
    [template]
  );

  const updateProductById = useCallback(
    (productId: string, updater: (item: ProductBatchItem) => ProductBatchItem) => {
      setBatchItems((prev) =>
        prev.map((item) => (item.id === productId ? updater(item) : item))
      );
    },
    []
  );

  const updateActiveProduct = useCallback(
    (updater: (item: ProductBatchItem) => ProductBatchItem) => {
      updateProductById(activeProduct.id, updater);
    },
    [activeProduct.id, updateProductById]
  );

  const persistCategoryNumber = useCallback((code: string, seqNum: number) => {
    setCategories((prev) => {
      const updated = prev.map((cat) =>
        cat.code === code
          ? { ...cat, lastNumber: Math.max(cat.lastNumber, seqNum) }
          : cat
      );
      categoriesRef.current = updated;
      saveCategories(updated);
      return updated;
    });
  }, []);

  const analyzeBatchTargets = useCallback(
    async (
      targets: Array<{ id: string; slots: PhotoSlot[] }>,
      runId: number
    ) => {
      let completedCount = 0;

      for (const target of targets) {
        if (analysisRunIdRef.current !== runId) return;

        const populated = target.slots.filter((s) => Boolean(s.imageUrl));
        if (populated.length === 0) continue;

        updateProductById(target.id, (item) => ({
          ...item,
          status: "analyzing",
          error: null,
        }));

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

          if (analysisRunIdRef.current !== runId) return;

          const currentCats = categoriesRef.current;
          const response = await fetch("/api/analyze-set", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              images: imagePayloads,
              categories: currentCats.map((c) => ({ code: c.code, name: c.name })),
            }),
          });

          const json = (await response.json()) as { result?: unknown; error?: string };
          if (!response.ok || !json.result) {
            throw new Error(
              json.error || `Gagal memproses analisis AI (HTTP ${response.status}).`
            );
          }

          if (analysisRunIdRef.current !== runId) return;

          const latestCats = categoriesRef.current;
          const catNameMap = Object.fromEntries(latestCats.map((c) => [c.code, c.name]));
          const parsed = parseAndValidateAnalysisResponse(
            json.result,
            latestCats.map((c) => c.code),
            catNameMap
          );

          const matchedCat = latestCats.find((c) => c.code === parsed.categoryCode);
          const nextSequence = matchedCat ? matchedCat.lastNumber + 1 : 1;

          const updatedCats = latestCats.map((cat) =>
            cat.code === parsed.categoryCode
              ? { ...cat, lastNumber: nextSequence }
              : cat
          );
          categoriesRef.current = updatedCats;
          setCategories(updatedCats);
          saveCategories(updatedCats);

          updateProductById(target.id, (item) => ({
            ...item,
            status: "done",
            error: null,
            meta: {
              categoryCode: parsed.categoryCode,
              sequenceNumber: nextSequence,
              seoSlug: parsed.seoSlug,
              detectedSummary: parsed.detectedSummary,
              detectedPlaqueType: parsed.detectedPlaqueType,
            },
            slots: item.slots.map((slot) => {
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
            }),
          }));

          completedCount += 1;

          if (targets.length === 1) {
            setShowBefore(false);
            showToast(
              `Terdeteksi ${parsed.detectedPlaqueType} (${formatProductCode(
                parsed.categoryCode,
                nextSequence
              )}).`
            );
          }
        } catch (err: unknown) {
          if (analysisRunIdRef.current !== runId) return;
          const msg =
            err instanceof Error
              ? err.message
              : "Terjadi kesalahan saat menganalisis foto.";
          updateProductById(target.id, (item) => ({
            ...item,
            status: "error",
            error: msg,
          }));
        }
      }

      if (targets.length > 1 && completedCount > 0 && analysisRunIdRef.current === runId) {
        showToast(
          `Deteksi AI selesai untuk ${completedCount}/${targets.length} produk dalam batch.`
        );
      }
    },
    [showToast, updateProductById]
  );

  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[], targetSlot?: SlotIndex) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const hasZip = files.some(isZipFile);

      // Single-slot replacement (non-ZIP, single image dropped/selected on a specific slot)
      if (targetSlot !== undefined && files.length === 1 && !hasZip) {
        const file = files[0];
        if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp)$/i.test(file.name)) {
          showToast("Pilih berkas gambar JPG, PNG, atau WEBP.");
          return;
        }

        const dataUrl = await readFileAsDataUrl(file);
        const img = await loadImageElement(dataUrl);
        const updatedSlots = activeProduct.slots.map((slot) =>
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
        );

        const shouldAutoDetect =
          targetSlot === 0 || !activeProduct.meta.detectedPlaqueType;

        updateActiveProduct((item) => ({
          ...item,
          slots: updatedSlots,
          status: shouldAutoDetect ? "queued" : item.status,
          error: null,
        }));
        setActiveSlotIndex(targetSlot);
        setShowBefore(false);

        if (shouldAutoDetect) {
          const runId = ++analysisRunIdRef.current;
          void analyzeBatchTargets([{ id: activeProduct.id, slots: updatedSlots }], runId);
        }
        return;
      }

      // ZIP archive or multi-image upload
      setIsExtractingZip(true);
      try {
        const { groups, totalImages, hasZipSource } = await extractImagesFromFiles(files);
        if (groups.length === 0 || totalImages === 0) {
          showToast(
            hasZipSource
              ? "Tidak ditemukan gambar JPG, PNG, atau WEBP di dalam file .ZIP tersebut."
              : "Tidak ditemukan gambar JPG, PNG, atau WEBP yang valid."
          );
          return;
        }

        const runId = ++analysisRunIdRef.current;

        // Single product set (1..3 images)
        if (groups.length === 1) {
          const group = groups[0];
          const nextSlots =
            targetSlot !== undefined && !hasZipSource
              ? (() => {
                  const cloned = activeProduct.slots.map((s) => ({
                    ...s,
                    adjustments: { ...s.adjustments },
                  }));
                  group.items.slice(0, 3).forEach((item, idx) => {
                    const targetIdx = ((targetSlot + idx) % 3) as SlotIndex;
                    cloned[targetIdx] = {
                      ...cloned[targetIdx],
                      imageUrl: item.dataUrl,
                      fileName: item.name,
                      naturalWidth: item.naturalWidth,
                      naturalHeight: item.naturalHeight,
                      detectedBox: null,
                      adjustments: createDefaultAdjustments(targetIdx),
                    };
                  });
                  return cloned;
                })()
              : buildSlotsFromExtracted(group.items);

          updateActiveProduct((item) => ({
            ...item,
            label: group.label || item.label,
            slots: nextSlots,
            status: "queued",
            error: null,
          }));
          setActiveSlotIndex(targetSlot ?? 0);
          setShowBefore(false);
          showToast(
            `${totalImages} foto dimuat${hasZipSource ? " dari .ZIP" : ""}. Mendeteksi jenis plakat...`
          );

          void analyzeBatchTargets([{ id: activeProduct.id, slots: nextSlots }], runId);
          return;
        }

        // Multi-product batch (4+ images or multiple product folders inside ZIP)
        const currentCats = categoriesRef.current;
        const firstCat = currentCats[0] ?? {
          code: "PK",
          name: "Plakat Kayu",
          lastNumber: 821,
        };

        const newBatchItems: ProductBatchItem[] = groups.map((group, idx) => {
          const nextId = `prod-${batchIdCounterRef.current++}`;
          return {
            id: nextId,
            label: group.label || `Produk ${idx + 1}`,
            slots: buildSlotsFromExtracted(group.items),
            meta: {
              categoryCode: firstCat.code,
              sequenceNumber: firstCat.lastNumber + idx + 1,
              seoSlug: "",
              detectedSummary: "",
              detectedPlaqueType: "",
            },
            status: "queued",
            error: null,
          };
        });

        setBatchItems(newBatchItems);
        setActiveProductId(newBatchItems[0].id);
        setActiveSlotIndex(0);
        setShowBefore(false);
        showToast(
          `${totalImages} foto dikelompokkan jadi ${newBatchItems.length} produk. Mendeteksi jenis plakat otomatis...`
        );

        void analyzeBatchTargets(
          newBatchItems.map((item) => ({ id: item.id, slots: item.slots })),
          runId
        );
      } catch (err: unknown) {
        showToast(
          err instanceof Error
            ? `Gagal membaca file: ${err.message}`
            : "Gagal mengekstrak file ZIP."
        );
      } finally {
        setIsExtractingZip(false);
      }
    },
    [activeProduct, analyzeBatchTargets, showToast, updateActiveProduct]
  );

  const handleNewProduct = useCallback(() => {
    analysisRunIdRef.current += 1;
    const nextId = `prod-${batchIdCounterRef.current++}`;
    const currentCats = categoriesRef.current;
    const matched = currentCats.find((c) => c.code === activeProduct.meta.categoryCode);
    const nextSeq = matched
      ? Math.max(matched.lastNumber + 1, activeProduct.meta.sequenceNumber + 1)
      : activeProduct.meta.sequenceNumber + 1;

    const fresh: ProductBatchItem = {
      id: nextId,
      label: "Produk 1",
      slots: createEmptySlots(),
      meta: {
        categoryCode: activeProduct.meta.categoryCode,
        sequenceNumber: nextSeq,
        seoSlug: "",
        detectedSummary: "",
        detectedPlaqueType: "",
      },
      status: "idle",
      error: null,
    };

    setBatchItems([fresh]);
    setActiveProductId(fresh.id);
    setActiveSlotIndex(0);
    setShowBefore(false);
    showToast("Set foto direset. Siap untuk produk baru.");
  }, [activeProduct.meta.categoryCode, activeProduct.meta.sequenceNumber, showToast]);

  const handleSelectProduct = useCallback((productId: string) => {
    setActiveProductId(productId);
    setActiveSlotIndex(0);
    setShowBefore(false);
  }, []);

  const handleRemoveProduct = useCallback(
    (productId: string) => {
      setBatchItems((prev) => {
        const remaining = prev.filter((item) => item.id !== productId);
        if (remaining.length === 0) {
          const fresh = createInitialProduct(
            categoriesRef.current,
            `prod-${batchIdCounterRef.current++}`,
            "Produk 1",
            1
          );
          setActiveProductId(fresh.id);
          setActiveSlotIndex(0);
          return [fresh];
        }
        if (activeProductId === productId) {
          setActiveProductId(remaining[0].id);
          setActiveSlotIndex(0);
        }
        return remaining;
      });
    },
    [activeProductId]
  );

  const handleSwapToMain = useCallback(
    (fromIndex: 1 | 2) => {
      updateActiveProduct((item) => ({
        ...item,
        slots: swapSlotToMain(item.slots, fromIndex),
      }));
      setActiveSlotIndex(0);
      showToast(`Foto dari Slot ${fromIndex + 1} dijadikan Foto Utama.`);
    },
    [showToast, updateActiveProduct]
  );

  const handleReorderSlots = useCallback(
    (fromIndex: SlotIndex, toIndex: SlotIndex) => {
      updateActiveProduct((item) => ({
        ...item,
        slots: reorderSlots(item.slots, fromIndex, toIndex),
      }));
      setActiveSlotIndex(toIndex);
    },
    [updateActiveProduct]
  );

  const handleRemoveSlot = useCallback(
    (index: SlotIndex) => {
      updateActiveProduct((item) => ({
        ...item,
        slots: item.slots.map((slot) =>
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
        ),
      }));
    },
    [updateActiveProduct]
  );

  const handleChangeCategory = useCallback(
    (code: string) => {
      const found = categories.find((c) => c.code === code);
      updateActiveProduct((item) => ({
        ...item,
        meta: {
          ...item.meta,
          categoryCode: code,
          sequenceNumber: found ? found.lastNumber + 1 : 1,
        },
      }));
    },
    [categories, updateActiveProduct]
  );

  const handleIncrementSequence = useCallback(() => {
    const nextNum = activeProduct.meta.sequenceNumber + 1;
    persistCategoryNumber(activeProduct.meta.categoryCode, nextNum - 1);
    updateActiveProduct((item) => ({
      ...item,
      meta: { ...item.meta, sequenceNumber: nextNum },
    }));
  }, [
    activeProduct.meta.categoryCode,
    activeProduct.meta.sequenceNumber,
    persistCategoryNumber,
    updateActiveProduct,
  ]);

  const handleChangeMeta = useCallback(
    (patch: Partial<ProductMeta>) => {
      updateActiveProduct((item) => ({
        ...item,
        meta: { ...item.meta, ...patch },
      }));
    },
    [updateActiveProduct]
  );

  const handleChangeAdjustment = useCallback(
    <K extends keyof SlotAdjustments>(key: K, value: SlotAdjustments[K]) => {
      updateActiveProduct((item) => ({
        ...item,
        slots: item.slots.map((slot) =>
          slot.index === activeSlotIndex
            ? {
                ...slot,
                adjustments: {
                  ...slot.adjustments,
                  [key]: value,
                },
              }
            : slot
        ),
      }));
    },
    [activeSlotIndex, updateActiveProduct]
  );

  const handlePanActiveSlot = useCallback(
    (offsetX: number, offsetY: number) => {
      updateActiveProduct((item) => ({
        ...item,
        slots: item.slots.map((slot) =>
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
        ),
      }));
    },
    [activeSlotIndex, updateActiveProduct]
  );

  const handleResetActiveAdjustments = useCallback(() => {
    updateActiveProduct((item) => ({
      ...item,
      slots: item.slots.map((slot) =>
        slot.index === activeSlotIndex
          ? {
              ...slot,
              adjustments: createDefaultAdjustments(activeSlotIndex),
            }
          : slot
      ),
    }));
  }, [activeSlotIndex, updateActiveProduct]);

  const handleToggleAllAutoBrighten = useCallback(
    (enabled: boolean) => {
      updateActiveProduct((item) => ({
        ...item,
        slots: item.slots.map((slot) => ({
          ...slot,
          adjustments: {
            ...slot.adjustments,
            autoBrighten: enabled,
          },
        })),
      }));
    },
    [updateActiveProduct]
  );

  const handleAnalyzeActive = useCallback(() => {
    const populated = activeProduct.slots.filter((s) => Boolean(s.imageUrl));
    if (populated.length === 0) return;
    const runId = ++analysisRunIdRef.current;
    void analyzeBatchTargets(
      [{ id: activeProduct.id, slots: activeProduct.slots }],
      runId
    );
  }, [activeProduct.id, activeProduct.slots, analyzeBatchTargets]);

  const handleDownloadCurrent = useCallback(async () => {
    const active = slots[activeSlotIndex];
    if (!active.imageUrl) return;
    setIsDownloadingSingle(true);
    try {
      const filename = await downloadSingleSlot(
        active,
        meta,
        effectiveTemplate,
        brandAssets,
        exportFormat
      );
      showToast(`Foto diunduh: ${filename}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal mengunduh foto.");
    } finally {
      setIsDownloadingSingle(false);
    }
  }, [slots, activeSlotIndex, meta, effectiveTemplate, brandAssets, exportFormat, showToast]);

  const handleDownloadZip = useCallback(async () => {
    if (populatedCount === 0) return;
    setIsExportingZip(true);
    try {
      const { zipName, count } = await downloadProductZip(
        slots,
        meta,
        effectiveTemplate,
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
    effectiveTemplate,
    brandAssets,
    exportFormat,
    persistCategoryNumber,
    showToast,
  ]);

  const handleDownloadAllBatch = useCallback(async () => {
    setIsExportingAllBatch(true);
    try {
      const { zipName, productCount, photoCount } = await downloadAllBatchZip(
        batchItems,
        effectiveTemplate,
        brandAssets,
        exportFormat
      );
      for (const product of batchItems) {
        if (product.slots.some((s) => Boolean(s.imageUrl))) {
          persistCategoryNumber(product.meta.categoryCode, product.meta.sequenceNumber);
        }
      }
      showToast(
        `Berhasil mengemas ${photoCount} foto (${productCount} produk) ke ${zipName}`
      );
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal membuat file ZIP batch.");
    } finally {
      setIsExportingAllBatch(false);
    }
  }, [
    batchItems,
    effectiveTemplate,
    brandAssets,
    exportFormat,
    persistCategoryNumber,
    showToast,
  ]);

  const handleSaveAssets = useCallback(
    (next: BrandAssets) => {
      const sanitized: BrandAssets = { ...next, watermarkLogoDataUrl: null };
      setBrandAssets(sanitized);
      saveBrandAssets(sanitized);
      showToast("Aset logo & nomor WhatsApp tersimpan.");
    },
    [showToast]
  );

  const handleSaveCategories = useCallback(
    (next: CategoryConfig[]) => {
      setCategories(next);
      categoriesRef.current = next;
      saveCategories(next);
      if (!next.some((c) => c.code === meta.categoryCode) && next[0]) {
        updateActiveProduct((item) => ({
          ...item,
          meta: {
            ...item.meta,
            categoryCode: next[0].code,
            sequenceNumber: next[0].lastNumber + 1,
          },
        }));
      }
      showToast("Daftar kode kategori & nomor urut diperbarui.");
    },
    [meta.categoryCode, showToast, updateActiveProduct]
  );

  const handleChangeExportFormat = useCallback((fmt: ExportFormat) => {
    setExportFormat(fmt);
    saveExportFormat(fmt);
  }, []);

  const handleChangeTemplate = useCallback((patch: Partial<TemplateConfig>) => {
    setTemplate((prev) => ({
      ...prev,
      ...patch,
      showWatermark: true,
      watermarkOpacity: DEFAULT_TEMPLATE_CONFIG.watermarkOpacity,
      watermarkScale: DEFAULT_TEMPLATE_CONFIG.watermarkScale,
    }));
  }, []);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F4F5F7] text-[#111827] lg:overflow-hidden">
      {/* 56px Top Header */}
      <TopHeader
        productCode={productCode}
        populatedCount={populatedCount}
        batchCount={batchItems.length}
        isExportingZip={isExportingZip}
        isExportingAllBatch={isExportingAllBatch}
        onNewProduct={handleNewProduct}
        onOpenAssetsModal={() => setIsAssetsModalOpen(true)}
        onDownloadZip={handleDownloadZip}
        onDownloadAllBatch={handleDownloadAllBatch}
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
            batchItems={batchItems}
            activeProductId={activeProduct.id}
            isExtractingZip={isExtractingZip}
            isAnalyzing={isAnalyzing}
            detectedPlaqueType={meta.detectedPlaqueType}
            aiSummary={meta.detectedSummary}
            aiError={aiError}
            allAutoBrighten={allAutoBrighten}
            onSelectProduct={handleSelectProduct}
            onRemoveProduct={handleRemoveProduct}
            onSelectSlot={(idx) => {
              setActiveSlotIndex(idx);
              setMobileTab("canvas");
            }}
            onUploadFiles={handleUploadFiles}
            onSwapToMain={handleSwapToMain}
            onReorderSlots={handleReorderSlots}
            onRemoveSlot={handleRemoveSlot}
            onAnalyzeAll={handleAnalyzeActive}
            onToggleAllAutoBrighten={handleToggleAllAutoBrighten}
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
            template={effectiveTemplate}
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
            template={effectiveTemplate}
            exportFormat={exportFormat}
            onChangeMeta={handleChangeMeta}
            onIncrementSequence={handleIncrementSequence}
            onChangeCategory={handleChangeCategory}
            onChangeAdjustment={handleChangeAdjustment}
            onResetAdjustments={handleResetActiveAdjustments}
            onChangeTemplate={handleChangeTemplate}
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

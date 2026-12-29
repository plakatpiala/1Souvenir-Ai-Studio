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
  WordPressSyncState,
} from "./types/studio";
import {
  createDefaultAdjustments,
  createEmptySlots,
  DEFAULT_TEMPLATE_CONFIG,
  formatProductCode,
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
import {
  fetchWordPressLastCodesFromServer,
  mergeWordPressCodesIntoCategories,
} from "./utils/wordpressSync";
import { loadImageElement } from "./utils/canvasComposer";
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
import { detectProductFromFilenames } from "./utils/filenameDetector";
import { getCompanyById, type CompanyId } from "./utils/companies";
import { TopHeader } from "./components/TopHeader";
import { CompanyHomeHub } from "./components/CompanyHomeHub";
import { LeftSlotsPanel } from "./components/LeftSlotsPanel";
import { CenterCanvasStage } from "./components/CenterCanvasStage";
import { ComingSoonStage } from "./components/ComingSoonStage";
import { RightInspectorPanel } from "./components/RightInspectorPanel";
import { BrandAssetsModal } from "./components/BrandAssetsModal";

type MobileTab = "slots" | "canvas" | "inspector";
type AppViewMode = "home" | "studio";

function getInitialViewMode(): AppViewMode {
  if (typeof window === "undefined") return "home";
  const params = new URLSearchParams(window.location.search);
  return params.get("autostart") === "1" ? "studio" : "home";
}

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
  const first = categories[0] ?? { code: "PK", name: "Plakat Kayu", lastNumber: 859 };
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

  const [viewMode, setViewMode] = useState<AppViewMode>(() => getInitialViewMode());
  const [activeCompanyId, setActiveCompanyId] = useState<CompanyId>("1souvenir");
  const [isRightSidebarOpen, setIsRightSidebarOpen] = useState<boolean>(true);
  const [showBefore, setShowBefore] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [isExtractingZip, setIsExtractingZip] = useState(false);
  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isExportingAllBatch, setIsExportingAllBatch] = useState(false);
  const [isDownloadingSingle, setIsDownloadingSingle] = useState(false);
  const [isAssetsModalOpen, setIsAssetsModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTab>("canvas");

  const activeCompany = useMemo(() => getCompanyById(activeCompanyId), [activeCompanyId]);
  const isCompanyActive = activeCompany.status === "active";

  const [wpSyncState, setWpSyncState] = useState<WordPressSyncState>({
    status: "local",
    updatedAt: null,
    codes: {},
    errorMessage: null,
  });
  const wpSyncStateRef = useRef<WordPressSyncState>(wpSyncState);
  useEffect(() => {
    wpSyncStateRef.current = wpSyncState;
  }, [wpSyncState]);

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

  const populatedCount = useMemo(
    () => slots.filter((s) => Boolean(s.imageUrl)).length,
    [slots]
  );

  const productCode = formatProductCode(meta.categoryCode, meta.sequenceNumber);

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

  const syncFromWordPress = useCallback(
    async (options?: { updateProductSequences?: boolean }) => {
      setWpSyncState((prev) => ({
        ...prev,
        status: "syncing",
        errorMessage: null,
      }));

      try {
        const proxyRes = await fetchWordPressLastCodesFromServer();
        if (!proxyRes.data) {
          setWpSyncState({
            status: "local",
            updatedAt: null,
            codes: {},
            errorMessage: null,
          });
          return null;
        }
        const res = proxyRes.data;

        const mergedCats = mergeWordPressCodesIntoCategories(
          categoriesRef.current,
          res.codes
        );
        categoriesRef.current = mergedCats;
        setCategories(mergedCats);
        saveCategories(mergedCats);

        const nextWpState: WordPressSyncState = {
          status: "synced",
          updatedAt: res.updated_at,
          codes: res.codes,
          errorMessage: null,
        };
        wpSyncStateRef.current = nextWpState;
        setWpSyncState(nextWpState);

        if (options?.updateProductSequences !== false) {
          const usedPerCategory = new Map<string, number>();
          setBatchItems((prev) =>
            prev.map((item) => {
              const upper = item.meta.categoryCode.toUpperCase();
              const wpEntry = res.codes[upper];
              if (!wpEntry) return item;
              const offset = usedPerCategory.get(upper) ?? 0;
              usedPerCategory.set(upper, offset + 1);
              return {
                ...item,
                meta: {
                  ...item.meta,
                  sequenceNumber: wpEntry.next + offset,
                },
              };
            })
          );
        }

        return res;
      } catch {
        setWpSyncState((prev) => ({
          status: "local",
          updatedAt: prev.updatedAt,
          codes: prev.codes,
          errorMessage: null,
        }));
        return null;
      }
    },
    []
  );

  // Auto-sync silently on first load via server-side /api/wp-last-codes
  useEffect(() => {
    void syncFromWordPress({ updateProductSequences: true });
  }, [syncFromWordPress]);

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

        const slotFileNames = updatedSlots
          .map((s) => s.fileName)
          .filter((name): name is string => Boolean(name));
        const detected = detectProductFromFilenames(
          slotFileNames,
          activeProduct.label,
          categoriesRef.current
        );

        const shouldUpdateMeta =
          targetSlot === 0 || !activeProduct.meta.detectedPlaqueType;

        let nextMeta = activeProduct.meta;
        if (shouldUpdateMeta) {
          const currentCats = categoriesRef.current;
          const catChanged = detected.categoryCode !== activeProduct.meta.categoryCode;
          const matchedCat = currentCats.find((c) => c.code === detected.categoryCode);
          const nextSeq = catChanged
            ? (matchedCat ? matchedCat.lastNumber + 1 : 1)
            : activeProduct.meta.sequenceNumber;

          if (catChanged && matchedCat) {
            const updatedCats = currentCats.map((c) =>
              c.code === detected.categoryCode
                ? { ...c, lastNumber: Math.max(c.lastNumber, nextSeq) }
                : c
            );
            categoriesRef.current = updatedCats;
            setCategories(updatedCats);
            saveCategories(updatedCats);
          }

          nextMeta = {
            categoryCode: detected.categoryCode,
            sequenceNumber: nextSeq,
            seoSlug: detected.seoSlug || activeProduct.meta.seoSlug,
            detectedSummary: detected.detectedSummary,
            detectedPlaqueType: detected.detectedPlaqueType,
          };
        }

        updateActiveProduct((item) => ({
          ...item,
          slots: updatedSlots,
          meta: nextMeta,
          status: "done",
          error: null,
        }));
        setActiveSlotIndex(targetSlot);
        setShowBefore(false);
        if (shouldUpdateMeta) {
          showToast(
            `${nextMeta.detectedPlaqueType} (${formatProductCode(
              nextMeta.categoryCode,
              nextMeta.sequenceNumber
            )})`
          );
        }
        return;
      }

      // ZIP archive or multi-image upload — instant filename-based grouping & plaque detection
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

        const workingCats = categoriesRef.current.map((c) => ({ ...c }));
        const allocateSequence = (categoryCode: string): number => {
          const cat = workingCats.find((c) => c.code === categoryCode);
          if (!cat) return 1;
          cat.lastNumber += 1;
          return cat.lastNumber;
        };

        // Single product set (1..3 images belonging to 1 product)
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

          const detected = detectProductFromFilenames(
            group.items.map((i) => i.name),
            group.label,
            workingCats
          );
          const nextSeq = allocateSequence(detected.categoryCode);
          categoriesRef.current = workingCats;
          setCategories(workingCats);
          saveCategories(workingCats);

          updateActiveProduct((item) => ({
            ...item,
            label: group.label || item.label,
            slots: nextSlots,
            meta: {
              categoryCode: detected.categoryCode,
              sequenceNumber: nextSeq,
              seoSlug: detected.seoSlug,
              detectedSummary: detected.detectedSummary,
              detectedPlaqueType: detected.detectedPlaqueType,
            },
            status: "done",
            error: null,
          }));
          setActiveSlotIndex(targetSlot ?? 0);
          setShowBefore(false);
          showToast(
            `${totalImages} foto dimuat${hasZipSource ? " dari .ZIP" : ""} — ${
              detected.detectedPlaqueType
            } (${formatProductCode(detected.categoryCode, nextSeq)}).`
          );
          return;
        }

        // Multi-product batch (multiple products detected from filenames / ZIP folders)
        const newBatchItems: ProductBatchItem[] = groups.map((group, idx) => {
          const nextId = `prod-${batchIdCounterRef.current++}`;
          const detected = detectProductFromFilenames(
            group.items.map((i) => i.name),
            group.label,
            workingCats
          );
          const nextSeq = allocateSequence(detected.categoryCode);
          return {
            id: nextId,
            label: group.label || `Produk ${idx + 1}`,
            slots: buildSlotsFromExtracted(group.items),
            meta: {
              categoryCode: detected.categoryCode,
              sequenceNumber: nextSeq,
              seoSlug: detected.seoSlug,
              detectedSummary: detected.detectedSummary,
              detectedPlaqueType: detected.detectedPlaqueType,
            },
            status: "done",
            error: null,
          };
        });

        categoriesRef.current = workingCats;
        setCategories(workingCats);
        saveCategories(workingCats);

        setBatchItems(newBatchItems);
        setActiveProductId(newBatchItems[0].id);
        setActiveSlotIndex(0);
        setShowBefore(false);
        showToast(
          `${totalImages} foto dimuat (${newBatchItems.length} produk).`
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
    [activeProduct, showToast, updateActiveProduct]
  );

  const handleNewProduct = useCallback(() => {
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
    showToast("Produk baru siap.");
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
      showToast(`Slot ${fromIndex + 1} dijadikan Foto Utama.`);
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
      const wpEntry = wpSyncStateRef.current.codes[code.toUpperCase()];
      const nextSeq = wpEntry ? wpEntry.next : found ? found.lastNumber + 1 : 1;
      updateActiveProduct((item) => ({
        ...item,
        meta: {
          ...item.meta,
          categoryCode: code,
          sequenceNumber: nextSeq,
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

  const handleDownloadCurrent = useCallback(async () => {
    const active = slots[activeSlotIndex];
    if (!active.imageUrl) return;
    setIsDownloadingSingle(true);
    try {
      const filename = await downloadSingleSlot(
        active,
        meta,
        DEFAULT_TEMPLATE_CONFIG,
        brandAssets,
        exportFormat
      );
      showToast(`Foto diunduh: ${filename}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal mengunduh foto.");
    } finally {
      setIsDownloadingSingle(false);
    }
  }, [slots, activeSlotIndex, meta, brandAssets, exportFormat, showToast]);

  const handleDownloadZip = useCallback(async () => {
    if (populatedCount === 0) return;
    setIsExportingZip(true);
    try {
      const { zipName, count } = await downloadProductZip(
        slots,
        meta,
        DEFAULT_TEMPLATE_CONFIG,
        brandAssets,
        exportFormat
      );
      persistCategoryNumber(meta.categoryCode, meta.sequenceNumber);
      showToast(`${count} foto dikemas ke ${zipName}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal membuat file ZIP.");
    } finally {
      setIsExportingZip(false);
    }
  }, [
    populatedCount,
    slots,
    meta,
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
        DEFAULT_TEMPLATE_CONFIG,
        brandAssets,
        exportFormat
      );
      for (const product of batchItems) {
        if (product.slots.some((s) => Boolean(s.imageUrl))) {
          persistCategoryNumber(product.meta.categoryCode, product.meta.sequenceNumber);
        }
      }
      showToast(`${photoCount} foto (${productCount} produk) dikemas ke ${zipName}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal membuat file ZIP batch.");
    } finally {
      setIsExportingAllBatch(false);
    }
  }, [
    batchItems,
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

  const handleSelectCompany = useCallback((id: CompanyId) => {
    setActiveCompanyId(id);
    setViewMode("studio");
    if (id !== "1souvenir") {
      setMobileTab("canvas");
    }
  }, []);

  if (viewMode === "home") {
    return (
      <>
        <CompanyHomeHub
          activeProductCode={productCode}
          populatedCount={populatedCount}
          onEnterCompany={handleSelectCompany}
          onQuickOpenAssets={() => setIsAssetsModalOpen(true)}
        />

        {/* Modal Kelola Kode & Aset (also accessible from Home) */}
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
            <CheckCircle2 className="w-4 h-4 text-[#FFA000] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{toastMessage}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F5F6F8] text-[#111827] lg:overflow-hidden">
      {/* 56px Top Header */}
      <TopHeader
        activeCompany={activeCompany}
        onSelectCompany={handleSelectCompany}
        onGoHome={() => setViewMode("home")}
        productCode={productCode}
        populatedCount={populatedCount}
        batchCount={batchItems.length}
        isExportingZip={isExportingZip}
        isExportingAllBatch={isExportingAllBatch}
        isRightSidebarOpen={isRightSidebarOpen}
        onToggleRightSidebar={() => setIsRightSidebarOpen((v) => !v)}
        onNewProduct={handleNewProduct}
        onOpenAssetsModal={() => setIsAssetsModalOpen(true)}
        onDownloadZip={handleDownloadZip}
        onDownloadAllBatch={handleDownloadAllBatch}
      />

      {/* Mobile / Tablet Panel Switcher (hidden on desktop >= 1024px) */}
      <nav
        aria-label="Navigasi Panel Studio"
        className={`lg:hidden bg-[#FFFFFF] border-b border-[#EAECEF] px-3 py-1.5 grid gap-1 shrink-0 ${
          isCompanyActive ? "grid-cols-3" : "grid-cols-2"
        }`}
      >
        {(
          isCompanyActive
            ? ([
                { id: "slots", label: `Slot (${populatedCount}/3)`, icon: Layers },
                { id: "canvas", label: "Kanvas", icon: ImageIcon },
                { id: "inspector", label: "Pengaturan", icon: SlidersHorizontal },
              ] as const)
            : ([
                { id: "slots", label: "Perusahaan", icon: Layers },
                { id: "canvas", label: "Pratinjau", icon: ImageIcon },
              ] as const)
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
                  ? "bg-[#FFF7E6] text-[#B45309]"
                  : "text-[#6B7280] hover:bg-[#F3F4F6]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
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
            onSelectProduct={handleSelectProduct}
            onRemoveProduct={handleRemoveProduct}
            onSelectSlot={(idx) => {
              setActiveSlotIndex(idx);
              if (activeCompanyId !== "1souvenir") {
                setActiveCompanyId("1souvenir");
              }
              setMobileTab("canvas");
            }}
            onUploadFiles={(files, targetSlot) => {
              if (activeCompanyId !== "1souvenir") {
                setActiveCompanyId("1souvenir");
              }
              void handleUploadFiles(files, targetSlot);
            }}
            onSwapToMain={handleSwapToMain}
            onReorderSlots={handleReorderSlots}
            onRemoveSlot={handleRemoveSlot}
          />
        </div>

        {/* Center Stage: Live 4:5 Canvas (1SOUVENIR) or Coming Soon Brand Stage */}
        <div
          className={`${
            mobileTab === "canvas" ? "flex" : "hidden"
          } lg:flex flex-1 min-w-0 min-h-0`}
        >
          {isCompanyActive ? (
            <CenterCanvasStage
              slots={slots}
              activeSlotIndex={activeSlotIndex}
              meta={meta}
              template={DEFAULT_TEMPLATE_CONFIG}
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
          ) : (
            <ComingSoonStage
              company={activeCompany}
              onGoHome={() => setViewMode("home")}
              onBackToActive={() => handleSelectCompany("1souvenir")}
            />
          )}
        </div>

        {/* Collapsible Right Inspector Panel (320px, hidden on desktop when toggled off or on Coming Soon brands) */}
        {isCompanyActive && (
          <div
            className={`${
              mobileTab === "inspector" ? "flex" : "hidden"
            } ${isRightSidebarOpen ? "lg:flex" : "lg:hidden"} flex-col lg:h-full min-h-0`}
          >
            <RightInspectorPanel
              activeSlot={slots[activeSlotIndex]}
              meta={meta}
              categories={categories}
              exportFormat={exportFormat}
              onCollapse={() => setIsRightSidebarOpen(false)}
              onChangeMeta={handleChangeMeta}
              onIncrementSequence={handleIncrementSequence}
              onChangeCategory={handleChangeCategory}
              onChangeAdjustment={handleChangeAdjustment}
              onResetAdjustments={handleResetActiveAdjustments}
              onChangeExportFormat={handleChangeExportFormat}
            />
          </div>
        )}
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
          <CheckCircle2 className="w-4 h-4 text-[#FFA000] shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

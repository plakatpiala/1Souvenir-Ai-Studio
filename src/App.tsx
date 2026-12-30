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
  loadBrandAssetsForCompany,
  loadCategoriesForCompany,
  loadExportFormat,
  saveBrandAssetsForCompany,
  saveCategoriesForCompany,
  saveExportFormat,
} from "./utils/storage";
import {
  fetchSouvenirMiniaturLastCodesFromServer,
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
import {
  getCompanyById,
  isActiveCompanyId,
  type ActiveCompanyId,
  type CompanyId,
} from "./utils/companies";
import { TopHeader } from "./components/TopHeader";
import { CompanyHomeHub } from "./components/CompanyHomeHub";
import { LeftSlotsPanel } from "./components/LeftSlotsPanel";
import { CenterCanvasStage } from "./components/CenterCanvasStage";
import { ComingSoonStage } from "./components/ComingSoonStage";
import { RightInspectorPanel } from "./components/RightInspectorPanel";
import { BrandAssetsModal } from "./components/BrandAssetsModal";

type MobileTab = "slots" | "canvas" | "inspector";
type AppViewMode = "home" | "studio";

interface CompanyWorkspace {
  categories: CategoryConfig[];
  brandAssets: BrandAssets;
  batchItems: ProductBatchItem[];
  activeProductId: string;
  activeSlotIndex: SlotIndex;
}

function getInitialViewMode(): AppViewMode {
  if (typeof window === "undefined") return "home";
  const params = new URLSearchParams(window.location.search);
  return params.get("autostart") === "1" ? "studio" : "home";
}

function getInitialCompanyId(): CompanyId {
  if (typeof window === "undefined") return "1souvenir";
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("company");
  if (
    raw === "1souvenir" ||
    raw === "souvenirminiatur" ||
    raw === "troppion" ||
    raw === "plakatzone"
  ) {
    return raw;
  }
  return "1souvenir";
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

function createInitialWorkspace(companyId: ActiveCompanyId): CompanyWorkspace {
  const cats = loadCategoriesForCompany(companyId);
  const assets = loadBrandAssetsForCompany(companyId);
  const prodId = `${companyId}-prod-1`;
  return {
    categories: cats,
    brandAssets: { ...assets, watermarkLogoDataUrl: null },
    batchItems: [createInitialProduct(cats, prodId, "Produk 1", 1)],
    activeProductId: prodId,
    activeSlotIndex: 0,
  };
}

export default function App() {
  const [workspaces, setWorkspaces] = useState<Record<ActiveCompanyId, CompanyWorkspace>>(
    () => ({
      "1souvenir": createInitialWorkspace("1souvenir"),
      souvenirminiatur: createInitialWorkspace("souvenirminiatur"),
    })
  );
  const workspacesRef = useRef(workspaces);
  useEffect(() => {
    workspacesRef.current = workspaces;
  }, [workspaces]);

  const [exportFormat, setExportFormat] = useState<ExportFormat>(() => loadExportFormat());

  const [viewMode, setViewMode] = useState<AppViewMode>(() => getInitialViewMode());
  const [activeCompanyId, setActiveCompanyId] = useState<CompanyId>(() =>
    getInitialCompanyId()
  );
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
  const workspaceCompanyId: ActiveCompanyId = isActiveCompanyId(activeCompanyId)
    ? activeCompanyId
    : "1souvenir";
  const currentWorkspace = workspaces[workspaceCompanyId];

  const categories = currentWorkspace.categories;
  const brandAssets = currentWorkspace.brandAssets;
  const batchItems = currentWorkspace.batchItems;
  const activeProductId = currentWorkspace.activeProductId;
  const activeSlotIndex = currentWorkspace.activeSlotIndex;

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

  const updateWorkspace = useCallback(
    (
      companyId: ActiveCompanyId,
      updater: (ws: CompanyWorkspace) => CompanyWorkspace
    ) => {
      setWorkspaces((prev) => {
        const nextWs = updater(prev[companyId]);
        const nextAll = { ...prev, [companyId]: nextWs };
        workspacesRef.current = nextAll;
        return nextAll;
      });
    },
    []
  );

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

  const activeProductCodes = useMemo<Record<ActiveCompanyId, string>>(() => {
    const getCode = (id: ActiveCompanyId) => {
      const ws = workspaces[id];
      const prod =
        ws.batchItems.find((item) => item.id === ws.activeProductId) ??
        ws.batchItems[0];
      return formatProductCode(prod.meta.categoryCode, prod.meta.sequenceNumber);
    };
    return {
      "1souvenir": getCode("1souvenir"),
      souvenirminiatur: getCode("souvenirminiatur"),
    };
  }, [workspaces]);

  const populatedCounts = useMemo<Record<ActiveCompanyId, number>>(() => {
    const getCount = (id: ActiveCompanyId) => {
      const ws = workspaces[id];
      const prod =
        ws.batchItems.find((item) => item.id === ws.activeProductId) ??
        ws.batchItems[0];
      return prod.slots.filter((s) => Boolean(s.imageUrl)).length;
    };
    return {
      "1souvenir": getCount("1souvenir"),
      souvenirminiatur: getCount("souvenirminiatur"),
    };
  }, [workspaces]);

  const setActiveSlotIndex = useCallback(
    (index: SlotIndex) => {
      updateWorkspace(workspaceCompanyId, (ws) => ({
        ...ws,
        activeSlotIndex: index,
      }));
    },
    [updateWorkspace, workspaceCompanyId]
  );

  const updateProductById = useCallback(
    (productId: string, updater: (item: ProductBatchItem) => ProductBatchItem) => {
      updateWorkspace(workspaceCompanyId, (ws) => ({
        ...ws,
        batchItems: ws.batchItems.map((item) =>
          item.id === productId ? updater(item) : item
        ),
      }));
    },
    [updateWorkspace, workspaceCompanyId]
  );

  const updateActiveProduct = useCallback(
    (updater: (item: ProductBatchItem) => ProductBatchItem) => {
      updateProductById(activeProduct.id, updater);
    },
    [activeProduct.id, updateProductById]
  );

  const persistCategoryNumber = useCallback(
    (code: string, seqNum: number, companyId: ActiveCompanyId = workspaceCompanyId) => {
      updateWorkspace(companyId, (ws) => {
        const updated = ws.categories.map((cat) =>
          cat.code === code
            ? { ...cat, lastNumber: Math.max(cat.lastNumber, seqNum) }
            : cat
        );
        saveCategoriesForCompany(companyId, updated);
        return { ...ws, categories: updated };
      });
    },
    [updateWorkspace, workspaceCompanyId]
  );

  // WordPress auto-sync strictly scoped to 1SOUVENIR (plakatpiala.com)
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

        updateWorkspace("1souvenir", (ws) => {
          const mergedCats = mergeWordPressCodesIntoCategories(
            ws.categories,
            res.codes
          );
          saveCategoriesForCompany("1souvenir", mergedCats);

          let nextBatchItems = ws.batchItems;
          if (options?.updateProductSequences !== false) {
            const usedPerCategory = new Map<string, number>();
            nextBatchItems = ws.batchItems.map((item) => {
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
            });
          }

          return {
            ...ws,
            categories: mergedCats,
            batchItems: nextBatchItems,
          };
        });

        const nextWpState: WordPressSyncState = {
          status: "synced",
          updatedAt: res.updated_at,
          codes: res.codes,
          errorMessage: null,
        };
        wpSyncStateRef.current = nextWpState;
        setWpSyncState(nextWpState);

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
    [updateWorkspace]
  );

  // Live WordPress auto-sync for SouvenirMiniatur (souvenirminiatur.com)
  const syncSouvenirMiniaturFromWeb = useCallback(async () => {
    try {
      const res = await fetchSouvenirMiniaturLastCodesFromServer();
      if (!res.data) return null;
      const liveCodes = res.data.codes;

      updateWorkspace("souvenirminiatur", (ws) => {
        const mergedCats = mergeWordPressCodesIntoCategories(
          ws.categories,
          liveCodes
        );
        saveCategoriesForCompany("souvenirminiatur", mergedCats);

        const usedPerCategory = new Map<string, number>();
        const nextBatchItems = ws.batchItems.map((item) => {
          const upper = item.meta.categoryCode.toUpperCase();
          const entry = liveCodes[upper];
          if (!entry) return item;
          const offset = usedPerCategory.get(upper) ?? 0;
          usedPerCategory.set(upper, offset + 1);
          return {
            ...item,
            meta: {
              ...item.meta,
              sequenceNumber: entry.next + offset,
            },
          };
        });

        return {
          ...ws,
          categories: mergedCats,
          batchItems: nextBatchItems,
        };
      });

      return res.data;
    } catch {
      return null;
    }
  }, [updateWorkspace]);

  // Auto-sync silently on first load for both active brands (1SOUVENIR & SouvenirMiniatur)
  useEffect(() => {
    void syncFromWordPress({ updateProductSequences: true });
    void syncSouvenirMiniaturFromWeb();
  }, [syncFromWordPress, syncSouvenirMiniaturFromWeb]);

  const handleUploadFiles = useCallback(
    async (fileList: FileList | File[], targetSlot?: SlotIndex) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const targetCompanyId = workspaceCompanyId;
      const targetCompany = getCompanyById(targetCompanyId);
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
        const wsSnapshot = workspacesRef.current[targetCompanyId];
        const currentProd =
          wsSnapshot.batchItems.find((i) => i.id === wsSnapshot.activeProductId) ??
          wsSnapshot.batchItems[0];

        const updatedSlots = currentProd.slots.map((slot) =>
          slot.index === targetSlot
            ? {
                ...slot,
                imageUrl: dataUrl,
                fileName: file.name,
                naturalWidth: img?.naturalWidth ?? targetCompany.canvas.width,
                naturalHeight: img?.naturalHeight ?? targetCompany.canvas.height,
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
          currentProd.label,
          wsSnapshot.categories
        );

        const shouldUpdateMeta =
          targetSlot === 0 || !currentProd.meta.detectedPlaqueType;

        let nextMeta = currentProd.meta;
        let nextCategories = wsSnapshot.categories;

        if (shouldUpdateMeta) {
          const catChanged = detected.categoryCode !== currentProd.meta.categoryCode;
          const matchedCat = wsSnapshot.categories.find(
            (c) => c.code === detected.categoryCode
          );
          const nextSeq = catChanged
            ? matchedCat
              ? matchedCat.lastNumber + 1
              : 1
            : currentProd.meta.sequenceNumber;

          if (catChanged && matchedCat) {
            nextCategories = wsSnapshot.categories.map((c) =>
              c.code === detected.categoryCode
                ? { ...c, lastNumber: Math.max(c.lastNumber, nextSeq) }
                : c
            );
            saveCategoriesForCompany(targetCompanyId, nextCategories);
          }

          nextMeta = {
            categoryCode: detected.categoryCode,
            sequenceNumber: nextSeq,
            seoSlug: detected.seoSlug || currentProd.meta.seoSlug,
            detectedSummary: detected.detectedSummary,
            detectedPlaqueType: detected.detectedPlaqueType,
          };
        }

        updateWorkspace(targetCompanyId, (ws) => ({
          ...ws,
          categories: nextCategories,
          activeSlotIndex: targetSlot,
          batchItems: ws.batchItems.map((item) =>
            item.id === currentProd.id
              ? {
                  ...item,
                  slots: updatedSlots,
                  meta: nextMeta,
                  status: "done",
                  error: null,
                }
              : item
          ),
        }));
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

      // ZIP archive or multi-image upload — instant filename-based grouping & detection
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

        const wsSnapshot = workspacesRef.current[targetCompanyId];
        const currentProd =
          wsSnapshot.batchItems.find((i) => i.id === wsSnapshot.activeProductId) ??
          wsSnapshot.batchItems[0];
        const workingCats = wsSnapshot.categories.map((c) => ({ ...c }));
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
                  const cloned = currentProd.slots.map((s) => ({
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
          saveCategoriesForCompany(targetCompanyId, workingCats);

          updateWorkspace(targetCompanyId, (ws) => ({
            ...ws,
            categories: workingCats,
            activeSlotIndex: targetSlot ?? 0,
            batchItems: ws.batchItems.map((item) =>
              item.id === currentProd.id
                ? {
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
                  }
                : item
            ),
          }));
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
          const nextId = `${targetCompanyId}-prod-${batchIdCounterRef.current++}`;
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

        saveCategoriesForCompany(targetCompanyId, workingCats);

        updateWorkspace(targetCompanyId, (ws) => ({
          ...ws,
          categories: workingCats,
          batchItems: newBatchItems,
          activeProductId: newBatchItems[0].id,
          activeSlotIndex: 0,
        }));
        setShowBefore(false);
        showToast(`${totalImages} foto dimuat (${newBatchItems.length} produk).`);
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
    [showToast, updateWorkspace, workspaceCompanyId]
  );

  const handleNewProduct = useCallback(() => {
    const nextId = `${workspaceCompanyId}-prod-${batchIdCounterRef.current++}`;
    const currentCats = workspacesRef.current[workspaceCompanyId].categories;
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

    updateWorkspace(workspaceCompanyId, (ws) => ({
      ...ws,
      batchItems: [fresh],
      activeProductId: fresh.id,
      activeSlotIndex: 0,
    }));
    setShowBefore(false);
    showToast("Produk baru siap.");
  }, [
    activeProduct.meta.categoryCode,
    activeProduct.meta.sequenceNumber,
    showToast,
    updateWorkspace,
    workspaceCompanyId,
  ]);

  const handleSelectProduct = useCallback(
    (productId: string) => {
      updateWorkspace(workspaceCompanyId, (ws) => ({
        ...ws,
        activeProductId: productId,
        activeSlotIndex: 0,
      }));
      setShowBefore(false);
    },
    [updateWorkspace, workspaceCompanyId]
  );

  const handleRemoveProduct = useCallback(
    (productId: string) => {
      updateWorkspace(workspaceCompanyId, (ws) => {
        const remaining = ws.batchItems.filter((item) => item.id !== productId);
        if (remaining.length === 0) {
          const fresh = createInitialProduct(
            ws.categories,
            `${workspaceCompanyId}-prod-${batchIdCounterRef.current++}`,
            "Produk 1",
            1
          );
          return {
            ...ws,
            batchItems: [fresh],
            activeProductId: fresh.id,
            activeSlotIndex: 0,
          };
        }
        const nextActiveId =
          ws.activeProductId === productId ? remaining[0].id : ws.activeProductId;
        return {
          ...ws,
          batchItems: remaining,
          activeProductId: nextActiveId,
          activeSlotIndex: ws.activeProductId === productId ? 0 : ws.activeSlotIndex,
        };
      });
    },
    [updateWorkspace, workspaceCompanyId]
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
    [setActiveSlotIndex, showToast, updateActiveProduct]
  );

  const handleReorderSlots = useCallback(
    (fromIndex: SlotIndex, toIndex: SlotIndex) => {
      updateActiveProduct((item) => ({
        ...item,
        slots: reorderSlots(item.slots, fromIndex, toIndex),
      }));
      setActiveSlotIndex(toIndex);
    },
    [setActiveSlotIndex, updateActiveProduct]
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
      const wpEntry =
        workspaceCompanyId === "1souvenir"
          ? wpSyncStateRef.current.codes[code.toUpperCase()]
          : undefined;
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
    [categories, updateActiveProduct, workspaceCompanyId]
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
        exportFormat,
        workspaceCompanyId
      );
      showToast(`Foto diunduh: ${filename}`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Gagal mengunduh foto.");
    } finally {
      setIsDownloadingSingle(false);
    }
  }, [
    slots,
    activeSlotIndex,
    meta,
    brandAssets,
    exportFormat,
    workspaceCompanyId,
    showToast,
  ]);

  const handleDownloadZip = useCallback(async () => {
    if (populatedCount === 0) return;
    setIsExportingZip(true);
    try {
      const { zipName, count } = await downloadProductZip(
        slots,
        meta,
        DEFAULT_TEMPLATE_CONFIG,
        brandAssets,
        exportFormat,
        workspaceCompanyId
      );
      persistCategoryNumber(meta.categoryCode, meta.sequenceNumber, workspaceCompanyId);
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
    workspaceCompanyId,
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
        exportFormat,
        workspaceCompanyId
      );
      for (const product of batchItems) {
        if (product.slots.some((s) => Boolean(s.imageUrl))) {
          persistCategoryNumber(
            product.meta.categoryCode,
            product.meta.sequenceNumber,
            workspaceCompanyId
          );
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
    workspaceCompanyId,
    persistCategoryNumber,
    showToast,
  ]);

  const handleSaveAssets = useCallback(
    (next: BrandAssets) => {
      const sanitized: BrandAssets = { ...next, watermarkLogoDataUrl: null };
      updateWorkspace(workspaceCompanyId, (ws) => ({
        ...ws,
        brandAssets: sanitized,
      }));
      saveBrandAssetsForCompany(workspaceCompanyId, sanitized);
      showToast(`Aset ${getCompanyById(workspaceCompanyId).name} tersimpan.`);
    },
    [showToast, updateWorkspace, workspaceCompanyId]
  );

  const handleSaveCategories = useCallback(
    (next: CategoryConfig[]) => {
      saveCategoriesForCompany(workspaceCompanyId, next);
      updateWorkspace(workspaceCompanyId, (ws) => {
        const currentProd =
          ws.batchItems.find((i) => i.id === ws.activeProductId) ?? ws.batchItems[0];
        let nextBatch = ws.batchItems;
        if (!next.some((c) => c.code === currentProd.meta.categoryCode) && next[0]) {
          nextBatch = ws.batchItems.map((item) =>
            item.id === currentProd.id
              ? {
                  ...item,
                  meta: {
                    ...item.meta,
                    categoryCode: next[0].code,
                    sequenceNumber: next[0].lastNumber + 1,
                  },
                }
              : item
          );
        }
        return {
          ...ws,
          categories: next,
          batchItems: nextBatch,
        };
      });
      showToast("Daftar kode kategori & nomor urut diperbarui.");
    },
    [showToast, updateWorkspace, workspaceCompanyId]
  );

  const handleChangeExportFormat = useCallback((fmt: ExportFormat) => {
    setExportFormat(fmt);
    saveExportFormat(fmt);
  }, []);

  const handleSelectCompany = useCallback((id: CompanyId) => {
    setActiveCompanyId(id);
    setViewMode("studio");
    setShowBefore(false);
    if (!isActiveCompanyId(id)) {
      setMobileTab("canvas");
    }
  }, []);

  const modalCompany = useMemo(
    () => getCompanyById(workspaceCompanyId),
    [workspaceCompanyId]
  );

  if (viewMode === "home") {
    return (
      <>
        <CompanyHomeHub
          activeProductCodes={activeProductCodes}
          populatedCounts={populatedCounts}
          onEnterCompany={handleSelectCompany}
          onQuickOpenAssets={(id) => {
            if (id) setActiveCompanyId(id);
            setIsAssetsModalOpen(true);
          }}
        />

        {/* Modal Kelola Kode & Aset (also accessible from Home) */}
        <BrandAssetsModal
          key={`${workspaceCompanyId}-${isAssetsModalOpen ? "open" : "closed"}`}
          isOpen={isAssetsModalOpen}
          company={modalCompany}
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
                { id: "slots", label: "Slot", icon: Layers },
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
              if (!isCompanyActive) {
                setActiveCompanyId("1souvenir");
              }
              setMobileTab("canvas");
            }}
            onUploadFiles={(files, targetSlot) => {
              if (!isCompanyActive) {
                setActiveCompanyId("1souvenir");
              }
              void handleUploadFiles(files, targetSlot);
            }}
            onSwapToMain={handleSwapToMain}
            onReorderSlots={handleReorderSlots}
            onRemoveSlot={handleRemoveSlot}
          />
        </div>

        {/* Center Stage: Live Brand Canvas (1SOUVENIR 4:5 / SouvenirMiniatur 1:1) or Coming Soon */}
        <div
          className={`${
            mobileTab === "canvas" ? "flex" : "hidden"
          } lg:flex flex-1 min-w-0 min-h-0`}
        >
          {isCompanyActive ? (
            <CenterCanvasStage
              companyId={workspaceCompanyId}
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

        {/* Collapsible Right Inspector Panel (320px) */}
        {isCompanyActive && (
          <div
            className={`${
              mobileTab === "inspector" ? "flex" : "hidden"
            } ${isRightSidebarOpen ? "lg:flex" : "lg:hidden"} flex-col lg:h-full min-h-0`}
          >
            <RightInspectorPanel
              companyId={workspaceCompanyId}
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
        key={`${workspaceCompanyId}-${isAssetsModalOpen ? "open" : "closed"}`}
        isOpen={isAssetsModalOpen}
        company={modalCompany}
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

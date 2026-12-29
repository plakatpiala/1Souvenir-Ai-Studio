import type {
  BrandAssets,
  CategoryConfig,
  ExportFormat,
  WordPressSyncConfig,
} from "../types/studio";
import { DEFAULT_CATEGORIES, DEFAULT_WHATSAPP } from "./studioLogic";

const STORAGE_KEYS = {
  categories: "1souvenir_studio_categories_v1",
  brandAssets: "1souvenir_studio_brand_assets_v1",
  exportFormat: "1souvenir_studio_export_format_v1",
  wpSync: "1souvenir_studio_wp_sync_v1",
} as const;

export function loadCategories(): CategoryConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.categories);
    if (!raw) return DEFAULT_CATEGORIES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CATEGORIES;
    const valid = parsed.filter(
      (item): item is CategoryConfig =>
        item &&
        typeof item.code === "string" &&
        item.code.trim().length > 0 &&
        typeof item.name === "string" &&
        typeof item.lastNumber === "number"
    );
    return valid.length > 0 ? valid : DEFAULT_CATEGORIES;
  } catch {
    return DEFAULT_CATEGORIES;
  }
}

export function saveCategories(categories: CategoryConfig[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(categories));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadBrandAssets(): BrandAssets {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.brandAssets);
    if (!raw) {
      return {
        watermarkLogoDataUrl: null,
        colorLogoDataUrl: null,
        whatsappNumber: DEFAULT_WHATSAPP,
      };
    }
    const parsed = JSON.parse(raw) as Partial<BrandAssets>;
    return {
      watermarkLogoDataUrl:
        typeof parsed.watermarkLogoDataUrl === "string" ? parsed.watermarkLogoDataUrl : null,
      colorLogoDataUrl:
        typeof parsed.colorLogoDataUrl === "string" ? parsed.colorLogoDataUrl : null,
      whatsappNumber:
        typeof parsed.whatsappNumber === "string" && parsed.whatsappNumber.trim().length > 0
          ? parsed.whatsappNumber.trim()
          : DEFAULT_WHATSAPP,
    };
  } catch {
    return {
      watermarkLogoDataUrl: null,
      colorLogoDataUrl: null,
      whatsappNumber: DEFAULT_WHATSAPP,
    };
  }
}

export function saveBrandAssets(assets: BrandAssets): void {
  try {
    localStorage.setItem(STORAGE_KEYS.brandAssets, JSON.stringify(assets));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadExportFormat(): ExportFormat {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.exportFormat);
    if (raw === "webp" || raw === "jpg" || raw === "png") return raw;
    return "webp";
  } catch {
    return "webp";
  }
}

export function saveExportFormat(format: ExportFormat): void {
  try {
    localStorage.setItem(STORAGE_KEYS.exportFormat, format);
  } catch {
    // Ignore
  }
}

export function loadWpSyncConfig(): WordPressSyncConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.wpSync);
    if (!raw) return { endpointUrl: "", apiKey: "" };
    const parsed = JSON.parse(raw) as Partial<WordPressSyncConfig>;
    return {
      endpointUrl:
        typeof parsed.endpointUrl === "string" ? parsed.endpointUrl.trim() : "",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey.trim() : "",
    };
  } catch {
    return { endpointUrl: "", apiKey: "" };
  }
}

export function saveWpSyncConfig(config: WordPressSyncConfig): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.wpSync,
      JSON.stringify({
        endpointUrl: config.endpointUrl.trim(),
        apiKey: config.apiKey.trim(),
      })
    );
  } catch {
    // Ignore storage quota issues gracefully
  }
}


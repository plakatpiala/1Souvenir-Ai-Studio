import type { BrandAssets, CategoryConfig, ExportFormat } from "../types/studio";
import type { ActiveCompanyId } from "./companies";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SOUVENIRMINIATUR_ASSETS,
  DEFAULT_SOUVENIRMINIATUR_CATEGORIES,
  DEFAULT_WHATSAPP,
} from "./studioLogic";

const STORAGE_KEYS = {
  categories: "1souvenir_studio_categories_v2",
  brandAssets: "1souvenir_studio_brand_assets_v1",
  exportFormat: "1souvenir_studio_export_format_v1",
  souvenirminiaturCategories: "souvenirminiatur_studio_categories_v2",
  souvenirminiaturBrandAssets: "souvenirminiatur_studio_brand_assets_v1",
} as const;

function getCategoryStorageKey(companyId: ActiveCompanyId): string {
  return companyId === "souvenirminiatur"
    ? STORAGE_KEYS.souvenirminiaturCategories
    : STORAGE_KEYS.categories;
}

function getBrandAssetsStorageKey(companyId: ActiveCompanyId): string {
  return companyId === "souvenirminiatur"
    ? STORAGE_KEYS.souvenirminiaturBrandAssets
    : STORAGE_KEYS.brandAssets;
}

export function loadCategoriesForCompany(companyId: ActiveCompanyId): CategoryConfig[] {
  const defaults =
    companyId === "souvenirminiatur"
      ? DEFAULT_SOUVENIRMINIATUR_CATEGORIES
      : DEFAULT_CATEGORIES;
  try {
    const raw = localStorage.getItem(getCategoryStorageKey(companyId));
    if (!raw) return defaults.map((c) => ({ ...c }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return defaults.map((c) => ({ ...c }));
    const valid = parsed.filter(
      (item): item is CategoryConfig =>
        item &&
        typeof item.code === "string" &&
        item.code.trim().length > 0 &&
        typeof item.name === "string" &&
        typeof item.lastNumber === "number"
    );
    return valid.length > 0 ? valid : defaults.map((c) => ({ ...c }));
  } catch {
    return defaults.map((c) => ({ ...c }));
  }
}

export function saveCategoriesForCompany(
  companyId: ActiveCompanyId,
  categories: CategoryConfig[]
): void {
  try {
    localStorage.setItem(getCategoryStorageKey(companyId), JSON.stringify(categories));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadCategories(): CategoryConfig[] {
  return loadCategoriesForCompany("1souvenir");
}

export function saveCategories(categories: CategoryConfig[]): void {
  saveCategoriesForCompany("1souvenir", categories);
}

export function loadBrandAssetsForCompany(companyId: ActiveCompanyId): BrandAssets {
  if (companyId === "souvenirminiatur") {
    try {
      const raw = localStorage.getItem(getBrandAssetsStorageKey("souvenirminiatur"));
      if (!raw) return { ...DEFAULT_SOUVENIRMINIATUR_ASSETS };
      const parsed = JSON.parse(raw) as Partial<BrandAssets>;
      return {
        watermarkLogoDataUrl: null,
        colorLogoDataUrl:
          typeof parsed.colorLogoDataUrl === "string" ? parsed.colorLogoDataUrl : null,
        whatsappNumber:
          typeof parsed.whatsappNumber === "string" && parsed.whatsappNumber.trim().length > 0
            ? parsed.whatsappNumber.trim()
            : DEFAULT_SOUVENIRMINIATUR_ASSETS.whatsappNumber,
        secondaryPhone:
          typeof parsed.secondaryPhone === "string"
            ? parsed.secondaryPhone.trim()
            : DEFAULT_SOUVENIRMINIATUR_ASSETS.secondaryPhone,
        callLabel:
          typeof parsed.callLabel === "string" && parsed.callLabel.trim().length > 0
            ? parsed.callLabel.trim()
            : DEFAULT_SOUVENIRMINIATUR_ASSETS.callLabel,
        email:
          typeof parsed.email === "string" && parsed.email.trim().length > 0
            ? parsed.email.trim()
            : DEFAULT_SOUVENIRMINIATUR_ASSETS.email,
        watermarkText:
          typeof parsed.watermarkText === "string" && parsed.watermarkText.trim().length > 0
            ? parsed.watermarkText.trim()
            : DEFAULT_SOUVENIRMINIATUR_ASSETS.watermarkText,
      };
    } catch {
      return { ...DEFAULT_SOUVENIRMINIATUR_ASSETS };
    }
  }

  try {
    const raw = localStorage.getItem(getBrandAssetsStorageKey("1souvenir"));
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

export function saveBrandAssetsForCompany(
  companyId: ActiveCompanyId,
  assets: BrandAssets
): void {
  try {
    localStorage.setItem(getBrandAssetsStorageKey(companyId), JSON.stringify(assets));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadBrandAssets(): BrandAssets {
  return loadBrandAssetsForCompany("1souvenir");
}

export function saveBrandAssets(assets: BrandAssets): void {
  saveBrandAssetsForCompany("1souvenir", assets);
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



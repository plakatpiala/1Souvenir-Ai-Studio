import { OFFICIAL_COLOR_LOGO_URL } from "./sampleSet";

export type CompanyId = "1souvenir" | "troppion" | "plakatzone" | "souvenirminiatur";
export type ActiveCompanyId = "1souvenir" | "souvenirminiatur";

export interface CompanyCanvasSpec {
  width: number;
  height: number;
  aspectLabel: string;
  thumbWidth: number;
  thumbHeight: number;
}

export interface CompanyProfile {
  id: CompanyId;
  name: string;
  tagline: string;
  logoUrl: string;
  logoSurface: "light" | "dark";
  status: "active" | "coming_soon";
  description: string;
  canvas: CompanyCanvasSpec;
}

export const SOUVENIRMINIATUR_LOGO_URL = "/assets/aistudio/image_fb8efda3.png";

export const COMPANIES: CompanyProfile[] = [
  {
    id: "1souvenir",
    name: "1SOUVENIR",
    tagline: "Better Engagement",
    logoUrl: OFFICIAL_COLOR_LOGO_URL,
    logoSurface: "light",
    status: "active",
    description: "Template 4:5 siap pakai dengan 20 kategori & ekspor ZIP.",
    canvas: {
      width: 1000,
      height: 1250,
      aspectLabel: "4:5",
      thumbWidth: 200,
      thumbHeight: 250,
    },
  },
  {
    id: "souvenirminiatur",
    name: "SouvenirMiniatur",
    tagline: "Custom Gift Solutions",
    logoUrl: SOUVENIRMINIATUR_LOGO_URL,
    logoSurface: "light",
    status: "active",
    description: "Template 1:1 persegi dengan logo, watermark situs, kontak & garis kuning.",
    canvas: {
      width: 1000,
      height: 1000,
      aspectLabel: "1:1",
      thumbWidth: 200,
      thumbHeight: 200,
    },
  },
  {
    id: "troppion",
    name: "TROPPION",
    tagline: "Moments Made Grand",
    logoUrl: "/assets/aistudio/image_9ac8bfaa.png",
    logoSurface: "dark",
    status: "coming_soon",
    description:
      "Tata letak kanvas, posisi emblem, watermark, dan format katalog khusus untuk TROPPION sedang disiapkan sesuai identitas visual brand.",
    canvas: {
      width: 1000,
      height: 1250,
      aspectLabel: "4:5",
      thumbWidth: 200,
      thumbHeight: 250,
    },
  },
  {
    id: "plakatzone",
    name: "PLAKATZONE",
    tagline: "For Every Achievement",
    logoUrl: "/assets/aistudio/image_b7da07cd.png",
    logoSurface: "light",
    status: "coming_soon",
    description:
      "Tata letak kanvas, posisi logo, watermark, dan format katalog khusus untuk PLAKATZONE sedang disiapkan sesuai identitas visual brand.",
    canvas: {
      width: 1000,
      height: 1250,
      aspectLabel: "4:5",
      thumbWidth: 200,
      thumbHeight: 250,
    },
  },
];

export function getCompanyById(id: CompanyId): CompanyProfile {
  return COMPANIES.find((c) => c.id === id) ?? COMPANIES[0];
}

export function isActiveCompanyId(id: CompanyId): id is ActiveCompanyId {
  return id === "1souvenir" || id === "souvenirminiatur";
}


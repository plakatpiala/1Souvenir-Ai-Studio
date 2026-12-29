import { OFFICIAL_COLOR_LOGO_URL } from "./sampleSet";

export type CompanyId = "1souvenir" | "troppion" | "plakatzone" | "souvenirminiatur";

export interface CompanyProfile {
  id: CompanyId;
  name: string;
  tagline: string;
  logoUrl: string;
  logoSurface: "light" | "dark";
  status: "active" | "coming_soon";
  description: string;
}

export const COMPANIES: CompanyProfile[] = [
  {
    id: "1souvenir",
    name: "1SOUVENIR",
    tagline: "Better Engagement",
    logoUrl: OFFICIAL_COLOR_LOGO_URL,
    logoSurface: "light",
    status: "active",
    description: "Template katalog 4:5 resmi dengan logo, watermark, dan sinkronisasi kode produk.",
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
  },
  {
    id: "souvenirminiatur",
    name: "SouvenirMiniatur",
    tagline: "Custom Gift Solutions",
    logoUrl: "/assets/aistudio/image_fb8efda3.png",
    logoSurface: "light",
    status: "coming_soon",
    description:
      "Tata letak kanvas, posisi logo, watermark, dan format katalog khusus untuk SouvenirMiniatur sedang disiapkan sesuai identitas visual brand.",
  },
];

export function getCompanyById(id: CompanyId): CompanyProfile {
  return COMPANIES.find((c) => c.id === id) ?? COMPANIES[0];
}

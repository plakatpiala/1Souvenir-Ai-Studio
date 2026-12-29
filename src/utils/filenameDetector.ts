import type { CategoryConfig } from "../types/studio";
import { sanitizeSeoSlug } from "./studioLogic";

export interface FilenameDetectionResult {
  categoryCode: string;
  detectedPlaqueType: string;
  seoSlug: string;
  detectedSummary: string;
  matchedFromFilename: boolean;
}

const VIEW_SUFFIX_REGEX =
  /^(kotak\s+terbuka(\s+tampak\s+depan)?|tampak\s+(depan|belakang|samping|serong|atas)|dalam\s+kemasan|detail(\s+(serong|depan|belakang|samping|kiri|kanan|logo|plat))?|utama|depan|belakang|samping|serong|kemasan|box|packaging|front|back|side|main|cover|hero|angle|foto\s*\d+|\d+[a-z]?|[a-z])$/i;

const TRAILING_SHOT_REGEX =
  /[\s-]+(kotak\s+terbuka(?:\s+tampak\s+depan)?|tampak\s+(?:depan|belakang|samping|serong)|dalam\s+kemasan|detail(?:\s+(?:serong|depan|belakang|samping))?|utama|depan|belakang|samping|serong|kemasan|front|back|side|main|cover|foto\s*\d+|\d{1,2})$/i;

const LEADING_DATE_OR_JOB_REGEX = /^(?:20\d{2}[\s.-]?\d{2,4}(?:[\s.-]?\d{2})?|\d{6,8})[\s-]+/;

const TRAILING_RANDOM_HASH_REGEX = /[\s_-]+[0-9a-f]{6,10}$/i;

const KEYWORD_RULES: Array<{
  pattern: RegExp;
  preferredCodes: string[];
  nameHints: string[];
}> = [
  // Multi-word plaque types first so "Plakat Kayu Logam" matches PK (Plakat Kayu), not PL
  {
    pattern: /\bplakat\s+kayu\b/i,
    preferredCodes: ["PK"],
    nameHints: ["kayu"],
  },
  {
    pattern: /\bplakat\s+(akrilik|acrylic)\b/i,
    preferredCodes: ["PA"],
    nameHints: ["akrilik", "acrylic"],
  },
  {
    pattern: /\bplakat\s+(kristal|crystal)\b/i,
    preferredCodes: ["PKR"],
    nameHints: ["kristal", "crystal"],
  },
  {
    pattern: /\bplakat\s+(resin|fiber|fiberglass)\b/i,
    preferredCodes: ["PR"],
    nameHints: ["resin", "fiber"],
  },
  {
    pattern: /\bplakat\s+(frame|bingkai|pigura)\b/i,
    preferredCodes: ["PB"],
    nameHints: ["frame", "bingkai"],
  },
  {
    pattern: /\bplakat\s+(logam|kuningan|timah|stainless|metal|cor)\b/i,
    preferredCodes: ["PL"],
    nameHints: ["logam", "kuningan"],
  },
  // Specific product categories
  {
    pattern: /\b(piala|trofi|trophy)\b/i,
    preferredCodes: ["PI"],
    nameHints: ["piala", "trofi"],
  },
  {
    pattern: /\b(miniatur|miniature|replika)\b/i,
    preferredCodes: ["MN"],
    nameHints: ["miniatur"],
  },
  {
    pattern: /\b(medali|medal)\b/i,
    preferredCodes: ["MD"],
    nameHints: ["medali"],
  },
  // Single material keywords fallback
  {
    pattern: /\b(kayu|wood|wooden|bludru)\b/i,
    preferredCodes: ["PK"],
    nameHints: ["kayu"],
  },
  {
    pattern: /\b(akrilik|acrylic)\b/i,
    preferredCodes: ["PA"],
    nameHints: ["akrilik", "acrylic"],
  },
  {
    pattern: /\b(kristal|crystal)\b/i,
    preferredCodes: ["PKR"],
    nameHints: ["kristal", "crystal"],
  },
  {
    pattern: /\b(resin|fiber|fiberglass)\b/i,
    preferredCodes: ["PR"],
    nameHints: ["resin", "fiber"],
  },
  {
    pattern: /\b(frame|bingkai|pigura)\b/i,
    preferredCodes: ["PB"],
    nameHints: ["frame", "bingkai"],
  },
  {
    pattern: /\b(logam|kuningan|timah|stainless|metal)\b/i,
    preferredCodes: ["PL"],
    nameHints: ["logam"],
  },
  {
    pattern: /\b(souvenir|suvenir|tumbler|mug|pin|lencana|gantungan|notebook|jam\s+meja|gift\s*set)\b/i,
    preferredCodes: ["SV"],
    nameHints: ["souvenir"],
  },
];

const PRODUCT_TYPE_SEGMENT_REGEX =
  /\b(plakat|piala|trofi|trophy|miniatur|medali|souvenir|suvenir|vandel|frame|bingkai|box|kotak)\b/i;

export function normalizeFilenameStem(filename: string): string {
  const withoutExt = filename.replace(/\.[^.]+$/, "");
  const withoutHash = withoutExt.replace(TRAILING_RANDOM_HASH_REGEX, "");
  return withoutHash
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts a normalized product grouping key from a filename by stripping
 * trailing shot/angle/sequence descriptors (e.g., "Detail Serong", "Dalam Kemasan", "1", "2").
 */
export function extractProductKeyFromFilename(filename: string): string {
  const stem = normalizeFilenameStem(filename);
  if (!stem) return "";

  const dashSegments = stem
    .split(/\s+-\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (dashSegments.length >= 2) {
    const trimmed = [...dashSegments];
    while (trimmed.length > 1 && VIEW_SUFFIX_REGEX.test(trimmed[trimmed.length - 1])) {
      trimmed.pop();
    }
    return trimmed.join(" - ");
  }

  // Fallback for single-segment names with trailing view/number suffix: e.g. "Plakat Akrilik BUMN 1"
  const stripped = stem.replace(TRAILING_SHOT_REGEX, "").trim();
  return stripped || stem;
}

function findCategory(
  categories: CategoryConfig[],
  preferredCodes: string[],
  nameHints: string[]
): CategoryConfig | undefined {
  for (const code of preferredCodes) {
    const exact = categories.find((c) => c.code.toUpperCase() === code.toUpperCase());
    if (exact) return exact;
  }
  for (const hint of nameHints) {
    const lowerHint = hint.toLowerCase();
    const byName = categories.find((c) => c.name.toLowerCase().includes(lowerHint));
    if (byName) return byName;
  }
  return undefined;
}

function stripLeadingCodePrefix(text: string, categories: CategoryConfig[]): string {
  for (const cat of categories) {
    const escaped = cat.code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`^${escaped}[\\s-]*\\d+[\\s-]+`, "i");
    if (regex.test(text)) {
      return text.replace(regex, "").trim();
    }
  }
  return text;
}

function buildCleanSeoSlug(
  primaryKey: string,
  categories: CategoryConfig[]
): string {
  if (!primaryKey) return "";

  const dashSegments = primaryKey
    .split(/\s+-\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  let working = primaryKey;
  if (dashSegments.length >= 2) {
    const filtered = dashSegments.filter((seg, idx) => {
      if (idx === 0 && /^(?:20\d{2}[\s.-]?\d{2,4}(?:[\s.-]?\d{2})?|\d{4,8})$/.test(seg)) {
        return false;
      }
      if (VIEW_SUFFIX_REGEX.test(seg)) return false;
      return true;
    });
    working = (filtered.length > 0 ? filtered : dashSegments).join(" ");
  } else {
    working = working.replace(LEADING_DATE_OR_JOB_REGEX, "").trim();
  }

  working = stripLeadingCodePrefix(working, categories);
  // Avoid generic camera filenames becoming SEO slugs
  if (/^(img|dsc|pxl|mvimg|photo|whatsapp\s*image|screenshot)[\s_-]*\d*/i.test(working)) {
    return "";
  }

  return sanitizeSeoSlug(working);
}

/**
 * Instantly detects plaque / souvenir category, human-readable product type,
 * and SEO slug directly from uploaded file names (and optional ZIP folder label).
 */
export function detectProductFromFilenames(
  fileNames: string[],
  groupLabel: string,
  categories: CategoryConfig[]
): FilenameDetectionResult {
  const safeCategories =
    categories.length > 0
      ? categories
      : [{ code: "PK", name: "Plakat Kayu", lastNumber: 821 }];

  const normalizedNames = fileNames.map(normalizeFilenameStem).filter(Boolean);
  const normalizedLabel = groupLabel ? normalizeFilenameStem(groupLabel) : "";
  const primaryKey =
    (fileNames[0] ? extractProductKeyFromFilename(fileNames[0]) : "") ||
    normalizedLabel;

  const searchCorpus = [normalizedLabel, ...normalizedNames].filter(Boolean).join(" | ");

  let matchedCategory: CategoryConfig | undefined;

  // 1. Check custom category exact name match first (longest name wins, e.g. "Plakat Kayu" over "Plakat")
  const sortedByNameLen = [...safeCategories].sort((a, b) => b.name.length - a.name.length);
  for (const cat of sortedByNameLen) {
    const cleanCatName = cat.name.replace(/\s*\/\s*/g, " ").trim();
    if (cleanCatName.length >= 4) {
      const escaped = cleanCatName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`\\b${escaped}\\b`, "i").test(searchCorpus)) {
        matchedCategory = cat;
        break;
      }
    }
  }

  // 2. Check structured material/type keyword rules
  if (!matchedCategory) {
    for (const rule of KEYWORD_RULES) {
      if (rule.pattern.test(searchCorpus)) {
        const found = findCategory(safeCategories, rule.preferredCodes, rule.nameHints);
        if (found) {
          matchedCategory = found;
          break;
        }
      }
    }
  }

  // 3. Check explicit category code prefix (e.g. "PK 822 ...", "PA411 ...", "PKR-205 ...")
  if (!matchedCategory) {
    const sortedByCodeLen = [...safeCategories].sort((a, b) => b.code.length - a.code.length);
    for (const cat of sortedByCodeLen) {
      const escaped = cat.code.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const codePattern = new RegExp(`(?:^|[\\s|/\\-])${escaped}[\\s-]?\\d+\\b`, "i");
      if (codePattern.test(searchCorpus)) {
        matchedCategory = cat;
        break;
      }
    }
  }

  const matchedFromFilename = Boolean(matchedCategory);
  const finalCategory = matchedCategory ?? safeCategories[0];

  // Determine specific human-readable plaque type from filename segment if descriptive
  let detectedPlaqueType = finalCategory.name;
  const keySegments = primaryKey
    .split(/\s+-\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const typeSegment = keySegments.find(
    (seg) =>
      PRODUCT_TYPE_SEGMENT_REGEX.test(seg) &&
      seg.length >= 5 &&
      seg.length <= 55 &&
      !VIEW_SUFFIX_REGEX.test(seg)
  );
  if (typeSegment) {
    detectedPlaqueType = stripLeadingCodePrefix(
      typeSegment.replace(LEADING_DATE_OR_JOB_REGEX, "").trim(),
      safeCategories
    );
  }

  const seoSlug = buildCleanSeoSlug(primaryKey, safeCategories);
  const detectedSummary = matchedFromFilename
    ? `Terdeteksi otomatis dari nama file: ${detectedPlaqueType} (${finalCategory.code} — ${finalCategory.name}).`
    : `Nama file belum menyebut jenis plakat secara spesifik (default ${finalCategory.code} — ${finalCategory.name}).`;

  return {
    categoryCode: finalCategory.code,
    detectedPlaqueType,
    seoSlug,
    detectedSummary,
    matchedFromFilename,
  };
}

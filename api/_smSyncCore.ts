const SOUVENIRMINIATUR_SITEMAP_URL = "https://souvenirminiatur.com/product-sitemap.xml";
const ALLOWED_SM_CODES = new Set(["MP", "MB", "MK", "MC", "MT", "MJ"]);

export interface SmCodeEntry {
  last: number;
  next: number;
}

export interface ServerSmSyncResult {
  status: number;
  body: Record<string, unknown>;
}

/**
 * Parses souvenirminiatur.com product-sitemap.xml and returns the highest sequence number
 * per official category code (MP, MB, MK, MC, MT, MJ).
 */
export function parseSouvenirMiniaturSitemapXml(
  xml: string
): Record<string, SmCodeEntry> {
  const maxByCode: Record<string, number> = {};
  const slugRegex = /https:\/\/souvenirminiatur\.com\/produk\/([a-z0-9-]+)\//gi;
  let match: RegExpExecArray | null;

  while ((match = slugRegex.exec(xml)) !== null) {
    const slug = match[1];
    const codeMatch = slug.match(/^([a-z]{2,3})(\d+)(?:-|$)/i);
    if (!codeMatch) continue;
    const code = codeMatch[1].toUpperCase();
    if (!ALLOWED_SM_CODES.has(code)) continue;
    const num = Number.parseInt(codeMatch[2], 10);
    if (!Number.isFinite(num) || num <= 0) continue;
    if (!maxByCode[code] || num > maxByCode[code]) {
      maxByCode[code] = num;
    }
  }

  const codes: Record<string, SmCodeEntry> = {};
  for (const [code, last] of Object.entries(maxByCode)) {
    codes[code] = { last, next: last + 1 };
  }
  return codes;
}

export async function fetchSouvenirMiniaturLastCodesServer(): Promise<ServerSmSyncResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(SOUVENIRMINIATUR_SITEMAP_URL, {
      method: "GET",
      headers: {
        "User-Agent": "1SouvenirCatalogStudio/1.0",
        Accept: "application/xml, text/xml, */*",
        "Cache-Control": "no-cache",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        status: response.status >= 400 && response.status < 600 ? response.status : 502,
        body: {
          error: `souvenirminiatur.com merespons HTTP ${response.status}.`,
        },
      };
    }

    const xml = await response.text();
    const codes = parseSouvenirMiniaturSitemapXml(xml);

    if (Object.keys(codes).length === 0) {
      return {
        status: 502,
        body: { error: "Kode produk tidak ditemukan di sitemap souvenirminiatur.com." },
      };
    }

    return {
      status: 200,
      body: {
        status: "ok",
        updated_at: new Date().toISOString(),
        source: "souvenirminiatur.com",
        codes,
      },
    };
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      status: 504,
      body: {
        error: isAbort
          ? "Koneksi ke souvenirminiatur.com timeout."
          : "Gagal mengambil kode produk terbaru dari souvenirminiatur.com.",
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

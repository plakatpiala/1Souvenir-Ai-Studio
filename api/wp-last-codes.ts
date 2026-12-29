const DEFAULT_WP_SYNC_ENDPOINT =
  "https://plakatpiala.com/wp-json/souvenir-ai/v1/last-codes";

interface VercelRequestLike {
  method?: string;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  setHeader?: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

function isPrivateOrBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  if (
    host.startsWith("fe80:") ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("::ffff:127.") ||
    host.startsWith("::ffff:10.") ||
    host.startsWith("::ffff:192.168.") ||
    host.startsWith("::ffff:169.254.")
  ) {
    return true;
  }

  return false;
}

function validateSafeWpEndpointUrl(rawUrl: string): URL {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error("WP_SYNC_ENDPOINT_URL kosong.");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Format WP_SYNC_ENDPOINT_URL tidak valid.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("WP_SYNC_ENDPOINT_URL harus menggunakan http:// atau https://.");
  }
  if (isPrivateOrBlockedHostname(parsed.hostname)) {
    throw new Error("Host WP_SYNC_ENDPOINT_URL tidak diizinkan.");
  }
  return parsed;
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader?.("Cache-Control", "no-store, no-cache, must-revalidate");

  const apiKey = process.env.WP_SYNC_API_KEY?.trim();
  if (!apiKey) {
    return res.status(503).json({
      configured: false,
      error:
        "WP_SYNC_API_KEY belum terkonfigurasi di Environment Variables server.",
    });
  }

  const endpointUrl =
    process.env.WP_SYNC_ENDPOINT_URL?.trim() || DEFAULT_WP_SYNC_ENDPOINT;

  let safeUrl: URL;
  try {
    safeUrl = validateSafeWpEndpointUrl(endpointUrl);
  } catch (err: unknown) {
    return res.status(400).json({
      error:
        err instanceof Error
          ? err.message
          : "Konfigurasi endpoint WordPress tidak valid.",
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(safeUrl.toString(), {
      method: "GET",
      headers: {
        "X-Souvenir-Key": apiKey,
        Accept: "application/json",
        "Cache-Control": "no-cache",
      },
      signal: controller.signal,
    });

    let parsedBody: unknown = null;
    try {
      parsedBody = await response.json();
    } catch {
      parsedBody = null;
    }

    if (response.status === 401 || response.status === 403) {
      return res.status(401).json({
        error:
          "WP_SYNC_API_KEY ditolak oleh WordPress (401). Periksa kecocokan kunci di Environment Variables Vercel.",
      });
    }

    if (!response.ok) {
      const upstreamMsg =
        parsedBody &&
        typeof parsedBody === "object" &&
        typeof (parsedBody as Record<string, unknown>).message === "string"
          ? String((parsedBody as Record<string, unknown>).message)
          : `WordPress merespons HTTP ${response.status}.`;
      return res
        .status(response.status >= 400 && response.status < 600 ? response.status : 502)
        .json({ error: upstreamMsg });
    }

    if (!parsedBody || typeof parsedBody !== "object") {
      return res.status(502).json({
        error: "Respons JSON dari WordPress tidak valid.",
      });
    }

    return res.status(200).json(parsedBody);
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return res.status(504).json({
      error: isAbort
        ? "Koneksi ke server WordPress timeout."
        : "Gagal menghubungi endpoint WordPress dari server.",
    });
  } finally {
    clearTimeout(timeout);
  }
}

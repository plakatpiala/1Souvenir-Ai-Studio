export const DEFAULT_WP_SYNC_ENDPOINT =
  "https://plakatpiala.com/wp-json/souvenir-ai/v1/last-codes";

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

  // IPv4 private, loopback, and link-local ranges
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  // IPv6 loopback / link-local / unique local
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

export function validateSafeWpEndpointUrl(rawUrl: string): URL {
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

export interface ServerWpSyncResult {
  status: number;
  body: Record<string, unknown>;
}

export async function fetchWordPressLastCodesServer(
  endpointUrl: string,
  apiKey: string
): Promise<ServerWpSyncResult> {
  const safeUrl = validateSafeWpEndpointUrl(endpointUrl);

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
      return {
        status: 401,
        body: {
          error:
            "WP_SYNC_API_KEY ditolak oleh WordPress (401). Periksa kecocokan kunci di Settings > Secrets.",
        },
      };
    }

    if (!response.ok) {
      const upstreamMsg =
        parsedBody &&
        typeof parsedBody === "object" &&
        typeof (parsedBody as Record<string, unknown>).message === "string"
          ? String((parsedBody as Record<string, unknown>).message)
          : `WordPress merespons HTTP ${response.status}.`;
      return {
        status: response.status >= 400 && response.status < 600 ? response.status : 502,
        body: { error: upstreamMsg },
      };
    }

    if (!parsedBody || typeof parsedBody !== "object") {
      return {
        status: 502,
        body: { error: "Respons JSON dari WordPress tidak valid." },
      };
    }

    return {
      status: 200,
      body: parsedBody as Record<string, unknown>,
    };
  } catch (err: unknown) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    return {
      status: 504,
      body: {
        error: isAbort
          ? "Koneksi ke server WordPress timeout."
          : "Gagal menghubungi endpoint WordPress dari server.",
      },
    };
  } finally {
    clearTimeout(timeout);
  }
}

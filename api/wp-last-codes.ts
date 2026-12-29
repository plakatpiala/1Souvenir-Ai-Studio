import {
  DEFAULT_WP_SYNC_ENDPOINT,
  fetchWordPressLastCodesServer,
} from "./_wpSyncCore";

interface VercelRequestLike {
  method?: string;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  setHeader?: (name: string, value: string) => void;
  json: (body: unknown) => void;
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

  try {
    const result = await fetchWordPressLastCodesServer(endpointUrl, apiKey);
    return res.status(result.status).json(result.body);
  } catch (err: unknown) {
    return res.status(400).json({
      error:
        err instanceof Error
          ? err.message
          : "Konfigurasi endpoint WordPress tidak valid.",
    });
  }
}

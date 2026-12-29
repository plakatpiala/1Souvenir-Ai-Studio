import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  analyzeProductSetWithGemini,
  isValidImagePayload,
  type CategoryItem,
} from "./api/_analyzeCore";
import {
  DEFAULT_WP_SYNC_ENDPOINT,
  fetchWordPressLastCodesServer,
} from "./api/_wpSyncCore";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      hasApiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
      hasWpSyncKey: Boolean(process.env.WP_SYNC_API_KEY?.trim()),
    });
  });

  app.get("/api/wp-last-codes", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    const apiKey = process.env.WP_SYNC_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        configured: false,
        error:
          "WP_SYNC_API_KEY belum terkonfigurasi di server. Tambahkan di Settings > Secrets.",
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
  });

  app.post("/api/analyze-set", async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        return res.status(503).json({
          error:
            "GEMINI_API_KEY belum terkonfigurasi di server. Periksa panel Settings > Secrets.",
        });
      }

      const body = req.body as {
        images?: unknown[];
        categories?: CategoryItem[];
      };

      const images = Array.isArray(body.images)
        ? body.images.filter(isValidImagePayload)
        : [];

      if (images.length === 0) {
        return res.status(400).json({
          error: "Unggah minimal 1 foto produk sebelum menjalankan analisis AI.",
        });
      }

      const result = await analyzeProductSetWithGemini(
        apiKey,
        images,
        body.categories
      );

      return res.json({ result });
    } catch (error: unknown) {
      const err = error as { status?: number; message?: string };
      console.error("[/api/analyze-set] Error:", err);
      const status = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
      let message = "Gagal menganalisis foto dengan Gemini API.";
      if (status === 429) {
        message = "Kuota Gemini API sedang penuh (429). Tunggu sebentar lalu coba lagi.";
      } else if (status === 401 || status === 403) {
        message = "API key Gemini tidak valid atau belum memiliki akses. Periksa Settings > Secrets.";
      } else if (err?.message) {
        message = `Gagal menganalisis foto: ${err.message}`;
      }
      return res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`1SOUVENIR AI Studio server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

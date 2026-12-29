import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

interface ImagePayload {
  slotIndex: number;
  data: string;
  mimeType: string;
}

interface CategoryItem {
  code: string;
  name: string;
}

function isValidImagePayload(item: unknown): item is ImagePayload {
  if (!item || typeof item !== "object") return false;
  const rec = item as Record<string, unknown>;
  return (
    typeof rec.slotIndex === "number" &&
    rec.slotIndex >= 0 &&
    rec.slotIndex <= 2 &&
    typeof rec.data === "string" &&
    rec.data.length > 20 &&
    typeof rec.mimeType === "string" &&
    /^image\/(jpeg|jpg|png|webp)$/i.test(rec.mimeType)
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", hasApiKey: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  app.post("/api/analyze-set", async (req, res) => {
    try {
      const ai = createGeminiClient();
      if (!ai) {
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

      const categories: CategoryItem[] =
        Array.isArray(body.categories) && body.categories.length > 0
          ? body.categories
              .filter(
                (c) =>
                  c &&
                  typeof c.code === "string" &&
                  typeof c.name === "string" &&
                  c.code.trim().length > 0
              )
              .slice(0, 30)
          : [
              { code: "PK", name: "Plakat Kayu" },
              { code: "PA", name: "Plakat Akrilik" },
              { code: "PKR", name: "Plakat Kristal" },
              { code: "PL", name: "Plakat Logam" },
              { code: "PR", name: "Plakat Resin" },
              { code: "PB", name: "Plakat Frame/Bingkai" },
              { code: "PI", name: "Piala" },
              { code: "MN", name: "Miniatur" },
              { code: "MD", name: "Medali" },
              { code: "SV", name: "Souvenir Lain" },
            ];

      const categoryListText = categories
        .map((c) => `- "${c.code}": ${c.name}`)
        .join("\n");

      const contentBlocks: Array<
        | { type: "text"; text: string }
        | { type: "image"; mime_type: string; data: string }
      > = [];

      for (const img of images) {
        const label =
          img.slotIndex === 0
            ? "SLOT 0 (Foto Utama — perlu analisis kategori, sudut pelurusan tegak, bounding box, dan SEO slug)"
            : `SLOT ${img.slotIndex} (Foto Galeri ${img.slotIndex + 1} — cukup bounding box objek agar proporsional)`;
        contentBlocks.push({ type: "text", text: label });
        contentBlocks.push({
          type: "image",
          mime_type: img.mimeType === "image/jpg" ? "image/jpeg" : img.mimeType,
          data: img.data,
        });
      }

      const prompt = `Analisis set foto produk souvenir di atas untuk katalog e-commerce 1SOUVENIR (Indonesia).

Daftar kode kategori yang tersedia:
${categoryListText}

Panduan deteksi jenis plakat/souvenir yang akurat:
- Plakat Kayu ("PK"): badan utama kayu solid/MDF finishing politur, cat duco, atau plakat kayu lapis bludru (sering disertai plat logam/kuningan di permukaannya atau dalam box bludru).
- Plakat Akrilik ("PA"): badan utama lembaran akrilik bening/berwarna ringan, potongan laser/UV print/grafir.
- Plakat Kristal ("PKR"): bahan kaca kristal optik bening tebal, berat, tepi bevel berkilau, sering dengan laser 3D di dalam.
- Plakat Logam ("PL"): badan utama dominan logam kuningan/stainless/cor logam tanpa papan kayu utama.
- Plakat Resin ("PR"): bahan fiber/resin cor bening atau solid berwarna cetak 3D/custom.
- Plakat Frame / Bingkai ("PB"): berbentuk bingkai kaca/pigura dinding atau meja.
- Piala ("PI"): berbentuk trofi/piala bertangkai atau cawan penghargaan.
- Miniatur ("MN"): replika miniatur gedung, alat berat, kapal, menara, monumen, atau mesin.
- Medali ("MD"): keping medali bundar/custom dengan tali/pita leher.
- Souvenir Lain ("SV"): produk souvenir selain kategori di atas.

Berikan hasil dalam format JSON ketat sesuai skema:
1. "categoryCode": Pilih 1 kode kategori yang paling tepat dari daftar di atas.
2. "detectedPlaqueType": Nama jenis plakat/souvenir yang spesifik & jelas dalam Bahasa Indonesia (2-5 kata, contoh: "Plakat Kayu Kombinasi Logam", "Plakat Akrilik UV Print", "Plakat Kristal Bevel", "Miniatur Bangunan Logam").
3. "mainRotationAngle": Estimasi sudut koreksi rotasi dalam derajat (-20 sampai +20) khusus untuk meluruskan objek di SLOT 0 (Foto Utama) agar berdiri tegak lurus secara vertikal. Nilai positif memutar searah jarum jam, negatif berlawanan jarum jam. Jika sudah tegak, isi 0.
4. "mainBoundingBox": Koordinat kotak pembatas objek utama di SLOT 0 dalam skala 0..1000 berupa array 4 angka [ymin, xmin, ymax, xmax] (ketat mengelilingi produk termasuk alas/box jika ada, tanpa memotong bagian produk).
5. "galleryBoundingBoxes": Array berisi bounding box [ymin, xmin, ymax, xmax] (skala 0..1000) dan "rotationAngle" (-15 sampai +15 derajat, isi 0 jika sudah lurus atau memang sudut diagonal artistik, isi koreksi sudut jika foto tampak miring tidak sengaja) untuk setiap slot galeri yang dikirim (slotIndex 1 dan/atau 2).
6. "seoSlug": Saran slug pendek ramah SEO berbahasa Indonesia dalam huruf kecil dipisah tanda hubung, 3-6 kata, tanpa kode kategori di depan (contoh: "plakat-kayu-lembaga-pendidikan-polri" atau "plakat-akrilik-penghargaan-bumn").
7. "detectedSummary": Ringkasan singkat 1 kalimat Bahasa Indonesia tentang jenis plakat, material, warna, dan instansi/detail produk yang terdeteksi.`;

      contentBlocks.push({ type: "text", text: prompt });

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: contentBlocks,
        system_instruction:
          "Kamu adalah sistem computer-vision ahli katalog fotografi produk souvenir dan plakat korporat Indonesia. Identifikasi jenis plakat (kayu, akrilik, kristal, logam, resin, frame, piala, miniatur, medali) secara akurat, dan selalu keluarkan JSON presisi pada koordinat bounding box [ymin, xmin, ymax, xmax] skala 0 hingga 1000.",
        generation_config: {
          thinking_level: "low",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              categoryCode: {
                type: "string",
                description: "Kode singkatan kategori produk yang cocok dari daftar.",
              },
              detectedPlaqueType: {
                type: "string",
                description: "Nama jenis plakat/souvenir spesifik dalam Bahasa Indonesia (2-5 kata).",
              },
              mainRotationAngle: {
                type: "number",
                description: "Sudut koreksi rotasi untuk Slot 0 antara -20 dan 20 derajat.",
              },
              mainBoundingBox: {
                type: "array",
                items: { type: "number" },
                description: "Bounding box [ymin, xmin, ymax, xmax] skala 0-1000 untuk Slot 0.",
              },
              galleryBoundingBoxes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    slotIndex: { type: "integer" },
                    box: {
                      type: "array",
                      items: { type: "number" },
                    },
                    rotationAngle: {
                      type: "number",
                      description: "Sudut koreksi pelurusan (-15 sampai +15 derajat, 0 jika sudah lurus atau sudut artistik).",
                    },
                  },
                  required: ["slotIndex", "box", "rotationAngle"],
                },
                description: "Daftar bounding box dan sudut pelurusan untuk slot galeri (slotIndex 1 dan 2).",
              },
              seoSlug: {
                type: "string",
                description: "Slug pendek ramah SEO berbahasa Indonesia, huruf kecil kebab-case.",
              },
              detectedSummary: {
                type: "string",
                description: "Ringkasan singkat Bahasa Indonesia mengenai produk.",
              },
            },
            required: [
              "categoryCode",
              "detectedPlaqueType",
              "mainRotationAngle",
              "mainBoundingBox",
              "galleryBoundingBoxes",
              "seoSlug",
              "detectedSummary",
            ],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: "Gemini tidak mengembalikan data analisis. Silakan coba lagi.",
        });
      }

      const parsed = JSON.parse(rawText);
      return res.json({ result: parsed });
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

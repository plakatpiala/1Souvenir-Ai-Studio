import { GoogleGenAI } from "@google/genai";

interface ImagePayload {
  slotIndex: number;
  data: string;
  mimeType: string;
}

interface CategoryItem {
  code: string;
  name: string;
}

interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (body: unknown) => void;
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

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        error:
          "GEMINI_API_KEY belum terkonfigurasi di Environment Variables Vercel.",
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const parsedBody =
      typeof req.body === "string"
        ? (JSON.parse(req.body) as { images?: unknown[]; categories?: CategoryItem[] })
        : ((req.body ?? {}) as { images?: unknown[]; categories?: CategoryItem[] });

    const images = Array.isArray(parsedBody.images)
      ? parsedBody.images.filter(isValidImagePayload)
      : [];

    if (images.length === 0) {
      return res.status(400).json({
        error: "Unggah minimal 1 foto produk sebelum menjalankan analisis AI.",
      });
    }

    const categories: CategoryItem[] =
      Array.isArray(parsedBody.categories) && parsedBody.categories.length > 0
        ? parsedBody.categories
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
          : `SLOT ${img.slotIndex} (Foto Galeri ${img.slotIndex + 1} — bounding box & koreksi sudut jika miring tidak sengaja)`;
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
6. "seoSlug": Saran slug pendek ramah SEO berbahasa Indonesia dalam huruf kecil dipisah tanda hubung, 3-6 kata, tanpa kode kategori di depan (contoh: "plakat-kayu-lembaga-pendidikan-polri").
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
            categoryCode: { type: "string" },
            detectedPlaqueType: { type: "string" },
            mainRotationAngle: { type: "number" },
            mainBoundingBox: {
              type: "array",
              items: { type: "number" },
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
                  rotationAngle: { type: "number" },
                },
                required: ["slotIndex", "box", "rotationAngle"],
              },
            },
            seoSlug: { type: "string" },
            detectedSummary: { type: "string" },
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

    return res.status(200).json({ result: JSON.parse(rawText) });
  } catch (error: unknown) {
    const err = error as { status?: number; message?: string };
    const status =
      typeof err?.status === "number" && err.status >= 400 && err.status < 600
        ? err.status
        : 500;
    return res.status(status).json({
      error: err?.message
        ? `Gagal menganalisis foto: ${err.message}`
        : "Gagal menganalisis foto dengan Gemini API.",
    });
  }
}

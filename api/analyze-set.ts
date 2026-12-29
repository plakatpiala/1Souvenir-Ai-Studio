import {
  analyzeProductSetWithGemini,
  isValidImagePayload,
  type CategoryItem,
} from "./_analyzeCore.js";

interface VercelRequestLike {
  method?: string;
  body?: unknown;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (body: unknown) => void;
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

    const result = await analyzeProductSetWithGemini(
      apiKey,
      images,
      parsedBody.categories
    );

    return res.status(200).json({ result });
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

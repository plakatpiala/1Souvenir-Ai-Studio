import { GoogleGenAI } from "@google/genai";
import { SOUVENIR_TRAINING_REFERENCES } from "./_trainingReferences.js";

export interface ImagePayload {
  slotIndex: number;
  data: string;
  mimeType: string;
}

export interface CategoryItem {
  code: string;
  name: string;
}

const DEFAULT_CATEGORY_ITEMS: CategoryItem[] = [
  { code: "PK", name: "Plakat Kayu" },
  { code: "PA", name: "Plakat Akrilik" },
  { code: "PAK", name: "Plakat Kayu Akrilik" },
  { code: "PF", name: "Plakat Bingkai / Frame" },
  { code: "PJH", name: "Plakat Jam & Pen Holder" },
  { code: "PKR", name: "Plakat Kristal" },
  { code: "PL", name: "Plakat Logam" },
  { code: "PR", name: "Plakat Resin" },
  { code: "PP", name: "Piala Penghargaan" },
  { code: "TB", name: "Piala Bergilir" },
  { code: "TG", name: "Piala Golf" },
  { code: "TO", name: "Piala Olahraga" },
  { code: "MTQ", name: "Piala MTQ" },
  { code: "SM", name: "Souvenir Miniatur" },
  { code: "MED", name: "Medali" },
  { code: "PIN", name: "Pin & Emblem" },
  { code: "PRA", name: "Produk Akrilik" },
  { code: "KL", name: "Kerajinan Logam" },
  { code: "KR", name: "Kalung Rektor" },
  { code: "GC", name: "Corporate Gift / Gift Box" },
];

export function isValidImagePayload(item: unknown): item is ImagePayload {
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

export function normalizeCategories(raw: unknown): CategoryItem[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_CATEGORY_ITEMS;
  }
  const filtered = raw
    .filter(
      (c): c is CategoryItem =>
        Boolean(c) &&
        typeof c === "object" &&
        typeof (c as CategoryItem).code === "string" &&
        typeof (c as CategoryItem).name === "string" &&
        (c as CategoryItem).code.trim().length > 0
    )
    .slice(0, 30);

  return filtered.length > 0 ? filtered : DEFAULT_CATEGORY_ITEMS;
}

export async function analyzeProductSetWithGemini(
  apiKey: string,
  images: ImagePayload[],
  rawCategories?: unknown
): Promise<unknown> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const categories = normalizeCategories(rawCategories);
  const categoryListText = categories
    .map((c) => `- "${c.code}": ${c.name}`)
    .join("\n");

  const contentBlocks: Array<
    | { type: "text"; text: string }
    | { type: "image"; mime_type: string; data: string }
  > = [];

  // 1. Few-shot visual training references from official 1SOUVENIR product photos
  contentBlocks.push({
    type: "text",
    text:
      "=== REFERENSI CONTOH KATALOG 1SOUVENIR (UNTUK ACUAN KLASIFIKASI SAJA — JANGAN AMBIL BOUNDING BOX ATAU SLUG DARI CONTOH INI) ===",
  });

  SOUVENIR_TRAINING_REFERENCES.forEach((ref, idx) => {
    contentBlocks.push({
      type: "text",
      text: `Contoh #${idx + 1} -> categoryCode: "${ref.categoryCode}" | detectedPlaqueType: "${ref.detectedPlaqueType}" | contoh seoSlug: "${ref.seoSlug}" | ciri: ${ref.note}`,
    });
    contentBlocks.push({
      type: "image",
      mime_type: ref.mimeType,
      data: ref.data,
    });
  });

  // 2. Actual target product images to analyze
  contentBlocks.push({
    type: "text",
    text:
      "=== FOTO PRODUK TARGET YANG HARUS DIANALISIS SEKARANG (KELUARKAN JSON HANYA UNTUK PRODUK DI BAWAH INI) ===",
  });

  for (const img of images) {
    const label =
      img.slotIndex === 0
        ? "TARGET SLOT 0 (Foto Utama — analisis kategori, jenis plakat, sudut pelurusan tegak, bounding box ketat, dan SEO slug)"
        : `TARGET SLOT ${img.slotIndex} (Foto Galeri ${img.slotIndex + 1} — bounding box ketat & koreksi sudut jika miring tidak sengaja)`;
    contentBlocks.push({ type: "text", text: label });
    contentBlocks.push({
      type: "image",
      mime_type: img.mimeType === "image/jpg" ? "image/jpeg" : img.mimeType,
      data: img.data,
    });
  }

  const prompt = `Analisis FOTO PRODUK TARGET di atas untuk katalog e-commerce 1SOUVENIR (Indonesia) dengan mengacu pada standar klasifikasi dari contoh-contoh katalog 1SOUVENIR sebelumnya.

Daftar kode kategori yang tersedia:
${categoryListText}

Panduan klasifikasi standar 1SOUVENIR (20 kode resmi):
- "PK" (Plakat Kayu): badan utama papan kayu solid/MDF/batik/lapis bludru (termasuk plakat kayu dengan ornamen atau cutout plat logam/kuningan di atas papan kayu atau berdiri di dalam kotak kayu/bludru).
- "PA" (Plakat Akrilik): lembaran akrilik bening/berwarna potongan laser atau cetak UV print full-color pada dudukan resin/kayu/akrilik.
- "PAK" (Plakat Kayu Akrilik): plakat kombinasi dominan papan/dudukan kayu solid dan badan akrilik bening/berwarna.
- "PF" (Plakat Bingkai / Frame): plakat berbentuk bingkai/pigura shadow-box atau souvenir frame yang membingkai relief/siluet/logo.
- "PJH" (Plakat Jam & Pen Holder): plakat meja dengan jam analog terpasang dan/atau tempat pulpen (pen holder).
- "PKR" (Plakat Kristal): kaca kristal optik bening tebal, tepi bevel berkilau, sering dengan grafir laser 3D di dalam.
- "PL" (Plakat Logam): fokus utama adalah patung/relief logam cor tebal (krom/kuningan/emas/perak) atau badan utama dominan logam.
- "PR" (Plakat Resin): bahan fiber/resin cor bening atau solid cetak 3D/custom.
- "PP" (Piala Penghargaan): trofi/piala penghargaan umum untuk korporat/acara/instansi.
- "TB" (Piala Bergilir): piala bergilir berukuran besar/bertingkat dengan dudukan luas.
- "TG" (Piala Golf): piala/trofi bertema golf (bola golf, stik golf, pegolf).
- "TO" (Piala Olahraga): piala/trofi turnamen olahraga (sepak bola, futsal, badminton, basket, dll).
- "MTQ" (Piala MTQ): piala bertema islami/kaligrafi/kubah masjid untuk lomba MTQ/STQ.
- "SM" (Souvenir Miniatur): replika miniatur gedung, alat berat, kapal, crane, jembatan, kendaraan, pertambangan, mesin, rumah, atau helm ukir.
- "MED" (Medali): keping medali logam emas/perak/perunggu dengan tali/pita lanyard (satuan atau set 3 medali).
- "PIN" (Pin & Emblem): pin kerah, lencana, atau emblem logam.
- "PRA" (Produk Akrilik): produk akrilik non-plakat seperti name tag atau papan nama meja akrilik.
- "KL" (Kerajinan Logam): karya kerajinan tangan/hiasan logam selain plakat/miniatur.
- "KR" (Kalung Rektor): kalung gordon/kalung rektor untuk perlengkapan wisuda.
- "GC" (Corporate Gift / Gift Box): gift box (box beludru, hard carton, kulit), gantungan kunci, atau corporate gift lainnya.

Keluarkan JSON ketat sesuai skema untuk FOTO PRODUK TARGET:
1. "categoryCode": 1 kode kategori yang paling tepat dari daftar di atas.
2. "detectedPlaqueType": Nama jenis produk spesifik & ringkas Bahasa Indonesia (2-5 kata, contoh: "Plakat Kayu Logam", "Plakat Akrilik UV Print", "Plakat Bingkai Motif Gedung", "Plakat Logam Bingkai Gedung", "Medali Emas").
3. "mainRotationAngle": Estimasi sudut koreksi rotasi (-20 sampai +20 derajat) khusus untuk meluruskan objek di TARGET SLOT 0 agar berdiri tegak lurus (positif searah jarum jam, negatif berlawanan jarum jam). Untuk foto medali flat-lay atau objek yang sudah lurus/kotak perspektif normal, isi 0.
4. "mainBoundingBox": Koordinat kotak pembatas objek pada TARGET SLOT 0 dalam skala 0..1000 berupa array [ymin, xmin, ymax, xmax] yang melingkupi seluruh produk termasuk alas/kotak/tali lanyard tanpa terpotong.
5. "galleryBoundingBoxes": Array berisi bounding box [ymin, xmin, ymax, xmax] (0..1000) dan "rotationAngle" (-15 sampai +15, isi 0 jika sudut serong artistik atau sudah lurus) untuk setiap slot galeri target (slotIndex 1 dan/atau 2).
6. "seoSlug": Slug pendek ramah SEO Bahasa Indonesia huruf kecil dipisah tanda hubung, 3-7 kata tanpa kode kategori di depan (contoh: "plakat-akrilik-pt-pln-nusantara-power").
7. "detectedSummary": Ringkasan sangat singkat (maksimal 8 kata) berupa jenis produk + nama instansi/acara jika terbaca di produk, tanpa kalimat bertele-tele.`;

  contentBlocks.push({ type: "text", text: prompt });

  const requestPayload = {
    model: "gemini-helium",
    input: contentBlocks,
    system_instruction:
      "Kamu adalah sistem computer-vision katalog produk 1SOUVENIR Indonesia. Gunakan foto referensi 1SOUVENIR sebagai acuan klasifikasi, namun analisis dan keluarkan JSON HANYA untuk FOTO PRODUK TARGET dengan bounding box presisi [ymin, xmin, ymax, xmax] skala 0 hingga 1000.",
    generation_config: {
      thinking_level: "minimal" as const,
    },
    response_format: {
      type: "text" as const,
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
  };

  let interaction;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      interaction = await ai.interactions.create(requestPayload);
      break;
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (attempt === 0 && (status === 429 || status === 503)) {
        await new Promise((resolve) => setTimeout(resolve, 2000));
        continue;
      }
      throw err;
    }
  }

  const rawText = interaction?.output_text?.trim();
  if (!rawText) {
    throw new Error("Gemini tidak mengembalikan data analisis. Silakan coba lagi.");
  }

  return JSON.parse(rawText);
}

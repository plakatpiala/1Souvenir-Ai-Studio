import test from "node:test";
import assert from "node:assert/strict";
import {
  detectProductFromFilenames,
  extractProductKeyFromFilename,
} from "./filenameDetector";
import { DEFAULT_CATEGORIES } from "./studioLogic";

test("detectProductFromFilenames classifies Plakat Kayu Logam as PK and strips view suffixes for SEO slug", () => {
  const res = detectProductFromFilenames(
    [
      "2026-1223_-_Plakat_Kayu_Logam_dalam_Kotak_-_BPK_Perwakilan_Provinsi_Bengkulu_-_Kotak_Terbuka_Tampak_Depan_355cf055.JPG",
      "2026-1223_-_Plakat_Kayu_Logam_dalam_Kotak_-_BPK_Perwakilan_Provinsi_Bengkulu_-_Detail_Serong_0e94b279.JPG",
      "2026-1223_-_Plakat_Kayu_Logam_dalam_Kotak_-_BPK_Perwakilan_Provinsi_Bengkulu_-_Dalam_Kemasan_b6b37a75.JPG",
    ],
    "",
    DEFAULT_CATEGORIES
  );

  assert.equal(res.categoryCode, "PK");
  assert.equal(res.matchedFromFilename, true);
  assert.equal(res.detectedPlaqueType, "Plakat Kayu Logam dalam Kotak");
  assert.equal(
    res.seoSlug,
    "plakat-kayu-logam-dalam-kotak-bpk-perwakilan-provinsi-bengkulu"
  );
});

test("detectProductFromFilenames accurately identifies Akrilik, Kristal, Logam, Resin, Piala, Miniatur, Medali", () => {
  const cases: Array<[string, string]> = [
    ["Plakat Akrilik - Pertamina Hulu Rokan - Depan.jpg", "PA"],
    ["2026-1225 - Plakat Kristal 3D - Bank Indonesia - Utama.png", "PKR"],
    ["Plakat Logam Kuningan - Kementerian Keuangan - 1.jpg", "PL"],
    ["Plakat_Resin_PLN_Nusantara_1.webp", "PR"],
    ["Plakat Frame Bingkai - Pemkab Sleman.jpg", "PB"],
    ["Piala Bergilir Turnamen Golf 2026 - Depan.jpg", "PI"],
    ["Miniatur Kapal Tanker - PT Pelindo - 1.jpg", "MN"],
    ["Medali Wisuda UGM 2026.jpg", "MD"],
    ["Souvenir Tumbler Grafir Bank Mandiri.jpg", "SV"],
  ];

  for (const [name, expectedCode] of cases) {
    const res = detectProductFromFilenames([name], "", DEFAULT_CATEGORIES);
    assert.equal(res.categoryCode, expectedCode, `Expected ${expectedCode} for ${name}`);
    assert.equal(res.matchedFromFilename, true);
  }
});

test("extractProductKeyFromFilename groups underscore and numbered shots to the same product key", () => {
  const k1 = extractProductKeyFromFilename("Plakat_Akrilik_BUMN_1.jpg");
  const k2 = extractProductKeyFromFilename("Plakat_Akrilik_BUMN_2.jpg");
  const k3 = extractProductKeyFromFilename("Plakat_Akrilik_BUMN_Depan.jpg");
  assert.equal(k1, "Plakat Akrilik BUMN");
  assert.equal(k2, "Plakat Akrilik BUMN");
  assert.equal(k3, "Plakat Akrilik BUMN");
});

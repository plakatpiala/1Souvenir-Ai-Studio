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

test("detectProductFromFilenames accurately identifies all 20 official plakatpiala.com categories", () => {
  assert.equal(DEFAULT_CATEGORIES.length, 20);

  const cases: Array<[string, string]> = [
    ["Plakat Kayu - BPK Perwakilan Bengkulu - Depan.jpg", "PK"],
    ["Plakat Akrilik - Pertamina Hulu Rokan - Depan.jpg", "PA"],
    ["Plakat Kayu Akrilik Ucapan Terima Kasih Direksi.jpg", "PAK"],
    ["Plakat Frame Bingkai - Pemkab Sleman.jpg", "PF"],
    ["Plakat Akrilik Pen Holder Fakultas Teknik.jpg", "PJH"],
    ["2026-1225 - Plakat Kristal 3D - Bank Indonesia - Utama.png", "PKR"],
    ["Plakat Logam Kuningan - Kementerian Keuangan - 1.jpg", "PL"],
    ["Plakat_Resin_PLN_Nusantara_1.webp", "PR"],
    ["Piala Penghargaan Karyawan Terbaik 2026.jpg", "PP"],
    ["Piala Bergilir Bupati Sleman 2026 - Depan.jpg", "TB"],
    ["Piala Golf Turnamen Nusantara 2026.jpg", "TG"],
    ["Piala Olahraga Futsal Antar Instansi.jpg", "TO"],
    ["Piala MTQ Nasional Tingkat Provinsi.jpg", "MTQ"],
    ["Miniatur Kapal Tanker - PT Pelindo - 1.jpg", "SM"],
    ["Medali Wisuda UGM 2026.jpg", "MED"],
    ["Pin Emblem Logo Kementerian.jpg", "PIN"],
    ["Papan Nama Akrilik Meja Direktur.jpg", "PRA"],
    ["Kerajinan Logam Kuningan Ukir.jpg", "KL"],
    ["Kalung Rektor Wisuda Universitas.jpg", "KR"],
    ["Gift Box Beludru Corporate Gift Mandiri.jpg", "GC"],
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

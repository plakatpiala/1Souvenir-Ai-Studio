import test from "node:test";
import assert from "node:assert/strict";
import {
  detectProductFromFilenames,
  extractProductKeyFromFilename,
} from "./filenameDetector";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_SOUVENIRMINIATUR_CATEGORIES,
  formatProductCode,
  getDefaultCategoriesForCompany,
} from "./studioLogic";
import { parseSouvenirMiniaturSitemapXml } from "../../api/_smSyncCore";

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

test("detectProductFromFilenames accurately classifies all 6 official souvenirminiatur.com categories", () => {
  const smCats = getDefaultCategoriesForCompany("souvenirminiatur");
  assert.equal(smCats.length, DEFAULT_SOUVENIRMINIATUR_CATEGORIES.length);
  assert.equal(smCats.length, 6);
  assert.equal(smCats[0].code, "MP");
  assert.equal(formatProductCode(smCats[0].code, smCats[0].lastNumber + 1), "MP 147");

  const cases: Array<[string, string]> = [
    ["Miniatur Rig Offshore Pertamina Drilling Services.jpg", "MP"],
    ["Miniatur SPBU Pertamina Operation Sumbagut.jpg", "MP"],
    ["Miniatur Gardu Listrik PT PLN Kalimantan.jpg", "MP"],
    ["Miniatur Pompa Angguk Pertamina EP.jpg", "MP"],
    ["Miniatur Rumah Adat Minang PT Prima Komponen.jpg", "MB"],
    ["Miniatur Gedung Kantor Pusat Bank Mandiri.jpg", "MB"],
    ["Miniatur Kapal Ferizy PT ASDP Indonesia.jpg", "MK"],
    ["Miniatur Excavator Komatsu Pertambangan.jpg", "MK"],
    ["Miniatur Tower PT PLN Jawa Tengah.jpg", "MT"],
    ["Miniatur Crane PT Meratus Line.jpg", "MT"],
    ["Miniatur Jembatan Gantung Suramadu.jpg", "MJ"],
    ["Miniatur Pipa Gas PT Perusahaan Gas Negara.jpg", "MC"],
    ["Souvenir Miniatur Ban Custom Sumber Berkah.jpg", "MC"],
  ];

  for (const [name, expectedCode] of cases) {
    const res = detectProductFromFilenames([name], "", smCats);
    assert.equal(res.categoryCode, expectedCode, `Expected ${expectedCode} for ${name}`);
    assert.equal(res.matchedFromFilename, true);
  }
});

test("parseSouvenirMiniaturSitemapXml extracts highest live code numbers per official prefix", () => {
  const sampleXml = `
    <urlset>
      <url><loc>https://souvenirminiatur.com/produk/mp144-miniatur-rig-offshore-pertamina/</loc></url>
      <url><loc>https://souvenirminiatur.com/produk/mp146-miniatur-pabrik-alur-produksi-bauxite/</loc></url>
      <url><loc>https://souvenirminiatur.com/produk/mb160-miniatur-rumah-adat-minang/</loc></url>
      <url><loc>https://souvenirminiatur.com/produk/mk99-miniatur-kapal-ferizy-pt-asdp/</loc></url>
      <url><loc>https://souvenirminiatur.com/produk/mc59-souvenir-miniatur-ban-custom/</loc></url>
      <url><loc>https://souvenirminiatur.com/produk/mt46-miniatur-tower-pln-jawa-tengah/</loc></url>
      <url><loc>https://souvenirminiatur.com/produk/mj17-miniatur-jembatan-gantung/</loc></url>
      <url><loc>https://souvenirminiatur.com/produk/sm646-legacy/</loc></url>
    </urlset>
  `;
  const parsed = parseSouvenirMiniaturSitemapXml(sampleXml);
  assert.deepEqual(parsed.MP, { last: 146, next: 147 });
  assert.deepEqual(parsed.MB, { last: 160, next: 161 });
  assert.deepEqual(parsed.MK, { last: 99, next: 100 });
  assert.deepEqual(parsed.MC, { last: 59, next: 60 });
  assert.deepEqual(parsed.MT, { last: 46, next: 47 });
  assert.deepEqual(parsed.MJ, { last: 17, next: 18 });
  assert.equal(parsed.SM, undefined);
});

test("extractProductKeyFromFilename groups underscore and numbered shots to the same product key", () => {
  const k1 = extractProductKeyFromFilename("Plakat_Akrilik_BUMN_1.jpg");
  const k2 = extractProductKeyFromFilename("Plakat_Akrilik_BUMN_2.jpg");
  const k3 = extractProductKeyFromFilename("Plakat_Akrilik_BUMN_Depan.jpg");
  assert.equal(k1, "Plakat Akrilik BUMN");
  assert.equal(k2, "Plakat Akrilik BUMN");
  assert.equal(k3, "Plakat Akrilik BUMN");
});

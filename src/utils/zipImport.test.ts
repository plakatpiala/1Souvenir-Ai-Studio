import test from "node:test";
import assert from "node:assert/strict";
import { groupImageEntriesIntoSets, isSupportedImagePath } from "./zipImport";
import { detectProductFromFilenames } from "./filenameDetector";
import { DEFAULT_CATEGORIES } from "./studioLogic";

test("isSupportedImagePath filters macOS junk, dotfiles, and non-images", () => {
  assert.equal(isSupportedImagePath("folder/plakat-1.JPG"), true);
  assert.equal(isSupportedImagePath("foto.webp"), true);
  assert.equal(isSupportedImagePath("__MACOSX/folder/._plakat-1.jpg"), false);
  assert.equal(isSupportedImagePath(".DS_Store"), false);
  assert.equal(isSupportedImagePath("folder/readme.txt"), false);
  assert.equal(isSupportedImagePath("folder/"), false);
});

test("groupImageEntriesIntoSets strips wrapper folder and groups by product subfolders", () => {
  const entries = [
    { path: "batch-april/Produk A/detail-serong.jpg", name: "detail-serong.jpg" },
    { path: "batch-april/Produk A/tampak-depan.jpg", name: "tampak-depan.jpg" },
    { path: "batch-april/Produk A/dalam-kemasan.jpg", name: "dalam-kemasan.jpg" },
    { path: "batch-april/Produk B/foto-1.png", name: "foto-1.png" },
    { path: "batch-april/Produk B/foto-2.png", name: "foto-2.png" },
    { path: "batch-april/__MACOSX/._junk.jpg", name: "._junk.jpg" },
  ];

  const groups = groupImageEntriesIntoSets(entries);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].label, "Produk A");
  assert.equal(groups[0].items.length, 3);
  // Main shot hint ("tampak-depan") should be promoted to Slot 0
  assert.equal(groups[0].items[0].name, "tampak-depan.jpg");

  assert.equal(groups[1].label, "Produk B");
  assert.equal(groups[1].items.length, 2);
});

test("groupImageEntriesIntoSets groups flat structured filenames by common prefix", () => {
  const entries = [
    {
      path: "2026-1223 - Plakat Kayu BPK - Dalam Kemasan.JPG",
      name: "2026-1223 - Plakat Kayu BPK - Dalam Kemasan.JPG",
    },
    {
      path: "2026-1223 - Plakat Kayu BPK - Kotak Terbuka Tampak Depan.JPG",
      name: "2026-1223 - Plakat Kayu BPK - Kotak Terbuka Tampak Depan.JPG",
    },
    {
      path: "2026-1223 - Plakat Kayu BPK - Detail Serong.JPG",
      name: "2026-1223 - Plakat Kayu BPK - Detail Serong.JPG",
    },
    {
      path: "2026-1224 - Plakat Akrilik BUMN - Detail.JPG",
      name: "2026-1224 - Plakat Akrilik BUMN - Detail.JPG",
    },
    {
      path: "2026-1224 - Plakat Akrilik BUMN - Utama.JPG",
      name: "2026-1224 - Plakat Akrilik BUMN - Utama.JPG",
    },
  ];

  const groups = groupImageEntriesIntoSets(entries);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].label, "2026-1223 - Plakat Kayu BPK");
  assert.equal(groups[0].items.length, 3);
  assert.equal(
    groups[0].items[0].name,
    "2026-1223 - Plakat Kayu BPK - Kotak Terbuka Tampak Depan.JPG"
  );

  assert.equal(groups[1].label, "2026-1224 - Plakat Akrilik BUMN");
  assert.equal(groups[1].items.length, 2);
  assert.equal(groups[1].items[0].name, "2026-1224 - Plakat Akrilik BUMN - Utama.JPG");
});

test("groupImageEntriesIntoSets chunks flat generic filenames into sets of 3", () => {
  const entries = Array.from({ length: 7 }, (_, i) => ({
    path: `IMG_${i + 1}.jpg`,
    name: `IMG_${i + 1}.jpg`,
  }));

  const groups = groupImageEntriesIntoSets(entries);
  assert.equal(groups.length, 3);
  assert.deepEqual(
    groups.map((g) => g.items.length),
    [3, 3, 1]
  );
  assert.equal(groups[0].label, "Produk 1");
  assert.equal(groups[1].label, "Produk 2");
  assert.equal(groups[2].label, "Produk 3");
});

test("groupImageEntriesIntoSets accurately groups and classifies all 22 real 1SOUVENIR Drive photos into 9 products", () => {
  const realDriveFiles = [
    "2026-1205 - Medali Emas - Lazismu Award 2026 - Detail Serong.JPG",
    "2026-1205 - Medali Emas - Lazismu Award 2026 - Tampak Atas.JPG",
    "2026-1205 - Plakat Bingkai Motif Tugu Songgolang - Kemendikdasmen BGTK Sulawesi Tengah - Kotak Terbuka.JPG",
    "2026-1207 - Plakat Bingkai Motif Gedung - UNTAG Universitas 17 Agustus 1945 Surabaya - Depan.JPG",
    "2026-1207 - Plakat Bingkai Motif Gedung - UNTAG Universitas 17 Agustus 1945 Surabaya - Detail Serong.JPG",
    "2026-1209 - Plakat Kayu Motif Gedung dan Batik - Consulate General of the Republic of Indonesia - Kuching Sarawak Malaysia - Depan.JPG",
    "2026-1209 - Plakat Kayu Motif Gedung dan Batik - Consulate General of the Republic of Indonesia - Kuching Sarawak Malaysia - Detail Serong.JPG",
    "2026-1209 - Plakat Kayu Motif Gedung dan Batik - Consulate General of the Republic of Indonesia - Kuching Sarawak Malaysia - Kotak Terbuka.JPG",
    "2026-1209 - Set Medali Emas Perak Perunggu - AML CTF Debate Competition 2026 - PPATK - Detail Serong.JPG",
    "2026-1209 - Set Medali Emas Perak Perunggu - AML CTF Debate Competition 2026 - PPATK - Set Tampak Atas.JPG",
    "2026-1215 - Plakat Logam Bingkai Gedung - Sekretariat Jenderal MPR Republik Indonesia - Dalam Kotak.JPG",
    "2026-1215 - Plakat Logam Bingkai Gedung - Sekretariat Jenderal MPR Republik Indonesia - Detail Serong.JPG",
    "2026-1215 - Plakat Logam Bingkai Gedung - Sekretariat Jenderal MPR Republik Indonesia - Tampak Belakang.JPG",
    "2026-1219 - Plakat Akrilik - Plan Indonesia - Apresiasi Kemitraan Strategis PT Intersis Sejahtera Abadi - Dalam Kotak.JPG",
    "2026-1219 - Plakat Akrilik - Plan Indonesia - Apresiasi Kemitraan Strategis PT Intersis Sejahtera Abadi - Detail Serong.JPG",
    "2026-1219 - Plakat Akrilik - Plan Indonesia - Apresiasi Kemitraan Strategis PT Intersis Sejahtera Abadi - Tampak Depan.JPG",
    "2026-1219 - Plakat Akrilik - PT PLN Nusantara Power Unit Pembangkitan Sambelia - Dalam Kotak.JPG",
    "2026-1219 - Plakat Akrilik - PT PLN Nusantara Power Unit Pembangkitan Sambelia - Detail Serong.JPG",
    "2026-1219 - Plakat Akrilik - PT PLN Nusantara Power Unit Pembangkitan Sambelia - Tampak Depan.JPG",
    "2026-1223 - Plakat Kayu Logam dalam Kotak - BPK Perwakilan Provinsi Bengkulu - Dalam Kemasan.JPG",
    "2026-1223 - Plakat Kayu Logam dalam Kotak - BPK Perwakilan Provinsi Bengkulu - Detail Serong.JPG",
    "2026-1223 - Plakat Kayu Logam dalam Kotak - BPK Perwakilan Provinsi Bengkulu - Kotak Terbuka Tampak Depan.JPG",
  ].map((name) => ({ path: `training ai/${name}`, name }));

  const groups = groupImageEntriesIntoSets(realDriveFiles);
  assert.equal(groups.length, 9);

  const detectedCodes = groups.map(
    (g) =>
      detectProductFromFilenames(
        g.items.map((i) => i.name),
        g.label,
        DEFAULT_CATEGORIES
      ).categoryCode
  );
  assert.deepEqual(detectedCodes, ["MED", "PF", "PF", "PK", "MED", "PL", "PA", "PA", "PK"]);

  // Verify front / top main shots are promoted to Slot 0
  assert.ok(groups[0].items[0].name.endsWith("Tampak Atas.JPG"));
  assert.ok(groups[3].items[0].name.endsWith("Depan.JPG"));
  assert.ok(groups[4].items[0].name.endsWith("Set Tampak Atas.JPG"));
  assert.ok(groups[6].items[0].name.endsWith("Tampak Depan.JPG"));
  assert.ok(groups[7].items[0].name.endsWith("Tampak Depan.JPG"));
  assert.ok(groups[8].items[0].name.endsWith("Kotak Terbuka Tampak Depan.JPG"));
});


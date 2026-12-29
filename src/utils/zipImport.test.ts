import test from "node:test";
import assert from "node:assert/strict";
import { groupImageEntriesIntoSets, isSupportedImagePath } from "./zipImport";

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

import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExportFilename,
  computeAutoFrameFromBox,
  createEmptySlots,
  formatProductCode,
  parseAndValidateAnalysisResponse,
  sanitizeSeoSlug,
  swapSlotToMain,
} from "./studioLogic";

test("formatProductCode formats uppercase code and integer sequence number", () => {
  assert.equal(formatProductCode("pk", 822), "PK 822");
  assert.equal(formatProductCode(" PKR ", 15.9), "PKR 15");
  assert.equal(formatProductCode("", 0), "PK 1");
});

test("sanitizeSeoSlug strips punctuation, accents, and collapses hyphens", () => {
  assert.equal(
    sanitizeSeoSlug("Plakat Kayu Lembaga Pendidikan & Pelatihan Polri!"),
    "plakat-kayu-lembaga-pendidikan-pelatihan-polri"
  );
  assert.equal(sanitizeSeoSlug("  ___Akrilik__BUMN  2026  "), "akrilik-bumn-2026");
});

test("buildExportFilename generates consistent SEO filenames for slots 1-3", () => {
  assert.equal(
    buildExportFilename("PK", 822, "Plakat Kayu Polri", 0, "webp"),
    "pk822-plakat-kayu-polri-1.webp"
  );
  assert.equal(
    buildExportFilename("PK", 822, "Plakat Kayu Polri", 1, "jpg"),
    "pk822-plakat-kayu-polri-2.jpg"
  );
  assert.equal(
    buildExportFilename("PKR", 206, "Kristal BUMN", 2, "png"),
    "pkr206-kristal-bumn-3.png"
  );
});

test("swapSlotToMain promotes gallery slot to Slot 0 and demotes old main to gallery", () => {
  const slots = createEmptySlots();
  assert.equal(slots.every((s) => s.adjustments.autoBrighten === false), true);
  slots[0].imageUrl = "main.jpg";
  slots[0].fileName = "main.jpg";
  slots[0].adjustments.rotation = 6;

  slots[1].imageUrl = "gallery2.jpg";
  slots[1].fileName = "gallery2.jpg";
  slots[1].adjustments.shadowIntensity = 15;

  const swapped = swapSlotToMain(slots, 1);
  assert.equal(swapped[0].imageUrl, "gallery2.jpg");
  assert.equal(swapped[0].index, 0);
  assert.ok(swapped[0].adjustments.shadowIntensity >= 40);

  assert.equal(swapped[1].imageUrl, "main.jpg");
  assert.equal(swapped[1].index, 1);
  assert.equal(swapped[1].adjustments.rotation, 0);
});

test("computeAutoFrameFromBox centers off-center product bounding box at 100% zoom", () => {
  // Product shifted right (xmin=400, xmax=900 -> center 650 > 500)
  const frame = computeAutoFrameFromBox([200, 400, 800, 900], 1000, 1250, true);
  assert.ok(frame.offsetX < 0, "should shift left to center right-leaning object");
  assert.equal(frame.scale, 1);
});

test("parseAndValidateAnalysisResponse clamps angles and validates categories", () => {
  const parsed = parseAndValidateAnalysisResponse(
    {
      categoryCode: "invalid_code",
      detectedPlaqueType: "Plakat Kayu Kombinasi Logam",
      mainRotationAngle: 42,
      mainBoundingBox: [120, 180, 880, 820],
      galleryBoundingBoxes: [
        { slotIndex: 1, box: [80, 90, 920, 910] },
        { slotIndex: 2, box: [100, 100, 900, 900] },
      ],
      seoSlug: "Plakat Kayu Penghargaan!",
      detectedSummary: "Plakat kayu bludru merah.",
    },
    ["PK", "PA", "PKR"]
  );

  assert.equal(parsed.categoryCode, "PK");
  assert.equal(parsed.detectedPlaqueType, "Plakat Kayu Kombinasi Logam");
  assert.equal(parsed.mainRotationAngle, 20);
  assert.equal(parsed.seoSlug, "plakat-kayu-penghargaan");
  assert.equal(parsed.galleryBoundingBoxes.length, 2);

  const fallbackType = parseAndValidateAnalysisResponse(
    { categoryCode: "PA", mainRotationAngle: 0, mainBoundingBox: [100, 100, 900, 900] },
    ["PK", "PA", "PKR"]
  );
  assert.equal(fallbackType.detectedPlaqueType, "Plakat Akrilik");
});

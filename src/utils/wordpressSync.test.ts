import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import {
  buildWordPressPluginZipBlob,
  DEFAULT_WP_ALLOWED_ORIGIN,
  generateWordPressPluginPhp,
  mergeWordPressCodesIntoCategories,
  parseWordPressSyncResponse,
  resolveDefaultAllowedOrigin,
  WP_PLUGIN_ZIP_PATH,
} from "./wordpressSync";
import { DEFAULT_CATEGORIES } from "./studioLogic";

test("resolveDefaultAllowedOrigin strips trailing slashes and falls back safely", () => {
  assert.equal(
    resolveDefaultAllowedOrigin("https://studio.1souvenir.id///"),
    "https://studio.1souvenir.id"
  );
  assert.equal(resolveDefaultAllowedOrigin(""), DEFAULT_WP_ALLOWED_ORIGIN);
  assert.equal(resolveDefaultAllowedOrigin("javascript:alert(1)"), DEFAULT_WP_ALLOWED_ORIGIN);
});

test("generateWordPressPluginPhp produces valid PHP with all required security, CORS, regex, and admin specs", () => {
  const php = generateWordPressPluginPhp("https://studio.example.com/");

  assert.ok(php.startsWith("<?php\n"));
  assert.ok(php.includes("Plugin Name: 1Souvenir AI Studio Connector"));
  assert.ok(
    php.includes(
      "Description: Menghubungkan data SKU terakhir WordPress/WooCommerce dengan Web AI Studio melalui REST API."
    )
  );
  assert.ok(php.includes("Version: 1.0.0"));
  assert.ok(php.includes("define( 'SOUVENIR_AI_DEFAULT_ORIGIN', 'https://studio.example.com' );"));
  assert.ok(php.includes("wp_generate_password( 32, false, false )"));
  assert.ok(php.includes("hash_equals( $saved_key, $provided_key )"));
  assert.ok(php.includes("X-Souvenir-Key"));
  assert.ok(php.includes("'souvenir-ai/v1'"));
  assert.ok(php.includes("'/last-codes'"));
  assert.ok(php.includes("Cache-Control: no-store, no-cache, must-revalidate"));
  assert.ok(php.includes("if ( 'OPTIONS' === $method )"));
  assert.ok(php.includes("AND p.post_status IN ('publish', 'draft', 'pending', 'private')"));
  assert.ok(php.includes("preg_match( '/^([A-Za-z]+)[\\s\\-]*(\\d+)$/', $sku, $matches )"));
  assert.ok(php.includes("add_options_page("));
  assert.ok(php.includes("'1Souvenir AI Sync'"));
  assert.ok(php.includes("Preview Nomor Terakhir Terdeteksi"));
  // Verify $wpdb interpolation wasn't mangled by JS template strings
  assert.ok(php.includes("FROM {$wpdb->postmeta} pm"));
  assert.ok(php.includes("INNER JOIN {$wpdb->posts} p ON p.ID = pm.post_id"));
});

test("buildWordPressPluginZipBlob packages souvenir-ai-connector/souvenir-ai-connector.php", async () => {
  const blob = await buildWordPressPluginZipBlob("https://app.1souvenir.id/");
  const arrayBuffer = await blob.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);
  const file = zip.file(WP_PLUGIN_ZIP_PATH);
  assert.ok(file, "ZIP should contain souvenir-ai-connector/souvenir-ai-connector.php");
  const content = await file!.async("string");
  assert.ok(content.includes("Plugin Name: 1Souvenir AI Studio Connector"));
  assert.ok(content.includes("https://app.1souvenir.id"));
});

test("parseWordPressSyncResponse validates and normalizes WP REST API response", () => {
  const parsed = parseWordPressSyncResponse({
    status: "success",
    updated_at: "2026-12-29 12:00:00",
    codes: {
      pk: { prefix: "pk", last: 832, next: 833, last_code: "PK 832", next_code: "PK 833" },
      PA: { prefix: "PA", last: 410, next: 411, last_code: "PA 410", next_code: "PA 411" },
    },
  });

  assert.equal(parsed.status, "success");
  assert.equal(parsed.updated_at, "2026-12-29 12:00:00");
  assert.equal(parsed.codes.PK.last, 832);
  assert.equal(parsed.codes.PK.next, 833);
  assert.equal(parsed.codes.PK.last_code, "PK 832");
  assert.equal(parsed.codes.PA.next, 411);

  assert.throws(() => parseWordPressSyncResponse({ status: "error", message: "Invalid key" }));
});

test("mergeWordPressCodesIntoCategories updates matching category counters to next - 1", () => {
  const merged = mergeWordPressCodesIntoCategories(DEFAULT_CATEGORIES, {
    PK: { prefix: "PK", last: 832, next: 833, last_code: "PK 832", next_code: "PK 833" },
    PA: { prefix: "PA", last: 410, next: 411, last_code: "PA 410", next_code: "PA 411" },
  });

  const pk = merged.find((c) => c.code === "PK");
  const pa = merged.find((c) => c.code === "PA");
  const pkr = merged.find((c) => c.code === "PKR");

  assert.equal(pk?.lastNumber, 832);
  assert.equal(pa?.lastNumber, 410);
  assert.equal(pkr?.lastNumber, DEFAULT_CATEGORIES.find((c) => c.code === "PKR")?.lastNumber);
});

test("validateSafeWpEndpointUrl allows public https endpoints and blocks private/loopback hosts", async () => {
  const { validateSafeWpEndpointUrl, DEFAULT_WP_SYNC_ENDPOINT } = await import(
    "../../api/_wpSyncCore"
  );
  const valid = validateSafeWpEndpointUrl(DEFAULT_WP_SYNC_ENDPOINT);
  assert.equal(valid.hostname, "plakatpiala.com");

  assert.throws(() => validateSafeWpEndpointUrl("http://127.0.0.1/wp-json"));
  assert.throws(() => validateSafeWpEndpointUrl("http://localhost:8080/wp-json"));
  assert.throws(() => validateSafeWpEndpointUrl("http://169.254.169.254/latest/meta-data"));
  assert.throws(() => validateSafeWpEndpointUrl("http://10.0.0.5/wp-json"));
  assert.throws(() => validateSafeWpEndpointUrl("http://192.168.1.1/wp-json"));
  assert.throws(() => validateSafeWpEndpointUrl("file:///etc/passwd"));
});


import JSZip from "jszip";
import type {
  CategoryConfig,
  WordPressCodeEntry,
  WordPressSyncConfig,
  WordPressSyncResponse,
} from "../types/studio";

export const DEFAULT_WP_ALLOWED_ORIGIN =
  "https://1-souvenir-ai-studio-w69z.vercel.app";

export const DEFAULT_WP_ENDPOINT_URL =
  "https://plakatpiala.com/wp-json/souvenir-ai/v1/last-codes";

export const WP_PLUGIN_FOLDER = "souvenir-ai-connector";
export const WP_PLUGIN_FILENAME = "souvenir-ai-connector.php";
export const WP_PLUGIN_ZIP_PATH = `${WP_PLUGIN_FOLDER}/${WP_PLUGIN_FILENAME}`;

/**
 * Normalizes an origin URL (e.g. window.location.origin) by stripping trailing slashes
 * and falling back to the official Vercel deployment origin when unavailable.
 */
export function resolveDefaultAllowedOrigin(rawOrigin?: string | null): string {
  const candidate = (
    rawOrigin ??
    (typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "")
  )
    .trim()
    .replace(/\/+$/, "");

  if (/^https?:\/\/[^/\s'"]+$/i.test(candidate)) {
    return candidate;
  }
  return DEFAULT_WP_ALLOWED_ORIGIN;
}

/**
 * Generates the complete, syntax-valid WordPress plugin PHP source file
 * (`souvenir-ai-connector/souvenir-ai-connector.php`).
 * Uses String.raw segments so every PHP `$` variable and regex backslash `\`
 * stays 100% literal without JavaScript template escaping bugs.
 */
export function generateWordPressPluginPhp(defaultOrigin?: string): string {
  const safeOrigin = resolveDefaultAllowedOrigin(defaultOrigin).replace(
    /['\\]/g,
    ""
  );

  const part1 = String.raw`<?php
/**
 * Plugin Name: 1Souvenir AI Studio Connector
 * Description: Menghubungkan data SKU terakhir WordPress/WooCommerce dengan Web AI Studio melalui REST API.
 * Version: 1.0.0
 * Author: 1SOUVENIR
 * License: GPLv2 or later
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'SOUVENIR_AI_OPTION_API_KEY', 'souvenir_ai_secret_api_key' );
define( 'SOUVENIR_AI_OPTION_ALLOWED_ORIGIN', 'souvenir_ai_allowed_origin' );
define( 'SOUVENIR_AI_OPTION_SKU_META_KEY', 'souvenir_ai_sku_meta_key' );
define( 'SOUVENIR_AI_DEFAULT_ORIGIN', '`;

  const part2 = String.raw`' );

/**
 * Plugin activation: auto-generate 32-char secret API key and set default options.
 */
function souvenir_ai_connector_activate() {
	if ( ! get_option( SOUVENIR_AI_OPTION_API_KEY ) ) {
		update_option( SOUVENIR_AI_OPTION_API_KEY, wp_generate_password( 32, false, false ), false );
	}
	if ( ! get_option( SOUVENIR_AI_OPTION_ALLOWED_ORIGIN ) ) {
		update_option( SOUVENIR_AI_OPTION_ALLOWED_ORIGIN, SOUVENIR_AI_DEFAULT_ORIGIN, false );
	}
	if ( ! get_option( SOUVENIR_AI_OPTION_SKU_META_KEY ) ) {
		update_option( SOUVENIR_AI_OPTION_SKU_META_KEY, '_sku', false );
	}
}
register_activation_hook( __FILE__, 'souvenir_ai_connector_activate' );

/**
 * Ensure defaults exist even if plugin files were uploaded without re-triggering activation.
 */
function souvenir_ai_get_secret_key() {
	$key = (string) get_option( SOUVENIR_AI_OPTION_API_KEY, '' );
	if ( '' === trim( $key ) ) {
		$key = wp_generate_password( 32, false, false );
		update_option( SOUVENIR_AI_OPTION_API_KEY, $key, false );
	}
	return $key;
}

function souvenir_ai_get_allowed_origin() {
	$origin = (string) get_option( SOUVENIR_AI_OPTION_ALLOWED_ORIGIN, SOUVENIR_AI_DEFAULT_ORIGIN );
	$origin = rtrim( trim( $origin ), '/' );
	return '' !== $origin ? $origin : SOUVENIR_AI_DEFAULT_ORIGIN;
}

function souvenir_ai_get_sku_meta_key() {
	$meta_key = (string) get_option( SOUVENIR_AI_OPTION_SKU_META_KEY, '_sku' );
	$meta_key = trim( $meta_key );
	return '' !== $meta_key ? $meta_key : '_sku';
}

/**
 * Resolve matching CORS origin header value.
 * Supports single origin or comma-separated list of origins.
 */
function souvenir_ai_resolve_cors_origin() {
	$configured = souvenir_ai_get_allowed_origin();
	$request_origin = isset( $_SERVER['HTTP_ORIGIN'] ) ? rtrim( trim( wp_unslash( $_SERVER['HTTP_ORIGIN'] ) ), '/' ) : '';

	if ( '*' === $configured ) {
		return '*';
	}

	$allowed_list = array_values( array_filter( array_map( function ( $item ) {
		return rtrim( trim( $item ), '/' );
	}, explode( ',', $configured ) ) ) );

	if ( '' !== $request_origin && in_array( $request_origin, $allowed_list, true ) ) {
		return $request_origin;
	}

	return ! empty( $allowed_list ) ? $allowed_list[0] : SOUVENIR_AI_DEFAULT_ORIGIN;
}

/**
 * Emit CORS and no-cache headers for the 1Souvenir REST route.
 */
function souvenir_ai_send_cors_headers() {
	$allow_origin = souvenir_ai_resolve_cors_origin();
	header( 'Access-Control-Allow-Origin: ' . $allow_origin );
	header( 'Vary: Origin' );
	header( 'Access-Control-Allow-Methods: GET, OPTIONS' );
	header( 'Access-Control-Allow-Headers: X-Souvenir-Key, Content-Type, Accept' );
	header( 'Access-Control-Max-Age: 86400' );
	header( 'Cache-Control: no-store, no-cache, must-revalidate' );
	header( 'Pragma: no-cache' );
	header( 'Expires: 0' );
}

/**
 * Check if current HTTP request targets the souvenir-ai REST endpoint.
 */
function souvenir_ai_is_connector_request() {
	$uri = isset( $_SERVER['REQUEST_URI'] ) ? (string) wp_unslash( $_SERVER['REQUEST_URI'] ) : '';
	return false !== strpos( $uri, '/souvenir-ai/v1/last-codes' ) || false !== strpos( $uri, 'souvenir-ai%2Fv1%2Flast-codes' );
}

/**
 * Handle CORS preflight OPTIONS request early on init so custom header X-Souvenir-Key is never blocked.
 */
function souvenir_ai_handle_cors_preflight() {
	if ( ! souvenir_ai_is_connector_request() ) {
		return;
	}

	souvenir_ai_send_cors_headers();

	$method = isset( $_SERVER['REQUEST_METHOD'] ) ? strtoupper( (string) $_SERVER['REQUEST_METHOD'] ) : '';
	if ( 'OPTIONS' === $method ) {
		status_header( 204 );
		exit;
	}
}
add_action( 'init', 'souvenir_ai_handle_cors_preflight', 1 );

/**
 * Ensure CORS & Cache-Control headers are also present on REST responses.
 */
function souvenir_ai_rest_pre_serve_request( $served, $result, $request, $server ) {
	if ( $request instanceof WP_REST_Request && 0 === strpos( (string) $request->get_route(), '/souvenir-ai/v1/' ) ) {
		souvenir_ai_send_cors_headers();
	}
	return $served;
}
add_filter( 'rest_pre_serve_request', 'souvenir_ai_rest_pre_serve_request', 10, 4 );

/**
 * Query wp_postmeta for the highest SKU number per uppercase letter prefix.
 */
function souvenir_ai_collect_last_codes() {
	global $wpdb;

	$meta_key = souvenir_ai_get_sku_meta_key();
	$sql      = $wpdb->prepare(
		"SELECT pm.meta_value
		FROM {$wpdb->postmeta} pm
		INNER JOIN {$wpdb->posts} p ON p.ID = pm.post_id
		WHERE pm.meta_key = %s
		AND pm.meta_value IS NOT NULL
		AND pm.meta_value <> ''
		AND p.post_status IN ('publish', 'draft', 'pending', 'private')",
		$meta_key
	);

	$values = $wpdb->get_col( $sql );
	$grouped = array();

	if ( is_array( $values ) ) {
		foreach ( $values as $raw_sku ) {
			$sku = trim( (string) $raw_sku );
			if ( '' === $sku ) {
				continue;
			}
			if ( preg_match( '/^([A-Za-z]+)[\s\-]*(\d+)$/', $sku, $matches ) ) {
				$prefix = strtoupper( $matches[1] );
				$number = (int) ltrim( $matches[2], '0' );
				if ( 0 === $number && '0' !== $matches[2] ) {
					$number = (int) $matches[2];
				}

				if ( ! isset( $grouped[ $prefix ] ) || $number > $grouped[ $prefix ]['last'] ) {
					$next = $number + 1;
					$grouped[ $prefix ] = array(
						'prefix'    => $prefix,
						'last'      => $number,
						'next'      => $next,
						'last_code' => $prefix . ' ' . $number,
						'next_code' => $prefix . ' ' . $next,
					);
				}
			}
		}
	}

	ksort( $grouped );
	return $grouped;
}

/**
 * Permission callback validating X-Souvenir-Key using constant-time hash_equals.
 */
function souvenir_ai_check_api_key( WP_REST_Request $request ) {
	$provided_key = trim( (string) $request->get_header( 'X-Souvenir-Key' ) );
	$saved_key    = souvenir_ai_get_secret_key();

	if ( '' === $provided_key || '' === $saved_key || ! hash_equals( $saved_key, $provided_key ) ) {
		return new WP_Error(
			'souvenir_ai_unauthorized',
			'API Key tidak valid atau header X-Souvenir-Key tidak ditemukan.',
			array( 'status' => 401 )
		);
	}

	return true;
}

/**
 * REST route handler: GET /wp-json/souvenir-ai/v1/last-codes
 */
function souvenir_ai_rest_get_last_codes( WP_REST_Request $request ) {
	$codes = souvenir_ai_collect_last_codes();

	$response = new WP_REST_Response(
		array(
			'status'     => 'success',
			'updated_at' => current_time( 'mysql' ),
			'codes'      => empty( $codes ) ? new stdClass() : $codes,
		),
		200
	);

	$response->header( 'Cache-Control', 'no-store, no-cache, must-revalidate' );
	$response->header( 'Pragma', 'no-cache' );
	$response->header( 'Expires', '0' );

	return $response;
}

/**
 * Register REST API endpoint.
 */
function souvenir_ai_register_rest_routes() {
	register_rest_route(
		'souvenir-ai/v1',
		'/last-codes',
		array(
			'methods'             => WP_REST_Server::READABLE,
			'callback'            => 'souvenir_ai_rest_get_last_codes',
			'permission_callback' => 'souvenir_ai_check_api_key',
		)
	);
}
add_action( 'rest_api_init', 'souvenir_ai_register_rest_routes' );

/**
 * Add Admin Settings Page under Pengaturan -> 1Souvenir AI Sync.
 */
function souvenir_ai_add_admin_menu() {
	add_options_page(
		'1Souvenir AI Sync',
		'1Souvenir AI Sync',
		'manage_options',
		'souvenir-ai-sync',
		'souvenir_ai_render_settings_page'
	);
}
add_action( 'admin_menu', 'souvenir_ai_add_admin_menu' );

/**
 * Render Admin Settings Page.
 */
function souvenir_ai_render_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		wp_die( esc_html__( 'Anda tidak memiliki izin untuk mengakses halaman ini.', 'souvenir-ai-connector' ) );
	}

	$notice_message = '';

	if ( isset( $_POST['souvenir_ai_action'] ) ) {
		check_admin_referer( 'souvenir_ai_settings_nonce_action', 'souvenir_ai_settings_nonce' );
		$action = sanitize_text_field( wp_unslash( $_POST['souvenir_ai_action'] ) );

		if ( 'regenerate_key' === $action ) {
			$new_key = wp_generate_password( 32, false, false );
			update_option( SOUVENIR_AI_OPTION_API_KEY, $new_key, false );
			$notice_message = 'Secret API Key baru berhasil dibuat. Salin kunci baru ini ke Web AI Studio.';
		} elseif ( 'save_settings' === $action ) {
			$new_key    = isset( $_POST['souvenir_ai_api_key'] ) ? sanitize_text_field( wp_unslash( $_POST['souvenir_ai_api_key'] ) ) : '';
			$new_origin = isset( $_POST['souvenir_ai_allowed_origin'] ) ? sanitize_text_field( wp_unslash( $_POST['souvenir_ai_allowed_origin'] ) ) : '';
			$raw_meta   = isset( $_POST['souvenir_ai_sku_meta_key'] ) ? sanitize_text_field( wp_unslash( $_POST['souvenir_ai_sku_meta_key'] ) ) : '_sku';
			$new_meta   = preg_replace( '/[^A-Za-z0-9_\-]/', '', $raw_meta );

			if ( '' !== trim( $new_key ) ) {
				update_option( SOUVENIR_AI_OPTION_API_KEY, trim( $new_key ), false );
			}
			$cleaned_origin = rtrim( trim( $new_origin ), '/' );
			update_option( SOUVENIR_AI_OPTION_ALLOWED_ORIGIN, '' !== $cleaned_origin ? $cleaned_origin : SOUVENIR_AI_DEFAULT_ORIGIN, false );
			update_option( SOUVENIR_AI_OPTION_SKU_META_KEY, '' !== $new_meta ? $new_meta : '_sku', false );
			$notice_message = 'Pengaturan 1Souvenir AI Sync berhasil disimpan.';
		}
	}

	$endpoint_url   = rest_url( 'souvenir-ai/v1/last-codes' );
	$api_key        = souvenir_ai_get_secret_key();
	$allowed_origin = souvenir_ai_get_allowed_origin();
	$sku_meta_key   = souvenir_ai_get_sku_meta_key();
	$preview_codes  = souvenir_ai_collect_last_codes();
	?>
	<div class="wrap">
		<h1>1Souvenir AI Sync</h1>

		<?php if ( '' !== $notice_message ) : ?>
			<div class="notice notice-success is-dismissible">
				<p><?php echo esc_html( $notice_message ); ?></p>
			</div>
		<?php endif; ?>

		<div class="card" style="max-width: 780px; padding: 16px 20px; margin-top: 16px;">
			<h2 style="margin-top: 0;">Endpoint REST API</h2>
			<p>Salin URL Endpoint dan Secret API Key di bawah ini ke tab <strong>Sinkronisasi WordPress</strong> di Web AI Studio.</p>
			<div style="display: flex; gap: 8px; align-items: center; max-width: 680px;">
				<input
					type="text"
					id="souvenir-ai-endpoint-url"
					class="regular-text code"
					style="flex: 1; max-width: 100%;"
					value="<?php echo esc_attr( $endpoint_url ); ?>"
					readonly
				/>
				<button type="button" class="button" onclick="souvenirAiCopyField('souvenir-ai-endpoint-url', this)">Copy</button>
			</div>
		</div>

		<form method="post" style="max-width: 780px; margin-top: 16px;">
			<?php wp_nonce_field( 'souvenir_ai_settings_nonce_action', 'souvenir_ai_settings_nonce' ); ?>
			<table class="form-table" role="presentation">
				<tbody>
					<tr>
						<th scope="row"><label for="souvenir-ai-api-key">Secret API Key</label></th>
						<td>
							<div style="display: flex; gap: 8px; align-items: center; max-width: 560px;">
								<input
									type="text"
									id="souvenir-ai-api-key"
									name="souvenir_ai_api_key"
									class="regular-text code"
									style="flex: 1;"
									value="<?php echo esc_attr( $api_key ); ?>"
								/>
								<button type="button" class="button" onclick="souvenirAiCopyField('souvenir-ai-api-key', this)">Copy</button>
								<button
									type="submit"
									name="souvenir_ai_action"
									value="regenerate_key"
									class="button button-secondary"
									onclick="return confirm('Buat Secret API Key baru? Kunci lama tidak akan bisa dipakai lagi.');"
								>Regenerate Key</button>
							</div>
							<p class="description">Dikirim melalui HTTP header <code>X-Souvenir-Key</code>.</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="souvenir-ai-allowed-origin">Allowed Origin (CORS)</label></th>
						<td>
							<input
								type="text"
								id="souvenir-ai-allowed-origin"
								name="souvenir_ai_allowed_origin"
								class="regular-text code"
								style="width: 100%; max-width: 560px;"
								value="<?php echo esc_attr( $allowed_origin ); ?>"
							/>
							<p class="description">Domain Web AI Studio tanpa garis miring di akhir (contoh: <code><?php echo esc_html( SOUVENIR_AI_DEFAULT_ORIGIN ); ?></code>). Pisahkan dengan koma jika lebih dari satu domain.</p>
						</td>
					</tr>
					<tr>
						<th scope="row"><label for="souvenir-ai-sku-meta-key">Meta Key SKU</label></th>
						<td>
							<input
								type="text"
								id="souvenir-ai-sku-meta-key"
								name="souvenir_ai_sku_meta_key"
								class="regular-text code"
								value="<?php echo esc_attr( $sku_meta_key ); ?>"
							/>
							<p class="description">Default WooCommerce: <code>_sku</code>.</p>
						</td>
					</tr>
				</tbody>
			</table>

			<p class="submit">
				<button type="submit" name="souvenir_ai_action" value="save_settings" class="button button-primary">Simpan Pengaturan</button>
			</p>
		</form>

		<div style="max-width: 780px; margin-top: 24px;">
			<h2>Preview Nomor Terakhir Terdeteksi (<?php echo esc_html( (string) count( $preview_codes ) ); ?> Kategori)</h2>
			<table class="widefat fixed striped">
				<thead>
					<tr>
						<th style="width: 140px;">Singkatan</th>
						<th>Kode Terakhir di WP</th>
						<th>Kode Berikutnya</th>
					</tr>
				</thead>
				<tbody>
					<?php if ( empty( $preview_codes ) ) : ?>
						<tr>
							<td colspan="3">Belum ada SKU berformat <code>[HURUF][ANGKA]</code> (contoh: <code>PK 822</code>, <code>PA410</code>) yang ditemukan pada meta key <code><?php echo esc_html( $sku_meta_key ); ?></code>.</td>
						</tr>
					<?php else : ?>
						<?php foreach ( $preview_codes as $entry ) : ?>
							<tr>
								<td><strong><code><?php echo esc_html( $entry['prefix'] ); ?></code></strong></td>
								<td><code><?php echo esc_html( $entry['last_code'] ); ?></code></td>
								<td><strong><code><?php echo esc_html( $entry['next_code'] ); ?></code></strong></td>
							</tr>
						<?php endforeach; ?>
					<?php endif; ?>
				</tbody>
			</table>
		</div>
	</div>

	<script>
		function souvenirAiCopyField(inputId, btn) {
			var el = document.getElementById(inputId);
			if (!el) return;
			el.select();
			el.setSelectionRange(0, 99999);
			var original = btn.textContent;
			if (navigator.clipboard && navigator.clipboard.writeText) {
				navigator.clipboard.writeText(el.value).then(function() {
					btn.textContent = 'Copied!';
					setTimeout(function() { btn.textContent = original; }, 1500);
				});
			} else {
				document.execCommand('copy');
				btn.textContent = 'Copied!';
				setTimeout(function() { btn.textContent = original; }, 1500);
			}
		}
	</script>
	<?php
}
`;

  return part1 + safeOrigin + part2;
}

/**
 * Builds the WordPress plugin .ZIP blob containing `souvenir-ai-connector/souvenir-ai-connector.php`.
 */
export async function buildWordPressPluginZipBlob(
  defaultOrigin?: string
): Promise<Blob> {
  const zip = new JSZip();
  const phpSource = generateWordPressPluginPhp(defaultOrigin);
  zip.file(WP_PLUGIN_ZIP_PATH, phpSource);
  return zip.generateAsync({ type: "blob" });
}

/**
 * Packages and downloads `souvenir-ai-connector.zip` ready to install in WordPress.
 */
export async function downloadWordPressPluginZip(
  defaultOrigin?: string
): Promise<string> {
  const blob = await buildWordPressPluginZipBlob(defaultOrigin);
  const zipFilename = `${WP_PLUGIN_FOLDER}.zip`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return zipFilename;
}

/**
 * Validates and normalizes the JSON response returned by GET /wp-json/souvenir-ai/v1/last-codes.
 */
export function parseWordPressSyncResponse(raw: unknown): WordPressSyncResponse {
  if (!raw || typeof raw !== "object") {
    throw new Error("Format respons WordPress tidak valid.");
  }
  const rec = raw as Record<string, unknown>;
  if (rec.status !== "success") {
    const serverMsg =
      typeof rec.message === "string" && rec.message.trim()
        ? rec.message.trim()
        : "Respons WordPress tidak berstatus success.";
    throw new Error(serverMsg);
  }

  const rawCodes = rec.codes;
  const normalizedCodes: Record<string, WordPressCodeEntry> = {};

  if (rawCodes && typeof rawCodes === "object" && !Array.isArray(rawCodes)) {
    for (const [key, val] of Object.entries(rawCodes as Record<string, unknown>)) {
      if (!val || typeof val !== "object") continue;
      const entry = val as Record<string, unknown>;
      const prefix = (
        typeof entry.prefix === "string" && entry.prefix.trim()
          ? entry.prefix.trim()
          : key.trim()
      ).toUpperCase();
      const last = Number(entry.last);
      const next = Number(entry.next);

      if (!prefix || !Number.isFinite(last) || !Number.isFinite(next)) continue;

      const safeLast = Math.max(0, Math.floor(last));
      const safeNext = Math.max(1, Math.floor(next));
      normalizedCodes[prefix] = {
        prefix,
        last: safeLast,
        next: safeNext,
        last_code:
          typeof entry.last_code === "string" && entry.last_code.trim()
            ? entry.last_code.trim()
            : `${prefix} ${safeLast}`,
        next_code:
          typeof entry.next_code === "string" && entry.next_code.trim()
            ? entry.next_code.trim()
            : `${prefix} ${safeNext}`,
      };
    }
  }

  return {
    status: "success",
    updated_at:
      typeof rec.updated_at === "string" ? rec.updated_at : new Date().toISOString(),
    codes: normalizedCodes,
  };
}

/**
 * Merges synced WordPress last/next code numbers into existing local categories.
 * Sets `lastNumber = entry.next - 1` so all downstream `lastNumber + 1` calculations
 * align cleanly with WordPress's `next` value.
 */
export function mergeWordPressCodesIntoCategories(
  categories: CategoryConfig[],
  wpCodes: Record<string, WordPressCodeEntry>
): CategoryConfig[] {
  return categories.map((cat) => {
    const entry = wpCodes[cat.code.toUpperCase()];
    if (!entry) return cat;
    return {
      ...cat,
      lastNumber: Math.max(0, entry.next - 1),
    };
  });
}

/**
 * Sends GET request to the configured WordPress endpoint with X-Souvenir-Key header.
 */
export async function fetchWordPressLastCodes(
  config: WordPressSyncConfig
): Promise<WordPressSyncResponse> {
  const endpointUrl = config.endpointUrl.trim();
  const apiKey = config.apiKey.trim();

  if (!endpointUrl) {
    throw new Error("Isi URL Endpoint WordPress terlebih dahulu.");
  }
  if (!apiKey) {
    throw new Error("Isi WP Secret API Key terlebih dahulu.");
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(endpointUrl);
  } catch {
    throw new Error("Format URL Endpoint tidak valid.");
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("URL Endpoint harus diawali http:// atau https://.");
  }

  let response: Response;
  try {
    response = await fetch(parsedUrl.toString(), {
      method: "GET",
      headers: {
        "X-Souvenir-Key": apiKey,
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(
      "Gagal terhubung ke WordPress. Periksa koneksi internet, URL endpoint, atau pengaturan Allowed Origin (CORS) di plugin WP."
    );
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error(
      "Secret API Key ditolak oleh WordPress (401). Pastikan API Key cocok dengan Pengaturan → 1Souvenir AI Sync."
    );
  }
  if (response.status === 404) {
    throw new Error(
      "Endpoint tidak ditemukan (404). Pastikan plugin sudah aktif dan Permalink WordPress sudah disimpan."
    );
  }
  if (!response.ok) {
    const serverMsg =
      body && typeof body === "object" && typeof (body as Record<string, unknown>).message === "string"
        ? (body as Record<string, unknown>).message
        : `Server WordPress merespons HTTP ${response.status}.`;
    throw new Error(String(serverMsg));
  }

  return parseWordPressSyncResponse(body);
}

/**
 * Fetches latest SKU numbers through the server-side proxy (/api/wp-last-codes),
 * where WP_SYNC_API_KEY is stored securely in server environment variables.
 */
export async function fetchWordPressLastCodesFromServer(): Promise<{
  configured: boolean;
  data: WordPressSyncResponse | null;
  error?: string;
}> {
  let response: Response;
  try {
    response = await fetch("/api/wp-last-codes", {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    return {
      configured: false,
      data: null,
      error: "Gagal menghubungi rute server /api/wp-last-codes.",
    };
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (response.status === 503) {
    return {
      configured: false,
      data: null,
      error:
        "Tambahkan WP_SYNC_API_KEY di Settings → Secrets (atau isi API Key di kolom atas).",
    };
  }

  if (!response.ok) {
    const serverErr =
      body &&
      typeof body === "object" &&
      typeof (body as Record<string, unknown>).error === "string"
        ? String((body as Record<string, unknown>).error)
        : `Server merespons HTTP ${response.status}.`;
    return {
      configured: true,
      data: null,
      error: serverErr,
    };
  }

  return {
    configured: true,
    data: parseWordPressSyncResponse(body),
  };
}

/**
 * Fetches live latest product sequence numbers for SouvenirMiniatur from
 * /api/sm-last-codes (synced directly from souvenirminiatur.com).
 */
export async function fetchSouvenirMiniaturLastCodesFromServer(): Promise<{
  data: WordPressSyncResponse | null;
  error?: string;
}> {
  let response: Response;
  try {
    response = await fetch("/api/sm-last-codes", {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    return {
      data: null,
      error: "Gagal menghubungi rute server /api/sm-last-codes.",
    };
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok || !body) {
    return {
      data: null,
      error: `Server merespons HTTP ${response.status}.`,
    };
  }

  try {
    return {
      data: parseWordPressSyncResponse(body),
    };
  } catch {
    return {
      data: null,
      error: "Format kode souvenirminiatur.com tidak valid.",
    };
  }
}

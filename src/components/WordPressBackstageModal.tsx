import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import type { WordPressSyncConfig, WordPressSyncState } from "../types/studio";
import {
  DEFAULT_WP_ENDPOINT_URL,
  downloadWordPressPluginZip,
} from "../utils/wordpressSync";

interface WordPressBackstageModalProps {
  isOpen: boolean;
  wpConfig: WordPressSyncConfig;
  wpSyncState: WordPressSyncState;
  onClose: () => void;
  onSaveWpConfig: (config: WordPressSyncConfig) => void;
  onTestAndSyncWp: (config: WordPressSyncConfig) => Promise<void>;
}

export function WordPressBackstageModal({
  isOpen,
  wpConfig,
  wpSyncState,
  onClose,
  onSaveWpConfig,
  onTestAndSyncWp,
}: WordPressBackstageModalProps) {
  const [draftWpConfig, setDraftWpConfig] = useState<WordPressSyncConfig>(() => ({
    endpointUrl: wpConfig.endpointUrl.trim() || DEFAULT_WP_ENDPOINT_URL,
    apiKey: wpConfig.apiKey,
  }));
  const [showApiKey, setShowApiKey] = useState(false);
  const [isDownloadingPlugin, setIsDownloadingPlugin] = useState(false);

  if (!isOpen) return null;

  const syncedEntries = Object.values(wpSyncState.codes).sort((a, b) =>
    a.prefix.localeCompare(b.prefix)
  );
  const wpCategoryCount = syncedEntries.length;

  const handleDownloadPlugin = async () => {
    setIsDownloadingPlugin(true);
    try {
      await downloadWordPressPluginZip();
    } finally {
      setIsDownloadingPlugin(false);
    }
  };

  const handleTestSyncClick = async () => {
    const cleaned: WordPressSyncConfig = {
      endpointUrl: draftWpConfig.endpointUrl.trim(),
      apiKey: draftWpConfig.apiKey.trim(),
    };
    setDraftWpConfig(cleaned);
    onSaveWpConfig(cleaned);
    await onTestAndSyncWp(cleaned);
  };

  const handleSave = () => {
    onSaveWpConfig({
      endpointUrl: draftWpConfig.endpointUrl.trim(),
      apiKey: draftWpConfig.apiKey.trim(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111827]/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-wp-backstage-title"
    >
      <div className="w-full max-w-2xl bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#E5E7EB] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <h2
              id="modal-wp-backstage-title"
              className="text-sm font-bold text-[#111827]"
            >
              Sinkronisasi WordPress
            </h2>
            <span
              className={`w-2 h-2 rounded-full ${
                wpSyncState.status === "synced"
                  ? "bg-[#16A34A]"
                  : wpSyncState.status === "error"
                  ? "bg-[#DC2626]"
                  : "bg-[#9CA3AF]"
              }`}
              aria-hidden="true"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pengaturan WordPress"
            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1 flex flex-col gap-5">
          {/* Bagian A: Unduh Plugin WordPress */}
          <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h3 className="text-xs font-bold text-[#111827]">
                Unduh Plugin WordPress
              </h3>
              <button
                type="button"
                onClick={handleDownloadPlugin}
                disabled={isDownloadingPlugin}
                className="h-8 px-3 text-xs font-semibold text-[#111827] bg-[#FFFFFF] border border-[#D1D5DB] hover:bg-[#F3F4F6] disabled:opacity-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {isDownloadingPlugin ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                )}
                <span>Download Plugin WordPress (.ZIP)</span>
              </button>
            </div>

            <ol className="text-[11px] text-[#4B5563] space-y-1 list-decimal list-inside">
              <li>Download plugin .ZIP di atas.</li>
              <li>
                Upload &amp; aktifkan di WordPress →{" "}
                <span className="font-semibold text-[#111827]">
                  Plugin → Tambah Baru
                </span>
                .
              </li>
              <li>
                Salin Endpoint &amp; API Key dari{" "}
                <span className="font-semibold text-[#111827]">
                  Pengaturan → 1Souvenir AI Sync
                </span>{" "}
                ke kolom di bawah.
              </li>
            </ol>
          </div>

          {/* Bagian B: Koneksi ke WordPress */}
          <div className="rounded-xl border border-[#E5E7EB] p-4 flex flex-col gap-3.5">
            <h3 className="text-xs font-bold text-[#111827]">
              Koneksi ke WordPress
            </h3>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="wp-endpoint-url"
                className="text-[11px] font-semibold text-[#374151]"
              >
                URL Endpoint WordPress
              </label>
              <input
                id="wp-endpoint-url"
                type="url"
                value={draftWpConfig.endpointUrl}
                onChange={(e) =>
                  setDraftWpConfig((prev) => ({
                    ...prev,
                    endpointUrl: e.target.value,
                  }))
                }
                placeholder="https://domainanda.com/wp-json/souvenir-ai/v1/last-codes"
                className="h-9 px-3 font-mono text-xs text-[#111827] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#FFA000]"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="wp-secret-api-key"
                className="text-[11px] font-semibold text-[#374151]"
              >
                WP Secret API Key
              </label>
              <div className="relative flex items-center">
                <input
                  id="wp-secret-api-key"
                  type={showApiKey ? "text" : "password"}
                  value={draftWpConfig.apiKey}
                  onChange={(e) =>
                    setDraftWpConfig((prev) => ({
                      ...prev,
                      apiKey: e.target.value,
                    }))
                  }
                  placeholder="Tempel 32 karakter Secret API Key dari plugin WP"
                  className="w-full h-9 pl-3 pr-9 font-mono text-xs text-[#111827] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#FFA000]"
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey((v) => !v)}
                  aria-label={showApiKey ? "Sembunyikan API Key" : "Tampilkan API Key"}
                  className="absolute right-2 p-1 text-[#6B7280] hover:text-[#111827] rounded cursor-pointer"
                >
                  {showApiKey ? (
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleTestSyncClick}
                disabled={wpSyncState.status === "syncing"}
                className="h-9 px-3.5 text-xs font-semibold text-[#FFFFFF] bg-[#111827] hover:bg-[#1F2937] disabled:opacity-50 rounded-lg inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {wpSyncState.status === "syncing" ? (
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin text-[#FFA000]"
                    aria-hidden="true"
                  />
                ) : (
                  <RefreshCw
                    className="w-3.5 h-3.5 text-[#FFA000]"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {wpSyncState.status === "syncing"
                    ? "Menyinkronkan..."
                    : "Tes & Sinkronkan Sekarang"}
                </span>
              </button>

              {wpSyncState.status === "synced" && (
                <span
                  data-testid="wp-sync-status-text"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803D]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Tersinkronisasi • {wpCategoryCount} kategori ditemukan
                  </span>
                </span>
              )}

              {wpSyncState.status === "local" && (
                <span
                  data-testid="wp-sync-status-text"
                  className="text-[11px] font-medium text-[#6B7280]"
                >
                  Mode lokal (belum tersambung ke WP)
                </span>
              )}
            </div>

            {wpSyncState.status === "error" && wpSyncState.errorMessage && (
              <div
                role="alert"
                data-testid="wp-sync-error"
                className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[11px] text-[#991B1B] flex items-start gap-2"
              >
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{wpSyncState.errorMessage}</span>
              </div>
            )}
          </div>

          {/* Preview SKU Terakhir dari WP (khusus tampilan belakang) */}
          {syncedEntries.length > 0 && (
            <div className="border border-[#E5E7EB] rounded-xl overflow-hidden">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#6B7280]">
                    <th className="py-2 px-3">Kategori</th>
                    <th className="py-2 px-3">Terakhir di WP</th>
                    <th className="py-2 px-3">Nomor Berikutnya</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6] text-xs font-mono">
                  {syncedEntries.map((entry) => (
                    <tr key={entry.prefix}>
                      <td className="py-1.5 px-3 font-bold text-[#111827]">
                        {entry.prefix}
                      </td>
                      <td className="py-1.5 px-3 text-[#6B7280]">
                        {entry.last_code}
                      </td>
                      <td className="py-1.5 px-3 font-semibold text-[#111827]">
                        {entry.next_code}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#F9FAFB] border-t border-[#E5E7EB] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 text-xs font-semibold text-[#374151] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg hover:bg-[#F3F4F6] cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="h-9 px-4 text-xs font-bold text-[#111827] bg-[#FFA000] rounded-lg hover:bg-[#E68F00] cursor-pointer"
          >
            Simpan
          </button>
        </div>
      </div>
    </div>
  );
}

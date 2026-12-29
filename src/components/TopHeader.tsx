import { useRef } from "react";
import { Archive, FolderCog, Loader2, Plus } from "lucide-react";
import { OFFICIAL_COLOR_LOGO_URL } from "../utils/sampleSet";

interface TopHeaderProps {
  productCode: string;
  populatedCount: number;
  batchCount: number;
  isExportingZip: boolean;
  isExportingAllBatch: boolean;
  onNewProduct: () => void;
  onOpenAssetsModal: () => void;
  onDownloadZip: () => void;
  onDownloadAllBatch: () => void;
  onSecretBackstageTrigger: () => void;
}

export function TopHeader({
  productCode,
  populatedCount,
  batchCount,
  isExportingZip,
  isExportingAllBatch,
  onNewProduct,
  onOpenAssetsModal,
  onDownloadZip,
  onDownloadAllBatch,
  onSecretBackstageTrigger,
}: TopHeaderProps) {
  const hasMultipleBatch = batchCount > 1;
  const tapStateRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });

  const handleBrandClick = () => {
    const now = Date.now();
    if (now - tapStateRef.current.lastAt > 1800) {
      tapStateRef.current = { count: 1, lastAt: now };
      return;
    }
    const nextCount = tapStateRef.current.count + 1;
    tapStateRef.current = { count: nextCount, lastAt: now };
    if (nextCount >= 5) {
      tapStateRef.current = { count: 0, lastAt: 0 };
      onSecretBackstageTrigger();
    }
  };

  return (
    <header className="h-14 shrink-0 bg-[#FFFFFF] border-b border-[#E5E7EB] px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4">
      {/* Left: Official 1SOUVENIR Logo & active product code */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <div
          onClick={handleBrandClick}
          className="flex items-center gap-2 min-w-0 select-none"
        >
          <img
            src={OFFICIAL_COLOR_LOGO_URL}
            alt="1SOUVENIR Better Engagement"
            referrerPolicy="no-referrer"
            className="h-6 sm:h-7 w-auto object-contain shrink-0"
          />
          <span className="hidden md:inline text-xs font-semibold text-[#6B7280] whitespace-nowrap">
            AI Studio
          </span>
        </div>

        <span className="text-[#E5E7EB] select-none hidden sm:inline" aria-hidden="true">
          /
        </span>

        <span
          data-testid="active-product-code"
          className="font-mono text-[11px] sm:text-xs font-semibold tracking-wide text-[#111827] bg-[#F4F5F7] border border-[#E5E7EB] rounded px-1.5 sm:px-2 py-0.5 sm:py-1 whitespace-nowrap shrink-0 tabular-nums"
          title="Kode Produk Aktif"
        >
          {productCode}
        </span>
      </div>

      {/* Right: Studio Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          onClick={onNewProduct}
          className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2 sm:px-3 text-xs font-semibold text-[#374151] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg hover:bg-[#F9FAFB] hover:text-[#111827] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FFA000]"
        >
          <Plus className="w-3.5 h-3.5 text-[#6B7280]" aria-hidden="true" />
          <span className="hidden md:inline">Produk Baru</span>
          <span className="md:hidden">Baru</span>
        </button>

        <button
          type="button"
          onClick={onOpenAssetsModal}
          className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2 sm:px-3 text-xs font-semibold text-[#374151] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg hover:bg-[#F9FAFB] hover:text-[#111827] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FFA000]"
        >
          <FolderCog className="w-3.5 h-3.5 text-[#6B7280]" aria-hidden="true" />
          <span className="hidden lg:inline">Kelola Kode & Aset</span>
          <span className="lg:hidden">Aset</span>
        </button>

        {hasMultipleBatch && (
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={populatedCount === 0 || isExportingZip || isExportingAllBatch}
            className="hidden sm:inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 text-xs font-semibold text-[#374151] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg hover:bg-[#F9FAFB] hover:text-[#111827] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FFA000]"
          >
            {isExportingZip ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Archive className="w-3.5 h-3.5 text-[#6B7280]" aria-hidden="true" />
            )}
            <span>{isExportingZip ? "Mengemas..." : "Set Ini (.ZIP)"}</span>
          </button>
        )}

        <button
          type="button"
          onClick={hasMultipleBatch ? onDownloadAllBatch : onDownloadZip}
          disabled={
            hasMultipleBatch
              ? isExportingAllBatch || isExportingZip
              : populatedCount === 0 || isExportingZip
          }
          className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 text-xs font-bold text-[#111827] bg-[#FFA000] rounded-lg hover:bg-[#E68F00] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000]"
        >
          {isExportingAllBatch || isExportingZip ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Archive className="w-3.5 h-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">
            {isExportingAllBatch || isExportingZip ? "Mengemas..." : "Download ZIP"}
          </span>
          <span className="sm:hidden">ZIP</span>
        </button>
      </div>
    </header>
  );
}

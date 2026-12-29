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
}: TopHeaderProps) {
  const hasMultipleBatch = batchCount > 1;

  return (
    <header className="h-14 shrink-0 bg-[#FFFFFF] border-b border-[#EAECEF] px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4">
      {/* Left: Official 1SOUVENIR Logo & active product code */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={OFFICIAL_COLOR_LOGO_URL}
            alt="1SOUVENIR Better Engagement"
            referrerPolicy="no-referrer"
            className="h-6 sm:h-7 w-auto object-contain shrink-0"
          />
          <span className="hidden md:inline text-xs font-semibold tracking-tight text-[#6B7280] whitespace-nowrap">
            AI Studio
          </span>
        </div>

        <span className="text-[#E5E7EB] select-none hidden sm:inline" aria-hidden="true">
          /
        </span>

        <span
          data-testid="active-product-code"
          className="font-mono text-[11px] sm:text-xs font-semibold tracking-wide text-[#B45309] bg-[#FFF7E6] border border-[#FDE68A] rounded-md px-2 py-0.5 whitespace-nowrap shrink-0 tabular-nums"
          title="Kode Produk Aktif"
        >
          {productCode}
        </span>
      </div>

      {/* Right: Studio Actions */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onNewProduct}
          className="studio-btn-secondary inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000]"
        >
          <Plus className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden md:inline">Produk Baru</span>
          <span className="md:hidden">Baru</span>
        </button>

        <button
          type="button"
          onClick={onOpenAssetsModal}
          className="studio-btn-secondary inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000]"
        >
          <FolderCog className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
          <span className="hidden lg:inline">Kelola Kode &amp; Aset</span>
          <span className="lg:hidden">Aset</span>
        </button>

        {hasMultipleBatch && (
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={populatedCount === 0 || isExportingZip || isExportingAllBatch}
            className="studio-btn-secondary hidden sm:inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000]"
          >
            {isExportingZip ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Archive className="w-3.5 h-3.5 opacity-80" strokeWidth={1.75} aria-hidden="true" />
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
          className="studio-btn-primary inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000]"
        >
          {isExportingAllBatch || isExportingZip ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Archive className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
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

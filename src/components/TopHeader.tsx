import { useEffect, useRef, useState } from "react";
import {
  Archive,
  Check,
  ChevronDown,
  FolderCog,
  LayoutGrid,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  Plus,
} from "lucide-react";
import { COMPANIES, type CompanyId, type CompanyProfile } from "../utils/companies";

interface TopHeaderProps {
  activeCompany: CompanyProfile;
  onSelectCompany: (id: CompanyId) => void;
  onGoHome: () => void;
  productCode: string;
  populatedCount: number;
  batchCount: number;
  isExportingZip: boolean;
  isExportingAllBatch: boolean;
  isRightSidebarOpen: boolean;
  onToggleRightSidebar: () => void;
  onNewProduct: () => void;
  onOpenAssetsModal: () => void;
  onDownloadZip: () => void;
  onDownloadAllBatch: () => void;
}

export function TopHeader({
  activeCompany,
  onSelectCompany,
  onGoHome,
  productCode,
  populatedCount,
  batchCount,
  isExportingZip,
  isExportingAllBatch,
  isRightSidebarOpen,
  onToggleRightSidebar,
  onNewProduct,
  onOpenAssetsModal,
  onDownloadZip,
  onDownloadAllBatch,
}: TopHeaderProps) {
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement | null>(null);

  const isCompanyActive = activeCompany.status === "active";
  const hasMultipleBatch = batchCount > 1;

  useEffect(() => {
    if (!isSwitcherOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setIsSwitcherOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsSwitcherOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isSwitcherOpen]);

  return (
    <header className="h-14 shrink-0 bg-[#FFFFFF] border-b border-[#EAECEF] px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4 relative z-30">
      {/* Left: Company Picker button + Multi-Company Brand Switcher & active product code */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onGoHome}
          title="Pilih Perusahaan"
          aria-label="Pilih Perusahaan"
          className="studio-btn-secondary inline-flex items-center justify-center w-8 h-8 rounded-lg cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#FFA000]"
        >
          <LayoutGrid className="w-3.5 h-3.5 text-[#4B5563]" strokeWidth={1.75} aria-hidden="true" />
        </button>

        <span className="w-px h-4 bg-[#EAECEF] shrink-0" aria-hidden="true" />

        <div ref={switcherRef} className="relative">
          <button
            type="button"
            onClick={() => setIsSwitcherOpen((v) => !v)}
            aria-expanded={isSwitcherOpen}
            aria-haspopup="menu"
            aria-label={`Pilih perusahaan studio (aktif: ${activeCompany.name})`}
            className="flex items-center gap-1.5 h-9 px-2 rounded-lg hover:bg-[#F3F4F6] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA000]"
          >
            <span
              className={`inline-flex items-center justify-center rounded-md shrink-0 ${
                activeCompany.logoSurface === "dark"
                  ? "bg-[#14171F] px-2 py-1 h-7"
                  : "h-7"
              }`}
            >
              <img
                src={activeCompany.logoUrl}
                alt={activeCompany.name}
                referrerPolicy="no-referrer"
                className="h-5 sm:h-6 w-auto max-w-[130px] object-contain"
              />
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-[#6B7280] shrink-0 transition-transform ${
                isSwitcherOpen ? "rotate-180" : ""
              }`}
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>

          {isSwitcherOpen && (
            <div
              role="menu"
              aria-label="Daftar 4 Perusahaan Studio"
              className="absolute left-0 top-full mt-1.5 w-[272px] bg-[#FFFFFF] border border-[#E5E7EB] rounded-xl shadow-[0_8px_24px_-6px_rgba(17,24,39,0.14)] p-1.5 flex flex-col gap-1 z-50"
            >
              <div className="px-2.5 py-1.5 flex items-center justify-between">
                <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#6B7280]">
                  Pilih Perusahaan
                </span>
                <span className="font-mono text-[10px] text-[#9CA3AF] tabular-nums">
                  4 Brand
                </span>
              </div>
              {COMPANIES.map((company) => {
                const selected = company.id === activeCompany.id;
                return (
                  <button
                    key={company.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onSelectCompany(company.id);
                      setIsSwitcherOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 p-2 rounded-lg text-left transition-colors cursor-pointer ${
                      selected
                        ? "bg-[#FFFBF2] border border-[#FFA000]/60"
                        : "border border-transparent hover:bg-[#F9FAFB]"
                    }`}
                  >
                    <div
                      className={`w-[136px] h-9 rounded-md px-2.5 py-1 flex items-center justify-center shrink-0 ${
                        company.logoSurface === "dark"
                          ? "bg-[#14171F]"
                          : "bg-[#FFFFFF] border border-[#EAECEF]"
                      }`}
                    >
                      <img
                        src={company.logoUrl}
                        alt={company.name}
                        referrerPolicy="no-referrer"
                        className="max-h-7 max-w-full object-contain"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {company.status === "active" ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309]">
                          {selected && <Check className="w-3 h-3" strokeWidth={2} aria-hidden="true" />}
                          Aktif
                        </span>
                      ) : (
                        <span className="font-mono text-[10px] font-medium text-[#9CA3AF] whitespace-nowrap">
                          Coming Soon
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <span className="hidden md:inline text-xs font-semibold tracking-tight text-[#6B7280] whitespace-nowrap">
          Studio
        </span>

        <span className="text-[#E5E7EB] select-none hidden sm:inline" aria-hidden="true">
          /
        </span>

        {isCompanyActive ? (
          <span
            data-testid="active-product-code"
            className="font-mono text-[11px] sm:text-xs font-semibold tracking-wide text-[#B45309] bg-[#FFF7E6] border border-[#FDE68A] rounded-md px-2 py-0.5 whitespace-nowrap shrink-0 tabular-nums"
            title="Kode Produk Aktif"
          >
            {productCode}
          </span>
        ) : (
          <span className="font-mono text-[11px] font-medium text-[#6B7280] whitespace-nowrap shrink-0">
            Coming Soon
          </span>
        )}
      </div>

      {/* Right: Studio Actions + Right Sidebar Collapse Toggle */}
      <div className="flex items-center gap-2 shrink-0">
        {isCompanyActive && (
          <>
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

            <span className="hidden lg:inline-block w-px h-5 bg-[#EAECEF] mx-0.5" aria-hidden="true" />

            <button
              type="button"
              onClick={onToggleRightSidebar}
              aria-expanded={isRightSidebarOpen}
              aria-label={
                isRightSidebarOpen
                  ? "Sembunyikan sidebar kanan"
                  : "Tampilkan sidebar kanan"
              }
              title={
                isRightSidebarOpen
                  ? "Sembunyikan sidebar kanan"
                  : "Tampilkan sidebar kanan"
              }
              className="studio-btn-secondary hidden lg:inline-flex items-center justify-center w-9 h-9 rounded-lg cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000]"
            >
              {isRightSidebarOpen ? (
                <PanelRightClose className="w-4 h-4 text-[#4B5563]" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <PanelRightOpen className="w-4 h-4 text-[#111827]" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </>
        )}
      </div>
    </header>
  );
}

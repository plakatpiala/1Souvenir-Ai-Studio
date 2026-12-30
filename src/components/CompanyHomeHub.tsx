import { useMemo } from "react";
import { ArrowRight, Clock, ImagePlus } from "lucide-react";
import {
  COMPANIES,
  type ActiveCompanyId,
  type CompanyId,
  type CompanyProfile,
} from "../utils/companies";

interface CompanyHomeHubProps {
  activeProductCodes: Record<ActiveCompanyId, string>;
  populatedCounts: Record<ActiveCompanyId, number>;
  onEnterCompany: (id: CompanyId) => void;
  onQuickOpenAssets?: (id?: ActiveCompanyId) => void;
}

export function CompanyHomeHub({
  activeProductCodes,
  populatedCounts,
  onEnterCompany,
}: CompanyHomeHubProps) {
  const activeCount = useMemo(
    () => COMPANIES.filter((c) => c.status === "active").length,
    []
  );
  const comingSoonCount = COMPANIES.length - activeCount;

  return (
    <main className="min-h-screen bg-[#F5F6F8] text-[#111827] flex items-center justify-center px-5 sm:px-8 py-10">
      <div className="w-full max-w-[1040px] flex flex-col gap-6">
        {/* Clean Direct Company Picker Header (no homepage hero/rail/search clutter) */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-[-0.02em] text-[#111827] leading-tight">
              Pilih Perusahaan
            </h1>
            <p className="mt-1 text-sm text-[#6B7280]">
              Pilih brand untuk langsung masuk ke ruang kerja katalog sesuai tata letak kanvas masing-masing.
            </p>
          </div>
          <span className="font-mono text-[11px] font-medium text-[#6B7280] tabular-nums whitespace-nowrap shrink-0">
            {activeCount} aktif · {comingSoonCount} coming soon
          </span>
        </header>

        {/* 4-Company Selection Grid */}
        <div
          aria-label="Daftar Pilihan Perusahaan"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          {COMPANIES.map((company) => {
            const brandCode =
              company.id === "1souvenir" || company.id === "souvenirminiatur"
                ? activeProductCodes[company.id]
                : "";
            const brandPopulated =
              company.id === "1souvenir" || company.id === "souvenirminiatur"
                ? populatedCounts[company.id]
                : 0;
            return (
              <CompanyCard
                key={company.id}
                company={company}
                activeProductCode={brandCode}
                populatedCount={brandPopulated}
                onSelect={() => onEnterCompany(company.id)}
              />
            );
          })}
        </div>
      </div>
    </main>
  );
}

interface CompanyCardProps {
  company: CompanyProfile;
  activeProductCode: string;
  populatedCount: number;
  onSelect: () => void;
}

function CompanyCard({
  company,
  activeProductCode,
  populatedCount,
  onSelect,
}: CompanyCardProps) {
  const isActive = company.status === "active";

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={
        isActive
          ? `Masuk ke Studio ${company.name} (Aktif)`
          : `Lihat pratinjau ${company.name} (Coming Soon)`
      }
      className="group rounded-2xl border border-transparent bg-[#FFFFFF] p-3.5 flex flex-col gap-3.5 text-left shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition-all duration-150 cursor-pointer hover:border-[#D1D5DB] hover:shadow-[0_8px_20px_-12px_rgba(17,24,39,0.14)] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111827]"
    >
      {/* Visual Brand Logo Frame */}
      <div
        className={`w-full h-36 rounded-xl px-5 py-4 flex items-center justify-center overflow-hidden ${
          company.logoSurface === "dark" ? "bg-[#14171F]" : "bg-[#F7F8FA]"
        }`}
      >
        <img
          src={company.logoUrl}
          alt={`Logo ${company.name}`}
          referrerPolicy="no-referrer"
          className={`max-h-16 max-w-[200px] w-auto object-contain transition-transform duration-200 group-hover:scale-[1.03] ${
            isActive ? "opacity-100" : "opacity-90 group-hover:opacity-100"
          }`}
        />
      </div>

      {/* Card Title & Quiet Metadata */}
      <div className="flex flex-col gap-1 px-0.5 flex-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-bold text-[#111827] truncate">
            {company.name}
          </span>
          {isActive ? (
            <span className="font-mono text-[10.5px] font-semibold text-[#B45309] whitespace-nowrap shrink-0">
              Aktif · {company.canvas.aspectLabel}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-[#9CA3AF] whitespace-nowrap shrink-0">
              <Clock className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
              Coming Soon
            </span>
          )}
        </div>

        <p className="text-xs text-[#6B7280] leading-relaxed line-clamp-2">
          {isActive
            ? company.description
            : "Tata letak kanvas dan posisi logo khusus sedang disiapkan."}
        </p>
      </div>

      {/* Bottom Action Footer */}
      <div className="pt-2.5 border-t border-[#F3F4F6] flex items-center justify-between gap-2 px-0.5">
        {isActive ? (
          <>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#6B7280] tabular-nums">
              <ImagePlus className="w-3.5 h-3.5 text-[#9CA3AF]" strokeWidth={1.75} aria-hidden="true" />
              {populatedCount > 0 ? `${populatedCount}/3 foto · ${activeProductCode}` : activeProductCode}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#B45309] group-hover:text-[#92400E] whitespace-nowrap">
              Buka Studio
              <ArrowRight
                className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </span>
          </>
        ) : (
          <>
            <span className="font-mono text-[10.5px] text-[#9CA3AF] truncate">
              {company.tagline}
            </span>
            <span className="text-[11px] font-medium text-[#6B7280] group-hover:text-[#111827] whitespace-nowrap">
              Pratinjau
            </span>
          </>
        )}
      </div>
    </button>
  );
}

import { ArrowLeft, Clock, LayoutGrid } from "lucide-react";
import type { CompanyProfile } from "../utils/companies";

interface ComingSoonStageProps {
  company: CompanyProfile;
  onGoHome: () => void;
  onBackToActive: () => void;
}

export function ComingSoonStage({
  company,
  onGoHome,
  onBackToActive,
}: ComingSoonStageProps) {
  return (
    <main className="studio-dot-grid flex-1 min-w-0 flex flex-col items-center justify-center p-6 overflow-y-auto">
      <div
        data-testid={`coming-soon-stage-${company.id}`}
        className="studio-artboard-frame w-full max-w-[460px] rounded-2xl bg-[#FFFFFF] p-7 sm:p-8 flex flex-col items-center text-center gap-5"
      >
        {/* Brand Logo Presentation Frame */}
        <div
          className={`w-full h-28 rounded-xl px-6 py-4 flex items-center justify-center overflow-hidden ${
            company.logoSurface === "dark"
              ? "bg-[#14171F] border border-[#1F2430]"
              : "bg-[#FAFAFB] border border-[#EAECEF]"
          }`}
        >
          <img
            src={company.logoUrl}
            alt={`Logo ${company.name}`}
            referrerPolicy="no-referrer"
            className="max-h-16 max-w-[260px] w-auto object-contain"
          />
        </div>

        {/* Status & Copy */}
        <div className="flex flex-col items-center gap-2">
          <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B7280]">
            <Clock className="w-3.5 h-3.5 text-[#9CA3AF]" strokeWidth={1.75} aria-hidden="true" />
            <span>Coming Soon</span>
            <span aria-hidden="true">·</span>
            <span>Layout Khusus</span>
          </div>

          <h2 className="text-lg font-bold tracking-tight text-[#111827]">
            Studio Katalog {company.name}
          </h2>

          <p className="text-xs sm:text-[13px] text-[#4B5563] leading-relaxed max-w-sm">
            {company.description}
          </p>
        </div>

        {/* Clean Unboxed Roadmap Metadata */}
        <div className="w-full pt-4 border-t border-[#F3F4F6] flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-mono text-[11px] text-[#6B7280]">
          <span>Tata Letak Khusus</span>
          <span aria-hidden="true">·</span>
          <span>Logo &amp; Watermark</span>
          <span aria-hidden="true">·</span>
          <span>Kode Produk</span>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onGoHome}
            className="studio-btn-secondary h-9 px-3.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000]"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
            <span>Pilih Perusahaan</span>
          </button>

          <button
            type="button"
            onClick={onBackToActive}
            className="studio-btn-primary h-9 px-4 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000]"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Buka Studio 1SOUVENIR</span>
          </button>
        </div>
      </div>
    </main>
  );
}

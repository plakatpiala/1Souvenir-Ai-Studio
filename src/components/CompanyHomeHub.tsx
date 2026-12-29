import { useMemo, useState } from "react";
import {
  ArrowRight,
  Clock,
  FolderCog,
  Home,
  ImagePlus,
  Layers,
  Search,
  Upload,
} from "lucide-react";
import { COMPANIES, type CompanyId, type CompanyProfile } from "../utils/companies";

interface CompanyHomeHubProps {
  activeProductCode: string;
  populatedCount: number;
  onEnterCompany: (id: CompanyId) => void;
  onQuickOpenAssets: () => void;
}

export function CompanyHomeHub({
  activeProductCode,
  populatedCount,
  onEnterCompany,
  onQuickOpenAssets,
}: CompanyHomeHubProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return COMPANIES;
    return COMPANIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.tagline.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        (c.status === "active" && "aktif".includes(q)) ||
        (c.status === "coming_soon" && "coming soon".includes(q))
    );
  }, [searchQuery]);

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111827] flex">
      {/* Slim Canva-inspired Left Workspace Rail (Desktop) */}
      <aside
        aria-label="Navigasi Utama Studio"
        className="hidden md:flex w-[72px] shrink-0 border-r border-[#EAECEF] bg-[#FAFAFB] flex-col items-center py-4 gap-2"
      >
        <button
          type="button"
          onClick={() => setSearchQuery("")}
          aria-current="page"
          className="w-12 py-2 rounded-xl bg-[#FFF7E6] text-[#B45309] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA000]"
        >
          <Home className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-[10px] font-semibold leading-none">Beranda</span>
        </button>

        <button
          type="button"
          onClick={() => onEnterCompany("1souvenir")}
          className="w-12 py-2 rounded-xl text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA000]"
        >
          <Layers className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-none">Studio</span>
        </button>

        <button
          type="button"
          onClick={onQuickOpenAssets}
          className="w-12 py-2 rounded-xl text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#111827] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA000]"
        >
          <FolderCog className="w-[18px] h-[18px]" strokeWidth={1.75} aria-hidden="true" />
          <span className="text-[10px] font-medium leading-none">Aset</span>
        </button>
      </aside>

      {/* Main Portal Content */}
      <main className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-8 py-5 sm:py-6">
        <div className="max-w-[1200px] mx-auto flex flex-col gap-7">
          {/* Luminous Canva-style Hero Banner */}
          <section className="relative overflow-hidden rounded-3xl border border-[#EAECEF] bg-gradient-to-br from-[#FFF6E5] via-[#FFFDF9] to-[#F4F6FA] px-6 sm:px-10 py-9 sm:py-11 flex flex-col items-center text-center">
            <div className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#92400E] mb-2.5">
              Catalog Photo Studio · 4 Perusahaan
            </div>

            <h1 className="text-2xl sm:text-[34px] font-bold tracking-[-0.025em] text-[#111827] leading-[1.15] text-balance max-w-xl">
              Mau olah katalog perusahaan mana hari ini?
            </h1>

            <p className="mt-2.5 text-sm sm:text-[15px] text-[#4B5563] leading-relaxed max-w-lg">
              Pilih ruang kerja perusahaan sesuai identitas brand dan tata letak kanvas katalog masing-masing.
            </p>

            {/* Centered Search Bar (Canva-style, live filters companies) */}
            <div className="mt-6 w-full max-w-md relative">
              <Search
                className="w-4 h-4 text-[#9CA3AF] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari perusahaan (1SOUVENIR, TROPPION, PLAKATZONE...)"
                aria-label="Cari perusahaan studio"
                className="w-full h-11 pl-11 pr-4 text-sm text-[#111827] placeholder:text-[#9CA3AF] bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl shadow-[0_2px_10px_rgba(17,24,39,0.05)] focus:outline-none focus:border-[#FFA000] transition-colors"
              />
            </div>
          </section>

          {/* 4-Company Workspace Picker Grid */}
          <section className="flex flex-col gap-3.5" aria-labelledby="pilih-perusahaan-heading">
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <h2
                  id="pilih-perusahaan-heading"
                  className="text-base font-bold tracking-tight text-[#111827]"
                >
                  Pilih Ruang Kerja Perusahaan
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Setiap perusahaan memiliki tata letak logo, watermark, dan penomoran katalog tersendiri.
                </p>
              </div>
              <span className="font-mono text-[11px] font-medium text-[#6B7280] tabular-nums whitespace-nowrap shrink-0">
                1 aktif · 3 coming soon
              </span>
            </div>

            {filteredCompanies.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D1D5DB] bg-[#FAFAFB] py-10 px-4 text-center">
                <p className="text-sm font-medium text-[#374151]">
                  Perusahaan &ldquo;{searchQuery}&rdquo; tidak ditemukan.
                </p>
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="mt-2 text-xs font-semibold text-[#B45309] hover:underline cursor-pointer"
                >
                  Tampilkan semua perusahaan
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredCompanies.map((company) => (
                  <CompanyCard
                    key={company.id}
                    company={company}
                    activeProductCode={activeProductCode}
                    populatedCount={populatedCount}
                    onSelect={() => onEnterCompany(company.id)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Compact Quick-Start Strip for Active 1SOUVENIR Workspace */}
          <section className="pt-2 border-t border-[#F3F4F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7280]">
              <span className="font-semibold text-[#111827]">Akses Cepat 1SOUVENIR</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#B45309] font-semibold">
                {activeProductCode}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">1000 × 1250 px · 4:5</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onEnterCompany("1souvenir")}
                className="studio-btn-secondary h-8.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
                <span>Mulai Edit Foto</span>
              </button>
              <button
                type="button"
                onClick={onQuickOpenAssets}
                className="studio-btn-secondary h-8.5 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FolderCog className="w-3.5 h-3.5 text-[#6B7280]" strokeWidth={1.75} aria-hidden="true" />
                <span>Kelola Kode &amp; Aset</span>
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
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
      className={`group rounded-2xl border p-3.5 flex flex-col gap-3.5 text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000] ${
        isActive
          ? "border-[#FFA000]/70 bg-[#FFFFFF] shadow-[0_1px_3px_rgba(17,24,39,0.05),0_8px_20px_-10px_rgba(255,160,0,0.22)] hover:border-[#FFA000] hover:-translate-y-0.5"
          : "border-[#E5E7EB] bg-[#FFFFFF] hover:border-[#D1D5DB] hover:bg-[#FAFAFB] hover:-translate-y-0.5"
      }`}
    >
      {/* Visual Logo Showcase Preview (Canva card thumbnail style) */}
      <div
        className={`w-full h-36 rounded-xl px-5 py-4 flex items-center justify-center overflow-hidden transition-transform ${
          company.logoSurface === "dark"
            ? "bg-[#14171F] border border-[#1F2430]"
            : isActive
            ? "bg-gradient-to-b from-[#FFFBF2] to-[#F9FAFB] border border-[#F3E8D2]"
            : "bg-[#F8F9FB] border border-[#EAECEF]"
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
              Aktif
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
            ? "Template 4:5 siap pakai dengan 20 kategori & ekspor ZIP."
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

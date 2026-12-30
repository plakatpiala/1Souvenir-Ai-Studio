import { PanelRightClose, Plus, RotateCcw } from "lucide-react";
import type {
  CategoryConfig,
  ExportFormat,
  PhotoSlot,
  ProductMeta,
  SlotAdjustments,
} from "../types/studio";
import type { CompanyId } from "../utils/companies";
import { buildExportFilename } from "../utils/studioLogic";

interface RightInspectorPanelProps {
  companyId?: CompanyId;
  activeSlot: PhotoSlot;
  meta: ProductMeta;
  categories: CategoryConfig[];
  exportFormat: ExportFormat;
  onCollapse?: () => void;
  onChangeMeta: (patch: Partial<ProductMeta>) => void;
  onIncrementSequence: () => void;
  onChangeCategory: (code: string) => void;
  onChangeAdjustment: <K extends keyof SlotAdjustments>(
    key: K,
    value: SlotAdjustments[K]
  ) => void;
  onResetAdjustments: () => void;
  onChangeExportFormat: (format: ExportFormat) => void;
}

interface SliderRowProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  centered?: boolean;
  formatValue?: (val: number) => string;
  disabled?: boolean;
  onChange: (val: number) => void;
}

function SliderRow({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  centered = false,
  formatValue,
  disabled = false,
  onChange,
}: SliderRowProps) {
  const display = formatValue ? formatValue(value) : `${value}${unit}`;
  const span = Math.max(0.0001, max - min);
  const pct = Math.min(100, Math.max(0, ((value - min) / span) * 100));

  // For bipolar controls (Rotation, Offset X/Y), fill originates from center (50%)
  const fillX = centered ? Math.min(50, pct) : 0;
  const fillWidth = centered ? Math.abs(pct - 50) : pct;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-xs">
        <label
          htmlFor={id}
          className={`font-medium ${disabled ? "text-[#9CA3AF]" : "text-[#374151]"}`}
        >
          {label}
        </label>
        <span
          className={`font-mono text-[11px] font-medium tabular-nums ${
            disabled ? "text-[#9CA3AF]" : "text-[#111827]"
          }`}
        >
          {display}
        </span>
      </div>

      <div className="relative h-5 flex items-center">
        {/* Precision 4px SVG track with filled segment */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 4"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 w-full h-1 rounded-full overflow-hidden"
        >
          <rect x="0" y="0" width="100" height="4" rx="2" fill="#E5E7EB" />
          {fillWidth > 0 && (
            <rect
              x={fillX}
              y="0"
              width={fillWidth}
              height="4"
              rx="2"
              fill={disabled ? "#D1D5DB" : "#111827"}
            />
          )}
        </svg>

        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          className="studio-slider relative z-10 w-full"
        />
      </div>
    </div>
  );
}

interface ToggleRowProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}

function ToggleRow({ id, label, checked, onChange }: ToggleRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 pt-1">
      <label htmlFor={id} className="text-xs font-medium text-[#374151] cursor-pointer">
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`w-8 h-[18px] rounded-full p-0.5 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFA000] ${
          checked ? "bg-[#FFA000]" : "bg-[#D1D5DB]"
        }`}
      >
        <span
          className={`block w-3.5 h-3.5 rounded-full bg-[#FFFFFF] shadow-xs transition-transform ${
            checked ? "translate-x-3.5" : "translate-x-0"
          }`}
        />
      </button>
    </div>
  );
}

export function RightInspectorPanel({
  companyId = "1souvenir",
  activeSlot,
  meta,
  categories,
  exportFormat,
  onCollapse,
  onChangeMeta,
  onIncrementSequence,
  onChangeCategory,
  onChangeAdjustment,
  onResetAdjustments,
  onChangeExportFormat,
}: RightInspectorPanelProps) {
  const adj = activeSlot.adjustments;
  const isMainSlot = activeSlot.index === 0;
  const seoPlaceholder =
    companyId === "souvenirminiatur"
      ? "miniatur-pipa-gas-pgn"
      : "plakat-kayu-instansi";
  const previewFilename = buildExportFilename(
    meta.categoryCode,
    meta.sequenceNumber,
    meta.seoSlug,
    activeSlot.index,
    exportFormat
  );

  return (
    <aside
      aria-label="Inspector dan Penyesuaian Foto"
      className="w-full lg:w-[320px] shrink-0 bg-[#FFFFFF] border-t lg:border-t-0 lg:border-l border-[#EAECEF] h-full overflow-y-auto"
    >
      <div className="divide-y divide-[#F3F4F6]">
        {/* SECTION 1: INFO PRODUK */}
        <section className="p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B7280]">
              Info Produk
            </h2>
            {onCollapse && (
              <button
                type="button"
                onClick={onCollapse}
                title="Sembunyikan panel kanan"
                aria-label="Sembunyikan panel kanan"
                className="hidden lg:inline-flex items-center justify-center w-6 h-6 rounded-md text-[#9CA3AF] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
              >
                <PanelRightClose className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Kategori & Nomor Urut */}
          <div className="grid grid-cols-12 gap-x-2 gap-y-1.5">
            <div className="col-span-7 flex flex-col gap-1">
              <label
                htmlFor="product-category"
                className="text-[11px] font-medium text-[#374151]"
              >
                Kategori
              </label>
              <select
                id="product-category"
                value={meta.categoryCode}
                onChange={(e) => onChangeCategory(e.target.value)}
                className="h-8.5 px-2.5 text-xs font-medium text-[#111827] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg shadow-2xs focus:outline-none focus:border-[#FFA000] transition-colors"
              >
                {categories.map((cat) => (
                  <option key={cat.code} value={cat.code}>
                    {cat.code} — {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-span-5 flex flex-col gap-1">
              <label
                htmlFor="product-sequence"
                className="text-[11px] font-medium text-[#374151]"
              >
                Nomor Urut
              </label>
              <div className="flex items-center">
                <input
                  id="product-sequence"
                  type="number"
                  min={1}
                  value={meta.sequenceNumber}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    onChangeMeta({
                      sequenceNumber: Number.isFinite(parsed) && parsed > 0 ? parsed : 1,
                    });
                  }}
                  className="w-full h-8.5 px-2 font-mono text-xs font-semibold text-[#111827] bg-[#FFFFFF] border border-[#E5E7EB] rounded-l-lg tabular-nums focus:outline-none focus:border-[#FFA000]"
                />
                <button
                  type="button"
                  onClick={onIncrementSequence}
                  title="Naikkan nomor urut +1"
                  aria-label="Naikkan nomor urut +1"
                  className="h-8.5 px-2 bg-[#F9FAFB] border border-l-0 border-[#E5E7EB] rounded-r-lg text-xs font-mono font-semibold text-[#374151] hover:bg-[#F3F4F6] hover:text-[#111827] transition-colors cursor-pointer shrink-0 flex items-center tabular-nums"
                >
                  <Plus className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />1
                </button>
              </div>
            </div>

            {/* Subtle 1-line AI Detection Indicator */}
            {meta.detectedPlaqueType && (
              <p
                data-testid="inspector-detected-plaque"
                className="col-span-12 text-[11px] text-[#6B7280] bg-[#F9FAFB] border border-[#F3F4F6] rounded-md px-2 py-1 truncate"
                title={`Terdeteksi: ${meta.detectedPlaqueType}`}
              >
                Terdeteksi: <span className="font-medium text-[#374151]">{meta.detectedPlaqueType}</span>
              </p>
            )}
          </div>

          {/* Nama File / SEO Slug */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="product-seo-slug"
              className="text-[11px] font-medium text-[#374151]"
            >
              SEO Slug
            </label>
            <input
              id="product-seo-slug"
              type="text"
              value={meta.seoSlug}
              placeholder={seoPlaceholder}
              onChange={(e) => onChangeMeta({ seoSlug: e.target.value })}
              className="h-8.5 px-2.5 font-mono text-xs text-[#111827] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#FFA000] transition-colors"
            />
            <p
              data-testid="export-filename-preview"
              className="font-mono text-[10px] text-[#6B7280] truncate tabular-nums"
              title={previewFilename}
            >
              {previewFilename}
            </p>
          </div>

          {/* Format Export Segmented Control */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-medium text-[#374151]">
              Format Export
            </span>
            <div className="grid grid-cols-3 gap-0.5 p-[3px] bg-[#F3F4F6] rounded-lg">
              {(
                [
                  { id: "webp", label: "WEBP" },
                  { id: "jpg", label: "JPG" },
                  { id: "png", label: "PNG" },
                ] as Array<{ id: ExportFormat; label: string }>
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => onChangeExportFormat(fmt.id)}
                  className={`h-7 text-[11px] font-semibold rounded-md transition-all cursor-pointer whitespace-nowrap ${
                    exportFormat === fmt.id
                      ? "bg-[#FFFFFF] text-[#111827] shadow-xs"
                      : "text-[#6B7280] hover:text-[#111827]"
                  }`}
                >
                  {fmt.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 2: PENGATURAN FOTO AKTIF */}
        <section className="p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 pb-0.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6B7280] whitespace-nowrap">
                Pengaturan Foto
              </h2>
              <span className="text-[11px] text-[#D1D5DB]" aria-hidden="true">
                ·
              </span>
              <span className="text-[11px] font-medium text-[#374151] truncate">
                {isMainSlot ? "Utama" : `Galeri ${activeSlot.index + 1}`}
              </span>
            </div>
            <button
              type="button"
              onClick={onResetAdjustments}
              disabled={!activeSlot.imageUrl}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B7280] hover:text-[#111827] disabled:text-[#9CA3AF] disabled:hover:text-[#9CA3AF] disabled:cursor-not-allowed cursor-pointer shrink-0 transition-colors"
            >
              <RotateCcw className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
              Reset
            </button>
          </div>

          <SliderRow
            id="adj-rotation"
            label="Rotasi"
            value={adj.rotation}
            min={-25}
            max={25}
            step={0.5}
            centered
            formatValue={(v) => `${v > 0 ? "+" : ""}${v.toFixed(1)}°`}
            disabled={!activeSlot.imageUrl}
            onChange={(v) => onChangeAdjustment("rotation", v)}
          />

          <SliderRow
            id="adj-scale"
            label="Zoom"
            value={Math.round(adj.scale * 100)}
            min={50}
            max={180}
            step={1}
            unit="%"
            disabled={!activeSlot.imageUrl}
            onChange={(v) => onChangeAdjustment("scale", Number((v / 100).toFixed(2)))}
          />

          <div className="grid grid-cols-2 gap-3">
            <SliderRow
              id="adj-offset-x"
              label="Posisi X"
              value={adj.offsetX}
              min={-250}
              max={250}
              step={2}
              centered
              formatValue={(v) => `${v > 0 ? "+" : ""}${v}`}
              disabled={!activeSlot.imageUrl}
              onChange={(v) => onChangeAdjustment("offsetX", v)}
            />
            <SliderRow
              id="adj-offset-y"
              label="Posisi Y"
              value={adj.offsetY}
              min={-250}
              max={250}
              step={2}
              centered
              formatValue={(v) => `${v > 0 ? "+" : ""}${v}`}
              disabled={!activeSlot.imageUrl}
              onChange={(v) => onChangeAdjustment("offsetY", v)}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <SliderRow
              id="adj-brightness"
              label="Brightness"
              value={adj.brightness}
              min={70}
              max={140}
              step={1}
              unit="%"
              disabled={!activeSlot.imageUrl}
              onChange={(v) => onChangeAdjustment("brightness", v)}
            />
            <SliderRow
              id="adj-contrast"
              label="Contrast"
              value={adj.contrast}
              min={70}
              max={140}
              step={1}
              unit="%"
              disabled={!activeSlot.imageUrl}
              onChange={(v) => onChangeAdjustment("contrast", v)}
            />
          </div>

          <SliderRow
            id="adj-shadow"
            label="Bayangan Studio"
            value={adj.shadowIntensity}
            min={0}
            max={100}
            step={1}
            unit="%"
            disabled={!activeSlot.imageUrl}
            onChange={(v) => onChangeAdjustment("shadowIntensity", v)}
          />

          <div className="pt-1.5 mt-0.5 border-t border-[#F3F4F6]">
            <ToggleRow
              id="adj-autobrighten"
              label="Auto-Brighten"
              checked={adj.autoBrighten}
              onChange={(v) => onChangeAdjustment("autoBrighten", v)}
            />
          </div>
        </section>
      </div>
    </aside>
  );
}

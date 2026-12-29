import { Plus, RotateCcw } from "lucide-react";
import type {
  CategoryConfig,
  ExportFormat,
  PhotoSlot,
  ProductMeta,
  SlotAdjustments,
  TemplateConfig,
} from "../types/studio";
import { buildExportFilename } from "../utils/studioLogic";

interface RightInspectorPanelProps {
  activeSlot: PhotoSlot;
  meta: ProductMeta;
  categories: CategoryConfig[];
  template: TemplateConfig;
  exportFormat: ExportFormat;
  onChangeMeta: (patch: Partial<ProductMeta>) => void;
  onIncrementSequence: () => void;
  onChangeCategory: (code: string) => void;
  onChangeAdjustment: <K extends keyof SlotAdjustments>(
    key: K,
    value: SlotAdjustments[K]
  ) => void;
  onResetAdjustments: () => void;
  onChangeTemplate: (patch: Partial<TemplateConfig>) => void;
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
  formatValue,
  disabled = false,
  onChange,
}: SliderRowProps) {
  const display = formatValue ? formatValue(value) : `${value}${unit}`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs">
        <label htmlFor={id} className="font-medium text-[#374151]">
          {label}
        </label>
        <span className="font-mono text-[11px] font-medium text-[#111827] tabular-nums">
          {display}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider w-full disabled:opacity-40"
      />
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
    <div className="flex items-center justify-between gap-3 py-1">
      <label htmlFor={id} className="text-xs font-medium text-[#374151] cursor-pointer">
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`w-8 h-[18px] rounded-full p-0.5 transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFA000] ${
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
  activeSlot,
  meta,
  categories,
  template,
  exportFormat,
  onChangeMeta,
  onIncrementSequence,
  onChangeCategory,
  onChangeAdjustment,
  onResetAdjustments,
  onChangeTemplate,
  onChangeExportFormat,
}: RightInspectorPanelProps) {
  const adj = activeSlot.adjustments;
  const isMainSlot = activeSlot.index === 0;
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
      className="w-full lg:w-[320px] shrink-0 bg-[#FFFFFF] border-t lg:border-t-0 lg:border-l border-[#E5E7EB] h-full overflow-y-auto"
    >
      <div className="divide-y divide-[#E5E7EB]">
        {/* SECTION 1: INFO PRODUK (BERLAKU UNTUK 3 FOTO) */}
        <section className="p-3.5 flex flex-col gap-2.5">
          <div>
            <h2 className="text-xs font-bold tracking-tight text-[#111827]">
              Info Produk
            </h2>
            <p className="text-[11px] text-[#6B7280] mt-0.5">
              Berlaku otomatis untuk seluruh 3 foto dalam set
            </p>
          </div>

          {/* Kategori & Nomor Urut */}
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-7 flex flex-col gap-1">
              <label
                htmlFor="product-category"
                className="text-[11px] font-semibold text-[#374151]"
              >
                Kategori
              </label>
              <select
                id="product-category"
                value={meta.categoryCode}
                onChange={(e) => onChangeCategory(e.target.value)}
                className="h-9 px-2.5 text-xs font-medium text-[#111827] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#FFA000] transition-colors"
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
                className="text-[11px] font-semibold text-[#374151]"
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
                  className="w-full h-9 px-2 font-mono text-xs font-semibold text-[#111827] bg-[#FFFFFF] border border-[#E5E7EB] rounded-l-lg tabular-nums focus:outline-none focus:border-[#FFA000]"
                />
                <button
                  type="button"
                  onClick={onIncrementSequence}
                  title="Naikkan nomor urut +1"
                  aria-label="Naikkan nomor urut +1"
                  className="h-9 px-2 bg-[#F9FAFB] border border-l-0 border-[#E5E7EB] rounded-r-lg text-xs font-mono font-bold text-[#111827] hover:bg-[#FEF3C7] hover:text-[#92400E] transition-colors cursor-pointer shrink-0 flex items-center"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />1
                </button>
              </div>
            </div>
          </div>

          {/* Nama File / SEO Slug */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor="product-seo-slug"
              className="text-[11px] font-semibold text-[#374151]"
            >
              Nama File / SEO Slug
            </label>
            <input
              id="product-seo-slug"
              type="text"
              value={meta.seoSlug}
              placeholder="plakat-kayu-lembaga-pendidikan-polri"
              onChange={(e) => onChangeMeta({ seoSlug: e.target.value })}
              className="h-9 px-2.5 font-mono text-xs text-[#111827] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#FFA000]"
            />
            <p
              data-testid="export-filename-preview"
              className="font-mono text-[10px] text-[#6B7280] truncate"
              title={previewFilename}
            >
              Output: {previewFilename}
            </p>
          </div>

          {/* Format Export */}
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-[#374151]">
              Format Export
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#F4F5F7] rounded-lg">
              {(
                [
                  { id: "webp", label: "WEBP 90%" },
                  { id: "jpg", label: "JPG" },
                  { id: "png", label: "PNG" },
                ] as Array<{ id: ExportFormat; label: string }>
              ).map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  onClick={() => onChangeExportFormat(fmt.id)}
                  className={`h-7 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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
        <section className="p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold tracking-tight text-[#111827]">
                Pengaturan Foto Aktif
              </h2>
              <p className="text-[11px] text-[#6B7280] mt-0.5">
                {isMainSlot
                  ? "Slot 1 — Foto Utama"
                  : `Slot ${activeSlot.index + 1} — Foto Galeri ${activeSlot.index + 1}`}
              </p>
            </div>
            <button
              type="button"
              onClick={onResetAdjustments}
              disabled={!activeSlot.imageUrl}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B7280] hover:text-[#111827] disabled:opacity-40 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset
            </button>
          </div>

          <SliderRow
            id="adj-rotation"
            label="Rotasi Pelurusan"
            value={adj.rotation}
            min={-25}
            max={25}
            step={0.5}
            formatValue={(v) => `${v > 0 ? "+" : ""}${v.toFixed(1)}°`}
            disabled={!activeSlot.imageUrl}
            onChange={(v) => onChangeAdjustment("rotation", v)}
          />

          <SliderRow
            id="adj-scale"
            label="Zoom / Skala"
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
            label="Intensitas Bayangan Studio"
            value={adj.shadowIntensity}
            min={0}
            max={100}
            step={1}
            unit="%"
            disabled={!activeSlot.imageUrl}
            onChange={(v) => onChangeAdjustment("shadowIntensity", v)}
          />

          <ToggleRow
            id="adj-autobrighten"
            label="Auto-Brighten Studio (Slot Ini)"
            checked={adj.autoBrighten}
            onChange={(v) => onChangeAdjustment("autoBrighten", v)}
          />
        </section>

        {/* SECTION 3: TEMPLATE & WATERMARK */}
        <section className="p-3.5 flex flex-col gap-2.5">
          <div>
            <h2 className="text-xs font-bold tracking-tight text-[#111827]">
              Template & Watermark
            </h2>
            <p className="text-[11px] text-[#6B7280] mt-0.5">
              Sinkron otomatis antara Foto Utama & Galeri
            </p>
          </div>

          <div className="flex flex-col gap-1">
            <ToggleRow
              id="tpl-code"
              label="Kode Produk (Foto Utama)"
              checked={template.showProductCode}
              onChange={(v) => onChangeTemplate({ showProductCode: v })}
            />
            <ToggleRow
              id="tpl-footer"
              label="Logo & WhatsApp Footer (Utama)"
              checked={template.showFooterLogo}
              onChange={(v) => onChangeTemplate({ showFooterLogo: v })}
            />
            <ToggleRow
              id="tpl-gallery-logo"
              label="Logo Kecil Kiri Atas (Galeri)"
              checked={template.showGalleryLogo}
              onChange={(v) => onChangeTemplate({ showGalleryLogo: v })}
            />
            <ToggleRow
              id="tpl-watermark"
              label="Watermark Tengah Monokrom"
              checked={template.showWatermark}
              onChange={(v) => onChangeTemplate({ showWatermark: v })}
            />
          </div>

          <div className="pt-1 flex flex-col gap-3">
            <SliderRow
              id="tpl-wm-opacity"
              label="Opacity Watermark"
              value={template.watermarkOpacity}
              min={0}
              max={60}
              step={1}
              unit="%"
              disabled={!template.showWatermark}
              onChange={(v) => onChangeTemplate({ watermarkOpacity: v })}
            />
            <SliderRow
              id="tpl-wm-scale"
              label="Ukuran Watermark"
              value={template.watermarkScale}
              min={50}
              max={150}
              step={2}
              unit="%"
              disabled={!template.showWatermark}
              onChange={(v) => onChangeTemplate({ watermarkScale: v })}
            />
          </div>
        </section>
      </div>
    </aside>
  );
}

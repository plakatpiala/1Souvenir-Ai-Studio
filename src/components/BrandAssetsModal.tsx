import React, { useRef, useState } from "react";
import { Plus, RotateCcw, Trash2, Upload, X } from "lucide-react";
import type { BrandAssets, CategoryConfig } from "../types/studio";
import { DEFAULT_CATEGORIES, DEFAULT_WHATSAPP } from "../utils/studioLogic";
import {
  OFFICIAL_COLOR_LOGO_URL,
  OFFICIAL_WATERMARK_LOGO_URL,
} from "../utils/sampleSet";

interface BrandAssetsModalProps {
  isOpen: boolean;
  assets: BrandAssets;
  categories: CategoryConfig[];
  onClose: () => void;
  onSaveAssets: (assets: BrandAssets) => void;
  onSaveCategories: (categories: CategoryConfig[]) => void;
}

export function BrandAssetsModal({
  isOpen,
  assets,
  categories,
  onClose,
  onSaveAssets,
  onSaveCategories,
}: BrandAssetsModalProps) {
  const [activeTab, setActiveTab] = useState<"assets" | "categories">("assets");
  const [draftAssets, setDraftAssets] = useState<BrandAssets>(assets);
  const [draftCategories, setDraftCategories] = useState<CategoryConfig[]>(categories);
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newStartNumber, setNewStartNumber] = useState("1");
  const [catError, setCatError] = useState<string | null>(null);

  const watermarkInputRef = useRef<HTMLInputElement | null>(null);
  const colorLogoInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handlePngUpload = (
    file: File | undefined,
    field: "watermarkLogoDataUrl" | "colorLogoDataUrl"
  ) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setDraftAssets((prev) => ({ ...prev, [field]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = newCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    const cleanedName = newName.trim();
    const parsedNum = parseInt(newStartNumber, 10);

    if (!cleanedCode || !cleanedName) {
      setCatError("Isi kode singkatan dan nama kategori terlebih dahulu.");
      return;
    }
    if (draftCategories.some((c) => c.code === cleanedCode)) {
      setCatError(`Kode "${cleanedCode}" sudah ada di daftar.`);
      return;
    }

    setDraftCategories((prev) => [
      ...prev,
      {
        code: cleanedCode,
        name: cleanedName,
        lastNumber: Number.isFinite(parsedNum) && parsedNum >= 0 ? parsedNum : 0,
      },
    ]);
    setNewCode("");
    setNewName("");
    setNewStartNumber("1");
    setCatError(null);
  };

  const handleSaveAll = () => {
    onSaveAssets({
      ...draftAssets,
      whatsappNumber: draftAssets.whatsappNumber.trim() || DEFAULT_WHATSAPP,
    });
    onSaveCategories(draftCategories.length > 0 ? draftCategories : DEFAULT_CATEGORIES);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111827]/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-assets-title"
    >
      <div className="w-full max-w-2xl bg-[#FFFFFF] border border-[#E5E7EB] rounded-2xl shadow-xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between gap-4">
          <div>
            <h2
              id="modal-assets-title"
              className="text-base font-bold text-[#111827]"
            >
              Kelola Kode Kategori & Aset Brand
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              Tersimpan otomatis di browser Anda untuk konsistensi seluruh katalog 1SOUVENIR.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal pengaturan"
            className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#111827] hover:bg-[#F3F4F6] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-5 pt-3 border-b border-[#E5E7EB] flex items-center gap-4">
          <button
            type="button"
            onClick={() => setActiveTab("assets")}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === "assets"
                ? "border-[#FFA000] text-[#111827]"
                : "border-transparent text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            Logo & Nomor WhatsApp
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("categories")}
            className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === "categories"
                ? "border-[#FFA000] text-[#111827]"
                : "border-transparent text-[#6B7280] hover:text-[#111827]"
            }`}
          >
            Kode Kategori & Nomor Urut ({draftCategories.length})
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex-1">
          {activeTab === "assets" ? (
            <div className="flex flex-col gap-5">
              {/* WhatsApp Number */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="brand-whatsapp"
                  className="text-xs font-semibold text-[#111827]"
                >
                  Nomor WhatsApp Footer (Foto Utama)
                </label>
                <input
                  id="brand-whatsapp"
                  type="text"
                  value={draftAssets.whatsappNumber}
                  onChange={(e) =>
                    setDraftAssets((prev) => ({
                      ...prev,
                      whatsappNumber: e.target.value,
                    }))
                  }
                  placeholder="0851 5888 7675"
                  className="h-9 max-w-xs px-3 font-mono text-xs font-semibold text-[#111827] bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#FFA000]"
                />
                <p className="text-[11px] text-[#6B7280]">
                  Ditampilkan di bawah logo 1SOUVENIR pada Slot 1 (Foto Utama). Tidak muncul di Foto Galeri 2 & 3.
                </p>
              </div>

              {/* 2 Logo Uploads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Color Logo */}
                <div className="rounded-xl border border-[#E5E7EB] p-3.5 flex flex-col gap-3">
                  <div>
                    <h3 className="text-xs font-bold text-[#111827]">
                      Logo Warna 1SOUVENIR (PNG)
                    </h3>
                    <p className="text-[11px] text-[#6B7280] mt-0.5">
                      Dipakai di footer Foto Utama & pojok kiri atas Foto Galeri 2–3.
                    </p>
                  </div>

                  <div className="h-24 rounded-lg border border-dashed border-[#D1D5DB] bg-[#F9FAFB] flex items-center justify-center p-3 overflow-hidden">
                    <img
                      src={draftAssets.colorLogoDataUrl || OFFICIAL_COLOR_LOGO_URL}
                      alt="Preview Logo Utama 1SOUVENIR"
                      referrerPolicy="no-referrer"
                      className="max-h-14 max-w-full object-contain"
                    />
                  </div>

                  <input
                    ref={colorLogoInputRef}
                    type="file"
                    accept="image/png,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) => handlePngUpload(e.target.files?.[0], "colorLogoDataUrl")}
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => colorLogoInputRef.current?.click()}
                      className="flex-1 h-8 px-2.5 text-xs font-semibold text-[#111827] bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg hover:bg-[#F3F4F6] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      Ganti PNG
                    </button>
                    {draftAssets.colorLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftAssets((prev) => ({ ...prev, colorLogoDataUrl: null }))
                        }
                        className="h-8 px-2.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] border border-[#E5E7EB] rounded-lg cursor-pointer"
                        title="Kembalikan ke logo resmi bawaan"
                      >
                        Default
                      </button>
                    )}
                  </div>
                </div>

                {/* Watermark Logo */}
                <div className="rounded-xl border border-[#E5E7EB] p-3.5 flex flex-col gap-3">
                  <div>
                    <h3 className="text-xs font-bold text-[#111827]">
                      Logo Watermark Full Putih (PNG)
                    </h3>
                    <p className="text-[11px] text-[#6B7280] mt-0.5">
                      Watermark putih transparan tepat di tengah area produk.
                    </p>
                  </div>

                  <div className="h-24 rounded-lg border border-dashed border-[#4B5563] bg-[#1F2937] flex items-center justify-center p-3 overflow-hidden">
                    <img
                      src={draftAssets.watermarkLogoDataUrl || OFFICIAL_WATERMARK_LOGO_URL}
                      alt="Preview Watermark Transparan 1SOUVENIR"
                      referrerPolicy="no-referrer"
                      className="max-h-14 max-w-full object-contain opacity-80"
                    />
                  </div>

                  <input
                    ref={watermarkInputRef}
                    type="file"
                    accept="image/png,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={(e) =>
                      handlePngUpload(e.target.files?.[0], "watermarkLogoDataUrl")
                    }
                  />

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => watermarkInputRef.current?.click()}
                      className="flex-1 h-8 px-2.5 text-xs font-semibold text-[#111827] bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg hover:bg-[#F3F4F6] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      Ganti PNG
                    </button>
                    {draftAssets.watermarkLogoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraftAssets((prev) => ({
                            ...prev,
                            watermarkLogoDataUrl: null,
                          }))
                        }
                        className="h-8 px-2.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] border border-[#E5E7EB] rounded-lg cursor-pointer"
                        title="Kembalikan ke watermark resmi bawaan"
                      >
                        Default
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Add new category form */}
              <form
                onSubmit={handleAddCategory}
                className="grid grid-cols-12 gap-2 items-end bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl p-3"
              >
                <div className="col-span-3 flex flex-col gap-1">
                  <label htmlFor="new-cat-code" className="text-[11px] font-semibold text-[#374151]">
                    Kode
                  </label>
                  <input
                    id="new-cat-code"
                    type="text"
                    maxLength={6}
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                    placeholder="BK"
                    className="h-8 px-2 font-mono text-xs font-semibold bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#FFA000]"
                  />
                </div>
                <div className="col-span-5 flex flex-col gap-1">
                  <label htmlFor="new-cat-name" className="text-[11px] font-semibold text-[#374151]">
                    Nama Kategori
                  </label>
                  <input
                    id="new-cat-name"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Box Bludru"
                    className="h-8 px-2.5 text-xs bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg focus:outline-none focus:border-[#FFA000]"
                  />
                </div>
                <div className="col-span-2 flex flex-col gap-1">
                  <label htmlFor="new-cat-num" className="text-[11px] font-semibold text-[#374151]">
                    No. Akhir
                  </label>
                  <input
                    id="new-cat-num"
                    type="number"
                    min={0}
                    value={newStartNumber}
                    onChange={(e) => setNewStartNumber(e.target.value)}
                    className="h-8 px-2 font-mono text-xs bg-[#FFFFFF] border border-[#E5E7EB] rounded-lg tabular-nums focus:outline-none focus:border-[#FFA000]"
                  />
                </div>
                <div className="col-span-2">
                  <button
                    type="submit"
                    className="w-full h-8 text-xs font-semibold bg-[#111827] text-[#FFFFFF] rounded-lg hover:bg-[#1F2937] inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Tambah
                  </button>
                </div>
                {catError && (
                  <p className="col-span-12 text-[11px] text-[#DC2626] mt-0.5">{catError}</p>
                )}
              </form>

              {/* Category table */}
              <div className="border border-[#E5E7EB] rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] text-[11px] font-semibold text-[#6B7280]">
                      <th className="py-2 px-3 w-20">Kode</th>
                      <th className="py-2 px-3">Nama Kategori</th>
                      <th className="py-2 px-3 w-28 text-right">No. Terakhir</th>
                      <th className="py-2 px-3 w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6] text-xs">
                    {draftCategories.map((cat, idx) => (
                      <tr key={cat.code} className="hover:bg-[#FAFAFA]">
                        <td className="py-2 px-3 font-mono font-bold text-[#111827]">
                          {cat.code}
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            aria-label={`Nama kategori ${cat.code}`}
                            value={cat.name}
                            onChange={(e) => {
                              const next = [...draftCategories];
                              next[idx] = { ...cat, name: e.target.value };
                              setDraftCategories(next);
                            }}
                            className="w-full h-7 px-2 text-xs text-[#111827] bg-transparent border border-transparent hover:border-[#E5E7EB] focus:border-[#FFA000] focus:bg-[#FFFFFF] rounded focus:outline-none"
                          />
                        </td>
                        <td className="py-2 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            aria-label={`Nomor terakhir kategori ${cat.code}`}
                            value={cat.lastNumber}
                            onChange={(e) => {
                              const parsed = parseInt(e.target.value, 10);
                              const next = [...draftCategories];
                              next[idx] = {
                                ...cat,
                                lastNumber: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
                              };
                              setDraftCategories(next);
                            }}
                            className="w-20 h-7 px-2 font-mono text-xs text-right text-[#111827] bg-[#FFFFFF] border border-[#E5E7EB] rounded tabular-nums focus:outline-none focus:border-[#FFA000]"
                          />
                        </td>
                        <td className="py-2 px-3 text-right">
                          <button
                            type="button"
                            disabled={draftCategories.length <= 1}
                            onClick={() =>
                              setDraftCategories((prev) =>
                                prev.filter((item) => item.code !== cat.code)
                              )
                            }
                            aria-label={`Hapus kategori ${cat.code}`}
                            className="p-1 text-[#9CA3AF] hover:text-[#DC2626] disabled:opacity-30 cursor-pointer rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setDraftCategories(DEFAULT_CATEGORIES)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Kembalikan Daftar Kategori Bawaan
                </button>
              </div>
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
            Batal
          </button>
          <button
            type="button"
            onClick={handleSaveAll}
            className="h-9 px-4 text-xs font-bold text-[#111827] bg-[#FFA000] rounded-lg hover:bg-[#E68F00] cursor-pointer"
          >
            Simpan Perubahan
          </button>
        </div>
      </div>
    </div>
  );
}

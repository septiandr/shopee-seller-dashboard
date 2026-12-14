import { useState } from "react";
import {
  X,
  UploadCloud,
  Sparkles,
  Download,
  Copy,
  Check,
  RefreshCw,
  Plus,
  Trash2,
  Database,
} from "lucide-react";
import { apiJson } from "../lib/api";

export interface ProductDraftItem {
  id: string;
  original_title: string;
  original_description: string;
  new_title: string;
  new_description: string;
  sku: string;
  new_sku: string;
  variation: string;
  price: number;
  new_price: number;
  stock: number;
  weight: number;
  category: string;
}

interface ProductConverterModalProps {
  open: boolean;
  onClose: () => void;
  onNotify: (msg: string, type?: "success" | "error" | "info" | "warning") => void;
}

export function ProductConverterModal({ open, onClose, onNotify }: ProductConverterModalProps) {
  const [items, setItems] = useState<ProductDraftItem[]>([]);
  const [mode, setMode] = useState<"natural" | "rotate" | "prefix">("natural");
  const [skuPrefix, setSkuPrefix] = useState("T2-");
  const [priceOffset, setPriceOffset] = useState(0);
  const [seed, setSeed] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!open) return null;

  const handleLoadFromStore1 = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        mode,
        sku_prefix: skuPrefix,
        price_offset: String(priceOffset),
      });
      const res = await apiJson<{ status: string; items: ProductDraftItem[] }>(
        `/api/products/convert/from-store1?${params.toString()}`
      );
      setItems(res.items || []);
      onNotify(`Berhasil memuat ${res.items?.length || 0} produk dari data Toko 1`, "success");
    } catch (err) {
      onNotify(`Gagal memuat data Toko 1: ${String(err)}`, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleUploadExcel = async (file: File) => {
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("mode", mode);
      fd.append("sku_prefix", skuPrefix);
      fd.append("price_offset", String(priceOffset));

      const res = await apiJson<{ status: string; count?: number; items?: ProductDraftItem[]; message?: string }>(
        "/api/products/convert/parse-excel",
        { method: "POST", body: fd }
      );
      if (res.status !== "success") {
        onNotify(res.message || "Gagal membaca file Excel", "error");
        return;
      }
      setItems(res.items || []);
      onNotify(`Berhasil memproses ${res.items?.length || 0} produk dari Excel`, "success");
    } catch (err) {
      onNotify(`Gagal upload Excel: ${String(err)}`, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleRewriteAll = async (nextMode = mode, nextSeed = seed + 1) => {
    setSeed(nextSeed);
    setMode(nextMode);
    if (items.length === 0) return;
    setLoading(true);
    try {
      const res = await apiJson<{ status: string; items: ProductDraftItem[] }>("/api/products/convert/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          mode: nextMode,
          sku_prefix: skuPrefix,
          price_offset: priceOffset,
          seed: nextSeed,
        }),
      });
      setItems(res.items || []);
    } catch (err) {
      onNotify(`Gagal menyesuaikan ulang: ${String(err)}`, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleAddBlank = () => {
    const idx = items.length + 1;
    setItems((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}-${idx}`,
        original_title: "",
        original_description: "",
        new_title: "",
        new_description: "",
        sku: `T1-${idx}`,
        new_sku: `${skuPrefix}PRD${idx}`,
        variation: "",
        price: 0,
        new_price: priceOffset,
        stock: 50,
        weight: 250,
        category: "",
      },
    ]);
  };

  const handleExportExcel = async () => {
    if (items.length === 0) return;
    setExporting(true);
    try {
      const resp = await fetch("/api/products/convert/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      if (!resp.ok) throw new Error("Gagal export Excel");
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Produk_Toko2_Siap_Upload.xlsx";
      a.click();
      URL.revokeObjectURL(url);
      onNotify("File Excel Toko 2 berhasil diunduh!", "success");
    } catch (err) {
      onNotify(String(err), "error");
    } finally {
      setExporting(false);
    }
  };

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    });
  };

  const updateItem = (id: string, patch: Partial<ProductDraftItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-5xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col modal-contain">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-indigo-600" />
              Duplikasi &amp; Penyesuai Produk (Toko 1 → Toko 2)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Otomatis sesuaikan judul, deskripsi, SKU, dan harga agar aman dari deteksi duplikat saat upload ke Toko 2.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Source & Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <UploadCloud className="w-5 h-5 text-indigo-600 shrink-0" />
              <div>
                <div className="font-bold text-slate-900">Upload Excel Mass Update Toko 1</div>
                <div className="text-[11px] text-slate-500">Format .xlsx dari Seller Centre</div>
              </div>
            </div>
            <label className="btn-tactile px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer hover:bg-indigo-700 shrink-0">
              Pilih .xlsx
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadExcel(f);
                  e.target.value = "";
                }}
              />
            </label>
          </div>

          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleLoadFromStore1}
              className="btn-tactile px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-800 font-bold hover:bg-slate-100 inline-flex items-center gap-1.5"
            >
              <Database className="w-3.5 h-3.5 text-emerald-600" />
              <span>Ambil Produk Toko 1</span>
            </button>
            <button
              type="button"
              onClick={handleAddBlank}
              className="btn-tactile px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100 inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Manual</span>
            </button>
          </div>
        </div>

        {/* Rewrite Settings */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-700">Gaya Judul:</span>
              <select
                value={mode}
                onChange={(e) => handleRewriteAll(e.target.value as "natural" | "rotate" | "prefix", seed)}
                className="px-2 py-1 rounded-lg border border-amber-300 bg-white font-semibold"
              >
                <option value="natural">Natural (Sinonim Kata)</option>
                <option value="rotate">Putar Susunan Kata Kunci</option>
                <option value="prefix">Tambah Prefix (Ready/Promo)</option>
              </select>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-700">Prefix SKU:</span>
              <input
                type="text"
                value={skuPrefix}
                onChange={(e) => setSkuPrefix(e.target.value)}
                className="w-20 px-2 py-1 rounded-lg border border-amber-300 bg-white font-mono font-semibold"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-700">Selisih Harga:</span>
              <input
                type="number"
                value={priceOffset}
                onChange={(e) => setPriceOffset(Number(e.target.value || 0))}
                className="w-24 px-2 py-1 rounded-lg border border-amber-300 bg-white font-mono font-semibold"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={loading || items.length === 0}
            onClick={() => handleRewriteAll(mode, seed + 1)}
            className="btn-tactile px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Acak Ulang Variasi</span>
          </button>
        </div>

        {/* Product List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {items.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              Upload file Excel Mass Update dari Toko 1, klik <strong>Ambil Produk Toko 1</strong>, atau klik <strong>Tambah Manual</strong> untuk mulai menyesuaikan judul &amp; deskripsi Toko 2.
            </div>
          ) : (
            items.map((item, idx) => (
              <div key={item.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-slate-800">
                    <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-700 font-mono">#{idx + 1}</span>
                    <span>SKU Baru:</span>
                    <input
                      type="text"
                      value={item.new_sku}
                      onChange={(e) => updateItem(item.id, { new_sku: e.target.value })}
                      className="px-2 py-0.5 rounded border border-slate-200 bg-white font-mono text-indigo-700 w-32"
                    />
                    <span>Harga Toko 2:</span>
                    <input
                      type="number"
                      value={item.new_price}
                      onChange={(e) => updateItem(item.id, { new_price: Number(e.target.value || 0) })}
                      className="px-2 py-0.5 rounded border border-slate-200 bg-white font-mono w-28"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((p) => p.id !== item.id))}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    title="Hapus baris"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-slate-500 uppercase">Asli Toko 1</label>
                    <input
                      type="text"
                      value={item.original_title}
                      onChange={(e) => updateItem(item.id, { original_title: e.target.value })}
                      placeholder="Judul asli Toko 1..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700"
                    />
                    <textarea
                      rows={4}
                      value={item.original_description}
                      onChange={(e) => updateItem(item.id, { original_description: e.target.value })}
                      placeholder="Deskripsi asli Toko 1 (opsional)..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 text-[11px]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold text-indigo-700 uppercase">
                        Hasil Penyesuaian Toko 2
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyText(`t-${item.id}`, item.new_title)}
                          className="text-[11px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
                        >
                          {copiedKey === `t-${item.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>Copy Judul</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText(`d-${item.id}`, item.new_description)}
                          className="text-[11px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1"
                        >
                          {copiedKey === `d-${item.id}` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>Copy Deskripsi</span>
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={item.new_title}
                      onChange={(e) => updateItem(item.id, { new_title: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white font-semibold text-slate-900"
                    />
                    <textarea
                      rows={4}
                      value={item.new_description}
                      onChange={(e) => updateItem(item.id, { new_description: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white text-slate-800 text-[11px]"
                    />
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
          <span className="text-slate-500">{items.length} produk siap diunduh untuk Toko 2</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={exporting || items.length === 0}
              onClick={handleExportExcel}
              className="btn-tactile px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{exporting ? "Menyiapkan..." : "Download Excel (.xlsx) Toko 2"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

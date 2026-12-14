import { useEffect, useState } from "react";
import { ArrowLeft, Printer, ShieldCheck, AlertTriangle, Loader } from "lucide-react";
import { apiJson } from "../lib/api";
import type { ResiScanResponse } from "../types";

export function PrintResiPage() {
  const params = new URLSearchParams(window.location.search);
  const filename = params.get("file") || "";
  const [includeCard, setIncludeCard] = useState(params.get("card") !== "0");
  const [autoDelete, setAutoDelete] = useState(true);
  const [threshold, setThreshold] = useState(Number(params.get("threshold") || 150));
  const [style, setStyle] = useState(1);
  const [scan, setScan] = useState<ResiScanResponse | null>(null);
  const [printing, setPrinting] = useState(false);
  const [printMsg, setPrintMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!filename) return;
    apiJson<ResiScanResponse>(`/api/resi/scan/${encodeURIComponent(filename)}`)
      .then(setScan)
      .catch(() => {});
  }, [filename]);

  const handlePrintBle = async () => {
    if (!filename) return;
    setPrinting(true);
    setPrintMsg(null);
    try {
      const res = await apiJson<{ status: string; message: string }>("/api/resi/print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filename, include_card: includeCard, threshold, auto_delete: autoDelete }),
      });
      setPrintMsg(res.status === "success" ? `✅ ${res.message}` : `⚠️ ${res.message}`);
    } catch (err) {
      setPrintMsg(`⚠️ Gagal cetak: ${String(err)}`);
    } finally {
      setPrinting(false);
    }
  };

  const totalPages = scan?.total_pages || 1;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 py-5 px-3 flex flex-col items-center">
      <div className="bg-white rounded-2xl p-5 max-w-4xl w-full mb-6 shadow-md border border-slate-200 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h1 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Printer className="w-5 h-5 text-indigo-600" />
              Cetak Resi Thermal 80mm - Toko Zera
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 font-mono">{filename || "Tidak ada file dipilih"}</p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/"
              className="btn-tactile px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </a>
            <button
              type="button"
              disabled={printing || !filename}
              onClick={handlePrintBle}
              className="btn-tactile px-4 py-2 text-xs font-extrabold rounded-xl bg-slate-900 text-white hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {printing ? <Loader className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
              <span>{printing ? "Mengirim ke Printer BLE..." : "Cetak Langsung ke Thermal"}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={includeCard}
                onChange={(e) => setIncludeCard(e.target.checked)}
                className="w-4 h-4 accent-amber-600"
              />
              <span>⭐ Sertakan Kartu Bintang 5 di Bawah Resi</span>
            </label>
            <label className="flex items-center gap-2 font-bold text-rose-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDelete}
                onChange={(e) => setAutoDelete(e.target.checked)}
                className="w-4 h-4 accent-rose-600"
              />
              <span>🗑️ Hapus file setelah cetak</span>
            </label>
          </div>

          <div className="flex items-center gap-3">
            <select
              value={style}
              onChange={(e) => setStyle(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
            >
              <option value={1}>Style 1: Hero Banner</option>
              <option value={2}>Style 2: Swiss Editorial</option>
              <option value={3}>Style 3: Voucher Ticket</option>
            </select>
            <select
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
            >
              <option value={80}>Gelap 80</option>
              <option value={128}>Gelap 128</option>
              <option value={150}>Gelap 150 (Default)</option>
              <option value={180}>Gelap 180</option>
              <option value={210}>Gelap 210</option>
            </select>
          </div>
        </div>

        {scan && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2.5 ${
              scan.has_duplicates
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            {scan.has_duplicates ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <ShieldCheck className="w-4 h-4 shrink-0" />}
            <div>
              {scan.has_duplicates
                ? `Ditemukan ${scan.duplicate_count} halaman duplikat / pernah dicetak (Hal ${scan.duplicate_pages.join(", ")})`
                : `Aman! ${scan.total_pages} halaman resi unik dan siap cetak (tidak ada di riwayat cetak 7 hari terakhir).`}
            </div>
          </div>
        )}

        {printMsg && (
          <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-semibold text-indigo-900">
            {printMsg}
          </div>
        )}
      </div>

      {filename && (
        <div className="space-y-6 w-full max-w-md">
          {Array.from({ length: totalPages }, (_, idx) => {
            const pageNum = idx + 1;
            const pageMeta = scan?.pages?.[idx];
            return (
              <div
                key={pageNum}
                className={`bg-white rounded-xl p-3 shadow-lg border space-y-2 ${
                  pageMeta?.is_duplicate ? "border-rose-300 ring-2 ring-rose-200" : "border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                  <span>
                    Hal {pageNum}/{totalPages} • {pageMeta?.tracking_no || "-"}
                  </span>
                  <span>{pageMeta?.recipient || "-"}</span>
                </div>
                {pageMeta?.is_duplicate && (
                  <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                    <span>{pageMeta.duplicate_reason || pageMeta.history_match || "Resi terdeteksi duplikat"}</span>
                  </div>
                )}
                <img
                  src={`/api/resi/image/${encodeURIComponent(filename)}?card=${includeCard}&threshold=${threshold}&page=${pageNum}&style=${style}`}
                  alt={`Preview halaman ${pageNum}`}
                  className="w-full h-auto border border-slate-200 rounded"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

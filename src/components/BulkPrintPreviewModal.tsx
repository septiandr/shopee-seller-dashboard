import { useEffect, useState } from "react";
import { X, Printer, AlertTriangle, ShieldCheck, Loader } from "lucide-react";
import { apiJson } from "../lib/api";
import type { ResiScanResponse } from "../types";

interface BulkPrintPreviewModalProps {
  open: boolean;
  files: string[];
  includeCard: boolean;
  autoDelete: boolean;
  threshold: number;
  printing: boolean;
  onChangeIncludeCard: (val: boolean) => void;
  onChangeAutoDelete: (val: boolean) => void;
  onChangeThreshold: (val: number) => void;
  onConfirmPrint: (files: string[]) => Promise<void>;
  onClose: () => void;
}

export function BulkPrintPreviewModal({
  open,
  files,
  includeCard,
  autoDelete,
  threshold,
  printing,
  onChangeIncludeCard,
  onChangeAutoDelete,
  onChangeThreshold,
  onConfirmPrint,
  onClose,
}: BulkPrintPreviewModalProps) {
  const [scans, setScans] = useState<Record<string, ResiScanResponse>>({});
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!open || files.length === 0) return;
    let cancelled = false;
    setScanning(true);
    Promise.all(
      files.map(async (f) => {
        try {
          const res = await apiJson<ResiScanResponse>(`/api/resi/scan/${encodeURIComponent(f)}`);
          return [f, res] as const;
        } catch {
          return [f, null] as const;
        }
      })
    )
      .then((entries) => {
        if (cancelled) return;
        const next: Record<string, ResiScanResponse> = {};
        for (const [f, res] of entries) {
          if (res) next[f] = res;
        }
        setScans(next);
      })
      .finally(() => {
        if (!cancelled) setScanning(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, files]);

  if (!open || files.length === 0) return null;

  const totalPages = files.reduce((acc, f) => acc + (scans[f]?.total_pages || 1), 0);
  const anyDuplicate = files.some((f) => scans[f]?.has_duplicates);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col modal-contain">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Printer className="w-5 h-5 text-indigo-600" />
              Preview Cetak Resi Massal ({totalPages} Halaman)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Periksa hasil resi thermal dan cek deteksi double sebelum mengirim ke printer BLE.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Print Options */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => onChangeIncludeCard(true)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  includeCard ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Resi + Kartu Ucapan
              </button>
              <button
                type="button"
                onClick={() => onChangeIncludeCard(false)}
                className={`px-2.5 py-1 rounded-md font-semibold transition-colors cursor-pointer ${
                  !includeCard ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Tanpa Kartu Ucapan
              </button>
            </div>
            <label className="flex items-center gap-2 font-semibold text-rose-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoDelete}
                onChange={(e) => onChangeAutoDelete(e.target.checked)}
                className="w-4 h-4 accent-rose-600"
              />
              <span>Hapus file setelah cetak</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600">Ketajaman:</span>
            <select
              value={threshold}
              onChange={(e) => onChangeThreshold(Number(e.target.value))}
              className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-semibold"
            >
              <option value={80}>Gelap 80</option>
              <option value={128}>Gelap 128</option>
              <option value={150}>Gelap 150 (Default)</option>
              <option value={180}>Gelap 180</option>
              <option value={210}>Gelap 210</option>
            </select>
          </div>
        </div>

        {/* Duplicate Status Banner */}
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2.5 ${
            scanning
              ? "bg-slate-50 border-slate-200 text-slate-600"
              : anyDuplicate
                ? "bg-rose-50 border-rose-200 text-rose-800"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {scanning ? (
            <Loader className="w-4 h-4 animate-spin shrink-0" />
          ) : anyDuplicate ? (
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
          ) : (
            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
          )}
          <span className="font-semibold">
            {scanning
              ? "Memindai resi & mengecek riwayat cetak..."
              : anyDuplicate
                ? "Terdeteksi ada resi yang duplikat / pernah dicetak sebelumnya! Periksa kartu bertanda merah di bawah."
                : `Aman! ${totalPages} halaman resi unik dan siap dicetak.`}
          </span>
        </div>

        {/* Thermal Preview Vertical Roll */}
        <div className="flex-1 overflow-y-auto pr-1">
          <div className="max-w-md mx-auto space-y-5">
            {files.map((fname) => {
              const scan = scans[fname];
              const pageCount = scan?.total_pages || 1;
              return (
                <div key={fname} className="space-y-4">
                  <div className="text-[11px] font-mono font-bold text-slate-500 flex items-center justify-between px-1">
                    <span className="truncate">{fname}</span>
                    <span>{pageCount} label</span>
                  </div>
                  {Array.from({ length: pageCount }, (_, idx) => {
                    const pageNum = idx + 1;
                    const pageMeta = scan?.pages?.[idx];
                    return (
                      <div
                        key={`${fname}-${pageNum}`}
                        className={`rounded-xl p-3 bg-white border space-y-2 shadow-xs ${
                          pageMeta?.is_duplicate ? "border-rose-300 ring-2 ring-rose-200" : "border-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-600">
                          <span className="font-bold">
                            Resi #{pageNum}/{pageCount} • {pageMeta?.tracking_no || "-"}
                          </span>
                          <span className="truncate max-w-[140px]">{pageMeta?.recipient || "-"}</span>
                        </div>
                        {pageMeta?.is_duplicate && (
                          <div className="px-2 py-1 rounded bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                            <span>{pageMeta.duplicate_reason || pageMeta.history_match || "Resi duplikat"}</span>
                          </div>
                        )}
                        <img
                          src={`/api/resi/image/${encodeURIComponent(fname)}?card=${includeCard}&threshold=${threshold}&page=${pageNum}`}
                          alt={`Preview ${fname} halaman ${pageNum}`}
                          className="w-full h-auto border border-slate-200 rounded bg-white"
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
          <span className="text-slate-500">
            File PDF tersimpan di folder <code className="font-mono">resi/</code>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={printing}
              onClick={onClose}
              className="btn-tactile px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-semibold hover:bg-slate-200 disabled:opacity-50"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={printing || scanning}
              onClick={() => onConfirmPrint(files)}
              className="btn-tactile px-4 py-2 rounded-lg bg-indigo-600 text-white font-bold hover:bg-indigo-700 inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              {printing ? <Loader className="w-4 h-4 animate-spin" /> : <Printer className="w-4 h-4" />}
              <span>{printing ? "Mencetak ke BLE..." : `Cetak Sekarang (${totalPages} Hal)`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

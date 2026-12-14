import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Printer,
  X,
  Bluetooth,
  ExternalLink,
  RefreshCw,
  UploadCloud,
  Receipt,
  Loader,
  Sliders,
  Box,
  PlusCircle,
  Eye,
  Zap,
  Trash2,
  History,
  AlertTriangle,
  ShieldCheck,
  Search,
} from "lucide-react";
import { apiJson } from "../lib/api";
import { formatIDR, formatOrderDateTime } from "../lib/format";
import type {
  AppSettings,
  ExpenseRecord,
  OrderRecord,
  ResiFileInfo,
  ResiHistoryResponse,
  ResiStatusResponse,
} from "../types";

/* ==================== 1. RESI MODAL ==================== */
interface ResiModalProps {
  open: boolean;
  status: ResiStatusResponse | null;
  files: ResiFileInfo[];
  loading: boolean;
  includeCard: boolean;
  autoDelete: boolean;
  threshold: number;
  printingFile: string | null;
  onChangeIncludeCard: (val: boolean) => void;
  onChangeAutoDelete: (val: boolean) => void;
  onChangeThreshold: (val: number) => void;
  onRefresh: () => void;
  onOpenWebUI: () => void;
  onUploadResi: (file: File) => Promise<void>;
  onPrintBle: (filename: string) => Promise<void>;
  onDeleteResi: (filename: string) => Promise<void>;
  onClose: () => void;
}

export function ResiModal({
  open,
  status,
  files,
  loading,
  includeCard,
  autoDelete,
  threshold,
  printingFile,
  onChangeIncludeCard,
  onChangeAutoDelete,
  onChangeThreshold,
  onRefresh,
  onOpenWebUI,
  onUploadResi,
  onPrintBle,
  onDeleteResi,
  onClose,
}: ResiModalProps) {
  const [activeTab, setActiveTab] = useState<"files" | "history">("files");
  const [historyDays, setHistoryDays] = useState<number>(3);
  const [historyQuery, setHistoryQuery] = useState("");
  const [onlyDouble, setOnlyDouble] = useState(false);
  const [history, setHistory] = useState<ResiHistoryResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const params = new URLSearchParams({ days: String(historyDays) });
      if (historyQuery.trim()) params.set("q", historyQuery.trim());
      if (onlyDouble) params.set("only_double", "1");
      const res = await apiJson<ResiHistoryResponse>(`/api/resi/history?${params.toString()}`);
      setHistory(res);
    } catch {
      // ignore
    } finally {
      setHistoryLoading(false);
    }
  }, [historyDays, historyQuery, onlyDouble]);

  useEffect(() => {
    if (open) {
      loadHistory();
    }
  }, [open, loadHistory, files.length, printingFile]);

  if (!open) return null;

  const duplicatePendingFiles = files.filter((f) => f.is_duplicate);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-4xl w-full p-6 space-y-4 shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col modal-contain">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Printer className="w-5 h-5 text-indigo-600" />
              Pusat Cetak Resi Shopee (Thermal Bluetooth BLE)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Integrasi langsung ke printer thermal ESC/POS via platform resi-printer.
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <Bluetooth className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900">RPP02N (Bluetooth Thermal)</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                    status?.online ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${status?.online ? "bg-emerald-600" : "bg-amber-600"}`}
                  />
                  {status?.online ? "Online (Port 8137)" : "Standby (Auto-Start)"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Lebar Kertas: <strong>80mm (576 dots)</strong> | Auto Dither: Aktif
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenWebUI}
              className="btn-tactile ps-2.5 pe-3.5 py-1.5 font-bold rounded-lg bg-white text-indigo-700 border border-indigo-200 hover:bg-indigo-50 shadow-sm flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Web Resi</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onRefresh();
                loadHistory();
              }}
              className="btn-tactile ps-2.5 pe-3.5 py-1.5 font-semibold rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-sm flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading || historyLoading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50">
          <UploadCloud className="w-5 h-5 text-indigo-500 shrink-0" />
          <div className="flex-1 text-xs">
            <span className="font-bold text-slate-900 block">Upload File Resi PDF Baru</span>
            <span className="text-slate-500 text-[11px]">
              Download label resi dari Shopee Seller lalu upload di sini untuk dicetak via BLE.
            </span>
          </div>
          <label className="btn-tactile px-3 py-1.5 font-bold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm text-xs cursor-pointer">
            Pilih File PDF
            <input
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadResi(file);
                e.target.value = "";
              }}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-amber-50/90 border border-amber-200 text-xs shadow-xs">
          <div className="flex flex-col gap-1.5">
            <div className="inline-flex items-center bg-white border border-amber-200 rounded-lg p-0.5 w-fit">
              <button
                type="button"
                onClick={() => onChangeIncludeCard(true)}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                  includeCard ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Resi + Kartu Ucapan
              </button>
              <button
                type="button"
                onClick={() => onChangeIncludeCard(false)}
                className={`px-2.5 py-1 rounded-md font-bold transition-colors cursor-pointer ${
                  !includeCard ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Tanpa Kartu Ucapan
              </button>
            </div>
            <label className="flex items-center gap-2.5 cursor-pointer font-bold text-rose-700 select-none">
              <input
                type="checkbox"
                checked={autoDelete}
                onChange={(e) => onChangeAutoDelete(e.target.checked)}
                className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 border-slate-300 accent-rose-600"
              />
              <span>🗑️ Langsung hapus file resi PDF setelah berhasil dicetak</span>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <label className="font-bold text-slate-700 whitespace-nowrap">Gelap &ge;:</label>
            <select
              value={threshold}
              onChange={(e) => onChangeThreshold(Number(e.target.value))}
              className="text-xs py-1 px-2 font-bold rounded-lg border border-amber-300 bg-white text-slate-800 shadow-2xs"
            >
              <option value={80}>80 - Lebih terang</option>
              <option value={128}>128 - Standar</option>
              <option value={150}>150 - Jelas &amp; seimbang (Default)</option>
              <option value={180}>180 - Lebih pekat</option>
              <option value={210}>210 - Pekat sekali</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("files")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                activeTab === "files"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Siap Cetak ({files.length})</span>
              {duplicatePendingFiles.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px]">
                  {duplicatePendingFiles.length} Double
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                activeTab === "history"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>History Cetak ({history?.total_prints ?? 0})</span>
              {history && history.double_count > 0 ? (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px]">
                  {history.double_count} Double
                </span>
              ) : history && history.total_prints > 0 ? (
                <span className="px-1.5 py-0.2 rounded-full bg-emerald-500 text-white text-[10px]">
                  Aman
                </span>
              ) : null}
            </button>
          </div>
          <span className="text-[11px] text-slate-500">
            Riwayat cetak tersimpan min. 3 hari (retensi {history?.retention_days ?? 7} hari)
          </span>
        </div>

        {activeTab === "files" ? (
          <>
            {duplicatePendingFiles.length > 0 && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                <div>
                  <div className="font-bold">
                    Terdeteksi {duplicatePendingFiles.length} file resi berpotensi DOUBLE!
                  </div>
                  <div className="text-[11px] text-rose-700 mt-0.5">
                    Nomor resi sudah pernah dicetak sebelumnya atau muncul lebih dari sekali. Periksa sebelum cetak ulang.
                  </div>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">File Resi</th>
                    <th className="py-2.5 px-3">No. Resi SPX</th>
                    <th className="py-2.5 px-3">No. Pesanan</th>
                    <th className="py-2.5 px-3">Penerima</th>
                    <th className="py-2.5 px-3 text-center">Hal</th>
                    <th className="py-2.5 px-3 text-right">Aksi Cetak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {files.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        {loading ? "Memuat daftar resi..." : "Belum ada file resi PDF di folder resi/"}
                      </td>
                    </tr>
                  ) : (
                    files.map((f) => {
                      const isPrinting = printingFile === f.filename;
                      return (
                        <tr
                          key={f.filename}
                          className={f.is_duplicate ? "bg-rose-50/70 hover:bg-rose-50" : "hover:bg-slate-50"}
                        >
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900">{f.filename}</span>
                              {f.is_duplicate && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px] font-bold inline-flex items-center gap-1">
                                  <AlertTriangle className="w-3 h-3" />
                                  Double
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {f.size_kb} KB • {f.mtime}
                            </div>
                            {f.is_duplicate && f.duplicate_details && f.duplicate_details.length > 0 && (
                              <div className="text-[10px] text-rose-700 font-semibold mt-1">
                                {f.duplicate_details[0]}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-indigo-700">{f.tracking_no}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-700">{f.order_no}</td>
                          <td className="py-2.5 px-3 text-slate-700">{f.recipient}</td>
                          <td className="py-2.5 px-3 text-center font-bold font-mono-num">{f.pages}</td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <a
                                href={`/print-resi?file=${encodeURIComponent(f.filename)}&card=${includeCard ? "1" : "0"}&threshold=${threshold}`}
                                target="_blank"
                                rel="noreferrer"
                                className="btn-tactile px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 font-semibold inline-flex items-center gap-1"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Preview</span>
                              </a>
                              <button
                                type="button"
                                disabled={isPrinting}
                                onClick={() => onPrintBle(f.filename)}
                                className="btn-tactile px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 font-bold inline-flex items-center gap-1 disabled:opacity-50"
                              >
                                {isPrinting ? <Loader className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                                <span>{isPrinting ? "Mencetak..." : autoDelete ? "Cetak & Hapus" : "Cetak BLE"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteResi(f.filename)}
                                className="btn-tactile p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100"
                                title="Hapus file resi"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col gap-3 min-h-0">
            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">Total Dicetak ({historyDays} Hari)</div>
                <div className="text-base font-extrabold text-slate-900 mt-0.5">{history?.total_prints ?? 0} resi</div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">Resi Unik</div>
                <div className="text-base font-extrabold text-indigo-700 mt-0.5">{history?.unique_resi ?? 0} resi</div>
              </div>
              <div
                className={`p-2.5 rounded-xl border ${
                  (history?.double_count ?? 0) > 0
                    ? "bg-rose-50 border-rose-200 text-rose-800"
                    : "bg-emerald-50 border-emerald-200 text-emerald-800"
                }`}
              >
                <div className="text-[10px] font-bold uppercase opacity-80">Deteksi Double</div>
                <div className="text-base font-extrabold mt-0.5 flex items-center gap-1.5">
                  {(history?.double_count ?? 0) > 0 ? (
                    <>
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                      <span>{history?.double_count} Double!</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Aman (0 Double)</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {history && history.doubles.length > 0 && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
                <div className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Resi Tercetak Lebih dari 1x:</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {history.doubles.map((d) => (
                    <span
                      key={`${d.tracking_no}-${d.order_no}`}
                      className="px-2 py-0.5 rounded-md bg-white border border-rose-200 text-[11px] font-mono font-semibold text-rose-800"
                    >
                      {d.tracking_no !== "-" ? d.tracking_no : d.order_no} ({d.count}x • {d.recipient})
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historyQuery}
                  onChange={(e) => setHistoryQuery(e.target.value)}
                  placeholder="Cari no. resi, no. pesanan, penerima, atau file..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
              </div>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 font-semibold text-rose-700 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={onlyDouble}
                    onChange={(e) => setOnlyDouble(e.target.checked)}
                    className="w-3.5 h-3.5 accent-rose-600"
                  />
                  <span>Hanya Double</span>
                </label>
                <select
                  value={historyDays}
                  onChange={(e) => setHistoryDays(Number(e.target.value))}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold text-xs"
                >
                  <option value={3}>3 Hari Terakhir</option>
                  <option value={7}>7 Hari Terakhir</option>
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">Waktu Cetak</th>
                    <th className="py-2.5 px-3">No. Resi SPX</th>
                    <th className="py-2.5 px-3">No. Pesanan</th>
                    <th className="py-2.5 px-3">Penerima</th>
                    <th className="py-2.5 px-3">File PDF</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {!history || history.items.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
                        {historyLoading
                          ? "Memuat riwayat cetak..."
                          : `Belum ada riwayat cetak resi dalam ${historyDays} hari terakhir.`}
                      </td>
                    </tr>
                  ) : (
                    history.items.map((item) => (
                      <tr key={item.id} className={item.is_double ? "bg-rose-50/70" : "hover:bg-slate-50"}>
                        <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                          {item.printed_at}
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold text-indigo-700">{item.tracking_no}</td>
                        <td className="py-2 px-3 font-mono text-slate-700">{item.order_no}</td>
                        <td className="py-2 px-3 text-slate-700">{item.recipient}</td>
                        <td className="py-2 px-3">
                          <div className="text-[11px] font-medium text-slate-700 truncate max-w-[160px]" title={item.filename}>
                            {item.filename}
                          </div>
                          {item.deleted_after_print === 1 && (
                            <span className="text-[10px] text-slate-400">Dihapus otomatis</span>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          {item.is_double ? (
                            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 font-bold text-[10px] inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" />
                              Double ({item.print_count}x)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                              Unik
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-xs">
          <span className="text-slate-500">{files.length} file resi tersedia di folder resi/</span>
          <div className="flex gap-2">
            <a
              href="/thermal-card"
              target="_blank"
              rel="noreferrer"
              className="btn-tactile px-3 py-2 text-xs font-semibold rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            >
              Stiker Ucapan Thermal
            </a>
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==================== 2. DETAIL MODAL ==================== */
interface DetailModalProps {
  order: OrderRecord | null;
  onClose: () => void;
}

export function DetailModal({ order, onClose }: DetailModalProps) {
  if (!order) return null;
  const dt = formatOrderDateTime(order.order_created_at);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white max-w-xl w-full p-6 space-y-4 rounded-2xl border border-slate-200 shadow-2xl max-h-[90vh] overflow-y-auto modal-contain">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Receipt className="w-5 h-5 text-amber-500" />
            Rincian Transaksi &amp; Potongan Shopee
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-xs text-slate-800">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div className="flex justify-between">
              <span className="text-slate-500">No. Pesanan:</span>
              <span className="font-bold font-mono">{order.order_no}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">No. Resi:</span>
              <span className="font-mono">{order.tracking_no || "-"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Waktu Pesan:</span>
              <span className="font-mono-num">
                {dt.date} {dt.time}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Penerima &amp; Tujuan:</span>
              <span className="font-semibold text-right">
                {order.recipient_name || order.buyer_username} ({order.city}, {order.province})
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 space-y-2">
            <div className="font-bold text-slate-900">{order.product_name}</div>
            <div className="text-slate-500">
              Variasi: <b>{order.variation_name || "-"}</b> • Qty: <b>{order.qty}</b>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 font-mono-num">
            <div className="flex justify-between font-bold text-slate-900">
              <span>Subtotal Penjualan</span>
              <span>{formatIDR(order.subtotal)}</span>
            </div>
            <div className="border-t border-slate-200 pt-2 space-y-1 text-rose-600">
              <div className="flex justify-between">
                <span>• Biaya Admin Shopee</span>
                <span>-{formatIDR(order.shopee_admin_fee)}</span>
              </div>
              <div className="flex justify-between">
                <span>• Biaya Proses Pesanan</span>
                <span>-{formatIDR(order.shopee_process_fee)}</span>
              </div>
              <div className="flex justify-between">
                <span>• Gratis Ongkir XTRA</span>
                <span>-{formatIDR(order.shopee_gratis_ongkir_xtra)}</span>
              </div>
              <div className="flex justify-between">
                <span>• Biaya Promosi</span>
                <span>-{formatIDR(order.shopee_promo_fee)}</span>
              </div>
              <div className="flex justify-between">
                <span>• PPh 22</span>
                <span>-{formatIDR(order.shopee_pph22)}</span>
              </div>
            </div>
            <div className="border-t border-slate-200 pt-2 flex justify-between font-bold text-blue-700">
              <span>Cair ke Saldo Penjual</span>
              <span>{formatIDR(order.net_payout)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Total Modal HPP (Cover + Baut)</span>
              <span>-{formatIDR(order.total_hpp)}</span>
            </div>
            <div className="border-t-2 border-slate-300 pt-2 flex justify-between text-sm font-black text-emerald-700">
              <span>Laba Bersih Real ({Number(order.margin_pct || 0).toFixed(1)}%)</span>
              <span>{formatIDR(order.profit)}</span>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile px-4 py-2 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==================== 3. SETTINGS MODAL ==================== */
interface SettingsModalProps {
  open: boolean;
  settings: AppSettings | null;
  onSave: (cfg: Partial<AppSettings>) => Promise<void>;
  onClose: () => void;
}

export function SettingsModal({ open, settings, onSave, onClose }: SettingsModalProps) {
  const [hppCover, setHppCover] = useState("6000");
  const [hppBolt, setHppBolt] = useState("2000");
  const [partnerId, setPartnerId] = useState("");
  const [partnerKey, setPartnerKey] = useState("");
  const [shopeeEnv, setShopeeEnv] = useState<"sandbox" | "live">("sandbox");

  useEffect(() => {
    if (settings) {
      setHppCover(String(settings.hpp_cover ?? 6000));
      setHppBolt(String(settings.hpp_bolt ?? 2000));
      setPartnerId(settings.shopee_partner_id || "");
      setPartnerKey(settings.shopee_partner_key || "");
      setShopeeEnv(settings.shopee_env === "live" ? "live" : "sandbox");
    }
  }, [settings, open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSave({
      hpp_cover: Number(hppCover),
      hpp_bolt: Number(hppBolt),
      shopee_partner_id: partnerId.trim(),
      shopee_partner_key: partnerKey.trim(),
      shopee_env: shopeeEnv,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white max-w-lg w-full p-6 space-y-5 rounded-2xl border border-slate-200 shadow-2xl max-h-[90vh] overflow-y-auto modal-contain">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Sliders className="w-5 h-5 text-amber-500" />
            Pengaturan HPP &amp; Shopee Open Platform
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Box className="w-4 h-4 text-amber-500" />
              Modal Barang (HPP)
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Harga Beli Cover Knalpot</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono-num font-bold">Rp</span>
                <input
                  type="number"
                  required
                  min={0}
                  step={100}
                  value={hppCover}
                  onChange={(e) => setHppCover(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg pl-10 pr-3 py-2 text-slate-900 font-mono-num font-bold focus:border-amber-500 outline-none shadow-sm"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">Default: Rp 6.000 / unit</p>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Harga Beli Baut (Per Pasang)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono-num font-bold">Rp</span>
                <input
                  type="number"
                  required
                  min={0}
                  step={100}
                  value={hppBolt}
                  onChange={(e) => setHppBolt(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg pl-10 pr-3 py-2 text-slate-900 font-mono-num font-bold focus:border-amber-500 outline-none shadow-sm"
                />
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">Default: Rp 2.000 / pasang (otomatis Rp 0 jika Tanpa Baut)</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-orange-500" />
              Shopee Open Platform API (Live Sync)
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Partner ID</label>
                <input
                  type="text"
                  value={partnerId}
                  onChange={(e) => setPartnerId(e.target.value)}
                  placeholder="1257983"
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 font-mono text-[11px] focus:border-amber-500 outline-none shadow-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Environment</label>
                <select
                  value={shopeeEnv}
                  onChange={(e) => setShopeeEnv(e.target.value === "live" ? "live" : "sandbox")}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 text-[11px] font-semibold focus:border-amber-500 outline-none shadow-sm"
                >
                  <option value="sandbox">Sandbox (Test)</option>
                  <option value="live">Production (Live)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Partner Key</label>
              <input
                type="password"
                value={partnerKey}
                onChange={(e) => setPartnerKey(e.target.value)}
                placeholder="shpk..."
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 font-mono text-[11px] focus:border-amber-500 outline-none shadow-sm"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn-tactile px-4 py-2 text-xs font-bold rounded-lg bg-amber-500 text-white hover:bg-amber-600 shadow-sm shadow-amber-500/25"
            >
              Simpan Pengaturan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ==================== 5. EXPENSE MODAL ==================== */
interface ExpenseModalProps {
  open: boolean;
  editing: ExpenseRecord | null;
  onSave: (payload: { id?: number; expense_date: string; category: string; title: string; amount: number; notes: string }) => Promise<void>;
  onClose: () => void;
}

export function ExpenseModal({ open, editing, onSave, onClose }: ExpenseModalProps) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState("Iklan / Ads");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (editing) {
      setDate(editing.expense_date);
      setCategory(editing.category);
      setTitle(editing.title);
      setAmount(String(editing.amount));
      setNotes(editing.notes || "");
    } else {
      setDate(new Date().toISOString().slice(0, 10));
      setCategory("Iklan / Ads");
      setTitle("");
      setAmount("");
      setNotes("");
    }
  }, [editing, open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSave({
      id: editing?.id,
      expense_date: date,
      category,
      title,
      amount: Number(amount),
      notes,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white max-w-md w-full p-6 space-y-4 rounded-2xl border border-slate-200 shadow-2xl modal-contain">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-emerald-600" />
            <span>{editing ? "Edit Biaya Pengeluaran" : "Catat Biaya Pengeluaran Baru"}</span>
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Tanggal Pengeluaran</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 font-mono text-xs focus:border-amber-500 outline-none shadow-sm"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Kategori Biaya</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 text-xs focus:border-amber-500 outline-none shadow-sm"
            >
              <option value="Iklan / Ads">Iklan / Ads Shopee</option>
              <option value="Bahan Packing">Bahan Packing (Bubble Wrap / Lakban / Plastik)</option>
              <option value="Operasional & Toko">Operasional &amp; Toko (Listrik, Internet, Sewa)</option>
              <option value="Logistik & Transport">Logistik &amp; Transport (Bensin, Parkir Drop Counter)</option>
              <option value="Gaji & Upah">Gaji &amp; Upah Tenaga Bantu / Packing</option>
              <option value="Retur & Ganti Rugi">Retur, Kompensasi &amp; Rusak</option>
              <option value="Lain-lain">Lain-lain</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Nama / Deskripsi Biaya</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Top up saldo iklan Shopee Rp 200rb"
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 text-xs focus:border-amber-500 outline-none shadow-sm placeholder:text-slate-400"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Nominal Biaya (Rp)</label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-mono-num font-bold">Rp</span>
              <input
                type="number"
                required
                min={100}
                step={100}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="w-full bg-white border border-slate-200 rounded-lg pl-10 pr-3 py-2 text-slate-900 font-mono-num font-bold text-sm focus:border-amber-500 outline-none shadow-sm"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Catatan Tambahan (Opsional)</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Saldo iklan Shopee akun utama"
              className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 text-xs focus:border-amber-500 outline-none shadow-sm placeholder:text-slate-400"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="btn-tactile px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 rounded-lg"
            >
              Batal
            </button>
            <button
              type="submit"
              className="btn-tactile px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm"
            >
              Simpan Biaya
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

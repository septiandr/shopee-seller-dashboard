import { useState } from "react";
import { ArrowLeft, Printer, Tag } from "lucide-react";

export function ThermalCardPage() {
  const [style, setStyle] = useState(1);
  const [copies, setCopies] = useState(1);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 py-6 px-4 flex flex-col items-center">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 max-w-3xl w-full mb-6 shadow-md space-y-4 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <h1 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Tag className="w-5 h-5 text-amber-500" />
            Stiker Mini Thermal Ucapan Terima Kasih (80mm)
          </h1>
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
              onClick={() => window.print()}
              className="btn-tactile px-4 py-2 text-xs font-extrabold rounded-xl bg-slate-900 text-white hover:bg-slate-800 inline-flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Browser</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-bold uppercase text-slate-500 mb-1">Pilihan Desain Stiker</label>
            <select
              value={style}
              onChange={(e) => setStyle(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-semibold"
            >
              <option value={1}>Style 1: Hero Banner (Reminder Bintang 5)</option>
              <option value={2}>Style 2: Swiss Editorial (2 Kolom)</option>
              <option value={3}>Style 3: Voucher Ticket Klasik</option>
            </select>
          </div>

          <div>
            <label className="block font-bold uppercase text-slate-500 mb-1">Jumlah Salinan Preview</label>
            <input
              type="number"
              min={1}
              max={10}
              value={copies}
              onChange={(e) => setCopies(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono font-bold"
            />
          </div>
        </div>
      </div>

      <div className="space-y-4 w-full max-w-md flex flex-col items-center">
        {Array.from({ length: copies }, (_, idx) => (
          <div key={idx} className="bg-white p-2 rounded-xl shadow-md border border-slate-200">
            <img
              src={`/api/resi/card-image?width=576&height=240&style=${style}`}
              alt={`Stiker Terima Kasih Style ${style}`}
              className="w-[380px] max-w-full h-auto"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

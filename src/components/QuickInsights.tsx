import { Calendar, Clock, TrendingUp, MapPin, Crown, Layers } from "lucide-react";
import type { ChartsResponse } from "../types";

interface QuickInsightsProps {
  insights?: ChartsResponse["best_insights"];
}

export function QuickInsights({ insights }: QuickInsightsProps) {
  return (
    <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
      <div className="card-ribbon-light p-3 flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200">
          <Calendar className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] text-slate-500 block uppercase tracking-wider font-semibold truncate">Hari Terlaris</span>
          <span className="text-xs font-bold text-amber-700 truncate block font-mono-num">
            {insights?.best_day || "Memuat..."}
          </span>
        </div>
      </div>

      <div className="card-ribbon-light p-3 flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 border border-blue-200">
          <Clock className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] text-slate-500 block uppercase tracking-wider font-semibold truncate">Jam Tersibuk</span>
          <span className="text-xs font-bold text-blue-700 truncate block font-mono-num">
            {insights?.best_hour || "Memuat..."}
          </span>
        </div>
      </div>

      <div className="card-ribbon-light p-3 flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0 border border-purple-200">
          <TrendingUp className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] text-slate-500 block uppercase tracking-wider font-semibold truncate">Bulan Terlaris</span>
          <span className="text-xs font-bold text-purple-700 truncate block font-mono-num">
            {insights?.best_month || "Memuat..."}
          </span>
        </div>
      </div>

      <div className="card-ribbon-light p-3 flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200">
          <MapPin className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] text-slate-500 block uppercase tracking-wider font-semibold truncate">Kota Terlaris</span>
          <span className="text-xs font-bold text-emerald-700 truncate block">
            {insights?.best_city || "Memuat..."}
          </span>
        </div>
      </div>

      <div className="card-ribbon-light p-3 flex items-center gap-2.5 min-w-0 border-amber-300 bg-amber-50/40">
        <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
          <Crown className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] text-slate-500 block uppercase tracking-wider font-semibold truncate">Produk Top #1</span>
          <span className="text-xs font-bold text-slate-900 truncate block">
            {insights?.best_product || "Memuat..."}
          </span>
        </div>
      </div>

      <div className="card-ribbon-light p-3 flex items-center gap-2.5 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0 border border-cyan-200">
          <Layers className="w-4 h-4" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="text-[10px] text-slate-500 block uppercase tracking-wider font-semibold truncate">Varian Top #1</span>
          <span className="text-xs font-bold text-cyan-700 truncate block">
            {insights?.best_variant || "Memuat..."}
          </span>
        </div>
      </div>
    </section>
  );
}

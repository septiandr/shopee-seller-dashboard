import { useMemo, useState } from "react";
import type { ChartConfiguration } from "chart.js/auto";
import {
  CreditCard,
  Wallet,
  ShoppingCart,
  Zap,
  Percent,
  UserCheck,
  BarChart2,
  Activity,
  Layers,
} from "lucide-react";
import { ChartCanvas } from "./ChartCanvas";
import { formatIDR, formatShortIDR } from "../lib/format";
import type { AdsChartsResponse, AdsHistoryResponse, AdsStatsResponse } from "../types";

interface AdsTabProps {
  stats: AdsStatsResponse | null;
  history: AdsHistoryResponse | null;
  charts: AdsChartsResponse | null;
  selectedPeriod: string;
  onPeriodChange: (period: string) => void;
  onUpdateTargetRoas: (productId: string, adId: number, targetRoas: number) => Promise<void>;
}

export function AdsTab({
  stats,
  history,
  charts,
  selectedPeriod,
  onPeriodChange,
  onUpdateTargetRoas,
}: AdsTabProps) {
  const [draftTargets, setDraftTargets] = useState<Record<number, string>>({});

  const roasSalesConfig = useMemo<ChartConfiguration | null>(() => {
    if (!charts?.product_performance) return null;
    const rows = charts.product_performance;
    return {
      type: "bar",
      data: {
        labels: rows.map((p) => p.ad_name.slice(0, 26) + (p.ad_name.length > 26 ? "..." : "")),
        datasets: [
          {
            label: "Unit Terjual",
            data: rows.map((p) => p.total_units),
            backgroundColor: "rgba(245, 158, 11, 0.78)",
            borderColor: "#D97706",
            borderWidth: 1,
            borderRadius: 6,
            yAxisID: "y",
          },
          {
            label: "ROAS Rata-rata",
            data: rows.map((p) => p.avg_roas),
            type: "line",
            borderColor: "#059669",
            backgroundColor: "rgba(5, 150, 105, 0.15)",
            tension: 0.25,
            pointRadius: 4,
            yAxisID: "y1",
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: true, position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
        scales: {
          y: { beginAtZero: true, grid: { color: "rgba(15,23,42,0.05)" } },
          y1: { position: "right", beginAtZero: true, grid: { drawOnChartArea: false } },
        },
      },
    };
  }, [charts]);

  const periodTrendConfig = useMemo<ChartConfiguration | null>(() => {
    if (!charts?.period_trends) return null;
    const rows = charts.period_trends;
    return {
      type: "bar",
      data: {
        labels: rows.map((r) => r.period_raw),
        datasets: [
          {
            label: "Biaya Iklan",
            data: rows.map((r) => r.total_spend),
            backgroundColor: "rgba(225, 29, 72, 0.7)",
            borderRadius: 5,
          },
          {
            label: "Omzet GMV",
            data: rows.map((r) => r.total_gmv),
            backgroundColor: "rgba(59, 130, 246, 0.75)",
            borderRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: true, position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
        scales: {
          y: { beginAtZero: true, ticks: { callback: (v) => formatShortIDR(Number(v)) } },
          x: { ticks: { font: { size: 10 } } },
        },
      },
    };
  }, [charts]);

  const records = history?.records || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-slate-200/60">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
            Performa Iklan &amp; ROAS (GMV Max)
          </h2>
          <p className="text-xs text-slate-500">
            Evaluasi efektivitas biaya iklan, ROAS aktual, dan target ROAS per produk.
          </p>
        </div>
      </div>

      {/* 6 Ads KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="card-clean p-4 flex flex-col justify-between border-rose-200/80 bg-rose-50/40">
          <div className="flex items-center justify-between text-rose-700 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Total Biaya Iklan</span>
            <div className="w-7 h-7 rounded-lg bg-rose-100/80 text-rose-600 flex items-center justify-center border border-rose-200/60">
              <CreditCard className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-rose-600">
              {formatIDR(stats?.total_ad_spend)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-mono-num">
              {stats?.total_campaign_records || 0} Laporan
            </p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between border-blue-200/80 bg-blue-50/30">
          <div className="flex items-center justify-between text-blue-700 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Omzet Iklan (GMV)</span>
            <div className="w-7 h-7 rounded-lg bg-blue-100/80 text-blue-600 flex items-center justify-center border border-blue-200/60">
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-blue-700">
              {formatIDR(stats?.total_ad_gmv)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Penjualan Iklan</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Produk Terjual</span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-200/60">
              <ShoppingCart className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-slate-900">
              {stats?.total_units_sold || 0} Unit
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-mono-num">
              {stats?.total_conversions || 0} Pesanan Konversi
            </p>
          </div>
        </div>

        <div className="card-hero-light p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-amber-800 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">ROAS Rata-rata</span>
            <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <Zap className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black font-mono-num tracking-tight text-amber-700">
              {(stats?.overall_roas ?? 0).toFixed(2)}x
            </div>
            <p className="text-[10px] text-amber-800/80 mt-1 font-medium">Efektivitas Biaya Iklan</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">ACOS (%)</span>
            <div className="w-7 h-7 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center border border-cyan-200/60">
              <Percent className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-slate-800">
              {(stats?.overall_acos_pct ?? 0).toFixed(1)}%
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Biaya / Omzet</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Biaya / Konversi</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200/60">
              <UserCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-emerald-700">
              {formatIDR(stats?.overall_cpa)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              CPC: <b className="text-slate-700 font-mono-num">{formatIDR(stats?.overall_cpc)}</b>
            </p>
          </div>
        </div>
      </section>

      {/* Ads Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-clean p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-amber-500" />
                Grafik ROAS vs Penjualan yang Didapat
              </h2>
              <p className="text-xs text-slate-500">Korelasi level ROAS dan jumlah unit terjual</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-bold border border-amber-200/80">
              ROAS vs Qty
            </span>
          </div>
          <div className="h-64 relative">
            <ChartCanvas config={roasSalesConfig} />
          </div>
        </div>

        <div className="card-clean p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-500" />
                Tren Performa per Periode Iklan
              </h2>
              <p className="text-xs text-slate-500">Perbandingan Biaya Iklan, Omzet GMV, dan ROAS</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold border border-blue-200/80">
              Periode History
            </span>
          </div>
          <div className="h-64 relative">
            <ChartCanvas config={periodTrendConfig} />
          </div>
        </div>
      </section>

      {/* Ads History Table */}
      <section className="card-clean overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-500" />
              Riwayat Iklan &amp; Evaluasi Target ROAS per Produk
            </h2>
            <p className="text-xs text-slate-500">
              Ketik angka Target ROAS pada baris produk lalu tekan Enter atau klik di luar untuk menyimpan.
            </p>
          </div>

          <select
            value={selectedPeriod}
            onChange={(e) => onPeriodChange(e.target.value)}
            className="text-xs bg-white border border-slate-200/90 text-slate-700 rounded-lg px-3 py-2 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 shadow-xs"
          >
            <option value="all">Semua Periode Iklan</option>
            {(history?.available_periods || []).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/80 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Periode Tanggal</th>
                <th className="py-3.5 px-4">Nama Produk &amp; Campaign</th>
                <th className="py-3.5 px-3 text-center">Tayangan / Klik</th>
                <th className="py-3.5 px-3 text-center">CTR</th>
                <th className="py-3.5 px-4 text-right">Biaya Iklan</th>
                <th className="py-3.5 px-4 text-right">Omzet GMV</th>
                <th className="py-3.5 px-3 text-center">Unit</th>
                <th className="py-3.5 px-3 text-center">ROAS Real</th>
                <th className="py-3.5 px-4 text-center">Target ROAS</th>
                <th className="py-3.5 px-3 text-center">Evaluasi Target</th>
                <th className="py-3.5 px-3 text-center">ACOS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800 bg-white">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-8 text-center text-slate-400">
                    Belum ada data iklan CSV.
                  </td>
                </tr>
              ) : (
                records.map((ad) => {
                  const targetVal = draftTargets[ad.id] ?? (ad.target_roas !== null ? String(ad.target_roas) : "");
                  const numTarget = Number(targetVal);
                  const reached = numTarget > 0 && ad.actual_roas >= numTarget;
                  return (
                    <tr key={ad.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono-num text-[11px] font-semibold whitespace-nowrap">
                        {ad.period_raw}
                      </td>
                      <td className="py-3 px-4 max-w-[260px]">
                        <div className="font-bold text-slate-900 truncate" title={ad.ad_name}>
                          {ad.ad_name}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          ID: {ad.product_id} • {ad.ad_type || ad.bidding_mode}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-mono-num">
                        <div>{ad.impressions.toLocaleString("id-ID")}</div>
                        <div className="text-[10px] text-blue-600 font-bold">{ad.clicks} klik</div>
                      </td>
                      <td className="py-3 px-3 text-center font-mono-num">{Number(ad.ctr_pct || 0).toFixed(2)}%</td>
                      <td className="py-3 px-4 text-right font-mono-num text-rose-600 font-semibold">
                        {formatIDR(ad.ad_spend)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-blue-700 font-bold">
                        {formatIDR(ad.ad_gmv)}
                      </td>
                      <td className="py-3 px-3 text-center font-bold font-mono-num">{ad.units_sold}</td>
                      <td className="py-3 px-3 text-center font-black font-mono-num text-slate-900">
                        {Number(ad.actual_roas || 0).toFixed(2)}x
                      </td>
                      <td className="py-3 px-4 text-center">
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          value={targetVal}
                          onChange={(e) => setDraftTargets((prev) => ({ ...prev, [ad.id]: e.target.value }))}
                          onBlur={() => {
                            const parsed = Number(targetVal);
                            if (targetVal !== "" && Number.isFinite(parsed) && parsed !== ad.target_roas) {
                              onUpdateTargetRoas(ad.product_id, ad.id, parsed);
                            }
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          placeholder="5.0"
                          className="w-16 text-center text-xs font-mono-num font-bold border border-slate-200 rounded-lg py-1 px-1.5 bg-white focus:border-amber-500 outline-none"
                        />
                      </td>
                      <td className="py-3 px-3 text-center">
                        {numTarget > 0 ? (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              reached ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"
                            }`}
                          >
                            {reached ? "Tercapai" : "Di Bawah Target"}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-mono-num">{Number(ad.acos_pct || 0).toFixed(1)}%</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

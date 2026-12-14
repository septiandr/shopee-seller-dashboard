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
  Pencil,
  Check,
  X,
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
  const [editingAdId, setEditingAdId] = useState<number | null>(null);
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
  const productPerf = charts?.product_performance || [];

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
        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Biaya Iklan</span>
            <CreditCard className="w-4 h-4 text-rose-500" />
          </div>
          <div>
            <div className="text-xl font-bold font-mono-num tracking-tight text-rose-600">
              {formatIDR(stats?.total_ad_spend)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-mono-num">
              {stats?.total_campaign_records || 0} laporan
            </p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Omzet Iklan (GMV)</span>
            <Wallet className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <div className="text-xl font-bold font-mono-num tracking-tight text-slate-900">
              {formatIDR(stats?.total_ad_gmv)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Penjualan iklan</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Produk Terjual</span>
            <ShoppingCart className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <div className="text-xl font-bold font-mono-num tracking-tight text-slate-900">
              {stats?.total_units_sold || 0} unit
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-mono-num">
              {stats?.total_conversions || 0} konversi
            </p>
          </div>
        </div>

        <div className="card-hero-light p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider">ROAS Aktual</span>
            <Zap className="w-4 h-4 text-emerald-600" />
          </div>
          <div>
            <div className="text-xl font-bold font-mono-num tracking-tight text-emerald-600">
              {(stats?.overall_roas ?? 0).toFixed(2)}x
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Efektivitas iklan</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider">ACOS</span>
            <Percent className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <div className="text-xl font-bold font-mono-num tracking-tight text-slate-900">
              {(stats?.overall_acos_pct ?? 0).toFixed(1)}%
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Biaya / omzet</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-semibold uppercase tracking-wider">Biaya / Konversi</span>
            <UserCheck className="w-4 h-4 text-slate-400" />
          </div>
          <div>
            <div className="text-xl font-bold font-mono-num tracking-tight text-slate-900">
              {formatIDR(stats?.overall_cpa)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              CPC: <b className="text-slate-700 font-mono-num">{formatIDR(stats?.overall_cpc)}</b>
            </p>
          </div>
        </div>
      </section>

      {/* Per-Product Summary Cards (Ringkasan Evaluasi ROAS) */}
      {productPerf.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Ringkasan Performa per Produk ({productPerf.length} Produk)
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {productPerf.map((p) => {
              const target = p.target_roas || 0;
              const actual = p.avg_roas || 0;
              const ok = target > 0 ? actual >= target : actual >= 3;
              const pct = target > 0 ? Math.min(100, Math.round((actual / target) * 100)) : Math.min(100, Math.round(actual * 15));
              return (
                <div key={p.product_id} className="card-clean p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug" title={p.ad_name}>
                        {p.ad_name}
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono mt-0.5">ID: {p.product_id}</div>
                    </div>
                    <span
                      className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        ok ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {actual.toFixed(2)}x
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] font-mono-num">
                      <span className="text-slate-500">
                        ROAS: <b className="text-slate-900">{actual.toFixed(2)}x</b>
                      </span>
                      <span className="text-slate-500">
                        Target: <b className="text-amber-700">{target > 0 ? `${target}x` : "-"}</b>
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${ok ? "bg-emerald-500" : "bg-rose-500"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[10px] font-mono-num">
                    <div>
                      <div className="text-slate-400">Biaya</div>
                      <div className="font-bold text-rose-600">{formatShortIDR(p.total_spend)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">GMV</div>
                      <div className="font-bold text-blue-700">{formatShortIDR(p.total_gmv)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Terjual</div>
                      <div className="font-bold text-slate-900">{p.total_units} unit</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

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
              Target ROAS terdeteksi otomatis dari Shopee API (atau rekomendasi aman BEP 4.0x jika belum diset).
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
                  const hasApiTarget = ad.target_roas !== null && Number(ad.target_roas) > 0;
                  const detectedTarget = hasApiTarget ? Number(ad.target_roas) : 4.0;
                  const targetVal = draftTargets[ad.id] ?? String(detectedTarget);
                  const numTarget = Number(targetVal) || detectedTarget;
                  const reached = numTarget > 0 && ad.actual_roas >= numTarget;
                  const isEditing = editingAdId === ad.id;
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
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              autoFocus
                              value={targetVal}
                              onChange={(e) => setDraftTargets((prev) => ({ ...prev, [ad.id]: e.target.value }))}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  const parsed = Number(targetVal);
                                  if (Number.isFinite(parsed) && parsed > 0) {
                                    onUpdateTargetRoas(ad.product_id, ad.id, parsed);
                                  }
                                  setEditingAdId(null);
                                } else if (e.key === "Escape") {
                                  setEditingAdId(null);
                                }
                              }}
                              className="w-14 text-center text-xs font-mono-num font-bold border border-slate-300 rounded py-0.5 px-1 bg-white outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const parsed = Number(targetVal);
                                if (Number.isFinite(parsed) && parsed > 0) {
                                  onUpdateTargetRoas(ad.product_id, ad.id, parsed);
                                }
                                setEditingAdId(null);
                              }}
                              className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                              title="Simpan ke Shopee"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingAdId(null)}
                              className="p-1 rounded bg-slate-100 text-slate-600 hover:bg-slate-200"
                              title="Batal"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-mono-num font-bold text-slate-900">
                              {detectedTarget.toFixed(1)}x
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${
                                hasApiTarget
                                  ? "bg-indigo-50 text-indigo-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {hasApiTarget ? "API" : "BEP"}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setDraftTargets((prev) => ({ ...prev, [ad.id]: String(detectedTarget) }));
                                setEditingAdId(ad.id);
                              }}
                              className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                              title="Ubah Target ROAS"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </div>
                        )}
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

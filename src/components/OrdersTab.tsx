import { useMemo, useState } from "react";
import type { ChartConfiguration } from "chart.js/auto";
import {
  ShoppingBag,
  Scissors,
  Wallet,
  Package,
  Sparkles,
  PackageCheck,
  CalendarDays,
  Clock,
  LineChart,
  MapPin,
  Crown,
  Layers,
  Search,
  Table,
  Eye,
  Printer,
  Loader,
} from "lucide-react";
import { ChartCanvas } from "./ChartCanvas";
import { QuickInsights } from "./QuickInsights";
import { formatIDR, formatOrderDateTime, formatShortIDR } from "../lib/format";
import type { ChartsResponse, OrderRecord, OrdersResponse, PeriodType, StatsResponse } from "../types";

export interface OrdersFilterState {
  period: PeriodType;
  bolt: string;
  model: string;
  province: string;
  status: string;
  search: string;
  page: number;
}

interface OrdersTabProps {
  stats: StatsResponse | null;
  charts: ChartsResponse | null;
  ordersData: OrdersResponse | null;
  filters: OrdersFilterState;
  resiCount: number;
  shippingBulk: boolean;
  onFilterChange: (patch: Partial<OrdersFilterState>) => void;
  onOpenDetail: (order: OrderRecord) => void;
  onBulkShipAndPrint: (orderNos: string[], method: "pickup" | "dropoff") => Promise<void>;
}

const PERIOD_OPTIONS: { value: PeriodType; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "today", label: "Hari Ini" },
  { value: "yesterday", label: "Kemarin" },
  { value: "7days", label: "7 Hari" },
  { value: "30days", label: "30 Hari" },
];

export function OrdersTab({
  stats,
  charts,
  ordersData,
  filters,
  resiCount,
  shippingBulk,
  onFilterChange,
  onOpenDetail,
  onBulkShipAndPrint,
}: OrdersTabProps) {
  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);
  const [shipMethod, setShipMethod] = useState<"pickup" | "dropoff">("pickup");
  const dayChartConfig = useMemo<ChartConfiguration | null>(() => {
    if (!charts?.days_of_week) return null;
    const rows = charts.days_of_week;
    return {
      type: "bar",
      data: {
        labels: rows.map((d) => d.day_name),
        datasets: [
          {
            label: "Unit Terjual",
            data: rows.map((d) => d.total_qty),
            backgroundColor: "rgba(245, 158, 11, 0.78)",
            borderColor: "#D97706",
            borderWidth: 1,
            borderRadius: 6,
            yAxisID: "y",
          },
          {
            label: "Laba Bersih",
            data: rows.map((d) => d.profit),
            type: "line",
            borderColor: "#059669",
            backgroundColor: "rgba(5, 150, 105, 0.1)",
            tension: 0.3,
            pointRadius: 3,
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
          y1: { position: "right", grid: { drawOnChartArea: false }, ticks: { callback: (v) => formatShortIDR(Number(v)) } },
        },
      },
    };
  }, [charts]);

  const hourlyChartConfig = useMemo<ChartConfiguration | null>(() => {
    if (!charts?.hourly) return null;
    const rows = charts.hourly;
    return {
      type: "bar",
      data: {
        labels: rows.map((h) => `${h.hour}:00`),
        datasets: [
          {
            label: "Unit Terjual",
            data: rows.map((h) => h.total_qty),
            backgroundColor: "rgba(59, 130, 246, 0.75)",
            borderColor: "#2563EB",
            borderWidth: 1,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          y: { beginAtZero: true, grid: { color: "rgba(15,23,42,0.05)" } },
          x: { grid: { display: false }, ticks: { maxTicksLimit: 12, font: { size: 10 } } },
        },
      },
    };
  }, [charts]);

  const monthlyChartConfig = useMemo<ChartConfiguration | null>(() => {
    if (!charts?.monthly) return null;
    const rows = charts.monthly;
    return {
      type: "bar",
      data: {
        labels: rows.map((m) => m.label),
        datasets: [
          {
            label: "Omzet",
            data: rows.map((m) => m.omzet),
            backgroundColor: "rgba(147, 51, 234, 0.25)",
            borderColor: "#9333EA",
            borderWidth: 1.5,
            borderRadius: 6,
          },
          {
            label: "Laba Bersih",
            data: rows.map((m) => m.profit),
            backgroundColor: "rgba(5, 150, 105, 0.78)",
            borderColor: "#059669",
            borderWidth: 1,
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: true, position: "bottom", labels: { boxWidth: 10, font: { size: 11 } } } },
        scales: {
          y: { beginAtZero: true, ticks: { callback: (v) => formatShortIDR(Number(v)) } },
        },
      },
    };
  }, [charts]);

  const cityChartConfig = useMemo<ChartConfiguration | null>(() => {
    if (!charts?.cities) return null;
    const rows = charts.cities.slice(0, 8);
    return {
      type: "bar",
      data: {
        labels: rows.map((c) => c.city),
        datasets: [
          {
            label: "Unit Terjual",
            data: rows.map((c) => c.total_qty),
            backgroundColor: "rgba(16, 185, 129, 0.78)",
            borderColor: "#059669",
            borderWidth: 1,
            borderRadius: 6,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, grid: { color: "rgba(15,23,42,0.05)" } },
          y: { grid: { display: false }, ticks: { font: { size: 11 } } },
        },
      },
    };
  }, [charts]);

  const orders = ordersData?.orders || [];
  const totalOrders = ordersData?.total || 0;
  const totalPages = ordersData?.total_pages || 1;
  const topProducts = charts?.top_products || [];
  const topVariants = charts?.top_variants || [];

  return (
    <div className="space-y-6">
      {/* Tab Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1 border-b border-slate-200/60">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
            Analitik Pesanan &amp; Penjualan
          </h2>
          <p className="text-xs text-slate-500">
            Performa harian, omzet kotor, potongan admin Shopee, modal HPP, dan laba bersih.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto text-xs">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200/80 font-semibold font-mono-num">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>{resiCount}</span> Resi Aktif
          </span>
        </div>
      </div>

      {/* Quick Insights */}
      <QuickInsights insights={charts?.best_insights} />

      {/* 6 KPI Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Subtotal Omzet</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200/60">
              <ShoppingBag className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-slate-900">
              {formatIDR(stats?.total_omzet)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1 font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" /> {stats?.total_orders || 0} Transaksi
            </p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between border-rose-200/80 bg-rose-50/40">
          <div className="flex items-center justify-between text-rose-600 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700">Potongan Shopee</span>
            <div className="w-7 h-7 rounded-lg bg-rose-100/80 text-rose-600 flex items-center justify-center border border-rose-200/60">
              <Scissors className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-rose-600">
              -{formatIDR(stats?.total_shopee_deductions)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">17.58% + Rp 1.250</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between border-blue-200/80 bg-blue-50/30">
          <div className="flex items-center justify-between text-blue-700 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-700">Pencairan Shopee</span>
            <div className="w-7 h-7 rounded-lg bg-blue-100/80 text-blue-600 flex items-center justify-center border border-blue-200/60">
              <Wallet className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-blue-700">
              {formatIDR(stats?.total_net_payout)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">Masuk Saldo Penjual</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Modal HPP</span>
            <div className="w-7 h-7 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center border border-orange-200/60">
              <Package className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-slate-800">
              {formatIDR(stats?.total_hpp)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 flex justify-between">
              <span>Cov: <b className="text-slate-700 font-mono-num">{formatIDR(stats?.total_hpp_cover)}</b></span>
              <span>Baut: <b className="text-slate-700 font-mono-num">{formatIDR(stats?.total_hpp_bolt)}</b></span>
            </p>
          </div>
        </div>

        <div className="card-hero-light p-4 flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between text-amber-800 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">Laba Bersih Real</span>
            <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black font-mono-num tracking-tight text-emerald-700">
              {formatIDR(stats?.total_profit)}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] mt-1 font-semibold">
              <span className="px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-800 font-bold font-mono-num">
                {stats?.avg_margin_pct ?? 0}%
              </span>
              <span className="text-slate-600">Margin Real</span>
            </div>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Unit Terjual</span>
            <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center border border-purple-200/60">
              <PackageCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-slate-900">
              <span>{stats?.total_cover_qty || 0}</span> <span className="text-xs font-normal text-slate-500">cov</span> /{" "}
              <span className="text-amber-600 font-bold">{stats?.total_bolt_qty || 0}</span>{" "}
              <span className="text-xs font-normal text-slate-500">baut</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 font-mono-num">
              Rata-rata: {formatIDR(stats?.avg_profit_per_order)}/ord
            </p>
          </div>
        </div>
      </section>

      {/* 4 Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-clean p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-amber-500" />
                Grafik Hari Terlaris (Senin – Minggu)
              </h2>
              <p className="text-xs text-slate-500">Volume pesanan &amp; garis laba bersih tiap hari</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-bold border border-amber-200/80 font-mono-num">
              {charts?.best_insights?.best_day || "-"}
            </span>
          </div>
          <div className="h-60 relative">
            <ChartCanvas config={dayChartConfig} />
          </div>
        </div>

        <div className="card-clean p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-500" />
                Grafik Jam Terlaris (Peak Order Hours)
              </h2>
              <p className="text-xs text-slate-500">Waktu transaksi dari 00:00 s/d 23:00 WIB</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold border border-blue-200/80 font-mono-num">
              {charts?.best_insights?.best_hour || "-"}
            </span>
          </div>
          <div className="h-60 relative">
            <ChartCanvas config={hourlyChartConfig} />
          </div>
        </div>

        <div className="card-clean p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <LineChart className="w-4 h-4 text-purple-500" />
                Grafik Penjualan Bulanan
              </h2>
              <p className="text-xs text-slate-500">Performa omzet dan laba per bulan</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-bold border border-purple-200/80 font-mono-num">
              {charts?.best_insights?.best_month || "-"}
            </span>
          </div>
          <div className="h-60 relative">
            <ChartCanvas config={monthlyChartConfig} />
          </div>
        </div>

        <div className="card-clean p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-emerald-500" />
                Grafik Kota / Kabupaten Terlaris
              </h2>
              <p className="text-xs text-slate-500">Peringkat wilayah tujuan pengiriman tertinggi</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold border border-emerald-200/80 font-mono-num">
              {charts?.best_insights?.best_city || "-"}
            </span>
          </div>
          <div className="h-60 relative">
            <ChartCanvas config={cityChartConfig} />
          </div>
        </div>
      </section>

      {/* Top Products & Variants */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-clean p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-500" />
                  Peringkat Produk Terlaris
                </h2>
                <p className="text-xs text-slate-500">Berdasarkan total volume unit &amp; kontribusi omzet</p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-bold border border-amber-200/80 font-mono-num">
                {topProducts.length} Produk
              </span>
            </div>

            <div className="space-y-2.5 mt-4">
              {topProducts.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">Belum ada data produk</div>
              ) : (
                topProducts.map((p, idx) => (
                  <div
                    key={p.product_name}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/60 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center font-extrabold text-[11px] shrink-0 ${
                          idx === 0 ? "bg-amber-500 text-white" : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate" title={p.product_name}>
                          {p.product_name}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono-num">
                          {p.orders_count} order • Omzet {formatIDR(p.total_omzet)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-emerald-700 font-mono-num">{p.total_qty} Unit</div>
                      <div className="text-[10px] text-slate-500 font-mono-num">Laba {formatIDR(p.total_profit)}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-5 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 font-semibold">Distribusi Model:</span>
            <div className="flex flex-wrap items-center gap-2">
              {(charts?.models_summary || []).map((m) => (
                <span
                  key={m.model_type}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold font-mono-num"
                >
                  {m.model_type}: <b>{m.total_qty}</b>
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="card-clean p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="w-4 h-4 text-cyan-600" />
                  Peringkat Variasi Terlaris
                </h2>
                <p className="text-xs text-slate-500">Rincian spesifik varian (Model + Baut / Tanpa Baut)</p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-cyan-50 text-cyan-700 font-bold border border-cyan-200/80 font-mono-num">
                {topVariants.length} Variasi
              </span>
            </div>

            <div className="space-y-2.5 mt-4 max-h-80 overflow-y-auto pr-1">
              {topVariants.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">Belum ada data variasi</div>
              ) : (
                topVariants.slice(0, 8).map((v, idx) => (
                  <div
                    key={`${v.product_name}-${v.variation_name}`}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/60 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-6 h-6 rounded-lg bg-cyan-100 text-cyan-800 flex items-center justify-center font-extrabold text-[11px] shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 truncate">{v.variation_name || "-"}</div>
                        <div className="text-[11px] text-slate-500 truncate">{v.product_name}</div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-extrabold text-cyan-700 font-mono-num">{v.total_qty} Unit</div>
                      <div className="text-[10px] text-emerald-700 font-mono-num">{v.margin_pct || 0}% margin</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="mt-5 pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 font-semibold">Distribusi Baut:</span>
            <div className="flex flex-wrap items-center gap-2">
              {(charts?.bolts_summary || []).map((b) => (
                <span
                  key={b.has_bolt}
                  className={`px-2.5 py-1 rounded-lg font-semibold font-mono-num ${
                    b.has_bolt === 1 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {b.has_bolt === 1 ? "Dengan Baut" : "Tanpa Baut"}: <b>{b.total_qty}</b>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Filters & Search */}
      <section className="card-clean p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 text-xs gap-0.5 shadow-inner overflow-x-auto">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onFilterChange({ period: opt.value, page: 1 })}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  filters.period === opt.value
                    ? "font-bold text-slate-900 bg-white shadow-xs"
                    : "font-medium text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => onFilterChange({ search: e.target.value, page: 1 })}
              placeholder="Cari pesanan, resi, kota, jam..."
              className="w-full text-xs bg-white border border-slate-200/90 text-slate-900 pl-9 pr-3 py-2 rounded-xl outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 placeholder:text-slate-400 shadow-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 pt-3 border-t border-slate-100">
          <select
            value={filters.bolt}
            onChange={(e) => onFilterChange({ bolt: e.target.value, page: 1 })}
            className="text-xs bg-white border border-slate-200/90 text-slate-700 rounded-xl px-3 py-2 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 shadow-xs"
          >
            <option value="all">Semua Varian Baut</option>
            <option value="1">🔩 Dengan Baut (+ Rp 2.000)</option>
            <option value="0">🛡️ Tanpa Baut</option>
          </select>

          <select
            value={filters.model}
            onChange={(e) => onFilterChange({ model: e.target.value, page: 1 })}
            className="text-xs bg-white border border-slate-200/90 text-slate-700 rounded-xl px-3 py-2 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 shadow-xs"
          >
            <option value="all">Semua Model</option>
            <option value="Model Old">Model Old</option>
            <option value="Model New">Model New</option>
          </select>

          <select
            value={filters.province}
            onChange={(e) => onFilterChange({ province: e.target.value, page: 1 })}
            className="text-xs bg-white border border-slate-200/90 text-slate-700 rounded-xl px-3 py-2 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 shadow-xs"
          >
            <option value="all">📍 Semua Provinsi</option>
            {(stats?.available_provinces || []).map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) => onFilterChange({ status: e.target.value, page: 1 })}
            className="text-xs bg-white border border-slate-200/90 text-slate-700 rounded-xl px-3 py-2 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 shadow-xs"
          >
            <option value="all">Semua Status</option>
            <option value="Perlu Dikirim">Perlu Dikirim</option>
            <option value="Sedang Dikirim">Sedang Dikirim</option>
            <option value="Telah Dikirim">Telah Dikirim</option>
            <option value="Selesai">Selesai</option>
            <option value="Batal">Batal</option>
          </select>
        </div>
      </section>

      {/* Orders Table */}
      <section className="card-clean overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Table className="w-4 h-4 text-amber-500" />
              Rincian Pembukuan Transaksi
            </h2>
            <p className="text-xs text-slate-500 font-mono-num">Menampilkan {totalOrders} transaksi</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedOrders.length > 0 && (
              <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-1.5 text-xs">
                <span className="font-bold text-indigo-900">{selectedOrders.length} dipilih</span>
                <select
                  value={shipMethod}
                  onChange={(e) => setShipMethod(e.target.value === "dropoff" ? "dropoff" : "pickup")}
                  className="bg-white border border-indigo-200 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-700"
                >
                  <option value="pickup">Pickup Kurir</option>
                  <option value="dropoff">Dropoff Counter</option>
                </select>
                <button
                  type="button"
                  disabled={shippingBulk}
                  onClick={async () => {
                    await onBulkShipAndPrint(selectedOrders, shipMethod);
                    setSelectedOrders([]);
                  }}
                  className="btn-tactile px-3 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  {shippingBulk ? <Loader className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
                  <span>{shippingBulk ? "Memproses..." : "Atur Pengiriman & Cetak Massal"}</span>
                </button>
              </div>
            )}
            <div className="text-xs text-slate-500 flex items-center gap-3 font-medium">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Dengan Baut
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400" /> Tanpa Baut
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/80 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-3 text-center">
                  <input
                    type="checkbox"
                    checked={orders.length > 0 && orders.every((o) => selectedOrders.includes(o.order_no))}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedOrders(Array.from(new Set(orders.map((o) => o.order_no))));
                      } else {
                        setSelectedOrders([]);
                      }
                    }}
                    className="w-4 h-4 accent-indigo-600 rounded"
                  />
                </th>
                <th className="py-3.5 px-4">No. Pesanan &amp; Resi</th>
                <th className="py-3.5 px-4">🕒 Jam &amp; Tanggal</th>
                <th className="py-3.5 px-4">📍 Lokasi Pengiriman</th>
                <th className="py-3.5 px-4">Model &amp; Variasi</th>
                <th className="py-3.5 px-3 text-center">Qty</th>
                <th className="py-3.5 px-4 text-right">Subtotal</th>
                <th className="py-3.5 px-4 text-right text-rose-600">Potongan</th>
                <th className="py-3.5 px-4 text-right text-blue-700">Cair Shopee</th>
                <th className="py-3.5 px-4 text-right text-slate-700">Modal HPP</th>
                <th className="py-3.5 px-4 text-right text-emerald-700">Laba Real</th>
                <th className="py-3.5 px-3 text-center">Margin</th>
                <th className="py-3.5 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800 bg-white">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={13} className="py-10 text-center text-slate-400">
                    Tidak ada data transaksi yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const dt = formatOrderDateTime(o.order_created_at);
                  const isChecked = selectedOrders.includes(o.order_no);
                  const statusBadge =
                    o.order_status === "Selesai"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : o.order_status === "Batal"
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-amber-50 text-amber-700 border-amber-200";
                  return (
                    <tr key={o.id} className="hover:bg-slate-50/90 transition-colors">
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedOrders((prev) => Array.from(new Set([...prev, o.order_no])));
                            } else {
                              setSelectedOrders((prev) => prev.filter((id) => id !== o.order_no));
                            }
                          }}
                          className="w-4 h-4 accent-indigo-600 rounded"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold font-mono text-slate-900">{o.order_no}</div>
                        <div className="text-[10px] text-slate-500 font-mono">{o.tracking_no || "-"}</div>
                        <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold border ${statusBadge}`}>
                          {o.order_status}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono-num">
                        <div className="font-bold text-slate-800">{dt.time}</div>
                        <div className="text-[11px] text-slate-500">{dt.date}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-800">{o.city || "-"}</div>
                        <div className="text-[11px] text-slate-500">{o.province || "-"}</div>
                      </td>
                      <td className="py-3 px-4 max-w-[220px]">
                        <div className="font-semibold text-slate-900 truncate" title={o.product_name}>
                          {o.product_name}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              o.has_bolt ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {o.has_bolt ? "🔩 + Baut" : "Tanpa Baut"}
                          </span>
                          <span className="text-[11px] text-slate-500 truncate">{o.variation_name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-bold font-mono-num">{o.qty}</td>
                      <td className="py-3 px-4 text-right font-semibold font-mono-num">{formatIDR(o.subtotal)}</td>
                      <td className="py-3 px-4 text-right font-semibold font-mono-num text-rose-600">
                        -{formatIDR(o.total_shopee_deductions)}
                      </td>
                      <td className="py-3 px-4 text-right font-bold font-mono-num text-blue-700">
                        {formatIDR(o.net_payout)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num text-slate-700">{formatIDR(o.total_hpp)}</td>
                      <td
                        className={`py-3 px-4 text-right font-black font-mono-num ${
                          o.profit >= 0 ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {formatIDR(o.profit)}
                      </td>
                      <td className="py-3 px-3 text-center font-mono-num">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                          {Number(o.margin_pct || 0).toFixed(1)}%
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => onOpenDetail(o)}
                          className="btn-tactile p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-700"
                          title="Lihat rincian potongan"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200/80 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500">
          <span className="font-medium font-mono-num">
            Halaman {filters.page} dari {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => onFilterChange({ page: Math.max(1, filters.page - 1) })}
              className="btn-tactile px-3 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none shadow-xs font-semibold"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={filters.page >= totalPages}
              onClick={() => onFilterChange({ page: Math.min(totalPages, filters.page + 1) })}
              className="btn-tactile px-3 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none shadow-xs font-semibold"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

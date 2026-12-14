import { useMemo, useState } from "react";
import type { ChartConfiguration } from "chart.js/auto";
import {
  ShoppingBag,
  Scissors,
  Wallet,
  Package,
  Search,
  Eye,
  Printer,
  Loader,
  CheckCircle2,
  PackageCheck,
  BarChart3,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { ChartCanvas } from "./ChartCanvas";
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
  shippingBulk,
  onFilterChange,
  onOpenDetail,
  onBulkShipAndPrint,
}: OrdersTabProps) {
  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);
  const [shipMethod, setShipMethod] = useState<"pickup" | "dropoff">("pickup");
  const [showAnalytics, setShowAnalytics] = useState(false);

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
            backgroundColor: "rgba(15, 23, 42, 0.8)",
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

  const orders = ordersData?.orders || [];
  const totalOrders = ordersData?.total || 0;
  const totalPages = ordersData?.total_pages || 1;
  const topProducts = charts?.top_products || [];
  const needShipCount = stats?.status_breakdown?.["Perlu Dikirim"] || 0;
  const readyPrintCount =
    (stats?.status_breakdown?.["Siap Cetak"] || 0) + (stats?.status_breakdown?.["Sedang Dikirim"] || 0);
  const totalPendingCount = needShipCount + readyPrintCount;

  const isNeedShip = (st: string) => st === "Perlu Dikirim";
  const isReadyPrint = (st: string) => st === "Siap Cetak" || st === "Sedang Dikirim";

  const needShipOrdersOnPage = Array.from(
    new Set(orders.filter((o) => isNeedShip(o.order_status)).map((o) => o.order_no))
  );
  const readyPrintOrdersOnPage = Array.from(
    new Set(orders.filter((o) => isReadyPrint(o.order_status)).map((o) => o.order_no))
  );

  return (
    <div className="space-y-5">
      {/* 1. Live Order Status Banner: Pisahkan Belum Atur Pengiriman vs Siap Cetak Resi */}
      {totalPendingCount === 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs sm:text-sm font-bold text-slate-900">
              Tidak ada pesanan baru yang menunggu pengiriman atau cetak resi
            </div>
            <div className="text-[11px] text-slate-500">
              Semua pesanan sudah diproses. Klik Sync Live untuk mengecek pesanan terbaru.
            </div>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {/* Card A: Belum Atur Pengiriman */}
          <div
            className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
              needShipCount > 0 ? "bg-amber-50/60 border-amber-200" : "bg-white border-slate-200 opacity-75"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  needShipCount > 0
                    ? "bg-amber-500 text-white"
                    : "bg-slate-100 text-slate-400"
                }`}
              >
                <Package className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Belum Atur Pengiriman ({needShipCount})
                </div>
                <div className="text-[11px] text-slate-600">
                  {needShipCount > 0
                    ? "Pesanan baru masuk, perlu atur Pickup / Dropoff."
                    : "Tidak ada pesanan yang menunggu diatur."}
                </div>
              </div>
            </div>

            {needShipCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onFilterChange({
                      status: filters.status === "Perlu Dikirim" ? "all" : "Perlu Dikirim",
                      page: 1,
                    })
                  }
                  className="btn-tactile px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                >
                  {filters.status === "Perlu Dikirim" ? "Semua" : "Lihat"}
                </button>
                {needShipOrdersOnPage.length > 0 && (
                  <>
                    <select
                      value={shipMethod}
                      onChange={(e) => setShipMethod(e.target.value === "dropoff" ? "dropoff" : "pickup")}
                      className="bg-white border border-amber-300 rounded-lg px-2 py-1.5 text-[11px] font-semibold text-slate-700"
                    >
                      <option value="pickup">Pickup</option>
                      <option value="dropoff">Dropoff</option>
                    </select>
                    <button
                      type="button"
                      disabled={shippingBulk}
                      onClick={() => onBulkShipAndPrint(needShipOrdersOnPage, shipMethod)}
                      className="btn-tactile px-3 py-1.5 rounded-lg text-[11px] font-bold bg-amber-600 text-white hover:bg-amber-700 inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      {shippingBulk ? <Loader className="w-3 h-3 animate-spin" /> : <PackageCheck className="w-3 h-3" />}
                      <span>Atur Massal ({needShipOrdersOnPage.length})</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Card B: Sudah Diatur — Siap Cetak Massal */}
          <div
            className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
              readyPrintCount > 0 ? "bg-indigo-50/60 border-indigo-200" : "bg-white border-slate-200 opacity-75"
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                  readyPrintCount > 0
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-400"
                }`}
              >
                <Printer className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  Sudah Diatur — Siap Cetak ({readyPrintCount})
                </div>
                <div className="text-[11px] text-slate-600">
                  {readyPrintCount > 0
                    ? "Pengiriman sudah diatur, tinggal preview & cetak resi massal."
                    : "Belum ada resi yang siap dicetak."}
                </div>
              </div>
            </div>

            {readyPrintCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onFilterChange({
                      status: filters.status === "Siap Cetak" ? "all" : "Siap Cetak",
                      page: 1,
                    })
                  }
                  className="btn-tactile px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                >
                  {filters.status === "Siap Cetak" ? "Semua" : "Lihat"}
                </button>
                {readyPrintOrdersOnPage.length > 0 && (
                  <button
                    type="button"
                    disabled={shippingBulk}
                    onClick={() => onBulkShipAndPrint(readyPrintOrdersOnPage, shipMethod)}
                    className="btn-tactile px-3 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-600 text-white hover:bg-indigo-700 inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    {shippingBulk ? <Loader className="w-3 h-3 animate-spin" /> : <Printer className="w-3 h-3" />}
                    <span>Cetak Massal ({readyPrintOrdersOnPage.length})</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2. Clean 4-Card Executive KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-clean p-4">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Total Pesanan</span>
            <Package className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold font-mono-num text-slate-900">
            {(stats?.total_orders || 0).toLocaleString("id-ID")} order
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-mono-num">
            {stats?.total_cover_qty || 0} unit ({stats?.total_bolt_qty || 0} + baut)
          </div>
        </div>

        <div className="card-clean p-4">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Omset Kotor</span>
            <ShoppingBag className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold font-mono-num text-slate-900">
            {formatIDR(stats?.total_omzet)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-mono-num">
            Cair Shopee: {formatIDR(stats?.total_net_payout)}
          </div>
        </div>

        <div className="card-clean p-4">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Potongan Shopee</span>
            <Scissors className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-xl font-bold font-mono-num text-rose-600">
            -{formatIDR(stats?.total_shopee_deductions)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-mono-num">
            Admin + Proses + Ongkir Xtra + Promo
          </div>
        </div>

        <div className="card-hero-light p-4">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider">Laba Bersih</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold font-mono-num text-emerald-600">
            {formatIDR(stats?.total_profit)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-mono-num">
            Margin {Number(stats?.avg_margin_pct || 0).toFixed(1)}% • HPP {formatIDR(stats?.total_hpp)}
          </div>
        </div>
      </section>

      {/* 3. Collapsible Compact Analytics */}
      <section className="card-clean overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAnalytics((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-slate-500" />
            <span>Ringkasan Analitik &amp; Produk Terlaris</span>
          </span>
          {showAnalytics ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </button>
        {showAnalytics && (
          <div className="p-4 pt-2 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div>
              <div className="text-xs font-bold text-slate-800 mb-2">Tren Penjualan per Hari</div>
              <div className="h-52 relative">
                <ChartCanvas config={dayChartConfig} />
              </div>
            </div>
            <div>
              <div className="text-xs font-bold text-slate-800 mb-2">Peringkat Produk Terlaris</div>
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {topProducts.map((p, idx) => (
                  <div
                    key={p.product_name}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200/70 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5 h-5 rounded bg-slate-900 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{p.product_name}</div>
                        <div className="text-[11px] text-slate-500 font-mono-num">
                          {p.orders_count} order • {formatIDR(p.total_omzet)}
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-bold text-slate-900 font-mono-num">{p.total_qty} unit</div>
                      <div className="text-[10px] text-emerald-600 font-mono-num">Laba {formatIDR(p.total_profit)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 4. Compact Filter & Search */}
      <section className="card-clean p-3.5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-lg text-xs gap-0.5 overflow-x-auto">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onFilterChange({ period: opt.value, page: 1 })}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  filters.period === opt.value
                    ? "font-semibold text-slate-900 bg-white shadow-2xs"
                    : "font-medium text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.status}
              onChange={(e) => onFilterChange({ status: e.target.value, page: 1 })}
              className="text-xs bg-white border border-slate-200 text-slate-700 rounded-lg px-2.5 py-1.5 outline-none focus:border-slate-400"
            >
              <option value="all">Semua Status ({stats?.total_orders || 0})</option>
              <option value="Perlu Dikirim">Belum Atur Kirim ({needShipCount})</option>
              <option value="Siap Cetak">Siap Cetak ({readyPrintCount})</option>
              <option value="Telah Dikirim">Telah Dikirim</option>
              <option value="Menunggu Diterima">Menunggu Diterima</option>
              <option value="Selesai">Selesai</option>
              <option value="Batal">Batal</option>
            </select>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => onFilterChange({ search: e.target.value, page: 1 })}
                placeholder="Cari no. pesanan, resi, kota..."
                className="w-full text-xs bg-white border border-slate-200 text-slate-900 pl-8 pr-3 py-1.5 rounded-lg outline-none focus:border-slate-400 placeholder:text-slate-400"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Clean Orders Table with Direct Print */}
      <section className="card-clean overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/60">
          <div className="text-xs font-bold text-slate-800">
            Daftar Pesanan <span className="text-slate-400 font-normal font-mono-num">({totalOrders} transaksi)</span>
          </div>
          {selectedOrders.length > 0 && (
            <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1 text-xs">
              <span className="font-semibold text-indigo-900">{selectedOrders.length} dipilih</span>
              <select
                value={shipMethod}
                onChange={(e) => setShipMethod(e.target.value === "dropoff" ? "dropoff" : "pickup")}
                className="bg-white border border-indigo-200 rounded px-2 py-0.5 text-[11px] font-medium text-slate-700"
              >
                <option value="pickup">Pickup</option>
                <option value="dropoff">Dropoff</option>
              </select>
              <button
                type="button"
                disabled={shippingBulk}
                onClick={async () => {
                  await onBulkShipAndPrint(selectedOrders, shipMethod);
                  setSelectedOrders([]);
                }}
                className="btn-tactile px-2.5 py-1 rounded bg-indigo-600 text-white hover:bg-indigo-700 font-semibold inline-flex items-center gap-1 disabled:opacity-50"
              >
                {shippingBulk ? <Loader className="w-3 h-3 animate-spin" /> : <Printer className="w-3 h-3" />}
                <span>{shippingBulk ? "Memproses..." : "Kirim & Cetak"}</span>
              </button>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-semibold uppercase tracking-wider text-[11px]">
                <th className="py-3 px-3 text-center w-9">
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
                    className="w-3.5 h-3.5 accent-indigo-600 rounded"
                  />
                </th>
                <th className="py-3 px-3">Pesanan &amp; Status</th>
                <th className="py-3 px-3">Waktu</th>
                <th className="py-3 px-3">Tujuan</th>
                <th className="py-3 px-3">Produk &amp; Variasi</th>
                <th className="py-3 px-2 text-center">Qty</th>
                <th className="py-3 px-3 text-right">Subtotal</th>
                <th className="py-3 px-3 text-right">Cair</th>
                <th className="py-3 px-3 text-right">Laba</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800 bg-white">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-400">
                    Tidak ada pesanan yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const dt = formatOrderDateTime(o.order_created_at);
                  const isChecked = selectedOrders.includes(o.order_no);
                  const rowNeedShip = isNeedShip(o.order_status);
                  const rowReadyPrint = isReadyPrint(o.order_status);
                  const statusBadge =
                    o.order_status === "Selesai"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : o.order_status === "Batal"
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : rowNeedShip
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : rowReadyPrint
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                      : "bg-slate-100 text-slate-700 border-slate-200";

                  return (
                    <tr
                      key={o.id}
                      className={
                        rowNeedShip
                          ? "bg-amber-50/25 hover:bg-amber-50/50"
                          : rowReadyPrint
                          ? "bg-indigo-50/20 hover:bg-indigo-50/40"
                          : "hover:bg-slate-50/80"
                      }
                    >
                      <td className="py-2.5 px-3 text-center">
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
                          className="w-3.5 h-3.5 accent-indigo-600 rounded"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold font-mono text-slate-900">{o.order_no}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{o.tracking_no || "-"}</div>
                        <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${statusBadge}`}>
                          {o.order_status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono-num whitespace-nowrap">
                        <div className="font-semibold text-slate-800">{dt.time}</div>
                        <div className="text-[11px] text-slate-400">{dt.date}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-800">{o.city || "-"}</div>
                        <div className="text-[11px] text-slate-400">{o.province || "-"}</div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[230px]">
                        <div className="font-medium text-slate-900 truncate" title={o.product_name}>
                          {o.product_name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          {o.variation_name || "-"}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-center font-semibold font-mono-num">{o.qty}</td>
                      <td className="py-2.5 px-3 text-right font-medium font-mono-num">{formatIDR(o.subtotal)}</td>
                      <td className="py-2.5 px-3 text-right font-semibold font-mono-num text-slate-700">
                        {formatIDR(o.net_payout)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-bold font-mono-num ${
                          o.profit >= 0 ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {formatIDR(o.profit)}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {rowNeedShip && (
                            <button
                              type="button"
                              disabled={shippingBulk}
                              onClick={() => onBulkShipAndPrint([o.order_no], shipMethod)}
                              className="btn-tactile px-2 py-1 rounded-md bg-amber-600 text-white hover:bg-amber-700 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                              title="Atur pengiriman & preview cetak resi"
                            >
                              <PackageCheck className="w-3 h-3" />
                              <span>Atur &amp; Cetak</span>
                            </button>
                          )}
                          {rowReadyPrint && (
                            <button
                              type="button"
                              disabled={shippingBulk}
                              onClick={() => onBulkShipAndPrint([o.order_no], shipMethod)}
                              className="btn-tactile px-2 py-1 rounded-md bg-indigo-600 text-white hover:bg-indigo-700 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                              title="Preview & cetak resi pesanan ini"
                            >
                              <Printer className="w-3 h-3" />
                              <span>Cetak Resi</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenDetail(o)}
                            className="btn-tactile p-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-600"
                            title="Lihat rincian"
                          >
                            <Eye className="w-3.5 h-3.5" />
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

        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between text-xs text-slate-500">
          <span className="font-mono-num">
            Halaman {filters.page} dari {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={filters.page <= 1}
              onClick={() => onFilterChange({ page: Math.max(1, filters.page - 1) })}
              className="btn-tactile px-3 py-1 rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 disabled:opacity-40 font-medium"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={filters.page >= totalPages}
              onClick={() => onFilterChange({ page: Math.min(totalPages, filters.page + 1) })}
              className="btn-tactile px-3 py-1 rounded-lg bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 disabled:opacity-40 font-medium"
            >
              Berikutnya
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

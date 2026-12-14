import { useState } from "react";
import {
  ShoppingBag,
  Scissors,
  Package,
  TrendingUp,
  CreditCard,
  Sparkles,
  Boxes,
  PieChart,
  Plus,
  Receipt,
  Search,
  Pencil,
  Trash2,
} from "lucide-react";
import { formatIDR, formatOrderDateTime } from "../lib/format";
import type { ExpenseRecord, ExpensesResponse, PeriodType, PnlResponse } from "../types";

export interface ExpenseFilterState {
  period: PeriodType;
  category: string;
  search: string;
}

interface BookkeepingTabProps {
  pnlData: PnlResponse | null;
  expensesData: ExpensesResponse | null;
  expenseFilters: ExpenseFilterState;
  onExpenseFilterChange: (patch: Partial<ExpenseFilterState>) => void;
  onOpenExpenseModal: (expense?: ExpenseRecord) => void;
  onDeleteExpense: (id: number) => void;
}

const EXPENSE_PERIOD_OPTIONS: { value: PeriodType; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "today", label: "Hari Ini" },
  { value: "yesterday", label: "Kemarin" },
  { value: "7days", label: "7 Hari" },
  { value: "30days", label: "30 Hari" },
];

export function BookkeepingTab({
  pnlData,
  expensesData,
  expenseFilters,
  onExpenseFilterChange,
  onOpenExpenseModal,
  onDeleteExpense,
}: BookkeepingTabProps) {
  const [itemView, setItemView] = useState<"summary" | "transactions">("summary");

  const pnl = pnlData?.pnl;
  const sales = pnlData?.sales;
  const soldItems = pnlData?.sold_items || [];
  const soldTx = pnlData?.sold_transactions || [];
  const categories = pnlData?.expenses?.categories || [];
  const expenses = expensesData?.expenses || [];

  const totals = soldItems.reduce(
    (acc, it) => ({
      qty: acc.qty + (it.total_qty || 0),
      omzet: acc.omzet + (it.total_omzet || 0),
      deductions: acc.deductions + (it.total_deductions || 0),
      hpp: acc.hpp + (it.total_hpp || 0),
      profit: acc.profit + (it.total_net_profit || 0),
    }),
    { qty: 0, omzet: 0, deductions: 0, hpp: 0, profit: 0 }
  );

  const formatDateRange = (start?: string | null, end?: string | null) => {
    if (!start && !end) return "-";
    if (!start) return end || "-";
    if (!end || start === end) return start;
    return `${start} s/d ${end}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1 border-b border-slate-200/60">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-slate-900 tracking-tight">
            Pembukuan &amp; Laba Rugi (P&amp;L)
          </h2>
          <p className="text-xs text-slate-500">Omzet, potongan Shopee, HPP produksi, dan biaya operasional toko.</p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => onOpenExpenseModal()}
            className="btn-tactile flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-sm shadow-emerald-600/20"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Catat Biaya Baru</span>
          </button>
        </div>
      </div>

      {/* 6 P&L Waterfall Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">1. Omzet Penjualan</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200/60">
              <ShoppingBag className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-slate-900">
              {formatIDR(pnl?.total_omzet)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-mono-num">{sales?.total_orders || 0} Transaksi</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between border-rose-200/80 bg-rose-50/40">
          <div className="flex items-center justify-between text-rose-700 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider">2. Potongan Shopee</span>
            <div className="w-7 h-7 rounded-lg bg-rose-100/80 text-rose-600 flex items-center justify-center border border-rose-200/60">
              <Scissors className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-rose-600">
              -{formatIDR(pnl?.total_deductions)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Admin + Ongkir + Pajak</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5 text-slate-500 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider truncate">3. Modal HPP</span>
            <div className="w-7 h-7 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center border border-orange-200/60 shrink-0">
              <Package className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-slate-800">
              -{formatIDR(pnl?.total_hpp)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Cover + Baut/Mur (Sesuai HPP)</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between border-blue-200/80 bg-blue-50/30">
          <div className="flex items-center justify-between gap-1.5 text-blue-700 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider truncate">4. Laba Kotor</span>
            <div className="w-7 h-7 rounded-lg bg-blue-100/80 text-blue-600 flex items-center justify-center border border-blue-200/60 shrink-0">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-blue-700">
              {formatIDR(pnl?.gross_profit)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-mono-num">Margin: {pnl?.gross_margin_pct ?? 0}%</p>
          </div>
        </div>

        <div className="card-clean p-4 flex flex-col justify-between border-amber-200/80 bg-amber-50/40">
          <div className="flex items-center justify-between gap-1.5 text-amber-800 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider truncate">5. Biaya Ops</span>
            <div className="w-7 h-7 rounded-lg bg-amber-100/80 text-amber-600 flex items-center justify-center border border-amber-200/60 shrink-0">
              <CreditCard className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div className="text-xl font-black font-mono-num tracking-tight text-amber-700">
              -{formatIDR(pnl?.total_extra_expenses)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1 font-mono-num">
              {pnlData?.expenses?.total_count || 0} Biaya Tercatat
            </p>
          </div>
        </div>

        <div className="card-hero-light p-4 flex flex-col justify-between relative overflow-hidden">
          <div className="flex items-center justify-between gap-1.5 text-amber-900 mb-2">
            <span className="text-[10px] font-extrabold uppercase tracking-wider truncate">6. Laba Bersih</span>
            <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div>
            <div
              className={`text-2xl font-black font-mono-num tracking-tight ${
                (pnl?.net_business_profit || 0) >= 0 ? "text-emerald-700" : "text-rose-600"
              }`}
            >
              {formatIDR(pnl?.net_business_profit)}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] mt-1 font-semibold">
              <span className="px-1.5 py-0.2 rounded-md bg-emerald-100 text-emerald-800 font-bold font-mono-num">
                {pnl?.net_business_margin_pct ?? 0}%
              </span>
              <span className="text-slate-600">Laba Bersih Akhir</span>
            </div>
          </div>
        </div>
      </section>

      {/* P&L Waterfall Formula Strip */}
      <div className="px-4 py-2.5 rounded-xl bg-white border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-slate-600">
        <span className="font-sans font-bold text-slate-500 uppercase tracking-wider text-[10px]">Alur Hitung P&amp;L:</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-bold text-slate-900">{formatIDR(pnl?.total_omzet)}</span>
          <span className="text-slate-400">−</span>
          <span className="font-semibold text-rose-600">{formatIDR(pnl?.total_deductions)}</span>
          <span className="text-slate-400">−</span>
          <span className="font-semibold text-slate-700">{formatIDR(pnl?.total_hpp)}</span>
          <span className="text-slate-400">=</span>
          <span className="font-bold text-blue-700">{formatIDR(pnl?.gross_profit)}</span>
          <span className="text-slate-400">−</span>
          <span className="font-semibold text-amber-700">{formatIDR(pnl?.total_extra_expenses)}</span>
          <span className="text-slate-400">=</span>
          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-black">
            {formatIDR(pnl?.net_business_profit)}
          </span>
        </div>
      </div>

      {/* Sold Items & Transactions */}
      <section className="card-clean overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Boxes className="w-4 h-4 text-emerald-600" />
              Item &amp; Produk Terjual (Rincian Laba Bersih)
              {(sales?.min_date || sales?.max_date) && (
                <span className="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-mono-num font-semibold">
                  {formatDateRange(sales?.min_date, sales?.max_date)}
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-500">
              Perhitungan laba bersih riil per item setelah potongan Shopee &amp; modal HPP Cover + Baut.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-slate-200/70 p-0.5 rounded-xl text-[11px] font-semibold gap-0.5">
              <button
                type="button"
                onClick={() => setItemView("summary")}
                className={`px-3 py-1 rounded-lg transition-colors ${
                  itemView === "summary" ? "bg-white text-slate-900 shadow-xs font-bold" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Rekap per Item
              </button>
              <button
                type="button"
                onClick={() => setItemView("transactions")}
                className={`px-3 py-1 rounded-lg transition-colors ${
                  itemView === "transactions"
                    ? "bg-white text-slate-900 shadow-xs font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Rincian per Pesanan
              </button>
            </div>

            <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-mono-num">
              Total Laba: {formatIDR(totals.profit)}
            </span>
          </div>
        </div>

        {itemView === "summary" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100/80 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Nama Produk &amp; Varian Terjual</th>
                  <th className="py-3 px-3 text-center">Tanggal Terjual</th>
                  <th className="py-3 px-3 text-center">Model</th>
                  <th className="py-3 px-3 text-center">Baut</th>
                  <th className="py-3 px-3 text-center">Terjual</th>
                  <th className="py-3 px-4 text-right">Omzet Kotor</th>
                  <th className="py-3 px-4 text-right">Potongan Shopee</th>
                  <th className="py-3 px-4 text-right">Modal HPP</th>
                  <th className="py-3 px-4 text-right bg-emerald-50 text-emerald-900 font-extrabold">Laba Bersih</th>
                  <th className="py-3 px-3 text-center">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800 bg-white">
                {soldItems.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-8 text-center text-slate-400">
                      Belum ada data item terjual.
                    </td>
                  </tr>
                ) : (
                  soldItems.map((it, i) => (
                    <tr key={`${it.product_name}-${it.variation_name}-${i}`} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{it.product_name}</div>
                        <div className="text-[11px] text-slate-500">{it.variation_name || "-"}</div>
                      </td>
                      <td className="py-3 px-3 text-center font-mono-num text-[11px] text-slate-600 whitespace-nowrap">
                        {formatDateRange(it.first_sold_at, it.last_sold_at)}
                      </td>
                      <td className="py-3 px-3 text-center">{it.model_type}</td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            it.has_bolt ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {it.has_bolt ? "+ Baut" : "Tanpa Baut"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-bold font-mono-num">{it.total_qty}</td>
                      <td className="py-3 px-4 text-right font-mono-num">{formatIDR(it.total_omzet)}</td>
                      <td className="py-3 px-4 text-right font-mono-num text-rose-600">
                        -{formatIDR(it.total_deductions)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num">{formatIDR(it.total_hpp)}</td>
                      <td className="py-3 px-4 text-right font-black font-mono-num bg-emerald-50/50 text-emerald-700">
                        {formatIDR(it.total_net_profit)}
                      </td>
                      <td className="py-3 px-3 text-center font-bold font-mono-num text-emerald-700">
                        {it.profit_margin_pct ?? 0}%
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {soldItems.length > 0 && (
                <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-bold text-slate-900">
                  <tr>
                    <td colSpan={4} className="py-3 px-4 text-right uppercase text-[11px]">
                      Total Keseluruhan
                    </td>
                    <td className="py-3 px-3 text-center font-mono-num">{totals.qty}</td>
                    <td className="py-3 px-4 text-right font-mono-num">{formatIDR(totals.omzet)}</td>
                    <td className="py-3 px-4 text-right font-mono-num text-rose-600">
                      -{formatIDR(totals.deductions)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num">{formatIDR(totals.hpp)}</td>
                    <td className="py-3 px-4 text-right font-black font-mono-num text-emerald-700">
                      {formatIDR(totals.profit)}
                    </td>
                    <td className="py-3 px-3 text-center font-mono-num">
                      {totals.omzet > 0 ? ((totals.profit / totals.omzet) * 100).toFixed(1) : "0"}%
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[500px]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-slate-200 bg-slate-100 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4">Tanggal &amp; No. Pesanan</th>
                  <th className="py-3 px-4">Produk &amp; Varian Terjual</th>
                  <th className="py-3 px-3 text-center">Tujuan</th>
                  <th className="py-3 px-2 text-center">Qty</th>
                  <th className="py-3 px-4 text-right">Omzet</th>
                  <th className="py-3 px-4 text-right">Potongan Shopee</th>
                  <th className="py-3 px-4 text-right">HPP</th>
                  <th className="py-3 px-4 text-right bg-emerald-50 text-emerald-900 font-extrabold">Laba Bersih</th>
                  <th className="py-3 px-3 text-center">Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800 bg-white">
                {soldTx.slice(0, 100).map((t, i) => {
                  const dt = formatOrderDateTime(t.order_created_at);
                  return (
                    <tr key={`${t.order_no}-${i}`} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4">
                        <div className="font-bold font-mono">{t.order_no}</div>
                        <div className="text-[10px] text-slate-500">
                          {dt.date} {dt.time}
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-semibold text-slate-900 truncate max-w-xs">{t.product_name}</div>
                        <div className="text-[11px] text-slate-500">{t.variation_name}</div>
                      </td>
                      <td className="py-2.5 px-3 text-center text-[11px]">{t.city || "-"}</td>
                      <td className="py-2.5 px-2 text-center font-bold font-mono-num">{t.qty}</td>
                      <td className="py-2.5 px-4 text-right font-mono-num">{formatIDR(t.subtotal)}</td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-rose-600">
                        -{formatIDR(t.total_shopee_deductions)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num">{formatIDR(t.total_hpp)}</td>
                      <td className="py-2.5 px-4 text-right font-bold font-mono-num bg-emerald-50/50 text-emerald-700">
                        {formatIDR(t.net_profit)}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono-num">{Number(t.margin_pct || 0).toFixed(1)}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Category Breakdown */}
      <section className="card-clean p-5 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <PieChart className="w-4 h-4 text-amber-500" />
              Distribusi Biaya Tambahan per Kategori
            </h3>
            <p className="text-xs text-slate-500">Rincian alokasi pengeluaran operasional toko</p>
          </div>
          <span className="text-xs font-bold text-slate-700 font-mono-num">
            Total: {formatIDR(pnlData?.expenses?.total_expenses)}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-1">
          {categories.length === 0 ? (
            <div className="col-span-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-400">
              Belum ada biaya tercatat
            </div>
          ) : (
            categories.map((c) => (
              <div key={c.category} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] font-bold text-slate-600 truncate">{c.category}</div>
                <div className="text-sm font-black font-mono-num text-slate-900 mt-1">{formatIDR(c.amount)}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{c.count} transaksi</div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Expense Filter Toolbar */}
      <section className="card-clean p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/80 text-xs gap-0.5 shadow-inner">
            {EXPENSE_PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onExpenseFilterChange({ period: opt.value })}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  expenseFilters.period === opt.value
                    ? "font-bold text-slate-900 bg-white shadow-xs"
                    : "font-medium text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            value={expenseFilters.category}
            onChange={(e) => onExpenseFilterChange({ category: e.target.value })}
            className="text-xs bg-white border border-slate-200/90 text-slate-700 rounded-lg px-3 py-2 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 shadow-xs"
          >
            <option value="all">Semua Kategori Biaya</option>
            <option value="Iklan / Ads">Iklan / Ads</option>
            <option value="Bahan Packing">Bahan Packing (Bubble / Lakban)</option>
            <option value="Operasional & Toko">Operasional &amp; Toko</option>
            <option value="Logistik & Transport">Logistik &amp; Transport</option>
            <option value="Gaji & Upah">Gaji &amp; Upah</option>
            <option value="Retur & Ganti Rugi">Retur &amp; Ganti Rugi</option>
            <option value="Lain-lain">Lain-lain</option>
          </select>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={expenseFilters.search}
              onChange={(e) => onExpenseFilterChange({ search: e.target.value })}
              placeholder="Cari nama biaya / catatan..."
              className="w-full text-xs bg-white border border-slate-200/90 text-slate-900 pl-9 pr-3 py-2 rounded-lg outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 placeholder:text-slate-400 shadow-xs"
            />
          </div>
        </div>
      </section>

      {/* Expense Table */}
      <section className="card-clean overflow-hidden shadow-sm">
        <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between bg-slate-50/70">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-amber-500" />
              Daftar Catatan Biaya Tambahan &amp; Operasional
            </h2>
            <p className="text-xs text-slate-500 font-mono-num">Menampilkan {expenses.length} biaya</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenExpenseModal()}
            className="btn-tactile flex items-center gap-1.5 ps-2.5 pe-3.5 py-1.5 text-xs font-bold rounded-lg bg-amber-500 text-white hover:bg-amber-600 shadow-sm shadow-amber-500/20"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100/80 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-3.5 px-4">Tanggal Biaya</th>
                <th className="py-3.5 px-4">Kategori Biaya</th>
                <th className="py-3.5 px-4">Deskripsi / Nama Biaya</th>
                <th className="py-3.5 px-4">Catatan Tambahan</th>
                <th className="py-3.5 px-4 text-right">Nominal (Rp)</th>
                <th className="py-3.5 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-800 bg-white">
              {expenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Belum ada catatan biaya.
                  </td>
                </tr>
              ) : (
                expenses.map((ex) => (
                  <tr key={ex.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono-num font-semibold">{ex.expense_date}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                        {ex.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900">{ex.title}</td>
                    <td className="py-3 px-4 text-slate-500">{ex.notes || "-"}</td>
                    <td className="py-3 px-4 text-right font-bold font-mono-num text-rose-600">
                      -{formatIDR(ex.amount)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onOpenExpenseModal(ex)}
                          className="btn-tactile p-1.5 rounded-lg bg-slate-100 hover:bg-amber-100 text-slate-600 hover:text-amber-700"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(ex.id)}
                          className="btn-tactile p-1.5 rounded-lg bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700"
                          title="Hapus"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

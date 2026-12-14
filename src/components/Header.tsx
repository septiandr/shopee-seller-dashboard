import { useEffect, useRef, useState } from "react";
import {
  ShieldCheck,
  ShoppingBag,
  Target,
  Wallet,
  RefreshCw,
  Sliders,
  Download,
  Tag,
  Printer,
  FolderClock,
  ChevronDown,
  MoreVertical,
  ExternalLink,
  Zap,
  Sparkles,
  Store,
  Plus,
  Receipt,
  Calculator,
} from "lucide-react";

import type { ShopeeStatusResponse, TabId } from "../types";

interface HeaderProps {
  activeTab: TabId;
  ordersCount: number;
  onSelectTab: (tab: TabId) => void;
  syncingLive: boolean;
  shopeeStatus: ShopeeStatusResponse | null;
  selectedShopId: string;
  onChangeSelectedShopId: (id: string) => void;
  onSyncLive: () => void;
  onConnectShopee: () => void;
  onOpenShopeePage: (target: "order" | "ads" | "finance") => void;
  onDirectPrintLatestResi: () => void;
  onOpenResiModal: () => void;
  onOpenSettingsModal: () => void;
  onExportExcel: () => void;
  onOpenProductConverter: () => void;
}

type DropdownId = "shopee" | "resi" | "more" | null;

export function Header({
  activeTab,
  ordersCount,
  onSelectTab,
  syncingLive,
  shopeeStatus,
  selectedShopId,
  onChangeSelectedShopId,
  onSyncLive,
  onConnectShopee,
  onOpenShopeePage,
  onDirectPrintLatestResi,
  onOpenResiModal,
  onOpenSettingsModal,
  onExportExcel,
  onOpenProductConverter,
}: HeaderProps) {
  const [openMenu, setOpenMenu] = useState<DropdownId>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("click", onDocClick);
    return () => document.removeEventListener("click", onDocClick);
  }, []);

  const toggle = (id: DropdownId) => setOpenMenu((prev) => (prev === id ? null : id));

  const tabClass = (id: TabId) =>
    activeTab === id
      ? "bg-slate-900 text-white shadow-2xs font-semibold"
      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100 font-medium";

  return (
    <header className="w-full border-b border-slate-200 bg-white sticky top-0 z-40">
      <div className="w-full px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-4">
        {/* Left: Brand + Store Switcher */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4 stroke-[2.2]" />
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold tracking-tight text-slate-900">Shopee Ledger</span>
            {shopeeStatus?.shops && shopeeStatus.shops.length > 0 && (
              <div className="hidden sm:flex items-center gap-1.5 pl-2.5 border-l border-slate-200">
                <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={selectedShopId}
                  onChange={(e) => onChangeSelectedShopId(e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 font-semibold text-slate-700 focus:outline-none focus:border-slate-400 cursor-pointer"
                >
                  <option value="all">Semua Toko ({shopeeStatus.shops.length})</option>
                  {shopeeStatus.shops.map((s) => (
                    <option key={s.shop_id} value={s.shop_id}>
                      {s.shop_name || `Shop #${s.shop_id}`}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Center: Unified Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl border border-slate-200/70">
          <button
            type="button"
            onClick={() => onSelectTab("orders")}
            className={`btn-tactile px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 ${tabClass("orders")}`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Pesanan</span>
            <span
              className={`px-1.5 py-0.2 rounded text-[10px] font-mono-num ${
                activeTab === "orders" ? "bg-white/20 text-white" : "bg-slate-200/80 text-slate-700"
              }`}
            >
              {ordersCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab("bookkeeping")}
            className={`btn-tactile px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 ${tabClass("bookkeeping")}`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Pembukuan</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab("ads")}
            className={`btn-tactile px-3 py-1.5 rounded-lg text-xs inline-flex items-center gap-1.5 ${tabClass("ads")}`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Iklan &amp; ROAS</span>
          </button>
        </nav>

        {/* Right: Actions */}
        <div ref={containerRef} className="flex items-center gap-2 shrink-0">
          {/* Cetak Resi */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggle("resi")}
              className="btn-tactile flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white text-slate-700 hover:bg-slate-50 border border-slate-200"
            >
              <Printer className="w-3.5 h-3.5 text-indigo-600" />
              <span className="hidden sm:inline">Resi</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {openMenu === "resi" && (
              <div className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-50">
                <button
                  type="button"
                  onClick={() => {
                    onDirectPrintLatestResi();
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Zap className="w-4 h-4 text-indigo-600 shrink-0" />
                  <div className="flex-1">
                    <div className="font-semibold">Cetak &amp; Hapus Resi Terbaru</div>
                    <div className="text-[10px] text-slate-400 font-normal">Cetak thermal 1-klik</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenResiModal();
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FolderClock className="w-4 h-4 text-indigo-600 shrink-0" />
                  <div className="flex-1">
                    <div className="font-semibold">Pusat Resi &amp; History</div>
                    <div className="text-[10px] text-slate-400 font-normal">Upload, history 3-7 hari, anti-double</div>
                  </div>
                </button>
                <a
                  href="/thermal-card"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 border-t border-slate-100 mt-1 pt-1.5"
                >
                  <Tag className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="flex-1">Stiker Terima Kasih</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              </div>
            )}
          </div>

          {/* Portal & Toko */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggle("shopee")}
              className="btn-tactile flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-white text-slate-700 hover:bg-slate-50 border border-slate-200"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-slate-500" />
              <span className="hidden lg:inline">Toko</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {openMenu === "shopee" && (
              <div className="absolute right-0 mt-1.5 w-60 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-50">
                {shopeeStatus?.shops && shopeeStatus.shops.length > 0 && (
                  <div className="px-3 py-1.5 border-b border-slate-100 space-y-1">
                    <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                      Toko Terhubung ({shopeeStatus.shops.length})
                    </div>
                    {shopeeStatus.shops.map((s) => (
                      <div key={s.shop_id} className="flex items-center justify-between text-[11px] py-0.5">
                        <span className="font-semibold text-slate-700 truncate max-w-[135px]">
                          {s.shop_name || `Shop #${s.shop_id}`}
                        </span>
                        <span className="text-[10px] font-mono text-emerald-600">#{s.shop_id}</span>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onConnectShopee();
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  <Plus className="w-4 h-4 text-indigo-600" />
                  <span>{shopeeStatus?.connected ? "Tambah Toko Baru (OAuth)" : "Hubungkan Toko (OAuth)"}</span>
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={() => {
                    onOpenShopeePage("order");
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-slate-400" />
                  <span className="flex-1">Seller Centre: Pesanan</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenShopeePage("ads");
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Target className="w-3.5 h-3.5 text-slate-400" />
                  <span className="flex-1">Seller Centre: Iklan</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenShopeePage("finance");
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Wallet className="w-3.5 h-3.5 text-slate-400" />
                  <span className="flex-1">Seller Centre: Saldo</span>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </button>
              </div>
            )}
          </div>

          {/* More Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggle("more")}
              className="btn-tactile p-1.5 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-50 rounded-lg border border-slate-200"
              title="Alat & Pengaturan"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {openMenu === "more" && (
              <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-50">
                <button
                  type="button"
                  onClick={() => {
                    onOpenSettingsModal();
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Sliders className="w-4 h-4 text-slate-500" />
                  <span>Pengaturan HPP &amp; API</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onExportExcel();
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-4 h-4 text-slate-500" />
                  <span>Export Laporan Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenProductConverter();
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 border-t border-slate-100 mt-1 pt-2"
                >
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>Duplikasi Produk Toko 2</span>
                </button>
              </div>
            )}
          </div>

          {/* Primary CTA: Sync Live */}
          {shopeeStatus?.connected ? (
            <button
              type="button"
              onClick={onSyncLive}
              disabled={syncingLive}
              className="btn-tactile flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingLive ? "animate-spin" : ""}`} />
              <span>{syncingLive ? "Menarik..." : "Sync Live"}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onConnectShopee}
              className="btn-tactile flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 shrink-0"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Hubungkan</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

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
} from "lucide-react";

import type { ShopeeStatusResponse } from "../types";

interface HeaderProps {
  syncingLive: boolean;
  shopeeStatus: ShopeeStatusResponse | null;
  onSyncLive: () => void;
  onConnectShopee: () => void;
  onOpenShopeePage: (target: "order" | "ads" | "finance") => void;
  onDirectPrintLatestResi: () => void;
  onOpenResiModal: () => void;
  onOpenSettingsModal: () => void;
  onExportExcel: () => void;
}

type DropdownId = "shopee" | "resi" | "more" | null;

export function Header({
  syncingLive,
  shopeeStatus,
  onSyncLive,
  onConnectShopee,
  onOpenShopeePage,
  onDirectPrintLatestResi,
  onOpenResiModal,
  onOpenSettingsModal,
  onExportExcel,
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

  return (
    <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-md sticky top-0 z-40 shadow-xs">
      <div className="w-full px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand & Shop Identity */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center font-black shadow-md shadow-amber-500/20 ring-1 ring-white/20 shrink-0">
            <ShieldCheck className="w-5 h-5 stroke-[2.3]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 leading-tight">
                Shopee Ledger
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/90 hidden sm:inline-block">
                Cover Knalpot
              </span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    shopeeStatus?.connected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                  }`}
                />
                {shopeeStatus?.connected
                  ? `Shopee Live (${shopeeStatus.env.toUpperCase()})`
                  : `Shopee API (${shopeeStatus?.env?.toUpperCase() || "SANDBOX"})`}
              </span>
            </div>
          </div>
        </div>

        {/* Action Cluster */}
        <div ref={containerRef} className="flex items-center gap-2">
          {/* 1. Portal Shopee */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggle("shopee")}
              className="btn-tactile flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-bold rounded-xl bg-slate-100/90 text-slate-700 hover:text-amber-700 hover:bg-slate-200/80 border border-slate-200/80 shadow-xs"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden sm:inline">Portal Shopee</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {openMenu === "shopee" && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-50">
                <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">
                  Buka di Brave (sdrisanggalih)
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onOpenShopeePage("order");
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-800 transition-colors"
                >
                  <ShoppingBag className="w-4 h-4 text-amber-600" />
                  <div className="flex-1">
                    <div className="font-bold">Pesanan & Penjualan</div>
                    <div className="text-[10px] text-slate-400 font-normal">Cek status pengiriman pesanan</div>
                  </div>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenShopeePage("ads");
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-orange-50 hover:text-orange-800 transition-colors"
                >
                  <Target className="w-4 h-4 text-orange-600" />
                  <div className="flex-1">
                    <div className="font-bold">Iklan Shopee</div>
                    <div className="text-[10px] text-slate-400 font-normal">Dashboard iklan GMV Max</div>
                  </div>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenShopeePage("finance");
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors"
                >
                  <Wallet className="w-4 h-4 text-emerald-600" />
                  <div className="flex-1">
                    <div className="font-bold">Pemasukan & Saldo</div>
                    <div className="text-[10px] text-slate-400 font-normal">Saldo ShopeePay & penarikan</div>
                  </div>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </button>
                <div className="my-1 border-t border-slate-100" />
                {shopeeStatus?.connected ? (
                  <button
                    type="button"
                    disabled={syncingLive}
                    onClick={() => {
                      onSyncLive();
                      setOpenMenu(null);
                    }}
                    className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 text-emerald-600 ${syncingLive ? "animate-spin" : ""}`} />
                    <div className="flex-1">
                      <div className="font-bold">Tarik Data Live API</div>
                      <div className="text-[10px] text-emerald-600 font-normal truncate">
                        {shopeeStatus.shop_name} ({shopeeStatus.env})
                      </div>
                    </div>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onConnectShopee();
                      setOpenMenu(null);
                    }}
                    className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors"
                  >
                    <Zap className="w-4 h-4 text-indigo-600" />
                    <div className="flex-1">
                      <div className="font-bold">Hubungkan Toko (OAuth)</div>
                      <div className="text-[10px] text-indigo-500 font-normal">
                        Mode: {shopeeStatus?.env?.toUpperCase() || "SANDBOX"}
                      </div>
                    </div>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 2. Cetak Resi */}
          <div className="relative">
            <button
              type="button"
              onClick={() => toggle("resi")}
              className="btn-tactile flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-bold rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/90 shadow-xs"
            >
              <Printer className="w-3.5 h-3.5 stroke-[2.2]" />
              <span>Cetak Resi</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Printer Siap" />
              <ChevronDown className="w-3 h-3 text-indigo-400" />
            </button>

            {openMenu === "resi" && (
              <div className="absolute right-0 mt-1.5 w-60 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-50">
                <div className="px-3 py-1.5 border-b border-slate-100 text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">
                  Thermal 80mm Studio
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onDirectPrintLatestResi();
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-800 transition-colors"
                >
                  <Zap className="w-4 h-4 text-indigo-600 shrink-0" />
                  <div className="flex-1">
                    <div className="font-bold flex items-center gap-1.5">
                      Cetak &amp; Hapus Resi
                      <span className="px-1.5 py-0.2 rounded-full text-[9px] bg-indigo-100 text-indigo-700 font-mono">1-Klik</span>
                    </div>
                    <div className="text-[10px] text-slate-400 font-normal">Cetak thermal lalu hapus file PDF</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenResiModal();
                    setOpenMenu(null);
                  }}
                  className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-800 transition-colors"
                >
                  <FolderClock className="w-4 h-4 text-indigo-600 shrink-0" />
                  <div className="flex-1">
                    <div className="font-bold">Daftar & Upload Resi</div>
                    <div className="text-[10px] text-slate-400 font-normal">Lihat riwayat PDF & anti-double scan</div>
                  </div>
                </button>
                <a
                  href="/thermal-card"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setOpenMenu(null)}
                  className="flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-800 transition-colors border-t border-slate-100 mt-1 pt-1.5"
                >
                  <Tag className="w-4 h-4 text-slate-500 shrink-0" />
                  <div className="flex-1">
                    <div className="font-bold">Stiker Terima Kasih</div>
                    <div className="text-[10px] text-slate-400 font-normal">Desain stiker roll thermal 80mm</div>
                  </div>
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              </div>
            )}
          </div>

      {/* 3. Menu Alat & Ekspor */}
      <div className="relative">
        <button
          type="button"
          onClick={() => toggle("more")}
          className="btn-tactile p-2 text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 rounded-xl border border-slate-200 shadow-xs"
          title="Pengaturan & Ekspor Laporan"
        >
          <MoreVertical className="w-4 h-4" />
        </button>

        {openMenu === "more" && (
          <div className="absolute right-0 mt-1.5 w-52 rounded-2xl bg-white border border-slate-200 shadow-xl py-1.5 z-50">
            <button
              type="button"
              onClick={() => {
                onOpenSettingsModal();
                setOpenMenu(null);
              }}
              className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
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
              className="w-full text-left flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Download className="w-4 h-4 text-slate-500" />
              <span>Export Laporan Excel</span>
            </button>
          </div>
        )}
      </div>

      {/* 4. CTA Primer: Sync Live / Hubungkan Shopee */}
      {shopeeStatus?.connected ? (
        <button
          type="button"
          onClick={onSyncLive}
          disabled={syncingLive}
          className="btn-tactile flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 text-white hover:from-emerald-700 hover:to-emerald-800 shadow-sm shadow-emerald-600/25 shrink-0 disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncingLive ? "animate-spin" : ""}`} />
          <span>{syncingLive ? "Menarik..." : "Sync Live"}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onConnectShopee}
          className="btn-tactile flex items-center gap-1.5 px-3 sm:px-4 py-2 text-xs font-bold rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-white hover:from-amber-600 hover:to-amber-700 shadow-sm shadow-amber-500/25 shrink-0"
        >
          <Zap className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Hubungkan Shopee</span>
        </button>
      )}
        </div>
      </div>
    </header>
  );
}

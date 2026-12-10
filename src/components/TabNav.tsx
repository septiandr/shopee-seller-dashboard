import { Receipt, Calculator, Target } from "lucide-react";
import type { TabId } from "../types";

interface TabNavProps {
  activeTab: TabId;
  ordersCount: number;
  onSelectTab: (tab: TabId) => void;
}

export function TabNav({ activeTab, ordersCount, onSelectTab }: TabNavProps) {
  const activeCls = "bg-white text-slate-900 shadow-sm border border-slate-200/90 font-bold";
  const inactiveCls = "text-slate-600 hover:text-slate-900 hover:bg-white/60 font-semibold";

  return (
    <div className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-16 z-30 shadow-xs">
      <div className="w-full px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-3">
        <div className="inline-flex items-center bg-slate-100/90 p-1 rounded-2xl border border-slate-200/80 gap-1 overflow-x-auto max-w-full shadow-inner">
          <button
            type="button"
            onClick={() => onSelectTab("orders")}
            className={`btn-tactile px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm rounded-xl flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === "orders" ? activeCls : inactiveCls
            }`}
          >
            <Receipt className="w-4 h-4 text-amber-600" />
            <span>Pesanan & Penjualan</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 text-amber-800 font-bold font-mono-num">
              {ordersCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab("bookkeeping")}
            className={`btn-tactile px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm rounded-xl flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === "bookkeeping" ? activeCls : inactiveCls
            }`}
          >
            <Calculator className="w-4 h-4 text-emerald-600" />
            <span>Pembukuan (P&L)</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-100 text-emerald-800 font-bold font-mono-num">
              Laba Bersih
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab("ads")}
            className={`btn-tactile px-3.5 sm:px-4 py-1.5 text-xs sm:text-sm rounded-xl flex items-center gap-2 transition-all whitespace-nowrap ${
              activeTab === "ads" ? activeCls : inactiveCls
            }`}
          >
            <Target className="w-4 h-4 text-orange-600" />
            <span>Iklan & ROAS</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-orange-100 text-orange-800 font-bold font-mono-num">
              GMV Max
            </span>
          </button>
        </div>

        <div className="hidden lg:flex items-center gap-2.5 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-600 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Auto-Sync Folder</span>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50/70 border border-indigo-200/70 text-indigo-700 font-medium">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            <span>
              Printer: <strong className="text-indigo-900 font-mono">80mm Roll</strong>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

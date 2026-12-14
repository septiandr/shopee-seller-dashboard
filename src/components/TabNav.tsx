import { Receipt, Calculator, Target } from "lucide-react";
import type { TabId } from "../types";

interface TabNavProps {
  activeTab: TabId;
  ordersCount: number;
  onSelectTab: (tab: TabId) => void;
}

export function TabNav({ activeTab, ordersCount, onSelectTab }: TabNavProps) {
  const activeCls = "text-slate-900 border-b-2 border-slate-900 font-bold";
  const inactiveCls = "text-slate-500 hover:text-slate-800 border-b-2 border-transparent font-medium";

  return (
    <div className="md:hidden w-full border-b border-slate-200 bg-white sticky top-14 z-30">
      <div className="w-full px-4 flex items-center gap-5 overflow-x-auto">
        <button
          type="button"
          onClick={() => onSelectTab("orders")}
          className={`py-2.5 text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === "orders" ? activeCls : inactiveCls
          }`}
        >
          <Receipt className="w-3.5 h-3.5" />
          <span>Pesanan ({ordersCount})</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("bookkeeping")}
          className={`py-2.5 text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === "bookkeeping" ? activeCls : inactiveCls
          }`}
        >
          <Calculator className="w-3.5 h-3.5" />
          <span>Pembukuan</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab("ads")}
          className={`py-2.5 text-xs inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === "ads" ? activeCls : inactiveCls
          }`}
        >
          <Target className="w-3.5 h-3.5" />
          <span>Iklan &amp; ROAS</span>
        </button>
      </div>
    </div>
  );
}

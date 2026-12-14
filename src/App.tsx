import { useCallback, useEffect, useState } from "react";
import { Header } from "./components/Header";
import { TabNav } from "./components/TabNav";
import { OrdersTab, type OrdersFilterState } from "./components/OrdersTab";
import { BookkeepingTab, type ExpenseFilterState } from "./components/BookkeepingTab";
import { AdsTab } from "./components/AdsTab";
import { DetailModal, ExpenseModal, ResiModal, SettingsModal } from "./components/Modals";
import { ProductConverterModal } from "./components/ProductConverterModal";
import { BulkPrintPreviewModal } from "./components/BulkPrintPreviewModal";
import { PrintResiPage } from "./pages/PrintResiPage";
import { ThermalCardPage } from "./pages/ThermalCardPage";
import { apiJson } from "./lib/api";
import type {
  AdsChartsResponse,
  AdsHistoryResponse,
  AdsStatsResponse,
  AppSettings,
  ChartsResponse,
  ExpenseRecord,
  ExpensesResponse,
  OrderRecord,
  OrdersResponse,
  PnlResponse,
  ResiFileInfo,
  ResiStatusResponse,
  ShopeeStatusResponse,
  StatsResponse,
  TabId,
  ToastItem,
} from "./types";

function DashboardApp() {
  const [activeTab, setActiveTab] = useState<TabId>("orders");
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Orders & Analytics state
  const [orderFilters, setOrderFilters] = useState<OrdersFilterState>({
    period: "all",
    bolt: "all",
    model: "all",
    province: "all",
    status: "all",
    search: "",
    page: 1,
  });
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [charts, setCharts] = useState<ChartsResponse | null>(null);
  const [ordersData, setOrdersData] = useState<OrdersResponse | null>(null);

  // Bookkeeping state
  const [expenseFilters, setExpenseFilters] = useState<ExpenseFilterState>({
    period: "all",
    category: "all",
    search: "",
  });
  const [debouncedExpSearch, setDebouncedExpSearch] = useState("");
  const [pnlData, setPnlData] = useState<PnlResponse | null>(null);
  const [expensesData, setExpensesData] = useState<ExpensesResponse | null>(null);

  // Ads state
  const [adsPeriod, setAdsPeriod] = useState("all");
  const [adsStats, setAdsStats] = useState<AdsStatsResponse | null>(null);
  const [adsHistory, setAdsHistory] = useState<AdsHistoryResponse | null>(null);
  const [adsCharts, setAdsCharts] = useState<AdsChartsResponse | null>(null);

  // Sync & Modals
  const [syncingLive, setSyncingLive] = useState(false);
  const [shippingBulk, setShippingBulk] = useState(false);
  const [shopeeStatus, setShopeeStatus] = useState<ShopeeStatusResponse | null>(null);
  const [selectedShopId, setSelectedShopId] = useState<string>("all");
  const [detailOrder, setDetailOrder] = useState<OrderRecord | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [productConverterOpen, setProductConverterOpen] = useState(false);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseRecord | null>(null);

  // Resi modal
  const [resiOpen, setResiOpen] = useState(false);
  const [resiStatus, setResiStatus] = useState<ResiStatusResponse | null>(null);
  const [resiFiles, setResiFiles] = useState<ResiFileInfo[]>([]);
  const [resiLoading, setResiLoading] = useState(false);
  const [includeCard, setIncludeCard] = useState(true);
  const [autoDeleteResi, setAutoDeleteResi] = useState(true);
  const [resiThreshold, setResiThreshold] = useState(150);
  const [printingFile, setPrintingFile] = useState<string | null>(null);
  const [bulkPreviewFiles, setBulkPreviewFiles] = useState<string[]>([]);
  const [bulkPrinting, setBulkPrinting] = useState(false);

  const showToast = useCallback((message: string, type: ToastItem["type"] = "info") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  // Debounce searches
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(orderFilters.search), 300);
    return () => clearTimeout(t);
  }, [orderFilters.search]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedExpSearch(expenseFilters.search), 300);
    return () => clearTimeout(t);
  }, [expenseFilters.search]);

  const loadOrdersSection = useCallback(async () => {
    const q = new URLSearchParams({
      period: orderFilters.period,
      bolt: orderFilters.bolt,
      model: orderFilters.model,
      province: orderFilters.province,
      status: orderFilters.status,
      shop_id: selectedShopId,
      search: debouncedSearch,
      page: String(orderFilters.page),
      limit: "50",
    });
    const chartQ = new URLSearchParams({
      period: orderFilters.period,
      status: orderFilters.status,
      province: orderFilters.province,
      shop_id: selectedShopId,
    });
    try {
      const [s, c, o] = await Promise.all([
        apiJson<StatsResponse>(`/api/stats?${q}`),
        apiJson<ChartsResponse>(`/api/charts?${chartQ}`),
        apiJson<OrdersResponse>(`/api/orders?${q}`),
      ]);
      setStats(s);
      setCharts(c);
      setOrdersData(o);
    } catch (err) {
      showToast(`Gagal memuat data pesanan: ${String(err)}`, "error");
    }
  }, [orderFilters.period, orderFilters.bolt, orderFilters.model, orderFilters.province, orderFilters.status, orderFilters.page, selectedShopId, debouncedSearch, showToast]);

  const loadBookkeepingSection = useCallback(async () => {
    const q = new URLSearchParams({
      period: expenseFilters.period,
      category: expenseFilters.category,
      shop_id: selectedShopId,
      search: debouncedExpSearch,
    });
    try {
      const [pnl, exp] = await Promise.all([
        apiJson<PnlResponse>(`/api/bookkeeping/pnl?period=${expenseFilters.period}&shop_id=${encodeURIComponent(selectedShopId)}`),
        apiJson<ExpensesResponse>(`/api/expenses?${q}`),
      ]);
      setPnlData(pnl);
      setExpensesData(exp);
    } catch (err) {
      showToast(`Gagal memuat pembukuan: ${String(err)}`, "error");
    }
  }, [expenseFilters.period, expenseFilters.category, selectedShopId, debouncedExpSearch, showToast]);

  const loadAdsSection = useCallback(async () => {
    try {
      const [st, hist, ch] = await Promise.all([
        apiJson<AdsStatsResponse>(`/api/ads/stats?shop_id=${encodeURIComponent(selectedShopId)}`),
        apiJson<AdsHistoryResponse>(`/api/ads/history?period=${encodeURIComponent(adsPeriod)}&shop_id=${encodeURIComponent(selectedShopId)}`),
        apiJson<AdsChartsResponse>(`/api/ads/charts?shop_id=${encodeURIComponent(selectedShopId)}`),
      ]);
      setAdsStats(st);
      setAdsHistory(hist);
      setAdsCharts(ch);
    } catch (err) {
      showToast(`Gagal memuat data iklan: ${String(err)}`, "error");
    }
  }, [adsPeriod, selectedShopId, showToast]);

  const loadResiInfo = useCallback(async () => {
    setResiLoading(true);
    try {
      const [st, fl] = await Promise.all([
        apiJson<ResiStatusResponse>("/api/resi/status"),
        apiJson<{ status: string; files: ResiFileInfo[] }>("/api/resi/files"),
      ]);
      setResiStatus(st);
      setResiFiles(fl.files || []);
    } catch {
      // ignore
    } finally {
      setResiLoading(false);
    }
  }, []);

  const loadShopeeStatus = useCallback(async () => {
    try {
      const st = await apiJson<ShopeeStatusResponse>("/api/shopee/status");
      setShopeeStatus(st);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadOrdersSection();
  }, [loadOrdersSection]);

  useEffect(() => {
    loadResiInfo();
    loadShopeeStatus();
  }, [loadResiInfo, loadShopeeStatus]);

  useEffect(() => {
    if (activeTab === "bookkeeping") loadBookkeepingSection();
    else if (activeTab === "ads") loadAdsSection();
  }, [activeTab, loadBookkeepingSection, loadAdsSection]);

  const handleConnectShopee = async () => {
    try {
      const res = await apiJson<{ status: string; url: string }>("/api/shopee/auth-url");
      if (res.url) {
        window.open(res.url, "_blank", "noopener,noreferrer");
        showToast("Membuka halaman otorisasi Shopee Open Platform...", "info");
      }
    } catch (err) {
      showToast(`Gagal membuat link otorisasi: ${String(err)}`, "error");
    }
  };

  const handleSyncLive = async () => {
    setSyncingLive(true);
    showToast("Menarik pesanan live dari Shopee Open Platform...", "info");
    try {
      const res = await apiJson<{
        status: string;
        total_orders?: number;
        inserted?: number;
        updated?: number;
        message?: string;
        ads?: { total_campaigns?: number; inserted?: number; updated?: number };
      }>("/api/shopee/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: 14, shop_id: selectedShopId }),
      });
      await Promise.all([loadOrdersSection(), loadBookkeepingSection(), loadAdsSection()]);
      const adsInfo = res.ads?.total_campaigns ? ` | Iklan: ${res.ads.total_campaigns} campaign` : "";
      showToast(
        (res.message || `Live Sync: ${res.total_orders || 0} pesanan (${res.inserted || 0} baru, ${res.updated || 0} update)`) + adsInfo,
        "success"
      );
    } catch (err) {
      showToast(`Gagal Live Sync: ${String(err)}`, "error");
    } finally {
      setSyncingLive(false);
    }
  };

  const handleOpenShopeePage = async (target: "order" | "ads" | "finance") => {
    try {
      const res = await apiJson<{ status: string; message: string }>("/api/open-shopee-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      showToast(res.message, res.status === "success" ? "success" : "error");
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  const handlePrintResiBle = async (filename: string, forceAutoDelete?: boolean) => {
    setPrintingFile(filename);
    const shouldDelete = forceAutoDelete !== undefined ? forceAutoDelete : autoDeleteResi;
    showToast(`Mengirim ${filename} ke printer thermal BLE...`, "info");
    try {
      const res = await apiJson<{ status: string; deleted?: boolean; message: string }>("/api/resi/print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename,
          include_card: includeCard,
          threshold: resiThreshold,
          auto_delete: shouldDelete,
        }),
      });
      if (res.status === "success") {
        showToast(res.message, "success");
        await loadResiInfo();
      } else {
        showToast(res.message, "error");
      }
    } catch (err) {
      showToast(`Gagal cetak: ${String(err)}`, "error");
    } finally {
      setPrintingFile(null);
    }
  };

  const handleDeleteResi = async (filename: string) => {
    try {
      const res = await apiJson<{ status: string; message: string }>(
        `/api/resi/file/${encodeURIComponent(filename)}`,
        { method: "DELETE" }
      );
      showToast(res.message, res.status === "success" ? "success" : "error");
      await loadResiInfo();
    } catch (err) {
      showToast(`Gagal hapus resi: ${String(err)}`, "error");
    }
  };

  const handleBulkShipAndPrint = async (orderNos: string[], method: "pickup" | "dropoff") => {
    setShippingBulk(true);
    showToast(`Mengatur pengiriman ${orderNos.length} pesanan & mengunduh resi...`, "info");
    try {
      const res = await apiJson<{ status: string; message: string; files?: string[] }>("/api/shopee/ship-and-download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_sns: orderNos, method }),
      });
      if (res.status !== "success") {
        showToast(res.message || "Gagal atur pengiriman massal", "error");
        return;
      }
      showToast(res.message, "success");
      if (res.files && res.files.length > 0) {
        setBulkPreviewFiles(res.files);
      }
      await Promise.all([loadOrdersSection(), loadResiInfo()]);
    } catch (err) {
      showToast(`Gagal atur pengiriman: ${String(err)}`, "error");
    } finally {
      setShippingBulk(false);
    }
  };

  const handleConfirmBulkPrint = async (filesToPrint: string[]) => {
    setBulkPrinting(true);
    try {
      for (const f of filesToPrint) {
        await handlePrintResiBle(f, autoDeleteResi);
      }
      setBulkPreviewFiles([]);
      await Promise.all([loadOrdersSection(), loadResiInfo()]);
    } finally {
      setBulkPrinting(false);
    }
  };

  const handleDirectPrintLatestResi = async () => {
    showToast("Memeriksa file resi terbaru...", "info");
    try {
      const data = await apiJson<{ files: ResiFileInfo[] }>("/api/resi/files");
      if (!data.files || data.files.length === 0) {
        showToast("Belum ada file resi PDF di folder resi/", "warning");
        return;
      }
      await handlePrintResiBle(data.files[0].filename, true);
    } catch (err) {
      showToast(`Gagal memuat resi: ${String(err)}`, "error");
    }
  };

  const handleUploadResi = async (file: File) => {
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await apiJson<{ status: string; message: string }>("/api/resi/upload", {
        method: "POST",
        body: fd,
      });
      showToast(res.message, res.status === "success" ? "success" : "error");
      await loadResiInfo();
    } catch (err) {
      showToast(`Gagal upload resi: ${String(err)}`, "error");
    }
  };

  const handleOpenSettings = async () => {
    try {
      const cfg = await apiJson<AppSettings>("/api/settings");
      setSettings(cfg);
      setSettingsOpen(true);
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  const handleSaveSettings = async (patch: Partial<AppSettings>) => {
    try {
      await apiJson("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      setSettingsOpen(false);
      showToast("Pengaturan HPP & folder disimpan, data dihitung ulang!", "success");
      await Promise.all([loadOrdersSection(), loadBookkeepingSection()]);
    } catch (err) {
      showToast(`Gagal menyimpan pengaturan: ${String(err)}`, "error");
    }
  };

  const handleSaveExpense = async (payload: {
    id?: number;
    expense_date: string;
    category: string;
    title: string;
    amount: number;
    notes: string;
  }) => {
    try {
      if (payload.id) {
        await apiJson(`/api/expenses/${payload.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast("Catatan biaya diperbarui!", "success");
      } else {
        await apiJson("/api/expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        showToast("Biaya baru berhasil dicatat!", "success");
      }
      setExpenseModalOpen(false);
      setEditingExpense(null);
      await loadBookkeepingSection();
    } catch (err) {
      showToast(`Gagal menyimpan biaya: ${String(err)}`, "error");
    }
  };

  const handleDeleteExpense = async (id: number) => {
    if (!window.confirm("Hapus catatan biaya ini?")) return;
    try {
      await apiJson(`/api/expenses/${id}`, { method: "DELETE" });
      showToast("Biaya dihapus", "success");
      await loadBookkeepingSection();
    } catch (err) {
      showToast(String(err), "error");
    }
  };

  const handleUpdateTargetRoas = async (productId: string, adId: number, targetRoas: number) => {
    try {
      await apiJson("/api/ads/target-roas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id: productId, id: adId, target_roas: targetRoas }),
      });
      showToast(`Target ROAS produk ${productId} disimpan: ${targetRoas}x`, "success");
      await loadAdsSection();
    } catch (err) {
      showToast(`Gagal simpan Target ROAS: ${String(err)}`, "error");
    }
  };

  const handleExportExcel = () => {
    const q = new URLSearchParams({
      period: orderFilters.period,
      status: orderFilters.status,
      model: orderFilters.model,
      bolt: orderFilters.bolt,
    });
    window.location.href = `/api/export?${q}`;
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        activeTab={activeTab}
        ordersCount={stats?.total_orders || 0}
        onSelectTab={setActiveTab}
        syncingLive={syncingLive}
        shopeeStatus={shopeeStatus}
        selectedShopId={selectedShopId}
        onChangeSelectedShopId={(id) => {
          setSelectedShopId(id);
          setOrderFilters((prev) => ({ ...prev, page: 1 }));
        }}
        onSyncLive={handleSyncLive}
        onConnectShopee={handleConnectShopee}
        onOpenShopeePage={handleOpenShopeePage}
        onDirectPrintLatestResi={handleDirectPrintLatestResi}
        onOpenResiModal={() => {
          setResiOpen(true);
          loadResiInfo();
        }}
        onOpenSettingsModal={handleOpenSettings}
        onExportExcel={handleExportExcel}
        onOpenProductConverter={() => setProductConverterOpen(true)}
      />

      <TabNav
        activeTab={activeTab}
        ordersCount={stats?.total_orders || 0}
        onSelectTab={setActiveTab}
      />

      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Toasts */}
        <div className="fixed top-20 right-6 z-50 flex flex-col gap-2 pointer-events-none">
          {toasts.map((t) => {
            const cls =
              t.type === "success"
                ? "bg-emerald-600 text-white"
                : t.type === "error"
                ? "bg-rose-600 text-white"
                : t.type === "warning"
                ? "bg-amber-500 text-white"
                : "bg-slate-900 text-white";
            return (
              <div
                key={t.id}
                className={`pointer-events-auto px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg ${cls}`}
              >
                {t.message}
              </div>
            );
          })}
        </div>

        {activeTab === "orders" && (
          <OrdersTab
            stats={stats}
            charts={charts}
            ordersData={ordersData}
            filters={orderFilters}
            resiCount={resiStatus?.resi_files_count ?? resiFiles.length}
            shippingBulk={shippingBulk}
            onFilterChange={(patch) => setOrderFilters((prev) => ({ ...prev, ...patch }))}
            onOpenDetail={setDetailOrder}
            onBulkShipAndPrint={handleBulkShipAndPrint}
          />
        )}

        {activeTab === "bookkeeping" && (
          <BookkeepingTab
            pnlData={pnlData}
            expensesData={expensesData}
            expenseFilters={expenseFilters}
            onExpenseFilterChange={(patch) => setExpenseFilters((prev) => ({ ...prev, ...patch }))}
            onOpenExpenseModal={(exp) => {
              setEditingExpense(exp || null);
              setExpenseModalOpen(true);
            }}
            onDeleteExpense={handleDeleteExpense}
          />
        )}

        {activeTab === "ads" && (
          <AdsTab
            stats={adsStats}
            history={adsHistory}
            charts={adsCharts}
            selectedPeriod={adsPeriod}
            onPeriodChange={setAdsPeriod}
            onUpdateTargetRoas={handleUpdateTargetRoas}
          />
        )}
      </main>

      <ResiModal
        open={resiOpen}
        status={resiStatus}
        files={resiFiles}
        loading={resiLoading}
        includeCard={includeCard}
        autoDelete={autoDeleteResi}
        threshold={resiThreshold}
        printingFile={printingFile}
        onChangeIncludeCard={setIncludeCard}
        onChangeAutoDelete={setAutoDeleteResi}
        onChangeThreshold={setResiThreshold}
        onRefresh={loadResiInfo}
        onOpenWebUI={() => apiJson("/api/resi/open-web", { method: "POST" }).catch(() => {})}
        onUploadResi={handleUploadResi}
        onPrintBle={(fname) => handlePrintResiBle(fname)}
        onDeleteResi={handleDeleteResi}
        onClose={() => setResiOpen(false)}
      />

      <DetailModal order={detailOrder} onClose={() => setDetailOrder(null)} />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onSave={handleSaveSettings}
        onClose={() => setSettingsOpen(false)}
      />

      <ExpenseModal
        open={expenseModalOpen}
        editing={editingExpense}
        onSave={handleSaveExpense}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
      />

      <ProductConverterModal
        open={productConverterOpen}
        onClose={() => setProductConverterOpen(false)}
        onNotify={(msg, type) => showToast(msg, type)}
      />

      <BulkPrintPreviewModal
        open={bulkPreviewFiles.length > 0}
        files={bulkPreviewFiles}
        includeCard={includeCard}
        autoDelete={autoDeleteResi}
        threshold={resiThreshold}
        printing={bulkPrinting}
        onChangeIncludeCard={setIncludeCard}
        onChangeAutoDelete={setAutoDeleteResi}
        onChangeThreshold={setResiThreshold}
        onConfirmPrint={handleConfirmBulkPrint}
        onClose={() => setBulkPreviewFiles([])}
      />
    </div>
  );
}

export default function App() {
  const pathname = window.location.pathname;
  if (pathname === "/print-resi" || pathname === "/static/print-resi.html") {
    return <PrintResiPage />;
  }
  if (pathname === "/thermal-card" || pathname === "/static/thermal-card.html") {
    return <ThermalCardPage />;
  }
  return <DashboardApp />;
}

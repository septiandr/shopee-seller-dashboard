import fs from "node:fs";
import path from "node:path";
import { BASE_DIR, initAllTables, loadConfig } from "./db";
import { handleLedgerApi } from "./routes/ledger";
import { handleResiApi } from "./resi";
import { getShopeeAuth, handleShopeeApi, syncAllShopsAds, syncAllShopsOrders } from "./shopee";
import { handleProductConverterApi } from "./product_converter";

initAllTables();

const DIST_DIR = path.join(BASE_DIR, "dist");
const cfg = loadConfig();
const port = Number(process.env.PORT || cfg.port || 8000);

// Auto-sync Shopee Live Orders & Ads every 15 minutes
const AUTO_SYNC_INTERVAL_MS = 15 * 60 * 1000;
setInterval(async () => {
  if (!getShopeeAuth()) return;
  try {
    const ordersRes = await syncAllShopsOrders(14);
    const adsRes = await syncAllShopsAds(14);
    console.log(`[Auto-Sync] Orders: ${ordersRes.total_orders}, Ads: ${adsRes.total_campaigns} campaigns`);
  } catch (err) {
    console.error("[Auto-Sync] Error:", err);
  }
}, AUTO_SYNC_INTERVAL_MS);

const server = Bun.serve({
  port,
  hostname: "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url);
    const pathname = url.pathname;

    // 1. API Routes
    if (pathname.startsWith("/api/")) {
      try {
        const resiResp = await handleResiApi(req, url);
        if (resiResp) return resiResp;

        const productConvResp = await handleProductConverterApi(req, url);
        if (productConvResp) return productConvResp;

        const shopeeResp = await handleShopeeApi(req, url);
        if (shopeeResp) return shopeeResp;

        const ledgerResp = await handleLedgerApi(req, url);
        if (ledgerResp) return ledgerResp;

        return new Response(JSON.stringify({ detail: "Not Found" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      } catch (err) {
        console.error("API Error:", err);
        return new Response(JSON.stringify({ detail: String(err) }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    // 2. Serve built Vite React assets from dist/
    if (fs.existsSync(DIST_DIR)) {
      const safeRelPath = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, "");
      const candidate = path.join(DIST_DIR, safeRelPath);
      if (pathname !== "/" && fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return new Response(Bun.file(candidate), {
          headers: pathname.endsWith(".js") || pathname.endsWith(".html")
            ? { "Cache-Control": "no-cache, no-store, must-revalidate" }
            : {},
        });
      }

      // SPA fallback for /, /print-resi, /thermal-card, etc.
      const indexHtml = path.join(DIST_DIR, "index.html");
      if (fs.existsSync(indexHtml)) {
        return new Response(Bun.file(indexHtml), {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-cache, no-store, must-revalidate",
          },
        });
      }
    }

    return new Response("Frontend belum di-build. Jalankan: bun run build", { status: 404 });
  },
});

console.log(`🚀 Server Bun Pembukuan Shopee aktif di http://127.0.0.1:${server.port}`);

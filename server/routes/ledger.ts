import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { BASE_DIR, getDb, initAllTables, loadConfig, nowLocalTimestamp, saveConfig, todayLocalDate } from "../db";
import { importExcelFile, recalculateAllOrders, syncWatchFolder } from "../importers/orders";
import { importAdsCsvFile, syncAdsWatchFolder, updateAdTargetRoas } from "../importers/ads";
import { importBalanceReportFile, syncTransaksiWatchFolders } from "../importers/transaksi";
import { getShopeeAuth, updateShopeeProductTargetRoas } from "../shopee";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function buildFilterClauses(url: URL) {
  const period = url.searchParams.get("period") || "all";
  const date_from = url.searchParams.get("date_from");
  const date_to = url.searchParams.get("date_to");
  const status = url.searchParams.get("status") || "all";
  const model = url.searchParams.get("model") || "all";
  const bolt = url.searchParams.get("bolt") || "all";
  const province = url.searchParams.get("province") || "all";
  const city = url.searchParams.get("city") || "all";
  const shopId = url.searchParams.get("shop_id") || "all";
  const search = url.searchParams.get("search");

  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (period === "today") {
    clauses.push("substr(order_created_at, 1, 10) = ?");
    params.push(todayLocalDate(0));
  } else if (period === "yesterday") {
    clauses.push("substr(order_created_at, 1, 10) = ?");
    params.push(todayLocalDate(-1));
  } else if (period === "7days") {
    clauses.push("substr(order_created_at, 1, 10) >= ?");
    params.push(todayLocalDate(-7));
  } else if (period === "30days") {
    clauses.push("substr(order_created_at, 1, 10) >= ?");
    params.push(todayLocalDate(-30));
  } else if (period === "custom" || date_from || date_to) {
    if (date_from) {
      clauses.push("substr(order_created_at, 1, 10) >= ?");
      params.push(date_from);
    }
    if (date_to) {
      clauses.push("substr(order_created_at, 1, 10) <= ?");
      params.push(date_to);
    }
  }

  if (status && status.toLowerCase() !== "all") {
    clauses.push("order_status = ?");
    params.push(status);
  }
  if (model && model.toLowerCase() !== "all") {
    clauses.push("model_type = ?");
    params.push(model);
  }
  if (bolt && bolt.toLowerCase() !== "all" && bolt !== "") {
    clauses.push("has_bolt = ?");
    params.push(Number(bolt));
  }
  if (province && province.toLowerCase() !== "all") {
    clauses.push("province = ?");
    params.push(province);
  }
  if (city && city.toLowerCase() !== "all") {
    clauses.push("city = ?");
    params.push(city);
  }
  if (shopId && shopId.toLowerCase() !== "all") {
    clauses.push("shop_id = ?");
    params.push(shopId);
  }
  if (search && search.trim()) {
    const term = `%${search.trim()}%`;
    clauses.push(`(
      order_no LIKE ? OR tracking_no LIKE ? OR buyer_username LIKE ? OR
      recipient_name LIKE ? OR city LIKE ? OR province LIKE ? OR
      raw_address LIKE ? OR variation_name LIKE ?
    )`);
    for (let i = 0; i < 8; i++) params.push(term);
  }

  const whereSql = clauses.length > 0 ? " WHERE " + clauses.join(" AND ") : "";
  return { whereSql, params };
}

function appendCondition(whereSql: string, extraCond: string): string {
  return whereSql ? `${whereSql} AND ${extraCond}` : ` WHERE ${extraCond}`;
}

function buildExpenseFilter(url: URL) {
  const period = url.searchParams.get("period") || "all";
  const date_from = url.searchParams.get("date_from");
  const date_to = url.searchParams.get("date_to");
  const category = url.searchParams.get("category") || "all";
  const shopId = url.searchParams.get("shop_id") || "all";
  const search = url.searchParams.get("search");

  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (period === "today") {
    clauses.push("expense_date = ?");
    params.push(todayLocalDate(0));
  } else if (period === "yesterday") {
    clauses.push("expense_date = ?");
    params.push(todayLocalDate(-1));
  } else if (period === "7days") {
    clauses.push("expense_date >= ?");
    params.push(todayLocalDate(-7));
  } else if (period === "30days") {
    clauses.push("expense_date >= ?");
    params.push(todayLocalDate(-30));
  } else if (period === "custom" || date_from || date_to) {
    if (date_from) {
      clauses.push("expense_date >= ?");
      params.push(date_from);
    }
    if (date_to) {
      clauses.push("expense_date <= ?");
      params.push(date_to);
    }
  }

  if (category && category.toLowerCase() !== "all") {
    clauses.push("category = ?");
    params.push(category);
  }
  if (shopId && shopId.toLowerCase() !== "all") {
    clauses.push("shop_id = ?");
    params.push(shopId);
  }
  if (search && search.trim()) {
    const term = `%${search.trim()}%`;
    clauses.push("(title LIKE ? OR notes LIKE ? OR category LIKE ?)");
    params.push(term, term, term);
  }

  const whereSql = clauses.length > 0 ? " WHERE " + clauses.join(" AND ") : "";
  return { whereSql, params };
}

const SHOPEE_URLS: Record<string, string> = {
  order: "https://seller.shopee.co.id/portal/sale/order",
  ads: "https://seller.shopee.co.id/portal/marketing/pas/index?source_page_id=1&view_mode=classic&type=new_cpc_homepage",
  finance: "https://seller.shopee.co.id/portal/finance/wallet/shopeepay",
};

export function getBraveProfileDir(profileName = "sdrisanggalih"): string {
  const localStateFile = path.join(
    process.env.HOME || "",
    "Library/Application Support/BraveSoftware/Brave-Browser/Local State"
  );
  if (fs.existsSync(localStateFile)) {
    try {
      const data = JSON.parse(fs.readFileSync(localStateFile, "utf-8"));
      const profiles = data?.profile?.info_cache || {};
      for (const [folder, info] of Object.entries(profiles)) {
        if ((info as { name?: string })?.name === profileName) {
          return folder;
        }
      }
    } catch {
      // ignore
    }
  }
  return "Profile 9";
}

export async function handleLedgerApi(req: Request, url: URL): Promise<Response | null> {
  const pathname = url.pathname;
  const method = req.method.toUpperCase();
  const db = getDb();

  if (pathname === "/api/stats" && method === "GET") {
    const { whereSql, params } = buildFilterClauses(url);
    const row = db.query(`
      SELECT
        COUNT(DISTINCT order_no) as total_orders,
        COUNT(id) as total_items,
        COALESCE(SUM(qty), 0) as total_cover_qty,
        COALESCE(SUM(CASE WHEN has_bolt = 1 THEN qty ELSE 0 END), 0) as total_bolt_qty,
        COALESCE(SUM(CASE WHEN has_bolt = 0 THEN qty ELSE 0 END), 0) as total_tanpa_baut_qty,
        COALESCE(SUM(subtotal), 0) as total_omzet,
        COALESCE(SUM(shopee_admin_fee), 0) as total_admin_fee,
        COALESCE(SUM(shopee_process_fee), 0) as total_process_fee,
        COALESCE(SUM(shopee_gratis_ongkir_xtra), 0) as total_gratis_ongkir_xtra,
        COALESCE(SUM(shopee_promo_fee), 0) as total_promo_fee,
        COALESCE(SUM(shopee_pph22), 0) as total_pph22,
        COALESCE(SUM(total_shopee_deductions), 0) as total_shopee_deductions,
        COALESCE(SUM(net_payout), 0) as total_net_payout,
        COALESCE(SUM(total_hpp), 0) as total_hpp,
        COALESCE(SUM(total_hpp_cover), 0) as total_hpp_cover,
        COALESCE(SUM(total_hpp_bolt), 0) as total_hpp_bolt,
        COALESCE(SUM(profit), 0) as total_profit
      FROM orders
      ${whereSql}
    `).get(...params) as Record<string, number>;

    const total_omzet = row.total_omzet || 0;
    const total_profit = row.total_profit || 0;
    const total_orders = row.total_orders || 0;

    const statusRows = db.query(`SELECT order_status, COUNT(*) as cnt FROM orders ${whereSql} GROUP BY order_status`).all(...params) as { order_status: string; cnt: number }[];
    const status_breakdown: Record<string, number> = {};
    for (const r of statusRows) {
      if (r.order_status) status_breakdown[r.order_status] = r.cnt;
    }

    const model_breakdown = db.query(`SELECT model_type, SUM(qty) as total_qty, SUM(profit) as total_profit FROM orders ${whereSql} GROUP BY model_type`).all(...params);
    const boltRows = db.query(`SELECT has_bolt, SUM(qty) as total_qty, SUM(profit) as total_profit FROM orders ${whereSql} GROUP BY has_bolt`).all(...params) as { has_bolt: number; total_qty: number; total_profit: number }[];
    const bolt_breakdown = boltRows.map((r) => ({
      label: r.has_bolt === 1 ? "Dengan Baut (+2.000)" : "Tanpa Baut",
      qty: r.total_qty,
      profit: r.total_profit,
    }));

    const provRows = db.query("SELECT DISTINCT province FROM orders WHERE province IS NOT NULL AND province != '' ORDER BY province").all() as { province: string }[];

    return json({
      ...row,
      avg_margin_pct: total_omzet > 0 ? Number(((total_profit / total_omzet) * 100).toFixed(2)) : 0.0,
      avg_profit_per_order: total_orders > 0 ? Number((total_profit / total_orders).toFixed(2)) : 0.0,
      status_breakdown,
      model_breakdown,
      bolt_breakdown,
      available_provinces: provRows.map((r) => r.province),
    });
  }

  if (pathname === "/api/orders" && method === "GET") {
    const { whereSql, params } = buildFilterClauses(url);
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const limit = Math.max(1, Number(url.searchParams.get("limit") || 50));
    const allowedSortCols = new Set([
      "order_created_at", "order_no", "qty", "subtotal", "total_shopee_deductions",
      "net_payout", "total_hpp", "profit", "margin_pct", "order_status", "province", "city",
    ]);
    let sortBy = url.searchParams.get("sort_by") || "order_created_at";
    if (!allowedSortCols.has(sortBy)) sortBy = "order_created_at";
    const sortOrder = (url.searchParams.get("sort_order") || "DESC").toUpperCase() === "ASC" ? "ASC" : "DESC";
    const offset = (page - 1) * limit;

    const countRow = db.query(`SELECT COUNT(*) as total FROM orders ${whereSql}`).get(...params) as { total: number };
    const total = countRow.total;
    const orders = db.query(`SELECT * FROM orders ${whereSql} ORDER BY ${sortBy} ${sortOrder} LIMIT ? OFFSET ?`).all(...params, limit, offset);

    return json({
      orders,
      total,
      page,
      limit,
      total_pages: Math.max(1, Math.ceil(total / limit)),
    });
  }

  if (pathname === "/api/charts" && method === "GET") {
    const { whereSql, params } = buildFilterClauses(url);

    const timeline = db.query(`
      SELECT
        substr(order_created_at, 1, 10) as date,
        COUNT(DISTINCT order_no) as orders_count,
        SUM(qty) as total_qty,
        SUM(subtotal) as omzet,
        SUM(total_shopee_deductions) as deductions,
        SUM(net_payout) as net_payout,
        SUM(total_hpp) as hpp,
        SUM(profit) as profit
      FROM orders
      ${whereSql}
      GROUP BY substr(order_created_at, 1, 10)
      ORDER BY date ASC
    `).all(...params);

    const hourlyWhere = appendCondition(whereSql, "order_created_at IS NOT NULL AND length(order_created_at) >= 13");
    const hourlyRows = db.query(`
      SELECT
        substr(order_created_at, 12, 2) as hour,
        COUNT(DISTINCT order_no) as orders_count,
        SUM(qty) as total_qty,
        SUM(subtotal) as omzet,
        SUM(profit) as profit
      FROM orders
      ${hourlyWhere}
      GROUP BY hour
      ORDER BY hour ASC
    `).all(...params) as { hour: string; orders_count: number; total_qty: number; omzet: number; profit: number }[];

    const hourlyMap = new Map(hourlyRows.map((r) => [r.hour, r]));
    const hourly: typeof hourlyRows = [];
    let bestHourItem = { hour: "-", total_qty: 0 };
    for (let h = 0; h < 24; h++) {
      const hStr = String(h).padStart(2, "0");
      const item = hourlyMap.get(hStr) || { hour: hStr, orders_count: 0, total_qty: 0, omzet: 0, profit: 0 };
      if (item.total_qty > bestHourItem.total_qty) bestHourItem = item;
      hourly.push(item);
    }

    const dowNames = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const dowOrder = [1, 2, 3, 4, 5, 6, 0];
    const dowWhere = appendCondition(whereSql, "order_created_at IS NOT NULL");
    const dowRows = db.query(`
      SELECT
        strftime('%w', order_created_at) as dow,
        COUNT(DISTINCT order_no) as orders_count,
        SUM(qty) as total_qty,
        SUM(subtotal) as omzet,
        SUM(profit) as profit
      FROM orders
      ${dowWhere}
      GROUP BY dow
    `).all(...params) as { dow: string; orders_count: number; total_qty: number; omzet: number; profit: number }[];
    const dowMap = new Map(dowRows.map((r) => [Number(r.dow), r]));
    const days_of_week: { dow: string; day_name: string; orders_count: number; total_qty: number; omzet: number; profit: number }[] = [];
    let bestDayItem = { day_name: "-", total_qty: 0 };
    for (const idx of dowOrder) {
      const name = dowNames[idx];
      const base = dowMap.get(idx) || { dow: String(idx), orders_count: 0, total_qty: 0, omzet: 0, profit: 0 };
      const item = { ...base, day_name: name };
      if (item.total_qty > bestDayItem.total_qty) bestDayItem = item;
      days_of_week.push(item);
    }

    const monthWhere = appendCondition(whereSql, "order_created_at IS NOT NULL AND length(order_created_at) >= 7");
    const monthRows = db.query(`
      SELECT
        substr(order_created_at, 1, 7) as month,
        COUNT(DISTINCT order_no) as orders_count,
        SUM(qty) as total_qty,
        SUM(subtotal) as omzet,
        SUM(total_shopee_deductions) as deductions,
        SUM(net_payout) as net_payout,
        SUM(total_hpp) as hpp,
        SUM(profit) as profit
      FROM orders
      ${monthWhere}
      GROUP BY month
      ORDER BY month ASC
    `).all(...params) as { month: string; orders_count: number; total_qty: number; omzet: number; profit: number; label?: string }[];

    const monthNamesId: Record<string, string> = {
      "01": "Jan", "02": "Feb", "03": "Mar", "04": "Apr", "05": "Mei", "06": "Jun",
      "07": "Jul", "08": "Ags", "09": "Sep", "10": "Okt", "11": "Nov", "12": "Des",
    };
    let bestMonthItem = { label: "-", total_qty: 0 };
    for (const m of monthRows) {
      const [y, mo] = m.month.split("-");
      m.label = y && mo ? `${monthNamesId[mo] || mo} ${y}` : m.month;
      if (m.total_qty > bestMonthItem.total_qty) {
        bestMonthItem = { label: m.label, total_qty: m.total_qty };
      }
    }

    const cityWhere = appendCondition(whereSql, "city IS NOT NULL AND city != ''");
    const cities = db.query(`
      SELECT city, province, COUNT(DISTINCT order_no) as orders_count, SUM(qty) as total_qty, SUM(subtotal) as omzet, SUM(profit) as profit
      FROM orders ${cityWhere}
      GROUP BY city ORDER BY total_qty DESC, omzet DESC LIMIT 10
    `).all(...params) as { city: string; total_qty: number }[];
    const bestCityItem = cities[0] || { city: "-", total_qty: 0 };

    const provWhere = appendCondition(whereSql, "province IS NOT NULL AND province != ''");
    const provinces = db.query(`
      SELECT province, COUNT(DISTINCT order_no) as orders_count, SUM(qty) as total_qty, SUM(subtotal) as omzet, SUM(profit) as profit
      FROM orders ${provWhere}
      GROUP BY province ORDER BY total_qty DESC LIMIT 8
    `).all(...params);

    const top_products = db.query(`
      SELECT
        product_name,
        COUNT(DISTINCT order_no) as orders_count,
        SUM(qty) as total_qty,
        SUM(subtotal) as total_omzet,
        SUM(total_shopee_deductions) as total_deductions,
        SUM(net_payout) as total_net_payout,
        SUM(total_hpp) as total_hpp,
        SUM(profit) as total_profit,
        ROUND(SUM(profit) / NULLIF(SUM(subtotal), 0) * 100, 1) as margin_pct
      FROM orders ${whereSql}
      GROUP BY product_name
      ORDER BY total_qty DESC, total_omzet DESC LIMIT 10
    `).all(...params) as { product_name: string; total_qty: number }[];

    const top_variants = db.query(`
      SELECT
        product_name, variation_name, model_type, has_bolt, pack_type,
        COUNT(DISTINCT order_no) as orders_count,
        SUM(qty) as total_qty,
        SUM(subtotal) as total_omzet,
        SUM(profit) as total_profit,
        ROUND(SUM(profit) / NULLIF(SUM(subtotal), 0) * 100, 1) as margin_pct
      FROM orders ${whereSql}
      GROUP BY product_name, variation_name
      ORDER BY total_qty DESC, total_omzet DESC LIMIT 15
    `).all(...params) as { variation_name: string; total_qty: number }[];

    const models_summary = db.query(`
      SELECT model_type, COUNT(DISTINCT order_no) as orders_count, SUM(qty) as total_qty, SUM(subtotal) as total_omzet, SUM(profit) as total_profit
      FROM orders ${whereSql} GROUP BY model_type ORDER BY total_qty DESC
    `).all(...params);

    const bolts_summary = db.query(`
      SELECT has_bolt, COUNT(DISTINCT order_no) as orders_count, SUM(qty) as total_qty, SUM(subtotal) as total_omzet, SUM(profit) as total_profit
      FROM orders ${whereSql} GROUP BY has_bolt ORDER BY total_qty DESC
    `).all(...params);

    const bestProdItem = top_products[0] || { product_name: "-", total_qty: 0 };
    const bestVarItem = top_variants[0] || { variation_name: "-", total_qty: 0 };

    return json({
      timeline,
      hourly,
      days_of_week,
      monthly: monthRows,
      cities,
      provinces,
      top_products,
      top_variants,
      models_summary,
      bolts_summary,
      best_insights: {
        best_day: bestDayItem.total_qty > 0 ? `${bestDayItem.day_name} (${bestDayItem.total_qty} Unit)` : "-",
        best_hour: bestHourItem.total_qty > 0 ? `Pukul ${bestHourItem.hour}:00 WIB (${bestHourItem.total_qty} Unit)` : "-",
        best_month: bestMonthItem.total_qty > 0 ? `${bestMonthItem.label} (${bestMonthItem.total_qty} Unit)` : "-",
        best_city: bestCityItem.total_qty > 0 ? `${bestCityItem.city} (${bestCityItem.total_qty} Unit)` : "-",
        best_product: bestProdItem.total_qty > 0 ? `${bestProdItem.product_name.slice(0, 35)}... (${bestProdItem.total_qty} Unit)` : "-",
        best_variant: bestVarItem.total_qty > 0 ? `${bestVarItem.variation_name} (${bestVarItem.total_qty} Unit)` : "-",
      },
    });
  }

  // ==================== SHOPEE ADS REST API ====================
  if (pathname === "/api/ads/stats" && method === "GET") {
    initAllTables();
    const shopId = url.searchParams.get("shop_id") || "all";
    const adsWhere = shopId !== "all" ? " WHERE shop_id = ?" : "";
    const adsParams = shopId !== "all" ? [shopId] : [];
    const row = db.query(`
      SELECT
        COUNT(id) as total_campaign_records,
        COUNT(DISTINCT product_id) as total_products,
        COUNT(DISTINCT period_raw) as total_periods,
        COALESCE(SUM(impressions), 0) as total_impressions,
        COALESCE(SUM(clicks), 0) as total_clicks,
        COALESCE(SUM(conversions), 0) as total_conversions,
        COALESCE(SUM(units_sold), 0) as total_units_sold,
        COALESCE(SUM(ad_gmv), 0) as total_ad_gmv,
        COALESCE(SUM(ad_spend), 0) as total_ad_spend
      FROM shopee_ads ${adsWhere}
    `).get(...adsParams) as Record<string, number>;

    const total_gmv = row.total_ad_gmv || 0;
    const total_spend = row.total_ad_spend || 0;
    const total_clicks = row.total_clicks || 0;
    const total_conversions = row.total_conversions || 0;
    const total_impressions = row.total_impressions || 0;

    return json({
      ...row,
      overall_roas: total_spend > 0 ? Number((total_gmv / total_spend).toFixed(2)) : 0.0,
      overall_acos_pct: total_gmv > 0 ? Number(((total_spend / total_gmv) * 100).toFixed(2)) : 0.0,
      overall_ctr_pct: total_impressions > 0 ? Number(((total_clicks / total_impressions) * 100).toFixed(2)) : 0.0,
      overall_cpc: total_clicks > 0 ? Number((total_spend / total_clicks).toFixed(2)) : 0.0,
      overall_cpa: total_conversions > 0 ? Number((total_spend / total_conversions).toFixed(2)) : 0.0,
    });
  }

  if (pathname === "/api/ads/history" && method === "GET") {
    initAllTables();
    const period = url.searchParams.get("period") || "all";
    const productId = url.searchParams.get("product_id") || "all";
    const shopId = url.searchParams.get("shop_id") || "all";
    const allowedCols = new Set(["period_start", "ad_name", "units_sold", "ad_gmv", "ad_spend", "actual_roas", "target_roas", "acos_pct", "clicks"]);
    let sortBy = url.searchParams.get("sort_by") || "period_start";
    if (!allowedCols.has(sortBy)) sortBy = "period_start";
    const sortOrder = (url.searchParams.get("sort_order") || "DESC").toUpperCase() === "ASC" ? "ASC" : "DESC";

    const clauses: string[] = [];
    const params: string[] = [];
    if (period !== "all") {
      clauses.push("period_raw = ?");
      params.push(period);
    }
    if (productId !== "all") {
      clauses.push("product_id = ?");
      params.push(productId);
    }
    if (shopId !== "all") {
      clauses.push("shop_id = ?");
      params.push(shopId);
    }
    const whereSql = clauses.length ? " WHERE " + clauses.join(" AND ") : "";

    const records = db.query(`SELECT * FROM shopee_ads ${whereSql} ORDER BY ${sortBy} ${sortOrder}, id DESC`).all(...params);
    const periods = (db.query("SELECT DISTINCT period_raw FROM shopee_ads ORDER BY period_start DESC").all() as { period_raw: string }[]).map((r) => r.period_raw);
    const products = db.query("SELECT DISTINCT product_id, ad_name FROM shopee_ads").all();

    return json({ records, available_periods: periods, available_products: products });
  }

  if (pathname === "/api/ads/charts" && method === "GET") {
    initAllTables();
    const shopId = url.searchParams.get("shop_id") || "all";
    const adsWhere = shopId !== "all" ? " WHERE shop_id = ?" : "";
    const adsParams = shopId !== "all" ? [shopId] : [];
    const period_trends = db.query(`
      SELECT
        period_raw, period_start,
        SUM(units_sold) as total_units,
        SUM(ad_gmv) as total_gmv,
        SUM(ad_spend) as total_spend,
        ROUND(SUM(ad_gmv) / NULLIF(SUM(ad_spend), 0), 2) as roas,
        ROUND(SUM(ad_spend) * 100.0 / NULLIF(SUM(ad_gmv), 0), 2) as acos_pct
      FROM shopee_ads ${adsWhere}
      GROUP BY period_raw
      ORDER BY period_start ASC
    `).all(...adsParams);

    const roas_correlation = db.query(`
      SELECT id, ad_name, period_raw, target_roas, actual_roas, units_sold, ad_gmv, ad_spend
      FROM shopee_ads ${adsWhere} ORDER BY actual_roas ASC
    `).all(...adsParams);

    const product_performance = db.query(`
      SELECT
        product_id, ad_name,
        MAX(target_roas) as target_roas,
        SUM(units_sold) as total_units,
        SUM(ad_gmv) as total_gmv,
        SUM(ad_spend) as total_spend,
        ROUND(SUM(ad_gmv) / NULLIF(SUM(ad_spend), 0), 2) as avg_roas
      FROM shopee_ads ${adsWhere}
      GROUP BY product_id
      ORDER BY total_gmv DESC
    `).all(...adsParams);

    return json({ period_trends, roas_correlation, product_performance });
  }

  if (pathname === "/api/ads/sync" && method === "POST") {
    const force = url.searchParams.get("force") !== "false";
    return json(syncAdsWatchFolder(force));
  }

  if (pathname === "/api/ads/target-roas" && method === "POST") {
    const data = await req.json() as { id?: number; product_id?: string; target_roas?: number };
    const targetRoas = Number(data.target_roas || 0);
    if (data.product_id) {
      db.query("UPDATE shopee_ads SET target_roas = ? WHERE product_id = ?").run(targetRoas, String(data.product_id));
      const cfg = loadConfig();
      if (!cfg.product_target_roas) cfg.product_target_roas = {};
      cfg.product_target_roas[String(data.product_id)] = targetRoas;
      saveConfig(cfg);
      let remote: Record<string, unknown> | null = null;
      if (getShopeeAuth() && targetRoas > 0) {
        try {
          remote = await updateShopeeProductTargetRoas(String(data.product_id), targetRoas);
        } catch (err) {
          remote = { error: String(err) };
        }
      }
      return json({ status: "success", product_id: String(data.product_id), target_roas: targetRoas, remote });
    }
    if (!data.id) return json({ detail: "Missing ad id or product_id" }, 400);
    return json(updateAdTargetRoas(data.id, targetRoas));
  }

  // ==================== BOOKKEEPING & EXPENSES ====================
  if (pathname === "/api/expenses" && method === "GET") {
    initAllTables();
    const { whereSql, params } = buildExpenseFilter(url);
    const expenses = db.query(`SELECT * FROM expenses ${whereSql} ORDER BY expense_date DESC, id DESC`).all(...params) as { amount: number }[];
    const total_amount = expenses.reduce((acc, r) => acc + (r.amount || 0), 0);
    const category_breakdown = db.query(`SELECT category, SUM(amount) as total_cat, COUNT(id) as count_cat FROM expenses ${whereSql} GROUP BY category ORDER BY total_cat DESC`).all(...params);
    const available_categories = (db.query("SELECT DISTINCT category FROM expenses WHERE category IS NOT NULL AND category != ''").all() as { category: string }[]).map((r) => r.category);

    return json({
      expenses,
      total_count: expenses.length,
      total_amount,
      category_breakdown,
      available_categories,
    });
  }

  if (pathname === "/api/expenses" && method === "POST") {
    initAllTables();
    const data = await req.json() as Record<string, unknown>;
    const expense_date = String(data.expense_date || todayLocalDate(0));
    const category = String(data.category || "Operasional").trim();
    const title = String(data.title || "").trim();
    const amount = Number(data.amount || 0);
    const notes = String(data.notes || "").trim();

    if (!title) return json({ detail: "Nama/deskripsi biaya harus diisi" }, 400);
    if (amount <= 0) return json({ detail: "Nominal biaya harus lebih besar dari 0" }, 400);

    const now = nowLocalTimestamp();
    const res = db.query(`
      INSERT INTO expenses (expense_date, category, title, amount, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(expense_date, category, title, amount, notes, now, now);

    return json({ status: "success", id: Number(res.lastInsertRowid), message: "Biaya berhasil dicatat" });
  }

  if (pathname.startsWith("/api/expenses/") && method === "PUT") {
    initAllTables();
    const expenseId = Number(pathname.split("/").pop());
    const data = await req.json() as Record<string, unknown>;
    const updates: string[] = [];
    const params: (string | number)[] = [];

    if (data.expense_date !== undefined) {
      updates.push("expense_date = ?");
      params.push(String(data.expense_date));
    }
    if (data.category !== undefined) {
      updates.push("category = ?");
      params.push(String(data.category).trim());
    }
    if (data.title !== undefined) {
      updates.push("title = ?");
      params.push(String(data.title).trim());
    }
    if (data.amount !== undefined) {
      updates.push("amount = ?");
      params.push(Number(data.amount));
    }
    if (data.notes !== undefined) {
      updates.push("notes = ?");
      params.push(String(data.notes).trim());
    }

    if (updates.length === 0) return json({ status: "noop" });
    updates.push("updated_at = ?");
    params.push(nowLocalTimestamp(), expenseId);

    db.query(`UPDATE expenses SET ${updates.join(", ")} WHERE id = ?`).run(...params);
    return json({ status: "success", id: expenseId, message: "Biaya berhasil diperbarui" });
  }

  if (pathname.startsWith("/api/expenses/") && method === "DELETE") {
    initAllTables();
    const expenseId = Number(pathname.split("/").pop());
    db.query("DELETE FROM expenses WHERE id = ?").run(expenseId);
    return json({ status: "success", id: expenseId, message: "Biaya berhasil dihapus" });
  }

  if (pathname === "/api/bookkeeping/pnl" && method === "GET") {
    initAllTables();
    const { whereSql: ordersWhere, params: ordersParams } = buildFilterClauses(url);
    const { whereSql: expWhere, params: expParams } = buildExpenseFilter(url);

    const o = db.query(`
      SELECT
        COUNT(DISTINCT order_no) as total_orders,
        COALESCE(SUM(qty), 0) as total_qty,
        MIN(substr(order_created_at, 1, 10)) as min_date,
        MAX(substr(order_created_at, 1, 10)) as max_date,
        COALESCE(SUM(subtotal), 0) as total_omzet,
        COALESCE(SUM(shopee_admin_fee), 0) as admin_fee,
        COALESCE(SUM(shopee_process_fee), 0) as process_fee,
        COALESCE(SUM(shopee_gratis_ongkir_xtra), 0) as ongkir_xtra,
        COALESCE(SUM(shopee_promo_fee), 0) as promo_fee,
        COALESCE(SUM(shopee_pph22), 0) as pph22,
        COALESCE(SUM(total_shopee_deductions), 0) as total_deductions,
        COALESCE(SUM(net_payout), 0) as net_payout,
        COALESCE(SUM(total_hpp), 0) as total_hpp,
        COALESCE(SUM(profit), 0) as gross_profit
      FROM orders ${ordersWhere}
    `).get(...ordersParams) as Record<string, number>;

    const e = db.query(`
      SELECT COALESCE(SUM(amount), 0) as total_expenses, COUNT(id) as total_expense_count
      FROM expenses ${expWhere}
    `).get(...expParams) as { total_expenses: number; total_expense_count: number };

    const categories = db.query(`
      SELECT category, SUM(amount) as amount, COUNT(id) as count
      FROM expenses ${expWhere} GROUP BY category ORDER BY amount DESC
    `).all(...expParams);

    const sold_items = db.query(`
      SELECT
        product_name, variation_name, model_type, has_bolt,
        COUNT(DISTINCT order_no) as order_count,
        SUM(qty) as total_qty,
        MIN(substr(order_created_at, 1, 10)) as first_sold_at,
        MAX(substr(order_created_at, 1, 10)) as last_sold_at,
        SUM(subtotal) as total_omzet,
        SUM(total_shopee_deductions) as total_deductions,
        SUM(total_hpp) as total_hpp,
        SUM(profit) as total_net_profit,
        ROUND(SUM(profit) * 100.0 / NULLIF(SUM(subtotal), 0), 2) as profit_margin_pct
      FROM orders ${ordersWhere}
      GROUP BY product_name, variation_name, model_type, has_bolt
      ORDER BY total_net_profit DESC, total_qty DESC
    `).all(...ordersParams);

    const sold_transactions = db.query(`
      SELECT
        order_no, order_created_at, product_name, variation_name, model_type, has_bolt,
        qty, price_unit, subtotal, total_shopee_deductions, total_hpp,
        profit as net_profit, margin_pct, city, province, order_status
      FROM orders ${ordersWhere}
      ORDER BY order_created_at DESC, id DESC
    `).all(...ordersParams);

    const total_omzet = o.total_omzet || 0;
    const gross_profit = o.gross_profit || 0;
    const total_expenses = e.total_expenses || 0;
    const net_business_profit = gross_profit - total_expenses;

    return json({
      sales: o,
      expenses: {
        total_expenses,
        total_count: e.total_expense_count || 0,
        categories,
      },
      pnl: {
        total_omzet,
        total_deductions: o.total_deductions || 0,
        net_payout: o.net_payout || 0,
        total_hpp: o.total_hpp || 0,
        gross_profit,
        gross_margin_pct: total_omzet > 0 ? Number(((gross_profit / total_omzet) * 100).toFixed(2)) : 0.0,
        total_extra_expenses: total_expenses,
        net_business_profit,
        net_business_margin_pct: total_omzet > 0 ? Number(((net_business_profit / total_omzet) * 100).toFixed(2)) : 0.0,
      },
      sold_items,
      sold_transactions,
    });
  }

  // ==================== IMPORT & SETTINGS ====================
  if (pathname === "/api/import/sync" && method === "POST") {
    const force = url.searchParams.get("force") === "true";
    const orders = syncWatchFolder(force);
    const ads = syncAdsWatchFolder(force);
    const transactions = syncTransaksiWatchFolders(force);
    return json({ status: "success", orders, ads, transactions });
  }

  if (pathname === "/api/import/upload" && method === "POST") {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return json({ detail: "File tidak ditemukan" }, 400);
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".xlsx") && !lower.endsWith(".xls") && !lower.endsWith(".csv")) {
      return json({ detail: "Hanya file Excel (.xlsx / .xls) atau CSV iklan (.csv) yang diperbolehkan." }, 400);
    }

    const uploadsDir = path.join(BASE_DIR, "uploads");
    fs.mkdirSync(uploadsDir, { recursive: true });
    const savePath = path.join(uploadsDir, path.basename(file.name));
    await Bun.write(savePath, file);

    if (lower.endsWith(".csv") || lower.includes("iklan")) {
      return json(importAdsCsvFile(savePath));
    } else if (lower.includes("balance") || lower.includes("transaksi") || lower.includes("mutasi")) {
      return json(importBalanceReportFile(savePath));
    } else {
      return json(importExcelFile(savePath));
    }
  }

  if (pathname === "/api/settings" && method === "GET") {
    return json(loadConfig());
  }

  if (pathname === "/api/settings" && method === "POST") {
    const data = await req.json() as Record<string, unknown>;
    const cfg = loadConfig();
    const allowedKeys = [
      "hpp_cover", "hpp_bolt", "extra_bubble_cost",
      "shopee_admin_fee_pct", "shopee_process_fee_flat",
      "shopee_gratis_ongkir_xtra_pct", "shopee_promo_auto_topup_pct",
      "shopee_pph22_pct", "watch_folder", "watch_folder_iklan",
      "shopee_partner_id", "shopee_partner_key", "shopee_env",
    ];
    for (const k of allowedKeys) {
      if (k in data) cfg[k] = data[k];
    }
    saveConfig(cfg);
    const recalculate = recalculateAllOrders();
    return json({ status: "success", config: cfg, recalculate });
  }

  if (pathname === "/api/export" && method === "GET") {
    const { whereSql, params } = buildFilterClauses(url);
    const rows = db.query(`SELECT * FROM orders ${whereSql} ORDER BY order_created_at DESC`).all(...params) as Record<string, unknown>[];
    const expRows = db.query("SELECT * FROM expenses ORDER BY expense_date DESC").all() as Record<string, unknown>[];

    const orderSheetData = [
      [
        "No. Pesanan", "Status Pesanan", "Waktu Pesanan (Jam:Menit)", "Waktu Pembayaran",
        "No. Resi", "Nama Produk", "Nama Variasi", "Model", "Ada Baut?", "Packing", "Qty",
        "Harga Satuan (Rp)", "Subtotal Pesanan (Rp)",
        "Biaya Admin Shopee (Rp)", "Biaya Proses Pesanan (Rp)", "Gratis Ongkir XTRA (Rp)",
        "Biaya Promosi / Iklan (Rp)", "PPh 22 (Rp)", "Total Potongan Shopee (Rp)",
        "Penghasilan Bersih Shopee (Rp)",
        "HPP Cover (Rp)", "HPP Baut (Rp)", "Total Modal HPP (Rp)",
        "Keuntungan Bersih Real (Rp)", "Margin Real (%)",
        "Metode Bayar", "Username Pembeli", "Penerima", "Kota/Kabupaten", "Provinsi", "Alamat Lengkap Pengiriman",
      ],
      ...rows.map((r) => [
        r.order_no, r.order_status, r.order_created_at, r.order_paid_at,
        r.tracking_no, r.product_name, r.variation_name, r.model_type,
        r.has_bolt ? "Ya (+ Baut)" : "Tidak (Tanpa Baut)", r.pack_type, r.qty,
        r.price_unit, r.subtotal, r.shopee_admin_fee, r.shopee_process_fee,
        r.shopee_gratis_ongkir_xtra, r.shopee_promo_fee, r.shopee_pph22,
        r.total_shopee_deductions, r.net_payout, r.total_hpp_cover, r.total_hpp_bolt,
        r.total_hpp, r.profit, Number(Number(r.margin_pct || 0).toFixed(2)),
        r.payment_method, r.buyer_username, r.recipient_name, r.city, r.province, r.raw_address,
      ]),
    ];

    const expSheetData = [
      ["ID", "Tanggal", "Kategori", "Deskripsi / Nama Biaya", "Nominal (Rp)", "Catatan Tambahan", "Waktu Input"],
      ...expRows.map((er) => [er.id, er.expense_date, er.category, er.title, er.amount, er.notes, er.created_at]),
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(orderSheetData), "Laporan Pembukuan Shopee");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(expSheetData), "Biaya Operasional");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    const dateTag = todayLocalDate(0).replace(/-/g, "");
    return new Response(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Pembukuan_Shopee_${dateTag}.xlsx"`,
      },
    });
  }

  if (pathname === "/api/open-shopee-url" && method === "POST") {
    const data = await req.json().catch(() => ({})) as { target?: string; url?: string };
    const target = data.target || "order";
    const targetUrl = SHOPEE_URLS[target] || data.url || SHOPEE_URLS.order;
    try {
      const braveBin = "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";
      const profileDir = getBraveProfileDir("sdrisanggalih");
      if (fs.existsSync(braveBin)) {
        Bun.spawn([braveBin, `--profile-directory=${profileDir}`, targetUrl], { stdout: "ignore", stderr: "ignore" });
        Bun.spawn(["open", "-a", "Brave Browser"], { stdout: "ignore", stderr: "ignore" });
        return json({ status: "success", message: `Berhasil membuka Shopee (${target}) di Brave (Profile: sdrisanggalih)` });
      }
      Bun.spawn(["open", targetUrl], { stdout: "ignore", stderr: "ignore" });
      return json({ status: "success", message: "Berhasil membuka Shopee di browser utama" });
    } catch (e) {
      return json({ status: "error", message: String(e) });
    }
  }

  if (pathname === "/api/open-shopee-seller" && method === "POST") {
    const targetUrl = SHOPEE_URLS.ads;
    try {
      const braveBin = "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";
      const profileDir = getBraveProfileDir("sdrisanggalih");
      if (fs.existsSync(braveBin)) {
        Bun.spawn([braveBin, `--profile-directory=${profileDir}`, targetUrl], { stdout: "ignore", stderr: "ignore" });
        Bun.spawn(["open", "-a", "Brave Browser"], { stdout: "ignore", stderr: "ignore" });
        return json({ status: "success", message: "Berhasil membuka Shopee (ads) di Brave (Profile: sdrisanggalih)" });
      }
      Bun.spawn(["open", targetUrl], { stdout: "ignore", stderr: "ignore" });
      return json({ status: "success", message: "Berhasil membuka Shopee di browser utama" });
    } catch (e) {
      return json({ status: "error", message: String(e) });
    }
  }

  return null;
}

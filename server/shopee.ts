import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { getDb, initAllTables, loadConfig, nowLocalTimestamp } from "./db";
import { calculateShopeeDeductions } from "./importers/orders";
import { RESI_DIR } from "./resi";

export interface ShopeeAuthRow {
  id: number;
  env: "sandbox" | "live";
  partner_id: string;
  shop_id: string;
  shop_name: string | null;
  access_token: string;
  refresh_token: string;
  expires_at: number;
  is_active?: number;
  updated_at: string;
}

const HOST_MAP = {
  sandbox: "https://openplatform.sandbox.test-stable.shopee.sg",
  live: "https://partner.shopeemobile.com",
} as const;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function getCredentials() {
  const cfg = loadConfig();
  const partnerId = String(cfg.shopee_partner_id || "").trim();
  const partnerKey = String(cfg.shopee_partner_key || "").trim();
  const env: "sandbox" | "live" = cfg.shopee_env === "live" ? "live" : "sandbox";
  const host = HOST_MAP[env];
  const port = Number(cfg.port || 8000);
  const redirectUrl = `http://127.0.0.1:${port}/api/shopee/callback`;
  return { partnerId, partnerKey, env, host, redirectUrl };
}

function signPublic(partnerId: string, partnerKey: string, apiPath: string, timestamp: number): string {
  const baseStr = `${partnerId}${apiPath}${timestamp}`;
  return crypto.createHmac("sha256", partnerKey).update(baseStr).digest("hex");
}

function signShop(
  partnerId: string,
  partnerKey: string,
  apiPath: string,
  timestamp: number,
  accessToken: string,
  shopId: string
): string {
  const baseStr = `${partnerId}${apiPath}${timestamp}${accessToken}${shopId}`;
  return crypto.createHmac("sha256", partnerKey).update(baseStr).digest("hex");
}

function formatUnixToLocal(unixSec?: number): string {
  if (!unixSec) return "";
  const d = new Date(unixSec * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function mapOrderStatusId(status: string): string {
  const map: Record<string, string> = {
    UNPAID: "Belum Bayar",
    READY_TO_SHIP: "Perlu Dikirim",
    PROCESSED: "Siap Cetak",
    SHIPPED: "Telah Dikirim",
    TO_CONFIRM_RECEIVE: "Menunggu Diterima",
    COMPLETED: "Selesai",
    IN_CANCEL: "Pembatalan",
    CANCELLED: "Batal",
    INVOICE_PENDING: "Menunggu Faktur",
  };
  return map[status] || status;
}

export function getShopeeAuth(shopId?: string): ShopeeAuthRow | null {
  initAllTables();
  const db = getDb();
  if (shopId && shopId !== "all") {
    return db.query("SELECT * FROM shopee_auth WHERE shop_id = ?").get(shopId) as ShopeeAuthRow | null;
  }
  return db.query("SELECT * FROM shopee_auth ORDER BY is_active DESC, id ASC LIMIT 1").get() as ShopeeAuthRow | null;
}

export function getAllShopeeAuths(): ShopeeAuthRow[] {
  initAllTables();
  return getDb().query("SELECT * FROM shopee_auth ORDER BY id ASC").all() as ShopeeAuthRow[];
}

export function buildAuthUrl(): { url: string; env: string; partner_id: string; redirect_url: string } {
  const { partnerId, partnerKey, env, host, redirectUrl } = getCredentials();
  if (!partnerId || !partnerKey) {
    throw new Error("Partner ID dan Partner Key Shopee belum dikonfigurasi.");
  }
  const apiPath = "/api/v2/shop/auth_partner";
  const timestamp = Math.floor(Date.now() / 1000);
  const sign = signPublic(partnerId, partnerKey, apiPath, timestamp);
  const url = `${host}${apiPath}?partner_id=${encodeURIComponent(partnerId)}&timestamp=${timestamp}&sign=${sign}&redirect=${encodeURIComponent(redirectUrl)}`;
  return { url, env, partner_id: partnerId, redirect_url: redirectUrl };
}

async function exchangeToken(code: string, shopId: string) {
  const { partnerId, partnerKey, env, host } = getCredentials();
  const apiPath = "/api/v2/auth/token/get";
  const timestamp = Math.floor(Date.now() / 1000);
  const sign = signPublic(partnerId, partnerKey, apiPath, timestamp);
  const url = `${host}${apiPath}?partner_id=${encodeURIComponent(partnerId)}&timestamp=${timestamp}&sign=${sign}`;

  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code,
      shop_id: Number(shopId),
      partner_id: Number(partnerId),
    }),
  });
  const data = (await resp.json()) as {
    error?: string;
    message?: string;
    access_token?: string;
    refresh_token?: string;
    expire_in?: number;
  };
  if (data.error || !data.access_token || !data.refresh_token) {
    throw new Error(data.message || data.error || "Gagal menukar authorization code menjadi token Shopee.");
  }

  const expiresAt = Math.floor(Date.now() / 1000) + Number(data.expire_in || 14400);
  const db = getDb();
  let shopName = `Shop #${shopId}`;

  try {
    const info = await callShopeeGet("/api/v2/shop/get_shop_info", {}, {
      env,
      partnerId,
      partnerKey,
      host,
      shopId,
      accessToken: data.access_token,
    });
    if (info?.shop_name) shopName = String(info.shop_name);
  } catch {
    // ignore if shop_info fails
  }

  db.query(`
    INSERT INTO shopee_auth (
      env, partner_id, shop_id, shop_name, access_token, refresh_token, expires_at, is_active, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)
    ON CONFLICT(shop_id) DO UPDATE SET
      env = excluded.env,
      partner_id = excluded.partner_id,
      shop_name = excluded.shop_name,
      access_token = excluded.access_token,
      refresh_token = excluded.refresh_token,
      expires_at = excluded.expires_at,
      is_active = 1,
      updated_at = excluded.updated_at
  `).run(env, partnerId, String(shopId), shopName, data.access_token, data.refresh_token, expiresAt, nowLocalTimestamp());

  return { shop_id: shopId, shop_name: shopName, env };
}

export async function ensureValidAccessToken(shopId?: string): Promise<{
  env: "sandbox" | "live";
  partnerId: string;
  partnerKey: string;
  host: string;
  shopId: string;
  accessToken: string;
}> {
  const auth = getShopeeAuth(shopId);
  if (!auth) {
    throw new Error("Toko Shopee belum terhubung. Klik 'Hubungkan Shopee' terlebih dahulu.");
  }
  const { partnerId, partnerKey, env, host } = getCredentials();
  const nowSec = Math.floor(Date.now() / 1000);

  if (auth.expires_at > nowSec + 120) {
    return {
      env,
      partnerId,
      partnerKey,
      host,
      shopId: auth.shop_id,
      accessToken: auth.access_token,
    };
  }

  // Refresh token
  const apiPath = "/api/v2/auth/access_token/get";
  const sign = signPublic(partnerId, partnerKey, apiPath, nowSec);
  const url = `${host}${apiPath}?partner_id=${encodeURIComponent(partnerId)}&timestamp=${nowSec}&sign=${sign}`;
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      refresh_token: auth.refresh_token,
      partner_id: Number(partnerId),
      shop_id: Number(auth.shop_id),
    }),
  });
  const data = (await resp.json()) as {
    error?: string;
    message?: string;
    access_token?: string;
    refresh_token?: string;
    expire_in?: number;
  };
  if (data.error || !data.access_token || !data.refresh_token) {
    throw new Error(data.message || data.error || "Token Shopee kedaluwarsa, silakan hubungkan ulang toko.");
  }

  const expiresAt = nowSec + Number(data.expire_in || 14400);
  getDb()
    .query("UPDATE shopee_auth SET access_token = ?, refresh_token = ?, expires_at = ?, updated_at = ? WHERE shop_id = ?")
    .run(data.access_token, data.refresh_token, expiresAt, nowLocalTimestamp(), auth.shop_id);

  return {
    env,
    partnerId,
    partnerKey,
    host,
    shopId: auth.shop_id,
    accessToken: data.access_token,
  };
}

export async function callShopeeGet(
  apiPath: string,
  params: Record<string, string | number>,
  creds: {
    env: "sandbox" | "live";
    partnerId: string;
    partnerKey: string;
    host: string;
    shopId: string;
    accessToken: string;
  }
) {
  const ts = Math.floor(Date.now() / 1000);
  const sign = signShop(creds.partnerId, creds.partnerKey, apiPath, ts, creds.accessToken, creds.shopId);
  const qs = new URLSearchParams({
    partner_id: creds.partnerId,
    timestamp: String(ts),
    access_token: creds.accessToken,
    shop_id: creds.shopId,
    sign,
  });
  for (const [k, v] of Object.entries(params)) {
    qs.set(k, String(v));
  }
  const resp = await fetch(`${creds.host}${apiPath}?${qs.toString()}`);
  const data = (await resp.json()) as Record<string, unknown>;
  if (data.error && String(data.error) !== "") {
    throw new Error(`Shopee API ${apiPath}: ${String(data.message || data.error)}`);
  }
  return (data.response || data) as Record<string, any>;
}

export async function callShopeePost(
  apiPath: string,
  body: Record<string, unknown>,
  creds: {
    env: "sandbox" | "live";
    partnerId: string;
    partnerKey: string;
    host: string;
    shopId: string;
    accessToken: string;
  },
  rawBinary = false
): Promise<any> {
  const ts = Math.floor(Date.now() / 1000);
  const sign = signShop(creds.partnerId, creds.partnerKey, apiPath, ts, creds.accessToken, creds.shopId);
  const qs = new URLSearchParams({
    partner_id: creds.partnerId,
    timestamp: String(ts),
    access_token: creds.accessToken,
    shop_id: creds.shopId,
    sign,
  });
  const resp = await fetch(`${creds.host}${apiPath}?${qs.toString()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (rawBinary && resp.ok && resp.headers.get("content-type")?.includes("application/pdf")) {
    return Buffer.from(await resp.arrayBuffer());
  }
  const data = (await resp.json()) as Record<string, unknown>;
  if (data.error && String(data.error) !== "") {
    throw new Error(`Shopee API ${apiPath}: ${String(data.message || data.error)}`);
  }
  return (data.response || data) as Record<string, any>;
}

export async function syncLiveShopeeOrders(days = 14, shopId?: string) {
  initAllTables();
  const creds = await ensureValidAccessToken(shopId);
  const config = loadConfig();
  const db = getDb();

  const nowSec = Math.floor(Date.now() / 1000);
  const totalDays = Math.max(1, Math.min(60, days));
  const orderSnSet = new Set<string>();

  // Shopee get_order_list allows max 15 days per request window
  for (let offsetDays = 0; offsetDays < totalDays; offsetDays += 14) {
    const windowTo = nowSec - offsetDays * 86400;
    const windowDays = Math.min(14, totalDays - offsetDays);
    const windowFrom = windowTo - windowDays * 86400;

    let cursor = "";
    let hasMore = true;
    while (hasMore && orderSnSet.size < 500) {
      const listResp = await callShopeeGet(
        "/api/v2/order/get_order_list",
        {
          time_range_field: "create_time",
          time_from: windowFrom,
          time_to: windowTo,
          page_size: 50,
          ...(cursor ? { cursor } : {}),
        },
        creds
      );
      const items = (listResp?.order_list || []) as { order_sn: string }[];
      for (const it of items) {
        if (it.order_sn) orderSnSet.add(it.order_sn);
      }
      hasMore = Boolean(listResp?.more);
      cursor = String(listResp?.next_cursor || "");
      if (!cursor) break;
    }
  }

  const orderSnList = Array.from(orderSnSet);

  if (orderSnList.length === 0) {
    return { status: "success", total_orders: 0, inserted: 0, updated: 0, message: "Tidak ada pesanan baru di periode ini." };
  }

  let inserted = 0;
  let updated = 0;

  const findExisting = db.query("SELECT id FROM orders WHERE order_no = ? AND product_name = ? AND variation_name = ?");
  const updateStmt = db.query(`
    UPDATE orders SET
      order_status = ?, tracking_no = ?, shipping_option = ?, payment_method = ?,
      order_created_at = ?, order_paid_at = ?, order_completed_at = ?,
      qty = ?, price_unit = ?, subtotal = ?, total_payment = ?, net_revenue = ?,
      shopee_admin_fee = ?, shopee_process_fee = ?, shopee_gratis_ongkir_xtra = ?,
      shopee_promo_fee = ?, shopee_pph22 = ?, total_shopee_deductions = ?, net_payout = ?,
      hpp_cover_unit = ?, hpp_bolt_unit = ?, total_hpp_cover = ?, total_hpp_bolt = ?,
      total_hpp = ?, profit = ?, margin_pct = ?,
      city = ?, province = ?, raw_address = ?, source_file = ?, imported_at = ?,
      actual_settlement = COALESCE(?, actual_settlement),
      shop_id = ?
    WHERE id = ?
  `);
  const insertStmt = db.query(`
    INSERT INTO orders (
      order_no, order_status, tracking_no, shipping_option, payment_method,
      order_created_at, order_paid_at, order_completed_at, product_name,
      variation_name, model_type, has_bolt, pack_type, qty, price_unit,
      subtotal, seller_discount, seller_voucher, shopee_voucher, total_payment,
      net_revenue, shopee_admin_fee, shopee_process_fee, shopee_gratis_ongkir_xtra,
      shopee_promo_fee, shopee_pph22, total_shopee_deductions, net_payout,
      hpp_cover_unit, hpp_bolt_unit, total_hpp_cover, total_hpp_bolt,
      total_hpp, profit, margin_pct, buyer_username, recipient_name, city,
      province, raw_address, source_file, imported_at, actual_settlement, shop_id
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `);

  for (let i = 0; i < orderSnList.length; i += 50) {
    const chunk = orderSnList.slice(i, i + 50);
    const detailResp = await callShopeeGet(
      "/api/v2/order/get_order_detail",
      {
        order_sn_list: chunk.join(","),
        response_optional_fields:
          "buyer_username,recipient_address,item_list,pay_time,payment_method,shipping_carrier,total_amount,package_list",
      },
      creds
    );

    const orderList = (detailResp?.order_list || []) as any[];

    for (const ord of orderList) {
      const orderNo = String(ord.order_sn || "");
      if (!orderNo) continue;

      let actualEscrow: number | null = null;
      try {
        const escrow = await callShopeeGet("/api/v2/payment/get_escrow_detail", { order_sn: orderNo }, creds);
        const inc = escrow?.order_income;
        if (inc && typeof inc.escrow_amount === "number") {
          actualEscrow = inc.escrow_amount;
        }
      } catch {
        // escrow optional (some sandbox/unpaid orders don't have escrow yet)
      }

      const items = Array.isArray(ord.item_list) && ord.item_list.length > 0 ? ord.item_list : [{}];
      const addr = ord.recipient_address || {};
      const pkg = Array.isArray(ord.package_list) && ord.package_list.length > 0 ? ord.package_list[0] : {};

      const orderStatus = mapOrderStatusId(String(ord.order_status || ""));
      const trackingNo = String(pkg.package_number || ord.tracking_no || "");
      const shippingOption = String(ord.shipping_carrier || "");
      const paymentMethod = String(ord.payment_method || "");
      const orderCreatedAt = formatUnixToLocal(ord.create_time);
      const orderPaidAt = formatUnixToLocal(ord.pay_time);
      const orderCompletedAt = ord.order_status === "COMPLETED" ? formatUnixToLocal(ord.update_time) : "";
      const buyerUsername = String(ord.buyer_username || "");
      const recipientName = String(addr.name || "");
      const city = String(addr.city || addr.district || "");
      const province = String(addr.state || "");
      const rawAddress = String(addr.full_address || "");
      const importedAt = nowLocalTimestamp();

      for (const it of items) {
        const productName = String(it.item_name || "Produk Shopee");
        const variationName = String(it.model_name || "");
        const varLower = variationName.toLowerCase();

        let hasBolt = 0;
        if (varLower.includes("tanpa baut") || varLower.includes("no baut") || varLower.includes("non baut")) {
          hasBolt = 0;
        } else if (varLower.includes("baut")) {
          hasBolt = 1;
        }

        let modelType = "Lainnya";
        if (varLower.includes("old")) modelType = "Model Old";
        else if (varLower.includes("new")) modelType = "Model New";

        const packType = varLower.includes("bubble") ? "Extra Bubble" : "Biasa";
        const qty = Math.max(1, Number(it.model_quantity_purchased || 1));
        const priceUnit = Number(it.model_discounted_price ?? it.model_original_price ?? 0);
        const subtotal = priceUnit * qty || Number(ord.total_amount || 0);
        const totalPayment = Number(ord.total_amount || subtotal);
        const netRevenue = subtotal;

        const hppCoverUnit = Number(config.hpp_cover ?? 6000);
        const hppBoltUnit = hasBolt ? Number(config.hpp_bolt ?? 2000) : 0;
        const extraBubbleCost = packType === "Extra Bubble" ? Number(config.extra_bubble_cost ?? 0) : 0;

        const totalHppCover = hppCoverUnit * qty;
        const totalHppBolt = hppBoltUnit * qty;
        const totalHpp = totalHppCover + totalHppBolt + extraBubbleCost * qty;

        const deductions = calculateShopeeDeductions(subtotal, config);
        const effectivePayout = actualEscrow !== null && items.length === 1 ? actualEscrow : deductions.net_payout;
        const profit = effectivePayout - totalHpp;
        const marginPct = subtotal > 0 ? (profit / subtotal) * 100 : 0;

        const existing = findExisting.get(orderNo, productName, variationName) as { id: number } | null;
        if (existing) {
          updateStmt.run(
            orderStatus, trackingNo, shippingOption, paymentMethod,
            orderCreatedAt, orderPaidAt, orderCompletedAt,
            qty, priceUnit, subtotal, totalPayment, netRevenue,
            deductions.shopee_admin_fee, deductions.shopee_process_fee, deductions.shopee_gratis_ongkir_xtra,
            deductions.shopee_promo_fee, deductions.shopee_pph22, deductions.total_shopee_deductions, effectivePayout,
            hppCoverUnit, hppBoltUnit, totalHppCover, totalHppBolt,
            totalHpp, profit, marginPct,
            city, province, rawAddress, "SHOPEE_API_LIVE", importedAt,
            actualEscrow, creds.shopId,
            existing.id
          );
          updated++;
        } else {
          insertStmt.run(
            orderNo, orderStatus, trackingNo, shippingOption, paymentMethod,
            orderCreatedAt, orderPaidAt, orderCompletedAt, productName,
            variationName, modelType, hasBolt, packType, qty, priceUnit,
            subtotal, 0, 0, 0, totalPayment,
            netRevenue, deductions.shopee_admin_fee, deductions.shopee_process_fee, deductions.shopee_gratis_ongkir_xtra,
            deductions.shopee_promo_fee, deductions.shopee_pph22, deductions.total_shopee_deductions, effectivePayout,
            hppCoverUnit, hppBoltUnit, totalHppCover, totalHppBolt,
            totalHpp, profit, marginPct, buyerUsername, recipientName, city,
            province, rawAddress, "SHOPEE_API_LIVE", importedAt, actualEscrow, creds.shopId
          );
          inserted++;
        }
      }
    }
  }

  return {
    status: "success",
    total_orders: orderSnList.length,
    inserted,
    updated,
    shop_id: creds.shopId,
    env: creds.env,
  };
}

function formatDdMmYyyy(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function ddMmYyyyToIso(s: string): string {
  const [dd, mm, yyyy] = s.split("-");
  return dd && mm && yyyy ? `${yyyy}-${mm}-${dd}` : s;
}

function ddMmYyyyToSlash(s: string): string {
  return s.replace(/-/g, "/");
}

export async function syncLiveShopeeAds(days = 14, shopId?: string) {
  initAllTables();
  const creds = await ensureValidAccessToken(shopId);
  const db = getDb();

  // 1. Get all campaign IDs
  const campaignIds: number[] = [];
  let offset = 0;
  let hasNext = true;
  while (hasNext && campaignIds.length < 200) {
    const idResp = await callShopeeGet(
      "/api/v2/ads/get_product_level_campaign_id_list",
      { ad_type: "all", offset, limit: 100 },
      creds
    );
    const list = (idResp?.campaign_list || []) as { campaign_id: number }[];
    for (const item of list) {
      if (item.campaign_id) campaignIds.push(item.campaign_id);
    }
    hasNext = Boolean(idResp?.has_next_page);
    offset += 100;
    if (list.length === 0) break;
  }

  let adsBalance: number | null = null;
  try {
    const balResp = await callShopeeGet("/api/v2/ads/get_total_balance", {}, creds);
    if (typeof balResp?.total_balance === "number") adsBalance = balResp.total_balance;
  } catch {
    // ignore
  }

  if (campaignIds.length === 0) {
    return { status: "success", total_campaigns: 0, inserted: 0, updated: 0, ads_balance: adsBalance };
  }

  // 2. Get campaign settings
  const settingsMap = new Map<number, {
    ad_name: string;
    ad_status: string;
    ad_type: string;
    bidding_mode: string;
    placement: string;
    product_id: string;
    target_roas: number | null;
  }>();

  for (let i = 0; i < campaignIds.length; i += 50) {
    const chunk = campaignIds.slice(i, i + 50);
    const setResp = await callShopeeGet(
      "/api/v2/ads/get_product_level_campaign_setting_info",
      { campaign_id_list: chunk.join(","), info_type_list: "1,2,3,4" },
      creds
    );
    for (const c of (setResp?.campaign_list || []) as any[]) {
      const common = c.common_info || {};
      const autoBid = c.auto_bidding_info || {};
      const itemIds = Array.isArray(common.item_id_list) ? common.item_id_list : [];
      settingsMap.set(Number(c.campaign_id), {
        ad_name: String(common.ad_name || `Campaign #${c.campaign_id}`),
        ad_status: String(common.campaign_status || ""),
        ad_type: String(common.ad_type || ""),
        bidding_mode: String(common.bidding_method || ""),
        placement: String(common.campaign_placement || ""),
        product_id: itemIds[0] ? String(itemIds[0]) : String(c.campaign_id),
        target_roas: typeof autoBid.roas_target === "number" ? autoBid.roas_target : null,
      });
    }
  }

  // 3. Get daily performance
  const endD = new Date();
  const startD = new Date();
  startD.setDate(endD.getDate() - Math.max(1, Math.min(30, days)) + 1);
  const startDateStr = formatDdMmYyyy(startD);
  const endDateStr = formatDdMmYyyy(endD);

  let inserted = 0;
  let updated = 0;

  const findExisting = db.query("SELECT id FROM shopee_ads WHERE product_id = ? AND period_raw = ?");
  const updateStmt = db.query(`
    UPDATE shopee_ads SET
      ad_name = ?, ad_status = ?, ad_type = ?, bidding_mode = ?, placement = ?,
      period_start = ?, period_end = ?, target_roas = COALESCE(?, target_roas),
      impressions = ?, clicks = ?, ctr_pct = ?, conversions = ?, direct_conversions = ?,
      units_sold = ?, direct_units_sold = ?, ad_gmv = ?, direct_gmv = ?, ad_spend = ?,
      actual_roas = ?, direct_roas = ?, acos_pct = ?, direct_acos_pct = ?,
      cpc = ?, cpa = ?, source_file = ?, imported_at = ?, shop_id = ?
    WHERE id = ?
  `);
  const insertStmt = db.query(`
    INSERT INTO shopee_ads (
      ad_name, ad_status, ad_type, product_id, bidding_mode, placement,
      period_raw, period_start, period_end, target_roas, impressions,
      clicks, ctr_pct, add_to_cart, conversions, direct_conversions,
      units_sold, direct_units_sold, ad_gmv, direct_gmv, ad_spend,
      actual_roas, direct_roas, acos_pct, direct_acos_pct, cpc, cpa,
      voucher_amount, source_file, imported_at, shop_id
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, 0, ?, ?, ?
    )
  `);

  for (let i = 0; i < campaignIds.length; i += 20) {
    const chunk = campaignIds.slice(i, i + 20);
    let perfResp: Record<string, any> = {};
    try {
      perfResp = await callShopeeGet(
        "/api/v2/ads/get_product_campaign_daily_performance",
        {
          campaign_id_list: chunk.join(","),
          start_date: startDateStr,
          end_date: endDateStr,
        },
        creds
      );
    } catch {
      continue;
    }

    const tx = db.transaction(() => {
      for (const camp of (perfResp?.campaign_list || []) as any[]) {
        const cid = Number(camp.campaign_id);
        const meta = settingsMap.get(cid);
        if (!meta) continue;

        for (const m of (camp.metrics_list || []) as any[]) {
          const dateStr = String(m.date || "");
          if (!dateStr) continue;
          const impressions = Number(m.impression || 0);
          const clicks = Number(m.clicks || 0);
          const expense = Number(m.expense || 0);
          if (impressions === 0 && clicks === 0 && expense === 0) continue;

          const isoDate = ddMmYyyyToIso(dateStr);
          const slashDate = ddMmYyyyToSlash(dateStr);
          const periodRaw = `${slashDate} - ${slashDate}`;
          const ctrPct = Number((Number(m.ctr || 0) * 100).toFixed(2));
          const conversions = Number(m.broad_order || 0);
          const directConversions = Number(m.direct_order || 0);
          const unitsSold = Number(m.broad_order_amount || m.broad_order || 0);
          const directUnitsSold = Number(m.direct_order_amount || m.direct_order || 0);
          const adGmv = Number(m.broad_gmv || 0);
          const directGmv = Number(m.direct_gmv || 0);
          const actualRoas = Number(m.broad_roi || (expense > 0 ? adGmv / expense : 0));
          const directRoas = Number(m.direct_roi || (expense > 0 ? directGmv / expense : 0));
          const acosPct = Number((Number(m.broad_cir || 0) * 100).toFixed(2));
          const directAcosPct = Number((Number(m.direct_cir || 0) * 100).toFixed(2));
          const cpc = clicks > 0 ? expense / clicks : 0;
          const cpa = conversions > 0 ? expense / conversions : 0;
          const importedAt = nowLocalTimestamp();

          const existing = findExisting.get(meta.product_id, periodRaw) as { id: number } | null;
          if (existing) {
            updateStmt.run(
              meta.ad_name, meta.ad_status, meta.ad_type, meta.bidding_mode, meta.placement,
              isoDate, isoDate, meta.target_roas,
              impressions, clicks, ctrPct, conversions, directConversions,
              unitsSold, directUnitsSold, adGmv, directGmv, expense,
              actualRoas, directRoas, acosPct, directAcosPct,
              cpc, cpa, "SHOPEE_ADS_API_LIVE", importedAt, creds.shopId,
              existing.id
            );
            updated++;
          } else {
            insertStmt.run(
              meta.ad_name, meta.ad_status, meta.ad_type, meta.product_id, meta.bidding_mode, meta.placement,
              periodRaw, isoDate, isoDate, meta.target_roas, impressions,
              clicks, ctrPct, conversions, directConversions,
              unitsSold, directUnitsSold, adGmv, directGmv, expense,
              actualRoas, directRoas, acosPct, directAcosPct, cpc, cpa,
              "SHOPEE_ADS_API_LIVE", importedAt, creds.shopId
            );
            inserted++;
          }
        }
      }
    });
    tx();
  }

  return {
    status: "success",
    total_campaigns: campaignIds.length,
    inserted,
    updated,
    ads_balance: adsBalance,
    range: `${startDateStr} s/d ${endDateStr}`,
  };
}

export async function syncAllShopsOrders(days = 14) {
  const shops = getAllShopeeAuths();
  if (shops.length === 0) return syncLiveShopeeOrders(days);
  let totalOrders = 0;
  let totalInserted = 0;
  let totalUpdated = 0;
  const shopResults: unknown[] = [];
  for (const s of shops) {
    try {
      const r = await syncLiveShopeeOrders(days, s.shop_id);
      totalOrders += r.total_orders || 0;
      totalInserted += r.inserted || 0;
      totalUpdated += r.updated || 0;
      shopResults.push({ shop_id: s.shop_id, shop_name: s.shop_name, ...r });
    } catch (e) {
      shopResults.push({ shop_id: s.shop_id, shop_name: s.shop_name, status: "error", message: String(e) });
    }
  }
  return {
    status: "success",
    total_orders: totalOrders,
    inserted: totalInserted,
    updated: totalUpdated,
    shops_synced: shopResults,
  };
}

export async function syncAllShopsAds(days = 14) {
  const shops = getAllShopeeAuths();
  if (shops.length === 0) return syncLiveShopeeAds(days);
  let totalCampaigns = 0;
  let totalInserted = 0;
  let totalUpdated = 0;
  for (const s of shops) {
    try {
      const r = await syncLiveShopeeAds(days, s.shop_id);
      totalCampaigns += r.total_campaigns || 0;
      totalInserted += r.inserted || 0;
      totalUpdated += r.updated || 0;
    } catch {
      // continue syncing remaining shops
    }
  }
  return {
    status: "success",
    total_campaigns: totalCampaigns,
    inserted: totalInserted,
    updated: totalUpdated,
  };
}

export async function updateShopeeProductTargetRoas(productId: string, roasTarget: number, shopId?: string) {
  let targetShopId = shopId;
  if (!targetShopId) {
    const row = getDb()
      .query("SELECT shop_id FROM shopee_ads WHERE product_id = ? AND shop_id != '' LIMIT 1")
      .get(productId) as { shop_id?: string } | null;
    targetShopId = row?.shop_id;
  }
  const creds = await ensureValidAccessToken(targetShopId);
  const idResp = await callShopeeGet(
    "/api/v2/ads/get_product_level_campaign_id_list",
    { ad_type: "all", offset: 0, limit: 100 },
    creds
  );
  const cids = ((idResp?.campaign_list || []) as { campaign_id: number }[]).map((c) => c.campaign_id);
  if (cids.length === 0) return { updated_remote: false };

  const infoResp = await callShopeeGet(
    "/api/v2/ads/get_product_level_campaign_setting_info",
    { campaign_id_list: cids.join(","), info_type_list: "1,2,3,4" },
    creds
  );

  const matching = ((infoResp?.campaign_list || []) as any[]).filter(
    (c) =>
      c.common_info?.campaign_status === "ongoing" &&
      Array.isArray(c.common_info?.item_id_list) &&
      c.common_info.item_id_list.map(String).includes(String(productId))
  );

  const updatedCampaigns: number[] = [];
  for (const camp of matching) {
    await callShopeePost(
      "/api/v2/ads/edit_manual_product_ads",
      {
        campaign_id: Number(camp.campaign_id),
        edit_action: "change_roas_target",
        roas_target: roasTarget,
        reference_id: crypto.randomUUID(),
      },
      creds
    );
    updatedCampaigns.push(Number(camp.campaign_id));
  }

  return { updated_remote: updatedCampaigns.length > 0, campaign_ids: updatedCampaigns };
}

export async function handleShopeeApi(req: Request, url: URL): Promise<Response | null> {
  const pathname = url.pathname;
  const method = req.method.toUpperCase();

  if (pathname === "/api/shopee/status" && method === "GET") {
    const creds = getCredentials();
    const shops = getAllShopeeAuths();
    const auth = shops[0] || null;
    const nowSec = Math.floor(Date.now() / 1000);
    return json({
      configured: Boolean(creds.partnerId && creds.partnerKey),
      env: creds.env,
      partner_id: creds.partnerId,
      redirect_url: creds.redirectUrl,
      connected: shops.length > 0,
      shop_id: auth?.shop_id || null,
      shop_name: auth?.shop_name || null,
      token_valid: auth ? auth.expires_at > nowSec : false,
      updated_at: auth?.updated_at || null,
      shops: shops.map((s) => ({
        shop_id: s.shop_id,
        shop_name: s.shop_name,
        env: s.env,
        token_valid: s.expires_at > nowSec,
        updated_at: s.updated_at,
        is_active: s.is_active,
      })),
    });
  }

  if (pathname === "/api/shopee/auth-url" && method === "GET") {
    const info = buildAuthUrl();
    return json({ status: "success", ...info });
  }

  if (pathname === "/api/shopee/callback" && method === "GET") {
    const code = url.searchParams.get("code");
    const shopId = url.searchParams.get("shop_id");
    if (!code || !shopId) {
      return new Response(
        "<html><body style='font-family:sans-serif;padding:40px'><h2>❌ Parameter code atau shop_id tidak ditemukan dari Shopee.</h2><a href='/'>Kembali ke Dashboard</a></body></html>",
        { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }

    try {
      const res = await exchangeToken(code, shopId);
      return new Response(
        `<html><body style='font-family:sans-serif;padding:40px;background:#f8fafc'>
          <div style='max-width:480px;margin:auto;background:#fff;padding:28px;border-radius:16px;border:1px solid #e2e8f0'>
            <h2 style='color:#059669;margin-top:0'>✅ Toko Shopee Berhasil Terhubung!</h2>
            <p>Shop: <b>${res.shop_name}</b> (ID: <code>${res.shop_id}</code>)</p>
            <p>Mode: <b>${res.env.toUpperCase()}</b></p>
            <script>setTimeout(() => { window.location.href = "/"; }, 1500);</script>
            <a href="/" style='display:inline-block;margin-top:12px;padding:10px 16px;background:#f59e0b;color:#fff;text-decoration:none;border-radius:10px;font-weight:bold'>Kembali ke Dashboard</a>
          </div>
        </body></html>`,
        { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    } catch (err) {
      return new Response(
        `<html><body style='font-family:sans-serif;padding:40px'><h2>❌ Gagal Menghubungkan Shopee</h2><p>${String(err)}</p><a href='/'>Kembali ke Dashboard</a></body></html>`,
        { status: 500, headers: { "Content-Type": "text/html; charset=utf-8" } }
      );
    }
  }

  if (pathname === "/api/shopee/sync" && method === "POST") {
    const body = await req.json().catch(() => ({})) as { days?: number; shop_id?: string };
    const days = Number(body.days || 14);
    const shopId = body.shop_id && body.shop_id !== "all" ? body.shop_id : undefined;
    const result = shopId ? await syncLiveShopeeOrders(days, shopId) : await syncAllShopsOrders(days);
    let adsResult: Record<string, unknown> | null = null;
    try {
      adsResult = shopId ? await syncLiveShopeeAds(days, shopId) : await syncAllShopsAds(days);
    } catch (e) {
      adsResult = { status: "error", message: String(e) };
    }
    return json({ ...result, ads: adsResult });
  }

  if (pathname === "/api/shopee/disconnect" && method === "POST") {
    initAllTables();
    const body = await req.json().catch(() => ({})) as { shop_id?: string };
    if (body.shop_id) {
      getDb().query("DELETE FROM shopee_auth WHERE shop_id = ?").run(body.shop_id);
      return json({ status: "success", message: `Koneksi toko ${body.shop_id} diputuskan.` });
    }
    getDb().query("DELETE FROM shopee_auth").run();
    return json({ status: "success", message: "Semua koneksi Shopee diputuskan." });
  }

  if (pathname === "/api/shopee/ship-and-download" && method === "POST") {
    const body = await req.json().catch(() => ({})) as {
      order_sns?: string[];
      method?: "pickup" | "dropoff";
      shop_id?: string;
    };
    const orderSns = Array.isArray(body.order_sns) ? Array.from(new Set(body.order_sns.filter(Boolean))) : [];
    const shipMethod = body.method === "dropoff" ? "dropoff" : "pickup";

    if (orderSns.length === 0) {
      return json({ status: "error", message: "Pilih minimal 1 pesanan untuk diatur pengirimannya." }, 400);
    }

    const db = getDb();
    const defaultShopId =
      body.shop_id && body.shop_id !== "all" ? body.shop_id : getShopeeAuth()?.shop_id || "";

    // Group orders by shop_id so multi-store bulk ship & print works seamlessly
    const groupedByShop = new Map<string, { order_sn: string; status: string }[]>();
    for (const sn of orderSns) {
      const row = db
        .query("SELECT shop_id, order_status FROM orders WHERE order_no = ? LIMIT 1")
        .get(sn) as { shop_id?: string; order_status?: string } | null;
      const sid = row?.shop_id || defaultShopId;
      const list = groupedByShop.get(sid) || [];
      list.push({ order_sn: sn, status: row?.order_status || "" });
      groupedByShop.set(sid, list);
    }

    const allShipped: string[] = [];
    const allFailed: { order_sn: string; error: string }[] = [];
    const downloadedFiles: string[] = [];
    fs.mkdirSync(RESI_DIR, { recursive: true });
    // Remove stale unprinted shopee_massal_*.pdf files so scan never false-warns against old previews
    for (const oldFile of fs.readdirSync(RESI_DIR)) {
      if (oldFile.startsWith("shopee_massal_") && oldFile.toLowerCase().endsWith(".pdf")) {
        try {
          fs.unlinkSync(path.join(RESI_DIR, oldFile));
        } catch {
          // ignore
        }
      }
    }

    for (const [sid, shopOrders] of groupedByShop.entries()) {
      const creds = await ensureValidAccessToken(sid || undefined);
      const shippedForShop: string[] = [];

      for (const item of shopOrders) {
        const orderSn = item.order_sn;
        if (item.status === "Siap Cetak" || item.status === "Sedang Dikirim") {
          shippedForShop.push(orderSn);
          continue;
        }
        try {
          const param = await callShopeeGet("/api/v2/logistics/get_shipping_parameter", { order_sn: orderSn }, creds);
          const shipPayload: Record<string, unknown> = { order_sn: orderSn };

          if (shipMethod === "pickup" && param?.pickup?.address_list?.length > 0) {
            const addr = param.pickup.address_list[0];
            const timeSlot = addr.time_slot_list?.[0]?.pickup_time_id;
            shipPayload.pickup = {
              address_id: addr.address_id,
              ...(timeSlot ? { pickup_time_id: timeSlot } : {}),
            };
          } else if (param?.dropoff) {
            shipPayload.dropoff = {};
          } else if (param?.pickup?.address_list?.length > 0) {
            const addr = param.pickup.address_list[0];
            shipPayload.pickup = { address_id: addr.address_id };
          }

          await callShopeePost("/api/v2/logistics/ship_order", shipPayload, creds);
          shippedForShop.push(orderSn);
        } catch (err) {
          const msg = String(err);
          const lower = msg.toLowerCase();
          if (
            lower.includes("already") ||
            lower.includes("shipped") ||
            lower.includes("processed") ||
            lower.includes("rescheduling") ||
            lower.includes("not eligible")
          ) {
            shippedForShop.push(orderSn);
          } else {
            allFailed.push({ order_sn: orderSn, error: msg });
          }
        }
      }

      if (shippedForShop.length === 0) continue;
      allShipped.push(...shippedForShop);

      // Mark shipped orders as Siap Cetak immediately so they won't stay stuck as Perlu Dikirim
      for (const sn of shippedForShop) {
        db.query("UPDATE orders SET order_status = 'Siap Cetak' WHERE order_no = ? AND order_status IN ('Perlu Dikirim', 'Sedang Dikirim')").run(sn);
      }

      // Give Shopee a brief moment to generate tracking numbers for newly shipped orders
      await Bun.sleep(1500);

      // Create shipping document (thermal PDF) in batches of 50
      for (let i = 0; i < shippedForShop.length; i += 50) {
        const batch = shippedForShop.slice(i, i + 50);
        const orderListPayload = await Promise.all(
          batch.map(async (sn) => {
            let trackingNumber = "";
            for (let tTry = 0; tTry < 3; tTry++) {
              try {
                const tr = await callShopeeGet("/api/v2/logistics/get_tracking_number", { order_sn: sn }, creds);
                trackingNumber = String(tr?.tracking_number || "");
                if (trackingNumber) break;
              } catch {
                // retry shortly
              }
              await Bun.sleep(800);
            }
            return {
              order_sn: sn,
              ...(trackingNumber ? { tracking_number: trackingNumber } : {}),
            };
          })
        );

        let docTypeUsed: "THERMAL_AIR_WAYBILL" | "NORMAL_AIR_WAYBILL" = "THERMAL_AIR_WAYBILL";
        try {
          await callShopeePost(
            "/api/v2/logistics/create_shipping_document",
            {
              order_list: orderListPayload,
              shipping_document_type: "THERMAL_AIR_WAYBILL",
            },
            creds
          );
        } catch {
          try {
            docTypeUsed = "NORMAL_AIR_WAYBILL";
            await callShopeePost(
              "/api/v2/logistics/create_shipping_document",
              {
                order_list: orderListPayload,
                shipping_document_type: "NORMAL_AIR_WAYBILL",
              },
              creds
            );
          } catch {
            // Document may already exist from Seller Centre
          }
        }

        await Bun.sleep(1000);
        for (let attempt = 0; attempt < 5; attempt++) {
          try {
            const resCheck = await callShopeePost(
              "/api/v2/logistics/get_shipping_document_result",
              {
                order_list: batch.map((sn) => ({
                  order_sn: sn,
                  shipping_document_type: docTypeUsed,
                })),
              },
              creds
            );
            const allReady = (resCheck?.result_list || []).every((r: any) => r.status === "READY");
            if (allReady) break;
          } catch {
            break;
          }
          await Bun.sleep(800);
        }

        let pdfBuf: unknown = null;
        try {
          pdfBuf = await callShopeePost(
            "/api/v2/logistics/download_shipping_document",
            {
              order_list: batch.map((sn) => ({
                order_sn: sn,
                shipping_document_type: docTypeUsed,
              })),
            },
            creds,
            true
          );
        } catch {
          // Fallback: download without forcing document type (uses Seller Centre default)
          pdfBuf = await callShopeePost(
            "/api/v2/logistics/download_shipping_document",
            {
              order_list: batch.map((sn) => ({ order_sn: sn })),
            },
            creds,
            true
          );
        }

        if (Buffer.isBuffer(pdfBuf)) {
          const fname = `shopee_massal_${creds.shopId}_${Date.now()}_${i + 1}.pdf`;
          fs.writeFileSync(path.join(RESI_DIR, fname), pdfBuf);
          downloadedFiles.push(fname);
        }
      }
    }

    if (allShipped.length === 0) {
      return json({
        status: "error",
        message: `Gagal mengatur pengiriman: ${allFailed[0]?.error || "Unknown error"}`,
        shipped: allShipped,
        failed: allFailed,
      });
    }

    return json({
      status: "success",
      shipped: allShipped,
      failed: allFailed,
      files: downloadedFiles,
      message: `Berhasil atur pengiriman ${allShipped.length} pesanan & unduh ${downloadedFiles.length} file resi.`,
    });
  }

  return null;
}

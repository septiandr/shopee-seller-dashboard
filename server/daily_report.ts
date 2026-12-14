import { initAllTables, loadConfig, type AppConfig } from "./db";
import { calculateShopeeDeductions } from "./importers/orders";
import { callShopeeGet, ensureValidAccessToken } from "./shopee";

interface CampaignMeta {
  campaignId: number;
  itemIds: string[];
  adName: string;
  status: string;
  biddingMethod: string;
  roasTarget: number | null;
  campaignBudget: number | null;
}

interface DailyOrderAgg {
  validOrders: number;
  completedOrders: number;
  unpaidOrders: number;
  cancelledOrders: number;
  validUnits: number;
  cancelledUnits: number;
  realGmv: number;
  cancelledGmv: number;
  unpaidGmv: number;
  shopeeFees: number;
  hpp: number;
  grossProfit: number;
}

interface DailyAdAgg {
  imp: number;
  clicks: number;
  spend: number;
  broadOrders: number;
  broadGmv: number;
}

function emptyOrderAgg(): DailyOrderAgg {
  return {
    validOrders: 0,
    completedOrders: 0,
    unpaidOrders: 0,
    cancelledOrders: 0,
    validUnits: 0,
    cancelledUnits: 0,
    realGmv: 0,
    cancelledGmv: 0,
    unpaidGmv: 0,
    shopeeFees: 0,
    hpp: 0,
    grossProfit: 0,
  };
}

function emptyAdAgg(): DailyAdAgg {
  return { imp: 0, clicks: 0, spend: 0, broadOrders: 0, broadGmv: 0 };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatDdMmYyyy(d: Date): string {
  return `${pad2(d.getDate())}-${pad2(d.getMonth() + 1)}-${d.getFullYear()}`;
}

function formatIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function formatIsoDateFromUnix(unixSec?: number): string {
  if (!unixSec) return "";
  return formatIsoDate(new Date(unixSec * 1000));
}

function formatLocalTimestampFromUnix(unixSec?: number): string {
  if (!unixSec) return "-";
  const d = new Date(unixSec * 1000);
  return `${formatIsoDate(d)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function ddMmYyyyToIso(s: string): string {
  const [dd, mm, yyyy] = s.split("-");
  return dd && mm && yyyy ? `${yyyy}-${mm}-${dd}` : s;
}

function formatRp(n: number): string {
  const sign = n < 0 ? "-" : "";
  const abs = Math.round(Math.abs(n));
  return `${sign}Rp ${abs.toLocaleString("id-ID")}`;
}

function detectHasBolt(variationName: string): boolean {
  const lower = variationName.toLowerCase();
  if (lower.includes("tanpa baut") || lower.includes("no baut") || lower.includes("non baut")) {
    return false;
  }
  return lower.includes("baut") || lower.includes("mur") || lower.includes("lengkap");
}

function classifyOrderStatus(status: string): "VALID" | "UNPAID" | "CANCELLED" {
  const upper = status.toUpperCase();
  if (upper === "CANCELLED" || upper === "IN_CANCEL") return "CANCELLED";
  if (upper === "UNPAID") return "UNPAID";
  return "VALID";
}

function computeOrderMetrics(
  ord: Record<string, any>,
  cfg: AppConfig
): {
  units: number;
  subtotal: number;
  hpp: number;
  shopeeFees: number;
  grossProfit: number;
  summaryItems: string;
  perItem: {
    itemId: string;
    units: number;
    subtotal: number;
    hpp: number;
    shopeeFees: number;
    grossProfit: number;
  }[];
} {
  const items = Array.isArray(ord.item_list) && ord.item_list.length > 0 ? ord.item_list : [];
  let units = 0;
  let itemSubtotal = 0;
  let hpp = 0;
  const hppCover = Number(cfg.hpp_cover ?? 6200);
  const hppBolt = Number(cfg.hpp_bolt ?? 1400);
  const extraBubble = Number(cfg.extra_bubble_cost ?? 0);
  const itemParts: string[] = [];

  const rawLines: { itemId: string; qty: number; lineSub: number; lineHpp: number }[] = [];

  for (const it of items) {
    const qty = Math.max(1, Number(it.model_quantity_purchased || 1));
    const varName = String(it.model_name || "");
    const unitPrice = Number(it.model_discounted_price || 0);
    const hasBolt = detectHasBolt(varName);
    const isBubble = varName.toLowerCase().includes("bubble");
    const lineSub = unitPrice * qty;
    const lineHpp = qty * (hppCover + (hasBolt ? hppBolt : 0) + (isBubble ? extraBubble : 0));

    units += qty;
    itemSubtotal += lineSub;
    hpp += lineHpp;

    const itemId = it.item_id ? String(it.item_id) : "unknown";
    rawLines.push({ itemId, qty, lineSub, lineHpp });
    const itemIdLabel = it.item_id ? `#${it.item_id}` : String(it.item_name || "Item").slice(0, 18);
    itemParts.push(`${itemIdLabel}${varName ? `(${varName})` : ""} x${qty}`);
  }

  if (items.length === 0) {
    units = 1;
    hpp = hppCover;
    rawLines.push({ itemId: "unknown", qty: 1, lineSub: 0, lineHpp: hppCover });
  }

  // Fallback for bundle-deal orders where Shopee returns model_discounted_price = 0 per item
  const orderAmount = Number(ord.total_amount || 0);
  const subtotal = itemSubtotal > 0 ? itemSubtotal : orderAmount;
  const deductions = calculateShopeeDeductions(subtotal, cfg);
  const grossProfit = deductions.net_payout - hpp;

  // Aggregate metrics per item_id (handles multi-variation lines of same item cleanly)
  const itemBuckets = new Map<string, { units: number; subtotal: number; hpp: number }>();
  for (const line of rawLines) {
    const allocSub =
      itemSubtotal > 0 ? line.lineSub : subtotal * (units > 0 ? line.qty / units : 1);
    const cur = itemBuckets.get(line.itemId) || { units: 0, subtotal: 0, hpp: 0 };
    cur.units += line.qty;
    cur.subtotal += allocSub;
    cur.hpp += line.lineHpp;
    itemBuckets.set(line.itemId, cur);
  }

  const perItem: {
    itemId: string;
    units: number;
    subtotal: number;
    hpp: number;
    shopeeFees: number;
    grossProfit: number;
  }[] = [];

  for (const [itemId, b] of itemBuckets.entries()) {
    const share = subtotal > 0 ? b.subtotal / subtotal : 1 / Math.max(1, itemBuckets.size);
    const itemFees = Math.round(deductions.total_shopee_deductions * share);
    perItem.push({
      itemId,
      units: b.units,
      subtotal: Math.round(b.subtotal),
      hpp: b.hpp,
      shopeeFees: itemFees,
      grossProfit: Math.round(b.subtotal) - itemFees - b.hpp,
    });
  }

  return {
    units,
    subtotal,
    hpp,
    shopeeFees: deductions.total_shopee_deductions,
    grossProfit,
    summaryItems: itemParts.join(", ") || "-",
    perItem,
  };
}

async function main() {
  initAllTables();
  const cfg = loadConfig();
  const creds = await ensureValidAccessToken();

  const daysArg = process.argv.find((a) => a.startsWith("--days="));
  const numDays = Math.max(1, Math.min(14, Number(daysArg?.split("=")[1] || 3)));

  const now = new Date();
  const dateWindow: string[] = [];
  for (let offset = numDays - 1; offset >= 0; offset--) {
    const d = new Date(now);
    d.setDate(now.getDate() - offset);
    dateWindow.push(formatIsoDate(d));
  }
  const startDateDdMmYyyy = formatDdMmYyyy(new Date(now.getTime() - (numDays - 1) * 86400 * 1000));
  const endDateDdMmYyyy = formatDdMmYyyy(now);

  console.log("====================================================================");
  console.log(`LAPORAN HARIAN SHOPEE LIVE — TOKO ZERA (shop_id: ${creds.shopId})`);
  console.log(`Waktu Cetak : ${formatLocalTimestampFromUnix(Math.floor(now.getTime() / 1000))} WIB`);
  console.log(`Environment : ${creds.env.toUpperCase()} | Rentang Iklan: ${startDateDdMmYyyy} s/d ${endDateDdMmYyyy}`);
  console.log("====================================================================\n");

  // 1. Saldo Iklan
  console.log("[1] SALDO IKLAN");
  try {
    const balResp = await callShopeeGet("/api/v2/ads/get_total_balance", {}, creds);
    const totalBal = typeof balResp?.total_balance === "number" ? balResp.total_balance : null;
    console.log(`  Total Saldo Iklan : ${totalBal !== null ? formatRp(totalBal) : JSON.stringify(balResp)}`);
  } catch (err) {
    console.log(`  [ERROR] Gagal mengambil saldo iklan: ${err instanceof Error ? err.message : String(err)}`);
  }
  console.log("");

  // 2. Campaign Settings
  console.log("[2] SETTING CAMPAIGN IKLAN PRODUK (READ-ONLY)");
  const campaigns = new Map<number, CampaignMeta>();
  const discoveredItemIds = new Set<string>(["50601691171", "53251197708", "57702192586"]);

  try {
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
      for (const row of list) {
        if (row.campaign_id) campaignIds.push(Number(row.campaign_id));
      }
      hasNext = Boolean(idResp?.has_next_page);
      offset += 100;
      if (list.length === 0) break;
    }

    for (let i = 0; i < campaignIds.length; i += 50) {
      const chunk = campaignIds.slice(i, i + 50);
      const setResp = await callShopeeGet(
        "/api/v2/ads/get_product_level_campaign_setting_info",
        { campaign_id_list: chunk.join(","), info_type_list: "1,2,3,4" },
        creds
      );
      for (const c of (setResp?.campaign_list || []) as any[]) {
        const cid = Number(c.campaign_id);
        const common = c.common_info || {};
        const autoBid = c.auto_bidding_info || {};
        const itemIds = Array.isArray(common.item_id_list)
          ? common.item_id_list.map((x: unknown) => String(x))
          : [];
        for (const id of itemIds) discoveredItemIds.add(id);

        const meta: CampaignMeta = {
          campaignId: cid,
          itemIds,
          adName: String(common.ad_name || `Campaign #${cid}`),
          status: String(common.campaign_status || "-"),
          biddingMethod: String(common.bidding_method || "-"),
          roasTarget: typeof autoBid.roas_target === "number" ? autoBid.roas_target : null,
          campaignBudget: typeof common.campaign_budget === "number" ? common.campaign_budget : null,
        };
        campaigns.set(cid, meta);

        if (meta.status === "ongoing" || meta.status === "paused") {
          const budgetLabel =
            meta.campaignBudget === null
              ? "-"
              : meta.campaignBudget === 0
                ? "Unlimited (0)"
                : formatRp(meta.campaignBudget);
          console.log(
            `  - Campaign ${meta.campaignId} | Item: ${meta.itemIds.join(",") || "-"} | Status: ${meta.status.toUpperCase()} | Bid: ${meta.biddingMethod} | Target ROAS: ${meta.roasTarget ?? "-"} | Budget: ${budgetLabel}`
          );
          console.log(`    Nama: ${meta.adName}`);
        }
      }
    }

    const activeCount = Array.from(campaigns.values()).filter(
      (c) => c.status === "ongoing" || c.status === "paused"
    ).length;
    console.log(`  (Total campaign terdeteksi: ${campaigns.size}; aktif/paused ditampilkan: ${activeCount})`);

    if (campaigns.size === 0) {
      console.log("  Tidak ada campaign produk ditemukan.");
    }
  } catch (err) {
    console.log(`  [ERROR] Gagal mengambil setting campaign: ${err instanceof Error ? err.message : String(err)}`);
  }
  console.log("");

  // 3. Performa Iklan Harian
  console.log(`[3] PERFORMA IKLAN HARIAN (${numDays} HARI TERAKHIR)`);
  const adSpendByDate = new Map<string, number>();
  const adByDateItem = new Map<string, DailyAdAgg>();
  for (const d of dateWindow) adSpendByDate.set(d, 0);

  try {
    const campaignIdList = Array.from(campaigns.keys());
    if (campaignIdList.length === 0) {
      console.log("  Tidak ada campaign_id untuk ditarik performanya.");
    } else {
      const perfByDate = new Map<string, { campaignId: number; itemLabel: string; metrics: any }[]>();

      for (let i = 0; i < campaignIdList.length; i += 20) {
        const chunk = campaignIdList.slice(i, i + 20);
        const perfResp = await callShopeeGet(
          "/api/v2/ads/get_product_campaign_daily_performance",
          {
            campaign_id_list: chunk.join(","),
            start_date: startDateDdMmYyyy,
            end_date: endDateDdMmYyyy,
          },
          creds
        );

        for (const camp of (perfResp?.campaign_list || []) as any[]) {
          const cid = Number(camp.campaign_id);
          const meta = campaigns.get(cid);
          const itemLabel = meta?.itemIds[0] || String(cid);
          const isCurrent = meta?.status === "ongoing" || meta?.status === "paused";

          for (const m of (camp.metrics_list || []) as any[]) {
            const rawDate = String(m.date || "");
            if (!rawDate) continue;
            const isoDate = ddMmYyyyToIso(rawDate);
            const expense = Number(m.expense || 0);
            const imp = Number(m.impression || 0);
            const clicks = Number(m.clicks || 0);
            const broadOrder = Number(m.broad_order || 0);
            const broadGmv = Number(m.broad_gmv || 0);

            adSpendByDate.set(isoDate, (adSpendByDate.get(isoDate) || 0) + expense);

            const key = `${isoDate}|${itemLabel}`;
            const itemAgg = adByDateItem.get(key) || emptyAdAgg();
            itemAgg.imp += imp;
            itemAgg.clicks += clicks;
            itemAgg.spend += expense;
            itemAgg.broadOrders += broadOrder;
            itemAgg.broadGmv += broadGmv;
            adByDateItem.set(key, itemAgg);

            if (!isCurrent && imp === 0 && clicks === 0 && expense === 0) continue;

            const bucket = perfByDate.get(isoDate) || [];
            bucket.push({ campaignId: cid, itemLabel, metrics: m });
            perfByDate.set(isoDate, bucket);
          }
        }
      }

      const sortedDates = Array.from(new Set([...dateWindow, ...perfByDate.keys()])).sort();
      for (const isoDate of sortedDates) {
        const rows = perfByDate.get(isoDate) || [];
        let daySpend = 0;
        let dayClicks = 0;
        let dayImp = 0;
        let dayBroadOrders = 0;
        let dayBroadGmv = 0;

        console.log(`  Tanggal ${isoDate}:`);
        if (rows.length === 0) {
          console.log("    (Belum ada data metrik iklan)");
          continue;
        }
        for (const row of rows) {
          const m = row.metrics;
          const imp = Number(m.impression || 0);
          const clicks = Number(m.clicks || 0);
          const ctrPct = Number(m.ctr || 0) * 100;
          const expense = Number(m.expense || 0);
          const cpc = clicks > 0 ? expense / clicks : 0;
          const broadOrder = Number(m.broad_order || 0);
          const broadGmv = Number(m.broad_gmv || 0);
          const broadRoi = Number(m.broad_roi || (expense > 0 ? broadGmv / expense : 0));
          const directOrder = Number(m.direct_order || 0);
          const directGmv = Number(m.direct_gmv || 0);

          daySpend += expense;
          dayClicks += clicks;
          dayImp += imp;
          dayBroadOrders += broadOrder;
          dayBroadGmv += broadGmv;

          console.log(
            `    - Cmp ${row.campaignId} (Item ${row.itemLabel}): Imp=${imp}, Klik=${clicks} (CTR ${ctrPct.toFixed(2)}%), Spend=${formatRp(expense)} (CPC ${formatRp(cpc)}), Broad=${broadOrder} ord / ${formatRp(broadGmv)} (ROAS ${broadRoi.toFixed(2)}x), Direct=${directOrder} ord / ${formatRp(directGmv)}`
          );
        }
        const dayCpc = dayClicks > 0 ? daySpend / dayClicks : 0;
        const dayBroadRoas = daySpend > 0 ? dayBroadGmv / daySpend : 0;
        console.log(
          `    => Total Iklan ${isoDate}: Imp=${dayImp}, Klik=${dayClicks}, Spend=${formatRp(daySpend)} (Avg CPC ${formatRp(dayCpc)}), Broad=${dayBroadOrders} ord / ${formatRp(dayBroadGmv)} (ROAS Iklan ${dayBroadRoas.toFixed(2)}x)`
        );
      }
    }
  } catch (err) {
    console.log(`  [ERROR] Gagal mengambil performa iklan harian: ${err instanceof Error ? err.message : String(err)}`);
  }
  console.log("");

  // 4. Pesanan Riil & Perbandingan Closing vs ROAS Iklan
  console.log(`[4] PESANAN RIIL (${numDays} HARI TERAKHIR) & LABA BERSIH RIIL`);
  const orderAggByDate = new Map<string, DailyOrderAgg>();
  const orderByDateItem = new Map<string, DailyOrderAgg>();
  for (const d of dateWindow) {
    orderAggByDate.set(d, emptyOrderAgg());
  }

  try {
    const startOfWindow = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (numDays - 1), 0, 0, 0);
    const timeTo = Math.floor(now.getTime() / 1000);
    const timeFrom = Math.floor(startOfWindow.getTime() / 1000);
    const orderSns: string[] = [];
    let cursor = "";
    let hasMore = true;

    while (hasMore && orderSns.length < 500) {
      const listResp = await callShopeeGet(
        "/api/v2/order/get_order_list",
        {
          time_range_field: "create_time",
          time_from: timeFrom,
          time_to: timeTo,
          page_size: 50,
          ...(cursor ? { cursor } : {}),
        },
        creds
      );
      const rows = (listResp?.order_list || []) as { order_sn: string }[];
      for (const r of rows) {
        if (r.order_sn && !orderSns.includes(r.order_sn)) {
          orderSns.push(r.order_sn);
        }
      }
      hasMore = Boolean(listResp?.more);
      cursor = String(listResp?.next_cursor || "");
      if (!cursor) break;
    }

    const detailedOrders: any[] = [];
    for (let i = 0; i < orderSns.length; i += 50) {
      const chunk = orderSns.slice(i, i + 50);
      const detailResp = await callShopeeGet(
        "/api/v2/order/get_order_detail",
        {
          order_sn_list: chunk.join(","),
          response_optional_fields: "item_list,pay_time,payment_method,total_amount",
        },
        creds
      );
      detailedOrders.push(...((detailResp?.order_list || []) as any[]));
    }

    detailedOrders.sort((a, b) => Number(a.create_time || 0) - Number(b.create_time || 0));

    if (detailedOrders.length === 0) {
      console.log(`  Tidak ada pesanan dalam ${numDays} hari terakhir.`);
    } else {
      console.log(`  Rincian Pesanan ${numDays} Hari Terakhir:`);
      for (const ord of detailedOrders) {
        const orderSn = String(ord.order_sn || "-");
        const statusRaw = String(ord.order_status || "-");
        const statusKind = classifyOrderStatus(statusRaw);
        const isCompleted = statusRaw.toUpperCase() === "COMPLETED";
        const createdIso = formatIsoDateFromUnix(ord.create_time) || formatIsoDate(now);
        const createdTime = formatLocalTimestampFromUnix(ord.create_time);
        const paymentMethod = String(ord.payment_method || "-");

        const metrics = computeOrderMetrics(ord, cfg);
        const bucket = orderAggByDate.get(createdIso) || emptyOrderAgg();

        if (statusKind === "VALID") {
          bucket.validOrders += 1;
          if (isCompleted) bucket.completedOrders += 1;
          bucket.validUnits += metrics.units;
          bucket.realGmv += metrics.subtotal;
          bucket.shopeeFees += metrics.shopeeFees;
          bucket.hpp += metrics.hpp;
          bucket.grossProfit += metrics.grossProfit;
        } else if (statusKind === "UNPAID") {
          bucket.unpaidOrders += 1;
          bucket.unpaidGmv += metrics.subtotal;
        } else {
          bucket.cancelledOrders += 1;
          bucket.cancelledUnits += metrics.units;
          bucket.cancelledGmv += metrics.subtotal;
        }
        orderAggByDate.set(createdIso, bucket);

        for (const pi of metrics.perItem) {
          const itemKey = `${createdIso}|${pi.itemId}`;
          const itemBucket = orderByDateItem.get(itemKey) || emptyOrderAgg();
          if (statusKind === "VALID") {
            itemBucket.validOrders += 1;
            if (isCompleted) itemBucket.completedOrders += 1;
            itemBucket.validUnits += pi.units;
            itemBucket.realGmv += pi.subtotal;
            itemBucket.shopeeFees += pi.shopeeFees;
            itemBucket.hpp += pi.hpp;
            itemBucket.grossProfit += pi.grossProfit;
          } else if (statusKind === "UNPAID") {
            itemBucket.unpaidOrders += 1;
            itemBucket.unpaidGmv += pi.subtotal;
          } else {
            itemBucket.cancelledOrders += 1;
            itemBucket.cancelledUnits += pi.units;
            itemBucket.cancelledGmv += pi.subtotal;
          }
          orderByDateItem.set(itemKey, itemBucket);
        }

        console.log(
          `    - ${orderSn} | ${createdTime} | ${statusKind} (${statusRaw}) | ${paymentMethod} | ${metrics.units} pcs | Subtotal=${formatRp(metrics.subtotal)} | Fee=${formatRp(metrics.shopeeFees)} | HPP=${formatRp(metrics.hpp)} | LabaKotor=${formatRp(metrics.grossProfit)}`
        );
        console.log(`      Item: ${metrics.summaryItems}`);
      }
    }

    console.log("\n  Rekap Harian Toko (Iklan vs Penjualan Closing Riil):");
    const allDates = Array.from(new Set([...dateWindow, ...orderAggByDate.keys(), ...adSpendByDate.keys()])).sort();
    for (const d of allDates) {
      const agg = orderAggByDate.get(d) || emptyOrderAgg();
      const adSpend = adSpendByDate.get(d) || 0;
      const realNetProfit = agg.grossProfit - adSpend;
      const realRoas = adSpend > 0 ? agg.realGmv / adSpend : 0;
      const totalAttempts = agg.validOrders + agg.cancelledOrders;
      const cancelRate = totalAttempts > 0 ? (agg.cancelledOrders / totalAttempts) * 100 : 0;

      console.log(
        `    ${d} | Closing:${agg.validOrders} (Selesai:${agg.completedOrders}, ${agg.validUnits}pcs) Unpaid:${agg.unpaidOrders} Batal:${agg.cancelledOrders} (${cancelRate.toFixed(0)}%) | OmzetClosing:${formatRp(agg.realGmv)} | Fee:${formatRp(agg.shopeeFees)} | HPP:${formatRp(agg.hpp)} | LabaKotor:${formatRp(agg.grossProfit)} | Iklan:${formatRp(adSpend)} | LabaBersihRiil:${formatRp(realNetProfit)} | ROAS Riil:${realRoas.toFixed(2)}x`
      );
    }

    console.log("\n[4B] PERBANDINGAN PER PRODUK: KLAIM ROAS IKLAN VS PENJUALAN CLOSING RIIL");
    const productIds = Array.from(
      new Set([
        "50601691171",
        "53251197708",
        "57702192586",
        ...Array.from(adByDateItem.keys()).map((k) => k.split("|")[1] || ""),
        ...Array.from(orderByDateItem.keys()).map((k) => k.split("|")[1] || ""),
      ])
    ).filter(Boolean);

    for (const itemId of productIds) {
      const totAd = emptyAdAgg();
      const totOrd = emptyOrderAgg();
      const activeDays: string[] = [];

      for (const d of allDates) {
        const key = `${d}|${itemId}`;
        const ad = adByDateItem.get(key) || emptyAdAgg();
        const ord = orderByDateItem.get(key) || emptyOrderAgg();
        totAd.imp += ad.imp;
        totAd.clicks += ad.clicks;
        totAd.spend += ad.spend;
        totAd.broadOrders += ad.broadOrders;
        totAd.broadGmv += ad.broadGmv;
        totOrd.validOrders += ord.validOrders;
        totOrd.completedOrders += ord.completedOrders;
        totOrd.unpaidOrders += ord.unpaidOrders;
        totOrd.cancelledOrders += ord.cancelledOrders;
        totOrd.validUnits += ord.validUnits;
        totOrd.cancelledUnits += ord.cancelledUnits;
        totOrd.realGmv += ord.realGmv;
        totOrd.cancelledGmv += ord.cancelledGmv;
        totOrd.unpaidGmv += ord.unpaidGmv;
        totOrd.shopeeFees += ord.shopeeFees;
        totOrd.hpp += ord.hpp;
        totOrd.grossProfit += ord.grossProfit;

        if (ad.imp > 0 || ad.spend > 0 || ord.validOrders > 0 || ord.cancelledOrders > 0 || ord.unpaidOrders > 0) {
          const dRoasIklan = ad.spend > 0 ? ad.broadGmv / ad.spend : 0;
          const dRoasRiil = ad.spend > 0 ? ord.realGmv / ad.spend : 0;
          const dNet = ord.grossProfit - ad.spend;
          activeDays.push(
            `      ${d}: Iklan=${ad.clicks}klik/${formatRp(ad.spend)} (Klaim ${ad.broadOrders}ord/${formatRp(ad.broadGmv)}/ROAS ${dRoasIklan.toFixed(2)}x) vs Closing=${ord.validOrders}ord/${ord.validUnits}pcs (${ord.cancelledOrders}batal, ${ord.unpaidOrders}unpaid) | OmzetClosing=${formatRp(ord.realGmv)} | ROAS Riil=${dRoasRiil.toFixed(2)}x | Net=${formatRp(dNet)}`
          );
        }
      }

      if (activeDays.length === 0) continue;

      const totRoasIklan = totAd.spend > 0 ? totAd.broadGmv / totAd.spend : 0;
      const totRoasRiil = totAd.spend > 0 ? totOrd.realGmv / totAd.spend : 0;
      const totNet = totOrd.grossProfit - totAd.spend;
      const totAttempts = totOrd.validOrders + totOrd.cancelledOrders;
      const totCancelRate = totAttempts > 0 ? (totOrd.cancelledOrders / totAttempts) * 100 : 0;
      const closeRatePct = totAd.clicks > 0 ? (totOrd.validOrders / totAd.clicks) * 100 : 0;

      console.log(`  Produk #${itemId} (${numDays} hari):`);
      for (const line of activeDays) console.log(line);
      console.log(
        `    => TOTAL #${itemId}: Spend=${formatRp(totAd.spend)} (${totAd.clicks}klik) | KlaimIklan=${totAd.broadOrders}ord/${formatRp(totAd.broadGmv)} (ROAS Iklan ${totRoasIklan.toFixed(2)}x) vs CLOSING RIIL=${totOrd.validOrders}ord/${totOrd.validUnits}pcs (Selesai:${totOrd.completedOrders}, Batal:${totOrd.cancelledOrders} [${totCancelRate.toFixed(0)}%], Unpaid:${totOrd.unpaidOrders}, CloseRate:${closeRatePct.toFixed(1)}%) | OmzetClosing=${formatRp(totOrd.realGmv)} | ROAS RIIL=${totRoasRiil.toFixed(2)}x | LabaBersihRiil=${formatRp(totNet)}`
      );
    }
  } catch (err) {
    console.log(`  [ERROR] Gagal mengambil pesanan 48 jam terakhir: ${err instanceof Error ? err.message : String(err)}`);
  }
  console.log("");

  // 5. Kesehatan Produk (3 produk utama + item aktif lain yang punya penjualan/views)
  console.log("[5] KESEHATAN PRODUK (SOLD COUNT & RATING)");
  try {
    const coreItems = ["50601691171", "53251197708", "57702192586"];
    const itemIds = Array.from(new Set([...coreItems, ...discoveredItemIds]));
    const extraResp = await callShopeeGet(
      "/api/v2/product/get_item_extra_info",
      { item_id_list: itemIds.join(",") },
      creds
    );
    const itemList = (extraResp?.item_list || []) as any[];
    if (itemList.length === 0) {
      console.log("  Tidak ada data item_extra_info yang dikembalikan.");
    } else {
      for (const item of itemList) {
        const idStr = String(item.item_id);
        const sale = Number(item.sale ?? 0);
        const views = Number(item.views ?? 0);
        if (!coreItems.includes(idStr) && sale === 0 && views === 0) continue;
        console.log(
          `  - Item ${item.item_id} | Terjual(sale): ${sale} | Rating: ${Number(item.rating_star || 0).toFixed(2)} | Komentar: ${item.comment_count ?? 0} | Views: ${views} | Likes: ${item.likes ?? 0}`
        );
      }
    }
  } catch (err) {
    console.log(`  [ERROR] Gagal mengambil kesehatan produk: ${err instanceof Error ? err.message : String(err)}`);
  }

  console.log("\n====================================================================");
  console.log("Catatan: Script ini 100% READ-ONLY (tidak mengubah iklan/harga/promo).");
  console.log("====================================================================");
}

main().catch((err) => {
  console.error("Fatal error daily_report:", err instanceof Error ? err.message : String(err));
  process.exit(1);
});

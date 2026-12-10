import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { BASE_DIR, getDb, initAllTables, loadConfig, nowLocalTimestamp, type AppConfig } from "../db";

export function parseNum(val: unknown): number {
  if (val === null || val === undefined) return 0;
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  let s = String(val).trim().replace(/Rp/gi, "").replace(/\s+/g, "");
  if (!s || s.toLowerCase() === "nan") return 0;
  if (s.includes(",") && s.includes(".")) {
    s = s.replace(/\./g, "").replace(",", ".");
  } else if (s.includes(".")) {
    s = s.replace(/\./g, "");
  } else if (s.includes(",")) {
    s = s.replace(",", ".");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export function calculateShopeeDeductions(subtotal: number, config: AppConfig) {
  const adminPct = Number(config.shopee_admin_fee_pct ?? 8.25) / 100.0;
  const processFlat = Number(config.shopee_process_fee_flat ?? 1250.0);
  const gratisOngkirPct = Number(config.shopee_gratis_ongkir_xtra_pct ?? 5.5) / 100.0;
  const promoPct = Number(config.shopee_promo_auto_topup_pct ?? 3.33) / 100.0;
  const pph22Pct = Number(config.shopee_pph22_pct ?? 0.5) / 100.0;

  const shopee_admin_fee = Math.round(subtotal * adminPct);
  const shopee_process_fee = subtotal > 0 ? processFlat : 0.0;
  const shopee_gratis_ongkir_xtra = Math.round(subtotal * gratisOngkirPct);
  const shopee_promo_fee = Math.round(subtotal * promoPct);
  const shopee_pph22 = Math.round(subtotal * pph22Pct);

  const total_shopee_deductions =
    shopee_admin_fee +
    shopee_process_fee +
    shopee_gratis_ongkir_xtra +
    shopee_promo_fee +
    shopee_pph22;
  const net_payout = Math.max(0.0, subtotal - total_shopee_deductions);

  return {
    shopee_admin_fee,
    shopee_process_fee,
    shopee_gratis_ongkir_xtra,
    shopee_promo_fee,
    shopee_pph22,
    total_shopee_deductions,
    net_payout,
  };
}

export function importExcelFile(filePath: string) {
  initAllTables();
  const config = loadConfig();
  if (!fs.existsSync(filePath)) {
    return { status: "error", message: `File ${filePath} tidak ditemukan` };
  }

  const buf = fs.readFileSync(filePath);
  const wb = XLSX.read(buf, { type: "buffer", cellDates: false });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    return { status: "error", message: "Workbook Excel kosong" };
  }
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });
  if (rows.length < 2) {
    return { status: "error", message: "File Excel tidak memiliki baris data" };
  }

  const headers = (rows[0] || []).map((h) => String(h ?? "").trim());
  const headerMap: Record<string, number> = {};
  headers.forEach((h, i) => {
    if (h) headerMap[h] = i;
  });

  if (!("No. Pesanan" in headerMap)) {
    return { status: "error", message: "Kolom 'No. Pesanan' tidak ditemukan di template Excel" };
  }

  const db = getDb();
  const fileName = path.basename(filePath);
  const resolvedPath = path.resolve(filePath);
  let inserted = 0;
  let updated = 0;
  let total = 0;

  const findExisting = db.query("SELECT id FROM orders WHERE order_no = ? AND product_name = ? AND variation_name = ?");
  const updateStmt = db.query(`
    UPDATE orders SET
      order_status = ?, tracking_no = ?, shipping_option = ?, payment_method = ?,
      order_created_at = ?, order_paid_at = ?, order_completed_at = ?,
      qty = ?, price_unit = ?, subtotal = ?, seller_discount = ?, seller_voucher = ?,
      shopee_voucher = ?, total_payment = ?, net_revenue = ?,
      shopee_admin_fee = ?, shopee_process_fee = ?, shopee_gratis_ongkir_xtra = ?,
      shopee_promo_fee = ?, shopee_pph22 = ?, total_shopee_deductions = ?, net_payout = ?,
      hpp_cover_unit = ?, hpp_bolt_unit = ?, total_hpp_cover = ?, total_hpp_bolt = ?,
      total_hpp = ?, profit = ?, margin_pct = ?,
      city = ?, province = ?, raw_address = ?, source_file = ?, imported_at = ?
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
      province, raw_address, source_file, imported_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `);

  const tx = db.transaction(() => {
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const g = (col: string) => {
        const idx = headerMap[col];
        if (idx === undefined) return "";
        const val = row[idx];
        return val !== null && val !== undefined ? String(val).trim() : "";
      };

      const order_no = g("No. Pesanan");
      if (!order_no || order_no.toLowerCase() === "nan") continue;
      total++;

      const order_status = g("Status Pesanan");
      const tracking_no = g("No. Resi");
      const shipping_option = g("Opsi Pengiriman");
      const payment_method = g("Metode Pembayaran");
      const order_created_at = g("Waktu Pesanan Dibuat");
      const order_paid_at = g("Waktu Pembayaran Dilakukan");
      const order_completed_at = g("Waktu Pesanan Selesai");
      const product_name = g("Nama Produk");
      const variation_name = g("Nama Variasi");
      const varLower = variation_name.toLowerCase();

      let has_bolt = 0;
      if (varLower.includes("tanpa baut") || varLower.includes("no baut") || varLower.includes("non baut")) {
        has_bolt = 0;
      } else if (
        varLower.includes("+ baut") ||
        varLower.includes("+baut") ||
        varLower.includes("plus baut") ||
        varLower.includes("dengan baut") ||
        varLower.includes("baut")
      ) {
        has_bolt = 1;
      }

      let model_type = "Lainnya";
      if (varLower.includes("old")) model_type = "Model Old";
      else if (varLower.includes("new")) model_type = "Model New";

      let pack_type = "Biasa";
      if (varLower.includes("bubble")) pack_type = "Extra Bubble";

      let qty = Math.trunc(parseNum(g("Jumlah")));
      if (qty <= 0) qty = 1;

      let price_unit = parseNum(g("Harga Setelah Diskon"));
      if (price_unit <= 0) price_unit = parseNum(g("Harga Awal"));

      let subtotal = parseNum(g("Subtotal Pesanan"));
      if (subtotal <= 0) subtotal = price_unit * qty;

      const seller_discount = parseNum(g("Diskon Dari Penjual"));
      const seller_voucher = parseNum(g("Voucher Ditanggung Penjual"));
      const shopee_voucher = parseNum(g("Voucher Ditanggung Shopee"));
      const total_payment = parseNum(g("Total Pembayaran"));

      let net_revenue = subtotal - seller_discount - seller_voucher;
      if (net_revenue <= 0) net_revenue = subtotal;

      const hpp_cover_unit = Number(config.hpp_cover ?? 6000);
      const hpp_bolt_unit = has_bolt ? Number(config.hpp_bolt ?? 2000) : 0.0;
      const extra_bubble_cost = pack_type === "Extra Bubble" ? Number(config.extra_bubble_cost ?? 0) : 0.0;

      const total_hpp_cover = hpp_cover_unit * qty;
      const total_hpp_bolt = hpp_bolt_unit * qty;
      const total_hpp = total_hpp_cover + total_hpp_bolt + extra_bubble_cost * qty;

      const deductions = calculateShopeeDeductions(subtotal, config);
      const profit = deductions.net_payout - total_hpp;
      const margin_pct = subtotal > 0 ? (profit / subtotal) * 100.0 : 0.0;

      const buyer_username = g("Username (Pembeli)");
      const recipient_name = g("Nama Penerima");
      const city = g("Kota/Kabupaten");
      const province = g("Provinsi");
      const raw_address = g("Alamat Pengiriman");
      const imported_at = nowLocalTimestamp();

      const existing = findExisting.get(order_no, product_name, variation_name) as { id: number } | null;
      if (existing) {
        updateStmt.run(
          order_status, tracking_no, shipping_option, payment_method,
          order_created_at, order_paid_at, order_completed_at,
          qty, price_unit, subtotal, seller_discount, seller_voucher,
          shopee_voucher, total_payment, net_revenue,
          deductions.shopee_admin_fee, deductions.shopee_process_fee, deductions.shopee_gratis_ongkir_xtra,
          deductions.shopee_promo_fee, deductions.shopee_pph22, deductions.total_shopee_deductions, deductions.net_payout,
          hpp_cover_unit, hpp_bolt_unit, total_hpp_cover, total_hpp_bolt,
          total_hpp, profit, margin_pct,
          city, province, raw_address, fileName, imported_at,
          existing.id
        );
        updated++;
      } else {
        insertStmt.run(
          order_no, order_status, tracking_no, shipping_option, payment_method,
          order_created_at, order_paid_at, order_completed_at, product_name,
          variation_name, model_type, has_bolt, pack_type, qty, price_unit,
          subtotal, seller_discount, seller_voucher, shopee_voucher, total_payment,
          net_revenue, deductions.shopee_admin_fee, deductions.shopee_process_fee, deductions.shopee_gratis_ongkir_xtra,
          deductions.shopee_promo_fee, deductions.shopee_pph22, deductions.total_shopee_deductions, deductions.net_payout,
          hpp_cover_unit, hpp_bolt_unit, total_hpp_cover, total_hpp_bolt,
          total_hpp, profit, margin_pct, buyer_username, recipient_name, city,
          province, raw_address, fileName, imported_at
        );
        inserted++;
      }
    }

    const stat = fs.statSync(filePath);
    db.query(`
      INSERT OR REPLACE INTO import_logs (
        file_name, file_path, file_size, file_mtime, imported_at, total_rows, inserted_rows, updated_rows
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(fileName, resolvedPath, stat.size, stat.mtimeMs / 1000, nowLocalTimestamp(), total, inserted, updated);
  });

  tx();

  return { status: "success", file: fileName, total_rows: total, inserted, updated };
}

export function syncWatchFolder(force = false) {
  initAllTables();
  const config = loadConfig();
  const configuredFolder = config.watch_folder || path.join(process.env.HOME || "", "Downloads", "penjualan");
  const candidateDirs = [path.join(BASE_DIR, "penjualan"), BASE_DIR, configuredFolder];

  const filesMap = new Map<string, { path: string; mtime: number; size: number }>();
  for (const dir of candidateDirs) {
    if (!fs.existsSync(dir)) continue;
    let entries: string[] = [];
    try {
      entries = fs.readdirSync(dir);
    } catch {
      continue;
    }
    for (const name of entries) {
      if (
        (name.startsWith("Order.all") && (name.endsWith(".xlsx") || name.endsWith(".xls"))) ||
        (name.startsWith("Order.") && name.endsWith(".xlsx"))
      ) {
        if (!filesMap.has(name)) {
          const fullPath = path.join(dir, name);
          const stat = fs.statSync(fullPath);
          if (stat.isFile()) {
            filesMap.set(name, { path: fullPath, mtime: stat.mtimeMs / 1000, size: stat.size });
          }
        }
      }
    }
  }

  const excelFiles = Array.from(filesMap.values()).sort((a, b) => a.mtime - b.mtime);
  if (excelFiles.length === 0) {
    return { status: "info", message: "Tidak ada file Excel pesanan di folder penjualan" };
  }

  const db = getDb();
  const checkLog = db.query("SELECT file_mtime, file_size FROM import_logs WHERE file_name = ?");
  const results = [];

  for (const f of excelFiles) {
    if (!force) {
      const log = checkLog.get(path.basename(f.path)) as { file_mtime: number; file_size: number } | null;
      if (log && Math.abs(log.file_mtime - f.mtime) < 1 && log.file_size === f.size) {
        continue;
      }
    }
    results.push(importExcelFile(f.path));
  }

  return { status: "success", processed: results, total_files: excelFiles.length };
}

export function recalculateAllOrders() {
  initAllTables();
  const config = loadConfig();
  const hpp_cover_unit = Number(config.hpp_cover ?? 6000);
  const hpp_bolt_unit_default = Number(config.hpp_bolt ?? 2000);
  const extra_bubble_cost_val = Number(config.extra_bubble_cost ?? 0);

  const db = getDb();
  const rows = db.query("SELECT id, qty, subtotal, net_revenue, has_bolt, pack_type FROM orders").all() as {
    id: number;
    qty: number;
    subtotal: number;
    net_revenue: number;
    has_bolt: number;
    pack_type: string;
  }[];

  const updateStmt = db.query(`
    UPDATE orders SET
      shopee_admin_fee = ?, shopee_process_fee = ?, shopee_gratis_ongkir_xtra = ?,
      shopee_promo_fee = ?, shopee_pph22 = ?, total_shopee_deductions = ?, net_payout = ?,
      hpp_cover_unit = ?, hpp_bolt_unit = ?, total_hpp_cover = ?, total_hpp_bolt = ?,
      total_hpp = ?, profit = ?, margin_pct = ?
    WHERE id = ?
  `);

  const tx = db.transaction(() => {
    for (const r of rows) {
      const qty = r.qty;
      const subtotal = r.subtotal > 0 ? r.subtotal : r.net_revenue;
      const bolt_unit = r.has_bolt ? hpp_bolt_unit_default : 0.0;
      const bubble_unit = r.pack_type === "Extra Bubble" ? extra_bubble_cost_val : 0.0;

      const total_hpp_cover = hpp_cover_unit * qty;
      const total_hpp_bolt = bolt_unit * qty;
      const total_hpp = total_hpp_cover + total_hpp_bolt + bubble_unit * qty;

      const deductions = calculateShopeeDeductions(subtotal, config);
      const profit = deductions.net_payout - total_hpp;
      const margin_pct = subtotal > 0 ? (profit / subtotal) * 100.0 : 0.0;

      updateStmt.run(
        deductions.shopee_admin_fee,
        deductions.shopee_process_fee,
        deductions.shopee_gratis_ongkir_xtra,
        deductions.shopee_promo_fee,
        deductions.shopee_pph22,
        deductions.total_shopee_deductions,
        deductions.net_payout,
        hpp_cover_unit,
        bolt_unit,
        total_hpp_cover,
        total_hpp_bolt,
        total_hpp,
        profit,
        margin_pct,
        r.id
      );
    }
  });
  tx();

  return { status: "success", count: rows.length };
}

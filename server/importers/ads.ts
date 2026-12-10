import fs from "node:fs";
import path from "node:path";
import { BASE_DIR, getDb, initAllTables, loadConfig, nowLocalTimestamp } from "../db";

function parseCsvRows(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (ch !== "\r") {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function parseNumAds(v: unknown): number {
  if (v === null || v === undefined) return 0;
  const s = String(v).trim().replace(/Rp/gi, "").replace(/%/g, "").replace(/\s+/g, "").replace(/,/g, "");
  if (!s || s.toLowerCase() === "nan" || s === "-") return 0;
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

export function importAdsCsvFile(filePath: string) {
  initAllTables();
  const config = loadConfig();
  if (!fs.existsSync(filePath)) {
    return { status: "error", message: `File ${filePath} tidak ditemukan` };
  }

  const content = fs.readFileSync(filePath, "utf-8");
  const rows = parseCsvRows(content);
  if (rows.length < 8) {
    return { status: "error", message: "Format file iklan tidak valid (baris kurang dari 8)" };
  }

  let period_raw = "";
  for (const r of rows.slice(0, 7)) {
    if (r.length >= 2 && r[0].trim().toLowerCase() === "periode") {
      period_raw = r[1].trim();
    }
  }

  let period_start = "";
  let period_end = "";
  if (period_raw && period_raw.includes("-")) {
    const parts = period_raw.split("-");
    try {
      const [d1, m1, y1] = parts[0].trim().split("/");
      const [d2, m2, y2] = parts[1].trim().split("/");
      if (d1 && m1 && y1 && d2 && m2 && y2) {
        period_start = `${y1}-${m1}-${d1}`;
        period_end = `${y2}-${m2}-${d2}`;
      }
    } catch {
      // ignore
    }
  }

  const headers = (rows[7] || []).map((h) => h.trim());
  const hmap: Record<string, number> = {};
  headers.forEach((h, i) => {
    if (h) hmap[h] = i;
  });

  for (const k of ["Nama Iklan", "Kode Produk", "Omzet Penjualan", "Biaya"]) {
    if (!(k in hmap)) {
      return { status: "error", message: `Kolom wajib '${k}' tidak ditemukan pada CSV iklan` };
    }
  }

  const maxIdx = Math.max(...Object.values(hmap));
  const db = getDb();
  const fileName = path.basename(filePath);
  const resolvedPath = path.resolve(filePath);
  let inserted = 0;
  let updated = 0;
  let total = 0;

  const findExisting = db.query("SELECT id, target_roas FROM shopee_ads WHERE product_id = ? AND period_raw = ?");
  const updateStmt = db.query(`
    UPDATE shopee_ads SET
      ad_name = ?, ad_status = ?, ad_type = ?, bidding_mode = ?, placement = ?,
      period_start = ?, period_end = ?, target_roas = ?, impressions = ?, clicks = ?,
      ctr_pct = ?, add_to_cart = ?, conversions = ?, direct_conversions = ?,
      units_sold = ?, direct_units_sold = ?, ad_gmv = ?, direct_gmv = ?, ad_spend = ?,
      actual_roas = ?, direct_roas = ?, acos_pct = ?, direct_acos_pct = ?,
      cpc = ?, cpa = ?, voucher_amount = ?, source_file = ?, imported_at = ?
    WHERE id = ?
  `);
  const insertStmt = db.query(`
    INSERT INTO shopee_ads (
      ad_name, ad_status, ad_type, product_id, bidding_mode, placement,
      period_raw, period_start, period_end, target_roas, impressions,
      clicks, ctr_pct, add_to_cart, conversions, direct_conversions,
      units_sold, direct_units_sold, ad_gmv, direct_gmv, ad_spend,
      actual_roas, direct_roas, acos_pct, direct_acos_pct, cpc, cpa,
      voucher_amount, source_file, imported_at
    ) VALUES (
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
    )
  `);

  const tx = db.transaction(() => {
    const targetMap = config.product_target_roas || {};
    for (const r of rows.slice(8)) {
      if (r.length <= maxIdx) continue;
      const g = (name: string) => {
        const idx = hmap[name];
        return idx !== undefined && idx < r.length ? r[idx].trim() : "";
      };

      const product_id = g("Kode Produk");
      const ad_name = g("Nama Iklan");
      if (!product_id || !ad_name) continue;

      total++;
      const ad_status = g("Status");
      const ad_type = g("Jenis Iklan");
      const bidding_mode = g("Mode Bidding");
      const placement = g("Penempatan Iklan");
      const impressions = Math.trunc(parseNumAds(g("Dilihat")));
      const clicks = Math.trunc(parseNumAds(g("Jumlah Klik")));
      const ctr_pct = parseNumAds(g("Persentase Klik"));
      const add_to_cart = Math.trunc(parseNumAds(g("Tambah ke Keranjang")));
      const conversions = Math.trunc(parseNumAds(g("Konversi")));
      const direct_conversions = Math.trunc(parseNumAds(g("Konversi Langsung")));
      const units_sold = Math.trunc(parseNumAds(g("Produk Terjual")));
      const direct_units_sold = Math.trunc(parseNumAds(g("Terjual Langsung")));
      const ad_gmv = parseNumAds(g("Omzet Penjualan"));
      const direct_gmv = parseNumAds(g("Penjualan Langsung (GMV Langsung)"));
      const ad_spend = parseNumAds(g("Biaya"));
      const actual_roas = parseNumAds(g("Efektifitas Iklan"));
      const direct_roas = parseNumAds(g("Efektivitas Langsung"));
      const acos_pct = parseNumAds(g("Persentase Biaya Iklan terhadap Penjualan dari Iklan (ACOS)"));
      const direct_acos_pct = parseNumAds(g("Persentase Biaya Iklan terhadap Penjualan dari Iklan Langsung (ACOS Langsung)"));
      const voucher_amount = parseNumAds(g("Voucher Amount"));

      const cpc = clicks > 0 ? ad_spend / clicks : 0.0;
      const cpa = conversions > 0 ? ad_spend / conversions : 0.0;
      const imported_at = nowLocalTimestamp();
      const default_target = targetMap[String(product_id)] ?? null;

      const existing = findExisting.get(product_id, period_raw) as { id: number; target_roas: number | null } | null;
      if (existing) {
        const target_roas = existing.target_roas !== null ? existing.target_roas : default_target;
        updateStmt.run(
          ad_name, ad_status, ad_type, bidding_mode, placement,
          period_start, period_end, target_roas, impressions, clicks, ctr_pct,
          add_to_cart, conversions, direct_conversions, units_sold,
          direct_units_sold, ad_gmv, direct_gmv, ad_spend,
          actual_roas, direct_roas, acos_pct, direct_acos_pct,
          cpc, cpa, voucher_amount, fileName, imported_at, existing.id
        );
        updated++;
      } else {
        insertStmt.run(
          ad_name, ad_status, ad_type, product_id, bidding_mode, placement,
          period_raw, period_start, period_end, default_target, impressions,
          clicks, ctr_pct, add_to_cart, conversions, direct_conversions,
          units_sold, direct_units_sold, ad_gmv, direct_gmv, ad_spend,
          actual_roas, direct_roas, acos_pct, direct_acos_pct, cpc, cpa,
          voucher_amount, fileName, imported_at
        );
        inserted++;
      }
    }

    const stat = fs.statSync(filePath);
    db.query(`
      INSERT OR REPLACE INTO ads_import_logs (
        file_name, file_path, file_size, file_mtime, imported_at, total_rows, inserted_rows, updated_rows
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(fileName, resolvedPath, stat.size, stat.mtimeMs / 1000, nowLocalTimestamp(), total, inserted, updated);
  });

  tx();
  return { status: "success", file: fileName, total_rows: total, inserted, updated };
}

export function syncAdsWatchFolder(force = false) {
  initAllTables();
  const config = loadConfig();
  const configuredFolder = config.watch_folder_iklan || path.join(process.env.HOME || "", "Downloads", "iklan");
  const candidateDirs = [path.join(BASE_DIR, "iklan"), BASE_DIR, configuredFolder];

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
      if (name.endsWith(".csv") && (name.includes("Iklan") || name.includes("iklan"))) {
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

  const csvFiles = Array.from(filesMap.values()).sort((a, b) => a.mtime - b.mtime);
  if (csvFiles.length === 0) {
    return { status: "info", message: "Tidak ada file CSV iklan di folder iklan" };
  }

  const db = getDb();
  const checkLog = db.query("SELECT file_mtime, file_size FROM ads_import_logs WHERE file_name = ?");
  const results = [];

  for (const f of csvFiles) {
    if (!force) {
      const log = checkLog.get(path.basename(f.path)) as { file_mtime: number; file_size: number } | null;
      if (log && Math.abs(log.file_mtime - f.mtime) < 1 && log.file_size === f.size) {
        continue;
      }
    }
    results.push(importAdsCsvFile(f.path));
  }

  return { status: "success", processed: results, total_files: csvFiles.length };
}

export function updateAdTargetRoas(adId: number, targetRoas: number) {
  initAllTables();
  const db = getDb();
  db.query("UPDATE shopee_ads SET target_roas = ? WHERE id = ?").run(targetRoas, adId);
  return { status: "success", id: adId, target_roas: targetRoas };
}

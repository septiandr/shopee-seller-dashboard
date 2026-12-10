import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { BASE_DIR, getDb, initAllTables, nowLocalTimestamp } from "../db";

export function importBalanceReportFile(filePath: string) {
  initAllTables();
  if (!fs.existsSync(filePath)) {
    return { status: "error", message: `File ${filePath} tidak ditemukan` };
  }

  const buf = fs.readFileSync(filePath);
  const wb = XLSX.read(buf, { type: "buffer", cellDates: false });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    return { status: "error", message: "Workbook kosong" };
  }
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: "" });

  let headerRowIdx = -1;
  let headerMap: Record<string, number> = {};
  for (let r = 0; r < Math.min(25, rows.length); r++) {
    const rowVals = (rows[r] || []).map((v) => String(v ?? "").trim());
    if (rowVals.includes("Tanggal Transaksi") && rowVals.includes("Jumlah")) {
      headerRowIdx = r;
      rowVals.forEach((val, idx) => {
        if (val) headerMap[val] = idx;
      });
      break;
    }
  }

  if (headerRowIdx === -1) {
    return { status: "error", message: "Header tabel transaksi tidak ditemukan di template laporan saldo" };
  }

  const db = getDb();
  const fileName = path.basename(filePath);
  const resolvedPath = path.resolve(filePath);
  const nowStr = nowLocalTimestamp();
  let totalRows = 0;
  let insertedTx = 0;
  let expensesAdded = 0;
  let settlementsLinked = 0;

  const insertTxStmt = db.query(`
    INSERT OR IGNORE INTO balance_transactions (
      tx_date, tx_type, description, order_no, direction, amount, status, final_balance, source_file, imported_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const checkExpStmt = db.query("SELECT id FROM expenses WHERE expense_date = ? AND amount = ? AND category = 'Iklan / Ads'");
  const insertExpStmt = db.query(`
    INSERT INTO expenses (expense_date, category, title, amount, notes, created_at, updated_at)
    VALUES (?, 'Iklan / Ads', ?, ?, ?, ?, ?)
  `);
  const checkOrderStmt = db.query("SELECT id FROM orders WHERE order_no = ?");
  const updateOrderStmt = db.query("UPDATE orders SET actual_settlement = ?, settlement_date = ? WHERE order_no = ?");

  const tx = db.transaction(() => {
    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      const getVal = (col: string) => {
        const idx = headerMap[col];
        return idx !== undefined ? row[idx] : null;
      };

      const rawDate = getVal("Tanggal Transaksi");
      if (!rawDate) continue;

      const tx_date = String(rawDate).trim();
      const tx_type = String(getVal("Tipe Transaksi") ?? "").trim();
      const description = String(getVal("Deskripsi") ?? "").trim();
      const order_no = String(getVal("No. Pesanan") ?? "").trim();
      const direction = String(getVal("Jenis Transaksi") ?? "").trim();
      const rawAmount = getVal("Jumlah");
      const status = String(getVal("Status") ?? "").trim();
      const rawBalance = getVal("Saldo Akhir");

      const amount = rawAmount !== null && rawAmount !== undefined && rawAmount !== ""
        ? Number(String(rawAmount).replace(/,/g, "")) || 0
        : 0;
      const final_balance = rawBalance !== null && rawBalance !== undefined && rawBalance !== ""
        ? Number(String(rawBalance).replace(/,/g, "")) || 0
        : 0;

      totalRows++;

      try {
        const res = insertTxStmt.run(
          tx_date,
          tx_type,
          description,
          order_no !== "-" ? order_no : null,
          direction,
          amount,
          status,
          final_balance,
          fileName,
          nowStr
        );
        if (res.changes > 0) insertedTx++;
      } catch {
        // ignore
      }

      const isAdsTopup = (description.toLowerCase().includes("iklan") || tx_type.toLowerCase().includes("iklan")) && amount < 0;
      if (isAdsTopup) {
        const expDate = tx_date.slice(0, 10);
        const expAmt = Math.abs(amount);
        if (!checkExpStmt.get(expDate, expAmt)) {
          insertExpStmt.run(
            expDate,
            "Isi Ulang Saldo Iklan Shopee (Saldo Penjual)",
            expAmt,
            `Dipotong otomatis dari Saldo Penjual Shopee (Waktu: ${tx_date})`,
            nowStr,
            nowStr
          );
          expensesAdded++;
        }
      }

      if (order_no && order_no !== "-" && amount > 0) {
        if (checkOrderStmt.get(order_no)) {
          updateOrderStmt.run(amount, tx_date, order_no);
          settlementsLinked++;
        }
      }
    }

    const stat = fs.statSync(filePath);
    db.query(`
      INSERT OR REPLACE INTO balance_import_logs (
        file_name, file_path, file_size, file_mtime, imported_at, total_rows, inserted_rows
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(fileName, resolvedPath, stat.size, stat.mtimeMs / 1000, nowStr, totalRows, insertedTx);
  });

  tx();

  return {
    status: "success",
    file: fileName,
    total_rows: totalRows,
    inserted_transactions: insertedTx,
    expenses_added: expensesAdded,
    settlements_linked: settlementsLinked,
  };
}

export function syncTransaksiWatchFolders(_force = false) {
  initAllTables();
  const candidateFolders = [
    path.join(BASE_DIR, "transaksi"),
    path.join(process.env.HOME || "", "Downloads", "transaksi"),
    path.join(process.env.HOME || "", "Downloads"),
  ];

  const files: { path: string; mtime: number }[] = [];
  const seen = new Set<string>();

  for (const folder of candidateFolders) {
    if (!fs.existsSync(folder)) continue;
    let entries: string[] = [];
    try {
      entries = fs.readdirSync(folder);
    } catch {
      continue;
    }
    for (const name of entries) {
      if (name.includes("balance_transaction_report") && name.endsWith(".xlsx") && !seen.has(name)) {
        const fullPath = path.join(folder, name);
        const stat = fs.statSync(fullPath);
        if (stat.isFile()) {
          seen.add(name);
          files.push({ path: fullPath, mtime: stat.mtimeMs });
        }
      }
    }
  }

  files.sort((a, b) => a.mtime - b.mtime);
  const results = files.map((f) => importBalanceReportFile(f.path));
  return { status: "success", processed: results, total_files: files.length };
}

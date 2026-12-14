import * as XLSX from "xlsx";
import { getDb } from "./db";

export interface ProductDraftItem {
  id: string;
  original_title: string;
  original_description: string;
  new_title: string;
  new_description: string;
  sku: string;
  new_sku: string;
  variation: string;
  price: number;
  new_price: number;
  stock: number;
  weight: number;
  category: string;
  raw_row?: Record<string, unknown>;
}

const SYNONYM_PAIRS: [RegExp, string][] = [
  [/\buntuk\b/gi, "buat"],
  [/\bdan\b/gi, "&"],
  [/\bgratis\b/gi, "Free"],
  [/\boriginal\b/gi, "Ori"],
  [/\bberkualitas\b/gi, "Kualitas Premium"],
  [/\btebal\b/gi, "Bahan Tebal"],
  [/\btahan lama\b/gi, "Awet"],
  [/\bpelindung\b/gi, "Cover Pelindung"],
  [/\bmudah dipasang\b/gi, "Praktis Tinggal Pasang"],
  [/\bkelengkapan\b/gi, "Isi Paket"],
];

const TITLE_PREFIXES = [
  "Ready Stock",
  "Siap Kirim",
  "Best Quality",
  "Paket Hemat",
  "Promo",
];

function cleanSpaces(s: string): string {
  return s.replace(/\s+/g, " ").trim();
}

export function rewriteTitle(original: string, variantIndex = 0, mode: "natural" | "rotate" | "prefix" = "natural"): string {
  const base = cleanSpaces(original);
  if (!base) return "";

  let result = base;

  if (mode === "rotate") {
    const words = base.split(" ");
    if (words.length >= 4) {
      const mid = Math.ceil(words.length / 2);
      result = [...words.slice(mid), ...words.slice(0, mid)].join(" ");
    }
  } else if (mode === "prefix") {
    const prefix = TITLE_PREFIXES[variantIndex % TITLE_PREFIXES.length];
    if (!base.toLowerCase().startsWith(prefix.toLowerCase())) {
      result = `${prefix} ${base}`;
    }
  } else {
    // natural: apply a couple of safe synonyms + rotate or add subtle tag
    let modified = base;
    for (let i = 0; i < SYNONYM_PAIRS.length; i++) {
      const [pattern, replacement] = SYNONYM_PAIRS[(i + variantIndex) % SYNONYM_PAIRS.length];
      if (pattern.test(modified)) {
        modified = modified.replace(pattern, replacement);
        break;
      }
    }
    if (modified.toLowerCase() === base.toLowerCase()) {
      const words = base.split(" ");
      if (words.length >= 4) {
        modified = `${words.slice(1).join(" ")} - ${words[0]}`;
      } else {
        const prefix = TITLE_PREFIXES[variantIndex % TITLE_PREFIXES.length];
        modified = `${prefix} ${base}`;
      }
    }
    result = modified;
  }

  // Keep within Shopee's comfortable title limit (120 chars)
  result = cleanSpaces(result);
  if (result.length > 120) {
    result = result.slice(0, 117).trimEnd() + "...";
  }
  return result;
}

export function rewriteDescription(original: string, newTitle: string, variantIndex = 0): string {
  const raw = (original || "").trim();
  const openers = [
    `✅ ${newTitle}\nProduk siap kirim langsung dari gudang, dicek rapi sebelum dikemas.`,
    `🔥 ${newTitle}\nKualitas terjamin, pengemasan aman, siap langsung kirim hari ini.`,
    `⭐ ${newTitle}\nSolusi praktis & awet untuk pemakaian harian. Stok selalu update!`,
  ];
  const closers = [
    `📦 Catatan Pengiriman:\n• Pesanan diproses cepat sesuai antrean.\n• Packing aman & rapi.\n• Ada pertanyaan seputar varian/pemasangan? Silakan chat toko kami ya kak!`,
    `🛒 Info Toko:\n• Barang dicek sebelum dikirim.\n• Pastikan pilih varian yang sesuai sebelum checkout.\n• Butuh bantuan? Chat admin kami kapan saja.`,
  ];

  const opener = openers[variantIndex % openers.length];
  const closer = closers[variantIndex % closers.length];

  if (!raw) {
    return `${opener}\n\nKeunggulan Produk:\n• Material pilihan, kuat & presisi.\n• Pemasangan mudah.\n• Siap kirim ke seluruh Indonesia.\n\n${closer}`;
  }

  let body = raw;
  for (const [pattern, replacement] of SYNONYM_PAIRS) {
    body = body.replace(pattern, replacement);
  }

  // Normalize bullet points for cleaner fresh structure
  const lines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => (l.startsWith("-") || l.startsWith("*") ? `• ${l.slice(1).trim()}` : l));

  return `${opener}\n\nDetail & Spesifikasi:\n${lines.join("\n")}\n\n${closer}`;
}

function findColumnKey(row: Record<string, unknown>, candidates: string[]): string | null {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const found = keys.find((k) => k.toLowerCase().includes(cand.toLowerCase()));
    if (found) return found;
  }
  return null;
}

export function parseShopeeExcelBuffer(
  buf: ArrayBuffer,
  options?: {
    skuPrefix?: string;
    priceOffset?: number;
    mode?: "natural" | "rotate" | "prefix";
  }
): { items: ProductDraftItem[]; sheetName: string; headers: string[] } {
  const wb = XLSX.read(buf, { type: "array" });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: "" });

  const skuPrefix = options?.skuPrefix ?? "T2-";
  const priceOffset = options?.priceOffset ?? 0;
  const mode = options?.mode ?? "natural";

  // Shopee Mass Update Excel often has 2-4 header/instruction rows at the top
  // Filter out instruction rows or empty title rows
  const items: ProductDraftItem[] = [];
  let headers: string[] = rows.length > 0 ? Object.keys(rows[0]) : [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const titleKey = findColumnKey(row, ["nama produk", "product name", "ps_product_name", "judul"]);
    const descKey = findColumnKey(row, ["deskripsi", "description", "ps_product_description"]);
    const skuKey = findColumnKey(row, ["sku", "kode produk", "ps_sku"]);
    const varKey = findColumnKey(row, ["variasi", "variation", "nama variasi"]);
    const priceKey = findColumnKey(row, ["harga", "price", "ps_price"]);
    const stockKey = findColumnKey(row, ["stok", "stock", "ps_stock"]);
    const weightKey = findColumnKey(row, ["berat", "weight"]);
    const catKey = findColumnKey(row, ["kategori", "category"]);

    const rawTitle = titleKey ? String(row[titleKey] ?? "").trim() : "";
    if (!rawTitle || rawTitle.toLowerCase().includes("wajib diisi") || rawTitle.toLowerCase().includes("nama produk")) {
      continue;
    }

    const rawDesc = descKey ? String(row[descKey] ?? "").trim() : "";
    const rawSku = skuKey ? String(row[skuKey] ?? "").trim() : "";
    const rawVar = varKey ? String(row[varKey] ?? "").trim() : "";
    const rawPrice = priceKey ? Number(String(row[priceKey]).replace(/[^\d.-]/g, "")) || 0 : 0;
    const rawStock = stockKey ? Number(String(row[stockKey]).replace(/[^\d.-]/g, "")) || 50 : 50;
    const rawWeight = weightKey ? Number(String(row[weightKey]).replace(/[^\d.-]/g, "")) || 200 : 200;
    const rawCat = catKey ? String(row[catKey] ?? "").trim() : "";

    const idx = items.length;
    const newTitle = rewriteTitle(rawTitle, idx, mode);
    const newDesc = rewriteDescription(rawDesc, newTitle, idx);
    const newSku = rawSku ? `${skuPrefix}${rawSku}` : `${skuPrefix}PRD${idx + 1}`;
    const newPrice = Math.max(0, rawPrice + priceOffset);

    items.push({
      id: `row-${idx + 1}`,
      original_title: rawTitle,
      original_description: rawDesc,
      new_title: newTitle,
      new_description: newDesc,
      sku: rawSku,
      new_sku: newSku,
      variation: rawVar,
      price: rawPrice,
      new_price: newPrice,
      stock: rawStock,
      weight: rawWeight,
      category: rawCat,
      raw_row: row,
    });
  }

  return { items, sheetName, headers };
}

export function getStore1DraftProducts(options?: {
  skuPrefix?: string;
  priceOffset?: number;
  mode?: "natural" | "rotate" | "prefix";
}): ProductDraftItem[] {
  const db = getDb();
  const skuPrefix = options?.skuPrefix ?? "T2-";
  const priceOffset = options?.priceOffset ?? 0;
  const mode = options?.mode ?? "natural";

  const rows = db
    .query(
      `SELECT
         product_name,
         GROUP_CONCAT(DISTINCT variation_name) AS variations,
         ROUND(AVG(price_unit)) AS avg_price,
         COUNT(*) AS order_count
       FROM orders
       WHERE product_name IS NOT NULL AND TRIM(product_name) != ''
       GROUP BY product_name
       ORDER BY order_count DESC
       LIMIT 30`
    )
    .all() as { product_name: string; variations: string | null; avg_price: number; order_count: number }[];

  return rows.map((r, idx) => {
    const newTitle = rewriteTitle(r.product_name, idx, mode);
    const baseDesc = r.variations ? `Varian tersedia: ${r.variations}` : "";
    const newDesc = rewriteDescription(baseDesc, newTitle, idx);
    return {
      id: `db-${idx + 1}`,
      original_title: r.product_name,
      original_description: baseDesc,
      new_title: newTitle,
      new_description: newDesc,
      sku: `T1-${idx + 1}`,
      new_sku: `${skuPrefix}PRD${idx + 1}`,
      variation: r.variations || "-",
      price: Number(r.avg_price || 0),
      new_price: Math.max(0, Number(r.avg_price || 0) + priceOffset),
      stock: 50,
      weight: 250,
      category: "-",
    };
  });
}

export function buildExportExcelBuffer(items: ProductDraftItem[]): Buffer {
  const uploadRows = items.map((item) => ({
    "Nama Produk": item.new_title,
    "Deskripsi Produk": item.new_description,
    "SKU Induk": item.new_sku,
    "Nama Variasi": item.variation || "",
    "Harga (Rp)": item.new_price,
    "Stok": item.stock,
    "Berat (gram)": item.weight,
    "Kategori": item.category || "",
  }));

  const compareRows = items.map((item) => ({
    "Judul Asli (Toko 1)": item.original_title,
    "Judul Baru (Toko 2)": item.new_title,
    "Deskripsi Asli (Toko 1)": item.original_description,
    "Deskripsi Baru (Toko 2)": item.new_description,
    "SKU Toko 1": item.sku,
    "SKU Toko 2": item.new_sku,
    "Harga Toko 1": item.price,
    "Harga Toko 2": item.new_price,
  }));

  const wb = XLSX.utils.book_new();
  const wsUpload = XLSX.utils.json_to_sheet(uploadRows);
  wsUpload["!cols"] = [
    { wch: 45 },
    { wch: 60 },
    { wch: 16 },
    { wch: 24 },
    { wch: 14 },
    { wch: 10 },
    { wch: 14 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsUpload, "Siap_Upload_Toko2");

  const wsCompare = XLSX.utils.json_to_sheet(compareRows);
  wsCompare["!cols"] = [
    { wch: 40 },
    { wch: 40 },
    { wch: 45 },
    { wch: 45 },
    { wch: 15 },
    { wch: 15 },
    { wch: 14 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(wb, wsCompare, "Perbandingan_Toko1_vs_Toko2");

  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

export async function handleProductConverterApi(req: Request, url: URL): Promise<Response | null> {
  const pathname = url.pathname;
  const method = req.method.toUpperCase();

  if (pathname === "/api/products/convert/from-store1" && method === "GET") {
    const skuPrefix = url.searchParams.get("sku_prefix") ?? "T2-";
    const priceOffset = Number(url.searchParams.get("price_offset") || 0);
    const mode = (url.searchParams.get("mode") as "natural" | "rotate" | "prefix") || "natural";
    const items = getStore1DraftProducts({ skuPrefix, priceOffset, mode });
    return new Response(JSON.stringify({ status: "success", items }), {
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  if (pathname === "/api/products/convert/parse-excel" && method === "POST") {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ status: "error", message: "File Excel (.xlsx) wajib dipilih" }), {
        status: 400,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }
    const skuPrefix = String(formData.get("sku_prefix") ?? "T2-");
    const priceOffset = Number(formData.get("price_offset") || 0);
    const mode = (String(formData.get("mode") || "natural") as "natural" | "rotate" | "prefix");

    const buf = await file.arrayBuffer();
    const parsed = parseShopeeExcelBuffer(buf, { skuPrefix, priceOffset, mode });
    return new Response(
      JSON.stringify({
        status: "success",
        sheet_name: parsed.sheetName,
        count: parsed.items.length,
        items: parsed.items,
      }),
      { headers: { "Content-Type": "application/json; charset=utf-8" } }
    );
  }

  if (pathname === "/api/products/convert/rewrite" && method === "POST") {
    const body = (await req.json()) as {
      items?: ProductDraftItem[];
      mode?: "natural" | "rotate" | "prefix";
      sku_prefix?: string;
      price_offset?: number;
      seed?: number;
    };
    const items = body.items || [];
    const mode = body.mode || "natural";
    const skuPrefix = body.sku_prefix ?? "T2-";
    const priceOffset = body.price_offset ?? 0;
    const seed = body.seed ?? 0;

    const updated = items.map((item, idx) => {
      const newTitle = rewriteTitle(item.original_title, idx + seed, mode);
      const newDesc = rewriteDescription(item.original_description, newTitle, idx + seed);
      return {
        ...item,
        new_title: newTitle,
        new_description: newDesc,
        new_sku: item.sku ? `${skuPrefix}${item.sku.replace(/^T\d+-/i, "")}` : `${skuPrefix}PRD${idx + 1}`,
        new_price: Math.max(0, Number(item.price || 0) + priceOffset),
      };
    });

    return new Response(JSON.stringify({ status: "success", items: updated }), {
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  if (pathname === "/api/products/convert/export" && method === "POST") {
    const body = (await req.json()) as { items?: ProductDraftItem[] };
    const items = body.items || [];
    const outBuf = buildExportExcelBuffer(items);
    return new Response(new Uint8Array(outBuf), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="Produk_Toko2_Siap_Upload.xlsx"',
      },
    });
  }

  return null;
}

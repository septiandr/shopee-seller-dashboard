import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { PDFParse } from "pdf-parse";
import { BASE_DIR, getDb, nowLocalTimestamp } from "./db";
import { getBraveProfileDir } from "./routes/ledger";

export const RESI_DIR = path.join(BASE_DIR, "resi");
export const RESI_PRINTER_DIR = "/Users/risanggalih/Desktop/personal/resi-printer";
const RESI_HISTORY_RETENTION_DAYS = 7;

interface ResiPrintHistoryRow {
  id: number;
  tracking_no: string;
  order_no: string;
  recipient: string;
  filename: string;
  page_num: number;
  printed_at: string;
  deleted_after_print: number;
}

function cutoffTimestamp(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function cleanupOldResiHistory(): void {
  try {
    const db = getDb();
    db.query("DELETE FROM resi_print_history WHERE printed_at < ?").run(
      cutoffTimestamp(RESI_HISTORY_RETENTION_DAYS)
    );
  } catch {
    // ignore cleanup errors
  }
}

function extractPageIdentifiers(text: string): { tracking_no: string; order_no: string; recipient: string } {
  const spxMatch = text.match(/SPX[A-Z0-9]{8,20}/);
  const ordMatch = text.match(/\b2[5-9](?:0[1-9]|1[0-2])(?=[0-9A-Z]*[A-Z])[0-9A-Z]{8,12}\b/);
  return {
    tracking_no: spxMatch ? spxMatch[0] : "",
    order_no: ordMatch ? ordMatch[0] : "",
    recipient: extractRecipientFromText(text),
  };
}

function getRecentPrintedMap(days = RESI_HISTORY_RETENTION_DAYS): {
  byTracking: Map<string, ResiPrintHistoryRow[]>;
  byOrder: Map<string, ResiPrintHistoryRow[]>;
} {
  const byTracking = new Map<string, ResiPrintHistoryRow[]>();
  const byOrder = new Map<string, ResiPrintHistoryRow[]>();
  try {
    const db = getDb();
    const rows = db
      .query(
        `SELECT id, tracking_no, order_no, recipient, filename, page_num, printed_at, deleted_after_print
         FROM resi_print_history
         WHERE printed_at >= ?
         ORDER BY printed_at DESC, id DESC`
      )
      .all(cutoffTimestamp(days)) as ResiPrintHistoryRow[];

    for (const row of rows) {
      if (row.tracking_no && row.tracking_no !== "-" && !row.tracking_no.startsWith("HALAMAN_")) {
        const list = byTracking.get(row.tracking_no) || [];
        list.push(row);
        byTracking.set(row.tracking_no, list);
      }
      if (row.order_no && row.order_no !== "-") {
        const list = byOrder.get(row.order_no) || [];
        list.push(row);
        byOrder.set(row.order_no, list);
      }
    }
  } catch {
    // ignore db read errors
  }
  return { byTracking, byOrder };
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function getBunCmd(): string {
  const homeBun = path.join(process.env.HOME || "", ".bun/bin/bun");
  return fs.existsSync(homeBun) ? homeBun : "bun";
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function starPolygonPoints(cx: number, cy: number, rOuter: number, rInner: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const x = (cx + r * Math.cos(angle)).toFixed(2);
    const y = (cy + r * Math.sin(angle)).toFixed(2);
    pts.push(`${x},${y}`);
  }
  return pts.join(" ");
}

function fiveStarsSvg(cx: number, cy: number, rOuter = 15, rInner = 7, spacing = 38, fill = "#FFFFFF"): string {
  const startX = cx - 2 * spacing;
  return Array.from({ length: 5 }, (_, i) => {
    const pts = starPolygonPoints(startX + i * spacing, cy, rOuter, rInner);
    return `<polygon points="${pts}" fill="${fill}" />`;
  }).join("");
}

export async function createThankYouCardPng(
  width = 576,
  height = 240,
  shopName = "TOKO ZERA",
  username = "shopee.co.id/septiandr",
  style = 1
): Promise<Buffer> {
  const safeShop = escapeXml(shopName);
  const safeUser = escapeXml(username);

  let bodySvg = "";
  if (style === 1) {
    bodySvg = `
      <text x="20" y="48" font-family="Arial Black, Helvetica, sans-serif" font-size="20" font-weight="900" fill="#000">${safeShop}</text>
      <text x="166" y="48" font-family="Helvetica, Arial, sans-serif" font-size="15" font-weight="700" fill="#000">• TERIMA KASIH TELAH ORDER!</text>
      <line x1="8" y1="58" x2="${width - 8}" y2="58" stroke="#000" stroke-width="2" />
      <rect x="8" y="59" width="${width - 16}" height="82" fill="#000" />
      ${fiveStarsSvg(width / 2, 84, 15, 7, 38, "#FFFFFF")}
      <text x="${width / 2}" y="129" text-anchor="middle" font-family="Arial Black, Helvetica, sans-serif" font-size="17" font-weight="900" fill="#FFF">MOHON BANTU BINTANG 5 &amp; FOTO PRODUK</text>
      <text x="20" y="169" font-family="Arial Black, Helvetica, sans-serif" font-size="18" font-weight="900" fill="#000">BINTANG 5 KAKAK SANGAT BERARTI!</text>
      <text x="20" y="195" font-family="Helvetica, Arial, sans-serif" font-size="15" font-weight="700" fill="#000">Semoga paket mendarat aman &amp; puas dengan produknya.</text>
      <text x="20" y="219" font-family="Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="#000">Ditunggu order berikutnya! Ada pertanyaan? Chat kami.</text>
    `;
  } else if (style === 2) {
    const rx = 340;
    bodySvg = `
      <text x="22" y="46" font-family="Arial Black, Helvetica, sans-serif" font-size="18" font-weight="900" fill="#000">${safeShop}</text>
      <text x="22" y="72" font-family="Arial Black, Helvetica, sans-serif" font-size="15" font-weight="900" fill="#000">TERIMA KASIH TELAH BELANJA!</text>
      <text x="22" y="96" font-family="Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#000">Mohon bantu toko kami dengan ulasan:</text>
      <text x="22" y="122" font-family="Arial Black, Helvetica, sans-serif" font-size="17" font-weight="900" fill="#000">★ ★ ★ ★ ★ BINTANG 5 &amp; FOTO</text>
      <text x="22" y="152" font-family="Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="#000">ULASAN ANDA SANGAT BERHARGA</text>
      <text x="22" y="176" font-family="Helvetica, Arial, sans-serif" font-size="12" font-weight="600" fill="#000">Chat Shopee kami untuk pertanyaan seputar produk.</text>
      <rect x="${rx}" y="26" width="${width - 16 - rx}" height="${height - 42}" rx="8" fill="#000" />
      ${fiveStarsSvg(rx + (width - 16 - rx) / 2, 56, 13, 6, 25, "#FFFFFF")}
      <text x="${rx + 16}" y="102" font-family="Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="#FFF">BINTANG 5 &amp; FOTO</text>
      <text x="${rx + 16}" y="126" font-family="Helvetica, Arial, sans-serif" font-size="13" font-weight="600" fill="#FFF">Sangat berarti bagi kami</text>
      <text x="${rx + 16}" y="152" font-family="Arial Black, Helvetica, sans-serif" font-size="15" font-weight="900" fill="#FFF">TERIMA KASIH BANYAK!</text>
      <text x="${rx + 16}" y="178" font-family="Helvetica, Arial, sans-serif" font-size="12" font-weight="600" fill="#FFF">Semoga suka &amp; langganan.</text>
    `;
  } else {
    bodySvg = `
      <text x="22" y="47" font-family="Arial Black, Helvetica, sans-serif" font-size="18" font-weight="900" fill="#000">${safeShop}</text>
      <text x="160" y="47" font-family="Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="#000">•  KARTU TERIMA KASIH</text>
      <line x1="8" y1="58" x2="${width - 8}" y2="58" stroke="#000" stroke-width="2" />
      ${fiveStarsSvg(width / 2, 90, 16, 7.5, 40, "#000000")}
      <text x="${width / 2}" y="136" text-anchor="middle" font-family="Arial Black, Helvetica, sans-serif" font-size="15" font-weight="900" fill="#000">MOHON BANTU BINTANG 5 &amp; FOTO PRODUK YA KAK!</text>
      <line x1="8" y1="150" x2="${width - 8}" y2="150" stroke="#000" stroke-width="2" />
      <text x="22" y="178" font-family="Arial Black, Helvetica, sans-serif" font-size="16" font-weight="900" fill="#000">ULASAN POSITIF ANDA SANGAT MEMBANTU KAMI</text>
      <text x="22" y="203" font-family="Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#000">Terima kasih atas kepercayaannya &amp; ditunggu order selanjutnya!</text>
      <text x="22" y="224" font-family="Helvetica, Arial, sans-serif" font-size="12" font-weight="600" fill="#000">Kunjungi toko: ${safeUser}</text>
    `;
  }

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      <rect width="${width}" height="${height}" fill="#FFFFFF" />
      <line x1="14" y1="7" x2="170" y2="7" stroke="#000" stroke-width="2" stroke-dasharray="7,7" />
      <text x="${width / 2}" y="12" text-anchor="middle" font-family="Arial Black, Helvetica, sans-serif" font-size="10" font-weight="900" fill="#000">- - - SOBEK / GUNTING DI SINI - - -</text>
      <line x1="${width - 170}" y1="7" x2="${width - 14}" y2="7" stroke="#000" stroke-width="2" stroke-dasharray="7,7" />
      <rect x="8" y="18" width="${width - 16}" height="${height - 26}" rx="8" fill="none" stroke="#000" stroke-width="3" />
      ${bodySvg}
    </svg>
  `;

  return sharp(Buffer.from(svg)).grayscale().png().toBuffer();
}

async function hasInkContent(pngBuf: Buffer): Promise<boolean> {
  const raw = await sharp(pngBuf).grayscale().raw().toBuffer();
  let darkPixels = 0;
  for (let i = 0; i < raw.length; i += 4) {
    if (raw[i] < 210) {
      darkPixels++;
      if (darkPixels >= 150) return true;
    }
  }
  return false;
}

async function trimLabelMargins(pngBuf: Buffer): Promise<Buffer> {
  try {
    return await sharp(pngBuf).grayscale().trim({ threshold: 25 }).png().toBuffer();
  } catch {
    return pngBuf;
  }
}

async function splitWideResiPages(pageFiles: string[], tmpdir: string): Promise<string[]> {
  const out: string[] = [];
  for (let i = 0; i < pageFiles.length; i++) {
    const pf = pageFiles[i];
    const meta = await sharp(pf).metadata();
    const w = meta.width || 0;
    const h = meta.height || 0;
    // Shopee NORMAL_AIR_WAYBILL puts 2 vertical labels side-by-side on A4 (width > height)
    if (w > 0 && h > 0 && w > h * 1.1) {
      const halfW = Math.floor(w / 2);
      const leftBuf = await sharp(pf).extract({ left: 0, top: 0, width: halfW, height: h }).png().toBuffer();
      const rightBuf = await sharp(pf).extract({ left: halfW, top: 0, width: w - halfW, height: h }).png().toBuffer();
      if (await hasInkContent(leftBuf)) {
        const leftPath = path.join(tmpdir, `split-${String(i + 1).padStart(3, "0")}-1.png`);
        fs.writeFileSync(leftPath, await trimLabelMargins(leftBuf));
        out.push(leftPath);
      }
      if (await hasInkContent(rightBuf)) {
        const rightPath = path.join(tmpdir, `split-${String(i + 1).padStart(3, "0")}-2.png`);
        fs.writeFileSync(rightPath, await trimLabelMargins(rightBuf));
        out.push(rightPath);
      }
    } else {
      const buf = fs.readFileSync(pf);
      const trimmedPath = path.join(tmpdir, `trim-${String(i + 1).padStart(3, "0")}.png`);
      fs.writeFileSync(trimmedPath, await trimLabelMargins(buf));
      out.push(trimmedPath);
    }
  }
  return out;
}

async function renderPdfPagesToPng(pdfPath: string, tmpdir: string): Promise<string[]> {
  const renderBin = path.join(RESI_PRINTER_DIR, "bin/render-pdf");
  if (fs.existsSync(renderBin)) {
    const proc = Bun.spawnSync([renderBin, pdfPath, tmpdir, "300"]);
    if (proc.exitCode === 0) {
      const files = fs.readdirSync(tmpdir)
        .filter((f) => f.startsWith("page-") && f.endsWith(".png"))
        .sort()
        .map((f) => path.join(tmpdir, f));
      if (files.length > 0) return splitWideResiPages(files, tmpdir);
    }
  }

  const ql = Bun.spawnSync(["qlmanage", "-t", "-s", "1000", "-o", tmpdir, pdfPath]);
  if (ql.exitCode === 0) {
    const files = fs.readdirSync(tmpdir)
      .filter((f) => f.endsWith(".png"))
      .sort()
      .map((f) => path.join(tmpdir, f));
    if (files.length > 0) return splitWideResiPages(files, tmpdir);
  }

  throw new Error("Gagal merender halaman resi PDF");
}

async function findBottomContentRow(buf: Buffer, width: number, height: number): Promise<number> {
  const raw = await sharp(buf).grayscale().raw().toBuffer();
  const marginX = Math.min(28, Math.floor(width * 0.06));
  const maxY = Math.max(0, height - 12);
  for (let y = maxY; y >= 0; y--) {
    const rowStart = y * width;
    let darkCount = 0;
    for (let x = marginX; x < width - marginX; x++) {
      if (raw[rowStart + x] <= 190) {
        darkCount++;
        if (darkCount >= 6) {
          return Math.min(height, y + 16);
        }
      }
    }
  }
  return height;
}

async function stitchResiPageWithCard(pagePngPath: string, dots = 576, style = 1, includeCard = true): Promise<Buffer> {
  const baseResized = await sharp(pagePngPath)
    .grayscale()
    .resize({ width: dots })
    .toBuffer();
  const baseMeta = await sharp(baseResized).metadata();
  const bw = baseMeta.width || dots;
  const bh = baseMeta.height || 800;

  // Stretch vertical height by 1.10x (+10%) and gently boost thin text contrast so recipient name/address stay crisp
  const targetH = Math.round(bh * 1.1);
  const resized = await sharp(baseResized)
    .resize({ width: bw, height: targetH, fit: "fill" })
    .gamma(1.35)
    .sharpen({ sigma: 0.8 })
    .png()
    .toBuffer();
  const meta = await sharp(resized).metadata();
  const rw = meta.width || dots;
  const rh = meta.height || targetH;

  const bottomCrop = await findBottomContentRow(resized, rw, rh);
  const croppedResi = await sharp(resized).extract({ left: 0, top: 0, width: rw, height: bottomCrop }).png().toBuffer();

  if (!includeCard) {
    return croppedResi;
  }

  const cardBuf = await createThankYouCardPng(dots, 240, "TOKO ZERA", "shopee.co.id/septiandr", style);

  return sharp({
    create: {
      width: dots,
      height: bottomCrop + 240,
      channels: 3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .composite([
      { input: croppedResi, left: 0, top: 0 },
      { input: cardBuf, left: 0, top: bottomCrop },
    ])
    .grayscale()
    .png()
    .toBuffer();
}

export async function buildResiWithCardPdf(pdfPath: string, dots = 576, style = 1, includeCard = true): Promise<string> {
  const tmpdir = fs.mkdtempSync(path.join(os.tmpdir(), "resi_card_"));
  const pageFiles = await renderPdfPagesToPng(pdfPath, tmpdir);
  const pdfDoc = await PDFDocument.create();

  for (const pf of pageFiles) {
    const stitchedPng = await stitchResiPageWithCard(pf, dots, style, includeCard);
    const meta = await sharp(stitchedPng).metadata();
    const w = meta.width || dots;
    const h = meta.height || 800;
    const ptW = (w / 203) * 72;
    const ptH = (h / 203) * 72;
    const page = pdfDoc.addPage([ptW, ptH]);
    const img = await pdfDoc.embedPng(stitchedPng);
    page.drawImage(img, { x: 0, y: 0, width: ptW, height: ptH });
  }

  const outPdf = path.join(tmpdir, `stitched_${path.basename(pdfPath)}`);
  const pdfBytes = await pdfDoc.save();
  fs.writeFileSync(outPdf, pdfBytes);
  return outPdf;
}

async function extractPdfTextPages(pdfPath: string): Promise<string[]> {
  const data = fs.readFileSync(pdfPath);
  const parser = new PDFParse({ data });
  try {
    const textResult = await parser.getText();
    if (Array.isArray(textResult?.pages) && textResult.pages.length > 0) {
      return textResult.pages.map((p: { text?: string }) => p.text || "");
    }
    return [textResult?.text || ""];
  } finally {
    await parser.destroy().catch(() => {});
  }
}

function extractRecipientFromText(text: string): string {
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("Penerima:")) {
      for (const off of [2, 1, 3]) {
        if (i + off < lines.length) {
          const cand = lines[i + off].trim();
          if (cand && !/^\d+$/.test(cand) && cand.length > 2) {
            return cand;
          }
        }
      }
    }
  }
  return "-";
}

export async function handleResiApi(req: Request, url: URL): Promise<Response | null> {
  const pathname = url.pathname;
  const method = req.method.toUpperCase();

  if (pathname === "/api/resi/status" && method === "GET") {
    fs.mkdirSync(RESI_DIR, { recursive: true });
    let online = false;
    let printerInfo: unknown = {};
    try {
      const resp = await fetch("http://127.0.0.1:8137/api/printers", {
        signal: AbortSignal.timeout(1000),
      });
      if (resp.ok) {
        online = true;
        printerInfo = await resp.json();
      }
    } catch {
      // offline
    }

    const fileCount = fs.readdirSync(RESI_DIR).filter((f) => f.toLowerCase().endsWith(".pdf")).length;
    return json({
      online,
      url: "http://127.0.0.1:8137",
      printer: printerInfo,
      resi_files_count: fileCount,
      resi_dir: RESI_DIR,
    });
  }

  if (pathname === "/api/resi/start" && method === "POST") {
    try {
      const resp = await fetch("http://127.0.0.1:8137/api/printers", {
        signal: AbortSignal.timeout(800),
      });
      if (resp.ok) {
        return json({ status: "success", message: "Server Resi Printer sudah aktif di http://127.0.0.1:8137" });
      }
    } catch {
      // start it
    }

    const scriptPath = path.join(RESI_PRINTER_DIR, "bin/resi.mjs");
    if (!fs.existsSync(scriptPath)) {
      return json({ status: "error", message: `Script resi tidak ditemukan di ${scriptPath}` });
    }

    try {
      Bun.spawn([getBunCmd(), scriptPath, "web", "--port", "8137", "--no-open"], {
        cwd: RESI_PRINTER_DIR,
        stdout: "ignore",
        stderr: "ignore",
      });
      await Bun.sleep(1000);
      return json({ status: "success", message: "Berhasil menjalankan background server Resi Printer (Port 8137)" });
    } catch (e) {
      return json({ status: "error", message: String(e) });
    }
  }

  if (pathname === "/api/resi/files" && method === "GET") {
    fs.mkdirSync(RESI_DIR, { recursive: true });
    const pdfNames = fs.readdirSync(RESI_DIR)
      .filter((f) => f.toLowerCase().endsWith(".pdf"))
      .map((name) => {
        const full = path.join(RESI_DIR, name);
        return { name, full, stat: fs.statSync(full) };
      })
      .sort((a, b) => b.stat.mtimeMs - a.stat.mtimeMs);

    const { byTracking, byOrder } = getRecentPrintedMap(RESI_HISTORY_RETENTION_DAYS);

    // Pre-parse all PDFs once so we can also detect duplicates across pending files
    const parsedPagesByFile = new Map<string, { page: number; tracking_no: string; order_no: string; recipient: string }[]>();
    const pendingTrackingOwners = new Map<string, string[]>();
    for (const item of pdfNames) {
      try {
        const pagesText = await extractPdfTextPages(item.full);
        const pages = pagesText.map((t, idx) => extractPageIdentifiers(t || ""));
        const mapped = pages.map((p, idx) => ({ page: idx + 1, ...p }));
        parsedPagesByFile.set(item.name, mapped);
        for (const p of mapped) {
          if (p.tracking_no) {
            const owners = pendingTrackingOwners.get(p.tracking_no) || [];
            owners.push(`${item.name} (Hal ${p.page})`);
            pendingTrackingOwners.set(p.tracking_no, owners);
          }
        }
      } catch {
        parsedPagesByFile.set(item.name, []);
      }
    }

    const files = [];
    for (const item of pdfNames) {
      const d = new Date(item.stat.mtimeMs);
      const pad = (n: number) => String(n).padStart(2, "0");
      const mtime = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      const pages = parsedPagesByFile.get(item.name) || [];
      const first = pages[0];
      const duplicateDetails: string[] = [];
      const seenLocal = new Set<string>();

      for (const p of pages) {
        if (p.tracking_no) {
          if (seenLocal.has(p.tracking_no)) {
            duplicateDetails.push(`Hal ${p.page}: ${p.tracking_no} duplikat di dalam file ini`);
          } else {
            seenLocal.add(p.tracking_no);
          }
          const hist = byTracking.get(p.tracking_no);
          if (hist && hist.length > 0) {
            duplicateDetails.push(
              `Hal ${p.page}: ${p.tracking_no} sudah dicetak ${hist[0].printed_at.slice(0, 16)} (${hist[0].filename})`
            );
          }
          const owners = (pendingTrackingOwners.get(p.tracking_no) || []).filter(
            (o) => !o.startsWith(`${item.name} (`)
          );
          if (owners.length > 0) {
            duplicateDetails.push(`Hal ${p.page}: ${p.tracking_no} juga ada di ${owners[0]}`);
          }
        } else if (p.order_no) {
          const histOrd = byOrder.get(p.order_no);
          if (histOrd && histOrd.length > 0) {
            duplicateDetails.push(
              `Hal ${p.page}: Pesanan ${p.order_no} sudah dicetak ${histOrd[0].printed_at.slice(0, 16)}`
            );
          }
        }
      }

      files.push({
        filename: item.name,
        tracking_no: first?.tracking_no || "-",
        order_no: first?.order_no || "-",
        recipient: first?.recipient || "-",
        pages: Math.max(1, pages.length),
        size_kb: Number((item.stat.size / 1024).toFixed(1)),
        mtime,
        is_duplicate: duplicateDetails.length > 0,
        duplicate_count: duplicateDetails.length,
        duplicate_details: duplicateDetails.slice(0, 5),
      });
    }
    return json({ status: "success", files });
  }

  if (pathname.startsWith("/api/resi/scan/") && method === "GET") {
    const filename = decodeURIComponent(pathname.slice("/api/resi/scan/".length));
    const pdfPath = path.join(RESI_DIR, filename);
    if (!fs.existsSync(pdfPath)) {
      return json({ detail: "File resi tidak ditemukan" }, 404);
    }

    const otherFilesTracking = new Map<string, string>();
    for (const otherName of fs.readdirSync(RESI_DIR)) {
      if (!otherName.toLowerCase().endsWith(".pdf") || otherName === filename) continue;
      try {
        const otherPages = await extractPdfTextPages(path.join(RESI_DIR, otherName));
        otherPages.forEach((t, idx) => {
          for (const m of t.matchAll(/SPX[A-Z0-9]{10,16}/g)) {
            if (!otherFilesTracking.has(m[0])) {
              otherFilesTracking.set(m[0], `${otherName} (Hal ${idx + 1})`);
            }
          }
        });
      } catch {
        // ignore
      }
    }

    const { byTracking, byOrder } = getRecentPrintedMap(RESI_HISTORY_RETENTION_DAYS);

    const pagesText = await extractPdfTextPages(pdfPath);
    const expandedLabels: { tracking_no: string; order_no: string; recipient: string }[] = [];
    for (const text of pagesText) {
      const spxAll = Array.from(new Set(Array.from(text.matchAll(/SPX[A-Z0-9]{8,20}/g)).map((m) => m[0])));
      const ordAll = Array.from(
        new Set(Array.from(text.matchAll(/\b2[5-9](?:0[1-9]|1[0-2])(?=[0-9A-Z]*[A-Z])[0-9A-Z]{8,12}\b/g)).map((m) => m[0]))
      );
      const rec = extractRecipientFromText(text);
      if (spxAll.length > 1) {
        spxAll.forEach((spx, subIdx) => {
          expandedLabels.push({
            tracking_no: spx,
            order_no: ordAll[subIdx] || "",
            recipient: rec,
          });
        });
      } else {
        expandedLabels.push({
          tracking_no: spxAll[0] || "",
          order_no: ordAll[0] || "",
          recipient: rec,
        });
      }
    }

    const seenTracking = new Map<string, number>();
    const seenOrder = new Map<string, number>();
    const duplicatePages: number[] = [];
    const pagesMeta = expandedLabels.map((extracted, idx) => {
      const pageNum = idx + 1;
      const tracking_no = extracted.tracking_no || `HALAMAN_${pageNum}`;
      const order_no = extracted.order_no;
      const recipient = extracted.recipient;

      let is_duplicate = false;
      let duplicate_reason = "";
      let history_match = "";

      if (tracking_no && seenTracking.has(tracking_no) && !tracking_no.startsWith("HALAMAN_")) {
        is_duplicate = true;
        duplicate_reason = `Nomor resi ${tracking_no} sama dengan Halaman ${seenTracking.get(tracking_no)}`;
      } else if (order_no && seenOrder.has(order_no)) {
        is_duplicate = true;
        duplicate_reason = `Nomor pesanan ${order_no} sama dengan Halaman ${seenOrder.get(order_no)}`;
      } else {
        if (tracking_no && !tracking_no.startsWith("HALAMAN_")) seenTracking.set(tracking_no, pageNum);
        if (order_no) seenOrder.set(order_no, pageNum);
      }

      const histTracking = !tracking_no.startsWith("HALAMAN_") ? byTracking.get(tracking_no) : undefined;
      const histOrder = order_no ? byOrder.get(order_no) : undefined;
      const histHit = histTracking?.[0] || histOrder?.[0];
      if (histHit) {
        is_duplicate = true;
        history_match = `Sudah dicetak ${histHit.printed_at.slice(0, 16)} (${histHit.filename})`;
        if (!duplicate_reason) {
          duplicate_reason = history_match;
        }
      }

      const other_file_match = otherFilesTracking.get(tracking_no) || "";
      if (other_file_match && !is_duplicate) {
        is_duplicate = true;
        duplicate_reason = `Juga ada di file ${other_file_match}`;
      }
      if (is_duplicate) duplicatePages.push(pageNum);

      return {
        page: pageNum,
        tracking_no,
        order_no,
        recipient,
        is_duplicate,
        duplicate_reason,
        other_file_match,
        history_match,
      };
    });

    return json({
      status: "success",
      filename,
      total_pages: pagesMeta.length,
      has_duplicates: duplicatePages.length > 0,
      duplicate_count: duplicatePages.length,
      duplicate_pages: duplicatePages,
      pages: pagesMeta,
    });
  }

  if (pathname === "/api/resi/print" && method === "POST") {
    const data = await req.json() as { filename?: string; include_card?: boolean; threshold?: number; auto_delete?: boolean };
    const filename = data.filename || "";
    const includeCard = data.include_card !== false;
    const threshold = String(data.threshold ?? 150);
    const autoDelete = Boolean(data.auto_delete);

    if (!filename) return json({ status: "error", message: "Nama file resi harus diisi" });
    const pdfPath = path.join(RESI_DIR, filename);
    if (!fs.existsSync(pdfPath)) {
      return json({ status: "error", message: `File ${filename} tidak ditemukan di folder resi` });
    }

    let targetPdf = pdfPath;
    try {
      targetPdf = await buildResiWithCardPdf(pdfPath, 576, 1, includeCard);
    } catch {
      targetPdf = pdfPath;
    }

    const scriptPath = path.join(RESI_PRINTER_DIR, "bin/resi.mjs");
    try {
      const proc = Bun.spawn([getBunCmd(), scriptPath, "import", targetPdf, "--threshold", threshold, "--margin", "0", "--bottom", "0", "--yes"], {
        cwd: RESI_PRINTER_DIR,
        stdout: "pipe",
        stderr: "pipe",
      });

      const timeoutId = setTimeout(() => {
        try { proc.kill(); } catch { /* ignore */ }
      }, 90000);

      const exitCode = await proc.exited;
      clearTimeout(timeoutId);
      const stdout = await new Response(proc.stdout).text();
      const stderr = await new Response(proc.stderr).text();
      const output = stdout + stderr;
      const cardMsg = includeCard ? " + Kartu Bintang 5" : "";

      if (exitCode === 0) {
        // Extract resi metadata BEFORE deleting the file so print history is always preserved
        let printedPages: { page: number; tracking_no: string; order_no: string; recipient: string }[] = [];
        try {
          const pagesText = await extractPdfTextPages(pdfPath);
          printedPages = pagesText.map((t, idx) => {
            const id = extractPageIdentifiers(t);
            return {
              page: idx + 1,
              tracking_no: id.tracking_no || "-",
              order_no: id.order_no || "-",
              recipient: id.recipient || "-",
            };
          });
        } catch {
          printedPages = [{ page: 1, tracking_no: "-", order_no: "-", recipient: "-" }];
        }

        let deleted = false;
        if (autoDelete && fs.existsSync(pdfPath)) {
          try {
            fs.unlinkSync(pdfPath);
            deleted = true;
          } catch {
            // ignore
          }
        }

        try {
          const db = getDb();
          const printedAt = nowLocalTimestamp();
          const insertStmt = db.query(
            `INSERT INTO resi_print_history (tracking_no, order_no, recipient, filename, page_num, printed_at, deleted_after_print)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          );
          for (const p of printedPages) {
            insertStmt.run(p.tracking_no, p.order_no, p.recipient, filename, p.page, printedAt, deleted ? 1 : 0);
          }
          cleanupOldResiHistory();
        } catch {
          // ignore history log failure so print response still succeeds
        }

        const delMsg = deleted ? " (file resi dihapus)" : "";
        return json({
          status: "success",
          deleted,
          message: `Berhasil mencetak ${filename}${cardMsg} ke printer thermal BLE!${delMsg}`,
          output,
        });
      }
      return json({ status: "error", message: `Gagal cetak resi: ${output}`, output });
    } catch (e) {
      return json({ status: "error", message: String(e) });
    }
  }

  if (pathname.startsWith("/api/resi/file/") && method === "DELETE") {
    const filename = decodeURIComponent(pathname.slice("/api/resi/file/".length));
    const pdfPath = path.join(RESI_DIR, path.basename(filename));
    if (!fs.existsSync(pdfPath)) {
      return json({ status: "error", message: "File resi tidak ditemukan" }, 404);
    }
    fs.unlinkSync(pdfPath);
    return json({ status: "success", message: `File ${filename} berhasil dihapus.` });
  }

  if (pathname === "/api/resi/open-web" && method === "POST") {
    const targetUrl = "http://127.0.0.1:8137";
    try {
      const braveBin = "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser";
      const profileDir = getBraveProfileDir("sdrisanggalih");
      if (fs.existsSync(braveBin)) {
        Bun.spawn([braveBin, `--profile-directory=${profileDir}`, targetUrl], { stdout: "ignore", stderr: "ignore" });
        Bun.spawn(["open", "-a", "Brave Browser"], { stdout: "ignore", stderr: "ignore" });
        return json({ status: "success", message: "Berhasil membuka Resi Printer di Brave (sdrisanggalih)" });
      }
      Bun.spawn(["open", targetUrl], { stdout: "ignore", stderr: "ignore" });
      return json({ status: "success", message: "Berhasil membuka Resi Printer di browser" });
    } catch (e) {
      return json({ status: "error", message: String(e) });
    }
  }

  if (pathname.startsWith("/api/resi/pdf/") && method === "GET") {
    const filename = decodeURIComponent(pathname.slice("/api/resi/pdf/".length));
    const includeCard = url.searchParams.get("include_card") === "true";
    const pdfPath = path.join(RESI_DIR, filename);
    if (!fs.existsSync(pdfPath)) return json({ detail: "File PDF resi tidak ditemukan" }, 404);

    let servePath = pdfPath;
    let outName = filename;
    if (includeCard) {
      try {
        servePath = await buildResiWithCardPdf(pdfPath, 576, 1);
        outName = `stitched_${filename}`;
      } catch {
        // fallback
      }
    }

    return new Response(Bun.file(servePath), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${outName}"`,
      },
    });
  }

  if (pathname.startsWith("/api/resi/image/") && method === "GET") {
    const filename = decodeURIComponent(pathname.slice("/api/resi/image/".length));
    const pdfPath = path.join(RESI_DIR, filename);
    if (!fs.existsSync(pdfPath)) return json({ detail: "File resi tidak ditemukan" }, 404);

    const card = url.searchParams.get("card") !== "false";
    const threshold = Number(url.searchParams.get("threshold") || 150);
    const page = Number(url.searchParams.get("page") || 1);
    const dots = Number(url.searchParams.get("dots") || 576);
    const style = Number(url.searchParams.get("style") || 1);

    const tmpdir = fs.mkdtempSync(path.join(os.tmpdir(), "resi_img_"));
    const pageFiles = await renderPdfPagesToPng(pdfPath, tmpdir);
    const pageIdx = Math.max(0, Math.min(pageFiles.length - 1, page - 1));
    const combinedPng = await stitchResiPageWithCard(pageFiles[pageIdx], dots, style, card);
    const bwPng = await sharp(combinedPng).grayscale().threshold(threshold).png().toBuffer();

    return new Response(bwPng, {
      headers: { "Content-Type": "image/png" },
    });
  }

  if (pathname === "/api/resi/card-image" && method === "GET") {
    const width = Number(url.searchParams.get("width") || 576);
    const height = Number(url.searchParams.get("height") || 240);
    const style = Number(url.searchParams.get("style") || 1);
    const cardBuf = await createThankYouCardPng(width, height, "TOKO ZERA", "shopee.co.id/septiandr", style);
    const bw = await sharp(cardBuf).grayscale().threshold(180).png().toBuffer();
    return new Response(bw, {
      headers: { "Content-Type": "image/png" },
    });
  }

  if (pathname === "/api/resi/upload" && method === "POST") {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".pdf")) {
      return json({ status: "error", message: "Hanya file PDF label resi yang diperbolehkan" });
    }
    fs.mkdirSync(RESI_DIR, { recursive: true });
    await Bun.write(path.join(RESI_DIR, path.basename(file.name)), file);
    return json({ status: "success", message: `Resi ${file.name} berhasil diunggah ke folder resi!` });
  }

  if (pathname === "/api/resi/history" && method === "GET") {
    const daysParam = Number(url.searchParams.get("days") || 3);
    const days = Number.isFinite(daysParam) ? Math.max(1, Math.min(30, daysParam)) : 3;
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const onlyDouble = url.searchParams.get("only_double") === "1" || url.searchParams.get("only_double") === "true";

    cleanupOldResiHistory();
    const db = getDb();
    const rows = db
      .query(
        `SELECT id, tracking_no, order_no, recipient, filename, page_num, printed_at, deleted_after_print
         FROM resi_print_history
         WHERE printed_at >= ?
         ORDER BY printed_at DESC, id DESC`
      )
      .all(cutoffTimestamp(days)) as ResiPrintHistoryRow[];

    const trackingCounts = new Map<string, number>();
    const orderCounts = new Map<string, number>();
    for (const r of rows) {
      if (r.tracking_no && r.tracking_no !== "-") {
        trackingCounts.set(r.tracking_no, (trackingCounts.get(r.tracking_no) || 0) + 1);
      }
      if (r.order_no && r.order_no !== "-") {
        orderCounts.set(r.order_no, (orderCounts.get(r.order_no) || 0) + 1);
      }
    }

    const uniqueKeys = new Set<string>();
    const doubleMap = new Map<
      string,
      { tracking_no: string; order_no: string; recipient: string; count: number; printed_times: string[]; filenames: string[] }
    >();

    const enriched = rows.map((r) => {
      const tCount = r.tracking_no && r.tracking_no !== "-" ? trackingCounts.get(r.tracking_no) || 0 : 0;
      const oCount = r.order_no && r.order_no !== "-" ? orderCounts.get(r.order_no) || 0 : 0;
      const print_count = Math.max(1, tCount, oCount);
      const is_double = print_count > 1;
      const key =
        r.tracking_no && r.tracking_no !== "-"
          ? r.tracking_no
          : r.order_no && r.order_no !== "-"
            ? r.order_no
            : `row-${r.id}`;
      uniqueKeys.add(key);

      if (is_double) {
        const existing = doubleMap.get(key) || {
          tracking_no: r.tracking_no,
          order_no: r.order_no,
          recipient: r.recipient,
          count: print_count,
          printed_times: [],
          filenames: [],
        };
        existing.printed_times.push(r.printed_at);
        if (!existing.filenames.includes(r.filename)) {
          existing.filenames.push(r.filename);
        }
        doubleMap.set(key, existing);
      }

      return { ...r, print_count, is_double };
    });

    const filtered = enriched.filter((r) => {
      if (onlyDouble && !r.is_double) return false;
      if (q) {
        const hay = `${r.tracking_no} ${r.order_no} ${r.recipient} ${r.filename}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return json({
      status: "success",
      days,
      retention_days: RESI_HISTORY_RETENTION_DAYS,
      total_prints: rows.length,
      unique_resi: uniqueKeys.size,
      double_count: doubleMap.size,
      doubles: Array.from(doubleMap.values()),
      items: filtered,
    });
  }

  return null;
}

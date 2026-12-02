/**
 * Implementasi tool spreadsheet.analyze — Universal Skill Engine.
 *
 * Spreadsheet (CSV / Excel .xls / .xlsx) diproses di SERVER (Vercel
 * function) dengan SheetJS. Yang dikembalikan BUKAN seluruh isi file,
 * melainkan RINGKASAN ANALISIS terstruktur: daftar sheet, jumlah baris
 * dan kolom, nama kolom, tipe tiap kolom, statistik kolom angka (jumlah,
 * total, rata-rata, min, maks), nilai teratas kolom teks, dan jumlah
 * sel kosong. Model yang menulis jawaban dari ringkasan ini.
 *
 * Batasan: file maksimal 2,5 MB, maksimal 5.000 baris dan 50 kolom yang
 * dianalisis (supaya jawaban tetap cepat). File TIDAK PERNAH dikirim
 * mentah ke model tanpa batas.
 *
 * SheetJS dimuat secara lazy (di dalam fungsi) supaya modul ini tetap
 * bisa diimpor di lingkungan tanpa xlsx — dan supaya test bisa
 * menyuntikkan parser palsu (mock) tanpa memanggil API nyata.
 */

import { createRequire } from "node:module";
import { normalizeFileName, checkFileSize, saveFileToDrive } from "./file-output.js";

export const SHEET_MAX_BYTES = 2_500_000; // 2,5 MB
export const SHEET_MAX_ROWS = 5_000;
export const SHEET_MAX_COLS = 50;

let cachedXlsx = null;
function defaultXlsx() {
  if (!cachedXlsx) {
    const require = createRequire(import.meta.url);
    cachedXlsx = require("xlsx");
  }
  return cachedXlsx;
}

/**
 * Parser CSV kecil (tanpa dependensi): menangani field ber-tanda kutip
 * ("..."), kutip ganda di dalam field (""), koma di dalam kutip, dan
 * baris baru \r\n / \n.
 * @param {string} text
 * @returns {Array<Array<string>>}
 */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const s = String(text || "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"') {
        if (s[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ""));
}

function isNumberCell(v) {
  if (v === null || v === undefined || v === "") return false;
  if (typeof v === "number" && Number.isFinite(v)) return true;
  if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return true;
  return false;
}

function toNumber(v) {
  return typeof v === "number" ? v : Number(String(v).trim());
}

/**
 * Analisis satu sheet (array of arrays: baris pertama = header).
 * @param {Array<Array<any>>} aoa
 * @param {string} sheetName
 * @returns {Object} ringkasan sheet
 */
export function analyzeSheet(aoa, sheetName) {
  const rows = (aoa || []).slice(0, SHEET_MAX_ROWS).map((r) =>
    (Array.isArray(r) ? r : [r]).slice(0, SHEET_MAX_COLS)
  );
  if (!rows.length) {
    return { name: sheetName, rows: 0, cols: 0, columns: [] };
  }
  const header = rows[0].map((c, i) =>
    String(c === null || c === undefined || c === "" ? `Kolom ${i + 1}` : c).slice(0, 80)
  );
  const dataRows = rows.slice(1);
  const colCount = Math.max(...rows.map((r) => r.length));
  const columns = [];
  for (let c = 0; c < colCount; c++) {
    const values = dataRows.map((r) => (c < r.length ? r[c] : null));
    const nonEmpty = values.filter((v) => v !== null && v !== undefined && String(v).trim() !== "");
    const numeric = nonEmpty.filter(isNumberCell).map(toNumber);
    const col = {
      name: header[c] || `Kolom ${c + 1}`,
      type: numeric.length > 0 && numeric.length >= nonEmpty.length / 2 ? "angka" : "teks",
      filled: nonEmpty.length,
      empty: dataRows.length - nonEmpty.length,
    };
    if (col.type === "angka" && numeric.length > 0) {
      const sum = numeric.reduce((a, b) => a + b, 0);
      col.count = numeric.length;
      col.sum = Math.round(sum * 100) / 100;
      col.avg = Math.round((sum / numeric.length) * 100) / 100;
      col.min = Math.min(...numeric);
      col.max = Math.max(...numeric);
    } else {
      // Kolom teks: 5 nilai yang paling sering muncul.
      const freq = new Map();
      for (const v of nonEmpty) {
        const k = String(v).slice(0, 60);
        freq.set(k, (freq.get(k) || 0) + 1);
      }
      col.topValues = [...freq.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([value, count]) => ({ value, count }));
    }
    columns.push(col);
  }
  return {
    name: sheetName,
    rows: dataRows.length,
    cols: colCount,
    columns,
  };
}

/**
 * Analisis file spreadsheet dari Buffer.
 * @param {Buffer} buffer
 * @param {Object} [opts]
 * @param {string} [opts.fileName] - untuk menentukan CSV vs Excel
 * @param {Object} [opts.xlsx] - modul SheetJS pengganti (untuk test)
 * @param {number} [opts.maxRows]
 * @returns {Promise<Object>} { fileName, format, sheets: [...] }
 */
export async function analyzeSpreadsheet(buffer, opts = {}) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    throw new Error("file spreadsheet tidak valid (bukan data biner)");
  }
  if (buffer.length > SHEET_MAX_BYTES) {
    throw new Error("file spreadsheet terlalu besar (maksimal 2,5 MB)");
  }
  const fileName = String((opts && opts.fileName) || "file");
  // CSV dikenali dari ekstensi .csv; Excel dari ekstensi .xls/.xlsx.
  const looksCsv = /\.csv$/i.test(fileName);
  const looksXls = /\.xls[xm]?$/i.test(fileName);
  if (!looksCsv && !looksXls) {
    throw new Error("file bukan spreadsheet yang didukung (pakai .csv, .xls, atau .xlsx)");
  }
  let sheets;
  if (looksCsv) {
    const text = buffer.toString("utf8");
    const aoa = parseCsv(text);
    sheets = [analyzeSheet(aoa, fileName)];
  } else {
    const XLSX = (opts && opts.xlsx) || defaultXlsx();
    let wb;
    try {
      wb = XLSX.read(buffer, { type: "buffer" });
    } catch (e) {
      throw new Error("file Excel tidak bisa dibaca (file rusak atau format tidak dikenal)");
    }
    const names = (wb && wb.SheetNames) || [];
    if (!names.length) {
      throw new Error("file Excel tidak punya sheet yang bisa dibaca");
    }
    sheets = names.slice(0, 10).map((name) => {
      const ws = wb.Sheets[name];
      const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, blankrows: false });
      return analyzeSheet(aoa, name);
    });
  }
  const totalRows = sheets.reduce((a, s) => a + (s.rows || 0), 0);
  return {
    fileName,
    format: looksCsv ? "csv" : "excel",
    sheetCount: sheets.length,
    totalRows,
    truncated: totalRows >= SHEET_MAX_ROWS,
    sheets,
  };
}

/**
 * Implementasi tool spreadsheet.analyze untuk executor.
 * @param {Object} args - { fileName? }
 * @param {Object} context - { files: [{ name, type, data (base64) }], xlsx? }
 * @returns {Promise<Object>} ringkasan analisis
 */
export async function spreadsheetAnalyzeToolImpl(args, context = {}) {
  const files = (context.files || []).filter(
    (f) =>
      f &&
      (/\.csv$/i.test(f.name || "") ||
        /\.xls[xm]?$/i.test(f.name || "") ||
        f.type === "text/csv" ||
        f.type === "application/vnd.ms-excel" ||
        f.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  );
  if (files.length === 0) {
    throw new Error("tidak ada file spreadsheet yang dilampirkan — lampirkan file .csv, .xls, atau .xlsx dulu");
  }
  let file = files[0];
  if (args && args.fileName) {
    const found = files.find((f) => f.name === args.fileName);
    if (!found) throw new Error(`file spreadsheet "${args.fileName}" tidak ditemukan di lampiran`);
    file = found;
  }
  if (!file.data) throw new Error("data file spreadsheet tidak ada");
  const buffer = Buffer.from(file.data, "base64");
  return analyzeSpreadsheet(buffer, {
    fileName: file.name,
    xlsx: context.xlsx,
  });
}

// === Dukungan formula (upgrade instruksi xlsx Anthropic, 27 Nov 2026) ===
// Sel string yang diawali "=" ditulis sebagai sel FORMULA (bukan teks)
// supaya hasil hitungan dihitung Excel/Sheets saat file dibuka —
// bukan angka hardcode. Fungsi yang TIDAK didukung semua pembaca
// (XLOOKUP, XMATCH, SORT, FILTER, UNIQUE, SEQUENCE) ditolak supaya
// file tetap bisa dibuka di mana saja. Karakter "|" dan ";" ditolak
// (pola injeksi DDE / pemisah argumen yang salah).
const FORMULA_BANNED_FNS = ["XLOOKUP", "XMATCH", "SORT", "FILTER", "UNIQUE", "SEQUENCE"];
const FORMULA_SAFE_RE = /^[A-Za-z0-9_(),.+\-*\/%:"' !<>=&$]+$/;

/** Validasi satu formula (tanpa "=" di depan). Lempar Error bila tidak aman. */
export function validateFormula(formula) {
  const f = String(formula || "").trim();
  if (!f) throw new Error("formula tidak boleh kosong");
  if (f.length > 1000) throw new Error("formula terlalu panjang (maksimal 1000 karakter)");
  if (f.includes("|") || f.includes(";")) {
    throw new Error("formula tidak boleh mengandung karakter \"|\" atau \";\"");
  }
  if (!FORMULA_SAFE_RE.test(f)) {
    throw new Error("formula mengandung karakter yang tidak diizinkan");
  }
  for (const banned of FORMULA_BANNED_FNS) {
    if (new RegExp(`\\b${banned}\\s*\\(`, "i").test(f)) {
      throw new Error(`fungsi ${banned} tidak didukung — pakai INDEX/MATCH atau SUMIFS sebagai gantinya`);
    }
  }
  return f;
}

/**
 * Buat file .xlsx ASLI dari data tabel.
 * @param {Object} opts
 * @param {string} opts.fileName - nama file (ekstensi .xlsx ditambahkan bila belum ada)
 * @param {Array<{ name: string, rows: Array<Array<string|number|boolean|null>> }>} opts.sheets
 *   - maks 10 sheet, tiap sheet maks SHEET_MAX_ROWS baris dan SHEET_MAX_COLS kolom
 *   - sel string yang diawali "=" (mis. "=SUM(A2:A10)") ditulis sebagai FORMULA
 * @param {Object} [opts.xlsx] - modul SheetJS pengganti (untuk test)
 * @returns {Promise<{ fileName: string, buffer: Buffer, sheetCount: number, totalRows: number }>}
 */
export async function createXlsxBuffer({ fileName, sheets }, opts = {}) {
  const name = normalizeFileName(fileName, ".xlsx");
  if (!Array.isArray(sheets) || sheets.length === 0) {
    throw new Error("isi spreadsheet tidak boleh kosong — beri minimal 1 sheet dengan baris datanya");
  }
  if (sheets.length > 10) throw new Error("maksimal 10 sheet dalam satu file");
  const XLSX = (opts && opts.xlsx) || defaultXlsx();
  const wb = XLSX.utils.book_new();
  let totalRows = 0;
  for (const sheet of sheets) {
    const sheetName = String((sheet && sheet.name) || "").trim();
    if (!sheetName) throw new Error("nama sheet tidak boleh kosong");
    if (sheetName.length > 31) {
      throw new Error(`nama sheet "${sheetName}" terlalu panjang (maksimal 31 karakter)`);
    }
    const rows = (sheet && sheet.rows) || [];
    if (!Array.isArray(rows)) throw new Error(`baris sheet "${sheetName}" harus berupa daftar`);
    if (rows.length > SHEET_MAX_ROWS) {
      throw new Error(`sheet "${sheetName}" melebihi batas ${SHEET_MAX_ROWS} baris`);
    }
    const clean = rows.map((r, i) => {
      if (!Array.isArray(r)) throw new Error(`baris ke-${i + 1} sheet "${sheetName}" harus berupa daftar sel`);
      if (r.length > SHEET_MAX_COLS) {
        throw new Error(`baris ke-${i + 1} sheet "${sheetName}" melebihi batas ${SHEET_MAX_COLS} kolom`);
      }
      return r.map((c) => {
        if (c === null || c === undefined) return null;
        if (typeof c === "string") return c.slice(0, 32767);
        if (typeof c === "number" || typeof c === "boolean") return c;
        return String(c).slice(0, 32767);
      });
    });
    totalRows += clean.length;
    const ws = XLSX.utils.aoa_to_sheet(clean);
    // Sel "=..." jadi formula sungguhan (bukan teks). SheetJS TIDAK
    // menulis sel formula tanpa nilai tersimpan — jadi disimpan nilai
    // placeholder 0; Excel/Sheets menghitung ulang formula saat file
    // dibuka (tidak ada rantai kalkulasi tersimpan, jadi aplikasi
    // menghitung ulang). Versi SheetJS ini tidak bisa menulis
    // <calcPr fullCalcOnLoad>, jadi perilaku ini didokumentasikan
    // di instruksi skill, bukan disembunyikan.
    for (const ref of Object.keys(ws)) {
      if (ref.startsWith("!")) continue;
      const cell = ws[ref];
      if (cell && cell.t === "s" && typeof cell.v === "string" && cell.v.startsWith("=")) {
        ws[ref] = { t: "n", f: validateFormula(cell.v.slice(1)), v: 0 };
      }
    }
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  checkFileSize(buffer, name);
  return { fileName: name, buffer, sheetCount: sheets.length, totalRows };
}

export const XLSX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/**
 * Implementasi tool spreadsheet.create_file untuk executor.
 * @param {Object} args - { fileName, sheets: [{ name, rows }] }
 * @param {Object} context - { googleTokens, connectorFetch, xlsx? }
 * @returns {Promise<Object>} { fileName, driveFileId, webViewLink, sheetCount, totalRows, size, human }
 */
export async function spreadsheetCreateFileToolImpl(args, context = {}) {
  const { fileName, buffer, sheetCount, totalRows } = await createXlsxBuffer(
    { fileName: (args && args.fileName) || "", sheets: (args && args.sheets) || [] },
    { xlsx: context.xlsx }
  );
  const { driveFileId, webViewLink } = await saveFileToDrive({
    buffer,
    fileName,
    mimeType: XLSX_MIME_TYPE,
    context,
  });
  const human =
    `Udah aku buatin file Excel "${fileName}" ya — ${sheetCount} sheet, ${totalRows} baris data. ` +
    `Tersimpan di Drive kamu, tinggal dibuka di sini: ${webViewLink}`;
  return { fileName, driveFileId, webViewLink, sheetCount, totalRows, size: buffer.length, human };
}

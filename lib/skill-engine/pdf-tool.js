/**
 * Implementasi tool pdf.extract_text — Fase 1 Universal Skill Engine.
 *
 * PDF diproses di SERVER (Vercel function) dengan pdf-parse. Teks yang
 * dikembalikan dibatasi maxChars (default 12.000, maksimal 30.000) —
 * PDF TIDAK PERNAH dikirim mentah ke model tanpa batas.
 *
 * pdf-parse dimuat secara lazy (di dalam fungsi) supaya modul ini tetap
 * bisa diimpor di lingkungan tanpa pdf-parse — dan supaya test bisa
 * menyuntikkan parser palsu (mock) tanpa memanggil API nyata.
 */

import { createRequire } from "node:module";

export const PDF_MAX_BYTES = 2_500_000; // 2,5 MB
export const PDF_DEFAULT_MAX_CHARS = 12_000;
export const PDF_MAX_CHARS = 30_000;
export const PDF_MAGIC = Buffer.from("%PDF");

let cachedParser = null;
function defaultParser() {
  if (!cachedParser) {
    const require = createRequire(import.meta.url);
    cachedParser = require("pdf-parse");
  }
  return cachedParser;
}

/**
 * Ekstrak teks dari Buffer PDF.
 * @param {Buffer} buffer
 * @param {Object} [opts]
 * @param {number} [opts.maxChars] - batas karakter (default 12000, maks 30000)
 * @param {Function} [opts.parse] - parser pengganti (untuk test; harus
 *   mengembalikan Promise<{ text, numpages }>)
 * @returns {Promise<{ text, pages, chars, truncated }>}
 */
export async function extractPdfText(buffer, opts = {}) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    throw new Error("file PDF tidak valid (bukan data biner)");
  }
  if (buffer.length > PDF_MAX_BYTES) {
    throw new Error("file PDF terlalu besar (maksimal 2,5 MB)");
  }
  if (!buffer.subarray(0, 4).equals(PDF_MAGIC)) {
    throw new Error("file bukan PDF yang valid");
  }
  const maxChars = Math.min(
    Math.max(opts.maxChars || PDF_DEFAULT_MAX_CHARS, 100),
    PDF_MAX_CHARS
  );
  const parse = opts.parse || defaultParser();
  let data;
  try {
    data = await parse(buffer);
  } catch (e) {
    throw new Error("PDF tidak bisa dibaca (file rusak atau terproteksi kata sandi)");
  }
  const raw = String((data && data.text) || "");
  const text = raw.length > maxChars ? raw.slice(0, maxChars) : raw;
  return {
    text,
    pages: (data && data.numpages) || 0,
    chars: text.length,
    truncated: raw.length > maxChars,
  };
}

/**
 * Implementasi tool pdf.extract_text untuk executor.
 * @param {Object} args - { fileName?, maxChars? }
 * @param {Object} context - { files: [{ name, type, data (base64) }], parse? }
 * @returns {Promise<{ text, pages, chars, truncated }>}
 */
export async function pdfExtractToolImpl(args, context = {}) {
  const files = (context.files || []).filter(
    (f) => f && (f.type === "application/pdf" || /\.pdf$/i.test(f.name || ""))
  );
  if (files.length === 0) {
    throw new Error("tidak ada file PDF yang dilampirkan");
  }
  let file = files[0];
  if (args && args.fileName) {
    const found = files.find((f) => f.name === args.fileName);
    if (!found) throw new Error(`file PDF "${args.fileName}" tidak ditemukan di lampiran`);
    file = found;
  }
  if (!file.data) throw new Error("data file PDF tidak ada");
  const buffer = Buffer.from(file.data, "base64");
  return extractPdfText(buffer, {
    maxChars: args && args.maxChars,
    parse: context.parse,
  });
}

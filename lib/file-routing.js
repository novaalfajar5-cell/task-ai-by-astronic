/**
 * Routing lampiran file — Task AI (26 Nov 2026).
 *
 * Client mengirim lampiran sebagai base64 + nama file + tipe MIME
 * (field `pdf` / `sheet` / `image` di body /api/chat; field generik
 * `file: { name, type, data }` juga diterima). Server mengarahkan tiap
 * jenis ke jalur yang tepat:
 *  - PDF          -> skill PDF (pdf.extract_text, tool loop).
 *  - Spreadsheet  -> skill Spreadsheet (spreadsheet.analyze, tool loop).
 *                    Kalau tool-nya belum terdaftar/aktif, balas ramah
 *                    (bukan error) — wiring tahan terhadap skill yang
 *                    belum ada.
 *  - Word/teks    -> teksnya sudah dibaca client (mammoth / FileReader)
 *                    dan ditempel ke pesan sebagai konteks — server
 *                    memperlakukannya sebagai chat biasa.
 *  - Gambar       -> dibaca model vision NVIDIA (Nemotron 3.5 Super VL
 *                    120B, vision-language, 29 Nov 2026): gambar
 *                    JPEG/PNG/WebP/GIF maks 2,5 MB dikirim ke model
 *                    sebagai content part image_url; format lain atau
 *                    terlalu besar -> balas ramah (bukan error mentah),
 *                    jangan pura-pura bisa.
 *                    CATATAN: ini jalur CHAT. Lampiran gambar EMAIL
 *                    (gmail.readAttachment) TETAP belum bisa dibaca —
 *                    itu jalur berbeda, jangan dicampur.
 *
 * File ini murni (tidak memanggil API / tidak menyentuh key) supaya
 * mudah dites dengan mock.
 */

export const FILE_MAX_BYTES = 2_500_000; // 2,5 MB — sama dengan PDF_MAX_BYTES / SHEET_MAX_BYTES

/** Format gambar CHAT yang dikirim ke model vision (mime lain ditolak ramah). */
export const SUPPORTED_IMAGE_MIMES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export const IMAGE_UNSUPPORTED_MSG =
  "Maaf, format gambar ini belum didukung — aku bisa membaca gambar JPEG, PNG, WebP, dan GIF (maksimal 2,5 MB). " +
  "Coba lampirkan ulang dengan salah satu format itu ya.";

export const IMAGE_TOO_LARGE_MSG =
  "Maaf, gambarnya terlalu besar — maksimal 2,5 MB. " +
  "Coba perkecil dulu gambarnya lalu lampirkan ulang ya.";

export const SHEET_NO_TOOL_MSG =
  "Analisis spreadsheet menyusul — skill Spreadsheet belum aktif di Task AI saat ini. " +
  "Untuk sekarang, kamu bisa menyalin isi datanya lalu menempelkannya ke chat.";

/**
 * Klasifikasikan satu lampiran berdasarkan nama + tipe MIME.
 * @param {Object} [f] - { name, type, data (base64) }
 * @returns {{ kind: 'pdf'|'spreadsheet'|'image'|'docx'|'text'|'other', name: string, type: string } | null}
 */
export function classifyAttachment(f) {
  if (!f || !f.data) return null;
  const name = String(f.name || "");
  const type = String(f.type || "");
  if (type === "application/pdf" || /\.pdf$/i.test(name)) {
    return { kind: "pdf", name, type: type || "application/pdf" };
  }
  if (
    /\.csv$/i.test(name) ||
    /\.xls[xm]?$/i.test(name) ||
    type === "text/csv" ||
    type === "application/vnd.ms-excel" ||
    type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    return { kind: "spreadsheet", name, type: type || "text/csv" };
  }
  if (type.indexOf("image/") === 0 || /\.(jpe?g|png|webp)$/i.test(name)) {
    return { kind: "image", name, type };
  }
  if (
    /\.docx$/i.test(name) ||
    type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return { kind: "docx", name, type };
  }
  if (/\.txt$/i.test(name) || /\.md$/i.test(name) || type.indexOf("text/") === 0) {
    return { kind: "text", name, type };
  }
  return { kind: "other", name, type };
}

/**
 * Perkiraan ukuran byte dari string base64 (tanpa decode penuh).
 * Dipakai untuk validasi batas 2,5 MB: base64 ~4/3× ukuran aslinya.
 */
export function base64ByteSize(data) {
  const s = String(data || "").replace(/\s/g, "");
  if (!s) return 0;
  const pad = s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((s.length * 3) / 4) - pad);
}

/**
 * Validasi gambar lampiran CHAT (bukan lampiran email — itu jalur lain).
 * @param {Object} [image] - { type, data (base64) }
 * @returns {string|null} - pesan ramah bila tidak valid; null bila valid / tidak ada gambar.
 */
export function validateChatImage(image) {
  if (!image || !image.data) return null;
  const type = String(image.type || "");
  if (!SUPPORTED_IMAGE_MIMES.includes(type)) return IMAGE_UNSUPPORTED_MSG;
  if (base64ByteSize(image.data) > FILE_MAX_BYTES) return IMAGE_TOO_LARGE_MSG;
  return null;
}

/**
 * Apakah lampiran ini butuh balasan ramah TANPA memanggil model?
 * @param {Object} o
 * @param {Object} [o.file] - field generik { name, type, data }
 * @param {Object} [o.pdf] - lampiran PDF { name, type, data }
 * @param {Object} [o.sheet] - lampiran spreadsheet { name, type, data }
 * @param {Object} [o.image] - lampiran gambar { type, data }
 * @param {boolean} [o.hasSheetTool] - apakah spreadsheet.analyze ada di skillPlan.tools
 * @returns {string|null} - pesan ramah, atau null kalau lanjut ke model/tool loop.
 */
export function friendlyReplyForAttachment({ file, pdf, sheet, image, hasSheetTool } = {}) {
  const generic = classifyAttachment(file);
  if (generic) {
    // Gambar CHAT yang valid -> null (lanjut ke model vision). Hanya
    // format tak didukung / terlalu besar yang dibalas ramah.
    if (generic.kind === "image") return validateChatImage(file);
    if (generic.kind === "spreadsheet" && !hasSheetTool) return SHEET_NO_TOOL_MSG;
    return null;
  }
  if (image && image.data) return validateChatImage(image);
  if (sheet && sheet.data && !hasSheetTool) return SHEET_NO_TOOL_MSG;
  // PDF, Word/teks, gambar valid, dan lainnya: lanjut ke model / tool loop.
  return null;
}

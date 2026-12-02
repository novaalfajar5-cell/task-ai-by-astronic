/**
 * Helper bersama untuk tool pembuat file asli (.xlsx / .docx / .pptx).
 *
 * File yang dihasilkan SELALU disimpan ke Google Drive pengguna lewat
 * driveUpload (lib/connectors/drive.js) — tidak ada file yang dikirim
 * mentah ke model atau disimpan di server. Tool mengembalikan nama file
 * + link Drive + kalimat human yang natural.
 *
 * Batas (sama untuk ketiga jenis file): nama wajib, ukuran maks 5 MB.
 */

import { driveUpload } from "../connectors/drive.js";

export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB — sama dengan batas driveUpload

/**
 * Normalisasi nama file: wajib diisi, tanpa karakter path, ekstensi
 * dipastikan ada. Mengembalikan nama bersih.
 */
export function normalizeFileName(name, ext) {
  const raw = String(name || "").trim();
  if (!raw) throw new Error("nama file tidak boleh kosong");
  if (raw.includes("/") || raw.includes("\\")) {
    throw new Error("nama file tidak boleh mengandung karakter path (/ atau \\)");
  }
  if (raw.length > 200) throw new Error("nama file terlalu panjang (maksimal 200 karakter)");
  const want = String(ext || "").toLowerCase();
  if (want && !raw.toLowerCase().endsWith(want)) return raw + want;
  return raw;
}

/** Tolak buffer yang melebihi batas ukuran file. */
export function checkFileSize(buffer, fileName) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    throw new Error(`file "${fileName}" tidak valid (bukan data biner)`);
  }
  if (buffer.length > MAX_FILE_BYTES) {
    throw new Error(`file "${fileName}" terlalu besar (maksimal 5 MB)`);
  }
  return buffer;
}

/**
 * Simpan buffer file ke Google Drive pengguna.
 * @returns {Promise<{ driveFileId: string, webViewLink: string }>}
 */
export async function saveFileToDrive({ buffer, fileName, mimeType, context = {} }) {
  const saved = await driveUpload(
    { name: fileName, mimeType, contentBase64: buffer.toString("base64") },
    context
  );
  return {
    driveFileId: String((saved && saved.id) || ""),
    webViewLink: String((saved && saved.webViewLink) || ""),
  };
}

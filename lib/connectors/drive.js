// Task AI — Konektor Google Drive (cari, baca, simpan file).
// Dibangun 26 Nov 2026. Auth: OAuth akun Google pengguna sendiri
// (token dikirim client per request; tidak disimpan di server).
// Scope: drive.file — HANYA file yang dibuat Task AI atau dibuka pengguna
// lewat Task AI. Ini batasan scope yang disetujui (paling hemat); file
// Drive lain yang belum pernah dibuka lewat Task AI tidak terlihat.
// Kalau FAJAR mau pencarian Drive penuh, scope harus naik ke
// drive.readonly (butuh verifikasi Google) — bukan keputusan v1 ini.
//
// Tool yang diekspos ke Skill Engine (skill "connectors"):
//   drive.list   — cari/daftar file
//   drive.read   — baca isi file (teks / Google Dokumen / Spreadsheet)
//   drive.upload — simpan file baru ke Drive
// Setiap tool mengembalikan data + kalimat `human` yang natural.

import { googleFetch, googleContext } from "./google.js";

const MAX_LIST = 10;
const MAX_READ_BYTES = 200 * 1024; // 200 KB
const MAX_READ_CHARS = 12000;

const TEXT_MIME = /^(text\/|application\/json|application\/xml)/i;

// Tanggal jadi "27 Nov 2026, 03:15" (WIB) — dipakai di ringkasan human
// supaya model bisa melihat mana yang paling baru. Tanpa tanggal, model
// tidak bisa membedakan file bersubjek mirip dan bisa membaca yang lama.
const MONTHS_ID = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
function fmtDate(raw) {
  const d = new Date(String(raw || ""));
  if (isNaN(d.getTime())) return String(raw || "");
  const wib = new Date(d.getTime() + 7 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(wib.getUTCDate())} ${MONTHS_ID[wib.getUTCMonth()]} ${wib.getUTCFullYear()}, ${p(wib.getUTCHours())}:${p(wib.getUTCMinutes())}`;
}
function timeOf(raw) {
  const t = new Date(String(raw || "")).getTime();
  return isNaN(t) ? 0 : t;
}

function humanList(files, query) {
  if (!files.length) {
    return query
      ? `Aku udah cari "${query}" di Drive kamu, tapi nggak ketemu file yang cocok. Ingat ya, aku cuma bisa lihat file yang dibuat Task AI atau yang pernah kamu buka lewat Task AI.`
      : "Drive kamu belum ada file yang bisa aku lihat — file yang dibuat Task AI atau yang pernah kamu buka lewat Task AI bakal muncul di sini.";
  }
  const lines = files.map((f, i) => `${i + 1}. ${f.name} (${f.mimeType === "application/vnd.google-apps.folder" ? "folder" : f.mimeType}) — diubah ${fmtDate(f.modifiedTime)}`);
  return `Aku nemu ${files.length} file di Drive kamu (paling baru dulu, nomor 1 = terbaru):\n${lines.join("\n")}`;
}

/** Cari/daftar file. args: { query?, maxResults? } */
export async function driveList(args, context = {}) {
  const q = String((args && args.query) || "").trim();
  const maxResults = Math.min(Math.max(Number((args && args.maxResults) || 10), 1), MAX_LIST);
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const params = new URLSearchParams({
    pageSize: String(maxResults),
    orderBy: "modifiedTime desc",
    fields: "files(id,name,mimeType,size,modifiedTime,webViewLink)",
  });
  if (q) params.set("q", `name contains '${q.replace(/'/g, "\\'")}' and trashed = false`);
  else params.set("q", "trashed = false");
  const { data } = await googleFetch({
    tokenStore,
    path: `/drive/v3/files?${params.toString()}`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const files = ((data && data.files) || []).map((f) => ({
    id: String(f.id || ""),
    name: String(f.name || ""),
    mimeType: String(f.mimeType || ""),
    size: f.size ? Number(f.size) : null,
    modifiedTime: String(f.modifiedTime || ""),
    webViewLink: String(f.webViewLink || ""),
  }));
  // Urutkan paling baru dulu — jangan andalkan urutan API.
  files.sort((a, b) => timeOf(b.modifiedTime) - timeOf(a.modifiedTime));
  return { query: q, count: files.length, files, human: humanList(files, q) };
}

/** Baca isi file. args: { fileId } */
export async function driveRead(args, context = {}) {
  const fileId = String((args && args.fileId) || "").trim();
  if (!fileId) throw new Error("fileId tidak boleh kosong");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data: meta } = await googleFetch({
    tokenStore,
    path: `/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  if (!meta || !meta.id) throw new Error("File tidak ditemukan di Drive kamu.");
  const mime = String(meta.mimeType || "");
  const size = Number(meta.size || 0);
  let text = "";
  let note = "";
  if (mime === "application/vnd.google-apps.document") {
    const r = await googleFetch({
      tokenStore,
      path: `/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=text/plain`,
      clientId,
      clientSecret,
      fetchImpl,
      // T18: export mengembalikan TEKS — jangan JSON.parse (file yang
      // kebetulan valid JSON akan jadi "[object Object]").
      text: true,
    });
    text = String(r.data || "");
  } else if (mime === "application/vnd.google-apps.spreadsheet") {
    const r = await googleFetch({
      tokenStore,
      path: `/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=text/csv`,
      clientId,
      clientSecret,
      fetchImpl,
      text: true,
    });
    text = String(r.data || "");
  } else if (TEXT_MIME.test(mime) || /\.(txt|md|csv|json|xml|html?|css|js|ts|py)$/i.test(meta.name || "")) {
    if (size > MAX_READ_BYTES) {
      note = "File terlalu besar untuk dibaca utuh — aku baca awalnya saja.";
    }
    const r = await googleFetch({
      tokenStore,
      path: `/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
      // File besar: unduh 200 KB pertama saja (audit 30 Nov 2026, temuan
      // 2.6) — jangan unduh seluruh file lalu dipotong di memori.
      headers: size > MAX_READ_BYTES ? { Range: `bytes=0-${MAX_READ_BYTES - 1}` } : undefined,
      clientId,
      clientSecret,
      fetchImpl,
      text: true,
    });
    text = String(r.data || "");
  } else {
    note = "File ini bukan teks, jadi aku belum bisa membacakan isinya — aku tampilkan infonya saja.";
  }
  text = text.slice(0, MAX_READ_CHARS);
  const human = text
    ? `Ini isi file "${meta.name}":\n\n${text}${note ? `\n\n${note}` : ""}`
    : `File "${meta.name}" (${mime}) ${note || "tidak ada isi teks yang bisa aku baca."}`;
  return {
    id: String(meta.id),
    name: String(meta.name || ""),
    mimeType: mime,
    size,
    modifiedTime: String(meta.modifiedTime || ""),
    webViewLink: String(meta.webViewLink || ""),
    text,
    note,
    human,
  };
}

/** Simpan file baru ke Drive. args: { name, mimeType?, contentBase64 } */
export async function driveUpload(args, context = {}) {
  const name = String((args && args.name) || "").trim();
  const contentBase64 = String((args && args.contentBase64) || "");
  if (!name) throw new Error("nama file tidak boleh kosong");
  if (!contentBase64) throw new Error("isi file tidak boleh kosong");
  if (name.length > 200) throw new Error("nama file terlalu panjang");
  const mimeType = String((args && args.mimeType) || "text/plain").replace(/[\r\n]/g, "");
  if (!/^[a-z]+\/[a-z0-9.+-]+$/i.test(mimeType)) throw new Error("tipe file (mimeType) tidak valid");
  const buf = Buffer.from(contentBase64, "base64");
  if (buf.length > 5 * 1024 * 1024) throw new Error("file terlalu besar (maks 5 MB)");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const boundary = "taskai-boundary-" + Date.now().toString(36);
  const metaPart = JSON.stringify({ name, mimeType });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=utf-8\r\n\r\n${metaPart}\r\n` +
    `--${boundary}\r\nContent-Type: ${mimeType}\r\nContent-Transfer-Encoding: base64\r\n\r\n${contentBase64}\r\n` +
    `--${boundary}--`;
  const { data } = await googleFetch({
    tokenStore,
    path: "/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink",
    method: "POST",
    body,
    contentType: `multipart/related; boundary=${boundary}`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const human = `Udah aku simpen "${name}" ke Drive kamu ya.`;
  return {
    id: String((data && data.id) || ""),
    name: String((data && data.name) || name),
    mimeType: String((data && data.mimeType) || mimeType),
    webViewLink: String((data && data.webViewLink) || ""),
    human,
  };
}

export const DRIVE_TOOL_IMPLS = {
  "drive.list": driveList,
  "drive.read": driveRead,
  "drive.upload": driveUpload,
};

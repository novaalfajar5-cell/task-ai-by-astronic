// Task AI — Konektor Gmail (baca, cari, kirim email).
// Dibangun 26 Nov 2026. Auth: OAuth akun Google pengguna sendiri
// (token dikirim client per request; tidak disimpan di server).
// Scope: gmail.modify (baca + kirim + ubah label).
//
// Tool yang diekspos ke Skill Engine (lihat skill "email"):
//   gmail.search — cari email di kotak masuk
//   gmail.latest — ambil email TERBARU (tanpa kata kunci; pengirim saja)
//   gmail.read   — baca satu email sampai tuntas
//   gmail.send   — kirim email baru (atau balas: isi threadId)
// Setiap tool mengembalikan data + kalimat `human`: konfirmasi berbahasa
// Indonesia yang natural, dipakai model saat menjawab pengguna.
// TIDAK ADA kunci di file ini — Client ID/Secret dibaca dari env.

import { createRequire } from "node:module";
import { googleFetch, googleContext } from "./google.js";
import { wibDateKey } from "../system-prompt.js";
import { extractPdfText } from "../skill-engine/pdf-tool.js";
import { analyzeSpreadsheet } from "../skill-engine/spreadsheet-tool.js";
import { classifyAttachment } from "../file-routing.js";

const MAX_RESULTS = 10;
const MAX_BODY_CHARS = 8000;
const MAX_ATTACHMENT_BYTES = 2_500_000; // 2,5 MB — sama dengan batas lampiran file
const MAX_ATTACHMENT_CHARS = 12000;

let cachedMammoth = null;
function defaultMammoth() {
  if (!cachedMammoth) {
    const require = createRequire(import.meta.url);
    cachedMammoth = require("mammoth");
  }
  return cachedMammoth;
}

function b64urlEncode(str) {
  return Buffer.from(str, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function b64urlDecode(str) {
  const s = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
  try {
    return Buffer.from(s, "base64").toString("utf8");
  } catch (_) {
    return "";
  }
}

function headerOf(headers, name) {
  const h = (headers || []).find(
    (x) => String(x.name || "").toLowerCase() === name.toLowerCase()
  );
  return h ? String(h.value || "") : "";
}

function pickTextPart(part) {
  if (!part) return "";
  if (part.mimeType === "text/plain" && part.body && part.body.data) {
    return b64urlDecode(part.body.data);
  }
  const kids = part.parts || [];
  for (const k of kids) {
    const t = pickTextPart(k);
    if (t) return t;
  }
  return "";
}

function cleanBody(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim()
    .slice(0, MAX_BODY_CHARS);
}

function summarizeMessage(full) {
  const headers = (full && full.payload && full.payload.headers) || [];
  return {
    id: String(full.id || ""),
    threadId: String(full.threadId || ""),
    subject: headerOf(headers, "Subject") || "(tanpa subjek)",
    from: headerOf(headers, "From") || "",
    to: headerOf(headers, "To") || "",
    date: headerOf(headers, "Date") || "",
    snippet: String(full.snippet || ""),
    body: cleanBody(pickTextPart(full.payload)),
    attachments: collectAttachments(full.payload),
  };
}

/** Kumpulkan lampiran dari semua bagian MIME email (rekursif). */
function collectAttachments(part, out = []) {
  if (!part) return out;
  const filename = String((part && part.filename) || "");
  if (filename && part.body && part.body.attachmentId) {
    out.push({
      attachmentId: String(part.body.attachmentId),
      filename,
      mimeType: String(part.mimeType || ""),
      size: part.body.size ? Number(part.body.size) : null,
    });
  }
  for (const k of part.parts || []) collectAttachments(k, out);
  return out;
}

function fmtSize(bytes) {
  const n = Number(bytes || 0);
  if (!n) return "";
  if (n >= 1_000_000) return `(${(n / 1_000_000).toFixed(1).replace(".", ",")} MB)`;
  return `(${Math.max(1, Math.round(n / 1000))} KB)`;
}

function senderName(from) {
  const m = String(from || "").match(/^"?([^"<]+)"?\s*</);
  if (m) return m[1].trim();
  return String(from || "").split("@")[0] || "penerima";
}

// Tanggal jadi "27 Nov 2026, 03:15" (WIB) — dipakai di ringkasan human
// supaya model bisa melihat mana yang paling baru. Tanpa tanggal, model
// tidak bisa membedakan email bersubjek mirip dan bisa membaca yang lama.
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

/** Cari email. args: { query, maxResults? } */
export async function gmailSearch(args, context = {}) {
  const q = String((args && args.query) || "").trim();
  if (!q) throw new Error("kata kunci pencarian email tidak boleh kosong");
  const maxResults = Math.min(Math.max(Number((args && args.maxResults) || 5), 1), MAX_RESULTS);
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: `/gmail/v1/users/me/messages?q=${encodeURIComponent(q)}&maxResults=${maxResults}`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const items = (data && data.messages) || [];
  const found = [];
  let failedReads = 0;
  for (const m of items.slice(0, maxResults)) {
    let full;
    try {
      ({ data: full } = await googleFetch({
        tokenStore,
        path: `/gmail/v1/users/me/messages/${encodeURIComponent(m.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        clientId,
        clientSecret,
        fetchImpl,
      }));
    } catch (e) {
      // Satu email gagal dibaca (mis. Google 500 sesaat) jangan
      // menggagalkan seluruh daftar (bug 1 Des 2026: gmail_latest
      // error total padahal Calendar dengan token yang sama jalan).
      failedReads++;
      continue;
    }
    const s = summarizeMessage(full);
    found.push({ id: s.id, subject: s.subject, from: s.from, date: s.date, snippet: s.snippet });
  }
  if (found.length === 0 && items.length > 0) {
    throw new Error("Gagal membaca detail email dari Gmail — coba lagi sebentar lagi.");
  }
  // Urutkan paling baru dulu — jangan andalkan urutan API. Tanpa ini,
  // "email terbaru" bisa jatuh ke email lama bila API mengembalikan
  // urutan yang berbeda.
  found.sort((a, b) => timeOf(b.date) - timeOf(a.date));
  let human =
    found.length === 0
      ? `Aku udah cari email tentang "${q}", tapi nggak ketemu yang cocok di kotak masukmu.`
      : `Aku nemu ${found.length} email tentang "${q}" (paling baru dulu, nomor 1 = terbaru):\n` +
        found.map((f, i) => `${i + 1}. "${f.subject}" — dari ${f.from} (${fmtDate(f.date)})`).join("\n");
  if (failedReads > 0) human += `\n(${failedReads} email tidak bisa dibaca saat ini.)`;
  return { query: q, count: found.length, results: found, human };
}

/** Ambil email TERBARU dari kotak masuk, tanpa kata kunci.
 * args: { from?, maxResults? }
 *
 * BUG 27 Nov 2026: gmail.search mewajibkan kata kunci dan Gmail memakai
 * semantik AND antar kata — email kode verifikasi (subjek soal verifikasi,
 * tanpa kata "deployment") tidak pernah ketemu bila model menebak kata
 * kunci "deployment", lalu model menyajikan email 26 Nov sebagai yang
 * terbaru. Tool ini memperbaiki jalur pencarian: TANPA `from`, daftar
 * diambil TANPA parameter q sama sekali (daftar inbox paling baru dulu);
 * DENGAN `from`, hanya satu kondisi q=from:<pengirim>, tanpa kata lain.
 * Jadi email yang baru masuk tidak bisa hilang karena kata kunci salah.
 *
 * `human` selalu menyebut tanggal WIB hasil terbaru — dan bila hasil
 * terbaru BUKAN dari hari ini (WIB, dihitung di server), dikatakan
 * dengan jujur, supaya email lama tidak pernah disajikan sebagai yang
 * terbaru tanpa peringatan. Waktu "hari ini" boleh disuntik lewat
 * context.now (Date/ms) untuk tes; kalau tidak ada, pakai jam server.
 */
export async function gmailLatest(args, context = {}) {
  const from = String((args && args.from) || "").trim();
  const maxResults = Math.min(Math.max(Number((args && args.maxResults) || 5), 1), MAX_RESULTS);
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  // Satu kondisi saja, atau tanpa q sama sekali — jangan pernah menambah
  // kata kunci lain di sini.
  const q = from ? `from:${from}` : "";
  const listPath = q
    ? `/gmail/v1/users/me/messages?q=${encodeURIComponent(q)}&maxResults=${maxResults}`
    : `/gmail/v1/users/me/messages?maxResults=${maxResults}`;
  const { data } = await googleFetch({
    tokenStore,
    path: listPath,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const items = (data && data.messages) || [];
  const found = [];
  let failedReads = 0;
  for (const m of items.slice(0, maxResults)) {
    let full;
    try {
      ({ data: full } = await googleFetch({
        tokenStore,
        path: `/gmail/v1/users/me/messages/${encodeURIComponent(m.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
        clientId,
        clientSecret,
        fetchImpl,
      }));
    } catch (e) {
      // Satu email gagal dibaca jangan menggagalkan seluruh daftar
      // (bug 1 Des 2026: gmail_latest error total padahal Calendar
      // dengan token yang sama jalan).
      failedReads++;
      continue;
    }
    const s = summarizeMessage(full);
    found.push({ id: s.id, subject: s.subject, from: s.from, date: s.date, snippet: s.snippet });
  }
  if (found.length === 0 && items.length > 0) {
    throw new Error("Gagal membaca detail email dari Gmail — coba lagi sebentar lagi.");
  }
  // Urutkan paling baru dulu — jangan andalkan urutan API.
  found.sort((a, b) => timeOf(b.date) - timeOf(a.date));
  const now = context && context.now != null ? new Date(context.now) : new Date();
  const todayKey = wibDateKey(now);
  let human;
  if (found.length === 0) {
    human = from
      ? `Aku udah cek email terbaru dari ${from}, tapi tidak ada yang ketemu di kotak masukmu.`
      : `Aku udah cek email terbaru di kotak masukmu, tapi tidak ada yang ketemu.`;
  } else {
    human =
      (from
        ? `Ini ${found.length} email terbaru dari ${from} (paling baru dulu, nomor 1 = terbaru):\n`
        : `Ini ${found.length} email terbaru di kotak masukmu (paling baru dulu, nomor 1 = terbaru):\n`) +
      found.map((f, i) => `${i + 1}. "${f.subject}" — dari ${f.from} (${fmtDate(f.date)})`).join("\n");
    const newestKey = wibDateKey(new Date(found[0].date));
    if (newestKey !== todayKey) {
      human += from
        ? `\n\nEmail terbaru dari ${from} yang ketemu adalah tanggal ${fmtDate(found[0].date)} — tidak ada email dari ${from} hari ini yang ketemu di pencarian ini.`
        : `\n\nEmail terbaru yang ketemu adalah tanggal ${fmtDate(found[0].date)} — tidak ada email hari ini yang ketemu di pencarian ini.`;
    }
  }
  if (failedReads > 0) human += `\n(${failedReads} email tidak bisa dibaca saat ini.)`;
  return { from, query: q, count: found.length, results: found, human };
}

/** Baca satu email sampai tuntas. args: { messageId } */
export async function gmailRead(args, context = {}) {
  const id = String((args && args.messageId) || "").trim();
  if (!id) throw new Error("messageId email tidak boleh kosong");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: `/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  if (!data || !data.id) throw new Error("Email tidak ditemukan.");
  const msg = summarizeMessage(data);
  const attachNote =
    msg.attachments.length === 0
      ? ""
      : `\n\nEmail ini ada ${msg.attachments.length} lampiran: ` +
        msg.attachments.map((a) => `${a.filename} ${fmtSize(a.size)}`).join(", ") +
        " — bilang saja lampiran mana yang mau dibaca.";
  const human = `Ini isi email "${msg.subject}" dari ${msg.from}:\n\n${msg.body || "(tidak ada isi teks)"}${attachNote}`;
  return { ...msg, human };
}

/** Ringkas hasil analisis spreadsheet jadi teks rapih untuk jawaban model. */
function formatSheetSummary(result) {
  const lines = [`Spreadsheet "${result.fileName}": ${result.sheetCount} sheet, ${result.totalRows} baris data.`];
  for (const s of result.sheets || []) {
    const cols = (s.columns || []).slice(0, 10).map((c) => {
      if (c.type === "angka") return `${c.name} (angka, total ${c.sum}, rata-rata ${c.avg})`;
      const top = (c.topValues || []).slice(0, 3).map((v) => v.value).join(", ");
      return top ? `${c.name} (teks, contoh: ${top})` : `${c.name} (teks)`;
    });
    lines.push(`Sheet "${s.name}": ${s.rows} baris, ${s.cols} kolom — ${cols.join("; ")}.`);
  }
  return lines.join("\n");
}

/** Baca isi satu lampiran dokumen dari sebuah email. args: { messageId, attachmentId, filename?, mimeType? } */
export async function gmailReadAttachment(args, context = {}) {
  const messageId = String((args && args.messageId) || "").trim();
  const attachmentId = String((args && args.attachmentId) || "").trim();
  if (!messageId) throw new Error("messageId email tidak boleh kosong");
  if (!attachmentId) throw new Error("attachmentId lampiran tidak boleh kosong");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: `/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}/attachments/${encodeURIComponent(attachmentId)}`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  if (!data || !data.data) throw new Error("Lampiran tidak ditemukan.");
  const buffer = Buffer.from(String(data.data), "base64url");
  if (buffer.length > MAX_ATTACHMENT_BYTES) {
    throw new Error("Lampiran terlalu besar untuk dibaca (maksimal 2,5 MB).");
  }
  // Nama/jenis lampiran: dari argumen bila ada, kalau tidak cari di pesan.
  let filename = String((args && args.filename) || "").trim();
  let mimeType = String((args && args.mimeType) || "").trim();
  if (!filename) {
    const { data: full } = await googleFetch({
      tokenStore,
      path: `/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}?format=full`,
      clientId,
      clientSecret,
      fetchImpl,
    });
    const found = (summarizeMessage(full).attachments || []).find((a) => a.attachmentId === attachmentId);
    if (found) {
      filename = found.filename;
      mimeType = found.mimeType;
    }
  }
  filename = filename || "lampiran";
  const kind = classifyAttachment({ name: filename, type: mimeType, data: "x" });
  let text = "";
  let kindLabel = "";
  if (!kind || kind.kind === "pdf") {
    const r = await extractPdfText(buffer, { maxChars: MAX_ATTACHMENT_CHARS });
    text = r.text;
    kindLabel = "PDF";
  } else if (kind.kind === "spreadsheet") {
    const r = await analyzeSpreadsheet(buffer, { fileName: filename });
    text = formatSheetSummary(r);
    kindLabel = "spreadsheet";
  } else if (kind.kind === "docx") {
    const mammoth = defaultMammoth();
    let result;
    try {
      result = await mammoth.extractRawText({ buffer });
    } catch (_) {
      throw new Error("Dokumen Word tidak bisa dibaca (file rusak atau format tidak dikenal).");
    }
    text = String((result && result.value) || "").trim().slice(0, MAX_ATTACHMENT_CHARS);
    kindLabel = "Word";
  } else if (kind.kind === "text") {
    text = buffer.toString("utf8").slice(0, MAX_ATTACHMENT_CHARS);
    kindLabel = "teks";
  } else if (kind.kind === "image") {
    throw new Error(`Lampiran "${filename}" adalah gambar — aku belum bisa membaca gambar. Minta pengirim mengirimkannya sebagai PDF atau teks ya.`);
  } else {
    throw new Error(`Lampiran "${filename}" belum bisa dibaca — jenis file ini belum didukung (baru PDF, Word, spreadsheet, dan teks).`);
  }
  const truncated = text.length >= MAX_ATTACHMENT_CHARS;
  const human = `Ini isi lampiran "${filename}" (${kindLabel}):\n\n${text || "(tidak ada teks yang bisa dibaca)"}${truncated ? "\n\n(Dokumen dipotong — hanya 12.000 karakter pertama yang ditampilkan.)" : ""}`;
  return { messageId, attachmentId, filename, mimeType, kind: kindLabel, size: buffer.length, text, truncated, human };
}

// Encode subjek berkarakter non-ASCII sebagai encoded-word RFC 2047
// (`=?UTF-8?B?<base64>?=`). Header RFC 5322 wajib ASCII — subjek
// "Rapat penting — jadwal besok 📅" tidak boleh terkirim sebagai byte
// UTF-8 mentah. Subjek ASCII murni dibiarkan apa adanya. Tiap
// encoded-word dibatasi 45 byte UTF-8 (→ 60 karakter base64, total
// kata ≤72 karakter, di bawah batas 75 RFC 2047); pemotongan dilakukan
// per karakter supaya tidak membelah karakter UTF-8 di tengah.
function encodeSubjectHeaderValue(subject) {
  if (!/[^\x00-\x7F]/.test(subject)) return subject;
  const words = [];
  let chunk = "";
  let chunkBytes = 0;
  for (const ch of subject) {
    const n = Buffer.byteLength(ch, "utf8");
    if (chunkBytes + n > 45 && chunk) {
      words.push(`=?UTF-8?B?${Buffer.from(chunk, "utf8").toString("base64")}?=`);
      chunk = "";
      chunkBytes = 0;
    }
    chunk += ch;
    chunkBytes += n;
  }
  if (chunk) words.push(`=?UTF-8?B?${Buffer.from(chunk, "utf8").toString("base64")}?=`);
  return words.join(" ");
}

// Lipat satu header ke baris-baris pendek (RFC 5322: batas keras 998
// oktet, batas lunak 78). value sudah bersih dari CR/LF/NUL.
// Lipatan diutamakan di spasi; satu kata yang tidak muat dalam 78
// dibiarkan melewati 78 selama masih di bawah 998 (encoded-word RFC
// 2047 TIDAK BOLEH dipotong di tengah); hanya kata raksasa tanpa spasi
// yang dipotong keras di 998.
function foldHeader(name, value) {
  const SOFT = 78;
  const HARD = 998;
  const lines = [];
  let rest = `${name}: ${value}`;
  let first = true;
  while (rest.length > SOFT) {
    const minCut = first ? name.length + 2 : 1;
    let cut = rest.lastIndexOf(" ", SOFT);
    if (cut < minCut) {
      const nextSpace = rest.indexOf(" ", SOFT);
      if (nextSpace !== -1 && nextSpace < HARD) cut = nextSpace;
      else if (rest.length <= HARD) break;
      else cut = HARD;
    }
    lines.push(rest.slice(0, cut));
    rest = " " + rest.slice(cut).trimStart();
    first = false;
  }
  lines.push(rest);
  return lines.join("\r\n");
}

// Encode body sebagai quoted-printable (RFC 2045). Dipilih dibanding
// membungkus (wrap) baris mentah: wrap akan memotong URL panjang dan
// MENGUBAH isi pesan, sedangkan soft break QP ("=\r\n") dihapus saat
// decode — isi yang diterima persis sama dengan yang diketik.
// Baris hasil encode ≤76 oktet (di bawah batas 998 RFC 5322).
// `=` → `=3D`, byte non-ASCII → `=XX`, spasi/tab di akhir baris → `=20`/`=09`.
function encodeQuotedPrintable(text) {
  const safe = text.replace(/[ \t]+(?=\r\n)/g, (m) =>
    [...m].map((c) => (c === " " ? "=20" : "=09")).join("")
  );
  const bytes = Buffer.from(safe, "utf8");
  let out = "";
  let col = 0;
  const push = (s) => {
    if (col + s.length > 75) {
      out += "=\r\n";
      col = 0;
    }
    out += s;
    col += s.length;
  };
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b === 0x0d && bytes[i + 1] === 0x0a) {
      out += "\r\n";
      col = 0;
      i++;
    } else if (b === 0x3d) push("=3D");
    else if ((b >= 33 && b <= 60) || (b >= 62 && b <= 126) || b === 0x09 || b === 0x20) push(String.fromCharCode(b));
    else push("=" + b.toString(16).toUpperCase().padStart(2, "0"));
  }
  return out;
}

/** Kirim email baru (atau balas bila threadId diisi). args: { to, subject, body, threadId? } */
export async function gmailSend(args, context = {}) {
  // Sanitasi header (audit 30 Nov 2026, temuan 2.2 + perbaikan 1 Des 2026):
  // CR/LF di `to` / `subject` bisa menyisipkan header palsu (mis. Bcc).
  // `to` diambil baris pertamanya saja; `subject` jadi satu baris.
  // Karakter kontrol lain (NUL, TAB, DEL, dsb.) di-strip; `to` divalidasi
  // dengan regex berjangkar penuh supaya "budi@example.com\tBcc: ..."
  // (setelah TAB di-strip masih mengandung spasi) DITOLAK.
  // Skema tool sudah menolak baris baru (pattern), ini lapisan kedua.
  const to = String((args && args.to) || "").trim().split(/[\r\n]/)[0].trim().replace(/[\x00-\x1F\x7F]/g, "");
  const subject = String((args && args.subject) || "").trim().replace(/[\r\n]+/g, " ").replace(/[\x00-\x1F\x7F]/g, "");
  // RFC 5322 mewajibkan CRLF — body dengan \n telanjang (atau \r
  // telanjang) dinormalisasi dulu sebelum dirangkai.
  const body = String((args && args.body) || "").trim().replace(/\r\n|\n|\r/g, "\r\n");
  if (!to) throw new Error("alamat email tujuan tidak boleh kosong");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new Error("alamat email tujuan tidak valid");
  if (!subject) throw new Error("subjek email tidak boleh kosong");
  if (!body) throw new Error("isi email tidak boleh kosong");
  if (body.length > 20000) throw new Error("isi email terlalu panjang (maks 20.000 karakter)");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  // Header MIME lengkap (bug 1 Des 2026: email masuk folder spam).
  // Pesan mentah sebelumnya hanya punya To/Subject/Content-Type — tanpa
  // MIME-Version, Date, dan Content-Transfer-Encoding. Filter spam Gmail
  // menilai pesan API dengan header seadanya sebagai pesan mesin yang
  // mencurigakan. Header di bawah ini standar RFC 5322/MIME; From dan
  // Message-ID tetap diisi Gmail dari akun yang terotentikasi.
  // Perbaikan 1 Des 2026 (lanjutan): header wajib ASCII — subjek
  // non-ASCII di-encode RFC 2047, subjek panjang dilipat (foldHeader);
  // body di-encode quoted-printable supaya baris ≤76 oktet tanpa
  // mengubah isi (soft break dihapus saat decode). `subject` asli
  // tetap dipakai untuk pesan `human` + nilai kembali (terbaca manusia).
  const raw = [
    foldHeader("To", to),
    foldHeader("Subject", encodeSubjectHeaderValue(subject)),
    "MIME-Version: 1.0",
    `Date: ${new Date().toUTCString()}`,
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: quoted-printable",
    "",
    encodeQuotedPrintable(body),
  ].join("\r\n");
  const payload = { raw: b64urlEncode(raw) };
  if (args.threadId) payload.threadId = String(args.threadId);
  const { data } = await googleFetch({
    tokenStore,
    path: "/gmail/v1/users/me/messages/send",
    method: "POST",
    body: payload,
    clientId,
    clientSecret,
    fetchImpl,
  });
  const name = senderName(to);
  const human = `Udah aku kirim emailnya ke ${name} (${to}) ya — subjeknya "${subject}".`;
  return { id: String((data && data.id) || ""), threadId: String((data && data.threadId) || payload.threadId || ""), to, subject, human };
}

export const GMAIL_TOOL_IMPLS = {
  "gmail.search": gmailSearch,
  "gmail.latest": gmailLatest,
  "gmail.read": gmailRead,
  "gmail.readAttachment": gmailReadAttachment,
  "gmail.send": gmailSend,
};

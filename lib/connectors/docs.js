// Task AI — Konektor Google Dokumen (baca, buat, tambah teks).
// Dibangun 26 Nov 2026. Auth: OAuth akun Google pengguna sendiri
// (token dikirim client per request; tidak disimpan di server).
// Scope: documents (baca + tulis dokumen pengguna).
//
// Tool yang diekspos ke Skill Engine (skill "connectors"):
//   docs.read   — baca isi dokumen sampai tuntas
//   docs.create — buat dokumen baru (dengan isi awal bila ada)
//   docs.append — tambah teks di akhir dokumen
// Setiap tool mengembalikan data + kalimat `human` yang natural.

import { googleFetch, googleContext } from "./google.js";

const MAX_DOC_CHARS = 12000;

function extractText(doc) {
  const out = [];
  const body = (doc && doc.body && doc.body.content) || [];
  for (const el of body) {
    const paras = el.paragraph ? [el.paragraph] : [];
    if (el.table) {
      for (const row of el.table.tableRows || []) {
        for (const cell of row.tableCells || []) {
          for (const c of cell.content || []) {
            if (c.paragraph) paras.push(c.paragraph);
          }
        }
      }
    }
    for (const p of paras) {
      let line = "";
      for (const e of p.elements || []) {
        if (e.textRun && typeof e.textRun.content === "string") line += e.textRun.content;
      }
      if (line.trim()) out.push(line.replace(/\n$/, ""));
    }
  }
  return out.join("\n");
}

/** Baca isi dokumen. args: { documentId } */
export async function docsRead(args, context = {}) {
  const documentId = String((args && args.documentId) || "").trim();
  if (!documentId) throw new Error("documentId tidak boleh kosong");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: `/v1/documents/${encodeURIComponent(documentId)}`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  if (!data || !data.documentId) throw new Error("Dokumen tidak ditemukan.");
  const text = extractText(data).slice(0, MAX_DOC_CHARS);
  const title = String((data && data.title) || "Dokumen tanpa judul");
  const human = text
    ? `Ini isi dokumen "${title}":\n\n${text}`
    : `Dokumen "${title}" masih kosong — belum ada isinya.`;
  return { documentId: String(data.documentId), title, text, human };
}

/** Buat dokumen baru. args: { title, text? } */
export async function docsCreate(args, context = {}) {
  const title = String((args && args.title) || "").trim();
  const text = String((args && args.text) || "");
  if (!title) throw new Error("judul dokumen tidak boleh kosong");
  if (title.length > 200) throw new Error("judul dokumen terlalu panjang");
  if (text.length > 20000) throw new Error("isi dokumen terlalu panjang (maks 20.000 karakter)");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data } = await googleFetch({
    tokenStore,
    path: "/v1/documents",
    method: "POST",
    body: { title },
    clientId,
    clientSecret,
    fetchImpl,
  });
  const documentId = String((data && data.documentId) || "");
  if (!documentId) throw new Error("Gagal membuat dokumen.");
  let appendFailed = false;
  if (text) {
    // Sukses parsial (audit 30 Nov 2026, temuan 2.4): dokumen SUDAH
    // dibuat — kalau isinya gagal masuk, laporkan jujur + sertakan ID-nya,
    // jangan klaim gagal total (nanti duplikat).
    try {
      await docsAppend({ documentId, text }, context);
    } catch (_) {
      appendFailed = true;
    }
  }
  const human = appendFailed
    ? `Dokumen "${title}" sudah dibuat, tapi isinya belum masuk — coba tambahkan lagi (ID: ${documentId}).`
    : text
      ? `Udah aku buatin dokumen "${title}" ya, isinya sudah aku tulis.`
      : `Udah aku buatin dokumen "${title}" ya — tinggal diisi.`;
  return { documentId, title, human, ...(appendFailed ? { partial: true } : {}) };
}

/** Tambah teks di akhir dokumen. args: { documentId, text } */
export async function docsAppend(args, context = {}) {
  const documentId = String((args && args.documentId) || "").trim();
  const text = String((args && args.text) || "");
  if (!documentId) throw new Error("documentId tidak boleh kosong");
  if (!text.trim()) throw new Error("teks tidak boleh kosong");
  if (text.length > 20000) throw new Error("teks terlalu panjang (maks 20.000 karakter)");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  // Ambil panjang dokumen dulu (endIndex) supaya teks masuk di akhir.
  const { data: doc } = await googleFetch({
    tokenStore,
    path: `/v1/documents/${encodeURIComponent(documentId)}?fields=body.content(endIndex)`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  let endIndex = 1;
  const content = (doc && doc.body && doc.body.content) || [];
  for (const el of content) {
    if (el.endIndex) endIndex = Math.max(endIndex, el.endIndex - 1);
  }
  await googleFetch({
    tokenStore,
    path: `/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    method: "POST",
    body: {
      requests: [{ insertText: { location: { index: endIndex }, text } }],
    },
    clientId,
    clientSecret,
    fetchImpl,
  });
  const human = "Udah aku tambahin teksnya ke dokumen ya.";
  return { documentId, appendedChars: text.length, human };
}

export const DOCS_TOOL_IMPLS = {
  "docs.read": docsRead,
  "docs.create": docsCreate,
  "docs.append": docsAppend,
};

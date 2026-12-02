/**
 * Implementasi tool writing.create_docx — membuat file Word (.docx) ASLI
 * di server, lalu menyimpannya ke Google Drive pengguna.
 *
 * Word dibuat dengan library `docx` (lazy load, pola yang sama dengan
 * pdf-parse/SheetJS) — tanpa API luar. File TIDAK PERNAH dikirim mentah
 * ke model; yang dikembalikan hanya nama file + link Drive.
 */

import { createRequire } from "node:module";
import { normalizeFileName, checkFileSize, saveFileToDrive, MAX_FILE_BYTES } from "./file-output.js";
import { googleFetch, googleContext } from "../connectors/google.js";

export const DOCX_MAX_PARAGRAPHS = 500;
export const DOCX_MAX_TEXT_CHARS = 5000;
export const DOCX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const DOCX_EDIT_MAX_APPEND = 50;

// === Edit .docx yang sudah ada (skill docx, khusus Arunika 5.2) ===
// File .docx adalah ZIP berisi word/document.xml. Edit dilakukan di
// level XML: teks yang diganti dicatat sebagai tracked change
// (<w:del> teks lama + <w:ins> teks baru, atas nama "Arunika"),
// paragraf baru ditambahkan di akhir dokumen. Hasilnya SELALU file
// baru (" (diedit).docx") — file asli tidak pernah ditimpa.
//
// Batasan yang jujur: hanya paragraf yang berisi teks yang diganti
// yang dibangun ulang (dari properti run pertamanya); elemen lain di
// dalam paragraf itu (hyperlink, bookmark, tracked change lama) bisa
// hilang — paragraf lain tidak disentuh. Pencarian find bersifat
// persis (case-sensitive) dan hanya dalam satu paragraf.

let cachedJsZip = null;
function defaultJsZip() {
  if (!cachedJsZip) {
    const require = createRequire(import.meta.url);
    cachedJsZip = require("jszip");
  }
  return cachedJsZip;
}

function escapeXml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function unescapeXml(s) {
  return String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

const RUN_RE = /<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/g;
const T_RE = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
const RPR_RE = /<w:rPr>[\s\S]*?<\/w:rPr>/;
const PARA_RE = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;

/** Ambil teks + properti run dari satu blok <w:r>...</w:r>. */
function parseRun(runXml) {
  let text = "";
  T_RE.lastIndex = 0;
  let m;
  while ((m = T_RE.exec(runXml)) !== null) text += unescapeXml(m[1] || "");
  const rpr = (runXml.match(RPR_RE) || [])[0] || "";
  return { xml: runXml, rPr: rpr, text };
}

/** Ganti isi <w:t> pertama di sebuah run dengan teks baru. */
function runWithText(runXml, newText) {
  T_RE.lastIndex = 0;
  let replaced = false;
  const out = runXml.replace(T_RE, (whole) => {
    if (replaced) return "";
    replaced = true;
    return `<w:t xml:space="preserve">${escapeXml(newText)}</w:t>`;
  });
  return replaced ? out : runXml;
}

/**
 * Edit satu paragraf yang mengandung teks `find`: ganti kemunculan
 * PERTAMA dengan `replace`, tercatat sebagai tracked change.
 * @returns {string|null} XML paragraf baru, atau null bila find tidak ada di paragraf ini.
 */
function editParagraphXml(paraXml, find, replace, changeId) {
  RUN_RE.lastIndex = 0;
  const runs = [];
  let m;
  while ((m = RUN_RE.exec(paraXml)) !== null) runs.push(parseRun(m[0]));
  if (!runs.length) return null;
  const fullText = runs.map((r) => r.text).join("");
  const idx = fullText.indexOf(find);
  if (idx === -1) return null;
  const end = idx + find.length;
  // Posisi tiap run di teks gabungan paragraf.
  let pos = 0;
  const spans = runs.map((r) => {
    const s = { run: r, start: pos, end: pos + r.text.length };
    pos = s.end;
    return s;
  });
  const firstHit = spans.find((s) => s.end > idx && s.start < end);
  const rPr = (firstHit && firstHit.run.rPr) || "";
  const date = new Date().toISOString();
  const before = [];
  const after = [];
  let deletedText = "";
  for (const s of spans) {
    if (s.end <= idx) {
      before.push(s.run.xml);
    } else if (s.start >= end) {
      after.push(s.run.xml);
    } else {
      // Run yang terpotong oleh span penggantian.
      const cutBefore = s.run.text.slice(0, Math.max(0, idx - s.start));
      const cutInside = s.run.text.slice(Math.max(0, idx - s.start), Math.max(0, end - s.start));
      const cutAfter = s.run.text.slice(Math.max(0, end - s.start));
      if (cutBefore) before.push(runWithText(s.run.xml, cutBefore));
      if (cutInside) deletedText += cutInside;
      if (cutAfter) after.push(runWithText(s.run.xml, cutAfter));
    }
  }
  const headEnd = paraXml.indexOf(">", paraXml.indexOf("<w:p")) + 1;
  // Pertahankan <w:pPr> (properti paragraf) apa adanya; isi run dibangun ulang.
  const pPrMatch = paraXml.slice(headEnd).match(/^<w:pPr>[\s\S]*?<\/w:pPr>/);
  const head = paraXml.slice(0, headEnd) + (pPrMatch ? pPrMatch[0] : "");
  const parts = [...before];
  if (deletedText) {
    parts.push(
      `<w:del w:id="${changeId}" w:author="Arunika" w:date="${date}"><w:r>${rPr}<w:delText xml:space="preserve">${escapeXml(deletedText)}</w:delText></w:r></w:del>`
    );
  }
  if (replace !== "") {
    parts.push(
      `<w:ins w:id="${changeId + 1}" w:author="Arunika" w:date="${date}"><w:r>${rPr}<w:t xml:space="preserve">${escapeXml(replace)}</w:t></w:r></w:ins>`
    );
  }
  parts.push(...after);
  return `${head}${parts.join("")}</w:p>`;
}

function appendParagraphXml(p) {
  const text = escapeXml(String(p.text || ""));
  if (p.heading) {
    return `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
  }
  if (p.bold) {
    return `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
  }
  return `<w:p><w:r><w:t xml:space="preserve">${text}</w:t></w:r></w:p>`;
}

/**
 * Edit buffer .docx: ganti teks (tracked change) dan/atau tambah paragraf.
 * @param {Object} opts
 * @param {Buffer} opts.buffer - isi file .docx asli
 * @param {string} [opts.find] - teks yang dicari (persis, case-sensitive)
 * @param {string} [opts.replace] - teks pengganti (boleh "" = hapus)
 * @param {Array} [opts.appendParagraphs] - paragraf baru di akhir dokumen
 * @param {Object} [opts.jszip] - modul jszip pengganti (untuk test)
 * @returns {Promise<{ fileName: string, buffer: Buffer, editedParagraphs: number, appendedParagraphs: number, trackedChanges: boolean }>}
 */
export async function editDocxBuffer({ buffer, find, replace, appendParagraphs }, opts = {}) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error("file .docx tidak valid (bukan data biner)");
  }
  checkFileSize(buffer, "dokumen.docx");
  const hasFind = find !== undefined && find !== null && String(find) !== "";
  const hasReplace = replace !== undefined && replace !== null;
  if (hasFind && !hasReplace) {
    throw new Error("replace wajib diisi bila find diisi");
  }
  if (!hasFind && hasReplace) {
    throw new Error("find wajib diisi bila replace diisi");
  }
  const appends = Array.isArray(appendParagraphs) ? appendParagraphs : [];
  if (!hasFind && appends.length === 0) {
    throw new Error("tidak ada yang diedit — isi find + replace, atau appendParagraphs");
  }
  if (appends.length > DOCX_EDIT_MAX_APPEND) {
    throw new Error(`maksimal ${DOCX_EDIT_MAX_APPEND} paragraf tambahan per panggilan`);
  }
  appends.forEach((p, i) => {
    const text = String((p && p.text) || "").trim();
    if (!text) throw new Error(`paragraf tambahan ke-${i + 1} tidak boleh kosong`);
    if (text.length > DOCX_MAX_TEXT_CHARS) {
      throw new Error(`paragraf tambahan ke-${i + 1} terlalu panjang (maksimal ${DOCX_MAX_TEXT_CHARS} karakter)`);
    }
  });
  if (hasFind && String(find).length > DOCX_MAX_TEXT_CHARS) {
    throw new Error(`teks find terlalu panjang (maksimal ${DOCX_MAX_TEXT_CHARS} karakter)`);
  }
  if (hasReplace && String(replace).length > DOCX_MAX_TEXT_CHARS) {
    throw new Error(`teks replace terlalu panjang (maksimal ${DOCX_MAX_TEXT_CHARS} karakter)`);
  }
  const JSZip = (opts && opts.jszip) || defaultJsZip();
  let zip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch (_) {
    throw new Error("file ini bukan dokumen Word (.docx) yang valid");
  }
  const docFile = zip.file("word/document.xml");
  if (!docFile) {
    throw new Error("file ini bukan dokumen Word (.docx) yang valid (word/document.xml tidak ditemukan)");
  }
  let xml = await docFile.async("string");
  let editedParagraphs = 0;
  if (hasFind) {
    const changeId = 1000 + Math.floor(Math.random() * 10000);
    let replaced = false;
    xml = xml.replace(PARA_RE, (paraXml) => {
      if (replaced) return paraXml;
      const edited = editParagraphXml(paraXml, String(find), String(replace), changeId);
      if (!edited) return paraXml;
      replaced = true;
      editedParagraphs = 1;
      return edited;
    });
    if (!replaced) {
      throw new Error(`teks "${String(find).slice(0, 100)}" tidak ditemukan di dokumen — periksa ejaannya`);
    }
  }
  if (appends.length) {
    const added = appends.map((p) => appendParagraphXml(p)).join("");
    if (!xml.includes("</w:body>")) {
      throw new Error("struktur dokumen Word tidak dikenal (tag </w:body> tidak ditemukan)");
    }
    xml = xml.replace("</w:body>", `${added}</w:body>`);
  }
  zip.file("word/document.xml", xml);
  const outBuffer = await zip.generateAsync({ type: "nodebuffer" });
  checkFileSize(outBuffer, "dokumen.docx");
  return {
    fileName: "",
    buffer: outBuffer,
    editedParagraphs,
    appendedParagraphs: appends.length,
    trackedChanges: hasFind,
  };
}

/**
 * Unduh file .docx dari Google Drive pengguna (biner, via googleFetch raw).
 * @returns {Promise<{ buffer: Buffer, name: string }>}
 */
export async function downloadDocxFromDrive({ fileId, context = {} }) {
  const id = String(fileId || "").trim();
  if (!id) throw new Error("fileId tidak boleh kosong");
  const { tokenStore, clientId, clientSecret } = googleContext(context);
  const fetchImpl = context.connectorFetch || undefined;
  const { data: meta } = await googleFetch({
    tokenStore,
    path: `/drive/v3/files/${encodeURIComponent(id)}?fields=id,name,mimeType,size`,
    clientId,
    clientSecret,
    fetchImpl,
  });
  if (!meta || !meta.id) throw new Error("File tidak ditemukan di Drive kamu.");
  if (String(meta.mimeType || "") !== DOCX_MIME_TYPE) {
    throw new Error(`File "${meta.name || id}" bukan file Word (.docx).`);
  }
  const size = Number(meta.size || 0);
  if (size > MAX_FILE_BYTES) throw new Error("file terlalu besar (maksimal 5 MB)");
  const { data: buf } = await googleFetch({
    tokenStore,
    path: `/drive/v3/files/${encodeURIComponent(id)}?alt=media`,
    clientId,
    clientSecret,
    fetchImpl,
    raw: true,
  });
  if (!Buffer.isBuffer(buf) || buf.length === 0) {
    throw new Error("gagal mengunduh file dari Drive");
  }
  return { buffer: buf, name: String(meta.name || "dokumen.docx") };
}

/**
 * Implementasi tool writing.edit_docx untuk executor.
 * @param {Object} args - { fileId, find?, replace?, appendParagraphs? }
 * @param {Object} context - { googleTokens, connectorFetch, jszip? }
 * @returns {Promise<Object>} { fileName, driveFileId, webViewLink, editedParagraphs, appendedParagraphs, trackedChanges, size, human }
 */
export async function writingEditDocxToolImpl(args, context = {}) {
  const fileId = String((args && args.fileId) || "").trim();
  if (!fileId) throw new Error("fileId tidak boleh kosong");
  const { buffer, name } = await downloadDocxFromDrive({ fileId, context });
  const edited = await editDocxBuffer(
    {
      buffer,
      find: args.find,
      replace: args.replace,
      appendParagraphs: args.appendParagraphs,
    },
    { jszip: context.jszip }
  );
  // Nama baru: "[nama asli] (diedit).docx" — file asli tidak pernah ditimpa.
  const base = String(name || "dokumen.docx").replace(/\.docx$/i, "");
  const suffix = " (diedit)";
  const maxBase = 200 - suffix.length - ".docx".length;
  const newName = normalizeFileName(base.slice(0, Math.max(1, maxBase)) + suffix, ".docx");
  const { driveFileId, webViewLink } = await saveFileToDrive({
    buffer: edited.buffer,
    fileName: newName,
    mimeType: DOCX_MIME_TYPE,
    context,
  });
  const parts = [];
  if (edited.editedParagraphs) {
    parts.push(`teks "${String(args.find).slice(0, 80)}" diganti jadi "${String(args.replace).slice(0, 80)}"`);
  }
  if (edited.appendedParagraphs) {
    parts.push(`${edited.appendedParagraphs} paragraf baru ditambahkan di akhir`);
  }
  const human =
    `Udah aku edit dokumen Word "${name}" ya — ${parts.join(" dan ")}. ` +
    `Perubahannya terlacak, jadi kamu bisa terima atau tolak tiap perubahan di Word (menu Review → Accept/Reject). ` +
    `Hasilnya tersimpan sebagai file baru "${newName}" di Drive kamu, file aslinya tidak berubah: ${webViewLink}`;
  return {
    fileName: newName,
    driveFileId,
    webViewLink,
    editedParagraphs: edited.editedParagraphs,
    appendedParagraphs: edited.appendedParagraphs,
    trackedChanges: edited.trackedChanges,
    size: edited.buffer.length,
    human,
  };
}

let cachedDocx = null;
function defaultDocx() {
  if (!cachedDocx) {
    const require = createRequire(import.meta.url);
    cachedDocx = require("docx");
  }
  return cachedDocx;
}

/**
 * Buat file .docx ASLI dari judul + daftar paragraf.
 * @param {Object} opts
 * @param {string} opts.fileName - nama file (ekstensi .docx ditambahkan bila belum ada)
 * @param {string} [opts.title] - judul dokumen (maks 200 karakter, jadi Heading 1)
 * @param {Array<{ text: string, heading?: boolean, bold?: boolean }>} opts.paragraphs
 *   - minimal 1, maksimal DOCX_MAX_PARAGRAPHS paragraf
 * @param {Object} [opts.docx] - modul docx pengganti (untuk test)
 * @returns {Promise<{ fileName: string, buffer: Buffer, paragraphCount: number }>}
 */
export async function createDocxBuffer({ fileName, title, paragraphs }, opts = {}) {
  const name = normalizeFileName(fileName, ".docx");
  const cleanTitle = String(title || "").trim().slice(0, 200);
  if (!Array.isArray(paragraphs) || paragraphs.length === 0) {
    throw new Error("isi dokumen tidak boleh kosong — beri minimal 1 paragraf");
  }
  if (paragraphs.length > DOCX_MAX_PARAGRAPHS) {
    throw new Error(`dokumen melebihi batas ${DOCX_MAX_PARAGRAPHS} paragraf`);
  }
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } =
    (opts && opts.docx) || defaultDocx();
  const children = [];
  if (cleanTitle) {
    children.push(
      new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(cleanTitle)] })
    );
  }
  paragraphs.forEach((p, i) => {
    const text = String((p && p.text) || "").trim();
    if (!text) throw new Error(`paragraf ke-${i + 1} tidak boleh kosong`);
    if (text.length > DOCX_MAX_TEXT_CHARS) {
      throw new Error(`paragraf ke-${i + 1} terlalu panjang (maksimal ${DOCX_MAX_TEXT_CHARS} karakter)`);
    }
    const run = new TextRun({ text, bold: Boolean(p && p.bold) });
    if (p && p.heading) {
      children.push(
        new Paragraph({ heading: HeadingLevel.HEADING_1, children: [run] })
      );
    } else {
      children.push(new Paragraph({ children: [run] }));
    }
  });
  const doc = new Document({ title: cleanTitle || undefined, sections: [{ children }] });
  const buffer = await Packer.toBuffer(doc);
  checkFileSize(buffer, name);
  return { fileName: name, buffer, paragraphCount: paragraphs.length };
}

/**
 * Implementasi tool writing.create_docx untuk executor.
 * @param {Object} args - { fileName, title?, paragraphs: [{ text, heading?, bold? }] }
 * @param {Object} context - { googleTokens, connectorFetch, docx? }
 * @returns {Promise<Object>} { fileName, driveFileId, webViewLink, paragraphCount, size, human }
 */
export async function writingCreateDocxToolImpl(args, context = {}) {
  const { fileName, buffer, paragraphCount } = await createDocxBuffer(
    {
      fileName: (args && args.fileName) || "",
      title: (args && args.title) || "",
      paragraphs: (args && args.paragraphs) || [],
    },
    { docx: context.docx }
  );
  const { driveFileId, webViewLink } = await saveFileToDrive({
    buffer,
    fileName,
    mimeType: DOCX_MIME_TYPE,
    context,
  });
  const human =
    `Udah aku buatin dokumen Word "${fileName}" ya — ${paragraphCount} paragraf. ` +
    `Tersimpan di Drive kamu, tinggal dibuka di sini: ${webViewLink}`;
  return { fileName, driveFileId, webViewLink, paragraphCount, size: buffer.length, human };
}

/**
 * Implementasi tool pptx.create_file — membuat file PowerPoint (.pptx)
 * ASLI di server dengan pptxgenjs, lalu menyimpannya ke Google Drive
 * pengguna.
 *
 * JALAN UTAMA sekarang adalah file asli (bukan skrip): model memanggil
 * tool ini dengan judul + bullet tiap slide, server membangun .pptx
 * dan mengembalikannya sebagai file di Drive. Skrip pptxgenjs tetap
 * ada sebagai jalan cadangan di teks skill (untuk pengguna yang memang
 * meminta skripnya).
 *
 * Desain slide: layout 16:9, judul konsisten di posisi yang sama,
 * maks 6 bullet per slide (aturan skill pptx) — deck yang rapih
 * seperti buatan manusia, bukan tempelan asal.
 */

import { createRequire } from "node:module";
import { normalizeFileName, checkFileSize, saveFileToDrive } from "./file-output.js";

export const PPTX_MAX_SLIDES = 50;
export const PPTX_MAX_BULLETS = 6;
export const PPTX_MAX_TITLE_CHARS = 200;
export const PPTX_MAX_BULLET_CHARS = 500;
export const PPTX_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";

// Palet disiplin: 1 warna utama + 1 aksen + netral (aturan skill pptx).
const TITLE_COLOR = "1F3864";
const BODY_COLOR = "262626";
const ACCENT_COLOR = "C55A11";

let cachedPptx = null;
function defaultPptx() {
  if (!cachedPptx) {
    const require = createRequire(import.meta.url);
    cachedPptx = require("pptxgenjs");
  }
  return cachedPptx;
}

/**
 * Buat file .pptx ASLI dari daftar slide.
 * @param {Object} opts
 * @param {string} opts.fileName - nama file (ekstensi .pptx ditambahkan bila belum ada)
 * @param {Array<{ title: string, bullets?: string[] }>} opts.slides
 *   - minimal 1, maksimal PPTX_MAX_SLIDES slide; maks PPTX_MAX_BULLETS bullet per slide
 * @param {Object} [opts.pptx] - modul pptxgenjs pengganti (untuk test)
 * @returns {Promise<{ fileName: string, buffer: Buffer, slideCount: number }>}
 */
export async function createPptxBuffer({ fileName, slides }, opts = {}) {
  const name = normalizeFileName(fileName, ".pptx");
  if (!Array.isArray(slides) || slides.length === 0) {
    throw new Error("isi presentasi tidak boleh kosong — beri minimal 1 slide");
  }
  if (slides.length > PPTX_MAX_SLIDES) {
    throw new Error(`presentasi melebihi batas ${PPTX_MAX_SLIDES} slide`);
  }
  const PptxGenJS = (opts && opts.pptx) || defaultPptx();
  const pres = new PptxGenJS();
  pres.defineLayout({ name: "TASKAI_16x9", width: 10, height: 5.625 });
  pres.layout = "TASKAI_16x9";
  slides.forEach((slide, i) => {
    const title = String((slide && slide.title) || "").trim();
    if (!title) throw new Error(`judul slide ke-${i + 1} tidak boleh kosong`);
    if (title.length > PPTX_MAX_TITLE_CHARS) {
      throw new Error(`judul slide ke-${i + 1} terlalu panjang (maksimal ${PPTX_MAX_TITLE_CHARS} karakter)`);
    }
    const bullets = (slide && slide.bullets) || [];
    if (!Array.isArray(bullets)) {
      throw new Error(`bullet slide ke-${i + 1} harus berupa daftar`);
    }
    if (bullets.length > PPTX_MAX_BULLETS) {
      throw new Error(`slide ke-${i + 1} melebihi batas ${PPTX_MAX_BULLETS} bullet`);
    }
    const cleanBullets = bullets.map((b, j) => {
      const text = String(b || "").trim();
      if (!text) throw new Error(`bullet ke-${j + 1} slide ke-${i + 1} tidak boleh kosong`);
      if (text.length > PPTX_MAX_BULLET_CHARS) {
        throw new Error(`bullet ke-${j + 1} slide ke-${i + 1} terlalu panjang (maksimal ${PPTX_MAX_BULLET_CHARS} karakter)`);
      }
      return text;
    });
    const s = pres.addSlide();
    // Garis aksen di atas judul — satu elemen penekanan per slide.
    s.addShape("rect", { x: 0.5, y: 0.32, w: 0.9, h: 0.06, fill: { color: ACCENT_COLOR }, line: { color: ACCENT_COLOR } });
    s.addText(title, {
      x: 0.5, y: 0.5, w: 9, h: 0.8,
      fontSize: 28, bold: true, color: TITLE_COLOR, isTextBox: true,
    });
    if (cleanBullets.length > 0) {
      s.addText(
        cleanBullets.map((t) => ({ text: t, options: { bullet: true, breakLine: true } })),
        { x: 0.5, y: 1.5, w: 9, h: 3.6, fontSize: 16, color: BODY_COLOR, isTextBox: true, paraSpaceAfter: 8 }
      );
    }
    s.addText(String(i + 1), {
      x: 9.3, y: 5.25, w: 0.4, h: 0.25,
      fontSize: 10, color: "808080", align: "right", isTextBox: true,
    });
  });
  const buffer = await pres.write({ outputType: "nodebuffer" });
  checkFileSize(buffer, name);
  return { fileName: name, buffer, slideCount: slides.length };
}

/**
 * Implementasi tool pptx.create_file untuk executor.
 * @param {Object} args - { fileName, slides: [{ title, bullets? }] }
 * @param {Object} context - { googleTokens, connectorFetch, pptx? }
 * @returns {Promise<Object>} { fileName, driveFileId, webViewLink, slideCount, size, human }
 */
export async function pptxCreateFileToolImpl(args, context = {}) {
  const { fileName, buffer, slideCount } = await createPptxBuffer(
    { fileName: (args && args.fileName) || "", slides: (args && args.slides) || [] },
    { pptx: context.pptx }
  );
  const { driveFileId, webViewLink } = await saveFileToDrive({
    buffer,
    fileName,
    mimeType: PPTX_MIME_TYPE,
    context,
  });
  const human =
    `Udah aku buatin presentasi "${fileName}" ya — ${slideCount} slide. ` +
    `Tersimpan di Drive kamu, tinggal dibuka di sini: ${webViewLink}`;
  return { fileName, driveFileId, webViewLink, slideCount, size: buffer.length, human };
}

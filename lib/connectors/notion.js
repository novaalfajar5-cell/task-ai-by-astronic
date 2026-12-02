// Task AI — Konektor Notion (cari, baca, buat halaman).
// Dibangun 26 Nov 2026. Auth: NOTION_API_KEY dari env Vercel
// (integration "Task AI" di workspace ASTRONIC, milik FAJAR).
// PENTING — model aksesnya: kunci ini milik pemilik aplikasi (FAJAR),
// jadi konektor Notion mengakses halaman workspace ASTRONIC yang sudah
// dibagikan (share) ke integration "Task AI" — BUKAN akun Notion
// masing-masing pengguna. Pengguna harus share halaman/databasenya ke
// integration "Task AI" dulu supaya bisa dibaca/ditulis Task AI.
// API: Notion-Version 2022-06-28. TIDAK ADA kunci di file ini.
//
// Tool yang diekspos ke Skill Engine (skill "connectors"):
//   notion.search — cari halaman/database
//   notion.read   — baca isi satu halaman
//   notion.create — buat halaman baru (di bawah halaman induk)
// Setiap tool mengembalikan data + kalimat `human` yang natural.

const NOTION_API = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";
const MAX_RESULTS = 10;
const MAX_TEXT_CHARS = 12000;

function notionKey() {
  const key = process.env.NOTION_API_KEY || "";
  if (!key) {
    throw new Error("Konektor Notion belum aktif — API key Notion belum dipasang di Vercel.");
  }
  return key;
}

async function notionFetch({ path, method = "GET", body, fetchImpl, signal }) {
  const f = fetchImpl || fetch;
  const r = await f(NOTION_API + path, {
    method,
    headers: {
      Authorization: `Bearer ${notionKey()}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    // Sinyal pembatalan executor (T2, 1 Des 2026).
    signal,
  });
  const text = await r.text().catch(() => "");
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (_) { data = text; }
  if (!r.ok) {
    const msg = String((data && data.message) || "");
    if (r.status === 401) throw new Error("API key Notion tidak valid. Periksa NOTION_API_KEY di Vercel.");
    if (r.status === 404) throw new Error("Halaman Notion tidak ditemukan — pastikan halaman itu sudah di-share ke integration \"Task AI\".");
    if (r.status === 429) throw new Error("Notion sedang membatasi permintaan. Coba lagi sebentar lagi.");
    throw new Error(msg ? `Notion: ${msg.slice(0, 200)}` : `Notion mengembalikan error ${r.status}.`);
  }
  return data;
}

function richText(arr) {
  // Judul child_page/child_database berupa STRING, bukan array (bug K4,
  // 1 Des 2026: .map pada string -> TypeError, seluruh halaman hilang).
  if (typeof arr === "string") return arr;
  if (!Array.isArray(arr)) return "";
  return arr.map((t) => String((t && t.plain_text) || "")).join("");
}

function pageTitle(page) {
  const props = (page && page.properties) || {};
  for (const p of Object.values(props)) {
    if (p && p.type === "title" && Array.isArray(p.title)) return richText(p.title);
  }
  return String((page && page.id) || "Halaman tanpa judul");
}

function blockText(block) {
  const t = block && block.type ? block[block.type] : null;
  if (!t) return "";
  // Tipe blok yang TIDAK memakai rich_text — tangani eksplisit (K4):
  // child_page/child_database menyimpan judul sebagai string; table_row
  // menyimpan sel sebagai array berisi array rich_text.
  if (block.type === "child_page" || block.type === "child_database") {
    return typeof t.title === "string" ? t.title : richText(t.title);
  }
  if (block.type === "table_row") {
    const cells = Array.isArray(t.cells) ? t.cells : [];
    return cells.map((c) => richText(c)).join(" | ");
  }
  const rich = t.rich_text || t.title || [];
  return richText(rich);
}

// Tanggal jadi "27 Nov 2026, 03:15" (WIB) — dipakai di ringkasan human
// supaya model bisa melihat mana yang paling baru. Tanpa tanggal, model
// tidak bisa membedakan halaman berjudul mirip dan bisa membaca yang lama.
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

/** Cari halaman/database. args: { query?, maxResults? } */
export async function notionSearch(args, context = {}) {
  const query = String((args && args.query) || "").trim();
  const maxResults = Math.min(Math.max(Number((args && args.maxResults) || 5), 1), MAX_RESULTS);
  const fetchImpl = context.connectorFetch || undefined;
  const signal = context.signal || undefined;
  const data = await notionFetch({
    path: "/search",
    method: "POST",
    body: { query: query || undefined, page_size: maxResults },
    fetchImpl,
    signal,
  });
  const results = ((data && data.results) || []).map((p) => ({
    id: String(p.id || ""),
    object: String(p.object || ""),
    title: pageTitle(p),
    url: String(p.url || ""),
    lastEdited: String(p.last_edited_time || ""),
  }));
  // Urutkan paling baru diedit dulu — jangan andalkan urutan API.
  results.sort((a, b) => timeOf(b.lastEdited) - timeOf(a.lastEdited));
  const human =
    results.length === 0
      ? query
        ? `Aku udah cari "${query}" di Notion, tapi nggak ketemu. Pastikan halamannya udah di-share ke integration "Task AI" ya.`
        : "Aku belum nemu halaman apa pun di Notion — share dulu halamanmu ke integration \"Task AI\" supaya aku bisa membacanya."
      : `Aku nemu ${results.length} halaman di Notion${query ? ` tentang "${query}"` : ""} (paling baru dulu, nomor 1 = terbaru):\n` +
        results.map((r, i) => `${i + 1}. ${r.title} (terakhir diedit ${fmtDate(r.lastEdited)})`).join("\n");
  return { query, count: results.length, results, human };
}

/** Baca isi satu halaman. args: { pageId } */
export async function notionRead(args, context = {}) {
  const pageId = String((args && args.pageId) || "").trim();
  if (!pageId) throw new Error("pageId tidak boleh kosong");
  const fetchImpl = context.connectorFetch || undefined;
  const signal = context.signal || undefined;
  const page = await notionFetch({ path: `/pages/${encodeURIComponent(pageId)}`, fetchImpl, signal });
  // Baca SEMUA blok (1 Des 2026): ikuti paginasi (has_more) dan baca
  // anak blok (has_children) — dulu hanya 100 blok top-level, isi
  // halaman panjang / list bersarang hilang diam-diam. Berhenti di cap
  // teks (12.000 karakter) atau 500 blok, mana dulu.
  const lines = [];
  let fetched = 0;
  const textLen = () => lines.join("\n").length;
  const readBlocks = async (blockId, depth) => {
    let cursor = null;
    do {
      const data = await notionFetch({
        path: `/blocks/${encodeURIComponent(blockId)}/children?page_size=100${cursor ? `&start_cursor=${encodeURIComponent(cursor)}` : ""}`,
        fetchImpl,
        signal,
      });
      for (const b of (data && data.results) || []) {
        fetched++;
        if (fetched > 500 || textLen() >= MAX_TEXT_CHARS) break;
        // Satu blok rusak tidak boleh membunuh seluruh halaman (K4,
        // 1 Des 2026): lewati blok itu, lanjut ke blok berikut.
        // Error fetch (notionFetch) TIDAK ditangkap di sini — itu
        // kegagalan sistematis (mis. 401) yang harus terlihat.
        let t = "";
        try {
          t = blockText(b).trim();
        } catch (_) {
          t = "";
        }
        if (t) lines.push("  ".repeat(Math.min(depth, 3)) + t);
        if (b.has_children && textLen() < MAX_TEXT_CHARS && fetched <= 500) {
          await readBlocks(b.id, depth + 1);
        }
      }
      cursor = data && data.has_more ? data.next_cursor : null;
    } while (cursor && textLen() < MAX_TEXT_CHARS && fetched <= 500);
  };
  await readBlocks(pageId, 0);
  const text = lines.join("\n").slice(0, MAX_TEXT_CHARS);
  const title = pageTitle(page);
  const human = text
    ? `Ini isi halaman "${title}" di Notion:\n\n${text}`
    : `Halaman "${title}" masih kosong — belum ada isinya.`;
  return { pageId, title, text, human };
}

/** Buat halaman baru. args: { title, text?, parentPageId? } */
export async function notionCreate(args, context = {}) {
  const title = String((args && args.title) || "").trim();
  const text = String((args && args.text) || "");
  let parentPageId = String((args && args.parentPageId) || "").trim();
  if (!title) throw new Error("judul halaman tidak boleh kosong");
  if (title.length > 200) throw new Error("judul halaman terlalu panjang");
  if (text.length > 20000) throw new Error("isi halaman terlalu panjang (maks 20.000 karakter)");
  const fetchImpl = context.connectorFetch || undefined;
  if (!parentPageId) {
    // JANGAN tebak induk (1 Des 2026): kembalikan daftar halaman yang
    // di-share supaya pengguna memilih. Menebak halaman "paling baru
    // diedit" bisa salah tempat, dan database sebagai induk membuat
    // POST /pages gagal 400 — pop Izinkan pun tidak menampilkan
    // induk yang dipilih, jadi pengguna menyetujui tanpa tahu.
    const found = await notionSearch({}, context);
    const pages = (found.results || []).filter((r) => r.object === "page");
    if (!pages.length) {
      throw new Error("Belum ada halaman Notion yang di-share ke integration \"Task AI\". Share dulu satu halaman ke integration, baru aku bisa membuat halaman baru di bawahnya.");
    }
    const list = pages.map((p, i) => `${i + 1}. ${p.title} (id: ${p.id})`).join("\n");
    const human = `Aku belum tahu halaman induknya — pilih salah satu halaman Notion ini sebagai induk untuk "${title}":\n${list}\n\nBalas dengan nomor atau nama halamannya ya.`;
    return { needsParentChoice: true, pages, title, human };
  }
  const children = [];
  if (text) {
    for (const para of text.split(/\n{2,}/).slice(0, 50)) {
      const t = para.trim();
      if (!t) continue;
      children.push({
        object: "block",
        type: "paragraph",
        paragraph: { rich_text: [{ type: "text", text: { content: t.slice(0, 2000) } }] },
      });
    }
  }
  let data;
  try {
    data = await notionFetch({
      path: "/pages",
      method: "POST",
      body: {
        parent: { page_id: parentPageId },
        properties: { title: [{ text: { content: title } }] },
        children,
      },
      fetchImpl,
      signal: context.signal || undefined,
    });
  } catch (e) {
    // Induk ternyata database, bukan halaman (1 Des 2026): Notion
    // menolak POST /pages — terjemahkan jadi pesan yang bisa ditindak.
    if (/parent/i.test((e && e.message) || "")) {
      throw new Error("Yang dipilih itu database, bukan halaman — halaman baru hanya bisa dibuat di bawah halaman. Pilih halaman sebagai induk ya.");
    }
    throw e;
  }
  const human = text
    ? `Udah aku buatin halaman "${title}" di Notion ya, isinya sudah aku tulis.`
    : `Udah aku buatin halaman "${title}" di Notion ya.`;
  return { pageId: String((data && data.id) || ""), title, url: String((data && data.url) || ""), human };
}

export const NOTION_TOOL_IMPLS = {
  "notion.search": notionSearch,
  "notion.read": notionRead,
  "notion.create": notionCreate,
};

/** Cek cepat apakah API key valid (dipakai tombol Hubungkan).
 *  Search kosong: 401 = kunci salah; 200 = kunci benar (hasil boleh
 *  kosong bila belum ada halaman yang di-share). Tidak menulis apa pun. */
export async function notionPing({ fetchImpl } = {}) {
  try {
    await notionFetch({
      path: "/search",
      method: "POST",
      body: { page_size: 1 },
      fetchImpl,
    });
    return { ok: true };
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (/tidak valid/i.test(msg)) return { ok: false, reason: msg };
    return { ok: false, reason: msg };
  }
}

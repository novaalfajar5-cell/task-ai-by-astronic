// Batas anti-spam konektor — Task AI (26 Nov 2026).
//
// Aturan FAJAR: Sentinel (>8 aksi/30 detik, di api/chat.js) tetap jalan;
// DITAMBAH cooldown per aksi + batas harian untuk aksi keluar, supaya AI
// tidak bisa spam walau pengguna sudah mengklik Izinkan. Batas ini
// diperiksa server (executor) SETELAH argumen valid tapi SEBELUM pop
// izin diminta — aksi yang sudah kena batas tidak perlu pop izin lagi.
//
// Batas (per pengguna — diidentifikasi dari IP, karena Task AI belum
// punya login; sama seperti Sentinel):
//   - cooldownSec: jeda minimum antar pemanggilan tool yang sama.
//   - dailyCap: jumlah maksimum pemanggilan tool itu per hari (WIB).
// Aksi baca (read/search/list) hanya kena cooldown ringan + cap longgar
// (mencegah loop scraping); aksi keluar (send/create/append/update/upload/
// generate) kena cooldown lebih panjang + cap harian ketat.
// Cooldown tidak berlaku untuk pemanggilan ulang dalam request yang sama
// (loop tool dibatasi 5 langkah, jadi tidak bisa jadi spam) — cap harian
// tetap dihitung untuk setiap pemanggilan yang berhasil.
//
// Keterbatasan (jujur): peta dipegang di memori proses serverless, jadi
// batas ini best-effort per instans (sama seperti Sentinel) — instans
// baru setelah cold-start mulai dari nol. Kalau FAJAR mau batas yang
// ketat lintas instans, perlu penyimpanan persisten (Supabase).
// Semua batas didokumentasikan di ~/workspace/task-ai-work/connectors-summary.md.

export const CONNECTOR_LIMITS = {
  // Gmail
  "gmail.send":    { cooldownSec: 10, dailyCap: 20, kind: "outbound" },
  "gmail.search":  { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "gmail.latest":  { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "gmail.read":    { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "gmail.readAttachment": { cooldownSec: 3, dailyCap: 200, kind: "read" },
  // Google Drive
  "drive.list":    { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "drive.read":    { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "drive.upload":  { cooldownSec: 10, dailyCap: 50,  kind: "outbound" },
  // File asli (dibuat di server, disimpan ke Drive)
  "spreadsheet.create_file": { cooldownSec: 10, dailyCap: 50, kind: "outbound" },
  "writing.create_docx":     { cooldownSec: 10, dailyCap: 50, kind: "outbound" },
  "writing.edit_docx":       { cooldownSec: 10, dailyCap: 50, kind: "outbound" },
  "pptx.create_file":        { cooldownSec: 10, dailyCap: 50, kind: "outbound" },
  // Google Sheets
  "sheets.read":   { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "sheets.append": { cooldownSec: 5,  dailyCap: 100, kind: "outbound" },
  "sheets.update": { cooldownSec: 5,  dailyCap: 100, kind: "outbound" },
  "sheets.create": { cooldownSec: 10, dailyCap: 30,  kind: "outbound" },
  // Google Dokumen
  "docs.read":     { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "docs.create":   { cooldownSec: 5,  dailyCap: 100, kind: "outbound" },
  "docs.append":   { cooldownSec: 5,  dailyCap: 100, kind: "outbound" },
  // Google Forms
  "forms.list":      { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "forms.read":      { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "forms.responses": { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "forms.create":    { cooldownSec: 10, dailyCap: 30,  kind: "outbound" },
  // Notion
  "notion.search": { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "notion.read":   { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "notion.create": { cooldownSec: 5,  dailyCap: 100, kind: "outbound" },
  // Google Calendar
  "calendar.list":   { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "calendar.create": { cooldownSec: 10, dailyCap: 20,  kind: "outbound" },
  "calendar.update": { cooldownSec: 10, dailyCap: 20,  kind: "outbound" },
  "calendar.delete": { cooldownSec: 10, dailyCap: 20,  kind: "outbound" },
  // Tool eksekusi kode (29 Nov 2026) — konektor "code" (tanpa OAuth:
  // GitHub publik + Piston publik, keduanya tanpa key). github.read_file
  // = aksi baca (ringan, seperti drive.read); code.execute = eksekusi
  // di layanan luar (ketat).
  "github.read_file": { cooldownSec: 3,  dailyCap: 200, kind: "read" },
  "code.execute":     { cooldownSec: 30, dailyCap: 20,  kind: "outbound" },
  // Pencarian web (1 Des 2026, universal): kuota Tavily GRATIS hanya
  // 1.000 pencarian/bulan untuk SEMUA pengguna Task AI — tanpa cap,
  // satu deep-research (10 putaran) + pertanyaan sehari-hari bisa
  // menghabiskan kuota bersama. Cap harian per IP (best-effort,
  // seperti batas lain di file ini).
  "web.search": { cooldownSec: 3, dailyCap: 20, kind: "read" },
};

/** Tanggal hari ini dalam WIB (YYYY-MM-DD) — batas harian reset jam 00.00 WIB. */
export function wibDay(nowMs = Date.now()) {
  return new Date(nowMs).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

/** Bulan ini dalam WIB (YYYY-MM) — cap bulanan reset tanggal 1 WIB. */
export function wibMonth(nowMs = Date.now()) {
  const d = new Date(nowMs).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" });
  return d.slice(0, 7);
}

// Cap GLOBAL pencarian web (T5, 1 Des 2026): kuota Tavily GRATIS hanya
// 1.000 pencarian/bulan untuk SEMUA pengguna — cap 20/hari/IP saja
// tidak cukup (50 pengguna x 20/hari = kuota habis dalam 1 hari).
// Ambang 900/bulan (di bawah 1.000, sisakan buffer) — bisa diubah lewat
// env TAVILY_MONTHLY_CAP. In-memory per instance (best-effort, seperti
// batas lain di file ini); persist ke Supabase adalah follow-up.
export const TAVILY_MONTHLY_CAP = Math.max(
  1,
  parseInt(process.env.TAVILY_MONTHLY_CAP || "900", 10) || 900
);
let tavilyMonth = "";
let tavilyMonthCount = 0;

/**
 * Periksa cap global Tavily bulan ini (WIB). Dipanggil tool web.search
 * SEBELUM memanggil provider — habis = tolak dengan pesan jujur.
 * @returns {{ ok: true, remaining: number } | { ok: false, message: string }}
 */
export function checkTavilyGlobalCap(nowMs = Date.now()) {
  const month = wibMonth(nowMs);
  if (month !== tavilyMonth) {
    tavilyMonth = month;
    tavilyMonthCount = 0;
  }
  if (tavilyMonthCount >= TAVILY_MONTHLY_CAP) {
    return {
      ok: false,
      message: `Kuota pencarian web bulan ini sudah habis (batas bersama ${TAVILY_MONTHLY_CAP} pencarian/bulan untuk semua pengguna). Coba lagi bulan depan ya.`,
    };
  }
  return { ok: true, remaining: TAVILY_MONTHLY_CAP - tavilyMonthCount };
}

/** Catat satu pencarian web yang BERHASIL (dipanggil tool web.search). */
export function recordTavilySearch(opts = {}) {
  // Bentuk lama: recordTavilySearch(nowMs). Bentuk baru:
  // recordTavilySearch({ nowMs, ok }) — pencarian GAGAL (ok: false)
  // TIDAK menghabiskan kuota (kuota Tavily hanya terpakai bila provider
  // benar-benar dipanggil dan berhasil).
  const nowMs = typeof opts === "number" ? opts : (opts.nowMs ?? Date.now());
  if (opts && typeof opts === "object" && opts.ok === false) return;
  const month = wibMonth(nowMs);
  if (month !== tavilyMonth) {
    tavilyMonth = month;
    tavilyMonthCount = 0;
  }
  tavilyMonthCount++;
}

/** Reset cap global (dipakai tes). */
export function resetTavilyGlobal() {
  tavilyMonth = "";
  tavilyMonthCount = 0;
}

const lastRun = new Map(); // `${ip}:${tool}` -> ms terakhir berhasil
const dailyCount = new Map(); // `${ip}:${tool}:${YYYY-MM-DD}` -> jumlah berhasil

/**
 * Periksa apakah pemanggilan tool konektor boleh jalan.
 * @param {Object} opts
 * @param {string} [opts.ip] - IP pemanggil (dari api/chat.js)
 * @param {string} opts.tool - nama tool kanonis (mis. "gmail.send")
 * @param {number} [opts.nowMs] - waktu sekarang (ms; tes menyuntikkan ini)
 * @param {Set} [opts.ranThisRequest] - tool yang sudah jalan di request
 *   ini (cooldown tidak berlaku untuk pemanggilan ulang dalam request
 *   yang sama; cap harian tetap dihitung).
 * @returns {{ ok: true } | { ok: false, reason: "cooldown"|"daily_cap", waitSec?: number, message: string }}
 */
export function checkConnectorLimits({ ip, tool, nowMs = Date.now(), ranThisRequest } = {}) {
  const limits = CONNECTOR_LIMITS[tool];
  if (!limits) return { ok: true }; // bukan tool konektor: tidak dibatasi di sini
  const key = `${ip || "unknown"}:${tool}`;
  // Cap harian dicek dulu: bila sudah habis, itu pesan yang paling
  // informatif (cooldown pasti ikut kena karena pemanggilan terakhir
  // baru saja terjadi, tapi cap-lah yang mengikat).
  const dayKey = `${key}:${wibDay(nowMs)}`;
  const count = dailyCount.get(dayKey) || 0;
  if (count >= limits.dailyCap) {
    return {
      ok: false,
      reason: "daily_cap",
      message: `Batas harian untuk aksi ini sudah habis (${limits.dailyCap} kali sehari). Coba lagi besok ya.`,
    };
  }
  const sameRequest = ranThisRequest && ranThisRequest.has(tool);
  if (!sameRequest) {
    const last = lastRun.get(key);
    if (last !== undefined && nowMs - last < limits.cooldownSec * 1000) {
      const waitSec = Math.ceil((limits.cooldownSec * 1000 - (nowMs - last)) / 1000);
      return {
        ok: false,
        reason: "cooldown",
        waitSec,
        message: `Aksi ini baru saja dijalankan — tunggu ${waitSec} detik lagi ya sebelum mengulanginya.`,
      };
    }
  }
  // Cap global Tavily (T5, 1 Des 2026): kuota 1.000/bulan bersama
  // semua pengguna. Dicek di sini supaya SEMUA jalur (executor +
  // pre-check tool) menghormatinya — per-IP boleh lolos tapi global
  // habis = tetap tolak. Pengecualian ranThisRequest TIDAK berlaku di
  // sini: kuota adalah kuota, bukan spam per pengguna.
  if (tool === "web.search") {
    const global = checkTavilyGlobalCap(nowMs);
    if (!global.ok) {
      return { ok: false, reason: "tavily_monthly_cap", message: global.message };
    }
  }
  return { ok: true };
}

/**
 * Catat satu pemanggilan tool konektor yang BERHASIL (dipanggil executor
 * setelah impl selesai tanpa error). Pemanggilan yang gagal / diblokir
 * tidak dihitung — hanya aksi yang benar-benar jalan yang kena batas.
 */
export function recordConnectorRun({ ip, tool, nowMs = Date.now() } = {}) {
  const limits = CONNECTOR_LIMITS[tool];
  if (!limits) return;
  const key = `${ip || "unknown"}:${tool}`;
  lastRun.set(key, nowMs);
  const dayKey = `${key}:${wibDay(nowMs)}`;
  dailyCount.set(dayKey, (dailyCount.get(dayKey) || 0) + 1);
  // Bersihkan peta supaya tidak tumbuh tanpa batas — evict yang tertua,
  // JANGAN clear() seluruhnya (bug kelas K3, 1 Des 2026): clear()
  // menghapus semua cap harian/cooldown yang sedang berjalan.
  while (lastRun.size > 5000) {
    const oldest = lastRun.keys().next().value;
    if (oldest === undefined) break;
    lastRun.delete(oldest);
  }
  while (dailyCount.size > 5000) {
    const oldest = dailyCount.keys().next().value;
    if (oldest === undefined) break;
    dailyCount.delete(oldest);
  }
}

/** Reset semua batas (dipakai tes). */
export function resetConnectorLimits() {
  lastRun.clear();
  dailyCount.clear();
  // Counter Tavily global ikut direset (dipakai tes; di produksi
  // counter bulan berjalan terus sampai ganti bulan WIB).
  resetTavilyGlobal();
}

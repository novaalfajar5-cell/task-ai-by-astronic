// Pengaman endpoint API publik — cek same-origin + cap harian per IP.
// Dipakai api/tts.js, api/convai-token.js (T11, 1 Des 2026) dan pola yang
// sama dipakai speak/listen di api/chat.js. TANPA cek origin, siapa pun
// bisa memanggil endpoint dari situs lain dan menghabiskan kuota API
// FAJAR (Gemini/ElevenLabs); tanpa cap harian, satu IP bisa mengurasnya.
//
// Keterbatasan (jujur, seperti batas lain di Task AI): peta dipegang di
// memori proses serverless — best-effort per instance; instance baru
// setelah cold-start mulai dari nol. Untuk batas ketat lintas instance,
// perlu penyimpanan persisten (Supabase) — follow-up, bukan v1 ini.

/** Apakah request berasal dari origin yang sama (host == host)? */
export function isSameOrigin(req) {
  const o = (req && req.headers && req.headers.origin) || "";
  if (!o) return false;
  try {
    return new URL(o).host === ((req.headers && req.headers.host) || "");
  } catch (_) {
    return false;
  }
}

/** Kunci hari WIB (YYYY-MM-DD) — batas harian reset tengah malam WIB. */
export function wibDayKey(nowMs = Date.now()) {
  return new Date(nowMs).toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
}

/**
 * Evict entri tertua dari Map sampai ukurannya <= max. JANGAN PERNAH
 * clear() seluruh map (bug kelas K3, 1 Des 2026): clear() menghapus
 * semua rate-limit/cap yang sedang berjalan dan membuka jendela spam.
 */
export function evictOldest(map, max = 5000) {
  while (map.size > max) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

/**
 * Cap harian per IP (in-memory). Map: ip -> { day, n }.
 * @param {Map} map - peta pemakaian
 * @param {Object} opts - { ip, day, limit, cost }
 * @returns {{ ok: true, used: number } | { ok: false, used: number }}
 *   ok=true berarti pemakaian DICATAT (cost ditambahkan); ok=false
 *   berarti cap tercapai dan TIDAK ada yang dicatat.
 */
export function checkDailyCap(map, { ip, day, limit, cost = 1 } = {}) {
  const key = String(ip || "unknown");
  const rec = map.get(key);
  const used = rec && rec.day === day ? rec.n : 0;
  if (used + cost > limit) return { ok: false, used };
  map.set(key, { day, n: used + cost });
  evictOldest(map);
  return { ok: true, used: used + cost };
}

/**
 * Kebijakan approval — Fase 1 Universal Skill Engine (proposal §3.5, §7.3).
 *
 * Aturan FAJAR: setiap aksi eksternal (konektor, kirim, ubah data di
 * layanan lain) WAJIB pop Izinkan/Tolak setiap kali. Tidak ada "selalu
 * izinkan". Token approval berlaku SEKALI, hanya untuk parameter yang
 * disetujui, dan kedaluwarsa dalam 5 menit.
 *
 * PENGECUALIAN (30 Nov 2026, DICABUT 30 Nov 2026): dulu membuat gambar
 * (flux.generate) tidak butuh Izinkan. Sejak Flux dihapus (FAJAR,
 * 30 Nov 2026), TIDAK ADA lagi tool yang dikecualikan — semua aksi
 * eksternal wajib pop Izinkan/Tolak. Mekanisme approvalExempt tetap
 * ada di definisi tool dan dihormati gerbang executor, tapi tidak
 * dipakai tool mana pun.
 *
 * Token STATELESS (perbaikan 30 Nov 2026, bug "klik Izinkan tapi
 * dianggap belum diklik"): token adalah string bertanda tangan yang
 * membawa nonce + kedaluwarsa + tanda HMAC atas (skill, tool, hash
 * argumen). Verifikasi menghitung ulang tanda tangannya — TIDAK butuh
 * catatan di memori server. Sebelumnya token disimpan di Map in-memory
 * dengan kunci HMAC acak per proses, sehingga retry setelah Izinkan
 * yang mendarat di instance serverless lain tidak mengenal tokennya
 * ("token approval tidak dikenal") dan tool gagal.
 * Kunci HMAC diambil dari secret stabil yang sudah ada di Vercel
 * (NVIDIA_API_KEY) — kunci tidak pernah keluar dari server, dan
 * tanda tangan HMAC tidak membocorkannya. Kalau secret itu tidak
 * ada (mis. lingkungan tes), fallback ke kunci acak per proses:
 * token tetap aman, tapi hanya berlaku di instance yang membuatnya
 * (perilaku lama).
 * Sekali pakai dijaga best-effort lewat Set in-memory (dipakai di
 * instance ini → ditolak). Token yang sama masih bisa dipakai ulang
 * di instance LAIN dalam masa berlakunya (5 menit) — jendela kecil
 * ini diterima karena token hanya berjalan lewat HTTPS antara
 * browser pengguna dan Vercel, dan aksinya adalah yang sudah
 * disetujui pengguna di pop.
 */

import { randomBytes, createHash, createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_TTL_MS = 5 * 60 * 1000; // 5 menit
const TOKEN_DOMAIN = "taskai-approval-v1";
const HMAC_KEY = process.env.NVIDIA_API_KEY || randomBytes(32).toString("hex");
// Token yang sudah dipakai (penjaga sekali-pakai, best-effort per
// instance): token -> expiresAt. Map (bukan Set) supaya entri
// kedaluwarsa bisa disapu dan yang tertua bisa di-evict.
const usedTokens = new Map();
 // Batas pengaman memori (BUKAN batas fungsional): entri kedaluwarsa
 // disapu tiap verifikasi (TTL 5 menit), jadi ukuran peta dibatasi
 // alami oleh jumlah token yang diverifikasi dalam 5 menit. Evict
 // tertua HANYA bila melewati 50.000 — jauh di atas volume realistis
 // (5000 token/5 menit = 16 verifikasi/detik; Sentinel sudah memblokir
 // IP seagresif itu di 8/menit). Evict di 5.000 justru membuka replay
 // token tertua (bug K3) — jangan turunkan angka ini tanpa mengubah
 // juga cara verifikasi mengingat token yang sudah di-evict.
const USED_TOKENS_MAX = 50000;

/**
 * Sapu entri kedaluwarsa, lalu evict yang tertua bila masih melewati
 * batas. JANGAN PERNAH clear() seluruh map (bug K3, 1 Des 2026):
 * clear() membuat token yang sudah dipakai lolos verifikasi lagi
 * dalam sisa TTL-nya (replay). Map menjaga urutan penyisipan, dan
 * semua token punya TTL yang sama (5 menit), jadi urutan sisip =
 * urutan kedaluwarsa — berhenti di entri pertama yang belum
 * kedaluwarsa.
 */
function sweepUsedTokens(nowMs = Date.now()) {
  for (const [token, exp] of usedTokens) {
    if (exp <= nowMs) usedTokens.delete(token);
    else break;
  }
  while (usedTokens.size > USED_TOKENS_MAX) {
    const oldest = usedTokens.keys().next().value;
    if (oldest === undefined) break;
    usedTokens.delete(oldest);
  }
}

/** Reset penjaga sekali-pakai (dipakai tes). */
export function resetUsedTokens() {
  usedTokens.clear();
}

export const RISK_POLICY = {
  low: { requiresApproval: false, label: "rendah" },
  medium: { requiresApproval: true, label: "sedang" },
  high: { requiresApproval: true, label: "tinggi" },
};

/** Apakah tool ini butuh approval sebelum dijalankan? */
export function requiresApproval(tool) {
  const risk = (tool && tool.risk) || "medium";
  const policy = RISK_POLICY[risk] || RISK_POLICY.medium;
  return tool && tool.requiresApproval === false ? false : policy.requiresApproval;
}

/** JSON stabil (kunci terurut) supaya hash argumen konsisten. */
export function stableStringify(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(stableStringify).join(",") + "]";
  const keys = Object.keys(value).sort();
  return "{" + keys.map((k) => JSON.stringify(k) + ":" + stableStringify(value[k])).join(",") + "}";
}

export function argsHash(args) {
  return createHash("sha256").update(stableStringify(args || {})).digest("hex");
}

/**
 * Buat token approval sekali pakai untuk satu pemanggilan tool.
 * Token stateless: `v1.<nonce>.<expiresAt>.<tanda>` — tanda adalah
 * HMAC atas (nonce, skill, tool, hash argumen, kedaluwarsa), jadi
 * instance serverless mana pun bisa memverifikasinya tanpa catatan.
 * Mengembalikan { token, expiresAt }.
 */
export function createApprovalToken({ skill, tool, args }) {
  const nonce = randomBytes(16).toString("hex");
  const hash = argsHash(args);
  const expiresAt = Date.now() + TOKEN_TTL_MS;
  const sig = createHmac("sha256", HMAC_KEY)
    .update(`${TOKEN_DOMAIN}.${nonce}.${skill}.${tool}.${hash}.${expiresAt}`)
    .digest("hex")
    .slice(0, 32);
  const token = `v1.${nonce}.${expiresAt}.${sig}`;
  return { token, expiresAt };
}

/**
 * Verifikasi token approval untuk pemanggilan tool tertentu.
 * Token yang lolos ditandai terpakai (sekali pakai, best-effort per
 * instance). Token kedaluwarsa atau untuk parameter berbeda ditolak.
 * @returns {{ ok: boolean, reason?: string }}
 */
export function verifyApprovalToken(token, { skill, tool, args }) {
  if (!token || typeof token !== "string") {
    return { ok: false, reason: "token approval tidak ada" };
  }
  const parts = token.split(".");
  if (parts.length !== 4 || parts[0] !== "v1") {
    return { ok: false, reason: "token approval tidak dikenal" };
  }
  const [, nonce, expStr, sig] = parts;
  const expiresAt = Number(expStr);
  if (!nonce || !Number.isFinite(expiresAt)) {
    return { ok: false, reason: "token approval tidak dikenal" };
  }
  if (Date.now() > expiresAt) {
    return { ok: false, reason: "token approval sudah kedaluwarsa" };
  }
  sweepUsedTokens();
  if (usedTokens.has(token)) {
    return { ok: false, reason: "token approval sudah dipakai" };
  }
  const hash = argsHash(args);
  const expect = createHmac("sha256", HMAC_KEY)
    .update(`${TOKEN_DOMAIN}.${nonce}.${skill}.${tool}.${hash}.${expiresAt}`)
    .digest("hex")
    .slice(0, 32);
  if (sig.length !== expect.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) {
    return { ok: false, reason: "parameter berubah setelah disetujui" };
  }
  usedTokens.set(token, expiresAt);
  sweepUsedTokens();
  return { ok: true };
}

/**
 * Ringkasan aksi untuk pop Izinkan/Tolak (ditampilkan ke pengguna).
 * Hanya berisi nama skill/tool + parameter ringkas — TIDAK berisi isi file
 * atau data pribadi.
 */
export function approvalSummary({ skill, tool, args }) {
  const parts = [];
  for (const [k, v] of Object.entries(args || {})) {
    const s = typeof v === "string" ? v : stableStringify(v);
    parts.push(`${k}: ${s.length > 60 ? s.slice(0, 60) + "…" : s}`);
  }
  return {
    skill: skill || "-",
    tool: tool || "-",
    action: parts.length ? parts.join(", ") : "tanpa parameter",
  };
}

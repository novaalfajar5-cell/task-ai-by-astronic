// Task AI — Google OAuth + API client untuk 6 konektor Google
// (Gmail, Drive, Sheets, Docs, Forms, Calendar). Dibangun 26 Nov 2026.
// Scope Calendar ditambah 29 Nov 2026 — pengguna HARUS re-connect
// Google (re-consent) supaya scope baru masuk ke token; token lama
// tidak memiliki scope calendar.events.
//
// Desain keamanan (aturan FAJAR):
//  - Client ID + Client Secret TIDAK PERNAH ditulis di kode. Dibaca dari
//    env var Vercel (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) oleh pemanggil.
//  - Token akses pengguna (access + refresh token) TIDAK disimpan di server.
//    Server stateless: token dikirim client (browser pengguna) di tiap
//    request konektor, dipakai di memori saja, lalu dibuang. Refresh token
//    tersimpan di localStorage browser pengguna sendiri, bukan di server.
//  - Semua panggilan Google lewat googleFetch(): otomatis refresh access
//    token yang kedaluwarsa (sekali), lalu ulangi request. Token hasil
//    refresh dikembalikan lewat tokenStore supaya client bisa menyimpan
//    yang baru (header respons di api/chat.js).
//  - `fetchImpl` bisa disuntikkan (tes memakai mock) — tanpa itu dipakai
//    fetch global.

export const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
export const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
export const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
export const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";
export const GOOGLE_API_BASE = "https://www.googleapis.com";

// Scope minimal yang sudah disetujui di OAuth consent screen Task AI.
// drive.file = hanya file yang dibuat/dibuka lewat Task AI (paling hemat).
// gmail.modify = baca + kirim + ubah label (tanpa hapus permanen).
// calendar.events = baca + buat/ubah/hapus acara kalender pengguna.
export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/drive.file",
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/documents",
  "https://www.googleapis.com/auth/forms.body",
  "https://www.googleapis.com/auth/forms.responses.readonly",
  "https://www.googleapis.com/auth/calendar.events",
];

export const GOOGLE_REDIRECT_URI =
  "https://taskai-id.vercel.app/api/auth/callback/google";

/** URL login Google untuk menghubungkan akun pengguna (popup). */
export function buildAuthUrl({ clientId, redirectUri = GOOGLE_REDIRECT_URI, state = "" }) {
  const u = new URL(GOOGLE_AUTH_URL);
  u.searchParams.set("client_id", clientId);
  u.searchParams.set("redirect_uri", redirectUri);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", GOOGLE_SCOPES.join(" "));
  u.searchParams.set("access_type", "offline"); // minta refresh token
  u.searchParams.set("prompt", "consent"); // paksa consent supaya refresh token selalu diterbitkan
  u.searchParams.set("include_granted_scopes", "true");
  if (state) u.searchParams.set("state", state);
  return u.toString();
}

/** Tukar authorization code menjadi token (dipakai endpoint callback). */
export async function exchangeCode({ code, clientId, clientSecret, redirectUri = GOOGLE_REDIRECT_URI, fetchImpl }) {
  const f = fetchImpl || fetch;
  const body = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });
  const r = await f(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(mapTokenError(r.status, data));
  }
  return toTokenSet(data);
}

/** Refresh access token dengan refresh token. */
export async function refreshAccessToken({ refreshToken, clientId, clientSecret, fetchImpl, signal }) {
  const f = fetchImpl || fetch;
  const body = new URLSearchParams({
    refresh_token: refreshToken,
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "refresh_token",
  });
  const r = await f(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
    signal,
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) {
    throw new Error(mapTokenError(r.status, data));
  }
  return toTokenSet(data, refreshToken);
}

/** Normalisasi jawaban token Google menjadi bentuk yang dipakai Task AI. */
export function toTokenSet(data, keepRefreshToken) {
  const expiresIn = Number(data.expires_in || 3600);
  return {
    access_token: String(data.access_token || ""),
    refresh_token: String(data.refresh_token || keepRefreshToken || ""),
    expires_at: Date.now() + expiresIn * 1000,
    scope: String(data.scope || ""),
    token_type: String(data.token_type || "Bearer"),
  };
}

/** Apakah access token masih berlaku (dengan jeda aman 60 detik)? */
export function tokenUsable(tokens) {
  return !!(
    tokens &&
    tokens.access_token &&
    tokens.expires_at &&
    tokens.expires_at > Date.now() + 60 * 1000
  );
}

/** Cabut token di Google (dipakai saat Putuskan; best-effort, jangan gagalkan UI). */
export async function revokeToken({ token, fetchImpl }) {
  const f = fetchImpl || fetch;
  try {
    const r = await f(GOOGLE_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
    });
    return r.ok;
  } catch (_) {
    return false;
  }
}

/** Ambil email + nama akun Google pemilik token (dipakai halaman callback). */
export async function fetchUserInfo({ accessToken, fetchImpl }) {
  const f = fetchImpl || fetch;
  const r = await f(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!r.ok) return null;
  const d = await r.json().catch(() => null);
  if (!d || !d.email) return null;
  return { email: String(d.email), name: String(d.name || d.email) };
}

class GoogleApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "GoogleApiError";
    this.status = status;
  }
}

/** Pesan ramah (Indonesia) untuk error token Google. */
function mapTokenError(status, data) {
  const detail = String((data && (data.error_description || data.error)) || "");
  if (status === 400 && /invalid_grant/i.test(detail)) {
    return "Izin Google sudah tidak berlaku (mungkin dicabut). Hubungkan lagi akun Googlemu.";
  }
  if (status === 401) return "Token Google tidak valid. Hubungkan lagi akun Googlemu.";
  if (status === 403) return "Google menolak permintaan ini. Periksa izin konektor di akun Googlemu.";
  return `Google mengembalikan error ${status || ""}. Coba hubungkan lagi akun Googlemu.`.trim();
}

/** Pesan ramah (Indonesia) untuk error API Google. */
export function mapGoogleError(status, data) {
  const detail = String((data && data.error && (data.error.message || data.error)) || "");
  if (status === 401) return "Token Google sudah tidak berlaku. Hubungkan lagi akun Googlemu.";
  if (status === 403) {
    if (/insufficient|permission|scope/i.test(detail)) {
      return "Izin Google kurang untuk aksi ini. Putuskan lalu hubungkan lagi akun Googlemu.";
    }
    return "Google menolak akses ke data ini. Periksa izin konektor di akun Googlemu.";
  }
  if (status === 404) return "Data yang dicari tidak ditemukan di akun Googlemu.";
  if (status === 429) return "Google sedang membatasi permintaan. Coba lagi sebentar lagi.";
  if (status >= 500) return "Google sedang bermasalah. Coba lagi sebentar lagi.";
  return detail ? `Google: ${detail.slice(0, 200)}` : `Google mengembalikan error ${status || ""}.`;
}

/**
 * Panggilan terautentikasi ke Google API.
 * @param {Object} opts
 * @param {Object} opts.tokenStore - { tokens, refreshed } (mutable; refreshed
 *   diisi token baru bila refresh terjadi, supaya pemanggil menyimpannya)
 * @param {string} opts.path - path API, mis. "/gmail/v1/users/me/messages"
 * @param {string} [opts.method] - GET/POST/PATCH/PUT/DELETE
 * @param {Object|string} [opts.body] - body JSON (atau string mentah bila contentType diisi)
 * @param {string} [opts.contentType] - default application/json bila body objek
 * @param {string} [opts.clientId] - dari env (untuk refresh)
 * @param {string} [opts.clientSecret] - dari env (untuk refresh)
 * @param {Function} [opts.fetchImpl] - fetch pengganti (tes)
 * @param {Object} [opts.headers] - header tambahan (mis. Range untuk baca sebagian file; audit 30 Nov 2026)
 * @param {boolean} [opts.raw] - true = kembalikan body mentah sebagai Buffer
 *   (untuk unduh file biner seperti .docx; r.text() akan merusak byte ZIP)
 * @param {boolean} [opts.text] - true = kembalikan body mentah sebagai
 *   STRING tanpa JSON.parse (untuk endpoint export/media Drive yang
 *   mengembalikan teks biasa; teks yang kebetulan valid JSON JANGAN
 *   diparse jadi objek — T18, 1 Des 2026)
 * @param {AbortSignal} [opts.signal] - sinyal pembatalan dari executor
 *   (T2, 1 Des 2026); bila tidak diisi, dipakai tokenStore.signal.
 * @returns {Promise<{ status: number, data: any }>} — data JSON (atau teks bila bukan JSON, atau Buffer bila raw)
 * @throws {GoogleApiError} dengan pesan ramah bila gagal
 */
export async function googleFetch({
  tokenStore,
  path,
  method = "GET",
  body,
  contentType,
  clientId,
  clientSecret,
  fetchImpl,
  raw = false,
  text = false,
  headers: extraHeaders,
  signal,
}) {
  const f = fetchImpl || fetch;
  const store = tokenStore || {};
  // Sinyal pembatalan (T2): executor menitipkannya lewat tokenStore
  // (googleContext) supaya 33 call-site googleFetch tidak perlu diubah.
  const abortSignal = signal || store.signal || undefined;
  let tokens = store.tokens || null;
  if (!tokens || !tokens.access_token) {
    throw new GoogleApiError(401, "Konektor Google belum terhubung. Hubungkan dulu akun Googlemu di Pengaturan → Konektor.");
  }
  const doCall = async (accessToken) => {
    const headers = { Authorization: `Bearer ${accessToken}`, ...(extraHeaders || {}) };
    let payload = undefined;
    if (body !== undefined) {
      if (typeof body === "string") {
        headers["Content-Type"] = contentType || "text/plain";
        payload = body;
      } else {
        headers["Content-Type"] = contentType || "application/json";
        payload = JSON.stringify(body);
      }
    }
    const r = await f(GOOGLE_API_BASE + path, { method, headers, body: payload, signal: abortSignal });
    if (raw) {
      // File biner (.docx adalah ZIP) — jangan lewat r.text(), byte-nya rusak.
      const buf = Buffer.from(await r.arrayBuffer().catch(() => new ArrayBuffer(0)));
      return { status: r.status, ok: r.ok, data: buf };
    }
    const textBody = await r.text().catch(() => "");
    // T18: endpoint teks (export/media) mengembalikan teks biasa —
    // JANGAN JSON.parse: file data.json berisi {"kunci":"rahasia"}
    // akan jadi objek lalu String(...) = "[object Object]".
    if (text) return { status: r.status, ok: r.ok, data: textBody };
    let data = null;
    try { data = textBody ? JSON.parse(textBody) : null; } catch (_) { data = textBody; }
    return { status: r.status, ok: r.ok, data };
  };

  let res = await doCall(tokens.access_token);
  if (res.status === 401 && tokens.refresh_token && clientId && clientSecret) {
    // Access token kedaluwarsa — refresh sekali lalu ulangi.
    const fresh = await refreshAccessToken({
      refreshToken: tokens.refresh_token,
      clientId,
      clientSecret,
      fetchImpl: f,
      signal: abortSignal,
    });
    // Simpan refresh token hasil rotasi (audit 30 Nov 2026, temuan 2.3):
    // Google bisa mengirim refresh token baru dan menginvalidasi yang
    // lama — bila tidak disimpan, konektor mati misterius sampai re-connect.
    const merged = { ...tokens, access_token: fresh.access_token, expires_at: fresh.expires_at, scope: fresh.scope || tokens.scope, refresh_token: fresh.refresh_token || tokens.refresh_token };
    store.tokens = merged;
    store.refreshed = merged;
    res = await doCall(merged.access_token);
  }
  if (!res.ok) {
    throw new GoogleApiError(res.status, mapGoogleError(res.status, res.data));
  }
  return { status: res.status, data: res.data };
}

/** Ambil Client ID + Secret Google dari env (server saja). */
export function googleEnv() {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  };
}

/**
 * Bangun konteks Google untuk tool konektor dari context executor.
 * Token dikirim client di tiap request (context.googleTokens); tanpa token,
 * tool gagal dengan pesan ramah "belum terhubung" (bukan error mentah).
 * tokenStore dipakai bersama supaya hasil refresh tersimpan dan pemanggil
 * (api/chat.js) bisa mengembalikannya ke client lewat header respons.
 */
export function googleContext(context = {}) {
  const tokens = context.googleTokens || null;
  if (!tokens || !tokens.access_token) {
    throw new Error("Konektor Google belum terhubung. Hubungkan dulu akun Googlemu di Pengaturan → Konektor.");
  }
  const { clientId, clientSecret } = googleEnv();
  const tokenStore = context.googleTokenStore || { tokens };
  if (!tokenStore.tokens) tokenStore.tokens = tokens;
  // Sinyal pembatalan executor (T2, 1 Des 2026): dititipkan di
  // tokenStore supaya googleFetch bisa meneruskannya ke fetch tanpa
  // mengubah 33 call-site. tokenStore hidup per request (dibuat di
  // api/chat.js), jadi tidak ada kebocoran antar request.
  if (context.signal) tokenStore.signal = context.signal;
  return { tokenStore, clientId, clientSecret };
}

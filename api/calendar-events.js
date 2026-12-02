// Task AI — endpoint baca kalender untuk pengingat acara (api/calendar-events.js).
// Dibangun 29 Nov 2026. Dipakai poller pengingat di index.html (aplikasi terbuka):
//   POST { googleTokens, timeMin?, timeMax?, maxResults? }
//   -> { events, human } (sama seperti hasil calendar.list).
//
// BUKAN jalur chat/model: tidak ada skill, tidak ada pop Izinkan di sini —
// poller hanya jalan bila pengguna mengaktifkan "Pengingat acara" di
// Pengaturan → Konektor. Token Google dikirim client per request (dari
// localStorage browser pengguna); token hasil refresh dikembalikan lewat
// header respons (x-taskai-google-access / x-taskai-google-expires),
// sama seperti api/chat.js. Server tidak menyimpan token apa pun.

import { calendarList } from "../lib/connectors/calendar.js";

export const config = { maxDuration: 30 };

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method tidak diizinkan." });
  }
  const body = (req.body && typeof req.body === "object") ? req.body : {};
  const googleTokens = body.googleTokens || null;
  if (!googleTokens || !googleTokens.access_token) {
    return res.status(401).json({ error: "Konektor Google belum terhubung. Hubungkan dulu akun Googlemu di Pengaturan → Konektor." });
  }
  const googleTokenStore = {};
  try {
    const r = await calendarList(
      { timeMin: body.timeMin, timeMax: body.timeMax, maxResults: body.maxResults },
      { googleTokens, googleTokenStore }
    );
    const refreshed = googleTokenStore.refreshed;
    if (refreshed && refreshed.access_token) {
      res.setHeader("x-taskai-google-access", refreshed.access_token);
      res.setHeader("x-taskai-google-expires", String(refreshed.expires_at || ""));
      // Refresh token hasil rotasi Google ikut dikembalikan (audit 30 Nov
      // 2026, temuan 2.3) — hanya bila berubah dari yang dikirim client.
      if (refreshed.refresh_token && googleTokens && refreshed.refresh_token !== googleTokens.refresh_token) {
        res.setHeader("x-taskai-google-refresh", refreshed.refresh_token);
      }
    }
    return res.status(200).json({ events: r.events, human: r.human });
  } catch (e) {
    return res.status(502).json({ error: String((e && e.message) || e) });
  }
}

// Task AI — endpoint konektor (api/connectors.js). Dibangun 26 Nov 2026.
//
// Dipakai Pengaturan → Konektor di index.html:
//   GET  ?action=status          — metadata semua konektor + apakah
//                                  server siap (env key ada). TANPA
//                                  rahasia; status "terhubung" Google
//                                  ditentukan client dari localStorage.
//   GET  ?action=google-auth-url — URL login Google (satu consent
//                                  untuk 5 konektor Google). Same-origin.
//   POST { action: "ping", connector: "notion" }
//                                — cek kunci server-side masih valid.
//   POST { action: "revoke", connector: "google", token }
//                                — cabut token Google di Google.
// Kunci API TIDAK PERNAH keluar dari endpoint ini.

import { listConnectors } from "../lib/connectors/index.js";
import { buildAuthUrl, googleEnv, revokeToken } from "../lib/connectors/google.js";
import { notionPing } from "../lib/connectors/notion.js";

export const config = { maxDuration: 30 };

function sameOrigin(req) {
  const o = req.headers.origin || req.headers.referer || "";
  if (!o) return false;
  try {
    return new URL(o).host === (req.headers.host || "");
  } catch (_) {
    return false;
  }
}

export default async function handler(req, res) {
  const action = String((req.query && req.query.action) || (req.body && req.body.action) || "");

  if (req.method === "GET" && action === "status") {
    // Metadata publik + kesiapan server (env key ada/tidak). Bukan
    // status "terhubung" pengguna — itu dipegang client (localStorage).
    const { clientId, clientSecret } = googleEnv();
    const googleReady = Boolean(clientId && clientSecret);
    const notionReady = Boolean(process.env.NOTION_API_KEY);
    const connectors = listConnectors().map((c) => ({
      ...c,
      configured:
        c.auth === "google-oauth" ? googleReady
        : c.id === "notion" ? notionReady
        : false,
    }));
    return res.status(200).json({ connectors });
  }

  if (req.method === "GET" && action === "google-auth-url") {
    if (!sameOrigin(req)) return res.status(403).json({ error: "Forbidden." });
    const { clientId } = googleEnv();
    if (!clientId) {
      return res.status(503).json({ error: "Konektor Google belum aktif — GOOGLE_CLIENT_ID belum dipasang di Vercel." });
    }
    const state = String((req.query && req.query.state) || "");
    return res.status(200).json({ url: buildAuthUrl({ clientId, state }) });
  }

  if (req.method === "POST" && action === "ping") {
    if (!sameOrigin(req)) return res.status(403).json({ error: "Forbidden." });
    const connector = String((req.body && req.body.connector) || "");
    // Ping boleh gagal (kunci hilang/rusak) — kembalikan JSON rapi supaya
    // tombol di aplikasi menampilkan alasan, bukan error 500 tanpa pesan.
    try {
      if (connector === "notion") {
        const r = await notionPing();
        return res.status(200).json(r);
      }
    } catch (e) {
      return res.status(200).json({ ok: false, reason: String((e && e.message) || e) });
    }
    return res.status(400).json({ ok: false, reason: "connector tidak dikenal" });
  }

  if (req.method === "POST" && action === "revoke") {
    if (!sameOrigin(req)) return res.status(403).json({ error: "Forbidden." });
    const connector = String((req.body && req.body.connector) || "");
    if (connector !== "google") {
      return res.status(400).json({ ok: false, reason: "connector tidak dikenal" });
    }
    const token = String((req.body && req.body.token) || "");
    if (!token) return res.status(200).json({ ok: true });
    const ok = await revokeToken({ token });
    return res.status(200).json({ ok });
  }

  return res.status(400).json({ error: "action tidak dikenal" });
}

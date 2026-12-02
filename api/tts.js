// Text-to-speech for the Listen button. The API key stays on the server.
import { isSameOrigin, wibDayKey, evictOldest, checkDailyCap } from '../lib/security/origin-cap.js';

const hits = new Map(); // per-menit (rate-limit 15/menit/IP)
const dayUse = new Map(); // per-hari (cap harian per IP, T11)

export const config = { maxDuration: 30 };

const MODEL_DEFAULT = 'gemini-3.8-flash-tts'; // from Google's TTS docs
// Suara TTS Task AI harus lembut dan ramah (keputusan FAJAR 26 Nov 2026):
// 'Aoede' (lembut/breezy) adalah default; 'Kore' (tegas) dan 'Puck' tetap
// tersedia bila client memintanya secara eksplisit.
const VOICES = ['Aoede', 'Kore', 'Puck'];

// Gemini kadang mengakhiri PCM secara mendadak -> kresek di akhir audio
// (laporan FAJAR 27 Nov 2026). Fade-out ~250 ms terakhir (24 kHz mono
// 16-bit = 6.000 sampel) ke 0 supaya akhir audio halus. Buffer yang
// lebih pendek dari fade ikut di-fade seluruhnya; buffer ganjil
// (bukan kelipatan 2 byte) tetap aman.
const FADE_SAMPLES = 6000;
export function fadeOutPcm(pcm) {
  const out = Buffer.from(pcm);
  const total = Math.floor(out.length / 2);
  const n = Math.min(FADE_SAMPLES, total);
  for (let i = 0; i < n; i++) {
    const idx = total - n + i;
    const v = out.readInt16LE(idx * 2);
    const gain = n <= 1 ? 0 : 1 - i / (n - 1);
    out.writeInt16LE(Math.round(v * gain), idx * 2);
  }
  return out;
}

// Gemini returns raw PCM (24 kHz, mono, 16-bit). Wrap it in a WAV header so the browser can play it.
function toWav(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);      // PCM
  h.writeUInt16LE(1, 22);      // mono
  h.writeUInt32LE(24000, 24);  // sample rate
  h.writeUInt32LE(48000, 28);  // byte rate = 24000 * 2
  h.writeUInt16LE(2, 32);      // block align
  h.writeUInt16LE(16, 34);     // bits per sample
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // T11 (1 Des 2026): tanpa cek origin, situs mana pun bisa memanggil
  // endpoint ini dan menghabiskan kuota Gemini FAJAR. Samakan dengan
  // speak/listen di api/chat.js — hanya origin yang sama yang boleh.
  if (!isSameOrigin(req)) return res.status(403).json({ error: 'Forbidden.' });

  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
  const now = Date.now();
  evictOldest(hits);
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (recent.length >= 15) return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.', code: 'RATE_LIMIT' });
  recent.push(now);
  hits.set(ip, recent);

  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY is not set in Vercel.' });

  const body0 = req.body || {};
  const text = String(body0.text || '').trim().slice(0, 1500);
  if (!text) return res.status(400).json({ error: 'No text to read.' });

  // Cap harian per IP (T11): 20.000 karakter/hari/IP (env
  // GEMINI_TTS_DAILY_CHARS). Gagal di provider = dikembalikan (undo),
  // seperti speak di api/chat.js.
  const dayCap = parseInt(process.env.GEMINI_TTS_DAILY_CHARS || '20000', 10) || 20000;
  const day = wibDayKey();
  const capCheck = checkDailyCap(dayUse, { ip, day, limit: dayCap, cost: text.length });
  if (!capCheck.ok) return res.status(429).json({ error: 'Batas suara harian tercapai. Coba lagi besok.' });
  const undoDay = () => {
    const rec = dayUse.get(ip);
    if (rec && rec.day === day) dayUse.set(ip, { day, n: Math.max(0, rec.n - text.length) });
  };
  const voice = VOICES.includes(body0.voice) ? body0.voice : 'Aoede';
  const model = process.env.GEMINI_TTS_MODEL || MODEL_DEFAULT;

  const body = JSON.stringify({
    contents: [{ parts: [{ text }] }],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
    },
  });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const headers = { 'Content-Type': 'application/json', 'x-goog-api-key': key };

  let r = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      r = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(25000) });
    } catch (e) {
      undoDay();
      if (e && (e.name === 'TimeoutError' || e.name === 'AbortError')) return res.status(504).json({ error: 'Speech took too long. Try a shorter answer.' });
      return res.status(502).json({ error: 'Server error. Try again.' });
    }
    if (r.status !== 503 && r.status !== 500) break;
    await new Promise((ok) => setTimeout(ok, 1500));
  }

  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    undoDay();
    const msg = (d.error && d.error.message) || '';
    if (r.status === 429) return res.status(429).json({ error: 'Gemini quota is used up for today.', code: 'GEMINI_QUOTA' });
    return res.status(r.status === 503 || r.status === 500 ? 503 : 502).json({ error: msg || 'Could not create speech. Try again.' });
  }

  const parts = (d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts) || [];
  const audio = parts.map((p) => p.inlineData || p.inline_data).find((x) => x && x.data);
  if (!audio) {
    undoDay();
    return res.status(502).json({ error: 'No audio was returned. Try again.' });
  }

  const pcm = Buffer.from(audio.data, 'base64');
  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(toWav(fadeOutPcm(pcm)));
}

// Mints a short-lived WebRTC conversation token so the browser can talk
// to the ElevenLabs Conversational AI agent directly (Saturnus Live).
// The ELEVENLABS_API_KEY and ELEVENLABS_AGENT_ID stay on the server and
// are never sent to the browser. Live uses NO chat and NO Groq quota:
// the voice conversation runs entirely on ElevenLabs.
// Agent voice, prompt and LLM are configured in the ElevenLabs dashboard,
// not here. The agent must exist first: create it in the dashboard and
// set its ID as ELEVENLABS_AGENT_ID in Vercel.
import { isSameOrigin, wibDayKey, evictOldest, checkDailyCap } from '../lib/security/origin-cap.js';

const hits = new Map(); // per-menit (rate-limit 4/menit/IP)
const dayUse = new Map(); // per-hari (cap harian per IP, T11)

export const config = { maxDuration: 15 };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  // T11 (1 Des 2026): samakan dengan speak/listen di api/chat.js —
  // hanya origin yang sama yang boleh minta token percakapan, supaya
  // situs lain tidak menghabiskan kuota ElevenLabs FAJAR.
  if (!isSameOrigin(req)) return res.status(403).json({ error: 'Forbidden.' });

  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
  const now = Date.now();
  evictOldest(hits);
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (recent.length >= 4) return res.status(429).json({ error: 'Too many voice requests. Wait a minute and try again.' });
  recent.push(now);
  hits.set(ip, recent);

  // Cap harian per IP (T11): 20 token/hari/IP (env CONVAI_DAILY_TOKENS).
  // Gagal di provider = dikembalikan (undo).
  const dayCap = parseInt(process.env.CONVAI_DAILY_TOKENS || '20', 10) || 20;
  const day = wibDayKey();
  const capCheck = checkDailyCap(dayUse, { ip, day, limit: dayCap, cost: 1 });
  if (!capCheck.ok) return res.status(429).json({ error: 'Batas sesi suara harian tercapai. Coba lagi besok.' });
  const undoDay = () => {
    const rec = dayUse.get(ip);
    if (rec && rec.day === day) dayUse.set(ip, { day, n: Math.max(0, rec.n - 1) });
  };

  const agentId = process.env.ELEVENLABS_AGENT_ID;
  if (!agentId) return res.status(500).json({ error: 'ELEVENLABS_AGENT_ID is not set in Vercel. Create an agent in the ElevenLabs dashboard first, then set its ID as ELEVENLABS_AGENT_ID.' });
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return res.status(500).json({ error: 'ELEVENLABS_API_KEY is not set in Vercel.' });

  let r;
  try {
    r = await fetch('https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=' + encodeURIComponent(agentId), {
      headers: { 'xi-api-key': key },
      signal: AbortSignal.timeout(10000),
    });
  } catch (e) {
    undoDay();
    return res.status(502).json({ error: 'Could not reach ElevenLabs. Try again.' });
  }
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { undoDay(); return res.status(502).json({ error: 'ElevenLabs API key is not valid.' }); }
  if (r.status === 404) { undoDay(); return res.status(502).json({ error: 'ElevenLabs agent not found. Check ELEVENLABS_AGENT_ID.' }); }
  if (r.status === 429) { undoDay(); return res.status(429).json({ error: 'ElevenLabs quota is used up. Try again later.' }); }
  if (!r.ok) {
    undoDay();
    const detail = d.detail;
    const msg = (detail && detail.message) || (typeof detail === 'string' ? detail : '') || d.message || '';
    return res.status(502).json({ error: 'Could not start voice session. ' + msg });
  }

  const token = d.token;
  if (!token) { undoDay(); return res.status(502).json({ error: 'No conversation token was returned.' }); }
  return res.status(200).json({ token, conversation_id: d.conversation_id || null });
}

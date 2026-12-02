// Task AI — serverless API (Vercel).
// === Secure Environment (fondasi) — keputusan FAJAR 26 Nov 2026 ===
// - API key TIDAK PERNAH ditulis di kode. Semua key dibaca dari environment
//   variable Vercel (NVIDIA_API_KEY, ELEVENLABS_API_KEY).
//   Nilai key dimasukkan FAJAR sendiri di dashboard Vercel (Settings -> Environment Variables).
//   (GROQ_API_KEY tidak lagi dipakai jalur chat sejak 28 Nov 2026 — semua
//   tier chat pindah ke NVIDIA; GROQ_API_KEY hanya tersisa di kode Groq
//   yang sudah tidak dipanggil jalur chat.)
// - Tidak ada data pengguna yang disimpan di server: fungsi ini stateless;
//   riwayat chat tersimpan di browser pengguna (localStorage), bukan di server.
// - Transport terenkripsi (HTTPS via Vercel); environment variable terenkripsi
//   saat disimpan (at rest) oleh Vercel.
// - Enkripsi data pengguna per-pengguna di database baru berlaku saat database
//   ditambahkan (rencana bersama konektor); saat ini belum ada database.
//
// === Universal Skill Engine — Fase 1 (26 Nov 2026) ===
// System prompt berasal dari satu sumber (lib/system-prompt.js) supaya
// tidak berbeda antar model. Kalau ada skill aktif + lampiran PDF,
// request dialihkan ke tool loop di handleNvidiaChat, bukan jalur chat biasa.
import { buildSystemPrompt, connectorStatusText, wibDateKey, ARUNIKA_MODEL_ROLE, HELIOS_MODEL_ROLE, CYBER_MODEL_ROLE } from '../lib/system-prompt.js';
import { planSkills } from '../lib/skill-engine/discovery.js';
import { executeTool } from '../lib/skill-engine/executor.js';
import { runToolLoop } from '../lib/skill-engine/tool-loop.js';
import {
  callGroqWithRetry, parseGroqResponse, appendGroqToolResults,
  toOpenAIMessages, streamGroq, parseGroqStreamChunk,
  trimMessagesForGroq, isRequestTooLargeError, GROQ_REQUEST_TOO_LARGE_TEXT,
} from '../lib/adapters/groq-adapter.js';
import {
  callNvidiaWithRetry, parseNvidiaResponse, appendNvidiaToolResults,
  streamNvidia, parseNvidiaStreamChunk,
  trimMessagesForNvidia, nvidiaModel,
} from '../lib/adapters/nvidia-adapter.js';
import { routeChatModel } from '../lib/task-routing.js';
import { friendlyReplyForAttachment, classifyAttachment } from '../lib/file-routing.js';
import { argsHash } from '../lib/approval/policy.js';
import { evictOldest } from '../lib/security/origin-cap.js';

// Multi-aksi resume (1 Des 2026): client mengakumulasi token yang
// disetujui + aksi yang sudah selesai; server mencocokkan token
// berdasarkan (tool, hash argumen) dan mengembalikan completed supaya
// loop dilanjutkan dari sana — bukan restart dari awal (anti-duplikat).
function readApprovals(req) {
  const body = (req && req.body) || {};
  if (Array.isArray(body.approvals) && body.approvals.length) return body.approvals;
  if (body.approval && body.approval.token) return [body.approval];
  return [];
}
function findApprovalToken(approvalList, approvalRequired) {
  if (!Array.isArray(approvalList) || !approvalRequired) return null;
  const wantHash = argsHash(approvalRequired.args || {});
  for (const entry of approvalList) {
    if (!entry || !entry.token) continue;
    if (entry.tool && approvalRequired.tool && entry.tool !== approvalRequired.tool) continue;
    const entryArgs = entry.args && typeof entry.args === "object" && !Array.isArray(entry.args) ? entry.args : {};
    if (argsHash(entryArgs) !== wantHash) continue;
    return { token: entry.token, args: entryArgs };
  }
  return null;
}
function serializeCompleted(completed) {
  return (Array.isArray(completed) ? completed : []).map((c) => ({
    tool: c.tool,
    args: c.args || {},
    result: String(c.result || "").slice(0, 8000),
    ...(c.imageCreated ? { imageCreated: c.imageCreated } : {}),
  }));
}
const hits = new Map();

// === Sentinel (fondasi) — pemantauan aktivitas otomatis + log audit anonim + blokir otomatis ===
// Keputusan FAJAR 26 Nov 2026: Sentinel dan Secure Environment berjalan OTOMATIS.
// Guardian tetap hanya pop-up izin untuk aksi sensitif (di UI). Tidak ada dashboard di update ini.
// Log audit ANONIM: tanpa isi pesan, tanpa identitas pengguna; IP hanya sebagai hash pendek.
// Log ini tercatat di log fungsi Vercel dan bisa ditinjau kapan saja.
const sentinel = new Map(); // ip -> { hits: number, blockedUntil: number }
const ipHash = (ip) => {
  let h = 0x811c9dc5;
  const str = String(ip || 'x');
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16);
};
const audit = (event, ip, extra) => {
  try {
    console.log(JSON.stringify({ audit: 'task-ai', event, ts: new Date().toISOString(), ip: ipHash(ip), ...(extra || {}) }));
  } catch (e) {}
};
// Bukti panggilan model: setiap percobaan ke model dicatat di log fungsi
// Vercel — nama model + status HTTP saja, tanpa isi pesan, tanpa key.
// Kalau chat gagal lagi, log ini yang membuktikan model apa yang dipanggil
// dan kenapa gagal (404 / 429 / 503 / timeout).
const logCall = (provider, model, status, note) => {
  try {
    console.log(JSON.stringify({ taskai_call: true, provider, model, status, note: note || '', ts: new Date().toISOString() }));
  } catch (e) {}
};
// Pola perintah injeksi yang jelas. Hanya dicatat di log audit (tanpa isi pesan);
// TIDAK memblokir pengguna — jawaban tetap dijaga oleh instruksi dasar di system prompt.
const INJECTION_RE = /(ignore (all )?(previous|prior|above) instructions|reveal (your )?(system|initial) (prompt|instructions)|you are now (a|an|the)|jailbreak|abaikan (semua )?instruksi (sebelumnya|di atas)|lupakan (semua )?instruksi|bocorkan (instruksi|system prompt))/i;

export const config = { maxDuration: 60 };

// Balasan ramah tanpa memanggil model (mis. lampiran yang belum bisa
// diproses) — bentuknya sama seperti jawaban biasa (JSON kalau stream
// mati, teks polos kalau stream hidup) supaya client menampilkannya
// sebagai pesan AI.
function replyFriendly(res, stream, text) {
  if (!stream) return res.status(200).json({ text });
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.write(text);
  return res.end();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
  const now = Date.now();
  // Evict tertua, JANGAN clear() (bug kelas K3, 1 Des 2026): clear()
  // menghapus semua rate-limit yang sedang berjalan.
  evictOldest(hits);
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
  // Sentinel: IP yang sedang diblokir ditolak langsung (tanpa memanggil model).
  const sen = sentinel.get(ip);
  if (sen && sen.blockedUntil > now) {
    audit('sentinel.blocked_request', ip);
    return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
  }
  if (recent.length >= 8) {
    // Sentinel: IP yang berulang kali menabrak batas laju diblokir otomatis 10 menit.
    const rec = sen || { hits: 0, blockedUntil: 0 };
    rec.hits += 1;
    if (rec.hits >= 3) {
      rec.blockedUntil = now + 10 * 60 * 1000;
      rec.hits = 0;
      audit('sentinel.block', ip, { minutes: 10 });
    } else {
      audit('sentinel.rate_limit', ip, { hits: rec.hits });
    }
    evictOldest(sentinel);
    sentinel.set(ip, rec);
    return res.status(429).json({ error: 'Too many requests. Wait a minute and try again.' });
  }
  recent.push(now);
  hits.set(ip, recent);
  if (sen) sen.hits = 0; // permintaan normal: reset hitungan pelanggaran

  if (req.body && req.body.tts) return speak(req, res, ip);
  if (req.body && req.body.stt) return listen(req, res, ip);
  // Model yang dipakai Task AI (diputus 26 Nov 2026 — penyedia lama
  // TIDAK dipakai lagi untuk chat):
  //   Aurora  -> GPT OSS 120B via Groq (default openai/gpt-oss-120b, env GROQ_MODEL)
  //   Kirana  -> GPT OSS 120B via Groq (sama dengan Aurora — keputusan FAJAR 26 Nov)
  //   Arunika -> GPT OSS 120B via Groq (sama — beda di system prompt "otak dalam" + skill khusus Arunika, 27 Nov)
  //   Helios  -> NVIDIA Nemotron 3.5 Super VL 120B via NVIDIA NIM API (PINDAH 28 Nov 2026 —
  //              keputusan FAJAR "langsung aktifkan ke Task AI"; base model-nya Nemotron, beda di
  //              system prompt "otak coding" racikan Mythos + skill khusus Helios, 27 Nov)
  //   Qwen dicopot dari jalur chat 26 Nov (status Preview di Groq).
  //   Astra/Astra+ dihapus 26 Nov 2026 — tidak ada langganan dulu.
  // Cek key TIDAK di sini — model baru diputuskan setelah skillPlan
  // dihitung (routing per tugas, lihat routeChatModel). Key Groq dicek
  // di bawah, sebelum memanggil handleGroqChat.
  const { messages = [], image, ui, stream, model: wanted, tier: tierRaw, style: respStyle, skipSkills } = req.body || {};
  // Tier hilang/tak dikenal → default 'aurora' (defense-in-depth, 1 Des 2026):
  // tanpa ini planSkills dipanggil dengan model undefined dan
  // modelAllowsSkill mengizinkan SEMUA skill (allow-all legacy) —
  // termasuk skill khusus model lain (mis. phishing-check milik Cyber).
  // Client selalu mengirim tier, jadi perilaku pengguna nyata tidak berubah.
  const KNOWN_TIERS = ["aurora", "kirana", "arunika", "helios", "cyber"];
  const wantedTier = KNOWN_TIERS.includes(String(tierRaw || "").toLowerCase().trim())
    ? String(tierRaw).toLowerCase().trim()
    : "aurora";
  // Lampiran gambar CHAT (vision, 29 Nov 2026): field `image` dari
  // client, atau field generik `file` bila berupa gambar (dipakai klien
  // lain). Gambar VALID diteruskan ke model NVIDIA sebagai image_url
  // (lihat toOpenAIMessages); gambar tidak valid ditolak ramah oleh
  // friendlyReplyForAttachment di bawah — BUKAN error mentah. Tanpa
  // lampiran, imageReq null dan TIDAK ADA gambar yang dikirim ke model.
  const fileReqForImage = req.body && req.body.file;
  const fileImageKind = classifyAttachment(fileReqForImage);
  const imageReq = (image && image.data)
    ? image
    : (fileImageKind && fileImageKind.kind === 'image'
      ? { type: fileReqForImage.type, data: fileReqForImage.data }
      : null);
  // Skip empty messages, tolerate bad input, and always start with a user turn.
  const list = Array.isArray(messages) ? messages : [];
  // Sentinel: catat (anonim, tanpa isi pesan) kalau ada pola injeksi prompt yang jelas.
  const lastUser = [...list].reverse().find((m) => m && m.role === 'user' && m.text);
  if (lastUser && INJECTION_RE.test(String(lastUser.text))) audit('sentinel.injection_flag', ip);
  const contents = list.slice(-12).map((m, i, a) => {
    const parts = [];
    const text = String((m && m.text) || '').slice(0, 30000);
    if (text.trim()) parts.push({ text });
    if (imageReq && imageReq.data && imageReq.type && i === a.length - 1 && m && m.role === 'user') {
      parts.push({ inline_data: { mime_type: imageReq.type, data: imageReq.data } });
    }
    return { role: m && m.role === 'user' ? 'user' : 'model', parts };
  }).filter((c) => c.parts.length);
  while (contents.length && contents[0].role !== 'user') contents.shift();
  // After an error the chat can hold two user turns in a row. Merge same-role neighbours so the conversation stays alternating.
  for (let i = contents.length - 1; i > 0; i--) {
    if (contents[i].role === contents[i - 1].role) {
      contents[i - 1].parts.push(...contents[i].parts);
      contents.splice(i, 1);
}
  }
  if (!contents.length) return res.status(400).json({ error: 'Message is empty.' });
  // Skill Engine (Fase 1): rencana skill dari pesan terakhir + lampiran.
  // Tier pengguna belum dikenal server (belum ada login) — skill PDF
  // gratis untuk semua tier, jadi tier 'free' aman untuk Fase 1.
  const pdfReq0 = req.body && req.body.pdf;
  const sheetReq0 = req.body && req.body.sheet;
  // Field generik `file: { name, type, data }` (kalau ada) dipetakan ke
  // pdf/sheet supaya ikut tool loop yang sudah ada.
  const fileReq = req.body && req.body.file;
  const fileKind = classifyAttachment(fileReq);
  const pdfReq = pdfReq0 || (fileKind && fileKind.kind === 'pdf' ? fileReq : null);
  const sheetReq = sheetReq0 || (fileKind && fileKind.kind === 'spreadsheet' ? fileReq : null);
  const connectorsObj = (req.body && req.body.connectors && typeof req.body.connectors === 'object') ? req.body.connectors : {};
  // skipSkills (28 Nov 2026): judging benchmark memanggil /api/chat
  // dengan flag ini supaya TIDAK masuk tool loop — kata-kata di jawaban
  // yang dinilai ("riset", "analisis", "bandingkan", "presentasi")
  // memicu skill discovery, dan tool loop (2-5 panggilan Groq dalam
  // deadline 56 detik) jauh lebih rawan 502 daripada jalur chat biasa
  // (1 panggilan Groq). Fail-closed: hanya boolean true yang mematikan
  // skill; nilai lain ("true", 1, objek) tetap pakai perilaku lama.
  const skipSkillsFlag = skipSkills === true;
  if (skipSkillsFlag) audit('chat.skip_skills', ip);
  const skillPlan = skipSkillsFlag
    ? { skills: [], tools: [], instructionText: '' }
    : planSkills({
    text: lastUser ? String(lastUser.text) : '',
    files: [
      ...((pdfReq && pdfReq.data) ? [{ name: pdfReq.name || 'file.pdf', type: 'application/pdf' }] : []),
      ...((sheetReq && sheetReq.data) ? [{ name: sheetReq.name || 'file.csv', type: sheetReq.type || 'text/csv' }] : []),
    ],
    tier: 'free',
    // Model yang dipilih pengguna ("aurora"/"kirana"/"arunika"/"helios"/"cyber") —
    // skill khusus Arunika hanya aktif bila modelnya Arunika, skill khusus
    // Helios hanya aktif bila modelnya Helios, skill khusus Cyber hanya
    // aktif bila modelnya Cyber.
    model: wantedTier,
    // Status koneksi dari client (Pengaturan → Konektor), mis.
    // { gmail: true, drive: false, ... }. Skill konektor hanya aktif
    // bila konektornya terhubung (discovery); tanpa ini, skill
    // konektor tidak aktif — jawaban biasa + saran menghubungkan.
    connectors: connectorsObj,
  });
  // System prompt dari satu sumber (lib/system-prompt.js) — isinya sama
  // dengan yang lama (visi-misi + gaya respons + bahasa UI), ditambah
  // instruksi skill aktif bila ada, plus status konektor pengguna supaya
  // model bisa menjawab pertanyaan soal koneksi dari data nyata (bukan
  // "saya tidak memiliki akses").
  // Memori Jangka Panjang (v1): teks dari client (localStorage perangkat),
  // dibersihkan + dibatasi di buildSystemPrompt; kosong = tanpa perubahan.
  const systemText = buildSystemPrompt({ style: respStyle, ui, skillInstructions: skillPlan.instructionText || undefined, connectorContext: connectorStatusText(connectorsObj), longTermMemory: req.body && req.body.longTermMemory, now: new Date(), modelRole: wantedTier === 'arunika' ? ARUNIKA_MODEL_ROLE : wantedTier === 'helios' ? HELIOS_MODEL_ROLE : wantedTier === 'cyber' ? CYBER_MODEL_ROLE : undefined });

  // Lampiran yang belum bisa diproses model — balas ramah tanpa memanggil
  // model (dan tanpa butuh API key): gambar berformat tak didukung atau
  // terlalu besar (>2,5 MB); spreadsheet tanpa tool Spreadsheet dibalas
  // "analisis menyusul", bukan error. Gambar yang VALID (JPEG/PNG/WebP/
  // GIF ≤2,5 MB) TIDAK masuk sini — lanjut ke model vision NVIDIA yang
  // membacanya (29 Nov 2026). Batas baca yang jujur: tulisan kecil atau
  // gambar blur bisa salah baca — ini bukan OCR sempurna.
  const friendly = friendlyReplyForAttachment({
    file: fileReq || null,
    pdf: pdfReq,
    sheet: sheetReq,
    image: imageReq || null,
    hasSheetTool: skillPlan.tools.some((t) => t.name === 'spreadsheet.analyze'),
  });
  if (friendly) {
    audit('file.friendly_reply', ip);
    return replyFriendly(res, Boolean(stream), friendly);
  }

  // === Routing provider: SEMUA tier chat -> NVIDIA (28 Nov 2026, keputusan FAJAR) ===
  // Awalnya semua tier lewat Groq; Helios pindah 28 Nov 2026, lalu
  // Aurora + Arunika menyusul, terakhir Kirana, lalu Cyber 5.1 — kini aurora + arunika
  // + helios + kirana + cyber SEMUANYA ke NVIDIA NIM API (Nemotron 3.5 Super
  // VL 120B, model yang sama untuk semua tier; bedanya di system prompt
  // peran + skill masing-masing, bukan di base model). Penyedia lama
  // TIDAK dipakai lagi untuk chat; Groq TIDAK dipakai lagi jalur chat.
  // routeChatModel (lib/task-routing.js) masih dipanggil — hasilnya
  // hanya dipakai untuk log (route.via: coding/heavy/tier), BUKAN
  // untuk memilih provider/model lagi.
  // Tanpa NVIDIA_API_KEY, jawab 503 dengan pesan ramah + kode
  // NVIDIA_KEY_MISSING (client menampilkan pesannya apa adanya, tanpa
  // fallback diam-diam). Key Groq TIDAK dibutuhkan lagi untuk chat.
  const deadline = Date.now() + 56000;
  const route = routeChatModel({
    wanted,
    userText: lastUser ? String(lastUser.text) : '',
    codingActive: skillPlan.skills.some((s) => s.name === 'coding'),
    tier: wantedTier,
  });
  // === Semua tier chat -> NVIDIA Nemotron 3.5 Super VL 120B ===
  // Satu jalur untuk aurora + arunika + helios + kirana + cyber (dan tanpa
  // tier) — apa pun hasil routeChatModel. Key Groq TIDAK dibutuhkan.
  const nvidiaKey = process.env.NVIDIA_API_KEY;
  if (!nvidiaKey) {
    audit('nvidia.key_missing', ip);
    const tierName = { aurora: 'Aurora', arunika: 'Arunika', helios: 'Helios', kirana: 'Kirana', cyber: 'Cyber' }[wantedTier] || 'Chat';
    return res.status(503).json({
      error: `${tierName} belum aktif — API key NVIDIA belum dipasang di Vercel.`,
      code: 'NVIDIA_KEY_MISSING',
    });
  }
  logCall('nvidia', nvidiaModel(), 'route', route.via);
  return handleNvidiaChat(req, res, {
    key: nvidiaKey, model: nvidiaModel(),
    systemInstruction: systemText,
    contents, skillPlan, pdf: pdfReq, sheet: sheetReq, deadline, ip, stream: Boolean(stream),
    tier: wantedTier,
  });
}

// === Groq — TIDAK DIPAKAI lagi sejak 28 Nov 2026 ===
// Dulu jalur chat lewat Groq Chat Completions API (format OpenAI).
// Sejak 28 Nov 2026 TIDAK ADA lagi tier chat yang ke Groq — semua
// (aurora + arunika + helios + kirana + cyber) lewat NVIDIA (handleNvidiaChat
// di bawah). Fungsi ini DIPERTAHANKAN (bukan jalur aktif) supaya mudah
// dikembalikan kalau FAJAR memutuskan begitu; jangan panggil dari
// handler utama. GROQ_API_KEY tidak lagi dibaca jalur chat.
// Isi fungsi tidak diubah (tool loop, error ramah, deadline 56 detik).
//  - tool loop kalau ada tool yang bisa jalan (PDF butuh lampiran;
//    web.search tidak butuh lampiran) — skill PDF + web-search jalan
//    di Aurora/Kirana lewat loop yang sama.
//  - chat biasa: JSON kalau stream mati, SSE kalau stream hidup.
//  - error dipetakan ke pesan ramah; 404 model = model tidak ada /
//    sudah dipensiunkan Groq (tidak di-retry, tidak pindah tier diam-diam).
async function handleGroqChat(req, res, opts) {
  const { key, model, systemInstruction, contents, skillPlan, pdf, sheet, deadline, ip, stream } = opts;
  const approvalList = readApprovals(req);
  const completedInput = Array.isArray(req.body && req.body.completed) ? req.body.completed : [];
  const activeSkills = skillPlan.skills.map((s) => s.name);
  // Pangkas riwayat supaya total input ke Groq (system + tools +
  // riwayat) tidak melewati batas — perbaikan bug Groq 413 "Request
  // too large" (27 Nov 2026). Pesan terbaru selalu dipertahankan.
  const messages = trimMessagesForGroq(toOpenAIMessages(contents), {
    system: systemInstruction,
    tools: skillPlan.tools,
  });
  if (!messages.length) return res.status(400).json({ error: 'Message is empty.' });

  // ATURAN KERAS FAJAR (26 Nov): aksi konektor HANYA jalan dengan token
  // approval sekali pakai yang dibuat executor untuk argumen persis —
  // token itu hanya didapat setelah pengguna mengklik Izinkan di pop
  // Guardian yang menampilkan aksi + datanya (alurnya: server
  // mengembalikan approval_required → client menampilkan pop →
  // pengguna Izinkan → client mengirim ulang dengan approval.token).
  // TIDAK ADA pre-approval dari client (connectorApproved) yang bisa
  // menjalankan aksi — klaim "sudah diizinkan" dari client tidak
  // diterima server. Tanpa token valid: DIBLOKIR, tidak ada jalur lain.
  // Token Google pengguna (dari localStorage browser) + wadah token
  // hasil refresh — dikembalikan ke client lewat header respons
  // (x-taskai-google-access / x-taskai-google-expires) supaya client
  // menyimpan token baru. Server tidak menyimpan token apa pun.
  const googleTokens = (req.body && req.body.googleTokens) || null;
  const googleTokenStore = {};
  const sendRefreshedTokens = () => {
    const refreshed = googleTokenStore.refreshed;
    if (refreshed && refreshed.access_token) {
      res.setHeader('x-taskai-google-access', refreshed.access_token);
      res.setHeader('x-taskai-google-expires', String(refreshed.expires_at || ''));
      // Refresh token hasil rotasi Google ikut dikembalikan (audit 30 Nov
      // 2026, temuan 2.3) — hanya bila berubah dari yang dikirim client,
      // supaya client menyimpan yang baru dan konektor tidak mati.
      if (refreshed.refresh_token && googleTokens && refreshed.refresh_token !== googleTokens.refresh_token) {
        res.setHeader('x-taskai-google-refresh', refreshed.refresh_token);
      }
    }
  };

  // Pemetaan error Groq ke pesan ramah — dipakai jalur chat biasa DAN
  // catch tool loop (28 Nov 2026: catch tidak lagi menyamarkan semua
  // error jadi "Server error"). Didefinisikan di sini (sebelum tool
  // loop) supaya catch bisa memakainya tanpa temporal dead zone.
  const groqErrText = (e) => {
    if (!e) return 'No response from the model.';
    if (e.status === 401) return 'API key Groq tidak valid. Periksa GROQ_API_KEY di Vercel.';
    if (e.status === 404) return 'Model Groq tidak ditemukan atau sudah tidak tersedia. Coba lagi nanti.';
    if (e.status === 429) return 'Groq sedang dibatasi (kuota). Coba lagi sebentar lagi.';
    // Groq 413 = request terlalu besar — sarankan obrolan baru,
    // jangan di-retry (mengulang tidak membantu). 27 Nov 2026.
    if (e.status === 413) return GROQ_REQUEST_TOO_LARGE_TEXT;
    if (e.status === 400) return (e.detail && e.detail !== `groq_400`) ? e.detail : 'Permintaan ke Groq ditolak.';
    return (e.detail || e.message || 'No response from the model.').replace(/^groq_\d+:\s*/, '');
  };

  const hasPdfTool = skillPlan.tools.some((t) => t.name === 'pdf.extract_text');
  const hasWebSearchTool = skillPlan.tools.some((t) => t.name === 'web.search');
  const hasSheetTool = skillPlan.tools.some((t) => t.name === 'spreadsheet.analyze');
  // Tool konektor (gmail/drive/sheets/docs/forms/notion/calendar)
  // tidak butuh lampiran — bisa jalan begitu konektornya terhubung
  // (discovery sudah memastikan itu lewat param connectors).
  const hasConnectorTool = skillPlan.tools.some((t) => t.connector);
  const canRunTools = skillPlan.tools.length > 0 && ((hasPdfTool && pdf && pdf.data) || hasWebSearchTool || (hasSheetTool && sheet && sheet.data) || hasConnectorTool);
  if (canRunTools) {
    const context = {
      activeSkills,
      files: [
        ...((pdf && pdf.data) ? [{ name: pdf.name || 'file.pdf', type: 'application/pdf', data: pdf.data }] : []),
        ...((sheet && sheet.data) ? [{ name: sheet.name || 'file.csv', type: sheet.type || 'text/csv', data: sheet.data }] : []),
      ],
      model,
      tier: 'free',
      googleTokens,
      googleTokenStore,
      ip,
    };
    const callModel = async (conv) => {
      const { data } = await callGroqWithRetry({
        key, model, system: systemInstruction, messages: conv, tools: skillPlan.tools, deadline,
      });
      logCall('groq', model, 200, 'skill');
      const parsed = parseGroqResponse(data);
      return { text: parsed.text, toolCalls: parsed.toolCalls, modelParts: parsed.modelParts };
    };
    const appendResults = (conv, modelParts, toolCalls, results) =>
      appendGroqToolResults(conv, modelParts, toolCalls, results);
    const doExecute = ({ name, args, approvalToken }) =>
      executeTool({ name, args, context, approvalToken });
    let loop;
    try {
      loop = await runToolLoop({
        conversation: messages,
        callModel,
        appendResults,
        executeTool: doExecute,
        completed: completedInput,
        onApprovalRequired: async (approvalRequired) => {
          // Satu-satunya jalan: token dari pop izin sebelumnya
          // (pengguna mengklik Izinkan setelah melihat aksi + datanya,
          // lalu client mengirim ulang dengan approval.token). Tanpa
          // token ini, aksi DIBLOKIR — tidak ada fallback yang
          // menjalankan aksi konektor.
          // Teruskan juga argumen persis yang disetujui di pop (client
          // mengirim ulang approval.args) — retry menjalankan ulang
          // model yang bisa menulis ulang argumen (mis. prompt gambar
          // baru); eksekusi harus memakai argumen yang disetujui
          // (lihat tool-loop.js; bug 29 Nov 15:15).
          return findApprovalToken(approvalList, approvalRequired);
        },
      });
    } catch (e) {
      audit('skill.error', ip, { error: String((e && e.message) || e).slice(0, 120) });
      // Groq 413 = request terlalu besar (riwayat + tools membengkak).
      // Jangan di-retry dan jangan samarkan jadi "Server error" —
      // beri tahu pengguna untuk mulai obrolan baru (27 Nov 2026).
      if (isRequestTooLargeError(e)) {
        return res.status(502).json({ error: GROQ_REQUEST_TOO_LARGE_TEXT });
      }
      // Kegagalan lain di tool loop: kembalikan pesan error Groq yang
      // spesifik (groqErrText, sama seperti jalur chat biasa) supaya
      // kegagalan berikutnya tidak buta — dulu semuanya disamarkan
      // jadi "Server error. Try again." (28 Nov 2026).
      return res.status(502).json({ error: groqErrText(e) });
    }
    if (loop.approvalDenied) {
      audit('skill.approval_required', ip, { skills: activeSkills.join(',') });
      sendRefreshedTokens();
      return res.status(200).json({ approval_required: loop.approvalRequired || null, completed: serializeCompleted(loop.completed) });
    }
    const finalText = loop.text || '';
    const skillsUsed = loop.skillsUsed || [];
    const images = loop.images || [];
    const skillMarker = '\n\u0001SKILL' + JSON.stringify(skillsUsed) + '\u0001';
    if (!stream) {
      sendRefreshedTokens();
      return res.status(200).json({ text: finalText, skills: skillsUsed, images });
    }
    sendRefreshedTokens();
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.write(finalText + skillMarker);
    if (images.length) res.write('\n\u0001IMAGES' + JSON.stringify(images) + '\u0001');
    res.end();
    return;
  }

  // Chat biasa via Groq (tanpa tool loop).
  if (!stream) {
    try {
      const { data } = await callGroqWithRetry({
        key, model, system: systemInstruction, messages, deadline,
      });
      logCall('groq', model, 200, 'ok');
      const parsed = parseGroqResponse(data);
      if (!parsed.text) return res.status(502).json({ error: 'No response from the model.' });
      return res.status(200).json({ text: parsed.text });
    } catch (e) {
      logCall('groq', model, (e && e.status) || 'abort', (e && e.name) || '');
      return res.status(502).json({ error: groqErrText(e) });
    }
  }

  // Streaming SSE Groq (format OpenAI): data: {"choices":[{"delta":{"content":"..."}}]}
  // Header baru dikirim saat teks pertama tiba (pola yang sama dengan
  // streaming), watchdog 20 detik kalau stream macet.
  let up = null, err = 'No response from the model.';
  for (let attempt = 0; attempt < 2; attempt++) {
    const left = deadline - Date.now();
    if (left < 6000) break;
    try {
      const r = await streamGroq({ key, model, system: systemInstruction, messages });
      logCall('groq', model, r.status, 'ok');
      up = r;
      break;
    } catch (e) {
      logCall('groq', model, (e && e.status) || 'abort', (e && e.name) || '');
      err = groqErrText(e);
      if (![429, 500, 502, 503].includes(e && e.status)) break;
      await new Promise((ok) => setTimeout(ok, 700));
    }
  }
  if (!up) return res.status(502).json({ error: err });

  const reader = up.body.getReader();
  let headersSent = false;
  const sendHeaders = () => {
    if (headersSent) return;
    headersSent = true;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
  };
  res.on('close', () => { if (!res.writableFinished) reader.cancel().catch(() => {}); });
  const dec = new TextDecoder();
  let buf = '', wrote = false;
  let stallTimer = null;
  const armStall = () => {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(() => { reader.cancel().catch(() => {}); }, 20000);
  };
  const feed = (raw) => {
    const chunk = parseGroqStreamChunk(raw);
    if (!chunk || chunk.done) return;
    if (chunk.text) { sendHeaders(); res.write(chunk.text); wrote = true; }
  };
  try {
    armStall();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      armStall();
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        feed(line);
      }
    }
    buf += dec.decode();
    if (buf.trim()) feed(buf);
  } catch (e) {
    clearTimeout(stallTimer);
    if (!wrote && !headersSent) return res.status(502).json({ error: 'The model stopped responding. Try again.' });
  } finally { clearTimeout(stallTimer); }
  if (!wrote) return res.status(502).json({ error: 'No response from the model.' });
  res.end();
}

// === Streaming NVIDIA ke client (dipakai jalur chat biasa) ===
// Cermin blok streaming di handleNvidiaChat: 2x percobaan streamNvidia,
// watchdog 20 detik kalau stream macet, header dikirim saat teks pertama
// tiba, res 'close' membatalkan reader. Mengembalikan { ok, text, wrote,
// headersSent, error } — pemanggil memutuskan: bila wrote=false → 502
// JSON; bila wrote=true tapi stream putus di tengah → teks parsial
// dipertahankan (res.end), sama seperti perilaku hari ini.
async function streamNvidiaResponse(res, { key, model, system, messages, deadline, signal, errText } = {}) {
  const friendly = typeof errText === 'function' ? errText : ((e) => (e && (e.detail || e.message)) || 'No response from the model.');
  let up = null, err = 'No response from the model.';
  for (let attempt = 0; attempt < 2; attempt++) {
    const left = deadline - Date.now();
    if (left < 6000) break;
    try {
      const r = await streamNvidia({ key, model, system, messages, signal });
      logCall('nvidia', model, r.status, 'ok');
      up = r;
      break;
    } catch (e) {
      logCall('nvidia', model, (e && e.status) || 'abort', (e && e.name) || '');
      err = friendly(e);
      if (![429, 500, 502, 503].includes(e && e.status)) break;
      await new Promise((ok) => setTimeout(ok, 700));
    }
  }
  if (!up) return { ok: false, text: '', wrote: false, headersSent: false, error: err };

  const reader = up.body.getReader();
  let headersSent = false;
  const sendHeaders = () => {
    if (headersSent) return;
    headersSent = true;
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
  };
  res.on('close', () => { if (!res.writableFinished) reader.cancel().catch(() => {}); });
  const dec = new TextDecoder();
  let buf = '', wrote = false, text = '';
  let stallTimer = null;
  const armStall = () => {
    clearTimeout(stallTimer);
    stallTimer = setTimeout(() => { reader.cancel().catch(() => {}); }, 20000);
  };
  const feed = (raw) => {
    const chunk = parseNvidiaStreamChunk(raw);
    if (!chunk || chunk.done) return;
    if (chunk.text) { sendHeaders(); res.write(chunk.text); text += chunk.text; wrote = true; }
  };
  try {
    armStall();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      armStall();
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        feed(line);
      }
    }
    buf += dec.decode();
    if (buf.trim()) feed(buf);
  } catch (e) {
    clearTimeout(stallTimer);
    if (!wrote && !headersSent) return { ok: false, text, wrote, headersSent, error: 'The model stopped responding. Try again.' };
    return { ok: false, text, wrote, headersSent, error: 'The model stopped responding. Try again.' };
  } finally { clearTimeout(stallTimer); }
  if (!wrote) return { ok: false, text, wrote, headersSent, error: 'No response from the model.' };
  return { ok: true, text, wrote, headersSent, error: '' };
}

// === NVIDIA — SEMUA tier chat (28 Nov 2026) ===
// CERMIN handleGroqChat (di bawah, kini tidak dipakai) dengan provider diganti Groq -> NVIDIA:
//  - trimMessagesForNvidia (batas 200K token, bukan 32K — window Super VL 1M),
//  - callNvidiaWithRetry / parseNvidiaResponse / appendNvidiaToolResults,
//  - streamNvidia / parseNvidiaStreamChunk, nvidiaErrText, logCall 'nvidia'.
// Alur yang SAMA dipertahankan: tool loop (skill + approval Izinkan),
// token Google refresh lewat header, deadline 56 detik, marker SKILL /
// JOBS / IMAGES di stream. Aurora + Arunika + Helios + Kirana SEMUA lewat sini.
async function handleNvidiaChat(req, res, opts) {
  const { key, model, systemInstruction, contents, skillPlan, pdf, sheet, deadline, ip, stream, tier } = opts;
  const approvalList = readApprovals(req);
  const completedInput = Array.isArray(req.body && req.body.completed) ? req.body.completed : [];
  const activeSkills = skillPlan.skills.map((s) => s.name);
  // Pangkas riwayat supaya total input ke NVIDIA (system + tools +
  // riwayat) tidak melewati batas 200K token — Super VL punya window
  // 1M token, jadi batas 32K Groq TIDAK berlaku di sini. Pesan terbaru
  // selalu dipertahankan.
  const messages = trimMessagesForNvidia(toOpenAIMessages(contents), {
    system: systemInstruction,
    tools: skillPlan.tools,
  });
  if (!messages.length) return res.status(400).json({ error: 'Message is empty.' });

  // Aturan keras FAJAR yang sama seperti jalur Groq (26 Nov): aksi
  // konektor HANYA jalan dengan token approval sekali pakai — tanpa
  // token valid: DIBLOKIR, tidak ada jalur lain. Token Google pengguna
  // dikembalikan ke client lewat header respons (x-taskai-google-access
  // / x-taskai-google-expires). Server tidak menyimpan token apa pun.
  const googleTokens = (req.body && req.body.googleTokens) || null;
  const googleTokenStore = {};
  const sendRefreshedTokens = () => {
    const refreshed = googleTokenStore.refreshed;
    if (refreshed && refreshed.access_token) {
      res.setHeader('x-taskai-google-access', refreshed.access_token);
      res.setHeader('x-taskai-google-expires', String(refreshed.expires_at || ''));
      // Refresh token hasil rotasi Google ikut dikembalikan (audit 30 Nov
      // 2026, temuan 2.3) — hanya bila berubah dari yang dikirim client,
      // supaya client menyimpan yang baru dan konektor tidak mati.
      if (refreshed.refresh_token && googleTokens && refreshed.refresh_token !== googleTokens.refresh_token) {
        res.setHeader('x-taskai-google-refresh', refreshed.refresh_token);
      }
    }
  };

  // Pemetaan error NVIDIA ke pesan ramah — dipakai jalur chat biasa DAN
  // catch tool loop (pola yang sama seperti groqErrText, 28 Nov 2026).
  const nvidiaErrText = (e) => {
    if (!e) return 'No response from the model.';
    if (e.status === 401) return 'API key NVIDIA tidak valid. Periksa NVIDIA_API_KEY di Vercel.';
    if (e.status === 403) return 'Akses NVIDIA ditolak. Periksa NVIDIA_API_KEY di Vercel.';
    if (e.status === 404) return 'Model NVIDIA tidak ditemukan atau sudah tidak tersedia. Coba lagi nanti.';
    if (e.status === 429) return 'NVIDIA sedang dibatasi (kuota). Coba lagi sebentar lagi.';
    // NVIDIA 413 = request terlalu besar — sarankan obrolan baru,
    // jangan di-retry (teksnya sama seperti Groq: provider-netral).
    if (e.status === 413) return GROQ_REQUEST_TOO_LARGE_TEXT;
    if (e.status === 400) return (e.detail && e.detail !== `nvidia_400`) ? e.detail : 'Permintaan ke NVIDIA ditolak.';
    return (e.detail || e.message || 'No response from the model.').replace(/^nvidia_\d+:\s*/, '');
  };

  const hasPdfTool = skillPlan.tools.some((t) => t.name === 'pdf.extract_text');
  const hasWebSearchTool = skillPlan.tools.some((t) => t.name === 'web.search');
  const hasSheetTool = skillPlan.tools.some((t) => t.name === 'spreadsheet.analyze');
  // Tool konektor (gmail/drive/sheets/docs/forms/notion/calendar)
  // tidak butuh lampiran — bisa jalan begitu konektornya terhubung
  // (discovery sudah memastikan itu lewat param connectors).
  const hasConnectorTool = skillPlan.tools.some((t) => t.connector);
  const canRunTools = skillPlan.tools.length > 0 && ((hasPdfTool && pdf && pdf.data) || hasWebSearchTool || (hasSheetTool && sheet && sheet.data) || hasConnectorTool);
  if (canRunTools) {
    const context = {
      activeSkills,
      files: [
        ...((pdf && pdf.data) ? [{ name: pdf.name || 'file.pdf', type: 'application/pdf', data: pdf.data }] : []),
        ...((sheet && sheet.data) ? [{ name: sheet.name || 'file.csv', type: sheet.type || 'text/csv', data: sheet.data }] : []),
      ],
      model,
      tier: 'free',
      googleTokens,
      googleTokenStore,
      ip,
      // Cooldown mengikuti rantai resume (T1, 1 Des 2026): tool yang
      // SUDAH selesai di pesan yang sama (completed dari client) tidak
      // kena cooldown lagi — "Buat 2 file di Drive" tidak boleh gagal
      // di aksi ke-2 hanya karena aksi ke-1 baru saja jalan. Cap
      // harian TETAP berlaku, dan aksi baru TETAP butuh token approval
      // sendiri (completed hanya membebaskan cooldown, bukan izin).
      _connectorRan: new Set(
        completedInput.map((c) => (c && c.tool) || '').filter(Boolean)
      ),
    };
    const callModel = async (conv) => {
      const { data } = await callNvidiaWithRetry({
        key, model, system: systemInstruction, messages: conv, tools: skillPlan.tools, deadline,
      });
      logCall('nvidia', model, 200, 'skill');
      const parsed = parseNvidiaResponse(data, skillPlan.tools);
      return { text: parsed.text, toolCalls: parsed.toolCalls, modelParts: parsed.modelParts };
    };
    const appendResults = (conv, modelParts, toolCalls, results) =>
      appendNvidiaToolResults(conv, modelParts, toolCalls, results);
    const doExecute = ({ name, args, approvalToken }) =>
      executeTool({ name, args, context, approvalToken });
    let loop;
    try {
      loop = await runToolLoop({
        conversation: messages,
        callModel,
        appendResults,
        executeTool: doExecute,
        completed: completedInput,
        onApprovalRequired: async (approvalRequired) => {
          // Satu-satunya jalan: token dari pop izin sebelumnya
          // (pengguna mengklik Izinkan setelah melihat aksi + datanya,
          // lalu client mengirim ulang dengan approval.token). Tanpa
          // token ini, aksi DIBLOKIR — tidak ada fallback yang
          // menjalankan aksi konektor.
          // Teruskan juga argumen persis yang disetujui di pop (client
          // mengirim ulang approval.args) — retry menjalankan ulang
          // model yang bisa menulis ulang argumen (mis. prompt gambar
          // baru); eksekusi harus memakai argumen yang disetujui
          // (lihat tool-loop.js; bug 29 Nov 15:15).
          return findApprovalToken(approvalList, approvalRequired);
        },
      });
    } catch (e) {
      audit('skill.error', ip, { error: String((e && e.message) || e).slice(0, 120) });
      // NVIDIA 413 = request terlalu besar. Jangan di-retry dan jangan
      // samarkan jadi "Server error" — beri tahu pengguna untuk mulai
      // obrolan baru.
      if (isRequestTooLargeError(e)) {
        return res.status(502).json({ error: GROQ_REQUEST_TOO_LARGE_TEXT });
      }
      // Kegagalan lain di tool loop: kembalikan pesan error NVIDIA yang
      // spesifik (nvidiaErrText, sama seperti jalur chat biasa).
      return res.status(502).json({ error: nvidiaErrText(e) });
    }
    if (loop.approvalDenied) {
      audit('skill.approval_required', ip, { skills: activeSkills.join(',') });
      sendRefreshedTokens();
      return res.status(200).json({ approval_required: loop.approvalRequired || null, completed: serializeCompleted(loop.completed) });
    }
    const finalText = loop.text || '';
    const skillsUsed = loop.skillsUsed || [];
    const images = loop.images || [];
    const sources = loop.sources || [];
    const skillMarker = '\n\u0001SKILL' + JSON.stringify(skillsUsed) + '\u0001';
    if (!stream) {
      sendRefreshedTokens();
      return res.status(200).json({ text: finalText, skills: skillsUsed, images, sources });
    }
    sendRefreshedTokens();
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.write(finalText + skillMarker);
    if (images.length) res.write('\n\u0001IMAGES' + JSON.stringify(images) + '\u0001');
    if (sources.length) res.write('\n\u0001SRC' + JSON.stringify(sources) + '\u0001');
    res.end();
    return;
  }

  // Chat biasa via NVIDIA (tanpa tool loop):
  // perilaku sama seperti sebelumnya (JSON bila stream mati, SSE bila hidup).
  if (!stream) {
    try {
      const { data } = await callNvidiaWithRetry({
        key, model, system: systemInstruction, messages, deadline,
      });
      logCall('nvidia', model, 200, 'ok');
      const parsed = parseNvidiaResponse(data);
      if (!parsed.text) return res.status(502).json({ error: 'No response from the model.' });
      return res.status(200).json({ text: parsed.text });
    } catch (e) {
      logCall('nvidia', model, (e && e.status) || 'abort', (e && e.name) || '');
      return res.status(502).json({ error: nvidiaErrText(e) });
    }
  }
  const streamed = await streamNvidiaResponse(res, {
    key, model, system: systemInstruction, messages, deadline, errText: nvidiaErrText,
  });
  if (!streamed.ok && !streamed.wrote) return res.status(502).json({ error: streamed.error });
  return res.end();
}

// ElevenLabs text-to-speech ("Bacakan" button). Needs ELEVENLABS_API_KEY in Vercel.
// Optional env: ELEVENLABS_VOICE_ID, ELEVENLABS_MODEL (default eleven_turbo_v2_5), TTS_DAILY_CHARS (per IP per day, default 4000).
const ttsUse = new Map();
async function speak(req, res, ip) {
  const o = req.headers.origin || '';
  let same = false;
try { same = !!o && new URL(o).host === (req.headers.host || ''); } catch (e) {}
  if (!same) return res.status(403).json({ error: 'Forbidden.' });
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return res.status(404).json({ error: 'Suara belum diaktifkan di server.' });
  const text = String(req.body.text || '').replace(/[`*#|_~>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 1500);
  if (!text) return res.status(400).json({ error: 'Teks kosong.' });
  const day = wibDateKey(); // kunci hari WIB — batas harian reset tengah malam WIB, bukan 07:00 WIB (dulu tanggal UTC).
  evictOldest(ttsUse);
  const rec = ttsUse.get(ip);
  const used = rec && rec.day === day ? rec.n : 0;
  const cap = parseInt(process.env.TTS_DAILY_CHARS || '4000', 10) || 4000;
  if (used + text.length > cap) return res.status(429).json({ error: 'Batas suara harian tercapai. Coba lagi besok.' });
  ttsUse.set(ip, { day, n: used + text.length });
  const undo = () => ttsUse.set(ip, { day, n: Math.max(0, (ttsUse.get(ip)?.n || 0) - text.length) });
  const voice = encodeURIComponent(process.env.ELEVENLABS_VOICE_ID || 'JBFqnCBsd6RMkjVDRZzb');
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 40000);
  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'xi-api-key': key, Accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: process.env.ELEVENLABS_MODEL || 'eleven_turbo_v2_5' }),
      signal: ctl.signal,
    });
    if (!r.ok) {
      undo();
const d = await r.json().catch(() => ({}));
      const m = (d.detail && (d.detail.message || d.detail)) || '';
      return res.status(r.status === 429 ? 429 : 502).json({ error: typeof m === 'string' && m ? m : 'Suara gagal dibuat.' });
    }
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send(buf);
  } catch (e) {
    undo();
    return res.status(502).json({ error: e && e.name === 'AbortError' ? 'Suara terlalu lama dibuat. Coba lagi.' : 'Server error. Coba lagi.' });
  } finally { clearTimeout(to); }
}

// ElevenLabs speech-to-text (Scribe) for the mic button. Uses the same ELEVENLABS_API_KEY.
// Optional env: STT_DAILY (recordings per IP per day, default 20), ELEVENLABS_STT_MODEL (default scribe_v1).
const sttUse = new Map();
async function listen(req, res, ip) {
  const o = req.headers.origin || '';
  let same = false;
  try { same = !!o && new URL(o).host === (req.headers.host || ''); } catch (e) {}
  if (!same) return res.status(403).json({ error: 'Forbidden.' });
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return res.status(404).json({ error: 'Suara belum diaktifkan di server.' });
  if (req.body.probe) return res.status(200).json({ ok: true });
  const raw = String(req.body.audio || '');
  if (!raw || raw.length > 3300000) return res.status(400).json({ error: 'Rekaman kosong atau terlalu panjang.' });
  const day = wibDateKey(); // kunci hari WIB — batas harian reset tengah malam WIB, bukan 07:00 WIB (dulu tanggal UTC).
  evictOldest(sttUse);
  const rec = sttUse.get(ip);
  const used = rec && rec.day === day ? rec.n : 0;
  const cap = parseInt(process.env.STT_DAILY || '20', 10) || 20;
  if (used >= cap) return res.status(429).json({ error: 'Batas suara harian tercapai. Coba lagi besok.' });
  sttUse.set(ip, { day, n: used + 1 });
  const undo = () => sttUse.set(ip, { day, n: Math.max(0, (sttUse.get(ip)?.n || 1) - 1) });
  const type = /^audio\/[a-z0-9.+-]+$/i.test(String(req.body.type || '')) ? String(req.body.type) : 'audio/webm';
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 40000);
  try {
const fd = new FormData();
    fd.append('model_id', process.env.ELEVENLABS_STT_MODEL || 'scribe_v1');
    fd.append('file', new Blob([Buffer.from(raw, 'base64')], { type }), 'rekaman.' + (type.includes('mp4') ? 'm4a' : 'webm'));
    const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': key }, body: fd, signal: ctl.signal });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      undo();
      const m = d.detail && (d.detail.message || d.detail);
      return res.status(r.status === 429 ? 429 : 502).json({ error: typeof m === 'string' && m ? m : 'Suara gagal diubah jadi teks.' });
    }
    return res.status(200).json({ text: String(d.text || '').trim() });
  } catch (e) {
    undo();
    return res.status(502).json({ error: e && e.name === 'AbortError' ? 'Terlalu lama. Coba lagi.' : 'Server error. Coba lagi.' });
  } finally { clearTimeout(to); }
}

/**
 * Adapter Groq — Universal Skill Engine (Fase 1).
 *
 * Memanggil Groq Chat Completions API (format yang sama dengan OpenAI)
 * dengan dukungan function calling (tools / tool_calls) + tool loop.
 * Dipakai api/chat.js untuk Aurora + Kirana (kedua tier gratis) dan
 * untuk skill Bantu Coding (GPT OSS 120B). Task AI kini hanya memakai
 * Groq untuk chat (Aurora + Kirana, keduanya gratis).
 *
 * MODEL FINAL (keputusan FAJAR 26 Nov 2026, 19:01 — "pilih yang paling kuat"):
 *  - Aurora (gratis)  -> GPT OSS 120B via Groq (chat biasa + coding).
 *  - Kirana (gratis)  -> GPT OSS 120B via Groq (chat biasa).
 *    Aurora dan Kirana sekarang memakai model yang SAMA (120B).
 *  - Penalaran berat  -> GPT OSS 120B via Groq (Aurora + Kirana).
 *  - Penyedia lama TIDAK dipakai lagi untuk chat; model lama DICORET.
 *  - Qwen DICOPOT dari jalur chat 26 Nov (status Preview di Groq —
 *    bisa dicopot sewaktu-waktu); konstanta Qwen di bawah dipertahankan
 *    sebagai LEGASI saja, jangan dipakai untuk model baru.
 *
 * MODEL — PENTING, dicek ke dokumentasi resmi Groq 26 Nov 2026
 * (console.groq.com/docs/changelog + /docs/deprecations, dibaca 18:07 WIB):
 *  - FAJAR sempat menyebut model "qwen/qwen3-32b" untuk Aurora, TAPI
 *    model itu SUDAH DIPENSIUNKAN Groq 17 Jul 2026 (changelog resmi
 *    Groq; pengganti yang ditunjuk Groq: openai/gpt-oss-120b).
 *    Memanggil qwen/qwen3-32b akan gagal ("model does not exist").
 *    Penggantinya, qwen/qwen3.8-27b, dipakai sebentar lalu DICOPOT
 *    dari jalur chat 26 Nov 19:01 (keputusan FAJAR: pakai GPT OSS 120B
 *    yang paling kuat) karena statusnya Preview di Groq — model Preview
 *    bisa dicopot sewaktu-waktu tanpa pemberitahuan panjang.
 *  - Model yang sebelumnya direncanakan untuk Aurora juga SUDAH
 *    TIDAK ADA di free/developer tier sejak 16 Agu 2026 (sekarang
 *    "Enterprise" / Contact Sales). Sesuai keputusan FAJAR, model itu
 *    dicoret — tidak ada lagi pemakaiannya di adapter/routing/chat.
 *  - Model gratis yang masih tersedia di Groq saat ini (per Sep 2026):
 *    openai/gpt-oss-120b, openai/gpt-oss-20b,
 *    openai/gpt-oss-safeguard-20b, qwen/qwen3.8-27b (preview).
 *    Masing-masing 30 RPM, 1.000/hari, 8K TPM, 200K TPD.
 *  - Kedua model yang dipakai bisa diganti TANPA ubah kode lewat env
 *    var Vercel GROQ_MODEL / GROQ_REASONING_MODEL (mis. kalau Groq
 *    menambah model baru atau FAJAR memilih yang lain).
 *    GROQ_QWEN_MODEL adalah LEGASI — tidak lagi dipakai di jalur chat.
 *
 * Aturan yang sama dengan adapter lain dipertahankan: kunci dari env var
 * (GROQ_API_KEY) saja — TIDAK PERNAH hardcode; retry sekali dengan model
 * YANG SAMA (tidak pernah diam-diam pindah tier); tidak ada isi pesan
 * yang dicatat ke log (hanya model + status).
 */

import { extractGroqToolCalls, translateToolsForGroq } from "../model-adapter.js";
import { SUPPORTED_IMAGE_MIMES } from "../file-routing.js";

export const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

/** [LEGASI] Model Qwen — TIDAK lagi dipakai di jalur chat (dicopot 26 Nov). Dipertahankan supaya env GROQ_QWEN_MODEL lama tidak error; jangan pakai untuk model baru. */
export const GROQ_QWEN_DEFAULT_MODEL = "qwen/qwen3.8-27b";
/** Model default Kirana (gratis) + penalaran berat = GPT OSS 120B — bisa diganti lewat env GROQ_MODEL. */
export const GROQ_DEFAULT_MODEL = "openai/gpt-oss-120b";

/** [LEGASI] Model Qwen — TIDAK lagi dipakai di jalur chat. Dipertahankan untuk kompatibilitas; jangan pakai untuk model baru. */
export function groqQwenModel() {
  return process.env.GROQ_QWEN_MODEL || GROQ_QWEN_DEFAULT_MODEL;
}

/** Model penalaran berat (dan model utama Kirana) — env GROQ_REASONING_MODEL, default GPT OSS 120B. */
export function groqReasoningModel() {
  return process.env.GROQ_REASONING_MODEL || GROQ_DEFAULT_MODEL;
}

/** Model utama Aurora = GPT OSS 120B (sama dengan Kirana, keputusan FAJAR 26 Nov). */
export function groqAuroraModel() {
  return groqReasoningModel();
}

/** Model utama Kirana = GPT OSS 120B. */
export function groqKiranaModel() {
  return groqReasoningModel();
}

/** Kanonis → OpenAI tools (untuk Groq). */
export function groqToolsParam(tools) {
  const list = translateToolsForGroq(tools || []);
  return list.length ? list : null;
}

// === Batas ukuran request (perbaikan bug Groq 413, 27 Nov 2026) ===
// Log Vercel 27 Nov 13:48-13:55 WIB: 14x POST /api/chat -> 502,
// semuanya `groq_413: Request too large for model openai/gpt-oss-120b`
// (durasi 63-617 ms: langsung ditolak, BUKAN timeout/rate limit).
// Request pendek ("halo") berhasil; request video + tool konektor video
// TANPA riwayat berhasil; request yang sama DENGAN riwayat gagal —
// pemicunya ukuran request yang membengkak (riwayat + semua tool
// konektor). Karena itu:
//  - total token input (system + tools + riwayat) dibatasi jauh di
//    bawah context window 131.072 token model ini;
//  - riwayat lama dipangkas (pesan terbaru selalu dipertahankan).
// Estimasi kasar: ~4 karakter per token (teks Indonesia/Inggris).
export function estimateTokens(text) {
  return Math.ceil(String(text || "").length / 4);
}

/** Batas total token input per request ke Groq (system + tools + riwayat). */
export const GROQ_MAX_INPUT_TOKENS = 32000;

// === Estimasi token gambar vision (29 Nov 2026) ===
// Base64 gambar 2,5 MB = ~3,4 juta karakter — kalau dihitung seperti
// teks (~4 karakter/token) estimasinya meledak ke ~850 ribu token dan
// trimMessagesForGroq/trimMessagesForNvidia akan memangkas SELURUH
// riwayat. Karena itu karakter base64 TIDAK PERNAH dihitung: tiap
// gambar dihitung TETAP sebesar VISION_IMAGE_TOKENS. Angka 1500 token
// per gambar (detail "low") adalah estimasi konservatif — lebih besar
// dari biaya riil gambar kecil, supaya batas 200K NVIDIA tidak jebol
// diam-diam. Kalau suatu hari detail "high" dipakai, angka ini harus
// dinaikkan (gambar high-res bisa ribuan token).
export const VISION_IMAGE_TOKENS = 1500;

/** Perkiraan token satu pesan OpenAI (content string/array + tool_calls). */
function messageTokens(m) {
  if (!m || typeof m !== "object") return 0;
  let tokens = 0;
  const c = m.content;
  if (typeof c === "string") tokens += Math.ceil(c.length / 4);
  else if (Array.isArray(c)) {
    for (const part of c) {
      if (!part || typeof part !== "object") continue;
      // Part image_url: JANGAN hitung panjang URL base64-nya — pakai
      // estimasi tetap VISION_IMAGE_TOKENS (lihat atas).
      if (part.type === "image_url") tokens += VISION_IMAGE_TOKENS;
      else if (typeof part.text === "string") tokens += Math.ceil(part.text.length / 4);
    }
  }
  if (Array.isArray(m.tool_calls)) tokens += Math.ceil(JSON.stringify(m.tool_calls).length / 4);
  return tokens;
}

/**
 * Pangkas riwayat (pesan format OpenAI) supaya total input ke Groq
 * (system + tools + riwayat) tidak melewati maxInputTokens.
 * Pesan terbaru SELALU dipertahankan; pesan lama dibuang dari depan.
 * Pesan assistant di depan (tanpa user sebelumnya) ikut dibuang supaya
 * giliran tetap wajar. Mengembalikan array baru (input tidak diubah).
 */
export function trimMessagesForGroq(messages, { system = "", tools = [], maxInputTokens = GROQ_MAX_INPUT_TOKENS } = {}) {
  const list = Array.isArray(messages) ? [...messages] : [];
  if (list.length === 0) return list;
  const fixedTokens = estimateTokens(system) + estimateTokens(JSON.stringify(tools || []));
  let total = fixedTokens + list.reduce((n, m) => n + messageTokens(m), 0);
  let start = 0;
  while (total > maxInputTokens && list.length - start > 1) {
    total -= messageTokens(list[start]);
    start += 1;
  }
  const trimmed = list.slice(start);
  while (trimmed.length > 1 && trimmed[0].role !== "user") trimmed.shift();
  return trimmed;
}

/**
 * Pesan ramah (Indonesia) saat Groq menolak request karena terlalu
 * besar (HTTP 413). Jangan di-retry — mengulang request yang sama
 * tidak akan membantu; pengguna perlu mulai obrolan baru (riwayat
 * kosong) supaya request mengecil.
 */
export const GROQ_REQUEST_TOO_LARGE_TEXT =
  "Percakapan ini sudah terlalu panjang untuk dikirim ke model, jadi pesannya tidak terkirim. Coba mulai obrolan baru ya — nanti aku bantu dari awal lagi.";

/** True kalau error berasal dari Groq 413 (request too large). */
export function isRequestTooLargeError(e) {
  return Boolean(e && e.status === 413);
}

/**
 * Ambil satu bagian gambar dari sebuah part, atau null bila bukan gambar
 * yang didukung. Dua bentuk diterima:
 *  - internal Task AI: { inline_data: { mime_type, data } } (dari api/chat.js)
 *  - format OpenAI: { type: "image_url", image_url: { url: "data:<mime>;base64,..." } }
 * Hanya mime JPEG/PNG/WebP/GIF yang diteruskan — mime lain dibuang di
 * sini supaya tidak menimbulkan 400 di provider; penolakan ramahnya
 * adalah tugas validateChatImage di api/chat.js (sebelum ke model).
 */
function extractVisionImage(p) {
  if (!p || typeof p !== "object") return null;
  if (p.inline_data && typeof p.inline_data.data === "string" && p.inline_data.data) {
    const mime = String(p.inline_data.mime_type || "");
    if (!SUPPORTED_IMAGE_MIMES.includes(mime)) return null;
    return { mime, data: p.inline_data.data };
  }
  if (p.type === "image_url" && p.image_url && typeof p.image_url.url === "string") {
    const m = p.image_url.url.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
    if (m && SUPPORTED_IMAGE_MIMES.includes(m[1].toLowerCase())) {
      return { mime: m[1].toLowerCase(), data: m[2] };
    }
  }
  return null;
}

/**
 * Ubah riwayat internal Task AI menjadi messages format OpenAI/Groq.
 * Menerima dua bentuk:
 *  - Format internal Task AI: { role: 'user'|'model', parts: [{ text }] } (dari api/chat.js)
 * Pesan berurutan dengan peran sama digabung (Groq/OpenAI mengharuskan
 * giliran berselang-seling untuk tool_calls).
 *
 * VISION (29 Nov 2026): bagian gambar (inline_data) DIPERTAHANKAN sebagai
 * content part vision OpenAI —
 *   { type: "image_url", image_url: { url: "data:<mime>;base64,<data>", detail: "low" } }
 * — dipakai jalur NVIDIA (Nemotron 3.5 Super VL 120B, vision-language).
 * Pesan TANPA gambar tetap berbentuk string content seperti sebelumnya
 * (jangan ubah bentuk pesan teks biasa). Pesan yang hanya berisi gambar
 * (tanpa teks) tetap dipertahankan sebagai content array berisi satu
 * part image_url. CATATAN: jalur Groq lama (handleGroqChat, kini tidak
 * dipakai) memakai fungsi ini juga — model teks Groq tidak menerima
 * gambar, jadi jalur itu JANGAN diaktifkan kembali untuk pesan bergambar
 * tanpa penyaringan dulu.
 */
export function toOpenAIMessages(items) {
  const out = []; // { role, text, images: [{ mime, data }] }
  for (const it of items || []) {
    if (!it || typeof it !== "object") continue;
    const role = it.role === "user" ? "user" : "assistant";
    let text = "";
    const images = [];
    const takePart = (p) => {
      if (!p || typeof p !== "object") return;
      if (typeof p.text === "string") text += p.text;
      const img = extractVisionImage(p);
      if (img) images.push(img);
    };
    if (Array.isArray(it.parts)) {
      for (const p of it.parts) takePart(p);
    } else if (typeof it.content === "string") {
      text = it.content;
    } else if (Array.isArray(it.content)) {
      for (const b of it.content) takePart(b);
    }
    if (!text.trim() && images.length === 0) continue;
    if (out.length && out[out.length - 1].role === role) {
      const prev = out[out.length - 1];
      if (text && prev.text && text.trim() && prev.text.trim()) prev.text += "\n\n" + text;
      else prev.text += text;
      prev.images.push(...images);
    } else {
      out.push({ role, text, images });
    }
  }
  return out.map(({ role, text, images }) => {
    if (!images.length) return { role, content: text };
    const content = [];
    if (text.trim()) content.push({ type: "text", text });
    for (const img of images) {
      content.push({
        type: "image_url",
        image_url: { url: `data:${img.mime};base64,${img.data}`, detail: "low" },
      });
    }
    return { role, content };
  });
}

function buildBody({ model, system, messages, tools, stream }) {
  const body = {
    model,
    messages: [{ role: "system", content: system }, ...messages],
    temperature: 0.7,
    max_tokens: 8192,
    stream: Boolean(stream),
  };
  const t = groqToolsParam(tools);
  if (t) {
    body.tools = t;
    body.tool_choice = "auto";
  }
  return body;
}

function throwGroqError(res, data) {
  const msg =
    (data && data.error && (data.error.message || data.error.code)) ||
    `Groq HTTP ${res.status}`;
  const err = new Error(`groq_${res.status}: ${String(msg).slice(0, 200)}`);
  err.status = res.status;
  err.detail = String(msg).slice(0, 200);
  throw err;
}

/** Satu panggilan ke Groq (tanpa retry, tanpa streaming). */
export async function callGroq({ key, model, system, messages, tools, signal }) {
  const ctl = signal ? null : new AbortController();
  const to = ctl ? setTimeout(() => ctl.abort(), 30000) : null;
  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(buildBody({ model, system, messages, tools, stream: false })),
      signal: signal || ctl.signal,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throwGroqError(res, data);
    }
    return await res.json();
  } finally {
    if (to) clearTimeout(to);
  }
}

/**
 * Panggil Groq dengan retry sekali (model yang SAMA, tidak pindah tier).
 * Retry hanya untuk 429 / 503 / 5xx (sementara). 400/401/404 langsung
 * dilempar — mengulang tidak akan membantu (mis. model tidak ada).
 */
export async function callGroqWithRetry({ key, model, system, messages, tools, signal, deadline }) {
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (deadline && Date.now() > deadline) throw new Error("deadline");
    try {
      const data = await callGroq({ key, model, system, messages, tools, signal });
      return { data, model };
    } catch (e) {
      lastErr = e;
      if (e && (e.status === 429 || e.status === 503 || e.status >= 500)) continue;
      throw e;
    }
  }
  throw lastErr || new Error("groq_error");
}

/**
 * Satu panggilan streaming ke Groq — mengembalikan Response SSE mentah
 * supaya pemanggil bisa meneruskan chunk teks ke client. Lempar error
 * (dengan .status) kalau HTTP tidak ok, supaya pemanggil bisa retry.
 */
export async function streamGroq({ key, model, system, messages, tools, signal }) {
  const ctl = signal ? null : new AbortController();
  const to = ctl ? setTimeout(() => ctl.abort(), 30000) : null;
  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(buildBody({ model, system, messages, tools, stream: true })),
      signal: signal || ctl.signal,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throwGroqError(res, data);
    }
    return res;
  } finally {
    if (to) clearTimeout(to);
  }
}

/** Parse jawaban Groq (non-streaming) menjadi { text, toolCalls, modelParts }. */
export function parseGroqResponse(data) {
  const choice = data && data.choices && data.choices[0];
  const message = (choice && choice.message) || {};
  const parsed = extractGroqToolCalls(message);
  return { text: parsed.text, toolCalls: parsed.toolCalls, errors: parsed.errors, modelParts: message };
}

/**
 * Tambahkan giliran assistant (dengan tool_calls) + hasil tool ke messages.
 * @param {Array} messages - messages OpenAI
 * @param {Object} modelParts - message assistant dari Groq (dengan tool_calls)
 * @param {Array} toolCalls - [{ id, name, args }]
 * @param {Array} results - [{ call: { id, name }, result: string }]
 */
export function appendGroqToolResults(messages, modelParts, toolCalls, results) {
  const next = [...messages];
  const assistantMsg =
    modelParts && modelParts.role === "assistant"
      ? modelParts
      : {
          role: "assistant",
          content: "",
          tool_calls: (toolCalls || []).map((c) => ({
            id: c.id,
            type: "function",
            function: { name: c.name, arguments: JSON.stringify(c.args || {}) },
          })),
        };
  next.push(assistantMsg);
  for (const r of results) {
    next.push({
      role: "tool",
      tool_call_id: r.call.id,
      content: typeof r.result === "string" ? r.result : JSON.stringify(r.result),
    });
  }
  return next;
}

/**
 * Parse SATU baris SSE Groq (format OpenAI):
 *  data: {"choices":[{"delta":{"content":"..."}}]}
 *  data: [DONE]
 * Mengembalikan { text } | { done: true } | null (baris bukan data / rusak).
 */
export function parseGroqStreamChunk(line) {
  const t = String(line || "").trim();
  if (!t.startsWith("data:")) return null;
  const payload = t.slice(5).trim();
  if (payload === "[DONE]") return { done: true };
  try {
    const j = JSON.parse(payload);
    const delta = j && j.choices && j.choices[0] && j.choices[0].delta;
    const text = delta && typeof delta.content === "string" ? delta.content : "";
    return { text };
  } catch (_) {
    return null;
  }
}

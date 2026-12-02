/**
 * Adapter NVIDIA — SEMUA tier chat Task AI (28 Nov 2026).
 *
 * Helios pindah duluan 28 Nov 2026 (keputusan FAJAR: "langsung aktifkan
 * ke Task AI"), lalu Aurora + Arunika menyusul, terakhir Kirana, lalu Cyber 5.1 — kini
 * aurora + arunika + helios + kirana + cyber SEMUANYA memakai NVIDIA Nemotron
 * 3.5 Super VL 120B via NVIDIA NIM API (build.nvidia.com) sebagai base
 * model, model yang SAMA untuk semua tier. Bedanya ada di system prompt
 * peran + skill masing-masing, bukan di base model. TIDAK ADA lagi tier
 * chat yang ke Groq; GROQ_API_KEY tidak lagi dibutuhkan untuk chat.
 * Groq-adapter tetap ada sebagai pustaka format OpenAI (dipakai adapter
 * ini) + routeChatModel (hasilnya kini hanya dipakai untuk log).
 *
 * ENDPOINT (dicek ke halaman resmi model ini, build.nvidia.com/nvidia/
 * nemotron-3.5-super-vl-120b-a12b, dibaca 28 Nov 2026 20:23 WIB + docs
 * docs.api.nvidia.com/nim/reference/llm-apis):
 *  - POST https://integrate.api.nvidia.com/v1/chat/completions
 *  - OpenAI-compatible Chat Completions (sama seperti Groq) — header
 *    Authorization: Bearer <NVIDIA_API_KEY> (key "nvapi-..." dari
 *    build.nvidia.com), model "nvidia/nemotron-3.5-super-vl-120b-a12b".
 *  - Contoh resmi model ini: temperature=1, top_p=0.95, max_tokens=16384,
 *    stream=True, parallel_tool_calls=True, seed=42, dan
 *    extra_body={"chat_template_kwargs": {"enable_thinking": True}}.
 *    extra_body di SDK OpenAI = field top-level di body HTTP, jadi di
 *    sini dikirim sebagai "chat_template_kwargs" top-level (bukan
 *    "extra_body"). Model ini menalar secara default; reasoning
 *    dikembalikan di field terpisah (reasoning_content) dan SENGAJA
 *    tidak ditampilkan ke pengguna — hanya content final yang dibaca
 *    (lihat parseNvidiaResponse / parseNvidiaStreamChunk).
 *
 * VISION (29 Nov 2026, BAGIAN 1 — mock-tested, BELUM terverifikasi live):
 * model ini VISION-LANGUAGE — lampiran gambar chat kini dikirim ke
 * NVIDIA sebagai content part image_url (detail "low") lewat
 * toOpenAIMessages (lihat groq-adapter); pesan tanpa gambar tetap
 * string content. Estimasi token gambar: TETAP 1500 token/gambar
 * (bukan hitungan karakter base64) supaya riwayat tidak terpotong
 * habis — lihat VISION_IMAGE_TOKENS di groq-adapter. Apakah NIM
 * menerima field detail:"low" dan format ini BELUM terverifikasi
 * live (bagian 2 / tes live FAJAR yang membuktikan).
 *
 * Aturan yang sama dengan adapter Groq dipertahankan: kunci dari env var
 * (NVIDIA_API_KEY) saja — TIDAK PERNAH hardcode; retry sekali dengan
 * model YANG SAMA (tidak pernah diam-diam pindah tier/model); tidak ada
 * isi pesan yang dicatat ke log (hanya model + status).
 * Batas gratis akun FAJAR (terlihat di build.nvidia.com 28 Nov 2026):
 * API User Verified, hingga 40 request/menit. Kunci dibuat 28 Nov 2026,
 * berlaku sampai 28 Mei 2027 (NVIDIABuild-Autogen-02).
 */

import { extractGroqToolCalls, translateToolsForGroq } from "../model-adapter.js";
import { trimMessagesForGroq, estimateTokens, VISION_IMAGE_TOKENS } from "./groq-adapter.js";

export const NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";

/** Base model SEMUA tier chat = Nemotron 3.5 Super VL 120B — bisa diganti lewat env NVIDIA_MODEL. */
export const NVIDIA_DEFAULT_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b";

/** Model chat (sama untuk aurora + arunika + helios + kirana + cyber) — env NVIDIA_MODEL, default Nemotron 3.5 Super VL 120B. */
export function nvidiaModel() {
  return process.env.NVIDIA_MODEL || NVIDIA_DEFAULT_MODEL;
}

// Kunci JSON Schema yang TIDAK diterima NVIDIA NIM (diduga — NIM hanya
// menerima subset ala OpenAI strict: type, description, enum, properties,
// required, items, anyOf). Kunci yang sama sebagian sudah terbukti
// ditolak Gemini (lihat sanitizeForGemini di model-adapter.js).
const NIM_UNSAFE_SCHEMA_KEYS = new Set([
  "additionalProperties",
  "format",
  "$schema",
  "$ref",
  "const",
  "examples",
  "default",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "minLength",
  "maxLength",
  "minimum",
  "maximum",
  "multipleOf",
  "pattern",
]);

/**
 * Hapus kunci skema yang tidak diterima NIM (rekursif, tanpa mengubah
 * objek asli). Validasi server (validateToolArgs) tetap memakai skema
 * kanonis ASLI, jadi keamanan tidak berubah — yang dibersihkan hanya
 * salinan yang dikirim ke model.
 */
function stripNimUnsafeKeys(value) {
  if (Array.isArray(value)) return value.map(stripNimUnsafeKeys);
  if (!value || typeof value !== "object") return value;
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (NIM_UNSAFE_SCHEMA_KEYS.has(k)) continue;
    out[k] = stripNimUnsafeKeys(v);
  }
  return out;
}

/**
 * Perbaikan 400 #5 (29 Nov 2026) — NAMA TOOL. Aturan OpenAI yang
 * dipakai NVIDIA (dok NVIDIA sendiri merujuk ke dok OpenAI untuk
 * parameter tool): nama function HANYA boleh a-z, A-Z, 0-9, underscore,
 * dash, maks 64 karakter — pola ^[a-zA-Z0-9_-]{1,64}$. TITIK DILARANG
 * (nama seperti "multi_tool_use.parallel" ditolak 400). SEMUA tool
 * Task AI memakai titik (web.search, writing.create_docx,
 * pptx.create_file, gmail.send, ...) — Groq longgar jadi dulu lolos,
 * NIM ketat jadi ditolak 400. Maka: kirim nama versi NIM (titik jadi
 * underscore), lalu petakan kembali ke nama kanonis saat model
 * mengembalikan tool call — eksekutor tetap memakai nama kanonis.
 * Pemetaan balik memakai daftar tool yang BENAR-BENAR dikirim
 * (eksak, bukan tebak-tebakan) — nama yang tidak ada di daftar
 * dibiarkan apa adanya (eksekutor akan melaporkannya unknown tool).
 */
export function toNimToolName(name) {
  return String(name || "").replace(/\./g, "_");
}

function fromNimToolName(name, tools) {
  const list = Array.isArray(tools) ? tools : [];
  for (const t of list) {
    const canonical = t && (t.name || (t.function && t.function.name));
    if (canonical && toNimToolName(canonical) === name) return canonical;
  }
  return name;
}

/** Kanonis → OpenAI tools (untuk NVIDIA NIM — format sama seperti Groq). */
export function nvidiaToolsParam(tools) {
  const list = translateToolsForGroq(tools || []);
  if (!list.length) return null;
  // Perbaikan 400 #3+#4 (29 Nov 2026): parallel_tool_calls=false SAJA
  // tidak cukup — retest live 5 soal di deploy DWrPgiXQzumVx2j8 tetap
  // 400 semua; hapus additionalProperties:false SAJA juga tidak cukup
  // (retest 5 soal di deploy D5YJCcokJwxTFGy4yhR74ToNmJFv tetap 400);
  // hapus tool_choice DITOLAK FAJAR ("cari cara lain aja"). Bukti
  // pendukung: ketiga tool pemicu 400 (web.search, writing.create_docx,
  // pptx.create_file) semuanya membawa minLength/maxLength/minimum/
  // maximum/const — di luar subset strict yang diterima NIM. Satu
  // variabel per tes: bersihkan SEMUA kunci skema di luar subset itu.
  // Perbaikan 400 #5: nama tool juga diubah ke versi NIM (lihat atas).
  return list.map((t) => ({
    ...t,
    function: {
      ...t.function,
      name: toNimToolName(t.function.name),
      parameters: stripNimUnsafeKeys(t.function.parameters),
    },
  }));
}

// === Batas ukuran request (Super VL: context window 1 JUTA token) ===
// Groq membatasi total input ke 32.000 token (perbaikan bug 413, 27 Nov
// 2026) karena window-nya 131.072 token. Super VL punya window 1.000.000
// token, jadi batas 32K TIDAK berlaku di sini — dipakai batas 200.000
// token: jauh lebih longgar (riwayat panjang tetap muat), tapi tetap
// dibatasi supaya payload + waktu respons tidak membengkak tanpa batas
// (deadline Vercel 56 detik tetap berlaku).
// Estimasi kasar: ~4 karakter per token (teks Indonesia/Inggris).
// Gambar TIDAK dihitung dari karakter base64 — lihat VISION_IMAGE_TOKENS.
export { estimateTokens, VISION_IMAGE_TOKENS };

/** Batas total token input per request ke NVIDIA (system + tools + riwayat). */
export const NVIDIA_MAX_INPUT_TOKENS = 200000;

/**
 * Pangkas riwayat (pesan format OpenAI) supaya total input ke NVIDIA
 * (system + tools + riwayat) tidak melewati maxInputTokens.
 * Algoritma sama seperti trimMessagesForGroq (pesan terbaru selalu
 * dipertahankan; pesan lama dibuang dari depan) — hanya batasnya yang
 * jauh lebih besar (200K, bukan 32K).
 */
export function trimMessagesForNvidia(messages, { system = "", tools = [], maxInputTokens = NVIDIA_MAX_INPUT_TOKENS } = {}) {
  return trimMessagesForGroq(messages, { system, tools, maxInputTokens });
}

function buildBody({ model, system, messages, tools, stream }) {
  const body = {
    model,
    messages: [{ role: "system", content: system }, ...messages],
    // Default resmi model ini (contoh di halaman build.nvidia.com):
    // temperature=1, top_p=0.95, max_tokens=16384.
    temperature: 1,
    top_p: 0.95,
    max_tokens: 16384,
    stream: Boolean(stream),
    // Penalaran (thinking) aktif — sesuai contoh resmi model ini.
    // (extra_body di SDK OpenAI = field top-level di body HTTP.)
    chat_template_kwargs: { enable_thinking: true },
  };
  const t = nvidiaToolsParam(tools);
  if (t) {
    body.tools = t;
    body.tool_choice = "auto";
    // NVIDIA NIM (hosted) hanya mendukung SATU tool-call sekaligus —
    // tanpa ini, request tool-loop ditolak 400 (terbukti 28 Nov 2026:
    // B05/B07/B17/B18/B30 gagal 5/5 di Aurora+Kirana, semua soal
    // pemicu tool; chat biasa 32/32 sukses).
    body.parallel_tool_calls = false;
  }
  return body;
}

function throwNvidiaError(res, data) {
  const msg =
    (data && data.error && (data.error.message || data.error.code)) ||
    `NVIDIA HTTP ${res.status}`;
  const err = new Error(`nvidia_${res.status}: ${String(msg).slice(0, 200)}`);
  err.status = res.status;
  err.detail = String(msg).slice(0, 200);
  throw err;
}

/** Satu panggilan ke NVIDIA (tanpa retry, tanpa streaming). */
export async function callNvidia({ key, model, system, messages, tools, signal, deadline }) {
  const ctl = signal ? null : new AbortController();
  // Batas non-stream (T10, 1 Des 2026): dulu 30 detik paksa — Super VL
  // dengan thinking sering butuh lebih, dan abort 30 detik tidak pernah
  // di-retry. Ikat ke deadline request (56 detik): maks 50 detik,
  // sisakan 3 detik untuk merangkai respons; tanpa deadline, 50 detik;
  // minimum 10 detik supaya retry masih punya waktu.
  const timeoutMs = deadline
    ? Math.min(50000, Math.max(10000, deadline - Date.now() - 3000))
    : 50000;
  let timedOut = false;
  const to = ctl ? setTimeout(() => { timedOut = true; ctl.abort(); }, timeoutMs) : null;
  try {
    const res = await fetch(NVIDIA_URL, {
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
      throwNvidiaError(res, data);
    }
    return await res.json();
  } catch (e) {
    // Error HTTP dari throwNvidiaError (punya .status) diteruskan apa
    // adanya — jangan dibungkus jadi error jaringan.
    if (e && typeof e.status === "number") throw e;
    if (e && e.name === "AbortError") {
      // Abort dari pemanggil (signal luar) — JANGAN retry, itu
      // pembatalan yang disengaja. Abort lain (timer kami / jaringan)
      // boleh di-retry sekali (T10).
      if (signal && signal.aborted) throw e;
      const err = new Error(
        timedOut
          ? `NVIDIA terlalu lama merespons (lebih dari ${Math.round(timeoutMs / 1000)} detik). Coba lagi dengan pertanyaan yang lebih singkat.`
          : "Koneksi ke NVIDIA terputus. Coba lagi sebentar lagi."
      );
      err.code = timedOut ? "NVIDIA_TIMEOUT" : "NVIDIA_ABORTED";
      err.retryable = true;
      throw err;
    }
    // Gagal jaringan (fetch failed / ECONNRESET / socket hang up):
    // pesan ramah + boleh di-retry sekali (T10).
    const err = new Error("Tidak bisa terhubung ke NVIDIA. Coba lagi sebentar lagi.");
    err.retryable = true;
    err.cause = e;
    throw err;
  } finally {
    if (to) clearTimeout(to);
  }
}

/**
 * Panggil NVIDIA dengan retry sekali (model yang SAMA, tidak pindah tier).
 * Retry untuk 429 / 503 / 5xx (sementara) DAN untuk AbortError timeout /
 * gagal jaringan (T10, 1 Des 2026) — dulu keduanya langsung dilempar
 * tanpa retry. 400/401/404 langsung dilempar — mengulang tidak akan
 * membantu (mis. key tidak valid, model tidak ada). Batas gratis akun
 * ini 40 request/menit — 429 berarti batas itu yang kena, retry sekali
 * masih dalam batas wajar. Retry hanya bila masih ada waktu (sisakan
 * 8 detik sebelum deadline) supaya tidak menabrak batas Vercel 56 detik.
 */
export async function callNvidiaWithRetry({ key, model, system, messages, tools, signal, deadline }) {
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (deadline && Date.now() > deadline) {
      const err = new Error("Waktu habis sebelum NVIDIA sempat menjawab. Coba lagi dengan pertanyaan yang lebih singkat.");
      err.code = "NVIDIA_DEADLINE";
      throw err;
    }
    try {
      const data = await callNvidia({ key, model, system, messages, tools, signal, deadline });
      return { data, model };
    } catch (e) {
      lastErr = e;
      const retryable =
        e && (e.status === 429 || e.status === 503 || e.status >= 500 || e.retryable === true);
      const timeLeft = deadline ? deadline - Date.now() : Infinity;
      if (retryable && attempt === 0 && timeLeft > 8000) continue;
      throw e;
    }
  }
  throw lastErr || new Error("nvidia_error");
}

/**
 * Satu panggilan streaming ke NVIDIA — mengembalikan Response SSE mentah
 * supaya pemanggil bisa meneruskan chunk teks ke client. Lempar error
 * (dengan .status) kalau HTTP tidak ok, supaya pemanggil bisa retry.
 */
export async function streamNvidia({ key, model, system, messages, tools, signal }) {
  const ctl = signal ? null : new AbortController();
  const to = ctl ? setTimeout(() => ctl.abort(), 30000) : null;
  try {
    const res = await fetch(NVIDIA_URL, {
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
      throwNvidiaError(res, data);
    }
    return res;
  } finally {
    if (to) clearTimeout(to);
  }
}

/**
 * Parse jawaban NVIDIA (non-streaming) menjadi { text, toolCalls, modelParts }.
 * Format OpenAI-compatible — sama seperti Groq, jadi dipakai
 * extractGroqToolCalls. Field reasoning_content (hasil penalaran model)
 * SENGAJA diabaikan: hanya content final yang ditampilkan ke pengguna.
 */
export function parseNvidiaResponse(data, tools) {
  const choice = data && data.choices && data.choices[0];
  const message = (choice && choice.message) || {};
  const parsed = extractGroqToolCalls(message);
  // Perbaikan 400 #5: model mengembalikan nama versi NIM (underscore) —
  // petakan kembali ke nama kanonis supaya eksekutor menemukan tool-nya.
  const toolCalls = (parsed.toolCalls || []).map((c) => ({
    ...c,
    name: fromNimToolName(c.name, tools),
  }));
  return { text: parsed.text, toolCalls, errors: parsed.errors, modelParts: message };
}

/**
 * Tambahkan giliran assistant (dengan tool_calls) + hasil tool ke messages.
 * Sama seperti appendGroqToolResults (format OpenAI).
 */
export function appendNvidiaToolResults(messages, modelParts, toolCalls, results) {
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
            // Cabang darurat ini membangun ulang pesan assistant dari
            // toolCalls (kanonis) — kirim kembali sebagai nama versi NIM
            // supaya riwayat yang dikirim ke NVIDIA tetap konsisten.
            function: { name: toNimToolName(c.name), arguments: JSON.stringify(c.args || {}) },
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
 * Parse SATU baris SSE NVIDIA (format OpenAI, sama seperti Groq):
 *  data: {"choices":[{"delta":{"content":"..."}}]}
 *  data: [DONE]
 * Delta bisa membawa reasoning_content (penalaran) — diabaikan, hanya
 * delta.content yang diteruskan ke client.
 * Mengembalikan { text } | { done: true } | null (baris bukan data / rusak).
 */
export function parseNvidiaStreamChunk(line) {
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

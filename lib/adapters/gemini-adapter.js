/**
 * Adapter Gemini — Fase 1 Universal Skill Engine (proposal §4.2).
 *
 * Memanggil Gemini dengan dukungan function calling (functionDeclarations)
 * + tool loop. Dipakai api/chat.js saat ada skill aktif.
 *
 * Aturan yang sama dengan api/chat.js dipertahankan: kunci dari env var,
 * timeout, retry sekali dengan model cadangan, dan tidak ada isi pesan
 * yang dicatat ke log (hanya model + status).
 */

import { extractGeminiFunctionCalls, translateToolsForGemini } from "../model-adapter.js";

const GEMINI_URL = (model) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

export function geminiToolsParam(tools) {
  const { functionDeclarations } = translateToolsForGemini(tools || []);
  return functionDeclarations.length ? { functionDeclarations } : null;
}

/** Satu panggilan ke Gemini (tanpa retry). */
export async function callGemini({ key, model, systemInstruction, contents, tools, signal }) {
  // Kalau pemanggil tidak memberi signal, batasi sendiri 30 detik —
  // jangan biarkan fetch menggantung sampai Vercel mematikan fungsi.
  const ctl = signal ? null : new AbortController();
  const to = ctl ? setTimeout(() => ctl.abort(), 30000) : null;
  const body = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents,
    generationConfig: { temperature: 0.7, maxOutputTokens: 8192 },
  };
  const toolParam = geminiToolsParam(tools);
  if (toolParam) body.tools = toolParam;
  try {
    const res = await fetch(GEMINI_URL(model), {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
      signal: signal || ctl.signal,
    });
    if (!res.ok) {
      const err = new Error(`gemini_${res.status}`);
      err.status = res.status;
      try {
        const j = await res.json();
        err.detail = j && j.error && j.error.message;
      } catch (_) {}
      throw err;
    }
    const data = await res.json();
    return data;
  } finally {
    if (to) clearTimeout(to);
  }
}

/**
 * Panggil Gemini dengan fallback model cadangan (3.7 <-> 3.8).
 * Pada 400, coba sekali lagi dengan model cadangan TANPA thinkingConfig
 * (tidak ada di sini) — tools tetap dipertahankan.
 */
export async function callGeminiWithFallback({ key, main, backup, systemInstruction, contents, tools, signal, deadline }) {
  const models = [main, backup].filter(Boolean);
  let lastErr = null;
  for (const model of models) {
    if (Date.now() > deadline) throw new Error("deadline");
    try {
      const data = await callGemini({ key, model, systemInstruction, contents, tools, signal });
      return { data, model };
    } catch (e) {
      lastErr = e;
      if (e && e.status === 400) continue; // coba model cadangan
      if (e && (e.status === 429 || e.status === 503 || e.status >= 500)) continue;
      throw e;
    }
  }
  throw lastErr || new Error("gemini_error");
}

/** Parse jawaban Gemini menjadi { text, toolCalls, modelParts }. */
export function parseGeminiResponse(data) {
  const candidate = data && data.candidates && data.candidates[0];
  const modelParts = (candidate && candidate.content && candidate.content.parts) || [];
  const parsed = extractGeminiFunctionCalls(candidate);
  return { text: parsed.text, toolCalls: parsed.toolCalls, errors: parsed.errors, modelParts };
}

/**
 * Tambahkan giliran model (dengan functionCall) + hasil function ke contents.
 * @param {Array} contents
 * @param {Array} modelParts - parts jawaban model (termasuk functionCall)
 * @param {Array} results - [{ call: { name }, result: string }]
 */
export function appendGeminiToolResults(contents, modelParts, toolCalls, results) {
  const next = [...contents];
  next.push({ role: "model", parts: modelParts && modelParts.length ? modelParts : [{ text: "" }] });
  const parts = results.map((r) => ({
    functionResponse: {
      name: r.call.name,
      response: { result: typeof r.result === "string" ? r.result : JSON.stringify(r.result) },
    },
  }));
  next.push({ role: "function", parts });
  return next;
}

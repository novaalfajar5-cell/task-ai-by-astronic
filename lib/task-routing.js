/**
 * Routing model per tugas — keputusan FAJAR 26 Nov 2026.
 *
 * CATATAN 28 Nov 2026: fungsi ini (routeChatModel) MASIH ADA dan
 * diuji, tapi hasilnya kini HANYA dipakai untuk log (route.via) di
 * api/chat.js — BUKAN lagi untuk memilih provider/model. Semua tier
 * chat (aurora + arunika + helios + kirana + cyber) kini ke NVIDIA Nemotron
 * 3.5 Super VL 120B; tidak ada lagi tier chat yang ke Groq. Komentar
 * di bawah ini menjelaskan perilaku LAMA (zaman Groq) dan dibiarkan
 * sebagai dokumentasi fungsi ini, bukan jalur chat aktif.
 *
 * Berlaku untuk Aurora + Kirana + Arunika + Helios + Cyber (semua tier gratis, lewat Groq).
 * Task AI kini punya lima model gratis ini — Astra/Astra+ dihapus
 * 26 Nov 2026 (FAJAR: tidak ada langganan dulu).
 *
 * MODEL FINAL (diputus 26 Nov, 19:01 — FAJAR: "pilih yang paling kuat",
 * ditambah Arunika 5.2 pada 27 Nov 2026, ditambah Helios 5.5 pada 27 Nov 2026):
 *  Aurora + Kirana + Arunika + Helios SAMA-SAMA memakai GPT OSS 120B via Groq
 *  (openai/gpt-oss-120b, Production, gratis 1.000/hari).
 *  Arunika beda di PERILAKU (system prompt "otak dalam" + skill khusus
 *  Arunika), bukan di model yang dipanggil — tidak ada Claude API key.
 *  Helios beda di PERILAKU (system prompt "otak coding" racikan Mythos
 *  + skill khusus Helios), bukan di model yang dipanggil — tidak ada
 *  Claude API key, dan Helios BUKAN Claude Mythos asli.
 *  Qwen DICOPOT dari jalur chat 26 Nov karena statusnya Preview di
 *  Groq (Groq bisa mencopot model Preview sewaktu-waktu tanpa
 *  pemberitahuan panjang; Qwen 3.2 dicopot Jul 2026, Qwen 3.6 dicopot
 *  Sep 2026 — Qwen 3.8 satu-satunya yang tersisa, dan itu pun Preview).
 *
 * Aturan (berlaku untuk Aurora + Kirana + Arunika + Helios):
 *  1. Skill Bantu Coding aktif  -> GPT OSS 120B via Groq.
 *  2. Penalaran berat (riset kompleks, analisis panjang, penalaran
 *     multi-langkah)            -> GPT OSS 120B via Groq.
 *  3. Chat biasa                 -> model aktif (Aurora = GPT OSS 120B,
 *     Kirana = GPT OSS 120B).
 *  4. Tanpa model / model lama (mis. client cache masih mengirim ID
 *     model lama, termasuk ID Qwen) -> GPT OSS 120B (default).
 *     Penyedia lama TIDAK dipakai lagi untuk chat.
 *
 * Kunci dibaca dari GROQ_API_KEY yang sama (lewat groq-adapter);
 * file ini TIDAK pernah menyentuh key.
 */

import { groqReasoningModel } from "./adapters/groq-adapter.js";

/**
 * Apakah pesan terakhir menuntut penalaran/analisis mendalam?
 * Heuristik kata kunci — selaras dengan kategori "research" di
 * routeTask() client (index.html), ditambah penanda kedalaman
 * (mendalam / panjang / multi-langkah / kompleks).
 */
const HEAVY_RE =
  /(mendalam|penelitian|riset|analisis\s+(mendalam|panjang|komprehensif)|analisa\s+(mendalam|panjang)|multi[- ]langkah|bandingkan|evaluasi|strategi|kompleks|tesis|disertasi|kajian|tinjau(an)?|penalaran|pemikiran\s+mendalam|riset\s+mendalam)/i;

export function isHeavyReasoning(text) {
  return HEAVY_RE.test(String(text || ""));
}

/**
 * Pilih model Groq untuk satu request chat.
 * @param {Object} o
 * @param {string} [o.wanted] - model ID yang diminta client (MODELS[state.model].api).
 * @param {string} [o.userText] - pesan terakhir pengguna.
 * @param {string} [o.tier] - kunci tier client ("aurora"/"kirana"/"arunika"/"helios"/"cyber") — dipakai
 *   untuk membedakan pesan ramah Aurora vs Kirana vs Arunika vs Helios vs Cyber, karena
 *   kelimanya kini memakai model ID yang sama (openai/gpt-oss-120b).
 * @returns {{ model: string, via: 'coding'|'heavy'|'aurora'|'kirana'|'arunika'|'helios'|'cyber'|'default' }}
 *   via dipakai pemanggil untuk memilih pesan ramah kalau key belum ada.
 */
export function routeChatModel({ wanted, userText, codingActive, tier }) {
  if (codingActive) {
    return { model: groqReasoningModel(), via: "coding" };
  }
  if (isHeavyReasoning(userText)) {
    return { model: groqReasoningModel(), via: "heavy" };
  }
  if (typeof wanted === "string" && wanted.startsWith("qwen/")) {
    // ID Qwen lama (mis. qwen/qwen3-32b / qwen/qwen3.8-27b dari client
    // cache) — Qwen sudah dicopot dari jalur chat, dipetakan ke
    // GPT OSS 120B.
    return { model: groqReasoningModel(), via: "aurora" };
  }
  if (typeof wanted === "string" && wanted.startsWith("openai/")) {
    // Aurora + Kirana + Arunika + Helios + Cyber — GPT OSS 120B. Tier membedakan pesan ramah.
    return { model: groqReasoningModel(), via: tier === "aurora" ? "aurora" : tier === "arunika" ? "arunika" : tier === "helios" ? "helios" : tier === "cyber" ? "cyber" : "kirana" };
  }
  // Default (tanpa model / model lama dari client cache): GPT OSS 120B.
  return { model: groqReasoningModel(), via: "default" };
}

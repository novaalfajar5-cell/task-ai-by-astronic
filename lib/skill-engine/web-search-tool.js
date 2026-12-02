/**
 * Implementasi tool web.search — Fase 1 Universal Skill Engine.
 *
 * Mencari di web lewat provider pencarian (Tavily, atau mock untuk tes),
 * lalu mengembalikan hasil (judul, URL, cuplikan) sebagai DATA untuk model.
 * Model yang merangkum hasilnya — tool ini tidak menulis jawaban.
 *
 * Provider disuntikkan lewat context.searchProvider (tes memakai mock);
 * kalau tidak ada, dipakai TavilyProvider (baca key dari env var).
 */

import { TavilyProvider } from "./search-provider.js";
import { checkTavilyGlobalCap, recordTavilySearch } from "./connector-limits.js";

/**
 * Implementasi tool web.search untuk executor.
 * @param {Object} args - { query (wajib), maxResults? }
 * @param {Object} context - { searchProvider?, model?, tier? }
 * @returns {Promise<{ query, results: [{ title, url, snippet }], count }>}
 */
export async function webSearchToolImpl(args, context = {}) {
  const query = String((args && args.query) || "").trim();
  if (!query) {
    throw new Error("kata kunci pencarian tidak boleh kosong");
  }
  // Cap global Tavily (T5, 1 Des 2026): cek SEBELUM memanggil provider
  // supaya kuota bersama 1.000/bulan tidak habis tanpa jejak. Habis =
  // tolak dengan pesan jujur (bukan error mentah).
  const cap = checkTavilyGlobalCap();
  if (!cap.ok) throw new Error(cap.message);
  const maxResults = args && args.maxResults ? args.maxResults : 5;
  const provider = context.searchProvider || new TavilyProvider();
  const { results } = await provider.search({ query, maxResults });
  // Hanya pencarian yang BERHASIL yang dihitung ke kuota global.
  recordTavilySearch();
  const clean = (results || [])
    .filter((r) => r && r.url)
    .slice(0, maxResults)
    .map((r) => ({
      title: String(r.title || r.url),
      url: String(r.url),
      snippet: String(r.snippet || "").slice(0, 500),
    }));
  return { query, results: clean, count: clean.length };
}

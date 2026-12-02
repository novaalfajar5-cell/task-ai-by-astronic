/**
 * Provider pencarian — Fase 1 Universal Skill Engine (skill web-search).
 *
 * Antarmuka provider BISA DIGANTI tanpa mengubah skill atau tool:
 * provider apa pun cukup punya method
 *   search({ query, maxResults }) -> Promise<{ results: [{ title, url, snippet }] }>
 *
 * Provider yang tersedia:
 *  - TavilyProvider: provider asli yang direncanakan (free tier).
 *    Key dibaca dari env var TAVILY_API_KEY — FAJAR yang memasukkan
 *    nilainya di dashboard Vercel. TANPA key, tool memberi pesan ramah,
 *    bukan error mentah. Key TIDAK PERNAH ditulis di kode.
 *  - MockSearchProvider: untuk tes lokal — mengembalikan hasil yang
 *    sudah ditentukan, TANPA memanggil API nyata (aturan FAJAR).
 */

export const TAVILY_URL = "https://api.tavily.com/search";
export const SEARCH_TIMEOUT_MS = 15_000;
export const SEARCH_KEY_MISSING =
  "Pencarian web belum aktif — API key Tavily belum dipasang di Vercel.";

/**
 * Provider Tavily (https://tavily.com) — free tier 1.000 pencarian/bulan.
 */
export class TavilyProvider {
  constructor({ apiKey, fetchFn } = {}) {
    this.apiKey = apiKey !== undefined ? apiKey : process.env.TAVILY_API_KEY || "";
    this.fetchFn = fetchFn || fetch;
  }

  async search({ query, maxResults = 5 } = {}) {
    if (!this.apiKey) {
      throw new Error(SEARCH_KEY_MISSING);
    }
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), SEARCH_TIMEOUT_MS);
    try {
      const res = await this.fetchFn(TAVILY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: this.apiKey,
          query,
          max_results: maxResults,
          search_depth: "basic",
          include_answer: false,
        }),
        signal: ctl.signal,
      });
      if (!res.ok) {
        if (res.status === 401) {
          throw new Error("API key Tavily tidak valid. Periksa TAVILY_API_KEY di Vercel.");
        }
        if (res.status === 429) {
          throw new Error("Kuota pencarian web habis. Coba lagi nanti.");
        }
        throw new Error("Pencarian web gagal. Coba lagi sebentar lagi.");
      }
      const data = await res.json();
      const results = (data.results || []).map((r) => ({
        title: String(r.title || r.url || ""),
        url: String(r.url || ""),
        snippet: String(r.content || "").slice(0, 500),
      }));
      return { results };
    } catch (e) {
      if (e && e.name === "AbortError") {
        throw new Error("Pencarian web terlalu lama. Coba lagi.");
      }
      if (e && e.message && /Tavily|Kuota|Pencarian web/.test(e.message)) throw e;
      throw new Error("Pencarian web gagal. Coba lagi sebentar lagi.");
    } finally {
      clearTimeout(to);
    }
  }
}

/**
 * Provider mock untuk tes — hasil sudah ditentukan, tanpa API nyata.
 * @param {Array<{ title, url, snippet }>} canned - hasil yang dikembalikan
 */
export class MockSearchProvider {
  constructor(canned = []) {
    this.canned = canned;
    this.calls = [];
  }

  async search({ query, maxResults = 5 } = {}) {
    this.calls.push({ query, maxResults });
    return { results: this.canned.slice(0, maxResults) };
  }
}

/**
 * Buat provider berdasarkan nama. 'mock' hanya untuk tes; default 'tavily'.
 * Provider baru ditambahkan di sini — tool dan skill tidak perlu diubah.
 */
export function createSearchProvider({ provider = "tavily", canned, apiKey, fetchFn } = {}) {
  if (provider === "mock") return new MockSearchProvider(canned || []);
  return new TavilyProvider({ apiKey, fetchFn });
}

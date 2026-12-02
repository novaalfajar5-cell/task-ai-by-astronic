# Referensi: Provider Pencarian

File ini adalah referensi teknis untuk skill `web-search`. Instruksi
utama ada di `SKILL.md`.

## Provider

Provider pencarian bisa diganti tanpa mengubah skill atau tool:

- **Tavily** (dipakai sekarang, direncanakan): API `POST
  https://api.tavily.com/search` dengan `api_key`, `query`,
  `max_results`, `search_depth: "basic"`. Key dibaca dari env var
  `TAVILY_API_KEY` (FAJAR yang memasukkan di Vercel). Free tier:
  1.000 pencarian/bulan. Tanpa key, tool memberi pesan ramah.
- **Mock** (untuk tes): `MockSearchProvider` di
  `lib/skill-engine/search-provider.js` — mengembalikan hasil
  yang sudah ditentukan, tanpa memanggil API nyata.

Provider baru ditambahkan dengan membuat class yang punya method
`search({ query, maxResults })` dan mendaftarkannya di
`createSearchProvider()` — tool dan skill tidak perlu diubah.

## Batas dan perilaku

- Timeout per pencarian: 15 detik.
- Hasil maksimal: 10 per panggilan (default 5).
- Hasil berisi: judul, URL, dan cuplikan. Tidak ada isi halaman penuh.
- Kalau provider mengembalikan error (kuota habis, key salah, jaringan
  gagal), tool mengembalikan pesan ramah berbahasa Indonesia — bukan
  error mentah dari provider.

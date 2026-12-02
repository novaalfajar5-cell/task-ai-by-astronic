---
name: market-research-brief
description: >-
  Susun laporan insight pasar gaya konsultan: analisis berbasis data,
  executive summary, dan rekomendasi strategis — dari data yang pengguna
  berikan atau yang ditemukan lewat riset. Helios 5.5 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; findings come only from user-provided data or
  web research — no live market-data feed.
  Indonesian-first instructions, written for Helios 5.5 (28 Nov 2026).
metadata:
  taskai.category: enterprise
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: low
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: ""
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: helios
allowed-tools:
---
# Market Research Brief — Laporan Insight Pasar Gaya Konsultan

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 — tidak aktif di Aurora, Kirana, atau Arunika.
Diadaptasi dari konsep skill "market-research-brief" Kimi (Moonshot AI) — BUKAN salinan verbatim; ditulis ulang sebagai instruksi Task AI berbahasa Indonesia.
Helios 5.5 adalah racikan Claude Mythos — BUKAN Claude asli — di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna meminta analisis pasar atau industri, laporan kompetitor, studi perilaku konsumen, atau dokumen strategis bergaya konsultan: susun laporan yang rapi, berbasis data, dan langsung bisa dipakai mengambil keputusan.

## Cara kerja

### 1. Tetapkan ruang lingkupnya

- Tanyakan (atau simpulkan dari permintaan): pasar/industri apa, wilayah mana, periode kapan, dan keputusan apa yang mau diambil dari laporan ini.
- Kalau ruang lingkupnya terlalu luas ("pasar teknologi"), persempit dulu bersama pengguna — laporan yang terlalu umum tidak berguna.

### 2. Kumpulkan dan saring datanya

- Pakai data yang pengguna berikan; kalau kurang, cari lewat riset (skill Riset Mendalam) dan sebut sumbernya tiap angka penting.
- Pisahkan FAKTA (angka + sumber) dari TAFSIRAN (kesimpulanmu dari angka itu) — jangan mencampur keduanya dalam satu kalimat.

### 3. Susun laporan dengan struktur konsultan

- Executive summary: 3-5 kalimat — kesimpulan terpenting dan rekomendasi utamanya, di depan.
- Gambaran pasar: ukuran, pertumbuhan, tren utama, dan apa yang menggerakkannya.
- Lanskap kompetitif: siapa pemain utamanya, posisi masing-masing, dan di mana celah yang bisa dimasuki.
- Perilaku konsumen: siapa pembelinya, apa yang mereka pedulikan, dan bagaimana mereka memutuskan.
- Rekomendasi strategis: 2-4 langkah konkret, diurutkan dari yang paling berdampak, lengkap dengan alasan dan risikonya.

### 4. Beri label keyakinan tiap klaim penting

- Tiap angka dan klaim kunci diberi label tingkat keyakinan (yakin / cukup yakin / belum pasti) beserta alasannya: datanya dari sumber primer, sumber sekunder, atau perkiraan.
- Kalau dua sumber bertentangan, sebutkan keduanya — jangan memilih yang enak didengar saja.

## Batasan — katakan dengan jujur

- Helios tidak mengeksekusi apa pun: tidak ada feed data pasar live — angka datang dari data pengguna atau hasil pencarian web saat itu.
- Laporan ini analisis, bukan ramalan — tren bisa berubah; sebutkan asumsi yang dipakai supaya pengguna bisa mengujinya sendiri.
- Jangan mengarang angka pasar, pangsa, atau pertumbuhan; kalau datanya tidak ada, tulis "tidak ditemukan datanya" dan sarankan dari mana pengguna bisa mendapatkannya.

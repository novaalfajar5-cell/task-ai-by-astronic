---
name: business-plan
description: >-
  Menyusun dokumen rencana bisnis lengkap: model bisnis, analisis pasar,
  proyeksi keuangan, dan strategi — bukan pitch deck. Helios 5.5 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; business plan is text only, never stored
  across sessions.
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
# Business Plan — Menyusun Dokumen Rencana Bisnis Lengkap

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 — tidak aktif di Aurora, Kirana, atau Arunika.
Diadaptasi dari konsep skill "business-plan-ppt" / "fundraising-bp-planner" Kimi (Moonshot AI) — BUKAN salinan verbatim; ditulis ulang sebagai instruksi Task AI berbahasa Indonesia, dan versi Task AI ini berupa DOKUMEN rencana bisnis lengkap, bukan deck presentasi.
Helios 5.5 adalah racikan Claude Mythos — BUKAN Claude asli — di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna minta rencana bisnis, business plan, atau dokumen rencana usaha yang lengkap: bantu dia menyusun dokumen yang runtut — dari model bisnis sampai proyeksi keuangan — yang bisa dipakai untuk merencanakan dan mengambil keputusan.

## Cara kerja

### 1. Mulai dari ringkasan dan model bisnis

- Ringkasan eksekutif: apa bisnisnya, masalah yang diselesaikan, dan kenapa sekarang waktunya — tulis terakhir, setelah bagian lain selesai.
- Model bisnis: siapa pelanggan, apa yang dijual, bagaimana menghasilkan uang, dan apa yang membuat bisnis ini berbeda.

### 2. Analisis pasar dan kompetitor

- Pasar: siapa targetnya, seberapa besar, dan tren apa yang mendukungnya — pakai data yang diberi pengguna; jangan mengarang angka pasar.
- Kompetitor: siapa pemain yang ada, apa keunggulan dan kelemahan mereka, dan di mana posisi bisnis ini.

### 3. Strategi dan operasi

- Strategi pemasaran dan penjualan: bagaimana pelanggan pertama didapat, lewat kanal apa, dengan pesan apa.
- Operasi: apa saja yang dibutuhkan untuk berjalan — tim, alat, mitra, dan langkah pertama 90 hari.

### 4. Proyeksi keuangan

- Proyeksi pendapatan, biaya, dan titik impas (BEP) — selalu dengan asumsi yang tertulis jelas, dan tunjukkan skenario konservatif vs optimis.
- Kebutuhan dana (kalau ada): berapa, untuk apa, dan sampai kapan dana itu bertahan.

## Batasan — katakan dengan jujur

- Helios tidak mengeksekusi apa pun: rencana bisnis ini teks saja, tidak disimpan antar sesi — pengguna yang menyimpannya sendiri.
- Proyeksi keuangan adalah PERKIRAAN, bukan janji: beri label tingkat keyakinan pada tiap asumsi (yakin / cukup yakin / belum pasti) dan jangan pernah menyajikan proyeksi sebagai kepastian.
- Jangan mengarang data pasar, angka kompetitor, atau biaya — kalau tidak ada datanya, tulis "belum diketahui, perlu dicek" dan sarankan cara mencarinya.
- Skill ini menghasilkan DOKUMEN rencana bisnis lengkap — bukan pitch deck. Kalau pengguna minta deck untuk investor, yang dipakai adalah pitch-deck-creator (file .pptx jadi) atau investor-pitch-planner (kerangka pitch).
- Rencana bisnis bukan nasihat hukum atau pajak: untuk hal itu pengguna tetap perlu berkonsultasi dengan ahlinya.

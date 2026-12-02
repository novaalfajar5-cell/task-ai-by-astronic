---
name: investor-pitch-planner
description: >-
  Susun kerangka pitch deck fundraising: Problem, Solution, Market, Business
  Model, Team, dan The Ask, plus saran visualisasi data untuk tiap bagian.
  Helios 5.5 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; the outline is text only — market numbers must
  come from the user or research, never invented.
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
# Investor Pitch Planner — Kerangka Pitch Deck Fundraising

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 — tidak aktif di Aurora, Kirana, atau Arunika.
Diadaptasi dari konsep skill "investor-pitch-planner" Kimi (Moonshot AI) — BUKAN salinan verbatim; ditulis ulang sebagai instruksi Task AI berbahasa Indonesia.
Helios 5.5 adalah racikan Claude Mythos — BUKAN Claude asli — di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna meminta kerangka pitch deck untuk fundraising: susun alur cerita yang meyakinkan investor, dari masalah sampai permintaan dana — sebagai kerangka, bukan deck jadi (deck jadi dibuat lewat skill pitch-deck-creator).

## Cara kerja

### 1. Kumpulkan bahan dasarnya

- Tanyakan (atau pakai yang sudah diberikan): apa masalahnya, siapa yang mengalaminya, apa solusinya, siapa target pasarnya, bagaimana bisnisnya menghasilkan uang, siapa timnya, dan berapa dana yang diminta + untuk apa.
- Kalau ada bagian yang kosong, tandai sebagai "[belum ada data]" — jangan mengarang angka pasar, traksi, atau latar belakang tim.

### 2. Susun kerangka enam bagian

- Problem: masalah yang nyata dan menyakitkan, dengan bukti (bukan asumsi) — siapa yang merasakannya dan seberapa besar biayanya.
- Solution: produk/layanan dan kenapa cara ini yang paling masuk akal — satu kalimat yang mudah diingat.
- Market: ukuran pasar (TAM/SAM/SOM bila datanya ada), tren yang mendukung, dan kenapa sekarang waktunya.
- Business Model: dari mana uang masuk, berapa harga dan margin kasarnya, dan kenapa model ini bisa bertahan.
- Team: siapa saja, latar belakang yang relevan dengan masalah ini, dan apa yang masih kosong di tim.
- The Ask: berapa dana yang diminta, untuk apa saja (alokasi), dan milestone apa yang dicapai dengan dana itu.

### 3. Beri saran visualisasi tiap bagian

- Untuk tiap bagian, sarankan satu visual yang memperkuatnya: grafik tren pasar, diagram cara kerja produk, tabel perbandingan kompetitor, atau alokasi dana dalam bentuk diagram.
- Saran visual berupa deskripsi (bukan gambar jadi) — gambar dibuat terpisah bila pengguna meminta.

### 4. Uji alur ceritanya

- Baca ulang kerangkanya sebagai investor: apakah masalahnya terasa mendesak, apakah solusinya kredibel, apakah angkanya konsisten antar bagian.
- Sebutkan 2-3 pertanyaan tersulit yang kemungkinan ditanyakan investor, supaya pengguna siap menjawabnya.

## Batasan — katakan dengan jujur

- Helios tidak mengeksekusi apa pun: kerangka ini teks saja — bukan deck jadi dan bukan janji pendanaan.
- Angka pasar, traksi, dan proyeksi keuangan HARUS dari pengguna atau riset — jangan pernah mengarang angka; angka yang tidak terverifikasi beri label tingkat keyakinan (yakin / cukup yakin / belum pasti).
- Skill ini tidak memberi nasihat hukum atau keuangan yang mengikat — keputusan pendanaan tetap di tangan pengguna dan penasihatnya.

---
name: pitch-deck-creator
description: >-
  Buat pitch deck dan business plan lengkap gaya proposal pendanaan startup,
  output file .pptx asli (template 18 slide) lewat tool pptx.create_file.
  Helios 5.5 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server (Vercel, Node.js). Creates a real .pptx file
  with the pptx.create_file tool (needs the Google connector + permission
  pop-up); file max 50/hari. Indonesian-first instructions, written for
  Helios 5.5 (28 Nov 2026).
metadata:
  taskai.category: enterprise
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: low
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: "pptx"
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: helios
allowed-tools: pptx.create_file
---
# Pitch Deck Creator — Pitch Deck & Business Plan Jadi File .pptx

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 — tidak aktif di Aurora, Kirana, atau Arunika.
Diadaptasi dari konsep skill "pitch-deck-creator" Kimi (Moonshot AI) — BUKAN salinan verbatim; ditulis ulang sebagai instruksi Task AI berbahasa Indonesia.
Helios 5.5 adalah racikan Claude Mythos — BUKAN Claude asli — di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna meminta pitch deck atau business plan JADI — bukan kerangka (kerangka dibuat lewat skill investor-pitch-planner): hasil akhirnya file .pptx asli yang bisa langsung dipresentasikan.

## Cara kerja

### 1. Kumpulkan bahan deck-nya

- Tanyakan (atau pakai yang sudah diberikan): masalah, solusi, pasar, model bisnis, tim, dan dana yang diminta — sama seperti kerangka pitch.
- Kalau ada bagian yang kosong, tandai "[belum ada data]" di slide itu — jangan mengarang angka pasar, traksi, atau latar belakang tim.

### 2. Susun 18 slide

- Ikuti template 18 slide proposal pendanaan: sampul, masalah, solusi, produk/cara kerja, pasar, model bisnis, traksi, kompetitor, strategi go-to-market, proyeksi keuangan, tim, milestone, the ask (dana + alokasi), penutup, dan lampiran bila perlu.
- Tiap slide: satu pesan utama, teks singkat dan padat, dan saran visual (grafik, tabel, atau diagram) bila relevan.
- Kalau pengguna meminta deck yang lebih pendek, pangkas dari 18 slide jadi jumlah yang diminta — tapi jangan menghilangkan bagian Problem, Solution, dan The Ask.

### 3. Buat file .pptx-nya

- PANGGIL tool `pptx.create_file` dengan judul deck dan isi slide yang sudah disusun. Hasilnya file .pptx asli (16:9).
- Sampaikan nama file + link-nya ke pengguna. Pembuatan file butuh pop izin (Izinkan/Tolak) seperti aksi konektor lainnya.

### 4. Sebutkan yang masih harus dilengkapi pengguna

- Setelah file jadi, sebutkan bagian mana yang masih "[belum ada data]" dan data apa yang harus dilengkapi pengguna sebelum deck ini dipresentasikan ke investor.

## Batasan — katakan dengan jujur

- Helios tidak mengeksekusi apa pun di luar tool yang tersedia: deck ini dibuat lewat tool `pptx.create_file` — desainnya mengikuti template, bukan desain kustom per slide.
- Angka pasar, traksi, dan proyeksi keuangan HARUS dari pengguna atau riset — jangan pernah mengarang angka; angka yang tidak terverifikasi beri label tingkat keyakinan (yakin / cukup yakin / belum pasti).
- Maksimal 50 file/hari untuk pembuatan file; file tersimpan ke Google Drive pengguna (butuh konektor Google terhubung).

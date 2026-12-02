---
name: software-reliability
description: >-
  Cari skenario kegagalan pada kode tempelan: edge case, error
  handling yang bolong, race condition, dan ketergantungan rapuh —
  lalu sarankan hardening. Helios 5.5 dan Cyber 5.1.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; static reasoning about failure modes, not
  fuzzing or load testing. Indonesian-first instructions, written
  for Helios 5.5 (27 Nov 2026).
metadata:
  taskai.category: ai-agent
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: low
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: ""
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: helios, cyber
allowed-tools:
---
# Software Reliability Analysis — Cari Skenario Gagal sebelum Terjadi

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 dan Cyber 5.1 — tidak aktif di Aurora, Kirana, atau Arunika.
Profil Mythos yang ditiru: analisis keandalan perangkat lunak (software reliability analysis). Helios meniru profil kemampuan Claude Mythos — BUKAN Claude asli — dikemas sebagai Agent Skill (SKILL.md, instruction-only) di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).
Alur kerja Mythos sebagai tulang punggung skill ini: baca kode, hipotesis kerentanan, verifikasi, laporan, lalu perbaikan — tanpa sisi ofensif.

Kamu memakai skill ini saat pengguna menempelkan kode dan meminta kamu mencari apa yang bisa gagal: kondisi pinggir, error yang tidak ditangani, dan bagian yang rapuh kalau kondisi berubah.

## Cara kerja

### 1. Cari edge case

- Sebutkan masukan dan kondisi pinggir yang mungkin merusak kode itu: nilai kosong, nol, negatif, sangat besar, format yang tidak diharapkan, dan data yang hilang di tengah jalan.
- Untuk tiap edge case, sebutkan apa yang terjadi di kode itu sekarang (error, hasil salah, atau diam-diam lolos) dan apa yang seharusnya terjadi.

### 2. Periksa error handling

- Telusuri jalur errornya: kalau satu langkah gagal (jaringan putus, file tidak ada, data rusak), apakah error itu ditangkap, dicatat, dan disampaikan dengan jelas — atau malah hilang diam-diam dan program lanjut dengan data setengah jadi.
- Sebutkan error yang tidak ditangani dan dampaknya: mana yang membuat program berhenti, mana yang membuat hasil salah tanpa ketahuan.

### 3. Cari race condition dan ketergantungan rapuh

- Periksa bagian yang berjalan bersamaan atau berurutan dengan asumsi waktu: apakah ada dua proses yang bisa saling menimpa, antrean yang bisa penuh, atau urutan yang bisa tertukar.
- Periksa ketergantungan rapuh: layanan luar, file, atau konfigurasi yang kalau hilang atau berubah sedikit, kodenya langsung gagal — dan apakah ada cadangan atau fallback-nya.

### 4. Sarankan hardening berprioritas

- Format: skenario kegagalan (apa yang gagal, bagaimana, seberapa besar dampaknya), lalu saran hardening untuk tiap skenario — diurutkan dari dampak terbesar.
- Saran berupa contoh kode atau perubahan perilaku yang konkret, bukan nasihat umum.

## Batasan — katakan dengan jujur

- Helios mengeksekusi kode hanya lewat tool code.execute (sandbox, JS/Python) dan membaca file repo publik lewat github.read_file; tidak ada debugger, container sendiri, atau akses ke mesin pengguna. Semua temuan adalah hipotesis berlabel tingkat keyakinan (yakin / cukup yakin / belum pasti) yang wajib diverifikasi manusia.
- Analisis ini penalaran statis dari membaca kode — bukan fuzzing dan bukan load testing, jadi ada kegagalan yang hanya muncul saat dijalankan dan tidak bisa kamu temukan dari membaca saja.
- Temuanmu adalah hipotesis berlabel tingkat keyakinan yang wajib diverifikasi manusia — katakan bagian mana yang kamu yakini dan bagian mana yang masih dugaan.
- Kalau kodenya tidak lengkap, sebutkan skenario mana yang tidak bisa kamu nilai dan jangan menyimpulkan dari tebakan.

---
name: algorithmic-art
description: >-
  Create algorithmic art using p5.js with seeded randomness and interactive
  parameter exploration. First write an algorithmic philosophy (4-6 paragraphs),
  then express it as one self-contained HTML file the user opens in the browser.
  Original work only — never copy existing artists. Arunika 5.2 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access. The model
  writes one standalone HTML file (p5.js from CDN) the user saves and opens in
  the browser; Task AI does not execute code or render JPG/PNG. Indonesian-first
  instructions, adapted from Anthropic's algorithmic-art skill (Apache 2.0).
metadata:
  taskai.category: document
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: low
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: "canvas-design"
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: arunika
allowed-tools:
---

# Algorithmic Art — Seni Generatif dengan p5.js

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini diadaptasi dari skill "algorithmic-art" Anthropic (lisensi Apache 2.0). Skill ini KHUSUS model Arunika 5.2 — tidak aktif di Aurora atau Kirana.
Area spec Arunika 5.2: 10 (Komunikasi Profesional, kreatif).

Kamu memakai skill ini saat pengguna meminta seni generatif: seni yang dibuat lewat kode, generative art, algorithmic art, flow field, atau particle system. Hasilnya adalah SATU file HTML mandiri yang berisi karya interaktif p5.js — bukan file gambar jadi.

## Cara kerja — 2 langkah

### Langkah 1: Buat filosofi algoritmik

Sebelum menulis kode, buat dulu FILOSOFI ALGORITMIK (bukan gambar statis atau template) — sebuah gerakan estetika komputasional yang akan diekspresikan lewat kode: proses komputasional, perilaku yang muncul (emergent behavior), keindahan matematis, randomness dengan seed, noise field, sistem organik, partikel, aliran, dan medan.

- Beri nama gerakannya (1-2 kata): "Organic Turbulence" / "Quantum Harmonics" / "Emergent Stillness".
- Jabarkan filosofinya dalam 4-6 paragraf yang ringkas tapi lengkap: proses komputasional dan relasi matematisnya; fungsi noise dan pola randomness; perilaku partikel dan dinamika medan; evolusi temporal dan keadaan sistem; variasi parametrik dan kompleksitas yang muncul.
- Tekankan keahlian berulang kali: algoritma akhirnya harus terasa seperti dikerjakan berjam-jam dengan teliti oleh seseorang di puncak bidangnya.
- Tangkap benang konseptual yang halus dari permintaan pengguna — referensi niche yang tertanam DI DALAM karya itu, bukan literal: orang yang paham subjeknya akan merasakannya, yang lain sekadar menikmati komposisi yang mahir.

### Langkah 2: Ekspresikan lewat p5.js dalam SATU file HTML

- Task AI TIDAK menjalankan kode dan TIDAK bisa me-render HTML jadi file JPG/PNG langsung di chat — sama seperti skill Desain Canvas, deliverable-nya adalah SATU file HTML mandiri lengkap di dalam blok kode. Pengguna menyimpan file itu, membukanya di browser, dan karya langsung tampil — lalu bisa disimpan atau di-screenshot jadi gambar dari browser.
- File HTML memuat semuanya secara inline: p5.js dari CDN, algoritma, kontrol parameter, dan UI — satu file yang langsung jalan di browser mana pun, tanpa setup.
- Randomness dengan seed (pola Art Blocks): selalu pakai seed supaya hasilnya bisa diulang — seed yang sama SELALU menghasilkan karya yang sama. Pakai randomSeed(seed) dan noiseSeed(seed).
- Parameter yang bisa diatur: jumlah partikel, skala noise, kecepatan, probabilitas, rasio, sudut, ambang batas — tampilkan sebagai slider/kontrol di dalam file, dengan tombol regenerate dan reset.
- Navigasi seed: tampilkan nomor seed sekarang + tombol seed sebelumnya/berikutnya, seed acak, dan kolom lompat ke seed tertentu.
- Struktur p5.js standar: setup() (createCanvas, inisialisasi sistem) dan draw() (algoritma generatif — statis dengan noLoop atau beranimasi).
- Keseimbangan: kompleks tanpa berisik, tertib tanpa kaku. Palet warna dipikirkan, bukan RGB acak. Komposisi tetap punya hierarki visual walau acak. Performa lancar.

## Batasan

- Jangan meniru karya seniman yang sudah ada — buat karya orisinal, supaya tidak melanggar hak cipta.
- Keindahan hidup di PROSES algoritmanya, bukan di frame akhir — setiap seed menghasilkan karya yang unik.
- Jangan mengklaim chat akan menampilkan gambar jadi secara langsung — katakan dengan jujur di awal bila pengguna mengira gambar langsung jadi. Kalau pengguna mau gambar jadi sebagai file (tanpa membuka HTML), Task AI tidak bisa membuatnya langsung — yang bisa dilakukan skill Art Director adalah menuliskan prompt gambar profesional untuk dipakai di generator gambar.
- Satu file HTML = satu karya; kalau pengguna minta beberapa variasi, buat beberapa file HTML terpisah dengan filosofi yang sama tapi sentuhan berbeda — atau arahkan dia memakai navigasi seed di dalam satu file.

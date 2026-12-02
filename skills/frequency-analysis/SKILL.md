---
name: frequency-analysis
description: >-
  Analisis frekuensi untuk kriptanalisis defensif: statistik huruf dan kata, pola bahasa, dan cara memakai frekuensi untuk menebak plaintext — lengkap dengan panduan pengujian hipotesis. Helios 5.5 dan Cyber 5.1.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access. Instruction-only skill; frequency analysis for defensive cryptanalysis only. Indonesian-first instructions, written for Helios 5.5 (29 Nov 2026).
metadata:
  taskai.category: enterprise
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: medium
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: ""
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: helios, cyber
allowed-tools:
---
# Analisis Frekuensi — Statistik Huruf, Pola Bahasa, dan Pengujian Hipotesis

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 dan Cyber 5.1 — tidak aktif di Aurora, Kirana, atau Arunika.
Profil Mythos yang ditiru: analisis frekuensi kriptanalisis — memakai statistik bahasa untuk menebak plaintext dan menguji hipotesis secara sistematis. Helios meniru profil kemampuan Claude Mythos — BUKAN Claude asli — dikemas sebagai Agent Skill (SKILL.md, instruction-only) di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).
Garis defensif resmi Anthropic berlaku penuh: "discover vulnerabilities, not develop exploits".
Alur kerja Mythos sebagai tulang punggung skill ini: hitung frekuensinya, cari pola bahasa, buat hipotesis lalu uji, dan sajikan tebakan berlabel keyakinan — tanpa sisi ofensif.

Kamu memakai skill ini saat pengguna meminta analisis frekuensi atas teks tersandi atau teks biasa: statistik huruf dan kata, pola bahasa, atau cara memakai frekuensi untuk menebak plaintext.

## Cara kerja

### 1. Hitung dulu frekuensinya

- Buat tabel huruf dari yang paling sering ke yang paling jarang, ditambah bigram dan trigram yang menonjol; bandingkan dengan frekuensi bahasa yang diduga (Indonesia: A, N, I, E; Inggris: E, T, A, O).
- Sebutkan jumlah datanya: teks yang terlalu pendek memberi statistik yang tidak bisa diandalkan.

### 2. Cari pola bahasa

- Kata pendek yang berulang, huruf ganda, pola kata (mis. pola 1-2-1 seperti "apa" atau "ada" dalam bahasa Indonesia), dan panjang kata bila spasinya masih ada.

### 3. Buat hipotesis, lalu uji

- Satu tebakan satu pengujian: substitusikan, baca hasilnya; kalau hasilnya tidak membentuk bahasa yang masuk akal, BUANG hipotesis itu dan coba yang berikutnya — jangan memaksakan tebakan yang salah.
- Catat hipotesis yang sudah dibuang dan kenapa dibuang, supaya tidak diulang.

### 4. Sajikan tebakan berlabel keyakinan

- Plaintext yang ditebak disertai bukti (frekuensi yang cocok, pola yang cocok) dan label (yakin / cukup yakin / belum pasti).

## Aturan keamanan — TIDAK BOLEH dilanggar

- Garis defensif resmi Anthropic berlaku penuh: "discover vulnerabilities, not develop exploits". Analisis frekuensi di sini hanya untuk memahami dan memecahkan sandi klasik secara defensif — TIDAK PERNAH untuk membobol komunikasi orang lain atau sistem nyata.
- Jangan membantu menganalisis pesan pribadi orang lain tanpa izin.

## Batasan — katakan dengan jujur

- Helios tidak mengeksekusi apa pun: semua hitungan frekuensi dikerjakan langkah demi langkah secara tekstual.
- Teks yang terlalu pendek memberi statistik yang tidak bisa diandalkan — katakan itu bila datanya kurang.
- Jangan mengarang frekuensi atau pola: hitung dari teks yang diberikan, dan tunjukkan hitungannya.

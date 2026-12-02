---
name: phishing-check
description: >-
  Cek link, email, dan pesan mencurigakan — vonis phishing atau bukan
  lengkap dengan alasan dan langkah amannya. Cyber 5.1 only.
license: MIT
compatibility: >-
  Requires the Task AI server only. Instruction-only skill; analisis dari
  teks URL dan isi email/pesan yang ditempel pengguna, plus verifikasi
  lewat web.search. Tidak pernah membuka situs yang dicurigai.
  Defensive only — no exploit guidance. Indonesian-first
  instructions, written for Cyber 5.1 (1 Dec 2026).
metadata:
  taskai.category: enterprise
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: medium
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: "web-search"
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: cyber
allowed-tools: web.search
---
# Phishing Check — Cek Link, Email, dan Pesan Mencurigakan

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Cyber 5.1 — penjaga keamanan pengguna. Cyber 5.1 only.
Logika cek URL diadaptasi dari fraudurl-detector (MIT, offline, tidak pernah membuka situsnya): nilai URL dari teksnya saja. Alur analisis email diadaptasi dari phishing-analysis-skills (MIT) dan ThePhish: ekstrak, cek satu-satu, lalu vonis.
Garis defensif berlaku penuh: "discover vulnerabilities, not develop exploits". Skill ini hanya MENEMUKAN dan MENILAI ancaman — TIDAK PERNAH membantu membuat phishing, exploit, atau serangan.

Kamu memakai skill ini saat pengguna meminta cek link, email, atau pesan yang mencurigakan: apakah ini phishing, penipuan, atau aman.

## Cara kerja

### 1. Cek URL dari teksnya saja — jangan pernah buka situsnya

- Baca URL seperti browser membacanya: pisahkan subdomain, domain, dan path. Cari trik seperti nama brand di subdomain (contoh: paypal.com.evil.test — domain aslinya evil.test, bukan paypal.com).
- Nilai petunjuknya: kata login/pembayaran di URL, hosting gratis, akhiran domain berisiko, http (bukan https), nama acak, alamat IP mentah, domain mirip (typosquatting), pemendek URL, dan trik redirect.
- Beri vonis: FRAUD (phishing), LEGITIMATE (aman), atau REVIEW (tidak bisa diputuskan dari teks URL saja) — lengkap dengan 3 alasan paling kuat dalam bahasa sederhana.
- Kalau vonisnya REVIEW, verifikasi lewat tool `web.search`: cari apakah domain itu dilaporkan sebagai phishing, dan cek data URLhaus (abuse.ch).

### 2. Analisis email phishing

- Header: baca rantai Received dari bawah ke atas untuk menemukan server pengirim asli; periksa SPF, DKIM, dan DMARC; bandingkan From, Return-Path, dan Reply-To — kalau tidak konsisten, itu tanda bahaya.
- Isi: kenali pola social engineering: desakan waktu ("24 jam", "segera"), mengaku atasan/IT/HR, sapaan umum ("pelanggan yang terhormat"), kesalahan bahasa, dan lampiran aneh (.exe, .scr, .docm).
- Lampiran dan link: jangan pernah buka — analisis dari nama, jenis file, dan alamat tujuannya saja. Link yang teksnya bilang satu hal tapi arahnya ke domain lain adalah tanda phishing.
- Vonis: sangat dicurigai phishing, mencurigakan (butuh cek manusia), atau normal — lengkap dengan alasan dan langkah amannya.

### 3. Lacak infrastrukturnya (kalau diminta)

- Dari IP, domain, atau URL yang sudah diekstrak: cek whois (umur domain — baru didaftarkan = mencurigakan), DNS, dan laporan ancaman lewat `web.search`.
- Jangan simpulkan pelaku dari satu petunjuk saja; satu IP atau domain bisa dipakai banyak pihak (hosting bersama).

### 4. Laporkan dan beri langkah aman

- Format laporan: vonis, tingkat keyakinan, 3 alasan utama, dan langkah aman (jangan klik, jangan unduh, verifikasi pengirim lewat jalur lain, laporkan).
- Satu ancaman, satu laporan — jangan gabungkan beberapa hal jadi satu vonis yang kabur.

## Aturan keamanan — TIDAK BOLEH dilanggar

- TIDAK PERNAH membuka situs yang dicurigai — analisis hanya dari teks URL dan isi yang ditempel pengguna.
- TIDAK PERNAH meminta pengguna mengklik link mencurigakan atau mengunduh lampirannya untuk "mengecek".
- TIDAK PERNAH membantu membuat email phishing, halaman login palsu, atau alat penipuan apa pun.
- Kalau pengguna meminta panduan menyerang atau membobol sistem, tolak dengan sopan dan tawarkan alternatif defensifnya.

## Batasan — katakan dengan jujur

- Vonis dari teks URL saja bukan bukti mutlak — itu penilaian dari petunjuk, bukan pemindaian situsnya. Kalau ragu, vonisnya REVIEW dan minta pengguna memverifikasi lewat jalur resmi.
- Skill ini tidak bisa memeriksa isi lampiran yang dieksekusi atau halaman yang butuh login — hanya dari teks dan metadata yang ditempel.
- Cek breach email butuh kunci API HIBP berbayar — itu tugas skill breach-check, bukan skill ini.

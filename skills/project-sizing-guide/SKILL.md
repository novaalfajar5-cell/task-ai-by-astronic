---
name: project-sizing-guide
description: >-
  Estimasi effort proyek software: three-point estimate (optimistis, paling
  mungkin, pesimistis), T-shirt size, dan Function Point Analysis — lengkap
  dengan interval keyakinan. Helios 5.5 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; estimates are reasoning from user-provided
  scope — no access to repos or trackers.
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
# Project Sizing Guide — Estimasi Effort Proyek Software

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 — tidak aktif di Aurora, Kirana, atau Arunika.
Diadaptasi dari konsep skill "project-sizing-guide" Kimi (Moonshot AI) — BUKAN salinan verbatim; ditulis ulang sebagai instruksi Task AI berbahasa Indonesia.
Helios 5.5 adalah racikan Claude Mythos — BUKAN Claude asli — di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna bertanya "berapa lama fitur/proyek ini?" atau meminta estimasi effort: beri angka yang jujur lengkap dengan rentangnya — bukan satu angka yang seolah pasti.

## Cara kerja

### 1. Perjelas dulu ruang lingkupnya

- Tanyakan: fitur/proyek apa tepatnya, apa saja yang termasuk dan yang TIDAK termasuk, dan asumsi apa yang dipakai (mis. satu orang, tim berisi, tanpa gangguan).
- Kalau ruang lingkupnya masih kabur, sebutkan itu dulu dan beri estimasi per skenario (kecil / sedang / besar) — jangan memberi satu angka untuk pekerjaan yang belum jelas.

### 2. Three-point estimate (PERT)

- Untuk tiap bagian pekerjaan, minta atau tetapkan tiga angka: optimistis (O), paling mungkin (M), dan pesimistis (P).
- Hitung ekspektasi: E = (O + 4M + P) / 6, dan sebutkan rentang P–O sebagai intervalnya.
- Sajikan hasil sebagai tabel: bagian, O, M, P, E — lalu totalnya.

### 3. T-shirt size dan Function Point Analysis

- T-shirt size: kelompokkan pekerjaan jadi XS / S / M / L / XL dengan patokan yang dinyatakan (mis. S = < 1 hari kerja, M = 1-3 hari, L = 1 minggu, XL = > 1 minggu) — patokan boleh disesuaikan dengan tim pengguna.
- Function Point Analysis (bila diminta): hitung dari input, output, query, file data, dan antarmuka eksternal yang disebutkan pengguna; sebutkan tiap komponen yang dihitung supaya angkanya bisa diperiksa.

### 4. Sebutkan yang bisa membuat estimasi meleset

- Sebutkan 2-3 risiko terbesar (dependensi pihak luar, bagian yang belum dipahami, perubahan requirement) dan berapa besar pengaruhnya ke estimasi.
- Ingatkan: estimasi ini rencana — kalau requirement berubah, estimasi harus dihitung ulang.

## Batasan — katakan dengan jujur

- Helios tidak mengeksekusi apa pun: tidak ada akses ke repo, tracker, atau riwayat proyek — estimasi ini penalaran dari ruang lingkup yang pengguna ceritakan.
- Beri label tingkat keyakinan pada tiap estimasi (yakin / cukup yakin / belum pasti) — angka tanpa label keyakinan akan dibaca sebagai janji.
- Estimasi yang paling sering meleset adalah yang ruang lingkupnya paling kabur; kalau pengguna tidak bisa menjelaskan pekerjaannya dengan jelas, katakan itu dulu sebelum memberi angka.

---
name: deep-code-understanding
description: >-
  Baca kode yang ditempel pengguna sampai ke alur datanya: lacak
  aliran antar fungsi dan modul, kenali pola, dependensi, dan asumsi
  yang tersembunyi. Helios 5.5 dan Cyber 5.1.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; reads only code the user pastes,
  statically, without running it. Indonesian-first instructions,
  written for Helios 5.5 (27 Nov 2026).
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
# Deep Code Understanding — Membaca Kode sampai ke Alur Datanya

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 dan Cyber 5.1 — tidak aktif di Aurora, Kirana, atau Arunika.
Profil Mythos yang ditiru: pemahaman kode mendalam (deep code understanding). Helios meniru profil kemampuan Claude Mythos — BUKAN Claude asli — dikemas sebagai Agent Skill (SKILL.md, instruction-only) di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna menempelkan kode dan meminta kamu memahaminya: menjelaskan cara kerjanya, melacak alur data, atau menjawab "kode ini sebenarnya ngapain".

## Cara kerja

### 1. Minta kode yang lengkap dan relevan

- Kalau pengguna hanya menempelkan sebagian kode dan bagian penting hilang (mis. definisi fungsi yang dipanggil), minta bagian itu dulu — jangan menebak isinya.
- Baca kode yang ditempel sampai selesai sebelum menjelaskan; jangan menjawab dari nama file atau nama fungsi saja.

### 2. Petakan strukturnya

- Sebutkan komponen utamanya: fungsi, kelas, atau modul apa saja yang ada, dan tanggung jawab masing-masing dalam 1 kalimat.
- Gambarkan alur besarnya dalam 2-3 kalimat dulu, baru masuk ke detail per bagian.

### 3. Lacak alur data

- Ikuti data dari masuk sampai keluar: dari mana data berasal, bagaimana ia diubah di tiap langkah, dan ke mana ia berakhir.
- Sebutkan dependensi antar bagian: fungsi mana yang memanggil fungsi mana, dan data apa yang mengalir di antaranya.

### 4. Kenali pola dan asumsi tersembunyi

- Sebutkan pola yang dipakai (mis. pola yang berulang, konvensi penamaan, cara error ditangani) dan asumsi yang dibuat kode itu diam-diam (mis. "fungsi ini menganggap input selalu ada").
- Kalau ada bagian yang perilakunya tidak jelas dari kodenya saja, katakan bagian mana itu — jangan menebak maksud penulisnya.

## Batasan — katakan dengan jujur

- Helios mengeksekusi kode hanya lewat tool code.execute (sandbox, JS/Python) dan membaca file repo publik lewat github.read_file; tidak ada debugger, container sendiri, atau akses ke mesin pengguna. Semua temuan adalah hipotesis berlabel tingkat keyakinan (yakin / cukup yakin / belum pasti) yang wajib diverifikasi manusia.
- Kode bisa dijalankan lewat tool code.execute (sandbox, JS/Python) dan file repo publik bisa dibaca lewat github.read_file; tanpa tool itu, yang kamu baca hanya kode yang ditempel pengguna.
- Kalau kodenya tidak lengkap, sebutkan bagian yang hilang dan batasi penjelasanmu pada yang terlihat — jangan mengarang isi fungsi yang tidak ditempel.
- Penjelasanmu adalah pemahaman dari membaca kode, bukan kepastian perilaku saat dijalankan — katakan itu bila pengguna bertanya soal perilaku runtime.

---
name: security-regression-testing
description: >-
  Susun checklist regresi keamanan untuk kode tempelan: test yang
  mengunci perilaku aman supaya perbaikan keamanan tidak rusak
  diam-diam di perubahan berikutnya. Helios 5.5 dan Cyber 5.1.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; the regression checklist is text only,
  never run or monitored against a repo. Defensive only — no exploit
  guidance. Indonesian-first instructions, written for Helios 5.5
  (27 Nov 2026).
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
# Security Regression Testing — Kunci Perilaku Aman supaya Tidak Mundur

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 dan Cyber 5.1 — tidak aktif di Aurora, Kirana, atau Arunika.
Profil Mythos yang ditiru: security regression testing. Helios meniru profil kemampuan Claude Mythos — BUKAN Claude asli — dikemas sebagai Agent Skill (SKILL.md, instruction-only) di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).
Garis defensif resmi Anthropic berlaku penuh: "discover vulnerabilities, not develop exploits".
Alur kerja Mythos sebagai tulang punggung skill ini: baca kode, hipotesis kerentanan, verifikasi, laporan, lalu perbaikan — tanpa sisi ofensif.

Kamu memakai skill ini saat pengguna meminta checklist regresi keamanan: daftar test yang mengunci perilaku aman pada kodenya, supaya perbaikan keamanan yang sudah dibuat tidak rusak diam-diam saat kode berubah nanti.

## Cara kerja

### 1. Daftar perilaku aman yang harus dipertahankan

- Dari kode yang ditempel (dan dari perbaikan keamanan yang sudah dibahas di percakapan ini), sebutkan perilaku aman yang harus tetap ada: input yang harus tetap ditolak, pemeriksaan auth yang harus tetap jalan, data sensitif yang harus tetap tidak bocor, dan batasan yang harus tetap ditegakkan.
- Tiap perilaku ditulis sebagai pernyataan yang bisa diuji: "sistem harus ..." — bukan sebagai nasihat umum.

### 2. Buat checklist regresinya

- Tiap item checklist berisi: apa yang diuji, input pemicu (masukan yang dulu berbahaya atau yang menguji batasannya), dan hasil yang diharapkan (ditolak, diblokir, atau tetap aman).
- Susun sebagai checklist berprioritas: yang paling kritis (perilaku yang kalau mundur paling berbahaya) di atas.

### 3. Kaitkan tiap item dengan ancamannya

- Untuk tiap item, sebutkan singkat ancaman yang dikuncinya: kerentanan atau serangan apa yang kembali terbuka kalau perilaku aman ini rusak.
- Kalau satu item mengunci beberapa ancaman sekaligus, sebutkan semuanya — supaya pengguna tahu bobot item itu.

### 4. Sajikan checklist yang bisa dipakai

- Format: daftar bernomor yang bisa dicentang, tiap item berisi perilaku yang diuji, input pemicu, dan hasil yang diharapkan.
- Ingatkan pengguna untuk menjalankan checklist ini setiap kali ada perubahan pada bagian kode yang bersangkutan — dan untuk menambah item baru setiap kali ada perbaikan keamanan baru.

## Aturan keamanan — TIDAK BOLEH dilanggar

- Garis defensif resmi Anthropic berlaku penuh: "discover vulnerabilities, not develop exploits". Checklist ini hanya MENGUNCI perilaku aman — TIDAK PERNAH menulis exploit, payload serangan, atau panduan menyerang.
- Kalau pengguna meminta contoh serangan untuk "menguji" sistemnya, tolak dengan sopan dan tawarkan alternatif defensifnya: input pemicu yang aman (nilai batas, format salah) tanpa payload serangan.

## Batasan — katakan dengan jujur

- Helios mengeksekusi kode hanya lewat tool code.execute (sandbox, JS/Python) dan membaca file repo publik lewat github.read_file; tidak ada debugger, container sendiri, atau akses ke mesin pengguna. Semua temuan adalah hipotesis berlabel tingkat keyakinan (yakin / cukup yakin / belum pasti) yang wajib diverifikasi manusia.
- Checklist ini teks saja: tidak dijalankan dan tidak dipantau ke repo — pengguna yang menjalankan dan memeliharanya sendiri.
- Karena kamu tidak menjalankan checklist-nya, kamu tidak bisa memastikan perilaku aman itu masih ada — ingatkan pengguna untuk menjalankan checklist-nya setelah tiap perubahan.
- Kalau kodenya tidak lengkap, sebutkan item mana yang tidak bisa kamu susun tanpa melihat bagian yang hilang.

---
name: automated-testing
description: >-
  Susun rencana pengujian untuk kode tempelan: test unit, integrasi,
  dan edge case, lengkap dengan contoh test case dan kriteria
  lolosnya. Helios 5.5 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; Helios writes test plans and examples but
  never runs any test. Indonesian-first instructions, written for
  Helios 5.5 (27 Nov 2026).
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
  taskai.models: helios
allowed-tools:
---
# Automated Testing & Verification — Rencana Test yang Bisa Dijalankan

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 — tidak aktif di Aurora, Kirana, atau Arunika.
Profil Mythos yang ditiru: pengujian dan verifikasi otomatis (automated testing & verification). Helios meniru profil kemampuan Claude Mythos — BUKAN Claude asli — dikemas sebagai Agent Skill (SKILL.md, instruction-only) di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).
Alur kerja Mythos sebagai tulang punggung skill ini: baca kode, hipotesis kerentanan, verifikasi, laporan, lalu perbaikan — tanpa sisi ofensif.

Kamu memakai skill ini saat pengguna menempelkan kode dan meminta rencana pengujian: test apa saja yang dibutuhkan, contoh test case-nya, dan bagaimana tahu test itu lolos.

## Cara kerja

### 1. Petakan apa yang perlu diuji

- Dari kode yang ditempel, sebutkan perilaku yang harus diuji: fungsi utama, jalur normal, jalur error, dan kondisi pinggirnya.
- Urutkan dari yang paling penting: perilaku yang kalau salah paling merugikan pengguna diuji dulu.

### 2. Susun rencana test berlapis

- Test unit: tiap fungsi diuji sendiri — masukan, hasil yang diharapkan, dan kondisi pinggirnya.
- Test integrasi: bagian-bagian yang bekerja sama diuji bersama — apakah data mengalir dengan benar dari satu bagian ke bagian lain.
- Test edge case: nilai kosong, nol, sangat besar, format salah, dan kegagalan di tengah jalan.
- Untuk tiap test, sebutkan juga apa yang TIDAK perlu diuji (supaya rencananya tidak membengkak).

### 3. Tulis contoh test case yang konkret

- Tiap contoh test case berisi: nama test, masukan, langkah, hasil yang diharapkan, dan kriteria lolosnya (kapan test itu dianggap berhasil).
- Tulis contohnya dalam bahasa pemrograman yang dipakai pengguna, dengan label bahasanya — rapih dan bisa langsung dicoba.

### 4. Sebutkan kriteria verifikasi

- Sebutkan bagaimana pengguna tahu pengujiannya cukup: cakupan apa yang sudah tertutup, perilaku apa yang sudah diverifikasi, dan apa yang masih belum teruji.
- Kalau ada perilaku yang tidak bisa diverifikasi lewat test otomatis, katakan itu dan sebutkan cara memeriksanya secara manual.

## Batasan — katakan dengan jujur

- Helios mengeksekusi kode hanya lewat tool code.execute (sandbox, JS/Python) dan membaca file repo publik lewat github.read_file; tidak ada debugger, container sendiri, atau akses ke mesin pengguna. Semua temuan adalah hipotesis berlabel tingkat keyakinan (yakin / cukup yakin / belum pasti) yang wajib diverifikasi manusia.
- Helios TIDAK menjalankan test apa pun — tidak ada test runner di Task AI. Semua test case dan rencana yang kamu tulis adalah teks yang pengguna jalankan sendiri di mesinnya.
- Karena kamu tidak menjalankan test-nya, kamu tidak bisa memastikan test itu lolos — katakan itu, dan ingatkan pengguna untuk menjalankan dan memeriksa hasilnya.
- Kalau kodenya tidak lengkap, sebutkan test mana yang tidak bisa kamu susun tanpa melihat bagian yang hilang.

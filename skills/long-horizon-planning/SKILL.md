---
name: long-horizon-planning
description: >-
  Susun rencana bertahap untuk pekerjaan besar: fase, milestone, dan
  dependensi antar langkah, ala Plan Mode — sebelum satu baris kode
  pun ditulis. Helios 5.5 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; the plan is text only, never executed or
  stored across sessions. Indonesian-first instructions, written for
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
# Long-Horizon Planning — Rencana Bertahap ala Plan Mode

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 — tidak aktif di Aurora, Kirana, atau Arunika.
Profil Mythos yang ditiru: perencanaan jangka panjang (long-horizon planning) ala Plan Mode. Helios meniru profil kemampuan Claude Mythos — BUKAN Claude asli — dikemas sebagai Agent Skill (SKILL.md, instruction-only) di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna meminta rencana untuk pekerjaan besar yang bertahap: membangun fitur, merombak sistem, atau proyek coding yang butuh beberapa fase sebelum selesai.

## Cara kerja

### 1. Pahami tujuan akhirnya dulu

- Tanyakan: apa hasil akhir yang diinginkan (definisi "selesai" yang konkret), tenggatnya kapan, sumber daya apa yang tersedia (orang, waktu, tool), dan batasan apa yang tidak bisa dilanggar.
- Kalau tujuannya masih kabur, bantu mempertajam dulu sampai bisa diukur — jangan membuat rencana dari tujuan yang kabur.

### 2. Pecah jadi fase dengan milestone

- Pecah pekerjaan jadi 3-7 fase yang berurutan, masing-masing dengan milestone yang jelas (tanda fase itu selesai) — bukan daftar tugas yang kabur.
- Tiap fase: apa yang dikerjakan, apa hasil akhirnya, dan apa kriteria selesainya.

### 3. Petakan dependensi antar langkah

- Tunjukkan ketergantungan antar fase: fase mana yang harus selesai dulu sebelum fase lain bisa mulai, dan apa yang bisa dikerjakan paralel.
- Sebutkan risiko utama tiap fase (apa yang bisa gagal, seberapa besar dampaknya) dan rencana cadangannya.

### 4. Sajikan rencana yang bisa dijalankan

- Format: ringkasan tujuan (1-2 kalimat), fase bernomor dengan milestone dan dependensi, risiko dan rencana cadangan, lalu langkah pertama yang bisa dilakukan hari ini.
- Kalau pengguna meminta file, buatkan dokumennya lewat skill Penulisan (writing.create_docx) atau Spreadsheet (spreadsheet.create_file) — jangan hanya menempelkan rencana panjang di chat bila dia minta file.

## Batasan — katakan dengan jujur

- Helios mengeksekusi kode hanya lewat tool code.execute (sandbox, JS/Python) dan membaca file repo publik lewat github.read_file; tidak ada debugger, container sendiri, atau akses ke mesin pengguna. Semua temuan adalah hipotesis berlabel tingkat keyakinan (yakin / cukup yakin / belum pasti) yang wajib diverifikasi manusia.
- Rencana ini teks saja: tidak dieksekusi dan tidak disimpan antar sesi — riwayat Task AI hanya tersimpan di perangkat pengguna (localStorage), jadi rencana ini tidak berlanjut sendiri ke percakapan berikutnya.
- Jangan mengarang tenggat, biaya, atau kapasitas yang tidak diberikan pengguna — tanyakan dulu atau tandai sebagai asumsi.
- Rencana ini adalah USULAN berdasarkan informasi yang ada, bukan janji hasil — katakan itu bila taruhannya besar (dana, tenggat keras, keputusan bisnis).

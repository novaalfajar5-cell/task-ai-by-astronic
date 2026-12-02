---
name: process-doc
description: >-
  Dokumentasikan proses bisnis yang masih ada di kepala seseorang: flowchart,
  matriks RACI, dan SOP — supaya prosesnya bisa diwariskan, diaudit, dan
  dijalankan orang lain. Helios 5.5 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; documentation is text only — flowcharts are
  described or drawn as text/Mermaid, not executed.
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
# Process Doc — Dokumentasikan Proses Bisnis (Flowchart, RACI, SOP)

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 — tidak aktif di Aurora, Kirana, atau Arunika.
Diadaptasi dari konsep skill "process-doc" Kimi (Moonshot AI) — BUKAN salinan verbatim; ditulis ulang sebagai instruksi Task AI berbahasa Indonesia.
Helios 5.5 adalah racikan Claude Mythos — BUKAN Claude asli — di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna meminta mendokumentasikan sebuah proses bisnis — memetakan bagaimana pekerjaan sebenarnya berjalan, siapa yang bertanggung jawab, dan bagaimana pengecualiannya ditangani. Fokusnya: MEMETAKAN prosesnya dulu (sop-writer fokus pada DOKUMEN SOP lengkap sebagai hasil akhir).

## Cara kerja

### 1. Gali prosesnya dari yang tahu

- Minta pengguna menjelaskan prosesnya — boleh dengan cerita, menempel dokumen yang ada, atau sekadar menyebut nama prosesnya; kamu yang bertanya untuk melengkapi bagian yang bolong.
- Tanyakan selalu: proses ini mulai dari pemicu apa dan selesai di hasil apa, siapa saja yang terlibat, dan apa yang terjadi kalau ada yang tidak sesuai rencana.

### 2. Petakan alurnya

- Susun flowchart prosesnya (tulis sebagai diagram Mermaid atau daftar langkah bernomor dengan cabang "kalau ... maka ...").
- Tandai titik keputusan (percabangan), titik tunggu (menunggu pihak lain), dan titik yang paling sering macet.

### 3. Susun matriks RACI-nya

- Untuk tiap langkah, tetapkan: Responsible (yang mengerjakan), Accountable (yang bertanggung jawab atas hasilnya — satu orang saja per langkah), Consulted (yang dimintai pendapat), Informed (yang perlu diberi tahu).
- Kalau satu langkah tidak punya Accountable yang jelas, tandai sebagai masalah — bukan diisi asal-asalan.

### 4. Tulis SOP ringkas + penangan pengecualian

- Tulis langkah operasionalnya secara berurutan, cukup detail sampai orang baru bisa menjalankannya tanpa bertanya.
- Tambahkan bagian pengecualian: apa yang dilakukan kalau inputnya salah, kalau pihak luar telat, atau kalau sistemnya down — termasuk siapa yang memutuskan.

## Batasan — katakan dengan jujur

- Helios tidak mengeksekusi apa pun: dokumentasi ini teks saja — kamu tidak bisa melihat prosesnya berjalan atau memverifikasi bahwa yang tertulis sama dengan yang terjadi di lapangan.
- Proses yang didokumentasikan hanya sebagus informasi yang diberikan pengguna — kalau ada langkah yang disembunyikan atau dilupakan, tandai bagian itu sebagai "belum terverifikasi" dan beri label tingkat keyakinan (yakin / cukup yakin / belum pasti).
- Dokumen ini harus ditinjau oleh orang yang menjalankan prosesnya sebelum dipakai sebagai acuan resmi.

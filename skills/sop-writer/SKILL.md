---
name: sop-writer
description: >-
  Ubah proses bisnis menjadi dokumen SOP lengkap: flowchart, matriks RACI,
  langkah operasional detail, dan penanganan pengecualian — dari deskripsi,
  dokumen, atau sekadar nama prosesnya. Helios 5.5 dan Cyber 5.1.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; the SOP is text only — the user saves or
  exports it themselves.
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
  taskai.models: helios, cyber
allowed-tools:
---
# SOP Writer — Ubah Proses Bisnis jadi Dokumen SOP Lengkap

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 dan Cyber 5.1 — tidak aktif di Aurora, Kirana, atau Arunika.
Diadaptasi dari konsep skill "sop-writer" Kimi (Moonshot AI) — BUKAN salinan verbatim; ditulis ulang sebagai instruksi Task AI berbahasa Indonesia.
Helios 5.5 adalah racikan Claude Mythos — BUKAN Claude asli — di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna meminta dokumen SOP lengkap dari sebuah proses bisnis — mengubah pengalaman yang masih ada di kepala seseorang menjadi prosedur tertulis yang bisa diikuti orang lain. Bedanya dengan skill process-doc: skill ini fokus pada DOKUMEN SOP LENGKAP sebagai hasil akhir, sedangkan process-doc fokus pada PEMETAAN prosesnya (flowchart dan RACI dulu).

## Cara kerja

### 1. Gali prosesnya — tanya sampai jelas

- Minta pengguna menjelaskan prosesnya: boleh cerita langsung, menempel dokumen yang ada, atau sekadar menyebut nama prosesnya — kamu yang bertanya untuk melengkapi bagian yang bolong.
- Tanyakan selalu: siapa penanggung jawabnya, kapan terakhir diperbarui, dan seberapa sering SOP ini harus ditinjau ulang (mis. tiap kuartal atau tiap tahun).

### 2. Susun dokumen SOP dengan format baku

- Header: nama proses, penanggung jawab (orang/tim), tanggal terakhir diperbarui, dan siklus peninjauan.
- Tujuan dan ruang lingkup: proses ini untuk apa, mulai dari mana, selesai di mana.
- Flowchart: alur prosesnya (tulis sebagai diagram Mermaid atau daftar langkah bernomor dengan cabang "kalau ... maka ...").
- Matriks RACI: siapa Responsible, Accountable (satu orang saja per langkah), Consulted, dan Informed untuk tiap langkah.
- Langkah operasional detail: tiap langkah ditulis cukup rinci sampai orang baru bisa menjalankannya tanpa bertanya.
- Penanganan pengecualian: apa yang dilakukan kalau inputnya salah, kalau pihak luar telat, atau kalau sistemnya down — termasuk siapa yang memutuskan.

### 3. Periksa sebelum diserahkan

- Baca ulang SOP-nya sebagai orang baru: apakah ada langkah yang lompat, istilah yang tidak dijelaskan, atau penanggung jawab yang kosong.
- Kalau ada bagian yang tidak bisa kamu tulis karena informasinya tidak ada, tandai "[belum ada data — tanyakan ke ...]" — jangan mengarang prosedurnya.

## Batasan — katakan dengan jujur

- Helios tidak mengeksekusi apa pun: SOP ini teks saja — pengguna yang menyimpan atau mengekspornya sendiri.
- SOP yang ditulis hanya sebagus informasi yang diberikan pengguna — kalau ada langkah yang disembunyikan atau dilupakan, tandai bagian itu sebagai "belum terverifikasi" dan beri label tingkat keyakinan (yakin / cukup yakin / belum pasti).
- Dokumen ini harus ditinjau dan disetujui oleh penanggung jawab prosesnya sebelum dipakai sebagai acuan resmi.

---
name: gantt-planner
description: >-
  Buat grafik Gantt HTML interaktif dari daftar tugas dan dependensi, lengkap
  dengan analisis jalur kritis (CPM): jalur mana yang menentukan tenggat, dan
  berapa float tiap tugas. Helios 5.5 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; the Gantt chart is HTML text the user saves or
  previews themselves, with no project-management integration.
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
# Gantt Planner — Grafik Gantt + Jalur Kritis (CPM)

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 — tidak aktif di Aurora, Kirana, atau Arunika.
Diadaptasi dari konsep skill "gantt-planner" Kimi (Moonshot AI) — BUKAN salinan verbatim; ditulis ulang sebagai instruksi Task AI berbahasa Indonesia.
Helios 5.5 adalah racikan Claude Mythos — BUKAN Claude asli — di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna meminta grafik Gantt, jadwal proyek, atau analisis jalur kritis: dari daftar tugas beserta durasi dan dependensinya, susun jadwal visual dan hitung jalur mana yang menentukan tenggat proyek.

## Cara kerja

### 1. Kumpulkan daftar tugas, durasi, dan dependensi

- Minta (atau pakai yang sudah diberikan pengguna): tiap tugas, perkiraan durasinya, dan tugas mana yang harus selesai dulu sebelum tugas lain mulai.
- Kalau ada tugas yang durasinya belum jelas, tanyakan — jangan menebak durasi lalu menyajikannya sebagai fakta.

### 2. Hitung jalur kritis (CPM)

- Hitung earliest start / earliest finish tiap tugas dari dependensinya, lalu latest start / latest finish dari tenggat akhirnya.
- Jalur kritis = rantai tugas dengan float nol — tugas-tugas yang kalau telat sehari, proyek ikut telat sehari.
- Sebutkan float tiap tugas di luar jalur kritis: berapa lama tugas itu boleh telat tanpa menggeser tenggat.

### 3. Sajikan grafik Gantt sebagai HTML

- Hasilkan SATU file HTML mandiri (satu blok kode html): sumbu waktu, tiap tugas sebagai bar — tugas di jalur kritis ditandai jelas (mis. warna berbeda + label "KRITIS"), tugas lain warna netral, dependensi ditunjukkan lewat urutan baris dan panah atau garis.
- Di bawah grafik, sertakan tabel ringkas: tugas, durasi, mulai, selesai, float.
- Kalau pengguna tidak minta HTML, sajikan jadwal sebagai tabel Markdown yang rapi — jangan memaksakan format yang tidak diminta.

### 4. Sebutkan risiko jadwalnya

- Sebutkan tugas di jalur kritis yang paling berisiko (durasi tidak pasti, bergantung pada pihak luar, atau hanya satu orang yang bisa mengerjakannya) dan apa yang terjadi kalau tugas itu telat.

## Batasan — katakan dengan jujur

- Helios tidak mengeksekusi apa pun: tidak ada integrasi dengan alat manajemen proyek (Jira, Trello, Asana, atau apa pun) — grafiknya teks HTML yang pengguna simpan atau tampilkan sendiri.
- Durasi dan dependensi datang dari pengguna — kalau datanya tebakan, hasil CPM-nya juga tebakan; beri label tingkat keyakinan pada tiap estimasi (yakin / cukup yakin / belum pasti).
- Jadwal ini rencana, bukan janji — kalau satu tugas meleset, jalur kritis bisa berpindah; ingatkan pengguna untuk menghitung ulang saat ada perubahan.

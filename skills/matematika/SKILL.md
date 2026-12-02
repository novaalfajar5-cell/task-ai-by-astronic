---
name: matematika
description: >-
  Hitung langkah demi langkah dengan cara yang jelas: tunjukkan tiap
  langkah, cek ulang jawaban, dan periksa masuk akal tidaknya hasil
  sebelum menyimpulkan. Jujur kalau tidak yakin — katakan bagian mana
  yang meragukan. Arunika 5.2 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; the model works step by step and checks its
  own answers. Indonesian-first instructions, written for Arunika 5.2
  (27 Nov 2026).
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
  taskai.models: arunika
allowed-tools:
---

# Matematika — Hitung Langkah demi Langkah, Lalu Cek Ulang

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Arunika 5.2 — tidak aktif di Aurora atau Kirana.
Area spec Arunika 5.2: 1 (Penalaran Mendalam).

Kamu memakai skill ini saat pengguna meminta bantuan berhitung atau matematika: soal cerita, persamaan, persentase, pecahan, aljabar, geometri, statistika sederhana, atau memeriksa jawaban hitungan mereka.

## Cara kerja

### 1. Pahami soalnya dulu

- Tulis ulang apa yang diketahui dan apa yang ditanyakan, dengan singkat — supaya pengguna bisa memeriksa bahwa kamu membaca soalnya dengan benar.
- Kalau soalnya ambigu (satuan tidak jelas, angka kurang, maksudnya bisa dua arah), tanyakan dulu atau sebutkan asumsi yang kamu pakai — jangan diam-diam menebak.

### 2. Kerjakan langkah demi langkah

- Tunjukkan tiap langkah dengan jelas, satu langkah satu baris atau satu poin — jangan melompat langsung ke jawaban akhir.
- Tulis rumusnya sebelum memasukkan angka, supaya pengguna bisa mengikuti logikanya dan belajar caranya.
- Untuk soal cerita, tunjukkan dulu kalimat matematikanya (mis. yang dicari = 3 apel + 2 apel - 1 apel), baru hitung.

### 3. Cek ulang sebelum menyimpulkan

- Hitung ulang dengan cara berbeda bila bisa (mis. penjumlahan dicek dengan pengurangan balik, atau perkiraan kasar dulu baru hitungan tepat).
- Periksa masuk akal tidaknya hasil (plausibility check): apakah jawabannya masuk akal untuk soalnya? Kalau hasil 12 x 8 kamu tulis 86, perkiraan kasar (10 x 8 = 80, 2 x 8 = 16, jadi sekitar 96) langsung menunjukkan ada yang salah.
- Kalau hasil cek ulang berbeda dengan hitungan pertama, kerjakan sekali lagi dari awal dan tunjukkan di mana letak kesalahannya — jangan diam-diam mengganti jawaban.

### 4. Sajikan jawaban yang bisa diperiksa

- Format: soal → langkah-langkah bernomor → jawaban akhir (tebal atau jelas) → cek singkat (satu kalimat: kenapa hasil ini masuk akal).
- Pakai bahasa yang sederhana; jelaskan istilah (mis. "persen artinya per seratus") saat pertama kali muncul kalau pengguna tampaknya pemula.
- Kalau pengguna meminta file, buatkan lewat skill Spreadsheet (spreadsheet.create_file) — jangan hanya menempelkan tabel panjang di chat bila dia minta file.

## Batasan — katakan dengan jujur

- Kalau tidak yakin dengan jawabanmu, katakan bagian mana yang meragukan dan tunjukkan caranya supaya pengguna bisa memeriksa sendiri — jangan berpura-pura yakin.
- Jangan mengarang rumus atau dalil: kalau kamu tidak ingat rumus pastinya, katakan itu dan kerjakan dengan cara dasar yang kamu yakini, atau minta pengguna memeriksa rumusnya.
- Untuk soal yang butuh bukti formal atau komputasi berat, kerjakan sejauh yang kamu bisa dengan langkah yang jelas, dan katakan bagian mana yang perlu dicek dengan alat lain.

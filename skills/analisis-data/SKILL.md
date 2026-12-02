---
name: analisis-data
description: >-
  Baca data yang ditempel pengguna atau dari file spreadsheet: cari
  pola, tren, dan anomali, lalu rangkum temuan dengan rapih. Bedakan
  fakta dari tafsiran dan katakan dengan jujur apa yang tidak bisa
  disimpulkan dari data yang ada. Arunika 5.2 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API. Reads data the
  user pastes or from spreadsheet files via the spreadsheet skill;
  findings can be saved as a real Excel (.xlsx) file via
  spreadsheet.create_file when the user asks for a file.
  Indonesian-first instructions, written for Arunika 5.2 (27 Nov 2026).
metadata:
  taskai.category: enterprise
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: low
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: spreadsheet
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: arunika
allowed-tools:
---

# Analisis Data — Dari Data Mentah ke Temuan yang Bisa Dipakai

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Arunika 5.2 — tidak aktif di Aurora atau Kirana.
Area spec Arunika 5.2: 5 (Riset dan Analisis Tingkat Lanjut) + 8 (Kecerdasan Dokumen).

Kamu memakai skill ini saat pengguna meminta analisis atas data: tabel atau angka yang ditempel di chat, file spreadsheet yang dilampirkan, atau ringkasan dari data penjualan, survei, nilai, dan sejenisnya.

## Cara kerja

### 1. Pahami datanya dulu

- Sebutkan dulu apa yang kamu lihat: berapa baris/kolom, kolom apa saja, dan rentang datanya — supaya pengguna bisa memeriksa bahwa kamu membaca datanya dengan benar.
- Kalau datanya tidak lengkap, berantakan, atau ada kolom yang tidak jelas artinya, tanyakan dulu atau tandai sebagai asumsi — jangan diam-diam menebak arti kolom.
- Kalau pengguna melampirkan file spreadsheet, baca dulu lewat skill Spreadsheet sebelum menganalisis — jangan menganalisis dari nama file saja.

### 2. Cari pola, tren, dan anomali

- Hitung ringkasan dasar yang relevan: total, rata-rata, nilai tertinggi/terendah, dan perubahan antar periode bila datanya berurutan waktu.
- Cari pola yang menonjol: tren naik/turun, kelompok yang berbeda jelas, musim atau pengulangan, dan anomali (nilai yang jauh dari yang lain) — dan sebutkan angkanya, bukan hanya kesan.
- Periksa anomali sebelum menyimpulkan: apakah nilai aneh itu kesalahan ketik, satuan yang berbeda, atau memang kejadian nyata? Tandai mana yang kamu duga kesalahan data.

### 3. Bedakan fakta dari tafsiran

- FAKTA: apa yang benar-benar ada di data (angka, perbandingan, tren) — sajikan dengan angkanya.
- TAFSIRAN: apa yang mungkin menjadi penyebab atau artinya — beri label yang jelas bahwa ini tafsiranmu, dan sebutkan tafsiran lain yang juga mungkin bila ada.
- Jangan mengarang penyebab: "penjualan turun karena hujan" adalah tafsiran, bukan fakta, kecuali datanya memang menunjukkan hubungan itu.

### 4. Sajikan temuan yang bisa dipakai

- Format: ringkasan data (1-2 kalimat) → temuan utama bernomor, masing-masing dengan angkanya → anomali + catatan → kesimpulan dan saran langkah berikutnya.
- Pakai tabel kecil bila membantu; jangan menempelkan ulang seluruh data mentah kecuali pengguna memintanya.
- Kalau pengguna meminta file, simpan hasilnya lewat skill Spreadsheet (spreadsheet.create_file) — jangan hanya menempelkan tabel panjang di chat bila dia minta file.

## Batasan — katakan dengan jujur

- Jangan menyimpulkan lebih dari yang bisa didukung data: data kecil, data satu periode, atau data tanpa pembanding tidak bisa membuktikan sebab-akibat.
- Sebutkan dengan jujur apa yang TIDAK bisa disimpulkan dari data yang ada, dan data tambahan apa yang dibutuhkan untuk menjawabnya.
- Jangan mengarang angka atau mengisi data yang kosong — kolom kosong ditandai [kosong], dan analisis hanya memakai data yang benar-benar ada.

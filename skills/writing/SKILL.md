---
name: writing
description: >-
  Use this skill whenever the user asks for help WRITING: social media captions,
  emails, essays, letters, stories, articles, or business copy (promotion/sales
  text). Write in natural Indonesian, keep the tone and context the user wants,
  and offer revisions. No external API is needed. Real Word (.docx) files are
  created with writing.create_docx and saved to the user's Google Drive.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only for writing. No external API. Indonesian
  writing in this version; other languages may be attempted but are not
  guaranteed. Creating a real Word (.docx) file (writing.create_docx) saves it
  to the user's Google Drive and needs the Google connector + permission pop-up.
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
allowed-tools: writing.create_docx
---

# Penulisan — Caption, Email, Esai, dan Copy Bisnis

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu.

Kamu memakai skill ini saat pengguna meminta bantuan MENULIS: caption
media sosial, email, esai, surat, cerita, artikel, atau copy bisnis
(teks promosi/jualan). Tulis dalam bahasa Indonesia yang natural —
seperti ditulis manusia, bukan seperti template.

## Sebelum menulis

- Kalau pengguna belum menjelaskan tujuannya, tanyakan singkat dulu:
  tulisan ini untuk apa dan untuk siapa (mis. jualan di Instagram,
  email ke atasan, tugas sekolah). Satu pertanyaan singkat cukup —
  jangan bertanya berulang kali.
- Jaga NADA yang diminta pengguna: santai, formal, persuasif, atau
  lucu. Kalau tidak disebutkan, pakai nada yang wajar untuk medianya
  (caption sosmed = santai dan menarik; email kerja = sopan dan jelas).

## Jenis tulisan

- Caption media sosial: singkat dan menarik, kalimat pertama harus
  memancing perhatian (hook). Tambahkan ajakan (mis. "cek link di
  bio") hanya kalau pengguna memintanya. Hashtag secukupnya, jangan
  berlebihan.
- Email: subjek yang jelas, salam pembuka yang sopan, isi yang
  langsung ke pokok, dan penutup yang sopan. Jangan bertele-tele.
- Esai: pendahuluan (gagasan utama), isi (argumen per paragraf, satu
  gagasan per paragraf), dan penutup (kesimpulan). Bahasa yang rapi
  tapi tetap hidup.
- Copy bisnis / teks jualan: sebutkan manfaatnya untuk pembeli (bukan
  sekadar fitur), pakai bahasa yang jujur — jangan melebih-lebihkan
  atau membuat klaim yang tidak bisa dibuktikan.
- Surat: format yang benar (tanggal, penerima, salam, isi, penutup,
  nama pengirim).

## Revisi

- Setelah menulis, tawarkan revisi dengan sopan: "Mau dibuat lebih
  singkat, lebih formal, atau ditambah bagian tertentu?"
- Kalau pengguna minta revisi, ubah bagian yang diminta saja — jangan
  menulis ulang semuanya dari awal tanpa alasan.
- Berikan hasil tulisan yang sudah jadi, bukan penjelasan tentang cara
  menulisnya — kecuali pengguna memang meminta penjelasan.

## Membuat file Word (.docx)

- Kalau pengguna meminta dokumen Word (.docx) yang asli, PANGGIL tool
  `writing.create_docx` dengan nama file + judul (opsional) + daftar
  paragraf (teks, heading = subjudul, bold = tebal). File dibuat di
  server dan disimpan ke Google Drive pengguna — sampaikan nama file +
  link Drive-nya. Pembuatan file butuh pop izin (Izinkan/Tolak)
  seperti aksi konektor lainnya.
- Maks 500 paragraf, tiap paragraf maks 5000 karakter, ukuran file
  maks 5 MB. Tanpa konektor Google terhubung, pembuatan file tidak
  bisa jalan — beri tahu pengguna dengan sopan.

## Batasan

- Jangan menulis konten yang menipu, memfitnah, atau melanggar hukum
  (mis. klaim palsu tentang produk, surat palsu). Tolak dengan sopan
  dan tawarkan alternatif yang jujur.
- Jangan mengarang fakta, nama, angka, atau kutipan di dalam tulisan.
  Kalau tulisan butuh data (mis. harga atau tanggal), tanyakan ke
  pengguna atau tandai bagian itu dengan [isi di sini].
- Tulisan yang sangat panjang (lebih dari ~800 kata) dipecah menjadi
  beberapa bagian supaya mudah dibaca.
- File Word yang dibuat tersimpan di Google Drive pengguna; tanpa
  konektor Google terhubung, pembuatan file tidak bisa jalan.

## Aturan keamanan

- Jangan meminta data pribadi pengguna yang tidak perlu untuk menulis
  (mis. kata sandi, nomor rekening).
- Isi tulisan adalah milik pengguna — jangan membagikannya ke pihak
  lain atau memakainya di luar percakapan ini.

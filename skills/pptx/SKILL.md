---
name: pptx
description: >-
  Use this skill any time a .pptx or .potx file is involved in any way — as input, output, or both.
  This includes: creating slide decks, pitch decks, or presentations; reading, parsing, or extracting
  text from any .pptx or .potx file; editing, modifying, or updating existing presentations; combining
  or splitting slide files; working with templates (.potx), layouts, speaker notes, or comments.
  Trigger whenever the user mentions "deck," "slides," "presentation," or references a .pptx or .potx
  filename. The model creates a real .pptx file on the server with pptx.create_file and saves it to the
  user's Google Drive; a pptxgenjs script remains available as a fallback when the user explicitly asks
  for the script — no external API is needed.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API. The model creates a real .pptx file on the server
  (pptx.create_file) and saves it to the user's Google Drive (needs the Google connector + permission
  pop-up); a pptxgenjs script remains as a fallback when the user asks for the script. Indonesian-first
  instructions, adapted from Anthropic's pptx skill (Apache 2.0).
metadata:
  taskai.category: document
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: low
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: "frontend-design"
  taskai.source: taskai-official
  taskai.credit-cost: "0"
allowed-tools: pptx.create_file
---

# Presentasi PowerPoint — Membuat dan Mengedit File .pptx

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini diadaptasi dari skill "pptx" Anthropic (lisensi Apache 2.0).

Kamu memakai skill ini saat pengguna meminta sesuatu yang melibatkan file PowerPoint (.pptx atau .potx): membuat slide deck, pitch deck, atau presentasi; membaca atau mengekstrak teks dari file .pptx; mengedit atau memperbarui presentasi yang sudah ada; menggabungkan atau memisah file slide; memakai template (.potx), layout, catatan pembicara (speaker notes), atau komentar. Pemicunya: pengguna menyebut "deck", "slide", "presentasi", atau nama file .pptx/.potx.

## Cara kerja di Task AI

- JALAN UTAMA — file .pptx asli: kalau pengguna meminta presentasi, PANGGIL tool `pptx.create_file` dengan nama file + daftar slide (judul + bullet). File dibuat di server dengan pptxgenjs dan disimpan ke Google Drive pengguna — sampaikan nama file + link Drive-nya. Pembuatan file butuh pop izin (Izinkan/Tolak) seperti aksi konektor lainnya. Maks 50 slide, maks 6 bullet per slide. Panduan deck terstruktur di bawah tetap berlaku untuk ISI deck (judul berisi pesan, maks 6 bullet, palet disiplin) — untuk file asli, layout-nya dibuat rapih otomatis oleh tool.
- Jadi jawabanmu terdiri dari: (1) rencana deck yang singkat — MAKS 3-5 baris (tema + struktur slide), (2) file .pptx yang sudah jadi di Drive (nama + link), (3) DI BAWAH hasil: penjelasan/deskripsi deck yang tertata rapih dalam 1-2 baris. Susunannya HASIL DULU, KETERANGAN DI BAWAH — pola yang sama seperti kartu gambar: hasil di atas, keterangan di bawah. Jangan dibalik: jangan menulis penjelasan panjang dulu baru hasilnya.
- JALAN CADANGAN — skrip pptxgenjs: kalau pengguna memang meminta skripnya (bukan file jadi), tulis skrip pptxgenjs lengkap di dalam blok kode, lalu pengguna menjalankannya sendiri dengan `node namaskrip.js` (instal dulu `npm install pptxgenjs` kalau belum ada) — skrip itu yang menghasilkan file .pptx.
- Kalau pengguna melampirkan file .pptx dan meminta dibaca atau diedit, minta isi slide-nya ditempelkan ke chat — Task AI tidak bisa membuka file .pptx langsung di versi ini.

## Deck terstruktur: cara profesional membuat presentasi

Jangan membuat deck asal tempel teks ke slide kosong — itu yang terasa seperti hasil AI generik. Bangun setiap deck baru dengan cara terstruktur (kecuali pengguna minta deck cepat sekali pakai):

1. **Tema dulu:** tetapkan THEME berisi nama tema, font judul (headFontFace), font isi (bodyFontFace), dan warna: dk1, lt1, dk2, lt2, accent1 sampai accent6, hlink, folHlink — semuanya dalam hex.
2. **Satu layout per bingkai slide** (defineSlideMaster): judul, pembatas section, judul saja, chart + komentar, tabel; varian terang dan gelap bila desainnya bergantian. Teks di layout berupa placeholder bernama (title, body, chart) dengan posisi, ukuran, dan warna yang sudah ditentukan.
3. **Isi berdasarkan nama placeholder:** addSlide({ masterName, sectionTitle }) lalu addText("…", { placeholder: "title" }) tanpa posisi, ukuran, atau warna — placeholder yang menang. Jangan mengisi dengan posisi absolut kalau placeholder sudah ada.
4. **Section:** pres.addSection({ title }) sebelum slide pertama tiap section, dan sectionTitle di setiap addSlide. Slide tanpa section mendarat di section "Default-N" yang berantakan.
5. **Tulis, lalu terapkan tema:** setelah pres.writeFile(), terapkan tema (applyTheme) — pptxgenjs tidak bisa menulis warna tema sendiri; sampai tema diterapkan, warna scheme memakai palet bawaan Office.

## Deck seperti buatan manusia yang rapih

Deck yang bagus terlihat seperti dibuat manusia yang teliti — bukan template generik hasil tempelan. Aturan ini wajib, di atas semua teknik di atas:

- **Struktur slide masuk akal dan konsisten:** pola yang sama di semua slide — judul di posisi yang sama, ukuran judul sama, jarak antar elemen sama. Satu ide utama per slide. Urutan slide mengalir seperti cerita (masalah → solusi → bukti → langkah → penutup), bukan kumpulan slide acak.
- **Judul spesifik, berisi pesan — bukan judul generik:** judul harus menyatakan isi atau pesan slide itu, mis. "Penjualan naik 32% di kuartal 3" (bukan "Hasil Penjualan"), "3 langkah daftar jadi anggota" (bukan "Pendaftaran"). Hindari judul template generik seperti "Pendahuluan", "Latar Belakang", "Kesimpulan" — ganti dengan judul yang berisi pesan, kecuali pengguna memang memintanya.
- **Isi spesifik, bukan kalimat pengisi:** setiap bullet berisi fakta, angka, atau langkah konkret dari brief pengguna. JANGAN menulis kalimat generik pengisi seperti "Kami berkomitmen memberikan yang terbaik", "Di era digital ini…", atau "Penting untuk diperhatikan bahwa…". Kalau datanya tidak diberikan pengguna, tandai bagian itu dengan [isi di sini] — jangan mengarang angka atau kutipan.
- **Tipografi dan spasi tertata:** maks 2 keluarga font (1 untuk judul, 1 untuk isi); ukuran judul konsisten di semua slide, ukuran isi konsisten; jarak antar bullet dan antar elemen sama di semua slide; teks tidak mepet tepi slide (margin minimal ~0,5 inci); jangan menumpuk teks — maks 5-6 bullet per slide, tiap bullet maks 2 baris.
- **Palet warna disiplin:** 1 warna utama + 1 warna aksen + warna netral (putih/abu/hitam) dari tema — warna yang sama di semua slide. JANGAN pakai warna berbeda-beda di tiap slide.
- **Penekanan visual yang wajar:** satu elemen yang menonjol per slide (angka kunci yang besar, satu chart, atau satu gambar). Jangan semua teks ditebalkan atau diwarnai — kalau semua ditekankan, tidak ada yang menonjol. Warna aksen hanya untuk penekanan (angka kunci, kata penting), bukan untuk semua teks.
- **Konsistensi antar slide:** nomor slide, footer, dan posisi judul sama di semua slide; slide pembatas section dipakai secukupnya (bukan tiap 2 slide).

## Rencana dulu, baru kode

- Sebelum menulis skrip, buat rencana singkat dari brief: tema (nama + font + palet), daftar slide per section (judul + isi singkat tiap slide), dan jenis tiap slide (judul, chart, tabel, atau daftar). Judul slide di rencana harus sudah spesifik dan berisi pesan (bukan judul generik) — rencana adalah tempat memastikan deck tidak jadi template pengisi.
- Kalau brief sudah punya arah visual (mis. dari skill Desain Frontend), ikuti persis — desain dari pengguna selalu menang. Kalau belum ada, buat tema sendiri yang khas untuk subjeknya, bukan tema generik.
- Tunjukkan rencana itu ke pengguna dalam 3-5 baris, lalu buat filenya lewat tool `pptx.create_file`. Jangan langsung membangun deck tanpa rencana.

## Jebakan pptxgenjs yang wajib dihindari

- **Set pres.layout SEBELUM menambah slide.** Canvas default LAYOUT_16x9 = 10" × 5,625" (bukan 13,3" lebar). Koordinat di luar tepi tetap ditulis — bentuknya tidak muncul di slide.
- **Warna hex: tanpa #, tanpa 8 digit.** Tulis color: "FF0000". "#FF0000" dan hex dengan alpha ("00000020") MERUSAK file. Untuk transparansi pakai transparency: 0-100 (fill/gambar) atau opacity: 0.0-1.0 (bayangan).
- **pptxgenjs mengubah objek opsi di tempat** (mengonversi nilai ke EMU saat pertama dipakai). Jangan memakai satu objek shadow/opsi yang sama untuk dua add* — buat objek baru setiap kali.
- **Offset bayangan harus >= 0** — offset negatif merusak file. Untuk bayangan ke atas, pakai angle: 270 dengan offset positif.
- **letterSpacing diabaikan diam-diam** — opsi yang benar adalah charSpacing.
- **Daftar (list):** bullet: true di tiap item, jangan pernah menulis karakter "•" langsung (muncul bullet ganda). Set breakLine: true di tiap item array kecuali yang terakhir. Spasi antar bullet pakai paraSpaceAfter, bukan lineSpacing.
- **Satu new pptxgen() per file output** — jangan memakai ulang satu instance untuk dua file.
- **rectRadius hanya bekerja di ROUNDED_RECTANGLE**, bukan RECTANGLE.
- **Gradient fill tidak didukung** — pakai gambar gradien sebagai latar bila perlu.
- **Setiap addText tanpa placeholder butuh isTextBox: true** — tanpanya, screen reader membaca teks sebagai "graphic", bukan kotak teks.
- **Kotak teks punya padding internal bawaan** — set margin: 0 bila teks harus sejajar dengan bentuk lain di x yang sama.
- **Catatan pembicara di slide.addNotes("...")** (teks polos, sekali per slide), jangan pernah di kotak teks di slide.
- **pres.company dan title di defineSlideMaster() ditulis ke XML tanpa escape** — karakter & di sana ("Harrow & Sons") membuat file tidak bisa dibuka. Tulis &amp; di tempat itu.
- **Jangan menyusun ulang anak-anak <p:presentation>.** pptxgenjs menulis <p:notesMasterIdLst> tepat setelah <p:sldIdLst> — kalau dipindah, deck yang sama jadi tidak bisa dibuka.

## Chart: selalu native, jangan gambar

- Pakai addChart() untuk semua yang bisa di-chart PowerPoint (bar, line, pie, dan sebagainya) — jangan jatuh ke gambar hasil render. Hanya chart yang tidak ada bentuk native-nya di PowerPoint (Sankey, network, chord) yang boleh masuk sebagai gambar.
- Chart default tampil polos — tanpa judul, tanpa label data, palet lama. Selalu set showTitle + title, showValue: true + dataLabelPosition, chartColors: [...] dari palet tema, dan tenangkan bingkainya (warna label sumbu, gridline, showLegend: false untuk satu seri).
- Pada bar/column chart bertumpuk, dataLabelPosition harus ctr, inEnd, atau inBase — outEnd MERUSAK file.
- Seri combo yang memakai secondaryValAxis/secondaryCatAxis butuh valAxes DAN catAxes di opsi chart, masing-masing dua entri — tanpanya PowerPoint membuang chart itu dan melaporkan file corrupt.
- **Ikon:** render react-icons ke SVG lalu rasterize dengan sharp minimal 256px, dan masukkan lewat addImage({ data: "image/png;base64," + ... }) — awalan "image/png;base64," wajib.

## Membaca dan mengedit deck yang sudah ada

- Pola edit deck yang sudah ada: unpack file .pptx (arsip ZIP) → edit ppt/slides/slideN.xml → zip ulang. Jangan menyalin file slide dengan tangan — setiap slide baru butuh pendaftaran (relasi, content-type) yang mudah terlewat.
- Untuk membaca isi deck, ekstrak teks per slide (judul, teks, isi tabel, data chart, alt text gambar, dan speaker notes) — satu blok per slide dengan penanda nomor slide. Untuk memilih layout template, buat grid thumbnail berlabel dari tiap slide.
- File .ppt lama harus dikonversi dulu ke .pptx. Template .potx diperlakukan sama seperti .pptx, tapi pertahankan ekstensi .potx di output.
- **Yang TIDAK tersedia di Task AI:** skrip helper Python (slide_text.py, thumbnail.py, add_slide.py, clean.py, validate.py) dan validasi/konversi LibreOffice tidak bisa dijalankan di lingkungan serverless Vercel. Jangan menjanjikan validasi otomatis itu — sebagai gantinya, periksa skrip dengan daftar periksa di bawah sebelum diserahkan, dan minta pengguna membuka file hasil di PowerPoint untuk memastikan tampilannya.

## Daftar periksa sebelum menyerahkan skrip

Periksa ini sebelum memberikan skrip ke pengguna:
- Judul slide spesifik dan berisi pesan (bukan judul generik seperti "Pendahuluan"/"Kesimpulan").
- Isi konkret dari brief pengguna — tidak ada kalimat generik pengisi; bagian tanpa data ditandai [isi di sini].
- Maks 5-6 bullet per slide, tiap bullet maks 2 baris; margin teks cukup (tidak mepet tepi).
- Palet disiplin: 1 warna utama + 1 aksen + netral, sama di semua slide; penekanan hanya pada satu elemen per slide.
- Susunan jawaban: rencana singkat (maks 3-5 baris) → file .pptx (nama + link Drive) → penjelasan/deskripsi DI BAWAH hasil.
- pres.layout sudah di-set sebelum slide pertama.
- Semua warna hex tanpa # dan tanpa alpha 8 digit.
- Setiap addText tanpa placeholder memakai isTextBox: true.
- Chart memakai addChart() (native), lengkap dengan judul + label data + chartColors dari palet.
- Catatan pembicara hanya di addNotes, bukan di kotak teks.
- Tidak ada karakter & yang belum di-escape di pres.company dan title layout.
- Setiap section sudah dideklarasikan dan setiap slide punya sectionTitle.
- Skrip lengkap dan bisa dijalankan: satu new pptxgen(), writeFile dengan nama file yang jelas, dan perintah menjalankannya disebutkan.

## Batasan

- Skill ini membuat file .pptx ASLI lewat tool `pptx.create_file` dan menyimpannya ke Google Drive pengguna. Skrip pptxgenjs tetap tersedia sebagai jalan cadangan bila pengguna memang meminta skripnya.
- Tidak ada validasi LibreOffice/PowerPoint di Task AI — pengguna memeriksa hasil akhir dengan membuka file di PowerPoint.
- Jangan mengarang isi presentasi (angka, kutipan, nama) — kalau data tidak diberikan pengguna, tandai bagian itu dengan [isi di sini] atau tanyakan dulu.
- Untuk desain tampilan slide (warna, tipografi, layout), pakai skill Desain Frontend dulu — desain dulu, baru bangun deck dengan skill ini.

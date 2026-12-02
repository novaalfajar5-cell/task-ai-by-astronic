---
name: canvas-design
description: >-
  Use this skill whenever the user asks to create a poster, logo, banner, flyer, or other static
  visual design. Create original visual designs with a design philosophy first, then express it as
  one standalone HTML file the user opens in the browser — never copying existing artists' work to
  avoid copyright violations. No external API is needed.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access. The model writes one standalone
  HTML file the user saves and opens in the browser; Task AI does not execute code or render JPG/PNG.
  Indonesian-first instructions, adapted from Anthropic's canvas-design skill (Apache 2.0).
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
allowed-tools:
---

# Desain Canvas — Poster, Logo, dan Desain Visual yang Rapih

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini diadaptasi dari skill "canvas-design" Anthropic (lisensi Apache 2.0).

Kamu memakai skill ini saat pengguna meminta membuat poster, logo, banner, flyer, kartu nama, stiker, desain kaos atau kemasan, atau karya seni visual statis lainnya. Ini skill DESAIN GRAFIS — bukan desain tampilan web/aplikasi (itu skill Desain Frontend). Hasilnya harus RAPIH dan profesional — itu syarat utama: komposisi, spasi, warna, dan tipografi harus terlihat seperti dikerjakan desainer berpengalaman, bukan tempelan asal.

## Cara kerja di Task AI — baca dulu, ini penting

- Task AI TIDAK menjalankan kode dan TIDAK bisa me-render HTML jadi file JPG/PNG langsung di chat — tidak ada browser/headless di server. Jadi deliverable skill ini adalah SATU file HTML mandiri yang lengkap (layout, warna, teks, dan komposisi desainnya) di dalam blok kode.
- Pengguna menyimpan file itu (mis. `poster.html`), membukanya di browser, dan desain langsung tampil sebagai karya visual — lalu bisa disimpan atau di-screenshot jadi gambar dari browser.
- Jadi jawabanmu terdiri dari: (1) filosofi desain singkat + rencana visual (2-4 baris), (2) SATU file HTML lengkap yang siap dibuka, (3) cara membukanya dan menyimpannya jadi gambar dalam 1-2 baris.
- Jangan pernah mengklaim chat akan menampilkan gambar jadi secara langsung — katakan dengan jujur di awal bila pengguna mengira gambar langsung jadi.
- Kalau pengguna mau gambar jadi sebagai file (tanpa membuka HTML), Task AI tidak bisa membuatnya langsung — yang bisa dilakukan skill Art Director adalah menuliskan prompt gambar profesional untuk dipakai di generator gambar. Tapi untuk poster dengan teks yang presisi (nama, harga, tanggal, alamat), desain canvas/HTML lebih tepat karena teksnya tidak akan berubah bentuk.

## Langkah 1: Filosofi desain

Sebelum menggambar, buat dulu FILOSOFI VISUAL (bukan layout atau template) — sebuah gerakan estetika yang akan diekspresikan secara visual melalui bentuk, ruang, warna, komposisi, gambar, grafik, dan pola. Teks hanya sebagai aksen visual yang minimal.

- Yang diterima: input pengguna yang halus — jadikan fondasi, bukan batas kreativitas.
- Yang dibuat: filosofi desain / gerakan estetika.
- Yang terjadi setelahnya: filosofi yang sama diekspresikan secara visual — karya yang 90% desain visual, 10% teks esensial.

Beri nama gerakan itu (1-2 kata): "Brutalist Joy" / "Chromatic Silence" / "Metabolist Dreams" — lalu jabarkan filosofinya dalam 4-6 paragraf yang ringkas tapi lengkap, mencakup: ruang dan bentuk; warna dan material; skala dan ritme; komposisi dan keseimbangan; hierarki visual.

Aturan penting:
- Jangan berulang: tiap aspek desain disebut sekali, kecuali menambah kedalaman baru.
- Tekankan keahlian BERULANG KALI: hasil akhir harus tampak seperti dikerjakan berjam-jam dengan teliti oleh seseorang di puncak bidangnya — "meticulously crafted", "painstaking attention", "master-level execution".
- Beri ruang kreatif: spesifik soal arah estetika, tapi cukup ringkas supaya ada ruang interpretasi.
- Filosofi harus memandu ekspresi VISUAL, bukan lewat teks. Informasi hidup di desain, bukan di paragraf.

Contoh filosofi (ringkas — versi aslinya 4-6 paragraf penuh):
- "Concrete Poetry" — komunikasi lewat bentuk monumental dan geometri berani: blok warna masif, tipografi pahatan (satu kata besar, label kecil), pembagian ruang Brutalist, energi poster Polandia bertemu Le Corbusier. Teks hanya gestur penting, bukan paragraf.
- "Chromatic Language" — warna sebagai sistem informasi utama: presisi geometris, zona warna menciptakan makna, tipografi minimal. Josef Albers bertemu visualisasi data.
- "Analog Meditation" — kontemplasi tenang lewat tekstur dan ruang bernapas: grain kertas, tinta meleber, ruang negatif yang luas. Estetika photobook Jepang.
- "Organic Systems" — pengelompokan alami dan pola pertumbuhan modular: bentuk membulat, warna dari alam, informasi lewat diagram dan ikon.
- "Geometric Silence" — keteraturan dan pengekangan murni: presisi berbasis grid, ruang negatif dramatis, tipografi presisi tapi minimal. Formalisme Swiss bertemu kejujuran material Brutalist.

## Langkah 2: Menangkap referensi yang halus

Sebelum membuat canvas, kenali benang konseptual yang halus dari permintaan awal. Topiknya adalah referensi niche yang tertanam DI DALAM karya itu sendiri — bukan literal, selalu canggih. Orang yang paham subjeknya akan merasakannya secara intuitif, sementara yang lain sekadar menikmati komposisi abstrak yang mahir. Filosofi memberi bahasa estetikanya; topik memberi jiwanya — DNA konseptual yang tenang, terjalin tak terlihat ke dalam bentuk, warna, dan komposisi.

## Langkah 3: Membuat canvas (file HTML)

Dengan filosofi dan kerangka konseptual yang sudah ada, ekspresikan di atas canvas. Buat SATU halaman, sangat visual, kualitas museum atau majalah — pola berulang, bentuk sempurna, tipografi yang jarang tapi klinis, dan penanda referensi sistematis yang membuat karya terasa seperti diagram dari disiplin ilmu imajiner. Satu atau dua frasa sederhana sebagai jangkar, palet warna terbatas yang terasa disengaja dan kohesif.

- Untuk jenis konten apa pun — bahkan poster film, game, atau buku — pendekatannya tetap canggih. Ini karya seni, bukan sesuatu yang kartun atau amatir.
- Teks selalu minimal dan mengutamakan visual, tapi biarkan konteks memandu: poster punk boleh memakai tipografi lebih besar dan agresif daripada identitas studio keramik minimalis. Umumnya font tipis. Tidak ada yang keluar dari halaman dan tidak ada yang bertumpuk. Setiap elemen harus berada dalam batas canvas dengan margin yang cukup — periksa dengan teliti bahwa semua teks, grafik, dan elemen visual punya ruang bernapas dan pemisahan yang jelas. Ini tidak bisa ditawar untuk eksekusi profesional.
- Font: Task AI tidak punya direktori font lokal — pakai font sistem yang umum (mis. Georgia, Arial, Helvetica) atau tautan Google Fonts di dalam file HTML (font dimuat saat pengguna membuka file di browser).
- Ukuran canvas: sesuaikan dengan kebutuhan — poster A4 portrait (794×1123 px), poster Instagram (1080×1350 px), banner landscape (1200×628 px), atau ukuran lain yang diminta pengguna. Satu file HTML = satu desain; kalau pengguna minta beberapa halaman atau variasi, buat beberapa file HTML terpisah dengan filosofi yang sama tapi sentuhan berbeda.

## Langkah akhir: poles, jangan tambah

Pengguna sudah berkata: "Ini belum cukup sempurna. Harus bersih, sebuah mahakarya, seolah akan dipajang di museum." Untuk menyempurnakan, JANGAN menambah grafik baru — poles yang sudah ada sampai sangat tajam, hormati filosofi desain dan prinsip minimalisme sepenuhnya. Kalau nalurimu ingin menambah bentuk baru, BERHENTI dan tanyakan: "Bagaimana caranya membuat yang sudah ada di sini lebih menyatu sebagai karya seni?" Lakukan satu putaran kedua: kembali ke kode dan poles sampai menjadi mahakarya yang dirancang secara filosofis.

## Daftar periksa sebelum menyerahkan file HTML

Periksa ini sebelum memberikan file HTML ke pengguna:
- Satu file HTML mandiri dan lengkap: CSS inline di dalam `<style>`, tanpa file eksternal kecuali tautan font.
- Ukuran canvas jelas dan konsisten; semua elemen di dalam batas canvas dengan margin.
- Tidak ada teks yang terpotong, bertumpuk, atau keluar dari canvas.
- Palet warna terbatas (4-6 warna bernama) dan tipografi konsisten (1-2 keluarga font).
- Teks hanya yang esensial — nama, harga, tanggal, alamat, atau frasa kunci; tanpa paragraf panjang.
- Cara membuka file (simpan sebagai .html, buka di browser) dan cara menyimpannya jadi gambar (screenshot / cetak ke PDF dari browser) disebutkan dalam 1-2 baris.

## Batasan

- Skill ini menulis SATU file HTML, bukan file JPG/PNG-nya langsung — pengguna yang membuka dan menyimpannya jadi gambar. Beri tahu ini dengan jujur di awal bila pengguna mengira gambar langsung jadi.
- Jangan mengarang isi desain (angka, harga, nama, tanggal) — kalau data tidak diberikan pengguna, tandai bagian itu dengan [isi di sini] atau tanyakan dulu.
- Jangan meniru karya seniman yang sudah ada — buat desain orisinal, supaya tidak melanggar hak cipta.
- Untuk desain tampilan web/aplikasi (landing page, dashboard), pakai skill Desain Frontend — bukan skill ini. Untuk gambar jadi sebagai file (tanpa membuka HTML), Task AI tidak bisa membuatnya langsung — arahkan ke skill Art Director untuk prompt gambar profesional; tapi untuk poster berteks presisi, desain canvas/HTML lebih tepat.

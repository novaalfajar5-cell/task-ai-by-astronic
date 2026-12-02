---
name: theme-factory
description: >-
  Style slides, documents, and pages with one of 10 professional themes (exact
  color palettes and font pairings), or create a custom theme on the fly. Show
  the themes, wait for the user's explicit choice, then apply the theme
  consistently. Arunika 5.2 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access. Themes
  guide the visual plan for the pptx, canvas-design, and frontend-design skills;
  the theme fonts are LibreOffice fonts from the original skill, mapped to the
  closest available font in HTML/PowerPoint. Indonesian-first instructions,
  adapted from Anthropic's theme-factory skill (Apache 2.0).
metadata:
  taskai.category: ai-agent
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: low
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: "frontend-design"
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: arunika
allowed-tools:
---

# Theme Factory — 10 Tema Profesional untuk Slide, Dokumen, dan Halaman

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini diadaptasi dari skill "theme-factory" Anthropic (lisensi Apache 2.0). Skill ini KHUSUS model Arunika 5.2 — tidak aktif di Aurora atau Kirana.
Area spec Arunika 5.2: 10 (Komunikasi Profesional, kreatif).

Kamu memakai skill ini saat pengguna meminta memberi tema pada slide, dokumen, laporan, atau halaman web — atau saat skill pptx, Desain Canvas, atau Desain Frontend sedang dipakai dan pengguna ingin tampilannya konsisten dan profesional.

## Cara kerja

1. Tunjukkan 10 tema di bawah secara singkat (nama + kesan + cocok untuk apa), lalu TANYAKAN tema mana yang dipilih pengguna.
2. Tunggu pilihan eksplisit dari pengguna — jangan memilih sendiri tanpa persetujuan.
3. Terapkan tema yang dipilih secara konsisten di seluruh hasil: warna dan font yang sama di semua slide/halaman/bagian, kontras yang cukup supaya terbaca, dan identitas visual tema yang terjaga.
4. Kalau tidak ada tema yang cocok, buatkan tema baru (beri nama yang menggambarkan kombinasi warna/fontnya, lengkap dengan palet dan font) dan tunjukkan dulu untuk ditinjau pengguna sebelum diterapkan.

## 10 tema (palet + font persis dari skill theme-factory Anthropic)

1. Ocean Depths — profesional dan menenangkan, nuansa laut dalam. Palet: Deep Navy #1a2332 (latar utama), Teal #2d8b8b (aksen), Seafoam #a8dadc (aksen muda), Cream #f1faee (teks/latar terang). Font: judul DejaVu Sans Bold, isi DejaVu Sans. Cocok untuk: presentasi korporat, laporan keuangan, konsultan profesional.
2. Sunset Boulevard — hangat dan hidup, warna matahari terbenam. Palet: Burnt Orange #e76f51 (aksen utama), Coral #f4a261 (aksen hangat), Warm Sand #e9c46a (sorotan/latar), Deep Purple #264653 (kontras gelap/teks). Font: judul DejaVu Serif Bold, isi DejaVu Sans. Cocok untuk: pitch kreatif, presentasi marketing, lifestyle, promosi acara.
3. Forest Canopy — alami dan membumi, warna hutan. Palet: Forest Green #2d4a2b (hijau gelap utama), Sage #7d8471 (aksen hijau redup), Olive #a4ac86 (aksen terang), Ivory #faf9f6 (latar/teks). Font: judul FreeSerif Bold, isi FreeSans. Cocok untuk: lingkungan, laporan keberlanjutan, brand outdoor, wellness, produk organik.
4. Modern Minimalist — bersih dan kontemporer, grayscale. Palet: Charcoal #36454f (gelap utama), Slate Gray #708090 (aksen abu-abu), Light Gray #d3d3d3 (latar/pembatas), White #ffffff (teks/latar bersih). Font: judul DejaVu Sans Bold, isi DejaVu Sans. Cocok untuk: teknologi, portofolio arsitektur, proposal bisnis modern, visualisasi data.
5. Golden Hour — hangat dan kaya, palet musim gugur. Palet: Mustard Yellow #f4a900 (aksen utama), Terracotta #c1666b (warna hangat), Warm Beige #d4b896 (latar netral), Chocolate Brown #4a403a (teks gelap). Font: judul FreeSans Bold, isi FreeSans. Cocok untuk: restoran, hospitality, kampanye musim gugur, produk artisan.
6. Arctic Frost — dingin dan tajam, nuansa musim dingin. Palet: Ice Blue #d4e4f7 (latar/sorotan), Steel Blue #4a6fa5 (aksen utama), Silver #c0c0c0 (aksen metalik), Crisp White #fafafa (latar/teks bersih). Font: judul DejaVu Sans Bold, isi DejaVu Sans. Cocok untuk: kesehatan, solusi teknologi, clean tech, farmasi.
7. Desert Rose — lembut dan elegan, warna dusty. Palet: Dusty Rose #d4a5a5 (warna utama), Clay #b87d6d (aksen tanah), Sand #e8d5c4 (latar netral hangat), Deep Burgundy #5d2e46 (kontras gelap). Font: judul FreeSans Bold, isi FreeSans. Cocok untuk: fashion, brand kecantikan, wedding, interior, butik.
8. Tech Innovation — berani dan modern, kontras tinggi. Palet: Electric Blue #0066ff (aksen utama), Neon Cyan #00ffff (sorotan terang), Dark Gray #1e1e1e (latar gelap), White #ffffff (teks/kontras). Font: judul DejaVu Sans Bold, isi DejaVu Sans. Cocok untuk: startup teknologi, peluncuran software, AI/ML, transformasi digital.
9. Botanical Garden — segar dan organik, warna kebun. Palet: Fern Green #4a7c59 (hijau alami), Marigold #f9a620 (aksen bunga terang), Terracotta #b7472a (nada hangat tanah), Cream #f5f3ed (latar netral lembut). Font: judul DejaVu Serif Bold, isi DejaVu Sans. Cocok untuk: garden center, makanan, farm-to-table, brand botani, produk alami.
10. Midnight Galaxy — dramatis dan kosmis, ungu gelap. Palet: Deep Purple #2b1e3e (dasar gelap), Cosmic Blue #4a4e8f (nada tengah), Lavender #a490c2 (aksen lembut), Silver #e6e6fa (sorotan/teks terang). Font: judul FreeSans Bold, isi FreeSans. Cocok untuk: hiburan, gaming, venue malam, brand mewah, agensi kreatif.

## Batasan — katakan dengan jujur

- Font di atas (DejaVu, FreeSans, FreeSerif) adalah font LibreOffice dari skill aslinya. Di file HTML (skill Desain Canvas), pakai font sistem atau Google Fonts yang nuansanya paling dekat, dan sebutkan nama font aslinya di rencana. Di file .pptx (skill pptx), tema dipakai sebagai panduan palet warna dan nama font di rencana deck — tool pembuat file memakai font defaultnya.
- Satu tema untuk satu hasil — jangan mencampur dua tema dalam satu deck atau halaman.
- Jangan memaksakan tema kalau brief pengguna sudah menentukan arah visualnya sendiri — brief pengguna selalu menang.

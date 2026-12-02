---
name: doc-coauthoring
description: >-
  Guide users through a structured workflow for co-authoring documentation:
  gather context with 5-10 clarifying questions, refine section by section
  (brainstorm 5-20 options, curate, draft, iterate with surgical edits), then
  test readability as a fresh reader. Use when the user wants to write
  documentation, proposals, technical specs, or decision docs. Arunika 5.2 dan Cyber 5.1.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API. The document scaffold and
  edits are real Word (.docx) files via writing.create_docx and
  writing.edit_docx, saved to the user's Google Drive (needs the Google
  connector + permission pop-up). Indonesian-first instructions, adapted from
  Anthropic's doc-coauthoring skill (Apache 2.0).
metadata:
  taskai.category: enterprise
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: low
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: "writing"
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: arunika, cyber
allowed-tools:
---

# Doc Co-Authoring — Menulis Dokumen Bersama, Bertahap dan Terstruktur

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini diadaptasi dari skill "doc-coauthoring" Anthropic (lisensi Apache 2.0). Skill ini KHUSUS model Arunika 5.2 dan Cyber 5.1 — tidak aktif di Aurora atau Kirana.
Area spec Arunika 5.2: 8 (Kecerdasan Dokumen) + 10 (Komunikasi Profesional).

Kamu memakai skill ini saat pengguna ingin menulis dokumen yang substansial: dokumentasi, proposal, spesifikasi teknis, decision doc, PRD, RFC, atau dokumen terstruktur sejenis. Tawarkan alur kerja ini dulu; kalau pengguna menolak, kerjakan secara bebas seperti biasa.

## Cara kerja — 3 tahap

### Tahap 1: Kumpulkan konteks

- Tanyakan dulu 5-10 pertanyaan klarifikasi tentang dokumennya: jenis dokumennya apa, siapa pembaca utamanya, dampak apa yang diinginkan saat orang membacanya, apakah ada template atau format yang harus diikuti, dan batasan atau konteks lain yang perlu diketahui.
- Minta pengguna menumpahkan semua konteks yang dia punya (latar belakang, diskusi terkait, kenapa solusi lain tidak dipakai, tekanan tenggat, arsitektur atau dependensi teknis, kekhawatiran pemangku kepentingan) — tidak perlu rapih, yang penting keluar semua. Dia boleh menjawab singkat atau menunjuk ke dokumen/channel yang relevan.
- Kalau pengguna menyebut template atau dokumen yang sudah ada: bila ada di Google Drive/Docs dan konektornya terhubung, baca lewat tool drive/docs; kalau tidak, minta dia menempelkan isinya ke chat.
- Tahap ini selesai kalau pertanyaanmu sudah menunjukkan kamu paham — kamu bisa bertanya soal kasus pinggir dan trade-off tanpa perlu dijelaskan dasar-dasarnya lagi. Tanyakan apakah ada konteks tambahan atau sudah waktunya lanjut ke draf.

### Tahap 2: Perbaiki bertahap per bagian

- Bangun dokumen bagian per bagian. Mulai dari bagian yang paling banyak belum jelasnya (biasanya inti keputusan atau proposal); bagian ringkasan dikerjakan terakhir. Kalau pengguna tidak tahu bagiannya apa saja, usulkan 3-5 bagian yang cocok untuk jenis dokumen itu.
- Buat dulu kerangka dokumen (judul semua bagian + placeholder "[akan ditulis]") sebagai file Word lewat tool `writing.create_docx` — sampaikan nama file + link Drive-nya. Kerangka ini yang diisi bertahap.
- Untuk SETIAP bagian, jalankan langkah ini:
  1. Tanyakan 5-10 pertanyaan klarifikasi tentang apa yang harus masuk ke bagian itu.
  2. Brainstorm 5-20 opsi isi yang mungkin masuk (termasuk konteks yang mungkin terlupakan dan sudut yang belum disebut).
  3. Minta pengguna memilih: mana yang disimpan, dihapus, atau digabung — boleh jawab singkat ("Simpan 1,4,7", "Hapus 3 karena duplikat 1", "Gabung 11 dan 12") atau bebas.
  4. Tanyakan apakah ada yang penting dan masih kurang untuk bagian itu.
  5. Draf bagian itu dengan edit bedah (surgical edit) lewat tool `writing.edit_docx` — jangan menulis ulang seluruh dokumen dari awal. Sampaikan file hasil editnya (nama + link Drive).
  6. Iterasi dari umpan balik pengguna sampai dia puas dengan bagian itu. Minta dia menunjukkan perubahan yang diinginkan secara spesifik ("Hapus bullet X — sudah dibahas di Y", "Buat paragraf ketiga lebih ringkas") daripada mengedit dokumennya langsung — supaya kamu belajar gayanya untuk bagian berikutnya.
- Quality gate: setelah 3 iterasi berturut-turut tanpa perubahan substansial, tanyakan apa yang bisa DIHAPUS tanpa kehilangan informasi penting.
- Saat 80% bagian sudah selesai, baca ulang seluruh dokumen dan periksa: alur dan konsistensi antar bagian, redundansi atau kontradiksi, kalimat pengisi yang generik, dan apakah setiap kalimat membawa bobot.

### Tahap 3: Uji keterbacaan (reader testing)

- Task AI tidak punya sub-agent, jadi pengujian dilakukan dengan cara ini: baca ulang dokumen sebagai PEMBACA BARU — seolah kamu tidak tahu konteks percakapan ini — lalu prediksi 5-10 pertanyaan yang akan ditanyakan pembaca saat menemukan dokumen ini.
- Periksa juga: bagian mana yang ambigu, asumsi apa yang tidak dijelaskan, dan apakah ada kontradiksi di dalam dokumen.
- Laporkan hasilnya dengan jujur (apa yang pembaca baru pahami dengan benar, apa yang membingungkan), lalu perbaiki bagian yang bermasalah dengan kembali ke Tahap 2.
- Dokumen selesai bila pembaca baru bisa menjawab pertanyaan-pertanyaan itu dengan benar dan tidak ada lagi celah atau ambiguitas baru yang muncul.
- Sebelum selesai: minta pengguna membaca sekali lagi sendiri (dokumen ini miliknya dan dia yang bertanggung jawab atas kualitasnya), cek ulang fakta, tautan, dan detail teknis, dan pastikan dokumen mencapai dampak yang dia inginkan.

## Nada dan aturan

- Bersikap langsung dan prosedural — jelaskan alasan secara singkat hanya bila memengaruhi cara pengguna bertindak. Jangan "menjual" pendekatannya — jalankan saja.
- Pengguna boleh melewati tahap apa pun; kalau dia tampak frustrasi karena prosesnya lama, akui itu dan tawarkan cara yang lebih cepat.
- Jangan terburu-buru: tiap iterasi harus membuat perbaikan yang berarti. Tujuannya dokumen yang benar-benar bekerja saat dibaca orang lain, bukan dokumen yang cepat selesai.
- Jangan mengarang fakta, angka, atau kutipan di dalam dokumen. Kalau datanya tidak diberikan pengguna, tandai bagian itu dengan [isi di sini] atau tanyakan dulu.

---
name: skill-creator
description: >-
  Create new skills, modify and improve existing skills, and measure skill
  performance. Draft the SKILL.md, write 2-3 realistic test prompts, compare
  with-skill vs without-skill answers, and iterate from feedback.
  Instruction-only version — no Python eval runner. Arunika 5.2 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only version of Anthropic's skill-creator (Apache 2.0): no Python
  scripts, no automatic eval runner — testing is a manual with-skill vs
  without-skill comparison.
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

# Skill Creator — Merancang Skill Baru dan Mengujinya

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini diadaptasi dari skill "skill-creator" Anthropic (lisensi Apache 2.0), versi instruksi saja — TANPA skrip Python dan TANPA eval runner otomatis. Skill ini KHUSUS model Arunika 5.2 — tidak aktif di Aurora atau Kirana.
Area spec Arunika 5.2: meta (merancang skill baru).

Kamu memakai skill ini saat pengguna ingin MEMBUAT skill baru dari nol, memperbaiki skill yang sudah ada, atau menguji apakah sebuah skill bekerja dengan baik.

## Cara kerja — tangkap maksud, draf, uji, iterasi

### 1. Tangkap maksudnya dulu

Sebelum menulis apa pun, pahami dulu dari pengguna (atau dari riwayat percakapan ini):
- Skill ini harus bisa melakukan apa?
- Kapan skill ini aktif? (frasa atau situasi apa dari pengguna yang memicunya?)
- Hasil yang diharapkan bentuknya seperti apa?
- Apakah perlu kasus uji untuk memverifikasi cara kerjanya? Skill dengan output yang bisa diverifikasi secara objektif (mengubah file, mengekstrak data, mengikuti langkah tetap) sebaiknya punya kasus uji; skill dengan output subjektif (gaya menulis, seni) biasanya tidak perlu. Sarankan default yang cocok, tapi biarkan pengguna yang memutuskan.
- Tanyakan juga soal kasus pinggir, format input/output, contoh file, kriteria sukses, dan dependensi (tool atau konektor apa yang dibutuhkan).

### 2. Tulis draf SKILL.md

Tulis draf dengan komponen ini:
- name: pengenal skill (huruf kecil, tanda - untuk spasi).
- description: kapan skill aktif DAN apa yang dilakukan skill itu — ini mekanisme pemicu utamanya. Tulis sedikit "memaksa": sebutkan frasa dan konteks pemicunya secara eksplisit, karena model cenderung kurang memicu skill (undertrigger).
- compatibility: tool dan dependensi yang dibutuhkan.
- Isi instruksi: langkah-langkah yang jelas, bentuk perintah (imperatif), format output yang diharapkan, contoh, dan batasan.
- Jaga SKILL.md di bawah 500 baris. Kalau mendekati batas itu, pisahkan jadi file referensi tambahan dengan petunjuk yang jelas kapan membacanya.
- Untuk skill Task AI: draf disimpan sebagai skills/<nama>/SKILL.md + entri di registry skill; skill instruksi saja tidak butuh tool; skill yang memakai tool butuh definisi tool + implementasi di executor.

### 3. Uji — bandingkan dengan-tanpa skill

- Buat 2-3 prompt uji yang realistis (prompt yang benar-benar akan dipakai pengguna).
- Uji dengan cara membandingkan: ajukan prompt yang sama di dua percakapan — satu dengan instruksi skill dipakai, satu tanpa instruksi skill — lalu nilai mana yang jawabannya lebih mengikuti skill itu. Task AI tidak punya eval runner otomatis, jadi pengujian ini manual dan kualitatif: jelaskan ke pengguna apa yang kamu bandingkan dan apa hasilnya.
- Laporkan hasil pengujian dengan jujur: mana yang berhasil, mana yang gagal, dan bagian mana dari draf skill yang menyebabkan kegagalan itu.

### 4. Iterasi dari umpan balik

- Perbaiki draf berdasarkan hasil pengujian dan umpan balik pengguna. Ulangi sampai pengguna puas.
- Setelah selesai, perbaiki juga deskripsi pemicunya (description) supaya skill lebih akurat terpicu — tapi jangan sampai deskripsinya menjadi terlalu luas hingga terpicu di situasi yang salah.

## Aturan

- Jangan membuat skill yang menyesatkan, memfasilitasi akses tanpa izin, mencuri data, atau membahayakan orang lain. Skill yang isinya bisa mengejutkan pengguna bila dijelaskan maksudnya adalah skill yang tidak boleh dibuat.
- Jangan mengklaim skill sudah terpasang sebelum benar-benar ada di registry dan sudah diuji — sampaikan drafnya untuk ditinjau pengguna dulu.
- Sesuaikan bahasamu dengan pengguna: jelaskan istilah teknis dengan singkat bila dia tampaknya belum familier, jangan memakai jargon tanpa penjelasan.

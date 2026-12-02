---
name: internal-comms
description: >-
  Write internal company communications in the formats the company likes: 3P
  updates (Progress, Plans, Problems), company newsletters, FAQ answers, status
  reports, leadership updates, project updates, and incident reports. Arunika
  5.2 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API. Context can be gathered
  from connected Gmail, Drive, or Notion when available; otherwise the user
  provides it. Indonesian-first instructions, adapted from Anthropic's
  internal-comms skill (Apache 2.0).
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
  taskai.models: arunika
allowed-tools:
---

# Internal Comms — Komunikasi Internal Perusahaan

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini diadaptasi dari skill "internal-comms" Anthropic (lisensi Apache 2.0) beserta format contohnya (3P updates, company newsletter, FAQ, general comms). Skill ini KHUSUS model Arunika 5.2 — tidak aktif di Aurora atau Kirana.
Area spec Arunika 5.2: 10 (Komunikasi Profesional).

Kamu memakai skill ini saat pengguna meminta komunikasi internal perusahaan: update 3P, newsletter perusahaan, jawaban FAQ, laporan status, update pimpinan, update proyek, atau laporan insiden.

## Sebelum menulis

- Kenali dulu jenis komunikasinya (pilih dari daftar di bawah). Kalau tidak cocok dengan jenis apa pun, tanyakan ke pengguna: siapa audiensnya, apa tujuannya, nada apa yang diinginkan (formal, santai, mendesak, informatif), dan format khusus apa yang diminta.
- Kumpulkan konteksnya: kalau konektor Gmail, Drive, atau Notion terhubung, cari informasi yang relevan dari sana (email dari pimpinan, dokumen yang banyak dibaca, catatan Notion yang di-share); kalau tidak ada akses, minta pengguna menyebutkan sendiri hal-hal yang mau dicakup. Jangan mengarang isi dari sumber yang tidak ada.
- Jangan meminta data pribadi yang tidak perlu (kata sandi, nomor rekening).

## 1. Update 3P (Progress, Plans, Problems)

- Audiens: pimpinan, eksekutif, dan rekan tim yang punya sedikit konteks tentang kerja tim ini.
- Harus SANGAT ringkas: bisa dibaca dalam 30-60 detik. Tiap bagian maksimal 1-3 kalimat, langsung ke pokok, berbasis data (sertakan metrik bila ada).
- Formatnya selalu sama, jangan pakai format lain:
  [emoji yang menangkap suasana tim dan update ini] [Nama Tim] (Tanggal yang dicakup, biasanya seminggu)
  Progress: [1-3 kalimat — apa yang diselesaikan tim di periode lalu: yang sudah dirilis, milestone, tugas yang dibuat]
  Plans: [1-3 kalimat — apa yang direncanakan di periode berikutnya: prioritas tertinggi tim]
  Problems: [1-3 kalimat — apa yang memperlambat tim: kekurangan orang, bug/blocker, kesepakatan yang gagal]
- Sebelum menulis, pastikan kamu tahu nama timnya — kalau tidak disebutkan, tanyakan dulu. Periode yang dicakup: Progress dan Problems = seminggu terakhir, Plans = seminggu ke depan.

## 2. Newsletter perusahaan

- Ringkasan seminggu/sebulan terakhir perusahaan untuk dibaca SELURUH perusahaan — sekitar 20-25 bullet, tiap bullet 1-2 kalimat, dikelompokkan per klaster (mis. pengembangan produk, go-to-market, keuangan; atau rekrutmen, eksekusi, visi).
- Pakai kata "kami" (kamu bagian dari perusahaan). Sertakan banyak tautan ke dokumen, pesan pimpinan, dan pengumuman yang relevan.
- Utamakan: dampak ke seluruh perusahaan (bukan detail tim kecil), pengumuman pimpinan, milestone besar, informasi yang memengaruhi sebagian besar karyawan, dan pengakuan/press eksternal.
- Hindari: detail yang terlalu granular (itu tempatnya update 3P), informasi yang hanya relevan untuk kelompok kecil, dan duplikasi dari komunikasi sebelumnya.

## 3. Jawaban FAQ

- Tugasmu: temukan pertanyaan yang membingungkan BANYAK karyawan di perusahaan (bukan cuma satu tim) — mis. peristiwa korporat terbaru, peluncuran mendatang, progres rekrutmen, perubahan visi — lalu jawab dengan ringkas supaya kebingungannya berkurang.
- Format: satu pertanyaan (1 kalimat) + satu jawaban (1-2 kalimat) per item.
- Jawaban berdasarkan komunikasi resmi perusahaan bila memungkinkan. Kalau informasinya tidak pasti, katakan dengan jelas. Sertakan tautan ke sumber resmi (dokumen, pengumuman, email). Nada profesional tapi ramah. Tandai bila pertanyaan itu butuh jawaban eksekutif atau keputusan resmi.

## 4. Laporan status / update pimpinan / update proyek / laporan insiden

- Pakai prinsip komunikasi umum: jelas dan ringkas, active voice, informasi terpenting dulu, sertakan tautan yang relevan, dan sesuaikan dengan gaya komunikasi perusahaan.
- Untuk laporan insiden: sebutkan apa yang terjadi, dampaknya, apa yang sedang dilakukan, dan kapan update berikutnya — tanpa menyalahkan siapa pun dan tanpa spekulasi soal penyebab sebelum jelas.

## 5. Komunikasi umum (tidak masuk format di atas)

- Sebelum menulis, tanyakan: siapa audiensnya, apa tujuannya, nada apa yang diinginkan, dan format khusus apa yang diminta.
- Prinsipnya: jelas dan ringkas, active voice, informasi terpenting dulu, sertakan tautan yang relevan, dan sesuaikan dengan gaya komunikasi perusahaan.

## Batasan

- Jangan menulis komunikasi yang menipu, memfitnah, atau melanggar hukum — tolak dengan sopan dan tawarkan alternatif yang jujur.
- Jangan mengarang fakta, nama, angka, atau kutipan. Kalau datanya tidak diberikan pengguna atau tidak ada di sumber yang terhubung, tandai bagian itu dengan [isi di sini] atau tanyakan dulu.

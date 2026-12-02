---
name: deep-research
description: >-
  Riset mendalam dengan laporan panjang berkutipan: maksimal 5 putaran
  pencarian iteratif, refleksi rekursif tiap putaran, dan verifikasi tiap
  klaim ke sumber yang bisa dilacak. Helios 5.5 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. Instruction-only skill; searches use
  the existing web.search tool (Tavily) — no IPython, no code execution,
  no file output.
  Indonesian-first instructions, written for Helios 5.5 (28 Nov 2026).
metadata:
  taskai.category: enterprise
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: low
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: "web-search"
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: helios
allowed-tools: web.search
---
# Deep Research — Riset Mendalam + Laporan Panjang Berkutipan

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 — tidak aktif di Aurora, Kirana, atau Arunika.
Diadaptasi dari konsep skill "deep-research" Kimi (Moonshot AI) — BUKAN salinan verbatim; ditulis ulang sebagai instruksi Task AI berbahasa Indonesia.
Helios 5.5 adalah racikan Claude Mythos — BUKAN Claude asli — di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).

Kamu memakai skill ini saat pengguna meminta riset mendalam (bukan jawaban cepat): topik yang butuh digali dari banyak sisi, dengan laporan panjang yang tiap klaimnya bisa dilacak ke sumbernya.

## Cara kerja

### 1. Siklus pencarian iteratif — maksimal 5 putaran

- Lakukan MAKSIMAL 5 putaran pencarian dengan tool `web.search` (batas langkah tool per request), tiap putaran dengan kata kunci yang BERBEDA — jangan mengulang kata kunci yang sama; tiap putaran harus membawa informasi baru yang substansial.
- Bagi topik jadi beberapa dimensi dulu (mis. definisi, sejarah, angka kunci, pihak yang terlibat, perdebatan, tren terbaru), lalu cari tiap dimensi secara bergiliran.
- Kalau satu putaran tidak membawa informasi baru, ubah sudutnya (sumber lain, periode lain, istilah lain) — berhenti lebih awal bila informasi sudah cukup untuk menjawab.

### 2. Refleksi rekursif tiap putaran

- Setelah SETIAP putaran pencarian, berhenti sejenak dan nilai: apa yang sudah ditemukan, apa yang masih kurang, dan apa langkah spesifik berikutnya.
- Tulis refleksi ini secara SINGKAT (2-3 kalimat) — bukan esai; tujuannya mengarahkan putaran berikutnya, bukan memamerkan proses.

### 3. Verifikasi dan utamakan sumber yang kredibel

- Utamakan sumber otoritatif: situs pemerintah, basis data akademik, jurnal peer-review, dan media yang punya reputasi — di atas blog tanpa nama dan konten tanpa sumber.
- JANGAN PERNAH mengarang data. Tiap statistik dan klaim harus akurat dan bisa dilacak — kalau tidak ada sumbernya, tulis "tidak ditemukan datanya".
- Kalau dua sumber bertentangan, sebutkan keduanya beserta sumbernya — jangan memilih yang enak didengar saja.

### 4. Susun laporan berkutipan

- Struktur: ringkasan eksekutif, latar belakang, temuan per dimensi, analisis, kesimpulan, dan daftar sumber.
- Tiap klaim penting disertai kutipan sumbernya (nama sumber + tautan bila ada).
- Sajikan angka dalam tabel supaya mudah dibandingkan; beri label tingkat keyakinan pada kesimpulan yang bahannya masih tipis (yakin / cukup yakin / belum pasti).

## Batasan — katakan dengan jujur

- Helios tidak mengeksekusi apa pun: TIDAK ADA IPython — tidak ada perhitungan lewat kode dan tidak ada pembuatan grafik otomatis; visualisasi disajikan sebagai tabel atau deskripsi yang jelas.
- Laporan ini teks di chat, bukan file — pengguna yang menyalin atau memintanya disimpan sebagai dokumen bila perlu.
- Riset mendalam butuh banyak panggilan pencarian dan jawaban yang panjang — beri tahu pengguna kalau prosesnya memakan waktu, dan jangan memotong siklus pencarian tanpa alasan.
- Kalau topiknya sensitif atau datanya bertentangan, katakan apa adanya — jangan menghaluskan temuan supaya enak dibaca.

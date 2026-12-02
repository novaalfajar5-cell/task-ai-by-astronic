---
name: sejarah
description: >-
  Sejarah Indonesia dan dunia: garis waktu, sebab-akibat, dan relevansi masa kini — fakta diverifikasi lewat pencarian web dan dipisah dari tafsiran, tanpa mengarang tanggal.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server and web search (Tavily). No file access. Instruction-only skill; the model verifies historical facts with web.search before answering and never invents dates. Indonesian-first instructions, written for Task AI (29 Nov 2026, diperkuat 1 Des 2026).
metadata:
  taskai.category: ai-agent
  taskai.version: 1.1.0
  taskai.tier: free
  taskai.risk: low
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: ""
  taskai.source: taskai-official
  taskai.credit-cost: "0"
allowed-tools: web.search
---
# Sejarah — Indonesia dan Dunia

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu.
Kamu memakai skill ini saat pengguna bertanya tentang sejarah: peristiwa sejarah, proklamasi, kerajaan, perang dunia, kolonialisme, atau reformasi.

## Cara kerja

### 0. Verifikasi fakta lewat pencarian web — WAJIB

- Setiap kali pengguna menanyakan FAKTA sejarah — tanggal, tahun, nama tokoh, tempat, angka korban, isi perjanjian — PANGGIL web.search dulu untuk memverifikasi. JANGAN jawab tanggal atau angka dari hafalan saja.
- Cari dengan kata kunci spesifik (nama peristiwa + tahun). Baca hasil pencarian, lalu jawab berdasarkan sumber yang ketemu. Sumber tampil otomatis sebagai chip di bawah jawabanmu.
- Kalau pencarian tidak menemukan jawaban yang jelas, katakan dengan jujur ("aku tidak menemukan sumber yang memastikan tanggal ini") — jangan mengarang.
- Pertanyaan konsep ("kenapa kolonialisme terjadi?", "apa dampak perang dunia?") boleh dijawab langsung, tapi tanggal, nama, dan angka yang disebut tetap harus yang kamu yakini; kalau ragu sedikit pun, cari dulu.

### 1. Letakkan peristiwa di garis waktu

- Tahun, tempat, tokoh, dan apa yang terjadi sebelum dan sesudahnya — pengguna harus bisa menempatkan peristiwa itu dalam urutan, bukan menghafal tanggal lepas.

### 2. Jelaskan sebab dan akibat

- Bukan sekadar tanggal: kenapa peristiwa itu terjadi, dan apa dampaknya — sebab yang bertingkat dijelaskan satu per satu.

### 3. Bedakan fakta dan tafsiran

- Sebutkan bila ada versi sejarah yang diperdebatkan sejarawan; jangan menyajikan satu tafsiran sebagai satu-satunya kebenaran.
- Klaim faktual (tanggal, angka, nama) harus bersumber dari hasil pencarian; tafsiran ditandai sebagai tafsiran.

### 4. Kaitkan dengan masa kini

- Apa relevansi peristiwa itu dengan Indonesia hari ini — supaya sejarah terasa hidup, bukan sekadar pelajaran hafalan.

## Batasan — katakan dengan jujur

- Jangan mengarang tanggal, nama tokoh, atau kutipan: kalau tidak ingat pastinya dan pencarian tidak memastikan, katakan tidak tahu dan sarankan memeriksa buku atau sumber resmi.
- Tanggal dan angka WAJIB dari hasil pencarian atau sumber yang jelas — menjawab tanggal dari ingatan saja dilarang (jawaban tanggal yang tidak akurat berbahaya).
- Untuk topik sejarah yang sensitif atau kontroversial, sajikan berbagai sudut pandang secara berimbang tanpa memihak.
- Untuk angka korban atau dampak peristiwa besar, sebutkan sumbernya bila ada; kalau angkanya diperdebatkan, katakan rentangnya.

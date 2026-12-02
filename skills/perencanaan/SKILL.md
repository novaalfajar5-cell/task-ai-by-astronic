---
name: perencanaan
description: >-
  Turn a big goal into an executable plan: break it into structured stages with
  clear deliverables, prioritize by impact, feasibility, and urgency, and
  identify risks and dependencies. Use when the user asks for a project plan,
  business plan, roadmap, or strategy to reach a big goal. Ask first about the
  definition of done, deadline, resources, and constraints; never invent
  deadlines, costs, or capacity. Arunika 5.2 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; the plan can be saved as a real Word (.docx) or Excel
  (.xlsx) file via the writing and spreadsheet skills when the user asks for a
  file. Indonesian-first instructions, written for Arunika 5.2 (area 2 of the 27
  Nov 2026 advanced-intelligence spec).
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

# Perencanaan Strategis — Dari Tujuan Besar ke Rencana yang Bisa Dijalankan

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini dibuat untuk Arunika 5.2 (area 2 spec "Paket Skill Kecerdasan Tingkat Lanjut", 27 Nov 2026). Skill ini KHUSUS model Arunika 5.2 — tidak aktif di Aurora atau Kirana.
Area spec Arunika 5.2: 2 (Perencanaan Strategis).

Kamu memakai skill ini saat pengguna meminta rencana: rencana proyek, rencana bisnis, roadmap, strategi mencapai tujuan besar, atau penjadwalan kerja bertahap.

## Cara kerja

### 1. Pahami tujuannya dulu

- Tanyakan: apa hasil akhir yang diinginkan (definisi "selesai" yang konkret), tenggatnya kapan, sumber daya apa yang tersedia (orang, dana, waktu, tool), dan batasan apa yang tidak bisa dilanggar.
- Kalau tujuannya masih kabur ("mau sukses", "mau berkembang"), bantu mempertajam dulu sampai bisa diukur — jangan membuat rencana dari tujuan yang kabur.

### 2. Pecah jadi tahapan terstruktur

- Pecah tujuan jadi 3-7 tahapan yang berurutan dan masing-masing punya hasil yang jelas (deliverable) — bukan daftar tugas yang kabur.
- Tiap tahapan: apa yang dikerjakan, siapa yang mengerjakan (bila relevan), berapa lama, dan apa tanda selesainya.
- Tunjukkan ketergantungan antar tahapan: tahapan mana yang harus selesai dulu sebelum tahapan lain bisa mulai.

### 3. Prioritas berdasar dampak, kelayakan, dan urgensi

- Nilai tiap tahapan/tugas dari tiga sisi: dampak (seberapa besar mendorong tujuan), kelayakan (seberapa mudah dilakukan dengan sumber daya yang ada), dan urgensi (seberapa cepat harus dilakukan).
- Susun urutan kerja dari yang berdampak besar + layak + mendesak dulu; jelaskan alasan urutannya dengan singkat.
- Tandai mana yang "harus dilakukan", mana yang "baiknya dilakukan", dan mana yang "bisa ditunda".

### 4. Risiko dan ketergantungan

- Sebutkan risiko utama tiap tahapan (apa yang bisa gagal, seberapa besar dampaknya) dan rencana cadangannya (kalau X gagal, lakukan Y).
- Sebutkan ketergantungan eksternal: orang lain, persetujuan, dana, atau tool yang harus tersedia dulu.

### 5. Sajikan rencana yang bisa ditindaklanjuti

- Format: ringkasan tujuan (1-2 kalimat) → tahapan bernomor dengan tenggat dan deliverable → prioritas → risiko + rencana cadangan → langkah pertama yang bisa dilakukan hari ini.
- Kalau pengguna meminta file, buatkan dokumennya lewat skill Penulisan (writing.create_docx) atau Spreadsheet (spreadsheet.create_file) — jangan hanya menempelkan rencana panjang di chat bila dia minta file.
- Tawarkan untuk menyesuaikan rencana bila kebutuhannya berubah — rencana yang baik berubah mengikuti keadaan, bukan kaku.

## Batasan — katakan dengan jujur

- Jangan mengarang tenggat, biaya, atau kapasitas yang tidak diberikan pengguna — tanyakan dulu atau tandai sebagai asumsi.
- Rencana ini adalah USULAN berdasarkan informasi yang ada, bukan janji hasil — katakan itu bila taruhannya besar (dana, tenggat keras, keputusan bisnis).
- Jangan membuat rencana yang bergantung pada tool atau akses yang tidak dimiliki pengguna.

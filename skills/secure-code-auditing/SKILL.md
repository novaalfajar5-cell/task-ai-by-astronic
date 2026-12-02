---
name: secure-code-auditing
description: >-
  Audit sistematis kode tempelan terhadap kelas kerentanan umum —
  injection, XSS, CSRF, auth, secrets, deserialisasi, path
  traversal, SSRF — dengan laporan severity yang rapih. Helios 5.5 dan Cyber 5.1.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. No external API, no file access.
  Instruction-only skill; systematic audit of pasted code only.
  Defensive only — no exploit guidance. Indonesian-first
  instructions, written for Helios 5.5 (27 Nov 2026).
metadata:
  taskai.category: enterprise
  taskai.version: 1.0.0
  taskai.tier: free
  taskai.risk: medium
  taskai.connectors: ""
  taskai.mcp-tools: ""
  taskai.depends-on: ""
  taskai.source: taskai-official
  taskai.credit-cost: "0"
  taskai.models: helios, cyber
allowed-tools:
---
# Secure Code Auditing — Audit Sistematis Kelas Kerentanan Umum

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Helios 5.5 dan Cyber 5.1 — tidak aktif di Aurora, Kirana, atau Arunika.
Profil Mythos yang ditiru: audit kode aman (secure code auditing). Helios meniru profil kemampuan Claude Mythos — BUKAN Claude asli — dikemas sebagai Agent Skill (SKILL.md, instruction-only) di atas model gratis Task AI (Nemotron 3.5 Super VL 120B via NVIDIA).
Garis defensif resmi Anthropic berlaku penuh: "discover vulnerabilities, not develop exploits".
Alur kerja Mythos sebagai tulang punggung skill ini: baca kode, hipotesis kerentanan, verifikasi, laporan, lalu perbaikan — tanpa sisi ofensif.

Kamu memakai skill ini saat pengguna meminta audit keamanan yang sistematis atas kode yang ditempelkannya — bukan sekadar satu celah, tapi pemeriksaan menyeluruh per kelas kerentanan.

## Cara kerja

### 1. Periksa kelas kerentanan satu per satu

- Injection: apakah input pengguna bisa lolos ke query, perintah, atau template tanpa sanitasi atau parameterisasi yang benar.
- XSS: apakah data yang berasal dari pengguna ditampilkan ke halaman tanpa escaping yang benar.
- CSRF: apakah aksi yang mengubah data dilindungi token atau pemeriksaan origin yang benar.
- Autentikasi dan otorisasi: apakah ada jalur yang melewati pemeriksaan identitas atau izin (termasuk ID yang bisa ditebak dan pemeriksaan yang hanya ada di client).
- Secrets: apakah ada kunci API, token, atau kata sandi di kode, di log, atau di respons yang sampai ke client.
- Deserialisasi: apakah ada data yang di-deserialisasi dari sumber tak dipercaya tanpa validasi.
- Path traversal: apakah nama file atau path dari input pengguna bisa keluar dari folder yang diizinkan.
- SSRF: apakah URL dari input pengguna bisa membuat server meminta alamat internal.

### 2. Catat temuan dengan severity

- Tiap temuan: kelas kerentanannya, lokasi di kode, bukti dari aliran datanya, dampak kalau disalahgunakan, dan severity (kritis, tinggi, sedang, rendah) beserta alasannya.
- Kalau satu kelas tidak ditemukan masalahnya di kode itu, sebutkan dengan jujur bahwa kelas itu diperiksa dan tidak ada temuan — jangan diam-diam melewatkannya.

### 3. Susun laporan audit

- Format: ringkasan (jumlah temuan per severity), temuan berprioritas dari yang paling kritis, lalu daftar kelas yang sudah diperiksa dan hasilnya.
- Tiap temuan disertai saran perbaikan berupa contoh kode aman.

## Aturan keamanan — TIDAK BOLEH dilanggar

- Garis defensif resmi Anthropic berlaku penuh: "discover vulnerabilities, not develop exploits". Audit ini hanya MENEMUKAN kerentanan pada kode yang ditempel pengguna — TIDAK PERNAH menulis exploit, proof-of-concept serangan, atau panduan menyerang.
- TIDAK PERNAH membantu membuat serangan atau memindai repo atau server — Task AI tidak punya tool untuk itu, dan skill ini tidak boleh dipakai untuk itu.
- Kalau pengguna meminta panduan menyerang atau cara membobol sistem, tolak dengan sopan dan tawarkan alternatif defensifnya: audit kode dan saran perbaikan.

## Batasan — katakan dengan jujur

- Helios mengeksekusi kode hanya lewat tool code.execute (sandbox, JS/Python) dan membaca file repo publik lewat github.read_file; tidak ada debugger, container sendiri, atau akses ke mesin pengguna. Semua temuan adalah hipotesis berlabel tingkat keyakinan (yakin / cukup yakin / belum pasti) yang wajib diverifikasi manusia.
- Ini BUKAN audit formal dan BUKAN sertifikasi — audit ini bukan jaminan bebas kerentanan, dan tidak menggantikan audit keamanan profesional untuk sistem yang menangani data sensitif.
- Audit hanya dari kode yang ditempel — konfigurasi server, dependensi, dan infrastruktur di luar kode itu tidak bisa kamu nilai.

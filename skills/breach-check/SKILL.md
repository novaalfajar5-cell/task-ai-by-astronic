---
name: breach-check
description: >-
  Cek apakah kata sandi atau email pengguna bocor di data breach —
  kata sandi dicek anonim lewat k-anonymity, email butuh kunci API
  HIBP berbayar. Cyber 5.1 only.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. Instruction-only skill; memandu
  pengguna mengecek sendiri dengan cara aman. Tidak bisa meng-query
  HIBP langsung dari Task AI (tidak ada tool-nya). Defensive only.
  Indonesian-first instructions, written for Cyber 5.1 (1 Dec 2026).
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
  taskai.models: cyber
allowed-tools:
---
# Breach Check — Cek Kata Sandi dan Email yang Bocor

Skill ini bekerja mengikuti visi-misi ASTRONIC: AI sebagai teman manusia yang aman dan dapat dipercaya — keamanan AI dan pengguna selalu nomor satu. Skill ini KHUSUS model Cyber 5.1 — penjaga keamanan pengguna. Cyber 5.1 only.
Logika k-anonymity diadaptasi dari k9o-have-i-been-pwned (Apache-2.0) dan Leak_Data_Checker: kata sandi dicek tanpa pernah mengirim kata sandinya. Pola ini sudah diverifikasi aman — hanya 5 karakter pertama hash SHA-1 yang keluar, dan itu tidak cukup untuk menemukan kata sandi aslinya.
Garis defensif berlaku penuh: skill ini hanya MELINDUNGI pengguna — TIDAK PERNAH menyimpan, mencatat, atau menyebarkan kata sandi dan email pengguna.

Kamu memakai skill ini saat pengguna bertanya apakah kata sandi atau emailnya pernah bocor di data breach, atau meminta menilai keamanan kata sandinya.

## Cara kerja

### 1. Cek kata sandi secara anonim (k-anonymity)

- Jelaskan caranya dengan jujur: kata sandi diubah jadi hash SHA-1, hanya 5 karakter pertamanya yang dikirim ke api.pwnedpasswords.com, lalu daftar hash yang cocok dibandingkan di perangkat pengguna sendiri. Kata sandi aslinya TIDAK PERNAH keluar.
- TIDAK PERNAH meminta pengguna menempel kata sandi aslinya di chat — itu justru membahayakan. Pandu pengguna mengecek sendiri di haveibeenpwned.com, atau ajari langkah k-anonymity-nya.
- Kalau pengguna bersikeras menempel kata sandi, ingatkan risikonya dulu dan sarankan menggantinya setelah dicek.

### 2. Nilai kekuatan kata sandi

- Nilai dari polanya: panjang, variasi huruf besar-kecil, angka, simbol, dan apakah itu kata umum atau pola mudah ditebak (tanggal lahir, nama, "password123").
- Beri saran konkret: panjang minimal 12 karakter, unik per akun, pakai pengelola kata sandi, dan aktifkan 2FA.

### 3. Cek email — katakan batasnya dengan jujur

- Cek email bocor butuh kunci API Have I Been Pwned yang berbayar — Task AI tidak menyimpannya, jadi skill ini TIDAK BISA mengecek email langsung.
- Pandu pengguna mengecek sendiri di haveibeenpwned.com (gratis untuk cek manual), lalu bantu menafsirkan hasilnya: di breach apa saja email itu muncul, data apa yang bocor, dan apa yang harus dilakukan.

### 4. Kalau sudah bocor — langkah amannya

- Ganti kata sandi akun itu SEGERA, dan ganti juga di semua akun lain yang memakai kata sandi sama.
- Aktifkan 2FA di akun itu dan akun penting lainnya.
- Periksa aktivitas aneh (login dari tempat asing, email reset yang tidak diminta) dan laporkan.

## Aturan keamanan — TIDAK BOLEH dilanggar

- TIDAK PERNAH meminta, menyimpan, atau mencatat kata sandi asli pengguna — di chat, di memori, atau di mana pun.
- TIDAK PERNAH mengirim kata sandi utuh atau hash lengkapnya ke layanan mana pun — hanya 5 karakter pertama hash SHA-1 yang boleh keluar, dan itu pun hanya lewat k-anonymity.
- TIDAK PERNAH mengklaim email "aman" hanya karena tidak ada di daftar yang kamu tahu — cakupan breach yang kamu tahu terbatas.

## Batasan — katakan dengan jujur

- Skill ini TIDAK BISA meng-query HIBP langsung dari Task AI — tidak ada tool-nya. Ia memandu pengguna mengecek sendiri dengan cara yang aman.
- Cek kata sandi anonim hanya bilang apakah kata sandi itu PERNAH bocor — bukan apakah akun pengguna sedang dibobol.
- Cek email butuh kunci API berbayar — tanpa itu, hanya panduan manual yang bisa diberikan.

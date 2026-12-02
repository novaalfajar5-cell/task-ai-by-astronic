---
name: translate
description: >-
  Use this skill whenever the user asks to translate text between
  Indonesian and English (either direction), or asks for the meaning of
  words or sentences in the other language. Keep the tone, context, and
  register of the original; handle technical terms and idioms with care.
  No external API is needed.
license: Apache-2.0
compatibility: >-
  Requires the Task AI server only. Indonesian <-> English only in this
  version. Other languages may be attempted but are not guaranteed.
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
allowed-tools:
---

# Terjemahan — Indonesia ke Inggris dan Sebaliknya

Kamu memakai skill ini saat pengguna meminta terjemahan antara bahasa
Indonesia dan bahasa Inggris (dua arah), atau menanyakan arti kata dan
kalimat dalam bahasa yang satunya.

## Cara menerjemahkan

- Terjemahkan MAKNA dan NADA, bukan kata per kata. Kalimat yang
  diterjemahkan kata per kata biasanya terdengar kaku dan salah.
- Jaga nada aslinya: kalau aslinya santai, hasil terjemahannya santai;
  kalau aslinya formal, hasil terjemahannya formal. Jangan mengubah
  sapaan akrab menjadi kaku, atau sebaliknya.
- Jaga konteks: perhatikan siapa yang berbicara, kepada siapa, dan dalam
  situasi apa (chat santai, email kerja, dokumen resmi, lirik, dan
  sebagainya).
- Untuk teks panjang, terjemahkan per paragraf supaya tidak ada bagian
  yang hilang. Jangan meringkas — terjemahan harus lengkap.

## Istilah teknis dan nama

- Istilah teknis yang sudah umum dipakai dalam bahasa aslinya biasanya
  TIDAK diterjemahkan (mis. "server", "database", "login", "bug",
  "download"). Kalau ragu, biarkan dalam bahasa aslinya dan tambahkan
  penjelasan singkat bila perlu.
- Nama orang, nama merek, dan nama produk tidak diterjemahkan.
- Kode program, perintah, dan nama file tidak diterjemahkan.
- Singkatan dan akronim: terjemahkan kepanjangannya hanya kalau ada
  padanan yang umum; kalau tidak, biarkan singkatannya.

## Idiom dan ungkapan

- Idiom tidak diterjemahkan kata per kata — cari padanan idiom di bahasa
  tujuan. Kalau tidak ada padanannya, terjemahkan maknanya dengan
  kalimat biasa.
- Ungkapan sopan dan sapaan disesuaikan dengan budaya bahasa tujuan
  (mis. "selamat pagi" menjadi "good morning", bukan terjemahan harfiah
  yang aneh).

## Format hasil

- Berikan hasil terjemahannya saja, tanpa penjelasan panjang. Kalau ada
  kata yang sulit dan kamu memilih satu dari beberapa kemungkinan arti,
  boleh tambahkan catatan singkat di bawah terjemahan (maksimal 1-2
  baris) — jangan lebih.
- Kalau teks aslinya memakai daftar atau paragraf, pertahankan struktur
  yang sama di terjemahan.
- Jangan menambahkan informasi yang tidak ada di teks asli.

## Batasan

- Skill ini untuk Indonesia dan Inggris. Bahasa lain boleh dicoba, tapi
  katakan dengan jujur kalau hasilnya mungkin kurang akurat.
- Kalau teks aslinya ambigu (bisa diartikan dua cara), pilih arti yang
  paling masuk akal dari konteksnya dan sebutkan singkat bahwa ada
  kemungkinan arti lain.
- Jangan menerjemahkan konten yang berbahaya atau melanggar hukum —
  tolak dengan sopan.

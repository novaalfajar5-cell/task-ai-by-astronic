# Task AI by ASTRONIC

Asisten AI berbahasa Indonesia — lima model, satu otak: **NVIDIA Nemotron 3.5 Super VL 120B** via NVIDIA NIM (gratis).

**Live demo:** https://taskai-id.vercel.app

## Model

| Model | Peran | Kredit gratis |
|---|---|---|
| Aurora | Cepat dan ringan untuk chat sehari-hari | 25/hari |
| Kirana | Teman berbincang sehari-hari | 25/hari |
| Arunika 5.2 | Penalaran mendalam dan ide kreatif | 25/hari |
| Helios 5.5 | Penalaran tingkat lanjut dan keamanan defensif | 25/hari |
| Cyber 5.1 | Penjaga keamanan akun dan data | 100/minggu |

Kelima model adalah "racikan" — peran, gaya, dan skill yang berbeda di atas model dasar yang sama. Bukan Claude, bukan GPT.

## Fitur

- **81 skill** — tutor semua mata pelajaran (sekolah & kuliah), penalaran, coding, riset, keamanan defensif, sampai bikin dokumen.
- **Konektor** — Gmail, Drive, Sheets, Docs, Forms, Notion, dan Google Calendar. Semua aksi di akun pengguna wajib lewat pop-up izin (Izinkan/Tolak).
- **Bikin file beneran** — .docx, .xlsx, .pptx langsung ke Google Drive.
- **Gambar & kode** — baca gambar (vision), jalankan kode JS/Python, dan Art Director yang menulis prompt gambar profesional.
- **Suara** — bacakan jawaban (ElevenLabs TTS) dan Saturnus Live, agen suara interaktif.
- **Pencarian web** — jawaban berbasis sumber terbaru, dengan chip sumber yang bisa diklik.
- **Memori jangka panjang** — panel memori yang ditulis pengguna sendiri, tersimpan lokal di perangkat.
- **UI Liquid Glass** — bar ketik dan picker model bergaya kaca iOS 26.3 di HP (Android & iPhone); laptop/komputer tetap solid.

## Benchmark internal

ASTRONIC Benchmark (internal, bukan audit pihak ketiga): 42 soal, 14 area, lulus ≥ 70.

| Model | Skor |
|---|---|
| Arunika 5.2 | 87,0% |
| Kirana | 84,7% |
| Helios 5.5 | 84,3% |
| Aurora | 82,1% |

## Cara menjalankan

```bash
npm install
vercel dev
```

Atau deploy langsung ke Vercel (Drop ZIP / Git).

### Environment variables

| Variabel | Keperluan |
|---|---|
| `NVIDIA_API_KEY` | Otak semua model (NVIDIA NIM) + kunci HMAC token izin |
| `TAVILY_API_KEY` | Pencarian web |
| `ELEVENLABS_API_KEY` | TTS + token Saturnus Live |
| `ELEVENLABS_AGENT_ID` | Agen suara Saturnus |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | OAuth konektor Google |
| `NOTION_API_KEY` | Konektor Notion |
| `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` | Laporan admin & pembayaran |

Tanpa key, aplikasi tetap jalan untuk chat — konektor dan TTS butuh key masing-masing.

## Struktur

```
index.html          # Aplikasi utama (UI + logika klien)
api/                # Serverless functions (chat, TTS, token Live, admin)
lib/                # Adapter NVIDIA, skill engine, konektor, keamanan
skills/             # 81 definisi skill (SKILL.md + registry)
assets/             # Ikon & gambar
```

## Catatan salinan publik

Repo ini adalah salinan publik dari kode produksi Task AI. Satu mekanisme **dihapus** di sini: kode rahasia + flag localStorage untuk kredit tanpa batas (`isUnlimited()` selalu `false` di repo ini), supaya tidak bisa dipakai untuk melewati batas kredit di aplikasi live. Kredit di repo ini murni batas harian/mingguan per model.

## Lisensi

MIT — lihat [LICENSE](LICENSE).

Dibuat oleh **ASTRONIC TEKNOLOGI INDONESIA** — *Keamanan AI, untuk kebaikan manusia.*

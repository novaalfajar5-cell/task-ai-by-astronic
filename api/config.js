// Task AI — GET /api/config (Vercel serverless).
// Mengembalikan konfigurasi PUBLIK untuk client (index.html).
// Hanya nilai publik: Supabase URL + anon key. Keduanya memang
// dirancang untuk tampil di client (anon key dilindungi RLS).
//
// TIDAK PERNAH mengembalikan:
//  - service_role key Supabase,
//  - API key model (Gemini / Claude / ElevenLabs),
//  - nilai env var lain apa pun.
//
// Cara mengaktifkan Supabase (5 sistem):
//  1. Jalankan supabase-schema-5-sistem.sql di SQL Editor proyek Supabase.
//  2. Di dashboard Vercel (project task-ai) -> Settings -> Environment
//     Variables, tambahkan:
//       SUPABASE_URL       = https://<ref-proyek>.supabase.co
//       SUPABASE_ANON_KEY  = <anon key proyek> (bukan service_role!)
//  3. Redeploy. Tanpa kedua env var itu, /api/config mengembalikan
//     null dan aplikasi tetap jalan penuh dengan penyimpanan lokal
//     (localStorage) — Supabase nonaktif, bukan error.
//
// Skill Engine (Fase 1): daftar skill aktif juga dikembalikan di sini
// (metadata publik saja — tanpa instruksi model).

import { listSkills } from '../lib/skill-engine/registry.js';

export default function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const url = process.env.SUPABASE_URL || '';
  const anon = process.env.SUPABASE_ANON_KEY || '';
  res.status(200).json({
    supabaseUrl: url || null,
    supabaseAnonKey: anon || null,
    skills: listSkills(),
  });
}

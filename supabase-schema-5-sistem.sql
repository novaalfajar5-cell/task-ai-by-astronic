-- ============================================================
-- Task AI — Skema Supabase untuk 5 sistem
-- (1) pemantauan biaya token, (2) model routing,
-- (3) evaluasi kualitas jawaban, (4) sistem fallback,
-- (5) proteksi API key & data user
--
-- Cara pakai:
--   1. Buka proyek Supabase FAJAR -> SQL Editor -> jalankan file ini.
--   2. Di Vercel (project task-ai) -> Settings -> Environment Variables:
--        SUPABASE_URL      = https://<ref-proyek>.supabase.co
--        SUPABASE_ANON_KEY = <anon key> (BUKAN service_role key!)
--   3. Redeploy Task AI. Tanpa env var itu, aplikasi tetap jalan
--      dengan penyimpanan lokal (localStorage); Supabase nonaktif.
--
-- Aturan keamanan:
--   - Semua tabel: RLS AKTIF, akses terpisah per user (user_id = auth.uid()).
--   - Tanpa login, aplikasi TIDAK menulis ke Supabase (hanya lokal).
--   - TIDAK ADA isi pesan / data pribadi di tabel-tabel ini, kecuali
--     tabel audit yang memang hanya menyimpan jenis kejadian (anonim).
--   - API key TIDAK PERNAH disimpan sebagai teks biasa: hanya ciphertext
--     (AES-256-GCM, dienkripsi di SERVER dengan key server-only) yang
--     boleh masuk ke taskai_provider_keys.encrypted_key. Browser TIDAK
--     PERNAH menulis ke tabel itu (sengaja tanpa policy).
-- ============================================================

-- ------------------------------------------------------------
-- 1) Pemantauan biaya token (per model & per user)
--    Client hanya mengirim jumlah token (estimasi karakter/4).
--    Tarif API TIDAK disimpan di client (privat); kolom biaya diisi
--    server/analisis nanti bila diperlukan.
-- ------------------------------------------------------------
create table if not exists public.taskai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  model text not null,
  task_type text not null default 'chat',
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  total_tokens integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.taskai_usage enable row level security;
drop policy if exists "taskai_usage_own" on public.taskai_usage;
create policy "taskai_usage_own" on public.taskai_usage
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists taskai_usage_user_created_idx
  on public.taskai_usage (user_id, created_at desc);
create index if not exists taskai_usage_model_idx
  on public.taskai_usage (model, created_at desc);

-- ------------------------------------------------------------
-- 2) Model routing (tugas -> model yang direkomendasikan)
-- ------------------------------------------------------------
create table if not exists public.taskai_routing (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  task_type text not null,
  recommended_model text not null,
  selected_model text not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);
alter table public.taskai_routing enable row level security;
drop policy if exists "taskai_routing_own" on public.taskai_routing;
create policy "taskai_routing_own" on public.taskai_routing
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists taskai_routing_user_created_idx
  on public.taskai_routing (user_id, created_at desc);

-- ------------------------------------------------------------
-- 3) Evaluasi kualitas jawaban antar model
--    feedback: 'good' / 'bad' / null (tanpa umpan balik).
--    TIDAK menyimpan isi jawaban — hanya panjang & waktu jawab.
-- ------------------------------------------------------------
create table if not exists public.taskai_eval (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  model text not null,
  feedback text check (feedback in ('good', 'bad')),
  latency_ms integer not null default 0,
  response_chars integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.taskai_eval enable row level security;
drop policy if exists "taskai_eval_own" on public.taskai_eval;
create policy "taskai_eval_own" on public.taskai_eval
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists taskai_eval_user_created_idx
  on public.taskai_eval (user_id, created_at desc);
create index if not exists taskai_eval_model_idx
  on public.taskai_eval (model, created_at desc);

-- ------------------------------------------------------------
-- 4) Sistem fallback (log perpindahan model otomatis)
-- ------------------------------------------------------------
create table if not exists public.taskai_fallback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  from_model text not null,
  to_model text not null,
  reason text not null default '',
  created_at timestamptz not null default now()
);
alter table public.taskai_fallback enable row level security;
drop policy if exists "taskai_fallback_own" on public.taskai_fallback;
create policy "taskai_fallback_own" on public.taskai_fallback
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists taskai_fallback_user_created_idx
  on public.taskai_fallback (user_id, created_at desc);

-- ------------------------------------------------------------
-- 5) Log audit Sentinel (anonim — hanya jenis kejadian)
--    TIDAK ADA kolom isi pesan / identitas di tabel ini, by design.
-- ------------------------------------------------------------
create table if not exists public.taskai_audit (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  event text not null,
  created_at timestamptz not null default now()
);
alter table public.taskai_audit enable row level security;
drop policy if exists "taskai_audit_own" on public.taskai_audit;
create policy "taskai_audit_own" on public.taskai_audit
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create index if not exists taskai_audit_user_created_idx
  on public.taskai_audit (user_id, created_at desc);

-- ------------------------------------------------------------
-- 6) Proteksi API key & data user
--    - encrypted_key HANYA berisi ciphertext (AES-256-GCM,
--      dienkripsi di SERVER dengan key server-only).
--    - key_hint: 4 karakter terakhir, untuk identifikasi saja.
--    - TIDAK ADA policy untuk anon/authenticated: hanya service_role
--      (yang melewati RLS) yang bisa membaca/menulis tabel ini.
--      Browser TIDAK PERNAH menulis ke tabel ini.
-- ------------------------------------------------------------
create table if not exists public.taskai_provider_keys (
  id uuid primary key default gen_random_uuid(),
  provider text not null unique,
  encrypted_key text not null,
  key_hint text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.taskai_provider_keys enable row level security;
-- (sengaja tanpa policy: hanya service_role yang bisa akses)

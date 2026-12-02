// ============================================================
// Task AI — Backend laporan pembayaran + kode redeem (Supabase)
// File-file:
//   supabase-schema-payment-reports.sql  <- file ini (jalankan di SQL Editor)
//   api/payment-report.js                <- endpoint user (kirim laporan + bukti)
//   api/admin-reports.js                 <- endpoint panel admin (PIN)
//   admin.html                           <- panel admin kecil
//
// File ini TIDAK berisi key apa pun. Semua key dibaca dari env var
// Vercel (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_PIN).
// ============================================================

-- ============================================================
-- 1) Tabel laporan pembayaran
--    Satu baris = satu kali user menekan "Saya Sudah Transfer".
--    status: 'pending' -> 'verified' | 'rejected'
-- ============================================================
create table if not exists public.taskai_payment_reports (
  id uuid primary key default gen_random_uuid(),
  report_code text not null unique,
  plan text not null check (plan in ('astra', 'astraplus')),
  amount integer not null check (amount > 0),
  created_at timestamptz not null default now(),
  proof_url text,
  proof_uploaded boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending', 'verified', 'rejected')),
  device_id text,
  notes text
);
alter table public.taskai_payment_reports enable row level security;
-- SENGAJA TANPA POLICY: tidak ada akses anon/authenticated langsung.
-- Semua baca/tulis lewat API serverless (api/payment-report.js dan
-- api/admin-reports.js) dengan service_role key — service_role
-- melewati RLS, jadi tabel ini hanya bisa diakses dari server.
create index if not exists taskai_payment_reports_created_idx
  on public.taskai_payment_reports (created_at desc);
create index if not exists taskai_payment_reports_status_idx
  on public.taskai_payment_reports (status, created_at desc);
create index if not exists taskai_payment_reports_code_idx
  on public.taskai_payment_reports (report_code);

-- ============================================================
-- 1b) Migrasi 1 Des 2026 (T8 — klaim atomik verify + batal kode)
--     Jalankan di SQL Editor bila belum ada:
--     - kolom redeem_code di laporan (supaya reject bisa membatalkan
--       kode yang pernah diterbitkan untuk laporan itu);
--     - status 'revoked' di kode redeem (kode yang dibatalkan).
-- ============================================================
alter table public.taskai_payment_reports
  add column if not exists redeem_code text;
alter table public.taskai_redeem_codes
  drop constraint if exists taskai_redeem_codes_status_check;
alter table public.taskai_redeem_codes
  add constraint taskai_redeem_codes_status_check
  check (status in ('unused', 'used', 'revoked'));

-- ============================================================
-- 1c) Tabel percobaan PIN admin (T7 follow-up — hitung gagal di
--     Supabase agar lockout berlaku lintas instance serverless).
--     Sampai tabel ini dipakai, rate-limit PIN jalan in-memory di
--     api/admin-reports.js (interim). Jalankan di SQL Editor.
-- ============================================================
create table if not exists public.taskai_admin_pin_attempts (
  ip text primary key,
  fails integer not null default 0,
  first_fail_at timestamptz,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.taskai_admin_pin_attempts enable row level security;
-- SENGAJA TANPA POLICY: hanya service_role lewat API serverless.

-- ============================================================
-- 2) Tabel kode redeem
--    Kode dibuat FAJAR lewat panel admin saat memverifikasi laporan.
--    status: 'unused' -> 'used' (dipakai user saat aktivasi langganan)
-- ============================================================
create table if not exists public.taskai_redeem_codes (
  code text primary key,
  plan text not null check (plan in ('astra', 'astraplus')),
  status text not null default 'unused'
    check (status in ('unused', 'used')),
  created_at timestamptz not null default now(),
  used_at timestamptz,
  used_by_device text
);
alter table public.taskai_redeem_codes enable row level security;
-- SENGAJA TANPA POLICY: sama seperti di atas — hanya service_role
-- lewat API serverless. Browser TIDAK PERNAH membaca tabel ini
-- langsung (kode redeem hanya ditampilkan ke FAJAR di panel admin).
create index if not exists taskai_redeem_codes_status_idx
  on public.taskai_redeem_codes (status, created_at desc);

-- ============================================================
-- 3) Storage bucket untuk screenshot bukti transfer
--    Jalankan perintah di bawah ini di SQL Editor juga (atau buat
--    bucket lewat dashboard Supabase: Storage -> New bucket).
--    - Bucket: payment-proofs
--    - Public: YA (bukti harus bisa dilihat FAJAR di panel admin
--      lewat URL publik; URL-nya tidak ditebak karena nama file
--      memakai kode laporan yang acak).
--    - Upload HANYA lewat server (api/payment-report.js dengan
--      service_role key). Jangan beri policy upload untuk anon.
-- ============================================================
insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', true)
on conflict (id) do nothing;

-- Policy baca publik untuk bucket payment-proofs (agar <img> di
-- panel admin bisa menampilkan bukti tanpa login).
drop policy if exists "payment-proofs public read" on storage.objects;
create policy "payment-proofs public read" on storage.objects
  for select using (bucket_id = 'payment-proofs');
-- TIDAK ADA policy insert/update/delete untuk anon/authenticated:
-- upload hanya dari server dengan service_role key.

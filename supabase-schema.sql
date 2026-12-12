-- ============================================================================
-- BUANA Bakery & Coffee — Audit SC & BI Dashboard (Supabase Cloud Setup)
-- Jalankan SELURUH script ini sekali saja di: Supabase -> SQL Editor -> Run
-- ============================================================================

-- 1. Tabel Master Toko & Data Kunjungan Audit
create table if not exists public.buana_stores (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists public.buana_audits (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz default now()
);

-- 2. Aktifkan Row Level Security & Policy Akses Tim Audit (5+ Karyawan)
alter table public.buana_stores enable row level security;
alter table public.buana_audits enable row level security;

drop policy if exists "Allow app read/write stores" on public.buana_stores;
create policy "Allow app read/write stores" on public.buana_stores
  for all to anon, authenticated using (true) with check (true);

drop policy if exists "Allow app read/write audits" on public.buana_audits;
create policy "Allow app read/write audits" on public.buana_audits
  for all to anon, authenticated using (true) with check (true);

-- 3. Bucket Storage Khusus Foto Temuan (Agar Database Tetap Super Cepat untuk 100+ Toko!)
insert into storage.buckets (id, name, public)
values ('audit-photos', 'audit-photos', true)
on conflict (id) do nothing;

drop policy if exists "Public read audit photos" on storage.objects;
create policy "Public read audit photos" on storage.objects
  for select to public using (bucket_id = 'audit-photos');

drop policy if exists "Allow upload audit photos" on storage.objects;
create policy "Allow upload audit photos" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'audit-photos');

drop policy if exists "Allow update audit photos" on storage.objects;
create policy "Allow update audit photos" on storage.objects
  for update to anon, authenticated using (bucket_id = 'audit-photos');

drop policy if exists "Allow delete audit photos" on storage.objects;
create policy "Allow delete audit photos" on storage.objects
  for delete to anon, authenticated using (bucket_id = 'audit-photos');

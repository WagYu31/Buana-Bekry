-- Jalankan SQL ini di Supabase SQL Editor untuk mengaktifkan sinkronisasi Cloud Multi-Device (100+ Toko)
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

-- Enable Row Level Security (sesuaikan policy jika ingin menambahkan Supabase Auth)
alter table public.buana_stores enable row level security;
alter table public.buana_audits enable row level security;

create policy "Allow app read/write stores" on public.buana_stores
  for all using (true) with check (true);

create policy "Allow app read/write audits" on public.buana_audits
  for all using (true) with check (true);

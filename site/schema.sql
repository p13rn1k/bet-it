-- Supabase: SQL Editor -> wklej i uruchom raz.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text, subscription_id text, status text not null,
  cancel_at_period_end boolean not null default false,
  current_period_end timestamptz, updated_at timestamptz not null default now()
);
create table if not exists public.slips (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '[]', updated_at timestamptz not null default now()
);
-- Brak zasad dostepu = przegladarka nie ma dostepu do tabel. Czyta i zapisuje tylko serwer.
alter table public.subscriptions enable row level security;
alter table public.slips enable row level security;
revoke all on public.subscriptions, public.slips from anon, authenticated;
grant all on public.subscriptions, public.slips to service_role;

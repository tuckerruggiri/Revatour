-- Budget Review (Money section). Run once in Supabase → SQL Editor → New query → paste → Run.
-- Every row belongs to one logged-in user. Row Level Security means each person can only see and change their own rows.
-- No account numbers are stored: the page strips long digit runs from descriptions before saving.

-- 1) Settings, budgets, goals and "keep / cut" choices (one row per user)
create table if not exists public.ss_budget (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.ss_budget enable row level security;
drop policy if exists ss_budget_own on public.ss_budget;
create policy ss_budget_own on public.ss_budget for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2) Transactions (from uploaded bank files or a linked bank)
create table if not exists public.ss_budget_tx (
  user_id uuid not null references auth.users(id) on delete cascade,
  id text not null,
  d date not null,
  descr text not null,
  amt numeric(12,2) not null,
  cat text,
  acct text,
  src text,
  note text,
  created_at timestamptz not null default now(),
  primary key (user_id, id),
  constraint ss_budget_tx_sizes check (char_length(id) <= 80 and char_length(descr) <= 200 and char_length(coalesce(cat,'')) <= 40
    and char_length(coalesce(acct,'')) <= 40 and char_length(coalesce(src,'')) <= 10 and char_length(coalesce(note,'')) <= 300)
);
create index if not exists ss_budget_tx_user_d on public.ss_budget_tx (user_id, d desc);
alter table public.ss_budget_tx enable row level security;
drop policy if exists ss_budget_tx_own on public.ss_budget_tx;
create policy ss_budget_tx_own on public.ss_budget_tx for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3) Linked bank (optional, Plaid). The bank access token is encrypted by the server with a key only Vercel has,
--    so the browser can't read it.
create table if not exists public.ss_bank (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enc text not null,
  updated_at timestamptz not null default now()
);
alter table public.ss_bank enable row level security;
drop policy if exists ss_bank_own on public.ss_bank;
create policy ss_bank_own on public.ss_bank for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.ss_budget, public.ss_budget_tx, public.ss_bank to authenticated;

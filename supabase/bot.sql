-- Trading Bot (Alpaca). Run once in Supabase → SQL Editor → New query → paste → Run.
-- One row per logged-in user. "enc" holds the Alpaca key + secret, locked (AES-256-GCM) by the server before it is saved.
-- Row Level Security means each person can only see and change their own row. Nothing here is readable as plain text.
create table if not exists public.ss_bot (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enc text not null,
  updated_at timestamptz not null default now(),
  constraint ss_bot_size check (char_length(enc) <= 2000)
);
alter table public.ss_bot enable row level security;
drop policy if exists ss_bot_own on public.ss_bot;
create policy ss_bot_own on public.ss_bot for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

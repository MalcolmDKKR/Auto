-- ═══════════════════════════════════════════════════════════
-- AutoTracker · личная закрытая база (выполнить в SQL Editor)
-- ═══════════════════════════════════════════════════════════

create table if not exists public.autotracker_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null default '{"cars":[]}'::jsonb,
  updated_at timestamptz not null default now()
);

comment on table public.autotracker_data is
  'AutoTracker: одна строка на аккаунт, всё состояние приложения в jsonb';

alter table public.autotracker_data enable row level security;

drop policy if exists "at_select_own" on public.autotracker_data;
create policy "at_select_own" on public.autotracker_data
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "at_insert_own" on public.autotracker_data;
create policy "at_insert_own" on public.autotracker_data
  for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "at_update_own" on public.autotracker_data;
create policy "at_update_own" on public.autotracker_data
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "at_delete_own" on public.autotracker_data;
create policy "at_delete_own" on public.autotracker_data
  for delete to authenticated
  using (auth.uid() = user_id);

-- ═══ Гранты ролям ═══
-- GRANT даёт право обращаться к таблице, RLS фильтрует строки по auth.uid().
-- anon намеренно без прав: приложение работает с таблицей только после входа.
grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.autotracker_data to authenticated;

-- service_role нужен дашборду Supabase (Table Editor).
grant usage on schema public to service_role;
grant all on table public.autotracker_data to service_role;

-- ═══ Версия строки: защита от перезаписи ═══
alter table public.autotracker_data
  add column if not exists version bigint not null default 1;

create or replace function public.autotracker_bump_version()
returns trigger language plpgsql as $$
begin
  new.version := old.version + 1;
  return new;
end $$;

drop trigger if exists at_bump_version on public.autotracker_data;
create trigger at_bump_version before update on public.autotracker_data
  for each row execute function public.autotracker_bump_version();

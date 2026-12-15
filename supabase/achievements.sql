-- Achievements: run once in Supabase SQL Editor (already included in schema.sql for new projects).
create table if not exists public.achievements (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  id text not null check (id ~ '^[a-z0-9_]{1,20}$'),
  earned_at timestamptz not null,
  primary key (user_id, id)
);
alter table public.achievements enable row level security;
drop policy if exists achievements_read on public.achievements;
drop policy if exists achievements_insert on public.achievements;
drop policy if exists achievements_update on public.achievements;
drop policy if exists achievements_delete on public.achievements;
-- You and your accepted friends can see them; only you can add yours.
create policy achievements_read on public.achievements for select to authenticated
  using (public.are_friends((select auth.uid()), user_id));
create policy achievements_insert on public.achievements for insert to authenticated with check (user_id = (select auth.uid()));
create policy achievements_update on public.achievements for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy achievements_delete on public.achievements for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.achievements to authenticated;
revoke all on public.achievements from anon;

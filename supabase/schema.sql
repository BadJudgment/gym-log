-- Gym Log database. Paste this whole file into Supabase: SQL Editor -> New query -> Run.
-- Safe to run once on a fresh project.

-- ---------- tables ----------

-- Public profile: what friends (and people searching for you) can see.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null default '' check (char_length(display_name) <= 40),
  weekly_goal int not null default 3 check (weekly_goal between 1 and 7),
  share_details boolean not null default true,   -- friends may see weights and reps
  created_at timestamptz not null default now()
);

-- Private settings (plan, units, custom exercises). Only the owner can read it.
create table public.user_data (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  prefs jsonb not null default '{}' check (pg_column_size(prefs) < 200000),
  updated_at timestamptz not null default now()
);

-- One row per finished workout. The summary (names, set counts, PRs) is what friends see in the feed.
create table public.workouts (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  id text not null check (char_length(id) between 1 and 40),
  started_at timestamptz not null,
  ended_at timestamptz,
  name text not null default 'Workout' check (char_length(name) <= 60),
  summary jsonb not null default '{}' check (pg_column_size(summary) < 20000),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index workouts_started on public.workouts (user_id, started_at desc);

-- Full sets with weights and reps. Friends can read it only if the owner shares details.
create table public.workout_details (
  user_id uuid not null default auth.uid(),
  id text not null,
  data jsonb not null check (pg_column_size(data) < 200000),
  primary key (user_id, id),
  foreign key (user_id, id) references public.workouts(user_id, id) on delete cascade
);

create table public.friendships (
  requester uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
-- Only one friendship per pair, whoever asked first.
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);

create table public.reactions (
  owner uuid not null,
  workout_id text not null,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('fire', 'strong', 'clap')),
  created_at timestamptz not null default now(),
  primary key (owner, workout_id, user_id),
  foreign key (owner, workout_id) references public.workouts(user_id, id) on delete cascade
);

-- One nudge per friend per day.
create table public.nudges (
  id bigint generated always as identity primary key,
  from_user uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  day date not null default current_date,
  seen boolean not null default false,
  created_at timestamptz not null default now(),
  unique (from_user, to_user, day)
);
create index nudges_to on public.nudges (to_user, seen);

-- ---------- helpers ----------

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select a is not null and (a = b or exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))));
$$;

-- Lets a signed-in person delete their own account and everything in it.
create or replace function public.delete_me() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;

revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;
revoke all on function public.are_friends(uuid, uuid) from public, anon;
grant execute on function public.are_friends(uuid, uuid) to authenticated;

-- ---------- row level security ----------

alter table public.profiles enable row level security;
alter table public.user_data enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_details enable row level security;
alter table public.friendships enable row level security;
alter table public.reactions enable row level security;
alter table public.nudges enable row level security;

-- profiles: any signed-in user can look up a username; you can only write your own.
create policy profiles_read on public.profiles for select to authenticated using (true);
create policy profiles_insert on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- user_data: owner only.
create policy user_data_all on public.user_data for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- workouts: you and accepted friends can read; only you can write.
create policy workouts_read on public.workouts for select to authenticated
  using (public.are_friends((select auth.uid()), user_id));
create policy workouts_insert on public.workouts for insert to authenticated with check (user_id = (select auth.uid()));
create policy workouts_update on public.workouts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy workouts_delete on public.workouts for delete to authenticated using (user_id = (select auth.uid()));

-- workout_details: you, plus friends when you share details.
create policy details_read on public.workout_details for select to authenticated
  using (user_id = (select auth.uid()) or (
    public.are_friends((select auth.uid()), user_id)
    and exists (select 1 from public.profiles p where p.id = workout_details.user_id and p.share_details)));
create policy details_insert on public.workout_details for insert to authenticated with check (user_id = (select auth.uid()));
create policy details_update on public.workout_details for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy details_delete on public.workout_details for delete to authenticated using (user_id = (select auth.uid()));

-- friendships: both people can see and remove it; only the person asked can accept.
create policy friends_read on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));
create policy friends_insert on public.friendships for insert to authenticated
  with check (requester = (select auth.uid()) and status = 'pending');
create policy friends_accept on public.friendships for update to authenticated
  using (addressee = (select auth.uid())) with check (addressee = (select auth.uid()) and status = 'accepted');
create policy friends_delete on public.friendships for delete to authenticated
  using ((select auth.uid()) in (requester, addressee));
revoke update on public.friendships from authenticated, anon;
grant update (status) on public.friendships to authenticated;

-- reactions: visible to anyone who can see the workout; you manage your own.
create policy reactions_read on public.reactions for select to authenticated
  using (public.are_friends((select auth.uid()), owner));
create policy reactions_insert on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and public.are_friends((select auth.uid()), owner));
create policy reactions_update on public.reactions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.are_friends((select auth.uid()), owner));
create policy reactions_delete on public.reactions for delete to authenticated using (user_id = (select auth.uid()));

-- nudges: only between friends, only today, only marked seen by the person nudged.
create policy nudges_read on public.nudges for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));
create policy nudges_insert on public.nudges for insert to authenticated
  with check (from_user = (select auth.uid()) and to_user <> from_user
    and public.are_friends(from_user, to_user) and day = current_date and not seen);
create policy nudges_seen on public.nudges for update to authenticated
  using (to_user = (select auth.uid())) with check (to_user = (select auth.uid()));
revoke update on public.nudges from authenticated, anon;
grant update (seen) on public.nudges to authenticated;

-- ---------- table access for signed-in users ----------
-- Newer Supabase projects don't grant this automatically. The policies above still decide which rows each person can touch.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.user_data, public.workouts, public.workout_details, public.reactions to authenticated;
grant select, insert, delete on public.friendships, public.nudges to authenticated;
grant update (status) on public.friendships to authenticated;
grant update (seen) on public.nudges to authenticated;

-- ---------- achievements ----------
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

-- Nothing is readable or writable while signed out.
revoke all on all tables in schema public from anon;

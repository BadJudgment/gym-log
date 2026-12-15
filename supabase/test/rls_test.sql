-- Tests the security rules against a stand-in for Supabase's auth schema.
-- Run: supabase/test/run.sh  (needs a local Postgres; not used in production)
\set ON_ERROR_STOP 1
\set VERBOSITY terse

create or replace function pg_temp.as_user(u uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(u::text, ''), false);
end $$;

create or replace function pg_temp.expect(ok boolean, what text) returns void language plpgsql as $$
begin
  if not ok then raise exception 'FAIL: %', what; end if;
  raise notice 'ok: %', what;
end $$;

-- users: a=Ana, b=Ben, c=Cy (stranger)
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b'),('00000000-0000-0000-0000-00000000000c');

set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.profiles (id, username, display_name) values ('00000000-0000-0000-0000-00000000000a','ana','Ana');
insert into public.user_data (prefs) values ('{"unit":"lb"}');
insert into public.workouts (id, started_at, name, summary) values ('s1', now(), 'Push', '{"sets":9}');
insert into public.workout_details (id, data) values ('s1', '{"ex":[]}');

do $$ begin
  insert into public.profiles (id, username) values ('00000000-0000-0000-0000-00000000000b','fake');
  raise exception 'FAIL: made a profile for someone else';
exception when insufficient_privilege then raise notice 'ok: cannot create a profile for someone else'; end $$;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into public.profiles (id, username) values ('00000000-0000-0000-0000-00000000000b','ben');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into public.profiles (id, username) values ('00000000-0000-0000-0000-00000000000c','cyrus');

-- before friendship
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect((select count(*) from public.profiles) = 3, 'signed-in users can search usernames');
select pg_temp.expect((select count(*) from public.workouts) = 0, 'strangers cannot see workouts');
select pg_temp.expect((select count(*) from public.user_data) = 0, 'nobody else sees private settings');

do $$ begin
  insert into public.workouts (user_id, id, started_at) values ('00000000-0000-0000-0000-00000000000a', 'fake', now());
  raise exception 'FAIL: wrote a workout as someone else';
exception when insufficient_privilege then raise notice 'ok: cannot log workouts for someone else'; end $$;

do $$ begin
  insert into public.friendships (requester, addressee, status) values ('00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000a','accepted');
  raise exception 'FAIL: self-accepted friendship';
exception when insufficient_privilege then raise notice 'ok: cannot skip the friend request'; end $$;

-- Ben asks Ana
insert into public.friendships (addressee) values ('00000000-0000-0000-0000-00000000000a');
update public.friendships set status = 'accepted';  -- Ben can't accept his own request
select pg_temp.expect((select status from public.friendships) = 'pending', 'requester cannot accept own request');
select pg_temp.expect((select count(*) from public.workouts) = 0, 'pending request does not share workouts');

do $$ begin
  insert into public.friendships (requester, addressee) values ('00000000-0000-0000-0000-00000000000a','00000000-0000-0000-0000-00000000000b');
  raise exception 'FAIL: inserted as someone else';
exception when insufficient_privilege then raise notice 'ok: cannot send requests as someone else'; end $$;

-- Ana accepts
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
update public.friendships set status = 'accepted' where requester = '00000000-0000-0000-0000-00000000000b';
do $$ begin
  update public.friendships set requester = '00000000-0000-0000-0000-00000000000c';
  raise exception 'FAIL: rewrote friendship';
exception when insufficient_privilege then raise notice 'ok: cannot rewrite who a friendship is with'; end $$;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect((select count(*) from public.workouts) = 1, 'friends see each other''s workouts');
select pg_temp.expect((select count(*) from public.workout_details) = 1, 'friends see details when shared');
select pg_temp.expect((select count(*) from public.user_data) = 0, 'friends still cannot see private settings');
insert into public.reactions (owner, workout_id, kind) values ('00000000-0000-0000-0000-00000000000a','s1','fire');
insert into public.nudges (to_user) values ('00000000-0000-0000-0000-00000000000a');
do $$ begin
  insert into public.nudges (to_user) values ('00000000-0000-0000-0000-00000000000a');
  raise exception 'FAIL: two nudges in a day';
exception when unique_violation then raise notice 'ok: one nudge per friend per day'; end $$;
insert into public.achievements (id, earned_at) values ('first', now());
do $$ begin
  insert into public.achievements (user_id, id, earned_at) values ('00000000-0000-0000-0000-00000000000a', 'w250', now());
  raise exception 'FAIL: gave someone else an achievement';
exception when insufficient_privilege then raise notice 'ok: cannot award achievements to someone else'; end $$;
update public.workouts set name = 'hacked';
select pg_temp.expect((select name from public.workouts) = 'Push', 'friends cannot edit your workouts');

-- Cy, a stranger
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.expect((select count(*) from public.workouts) = 0, 'stranger still sees nothing');
select pg_temp.expect((select count(*) from public.reactions) = 0, 'stranger cannot see reactions');
select pg_temp.expect((select count(*) from public.achievements) = 0, 'stranger cannot see achievements');
do $$ begin
  insert into public.nudges (to_user) values ('00000000-0000-0000-0000-00000000000a');
  raise exception 'FAIL: stranger nudged';
exception when insufficient_privilege then raise notice 'ok: strangers cannot nudge'; end $$;
do $$ begin
  insert into public.reactions (owner, workout_id, kind) values ('00000000-0000-0000-0000-00000000000a','s1','fire');
  raise exception 'FAIL: stranger reacted';
exception when insufficient_privilege then raise notice 'ok: strangers cannot react'; end $$;

-- Ana turns off detail sharing
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select pg_temp.expect((select count(*) from public.nudges where not seen) = 1, 'Ana sees the nudge');
update public.nudges set seen = true;
update public.profiles set share_details = false;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect((select count(*) from public.workouts) = 1, 'summary still visible with details off');
select pg_temp.expect((select count(*) from public.achievements) = 1, 'friends see each other''s achievements');
select pg_temp.expect((select count(*) from public.workout_details) = 0, 'weights hidden with details off');

-- unfriend
delete from public.friendships;
select pg_temp.expect((select count(*) from public.workouts) = 0, 'unfriending removes access');

-- signed out
reset role; set role anon; select pg_temp.as_user(null);
do $$ begin
  perform count(*) from public.profiles;
  raise exception 'FAIL: anon read profiles';
exception when insufficient_privilege then raise notice 'ok: signed-out visitors read nothing'; end $$;

-- delete account
reset role; set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
select public.delete_me();
reset role;
select pg_temp.expect((select count(*) from public.workouts) = 0, 'deleting an account deletes its workouts');
select pg_temp.expect((select count(*) from public.reactions) = 0, 'and reactions on them');
select pg_temp.expect((select count(*) from public.nudges) = 0, 'and nudges');
\echo ALL TESTS PASSED

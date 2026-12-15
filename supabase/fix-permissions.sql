-- Run once in Supabase SQL Editor if sign-in says "permission denied for table profiles".
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles, public.user_data, public.workouts, public.workout_details, public.reactions to authenticated;
grant select, insert, delete on public.friendships, public.nudges to authenticated;
grant update (status) on public.friendships to authenticated;
grant update (seen) on public.nudges to authenticated;

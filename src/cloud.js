// Everything that talks to Supabase: accounts, syncing your log, and friends.
import { createClient } from '@supabase/supabase-js';

// Accept the project URL however it was pasted: with or without a trailing slash or /rest/v1.
const URL = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/(rest|auth)\/v1$/, '');
const KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const sb = URL && KEY ? createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
export const configured = !!sb;

const ok = ({ data, error }) => { if (error) throw error; return data; };
let me = null;
export const myId = () => me;

/* ---------- accounts ---------- */
export async function currentUser() {
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  me = data.session?.user?.id || null;
  return data.session?.user || null;
}
export function onAuth(cb) {
  if (!sb) return;
  sb.auth.onAuthStateChange((event, session) => { me = session?.user?.id || null; cb(event, session?.user || null); });
}
export async function signUp(email, password) {
  const r = ok(await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } }));
  return { needsConfirm: !r.session };
}
export const signIn = async (email, password) => ok(await sb.auth.signInWithPassword({ email, password }));
export const signOut = async () => { await sb.auth.signOut(); me = null; };
export const sendReset = async email => ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname }));
export const setPassword = async password => ok(await sb.auth.updateUser({ password }));
export const deleteAccount = async () => { ok(await sb.rpc('delete_me')); await sb.auth.signOut({ scope: 'local' }); me = null; };

/* ---------- profile ---------- */
export async function myProfile() {
  return ok(await sb.from('profiles').select('*').eq('id', me).maybeSingle());
}
export async function createProfile(username, display_name, weekly_goal) {
  return ok(await sb.from('profiles').insert({ id: me, username, display_name, weekly_goal }).select().single());
}
export async function updateProfile(patch) {
  return ok(await sb.from('profiles').update(patch).eq('id', me).select().single());
}

/* ---------- your own log ---------- */
export async function pullMine() {
  const [prefs, details] = await Promise.all([
    sb.from('user_data').select('prefs').eq('user_id', me).maybeSingle().then(ok),
    sb.from('workout_details').select('id,data').eq('user_id', me).then(ok),
  ]);
  return { prefs: prefs?.prefs || null, sessions: details.map(d => d.data) };
}
export async function pushPrefs(prefs) {
  ok(await sb.from('user_data').upsert({ user_id: me, prefs, updated_at: new Date().toISOString() }));
}
export async function pushWorkout(s, summary) {
  ok(await sb.from('workouts').upsert({
    user_id: me, id: s.id, name: (s.name || 'Workout').slice(0, 60), summary,
    started_at: new Date(s.start).toISOString(), ended_at: new Date(s.end || s.start).toISOString(),
  }));
  ok(await sb.from('workout_details').upsert({ user_id: me, id: s.id, data: s }));
}
export async function deleteWorkout(id) {
  ok(await sb.from('workouts').delete().eq('user_id', me).eq('id', id));
}

/* ---------- friends ---------- */
// Returns { friends, incoming, outgoing }, each a list of profiles.
export async function friendList() {
  const rows = ok(await sb.from('friendships').select('requester,addressee,status'));
  const ids = [...new Set(rows.flatMap(r => [r.requester, r.addressee]).filter(id => id !== me))];
  const profs = ids.length ? ok(await sb.from('profiles').select('id,username,display_name,weekly_goal,share_details').in('id', ids)) : [];
  const P = Object.fromEntries(profs.map(p => [p.id, p]));
  const out = { friends: [], incoming: [], outgoing: [] };
  for (const r of rows) {
    const other = r.requester === me ? r.addressee : r.requester, p = P[other];
    if (!p) continue;
    if (r.status === 'accepted') out.friends.push(p);
    else (r.requester === me ? out.outgoing : out.incoming).push(p);
  }
  return out;
}
export async function findUser(username) {
  return ok(await sb.from('profiles').select('id,username,display_name').eq('username', username.toLowerCase().trim()).maybeSingle());
}
export async function requestFriend(id) {
  const { error } = await sb.from('friendships').insert({ requester: me, addressee: id });
  if (error && error.code === '23505') {
    // They already asked us: accept theirs instead.
    const r = ok(await sb.from('friendships').update({ status: 'accepted' }).eq('requester', id).eq('addressee', me).select());
    return r.length ? 'accepted' : 'exists';
  }
  if (error) throw error;
  return 'sent';
}
export const acceptFriend = async id => ok(await sb.from('friendships').update({ status: 'accepted' }).eq('requester', id).eq('addressee', me));
export async function removeFriend(id) {
  ok(await sb.from('friendships').delete().or(`and(requester.eq.${me},addressee.eq.${id}),and(requester.eq.${id},addressee.eq.${me})`));
}

// Workouts by you and your friends since `sinceMs`, with reactions and (where shared) details.
export async function feed(sinceMs) {
  const since = new Date(sinceMs).toISOString();
  const [ws, rs] = await Promise.all([
    sb.from('workouts').select('user_id,id,name,started_at,ended_at,summary').gte('started_at', since).order('started_at', { ascending: false }).limit(1000).then(ok),
    sb.from('reactions').select('owner,workout_id,user_id,kind').then(ok),
  ]);
  const R = {};
  for (const r of rs) (R[r.owner + '/' + r.workout_id] ||= []).push(r);
  return ws.map(w => ({ ...w, reactions: R[w.user_id + '/' + w.id] || [] }));
}
export async function workoutDetail(owner, id) {
  return ok(await sb.from('workout_details').select('data').eq('user_id', owner).eq('id', id).maybeSingle())?.data || null;
}
export async function react(owner, workout_id, kind) {
  ok(await sb.from('reactions').upsert({ owner, workout_id, user_id: me, kind }));
}
export const unreact = async (owner, workout_id) => ok(await sb.from('reactions').delete().eq('owner', owner).eq('workout_id', workout_id).eq('user_id', me));

export async function nudge(to_user) {
  const { error } = await sb.from('nudges').insert({ from_user: me, to_user });
  if (error && error.code !== '23505') throw error;
}
export async function nudgesSentToday() {
  const d = new Date().toISOString().slice(0, 10); // the database's day is UTC
  return ok(await sb.from('nudges').select('to_user,day').eq('from_user', me).gte('day', d)).map(n => n.to_user);
}
export async function unseenNudges() {
  return ok(await sb.from('nudges').select('id,from_user,created_at').eq('to_user', me).eq('seen', false).order('created_at', { ascending: false }));
}
export const markNudgesSeen = async ids => ids.length && ok(await sb.from('nudges').update({ seen: true }).in('id', ids));

/* ---------- achievements ---------- */
// Yours and your friends' (the database only returns those).
export async function visibleAchievements() {
  return ok(await sb.from('achievements').select('user_id,id,earned_at').order('earned_at', { ascending: false }).limit(2000));
}
export async function pushAchievements(list) {
  if (!list.length) return;
  ok(await sb.from('achievements').upsert(list.map(a => ({ user_id: me, id: a.id, earned_at: new Date(a.t).toISOString() })), { ignoreDuplicates: true }));
}

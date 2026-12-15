// Achievements are worked out from your workout history, so an imported log earns them with the right dates.
// Friend achievements are the exception: they depend on your account, so the date they were first seen is saved.

export const ACH_GROUPS = [
  ['habit', 'Milestones'], ['streak', 'Streaks'], ['strength', 'Strength'],
  ['variety', 'Variety'], ['time', 'Time of day'], ['social', 'Friends'],
];

// id, group, name, how to earn it, stat it's measured by, target, tier (1 bronze, 2 silver, 3 gold).
// A target can differ by unit; {n} and {u} in the text become the target and the unit.
export const ACH = [
  ['first', 'habit', 'First rep', 'Finish your first workout.', 'count', 1, 1],
  ['w10', 'habit', 'Regular', 'Finish 10 workouts.', 'count', 10, 1],
  ['w25', 'habit', 'Committed', 'Finish 25 workouts.', 'count', 25, 2],
  ['w50', 'habit', 'Fifty strong', 'Finish 50 workouts.', 'count', 50, 2],
  ['w100', 'habit', 'Century', 'Finish 100 workouts.', 'count', 100, 3],
  ['w250', 'habit', 'Iron habit', 'Finish 250 workouts.', 'count', 250, 3],
  ['s2', 'streak', 'Back again', 'Work out 2 weeks in a row.', 'streak', 2, 1],
  ['s4', 'streak', 'Month strong', 'Work out 4 weeks in a row.', 'streak', 4, 1],
  ['s8', 'streak', 'Two months running', 'Work out 8 weeks in a row.', 'streak', 8, 2],
  ['s12', 'streak', 'Quarter year', 'Work out 12 weeks in a row.', 'streak', 12, 2],
  ['s26', 'streak', 'Half year', 'Work out 26 weeks in a row.', 'streak', 26, 3],
  ['s52', 'streak', 'Full year', 'Work out 52 weeks in a row.', 'streak', 52, 3],
  ['wk3', 'streak', 'Three-peat', 'Get 3 workouts in one week.', 'weekMax', 3, 1],
  ['wk5', 'streak', 'Five-day week', 'Get 5 workouts in one week.', 'weekMax', 5, 2],
  ['pr1', 'strength', 'New best', 'Set your first personal record.', 'prs', 1, 1],
  ['pr10', 'strength', 'On the rise', 'Set 10 personal records.', 'prs', 10, 1],
  ['pr25', 'strength', 'Record breaker', 'Set 25 personal records.', 'prs', 25, 2],
  ['pr100', 'strength', 'Unstoppable', 'Set 100 personal records.', 'prs', 100, 3],
  ['pr3', 'strength', 'Hat trick', 'Set 3 personal records in one workout.', 'prSession', 3, 2],
  ['vs', 'strength', 'Heavy day', 'Lift {n} {u} in a single workout (weight × reps of every set, added up).', 'volSession', { lb: 20000, kg: 9000 }, 2],
  ['v10k', 'strength', 'Ten thousand', 'Lift {n} {u} in total: weight × reps of every set, across all your workouts.', 'vol', { lb: 10000, kg: 5000 }, 1],
  ['v100k', 'strength', 'Hundred K', 'Lift {n} {u} in total: weight × reps of every set, across all your workouts.', 'vol', { lb: 100000, kg: 50000 }, 2],
  ['v1m', 'strength', 'Million club', 'Lift {n} {u} in total: weight × reps of every set, across all your workouts.', 'vol', { lb: 1000000, kg: 500000 }, 3],
  ['x10', 'variety', 'Explorer', 'Log 10 different exercise versions.', 'versions', 10, 1],
  ['x25', 'variety', 'Globetrotter', 'Log 25 different exercise versions.', 'versions', 25, 2],
  ['x50', 'variety', 'Seen it all', 'Log 50 different exercise versions.', 'versions', 50, 3],
  ['both', 'variety', 'Switch hitter', 'Log a machine and a free-weight version of the same exercise.', 'both', 1, 1],
  ['swap', 'variety', 'Plan B', 'Swap an exercise partway through and finish it on another version.', 'swap', 1, 1],
  ['groups', 'variety', 'Head to toe', 'Train every muscle group in one week.', 'groupsWeek', 6, 2],
  ['plan10', 'variety', 'On plan', 'Finish 10 workouts from your training plan.', 'planned', 10, 2],
  ['early', 'time', 'Early bird', 'Start a workout before 7 am.', 'early', 1, 1],
  ['night', 'time', 'Night owl', 'Start a workout at 9 pm or later.', 'night', 1, 1],
  ['f1', 'social', 'Gym buddy', 'Add your first friend.', 'friends', 1, 1],
  ['f5', 'social', 'Squad', 'Have 5 friends.', 'friends', 5, 2],
].map(([id, g, name, desc, stat, target, tier]) => ({ id, g, name, desc, stat, target, tier }));

export const ACH_BY_ID = Object.fromEntries(ACH.map(a => [a.id, a]));
export const targetOf = (a, unit) => (typeof a.target === 'object' ? a.target[unit] ?? a.target.lb : a.target);
export const descOf = (a, unit) => a.desc.replace('{n}', targetOf(a, unit).toLocaleString()).replace('{u}', unit);

// h: { best(sets, v), fam(v) -> 'Machines' | 'Free weights' | 'Bodyweight', group(m), vol(session), weekStart(t), unit }
// Returns { earned: { id: { t, sid } }, st: best value reached for each stat }.
export function scan(sessions, h) {
  const ss = [...sessions].filter(s => s && Array.isArray(s.ex)).sort((a, b) => a.start - b.start);
  const st = { count: 0, prs: 0, vol: 0, versions: 0, both: 0, swap: 0, planned: 0, early: 0, night: 0, streak: 0, weekMax: 0, prSession: 0, volSession: 0, groupsWeek: 0 };
  const earned = {}, pb = {}, versions = new Set(), fams = {}, weeks = {};
  for (const s of ss) {
    st.count++;
    let prs = 0;
    const perMove = {};
    for (const e of s.ex) {
      if (!e || !Array.isArray(e.sets) || !e.sets.length) continue;
      const b = h.best(e.sets, e.v);
      if (pb[e.v] != null && b > pb[e.v]) prs++;
      pb[e.v] = pb[e.v] == null ? b : Math.max(pb[e.v], b);
      versions.add(e.v);
      (fams[e.m] ||= new Set()).add(h.fam(e.v));
      if (fams[e.m].has('Machines') && fams[e.m].has('Free weights')) st.both = 1;
      (perMove[e.m] ||= new Set()).add(e.v);
      if (perMove[e.m].size > 1) st.swap = 1;
    }
    st.prs += prs;
    st.prSession = Math.max(st.prSession, prs);
    const v = h.vol(s);
    st.vol += v;
    st.volSession = Math.max(st.volSession, v);
    st.versions = versions.size;
    if (s.plan != null) st.planned++;
    const hr = new Date(s.start).getHours();
    if (hr >= 3 && hr < 7) st.early = 1;
    if (hr >= 21 || hr < 3) st.night = 1;
    const w = h.weekStart(s.start), W = (weeks[w] ||= { n: 0, g: new Set() });
    W.n++;
    for (const e of s.ex) { const g = e && h.group(e.m); if (g) W.g.add(g); }
    st.weekMax = Math.max(st.weekMax, W.n);
    st.groupsWeek = Math.max(st.groupsWeek, W.g.size);
    let run = 0;
    for (let x = w; weeks[x]; x = h.weekStart(x - 864e5)) run++;
    st.streak = Math.max(st.streak, run);
    for (const a of ACH) if (!earned[a.id] && a.stat in st && st[a.stat] >= targetOf(a, h.unit)) earned[a.id] = { t: s.start, sid: s.id };
  }
  return { earned, st };
}

const GLYPH = {
  habit: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4M9 15l2 2 4-4"/>',
  streak: '<path d="M12 21a6 6 0 0 0 6-6c0-4-3-6-4-10-1 3-3 4-3 7-1-1-2-2-2-4-2 2-3 4-3 7a6 6 0 0 0 6 6z"/>',
  strength: '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>',
  variety: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  time: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  social: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M15 14.5c3 0 6 2 6 5.5"/>',
};
export const medal = (a, on, size = '') => `<span class="medal ${on ? 't' + a.tier : 'off'} ${size}" aria-hidden="true"><svg viewBox="0 0 24 24">${GLYPH[a.g]}</svg></span>`;

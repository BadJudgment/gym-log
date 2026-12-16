// Exercise diagrams in the style of machine placards: a figure on the equipment, faded at the start
// of the rep and solid at the end. Poses give hip (p), shoulder (s), hand (h) and foot (f) points;
// elbows and knees are worked out so limbs keep their length. Side views face right.
// Drawing space: x 0-120, y -14 to 94, floor at y 92.

const LEN = { ua: 16, fa: 15, th: 21, sh: 21 };
const FLOOR = 92;

function ik(a, t, l1, l2, s) {
  const dx = t[0] - a[0], dy = t[1] - a[1], ang = Math.atan2(dy, dx);
  const d = Math.min(Math.max(Math.hypot(dx, dy), Math.abs(l1 - l2) + 0.01), l1 + l2 - 0.01);
  const th = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const j = [a[0] + l1 * Math.cos(ang + s * th), a[1] + l1 * Math.sin(ang + s * th)];
  const a2 = Math.atan2(t[1] - j[1], t[0] - j[0]);
  return [j, [j[0] + l2 * Math.cos(a2), j[1] + l2 * Math.sin(a2)]];
}
const f1 = n => Math.round(n * 10) / 10;
const ln = (a, b, w, c, extra = '') => `<line x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${extra}/>`;
const pl = (pts, w, c) => `<polyline points="${pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const circ = (p, r, c, fill = true) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" ${fill ? `fill="${c}"` : `fill="none" stroke="${c}" stroke-width="1.6"`}/>`;

const METAL = 'var(--fig-metal)', PAD = 'var(--fig-pad)';

// Fixed equipment.
function prop(q) {
  const [k, ...v] = q;
  switch (k) {
    case 'seat': { const [x, y, w] = v; return ln([x, y + 2], [x + w, y + 2], 5, PAD) + ln([x + w / 2, y + 4], [x + w / 2, FLOOR], 2.5, METAL); }
    case 'pad': return ln([v[0], v[1]], [v[2], v[3]], 6, PAD);
    case 'frame': return ln([v[0], v[1]], [v[2], v[3]], 2.5, METAL);
    case 'bench': { const [x, y, w] = v; return ln([x, y + 2], [x + w, y + 2], 6, PAD) + ln([x + 4, y + 4], [x + 4, FLOOR], 2.5, METAL) + ln([x + w - 4, y + 4], [x + w - 4, FLOOR], 2.5, METAL); }
    case 'stack': { const [x] = v; let s = `<rect x="${x - 6}" y="14" width="12" height="${FLOOR - 14}" fill="none" stroke="${METAL}" stroke-width="1.5" rx="1"/>`; for (let y = 60; y < FLOOR - 2; y += 5) s += ln([x - 5, y], [x + 5, y], 3.5, PAD); return s + circ([x, 10], 3, METAL, false); }
    case 'pulley': return circ([v[0], v[1]], 2.6, METAL, false);
    case 'rail': return ln([v[0], -12], [v[0], FLOOR], 1.6, METAL, ' stroke-dasharray="3 2"');
    case 'bar': return ln([v[0], v[1]], [v[2], v[3]], 3, METAL);
    case 'step': return `<rect x="${v[0]}" y="${v[1]}" width="${v[2]}" height="${FLOOR - v[1]}" fill="${PAD}" rx="1"/>`;
    case 'plat': return ln([v[0], v[1]], [v[2], v[3]], 4, METAL);
    default: return '';
  }
}

function grip(kind, at, from, c) {
  switch (kind) {
    case 'h': return ln([at[0] - 2.5, at[1]], [at[0] + 2.5, at[1]], 3.5, c);
    case 'db': return ln([at[0] - 5, at[1]], [at[0] + 5, at[1]], 2, c) + circ([at[0] - 5, at[1]], 3.6, c) + circ([at[0] + 5, at[1]], 3.6, c);
    case 'bb': return circ(at, 7.5, c, false) + circ(at, 2.2, c);
    case 'rope': return ln(at, [at[0] - 2, at[1] + 7], 2, c) + ln(at, [at[0] + 2, at[1] + 7], 2, c);
    case 'roll': return circ(at, 3.8, c);
    case 'plat': { // a foot plate square to the leg
      const dx = at[0] - from[0], dy = at[1] - from[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, c0 = [at[0] + ux * 3, at[1] + uy * 3];
      return ln([c0[0] - uy * 11, c0[1] + ux * 11], [c0[0] + uy * 11, c0[1] - ux * 11], 4, c);
    }
    default: return '';
  }
}

function pose(F, P, cls) {
  const ink = 'currentColor', mv = cls === 'pa' ? 'currentColor' : 'var(--acc)';
  const front = F.v === 'f';
  let eq = '', body = '';
  const p = P.p, s = P.s;
  const dx = s[0] - p[0], dy = s[1] - p[1], d = Math.hypot(dx, dy) || 1;
  const head = front ? [s[0], s[1] - 10] : [s[0] + dx / d * 10, s[1] + dy / d * 10];
  const limbs = [];
  // Front views: a limb pointing toward the viewer looks shorter, so draw it straight when it is in reach.
  const limb = (a, t, l1, l2, sg) => {
    if (front && Math.hypot(t[0] - a[0], t[1] - a[1]) < l1 + l2) { limbs.push([a, t]); return t; }
    const [j, e] = ik(a, t, l1, l2, sg); limbs.push([a, j, e]); return e;
  };
  const arm = (sh, h, sg) => limb(sh, h, LEN.ua, LEN.fa, sg);
  const leg = (hp, f, sg) => limb(hp, f, LEN.th, LEN.sh, sg);
  const hands = [], feet = [];
  if (front) {
    const cx = p[0], mir = q => [2 * cx - q[0], q[1]];
    feet.push(leg([p[0] + 6, p[1]], P.f, P.l ?? -1), leg([p[0] - 6, p[1]], P.f2 || mir(P.f), -(P.l2 ?? P.l ?? -1)));
    hands.push(arm([s[0] + 9, s[1]], P.h, P.a ?? 1), arm([s[0] - 9, s[1]], P.h2 || mir(P.h), -(P.a2 ?? P.a ?? 1)));
    body += ln([s[0], s[1] + 3], [p[0], p[1] - 2], 15, ink) + ln([s[0] - 8, s[1]], [s[0] + 8, s[1]], 7, ink) + ln([p[0] - 6, p[1]], [p[0] + 6, p[1]], 7, ink);
  } else {
    if (P.f2) feet.push(leg(p, P.f2, P.l2 ?? P.l ?? -1));
    feet.unshift(leg(p, P.f, P.l ?? -1));
    if (P.h2) hands.push(arm(s, P.h2, P.a2 ?? P.a ?? 1));
    hands.unshift(arm(s, P.h, P.a ?? 1));
    body += ln(s, p, 9, ink);
  }
  for (const L of limbs) body += pl(L, 6, ink);
  body += circ(head, 6.2, ink);
  for (const x of P.x || []) eq += cls === 'pb' && !F.fixedX ? prop(x).replaceAll(PAD, 'var(--acc)') : prop(x);
  if (F.lv) eq += ln(F.lv, hands[0], 3, mv);
  if (F.lf) eq += ln(F.lf, feet[0], 3, mv);
  if (F.cb) for (const h of (F.both ? hands : [hands[0]])) eq += ln(F.cb, h, 1.2, mv);
  if (F.cf) eq += ln(F.cf, feet[0], 1.2, mv);
  let g = '';
  if (F.g) for (const h of (front || F.both ? hands : [hands[0]])) g += grip(F.g, h, null, mv);
  if (F.gf) g += grip(F.gf, feet[0], P.p, mv);
  return `<g class="${cls}">${eq}${body}${g}</g>`;
}

// mode: 'thumb' (start faded + end solid) or 'anim' (alternates between the two).
export function figureSVG(id, mode = 'thumb') {
  const F = FIG[id];
  if (!F) return '';
  const eq = `<line x1="-5" y1="${FLOOR + 1.5}" x2="125" y2="${FLOOR + 1.5}" stroke="var(--fig-metal)" stroke-width="2"/>` + (F.eq || []).map(prop).join('');
  return `<svg class="fig ${mode}" viewBox="-4 -16 128 112" role="img" aria-label="Diagram of the exercise">${eq}${pose(F, F.A, 'pa')}${pose(F, F.B, 'pb')}</svg>`;
}
export const hasFigure = id => !!FIG[id];

// ---------- poses ----------
// Shared positions.
const SEAT = { p: [42, 58], s: [43, 28] };            // sitting upright
const STAND = { p: [55, 50], s: [55, 20], f: [56, 91] }; // standing
const LIE = { p: [62, 62], s: [32, 62], f: [88, 91], l: -1 }; // lying face up on a bench, head left
const seatEq = [['seat', 30, 60, 26], ['pad', 31, 58, 29, 20]];
const benchEq = [['bench', 18, 64, 58]];

const FIG = {
  // Chest
  'm-chest-press': { eq: [...seatEq, ['stack', 108]], lv: [62, -8], g: 'h',
    A: { ...SEAT, h: [56, 34], f: [66, 91], a: 1 }, B: { ...SEAT, h: [74, 32], f: [66, 91], a: 1 } },
  'smith-bench': { eq: [...benchEq, ['rail', 34]], g: 'bb',
    A: { ...LIE, h: [34, 50], a: -1 }, B: { ...LIE, h: [34, 30], a: -1 } },
  'db-bench': { eq: benchEq, g: 'db',
    A: { ...LIE, h: [36, 52], a: -1 }, B: { ...LIE, h: [34, 30], a: -1 } },
  'bb-bench': { eq: [...benchEq, ['frame', 24, 92, 24, 36], ['frame', 24, 36, 30, 36]], g: 'bb',
    A: { ...LIE, h: [36, 50], a: -1 }, B: { ...LIE, h: [34, 30], a: -1 } },
  pushup: { g: '',
    A: { p: [60, 84], s: [30, 80], h: [31, 91], f: [100, 91], a: -1, l: 1 }, B: { p: [58, 72], s: [30, 60], h: [31, 91], f: [100, 91], a: -1, l: 1 } },
  'm-incline': { eq: [['seat', 30, 60, 26], ['pad', 30, 58, 22, 22], ['stack', 108]], lv: [56, -12], g: 'h',
    A: { p: [42, 58], s: [36, 29], h: [54, 30], f: [66, 91] }, B: { p: [42, 58], s: [36, 29], h: [66, 8], f: [66, 91] } },
  'smith-incline': { eq: [['seat', 34, 62, 20], ['pad', 38, 62, 16, 30], ['rail', 34]], g: 'bb',
    A: { p: [42, 60], s: [22, 38], h: [34, 30], f: [70, 91], a: -1 }, B: { p: [42, 60], s: [22, 38], h: [34, 10], f: [70, 91], a: -1 } },
  'db-incline': { eq: [['seat', 34, 62, 20], ['pad', 38, 62, 16, 30]], g: 'db',
    A: { p: [42, 60], s: [22, 38], h: [34, 32], f: [70, 91], a: -1 }, B: { p: [42, 60], s: [22, 38], h: [32, 10], f: [70, 91], a: -1 } },
  'c-incline': { eq: [['pulley', 22, 88]], cb: [22, 88], g: 'h',
    A: { ...STAND, h: [50, 56], f: [62, 91], f2: [44, 91] }, B: { ...STAND, h: [76, 20], f: [62, 91], f2: [44, 91] } },
  'm-pec-fly': { eq: [...seatEq], lv: [44, -6], g: 'h',
    A: { ...SEAT, h: [30, 32], f: [66, 91], a: -1 }, B: { ...SEAT, h: [72, 34], f: [66, 91] } },
  'c-fly': { eq: [['pulley', 42, -6]], cb: [42, -6], g: 'h',
    A: { ...STAND, h: [44, 18], f: [64, 91], f2: [46, 91], a: -1 }, B: { ...STAND, h: [76, 46], f: [64, 91], f2: [46, 91] } },
  'db-fly': { eq: benchEq, g: 'db',
    A: { ...LIE, h: [28, 74], a: -1 }, B: { ...LIE, h: [34, 32], a: -1 } },
  // Shoulders
  'm-shoulder-press': { eq: [...seatEq, ['stack', 108]], lv: [20, 8], g: 'h',
    A: { ...SEAT, h: [52, 24], f: [66, 91], a: 1 }, B: { ...SEAT, h: [48, -4], f: [66, 91], a: 1 } },
  'smith-ohp': { eq: [...seatEq, ['rail', 52]], g: 'bb',
    A: { ...SEAT, h: [52, 24], f: [66, 91] }, B: { ...SEAT, h: [50, -4], f: [66, 91] } },
  'db-ohp': { eq: seatEq, g: 'db',
    A: { ...SEAT, h: [52, 22], f: [66, 91] }, B: { ...SEAT, h: [48, -4], f: [66, 91] } },
  'bb-ohp': { g: 'bb',
    A: { ...STAND, h: [62, 20], a: 1 }, B: { ...STAND, h: [57, -10], a: 1 } },
  'm-lateral': { v: 'f', eq: [['seat', 46, 62, 28], ['pad', 60, 60, 60, 22]], g: 'h',
    A: { p: [60, 58], s: [60, 28], h: [74, 56], f: [70, 91], a: -1 }, B: { p: [60, 58], s: [60, 28], h: [99, 26], f: [70, 91], a: -1 } },
  'c-lateral': { v: 'f', eq: [['pulley', 34, 88]], cb: [34, 88], g: 'h',
    A: { p: [60, 50], s: [60, 20], h: [64, 52], f: [68, 91], a: 1, h2: [48, 46] }, B: { p: [60, 50], s: [60, 20], h: [96, 16], f: [68, 91], a: -1, h2: [48, 46] } },
  'db-lateral': { v: 'f', g: 'db',
    A: { p: [60, 50], s: [60, 20], h: [74, 52], f: [68, 91], a: -1 }, B: { p: [60, 50], s: [60, 20], h: [98, 18], f: [68, 91], a: -1 } },
  'm-rear-delt': { eq: [['seat', 30, 60, 26], ['pad', 60, 22, 60, 50]], lv: [48, -6], g: 'h',
    A: { p: [44, 58], s: [48, 28], h: [78, 30], f: [68, 91] }, B: { p: [44, 58], s: [48, 28], h: [26, 32], f: [68, 91], a: -1 } },
  'c-face-pull': { eq: [['pulley', 104, 14], ['frame', 108, 4, 108, 92]], cb: [104, 14], g: 'rope',
    A: { ...STAND, h: [86, 20], f: [60, 91], f2: [46, 91] }, B: { ...STAND, h: [64, 10], f: [60, 91], f2: [46, 91], a: 1 } },
  'db-rear-delt': { g: 'db',
    A: { p: [48, 50], s: [76, 38], h: [76, 70], f: [54, 91], l: -1, a: -1 }, B: { p: [48, 50], s: [76, 38], h: [64, 32], f: [54, 91], l: -1, a: -1 } },
  // Back
  'm-pulldown': { eq: [['seat', 30, 60, 26], ['pad', 52, 50, 66, 50], ['stack', 108], ['pulley', 50, -12]], cb: [50, -12], g: 'h',
    A: { ...SEAT, h: [52, -4], f: [66, 91] }, B: { p: [42, 58], s: [39, 29], h: [54, 24], f: [66, 91], a: 1 } },
  'c-pulldown': { eq: [['seat', 30, 60, 26], ['pad', 52, 50, 66, 50], ['stack', 108], ['pulley', 50, -12]], cb: [50, -12], g: 'h',
    A: { ...SEAT, h: [54, -4], f: [66, 91] }, B: { p: [42, 58], s: [38, 29], h: [54, 26], f: [66, 91], a: 1 } },
  'a-pullup': { eq: [['bar', 40, -8, 70, -8], ['frame', 70, -8, 70, 92], ['stack', 104]], g: 'h',
    A: { p: [50, 52], s: [52, 22], h: [56, -8], f: [32, 76], l: -1, x: [['pad', 40, 76, 62, 76]] },
    B: { p: [50, 34], s: [52, 4], h: [56, -8], f: [32, 58], l: -1, a: 1, x: [['pad', 40, 58, 62, 58]] } },
  pullup: { eq: [['bar', 36, -8, 74, -8], ['frame', 74, -8, 74, 92]], g: 'h',
    A: { p: [53, 50], s: [54, 20], h: [56, -8], f: [40, 86], l: 1 }, B: { p: [53, 32], s: [54, 2], h: [56, -8], f: [40, 68], l: 1, a: 1 } },
  'm-row': { eq: [['seat', 28, 60, 26], ['pad', 62, 24, 62, 48]], lv: [96, 88], g: 'h',
    A: { p: [40, 58], s: [44, 28], h: [84, 34], f: [70, 91] }, B: { p: [40, 58], s: [42, 28], h: [52, 40], f: [70, 91], a: 1 } },
  'c-row': { eq: [['seat', 16, 70, 34], ['plat', 82, 64, 82, 84], ['pulley', 100, 70], ['stack', 112]], cb: [100, 70], g: 'h',
    A: { p: [36, 66], s: [52, 40], h: [86, 62], f: [80, 74], l: -1 }, B: { p: [36, 66], s: [36, 36], h: [52, 56], f: [80, 74], l: -1, a: 1 } },
  'smith-row': { eq: [['rail', 70]], g: 'bb',
    A: { p: [48, 48], s: [76, 38], h: [70, 72], f: [54, 91], a: -1 }, B: { p: [48, 48], s: [76, 38], h: [68, 50], f: [54, 91], a: 1 } },
  'db-row': { eq: [['bench', 40, 64, 46]], g: 'db',
    A: { p: [46, 48], s: [74, 44], h: [70, 78], f: [26, 64], l: 1, f2: [40, 91], l2: -1, h2: [80, 64], a2: -1 },
    B: { p: [46, 48], s: [74, 44], h: [60, 52], f: [26, 64], l: 1, f2: [40, 91], l2: -1, h2: [80, 64], a2: -1, a: 1 } },
  'bb-row': { g: 'bb',
    A: { p: [48, 48], s: [76, 38], h: [72, 72], f: [54, 91], a: -1 }, B: { p: [48, 48], s: [76, 38], h: [66, 52], f: [54, 91], a: 1 } },
  'm-back-ext': { eq: [['seat', 30, 60, 26]], g: '',
    A: { p: [42, 58], s: [62, 34], h: [62, 44], f: [68, 91], x: [['pad', 56, 26, 52, 22]] },
    B: { p: [42, 58], s: [30, 32], h: [44, 40], f: [68, 91], x: [['pad', 24, 30, 20, 40]] } },
  hyperext: { eq: [['pad', 50, 58, 64, 46], ['frame', 56, 54, 70, 92], ['frame', 70, 92, 100, 92], ['frame', 92, 92, 92, 80]], gf: 'roll',
    A: { p: [58, 50], s: [40, 74], h: [44, 64], f: [92, 84], l: 1 }, B: { p: [58, 50], s: [34, 26], h: [42, 32], f: [92, 84], l: 1 } },
  'db-hyperext': { eq: [['pad', 50, 58, 64, 46], ['frame', 56, 54, 70, 92], ['frame', 70, 92, 100, 92], ['frame', 92, 92, 92, 80]], gf: 'roll', g: 'db',
    A: { p: [58, 50], s: [40, 74], h: [46, 66], f: [92, 84], l: 1 }, B: { p: [58, 50], s: [34, 26], h: [42, 34], f: [92, 84], l: 1 } },
  // Legs
  'smith-squat': { eq: [['rail', 54]], g: 'bb',
    A: { ...STAND, h: [54, 18], a: 1 }, B: { p: [42, 72], s: [52, 44], h: [52, 42], f: [58, 91], a: 1 } },
  'm-hack': { eq: [['frame', 22, -6, 70, 92], ['plat', 56, 92, 80, 84]],
    A: { p: [52, 50], s: [38, 22], h: [36, 20], f: [66, 88], a: 1, x: [['pad', 46, 52, 30, 24]] },
    B: { p: [60, 70], s: [46, 43], h: [44, 41], f: [66, 88], a: 1, x: [['pad', 54, 72, 38, 46]] } },
  'db-goblet': { g: 'db',
    A: { ...STAND, h: [64, 30], a: 1 }, B: { p: [42, 72], s: [54, 46], h: [62, 54], f: [58, 91], a: 1 } },
  'bb-squat': { g: 'bb',
    A: { ...STAND, h: [53, 18], a: 1 }, B: { p: [42, 72], s: [53, 44], h: [51, 42], f: [58, 91], a: 1 } },
  'm-leg-press': { eq: [['pad', 8, 50, 38, 74], ['seat', 30, 74, 18], ['frame', 50, 66, 100, 14]], gf: 'plat',
    A: { p: [40, 70], s: [16, 52], h: [42, 76], f: [62, 46], l: -1 }, B: { p: [40, 70], s: [16, 52], h: [42, 76], f: [70, 38], l: -1 } },
  'm-hleg-press': { eq: [['seat', 26, 62, 28], ['pad', 28, 60, 18, 32]], gf: 'plat',
    A: { p: [40, 60], s: [26, 33], h: [44, 64], f: [64, 54], l: -1 }, B: { p: [40, 60], s: [26, 33], h: [44, 64], f: [80, 57], l: -1 } },
  'smith-rdl': { eq: [['rail', 62]], g: 'bb',
    A: { ...STAND, h: [62, 52], f: [56, 91] }, B: { p: [46, 50], s: [74, 40], h: [62, 76], f: [56, 91], a: -1 } },
  'c-pull-through': { eq: [['pulley', 14, 88]], cb: [14, 88], g: 'rope',
    A: { p: [50, 52], s: [76, 44], h: [46, 78], f: [56, 91], f2: [44, 91], a: 1 }, B: { ...STAND, h: [58, 56], f: [62, 91], f2: [48, 91], a: 1 } },
  'db-rdl': { g: 'db',
    A: { ...STAND, h: [60, 54] }, B: { p: [46, 50], s: [74, 40], h: [66, 76], f: [56, 91], a: -1 } },
  'bb-rdl': { g: 'bb',
    A: { ...STAND, h: [62, 52] }, B: { p: [46, 50], s: [74, 40], h: [64, 76], f: [56, 91], a: -1 } },
  'smith-split': { eq: [['rail', 53]], g: 'bb',
    A: { p: [54, 50], s: [54, 20], h: [53, 18], f: [74, 91], f2: [30, 91], l2: 1, a: 1 }, B: { p: [54, 66], s: [54, 36], h: [53, 34], f: [74, 91], f2: [30, 91], l2: 1, a: 1 } },
  'db-lunge': { g: 'db',
    A: { p: [54, 50], s: [54, 20], h: [58, 52], f: [74, 91], f2: [30, 91], l2: 1 }, B: { p: [54, 66], s: [54, 36], h: [58, 68], f: [74, 91], f2: [30, 91], l2: 1 } },
  'db-bss': { eq: [['bench', 4, 62, 26]], g: 'db',
    A: { p: [48, 50], s: [50, 20], h: [54, 52], f: [68, 91], f2: [24, 62], l2: 1 }, B: { p: [46, 66], s: [50, 36], h: [54, 68], f: [68, 91], f2: [24, 62], l2: 1 } },
  'bw-lunge': {
    A: { p: [54, 50], s: [54, 20], h: [58, 50], f: [74, 91], f2: [30, 91], l2: 1, a: 1 }, B: { p: [54, 66], s: [54, 36], h: [58, 66], f: [74, 91], f2: [30, 91], l2: 1, a: 1 } },
  'm-leg-ext': { eq: [['seat', 30, 60, 30], ['pad', 30, 58, 28, 22]], lf: [62, 62], gf: 'roll',
    A: { p: [42, 58], s: [40, 28], h: [46, 62], f: [64, 90], l: -1 }, B: { p: [42, 58], s: [40, 28], h: [46, 62], f: [84, 56], l: -1 } },
  'c-leg-ext': { eq: [['bench', 24, 60, 36], ['pulley', 104, 90]], cf: [104, 90], gf: 'roll',
    A: { p: [42, 58], s: [42, 28], h: [50, 62], f: [64, 90], l: -1 }, B: { p: [42, 58], s: [42, 28], h: [50, 62], f: [84, 56], l: -1 } },
  'm-seated-curl': { eq: [['seat', 28, 60, 32], ['pad', 28, 58, 26, 22], ['pad', 52, 50, 62, 50]], lf: [62, 62], gf: 'roll',
    A: { p: [42, 58], s: [40, 28], h: [46, 62], f: [84, 60], l: -1 }, B: { p: [42, 58], s: [40, 28], h: [46, 62], f: [58, 86], l: -1 } },
  'm-lying-curl': { eq: [['pad', 14, 66, 72, 62]], lf: [76, 64], gf: 'roll',
    A: { p: [54, 58], s: [24, 60], h: [22, 74], f: [96, 58], l: 1, a: -1 }, B: { p: [54, 58], s: [24, 60], h: [22, 74], f: [70, 30], l: 1, a: -1 } },
  'db-leg-curl': { eq: [['bench', 14, 64, 58]], gf: 'roll',
    A: { p: [54, 58], s: [24, 60], h: [22, 76], f: [96, 58], l: 1, a: -1 }, B: { p: [54, 58], s: [24, 60], h: [22, 76], f: [70, 30], l: 1, a: -1 } },
  'm-glute': { eq: [['pad', 64, 58, 90, 58], ['pad', 40, 80, 62, 80], ['frame', 88, 60, 88, 92], ['frame', 50, 82, 50, 92]], gf: 'plat',
    A: { p: [50, 54], s: [78, 50], h: [90, 56], f: [40, 74], l: -1, f2: [34, 82], l2: 1, a: 1 }, B: { p: [50, 54], s: [78, 50], h: [90, 56], f: [12, 38], l: 1, f2: [34, 82], l2: 1, a: 1 } },
  'c-kickback': { eq: [['frame', 84, 10, 84, 92], ['pulley', 82, 88]], cf: [82, 88],
    A: { p: [56, 50], s: [62, 20], h: [82, 36], f: [60, 86], f2: [54, 91] }, B: { p: [56, 50], s: [62, 20], h: [82, 36], f: [26, 72], l: 1, f2: [54, 91] } },
  'smith-thrust': { eq: [['bench', 2, 60, 28], ['rail', 52]], g: 'bb',
    A: { p: [46, 80], s: [24, 60], h: [48, 74], f: [76, 91], l: -1 }, B: { p: [52, 58], s: [24, 58], h: [52, 52], f: [76, 91], l: -1 } },
  'db-thrust': { eq: [['bench', 2, 60, 28]], g: 'db',
    A: { p: [46, 80], s: [24, 60], h: [48, 74], f: [76, 91], l: -1 }, B: { p: [52, 58], s: [24, 58], h: [52, 52], f: [76, 91], l: -1 } },
  'm-abductor': { v: 'f', eq: [['seat', 42, 62, 36], ['pad', 60, 58, 60, 24]], g: 'h',
    A: { p: [60, 58], s: [60, 28], h: [74, 62], f: [64, 90], l: 1, x: [['pad', 74, 70, 74, 82], ['pad', 46, 70, 46, 82]] },
    B: { p: [60, 58], s: [60, 28], h: [74, 62], f: [86, 88], l: 1, x: [['pad', 90, 66, 90, 78], ['pad', 30, 66, 30, 78]] } },
  'c-abduct': { v: 'f', eq: [['pulley', 30, 90], ['frame', 26, 10, 26, 92]], cf: [30, 90],
    A: { p: [60, 50], s: [60, 20], h: [72, 52], f: [64, 91], f2: [54, 91] }, B: { p: [58, 50], s: [56, 20], h: [72, 52], f: [92, 84], l: 1, f2: [52, 91] } },
  'm-adductor': { v: 'f', eq: [['seat', 42, 62, 36], ['pad', 60, 58, 60, 24]], g: 'h',
    A: { p: [60, 58], s: [60, 28], h: [74, 62], f: [86, 88], l: 1, x: [['pad', 80, 66, 80, 78], ['pad', 40, 66, 40, 78]] },
    B: { p: [60, 58], s: [60, 28], h: [74, 62], f: [64, 90], l: 1, x: [['pad', 68, 70, 68, 82], ['pad', 52, 70, 52, 82]] } },
  'c-adduct': { v: 'f', eq: [['pulley', 104, 90], ['frame', 108, 10, 108, 92]], cf: [104, 90],
    A: { p: [58, 50], s: [56, 20], h: [72, 52], f: [92, 84], l: 1, f2: [52, 91] }, B: { p: [60, 50], s: [60, 20], h: [72, 52], f: [56, 90], l: 1, f2: [54, 91] } },
  'm-calf-lp': { eq: [['pad', 8, 50, 38, 74], ['seat', 30, 74, 18], ['frame', 50, 66, 100, 14]], gf: 'plat',
    A: { p: [40, 70], s: [16, 52], h: [42, 76], f: [67, 42], l: -1 }, B: { p: [40, 70], s: [16, 52], h: [42, 76], f: [72, 36], l: -1 } },
  'm-seated-calf': { eq: [['seat', 26, 60, 26], ['step', 58, 86, 14]],
    A: { p: [38, 58], s: [38, 28], h: [58, 52], f: [62, 86], l: -1, x: [['pad', 52, 50, 70, 50]] },
    B: { p: [38, 58], s: [38, 28], h: [58, 48], f: [64, 82], l: -1, x: [['pad', 52, 46, 70, 46]] } },
  'smith-calf': { eq: [['step', 50, 86, 16], ['rail', 54]], g: 'bb',
    A: { p: [55, 46], s: [55, 16], h: [54, 14], f: [56, 87], a: 1 }, B: { p: [55, 40], s: [55, 10], h: [54, 8], f: [56, 82], a: 1 } },
  'db-calf': { eq: [['step', 50, 86, 16]], g: 'db',
    A: { p: [55, 46], s: [55, 16], h: [57, 48], f: [56, 87] }, B: { p: [55, 40], s: [55, 10], h: [57, 42], f: [56, 82] } },
  // Arms
  'm-curl': { eq: [['seat', 26, 62, 24], ['pad', 52, 36, 66, 52], ['frame', 66, 52, 66, 92]], lv: [64, 48], g: 'h',
    A: { p: [38, 58], s: [44, 30], h: [80, 58], f: [62, 91], a: 1 }, B: { p: [38, 58], s: [44, 30], h: [58, 18], f: [62, 91], a: -1 } },
  'c-curl': { eq: [['pulley', 80, 90]], cb: [80, 90], g: 'h',
    A: { ...STAND, h: [60, 52], a: -1 }, B: { ...STAND, h: [64, 22], a: -1 } },
  'db-curl': { g: 'db',
    A: { ...STAND, h: [58, 52], a: -1 }, B: { ...STAND, h: [64, 24], a: -1 } },
  'db-hammer': { g: 'db',
    A: { ...STAND, h: [58, 52], a: -1 }, B: { ...STAND, h: [64, 24], a: -1 } },
  'ez-curl': { g: 'bb',
    A: { ...STAND, h: [60, 52], a: -1 }, B: { ...STAND, h: [64, 24], a: -1 } },
  'm-tri-ext': { eq: [['seat', 26, 62, 24], ['pad', 50, 34, 64, 42]], lv: [62, 40], g: 'h',
    A: { p: [38, 58], s: [44, 28], h: [62, 18], f: [62, 91], a: -1 }, B: { p: [38, 58], s: [44, 28], h: [80, 46], f: [62, 91], a: -1 } },
  'c-pushdown': { eq: [['pulley', 72, -10], ['frame', 76, -12, 76, 92]], cb: [72, -10], g: 'rope',
    A: { ...STAND, h: [66, 28], a: 1 }, B: { ...STAND, h: [64, 52], a: 1 } },
  'db-oh-ext': { eq: seatEq, g: 'db',
    A: { ...SEAT, h: [32, 14], f: [66, 91], a: -1 }, B: { ...SEAT, h: [46, -4], f: [66, 91], a: -1 } },
  'db-kickback': { eq: [['bench', 64, 64, 40]], g: 'db',
    A: { p: [48, 48], s: [76, 40], h: [64, 58], f: [52, 91], a: -1, h2: [86, 64], a2: -1 }, B: { p: [48, 48], s: [76, 40], h: [46, 36], f: [52, 91], a: 1, h2: [86, 64], a2: -1 } },
  'm-dip': { eq: seatEq, g: 'h',
    A: { ...SEAT, h: [56, 40], f: [66, 91], a: 1 }, B: { ...SEAT, h: [50, 66], f: [66, 91], a: 1 } },
  'a-dip': { eq: [['bar', 40, 44, 68, 44], ['frame', 68, 44, 68, 92], ['stack', 104]], g: 'h',
    A: { p: [50, 70], s: [52, 40], h: [56, 44], f: [30, 92], l: 1, a: -1, x: [['pad', 40, 90, 60, 90]] },
    B: { p: [50, 46], s: [52, 16], h: [56, 44], f: [30, 68], l: 1, a: -1, x: [['pad', 40, 66, 60, 66]] } },
  'bench-dip': { eq: [['bench', 8, 60, 30]],
    A: { p: [38, 78], s: [38, 48], h: [32, 60], f: [90, 91], l: -1, a: -1 }, B: { p: [38, 58], s: [38, 28], h: [32, 60], f: [90, 91], l: -1, a: -1 } },
  dip: { eq: [['bar', 40, 44, 70, 44], ['frame', 44, 44, 44, 92], ['frame', 66, 44, 66, 92]], g: 'h',
    A: { p: [52, 70], s: [54, 40], h: [56, 44], f: [40, 92], l: 1, a: -1 }, B: { p: [52, 46], s: [54, 16], h: [56, 44], f: [40, 72], l: 1, a: -1 } },
  // Core
  'm-ab': { eq: [['seat', 30, 60, 26], ['pad', 32, 58, 34, 30]], g: 'h',
    A: { ...SEAT, h: [52, 20], f: [66, 91], a: -1 }, B: { p: [42, 58], s: [62, 38], h: [72, 36], f: [66, 91], a: -1 } },
  'c-crunch': { eq: [['pulley', 100, -10], ['frame', 104, -12, 104, 92]], cb: [100, -10], g: 'rope',
    A: { p: [50, 58], s: [54, 28], h: [60, 20], f: [28, 91], l: 1, a: 1 }, B: { p: [50, 58], s: [76, 50], h: [80, 58], f: [28, 91], l: 1, a: 1 } },
  crunch: {
    A: { p: [58, 87], s: [28, 87], h: [22, 80], f: [88, 91], l: -1, a: -1 }, B: { p: [58, 87], s: [34, 70], h: [28, 64], f: [88, 91], l: -1, a: -1 } },
  captain: { eq: [['frame', 38, -6, 38, 92], ['pad', 44, -2, 44, 44], ['frame', 76, 30, 80, 92], ['frame', 38, 30, 76, 30]], g: 'h',
    A: { p: [50, 42], s: [50, 12], h: [72, 26], f: [53, 83], a: 1, l: -1, x: [['pad', 52, 29, 74, 29]] },
    B: { p: [50, 42], s: [50, 12], h: [72, 26], f: [71, 63], a: 1, l: -1, x: [['pad', 52, 29, 74, 29]] }, fixedX: 1 },
  'hanging-raise': { eq: [['bar', 36, -8, 74, -8], ['frame', 74, -8, 74, 92]], g: 'h',
    A: { p: [54, 50], s: [54, 20], h: [56, -8], f: [56, 90] }, B: { p: [52, 52], s: [54, 22], h: [56, -8], f: [92, 48] } },
  'lying-raise': {
    A: { p: [56, 87], s: [26, 87], h: [48, 90], f: [98, 89], l: 1 }, B: { p: [56, 87], s: [26, 87], h: [48, 90], f: [60, 46], l: 1 } },
  'm-torso': { v: 'f', eq: [['seat', 42, 62, 36]], g: 'h',
    A: { p: [60, 58], s: [56, 28], h: [44, 44], h2: [32, 42], f: [68, 90], f2: [52, 90] },
    B: { p: [60, 58], s: [64, 28], h: [88, 42], h2: [76, 44], f: [68, 90], f2: [52, 90] } },
  'c-woodchop': { v: 'f', eq: [['pulley', 104, -6], ['frame', 108, -10, 108, 92]], cb: [104, -6], g: 'h', both: false,
    A: { p: [60, 50], s: [60, 20], h: [88, 2], h2: [86, 4], f: [70, 91], a: -1, a2: -1 }, B: { p: [60, 50], s: [58, 20], h: [40, 68], h2: [38, 70], f: [70, 91], a: 1, a2: 1 } },
  'db-russian': { v: 'f', g: 'db',
    A: { p: [60, 84], s: [50, 56], h: [36, 74], h2: [34, 74], f: [68, 90], f2: [52, 90], a: 1, a2: 1 }, B: { p: [60, 84], s: [70, 56], h: [86, 74], h2: [84, 74], f: [68, 90], f2: [52, 90], a: -1, a2: -1 } },
};

// Other names people use for each version, and how to do it.
export const INFO = {
  'm-chest-press': ['Seated chest press, converging chest press', 'Sit with the handles at mid-chest height. Press forward until your arms are almost straight, then let them come back slowly.'],
  'smith-bench': ['Smith machine flat press', 'Lie on a flat bench under the bar. Lower it to mid-chest, then press back up.'],
  'db-bench': ['DB bench press, flat dumbbell press', 'Lie flat with the dumbbells over your chest. Lower them to the sides of your chest, then press up.'],
  'bb-bench': ['Bench press, flat bench', 'Lower the bar to mid-chest with control and press it back up. Use a spotter or the safety arms.'],
  pushup: ['Press-up', 'Hands under your shoulders, body in a straight line. Lower your chest to just above the floor and push back up. Knees down makes it easier.'],
  'm-incline': ['Incline press machine, incline converging press', 'Like the chest press, but the handles move up and forward. Press until your arms are almost straight.'],
  'smith-incline': ['Smith incline press, Smith incline bench', 'Set a bench to about 30° under the bar. Lower the bar to your upper chest and press up.'],
  'db-incline': ['Incline DB press', 'On a bench set to about 30°, lower the dumbbells to your upper chest and press up.'],
  'c-incline': ['Low cable fly, low-to-high cable press', 'Hold the handles from the low pulleys. Press up and together until your hands meet at upper-chest height.'],
  'm-pec-fly': ['Pec deck, butterfly machine, chest fly machine', 'Arms out to the sides on the handles or pads. Bring them together in front of your chest, then open slowly. The same machine is the reverse pec deck when you face the pad.'],
  'c-fly': ['Cable crossover, standing cable fly', 'Handles from the high pulleys, step forward. Sweep your hands down and together in front of you with a slight bend in the elbows.'],
  'db-fly': ['Flat dumbbell fly', 'Lie flat with the dumbbells above your chest. Open your arms wide with a soft bend in the elbows, then hug them back together.'],
  'm-shoulder-press': ['Overhead press machine, seated military press machine', 'Handles at shoulder height. Press straight up without locking out hard, then lower with control.'],
  'smith-ohp': ['Smith seated overhead press', 'Sit upright on a bench under the bar. Press from just under your chin to overhead.'],
  'db-ohp': ['Seated DB shoulder press, Arnold press (with a twist)', 'Sit upright, dumbbells at shoulder height. Press overhead and lower back to your shoulders.'],
  'bb-ohp': ['Military press, standing press, OHP', 'Stand tall, bar on your front shoulders. Press it overhead and bring your head through at the top.'],
  'm-lateral': ['Side raise machine, lateral raise machine', 'Pads on the outside of your upper arms. Lift your elbows out to shoulder height, then lower slowly.'],
  'c-lateral': ['Cable side raise', 'Stand side-on to a low pulley and hold the handle with the far hand. Raise your arm out to shoulder height.'],
  'db-lateral': ['Side raise, DB lateral', 'Dumbbells at your sides. Raise them out to shoulder height with a slight bend in the elbows, then lower slowly.'],
  'm-rear-delt': ['Reverse pec deck, reverse fly machine', 'Usually the pec deck used facing the pad. Arms forward on the handles, pull them out and back in an arc.'],
  'c-face-pull': ['Rope face pull', 'Rope on a high pulley. Pull it toward your face, hands finishing beside your ears, elbows high.'],
  'db-rear-delt': ['Bent-over reverse fly, rear delt raise', 'Hinge forward with a flat back, dumbbells hanging. Raise them out to the sides, squeezing your shoulder blades.'],
  'm-pulldown': ['Lat pulldown, wide-grip pulldown', 'Thighs under the pad, wide grip on the bar. Pull it down to your upper chest, then let it rise slowly.'],
  'c-pulldown': ['Cable pulldown', 'Same as the lat pulldown, on a cable station. Pull the bar to your upper chest, lean back slightly.'],
  'a-pullup': ['Assisted pull-up machine, assisted chin-up, gravitron', 'Kneel or stand on the pad and hold the handles. More weight means more help. Pull until your chin passes your hands. Often the same machine as the assisted dip.'],
  pullup: ['Chin-up (palms facing you)', 'Hang from the bar, then pull until your chin clears it. Lower all the way down each rep.'],
  'm-row': ['Seated row machine, chest-supported row, low row', 'Chest against the pad, arms reaching forward. Pull the handles to your ribs, then let them return slowly.'],
  'c-row': ['Seated cable row, low row, V-bar row', 'Feet on the plate, knees soft. Sit tall and pull the handle to your stomach, then reach forward again.'],
  'smith-row': ['Smith bent-over row', 'Hinge forward under the bar with a flat back. Pull it to your lower ribs, then lower.'],
  'db-row': ['Single-arm DB row, bench row', 'One knee and hand on a bench. Pull the dumbbell up to your hip, then lower it to a full stretch.'],
  'bb-row': ['Bent-over row, barbell row', 'Hinge forward with a flat back, bar hanging. Pull it to your lower ribs, then lower.'],
  'm-back-ext': ['Lower back machine, seated back extension', 'Pad behind your upper back. Lean back against it until you are upright or slightly past, then return slowly.'],
  hyperext: ['Back extension bench, 45° hyperextension, Roman chair', 'Hips on the pad, heels under the rollers. Lower your upper body, then lift until your body is a straight line.'],
  'db-hyperext': ['Weighted back extension', 'As a back extension, holding a dumbbell or plate to your chest.'],
  'smith-squat': ['Smith machine squat', 'Bar across your upper back, feet slightly in front. Sit down until your thighs are about parallel, then stand up.'],
  'm-hack': ['Hack squat, sled squat', 'Back on the pad, shoulders under the pads, feet on the platform. Lower until your thighs are about parallel, push back up.'],
  'db-goblet': ['Goblet squat', 'Hold one dumbbell upright at your chest. Squat down between your knees, then stand.'],
  'bb-squat': ['Back squat', 'Bar across your upper back. Sit down and back until your thighs are about parallel, then stand. Use the safety bars.'],
  'm-leg-press': ['45° leg press, sled leg press, plate-loaded leg press', 'Feet shoulder-width on the platform. Lower it until your knees are bent about 90°, then press back without locking your knees.'],
  'm-hleg-press': ['Seated leg press, selectorized leg press, horizontal leg press', 'Sit back with your feet on the plate. Press until your legs are almost straight, then bend back slowly.'],
  'smith-rdl': ['Smith stiff-leg deadlift', 'Hold the bar at your thighs, knees soft. Push your hips back to lower it down your legs, then stand up tall.'],
  'c-pull-through': ['Rope pull-through, cable hip hinge', 'Face away from a low pulley, rope between your legs. Hinge forward, then drive your hips through to stand tall.'],
  'db-rdl': ['DB Romanian deadlift, DB stiff-leg deadlift', 'Dumbbells in front of your thighs. Push your hips back, sliding them down your legs, then stand up.'],
  'bb-rdl': ['RDL, stiff-leg deadlift', 'Bar at your thighs, knees soft. Push your hips back to lower it to mid-shin, then stand up.'],
  'smith-split': ['Smith split squat, Smith static lunge', 'Staggered stance under the bar. Drop your back knee toward the floor, then push back up.'],
  'db-lunge': ['Walking lunge, DB lunge', 'Dumbbells at your sides. Step forward and lower your back knee toward the floor, then step through.'],
  'db-bss': ['Rear-foot-elevated split squat, BSS', 'Back foot on a bench behind you. Lower straight down on the front leg, then push back up.'],
  'bw-lunge': ['Lunge, forward lunge', 'Step forward and lower your back knee toward the floor, then push back to standing.'],
  'm-leg-ext': ['Quad extension, knee extension', 'Pad on the front of your ankles. Straighten your legs, pause, then lower slowly.'],
  'c-leg-ext': ['Cable knee extension', 'Sit on a bench with an ankle strap on a low pulley. Straighten your leg, then lower.'],
  'm-seated-curl': ['Seated hamstring curl', 'Legs out on the lower pad, thigh pad locked down. Pull your heels down and under, then let them return slowly.'],
  'm-lying-curl': ['Prone leg curl, lying hamstring curl', 'Lie face down with the pad behind your ankles. Curl your heels toward your backside, then lower.'],
  'db-leg-curl': ['Prone DB hamstring curl', 'Lie face down on a bench with a dumbbell held between your feet. Curl it up, then lower.'],
  'm-glute': ['Glute kickback machine, glute press, butt blaster', 'Forearms on the pad, one foot on the plate. Push the plate back and up by squeezing your glute.'],
  'c-kickback': ['Cable glute kickback, ankle-strap kickback', 'Ankle strap on a low pulley, hold the frame. Kick your leg straight back, then return.'],
  'smith-thrust': ['Smith hip thrust, Smith glute bridge', 'Upper back on a bench, bar over your hips. Drive your hips up until your body is level, then lower.'],
  'db-thrust': ['DB hip thrust, glute bridge with dumbbell', 'Upper back on a bench, dumbbell on your hips. Drive your hips up until your body is level, then lower.'],
  'm-abductor': ['Outer thigh machine, hip abduction', 'Pads on the outside of your knees. Push your knees apart, then let them come back slowly. Often one machine that switches to adduction.'],
  'c-abduct': ['Standing cable abduction', 'Ankle strap on the far leg, low pulley on the other side. Lift the leg out to the side.'],
  'm-adductor': ['Inner thigh machine, hip adduction', 'Pads on the inside of your knees. Squeeze your knees together, then let them open slowly.'],
  'c-adduct': ['Standing cable adduction', 'Ankle strap on the near leg, low pulley on that side. Pull the leg in across your body.'],
  'm-calf-lp': ['Leg press calf raise, calf press', 'On the leg press, legs straight, just the balls of your feet on the bottom of the plate. Push with your toes, then let your heels come back.'],
  'm-seated-calf': ['Seated calf raise', 'Knees under the pad, balls of your feet on the block. Lift your heels as high as you can, then lower for a stretch.'],
  'smith-calf': ['Smith standing calf raise', 'Bar on your back, balls of your feet on a step. Rise onto your toes, then lower your heels below the step.'],
  'db-calf': ['Standing DB calf raise', 'Dumbbells at your sides, balls of your feet on a step. Rise onto your toes, then lower slowly.'],
  'm-curl': ['Biceps machine, preacher curl machine, arm curl', 'Upper arms on the angled pad. Curl the handles up, then lower until your arms are nearly straight.'],
  'c-curl': ['Cable biceps curl, straight-bar cable curl', 'Bar on a low pulley. Curl it up keeping your elbows at your sides, then lower.'],
  'db-curl': ['DB curl, alternating curl', 'Palms forward, elbows at your sides. Curl the dumbbells up, then lower all the way.'],
  'db-hammer': ['Hammer curl, neutral-grip curl', 'Palms facing each other. Curl the dumbbells up, then lower all the way.'],
  'ez-curl': ['EZ curl, cambered-bar curl', 'Hold the angled grips. Curl the bar up with elbows at your sides, then lower.'],
  'm-tri-ext': ['Triceps machine, seated triceps extension, triceps press', 'Upper arms on the pad, handles near your face. Straighten your arms, then bend back slowly.'],
  'c-pushdown': ['Triceps pushdown, rope pushdown', 'Rope or bar on a high pulley, elbows at your sides. Push down until your arms are straight, then let it rise to chest height.'],
  'db-oh-ext': ['Overhead triceps extension, French press', 'Hold one dumbbell overhead with both hands. Lower it behind your head, then straighten your arms.'],
  'db-kickback': ['Triceps kickback', 'Hinge forward, upper arm along your side. Straighten your arm back, then bend it again.'],
  'm-dip': ['Seated dip machine, triceps dip machine', 'Sit tall, handles beside you. Push them down until your arms are straight, then let them rise.'],
  'a-dip': ['Assisted dip machine, gravitron dip', 'Kneel on the pad, hands on the dip handles. More weight means more help. Lower until your upper arms are level, then press up.'],
  'bench-dip': ['Triceps bench dip, chair dip', 'Hands on a bench behind you, feet out in front. Lower your hips by bending your elbows, then press up.'],
  dip: ['Parallel bar dip, dip station', 'Support yourself on the bars. Lower until your upper arms are level, then press back up.'],
  'm-ab': ['Ab crunch machine, abdominal machine', 'Hold the handles or chest pads. Curl your chest down toward your hips, then return slowly.'],
  'c-crunch': ['Rope crunch, kneeling cable crunch', 'Kneel facing a high pulley, rope beside your head. Curl your elbows down toward your knees.'],
  crunch: ['Crunch, sit-up (fuller range)', 'Lie with knees bent. Curl your shoulders off the floor, then lower slowly.'],
  captain: ["Vertical knee raise (VKR), power tower, Roman chair knee raise, knee raise station", 'Back against the pad, forearms on the armrests, hands on the grips. Lift your knees toward your chest, then lower without swinging. Often part of a dip and pull-up tower.'],
  'hanging-raise': ['Hanging knee raise (bent knees)', 'Hang from a bar. Raise your legs to hip height or higher without swinging.'],
  'lying-raise': ['Floor leg raise', 'Lie flat, hands by your sides. Lift your straight legs up, then lower slowly without arching your back.'],
  'm-torso': ['Rotary torso, torso rotation machine, oblique machine', 'Sit with the chest pad in front. Turn your upper body to one side, return, then switch sides.'],
  'c-woodchop': ['Cable woodchopper, high-to-low chop', 'Side-on to a high pulley, both hands on the handle. Pull it down and across your body, turning through your torso.'],
  'db-russian': ['Russian twist, seated twist', 'Sit leaning back, feet down or lifted, dumbbell at your chest. Turn side to side.'],
};

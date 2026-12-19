// "What if…?" under the report's energy bars (B14). powerParts(c, v) → { roll, air, hill } W; sweep(kind, stateCopy, c, drv, vt) → [{ x, label, out, trial?, own }] (pure, Node can test it); mountWhatIf(s) is the DOM part: the closed details, the chips and the two SVG charts. Display only: it never changes the car.
import { G, RHO, TRACK, TIRE, GRADES, WHATIF } from './tuning.js';
import { Sim, buildSpec } from './sim.js';
import { GROUPS, pickEntry } from './pages.js';
import { VERDICT, LOSS_NAME, labRun } from './report.js';
import { fmt, kwHp } from './dom.js';
import { st } from './state.js';

/* the climb's average slope (rise over run): 45 m up over 800 m is 5.6 % */
export const HILL_SLOPE = TRACK.hillHeight / TRACK.rampLength;

/* The power (W) to hold speed v (m/s) steady: pushing the tyres along, pushing the air aside, and lifting the car up the hill.
   The same formulas as the spec sheet's "Power to hold … on flat road" line (summary.js). */
export const powerParts = (c, v) => ({ roll: c.Crr * c.m * G * v, air: 0.5 * RHO * c.Cd * c.A * v ** 3, hill: c.m * G * v * HILL_SLOPE });

/* one whole drive of car c at target speed vt (m/s, Infinity = time trial), the way the report card's hidden tests drive */
function drive(c, vt, drv) {
  const sim = new Sim(c, vt, null, drv);
  while (!sim.done) sim.step(GRADES.dt);
  return sim.out;
}

/* the cruise speed the sweeps use (m/s): the run's own, or 90 km/h after a time trial */
export const cruiseOf = vt => isFinite(vt) ? vt : GRADES.cruiseKmh / 3.6;
const kmh = v => Math.round(v * 3.6);

/* The sweeps, as data: each makes its points { x, label, car, vt, own } from the car c, a copy of the state and the run's vt.
   To sweep something new, add one entry here (and a chip shows up for it). */
const TIRE_GROUP = GROUPS.find(g => g.page === 'wheels' && g.key === 'tire');
export const SWEEPS = {
  speed: {
    n: 'Cruise speed', sub: 'Wh per km on a cruise, at each speed. The same car and driver.',
    points(c, stc, vt) {
      const mine = kmh(cruiseOf(vt)), xs = [...new Set([...WHATIF.speeds, mine])].sort((a, b) => a - b);
      return xs.map(k => ({ x: k, label: k + ' km/h', car: c, vt: k / 3.6, own: k === mine }));
    },
  },
  mass: {
    n: 'Mass', sub: 'the same car, with weight added or taken away',
    points: (c, stc, vt) => WHATIF.massKg.filter(dm => c.m + dm >= WHATIF.minKg)
      .map(dm => ({ x: c.m + dm, label: fmt(c.m + dm) + ' kg', car: { ...c, m: c.m + dm, mi: c.mi + dm }, vt: cruiseOf(vt), own: dm === 0 })),
  },
  cd: {
    n: 'Drag (Cd)', sub: 'the same car, with only its drag number changed',
    points(c, stc, vt) {
      const xs = [...WHATIF.cds.filter(cd => Math.abs(cd - c.Cd) > 1e-6), c.Cd].sort((a, b) => a - b); // the car's own Cd, exactly, so its dot is its own drive
      return xs.map(cd => ({ x: cd, label: 'Cd ' + cd.toFixed(2), car: { ...c, Cd: cd }, vt: cruiseOf(vt), own: cd === c.Cd }));
    },
  },
  tire: {
    n: 'Tyres', trial: true, sub: 'a real tyre swap, on a cruise and a time trial',
    points: (c, stc, vt) => Object.keys(TIRE_GROUP.table).filter(k => !TIRE_GROUP.only || TIRE_GROUP.only(TIRE_GROUP.table[k], stc)).map((k, i) => {
      const s = structuredClone({ ...stc, log: [] }); pickEntry(TIRE_GROUP, s, k); // the same way the Wheels page tries a pick
      return { x: i, key: k, label: TIRE[k].n, car: buildSpec(s), vt: cruiseOf(vt), own: k === stc.tire };
    }),
  },
};

/* Runs the quick hidden drives for one sweep. Pure. stateCopy: the state when the report was drawn; c: the run's car;
   drv: the run's driver; vt: the run's target speed (m/s, Infinity for a time trial). out: the cruise; trial: the time trial (tyres only). */
export function sweep(kind, stateCopy, c, drv, vt) {
  const S = SWEEPS[kind];
  return S.points(c, stateCopy, vt).map(p => ({ x: p.x, key: p.key, label: p.label, own: p.own, out: drive(p.car, p.vt, drv), ...(S.trial ? { trial: drive(p.car, Infinity, drv) } : {}) }));
}

/* finished, so it has a Wh per km worth drawing */
export const ok = o => o.kind === 'stopped';

/* the one muted line under chart 2, worked out from the data (null when there's nothing fair to say) */
const slope = pts => { // least squares: Wh per km for each unit of x
  const n = pts.length; if (n < 2) return null;
  const mx = pts.reduce((a, p) => a + p.x, 0) / n, my = pts.reduce((a, p) => a + p.y, 0) / n;
  const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  return sxx > 0 ? pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0) / sxx : null;
};
export function takeaway(kind, pts, vt) {
  const said = takeawayOf(kind, pts, vt);
  if (said || kind === 'tire') return said;
  const bad = pts.find(p => !ok(p.out)); // nothing to compare: say where it first broke instead
  return bad ? 'At ' + bad.label + ' it ' + (BROKE[bad.out.kind] ?? 'did not finish') + '.' : null;
}
const BROKE = { crash: 'crashed', empty: 'ran out of energy', stuck: "couldn't climb the hill", slow: 'was too slow', rolled: 'rolled over', spun: 'spun off' };
function takeawayOf(kind, pts, vt) {
  const good = pts.filter(p => ok(p.out)).map(p => ({ ...p, y: p.out.whkm })), at = k => good.find(p => p.x === k), cv = kmh(cruiseOf(vt));
  if (kind === 'speed') {
    const a = at(cv), up = at(cv + 30), dn = at(cv - 30);
    if (a && up) return 'Going from ' + cv + ' to ' + (cv + 30) + ' km/h uses ' + fmt((up.y / a.y - 1) * 100) + ' % more energy per km.';
    if (a && dn) return 'Slowing from ' + cv + ' to ' + (cv - 30) + ' km/h saves ' + fmt((1 - dn.y / a.y) * 100) + ' % of the energy per km.';
    return null;
  }
  if (kind === 'mass') {
    const k = slope(good); return k === null ? null : 'Each 100 kg more costs about ' + fmt(Math.abs(k * 100)) + ' Wh per km' + (k < 0 ? ' less (odd!)' : '') + '.';
  }
  if (kind === 'cd') {
    const k = slope(good); return k === null ? null : 'Cutting Cd by 0.1 saves about ' + fmt(k * 0.1) + ' Wh per km at ' + cv + ' km/h.';
  }
  const done = pts.filter(p => ok(p.out) && ok(p.trial)); // tyres
  if (done.length < 2) return null;
  const fast = done.reduce((a, p) => p.trial.finishT < a.trial.finishT ? p : a), thrift = done.reduce((a, p) => p.out.whkm < a.out.whkm ? p : a);
  if (fast === thrift) return fast.label + ' is both the fastest and the thriftiest here.';
  return fast.label + ': ' + fmt(thrift.trial.finishT - fast.trial.finishT) + ' s faster, but ' + fmt((fast.out.whkm / thrift.out.whkm - 1) * 100) + ' % more energy than ' + thrift.label + '.';
}

/* ---------- the DOM part ---------- */
const cache = new Map(); // 'kind|state|driver|vt' → sweep result, so switching back is instant
const CACHE_MAX = 24;
const keyOf = (kind, stc, drv, vt) => kind + '|' + JSON.stringify(stc) + '|' + drv.boldness + ' ' + drv.skill + '|' + vt;
function cachedSweep(kind, stc, c, drv, vt) {
  const k = keyOf(kind, stc, drv, vt);
  if (!cache.has(k)) {
    if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
    cache.set(k, sweep(kind, stc, c, drv, vt));
  }
  return cache.get(k);
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const tw = (s, px = 12) => String(s).length * px * 0.56; // about how wide a label is, px
const txt = (x, y, s, cls = '', anchor = 'start') => '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" class="' + cls + '" text-anchor="' + anchor + '">' + esc(s) + '</text>';
const line = (x1, y1, x2, y2, cls) => '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" class="' + cls + '"/>';
const svg = (W, H, body, label) => '<svg class="wi-svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label) + '">' + body + '</svg>';
/* the smallest round step (1, 2, 2.5 or 5 × 10ⁿ) that fits at most 3 grid lines under top */
const niceStep = top => { const p = 10 ** Math.floor(Math.log10(top / 3)); return [1, 2, 2.5, 5, 10].map(f => f * p).find(k => top / k < 4); };
/* place a label so it stays inside [lo, hi] */
const inside = (x, w, anchor, lo, hi) => { const left = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x; const L = Math.max(lo, Math.min(left, hi - w)); return L; };

/* the speed (m/s) where the power need f(v) reaches P, or null if it never does by vMax */
function crossing(f, P, vMax) {
  if (f(vMax) < P) return null;
  let a = 0, b = vMax;
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (f(m) < P) a = m; else b = m; }
  return (a + b) / 2;
}

/* Chart 1: the power to keep going, against speed. From formulas, no drives. */
function powerChart(c, vt, W) {
  const H = WHATIF.chartH, phone = W < WHATIF.phoneW, L = 40, R = 8, T = 24, B = 22, pw = W - L - R, ph = H - T - B;
  const flat = v => { const p = powerParts(c, v); return p.roll + p.air; }, up = v => { const p = powerParts(c, v); return p.roll + p.air + p.hill; };
  const flatTop = crossing(flat, c.Pmax, WHATIF.powerMaxKmh / 3.6);
  const xMax = Math.min(WHATIF.powerMaxKmh, Math.max(WHATIF.powerTopKmh, flatTop ? Math.ceil(flatTop * 3.6 * 1.1 / 10) * 10 : WHATIF.powerMaxKmh)) / 3.6;
  const yMax = Math.max(c.Pmax, flat(xMax)) * WHATIF.powerHeadroom;
  const X = v => L + v / xMax * pw, Y = p => T + ph - Math.min(p, yMax) / yMax * ph;
  const N = 60, vs = Array.from({ length: N + 1 }, (_, i) => i / N * xMax);
  const path = (f, from = () => 0) => 'M' + vs.map(v => X(v).toFixed(1) + ',' + Y(f(v)).toFixed(1)).join('L') + 'L' + [...vs].reverse().map(v => X(v).toFixed(1) + ',' + Y(from(v)).toFixed(1)).join('L') + 'Z';
  const roll = v => powerParts(c, v).roll;
  let g = '';
  // grid: three faint kW lines at round numbers, and km/h ticks every 50
  const step = niceStep(yMax / 1000);
  for (let k = step; k * 1000 <= yMax && k <= step * 3 + 1e-9; k += step) g += line(L, Y(k * 1000), L + pw, Y(k * 1000), 'wi-grid') + txt(L - 4, Y(k * 1000) + 4, fmt(k), 'wi-ax', 'end');
  g += txt(L - 4, 11, 'kW', 'wi-ax', 'end');
  for (let k = 0; k <= xMax * 3.6 + 0.1; k += 50) { const last = k + 50 > xMax * 3.6 + 0.1, t = k + (last ? ' km/h' : ''); g += txt(inside(X(k / 3.6), tw(t, 11), 'middle', 0, W), H - 6, t, 'wi-ax'); }
  g += line(L, T + ph, L + pw, T + ph, 'wi-base');
  // stacked areas: rolling at the bottom, air on top of it
  g += '<path d="' + path(roll) + '" class="wi-roll"/><path d="' + path(flat, roll) + '" class="wi-air"/>';
  // the uphill line (clipped to the chart)
  const upPts = vs.filter(v => up(v) <= yMax);
  g += '<polyline points="' + upPts.map(v => X(v).toFixed(1) + ',' + Y(up(v)).toFixed(1)).join(' ') + '" class="wi-up"/>';
  const vEnd = upPts[upPts.length - 1] ?? 0, upLabel = phone ? 'uphill' : 'uphill (' + fmt(HILL_SLOPE * 100, 1) + ' % slope)';
  const labels = []; // [x, y, text, class, anchor], checked for overlaps below
  labels.push([X(vEnd) - 4, Y(up(vEnd)) + (vEnd < xMax - 1e-6 ? 14 : -5), upLabel, 'wi-lbl', 'end']);
  // direct labels inside the areas near the right end
  const vR = xMax * 0.93, rollPx = T + ph - Y(roll(vR)), airPx = Y(roll(vR)) - Y(flat(vR));
  if (airPx > 14) labels.push([X(vR), (Y(flat(vR)) + Y(roll(vR))) / 2 + 4, 'air', 'wi-lbl', 'end']);
  labels.push([X(vR), rollPx > 14 ? T + ph - 4 : Y(roll(vR)) - 4, 'rolling', 'wi-lbl', 'end']);
  // the car's most power, and where the curves reach it
  const who = c.mot && c.picks?.type === 'hybrid' ? 'engine + motor' : LOSS_NAME[c.picks?.type] ?? 'engine or motor';
  g += line(L, Y(c.Pmax), L + pw, Y(c.Pmax), 'wi-max');
  labels.push([L + 4, Y(c.Pmax) + 15, (phone ? 'most your ' + who + ' gives: ' : 'most your ' + who + ' can give: ') + kwHp(c.Pmax), 'wi-lbl wi-strong', 'start']);
  const upTop = crossing(up, c.Pmax, xMax);
  // the uphill one is labelled above the line and the flat one below it, each ending at its dot, so they never sit on each other
  for (const [v, say, dy] of [[upTop, 'uphill ≈ ', -5], [flatTop, phone ? 'top on the flat ≈ ' : 'top speed on the flat ≈ ', 15]]) {
    if (!v || v > xMax) continue;
    g += '<circle cx="' + X(v).toFixed(1) + '" cy="' + Y(c.Pmax).toFixed(1) + '" r="3" class="wi-dot-muted"/>';
    labels.push([X(v) - 5, Y(c.Pmax) + dy, say + fmt(v * 3.6) + ' km/h', 'wi-lbl', 'end']);
  }
  // the kid's cruise speed: a tick, and the readout under the chart
  const v0 = cruiseOf(vt), p0 = powerParts(c, v0);
  if (v0 <= xMax) g += line(X(v0), T + ph, X(v0), T + ph + 5, 'wi-tick') + line(X(v0), Y(up(v0)), X(v0), T + ph, 'wi-cursor');
  g += placeLabels(labels, L, L + pw, T);
  const kw = w => fmt(w / 1000, w < 1e5 ? 1 : 0) + ' kW';
  const readout = 'At ' + kmh(v0) + ' km/h: air ' + kw(p0.air) + ' + rolling ' + kw(p0.roll) + ' = ' + kw(p0.air + p0.roll) + ' on the flat. Up the hill: ' + fmt((p0.air + p0.roll + p0.hill) / 1000) + ' kW.';
  return '<h4>Power to keep going</h4><p class="wi-sub">kW to hold each speed steady' + (phone ? '' : ', on the flat and up the hill') + '</p>' +
    svg(W, H, g, 'Power to keep going, against speed') + '<p class="wi-read">' + readout + '</p>' +
    '<p class="note">Twice the speed needs 8 times the power for the air, but only twice for the tyres.</p>';
}

/* draws labels, nudging each one down (then up) until it doesn't overlap one already drawn */
function placeLabels(labels, lo, hi, top) {
  const boxes = []; let out = '';
  for (const [x, y0, s, cls, anchor] of labels) {
    const w = tw(s), left = inside(x, w, anchor, lo, hi);
    let y = y0;
    for (const dy of [0, 14, -14, 28, -28, 42]) {
      y = Math.max(top + 10, y0 + dy);
      if (!boxes.some(b => left < b.r + 4 && left + w > b.l - 4 && y > b.y - 13 && y - 13 < b.y)) break;
    }
    boxes.push({ l: left, r: left + w, y });
    out += txt(left, y, s, cls, 'start');
  }
  return out;
}

/* Chart 2 as a line: Wh per km against the swept input. lab: the lab sedan's points (speed sweep only), or null. */
function lineChart(kind, pts, lab, W) {
  const H = WHATIF.chartH, phone = W < WHATIF.phoneW, L = 40, R = phone ? 8 : 64, T = 30, B = 22, pw = W - L - R, ph = H - T - B;
  const xs = pts.map(p => p.x), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const ys = [...pts, ...(lab ?? [])].filter(p => ok(p.out)).map(p => p.out.whkm);
  const yMax = Math.max(...ys, 1) * WHATIF.powerHeadroom;
  const X = x => L + (x - x0) / Math.max(x1 - x0, 1e-9) * pw, Y = y => T + ph - y / yMax * ph;
  let g = '';
  const step = niceStep(yMax);
  for (let k = step; k <= yMax && k <= step * 3; k += step) g += line(L, Y(k), L + pw, Y(k), 'wi-grid') + txt(L - 4, Y(k) + 4, fmt(k), 'wi-ax', 'end');
  g += txt(L - 4, 11, 'Wh/km', 'wi-ax', 'start');
  g += line(L, T + ph, L + pw, T + ph, 'wi-base');
  // x ticks: every point, but thinned so the labels don't touch (the car's own Cd gets its label from the dot)
  const unit = { speed: ' km/h', mass: ' kg', cd: '' }[kind];
  const tick = (x, last) => (kind === 'mass' ? fmt(x) : kind === 'cd' ? x.toFixed(1) : String(x)) + (last ? unit : '');
  const shown = pts.filter(p => !(kind === 'cd' && p.own && !WHATIF.cds.some(cd => Math.abs(cd - p.x) < 1e-6)));
  const end = shown[shown.length - 1], endS = tick(end.x, true), endL = inside(X(end.x), tw(endS, 11), 'middle', 0, W); // the last one, with its unit, always shows
  g += txt(endL, H - 6, endS, 'wi-ax');
  let lastR = -Infinity;
  for (const p of shown.slice(0, -1)) {
    const s = tick(p.x, false), w = tw(s, 11), l = inside(X(p.x), w, 'middle', 0, W);
    if (l < lastR + 6 || l + w > endL - 6) continue;
    g += txt(l, H - 6, s, 'wi-ax'); lastR = l + w;
  }
  // a line through the finished points; a gap (and ✕ with the reason) where a drive didn't finish
  const runs = set => { const segs = [[]]; for (const p of set) { if (ok(p.out)) segs[segs.length - 1].push(p); else if (segs[segs.length - 1].length) segs.push([]); } return segs.filter(s => s.length); };
  const poly = (seg, cls) => seg.length > 1 ? '<polyline points="' + seg.map(p => X(p.x).toFixed(1) + ',' + Y(p.out.whkm).toFixed(1)).join(' ') + '" class="' + cls + '"/>' : '<circle cx="' + X(seg[0].x).toFixed(1) + '" cy="' + Y(seg[0].out.whkm).toFixed(1) + '" r="1.5" class="wi-dot-line"/>';
  const labels = [];
  if (lab) {
    for (const seg of runs(lab)) g += poly(seg, 'wi-lab');
    const end = [...lab].reverse().find(p => ok(p.out));
    if (end) labels.push([X(end.x) + (phone ? -2 : 6), Y(end.out.whkm) + (phone ? -6 : 4), 'lab sedan', 'wi-ax', phone ? 'end' : 'start']);
  }
  for (const seg of runs(pts)) g += poly(seg, 'wi-line');
  let prevBad = null;
  for (const p of pts) {
    if (ok(p.out)) { prevBad = null; continue; }
    g += txt(X(p.x), T + ph - 6, '\u2715', 'wi-x', 'middle');
    if (prevBad !== p.out.kind) labels.push([X(p.x), T + ph - 20, VERDICT[p.out.kind].toLowerCase(), 'wi-xl', 'middle']);
    prevBad = p.out.kind;
  }
  const me = pts.find(p => p.own);
  if (me && ok(me.out)) {
    g += '<circle cx="' + X(me.x).toFixed(1) + '" cy="' + Y(me.out.whkm).toFixed(1) + '" r="3" class="wi-me"/>';
    labels.unshift([X(me.x), Y(me.out.whkm) - 9, 'your car: ' + fmt(me.out.whkm) + ' Wh/km' + (kind === 'cd' ? ' (Cd ' + me.x.toFixed(2) + ')' : ''), 'wi-lbl wi-strong', 'middle']);
  } else if (me) labels.unshift([X(me.x), T + ph - 34, 'your car: ' + VERDICT[me.out.kind].toLowerCase(), 'wi-lbl wi-strong', 'middle']);
  g += placeLabels(labels, L, W - 4, T);
  return svg(W, H, g, 'Energy per km if you change ' + SWEEPS[kind].n.toLowerCase());
}

/* Chart 2 for tyres: two rows of bars, Wh per km on the cruise and seconds on the time trial. The car's own tyre is outlined. */
function tyreBars(pts, cvKmh, W) {
  const phone = W < WHATIF.phoneW, nameW = phone ? 76 : 96, valW = phone ? 92 : 110, bh = 16, gap = 6, head = 22;
  const bw = W - nameW - valW - 8;
  const block = (title, get, unit, d) => {
    const vals = pts.map(get), top = Math.max(...vals.filter(v => v !== null), 1);
    let g = txt(0, 14, title, 'wi-lbl wi-strong');
    pts.forEach((p, i) => {
      const y = head + i * (bh + gap), v = vals[i], bad = v === null ? (get === tCruise ? p.out : p.trial) : null;
      g += txt(nameW - 6, y + bh - 4, p.label, 'wi-ax' + (p.own ? ' wi-strong' : ''), 'end');
      if (bad) { g += txt(nameW + 2, y + bh - 4, '\u2715 ' + VERDICT[bad.kind].toLowerCase(), 'wi-xl', 'start'); return; }
      const w = Math.max(1, v / top * bw);
      g += '<rect x="' + nameW + '" y="' + y + '" width="' + w.toFixed(1) + '" height="' + bh + '" class="wi-bar' + (p.own ? ' wi-own' : '') + '"/>';
      g += txt(nameW + w + 5, y + bh - 4, fmt(v, d) + ' ' + unit + (p.own ? ' (yours)' : ''), 'wi-ax', 'start');
    });
    return svg(W, head + pts.length * (bh + gap), g, title);
  };
  const tCruise = p => ok(p.out) ? p.out.whkm : null, tTrial = p => ok(p.trial) && p.trial.finishT !== null ? p.trial.finishT : null;
  return block('Wh per km, cruise at ' + cvKmh + ' km/h', tCruise, 'Wh/km', 0) + block('Time trial', tTrial, 's', 1);
}

/* Fills the report's .whatif-slot with a closed "What if…?". Nothing is worked out until it opens.
   s: the finished Sim (s.c the car, s.drv the driver, s.vt the target speed). The state is copied now, so later changes don't touch it. */
export function mountWhatIf(s) {
  const slot = document.querySelector('#result .whatif-slot'); if (!slot) return;
  const stc = structuredClone({ ...st, log: [] }), c = s.c, drv = s.drv, vt = s.vt, cv = kmh(cruiseOf(vt));
  slot.innerHTML = '<details class="whatif"><summary>What if\u2026? Try changes without building them</summary>' +
    '<div class="wi-c1"></div><h4>Energy per km if you change\u2026</h4><div class="chips wi-chips" role="group" aria-label="What to change">' +
    Object.entries(SWEEPS).map(([k, S]) => '<button type="button" class="chip" data-k="' + k + '" aria-pressed="false">' + S.n + '</button>').join('') +
    '</div><p class="wi-sub wi-sub2"></p><div class="wi-c2"></div><p class="note wi-take"></p></details>';
  const det = slot.querySelector('details'), c1 = slot.querySelector('.wi-c1'), c2 = slot.querySelector('.wi-c2');
  let kind = 'speed', width = 0;
  const draw = () => {
    const W = Math.floor(c1.getBoundingClientRect().width); if (!W) return; width = W;
    c1.innerHTML = powerChart(c, vt, W);
    const pts = cachedSweep(kind, stc, c, drv, vt);
    const lab = kind === 'speed' ? WHATIF.speeds.map(k => ({ x: k, out: labRun(k / 3.6, drv) })) : null; // labRun caches it per speed and driver
    c2.innerHTML = kind === 'tire' ? tyreBars(pts, cv, W) : lineChart(kind, pts, lab, W);
    slot.querySelector('.wi-sub2').textContent = (kind !== 'speed' ? 'Cruise at ' + cv + ' km/h \u00b7 ' : isFinite(vt) ? '' : 'Your dot is a cruise at ' + cv + ' km/h (this run was a time trial) \u00b7 ') + SWEEPS[kind].sub;
    slot.querySelector('.wi-take').textContent = takeaway(kind, pts, vt) ?? '';
    for (const b of slot.querySelectorAll('.wi-chips .chip')) b.setAttribute('aria-pressed', b.dataset.k === kind);
  };
  slot.querySelector('.wi-chips').addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b) return;
    kind = b.dataset.k; draw();
  });
  det.addEventListener('toggle', () => { if (det.open) draw(); });
  const ro = new ResizeObserver(() => { // draw again at the new width (the charts' text stays 12 px, so it never shrinks on a phone)
    if (!det.isConnected) { ro.disconnect(); return; }
    const W = Math.floor(c1.getBoundingClientRect().width);
    if (det.open && W && (W !== width || !c1.firstChild)) draw();
  });
  ro.observe(det);
}

// B15 compare: pin one build as A and set it beside B (the newest run, or another from the log). Both are measured on the same two hidden tests.
// A build: { label, c (buildSpec), card (reportCard, with tests.cruise and tests.trial), run (the kid's own drive, or null), saved (toSaved), picture { info, color, wheel, wheelC }, n (run number, or null) }.
// Pure part (safe in Node): buildOf, fromRun, compareRows, gradeRows, energyChange, traceGap. DOM part: pinFromRun, pinFromSave, renderCompare, wireCompare.
import { COMPARE, GRADES } from './tuning.js';
import { buildSpec } from './sim.js';
import { reportCard, GRADE_NAMES, LETTERS } from './grades.js';
import { money, VERDICT, energyBars, fitEnergyLabels, SLICES, LOSS_NAME, theCorner } from './report.js';
import { fmt, hi, kwHp } from './dom.js';
import { toSaved, fromSaved } from './builds.js';
import { st } from './state.js';
import { drawCar } from './draw.js';
import { drawTrace } from './trace.js';

const MINUS = '\u2212';
const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const driverOf = s => ({ boldness: s.bold / 100, skill: s.skill / 100 });
const lookOf = s => ({ info: s.info, color: s.color, wheel: s.wheel, wheelC: s.wheelC });

/* ---------- making builds (pure) ---------- */

/* a build from a whole state (a saved car, or a test's car): builds it and runs its two hidden tests (a few ms) */
export function buildOf(s, label) {
  const c = buildSpec(s);
  return { label, c, card: reportCard(c, s.sys, driverOf(s)), run: null, saved: toSaved(s), picture: lookOf(s), n: null };
}

/* what logRun keeps on each run, so any row can be pinned later */
export const keepBuild = (c, s) => ({ c, saved: toSaved(s), picture: lookOf(s) });

/* a build from run o of the log (n: its run number) */
export const fromRun = (o, n, newest = false) => ({ label: 'Run ' + n + (newest ? ' (newest)' : ''), c: o.build.c, card: o.card, run: o, saved: o.build.saved, picture: o.build.picture, n });

/* ---------- the numbers (pure) ---------- */

/* Each row: n (name), get(build) → a number, or text when it didn't finish; show(v) → text; d(a, b) → the change B − A, rounded as shown
   (0 means no change); say(d) → the change as text; better: −1 when lower is better, +1 when higher is better. */
const done = o => o.kind === 'stopped';
const plain = (dec, unit) => ({ show: v => fmt(v, dec) + unit, d: (a, b) => Number((Number(b.toFixed(dec)) - Number(a.toFixed(dec))).toFixed(dec)), say: d => fmt(Math.abs(d), dec) + unit });
const ROWS = [
  { k: 'cost', n: 'Price', get: B => B.c.cost, better: -1, show: money, d: (a, b) => Math.round(b / 100) - Math.round(a / 100), say: d => money(Math.abs(d) * 100) },
  { k: 'm', n: 'Mass', get: B => B.c.m, better: -1, ...plain(0, ' kg') },
  { k: 'P', n: 'Power', get: B => B.c.Pmax, better: 1, show: kwHp, d: (a, b) => Math.round(b / 1000) - Math.round(a / 1000), say: d => fmt(Math.abs(d)) + ' kW' },
  { k: 'Cd', n: 'Drag Cd', get: B => B.c.Cd, better: -1, ...plain(2, '') },
  { k: 't100', n: '0\u2013100 km/h', get: B => isFinite(B.c.t100) ? B.c.t100 : 'never', better: -1, ...plain(1, ' s') },
  { k: 'trial', n: 'Time trial', get: B => { const o = B.card.tests.trial; return done(o) && o.finishT !== null ? o.finishT : VERDICT[o.kind]; }, better: -1, ...plain(1, ' s') },
  { k: 'whkm', n: 'Energy at ' + GRADES.cruiseKmh + ' km/h', get: B => { const o = B.card.tests.cruise; return done(o) ? o.whkm : VERDICT[o.kind]; }, better: -1, ...plain(0, ' Wh/km') },
  { k: 'range', n: 'Range at ' + GRADES.cruiseKmh + ' km/h', get: B => { const o = B.card.tests.cruise; return done(o) ? o.range : VERDICT[o.kind]; }, better: 1, ...plain(0, ' km') },
  { k: 'overall', n: 'Overall grade', get: B => B.card.score ?? LETTERS.indexOf(B.card.overall), better: 1, show: v => LETTERS[v], d: (a, b) => b - a, say: d => Math.abs(d) + (Math.abs(d) > 1 ? ' grades' : ' grade') },
];

/* the key numbers, A against B: [{ k, n, a, b (text), change (text, '' when it rounds to zero), better (true, false, or null), changed }] */
export function compareRows(A, B) {
  return ROWS.map(r => {
    const va = r.get(A), vb = r.get(B), num = typeof va === 'number' && typeof vb === 'number';
    const a = typeof va === 'number' ? r.show(va) : va, b = typeof vb === 'number' ? r.show(vb) : vb;
    const d = num ? r.d(va, vb) : 0;
    const better = d === 0 ? null : d * r.better > 0;
    return { k: r.k, n: r.n, a, b, change: d === 0 ? '' : (r.k === 'overall' ? (d > 0 ? '\u25b2 ' : '\u25bc ') : d < 0 ? MINUS : '+') + r.say(d), better, changed: a !== b };
  });
}

/* the report cards, grade by grade: [{ n, a, b (letters), up (+ went up, − went down, 0 same) }] */
export const gradeRows = (A, B) => Object.entries(GRADE_NAMES).map(([k, n]) => ({ n, a: A.card.g[k].letter, b: B.card.g[k].letter, up: B.card.g[k].score - A.card.g[k].score }));

/* the energy slice that changed most from A to B on test t ('cruise' or 'trial'), or null if none changed by 1 Wh or more */
export function energyChange(A, B, t) {
  const a = A.card.tests[t], b = B.card.tests[t];
  let big = null;
  for (const [n, k] of SLICES) {
    const was = a[k] / 3600, now = b[k] / 3600;
    if (Math.abs(now - was) >= 1 && (!big || Math.abs(now - was) > Math.abs(big.now - big.was))) big = { n: n ?? LOSS_NAME[B.c.picks.type] ?? 'engine or motor', was, now };
  }
  return big;
}

/* the line under the speed traces: how much faster B was, and the corner where it gained (or lost) most */
export function traceGap(A, B, t) {
  const a = A.card.tests[t], b = B.card.tests[t];
  if (!done(a) || !done(b)) return 'A: ' + VERDICT[a.kind].toLowerCase() + '. B: ' + VERDICT[b.kind].toLowerCase() + '.';
  const ta = t === 'trial' ? a.finishT : a.t, tb = t === 'trial' ? b.finishT : b.t, gap = Number((Number(tb.toFixed(1)) - Number(ta.toFixed(1))).toFixed(1)); // as the table rounds them
  if (gap === 0) return 'A and B took the same time.';
  let k = -1;
  b.cornerV.forEach((v, i) => { if (v > 0 && a.cornerV[i] > 0 && (k < 0 || Math.abs(v - a.cornerV[i]) > Math.abs(b.cornerV[k] - a.cornerV[k]))) k = i; });
  const kmh = v => fmt(v * 3.6), corner = k >= 0 && Math.round(b.cornerV[k] * 3.6) !== Math.round(a.cornerV[k] * 3.6) ? theCorner(k) : null;
  const gained = k >= 0 && b.cornerV[k] > a.cornerV[k];
  return 'B was ' + fmt(Math.abs(gap), 1) + ' s ' + (gap < 0 ? 'faster' : 'slower') + '.' +
    (corner ? ' It ' + (gained ? 'gained' : 'lost') + ' most in ' + corner + ' (' + kmh(a.cornerV[k]) + ' \u2192 ' + kmh(b.cornerV[k]) + ' km/h).' : '');
}

/* ---------- the pinned state: lasts for this visit ---------- */
let A = null;        // the pinned build
let bOver = null;    // B, when Swap made it a build that isn't simply a log row
let bIdx = null;     // which log row is B (index into st.log); null: the newest
let test = null;     // 'cruise' or 'trial'; null: the mode of B's own run
export const pinned = () => A;

export function pinFromRun(o, n) { A = fromRun(o, n); syncPins(); refresh(); }
/* slot: a "My cars" slot, { name, build } */
export function pinFromSave(slot) { A = buildOf(fromSaved(slot.build), slot.name); syncPins(); refresh(); }

/* B: an override from Swap, the chosen log row, or the newest run */
function currentB() {
  if (bOver) return bOver;
  const L = st.log; if (!L.length) return null;
  const i = bIdx !== null && bIdx < L.length ? bIdx : L.length - 1;
  return fromRun(L[i], i + 1, i === L.length - 1);
}

/* the Pin buttons (report and run log) say which run is A */
export function syncPins() {
  if (typeof document === 'undefined') return;
  for (const b of document.querySelectorAll('[data-pin]')) {
    const on = !!A && A.n === Number(b.dataset.pin);
    b.setAttribute('aria-pressed', on);
    b.textContent = b.closest('#log') ? (on ? 'A \u2713' : 'Pin') : on ? 'Pinned as A \u2713' : '\ud83d\udccc Pin for compare';
  }
}
export const pinButton = n => '<button class="btn ghost pinrep" data-pin="' + n + '" aria-pressed="false">\ud83d\udccc Pin for compare</button>';
export const pinCell = n => '<td><button class="btn ghost pin" data-pin="' + n + '" aria-pressed="false" aria-label="Pin run ' + n + ' for compare">Pin</button></td>';

/* ---------- the Compare page (DOM) ---------- */
const onPage = () => typeof document !== 'undefined' && document.querySelector('#page-compare')?.hidden === false;
const refresh = () => { if (onPage()) renderCompare(); };
const chip = L => '<b class="chip-grade g' + L + '">' + L + '</b>';
const $ = s => document.querySelector(s);

function picture(cv, P) {
  const W = COMPARE.picW, H = COMPARE.picH, x = hi(cv, W, H), pad = 3, info = P.info;
  if (!info) return;
  const sc = Math.min((W - 2 * pad) / info.L, (H - 2 * pad) / (info.H + 0.25));
  drawCar(x, info, sc, (W - info.L * sc) / 2, H - pad - 0.2 * sc, 0, 1, P);
}

/* has the car changed since run n? The drive mode isn't part of the car. */
const carKey = saved => { const s = { ...saved.st }; delete s.mode; return JSON.stringify(s); };

export function renderCompare() {
  const root = $('#cmp'), cv = $('#ccmp'), gapEl = $('#cmpGap');
  if (!root) return;
  const B = A && currentB();
  cv.hidden = !B; gapEl.textContent = '';
  if (!A) { root.innerHTML = '<p class="note cmpempty">Pin a run to compare it: press \ud83d\udccc Pin for compare on a report or a run-log row.</p>'; return; }
  const L = st.log, newest = L[L.length - 1];
  const opts = L.map((o, i) => [i, 'Run ' + (i + 1) + (i === L.length - 1 ? ' (newest)' : '')]).reverse();
  const sel = bOver ? -1 : bIdx ?? L.length - 1;
  const head = '<div class="bar cmpbar"><label class="lbl" for="cmpB">Compare with</label><select id="cmpB">' +
    (bOver ? '<option value="-1" selected>' + esc(bOver.label) + '</option>' : '') +
    opts.map(([i, t]) => '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>' +
    '<button class="btn ghost" data-cmp="swap"' + (B ? '' : ' disabled') + '>Swap</button><button class="btn ghost" data-cmp="clear">Clear</button></div>';
  const changed = newest && carKey(toSaved(st)) !== carKey(newest.build.saved)
    ? '<p class="note cmpchg">Your car has changed since run ' + L.length + '. Run it to compare the new version.</p>' : '';
  if (!B) { root.innerHTML = head + '<p class="note">A: ' + esc(A.label) + ' is pinned. Run a test drive to get a B to compare with it.</p>'; return; }
  const t = test ?? (B.run?.trial ? 'trial' : 'cruise');
  const same = A === B || (A.n !== null && A.n === B.n);
  const fig = (X, w) => '<figure class="cmppic"><figcaption><b>' + w + ':</b> ' + esc(X.label) + '</figcaption><canvas data-pic="' + w + '" aria-label="Car ' + w + '"></canvas>' +
    '<button class="btn ghost" data-cmp="load' + w + '">Load this car</button></figure>';
  const rows = compareRows(A, B);
  const cls = r => r.better === null ? '' : r.better ? 'up' : 'down';
  const table = '<table class="cmptab"><thead><tr><th></th><th>A</th><th>B</th><th class="cx">Change</th></tr></thead><tbody>' +
    rows.map(r => '<tr class="' + (r.changed ? 'chg' : 'same') + '"><th scope="row">' + r.n + '</th><td>' + r.a + '</td><td>' + r.b +
      (r.change ? '<small class="dx ' + cls(r) + '">' + r.change + '</small>' : '') + '</td><td class="cx' + (r.change ? ' ' + cls(r) : '') + '">' + r.change + '</td></tr>').join('') + '</tbody></table>';
  const cards = '<div class="cmpcards"><span class="cmph">A</span><span class="cmph">B</span><span></span>' +
    gradeRows(A, B).map(g => chip(g.a) + chip(g.b) + '<span>' + g.n + (g.up > 0 ? ' <i class="up" aria-label="went up">\u25b2</i>' : g.up < 0 ? ' <i class="down" aria-label="went down">\u25bc</i>' : '') + '</span>').join('') + '</div>';
  const loss = X => LOSS_NAME[X.c.picks.type];
  const ch = energyChange(A, B, t);
  const seg = '<div class="seg cmpseg" role="group" aria-label="Which test">' + [['cruise', 'Cruise ' + GRADES.cruiseKmh + ' km/h'], ['trial', 'Time trial']]
    .map(([k, n]) => '<button class="opt" data-test="' + k + '" aria-pressed="' + (k === t) + '"><b>' + n + '</b></button>').join('') + '</div>';
  root.innerHTML = head +
    '<p class="note">Both cars on the same two drives: a ' + GRADES.cruiseKmh + ' km/h cruise and the time trial.</p>' + changed +
    (same ? '<p class="note">A and B are the same run. Change something and run it again.</p>' : '') +
    '<div class="cmppics">' + fig(A, 'A') + fig(B, 'B') + '</div>' +
    '<h3>Key numbers</h3>' + table +
    '<h3>Report cards</h3>' + cards +
    '<h3>Where the energy went</h3>' + seg +
    energyBars([[A.card.tests[t], 'A: ' + esc(A.label), loss(A)], [B.card.tests[t], 'B: ' + esc(B.label), loss(B)]]) +
    (ch ? '<p class="note">The biggest change: ' + ch.n + ' went from ' + fmt(ch.was) + ' to ' + fmt(ch.now) + ' Wh.</p>' : '') +
    '<h3>Speed</h3>';
  picture(root.querySelector('[data-pic="A"]'), A.picture);
  picture(root.querySelector('[data-pic="B"]'), B.picture);
  fitEnergyLabels(root);
  const oa = A.card.tests[t], ob = B.card.tests[t];
  drawTrace(hi(cv, 760, 150), { trace: ob.trace, done: true, x: ob.dist, trial: ob.trial }, { trace: oa.trace, label: 'A' }, null);
  gapEl.textContent = traceGap(A, B, t);
  root.dataset.b = B.label; // for a quick look in the browser
  syncPins();
}


async function load(X) {
  if (!confirm('Load "' + X.label + '"? Your current car will be replaced. Save it first if you want to keep it.')) return;
  const { applyBuild, saveNow } = await import('./saves.js'); // saves.js needs the page, so it's loaded only here
  applyBuild(X.saved); saveNow(); renderCompare();
}

export function wireCompare() {
  document.addEventListener('click', e => {
    const p = e.target.closest('[data-pin]');
    if (p) { const n = Number(p.dataset.pin), o = st.log[n - 1]; if (o) pinFromRun(o, n); return; }
    const b = e.target.closest('#cmp [data-cmp], #cmp [data-test]'); if (!b) return;
    const B = currentB();
    if (b.dataset.test) test = b.dataset.test;
    else if (b.dataset.cmp === 'clear') { A = null; bOver = null; bIdx = null; test = null; syncPins(); }
    else if (b.dataset.cmp === 'swap' && B) { const old = A; A = B; bOver = old; }
    else if (b.dataset.cmp === 'loadA') return load(A);
    else if (b.dataset.cmp === 'loadB' && B) return load(B);
    renderCompare();
  });
  document.addEventListener('change', e => {
    if (e.target.id !== 'cmpB') return;
    const i = Number(e.target.value); if (i < 0) return;
    bOver = null; bIdx = i === st.log.length - 1 ? null : i; renderCompare();
  });
  let w = -1; // redraw when the page changes width (the trace's labels grow on a phone) or the theme flips
  new ResizeObserver(([e]) => { if (e.contentRect.width !== w) { w = e.contentRect.width; if (onPage()) renderCompare(); } }).observe($('#page-compare'));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (onPage()) renderCompare(); });
}

// The parts pages as data: PAGES (the nav, in order), GROUPS (every option group, from src/groups/), getPath/setPath, groupDeltas and groupHtml. Pure: no DOM, so node can test it.
import { buildSpec } from './sim.js';
import { G } from './tuning.js';
import { fmt } from './dom.js';
import { money } from './report.js';
import { GROUPS } from './groups/index.js';

export { GROUPS };

/* The pages, in nav order. step: which half of the strip ('build' or 'test'). view: the canvas the page draws.
   teach: one or two sentences shown at the top. link: [page id, words] for a link under the teach line.
   A page with no option groups and no view is hidden from the nav. */
/* B18: the build order follows what each page reads. What makes it go (Power) and what holds it up (Chassis, Wheels,
   Brakes, Suspension) come first; the body is drawn around them, then the skin and the wing. No page's groups read a later page
   (test/pages.test.js checks it). The one exception: a "Start from" body sets the wheelbase (the truck brings a long one). */
export const PAGES = [
  { id: 'power', n: 'Power', step: 'build', teach: 'Start with what makes it go. Engines lose most of their fuel\u2019s energy as heat; motors waste little, but batteries are heavy.' },
  { id: 'chassis', n: 'Chassis', step: 'build', teach: 'The chassis is the skeleton: how far apart the wheels are and where the heavy engine sits. Where the weight sits changes how the car turns.' },
  { id: 'wheels', n: 'Wheels & tyres', step: 'build', teach: 'The tyres are the only part touching the road. Grippy tyres corner and stop better, but they take more energy to roll.' },
  { id: 'brakes', n: 'Brakes', step: 'build', teach: 'Brakes turn speed into heat. Bigger brakes can soak up more heat before they get too hot and fade.' },
  { id: 'suspension', n: 'Suspension', step: 'build', teach: 'Springs and dampers hold the body steady. Stiff ones keep the car flat in corners so the tyres grip, but every bump comes through the seat.' },
  { id: 'body', n: 'Body', step: 'build', view: 'sketch', teach: 'Now draw the body around the parts you picked: the dashed shapes are the driver, the engine or battery, and the wheels.' },
  { id: 'materials', n: 'Materials', step: 'build', teach: 'Every kilogram has to be pushed up hills and slowed for corners. Lighter materials save energy, but they cost more to make.' },
  { id: 'aero', n: 'Aero', step: 'build', teach: 'Wings push the car down onto the road for grip in fast corners. The price is more drag on the straights.', link: ['tunnel', 'See it in the wind tunnel \u2192'] },
  { id: 'driver', n: 'Driver', step: 'build', teach: 'The same car can be quick or slow depending on who drives it. A bold driver uses more of the grip, and a skilled one judges it right.' },
  { id: 'tunnel', n: 'Wind tunnel', step: 'test', view: 'tunnel' },
  { id: 'drive', n: 'Test drive', step: 'test', view: 'drive', teach: 'Ten corners, a hill and a wall at the end. Then see where every bit of energy went.' },
  { id: 'compare', n: 'Compare', step: 'test', view: 'compare', teach: 'Put two cars side by side and see what your change really did.' }, // B15 compare
];

export const pageGroups = (id, groups = GROUPS) => groups.filter(g => g.page === id);
/* hidden: no option groups and no view (Aero, until a brief adds a group) */
export const pageShown = (p, groups = GROUPS) => !!p.view || groups.some(g => g.page === p.id);

/* read and write a state path; dots allowed ('power.cyl'). setPath copies each object on the way down,
   so a copy of st made with {...st} never changes the real one. */
export const getPath = (o, key) => key.split('.').reduce((x, k) => x == null ? undefined : x[k], o);
export function setPath(o, key, v) {
  const ks = key.split('.'), last = ks.pop();
  let x = o;
  for (const k of ks) { x[k] = { ...(x[k] || {}) }; x = x[k]; }
  x[last] = v;
}

/* what picking entry k of group g does to state st (the default when the group has no pick of its own) */
export function pickEntry(g, st, k) {
  if (g.pick) return g.pick(st, k);
  const cur = current(g, st);
  if (g.multi) { const a = Array.isArray(cur) ? cur : []; setPath(st, g.key, a.includes(k) ? a.filter(x => x !== k) : [...a, k]); }
  else setPath(st, g.key, typeof cur === 'number' ? Number(k) : k);
}

/* the group's current value. value(st): for a group whose state isn't simply at key, or can be null for 'the default'
   (B13a's engine position; B01's power parts read the quick pick's bundle while st.power is null) */
export const current = (g, st) => g.value ? g.value(st) : getPath(st, g.key);
export const isOn = (g, st, k) => { const cur = current(g, st); return g.multi ? Array.isArray(cur) && cur.includes(k) : String(cur) === String(k); };
const entries = (g, st) => Object.entries(g.table).filter(([, v]) => !g.only || g.only(v, st));

/* How each delta field reads. Under 500 px wide only the first two fields show. */
const MINUS = '\u2212', sign = d => d < 0 ? MINUS : '+';
export const DELTA = {
  m: (a, b) => { const d = Math.round(b.m) - Math.round(a.m); return d ? sign(d) + fmt(Math.abs(d)) + ' kg' : ''; },
  cost: (a, b) => { const d = Math.round(b.cost / 100) - Math.round(a.cost / 100); return d ? sign(d) + money(Math.abs(d) * 100) : ''; },
  t100: (a, b) => {
    if (!isFinite(b.t100)) return isFinite(a.t100) ? '0\u2013100 never' : '';
    if (!isFinite(a.t100)) return '0\u2013100 ' + b.t100.toFixed(1) + ' s';
    const d = Math.round(b.t100 * 10) - Math.round(a.t100 * 10); return d ? '0\u2013100 ' + sign(d) + (Math.abs(d) / 10).toFixed(1) + ' s' : '';
  },
  aLat: (a, b) => { const d = Math.round(b.aLat / G * 100) - Math.round(a.aLat / G * 100); return d ? 'grip ' + sign(d) + (Math.abs(d) / 100).toFixed(2) + ' g' : ''; },
  aTip: (a, b) => { const d = Math.round(b.aTip / G * 100) - Math.round(a.aTip / G * 100); return d ? 'tips at ' + sign(d) + (Math.abs(d) / 100).toFixed(2) + ' g' : ''; },
  Cd: (a, b) => { const d = Math.round(b.Cd * 100) - Math.round(a.Cd * 100); return d ? 'Cd ' + sign(d) + (Math.abs(d) / 100).toFixed(2) : ''; },
};

/* a copy of st to try a pick on: every picked object (st.power, st.suspC, lists) is copied too, so a pick that
   changes one in place can't touch the real car. The outline (pts, info) and the run log are shared, read-only. */
const SHARED = new Set(['pts', 'info', 'log']);
const scratch = st => Object.fromEntries(Object.entries(st).map(([k, v]) => [k, v && typeof v === 'object' && !SHARED.has(k) ? structuredClone(v) : v]));

/* the delta label for each entry of a table group: { key: html } (empty when nothing changes).
   c: the car as it is now (buildSpec(st)). build: swap in a cheaper builder in tests if needed. */
export function groupDeltas(g, st, c, build = buildSpec) {
  if (!g.table || (g.show && !g.show(st))) return {}; // a hidden group needs no labels (and its parts may not exist)
  const fields = g.delta || ['m', 'cost'], out = {};
  for (const [k] of entries(g, st)) {
    if (!g.multi && isOn(g, st, k)) { out[k] = ''; continue; }
    const s = scratch(st); pickEntry(g, s, k);
    const d = build(s);
    // each part carries its own " · ", so hiding the extra fields on a phone leaves no stray dot
    out[k] = fields.map((f, i) => [i, DELTA[f] ? DELTA[f](c, d) : '']).filter(([, t]) => t)
      .map(([i, t], j) => '<i' + (i > 1 ? ' class="dx"' : '') + '>' + (j ? ' \u00b7 ' : '') + t + '</i>').join('');
  }
  return out;
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* One group as an HTML string. deltas: from groupDeltas (optional). Returns '' when show(st) says hide.
   Looks: cards (the default: name, hint and delta), 'seg' (a row of small buttons, the picked one's hint below),
   'chips' (wrapping pills, the picked one's hint below; a greyed chip says why).
   custom(st): true puts a "Custom" tag on the picked card (its Customise parts differ from the quick pick; clicking it again resets).
   note(c, st): a hint line under the group. */
export function groupHtml(g, st, c, deltas = {}) {
  if (g.show && !g.show(st)) return '';
  let h = '<div class="grp" data-key="' + esc(g.key) + '"><h3>' + g.n + '</h3>';
  if (g.slider) {
    const { min, max, step } = g.slider, v = current(g, st);
    const label = typeof g.label === 'function' ? g.label(c, st) : g.label;
    h += (label || g.out ? '<div class="row"><span>' + (label || '') + '</span><output>' + (g.out ? g.out(c, st) : v) + '</output></div>' : '') +
      '<input class="rng" type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + v + '" aria-label="' + esc(label || g.n) + '">';
  } else {
    const look = g.look === 'seg' || g.look === 'chips' ? g.look : 'opts', small = look !== 'opts', list = entries(g, st);
    const tag = g.custom && g.custom(st);
    h += '<div class="' + look + '">' + list.map(([k, v]) => {
      const why = g.off ? g.off(v, st) : null, hint = why || v.hint, on = isOn(g, st, k);
      const dl = why ? (small ? why : '') : deltas[k]; // a greyed button shows why (on a card, in its hint line), not a delta
      return '<button class="opt" data-k="' + esc(k) + '" aria-pressed="' + on + '"' + (why ? ' disabled' : '') + (small && hint ? ' title="' + esc(hint) + '"' : '') + '><b>' + (v.n || v.name) +
        (on && tag ? ' <em class="tag">Custom</em>' : '') + '</b>' +
        (!small && hint ? '<span>' + hint + '</span>' : '') + (dl ? '<small class="dl">' + dl + '</small>' : '') + '</button>';
    }).join('') + '</div>';
    if (small) { const sel = list.find(([k]) => isOn(g, st, k)); if (sel && sel[1].hint) h += '<p class="hint">' + sel[1].hint + '</p>'; }
    if (g.out) h += '<p class="gout"><output>' + g.out(c, st) + '</output></p>'; // a readout under the buttons (aero's downforce line)
  }
  if (g.note) h += '<p class="hint">' + g.note(c, st) + '</p>';
  return h + '</div>';
}

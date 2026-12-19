// The parts pages as data (src/pages.js and src/groups/): short tests of each rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, GROUPS, groupHtml, groupDeltas, getPath, setPath, pageShown, pickEntry } from '../src/pages.js';
import { SYS, POWER_PRESETS, FUEL, LAYOUT, ASPIRATION, TUNE, GEARBOX, MOTOR, BATTERY, FC_STACK, H2_TANK } from '../src/tuning.js';
import { SIZES } from '../src/groups/power.js';
import { buildSpec } from '../src/sim.js';
import { analyze, presetPx, hardOf } from '../src/body.js';
import { st as defaults } from '../src/state.js';

const car = () => ({ ...defaults, info: analyze(presetPx('sedan')) });

test('every group sits on a real page, and every page but the wind tunnel has a teach line', () => {
  const ids = PAGES.map(p => p.id);
  for (const g of GROUPS) assert.ok(ids.includes(g.page), g.key + ' is on page ' + g.page);
  for (const p of PAGES) if (p.id !== 'tunnel') assert.ok(p.teach, p.id + ' has a teach line');
});

test('every entry of every table group has a name', () => {
  for (const g of GROUPS) if (g.table) for (const [k, v] of Object.entries(g.table)) assert.ok(v.n || v.name, g.key + '.' + k);
});

test('the power system group draws 4 buttons with only electric pressed', () => {
  const s = car(), g = GROUPS.find(x => x.key === 'sys');
  assert.equal(g.table, SYS);
  const h = groupHtml(g, s, buildSpec(s));
  assert.equal(h.match(/<button/g).length, 4);
  assert.deepEqual([...h.matchAll(/data-k="(\w+)" aria-pressed="true"/g)].map(m => m[1]), ['ev']);
});

test('the frame group leaves out fibreglass', () => {
  const s = car(), h = groupHtml(GROUPS.find(x => x.key === 'frame'), s, buildSpec(s));
  assert.ok(!h.includes('data-k="glass"'));
  assert.ok(h.includes('data-k="carbon"'));
});

test('setPath and getPath round-trip a dotted key, without touching the original', () => {
  const a = { power: { cyl: 4 } }, b = { ...a };
  setPath(b, 'power.cyl', 8);
  assert.equal(getPath(b, 'power.cyl'), 8);
  assert.equal(getPath(a, 'power.cyl'), 4);
});

test('every option the old parts bin offered is some group\u2019s key', () => {
  const keys = GROUPS.map(g => g.key);
  for (const k of ['sys', 'size', 'frame', 'panels', 'wheel', 'tire', 'brake', 'susp', 'vc', 'bold', 'skill']) assert.ok(keys.includes(k), k);
});

test('a page with no groups and no view is hidden', () => {
  assert.equal(pageShown({ id: 'nothing' }, []), false);
  assert.equal(pageShown({ id: 'tunnel', view: 'tunnel' }, []), true);
});

test('carbon panels show a lighter, dearer delta label; the picked one shows none', () => {
  const s = car(), d = groupDeltas(GROUPS.find(x => x.key === 'panels'), s, buildSpec(s));
  assert.equal(d.steel, '');
  assert.match(d.carbon, /\u2212\d+ kg.*\+\$[\d,]+/);
});

test('working out delta labels never changes the real car, even for a pick that edits in place', () => {
  const s = { ...car(), suspC: { type: 'coil' } }, g = { page: 'suspension', n: 'Type', key: 'suspC.type', table: { coil: { n: 'Coil' }, air: { n: 'Air' } }, pick: (x, k) => { x.suspC.type = k; } };
  groupDeltas(g, s, buildSpec(s), () => buildSpec(car()));
  assert.equal(s.suspC.type, 'coil');
});

/* ---------- B02b: B01's power Customise as groups ---------- */
const powerG = key => GROUPS.find(g => g.page === 'power' && g.key === key);
const shownKeys = s => GROUPS.filter(g => g.page === 'power' && g.depth === 'custom' && (!g.show || g.show(s))).map(g => g.key);

test('every B01 sub-part table is the table of some Power group, and each shows 0\u2013100 in its deltas', () => {
  for (const t of [POWER_PRESETS, FUEL, SIZES, LAYOUT, ASPIRATION, TUNE, GEARBOX, MOTOR, BATTERY, FC_STACK, H2_TANK]) {
    const g = GROUPS.find(x => x.page === 'power' && x.table === t);
    assert.ok(g, Object.keys(t).join(','));
    assert.ok(g.delta.includes('t100'), g.key);
  }
  assert.ok(powerG('power.motorKW').slider && powerG('power.battKWh').slider);
});

test('a gasoline car shows no motor or battery group; an electric one shows no engine group', () => {
  const gas = shownKeys({ ...car(), sys: 'gas' }), ev = shownKeys({ ...car(), sys: 'ev' });
  for (const k of ['power.motor', 'power.battery', 'power.motorKW', 'power.battKWh']) assert.ok(!gas.includes(k), k);
  assert.ok(gas.includes('power.layout'));
  for (const k of ['power.fuel', 'power.L', 'power.layout', 'power.asp', 'power.tune', 'power.gearbox']) assert.ok(!ev.includes(k), k);
  assert.ok(ev.includes('power.motor'));
});

test('at 1.0 L the cylinders group greys out V12 and says why', () => {
  const s = { ...car(), sys: 'gas' };
  pickEntry(powerG('power.L'), s, '1.0');
  const h = groupHtml(powerG('power.layout'), s, buildSpec(s));
  assert.match(h, /data-k="v12" aria-pressed="false" disabled title="1\.0 L is too small for 12 cylinders"/);
  assert.match(h, /data-k="i3" aria-pressed="(true|false)" title/);
});

test('picking the Big V8 preset and then a small turbo clears the preset chip', () => {
  const s = { ...car(), sys: 'gas' }, pre = powerG('power.preset');
  pickEntry(pre, s, 'v8');
  assert.match(groupHtml(pre, s, buildSpec(s)), /data-k="v8" aria-pressed="true"/);
  pickEntry(powerG('power.asp'), s, 'turboS');
  assert.ok(!groupHtml(pre, s, buildSpec(s)).includes('aria-pressed="true"'));
  assert.equal(s.power.asp, 'turboS');
});

test('a hybrid preset tags the Hybrid card "Custom"; clicking Hybrid again resets it', () => {
  const s = { ...car(), chassis: { mount: 'rear' } }, sys = powerG('sys');
  pickEntry(powerG('power.preset'), s, 'f1_2026');
  assert.equal(s.sys, 'hyb');
  assert.equal(s.chassis.mount, null); // the preset's own engine position applies
  assert.match(groupHtml(sys, s, buildSpec(s)), /data-k="hyb" aria-pressed="true"><b>Hybrid <em class="tag">Custom<\/em>/);
  pickEntry(sys, s, 'hyb');
  assert.equal(s.power, null);
  assert.ok(!groupHtml(sys, s, buildSpec(s)).includes('Custom'));
});

test('an electric car can draw every Power group without reading engine parts it doesn\u2019t have', () => {
  const s = car(), c = buildSpec(s);
  for (const g of GROUPS.filter(x => x.page === 'power')) groupHtml(g, s, c, groupDeltas(g, s, c));
});

/* ---------- B18: the page order follows what each page reads ---------- */
// which page owns each st field (its picks are made there)
const OWNER = { sys: 'power', power: 'power', size: 'power', chassis: 'chassis', wheel: 'wheels', wheelC: 'wheels', tire: 'wheels',
  brake: 'brakes', brakeX: 'brakes', susp: 'suspension', suspC: 'suspension', pts: 'body', info: 'body', stroke: 'body', comfort: 'body', color: 'body',
  frame: 'materials', panels: 'materials', cage: 'materials', wing: 'aero', aero: 'aero', vc: 'driver', bold: 'driver', skill: 'driver', esc: 'driver' };
// what each page reads, from the code: its groups' show, only, off, note, value and label, and (Body) the drawing's hard points.
// Materials and Aero also read the drawn body (the panels' mass, the drag), through buildSpec.
const READS = { power: ['sys', 'power', 'size'], chassis: ['chassis', 'sys', 'power'], wheels: ['wheel', 'wheelC', 'tire'], brakes: ['brake', 'brakeX', 'wheel', 'wheelC'],
  suspension: ['susp', 'suspC'], body: ['comfort', 'chassis', 'sys', 'power', 'size', 'wheel', 'wheelC'], materials: ['frame', 'panels', 'cage', 'info'],
  aero: ['wing', 'aero', 'info'], driver: ['vc', 'bold', 'skill', 'esc'] };

test('B18: no page reads a pick made on a later page', () => {
  const order = PAGES.map(p => p.id);
  for (const [page, fields] of Object.entries(READS))
    for (const f of fields) assert.ok(order.indexOf(OWNER[f]) <= order.indexOf(page), page + ' reads ' + f + ', which is picked later on ' + OWNER[f]);
});

test('B18: the READS table matches what the groups and the drawing really read', () => {
  const fns = ['show', 'only', 'off', 'note', 'value', 'label'];
  for (const sys of ['ev', 'gas', 'hyb', 'h2']) { // each power system shows different groups
    const seen = new Set(), base = { ...car(), sys }, c = buildSpec(base);
    // a copy made with {...st} reads every field, which isn't a real read: copying asks for each field's descriptor first, so skip those
    let copying = null;
    const spy = new Proxy(base, { getOwnPropertyDescriptor: (o, k) => { copying = k; return Reflect.getOwnPropertyDescriptor(o, k); },
      get: (o, k) => { if (copying === k) copying = null; else seen.add(k); return o[k]; } });
    for (const g of GROUPS) {
      if (g.show && !g.show(base)) continue; // a hidden group isn't drawn
      seen.clear();
      for (const f of fns) if (typeof g[f] === 'function') {
        if (f === 'only' || f === 'off') for (const e of Object.values(g.table || {})) g[f](e, spy);
        else if (f === 'note' || f === 'label') g[f](c, spy); else g[f](spy);
      }
      seen.add(g.key.split('.')[0]);
      for (const k of seen) if (OWNER[k]) assert.ok(READS[g.page].includes(k), g.page + ' (' + g.key + ') reads ' + k);
    }
    seen.clear(); hardOf(spy);
    for (const k of seen) if (OWNER[k]) assert.ok(READS.body.includes(k), 'the drawing reads ' + k);
  }
});

test('B18: the app opens on Power, and Chassis holds the wheelbase, track and engine position', () => {
  assert.equal(PAGES[0].id, 'power');
  assert.equal(defaults.page, 'power');
  assert.deepEqual(GROUPS.filter(g => g.page === 'chassis').map(g => g.key), ['chassis.wb', 'chassis.track', 'chassis.mount', 'chassis.drive']); // B21 adds which wheels push
});

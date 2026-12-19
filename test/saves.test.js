// B16 saves: saved builds load back the same car, old or broken saves load safely, and the lab sedan is DEFAULTS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { st, DEFAULTS } from '../src/state.js';
import { buildSpec, Sim } from '../src/sim.js';
import { presetPx, snap, hardOf, analyze, smoothStroke, sitOnFloor } from '../src/body.js';
import { toSaved, fromSaved, readBuild, stateFor, bodyOf, roundPx, normStore, saveSlot, renameSlot, deleteSlot, defaultName, firstEmpty } from '../src/builds.js';
import { loadJSON, saveJSON } from '../src/store.js';
import { labSpec } from '../src/report.js';
import { GROUPS } from '../src/pages.js';
import { SAVES } from '../src/tuning.js';

const roundTrip = s => fromSaved(JSON.parse(JSON.stringify(toSaved(s))));

test('DEFAULTS has every key st has, and the body starts as the sedan', () => {
  for (const k of Object.keys(st)) assert.ok(Object.hasOwn(DEFAULTS, k), k);
  assert.equal(DEFAULTS.preset, 'sedan');
});

test('a saved car loads back with the same mass, price and Cd', () => {
  const car = stateFor({ preset: 'tear', sys: 'gas', tire: 'grip', susp: 'race', bold: 100, color: '#c8440f' });
  const a = buildSpec(car), b = buildSpec(roundTrip(car));
  assert.equal(b.m, a.m); assert.equal(b.cost, a.cost); assert.equal(b.Cd, a.Cd);
  assert.equal(roundTrip(car).bold, 100); assert.equal(roundTrip(car).color, '#c8440f');
});

test('stateFor({}) is the app\'s starting car, and its time trial is about 115 s', () => {
  const s = stateFor({}), hard = hardOf(DEFAULTS), px = snap(presetPx('sedan'), hard).px; // what main.js does at start-up
  const app = buildSpec({ ...DEFAULTS, pts: px, info: analyze(px, hard.axlesPx) }), c = buildSpec(s);
  assert.equal(c.m, app.m); assert.equal(c.cost, app.cost);
  const sim = new Sim(c, Infinity, null, { boldness: s.bold / 100, skill: s.skill / 100 });
  while (!sim.done) sim.step(0.02);
  assert.ok(Math.abs(sim.out.finishT - 115) < 3, sim.out.finishT + ' s');
});

test('a drawn body comes back with the same length, height and area', () => {
  const blob = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 2 * Math.PI; return [380 + 230 * Math.cos(a), 200 - 75 * Math.sin(a)]; });
  const car = stateFor({ preset: null, stroke: roundPx(sitOnFloor(smoothStroke(blob))) });
  assert.equal(car.preset, null);
  const a = bodyOf(car).info, b = bodyOf(roundTrip(car)).info;
  for (const f of ['L', 'H', 'area']) assert.equal(b[f], a[f], f);
});

test('an older save missing fields gets the defaults, and unknown keys are dropped', () => {
  const old = toSaved(stateFor({ sys: 'gas' }));
  delete old.st.wing; delete old.st.brakeX; delete old.st.chassis.track; old.st.foo = 1;
  const s = fromSaved(old);
  assert.equal(s.wing, DEFAULTS.wing); assert.deepEqual(s.brakeX, DEFAULTS.brakeX); assert.equal(s.chassis.track, DEFAULTS.chassis.track);
  assert.equal(s.sys, 'gas'); assert.ok(!('foo' in s));
});

test('bad values go back to the default or into the slider\'s range', () => {
  const s = fromSaved({ v: 1, st: { tire: 'banana', bold: 500 } });
  assert.equal(s.tire, 'std');
  assert.equal(s.bold, GROUPS.find(g => g.key === 'bold').slider.max);
});

test('broken saves don\'t throw and give the default car', () => {
  const def = buildSpec(stateFor({}));
  for (const x of ['nonsense', null, { v: 1, st: { sys: 42 } }]) {
    const c = buildSpec(fromSaved(x));
    assert.equal(c.m, def.m); assert.equal(c.cost, def.cost);
  }
  assert.equal(readBuild('nonsense').ok, false);
});

test('the lab sedan is DEFAULTS, not the car in st', () => {
  const keep = st.sys; st.sys = 'gas';
  try { assert.equal(labSpec().cost, buildSpec(stateFor({})).cost); } finally { st.sys = keep; }
});

test('with no localStorage (Node) loading gives the fallback and saving gives false', () => {
  assert.deepEqual(loadJSON('carlab.builds.v1', { x: 1 }), { x: 1 });
  assert.equal(saveJSON('carlab.builds.v1', { x: 1 }), false);
});

test('slots: save, a new name for a taken one, rename and delete', () => {
  let s = normStore(null);
  assert.equal(s.slots.length, SAVES.slots);
  const car = stateFor({ preset: 'tear', sys: 'gas' });
  s = saveSlot(s, 0, toSaved(car), defaultName(car, s), '2026-12-19');
  assert.equal(s.slots[0].name, 'Teardrop \u00b7 Gasoline engine');
  assert.equal(defaultName(car, s), 'Teardrop \u00b7 Gasoline engine 2');
  assert.equal(firstEmpty(s), 1);
  s = renameSlot(s, 0, '  Red rocket  ');
  assert.equal(normStore(JSON.parse(JSON.stringify(s))).slots[0].name, 'Red rocket');
  s = deleteSlot(s, 0);
  assert.equal(s.slots[0], null);
});

test('Start over: loading DEFAULTS over a changed car gives the default car again', () => {
  const s = fromSaved(toSaved(DEFAULTS)), def = buildSpec(stateFor({}));
  const after = buildSpec(fromSaved({ v: 1, st: { ...toSaved(stateFor({ preset: null, stroke: roundPx(presetPx('brick')), sys: 'gas' })).st, ...toSaved(DEFAULTS).st } }));
  for (const c of [buildSpec(s), after]) { assert.equal(c.m, def.m); assert.equal(c.cost, def.cost); assert.equal(c.Cd, def.Cd); }
});

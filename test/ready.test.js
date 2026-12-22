// Ready-made cars (READY in tuning.js): each lands close to the real car, drives home safely, and wins nothing until a part is changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { READY, UNITS } from '../src/tuning.js';
import { stateFor, readyKey, toSaved, fromSaved } from '../src/builds.js';
import { buildSpec, Sim } from '../src/sim.js';
import { setPart } from '../src/groups/power.js';
import { DT } from './helpers.js';

for (const [k, r] of Object.entries(READY)) test(`ready-made: the ${r.n} matches the real one and gets home`, () => {
  const s = stateFor(r.car), c = buildSpec(s);
  for (const [f, v] of Object.entries(r.car)) assert.deepEqual(s[f], v, f); // no pick was dropped as unknown
  const near = (a, b, tol, what) => assert.ok(Math.abs(a / b - 1) <= tol, `${what}: ${a} against ${b}`);
  near(c.Pmax / 1000 * UNITS.hpPerKW, r.is.hp, 0.01, 'hp'); near(c.m, r.is.kg, 0.02, 'kg'); near(c.t100, r.is.t100, 0.05, '0-100'); near(c.cost, r.is.cost, 0.02, '$'); near(c.Cd, r.is.Cd, 0.03, 'Cd');
  const d = new Sim(c, Infinity, null, { boldness: 0.85, skill: 0.8 }); while (!d.done) d.step(DT);
  assert.equal(d.out.kind, 'stopped');
});

test('a ready-made car is spotted after saving, with any paint or driver, until a part changes', () => {
  const s = stateFor({ ...READY.m3.car, color: '#c8440f', bold: 60 });
  assert.equal(readyKey(fromSaved(toSaved(s))), 'm3');
  s.tire = 'slick'; assert.equal(readyKey(s), null); assert.equal(readyKey(stateFor({})), null);
});

test('a new gearbox keeps the real engine; a new tune goes back to the sums; a new shape loses the real body numbers', () => {
  const s = stateFor(READY.m3.car), Cd = buildSpec(s).Cd;
  setPart(s, 'gearbox', 'dct7'); assert.equal(buildSpec(s).Pmax, 353000);
  setPart(s, 'tune', 'road'); assert.equal(s.power.rated, undefined); assert.ok(buildSpec(s).Pmax < 353000);
  s.preset = null; assert.notEqual(buildSpec(s).Cd, Cd);
});

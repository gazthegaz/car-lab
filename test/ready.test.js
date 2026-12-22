// Ready-made cars (READY in tuning.js): the BMW M3 lands close to the real one, and a real engine's numbers go when you change the engine.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { READY } from '../src/tuning.js';
import { stateFor } from '../src/builds.js';
import { buildSpec, Sim } from '../src/sim.js';
import { setPart } from '../src/groups/power.js';
import { DT } from './helpers.js';

const m3 = () => stateFor(READY.m3.car), near = (a, b, tol, what) => assert.ok(Math.abs(a / b - 1) <= tol, `${what}: ${a} against ${b}`);

test('the ready-made M3 loads with every pick kept, and is close to the real car', () => {
  const s = m3(), c = buildSpec(s);
  for (const [k, v] of Object.entries(READY.m3.car)) assert.deepEqual(s[k], v, k);
  near(c.Pmax / 1000, 353, 0.01, 'kW'); near(c.torque, 550, 0.01, 'N·m'); near(c.m, 1780, 0.08, 'kg with a driver'); near(c.t100, 4.2, 0.08, '0-100 s'); near(c.cost, 90000, 0.12, '$');
  assert.ok(!c.awd, "rear-wheel drive");
});

test('the M3 finishes its time trial and stops before the wall', () => {
  const s = new Sim(buildSpec(m3()), Infinity, null, { boldness: 0.85, skill: 0.8 }); while (!s.done) s.step(DT);
  assert.equal(s.out.kind, 'stopped');
});

test('a new gearbox keeps the real engine; a new tune goes back to the sums', () => {
  const s = m3();
  setPart(s, 'gearbox', 'dct7'); assert.equal(buildSpec(s).Pmax, 353000);
  setPart(s, 'tune', 'road'); assert.equal(s.power.rated, undefined); assert.ok(buildSpec(s).Pmax < 353000);
});

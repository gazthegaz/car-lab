import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSpec, drive, DEFAULTS, relErr } from './helpers.js';
import { powerParts, sweep } from '../src/whatif.js';
import { G, RHO } from '../src/tuning.js';
import { analyze, presetPx } from '../src/body.js';

const drv = { boldness: DEFAULTS.boldness, skill: DEFAULTS.skill };
/* the state the default car is built from (what makeSpec builds) */
const stateOf = (o = {}) => ({ info: analyze(presetPx('sedan')), sys: 'ev', size: 80, wheel: 'm', wheelC: null, tire: 'std', brake: 'disc', susp: 'sport', frame: 'steel', panels: 'steel', power: null, suspC: null, ...o });

test('what-if: the power parts match the spec sheet formula at 90 km/h', () => {
  const c = makeSpec(), v = 90 / 3.6, p = powerParts(c, v);
  assert.ok(Math.abs(p.air + p.roll - (0.5 * RHO * c.Cd * c.A * v ** 3 + c.Crr * c.m * G * v)) < 0.1);
});

test('what-if: twice the speed is 8 times the air power and twice the rolling power', () => {
  const c = makeSpec(), a = powerParts(c, 20), b = powerParts(c, 40);
  assert.ok(relErr(b.air, 8 * a.air) < 0.001);
  assert.ok(relErr(b.roll, 2 * a.roll) < 0.001);
});

test("what-if: the speed sweep's 90 km/h point is the same as a normal 90 km/h cruise", () => {
  const c = makeSpec(), pts = sweep('speed', stateOf(), c, drv, 90 / 3.6), me = pts.find(p => p.own);
  assert.equal(me.x, 90);
  assert.equal(me.out.whkm, drive().out.whkm);
});

test('what-if: on the Cd sweep, Cd 0.30 uses less energy per km than Cd 0.60', () => {
  const pts = sweep('cd', stateOf(), makeSpec(), drv, 90 / 3.6), at = cd => pts.find(p => Math.abs(p.x - cd) < 1e-9).out;
  assert.equal(at(0.3).kind, 'stopped');
  assert.ok(at(0.3).whkm < at(0.6).whkm);
});

test('what-if: the tyre sweep rebuilds the car with the real tyre', () => {
  const pts = sweep('tire', stateOf(), makeSpec(), drv, 90 / 3.6), slick = pts.find(p => p.key === 'slick');
  assert.equal(slick.trial.finishT, drive({ tire: 'slick', trial: true }).out.finishT);
});

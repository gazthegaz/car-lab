import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec } from './helpers.js';
import { SUSP } from '../src/tuning.js';
import { tipLimit, cornerSpeed } from '../src/sim.js';
import { suspension } from '../src/spec/suspension.js';

/* ---------- tipping over ---------- */

test('a higher centre of mass tips over sooner', () => {
  assert.ok(tipLimit({ hcg: 0.9, kRoll: 0.38 }) < tipLimit({ hcg: 0.6, kRoll: 0.38 }));
});

test('stiffer suspension leans less, so it tips later', () => {
  assert.ok(tipLimit({ hcg: 0.7, kRoll: suspension(SUSP.soft).kRoll }) < tipLimit({ hcg: 0.7, kRoll: suspension(SUSP.race).kRoll }));
});

// the Tyres quick picks only: full slicks grip so hard that a sedan really would tip first (B04)
test('a normal sedan always slides before it tips, whatever the tyres and suspension', () => {
  for (const tire of ['hard', 'std', 'grip']) for (const susp of Object.keys(SUSP)) {
    const c = makeSpec({ tire, susp });
    assert.ok(c.aTip > c.aLat, `${tire}/${susp}: tips at ${c.aTip}, slides at ${c.aLat}`);
  }
});

test('the tall truck on grippy tyres is top-heavy: it would tip before it slides', () => {
  const c = makeSpec({ body: 'truck', sys: 'gas', tire: 'grip', susp: 'race' });
  assert.ok(c.aTip < c.aLat);
});

test('a careful pro keeps the top-heavy truck upright, a bold one rolls it', () => {
  const truck = { body: 'truck', sys: 'gas', tire: 'grip', susp: 'race', vc: 140 };
  assert.equal(drive({ ...truck, boldness: 0.85, skill: 1 }).out.kind, 'stopped');
  const bold = drive({ ...truck, boldness: 1.15, skill: 1 }).out;
  assert.equal(bold.kind, 'rolled');
  assert.ok(bold.corner >= 0, 'it rolls in a bend');
});

/* ---------- boldness and skill ---------- */

test('bolder drivers get round faster (when they make it)', () => {
  const t = b => drive({ boldness: b, skill: 1, vc: 140 }).out;
  const timid = t(0.6), careful = t(0.85), bold = t(1.0);
  for (const o of [timid, careful, bold]) assert.equal(o.kind, 'stopped');
  assert.ok(timid.t > careful.t && careful.t > bold.t, `${timid.t} / ${careful.t} / ${bold.t} s`);
});

test('a timid driver never slides', () => {
  for (const skill of [0, 0.5, 1]) assert.equal(drive({ boldness: 0.6, skill, vc: 140 }).out.slides, 0);
});

test('a careful learner still gets home safely', () => {
  assert.equal(drive({ boldness: 0.85, skill: 0, vc: 140 }).out.kind, 'stopped');
});

test('a reckless learner spins off', () => {
  const o = drive({ boldness: 1.3, skill: 0, vc: 140 }).out;
  assert.equal(o.kind, 'spun');
});

test('boldness times skill: the same bold driver is fine as a pro, spins as a learner', () => {
  assert.equal(drive({ boldness: 1.0, skill: 1, vc: 140 }).out.kind, 'stopped');
  assert.equal(drive({ boldness: 1.0, skill: 0, vc: 140 }).out.kind, 'spun');
});

test('less skilled drivers think the car grips more than it does', () => {
  const c = makeSpec();
  assert.ok(cornerSpeed(c, 40, { boldness: 0.85, skill: 0 }) > cornerSpeed(c, 40, { boldness: 0.85, skill: 1 }));
});

test('less skilled drivers brake later for the wall', () => {
  const car = { sys: 'gas', brake: 'drum', vc: 130, boldness: 0.7 }; // timid in bends, so only the wall matters
  const pro = drive({ ...car, skill: 1 }).out, learner = drive({ ...car, skill: 0 }).out;
  assert.equal(learner.kind, 'stopped');
  assert.ok(learner.left < pro.left, `learner ${learner.left} m vs pro ${pro.left} m from the wall`);
});

test('the run remembers how close it came to tipping', () => {
  assert.ok(drive({}).out.maxTip > 0);
});

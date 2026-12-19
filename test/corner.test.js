import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr } from './helpers.js';
import { TRACK, PRESETS, SYS, SUSP, G } from '../src/tuning.js';
import { cornerGrip, cornerSpeed } from '../src/sim.js';
import { suspension } from '../src/spec/suspension.js';

const grip = opts => makeSpec(opts).aLat;
const tight = TRACK.corners.reduce((a, k, i) => k.radius < TRACK.corners[a].radius ? i : a, 0);
const wide = TRACK.corners.reduce((a, k, i) => k.radius > TRACK.corners[a].radius ? i : a, 0);

/* ---------- the grip formula ---------- */

test('stiffer suspension gives more sideways grip: Comfort < Sport < Race', () => {
  assert.ok(grip({ susp: 'soft' }) < grip({ susp: 'sport' }));
  assert.ok(grip({ susp: 'sport' }) < grip({ susp: 'race' }));
});

test('more mass on the same tyres means less grip', () => {
  const base = { mu: 1, hcg: 0.6, k: suspension(SUSP.sport).k };
  let prev = Infinity;
  for (const m of [1200, 1500, 1800, 2200]) {
    const a = cornerGrip({ ...base, m });
    assert.ok(a < prev, `${m} kg: ${a}`);
    prev = a;
  }
});

test('a higher centre of mass means less grip', () => {
  const base = { mu: 1, m: 1500, k: suspension(SUSP.sport).k };
  assert.ok(cornerGrip({ ...base, hcg: 0.8 }) < cornerGrip({ ...base, hcg: 0.5 }));
});

test('grippy tyres corner better than hard ones', () => {
  assert.ok(grip({ tire: 'grip' }) > grip({ tire: 'std' }));
  assert.ok(grip({ tire: 'std' }) > grip({ tire: 'hard' }));
});

test('the tall truck has a higher centre of mass and less grip than the sedan', () => {
  assert.ok(makeSpec({ body: 'truck' }).hcg > makeSpec({ body: 'sedan' }).hcg);
  assert.ok(grip({ body: 'truck' }) < grip({ body: 'sedan' }));
});

test('the hybrid is heavier than the gasoline car and corners a little worse', () => {
  const gas = makeSpec({ sys: 'gas' }), hyb = makeSpec({ sys: 'hyb' });
  assert.ok(hyb.m > gas.m);
  assert.ok(hyb.aLat < gas.aLat);
});

test('the battery sits low: the electric car has the lowest centre of mass', () => {
  const ev = makeSpec({ sys: 'ev' }).hcg;
  for (const sys of Object.keys(SYS).filter(s => s !== 'ev')) assert.ok(ev < makeSpec({ sys }).hcg, sys);
});

// the Tyres quick picks: semi-slicks and slicks really do pass 1.3 g
const QUICK_TIRES = ['hard', 'std', 'grip'];

test('grip numbers are in a believable range for road cars (0.4 to 1.3 g)', () => {
  for (const body of Object.keys(PRESETS)) for (const tire of QUICK_TIRES) for (const susp of Object.keys(SUSP)) {
    const g = grip({ body, tire, susp }) / G;
    assert.ok(g > 0.4 && g < 1.3, `${body}/${tire}/${susp}: ${g} g`);
  }
});

/* ---------- the driver in the bends ---------- */

test('with the default car the driver stays inside the grip limit at any cruise speed', () => {
  // Extreme builds are allowed to slide; this only checks the driver's plan for a normal car.
  for (const vc of [30, 60, 90, 120, 140]) {
    const { out } = drive({ vc });
    assert.equal(out.slides, 0, `slid at ${vc} km/h`);
    assert.ok(out.maxUse < 1, `${vc} km/h: ${out.maxUse}`);
  }
});

test('the driver slows for the tight bend and takes the wide bend faster', () => {
  const { out, spec } = drive({ vc: 140 });
  const vTight = out.cornerV[tight], vWide = out.cornerV[wide];
  assert.ok(vTight * 3.6 < 140, 'should slow below cruise for the tight bend');
  assert.ok(vTight <= cornerSpeed(spec, TRACK.corners[tight].radius) * 1.1);
  assert.ok(vWide > vTight);
});

test('at a gentle 30 km/h no bend slows the car down', () => {
  const { out } = drive({ vc: 30 });
  for (const v of out.cornerV) assert.ok(Math.abs(v * 3.6 - 30) < 1.5, `${v * 3.6} km/h`);
});

test('Race suspension gets round the track faster than Comfort', () => {
  const soft = drive({ susp: 'soft', vc: 140 }).out, race = drive({ susp: 'race', vc: 140 }).out;
  assert.ok(race.t < soft.t, `race ${race.t} s vs comfort ${soft.t} s`);
  for (let i = 0; i < TRACK.corners.length; i++) assert.ok(race.cornerV[i] > soft.cornerV[i], `bend ${i + 1}`);
});

test('cornering costs energy: tyres scrub in every bend', () => {
  const { out } = drive({ vc: 90 });
  assert.ok(out.scrub > 0);
});

/* ---------- running out of grip ---------- */

/* the road turns slippery just before the tight bend: grip drops to `keep` of normal */
function wetPatch(keep) {
  const bend = TRACK.corners[tight];
  let wet = false;
  return drive({ vc: 140, skill: 1 }, {
    onStep(s) { if (!wet && s.x > bend.at - 3) { s.c = { ...s.c, aLat: s.c.aLat * keep }; wet = true; } }
  });
}

test('a small wet patch makes the car slide wide, and the energy books still balance', () => {
  const { out, sim, spec, W } = wetPatch(0.8);
  assert.ok(out.slides >= 1, 'should slide');
  assert.ok(out.maxUse > 1);
  const drivetrain = W * (1 / spec.eff - 1) + spec.acc * out.t + (sim.regenMech - out.regen);
  assert.ok(relErr(out.loss, drivetrain) < 1e-4);
  assert.equal(out.kind, 'stopped');
});

test('a big wet patch spins the car off the road', () => {
  const { out } = wetPatch(0.5);
  assert.equal(out.kind, 'spun');
  assert.equal(out.corner, tight);
});

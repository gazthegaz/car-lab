import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr } from './helpers.js';
import { STOP_X, TRACK, PRESETS, SYS, TIRE, BRAKE, WHEEL } from '../src/tuning.js';
import { trackH } from '../src/sim.js';

const ALL_SYS = Object.keys(SYS);

/* ---------- energy balance ---------- */

test('energy used = air + tyres + brake heat + drivetrain losses (every power system)', () => {
  for (const sys of ALL_SYS) {
    const { out, sim, spec, W } = drive({ sys });
    // 1. The report's four bars add up to the energy taken from storage.
    const bars = out.drag + out.roll + out.heat + out.loss;
    assert.ok(relErr(out.net, bars) < 1e-9, `${sys}: bars ${bars} vs used ${out.net}`);
    // 2. The "lost in the engine" bar was not clamped at zero to make that work.
    assert.ok(out.loss > 0, `${sys}: loss should be positive`);
    // 3. And it matches an independent count of the drivetrain losses:
    //    heat in the engine/motor + accessories + braking energy regen could not keep.
    //    (Within 0.01 %: the step-by-step hill climb leaves a few joules of rounding.)
    const drivetrain = W * (1 / spec.eff - 1) + spec.acc * out.t + (sim.regenMech - out.regen);
    assert.ok(relErr(out.loss, drivetrain) < 1e-4, `${sys}: loss ${out.loss} vs drivetrain ${drivetrain}`);
  }
});

test('work done at the wheels = air + tyres + brake heat + energy caught by regen', () => {
  // Start and finish at rest, at the same height, so no kinetic or potential energy is left over.
  for (const sys of ALL_SYS) for (const vc of [40, 90, 140]) {
    const { out, sim, W } = drive({ sys, vc });
    assert.equal(trackH(0), trackH(out.dist));
    const sinks = out.drag + out.roll + out.heat + sim.regenMech;
    assert.ok(relErr(W, sinks) < 0.005, `${sys} @ ${vc}: wheels ${W} vs sinks ${sinks}`);
  }
});

/* ---------- regenerative braking ---------- */

test('the electric car recovers energy on the downhill', () => {
  const downFrom = TRACK.descentStart, downTo = TRACK.descentStart + TRACK.rampLength;
  let atTop = null, atBottom = null, minE = Infinity, endE = null;
  drive({ sys: 'ev' }, {
    onStep(s) {
      if (atTop === null && s.x >= downFrom) atTop = s.regenGain;
      if (s.x >= downFrom && s.x <= downTo) { minE = Math.min(minE, s.E); endE = s.E; }
      if (atBottom === null && s.x >= downTo) atBottom = s.regenGain;
    }
  });
  assert.ok(atBottom - atTop > 0.05 * 3.6e6, `regen on the slope: ${(atBottom - atTop) / 3600} Wh`);
  assert.ok(endE > minE, 'the battery should actually fill back up on the way down');
});

test('a gasoline car recovers nothing', () => {
  const { out, sim } = drive({ sys: 'gas' });
  assert.equal(out.regen, 0);
  assert.equal(sim.regenMech, 0);
});

test('regen means less brake heat: EV vs gasoline, same body', () => {
  const ev = drive({ sys: 'ev' }).out, gas = drive({ sys: 'gas' }).out;
  assert.ok(ev.heat < gas.heat, `ev ${ev.heat} vs gas ${gas.heat}`);
});

/* ---------- mass and brakes ---------- */

test('braking heat rises with mass', () => {
  const base = makeSpec({ sys: 'gas' });
  let prevHeat = 0, prevPeak = 0;
  for (const k of [0.8, 1.0, 1.25, 1.5]) {
    const { out } = drive({ sys: 'gas' }, { spec: { ...base, m: base.m * k } });
    assert.ok(out.heat > prevHeat, `x${k} mass: heat ${out.heat} not above ${prevHeat}`);
    assert.ok(out.maxT > prevPeak, `x${k} mass: peak ${out.maxT} not above ${prevPeak}`);
    prevHeat = out.heat; prevPeak = out.maxT;
  }
});

test('a bigger battery makes the car heavier', () => {
  assert.ok(makeSpec({ sys: 'ev', size: 100 }).m > makeSpec({ sys: 'ev', size: 25 }).m);
});

/* ---------- the stop wall ---------- */

test('default car stops before the wall', () => {
  const { out, maxX } = drive();
  assert.equal(out.kind, 'stopped');
  assert.ok(maxX < STOP_X, `reached ${maxX} m`);
  assert.ok(out.left > 0 && out.left < 40, `stopped ${out.left} m short`);
});

test('every body, power system and brake stops before the wall at the default 90 km/h', () => {
  for (const body of Object.keys(PRESETS)) for (const sys of ALL_SYS) for (const brake of Object.keys(BRAKE)) {
    const { out, maxX } = drive({ body, sys, brake });
    assert.equal(out.kind, 'stopped', `${body}/${sys}/${brake}: ${out.kind}`);
    assert.ok(maxX < STOP_X, `${body}/${sys}/${brake} reached ${maxX} m`);
  }
});

test('worst case still stops: top speed, hard tyres, drum brakes, every body and system', () => {
  for (const body of Object.keys(PRESETS)) for (const sys of ALL_SYS) for (const wheel of Object.keys(WHEEL)) {
    const { out, maxX } = drive({ body, sys, wheel, tire: 'hard', brake: 'drum', size: 100, vc: 140 });
    assert.equal(out.kind, 'stopped', `${body}/${sys}/${wheel}: ${out.kind}`);
    assert.ok(maxX < STOP_X, `${body}/${sys}/${wheel} reached ${maxX} m`);
  }
});

/* ---------- sanity ---------- */

test('a slippery shape uses less energy per km than a brick', () => {
  const tear = drive({ body: 'tear' }).out, brick = drive({ body: 'brick' }).out;
  assert.ok(tear.whkm < brick.whkm, `teardrop ${tear.whkm} vs brick ${brick.whkm} Wh/km`);
});

test('the driver holds the cruise speed on the flat', () => {
  for (const vc of [50, 90, 130]) {
    let vAt600 = null;
    drive({ vc }, { onStep(s) { if (vAt600 === null && s.x >= 600) vAt600 = s.v; } });
    assert.ok(Math.abs(vAt600 * 3.6 - vc) < 2, `${vc} km/h target, got ${vAt600 * 3.6}`);
  }
});

test('tyre grip is part of the tuning data', () => {
  for (const t of Object.values(TIRE)) assert.ok(t.mu > 0 && t.crr > 0);
});

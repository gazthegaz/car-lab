import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr } from './helpers.js';
import { SYS, POWER_PRESETS, LAYOUT, ENGINE } from '../src/tuning.js';
import { zeroTo100 } from '../src/sim.js';
import { layoutFits, snapLayout } from '../src/spec/power.js';

const P = POWER_PRESETS;
const custom = (sys, power, more = {}) => ({ sys, power, ...more });
const gasWith = parts => custom('gas', { ...SYS.gas.power, ...parts });
const hybrid = (motorKW, battKWh) => custom('hyb', { ...SYS.hyb.power, simple: false, motorKW, battKWh });

/* ---------- the quick picks keep their numbers (CLAUDE.md rule 6) ---------- */

test('each quick pick composes to the numbers it always had (sedan, 80 %)', () => {
  // m kg, Pmax W, Fmax N, eff, regen, cost $: the values from before the engine builder
  const old = {
    gas: [1296.16, 110000, 4200, 0.26, 0, 25138.8],
    ev: [1545.76, 140000, 6500, 0.9, 0.65, 30858.8],
    hyb: [1349.76, 100000, 5500, 0.34, 0.5, 29538.8],
    h2: [1301.36, 120000, 5500, 0.55, 0.45, 41418.8],
  };
  for (const [sys, want] of Object.entries(old)) {
    const c = makeSpec({ sys }), got = [c.m, c.Pmax, c.Fmax, c.eff, c.regen, c.cost];
    got.forEach((g, i) => assert.ok(relErr(g, want[i]) < 1e-3, `${sys} field ${i}: ${g} vs ${want[i]}`));
  }
  const t = drive({ trial: true }).out.finishT;
  assert.ok(t > 113 && t < 117, `default car's time trial: ${t} s`);
});

/* ---------- the energy books still balance ---------- */

const RICH = {
  'big turbo': gasWith({ asp: 'turboL' }), 'twin turbo': gasWith({ L: 3.0, layout: 'i6', asp: 'twin' }), 'big V8': custom('gas', P.v8.power),
  'AWD EV': custom('ev', { type: 'ev', motor: 'dual', battery: 'nmc' }), 'lead-acid EV': custom('ev', { type: 'ev', motor: 'std', battery: 'lead' }),
  'F1 2014-style': custom('hyb', P.f1_2014.power), 'F1 2026-style': custom('hyb', P.f1_2026.power),
};

test('energy books balance for rich builds: both stores, every loss', () => {
  for (const [name, b] of Object.entries(RICH)) {
    const { out, sim, spec, W } = drive({ ...b, trial: true });
    const bars = out.drag + out.roll + out.scrub + out.heat + out.loss;
    assert.ok(relErr(out.net, bars) < 1e-9, `${name}: bars ${bars} vs used ${out.net}`);
    assert.ok(relErr(out.net, out.fuel + out.batt) < 1e-12, name);
    // engine work and motor work add up to all the work at the wheels
    assert.ok(relErr(W, sim.We + sim.Wm) < 1e-9, `${name}: wheels ${W} vs engine + motor ${sim.We + sim.Wm}`);
    const motorLoss = spec.mot ? sim.Wm * (1 / spec.mot.eff - 1) : 0;
    const drivetrain = sim.We * (1 / spec.eff - 1) + motorLoss + spec.acc * out.t + (sim.regenMech - out.regen);
    assert.ok(relErr(out.loss, drivetrain) < 1e-4, `${name}: loss ${out.loss} vs drivetrain ${drivetrain}`);
  }
});

/* ---------- turbos ---------- */

test('a supercharger beats a big turbo to 100 km/h, but the big turbo has more top speed', () => {
  const sc = makeSpec(gasWith({ asp: 'super' })), bt = makeSpec(gasWith({ asp: 'turboL' }));
  assert.ok(sc.t100 < bt.t100, `supercharger ${sc.t100} s vs big turbo ${bt.t100} s`);
  assert.ok(bt.Pmax > sc.Pmax);
  assert.ok(drive({ ...gasWith({ asp: 'turboL' }), trial: true }).out.top > drive({ ...gasWith({ asp: 'super' }), trial: true }).out.top);
});

test('a twin turbo lags less than a big turbo', () => {
  const six = { L: 3.0, layout: 'i6' }, twin = makeSpec(gasWith({ ...six, asp: 'twin' })), big = makeSpec(gasWith({ ...six, asp: 'turboL' }));
  assert.ok(twin.boostV < big.boostV);
  assert.ok(twin.t100 < big.t100, `twin ${twin.t100} s vs big ${big.t100} s`);
});

/* ---------- all-wheel drive ---------- */

test('all-wheel drive beats two-wheel drive from 0 to 100 km/h at the same power', () => {
  const awd = makeSpec(custom('ev', { type: 'ev', motor: 'dual', battery: 'nmc' }));
  assert.ok(awd.t100 < zeroTo100({ ...awd, drive: makeSpec().drive }));
});

/* ---------- the hybrid's two stores ---------- */

test('a 350 kW motor on a 1 kWh battery runs it flat, then the engine does the work', () => {
  let flatAt = null, engineAfter = 0;
  const { out } = drive({ ...hybrid(350, 1), trial: true }, {
    onStep(s) { if (flatAt === null && s.flats > 0) flatAt = s.We; if (flatAt !== null && s.B <= 1e-6) engineAfter = s.We - flatAt; }
  });
  assert.ok(out.flats > 0 && out.flatX < 3200, `ran flat at ${out.flatX} m`);
  assert.ok(engineAfter > 0, 'the engine pushed while the battery was empty');
  assert.ok(out.batt > 0 && out.fuel > 0);
});

test('a small motor on a big battery never runs it flat', () => {
  assert.equal(drive(hybrid(20, 10)).out.flats, 0);
});

/* ---------- engine layouts ---------- */

test('a V8 is heavier and pricier than an inline 4; a flat 6 sits lower than an inline 6', () => {
  const v8 = makeSpec(gasWith({ L: 4.0, layout: 'v8' })), i4 = makeSpec(gasWith({ L: 2.0, layout: 'i4' }));
  assert.ok(v8.m > i4.m && v8.cost > i4.cost);
  const v8same = makeSpec(gasWith({ L: 3.0, layout: 'v8' })), i4same = makeSpec(gasWith({ L: 3.0, layout: 'i4' }));
  assert.ok(v8same.m > i4same.m && v8same.cost > i4same.cost);
  assert.ok(makeSpec(gasWith({ L: 3.0, layout: 'f6' })).hcg < makeSpec(gasWith({ L: 3.0, layout: 'i6' })).hcg);
});

test('only sensible sizes per cylinder count, and a bad pick snaps to one that fits', () => {
  assert.ok(!layoutFits(1.0, 'v8') && layoutFits(6.5, 'v8') && !layoutFits(6.5, 'i4'));
  assert.equal(snapLayout(1.0, 'v12'), 'i4');
  for (const L of ENGINE.sizes) assert.ok(Object.keys(LAYOUT).some(k => layoutFits(L, k)), `${L} L has no layout`);
});

/* ---------- 0 to 100 ---------- */

test('0 to 100 km/h is finite for every quick pick and preset', () => {
  for (const sys of Object.keys(SYS)) assert.ok(isFinite(makeSpec({ sys }).t100), sys);
  for (const [k, p] of Object.entries(P)) assert.ok(isFinite(makeSpec(custom(p.sys, p.power)).t100), k);
});

test('the time trial measures its own 0 to 100 km/h', () => {
  const { out, spec } = drive({ trial: true });
  assert.ok(Math.abs(out.t100 - spec.t100) < 0.5, `run ${out.t100} s vs spec sheet ${spec.t100} s`);
});

/* ---------- prices ---------- */

test('price targets: family car about $30k, carbon supercars $150-250k, F1-style over $1M', () => {
  const family = makeSpec().cost;
  assert.ok(family > 25000 && family < 35000, `family car $${family}`);
  for (const pre of ['v8', 'tti6']) {
    const c = makeSpec(custom('gas', P[pre].power, { frame: 'carbon', panels: 'carbon' })).cost;
    assert.ok(c >= 150000 && c <= 250000, `carbon ${pre}: $${c}`);
  }
  for (const pre of ['f1_2014', 'f1_2026']) assert.ok(makeSpec(custom('hyb', P[pre].power)).cost > 1e6, pre);
});

test('F1-style presets: about their real engine and motor powers', () => {
  const e14 = makeSpec(custom('hyb', P.f1_2014.power)), e26 = makeSpec(custom('hyb', P.f1_2026.power));
  const engKW = c => (c.Pmax - c.mot.P) / 1000;
  assert.ok(Math.abs(engKW(e14) - 560) < 30, `2014 engine ${engKW(e14)} kW`);
  assert.ok(Math.abs(engKW(e26) - 400) < 30, `2026 engine ${engKW(e26)} kW`);
  assert.equal(e14.mot.P, 120000); assert.equal(e26.mot.P, 350000);
});

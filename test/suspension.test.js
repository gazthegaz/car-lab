import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr } from './helpers.js';
import { SUSP, SUSP_TYPE } from '../src/tuning.js';
import { suspension, bundle } from '../src/spec/suspension.js';
import { Sim, buildSpec } from '../src/sim.js';
import { analyze, presetPx } from '../src/body.js';
import { notes } from '../src/report.js';
import { gradeBuild } from '../src/grades.js';

/* a Customise build, starting from a quick pick's parts */
const custom = (from, x) => ({ susp: from, suspC: { ...bundle(from), ...x } });

test('the quick picks keep their old k, mass, cost, and get 5 / 3 / 1 stars', () => {
  const old = { soft: [0.55, 0, 1500, 5], sport: [0.38, 6, 2500, 3], race: [0.2, 12, 5000, 1] };
  for (const [key, [k, mass, cost, stars]] of Object.entries(old)) {
    const s = suspension(SUSP[key]);
    assert.deepEqual([s.k, s.kRoll, s.mass, s.cost], [k, k, mass, cost], key);
    assert.equal(makeSpec({ susp: key }).ride, stars, key);
  }
});

test('a thick bar stops tipping more than race dampers; race dampers add more grip than a thick bar', () => {
  const bar = makeSpec(custom('soft', { bars: 'thick' })), damp = makeSpec(custom('soft', { dampers: 'race' }));
  assert.ok(bar.aTip > damp.aTip);
  assert.ok(damp.aLat > bar.aLat);
});

test('slammed sits lower and slips through the air; raised is the reverse', () => {
  const std = makeSpec(), low = makeSpec(custom('sport', { height: 'slammed' })), up = makeSpec(custom('sport', { height: 'raised' }));
  assert.ok(low.hcg < std.hcg && low.Cd < std.Cd);
  assert.ok(up.hcg > std.hcg && up.Cd > std.Cd);
});

test('coilovers at stiffness 10 grip more than at 2, but the ride has fewer stars', () => {
  const soft = makeSpec(custom('sport', { type: 'coil', stiff: 2 })), hard = makeSpec(custom('sport', { type: 'coil', stiff: 10 }));
  assert.ok(hard.aLat > soft.aLat);
  assert.ok(hard.ride < soft.ride);
});

test('air suspension costs more and weighs more than Comfort, with the same 5 stars', () => {
  const comfy = makeSpec({ susp: 'soft' }), air = makeSpec(custom('soft', { type: 'air' }));
  assert.ok(air.cost > comfy.cost && air.m > comfy.m);
  assert.equal(air.ride, 5); assert.equal(comfy.ride, 5);
});

test('the air car sinks above 100 km/h, so its drag (for the same speed) is lower', () => {
  const c = makeSpec(custom('sport', { type: 'air' })), dt = 1e-4, dragAt = kmh => {
    const v = kmh / 3.6, s = new Sim(c, Infinity, null); s.v = v; s.step(dt); return s.drag / (v * v * v * dt); // like a Cd × area
  };
  assert.ok(dragAt(110) < dragAt(90));
});

test('the bold truck: Race rolls; stiff, low coilovers with a thick bar finish', () => {
  const truck = { body: 'truck', sys: 'gas', tire: 'grip', boldness: 1, skill: 1, trial: true };
  assert.equal(drive({ ...truck, susp: 'race' }).out.kind, 'rolled');
  assert.equal(drive({ ...truck, ...custom('sport', { type: 'coil', stiff: 10, drop: 0.06, bars: 'thick' }) }).out.kind, 'stopped');
});

test('a lifted truck that rolls gets the note that blames the lift', () => {
  const { out, spec } = drive({ body: 'truck', sys: 'gas', tire: 'grip', boldness: 1, skill: 1, trial: true, ...custom('race', { height: 'raised' }) });
  assert.equal(out.kind, 'rolled');
  assert.ok(notes(out, spec, { boldness: 1, skill: 1 }).some(n => /cm lift/.test(n)));
});

test('the air car spends part of a time trial sunk low, and the note says so', () => {
  const { out, spec } = drive({ trial: true, ...custom('soft', { type: 'air' }) });
  assert.ok(out.lowT > 0 && out.lowT < out.t);
  assert.ok(notes(out, spec, { boldness: 0.85, skill: 0.8 }).some(n => new RegExp('faster than ' + SUSP_TYPE.air.lowAt + ' km/h').test(n)));
});

test('energy books balance for the air car and a slammed car', () => {
  for (const o of [custom('soft', { type: 'air' }), custom('race', { height: 'slammed' })]) {
    const { out, sim, spec, W } = drive({ trial: true, ...o });
    assert.ok(relErr(out.net, out.drag + out.roll + out.scrub + out.heat + out.loss) < 1e-9);
    // the "lost in the motor" bar matches an independent count, so the lower air drag was booked in drag
    const drivetrain = W * (1 / spec.eff - 1) + spec.acc * out.t + (sim.regenMech - out.regen);
    assert.ok(relErr(out.loss, drivetrain) < 1e-4, `loss ${out.loss} vs drivetrain ${drivetrain}`);
  }
});

test('air suspension with an active wing (B05 aero): both drag changes are booked, the books balance', () => {
  const c = buildSpec({ info: analyze(presetPx('sedan')), sys: 'ev', size: 80, wheel: 'm', tire: 'std', brake: 'disc', susp: 'sport', frame: 'steel', panels: 'steel', power: null,
    suspC: { ...bundle('sport'), type: 'air' }, wing: 'active', aero: [] });
  const { out, sim, spec, W } = drive({ trial: true }, { spec: c });
  assert.ok(out.lowT > 0);
  assert.ok(relErr(out.net, out.drag + out.roll + out.scrub + out.heat + out.loss) < 1e-9);
  const drivetrain = W * (1 / spec.eff - 1) + spec.acc * out.t + (sim.regenMech - out.regen);
  assert.ok(relErr(out.loss, drivetrain) < 1e-4, `loss ${out.loss} vs drivetrain ${drivetrain}`);
});

test('report card Comfort: the quick picks keep their old grades, and the line counts 5 stars', () => {
  const tests = { cruise: drive({ vc: 90 }).out, trial: drive({ trial: true }).out }; // Comfort only reads the car, so one set of drives does
  const comfort = susp => gradeBuild(makeSpec({ susp }), 'ev', tests).g.comfort;
  assert.equal(comfort('sport').letter, 'B');
  assert.match(comfort('sport').line, /^Comfort B: Sport suspension \(3 of 5 stars\)/);
  assert.equal(comfort('soft').letter, 'A');
  assert.equal(comfort('race').letter, 'C');
});

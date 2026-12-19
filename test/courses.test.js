// B23 (three courses): every test drive also runs on the Speedway and Endurance. One car, one drive each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr, DEFAULTS } from './helpers.js';
import { Sim, buildSpec, trackH, cornerAt } from '../src/sim.js';
import { stateFor } from '../src/builds.js';
import { TRACK, TRACKS, SPEEDWAY, ENDURANCE, ENDURANCE_LOOP } from '../src/tuning.js';
import { resultCell, courseNote, courseLabel, finishAll, keepPace } from '../src/courses.js';

const drv = { boldness: DEFAULTS.boldness, skill: DEFAULTS.skill };
const on = (spec, T, trial = true) => { const s = new Sim(spec, trial ? Infinity : DEFAULTS.vc / 3.6, null, drv, T); while (!s.done) s.step(0.02); return s; };
// the author's two cars, rebuilt: A, a heavy hybrid (about 1,730 kg, 490 kW); B, a light petrol car (about 920 kg, 110 kW)
const CAR_A = { sys: 'hyb', power: { type: 'hybrid', fuel: 'gasoline', L: 3, layout: 'i6', asp: 'twin', tune: 'sport', gearbox: 'dct7', motorKW: 130, battKWh: 8 }, wing: 'wing', tire: 'grip', brake: 'big', wheel: 'l' };
const CAR_B = { preset: 'tear', sys: 'gas', size: 25, frame: 'carbon', panels: 'carbon', power: { type: 'ice', fuel: 'gasoline', L: 2.0, layout: 'i4', asp: 'na', tune: 'road', gearbox: 'manual5', mount: 'frontF' } };

test('with no course passed, the Sim drives the Hill circuit exactly as before (115.21 s)', () => {
  const spec = makeSpec(), a = on(spec, undefined).out, b = on(spec, TRACK).out;
  assert.deepEqual(a, b);
  assert.equal(TRACKS[0], TRACK);
  assert.ok(Math.abs(a.finishT - 115.2145) < 1e-3, String(a.finishT));
});

test('the default car finishes, stops before the wall and does not slide on the Speedway and on Endurance', () => {
  const spec = makeSpec();
  for (const T of [SPEEDWAY, ENDURANCE]) {
    const o = on(spec, T).out;
    assert.equal(o.kind, 'stopped', T.n);
    assert.ok(o.finishT !== null && o.dist < T.length, T.n);
    assert.equal(o.slides, 0, T.n);
    assert.equal(o.course, T.id);
  }
});

test('the Speedway rewards power: the heavy fast car beats the light one by much more than on the Hill circuit', () => {
  const A = buildSpec(stateFor(CAR_A)), B = buildSpec(stateFor(CAR_B));
  assert.ok(A.Pmax > 450e3 && A.m > 1650 && B.Pmax < 120e3 && B.m < 950, 'the two cars');
  const gap = T => on(B, T).out.finishT - on(A, T).out.finishT;
  const hill = gap(TRACK), speedway = gap(SPEEDWAY); // about 6.4 s and 14.7 s
  assert.ok(speedway > 1.8 * hill, `hill ${hill.toFixed(1)} s, speedway ${speedway.toFixed(1)} s`);
});

test('Endurance: the gasoline quick pick with the smallest tank runs out of fuel, and the note says how far it got', () => {
  const c = buildSpec(stateFor({ sys: 'gas', size: 25 }));
  const o = on(c, ENDURANCE).out, hill = on(c, TRACK).out;
  assert.equal(o.kind, 'empty');
  assert.ok(o.dist > ENDURANCE_LOOP.lap && o.dist < ENDURANCE.finish);
  assert.match(courseNote(ENDURANCE, o, hill, c, drv), new RegExp('^On Endurance the fuel tank ran out after ' + (o.dist / 1000).toFixed(1) + ' km'));
});

test('energy books balance on the Speedway (a heavy hybrid) and on Endurance (the default electric car)', () => {
  for (const [st, T] of [[CAR_A, SPEEDWAY], [{}, ENDURANCE]]) {
    const spec = buildSpec(stateFor(st)), sim = on(spec, T), o = sim.out;
    assert.ok(relErr(o.net, o.drag + o.roll + o.scrub + o.heat + o.loss) < 1e-9, T.n);
    const own = sim.We * (1 / spec.eff - 1) + (spec.mot ? sim.Wm * (1 / spec.mot.eff - 1) : 0) + sim.accUsed + sim.regenMech - o.regen;
    assert.ok(relErr(o.loss, own) < 1e-3, `${T.n}: ${o.loss} vs ${own}`);
  }
});

test('Endurance repeats one loop: the same hill and the same corners every lap', () => {
  const L = ENDURANCE_LOOP.lap, k = ENDURANCE_LOOP.corners[2];
  assert.equal(trackH(1500, ENDURANCE), trackH(1500 + 3 * L, ENDURANCE));
  assert.equal(cornerAt(k.at + 5 + 4 * L, ENDURANCE), 4 * ENDURANCE_LOOP.corners.length + 2);
  assert.equal(courseLabel(ENDURANCE), 'Endurance \u00b7 36 km, 9 laps');
});

test('the run log Result cell: three times in course order, or the ending word', () => {
  const t = (finishT, kind = 'stopped') => ({ trial: true, kind, finishT });
  assert.equal(resultCell([t(115.2), t(142.1), t(576.1)], true).replace(/<[^>]+>/g, ''), '115.2 \u00b7 142.1 \u00b7 576.1 s');
  assert.equal(resultCell([t(115.2), t(142.1), t(null, 'empty')], true).replace(/<[^>]+>/g, ''), '115.2 s \u00b7 142.1 s \u00b7 Out of energy');
  const c = { trial: false, kind: 'stopped', finishT: 100 };
  assert.equal(resultCell([c, c, c], false).replace(/<[^>]+>/g, ''), 'Stopped safely');
  assert.equal(resultCell([c], false).replace(/<[^>]+>/g, ''), 'Stopped safely \u00b7 \u2026 \u00b7 \u2026');
});

test('finishAll drives a half-done Endurance run to the same end as an unbroken one', () => {
  const spec = makeSpec(), s = new Sim(spec, Infinity, null, drv, ENDURANCE);
  for (let i = 0; i < 5000; i++) s.step(0.02);
  finishAll([s]);
  assert.deepEqual(s.out, on(spec, ENDURANCE).out);
});

test('Endurance is long enough that the electric quick pick with the smallest battery runs flat before the finish', () => {
  const o = on(buildSpec(stateFor({ sys: 'ev', size: 25 })), ENDURANCE).out; // about 33 km of 36
  assert.equal(o.kind, 'empty');
  assert.ok(o.dist > ENDURANCE.finish / 2 && o.dist < ENDURANCE.finish, `ran out at ${(o.dist / 1000).toFixed(1)} km`);
});

test('keepPace: all three courses finish on the same step, with the same results as driving each on its own', () => {
  const c = buildSpec(stateFor({})), make = () => TRACKS.map(T => new Sim(c, Infinity, null, drv, T));
  const sims = make(); let n = 0;
  while (!sims[0].done) { keepPace(sims); n++; if (!sims[0].done) assert.ok(sims.slice(1).every(s => !s.done), 'a long course finished before the Hill circuit'); }
  assert.ok(sims.every(s => s.done));
  const alone = make(); finishAll(alone);
  sims.forEach((s, i) => assert.equal(s.out.finishT, alone[i].out.finishT));
});

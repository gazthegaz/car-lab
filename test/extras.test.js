// B07: stability control, roll cage and comfort extras. One car, one drive each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Sim, buildSpec } from '../src/sim.js';
import { analyze, presetPx } from '../src/body.js';
import { CAGE } from '../src/tuning.js';
import { DT, relErr } from './helpers.js';

/* the default car's state, plus the extras in x */
const spec = (x = {}) => buildSpec({ info: analyze(presetPx('sedan')), sys: 'ev', size: 80, wheel: 'm', tire: 'std', brake: 'disc', susp: 'sport', frame: 'steel', panels: 'steel', power: null, ...x });
function run(c, vt, drv) {
  const sim = new Sim(c, vt, null, drv);
  let W = 0;
  while (!sim.done) { sim.step(DT); W += sim.P * DT; }
  return { sim, out: sim.out, W };
}
const pro = b => ({ boldness: b, skill: 1 });

test('ESC: a pro at boldness 125 % spins without it and finishes with it', () => {
  assert.equal(run(spec(), Infinity, pro(1.25)).out.kind, 'spun');
  const o = run(spec({ esc: ['on'] }), Infinity, pro(1.25)).out;
  assert.equal(o.kind, 'stopped');
  assert.ok(o.escT > 0, 'ESC stepped in');
});

test('ESC: a pro at boldness 105 % is slower with it', () => {
  const off = run(spec(), Infinity, pro(1.05)).out, on = run(spec({ esc: ['on'] }), Infinity, pro(1.05)).out;
  assert.ok(on.finishT > off.finishT, `${on.finishT} s vs ${off.finishT} s`);
});

test('ESC: the energy books balance for a learner (ESC braking is brake heat)', () => {
  const c = spec({ esc: ['on'] }), { out, sim, W } = run(c, Infinity, { boldness: 1, skill: 0.2 });
  assert.equal(out.kind, 'stopped'); assert.ok(out.escT > 0);
  assert.ok(relErr(out.net, out.drag + out.roll + out.scrub + out.heat + out.loss) < 1e-9);
  const drivetrain = W * (1 / c.eff - 1) + c.acc * out.t + (sim.regenMech - out.regen);
  assert.ok(relErr(out.loss, drivetrain) < 1e-4, `loss ${out.loss} vs drivetrain ${drivetrain}`);
});

test('roll cage: +40 kg, tips a little sooner, sets safety', () => {
  const a = spec(), b = spec({ cage: ['on'] });
  assert.ok(Math.abs(b.m - a.m - CAGE.mass) < 1e-9);
  assert.ok(b.aTip < a.aTip);
  assert.equal(b.safety, 1);
  assert.equal(a.safety, 0);
});

test('air conditioning raises the energy at 90 km/h by 3 to 10 %', () => {
  const a = run(spec(), 90 / 3.6, pro(0.85)).out, b = run(spec({ comfort: ['ac'] }), 90 / 3.6, pro(0.85)).out;
  const r = b.net / a.net;
  assert.ok(r > 1.03 && r < 1.10, 'ratio ' + r);
});

test('sound deadening gives one more comfort star', () => {
  assert.equal(spec({ comfort: ['quiet'] }).ride, spec().ride + 1);
});

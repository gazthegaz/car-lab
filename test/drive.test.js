// B21 (all-wheel drive): one car, one drive each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr } from './helpers.js';
import { SYS, POWER_PRESETS, DRIVE } from '../src/tuning.js';
import { GROUPS } from '../src/groups/chassis.js';
import { groupHtml } from '../src/pages.js';
import { notes } from '../src/report.js';
import { stateFor } from '../src/builds.js';
import { buildSpec } from '../src/sim.js';

const v8 = drive => ({ sys: 'gas', power: { ...POWER_PRESETS.v8.power }, chassis: { mount: 'frontR', drive } });
const drv = { boldness: 0.85, skill: 0.8 };
const group = GROUPS.find(g => g.key === 'chassis.drive');

test('quick picks and engine presets are the same with chassis.drive null as with no drive field', () => {
  for (const sys of Object.keys(SYS)) assert.deepEqual(makeSpec({ sys, chassis: { drive: null } }), makeSpec({ sys }), sys);
  for (const k of Object.keys(POWER_PRESETS)) {
    const P = POWER_PRESETS[k], a = makeSpec({ sys: P.sys, power: { ...P.power } }), b = makeSpec({ sys: P.sys, power: { ...P.power }, chassis: { drive: null } });
    assert.deepEqual(b, a, k);
    assert.ok(!a.awd && !('drive' in a.costParts), k);
  }
});

test('a front-engine V8 with all-wheel drive launches faster, but weighs and costs more', () => {
  const rwd = makeSpec(v8(null)), awd = makeSpec(v8('all'));
  assert.ok(awd.t100 < rwd.t100, `${awd.t100} vs ${rwd.t100}`);
  assert.equal(Math.round(awd.m - rwd.m), DRIVE.awd.kg);
  assert.equal(awd.cost - rwd.cost, DRIVE.awd.cost);
  assert.ok(awd.aLat > rwd.aLat, 'a little more grip in bends');
  assert.ok(notes(drive(v8('all'), { spec: awd }).out, awd, drv).some(n => /^All-wheel drive: all four tyres push, so 0\u2013100 in [\d.]+ s instead of [\d.]+ s\.$/.test(n)));
});

test('the same V8 on the 90 km/h cruise uses more energy with all-wheel drive, and the note names the Wh', () => {
  const rwd = drive(v8(null)), awd = drive(v8('all'));
  assert.ok(awd.out.net > rwd.out.net, `${awd.out.net} vs ${rwd.out.net}`);
  assert.ok(awd.out.awdWh >= DRIVE.noteWh);
  assert.ok(notes(awd.out, awd.spec, drv).some(n => n.startsWith('The all-wheel-drive gears used ' + Math.round(awd.out.awdWh) + ' Wh more on the cruise.')));
});

test('energy books balance for an all-wheel-drive hybrid on the time trial', () => {
  const power = { ...SYS.hyb.power, simple: false };
  const { out, sim, spec } = drive({ sys: 'hyb', power, chassis: { drive: 'all' }, trial: true });
  assert.ok(spec.awd && spec.mot, 'an AWD hybrid with its own battery');
  assert.ok(relErr(out.net, out.drag + out.roll + out.scrub + out.heat + out.loss) < 1e-9);
  // the drivetrain loss, counted on its own: engine and motor heat (with the AWD gears), accessories, regen that wasn't kept
  const own = sim.We * (1 / spec.eff - 1) + sim.Wm * (1 / spec.mot.eff - 1) + sim.accUsed + sim.regenMech - out.regen;
  assert.ok(relErr(out.loss, own) < 1e-3, `${out.loss} vs ${own}`);
  assert.ok(out.awdWh * 3600 < out.loss, 'the AWD gears are part of the drivetrain loss');
});

test('front-wheel drive is greyed out for a mid engine, with the reason', () => {
  const html = groupHtml(group, stateFor({ sys: 'gas', power: { ...POWER_PRESETS.v8.power }, chassis: { mount: 'mid' } }), {});
  assert.match(html, /data-k="front"[^>]* disabled[^>]*><b>Front-wheel drive<\/b><span>Front-wheel drive needs the engine in front<\/span>/);
});

test('the default car shows rear-wheel drive pressed, and all-wheel drive asks for twin motors', () => {
  const st = stateFor({}), html = groupHtml(group, st, buildSpec(st));
  assert.match(html, /data-k="rear" aria-pressed="true"/);
  assert.match(html, /data-k="all" aria-pressed="false" disabled[^>]*><b>All-wheel drive<\/b><span>Pick Twin motors on the Power page/);
});

test('hydrogen all-wheel drive adds a second motor on the front axle, and picking front drive moves an engine sideways', () => {
  const h = makeSpec({ sys: 'h2', chassis: { drive: 'all' } });
  assert.deepEqual(h.massItems.find(it => it.n === 'all-wheel drive'), { n: 'all-wheel drive', kg: DRIVE.h2.kg, h: DRIVE.h2.h, x: h.wb });
  const st = stateFor({ sys: 'gas', chassis: { mount: 'frontR', drive: 'all' } });
  group.pick(st, 'front');
  assert.deepEqual([st.chassis.mount, st.chassis.drive], ['frontF', null]);
});

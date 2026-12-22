// B21 (all-wheel drive): one car, one drive each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr } from './helpers.js';
import { SYS, POWER_PRESETS, DRIVE } from '../src/tuning.js';
import { GROUPS } from '../src/groups/chassis.js';
import { groupHtml } from '../src/pages.js';
import { notes } from '../src/report.js';
import { stateFor, toSaved } from '../src/builds.js';
import { GROUPS as POWER_GROUPS } from '../src/groups/power.js';
import { driveKey } from '../src/spec/chassis.js';
import { DEFAULTS } from '../src/state.js';
import { buildSpec } from '../src/sim.js';

const v8 = drive => ({ sys: 'gas', power: { ...POWER_PRESETS.v8.power }, chassis: { mount: 'frontR', drive } });
const drv = { boldness: 0.85, skill: 0.8 };
const group = GROUPS.find(g => g.key === 'chassis.drive');

// Rule 6: numbers from main before B21 (mass kg, price $, 0-100 s, sideways grip m/s², efficiency). A price brief that moves $ updates them.
// B22 (tyre load): launch grip now feels the car's weight, so the V8 (6.37 s) and the F1 2026 (4.2 s) reach 100 a little later.
const BEFORE = {
  gas: [{ sys: 'gas' }, [1278.672, 22143.04, 9.67, 8.80542, 0.26]],
  ev: [{ sys: 'ev' }, [1639.272, 30363.04, 7.57, 8.52275, 0.9]],
  hyb: [{ sys: 'hyb' }, [1327.272, 26543.04, 7.72, 8.75015, 0.34]],
  h2: [{ sys: 'h2' }, [1288.872, 44923.04, 7.02, 8.78797, 0.55]],
  v8: [{ sys: 'gas', power: { ...POWER_PRESETS.v8.power } }, [1656.568, 136618.04, 6.36, 8.42331, 0.19967]],
  f1_2026: [{ sys: 'hyb', power: { ...POWER_PRESETS.f1_2026.power } }, [1782.216, 1072643.04, 4.45, 8.31309, 0.22889]],
};
test('quick picks and engine presets keep the numbers they had before B21 (chassis.drive null)', () => {
  for (const [k, [o, want]] of Object.entries(BEFORE)) {
    const c = makeSpec({ ...o, chassis: { drive: null } });
    assert.deepEqual([+c.m.toFixed(3), +c.cost.toFixed(2), +c.t100.toFixed(4), +c.aLat.toFixed(5), +c.eff.toFixed(5)], want, k);
    assert.ok(!c.awd && !('drive' in c.costParts), k);
  }
});

test('switching to electric clears the AWD pick, and an electric build never saves it', () => {
  const st = stateFor({ sys: 'gas', chassis: { drive: 'all' } }), sysGroup = POWER_GROUPS.find(g => g.key === 'sys');
  sysGroup.pick(st, 'ev'); assert.equal(st.chassis.drive, null);
  sysGroup.pick(st, 'h2'); assert.equal(driveKey(st), 'rear', 'AWD does not come back by itself');
  assert.equal(toSaved({ ...stateFor({ sys: 'ev' }), chassis: { ...DEFAULTS.chassis, drive: 'all' } }).st.chassis.drive, null);
});

test('hydrogen AWD is slower to 100, and the note says why', () => {
  const r = drive({ sys: 'h2', chassis: { drive: 'all' } });
  assert.ok(r.spec.t100 > makeSpec({ sys: 'h2' }).t100);
  assert.ok(notes(r.out, r.spec, drv).some(n => /^The second motor added 45 kg, and the fuel cell\u2019s power, not grip, sets the launch, so 0\u2013100 went from [\d.]+ to [\d.]+ s\.$/.test(n)));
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

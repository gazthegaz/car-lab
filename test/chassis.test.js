import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr } from './helpers.js';
import { SYS, PRESETS, POWER_PRESETS, CORNER, CHASSIS, GRIP, G } from '../src/tuning.js';
import { cornerGrip, tipLimit, zeroTo100, trackH } from '../src/sim.js';
import { GROUPS, balanceText } from '../src/groups/chassis.js';
import { notes } from '../src/report.js';

// B13a (chassis and engine position). The rule cars: a 6.5 L NA V8, sport tune, standard tyres, sedan.
const v8 = mount => ({ sys: 'gas', power: { ...POWER_PRESETS.v8.power }, chassis: { mount } });
const v12 = { type: 'ice', fuel: 'gasoline', L: 6.5, layout: 'v12', asp: 'na', tune: 'sport', gearbox: 'auto8' };

test('quick picks keep their numbers on every body, on its own preset wheelbase (the truck is Long)', () => {
  for (const body of Object.keys(PRESETS)) for (const sys of Object.keys(SYS)) {
    const wb = PRESETS[body].wb || 'medium', c = makeSpec({ body, sys, chassis: { wb, bodyWb: wb } }), id = body + ' ' + sys;
    assert.ok(c.wf > 0.4 && c.wf < 0.6, `${id}: ${c.wf}`);
    assert.ok(!c.massItems.some(it => it.n === 'engine mounting' || it.n === 'body width'), id + ': no chassis mass');
    assert.equal(c.m, c.massItems.reduce((x, it) => x + it.kg, 0));
    assert.equal(c.aLat, cornerGrip(c), id + ': aLat');
    assert.equal(c.aTip, tipLimit({ ...c, track: CORNER.trackWidth }), id + ': aTip');
    assert.ok(Math.abs(c.spinAt - makeSpec({ body, sys, chassis: { wb: 'medium' } }).spinAt) < 0.01, id + ': spinAt'); // the wheelbase spin is measured from the body's own
    assert.equal(c.slideScrub, CORNER.slideScrub);
    assert.equal(c.t100, zeroTo100({ ...c, launch: GRIP.driveShare }), id + ': t100 (power-limited)');
  }
});

test('quick picks keep their time trial (one drive each on the sedan and the long truck)', () => {
  for (const [body, sys] of [['sedan', 'gas'], ['truck', 'h2']]) {
    const wb = PRESETS[body].wb || 'medium', c = makeSpec({ body, sys, chassis: { wb, bodyWb: wb } });
    const now = drive({ body, sys, trial: true }, { spec: c }).out.finishT, before = drive({ body, sys, trial: true }, { spec: { ...c, launch: GRIP.driveShare } }).out.finishT;
    assert.equal(now, before, body + ' ' + sys);
  }
});

test('the balance never takes the spin limit below CHASSIS.minSpinAt', () => {
  const c = makeSpec({ body: 'wedge', tire: 'hard', sys: 'gas', frame: 'carbon', panels: 'carbon', power: { ...v12, fuel: 'diesel', tune: 'race' }, chassis: { wb: 'short', mount: 'rear' } });
  assert.equal(c.balance, 'tail-heavy');
  assert.equal(c.spinAt, CHASSIS.minSpinAt); // without the floor it would spin before the tyres even slide
});

test('the launch note only shows when the launch grip set the 0-100 time', () => {
  const drv = { boldness: 0.85, skill: 0.8 }, launchNote = r => notes(r.out, r.spec, drv).some(n => /great launch/.test(n));
  assert.ok(launchNote(drive(v8('mid'))));
  assert.ok(!launchNote(drive({ sys: 'h2' }))); // hydrogen quick pick: rear motor, but power-limited
});

test('an engine and driver that do not fit the wheelbase fall back to the default mount; the pick is kept', () => {
  const st = { sys: 'gas', power: v12, chassis: { wb: 'short', mount: 'mid' } };
  assert.equal(makeSpec({ sys: 'gas', power: v12, chassis: st.chassis }).mount, 'frontF');
  assert.equal(st.chassis.mount, 'mid');
});

test('the default car is 47 % front, balanced', () => {
  assert.equal(balanceText(makeSpec()), 'Weight 47 % front \u00b7 53 % rear, balanced');
});

test('mid engine beats front engine with front drive on 0-100 and on the time trial', () => {
  const mid = drive({ ...v8('mid'), trial: true }), ff = drive({ ...v8('frontF'), trial: true });
  assert.ok(mid.spec.t100 < ff.spec.t100, `${mid.spec.t100} vs ${ff.spec.t100}`);
  assert.ok(mid.out.finishT < ff.out.finishT, `${mid.out.finishT} vs ${ff.out.finishT}`);
});

test('rear engine with rear drive launches hardest of the two-wheel-drive cars', () => {
  const rear = makeSpec(v8('rear')).launch;
  for (const m of ['frontF', 'frontR', 'mid']) assert.ok(rear > makeSpec(v8(m)).launch, m);
});

test('a rear-engine car spins at boldness 1.05, skill 0.8, where the front-engine car does not; the notes say why', () => {
  const drv = { boldness: 1.05, skill: 0.8 };
  const rear = drive({ ...v8('rear'), ...drv }), front = drive({ ...v8('frontF'), ...drv });
  assert.equal(rear.out.kind, 'spun');
  assert.notEqual(front.out.kind, 'spun');
  assert.ok(notes(rear.out, rear.spec, drv).some(n => /oversteer/.test(n)));
  assert.equal(rear.spec.balance, 'tail-heavy'); assert.equal(front.spec.balance, 'nose-heavy');
  assert.ok(rear.spec.spinAt < CORNER.spinAt && front.spec.spinAt > CORNER.spinAt);
});

test('energy books balance for front, mid and rear V8s and a tail-heavy car that spins', () => {
  for (const opts of [v8('frontF'), v8('mid'), v8('rear'), { ...v8('rear'), boldness: 1.05 }]) {
    const { out, sim, spec, W } = drive(opts);
    const bars = out.drag + out.roll + out.scrub + out.heat + out.loss;
    assert.ok(relErr(out.net, bars) < 1e-9, opts.chassis.mount + ': bars');
    // work at the wheels = the sinks + regen + motion and height left at the end
    const left = 0.5 * spec.m * sim.v * sim.v + spec.m * G * (trackH(out.dist) - trackH(0));
    const sinks = out.drag + out.roll + out.scrub + out.heat + sim.regenMech + left;
    assert.ok(relErr(W, sinks) < 0.005, `${opts.chassis.mount} (${out.kind}): wheels ${W} vs sinks ${sinks}`);
  }
});

test('a wide track tips later and grips more than a narrow one, but has more front area, mass and price', () => {
  const w = makeSpec({ chassis: { track: 'wide' } }), n = makeSpec({ chassis: { track: 'narrow' } });
  assert.ok(w.aTip > n.aTip && w.aLat > n.aLat);
  assert.ok(w.A > n.A && w.m > n.m && w.cost > n.cost);
});

test('a 6.5 L V12 in the middle greys out the Short wheelbase with a reason', () => {
  const st = { sys: 'gas', power: v12, chassis: { wb: 'medium', track: 'normal', mount: 'mid' } };
  const g = GROUPS.find(x => x.key === 'chassis.wb');
  assert.equal(g.off(g.table.short, st), 'Too short for this engine');
  assert.equal(g.off(g.table.medium, st), null);
});

test('a mount that does not fit the power system falls back to its own position', () => {
  assert.equal(makeSpec({ chassis: { mount: 'mid' } }).mount, 'motorR'); // electric car, engine mount picked earlier
  assert.equal(makeSpec({ power: { type: 'ev', motor: 'dual', battery: 'nmc' }, chassis: { mount: 'motorF' } }).mount, 'motorAWD');
  const g = GROUPS.find(x => x.key === 'chassis.mount'), st = { sys: 'gas', power: null };
  assert.deepEqual(Object.values(g.table).filter(e => g.only(e, st)).map(e => e.n.split(' ')[0]), ['Front', 'Front', 'Mid', 'Rear']);
});

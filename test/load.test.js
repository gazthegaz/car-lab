// B22 (tyre load): tyres grip a little less per kilo the harder they're pressed. One car, one drive each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr, DEFAULTS } from './helpers.js';
import { loadGrip, cornerSpeed, zeroTo100, buildSpec, Sim, DEFAULT_DRIVER } from '../src/sim.js';
import { brakeDec } from '../src/spec/brakes.js';
import { stateFor } from '../src/builds.js';
import { notes } from '../src/report.js';
import { CORNER, TRACK, RHO, G, POWER_PRESETS } from '../src/tuning.js';

const drv = { boldness: DEFAULTS.boldness, skill: DEFAULTS.skill };
// a heavy hybrid with a rear wing and grippy tyres, about 1,730 kg and 490 kW (like the author's car A)
const HEAVY_WING = { sys: 'hyb', power: { type: 'hybrid', fuel: 'gasoline', L: 3, layout: 'i6', asp: 'twin', tune: 'sport', gearbox: 'dct7', motorKW: 130, battKWh: 8 }, wing: 'wing', tire: 'grip', brake: 'big', wheel: 'l' };

test('loadGrip: 1 at the reference load, less for heavier cars, more for lighter ones up to the cap', () => {
  const ref = CORNER.refTireLoad * 4;
  assert.ok(Math.abs(loadGrip(ref) - 1) < 1e-12);
  assert.ok(loadGrip(ref * 1.5) < 1);
  assert.ok(loadGrip(ref * 0.75) > 1 && loadGrip(ref * 0.75) < CORNER.maxLoadBonus);
  assert.equal(loadGrip(ref * 0.3), CORNER.maxLoadBonus);
  assert.ok(Math.abs(loadGrip(ref, ref * 0.5 * G) - loadGrip(ref * 1.5)) < 1e-12, 'downforce loads the tyres like extra mass');
});

test('the same car made 50 % heavier (mass only) stops less hard on tyre-limited brakes', () => {
  const c = makeSpec();
  assert.ok(c.bdec < c.B.dec, 'the default car is tyre-limited');
  assert.ok(brakeDec({ ...c, loadF: loadGrip(c.m * 1.5) }) < c.bdec);
});

test('a light car launches harder per kilo than a heavy one on the same tyres and the same power per kilo', () => {
  const c = makeSpec({ sys: 'gas', power: { ...POWER_PRESETS.v8.power } });
  const scaled = k => ({ ...c, m: c.m * k, mi: c.mi * k, Pmax: c.Pmax * k, Fmax: c.Fmax * k, Plow: c.Plow * k, Flow: c.Flow * k, loadF: loadGrip(c.m * k) });
  // heavier cars even have less drag per kilo, so the light one wins only because its tyres grip more per kilo
  assert.ok(zeroTo100(scaled(0.7)) < zeroTo100(scaled(1.3)));
});

test('a big wing adds less corner grip than the straight (1 + downforce share)', () => {
  const c = buildSpec(stateFor({ wing: 'bigwing' })), k = TRACK.corners[0];
  const sim = new Sim(c, Infinity, null, DEFAULT_DRIVER);
  sim.x = k.at + 1; sim.v = 40; sim.step(0.001);
  const share = 0.5 * RHO * c.ClA * 40 * 40 / (c.m * G), aLatV = 40 * 40 / k.radius / sim.gripUse;
  assert.ok(aLatV > c.aLat && aLatV < c.aLat * (1 + share), `${aLatV} vs ${c.aLat * (1 + share)}`);
  // and the driver's corner speed knows it: below the B05 sum, above no wing at all
  const D = 0.5 * RHO * c.ClA / (c.m * G), q = DEFAULT_DRIVER.boldness * Math.min(c.aLat, c.aTip) * k.radius;
  const vk = cornerSpeed(c, k.radius);
  assert.ok(vk < Math.sqrt(q / (1 - q * D)) && vk > cornerSpeed({ ...c, ClA: 0 }, k.radius));
});

test('energy books balance for a heavy hybrid with a wing on the time trial', () => {
  const spec = buildSpec(stateFor(HEAVY_WING));
  const { out, sim } = drive({ trial: true }, { spec });
  assert.ok(spec.ClA > 0 && spec.mot && spec.loadF < 1, 'a heavy winged hybrid');
  assert.ok(relErr(out.net, out.drag + out.roll + out.scrub + out.heat + out.loss) < 1e-9);
  const own = sim.We * (1 / spec.eff - 1) + sim.Wm * (1 / spec.mot.eff - 1) + sim.accUsed + sim.regenMech - out.regen;
  assert.ok(relErr(out.loss, own) < 1e-3, `${out.loss} vs ${own}`);
});

test('the default car: time trial within 1 s of before B22 (115.09 s), finishes, stops before the wall and does not slide', () => {
  const { out } = drive({ trial: true });
  assert.ok(Math.abs(out.finishT - 115.09) < 1, String(out.finishT));
  assert.equal(out.kind, 'stopped');
  assert.equal(out.slides, 0);
});

test('a heavy truck gets the loaded-tyres note; a light carbon teardrop gets the light-tyres note', () => {
  const truck = drive({ body: 'truck' });
  assert.ok(notes(truck.out, truck.spec, drv).some(n => /^Your car is heavy, so each tyre carries a lot\./.test(n)));
  const light = drive({ body: 'tear', size: 50, frame: 'carbon', panels: 'carbon' });
  assert.ok(notes(light.out, light.spec, drv).some(n => /^Your car is light, so each tyre carries only a little\./.test(n)));
  assert.ok(!notes(drive().out, makeSpec(), drv).some(n => /each tyre carries/.test(n)), 'the default car gets neither');
});

test('a big-wing car with 300 kg added the What if way (mass only) does not slide on the cruise', () => {
  const c = buildSpec(stateFor({ wing: 'bigwing', tire: 'grip' }));
  const heavier = { ...c, m: c.m + 300, mi: c.mi + 300 }; // what src/whatif.js's Mass sweep drives: loadF, bdec and aLat kept from the light car
  const { out } = drive({}, { spec: heavier });
  assert.equal(out.slides, 0);
});

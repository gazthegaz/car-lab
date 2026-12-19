import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr } from './helpers.js';
import { tyreSize, radius } from '../src/spec/wheels.js';
import { GROUPS, pickWheelQuick } from '../src/groups/wheels.js';
import { trackH } from '../src/sim.js';

const W = (rim, width, aspect, mat = 'alloy') => ({ rim, width, aspect, mat });
const base = JSON.parse('{"shard":{"m":1536.76,"hcg":0.5106771649444285,"Crr":0.008404207363564085,"mu":0.75,"cost":30458.8},"sstd":{"m":1536.76,"hcg":0.5106771649444285,"Crr":0.011555785124900617,"mu":1,"cost":30558.8},"sgrip":{"m":1536.76,"hcg":0.5106771649444285,"Crr":0.01680841472712817,"mu":1.3,"cost":30858.8},"mhard":{"m":1545.76,"hcg":0.5109837490942967,"Crr":0.008,"mu":0.75,"cost":30758.8},"mstd":{"m":1545.76,"hcg":0.5109837490942967,"Crr":0.011,"mu":1,"cost":30858.8},"mgrip":{"m":1545.76,"hcg":0.5109837490942967,"Crr":0.016,"mu":1.3,"cost":31158.8},"lhard":{"m":1558.36,"hcg":0.5123772684103801,"Crr":0.00755137732583184,"mu":0.75,"cost":31258.8},"lstd":{"m":1558.36,"hcg":0.5123772684103801,"Crr":0.010383143823018779,"mu":1,"cost":31358.8},"lgrip":{"m":1558.36,"hcg":0.5123772684103801,"Crr":0.01510275465166368,"mu":1.3,"cost":31658.8}}');

test('quick picks keep their numbers (before B04): Crr, grip and price within 0.5 %; real wheel weights move mass a little', () => {
  for (const [k, old] of Object.entries(base)) {
    const c = makeSpec({ wheel: k[0], tire: k.slice(1) });
    for (const f of ['Crr', 'mu', 'cost']) assert.ok(relErr(c[f], old[f]) < 0.005, k + ' ' + f);
    // the author chose real wheel weights: Medium weighs the same, Small and Large move by about 10 kg
    assert.ok(Math.abs(c.m - old.m) < (k[0] === 'm' ? 0.01 : 12), k + ' m ' + c.m);
    assert.ok(relErr(c.hcg, old.hcg) < 0.015, k + ' hcg');
    assert.equal(c.mi, c.m, k + ': a quick-pick wheel spins like a normal one');
  }
  // real wheels lower the centre of mass a touch, so the default car is a little quicker than 115.15 s
  assert.ok(Math.abs(drive({ trial: true }).out.finishT - 115.15) < 0.1);
});

test('the size reads like a real tyre, and 205/55 R17 is 0.329 m in radius', () => {
  assert.equal(tyreSize(W(19, 245, 40)), '245/40 R19');
  assert.equal(makeSpec({ wheelC: W(19, 245, 40) }).tyre.size, '245/40 R19');
  assert.equal(makeSpec().tyre.size, '205/55 R17');
  assert.equal(radius(W(17, 205, 55)).toFixed(3), '0.329');
});

test('carbon rims: less mass, even less spinning mass, and a quicker time trial than alloy', () => {
  const o = { tire: 'grip', trial: true }, alloy = { ...o, wheelC: W(19, 245, 40) }, carbon = { ...o, wheelC: W(19, 245, 40, 'carbon') };
  const a = makeSpec(alloy), c = makeSpec(carbon);
  assert.ok(c.m < a.m && c.mi < a.mi && c.mi < c.m);
  assert.ok(drive(carbon).out.finishT < drive(alloy).out.finishT);
});

test('wider tyres grip more, roll harder and catch more air', () => {
  const thin = makeSpec({ wheelC: W(17, 205, 55) }), fat = makeSpec({ wheelC: W(17, 275, 55) });
  assert.ok(fat.mu > thin.mu && fat.Crr > thin.Crr && fat.Cd > thin.Cd);
});

test('slicks grip more than semi-slicks, and a drive wears off over $100 of rubber', () => {
  assert.ok(makeSpec({ tire: 'slick' }).mu > makeSpec({ tire: 'semi' }).mu);
  assert.ok(drive({ tire: 'slick', wheelC: W(20, 305, 30, 'forged'), trial: true }).out.tyreWear > 100);
});

test('a tall sidewall saves a learner: 205/70 R17 finishes where 205/55 R17 spins', () => {
  const learner = { skill: 0.5, boldness: 1.05, trial: true };
  assert.equal(drive({ ...learner, wheelC: W(17, 205, 70) }).out.kind, 'stopped');
  assert.equal(drive({ ...learner, wheelC: W(17, 205, 55) }).out.kind, 'spun');
});

test('energy books balance with carbon-rim slicks (spinning mass is only motion, zero at the stop)', () => {
  const { out, sim, spec, W: work } = drive({ tire: 'slick', wheelC: W(20, 305, 30, 'carbon') });
  assert.ok(spec.mi !== spec.m);
  assert.equal(trackH(0), trackH(out.dist));
  assert.ok(relErr(out.net, out.drag + out.roll + out.scrub + out.heat + out.loss) < 1e-9);
  assert.ok(relErr(work, out.drag + out.roll + out.scrub + out.heat + sim.regenMech) < 0.005);
});

test('Customise: a part copies the quick pick first; a 22-inch rim with 70 % sidewalls won\'t fit', () => {
  const st = { wheel: 'm', wheelC: null }, g = n => GROUPS.find(x => x.n === n);
  g('Tyre width').pick(st, '245');
  assert.deepEqual(st.wheelC, { rim: 17, width: 245, aspect: 55, mat: 'alloy' });
  g('Sidewall').pick(st, '70');
  assert.ok(g('Rim size').off(g('Rim size').table[22], st));
  assert.equal(g('Rim size').off(g('Rim size').table[17], st), null);
  pickWheelQuick(st, 's');
  assert.equal(st.wheelC, null);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec, relErr } from './helpers.js';
import { tyreSize, radius } from '../src/spec/wheels.js';
import { GROUPS, pickWheelQuick } from '../src/groups/wheels.js';
import { trackH } from '../src/sim.js';

const W = (rim, width, aspect, mat = 'alloy') => ({ rim, width, aspect, mat });
const base = JSON.parse('{"shard":{"m":1623.159364,"hcg":0.4865643381947059,"Crr":0.008401507890952209,"mu":0.75,"cost":29963.036},"sstd":{"m":1623.159364,"hcg":0.4865643381947059,"Crr":0.011552073350059287,"mu":1,"cost":30063.036},"sgrip":{"m":1623.159364,"hcg":0.4865643381947059,"Crr":0.016803015781904417,"mu":1.3,"cost":30363.036},"mhard":{"m":1639.272062,"hcg":0.4869588079250141,"Crr":0.008009844371415947,"mu":0.75,"cost":30263.036},"mstd":{"m":1639.272062,"hcg":0.4869588079250141,"Crr":0.011013536010696925,"mu":1,"cost":30363.036},"mgrip":{"m":1639.272062,"hcg":0.4869588079250141,"Crr":0.016019688742831894,"mu":1.3,"cost":30663.036},"lhard":{"m":1662.306506,"hcg":0.4892751018774512,"Crr":0.007551660525491867,"mu":0.75,"cost":30763.036},"lstd":{"m":1662.306506,"hcg":0.4892751018774512,"Crr":0.010383533222551316,"mu":1,"cost":30863.036},"lgrip":{"m":1662.306506,"hcg":0.4892751018774512,"Crr":0.015103321050983734,"mu":1.3,"cost":31163.036}}');

test('quick picks keep their numbers (before B04): Crr, grip and price within 0.5 %; real wheel weights move mass a little', () => {
  for (const [k, old] of Object.entries(base)) {
    const c = makeSpec({ wheel: k[0], tire: k.slice(1) });
    for (const f of ['Crr', 'mu', 'cost']) assert.ok(relErr(c[f], old[f]) < 0.005, k + ' ' + f);
    // the author chose real wheel weights: Medium weighs the same, Small and Large move by about 10 kg
    assert.ok(Math.abs(c.m - old.m) < (k[0] === 'm' ? 0.01 : 12), k + ' m ' + c.m);
    assert.ok(relErr(c.hcg, old.hcg) < 0.015, k + ' hcg');
    assert.equal(c.mi, c.m, k + ': a quick-pick wheel spins like a normal one');
  }
  // real wheels lower the centre of mass a touch, so the default car is a little quicker
  assert.ok(Math.abs(drive({ trial: true }).out.finishT - 115.26) < 0.1);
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

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, makeSpec } from './helpers.js';
import { MATERIAL } from '../src/tuning.js';

test('an all-steel car weighs what it always did (300 kg of frame and interior)', () => {
  const c = makeSpec();
  assert.ok(Math.abs(c.frameM - 190) < 1e-9);
  assert.ok(Math.abs(c.m - makeSpec({ frame: 'steel', panels: 'steel' }).m) < 1e-9);
});

test('carbon fibre: much lighter, much pricier', () => {
  const steel = makeSpec(), carbon = makeSpec({ frame: 'carbon', panels: 'carbon' });
  assert.ok(steel.m - carbon.m > 300, `saves ${steel.m - carbon.m} kg`);
  assert.ok(carbon.cost - steel.cost > 30000, `costs ${carbon.cost - steel.cost} more`);
});

test('every material is lighter than steel, and lighter costs more per kg', () => {
  for (const [k, v] of Object.entries(MATERIAL)) if (k !== 'steel') {
    assert.ok(v.mul < 1, k);
    assert.ok(v.costPerKg > MATERIAL.steel.costPerKg, k);
  }
});

test('a lighter body uses less energy on the same drive', () => {
  assert.ok(drive({ frame: 'carbon', panels: 'carbon' }).out.net < drive({}).out.net);
});

test('the price is the sum of its parts, and bigger batteries cost more', () => {
  const c = makeSpec();
  assert.ok(Math.abs(Object.values(c.costParts).reduce((a, b) => a + b) - c.cost) < 1e-6);
  assert.ok(makeSpec({ size: 100 }).cost > makeSpec({ size: 50 }).cost);
  assert.ok(makeSpec({ susp: 'race' }).cost > makeSpec({ susp: 'soft' }).cost);
});

test('the drive cost is the energy used times its price', () => {
  const { out, spec } = drive({});
  assert.ok(Math.abs(out.fillCost - out.net / 3.6e6 * spec.price) < 1e-9);
  assert.ok(out.fillCost > 0 && out.fillCost < 2, `${out.fillCost} dollars`);
});

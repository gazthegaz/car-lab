// B15 compare: two builds side by side, measured on the same two hidden tests. One car each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildOf, compareRows } from '../src/compare.js';
import { energyBars } from '../src/report.js';
import { stateFor } from '../src/builds.js';

const row = (rows, k) => rows.find(r => r.k === k);
const lab = buildOf(stateFor({}), 'lab sedan'); // the default car

test('the default car against itself: no change in any row', () => {
  const rows = compareRows(lab, buildOf(stateFor({}), 'again'));
  for (const r of rows) { assert.equal(r.change, '', r.n); assert.equal(r.changed, false, r.n); assert.equal(r.better, null, r.n); }
});

test('sport tyres: about 8.4 s faster on the time trial (better), and $300 dearer (worse)', () => {
  const rows = compareRows(lab, buildOf(stateFor({ tire: 'grip' }), 'sport tyres'));
  const t = row(rows, 'trial'), p = row(rows, 'cost');
  const dt = -Number(t.change.replace(/[^\d.]/g, ''));
  assert.ok(t.change.startsWith('\u2212') && Math.abs(dt + 8.4) < 1, 'trial change ' + t.change);
  assert.equal(t.better, true); assert.equal(t.changed, true);
  assert.equal(p.change, '+$300'); assert.equal(p.better, false);
});

test('gasoline (A) against the default electric car (B): less energy at 90 km/h is better, and the power changed', () => {
  const rows = compareRows(buildOf(stateFor({ sys: 'gas' }), 'gas'), lab);
  assert.equal(row(rows, 'whkm').better, true);
  assert.equal(row(rows, 'P').changed, true);
});

test('energyBars: the run that used twice the energy has a bar twice as long', () => {
  const run = k => ({ drag: 100 * k, roll: 50 * k, scrub: 0, heat: 30 * k, loss: 20 * k, regen: 0 }); // J
  const h = energyBars([[run(2), 'B', 'motor'], [run(1), 'A', 'motor']]);
  const w = [...h.matchAll(/\* ([\d.]+)\)/g)].map(m => Number(m[1]));
  assert.deepEqual(w, [1, 0.5]);
});

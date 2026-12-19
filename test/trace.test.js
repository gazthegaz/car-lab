import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, relErr } from './helpers.js';
import { TRACK, TRACE_EVERY_M } from '../src/tuning.js';
import { DEFAULTS } from './helpers.js';
import { STATS, labRun, labSpec } from '../src/report.js';

const MODES = ['drive', 'coast', 'brake', 'regen'];

test('the speed trace has one sample every 10 m, each with a known mode', () => {
  const { out } = drive();
  assert.ok(Math.abs(out.trace.length - out.dist / TRACE_EVERY_M) <= 1, `${out.trace.length} samples for ${out.dist} m`);
  for (const s of out.trace) assert.ok(MODES.includes(s.mode) && s.v >= 0, JSON.stringify(s));
});

test("the trace's slowest point in each corner matches the corner speed", () => {
  const { out } = drive();
  TRACK.corners.forEach((k, i) => {
    const inK = out.trace.filter((s, j) => (j + 1) * TRACE_EVERY_M >= k.at && (j + 1) * TRACE_EVERY_M <= k.at + k.len);
    assert.ok(inK.length > 0, `${k.n}: no samples`);
    const lo = Math.min(...inK.map(s => s.v));
    assert.ok(Math.abs(lo - out.cornerV[i]) * 3.6 < 1, `${k.n}: trace ${lo * 3.6} vs corner ${out.cornerV[i] * 3.6} km/h`);
  });
});

test('recording the trace keeps the energy books balanced', () => {
  const { out } = drive({ trial: true });
  assert.ok(out.trace.length > 0);
  assert.ok(relErr(out.net, out.drag + out.roll + out.scrub + out.heat + out.loss) < 1e-9);
});

// B12b: the lab sedan, the default car driven the same way, is the quiet reference under the results
test('the lab-sedan reference run for the default car gives the same Wh per km as the run itself', () => {
  const { out, spec } = drive();
  const L = labRun(DEFAULTS.vc / 3.6, { boldness: DEFAULTS.boldness, skill: DEFAULTS.skill });
  assert.equal(labSpec().cost, spec.cost);
  assert.ok(Math.abs(L.whkm - out.whkm) < 0.5, `lab ${L.whkm} vs run ${out.whkm} Wh/km`);
  assert.equal(labRun(DEFAULTS.vc / 3.6, { boldness: DEFAULTS.boldness, skill: DEFAULTS.skill }), L, 'the second ask comes from the cache');
});

test('four result tiles, and the time tile names the lab sedan or says this is it', () => {
  const { out, spec } = drive({ trial: true });
  const L = labRun(Infinity, { boldness: DEFAULTS.boldness, skill: DEFAULTS.skill });
  const tiles = STATS.map(m => m(out, spec, { best: 113.8, lab: { o: L, same: false } })).filter(x => x);
  assert.equal(tiles.length, 4);
  assert.deepEqual(tiles[0].sub, ['best 113.8 s', 'lab sedan ' + L.finishT.toFixed(1) + ' s']);
  assert.equal(STATS[0](out, spec, { best: null, lab: { o: L, same: true } }).sub[1], 'this is the lab sedan');
});

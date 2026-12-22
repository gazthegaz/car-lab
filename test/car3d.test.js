// The 3D car: made from the side drawing, for looks only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slices, build3d, render3d, picture } from '../src/car3d.js';
import { analyze, presetPx } from '../src/body.js';
import { CAR3D, PRESETS } from '../src/tuning.js';

const look = (info, o = {}) => ({ info, color: '#0b7a9c', floor: 0.2, track: 1.6, tyre: 0.225, r: 0.33, seat: 2, wing: 'none', aero: [], ...o });
const area = S => S.reduce((a, s) => a + s.spans.reduce((b, q) => b + ((q.ta - q.ba) + (q.tb - q.bb)) / 2 * (s.xb - s.xa), 0), 0);

test('the slices add up to exactly the area of the drawing, for every body and for one with an open mouth', () => {
  for (const k of Object.keys(PRESETS)) { const a = analyze(presetPx(k)); assert.ok(Math.abs(area(slices(a.m)) - a.area) < 1e-6, k); }
  const mouth = analyze([[100, 280], [500, 280], [500, 250], [400, 230], [500, 210], [500, 180], [100, 180]]);
  const S = slices(mouth.m); assert.ok(Math.abs(area(S) - mouth.area) < 1e-6);
  assert.equal(S[S.length - 1].spans.length, 2, 'the mouth stays open: an upper and a lower jaw');
});

test('the 3D sedan is as long, as high and as wide as the real one', () => {
  const a = analyze(presetPx('sedan')), { tris } = build3d(look(a)), at = k => tris.flatMap(t => [t.p[k], t.p[k + 3], t.p[k + 6]]);
  assert.ok(tris.every(t => t.p.every(Number.isFinite)));
  assert.ok(Math.abs(Math.max(...at(0)) - a.L) < 0.05 && Math.abs(Math.max(...at(1)) - (a.H + 0.2)) < 0.01);
  assert.ok(Math.abs(Math.max(...at(2)) - (1.6 + 0.225) / 2) < 0.06);
});

test('every body fits in the picture from every side, with every wing', () => {
  for (const k of Object.keys(PRESETS)) for (const yaw of [0, 0.7, 1.6, -0.7]) {
    const pic = render3d(build3d(look(analyze(presetPx(k)), { wing: 'bigwing' })), { yaw, pitch: CAR3D.pitch }, picture());
    let n = 0, edge = 0; pic.near.forEach((v, i) => { if (!v) return; n++; const x = i % pic.w, y = Math.floor(i / pic.w); if (!x || !y || x === pic.w - 1 || y === pic.h - 1) edge++; });
    assert.ok(n > 1500, k + ' is big enough to see'); assert.equal(edge, 0, k + ' is cut off');
  }
});

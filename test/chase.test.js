// The chase view: the 3D road and the car on it. Looks only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { course3d, drawChase, pose, walk } from '../src/chase.js';
import { build3d, picture } from '../src/car3d.js';
import { analyze, presetPx } from '../src/body.js';
import { CHASE, TRACK } from '../src/tuning.js';
import { makeSpec } from './helpers.js';

const mesh = build3d({ info: analyze(presetPx('sedan')), color: '#0b7a9c', floor: 0.2, track: 1.6, tyre: 0.225, r: 0.33, seat: 2, wing: 'none', aero: [] });

test('walking the course goes 1 m for every metre, and a right-hand bend turns right (z grows)', () => {
  const at = walk(TRACK), k = TRACK.corners[0], [x0, z0] = at(100), [x1, z1] = at(101);
  assert.ok(Math.abs(Math.hypot(x1 - x0, z1 - z0) - 1) < 1e-6);
  assert.equal(k.dir, 'right'); assert.ok(at(k.at + k.len)[1] > at(k.at)[1] + 10);
});

test('the car is whole and in the lower middle of the picture on the straight, in the hairpin, on the hill and at the wall', () => {
  const world = course3d(TRACK, CHASE.day), scene = picture(CHASE.w, CHASE.h), car = picture(CHASE.w, CHASE.h);
  for (const x of [0, 1000, 1840, 2400, TRACK.length]) {
    drawChase(world, mesh, x, { lean: 0, nose: 0 }, '', 0, scene, car);
    let n = 0, sum = 0, edge = 0; car.near.forEach((v, i) => { if (!v) return; const X = i % car.w, Y = Math.floor(i / car.w); n++; sum += X; if (!X || X === car.w - 1 || !Y || Y === car.h - 1) edge++; });
    assert.ok(n > 500 && !edge, `x ${x}: ${n} dots, ${edge} on the edge`);
    assert.ok(Math.abs(sum / n - car.w / 2) < 12, `x ${x}: the car is in the middle`);
    assert.ok(scene.near[(car.h - 1) * car.w + car.w / 2] > 0, `x ${x}: there is road under the camera`);
  }
});

test('the body leans out of the bend, and the nose dips under braking', () => {
  const c = makeSpec(), s = { done: false, corner: 0, track: TRACK, alat: 6, mode: 'brake', v: 20 };
  assert.ok(pose(s, c).lean < 0, 'a right-hand bend leans the body to the left'); assert.ok(pose(s, c).nose < 0);
  assert.deepEqual(pose(null, c), { lean: 0, nose: 0 });
});

test('no flicker: when the road passes quickly the stripes, trees and signs melt instead of flashing', () => {
  const world = course3d(TRACK, CHASE.day), car = picture(CHASE.w, CHASE.h);
  const change = speed => { // how much the picture changes over half a grass stripe pattern (8 m), at this speed on screen (m/s)
    const [a, b] = [200, 208].map(x => { const p = picture(CHASE.w, CHASE.h); drawChase(world, mesh, x, { lean: 0, nose: 0 }, '', 0, p, car, speed); return p.rgba; });
    let sum = 0; for (let i = 1; i < a.length; i += 4) sum += Math.abs(a[i] - b[i]); return sum / (CHASE.w * CHASE.h);
  };
  assert.ok(change(160) < 0.6 * change(0), `${change(160).toFixed(1)} against ${change(0).toFixed(1)}`); // 160 m/s: 145 km/h at the x4 sim speed
});

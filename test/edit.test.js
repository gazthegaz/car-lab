// B19: editing the body outline with dots (src/edit.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { simplify, simplifyInfo, maxDeviation, segDist, removeDot, addDot, moveDot, pushUndo, nearestDot, nearestSegment } from '../src/edit.js';
import { analyze, presetPx, smoothStroke, sitOnFloor } from '../src/body.js';
import { EDIT, PRESETS } from '../src/tuning.js';

test('a 120-point smoothed ellipse simplifies to between 6 and 24 dots, every point close to the new line', () => {
  const e = [];
  for (let i = 0; i < 120; i++) { const a = 2 * Math.PI * i / 120; e.push([380 + 200 * Math.cos(a) + (i % 3) * 0.7, 200 + 60 * Math.sin(a)]); }
  const s = sitOnFloor(smoothStroke(e)), { px, tol } = simplifyInfo(s, EDIT.maxDots, EDIT.simplifyPx, EDIT.minDots);
  assert.ok(px.length <= EDIT.maxDots && px.length >= EDIT.minDots, px.length + ' dots');
  assert.ok(maxDeviation(s, px) <= tol + 1e-9, 'worst ' + maxDeviation(s, px) + ' px vs tolerance ' + tol);
});

test('the sedan preset comes through simplify unchanged', () => {
  const p = presetPx('sedan');
  assert.equal(PRESETS.sedan.p.length, 10);
  assert.deepEqual(simplify(p, EDIT.maxDots, EDIT.simplifyPx, EDIT.minDots), p);
});

test('removeDot refuses below the minimum: the brick keeps its 4 corners', () => {
  const b = presetPx('brick'), min = Math.min(EDIT.minDots, b.length);
  assert.equal(removeDot(b, 0, min), null);
  assert.equal(b.length, 4);
});

test('addDot puts the new dot on the chosen segment', () => {
  const b = presetPx('brick'), mid = [(b[1][0] + b[2][0]) / 2, (b[1][1] + b[2][1]) / 2], out = addDot(b, 1, mid);
  assert.equal(out.length, 5);
  assert.deepEqual(out[2], mid);
  assert.ok(segDist(out[2], b[1], b[2]) < 1e-9);
  assert.equal(nearestSegment(b, [mid[0] + 3, mid[1]], 12).i, 1);
  assert.equal(nearestDot(b, [b[2][0] + 2, b[2][1] - 2], 10), 2);
});

test('moving the teardrop\u2019s tail up 30 px changes R and Cd; moving it back gives the same Cd exactly', () => {
  const t = presetPx('tear'), a0 = analyze(t);
  let tail = 0; t.forEach((p, i) => { if (p[0] < t[tail][0]) tail = i; }); // the dot furthest back
  const up = moveDot(t, tail, [t[tail][0], t[tail][1] - 30]), a1 = analyze(up);
  assert.notEqual(a1.R, a0.R);
  assert.notEqual(a1.Cd, a0.Cd);
  assert.equal(analyze(moveDot(up, tail, t[tail])).Cd, a0.Cd);
});

test('an unedited preset gives exactly the same analyze numbers', () => {
  const p = presetPx('sedan');
  assert.deepEqual(analyze(simplify(p, EDIT.maxDots, EDIT.simplifyPx, EDIT.minDots)), analyze(p));
});

test('the undo stack keeps the last 30 outlines, dropping the oldest', () => {
  let s = [];
  for (let i = 0; i < 35; i++) s = pushUndo(s, [[i, 0]], EDIT.undo);
  assert.equal(s.length, 30);
  assert.deepEqual(s[0], [[5, 0]]);
  assert.deepEqual(s[29], [[34, 0]]);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, presetPx, smoothStroke } from '../src/body.js';
import { AERO } from '../src/tuning.js';

const cd = key => analyze(presetPx(key)).Cd;

test('a brick has a higher Cd than a teardrop', () => {
  assert.ok(cd('brick') > cd('tear'), `brick ${cd('brick')} vs teardrop ${cd('tear')}`);
  assert.ok(cd('brick') > 2 * cd('tear'), 'shape should matter a lot, not a little');
});

test('presets rank from slippery to blunt: teardrop < sedan < wedge < brick', () => {
  assert.ok(cd('tear') < cd('sedan'));
  assert.ok(cd('sedan') < cd('wedge'));
  assert.ok(cd('wedge') < cd('brick'));
});

test('Cd stays inside the range the formula allows', () => {
  const lo = AERO.cdBase, hi = AERO.cdBase + AERO.cdFront + AERO.cdRear;
  for (const k of ['sedan', 'brick', 'wedge', 'tear', 'truck']) {
    const c = cd(k);
    assert.ok(c >= lo && c <= hi, `${k}: ${c}`);
  }
});

test('a brick is fully blunt front and back: F = R = 1, Cd = base + front + rear', () => {
  const a = analyze(presetPx('brick'));
  assert.equal(a.F, 1);
  assert.equal(a.R, 1);
  assert.ok(Math.abs(a.Cd - (AERO.cdBase + AERO.cdFront + AERO.cdRear)) < 1e-12);
});

test('size and area come out in metres: the 4 m x 1.4 m brick', () => {
  const a = analyze(presetPx('brick'));
  assert.ok(Math.abs(a.L - 4) < 1e-9);
  assert.ok(Math.abs(a.H - 1.4) < 1e-9);
  assert.ok(Math.abs(a.area - 5.6) < 1e-9);
  assert.ok(Math.abs(a.A - 1.4 * AERO.frontalWidth) < 1e-9);
});

test('drawing direction does not matter (clockwise or anticlockwise)', () => {
  const px = presetPx('sedan');
  const fwd = analyze(px), back = analyze(px.slice().reverse());
  assert.ok(Math.abs(fwd.Cd - back.Cd) < 1e-12);
  assert.ok(Math.abs(fwd.area - back.area) < 1e-9);
});

test('a hand-drawn wobbly brick, once smoothed, is still blunter than a teardrop', () => {
  // walk around a 3 m x 1.2 m box in 10 px steps with a little wobble
  const pts = [], box = [[200, 280], [500, 280], [500, 160], [200, 160]];
  for (let s = 0; s < 4; s++) {
    const [x0, y0] = box[s], [x1, y1] = box[(s + 1) % 4], n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 10);
    for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n + Math.sin(i) * 2, y0 + (y1 - y0) * i / n + Math.cos(i) * 2]);
  }
  const drawn = analyze(smoothStroke(pts));
  assert.ok(drawn.Cd > cd('tear') + 0.2, `drawn brick Cd ${drawn.Cd}`);
});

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

/* ---------- B13b: hard points and snap ---------- */
import { hardOf, snap, sitOnFloor, STAGE } from '../src/body.js';
import { HARD, CORNER } from '../src/tuning.js';

const car = (o = {}) => ({ sys: 'ev', size: 80, wheel: 'm', power: null, chassis: { wb: 'medium' }, ...o });
const gas = (L, layout, mount) => car({ sys: 'gas', power: { type: 'ice', fuel: 'gasoline', L, layout, asp: 'na', tune: 'road', gearbox: 'auto8', mount } });
/* an outline in chassis metres (x from the rear axle, y up from the floor) as stage px */
const onStage = (hard, pts) => pts.map(([x, y]) => [hard.ox + x * 100, STAGE.ground - (CORNER.clearance + y) * 100]);
/* the highest point of an outline (px) between x0 and x1, m above the ground */
const topIn = (hard, px, x0, x1) => Math.max(...px.map(([X, Y]) => [(X - hard.ox) / 100, (STAGE.ground - Y) / 100]).filter(([x]) => x >= x0 && x <= x1).map(([, y]) => y));
const flat = hard => onStage(hard, [[-0.8, 0], [3.6, 0], [3.6, 0.3], [-0.8, 0.3]]); // 30 cm tall, 4.4 m long
/* a low-bonnet coupe: bonnet 65 cm above the floor */
const coupe = hard => onStage(hard, [[-0.8, 0], [3.6, 0], [3.6, 0.65], [2.2, 0.65], [1.6, 1.3], [0.6, 1.3], [-0.8, 0.8]]);

test('the four old presets fit the default car untouched: same points, same Cd', () => {
  for (const k of ['sedan', 'brick', 'tear', 'truck']) {
    const hard = hardOf(car({ chassis: { wb: k === 'truck' ? 'long' : 'medium' } })), r = snap(presetPx(k), hard);
    assert.deepEqual(r.px, presetPx(k), k);
    assert.equal(r.moved.length, 0, k);
  }
});

test('a drawing that clears everything comes back point for point', () => {
  // a hand-drawn 4 m x 1.4 m box over the wheels, wobbly, then smoothed
  const pts = [], box = [[180, 280], [580, 280], [580, 140], [180, 140]];
  for (let s = 0; s < 4; s++) {
    const [x0, y0] = box[s], [x1, y1] = box[(s + 1) % 4], n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 10);
    for (let i = 0; i < n; i++) pts.push([x0 + (x1 - x0) * i / n + Math.sin(i) * 2, y0 + (y1 - y0) * i / n + Math.cos(i) * 2]);
  }
  const hard = hardOf(car()), px = sitOnFloor(smoothStroke(pts));
  assert.deepEqual(snap(px, hard).px, px);
});

test('a 30 cm tall car snaps up over the driver\u2019s head, and says so', () => {
  const hard = hardOf(car()), head = hard.shapes.find(s => s.id === 'head'), r = snap(flat(hard), hard);
  assert.ok(topIn(hard, r.px, head.x0, head.x1) >= head.y1 + HARD.margin - 1e-9);
  assert.ok(r.moved.some(m => m.id === 'head' && m.kind === 'up'));
});

test('the wheels sit at the chassis axles', () => {
  const hard = hardOf(car()), a = analyze(snap(flat(hard), hard).px, hard.axlesPx);
  assert.ok(Math.abs(a.axles.front - a.axles.rear - hard.wb) < 1e-9);
});

test('a 6.5 L V12 needs a longer engine bay than a 2.0 L inline 4', () => {
  const bay = s => { const e = hardOf(s).shapes.find(q => q.id === 'engine'); return e.x1 - e.x0; };
  assert.ok(bay(gas(6.5, 'v12', 'frontR')) > bay(gas(2.0, 'i4', 'frontR')));
});

test('a flat 6 fits under a low bonnet that an inline 6 pushes up', () => {
  const f6 = hardOf(gas(3.0, 'f6', 'frontR')), i6 = hardOf(gas(3.0, 'i6', 'frontR'));
  assert.equal(snap(coupe(f6), f6).moved.length, 0);
  assert.ok(snap(coupe(i6), i6).moved.some(m => m.id === 'engine'));
});

test('an electric car needs a higher roof than a petrol one: the battery raises the seat', () => {
  const ev = hardOf(car()), pet = hardOf(car({ sys: 'gas' }));
  assert.ok(analyze(snap(flat(ev), ev).px).H > analyze(snap(flat(pet), pet).px).H);
});

test('changing engines snaps from the kid\u2019s own line, so it never ratchets', () => {
  const i6 = hardOf(gas(3.0, 'i6', 'frontR')), f6 = hardOf(gas(3.0, 'f6', 'frontR')), kid = coupe(f6);
  const [a, b, c, d] = [i6, f6, i6, f6].map(h => snap(kid, h).px);
  assert.notDeepEqual(a, b, 'the tall inline 6 should push the bonnet up');
  assert.deepEqual(a, c);
  assert.deepEqual(b, d);
  assert.deepEqual(d, kid, 'back on the flat 6, the drawing is just as drawn');
});

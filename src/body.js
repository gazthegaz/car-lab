// Body outline analysis. Pure functions: no DOM, safe to test in Node.
// Screen space: 100 px = 1 m, y grows downward.
// B13b: hardPoints(layout, picks) lists the solid things inside the car; snap(stroke, hard) pushes the outline out to clear them.
import { AERO, PRESETS, HARD, CHASSIS, CORNER, LAYOUT, MOUNT } from './tuning.js';
import { layout } from './spec/chassis.js';
import { powerPicks, powerUnit } from './spec/power.js';
import { radius, wheelOf } from './spec/wheels.js';

/* the drawing stage, px (100 px = 1 m): the middle of the wheelbase sits at x = mid, the ground at y = ground */
export const STAGE = { w: 760, mid: 380, ground: 300 };

/* two passes of a [1,2,1] moving average around the closed stroke */
export function smoothStroke(s) {
  for (let k = 0; k < 2; k++) {
    const t = s;
    s = t.map((p, i) => { const a = t[(i + t.length - 1) % t.length], b = t[(i + 1) % t.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  }
  return s;
}

/* axlesPx: the canvas x of the rear and front axles (B13b). Without it the wheels sit at 22 % and 78 % of the length.
   gap: how far the lowest point sits above the floor line, m (the sedan's belly is 5 cm up; drawings sit on it) */
export function analyze(px, axlesPx) {
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
  for (const [x, y] of px) { minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y); }
  let m = px.map(([x, y]) => [(x - minx) / 100, (maxy - y) / 100]);
  const n = m.length; let A2 = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; A2 += m[i][0] * m[j][1] - m[j][0] * m[i][1]; }
  if (A2 < 0) { m = m.slice().reverse(); A2 = -A2; }
  const L = (maxx - minx) / 100, H = (maxy - miny) / 100; let F = 0, R = 0;
  for (let i = 0; i < n; i++) {
    const a = m[i], b = m[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const nx = dy / len, ady = Math.abs(dy);
    if (nx > 0) F += nx * nx * ady; else R += Math.pow(Math.min(1, AERO.rearSteepness * -nx), 2) * ady;
  }
  F = Math.min(1, F / H); R = Math.min(1, R / H);
  const axles = axlesPx ? { rear: (axlesPx.rear - minx) / 100, front: (axlesPx.front - minx) / 100 } : { rear: 0.22 * L, front: 0.78 * L };
  const gap = axlesPx ? Math.max(0, (STAGE.ground - CORNER.clearance * 100 - maxy) / 100) : 0;
  return { m, minx, maxx, miny, maxy, L, H, area: A2 / 2, F, R, Cd: AERO.cdBase + AERO.cdFront * F ** AERO.cdCurve + AERO.cdRear * R ** AERO.cdCurve, A: H * AERO.frontalWidth, axles, gap };
}

/* a preset's outline on the stage, its middle over the middle of the wheelbase, sitting on the floor line */
export function presetPx(key) {
  const p = PRESETS[key].p; let L = 0; for (const q of p) L = Math.max(L, q[0]);
  const ox = STAGE.mid - L * 50, floor = STAGE.ground - CORNER.clearance * 100;
  return p.map(([x, y]) => [ox + x * 100, floor - y * 100]);
}

/* ---------- B13b: hard points ----------
   Metres: x forward from the rear axle, y up from the ground.
   Each shape: { id, part (for sentences), your (for "Your … didn't fit"), label (on the ghost, or null), kind, force }.
   kind 'box': x0..x1, y0..y1. 'arch': the top half of a circle (cx, cy, R): the body must cover it.
   'round': a whole circle (it only pushes the body up, so a curved underside is kept). force false: drawn only (a motor inside its wheel never pushes the body). */

/* the engine block's height, m (CHASSIS.eng gives its size s) */
export function engineHeight(p) {
  const s = Math.cbrt(p.L / LAYOUT[p.layout].count / CHASSIS.eng.refLPerCyl);
  return HARD.engH[p.layout[0]] * s;
}

/* lay: B13a's layout(state). picks: { power: the power picks, kWh: energy stored, kWh; r: wheel radius, m }. */
export function hardPoints(lay, picks) {
  const H = HARD, M = H.margin, p = picks.power, r = picks.r, wb = lay.wb, floor = CORNER.clearance, shapes = [];
  const add = o => shapes.push({ force: true, label: null, ...o });
  const box = (id, part, your, label, x0, x1, y0, y1) => add({ id, part, your, label, kind: 'box', x0, x1, y0, y1 });
  add({ id: 'rearWheel', part: 'the back wheels', your: 'Your wheels', kind: 'arch', cx: 0, cy: r, R: r + M });
  add({ id: 'frontWheel', part: 'the front wheels', your: 'Your wheels', kind: 'arch', cx: wb, cy: r, R: r + M });
  let raise = 0; // an electric car's battery slab lifts the seat
  const kWh = Math.round(picks.kWh);
  if (p.type === 'ev') {
    const h = H.slabBase + picks.kWh / H.slabKWhPerM; raise = h - H.slabBase;
    box('battery', 'the ' + kWh + ' kWh battery', 'Your ' + kWh + ' kWh battery', 'battery ' + kWh + ' kWh', H.slabEnd, wb - H.slabEnd, floor, floor + h);
  }
  const hx = lay.driver.x, hy = H.hip + raise;
  box('head', 'the driver\u2019s head', 'The driver\u2019s head', null, hx - H.headBack, hx, hy, hy + H.head);
  box('legs', 'the driver\u2019s legs', 'The driver\u2019s legs', 'driver', hx, hx + H.legs, hy, H.knee + raise);
  if (p.type === 'ice' || p.type === 'hybrid') {
    const name = p.L.toFixed(1) + ' L ' + LAYOUT[p.layout].n, eh = engineHeight(p), cy = CORNER.powertrainHeight + LAYOUT[p.layout].dh;
    box('engine', 'the ' + name, 'Your ' + name, name, lay.engine.back, lay.engine.front, cy - eh / 2, cy + eh / 2);
    const tl = H.tankBase + picks.kWh / H.tankKWhPerM, tx = lay.store.x;
    box('tank', 'the fuel tank', 'Your fuel tank', 'fuel tank', tx - tl / 2, tx + tl / 2, floor, floor + H.tankH);
    if (p.type === 'hybrid') { // under the back seat; a mid or rear engine leaves no back seat, so under the driver's seat
      const bx = MOUNT[lay.mount].eng.axle === 'front' ? hx - CHASSIS.seatBack - H.hybL / 2 : hx;
      box('hybBatt', 'the hybrid battery', 'Your hybrid battery', 'hybrid battery', bx - H.hybL / 2, bx + H.hybL / 2, floor, floor + H.hybH);
    }
  }
  if (p.type === 'h2') {
    box('h2Tunnel', 'the hydrogen tank', 'Your hydrogen tank', 'hydrogen', wb / 2 - H.h2TunnelL / 2, wb / 2 + H.h2TunnelL / 2, floor, floor + H.h2TunnelH);
    add({ id: 'h2Round', part: 'the round hydrogen tank', your: 'Your hydrogen tank', label: 'hydrogen', kind: 'round', cx: 0, cy: H.h2RoundY, R: H.h2Round[p.tank] / 2 });
  }
  if (p.type === 'ev' || p.type === 'h2') {
    const ax = lay.mount === 'motorAWD' ? [0, wb] : lay.mount === 'motorF' ? [wb] : [0];
    ax.forEach((cx, i) => add({ id: 'motor' + i, part: 'the motor', kind: 'round', cx, cy: r, R: H.motorD / 2, force: false, label: 'motor' }));
  }
  const ox = STAGE.mid - wb * 50;
  return { wb, ox, floor, shapes, axlesPx: { rear: ox, front: ox + wb * 100 } };
}

/* the hard points for a state's picks (power, size, wheels, chassis) */
export function hardOf(state) {
  const p = powerPicks(state);
  return hardPoints(layout(state), { power: p, kWh: powerUnit(p, state.size).capKWh, r: radius(wheelOf(state)) });
}

/* how high and how low the body must reach at x, m: { hi, lo, hiBy, loBy } (null where nothing needs it).
   lo only counts when it is above the floor (a raised seat, a tank off the floor). */
function need(hard, x) {
  const M = HARD.margin; let hi = null, lo = null, hiBy = null, loBy = null;
  for (const s of hard.shapes) {
    if (!s.force) continue;
    let t, b;
    if (s.kind === 'box') {
      if (x < s.x0 - M || x > s.x1 + M) continue;
      t = s.y1 + M; b = s.y0 - M;
    } else {
      const R = s.kind === 'arch' ? s.R : s.R + M, dx = x - s.cx; // an arch's R already has the margin
      if (Math.abs(dx) > R) continue;
      t = s.cy + Math.sqrt(R * R - dx * dx); b = null;
    }
    if (hi === null || t > hi) { hi = t; hiBy = s; }
    if (b !== null && b > hard.floor + 1e-9 && (lo === null || b < lo)) { lo = b; loBy = s; }
  }
  return { hi, lo, hiBy, loBy };
}

/* the x range the hard points need covered, m */
function needRange(hard) {
  const M = HARD.margin; let a = 1e9, b = -1e9;
  for (const s of hard.shapes) {
    if (!s.force) continue;
    const [x0, x1] = s.kind === 'box' ? [s.x0 - M, s.x1 + M] : [s.cx - s.R - (s.kind === 'arch' ? 0 : M), s.cx + s.R + (s.kind === 'arch' ? 0 : M)];
    a = Math.min(a, x0); b = Math.max(b, x1);
  }
  return [a, b];
}

/* where a closed outline crosses the upright line at x: its top and bottom (null if it doesn't reach x) */
function cut(m, x) {
  let t = -1e9, b = 1e9;
  for (let i = 0; i < m.length; i++) {
    const [ax, ay] = m[i], [bx, by] = m[(i + 1) % m.length];
    if (x < Math.min(ax, bx) - 1e-9 || x > Math.max(ax, bx) + 1e-9) continue;
    const ys = Math.abs(bx - ax) < 1e-9 ? [ay, by] : [ay + (by - ay) * (x - ax) / (bx - ax)];
    for (const y of ys) { t = Math.max(t, y); b = Math.min(b, y); }
  }
  return t < b ? null : { t, b };
}

/* smooth a line of heights once: two passes of [1,2,1], the ends stay put */
function smoothLine(y) {
  for (let k = 0; k < 2; k++) { const o = y.slice(); for (let i = 1; i < y.length - 1; i++) y[i] = (o[i - 1] + 2 * o[i] + o[i + 1]) / 4; }
  return y;
}

/* move a drawing up or down so its lowest point sits on the floor line */
export function sitOnFloor(px) {
  let maxy = -1e9; for (const q of px) maxy = Math.max(maxy, q[1]);
  const d = STAGE.ground - CORNER.clearance * 100 - maxy;
  return px.map(([x, y]) => [x, y + d]);
}

/* Snap a drawing (px, smoothed and sat on the floor, or a preset) to the hard points.
   Returns { px, moved: [{ part, your, kind: 'up' | 'down' | 'nose' | 'tail', cm, at: [x0, x1] px, line: px points, x: m }] }.
   If nothing needed moving, px is the drawing exactly as drawn. */
export function snap(stroke, hard) {
  const gy = STAGE.ground, sat = stroke;
  const m = sat.map(([x, y]) => [(x - hard.ox) / 100, (gy - y) / 100]);
  let dMin = 1e9, dMax = -1e9; for (const [x] of m) { dMin = Math.min(dMin, x); dMax = Math.max(dMax, x); }
  const [hMin, hMax] = needRange(hard), xa = Math.min(dMin, hMin), xb = Math.max(dMax, hMax);
  const n = Math.max(1, Math.ceil((xb - xa) / HARD.step - 1e-9)), xs = [];
  for (let i = 0; i <= n; i++) xs.push(xa + (xb - xa) * i / n);
  const d = xs.map(x => cut(m, x)), h = xs.map(x => need(hard, x)), eps = 1e-6;
  const bad = xs.some((x, i) => (h[i].hi !== null && (!d[i] || d[i].t < h[i].hi - eps)) || (h[i].lo !== null && d[i] && d[i].b > h[i].lo + eps));
  if (!bad) return { px: sat, moved: [] };
  // the new top and bottom lines
  const fl = hard.floor, top = [], bot = [];
  xs.forEach((x, i) => {
    const D = d[i], N = h[i];
    top.push(D ? (N.hi !== null ? Math.max(D.t, N.hi) : D.t) : N.hi);
    bot.push(Math.max(fl, D ? (N.lo !== null ? Math.min(D.b, N.lo) : D.b) : fl));
  });
  // gaps (nothing drawn, nothing needed): a straight roof across
  for (let i = 0; i < top.length; i++) if (top[i] === null) {
    let j = i; while (top[j] === null) j++;
    const a = top[i - 1], b = top[j]; for (let k = i; k < j; k++) top[k] = a + (b - a) * (k - i + 1) / (j - i + 1);
  }
  smoothLine(top); smoothLine(bot);
  xs.forEach((x, i) => { // smoothing mustn't cut back into a hard point
    if (h[i].hi !== null) top[i] = Math.max(top[i], h[i].hi);
    if (h[i].lo !== null) bot[i] = Math.min(bot[i], h[i].lo);
    bot[i] = Math.max(fl, Math.min(bot[i], top[i]));
  });
  // the polygon, with a rounded end where the body grew past the drawing
  const P = (x, y) => [hard.ox + x * 100, gy - y * 100], out = xs.map((x, i) => P(x, top[i]));
  const cap = (i, dir) => { // dir 1: the nose, top to bottom; -1: the tail, bottom to top
    const mid = (top[i] + bot[i]) / 2, half = (top[i] - bot[i]) / 2;
    for (let k = 1; k < 6; k++) { const a = Math.PI * k / 6; out.push(P(xs[i] + dir * HARD.endRound * Math.sin(a), mid + dir * half * Math.cos(a))); }
  };
  const grewF = xb > dMax + eps, grewR = xa < dMin - eps;
  if (grewF) cap(n, 1);
  for (let i = n; i >= 0; i--) out.push(P(xs[i], bot[i]));
  if (grewR) cap(0, -1);
  // what moved: stretches pushed up or down by more than 1 cm, and any growth at the ends
  const moved = [], runs = (val, kind, byOf) => {
    let i = 0;
    while (i < xs.length) {
      if (!(val(i) > 0.01)) { i++; continue; }
      let j = i, best = i; while (j < xs.length && val(j) > 0.01) { if (val(j) > val(best)) best = j; j++; }
      const by = byOf(best);
      if (by) moved.push({ part: by.part, your: by.your, id: by.id, kind, cm: Math.round(val(best) * 100), x: xs[best], at: [P(xs[i], 0)[0], P(xs[j - 1], 0)[0]],
        line: xs.slice(i, j).map((x, k) => P(x, kind === 'down' ? bot[i + k] : top[i + k])) });
      i = j;
    }
  };
  runs(i => d[i] ? top[i] - d[i].t : 0, 'up', i => h[i].hiBy);
  runs(i => d[i] ? bot[i] < d[i].b - 1e-9 ? d[i].b - bot[i] : 0 : 0, 'down', i => h[i].loBy);
  const far = (x0, x1, k) => { // the body grew past the drawing: name the shape at the very end
    const ii = xs.map((x, q) => q).filter(q => xs[q] >= x0 - eps && xs[q] <= x1 + eps);
    const q = k === 'nose' ? ii.reverse().find(q => h[q].hiBy) : ii.find(q => h[q].hiBy), by = q === undefined ? null : h[q].hiBy;
    if (by) moved.push({ part: by.part, your: by.your, id: by.id, kind: k, cm: Math.round((x1 - x0 + HARD.endRound) * 100), x: xs[q],
      at: [P(x0, 0)[0], P(x1, 0)[0]], line: ii.map(q => P(xs[q], top[q])) });
  };
  if (grewF) far(dMax, xb, 'nose');
  if (grewR) far(xa, dMin, 'tail');
  return { px: out, moved };
}

/* which part of the car a move is: the roof over the head, the bonnet (or the back) over an engine, else by where it is (x in m from the rear axle) */
function where(b, wb) {
  if (b.kind !== 'up') return b.kind === 'down' ? 'floor' : b.kind;
  if (b.id === 'head') return 'roof';
  if (b.id === 'engine') return b.x > wb / 2 ? 'bonnet' : 'back';
  return b.x > wb - 0.3 ? 'bonnet' : b.x < 0.3 ? 'tail' : 'roof';
}

/* the sentence for the biggest move. kg: the extra panel mass (only after a parts change) */
export function moveText(moved, wb, kg) {
  if (!moved.length) return '';
  const b = moved.reduce((a, q) => q.cm > a.cm ? q : a), w = where(b, wb);
  const verb = w === 'floor' ? 'was pushed down' : w === 'roof' ? 'was pushed up' : 'grew';
  if (kg !== undefined) return b.your + ' didn\u2019t fit, so the ' + w + ' ' + verb + ' ' + b.cm + ' cm' + (kg > 0 ? ', +' + kg + ' kg.' : '.');
  return 'The ' + w + ' ' + verb + ' ' + b.cm + ' cm to fit ' + b.part + '.';
}

// The chase view's world and camera, pure (no DOM): course3d(T, colours) makes the road, trees, signs and wall of a course once;
// drawChase(...) draws the part around the car, and the car on it, into two pictures. Looks only: the sim never reads this.
// Metres: x and z across the map (z to the right of the start direction), y up.
import { CHASE as V, G } from './tuning.js';
import { trackH, trackGrade, headingAt } from './sim.js';
import { paint, clear, outline } from './car3d.js';

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const RED = rgb('#d33a2c'), WHITE = rgb('#f4f6f7'), YELLOW = rgb('#f2c230'), INK = rgb('#14212b'), POST = rgb('#59656f'), BRICK = [rgb('#b5533a'), rgb('#a04630')];
const rand = i => { const v = Math.sin(i * 127.1) * 43758.5453; return v - Math.floor(v); }; // the same "random" trees every time

/* the middle of the road at every metre, from START on (walking along it, turning where the bends are) */
const START = -40, AFTER = 80; // m of grass drawn before the start and behind the wall
export function walk(T) {
  const n = T.length - START + AFTER, X = new Float64Array(n + 1), Z = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) { const h = headingAt(START + i + 0.5, T); X[i + 1] = X[i] + Math.cos(h); Z[i + 1] = Z[i] + Math.sin(h); }
  return d => { const f = Math.max(0, Math.min(n - 1e-6, d - START)), i = Math.floor(f), t = f - i; return [X[i] + (X[i + 1] - X[i]) * t, Z[i] + (Z[i + 1] - Z[i]) * t]; };
}

const height = (d, T) => trackH(Math.max(0, Math.min(T.length, d)), T) * V.hills;

/* every triangle of the course, in pieces of V.step metres: { at: the road's middle at d, m, pieces: [tris], from: d of the first piece } */
export function course3d(T, col) {
  const at = walk(T), C = Object.fromEntries(Object.entries(col).map(([k, v]) => [k, Array.isArray(v) ? v.map(rgb) : rgb(v)])), pieces = [];
  let out = [];
  /* a spot d metres along, s metres right of the middle, y above the road */
  const spot = (d, s, y = 0) => { const [x, z] = at(d), h = headingAt(d, T); return [x - s * Math.sin(h), height(d, T) + y, z + s * Math.cos(h)]; };
  /* stripe { c, len, line, left }: this piece is part of a pattern that repeats every len metres. c: the colour it melts into; line: true for thin lines; left: the share of its own colour it always keeps */
  const fan = (pts, c, flat = true, stripe = null) => { for (let i = 1; i + 1 < pts.length; i++) out.push({ p: [...pts[0], ...pts[i], ...pts[i + 1]], c, flat, stripe }); };
  const upright = (d, s0, s1, y0, y1, c, stripe) => fan([spot(d, s0, y0), spot(d, s1, y0), spot(d, s1, y1), spot(d, s0, y1)], c, true, stripe); // a flat board facing the driver
  const blend = (a, b, f = 0.5) => a.map((v, i) => v + (b[i] - v) * f), pattern = (a, b, pieces, f, line = false) => ({ c: blend(a, b, f), len: pieces * V.step, line, left: 0 });
  const grassS = pattern(...C.grass, 4), roadS = pattern(...C.road, 4), kerbS = pattern(RED, WHITE, 2, 0.5, true), dashS = pattern(roadS.c, C.line, 3, 1 / 3, true);
  const treeS = { c: grassS.c, len: V.trees, left: V.thingsLeft }, signS = { ...treeS, len: V.chevrons };
  const bend = d => T.corners.find(k => d >= k.at - V.step && d < k.at + k.len + V.step);
  for (let d = START; d < T.length + AFTER; d += V.step) {
    out = []; pieces.push(out);
    const e = d + V.step, m = d + V.step / 2, i = Math.round(d / V.step), k = bend(m), two = (i >> 1) & 1;
    const inside = k ? Math.min(V.grass, k.radius * V.insideGrass) : V.grass, L = k?.dir === 'left' ? inside : V.grass, R = k?.dir === 'right' ? inside : V.grass;
    const band = (s0, s1, c, stripe, drop0 = 0, drop1 = 0) => fan([spot(d, s0, drop0), spot(d, s1, drop1), spot(e, s1, drop1), spot(e, s0, drop0)], c, true, stripe);
    const g = C.grass[two];
    if (d >= T.length) { band(-V.grass, V.grass, g, grassS); continue; } // behind the wall: just grass
    const side = k ? V.kerb : V.edge, w = V.road, kc = k ? (i & 1 ? RED : WHITE) : C.line;
    band(-L, -w - side, g, grassS, -1); band(w + side, R, g, grassS, 0, -1);
    band(-w - side, -w, kc, k ? kerbS : null); band(w, w + side, kc, k ? kerbS : null);
    band(-w, -0.12, C.road[two], roadS); band(0.12, w, C.road[two], roadS); band(-0.12, 0.12, i % 3 ? C.road[two] : C.line, dashS); // the dashed middle line
    // trees
    for (let t = Math.ceil(d / V.trees); t * V.trees < e; t++) {
      const right = rand(t) > 0.5, room = (right ? R : L) - 3, s = 10 + rand(t + 0.3) * 16; if (s > room) continue;
      const D = t * V.trees, S = right ? s : -s, tall = 4 + rand(t + 0.6) * 4, r = tall * 0.28, [x, y, z] = spot(D, S, -0.6), ring = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => [x + a, y + 1.4, z + b]);
      upright(D, S - 0.2, S + 0.2, -0.6, 1.2, C.trunk, treeS);
      ring.forEach((p, j) => fan([p, ring[(j + 1) % 4], [x, y + tall, z]], C.tree, false, treeS));
    }
  }
  const into = d => { out = pieces[Math.max(0, Math.min(pieces.length - 1, Math.floor((d - START) / V.step)))]; };
  for (const k of T.corners) {
    const turn = k.dir === 'right' ? 1 : -1, s = -turn * (V.road + V.kerb + 2);
    for (let d = k.at + 3; d < k.at + k.len + 6; d += V.chevrons) { // arrow boards on the outside, pointing the way the road turns
      into(d); upright(d, s - 0.1, s + 0.1, -0.2, 0.7, POST, signS); upright(d, s - 1, s + 1, 0.7, 2.3, WHITE, signS);
      for (const y of [0, 1]) { const a = s - 0.45 * turn, b = s + 0.4 * turn, n = d - 0.05; fan([spot(n, a - 0.25, y ? 2.15 : 0.85), spot(n, a + 0.3, y ? 2.15 : 0.85), spot(n, b + 0.3, 1.5), spot(n, b - 0.25, 1.5)], RED, true, signS); }
    }
    const d = k.at - V.signAhead, p = V.road + 2.5; if (d < 0) continue; // the yellow sign before the bend
    into(d); upright(d, p - 0.1, p + 0.1, -0.2, 1.6, POST);
    const diamond = (n, r, c) => fan([spot(n, p, 2.6 - r), spot(n, p + r, 2.6), spot(n, p, 2.6 + r), spot(n, p - r, 2.6)], c);
    diamond(d, 1.15, INK); diamond(d - 0.05, 0.98, YELLOW);
    fan([spot(d - 0.1, p - 0.4 * turn, 2.15), spot(d - 0.1, p - 0.4 * turn, 3.05), spot(d - 0.1, p + 0.5 * turn, 2.6)], INK);
  }
  // the finish: a checkered banner over the road
  into(T.finish); const f = T.finish, W = V.road + 1.5;
  for (const s of [-W, W]) upright(f, s - 0.2, s + 0.2, -0.5, 5.6, POST);
  for (let i = 0; i < 13; i++) for (let j = 0; j < 2; j++) upright(f - 0.05, -W + i, -W + i + 1, 4.2 + j * 0.7, 4.9 + j * 0.7, (i + j) & 1 ? INK : WHITE);
  // the wall at the end
  into(T.length - 0.1); for (let j = 0; j < 4; j++) for (let i = -8; i < 8; i++) { const o = j & 1 ? 0.5 : 0; upright(T.length, i + o, i + o + 1, j * 0.6 - 0.3, j * 0.6 + 0.3, BRICK[(i + j) & 1]); }
  return { T, at, pieces, haze: C.low };
}

/* how the body should sit: lean (radians, + = to the right) in a bend, nose (radians, + = up). s: the Sim, or null at the start line */
export function pose(s, c) {
  if (!s || s.done) return { lean: 0, nose: 0 };
  const k = s.corner >= 0 ? s.track.corners[s.corner] : null, deg = Math.PI / 180, stopping = s.mode === 'brake' || s.mode === 'regen';
  return { lean: k ? (k.dir === 'right' ? -1 : 1) * Math.min(s.alat, c.aLat) / G * (V.leanMin + V.leanSoft * c.kRoll) * deg : 0, nose: (stopping ? -V.dive : s.mode === 'drive' && s.v < 30 ? V.squat : 0) * deg };
}

/* Draws the world into scene and the car into car (two pictures of the same size). x: the sim's distance (the car's nose), m.
   body: { lean, nose }, ended: '' or how the drive ended, braking: 0 to 1, how bright the brake lamps are. speed: how fast the road passes on screen, m per real second (the sim speed counts).
   Returns { horizon: the dot row where the sky meets the ground, heading: the camera's, screen(x, y, z): where a spot on the car lands }. */
export function drawChase(world, mesh, x, body, ended, braking, scene, car, speed = 0) {
  const { T, at } = world, mid = x - mesh.L / 2, [cx, cz] = at(mid), cy = height(mid, T), h = headingAt(mid, T);
  const slope = d => trackGrade(Math.max(0, Math.min(T.length, d)), T) * V.hills, here = Math.atan(slope(mid));
  const hc = (headingAt(mid - V.lag, T) + h) / 2, up = (here + Math.atan(slope(mid + 20))) / 2 - V.tilt; // the camera turns late and looks along the slope
  const ch = Math.cos(hc), sh = Math.sin(hc), cu = Math.cos(up), su = Math.sin(up);
  const ex = cx - V.back * ch, ez = cz - V.back * sh, ey = cy - V.back * Math.tan(here) + V.up;
  const toCam = (X, Y, Z) => { const dx = X - ex, dy = Y - ey, dz = Z - ez, f = dx * ch + dz * sh; return [dz * ch - dx * sh, dy * cu - f * su, f * cu + dy * su]; };
  const lens = { k: V.lens, x: scene.w / 2, y: scene.h * 0.41 };
  clear(scene); clear(car);
  const i0 = Math.max(0, Math.floor((mid - V.back - START) / V.step)), near = [];
  const ramp = (v, a, b) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  for (let i = i0; i < Math.min(world.pieces.length, i0 + Math.ceil(V.ahead / V.step)); i++) {
    const far = ramp((i - i0) * V.step, V.stripeFar, V.stripeGone);
    for (const t of world.pieces[i]) {
      const q = t.stripe, hz = q && speed / q.len; // times a second it passes
      const f = !q ? 0 : Math.max(q.left ? 0 : far, (1 - q.left) * (q.line ? ramp(hz, V.lineFrom, V.lineTo) : ramp(hz, V.meltFrom, V.meltTo)));
      near.push(f ? { ...t, c: t.c.map((v, j) => v + (t.stripe.c[j] - v) * f) } : t);
    }
  }
  paint(near, toCam, lens, scene, { c: world.haze, from: V.haze, to: V.ahead });
  // the car: the body leans and dips over its wheels, then the whole car turns with the road and the slope
  const over = ended === 'rolled', yaw = h + (ended === 'spun' ? 2.3 : 0), cc = Math.cos(yaw), sc = Math.sin(yaw), cs = Math.cos(here), ss = Math.sin(here);
  const cl = Math.cos(body.lean), sl = Math.sin(body.lean), tn = Math.tan(body.nose), axis = 0.35; // axis: the body leans around this height, m
  const place = (X, Y, Z, t) => {
    let a = X - mesh.L / 2, b = Y, z = Z;
    if (t?.part !== 'wheel') { const q = b - axis; b = axis + q * cl - z * sl + a * tn; z = z * cl + q * sl; }
    if (over) { b = mesh.top - b; z = -z; }
    const f = a * cs - b * ss, y = a * ss + b * cs; return toCam(cx + f * cc - z * sc, cy + y, cz + f * sc + z * cc);
  };
  const lampOn = [255, 70, 45], lampOff = [120, 28, 24];
  paint(mesh.tris.map(t => t.part === 'tail' ? { ...t, flat: true, c: lampOff.map((v, j) => v + (lampOn[j] - v) * braking) } : t), place, lens, car); outline(car);
  const screen = (X, Y, Z) => { const [a, b, c] = place(X, Y, Z, { part: 'wheel' }); return [lens.x + a / c * lens.k, lens.y - b / c * lens.k, lens.k / c]; };
  return { horizon: lens.y + Math.tan(up) * lens.k, heading: hc, screen };
}

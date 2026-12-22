// The 3D car, pure (no DOM): build3d(look) makes triangles from the side drawing; paint(...) draws any triangles into pixels (the chase view's road too, chase.js); render3d(mesh, view, pic) is the car on its turntable.
// Metres: x forward from the tail, y up from the ground, z across (0 = the middle). Looks only: the physics never reads this.
import { CAR3D as D } from './tuning.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, f) => a + (b - a) * f;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/* Cuts a closed outline into upright slices: [{ xa, xb, spans: [{ ba, ta, bb, tb }] }] (bottom and top at each side of the slice).
   A slice can have several spans, so overhangs, mouths and fins the kid drew stay exactly as drawn. */
export function slices(m, extra = [], step = D.slice) {
  const n = m.length, xs = [...m.map(p => p[0]), ...extra].sort((a, b) => a - b), lo = Math.min(...m.map(p => p[0])), hi = Math.max(...m.map(p => p[0]));
  const cuts = [];
  for (const x of xs) {
    if (x < lo || x > hi) continue;
    const last = cuts[cuts.length - 1];
    if (last === undefined) { cuts.push(x); continue; }
    if (x - last < 1e-6) continue;
    const k = Math.ceil((x - last) / step - 1e-9); for (let i = 1; i <= k; i++) cuts.push(i === k ? x : last + (x - last) * i / k);
  }
  const out = [];
  for (let c = 0; c + 1 < cuts.length; c++) {
    const xa = cuts[c], xb = cuts[c + 1], hit = [];
    for (let i = 0; i < n; i++) {
      const p = m[i], q = m[(i + 1) % n], a = p[0] < q[0] ? p : q, b = a === p ? q : p;
      if (b[0] - a[0] < 1e-9 || a[0] > xa + 1e-7 || b[0] < xb - 1e-7) continue;
      const y = x => a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); hit.push([y(xa), y(xb)]);
    }
    hit.sort((a, b) => a[0] + a[1] - b[0] - b[1]);
    const spans = []; for (let i = 0; i + 1 < hit.length; i += 2) spans.push({ ba: hit[i][0], bb: hit[i][1], ta: hit[i + 1][0], tb: hit[i + 1][1] });
    out.push({ xa, xb, spans });
  }
  return out;
}

/* where the outline crosses the level line at height y: a sorted list of x */
function crossings(m, y) {
  const out = [];
  m.forEach((a, i) => { const b = m[(i + 1) % m.length]; if ((a[1] > y) !== (b[1] > y)) out.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); });
  return out.sort((a, b) => a - b);
}

/* look: { info (from analyze), color, floor: the body's lowest point above the ground, m, track, tyre: tyre width, m, r: wheel radius, m,
   seat: the driver's hips, m from the tail, wing: a WING key, aero: a list of AERO_ADDONS keys }.
   Returns { tris: [{ p: 9 numbers, c: [r, g, b] }], L, top: the highest point, m, half: half the width, m } */
export function build3d(look) {
  const { m, L, H, axles } = look.info, W = (look.track + look.tyre) / 2, belt = D.belt * H, F = look.floor, tris = [];
  const C = { body: rgb(look.color) }; for (const k of ['glass', 'tyre', 'rim', 'spoke', 'trim', 'head', 'tail']) C[k] = rgb(D[k]);
  let part = ''; // 'wheel' and 'tail' triangles are marked, so the chase view can lean the body over its wheels and light the brake lamps
  const tri = (a, b, c, col) => tris.push({ p: [...a, ...b, ...c], c: col, part });
  const fan = (pts, col) => { for (let i = 1; i + 1 < pts.length; i++) tri(pts[0], pts[i], pts[i + 1], col); };
  /* a flat side shape [[x, y]...] (y from the ground) made solid between z0 and z1 */
  const solid = (side, z0, z1, col) => {
    fan(side.map(([x, y]) => [x, y, z0]), col); fan(side.map(([x, y]) => [x, y, z1]), col);
    side.forEach((a, i) => { const b = side[(i + 1) % side.length]; fan([[...a, z0], [...b, z0], [...b, z1], [...a, z1]], col); });
  };
  /* half the body's width at x, y (y from the body's lowest point) */
  const half = (x, y) => {
    const nose = clamp(1 - (L - x) / D.endRound, 0, 1), tail = clamp(1 - x / D.endRound, 0, 1);
    const plan = 1 - D.noseTaper * nose * nose - D.tailTaper * tail * tail;
    return W * plan * (y < belt ? 1 - D.tuck * clamp(1 - y / D.sill, 0, 1) : mix(1, D.roofWidth, clamp((y - belt) / (H - belt), 0, 1)));
  };
  /* one side of the car at x, from bottom to top: 6 points [x, y, z]; the band between points 3 and 4 is where windows go */
  const rib = (x, b, t) => {
    const e = Math.min(D.edge, (t - b) / 3), lo = b + e, hi = t - e;
    return [b, lo, clamp(D.sill, lo, hi), clamp(belt, lo, hi), hi, t].map((y, i) => [x, y + F, Math.max(0.02, half(x, y) - (i === 0 || i === 5 ? e : 0))]);
  };
  const mir = p => [p[0], p[1], -p[2]];
  const glassFrom = Math.max(0, look.seat - D.glassBack), post = look.seat - D.pillar;
  const S = slices(m, [...crossings(m, belt), glassFrom, post - D.slice / 2, post + D.slice / 2]);
  const same = (a, b) => Math.abs(a - b) < 1e-6;
  S.forEach((s, i) => {
    const mid = (s.xa + s.xb) / 2, cabin = mid > glassFrom;
    for (const q of s.spans) {
      const A = rib(s.xa, q.ba, q.ta), B = rib(s.xb, q.bb, q.tb), high = (q.ta + q.tb) / 2 > belt;
      for (let k = 0; k < 5; k++) {
        const col = k === 3 && high && cabin && Math.abs(mid - post) > D.slice / 2 ? C.glass : k === 0 ? C.trim : C.body;
        fan([A[k], B[k], B[k + 1], A[k + 1]], col); fan([A[k], B[k], B[k + 1], A[k + 1]].map(mir), col);
      }
      const screen = high && cabin && Math.abs(q.tb - q.ta) / (s.xb - s.xa) > D.glassSlope;
      fan([A[5], B[5], mir(B[5]), mir(A[5])], screen ? C.glass : C.body);
      fan([A[0], B[0], mir(B[0]), mir(A[0])], C.trim);
      const ends = [[A, S[i - 1]?.spans.some(o => same(o.bb, q.ba) && same(o.tb, q.ta))], [B, S[i + 1]?.spans.some(o => same(o.ba, q.bb) && same(o.ta, q.tb))]];
      for (const [R, joined] of ends) if (!joined) for (let k = 0; k < 5; k++) // an open end gets a flat wall (with a window if it's tall enough)
        fan([R[k], R[k + 1], mir(R[k + 1]), mir(R[k])], k === 3 && cabin ? C.glass : k === 0 ? C.trim : C.body);
    }
  });
  // lamps: on the nose and the tail, as high as the body allows
  const lamp = (front) => {
    const x = front ? L - 0.15 : 0.15, s = S.find(q => q.xa <= x && q.xb >= x), q = s?.spans[0]; if (!q) return;
    const y = q.ba + (Math.min(q.ta, belt) - q.ba) * 0.68, xs = crossings(m, y); if (!xs.length) return;
    const X = front ? xs[xs.length - 1] : xs[0], d = front ? 0.03 : -0.03, w = half(X, y), box = [[X - 5 * d, y + F - 0.06], [X + d, y + F - 0.06], [X + d, y + F + 0.05], [X - 5 * d, y + F + 0.05]];
    for (const z of [-1, 1]) solid(box, z * w * 0.55, z * w * 0.9, front ? C.head : C.tail);
    if (!front) { part = ''; solid([[X - 0.02, y + F - 0.24], [X + 0.1, y + F - 0.24], [X + 0.1, y + F - 0.12], [X - 0.02, y + F - 0.12]], -0.26, 0.26, C.head); } // the number plate
  };
  lamp(true); part = 'tail'; lamp(false); part = 'wheel';
  // wheels, each in a dark arch
  const N = D.wheelSides, r = look.r, ring = (cx, rad, z) => Array.from({ length: N }, (_, i) => { const a = 2 * Math.PI * i / N; return [cx + rad * Math.cos(a), r + rad * Math.sin(a), z]; });
  for (const cx of [axles.rear, axles.front]) for (const z of [-1, 1]) {
    const arch = ring(cx, r + D.archGap, 0).map(([x, y]) => { const Y = Math.max(y, F + D.edge); return [x, Y, z * (half(clamp(x, 0, L), Y - F) + 0.012)]; });
    fan(arch, C.trim);
    const out = z * (W + D.wheelOut), inn = z * (W + D.wheelOut - look.tyre), O = ring(cx, r, out), I = ring(cx, r, inn);
    fan(O, C.tyre); fan(I, C.tyre); O.forEach((p, i) => { const j = (i + 1) % N; fan([p, O[j], I[j], I[i]], C.tyre); });
    fan(ring(cx, r * 0.64, out + z * 0.01), C.rim);
    if (!look.aero.includes('covers')) for (let i = 0; i < 5; i++) {
      const a = 2 * Math.PI * i / 5 + 0.3, c = Math.cos(a), s = Math.sin(a), k = r * 0.06, R = r * 0.6, zz = out + z * 0.02;
      fan([[cx - s * k, r + c * k, zz], [cx + s * k, r - c * k, zz], [cx + c * R + s * k, r + s * R - c * k, zz], [cx + c * R - s * k, r + s * R + c * k, zz]], C.spoke);
    }
  }
  part = '';
  // aero parts
  const topAt = x => { let t = 0; for (const s of S) if (s.xa <= x && s.xb >= x) for (const q of s.spans) t = Math.max(t, q.ta, q.tb); return t + F; };
  const tx = 0.12 * L, ty = topAt(tx), wing = look.wing; let top = H + F;
  if (wing === 'lip' || wing === 'ducktail') {
    const h = wing === 'lip' ? 0.05 : 0.14, w = half(0.1, topAt(0.1) - F) * 0.95, y0 = topAt(0.05), y1 = topAt(0.4);
    solid([[0.4, y1 - 0.02], [0.4, y1], [-0.02, y0 + h], [-0.02, y0 - 0.02]], -w, w, C.body);
  } else if (wing && wing !== 'none') {
    const big = wing !== 'wing', ch = big ? 0.5 : 0.34, lift = big ? 0.35 : 0.22, w = W * (big ? 0.98 : 0.85), y = ty + lift;
    for (const z of [-0.5, 0.5]) solid([[tx - 0.05, ty - 0.1], [tx + 0.07, ty - 0.1], [tx + 0.07, y], [tx - 0.05, y]], z * w - 0.02, z * w + 0.02, C.trim);
    solid([[tx + ch / 2, y - 0.02], [tx + ch / 2, y + 0.02], [tx - ch / 2, y + 0.12], [tx - ch / 2, y + 0.07]], -w, w, C.trim);
    for (const z of [-1, 1]) solid([[tx + ch / 2, y - 0.08], [tx + ch / 2, y + 0.1], [tx - ch / 2, y + 0.18], [tx - ch / 2, y - 0.08]], z * w - 0.015, z * w + 0.015, C.body);
    top = Math.max(top, y + 0.18);
  }
  if (look.aero.includes('splitter')) solid([[L - 0.5, F], [L + 0.1, F], [L + 0.1, F + 0.03], [L - 0.5, F + 0.03]], -W * 0.85, W * 0.85, C.trim);
  if (look.aero.includes('diffuser')) for (const z of [-0.5, -0.17, 0.17, 0.5]) solid([[-0.05, F - 0.06], [0.5, F - 0.06], [0.5, F + 0.02], [-0.05, F + 0.14]], z * W - 0.012, z * W + 0.012, C.trim);
  return { tris, L, top, half: W };
}

/* a picture to draw into: rgba bytes and how near each dot is */
export const picture = (w = D.w, h = D.h) => ({ w, h, rgba: new Uint8ClampedArray(w * h * 4), near: new Float32Array(w * h) });

/* Draws triangles into pic. toCam(x, y, z, tri): a point as the camera sees it, [right, up, away] in metres.
   lens { k, x, y }: px size of 1 m at 1 m away, and the dot straight ahead. haze { c, from, to } (optional): far things fade to colour c, m.
   Every dot remembers how near it is, so near things always cover far ones, whatever shape the kid drew.
   A triangle marked flat keeps its own colour; the others are lit by the lamp. */
export function paint(tris, toCam, lens, pic, haze) {
  const { w, h, rgba, near } = pic, ll = Math.hypot(...D.light), lamp = D.light.map(v => v / ll);
  const flat = ([a, b, c]) => { const k = 1 / c; return [lens.x + a * k * lens.k, lens.y - b * k * lens.k, k]; };
  const dots = (p, q, r, col) => {
    const area = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (Math.abs(area) < 1e-9) return;
    const x0 = Math.max(0, Math.floor(Math.min(p[0], q[0], r[0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(p[0], q[0], r[0])));
    const y0 = Math.max(0, Math.floor(Math.min(p[1], q[1], r[1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(p[1], q[1], r[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const X = x + 0.5, Y = y + 0.5;
      const u = ((q[0] - X) * (r[1] - Y) - (q[1] - Y) * (r[0] - X)) / area, v = ((r[0] - X) * (p[1] - Y) - (r[1] - Y) * (p[0] - X)) / area, t = 1 - u - v;
      if (u < -1e-6 || v < -1e-6 || t < -1e-6) continue;
      const k = u * p[2] + v * q[2] + t * r[2], i = y * w + x; if (k <= near[i]) continue;
      near[i] = k; rgba[i * 4] = col[0]; rgba[i * 4 + 1] = col[1]; rgba[i * 4 + 2] = col[2]; rgba[i * 4 + 3] = 255;
    }
  };
  for (const T of tris) {
    const p = T.p, V = [toCam(p[0], p[1], p[2], T), toCam(p[3], p[4], p[5], T), toCam(p[6], p[7], p[8], T)], [A, B, E] = V;
    const back = V.filter(q => q[2] < D.lensNear).length; if (back === 3) continue;
    let col = T.c;
    if (!T.flat) {
      const u = [B[0] - A[0], B[1] - A[1], A[2] - B[2]], v = [E[0] - A[0], E[1] - A[1], A[2] - E[2]]; // (here z points towards you)
      let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0]; const len = Math.hypot(nx, ny, nz); if (len < 1e-12) continue;
      if (nx * -A[0] + ny * -A[1] + nz * A[2] < 0) { nx = -nx; ny = -ny; nz = -nz; } // the side we see
      const lit = clamp((nx * lamp[0] + ny * lamp[1] + nz * lamp[2]) / len, 0, 1), f = D.dark + (1.12 - D.dark) * Math.round(lit * (D.shades - 1)) / (D.shades - 1);
      col = col.map(q => Math.min(255, q * f));
    }
    if (haze) { const f = clamp(((A[2] + B[2] + E[2]) / 3 - haze.from) / (haze.to - haze.from), 0, 1); if (f) col = col.map((q, i) => mix(q, haze.c[i], f)); }
    if (!back) { dots(flat(A), flat(B), flat(E), col); continue; }
    const cut = []; // partly behind the camera: keep the part in front
    V.forEach((a, i) => { const b = V[(i + 1) % 3], ia = a[2] >= D.lensNear, ib = b[2] >= D.lensNear; if (ia) cut.push(a); if (ia !== ib) { const f = (D.lensNear - a[2]) / (b[2] - a[2]); cut.push([mix(a[0], b[0], f), mix(a[1], b[1], f), D.lensNear]); } });
    for (let i = 1; i + 1 < cut.length; i++) dots(flat(cut[0]), flat(cut[i]), flat(cut[i + 1]), col);
  }
}

export const clear = pic => { pic.rgba.fill(0); pic.near.fill(0); };

/* a dark line around whatever is in pic, like the side drawing has */
export function outline(pic) {
  const { w, h, rgba, near } = pic, line = rgb(D.line);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (near[i]) continue;
    if ((x && near[i - 1]) || (x < w - 1 && near[i + 1]) || (y && near[i - w]) || (y < h - 1 && near[i + w])) { rgba[i * 4] = line[0]; rgba[i * 4 + 1] = line[1]; rgba[i * 4 + 2] = line[2]; rgba[i * 4 + 3] = 255; }
  }
}

/* The car on its turntable: draws the mesh into pic, turned by view { yaw, pitch } (radians). Empty dots stay see-through. */
export function render3d(mesh, view, pic) {
  const { w, h } = pic; clear(pic);
  const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch), midY = mesh.top / 2;
  const turn = (x, y, z) => { const X = x - mesh.L / 2, Y = y - midY, a = X * cy - z * sy, b = X * sy + z * cy; return [a, Y * cp - b * sp, D.camDist - b * cp - Y * sp]; };
  // the biggest size that fits from any side, so the car doesn't grow and shrink as it turns: the corners of a drum around the car (near ones look bigger)
  const reach = Math.hypot(mesh.L / 2 + 0.1, mesh.half) + 0.05; let up = 0, down = 0, wide = 0;
  for (const b of [-reach, 0, reach]) for (const Y of [-midY, midY]) {
    const far = D.camDist - (b * cp + Y * sp), v = (Y * cp - b * sp) / far; up = Math.max(up, v); down = Math.max(down, -v); wide = Math.max(wide, reach / far * (b ? 0.9 : 1));
  }
  const scale = Math.min(D.pxPerM * D.camDist, (w - 8) / 2 / wide, (h - 8) / (up + down)), lens = { k: scale, x: w / 2, y: h / 2 + scale * (up - down) / 2 };
  paint(mesh.tris, turn, lens, pic); outline(pic);
  // where a spot on the ground lands, so the page can draw a shadow under the car
  pic.ground = (x, z) => { const [a, b, c] = turn(x, 0, z); return [lens.x + a / c * lens.k, lens.y - b / c * lens.k]; };
  return pic;
}

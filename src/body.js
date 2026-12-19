// Body outline analysis. Pure functions: no DOM, safe to test in Node.
// Screen space: 100 px = 1 m, y grows downward.
import { AERO, PRESETS } from './tuning.js';

/* two passes of a [1,2,1] moving average around the closed stroke */
export function smoothStroke(s) {
  for (let k = 0; k < 2; k++) {
    const t = s;
    s = t.map((p, i) => { const a = t[(i + t.length - 1) % t.length], b = t[(i + 1) % t.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
  }
  return s;
}

export function analyze(px) {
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
  return { m, minx, maxx, miny, maxy, L, H, area: A2 / 2, F, R, Cd: AERO.cdBase + AERO.cdFront * F + AERO.cdRear * R, A: H * AERO.frontalWidth };
}

export function presetPx(key) {
  const p = PRESETS[key].p; let L = 0; for (const q of p) L = Math.max(L, q[0]);
  const ox = (760 - L * 100) / 2;
  return p.map(([x, y]) => [ox + x * 100, 280 - y * 100]);
}

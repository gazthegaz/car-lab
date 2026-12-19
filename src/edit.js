// B19: editing the body outline with dots. Pure functions: no DOM, safe to test in Node.
import { EDIT } from './tuning.js';
// An outline is a closed list of [x, y] stage px (100 px = 1 m). Every function returns a new array; none changes its input.

/* how far point p is from the straight segment a to b, px */
export function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/* Ramer–Douglas–Peucker on an open line from i to j: keep[k] = true for the points that stay */
function rdp(px, i, j, tol, keep) {
  let far = -1, d = tol;
  for (let k = i + 1; k < j; k++) { const e = segDist(px[k], px[i], px[j]); if (e > d) { d = e; far = k; } }
  if (far < 0) return;
  keep[far] = true; rdp(px, i, far, tol, keep); rdp(px, far, j, tol, keep);
}

/* the closed outline cut at its first point and the point farthest from it, both halves simplified */
function rdpClosed(px, tol) {
  const n = px.length, keep = new Array(n + 1).fill(false);
  let far = 0, d = -1;
  for (let k = 1; k < n; k++) { const e = Math.hypot(px[k][0] - px[0][0], px[k][1] - px[0][1]); if (e > d) { d = e; far = k; } }
  const ring = px.concat([px[0]]); // the first point again at the end closes the loop
  keep[0] = keep[far] = true;
  rdp(ring, 0, far, tol, keep); rdp(ring, far, n, tol, keep);
  return px.filter((_, k) => keep[k]);
}

/* the farthest any point of px is from the closed outline q, px */
export function maxDeviation(px, q) {
  let worst = 0;
  for (const p of px) {
    let best = Infinity;
    for (let i = 0; i < q.length; i++) best = Math.min(best, segDist(p, q[i], q[(i + 1) % q.length]));
    worst = Math.max(worst, best);
  }
  return worst;
}

/* Simplify a closed outline to at most maxDots points: start at tolPx, and raise it until the count fits.
   minDots: never fewer than this (if the line had that many to start with); the points that stick out most come back first.
   Returns { px, tol }: every original point is within tol of the new outline. */
export function simplifyInfo(px, maxDots, tolPx, minDots = 0) {
  if (px.length <= 3) return { px: px.slice(), tol: 0 };
  let tol = tolPx, out = rdpClosed(px, tol);
  while (out.length > maxDots) { tol *= EDIT.tolStep; out = rdpClosed(px, tol); }
  const min = Math.min(minDots, px.length);
  while (out.length < min) { // too few: add back the original point that sticks out most
    let best = -1, d = -1;
    for (let k = 0; k < px.length; k++) { if (out.includes(px[k])) continue; const e = maxDeviation([px[k]], out); if (e > d) { d = e; best = k; } }
    const keep = new Set(out.concat([px[best]]));
    out = px.filter(p => keep.has(p));
  }
  return { px: out.map(p => [p[0], p[1]]), tol: Math.max(tol, maxDeviation(px, out)) };
}

/* the simplified outline only */
export const simplify = (px, maxDots, tolPx, minDots) => simplifyInfo(px, maxDots, tolPx, minDots).px;

/* the dot nearest to p within r px, or -1 */
export function nearestDot(px, p, r) {
  let best = -1, d = r;
  px.forEach((q, i) => { const e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e <= d) { d = e; best = i; } });
  return best;
}

/* the segment nearest to p within r px: { i (from dot i to dot i + 1), at: the closest point on it, d }, or null */
export function nearestSegment(px, p, r) {
  let best = null;
  for (let i = 0; i < px.length; i++) {
    const a = px[i], b = px[(i + 1) % px.length], d = segDist(p, a, b);
    if (d <= r && (!best || d < best.d)) {
      const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
      const t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0;
      best = { i, at: [a[0] + t * dx, a[1] + t * dy], d };
    }
  }
  return best;
}

/* a new dot p on segment i (between dot i and dot i + 1): it becomes dot i + 1 */
export function addDot(px, i, p) { const out = px.slice(); out.splice(i + 1, 0, [p[0], p[1]]); return out; }

/* the outline without dot i, or null if that would leave fewer than min dots */
export function removeDot(px, i, min) { if (px.length <= min) return null; const out = px.slice(); out.splice(i, 1); return out; }

/* the outline with dot i moved to p */
export function moveDot(px, i, p) { const out = px.slice(); out[i] = [p[0], p[1]]; return out; }

/* put px on top of the undo stack, dropping the oldest past max. Returns the new stack */
export function pushUndo(stack, px, max) { const out = stack.concat([px]); return out.length > max ? out.slice(out.length - max) : out; }

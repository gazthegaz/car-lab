// The speed trace under the track strip: drawTrace(x, sim, ghost, best) draws speed against distance (display only). It owns sx, the x scale the strip shares.
import { STOP_X, TRACK, TRACE_EVERY_M, TRACE, SCREEN } from './tuning.js';
import { trackH } from './sim.js';
import { cssv, fmt } from './dom.js';

/* the shared x scale: the track strip and the trace line up to the pixel */
export const X0 = 24, X1 = 736;
export const sx = d => X0 + d / STOP_X * (X1 - X0);

/* B18 layout: the canvases are drawn 760 px wide and shrink on a phone. k: how many drawing px make one screen px (1 or more),
   so a label drawn k × its size stays SCREEN.labelPx on screen. thin: the canvas is narrow, so crowded labels are left out. */
export function textScale(canvas) {
  const w = canvas.getBoundingClientRect().width || 760;
  return { k: Math.max(1, 760 / w), thin: w < SCREEN.thinLabelsPx };
}
const font = (k, px, weight = '') => (weight ? weight + ' ' : '') + (px * k).toFixed(1) + 'px Barlow,sans-serif';

const W = 760, TOP = 14, BOT = 142; // the plot runs from y = TOP (fastest) down to y = BOT (standing still)
const EL = 0.4;                      // the hill fills the bottom 40 % of the plot
const ink = m => m === 'brake' ? '--e-heat' : m === 'regen' ? '--good' : '--cv-ink';

/* the trace as points: [distance m, speed m/s, mode], starting at rest on the start line */
const points = (trace, live) => {
  const p = [[0, 0, 'drive'], ...trace.map((s, i) => [(i + 1) * TRACE_EVERY_M, s.v, s.mode])];
  if (live && !live.done && live.x > p[p.length - 1][0]) p.push([live.x, live.v, live.mode || 'drive']);
  return p;
};

/* which old runs to draw: the previous run, and the best trial too when it's a different run.
   log: the run log's outs (oldest first); mode: 'cruise' or 'trial'. Each pick is { trace, n } (n = run number). */
export function pickGhosts(sim, log, mode) {
  const logged = !!(sim && sim.done && log[log.length - 1] === sim.out);
  const last = logged ? log.length - 2 : log.length - 1;
  const pick = i => i >= 0 && log[i].trace ? { trace: log[i].trace, n: i + 1 } : null;
  const ghost = pick(last);
  let best = null;
  if ((sim ? sim.trial : mode === 'trial')) {
    let bi = -1;
    for (let i = 0; i <= last; i++) { const o = log[i]; if (o.trial && o.kind === 'stopped' && o.finishT !== null && (bi < 0 || o.finishT < log[bi].finishT)) bi = i; }
    if (bi !== last) best = pick(bi);
  }
  return { ghost, best };
}

/* the hill's lowest and highest points (m), and where its label goes (m along the track). Worked out once. */
let hillMemo = null;
function hill() {
  if (hillMemo) return hillMemo;
  let hMin = Infinity, hMax = -Infinity;
  for (let d = 0; d <= STOP_X; d += 10) { const h = trackH(d); hMin = Math.min(hMin, h); hMax = Math.max(hMax, h); }
  const onHill = []; for (let d = 0; d <= STOP_X; d += 10) if (trackH(d) > (hMin + hMax) / 2) onHill.push(d);
  const clear = d => Math.min(...TRACK.corners.map(k => d < k.at ? k.at - d : d > k.at + k.len ? d - k.at - k.len : 0));
  const hAt = onHill.reduce((a, d) => clear(d) > clear(a) ? d : a); // inside the hill, as far from the corners (and their speed labels) as it gets
  return (hillMemo = { hMin, hMax, hAt });
}

/* x: the #ctr canvas context; sim: this run (or null); ghost, best: from pickGhosts (or null)
   B15 compare: sim can also be a finished drive, { trace, done: true, x: out.dist, trial: out.trial }; ghost.label (optional) names the ghost, else 'run ' + n */
export function drawTrace(x, sim, ghost, best) {
  const runs = [sim && points(sim.trace, sim), ghost && points(ghost.trace), best && points(best.trace)];
  const fastest = Math.max(0, ...runs.filter(r => r).flat().map(p => p[1] * 3.6));
  const top = Math.max(TRACE.topKmh, fastest * 1.05);
  const vy = v => BOT - v * 3.6 / top * (BOT - TOP);
  const { k: K, thin } = textScale(x.canvas); // B18 layout: labels stay readable on a phone
  x.fillStyle = cssv('--cv'); x.fillRect(0, 0, W, 150);
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';

  // 1. the hill, quiet, in the bottom of the plot
  const { hMin, hMax, hAt } = hill();
  const hy = h => BOT - (h - hMin) / Math.max(hMax - hMin, 1) * EL * (BOT - TOP);
  x.fillStyle = cssv('--cv-grid'); x.beginPath(); x.moveTo(sx(0), BOT);
  for (let d = 0; d <= STOP_X; d += 10) x.lineTo(sx(d), hy(trackH(d)));
  x.lineTo(sx(STOP_X), BOT); x.closePath(); x.fill();
  x.font = font(K, SCREEN.labelPx); x.fillStyle = cssv('--muted'); x.textAlign = 'center';
  if (!thin) x.fillText('hill ' + fmt(hMax - hMin) + ' m', sx(hAt), BOT - 6); // low down, where the speed lines rarely go (a narrow trace has no room)

  // 2. the corners, as on the strip
  x.fillStyle = cssv('--accent'); x.globalAlpha = .18;
  for (const k of TRACK.corners) x.fillRect(sx(k.at), TOP - 10, sx(k.at + k.len) - sx(k.at), BOT - TOP + 10);
  x.globalAlpha = 1;

  // 3. the speed grid: three lines, no frame
  x.strokeStyle = cssv('--cv-grid'); x.lineWidth = 1; x.fillStyle = cssv('--muted'); x.textAlign = 'right';
  for (const k of [50, 100, 150]) {
    const y = Math.round(vy(k / 3.6)) + .5;
    x.beginPath(); x.moveTo(X0, y); x.lineTo(X1, y); x.stroke();
    if (K > 1) { if (k === 100) { x.fillText('100 km/h', X1 - 3, y - 3); } continue; } // big labels don't fit in the margin: one label, on the right of its line
    x.fillText(String(k), X0 - 3, y + 4);
    if (k === 150) { x.textAlign = 'left'; x.fillText('km/h', X0 + 3, y - 3); x.textAlign = 'right'; }
  }

  // 4. the old runs
  const line = (p, col, w, dash) => {
    x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash); x.beginPath();
    p.forEach(([d, v], i) => i ? x.lineTo(sx(d), vy(v)) : x.moveTo(sx(d), vy(v))); x.stroke(); x.setLineDash([]);
  };
  const tag = (p, text, col, up) => { const [d, v] = p[p.length - 1]; x.fillStyle = col; x.textAlign = d > STOP_X * .9 ? 'right' : 'left'; x.fillText(text, sx(d) + (d > STOP_X * .9 ? -6 : 4), vy(v) - 5 - up * K); };
  if (runs[2]) { line(runs[2], cssv('--good'), 1, []); tag(runs[2], 'best', cssv('--good'), runs[1] ? 13 : 0); }
  if (runs[1]) { line(runs[1], cssv('--muted'), 1.5, [4, 3]); tag(runs[1], ghost.label ?? 'run ' + ghost.n, /* B15 compare */ cssv('--muted'), 0); }

  if (!sim) {
    x.font = font(K, 13); x.fillStyle = cssv('--muted'); x.textAlign = 'center';
    x.fillText('Your speed will be drawn here.', W / 2, TOP + (BOT - TOP) * .38);
    x.restore(); return;
  }

  // 5. this run, coloured by what the car was doing
  const p = runs[0];
  x.lineWidth = 2.5;
  for (let i = 1; i < p.length;) {
    const col = ink(p[i][2]); x.strokeStyle = cssv(col); x.beginPath(); x.moveTo(sx(p[i - 1][0]), vy(p[i - 1][1]));
    while (i < p.length && ink(p[i][2]) === col) { x.lineTo(sx(p[i][0]), vy(p[i][1])); i++; }
    x.stroke();
  }
  x.font = font(K, SCREEN.labelPx); x.textAlign = 'left';
  for (const [mode, word] of [['brake', 'braking'], ['regen', 'regen']]) {
    const i = p.findIndex(q => q[2] === mode);
    if (i > 0) { x.fillStyle = cssv(ink(mode)); x.fillText(word, sx(p[i][0]) + 3, vy(Math.max(p[i][1], p[i - 1][1])) - 6 * K); }
  }

  // 6. the slowest point in each corner the car has driven through
  const dips = TRACK.corners.map((k, i) => {
    if (!(sim.done || sim.x > k.at + k.len)) return null;
    const inK = p.filter(q => q[0] >= k.at && q[0] <= k.at + k.len);
    if (!inK.length) return null;
    const lo = inK.reduce((a, q) => q[1] < a[1] ? q : a);
    return { i, d: lo[0], v: lo[1] };
  }).filter(q => q);
  const slowest = sim.done && dips.length ? dips.reduce((a, q) => q.v < a.v ? q : a) : null;
  x.font = font(K, SCREEN.labelPx, 600); x.textAlign = 'center';
  let lastEnd = -Infinity, lastY = 0; // corners close together: drop the next label a line lower so they don't overlap
  for (const q of dips) {
    x.fillStyle = cssv('--cv-ink'); x.beginPath(); x.arc(sx(q.d), vy(q.v), 3 * Math.min(K, 1.6), 0, 7); x.fill();
    if (thin && q !== slowest) continue; // a narrow trace: dots for every corner, a label only on the slowest
    const text = fmt(q.v * 3.6) + (q === slowest ? ' ' + TRACK.corners[q.i].n : ''), w = x.measureText(text).width;
    const cx = Math.min(Math.max(sx(q.d), X0 + w / 2), X1 - w / 2);
    let y = vy(q.v) + 15 * K; if (K > 1) y = Math.min(y, 148); // big labels stay inside the canvas
    if (cx - w / 2 < lastEnd + 3 && Math.abs(y - lastY) < 12 * K) y = lastY + 12 * K;
    x.fillText(text, cx, y); lastEnd = cx + w / 2; lastY = y;
  }
  x.restore();
}

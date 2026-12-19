// Sketch view: draw the body outline with mouse, pen or finger.
// B13b: the hard points (driver, engine, battery, tanks) show as dashed ghosts, and the outline snaps out to clear them.
// setStroke(px) loads a new outline (kept in st.stroke); resnap() snaps it again when the parts change (bin.js refreshSpec calls it).
import { clamp } from './util.js';
import { smoothStroke, sitOnFloor, snap, hardOf, moveText, analyze, STAGE } from './body.js';
import { $, $$, cssv, hi } from './dom.js';
import { st, app } from './state.js';
import { drawCar, drawWheel } from './draw.js';
import { setBody } from './bin.js';
import { radius, wheelOf } from './spec/wheels.js';
import { HARD, MASS, MATERIAL, CORNER } from './tuning.js';
import { roundPx } from './builds.js'; // B16 saves

const cs = $('#cs'), xs = hi(cs, 760, 340);
let stroke = null;

function pos(e, c, w, h) { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * h / r.height]; }
cs.addEventListener('pointerdown', e => { cs.setPointerCapture(e.pointerId); stroke = [pos(e, cs, 760, 340)]; });
cs.addEventListener('pointermove', e => {
  if (!stroke) return; const p = pos(e, cs, 760, 340), l = stroke[stroke.length - 1];
  if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 7) stroke.push([clamp(p[0], 4, 756), clamp(p[1], 4, 296)]);
});
const endStroke = () => {
  if (!stroke) return; let s = stroke; stroke = null;
  if (s.length < 8) { say('Draw a longer line around the whole car outline.'); return; }
  s = sitOnFloor(smoothStroke(s));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of s) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 - x0 < 150 || y1 - y0 < 45) { say('That shape is too small. A car should be at least 1.5 m long and half a meter tall, so draw bigger.'); return; }
  if (x1 - x0 > 640) { say('That one is too long for the stage. Try a shorter car, under about 6 m.'); return; }
  $$('#presets .chip').forEach(b => b.setAttribute('aria-pressed', 'false'));
  st.preset = null; setStroke(roundPx(s)); // B16 saves: the kid's own drawing, kept to 0.1 px so a reload gives exactly the same car
};
cs.addEventListener('pointerup', endStroke); cs.addEventListener('pointercancel', endStroke);

/* a warning under the canvas, or (no msg) the how-to-draw help */
export function say(msg) {
  $('#sketchNote').innerHTML = msg ? '<b style="color:var(--warn)">' + msg + '</b>' :
    '<b>Draw with the mouse or your finger.</b> Press, drag around the outline of a car side view, and let go. The nose is on the right. Draw around the dashed shapes: they are the driver and the parts inside. If your line cuts into one, it is pushed out to fit.';
}
const tell = msg => { if (msg) $('#sketchNote').innerHTML = '<b>' + msg + '</b>'; else say(); };

/* ---------- B13b: hard points and snapping ---------- */

/* the hard points for the parts picked now */
const hardFor = () => hardOf(st);

let snapSig = null, glow = null, lastMoved = 0;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* snap the kid's own line (st.stroke) to the hard points. parts: true when the parts changed, not the drawing */
function applySnap(parts) {
  const hard = hardFor(), res = snap(st.stroke, hard);
  snapSig = JSON.stringify(hard);
  glow = res.moved.length ? { lines: res.moved.map(m => m.line), t: performance.now() } : null;
  let msg = '';
  if (res.moved.length && parts) {
    const kg = Math.round(MASS.bodyPerArea * (analyze(res.px).area - analyze(st.stroke).area) * MATERIAL[st.panels ?? 'steel'].mul);
    msg = moveText(res.moved, hard.wb, kg);
  } else if (res.moved.length) msg = moveText(res.moved, hard.wb);
  else if (parts && lastMoved) msg = 'Everything fits inside your own drawing again.';
  lastMoved = res.moved.length;
  tell(msg);
  setBody(res.px, hard.axlesPx);
}

/* load a new outline (px on the stage): a drawing, sat on the floor, or a preset */
export function setStroke(px) { st.stroke = px; applySnap(false); }

/* if the parts changed since the last snap, snap the kid's own line again. Returns true if it did. */
export function resnap() {
  if (!st.stroke || JSON.stringify(hardFor()) === snapSig) return false;
  applySnap(true); return true;
}

/* the hard points as dashed ghosts with a light fill and a short label, and a simple seated driver */
function drawGhosts(x, hard) {
  const ink = cssv('--cv-ink'), X = m => hard.ox + m * 100, Y = m => STAGE.ground - m * 100;
  const scale = (cs.getBoundingClientRect().width || STAGE.w) / STAGE.w; // screen px per stage px
  x.save(); x.lineWidth = 1.2; x.strokeStyle = ink; x.fillStyle = ink;
  for (const s of hard.shapes) {
    if (s.kind === 'arch') continue; // the wheels are drawn as real wheels
    x.beginPath();
    if (s.kind === 'box') x.rect(X(s.x0), Y(s.y1), (s.x1 - s.x0) * 100, (s.y1 - s.y0) * 100); else x.arc(X(s.cx), Y(s.cy), s.R * 100, 0, 7);
    x.setLineDash([5, 4]); x.globalAlpha = 0.15; x.fill(); x.globalAlpha = 0.8; x.stroke();
  }
  const head = hard.shapes.find(s => s.id === 'head'), legs = hard.shapes.find(s => s.id === 'legs');
  if (head && legs) { // the driver: head, back, thigh and shin
    const hx = head.x1, hy = head.y0, hr = HARD.headBack / 2, cx = hx - hr, cy = head.y1 - hr;
    x.setLineDash([]); x.globalAlpha = 0.55; x.lineWidth = 3; x.lineCap = 'round';
    x.beginPath(); x.arc(X(cx), Y(cy), hr * 100, 0, 7); x.stroke();
    x.beginPath(); x.moveTo(X(cx), Y(cy - hr)); x.lineTo(X(hx - hr / 2), Y(hy)); x.lineTo(X(hx + HARD.legs / 2), Y(legs.y1)); x.lineTo(X(hx + HARD.legs), Y(hy)); x.stroke();
  }
  x.setLineDash([]); x.globalAlpha = 1; x.font = (11 / scale) + 'px Barlow,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineWidth = 3 / scale; x.strokeStyle = cssv('--cv'); x.fillStyle = cssv('--muted');
  const used = [], lh = 13 / scale; // label boxes already drawn, and a label's height in stage px
  for (const s of hard.shapes) { // label each shape directly; too small on screen (under 40 px wide), no label
    if (!s.label) continue;
    const w = s.kind === 'box' ? s.x1 - s.x0 : 2 * s.R; if (w * 100 * scale < 40) continue;
    const lx = s.kind === 'box' ? X((s.x0 + s.x1) / 2) : X(s.cx), tw = x.measureText(s.label).width / 2;
    let ly = s.kind === 'box' ? Y((s.y0 + s.y1) / 2) : Y(s.cy);
    const hits = y => used.some(u => Math.abs(u[0] - lx) < u[2] + tw && Math.abs(u[1] - y) < lh);
    if (hits(ly)) ly = (s.kind === 'box' ? Y(s.y1) : Y(s.cy + s.R)) - lh / 2; // another label is there: sit on top of the shape
    if (hits(ly)) continue;
    used.push([lx, ly, tw]); x.strokeText(s.label, lx, ly); x.fillText(s.label, lx, ly);
  }
  x.restore();
}

/* the stretches the snap pushed out glow in the accent colour for a moment */
function drawGlow(x) {
  if (!glow) return;
  const age = (performance.now() - glow.t) / 1000 / HARD.glowS;
  if (age >= 1) { glow = null; return; }
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round'; x.globalAlpha = reduced() ? 1 : 1 - age;
  for (const [col, w] of [[cssv('--cv'), 9], [cssv('--accent'), 5]]) { // a pale halo first, so it shows on a body painted the accent colour
    x.strokeStyle = col; x.lineWidth = w;
    for (const l of glow.lines) { x.beginPath(); l.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.stroke(); }
  }
  x.restore();
}

export function drawSketch() {
  const x = xs, bg = cssv('--cv'), grid = cssv('--cv-grid'), ink = cssv('--cv-ink');
  x.fillStyle = bg; x.fillRect(0, 0, 760, 340);
  x.strokeStyle = grid; x.lineWidth = 1; x.beginPath();
  for (let i = 0; i <= 760; i += 20) { x.moveTo(i, 0); x.lineTo(i, 340); } for (let j = 0; j <= 340; j += 20) { x.moveTo(0, j); x.lineTo(760, j); }
  x.stroke();
  x.strokeStyle = cssv('--muted'); x.lineWidth = 1; x.beginPath(); for (let i = 0; i <= 760; i += 100) { x.moveTo(i, 0); x.lineTo(i, 340); } x.globalAlpha = .25; x.stroke(); x.globalAlpha = 1;
  x.fillStyle = cssv('--muted'); x.font = '12px Barlow,sans-serif';
  for (let i = 100; i < 760; i += 100)x.fillText((i / 100) + ' m', i + 3, 334);
  const a = st.info, hard = hardFor(), gy = STAGE.ground, fy = gy - CORNER.clearance * 100;
  x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.moveTo(0, gy); x.lineTo(760, gy); x.stroke(); // the ground
  x.lineWidth = 1; x.setLineDash([3, 5]); x.beginPath(); x.moveTo(0, fy); x.lineTo(760, fy); x.globalAlpha = 0.6; x.stroke(); x.globalAlpha = 1; x.setLineDash([]); // the floor
  const wheels = () => { const r = radius(wheelOf(st)); for (const px of [hard.axlesPx.rear, hard.axlesPx.front]) drawWheel(x, px, gy - r * 100, r * 100, app.idleWheel); };
  if (stroke) {
    wheels(); drawGhosts(x, hard);
    x.strokeStyle = st.color; x.lineWidth = 3; x.lineJoin = 'round'; x.beginPath(); stroke.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke();
    x.strokeStyle = ink; x.setLineDash([5, 5]); x.lineWidth = 1; x.beginPath(); x.moveTo(stroke[0][0], stroke[0][1]); x.lineTo(stroke[stroke.length - 1][0], stroke[stroke.length - 1][1]); x.stroke(); x.setLineDash([]);
  } else if (a) {
    drawCar(x, a, 100, a.minx, a.maxy, app.idleWheel);
    drawGhosts(x, hard); drawGlow(x);
    // dimension marks
    x.strokeStyle = cssv('--accent'); x.fillStyle = cssv('--accent'); x.lineWidth = 1.2; x.font = '600 13px Barlow,sans-serif';
    const ty = a.miny - 14; x.beginPath(); x.moveTo(a.minx, ty); x.lineTo(a.maxx, ty); x.moveTo(a.minx, ty - 5); x.lineTo(a.minx, ty + 5); x.moveTo(a.maxx, ty - 5); x.lineTo(a.maxx, ty + 5); x.stroke();
    x.textAlign = 'center'; x.fillText('length ' + a.L.toFixed(1) + ' m', (a.minx + a.maxx) / 2, ty - 6);
    const tx = a.minx - 14; x.beginPath(); x.moveTo(tx, a.miny); x.lineTo(tx, a.maxy); x.moveTo(tx - 5, a.miny); x.lineTo(tx + 5, a.miny); x.moveTo(tx - 5, a.maxy); x.lineTo(tx + 5, a.maxy); x.stroke();
    x.save(); x.translate(tx - 6, (a.miny + a.maxy) / 2); x.rotate(-Math.PI / 2); x.fillText('height ' + a.H.toFixed(1) + ' m', 0, 0); x.restore();
    x.textAlign = 'left';
    x.fillStyle = ink; x.font = '600 14px Barlow,sans-serif'; x.textAlign = 'right'; x.fillText('FRONT \u2192', Math.min(750, a.maxx + 80), gy + 18); x.textAlign = 'left';
  } else { wheels(); drawGhosts(x, hard); }
}

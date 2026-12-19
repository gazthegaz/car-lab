// Sketch view: draw the body outline with mouse, pen or finger.
import { clamp } from './util.js';
import { smoothStroke } from './body.js';
import { $, $$, cssv, hi } from './dom.js';
import { st, app } from './state.js';
import { drawCar } from './draw.js';
import { setBody } from './bin.js';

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
  s = smoothStroke(s);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of s) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 - x0 < 150 || y1 - y0 < 45) { say('That shape is too small. A car should be at least 1.5 m long and half a meter tall, so draw bigger.'); return; }
  if (x1 - x0 > 640) { say('That one is too long for the stage. Try a shorter car, under about 6 m.'); return; }
  $$('#presets .chip').forEach(b => b.setAttribute('aria-pressed', 'false'));
  setBody(s); say();
};
cs.addEventListener('pointerup', endStroke); cs.addEventListener('pointercancel', endStroke);

export function say(msg) {
  $('#sketchNote').innerHTML = msg ? '<b style="color:var(--warn)">' + msg + '</b>' :
    '<b>Draw with the mouse or your finger.</b> Press, drag around the outline of a car side view, and let go. The nose is on the right. The line closes itself and the wheels are added for you.';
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
  const a = st.info;
  if (stroke) {
    x.strokeStyle = st.color; x.lineWidth = 3; x.lineJoin = 'round'; x.beginPath(); stroke.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke();
    x.strokeStyle = ink; x.setLineDash([5, 5]); x.lineWidth = 1; x.beginPath(); x.moveTo(stroke[0][0], stroke[0][1]); x.lineTo(stroke[stroke.length - 1][0], stroke[stroke.length - 1][1]); x.stroke(); x.setLineDash([]);
  } else if (a) {
    const gy = a.maxy + 20;
    x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.moveTo(0, gy); x.lineTo(760, gy); x.stroke();
    drawCar(x, a, 100, a.minx, a.maxy, app.idleWheel);
    // dimension marks
    x.strokeStyle = cssv('--accent'); x.fillStyle = cssv('--accent'); x.lineWidth = 1.2; x.font = '600 13px Barlow,sans-serif';
    const ty = a.miny - 14; x.beginPath(); x.moveTo(a.minx, ty); x.lineTo(a.maxx, ty); x.moveTo(a.minx, ty - 5); x.lineTo(a.minx, ty + 5); x.moveTo(a.maxx, ty - 5); x.lineTo(a.maxx, ty + 5); x.stroke();
    x.textAlign = 'center'; x.fillText('length ' + a.L.toFixed(1) + ' m', (a.minx + a.maxx) / 2, ty - 6);
    const tx = a.minx - 14; x.beginPath(); x.moveTo(tx, a.miny); x.lineTo(tx, a.maxy); x.moveTo(tx - 5, a.miny); x.lineTo(tx + 5, a.miny); x.moveTo(tx - 5, a.maxy); x.lineTo(tx + 5, a.maxy); x.stroke();
    x.save(); x.translate(tx - 6, (a.miny + a.maxy) / 2); x.rotate(-Math.PI / 2); x.fillText('height ' + a.H.toFixed(1) + ' m', 0, 0); x.restore();
    x.textAlign = 'left';
    x.fillStyle = ink; x.font = '600 14px Barlow,sans-serif'; x.textAlign = 'right'; x.fillText('FRONT \u2192', Math.min(750, a.maxx + 80), gy + 18); x.textAlign = 'left';
  } else {
    x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 300); x.lineTo(760, 300); x.stroke();
  }
}

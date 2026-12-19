// Shared drawing: wheels and the car body.
import { radius, wheelOf } from './spec/wheels.js';
import { st } from './state.js';

export function drawWheel(x, cx, cy, r, ang) {
  x.save(); x.translate(cx, cy);
  x.fillStyle = '#1b2329'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
  x.fillStyle = '#b8c3cc'; x.beginPath(); x.arc(0, 0, r * 0.62, 0, 7); x.fill();
  x.rotate(ang); x.strokeStyle = '#59656f'; x.lineWidth = Math.max(1, r * 0.1);
  for (let i = 0; i < 5; i++) { x.rotate(Math.PI * 2 / 5); x.beginPath(); x.moveTo(0, 0); x.lineTo(r * 0.58, 0); x.stroke(); }
  x.fillStyle = '#59656f'; x.beginPath(); x.arc(0, 0, r * 0.14, 0, 7); x.fill();
  x.restore();
}

/* draws body polygon (meters, y up) with its bottom edge at screen y=oy, left edge at ox */
export function drawCar(x, info, sc, ox, oy, ang, outline) {
  x.beginPath();
  info.m.forEach(([mx, my], i) => { const X = ox + mx * sc, Y = oy - my * sc; i ? x.lineTo(X, Y) : x.moveTo(X, Y); });
  x.closePath();
  x.fillStyle = st.color; x.fill();
  x.lineWidth = outline || 1.5; x.strokeStyle = 'rgba(10,20,28,.75)'; x.lineJoin = 'round'; x.stroke();
  const r = radius(wheelOf(st)), ground = oy + 0.2 * sc;
  for (const f of [0.22, 0.78]) drawWheel(x, ox + f * info.L * sc, ground - r * sc, r * sc, ang || 0);
}

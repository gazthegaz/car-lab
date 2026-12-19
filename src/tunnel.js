// Wind tunnel view: smoke particles that flow around the body.
import { RHO } from './tuning.js';
import { radius, wheelOf } from './spec/wheels.js';
import { clamp } from './util.js';
import { $, cssv, hi } from './dom.js';
import { st } from './state.js';
import { drawWheel } from './draw.js';

const xt = hi($('#ct'), 760, 340);
const tun = { poly: [], p: [] };

export function buildTunnel() {
  const a = st.info; if (!a) return;
  const ox = (760 - a.L * 100) / 2;
  tun.poly = a.m.map(([x, y]) => [ox + x * 100, 280 - y * 100]);
  tun.minx = ox; tun.maxx = ox + a.L * 100; tun.midy = 280 - a.H * 50;
  tun.p = []; const lanes = 26;
  for (let i = 0; i < lanes; i++) { const y0 = 14 + i * (312 / (lanes - 1)); for (let k = 0; k < 6; k++)tun.p.push({ x: Math.random() * 800, y: y0, y0, tr: [], t: 0 }); }
}

function nearest(px, py) {
  const P = tun.poly, n = P.length; let bd = 1e12, qx = 0, qy = 0, inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [x1, y1] = P[j], [x2, y2] = P[i];
    if (((y1 > py) !== (y2 > py)) && (px < (x2 - x1) * (py - y1) / (y2 - y1) + x1)) inside = !inside;
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1; let t = clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1);
    const cx = x1 + t * dx, cy = y1 + t * dy, d = (px - cx) * (px - cx) + (py - cy) * (py - cy);
    if (d < bd) { bd = d; qx = cx; qy = cy; }
  }
  return { d: Math.sqrt(bd), qx, qy, inside };
}

export function drawTunnel(dt) {
  const x = xt, a = st.info, ink = cssv('--cv-ink');
  x.fillStyle = cssv('--cv'); x.fillRect(0, 0, 760, 340);
  x.fillStyle = cssv('--cv-grid'); x.fillRect(0, 300, 760, 40);
  x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 300); x.lineTo(760, 300); x.stroke();
  const U = 90 + 3.2 * st.vc, wakeW = a.H * 50 * (0.25 + a.R), wakeL = 30 + 300 * a.R;
  x.lineWidth = 1.6; x.lineCap = 'round';
  for (const p of tun.p) {
    p.x -= U * dt;
    const q = nearest(p.x, p.y);
    if (q.inside) { p.y += ((p.y > tun.midy) ? 1 : -1) * 3; p.x = q.qx + 1; }
    else if (q.d < 30) { const l = q.d || 1, dx = (p.x - q.qx) / l, dy = (p.y - q.qy) / l, s = 1 - q.d / 30; p.y += dy * s * s * U * dt * 3.2; p.x += dx * s * U * dt * 0.9; p.t = Math.max(p.t, s * 0.4); }
    const behind = tun.minx - p.x;
    if (behind > 0 && behind < wakeL && Math.abs(p.y - tun.midy) < wakeW + 30) {
      const k = (1 - behind / wakeL) * a.R; p.y += (Math.random() - 0.5) * U * dt * 5 * k; p.t = Math.max(p.t, k);
    } else if (behind > 0) { p.y += (p.y0 - p.y) * dt * 1.8; }
    else if (p.x > tun.maxx + 10) { p.y += (p.y0 - p.y) * dt * 3; }
    p.t *= 0.985;
    p.tr.push(p.x, p.y); if (p.tr.length > 28) p.tr.splice(0, 2);
    if (p.x < -12) { p.x = 770 + Math.random() * 30; p.y = p.y0; p.tr = []; p.t = 0; }
    if (p.tr.length > 3) {
      x.strokeStyle = p.t > 0.18 ? 'rgba(224,110,40,' + (0.35 + 0.5 * p.t) + ')' : 'rgba(60,160,200,.55)';
      x.beginPath(); x.moveTo(p.tr[0], p.tr[1]); for (let i = 2; i < p.tr.length; i += 2)x.lineTo(p.tr[i], p.tr[i + 1]); x.stroke();
    }
  }
  // body
  x.beginPath(); tun.poly.forEach(([X, Y], i) => i ? x.lineTo(X, Y) : x.moveTo(X, Y)); x.closePath();
  x.fillStyle = st.color; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(10,20,28,.8)'; x.stroke();
  const r = radius(wheelOf(st)); for (const ax of [a.axles.rear, a.axles.front]) drawWheel(x, tun.minx + ax * 100, 300 - r * 100, r * 100, 0); // B13b: at the chassis axles
  // drag arrow
  const v = st.vc / 3.6, F = 0.5 * RHO * a.Cd * a.A * v * v, len = clamp(F / 6, 10, 200);
  const ay = tun.midy - a.H * 50 - 22, ax = tun.maxx - 10;
  x.strokeStyle = cssv('--warn'); x.fillStyle = cssv('--warn'); x.lineWidth = 5; x.beginPath(); x.moveTo(ax, Math.max(ay, 22)); x.lineTo(ax - len, Math.max(ay, 22)); x.stroke();
  x.beginPath(); x.moveTo(ax - len - 14, Math.max(ay, 22)); x.lineTo(ax - len, Math.max(ay, 22) - 9); x.lineTo(ax - len, Math.max(ay, 22) + 9); x.fill();
  x.font = '600 14px Barlow,sans-serif'; x.textAlign = 'right'; x.fillText('air pushes back: ' + Math.round(F) + ' N', ax, Math.max(ay, 22) - 14);
  x.fillStyle = ink; x.textAlign = 'left'; x.fillText('wind \u2190 ' + st.vc + ' km/h', 10, 22); x.textAlign = 'left';
}

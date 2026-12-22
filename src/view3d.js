// The 3D car on the Body page: drag (or the arrow keys) to turn it. The shape and the drawing are in car3d.js.
import { CAR3D as D, CORNER } from './tuning.js';
import { build3d, render3d, picture } from './car3d.js';
import { layout } from './spec/chassis.js';
import { radius, wheelOf } from './spec/wheels.js';
import { liveInfo } from './sketch.js';
import { st } from './state.js';
import { $, cssv } from './dom.js';

const cv = $('#c3'), x = cv.getContext('2d'), pic = picture(), sprite = document.createElement('canvas'); // the car, before it goes on the background
cv.width = sprite.width = D.w; cv.height = sprite.height = D.h; cv.style.aspectRatio = D.w + ' / ' + D.h;
const xs = sprite.getContext('2d'), view = { yaw: D.yaw, pitch: D.pitch };
let mesh = null, builtFrom = null, builtKey = '', drawn = '', touched = matchMedia('(prefers-reduced-motion: reduce)').matches, drag = null;

const turnBy = (yaw, pitch) => { touched = true; view.yaw += yaw; view.pitch = Math.max(D.pitchMin, Math.min(D.pitchMax, view.pitch + pitch)); };
cv.addEventListener('pointerdown', e => { if (e.button !== 0) return; try { cv.setPointerCapture(e.pointerId); } catch { /* a pointer the page made up */ } drag = [e.clientX, e.clientY]; touched = true; });
cv.addEventListener('pointermove', e => { if (!drag) return; turnBy((e.clientX - drag[0]) * D.dragTurn, (e.clientY - drag[1]) * D.dragTurn); drag = [e.clientX, e.clientY]; });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { drag = null; });
cv.addEventListener('keydown', e => {
  const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
  e.preventDefault(); turnBy(k[0] * D.keyTurn, k[1] * D.keyTurn);
});

/* called every frame while the Body page shows. The car is only rebuilt when it changed, and only redrawn when something moved */
export function drawView3d(dt) {
  const info = liveInfo(); if (!info) return;
  const key = JSON.stringify([st.color, st.wheel, st.wheelC, st.chassis, st.sys, st.power, st.wing, st.aero]);
  if (info !== builtFrom || key !== builtKey) {
    builtFrom = info; builtKey = key; drawn = '';
    const lay = layout(st), wh = wheelOf(st);
    mesh = build3d({ info, color: st.color, floor: CORNER.clearance + (info.gap || 0), track: lay.track, tyre: wh.width / 1000, r: radius(wh), seat: info.axles.rear + lay.driver.x, wing: st.wing, aero: st.aero });
  }
  if (!touched) view.yaw += dt * D.spin;
  const bg = cssv('--cv'), now = [view.yaw, view.pitch, bg].join(); if (now === drawn) return; drawn = now;
  render3d(mesh, view, pic); xs.putImageData(new ImageData(pic.rgba, D.w, D.h), 0, 0);
  x.fillStyle = bg; x.fillRect(0, 0, D.w, D.h);
  const shape = pts => { x.beginPath(); pts.forEach(([a, b], i) => { const p = pic.ground(a, b); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.closePath(); x.fill(); };
  const R = Math.hypot(mesh.L / 2, mesh.half) + 0.15, round = Array.from({ length: 40 }, (_, i) => { const a = i * Math.PI / 20; return [mesh.L / 2 + R * Math.cos(a), R * Math.sin(a)]; });
  x.fillStyle = cssv('--cv-grid'); shape(round); // the turntable
  x.fillStyle = 'rgba(10,20,28,.35)'; const w = mesh.half * 0.95, L = mesh.L; shape([[0.15, -w], [L - 0.3, -w], [L, -w * 0.7], [L, w * 0.7], [L - 0.3, w], [0.15, w]]); // the shadow
  x.drawImage(sprite, 0, 0);
}

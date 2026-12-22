// Shared drawing: wheels and the car body.
import { radius, wheelOf } from './spec/wheels.js';
import { st } from './state.js';
import { CORNER } from './tuning.js';
import { layout } from './spec/chassis.js';
import { build3d } from './car3d.js';

export function drawWheel(x, cx, cy, r, ang) {
  x.save(); x.translate(cx, cy);
  x.fillStyle = '#1b2329'; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill();
  x.fillStyle = '#b8c3cc'; x.beginPath(); x.arc(0, 0, r * 0.62, 0, 7); x.fill();
  x.rotate(ang); x.strokeStyle = '#59656f'; x.lineWidth = Math.max(1, r * 0.1);
  for (let i = 0; i < 5; i++) { x.rotate(Math.PI * 2 / 5); x.beginPath(); x.moveTo(0, 0); x.lineTo(r * 0.58, 0); x.stroke(); }
  x.fillStyle = '#59656f'; x.beginPath(); x.arc(0, 0, r * 0.14, 0, 7); x.fill();
  x.restore();
}

/* draws body polygon (meters, y up) with its bottom edge at screen y=oy, left edge at ox.
   look (B15 compare): whose paint and wheels to draw, { color, wheel, wheelC }; the car in st when left out */
export function drawCar(x, info, sc, ox, oy, ang, outline, look = st) {
  x.beginPath();
  info.m.forEach(([mx, my], i) => { const X = ox + mx * sc, Y = oy - my * sc; i ? x.lineTo(X, Y) : x.moveTo(X, Y); });
  x.closePath();
  x.fillStyle = look.color; x.fill();
  x.lineWidth = outline || 1.5; x.strokeStyle = 'rgba(10,20,28,.75)'; x.lineJoin = 'round'; x.stroke();
  // B13b: the wheels sit at the chassis axles; the ground is the floor gap below the body's lowest point
  const r = radius(wheelOf(look)), ground = oy + (CORNER.clearance + (info.gap || 0)) * sc;
  for (const ax of [info.axles.rear, info.axles.front]) drawWheel(x, ox + ax * sc, ground - r * sc, r * sc, ang || 0);
}

/* the car in 3D, from its side view (info) and the parts in st. Kept until something changes, so it's cheap to ask for every frame */
let mesh = null, builtFrom = null, builtKey = '';
export function carMesh(info) {
  const key = JSON.stringify([st.color, st.wheel, st.wheelC, st.chassis, st.sys, st.power, st.wing, st.aero]);
  if (info === builtFrom && key === builtKey) return mesh;
  builtFrom = info; builtKey = key;
  const lay = layout(st), wh = wheelOf(st);
  return mesh = build3d({ info, color: st.color, floor: CORNER.clearance + (info.gap || 0), track: lay.track, tyre: wh.width / 1000, r: radius(wh), seat: info.axles.rear + lay.driver.x, wing: st.wing, aero: st.aero });
}

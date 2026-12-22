// The chase view on the Test drive page: puts chase.js's pictures on the drive scene's canvas, with the sky, hills, shadow and tyre smoke,
// and wires the Side / Chase switch (remembered on this device).
import { CHASE as V, TRACK } from './tuning.js';
import { course3d, drawChase, pose } from './chase.js';
import { picture } from './car3d.js';
import { carMesh } from './draw.js';
import { loadJSON, saveJSON } from './store.js';
import { $, $$, cssv } from './dom.js';
import { st } from './state.js';

const KEY = 'carlab.view';
let chase = loadJSON(KEY, 'chase') !== 'side'; // Chase unless you picked Side
export const chaseOn = () => chase;
[['Side', false], ['Chase', true]].forEach(([n, on]) => {
  const b = document.createElement('button'); b.className = 'chip'; b.textContent = n; b.setAttribute('aria-pressed', on === chase);
  b.addEventListener('click', () => { chase = on; saveJSON(KEY, on ? 'chase' : 'side'); $$('#views .chip').forEach(o => o.setAttribute('aria-pressed', o === b)); });
  $('#views').appendChild(b);
});

const canvas = () => { const c = document.createElement('canvas'); c.width = V.w; c.height = V.h; return c; };
const low = canvas(), x = low.getContext('2d'), layer = canvas(), lx = layer.getContext('2d'), scene = picture(V.w, V.h), car = picture(V.w, V.h);
const put = pic => { lx.putImageData(new ImageData(pic.rgba, V.w, V.h), 0, 0); x.drawImage(layer, 0, 0); };
const worlds = {}; // the day's and the night's course, each made once
let lean = 0, nose = 0, last = 0;

/* s: the Hill circuit's Sim (null at the start line), c: the spec. Draws onto out, a w x h drawing space */
export function drawChaseView(out, w, h, s, c) {
  const time = parseInt(cssv('--cv').slice(1, 3), 16) < 128 ? 'night' : 'day', col = V[time], world = worlds[time] ??= course3d(TRACK, col), mesh = carMesh(st.info);
  const now = performance.now(), f = 1 - Math.exp(-Math.min(0.1, (now - last) / 1000) * V.settle), to = pose(s, c); last = now;
  lean += (to.lean - lean) * f; nose += (to.nose - nose) * f;
  const ended = s && s.done ? s.out.kind : '', braking = !!s && !s.done && (s.mode === 'brake' || s.mode === 'regen');
  const view = drawChase(world, mesh, s ? s.x : 0, { lean, nose }, ended, braking, scene, car), y = Math.round(view.horizon);
  const sky = x.createLinearGradient(0, y - V.h * 0.6, 0, y); sky.addColorStop(0, col.sky); sky.addColorStop(1, col.low);
  x.fillStyle = sky; x.fillRect(0, 0, V.w, V.h);
  x.fillStyle = col.hill;
  for (let i = 0; i < V.w; i++) { const a = view.heading * V.lens + i; x.fillRect(i, y - Math.round(9 + 5 * Math.sin(a / 41) + 3 * Math.sin(a / 17 + 1)), 1, 40); } // far hills, sliding past as you turn
  x.fillStyle = col.grass[0]; x.fillRect(0, y, V.w, V.h);
  put(scene);
  x.fillStyle = 'rgba(10,20,28,.4)'; x.beginPath(); // the shadow
  [[0.1, -1], [mesh.L, -0.9], [mesh.L, 0.9], [0.1, 1]].forEach(([a, z], i) => { const p = view.screen(a, 0.02, z * mesh.half); i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); });
  x.fill();
  put(car);
  if (s && !s.done && s.gripUse > 0.97) for (let i = 0; i < 8; i++) { // tyres at the limit: smoke
    const t = (s.t * 4 + i * 0.37) % 1, p = view.screen(st.info.axles.rear - t * 2, 0.2 + t * 0.7, (i & 1 ? 1 : -1) * mesh.half), r = Math.round(p[2] * (0.15 + t * 0.4));
    x.fillStyle = 'rgba(225,230,234,' + (0.7 * (1 - t)).toFixed(2) + ')'; x.fillRect(Math.round(p[0] - r), Math.round(p[1] - r), 2 * r, 2 * r);
  }
  out.imageSmoothingEnabled = false; out.drawImage(low, 0, 0, w, h); out.imageSmoothingEnabled = true;
}

// Test drive view: side scene plus the track overview strips: the Hill circuit's (its x scale, sx, is shared with the speed trace in trace.js),
// then B23's thin strips for the other courses (TRACKS), each with its name and its own moving dot.
import { STOP_X, TRACK, TRACKS, G, CORNER, SCREEN, CHASE } from './tuning.js';
import { trackH, trackGrade, headingAt, cornerSpeed } from './sim.js';
import { $, cssv, hi, fmt } from './dom.js';
import { st, app, spec } from './state.js';
import { drawWheel } from './draw.js';
import { X0, X1, sx, textScale } from './trace.js';
import { chaseOn, drawChaseView } from './chaseview.js'; // the 3D view from behind
import { courseLabel, ending } from './courses.js'; // B23

const xd = hi($('#cd'), 760, 300), xo = hi($('#co'), 760, 76);

/* B23: a name line over each course strip (name and length on the left, the clock or the result on the right),
   and a thin strip for each course after the Hill circuit, stacked under the Hill circuit's */
const THIN_H = 40, PX_PER_M = 0.7; // drawing px: a thin strip's height; hills are drawn at the Hill circuit's 0.7 px per metre
function nameLine(T, before) {
  const p = document.createElement('p'); p.className = 'stripname'; p.title = T.about; // B23: what the course tests
  p.innerHTML = '<span>' + courseLabel(T) + '</span><span class="stripstat"></span>';
  before.before(p); return p.lastChild;
}
const strips = TRACKS.map((T, i) => {
  if (i === 0) return { T, stat: nameLine(T, $('#co')) };
  const cv = document.createElement('canvas'); cv.className = 'thinstrip'; cv.setAttribute('aria-label', T.n + ' course profile with car position');
  $('#ctr').before(cv); const stat = nameLine(T, cv);
  return { T, stat, x: hi(cv, 760, THIN_H) };
});
$('#ctr').insertAdjacentHTML('beforebegin', '<p class="stripname"><span>Speed on the Hill circuit</span></p>'); // the trace is the Hill circuit's
/* the clock while it drives, then how it ended */
function stripStatus(s) {
  if (!s) return '';
  if (!s.done) return fmt(s.finishT ?? s.t, 1) + ' s';
  const w = ending(s.out);
  return s.out.trial && s.out.kind === 'stopped' && s.out.finishT !== null ? w + ' s' : w;
}
function drawThin(o, T, s) {
  const H = THIN_H, base = H - 5, X = d => X0 + d / T.length * (X1 - X0), sy = h => base - h * PX_PER_M, step = T.length / 240;
  o.fillStyle = cssv('--cv'); o.fillRect(0, 0, 760, H);
  o.beginPath(); o.moveTo(X(0), H); for (let d = 0; d <= T.length; d += step) o.lineTo(X(d), sy(trackH(d, T))); o.lineTo(X(T.length), H); o.closePath();
  o.fillStyle = cssv('--cv-grid'); o.fill();
  o.strokeStyle = cssv('--cv-ink'); o.lineWidth = 1.5; o.beginPath(); for (let d = 0; d <= T.length; d += step) d ? o.lineTo(X(d), sy(trackH(d, T))) : o.moveTo(X(d), sy(trackH(d, T))); o.stroke();
  o.fillStyle = cssv('--accent'); o.globalAlpha = .25; for (const k of T.corners) o.fillRect(X(k.at), 3, Math.max(X(k.at + k.len) - X(k.at), 1.5), H - 3); o.globalAlpha = 1;
  if (T.lap) { o.strokeStyle = cssv('--muted'); o.lineWidth = 1; o.setLineDash([3, 3]); for (let d = T.lap; d < T.finish; d += T.lap) { o.beginPath(); o.moveTo(X(d), 3); o.lineTo(X(d), H); o.stroke(); } o.setLineDash([]); } // lap marks
  if (st.mode === 'trial') for (let j = 0; j < 6; j++) for (let i = 0; i < 2; i++) { o.fillStyle = (i + j) % 2 ? cssv('--cv-ink') : cssv('--cv'); o.fillRect(X(T.finish) - 4 + i * 4, 6 + j * 5, 4, 5); }
  o.fillStyle = cssv('--warn'); o.fillRect(X(T.length) - 3, 4, 6, H - 4);
  const px = s ? s.x : 0, r = 5 * Math.min(K, 2); // the dot grows a little on a phone, where the strip is drawn small
  o.fillStyle = st.color; o.strokeStyle = cssv('--cv-ink'); o.lineWidth = 2; o.beginPath(); o.arc(X(px), sy(trackH(px, T)) - r, r, 0, 7); o.fill(); o.stroke();
}
/* the name lines' clocks and the thin strips (the Hill circuit's own strip is drawn in drawDrive) */
function drawStrips() {
  strips.forEach(({ T, stat, x }, i) => {
    const s = app.sims[i] ?? null, t = stripStatus(s);
    if (stat.textContent !== t) stat.textContent = t;
    if (x) drawThin(x, T, s);
  });
}
let K = 1, thin = false; // B18 layout: label scale on a phone (see textScale in trace.js), set each frame
/* an inset's small label: SCREEN.labelPx on screen, shrunk only if it would spill out of the inset (maxW drawing px). Returns its size. */
function insetFont(x, text, maxW) {
  let px = SCREEN.labelPx * K; x.font = px.toFixed(1) + 'px Barlow,sans-serif';
  const w = x.measureText(text).width; if (w > maxW) { px *= maxW / w; x.font = px.toFixed(1) + 'px Barlow,sans-serif'; }
  return px;
}

/* small inset: the car seen from behind, leaning in bends (soft springs lean more) */
function drawRearView(x, s, c, a) {
  const X = 646, Y = 12, W = 102, H = 84, sc = 22, gy = Y + H - 14;
  x.save();
  x.fillStyle = cssv('--cv'); x.strokeStyle = cssv('--cv-grid'); x.lineWidth = 1;
  x.fillRect(X, Y, W, H); x.strokeRect(X + .5, Y + .5, W - 1, H - 1);
  x.strokeStyle = cssv('--cv-ink'); x.beginPath(); x.moveTo(X + 6, gy); x.lineTo(X + W - 6, gy); x.stroke();
  const k = s && s.corner >= 0 ? TRACK.corners[s.corner] : null, rolled = s && s.done && s.out.kind === 'rolled';
  const side = (rolled ? TRACK.corners[s.out.corner] : k)?.dir === 'right' ? -1 : 1; // body leans to the outside
  const lean = rolled ? Math.PI / 2 : s ? Math.min(s.alat, c.aLat) / G * (3 + 14 * c.kRoll) * Math.PI / 180 : 0;
  const tw = (c.track ?? CORNER.trackWidth) * sc, bh = Math.min(a.H * sc, 50), cx = X + W / 2;
  x.translate(cx + side * tw / 2, gy); x.rotate(side * lean); x.translate(-(cx + side * tw / 2), -gy);
  x.fillStyle = '#1b2329'; x.fillRect(cx - tw / 2 - 4, gy - 12, 8, 12); x.fillRect(cx + tw / 2 - 4, gy - 12, 8, 12);
  x.fillStyle = st.color; x.strokeStyle = 'rgba(10,20,28,.8)'; x.lineWidth = 1.5;
  x.beginPath(); x.roundRect(cx - tw / 2 - 2, gy - 8 - bh, tw + 4, bh, 5); x.fill(); x.stroke();
  x.restore();
  x.fillStyle = s && s.tipUse > 0.9 ? cssv('--warn') : cssv('--muted'); const t = rolled ? 'tipped over!' : 'rear view', fpx = insetFont(x, t, W - 6); x.textAlign = 'center';
  x.fillText(t, X + W / 2, Y + 2 + fpx); x.textAlign = 'left';
}

/* B05 aero: a rear wing on two struts over the tail (wings with real downforce only). The active wing lies flat when DRS is open. */
function drawWing(x, a, c, s, Ox, bodyBottom, sc) {
  if (!['wing', 'bigwing', 'active'].includes(c.wing)) return;
  const tail = a.m.filter(([mx]) => mx < a.L * 0.2), top = Math.max(...tail.map(p => p[1]), 0.3);
  const big = c.wing !== 'wing', w = (big ? 0.9 : 0.6) * sc, lift = (big ? 0.35 : 0.22) * sc;
  const X = Ox + 0.12 * a.L * sc, Y = bodyBottom - top * sc - lift;
  x.save();
  x.fillStyle = '#1b2329';
  x.fillRect(X + w * 0.25, Y, 3, lift); x.fillRect(X + w * 0.7, Y, 3, lift);  // struts
  x.translate(X + w / 2, Y); x.rotate(s && s.drs ? 0 : -0.18);               // flap: tilted for downforce, flat for DRS
  x.fillRect(-w / 2, -4, w, 6);
  x.restore();
}

/* the course seen from above: walk along it, turning where the bends are */
let plan = null;
function coursePlan() {
  if (plan) return plan;
  let X = 0, Y = 0; const pts = [];
  for (let d = 0; d <= STOP_X; d += 10) { pts.push([X, Y, d]); const h = headingAt(d + 5); X += 10 * Math.cos(h); Y += 10 * Math.sin(h); }
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  plan = { pts, minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
  return plan;
}
function drawMap(x, px, X) { // X: its left edge
  const Y = 12, W = 102, H = 84, P = coursePlan(), pad = 10;
  const k = Math.min((W - 2 * pad) / (P.maxX - P.minX), (H - 2 * pad - 8) / (P.maxY - P.minY));
  const mx = p => X + pad + (p[0] - P.minX) * k + ((W - 2 * pad) - (P.maxX - P.minX) * k) / 2;
  const my = p => Y + pad + 8 + (p[1] - P.minY) * k;
  x.save();
  x.fillStyle = cssv('--cv'); x.strokeStyle = cssv('--cv-grid'); x.lineWidth = 1;
  x.fillRect(X, Y, W, H); x.strokeRect(X + .5, Y + .5, W - 1, H - 1);
  x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = cssv('--muted'); x.lineWidth = 3; x.beginPath(); P.pts.forEach((p, i) => i ? x.lineTo(mx(p), my(p)) : x.moveTo(mx(p), my(p))); x.stroke();
  x.strokeStyle = cssv('--accent'); // bends in colour
  for (const c of TRACK.corners) { x.beginPath(); P.pts.filter(p => p[2] >= c.at && p[2] <= c.at + c.len).forEach((p, i) => i ? x.lineTo(mx(p), my(p)) : x.moveTo(mx(p), my(p))); x.stroke(); }
  const at = P.pts[Math.min(P.pts.length - 1, Math.round(px / 10))];
  x.fillStyle = st.color; x.strokeStyle = cssv('--cv-ink'); x.lineWidth = 1.5; x.beginPath(); x.arc(mx(at), my(at), 4.5, 0, 7); x.fill(); x.stroke();
  x.fillStyle = cssv('--muted'); const fpx = insetFont(x, 'map', W - 6); x.textAlign = 'center'; x.fillText('map', X + W / 2, Y + 2 + fpx); x.textAlign = 'left';
  x.restore();
}

/* roadside furniture in the road's frame: 14 px per metre, car at X = 0 */
function drawBendMarkers(x, px) {
  const M = 14;
  TRACK.corners.forEach((k, i) => {
    // red and white kerb along the far edge of the bend
    for (let d = Math.max(k.at, px - 40); d < Math.min(k.at + k.len, px + 75); d += 2) {
      const X = (d - px) * M; x.fillStyle = Math.floor(d / 2) % 2 ? '#d33a2c' : '#f4f6f7'; x.fillRect(X, -2, M * 2, 6);
    }
    // chevron boards: they point the way the road turns
    for (let d = k.at; d <= k.at + k.len; d += 10) {
      const X = (d - px) * M; if (X < -520 || X > 1000) continue;
      x.fillStyle = '#59656f'; x.fillRect(X - 1.5, -30, 3, 28);
      x.fillStyle = '#f4f6f7'; x.fillRect(X - 10, -50, 20, 22);
      x.strokeStyle = '#d33a2c'; x.lineWidth = 3.5; x.beginPath();
      const s = k.dir === 'right' ? 1 : -1; x.moveTo(X - 4 * s, -46); x.lineTo(X + 4 * s, -39); x.lineTo(X - 4 * s, -32); x.stroke();
    }
    // warning sign before the bend
    const d0 = k.at - 70, X = (d0 - px) * M;
    if (X > -520 && X < 1000) {
      x.fillStyle = '#59656f'; x.fillRect(X - 2, -44, 4, 42);
      x.save(); x.translate(X, -62); x.rotate(Math.PI / 4); x.fillStyle = '#f2c230'; x.strokeStyle = '#14212b'; x.lineWidth = 2; x.fillRect(-15, -15, 30, 30); x.strokeRect(-15, -15, 30, 30); x.restore();
      x.fillStyle = '#14212b'; x.font = '700 12px Barlow,sans-serif'; x.textAlign = 'center'; x.fillText('R' + k.radius, X, -58);
      x.fillText(k.dir === 'right' ? '\u21b1' : '\u21b0', X, -46); x.textAlign = 'left';
    }
  });
}

/* the scene from the side */
function drawSide(x, s, c, a, v, px) {
  const gr = trackGrade(px), tilt = Math.atan(gr) * 2.4;
  const sky = x.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, cssv('--cv')); sky.addColorStop(1, cssv('--cv-grid'));
  x.fillStyle = sky; x.fillRect(0, 0, 760, 300);
  // far hills
  x.fillStyle = cssv('--cv-grid'); x.globalAlpha = .9; x.beginPath(); x.moveTo(0, 300);
  const pan = headingAt(px) * 260, off = px * 0.6 + pan; for (let i = 0; i <= 760; i += 10) { const wx = i + off; x.lineTo(i, 170 - trackH(wx * 0.9 + 300) * 1.1 - 18 * Math.sin(wx / 90)); } x.lineTo(760, 300); x.fill(); x.globalAlpha = 1;
  // air streaks
  if (v > 2) {
    x.strokeStyle = cssv('--accent'); x.globalAlpha = .35; x.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) { const y = 95 + (i * 37 % 130), len = 18 + v * 1.8, X = 760 - ((s.air * 14 + i * 131) % 900) + 40, slant = s.corner >= 0 ? (TRACK.corners[s.corner].dir === 'right' ? 1 : -1) * s.alat * 2.2 : 0; x.beginPath(); x.moveTo(X, y); x.lineTo(X + len, y + slant); x.stroke(); }
    x.globalAlpha = 1;
  }
  x.save(); x.translate(300, 240); x.rotate(-tilt);
  x.fillStyle = '#46525c'; x.fillRect(-500, 0, 1500, 70);
  x.fillStyle = '#5d6a75'; x.fillRect(-500, 0, 1500, 3);
  x.fillStyle = '#e8eef2'; const ph = (px * 14) % 90; for (let X = -500 - ph; X < 1000; X += 90)x.fillRect(X, 28, 44, 4);
  drawBendMarkers(x, px);
  const sc = 46, Ox = -a.L * sc * 0.5, bodyBottom = -(0.2 + (a.gap || 0)) * sc; // B13b: the floor gap under the body
  const ended = s && s.done ? s.out.kind : '';
  if (ended === 'rolled' || ended === 'spun') { // on its roof, or knocked sideways
    const cy = bodyBottom - a.H * sc * 0.5;
    x.translate(0, cy); x.rotate(ended === 'rolled' ? Math.PI : 0.45); x.translate(0, -cy + (ended === 'rolled' ? -a.H * sc * 0.3 : 0));
  }
  x.beginPath(); a.m.forEach(([mx, my], i) => { const X = Ox + mx * sc, Y = bodyBottom - my * sc; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath();
  x.fillStyle = st.color; x.fill(); x.lineWidth = 1.8; x.lineJoin = 'round'; x.strokeStyle = 'rgba(10,20,28,.8)'; x.stroke();
  drawWing(x, a, c, s, Ox, bodyBottom, sc); // B05 aero
  const ang = s ? s.wheelAng : 0;
  for (const ax of [a.axles.rear, a.axles.front]) drawWheel(x, Ox + ax * sc, -c.r * sc, c.r * sc, ang); // B13b: at the chassis axles
  if (s && !s.done && s.gripUse > 0.97) { // tyres at the limit: smoke
    x.fillStyle = 'rgba(200,205,210,.55)';
    for (let i = 0; i < 6; i++) { const t = (s.t * 7 + i * 0.37) % 1; x.beginPath(); x.arc(Ox + a.axles.rear * sc - t * 60 - 4, -c.r * sc * 0.4 - t * 18, 5 + t * 12, 0, 7); x.fill(); }
  }
  if (s && s.mode === 'brake') { x.fillStyle = 'rgba(255,70,40,.9)'; x.beginPath(); x.arc(Ox + a.axles.front * sc, -c.r * sc, c.r * sc * 0.35, 0, 7); x.fill(); }
  x.restore();
}

const shown = [{}, {}]; // the two lines of words on the scene now: { s: whose run, t: since when, line }
export function drawDrive() {
  const x = xd, a = st.info, c = spec(), s = app.sim, px = s ? s.x : 0, chase = chaseOn();
  ({ k: K, thin } = textScale(xd.canvas));
  if (chase) drawChaseView(x, 760, 300, s, c, app.late); else drawSide(x, s, c, a, s ? s.v : 0, px);
  x.fillStyle = cssv('--cv-ink'); x.font = '600 ' + (14 * K).toFixed(1) + 'px Barlow,sans-serif';
  const L1 = 10 + 14 * K, L2 = L1 + 20 * K; // the two text lines, top left
  const label = { drive: 'power on', regen: 'regenerative braking', brake: 'friction brakes', coast: 'coasting' }[s ? s.mode : 'coast'];
  /* a line of text; over the chase view it gets a plain strip behind it, so it stays readable in front of trees and signs */
  const write = (text, X, Y) => {
    if (chase) { const ink = x.fillStyle; x.fillStyle = cssv('--cv'); x.globalAlpha = 0.85; x.fillRect(X - 6, Y - 14 * K, x.measureText(text).width + 12, 19 * K); x.globalAlpha = 1; x.fillStyle = ink; }
    x.fillText(text, X, Y);
  };
  const lines = []; // [text, colour name] for the two lines
  if (s && !s.done) lines[0] = [label + (s.drs ? ' \u00b7 DRS open' : ''), '--cv-ink'];
  if (!chase) drawRearView(x, s, c, a); // the chase view already shows the car from behind
  drawMap(x, px, chase ? 646 : 536); // in the corner when there is no rear view beside it
  const next = TRACK.corners.findIndex(k => k.at > px && k.at - px < 160);
  if (s && !s.done && s.corner < 0 && next >= 0) {
    const k = TRACK.corners[next];
    const aim = Math.round(cornerSpeed(c, k.radius, s.drv) * 3.6), far = Math.ceil((k.at - px) / 10) * 10;
    lines[1] = [thin ? k.n + ' in ' + far + ' m: aim ' + aim + ' km/h' : k.n + ' ahead in ' + far + ' m: ' + k.radius + ' m radius, turning ' + k.dir + '. Driver aims for ' + aim + ' km/h', '--warn']; // B18 layout: short on a phone
  }
  if (s && !s.done && s.corner >= 0) {
    const k = TRACK.corners[s.corner];
    lines[1] = [k.n + ' (' + k.radius + ' m, ' + k.dir + '): ' + (s.alat / G).toFixed(1) + ' g' + (thin ? '' : ' sideways'), s.gripUse > 0.9 ? '--warn' : '--accent'];
  }
  [L1, L2].forEach((y, i) => { // each line changes at most every CHASE.textS seconds, so it can be read and doesn't flicker
    const o = shown[i], now = performance.now(), want = lines[i] ?? null;
    if (!s || s.done || o.s !== s || (now - o.t > CHASE.textS * 1000 && String(want) !== String(o.line))) Object.assign(o, { s, t: now, line: want });
    if (o.line) { x.fillStyle = cssv(o.line[1]); write(o.line[0], 14, y); }
  });
  // overview
  const o = xo; o.fillStyle = cssv('--cv'); o.fillRect(0, 0, 760, 76);
  const sy = h => 62 - h * 0.7; // sx: shared with the speed trace below
  o.beginPath(); o.moveTo(sx(0), 70); for (let d = 0; d <= STOP_X; d += 30)o.lineTo(sx(d), sy(trackH(d))); o.lineTo(sx(STOP_X), 70); o.closePath();
  o.fillStyle = cssv('--cv-grid'); o.fill(); o.strokeStyle = cssv('--cv-ink'); o.lineWidth = 2; o.beginPath(); for (let d = 0; d <= STOP_X; d += 30)d ? o.lineTo(sx(d), sy(trackH(d))) : o.moveTo(sx(d), sy(trackH(d))); o.stroke();
  TRACK.corners.forEach((k, i) => { // bends: shaded band with the radius
    o.fillStyle = cssv('--accent'); o.globalAlpha = .18; o.fillRect(sx(k.at), 4, sx(k.at + k.len) - sx(k.at), 66); o.globalAlpha = 1;
    if (thin && i % 2) return; // B18 layout: a narrow strip shows every other corner number
    o.font = '600 ' + (11 * K).toFixed(1) + 'px Barlow,sans-serif'; o.textAlign = 'center'; o.fillText(String(i + 1), sx(k.at + k.len / 2), 3 + 11 * K); o.textAlign = 'left';
  });
  o.fillStyle = cssv('--warn'); o.fillRect(sx(STOP_X) - 3, 18, 6, 52);
  if (st.mode === 'trial') { // checkered finish line
    for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) { o.fillStyle = (i + j) % 2 ? cssv('--cv-ink') : cssv('--cv'); o.fillRect(sx(TRACK.finish) - 4 + i * 4, 22 + j * 5, 4, 5); }
    o.fillStyle = cssv('--muted'); o.font = (11 * K).toFixed(1) + 'px Barlow,sans-serif'; if (!thin) o.fillText('finish', sx(TRACK.finish) + 7, 23 + 11 * K); // a narrow strip: the flag says it, and 'wall' needs the room
  }
  o.fillStyle = cssv('--muted'); o.font = (12 * K).toFixed(1) + 'px Barlow,sans-serif'; o.textAlign = 'right'; o.fillText('wall', sx(STOP_X) - 8, 18 + 12 * K); o.textAlign = 'left'; if (!thin) o.fillText('start', X0, 14); // a narrow strip: corner 1's number sits where 'start' was
  o.fillStyle = st.color; o.strokeStyle = cssv('--cv-ink'); o.lineWidth = 2; o.beginPath(); o.arc(sx(px), sy(trackH(px)) - 7, 7, 0, 7); o.fill(); o.stroke();
  drawStrips(); // B23
}

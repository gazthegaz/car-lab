// Test drive view: side scene plus the track overview strip.
import { STOP_X, TRACK, G, CORNER } from './tuning.js';
import { trackH, trackGrade } from './sim.js';
import { $, cssv, hi } from './dom.js';
import { st, app, spec } from './state.js';
import { drawWheel } from './draw.js';

const xd = hi($('#cd'), 760, 300), xo = hi($('#co'), 760, 76);

/* small inset: the car seen from behind, leaning in bends (soft springs lean more) */
function drawRearView(x, s, c, a) {
  const X = 646, Y = 12, W = 102, H = 84, sc = 22, gy = Y + H - 14;
  x.save();
  x.fillStyle = cssv('--cv'); x.strokeStyle = cssv('--cv-grid'); x.lineWidth = 1;
  x.fillRect(X, Y, W, H); x.strokeRect(X + .5, Y + .5, W - 1, H - 1);
  x.strokeStyle = cssv('--cv-ink'); x.beginPath(); x.moveTo(X + 6, gy); x.lineTo(X + W - 6, gy); x.stroke();
  const k = s && s.corner >= 0 ? TRACK.corners[s.corner] : null, rolled = s && s.done && s.out.kind === 'rolled';
  const side = (rolled ? TRACK.corners[s.out.corner] : k)?.dir === 'right' ? -1 : 1; // body leans to the outside
  const lean = rolled ? Math.PI / 2 : s ? Math.min(s.alat, c.aLat) / G * (3 + 14 * c.Su.k) * Math.PI / 180 : 0;
  const tw = CORNER.trackWidth * sc, bh = Math.min(a.H * sc, 50), cx = X + W / 2;
  x.translate(cx + side * tw / 2, gy); x.rotate(side * lean); x.translate(-(cx + side * tw / 2), -gy);
  x.fillStyle = '#1b2329'; x.fillRect(cx - tw / 2 - 4, gy - 12, 8, 12); x.fillRect(cx + tw / 2 - 4, gy - 12, 8, 12);
  x.fillStyle = st.color; x.strokeStyle = 'rgba(10,20,28,.8)'; x.lineWidth = 1.5;
  x.beginPath(); x.roundRect(cx - tw / 2 - 2, gy - 8 - bh, tw + 4, bh, 5); x.fill(); x.stroke();
  x.restore();
  x.fillStyle = s && s.tipUse > 0.9 ? cssv('--warn') : cssv('--muted'); x.font = '11px Barlow,sans-serif'; x.textAlign = 'center';
  x.fillText(rolled ? 'tipped over!' : 'rear view', X + W / 2, Y + 13); x.textAlign = 'left';
}

export function drawDrive() {
  const x = xd, a = st.info, c = spec(), s = app.sim, v = s ? s.v : 0, px = s ? s.x : 0;
  const gr = trackGrade(px), tilt = Math.atan(gr) * 2.4;
  const sky = x.createLinearGradient(0, 0, 0, 300); sky.addColorStop(0, cssv('--cv')); sky.addColorStop(1, cssv('--cv-grid'));
  x.fillStyle = sky; x.fillRect(0, 0, 760, 300);
  // far hills
  x.fillStyle = cssv('--cv-grid'); x.globalAlpha = .9; x.beginPath(); x.moveTo(0, 300);
  const off = px * 0.6; for (let i = 0; i <= 760; i += 10) { const wx = i + off; x.lineTo(i, 170 - trackH(wx * 0.9 + 300) * 1.1 - 18 * Math.sin(wx / 90)); } x.lineTo(760, 300); x.fill(); x.globalAlpha = 1;
  // air streaks
  if (v > 2) {
    x.strokeStyle = cssv('--accent'); x.globalAlpha = .35; x.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) { const y = 95 + (i * 37 % 130), len = 18 + v * 1.8, X = 760 - ((s.air * 14 + i * 131) % 900) + 40; x.beginPath(); x.moveTo(X, y); x.lineTo(X + len, y); x.stroke(); }
    x.globalAlpha = 1;
  }
  x.save(); x.translate(300, 240); x.rotate(-tilt);
  x.fillStyle = '#46525c'; x.fillRect(-500, 0, 1500, 70);
  x.fillStyle = '#5d6a75'; x.fillRect(-500, 0, 1500, 3);
  x.fillStyle = '#e8eef2'; const ph = (px * 14) % 90; for (let X = -500 - ph; X < 1000; X += 90)x.fillRect(X, 28, 44, 4);
  const sc = 46, Ox = -a.L * sc * 0.5, bodyBottom = -0.2 * sc;
  const ended = s && s.done ? s.out.kind : '';
  if (ended === 'rolled' || ended === 'spun') { // on its roof, or knocked sideways
    const cy = bodyBottom - a.H * sc * 0.5;
    x.translate(0, cy); x.rotate(ended === 'rolled' ? Math.PI : 0.45); x.translate(0, -cy + (ended === 'rolled' ? -a.H * sc * 0.3 : 0));
  }
  x.beginPath(); a.m.forEach(([mx, my], i) => { const X = Ox + mx * sc, Y = bodyBottom - my * sc; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath();
  x.fillStyle = st.color; x.fill(); x.lineWidth = 1.8; x.lineJoin = 'round'; x.strokeStyle = 'rgba(10,20,28,.8)'; x.stroke();
  const ang = s ? s.wheelAng : 0;
  for (const f of [0.22, 0.78]) drawWheel(x, Ox + f * a.L * sc, -c.r * sc, c.r * sc, ang);
  if (s && s.mode === 'brake') { x.fillStyle = 'rgba(255,70,40,.9)'; x.beginPath(); x.arc(Ox + 0.78 * a.L * sc, -c.r * sc, c.r * sc * 0.35, 0, 7); x.fill(); }
  x.restore();
  x.fillStyle = cssv('--cv-ink'); x.font = '600 14px Barlow,sans-serif';
  const label = { drive: 'power on', regen: 'regenerative braking', brake: 'friction brakes', coast: 'coasting' }[s ? s.mode : 'coast'];
  if (s && !s.done) x.fillText(label, 14, 24);
  drawRearView(x, s, c, a);
  if (s && !s.done && s.corner >= 0) {
    const k = TRACK.corners[s.corner];
    x.fillStyle = s.gripUse > 0.9 ? cssv('--warn') : cssv('--accent');
    x.fillText('bend ' + (s.corner + 1) + ' (' + k.radius + ' m, ' + k.dir + '): ' + (s.alat / G).toFixed(2) + ' g sideways', 14, 44);
  }
  // overview
  const o = xo; o.fillStyle = cssv('--cv'); o.fillRect(0, 0, 760, 76);
  const X0 = 24, X1 = 736, sx = d => X0 + d / STOP_X * (X1 - X0), sy = h => 62 - h * 0.7;
  o.beginPath(); o.moveTo(sx(0), 70); for (let d = 0; d <= STOP_X; d += 30)o.lineTo(sx(d), sy(trackH(d))); o.lineTo(sx(STOP_X), 70); o.closePath();
  o.fillStyle = cssv('--cv-grid'); o.fill(); o.strokeStyle = cssv('--cv-ink'); o.lineWidth = 2; o.beginPath(); for (let d = 0; d <= STOP_X; d += 30)d ? o.lineTo(sx(d), sy(trackH(d))) : o.moveTo(sx(d), sy(trackH(d))); o.stroke();
  TRACK.corners.forEach((k, i) => { // bends: shaded band with the radius
    o.fillStyle = cssv('--accent'); o.globalAlpha = .18; o.fillRect(sx(k.at), 4, sx(k.at + k.len) - sx(k.at), 66); o.globalAlpha = 1;
    o.font = '600 11px Barlow,sans-serif'; o.textAlign = 'center'; o.fillText('bend ' + (i + 1) + ' \u00b7 R' + k.radius, sx(k.at + k.len / 2), 14); o.textAlign = 'left';
  });
  o.fillStyle = cssv('--warn'); o.fillRect(sx(STOP_X) - 3, 18, 6, 52);
  if (st.mode === 'trial') { // checkered finish line
    for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) { o.fillStyle = (i + j) % 2 ? cssv('--cv-ink') : cssv('--cv'); o.fillRect(sx(TRACK.finish) - 4 + i * 4, 22 + j * 5, 4, 5); }
    o.fillStyle = cssv('--muted'); o.font = '11px Barlow,sans-serif'; o.fillText('finish', sx(TRACK.finish) + 7, 34);
  }
  o.fillStyle = cssv('--muted'); o.font = '12px Barlow,sans-serif'; o.textAlign = 'right'; o.fillText('wall', sx(STOP_X) - 8, 30); o.textAlign = 'left'; o.fillText('start', X0, 14);
  o.fillStyle = st.color; o.strokeStyle = cssv('--cv-ink'); o.lineWidth = 2; o.beginPath(); o.arc(sx(px), sy(trackH(px)) - 7, 7, 0, 7); o.fill(); o.stroke();
}

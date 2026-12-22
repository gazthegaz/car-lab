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
import { bodyMass } from './spec/body.js';
import { HARD, CORNER, EDIT, PRESETS } from './tuning.js';
import { simplify, nearestDot, nearestSegment, addDot, removeDot, moveDot, pushUndo } from './edit.js'; // B19 edit
import { roundPx } from './builds.js'; // B16 saves

const cs = $('#cs'), xs = hi(cs, 760, 340);
let stroke = null; // a fresh drawing while the finger is down

function pos(e, c, w, h) { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * h / r.height]; }
const at = e => pos(e, cs, 760, 340);
const inStage = p => [clamp(p[0], 4, 756), clamp(p[1], 4, 296)];

/* the size checks for a drawing or an edited line (sat on the floor): a message, or '' if it fits */
function sizeError(s) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of s) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 - x0 < 150 || y1 - y0 < 45) return 'That shape is too small. A car should be at least 1.5 m long and half a meter tall, so draw bigger.';
  if (x1 - x0 > 640) return 'That one is too long for the stage. Try a shorter car, under about 6 m.';
  return '';
}

/* ---------- B19 edit: dots on the kid's own line (st.stroke), selection, undo ---------- */
let sel = -1;            // the selected dot, or -1
let drag = null;         // a dot being dragged: { i, px (the line as it is now), sx, sy (where the press started, screen px), moved, added, timer }
let preview = null, previewDirty = false; // the snapped line while dragging, worked out at most once a frame
let undoStack = [], keepUndo = false, baseCount = 0; // baseCount: the dots the line started with (the brick has 4)
let lastLineTap = null;  // { t, p }: the last press on the line, for a double-click
let shrink = null;       // a removed dot shrinking away: { p, t }
let simplifiedOnce = false, keyPushed = false;

const scale = () => (cs.getBoundingClientRect().width || STAGE.w) / STAGE.w; // screen px per stage px
const hitR = type => (type === 'touch' ? EDIT.hitTouchPx : EDIT.hitMousePx) / 2 / scale(); // stage px
const xAt = i => { const p = st.stroke[i], k = 16 / scale(); return [p[0] + k, p[1] - k]; }; // the ✕ beside the selected dot
const minDots = () => Math.min(EDIT.minDots, baseCount);
const pressChips = () => { const keys = Object.keys(PRESETS); $$('#presets .chip').forEach((b, i) => b.setAttribute('aria-pressed', keys[i] === st.preset)); };
const undoBtn = $('#undoBody');
const updUndo = () => { if (undoBtn) undoBtn.disabled = !undoStack.length; };

/* remember the outline now, so Undo can bring it back (main.js calls this before a preset click) */
export function pushOutline() {
  if (!st.stroke) return;
  undoStack = pushUndo(undoStack, { px: st.stroke, preset: st.preset ?? null, base: baseCount }, EDIT.undo);
  keepUndo = true; updUndo();
}

/* an edited line: sat on the floor, checked, then loaded like a drawing. false (and the note says why) if it didn't fit; the old line stays */
function commit(px, push = true) {
  const s = sitOnFloor(px), err = sizeError(s);
  if (err) { say(err); return false; }
  if (push) pushOutline(); else keepUndo = true;
  st.preset = null; pressChips();
  setStroke(roundPx(s), true); // B16 saves: kept to 0.1 px
  return true;
}

/* take dot i away, if the line has dots to spare */
function removeAt(i, keyboard) {
  const out = removeDot(st.stroke, i, minDots());
  if (!out) { const m = minDots(); tell(m === EDIT.minDots ? 'A body needs at least ' + m + ' dots.' : 'A body needs at least ' + EDIT.minDots + ' dots, or as many as it started with (' + m + ').'); return; }
  const p = st.stroke[i];
  if (commit(out)) {
    if (!reduced()) shrink = { p, t: performance.now() };
    sel = keyboard ? Math.min(i, st.stroke.length - 1) : -1;
    note('Dot ' + (i + 1) + ' removed. Drag Cd ' + st.info.Cd.toFixed(2) + '.');
  }
}

/* add a dot on segment i at p (stage px): the new line, or null if there are already as many as allowed */
function withDot(i, p) {
  if (st.stroke.length >= EDIT.maxDots * EDIT.maxAddMul) { tell('That\u2019s the most dots a body can have (' + EDIT.maxDots * EDIT.maxAddMul + ').'); return null; }
  return addDot(st.stroke, i, p);
}

/* Undo: the last outline back, with its "Start from" chip */
function undo() {
  const e = undoStack.pop(); updUndo();
  if (!e) return;
  st.preset = e.preset; pressChips(); keepUndo = true; sel = -1; drag = null; stroke = null;
  const m = setStroke(e.px, true); baseCount = e.base;
  tell((m ? m + ' ' : '') + 'Your shape from before is back.');
}

/* the snap's sentence, then ours */
const note = extra => { const m = $('#sketchNote').dataset.snap || ''; tell((m ? m + ' ' : '') + extra); };

/* what is under the pointer: 'x' (the ✕), 'dot', 'line' or '' (the empty grid) */
function hitTest(p, type) {
  if (!st.stroke || stroke) return { kind: '' };
  const r = hitR(type);
  if (sel >= 0 && sel < st.stroke.length) { const q = xAt(sel); if (Math.hypot(p[0] - q[0], p[1] - q[1]) <= r) return { kind: 'x' }; }
  const i = nearestDot(st.stroke, p, r); if (i >= 0) return { kind: 'dot', i };
  const g = nearestSegment(st.stroke, p, EDIT.segHitPx / scale()); if (g) return { kind: 'line', g };
  return { kind: '' };
}

cs.addEventListener('pointerdown', e => {
  if (e.button !== 0) return; // a right-click removes a dot (contextmenu, below)
  try { cs.setPointerCapture(e.pointerId); } catch { /* a pointer the page made up */ }
  const p = at(e), h = hitTest(p, e.pointerType), now = performance.now();
  const grab = (i, px, added) => {
    sel = i; drag = { i, px, sx: e.clientX, sy: e.clientY, off: [px[i][0] - p[0], px[i][1] - p[1]], moved: false, added, timer: 0 }; // off: the dot doesn't jump to the finger
    if (!added && e.pointerType !== 'mouse') drag.timer = setTimeout(() => { // hold still on a dot: it's removed
      if (!drag || drag.moved) return; const j = drag.i; drag = null; removeAt(j);
    }, EDIT.longPressMs);
    cs.style.cursor = 'grabbing';
  };
  if (h.kind === 'x') { removeAt(sel); return; }
  if (h.kind === 'dot') { grab(h.i, st.stroke, false); return; }
  if (h.kind === 'line') {
    const dbl = lastLineTap && now - lastLineTap.t < EDIT.doubleMs && Math.hypot(p[0] - lastLineTap.p[0], p[1] - lastLineTap.p[1]) <= hitR(e.pointerType);
    lastLineTap = dbl ? null : { t: now, p };
    if (dbl) { const px = withDot(h.g.i, h.g.at); if (px) { grab(h.g.i + 1, px, true); previewDirty = true; } }
    else sel = -1;
    return;
  }
  sel = -1; stroke = [inStage(p)]; // the empty grid: a fresh drawing
});

cs.addEventListener('pointermove', e => {
  const p = at(e);
  if (stroke) { const l = stroke[stroke.length - 1]; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 7) stroke.push(inStage(p)); return; }
  if (drag) {
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > EDIT.slopPx) { drag.moved = true; clearTimeout(drag.timer); }
    if (drag.moved) { drag.px = moveDot(drag.px, drag.i, inStage([p[0] + drag.off[0], p[1] + drag.off[1]])); previewDirty = true; }
    return;
  }
  cs.style.cursor = { x: 'pointer', dot: 'grab', line: 'copy' }[hitTest(p, e.pointerType).kind] || 'crosshair';
});

const endStroke = () => {
  if (!stroke) return; let s = stroke; stroke = null;
  if (s.length < 3) return; // a tap on the empty grid does nothing
  if (s.length < 8) { say('Draw a longer line around the whole car outline.'); return; }
  s = sitOnFloor(smoothStroke(s));
  const err = sizeError(s); if (err) { say(err); return; }
  s = simplify(s, EDIT.maxDots, EDIT.simplifyPx, EDIT.minDots); // B19 edit: the dots you see are the line that is measured
  const had = !!st.stroke; pushOutline();
  st.preset = null; pressChips(); setStroke(roundPx(s)); // B16 saves: the kid's own drawing, kept to 0.1 px so a reload gives exactly the same car
  let extra = had ? 'New shape drawn. Undo brings your old one back.' : '';
  if (!simplifiedOnce) { simplifiedOnce = true; extra += ' Your line became ' + s.length + ' dots joined by straight lines, and the numbers come from exactly that (so the air drag can differ a tiny bit from your wobbly line). Drag a dot to change the shape.'; }
  if (extra) note(extra.trim());
};
const endDrag = cancel => {
  const d = drag; drag = null; preview = null; if (!d) return;
  clearTimeout(d.timer); cs.style.cursor = '';
  if (cancel || !(d.moved || d.added)) return;
  const was = st.info && st.info.Cd;
  if (commit(d.px)) { sel = d.i; if (!d.moved) note('Dot added. Drag it to change the shape.'); else if (was) note('Drag Cd ' + was.toFixed(2) + ' \u2192 ' + st.info.Cd.toFixed(2) + '.'); }
  else if (d.added) sel = -1; // a line that doesn't fit springs back
};
cs.addEventListener('pointerup', () => { endStroke(); endDrag(false); });
cs.addEventListener('pointercancel', () => { endStroke(); endDrag(true); });
cs.addEventListener('contextmenu', e => { // right-click a dot: it's removed. No menu on the canvas
  e.preventDefault();
  if (drag || stroke || !st.stroke) return;
  const i = nearestDot(st.stroke, at(e), hitR('mouse')); if (i >= 0) removeAt(i);
});

/* the keyboard: arrows move the selected dot, , and . pick one, Delete removes it, Enter adds one, Escape lets go */
cs.addEventListener('focus', () => { // a tab into the canvas, not a click
  if (!st.stroke || drag || stroke || !cs.matches(':focus-visible')) return; if (sel < 0) sel = 0; tell('Dot ' + (sel + 1) + ' of ' + st.stroke.length + ' selected.'); });
cs.addEventListener('keydown', e => {
  if (!st.stroke || e.ctrlKey || e.metaKey || e.altKey) return;
  const n = st.stroke.length, d = e.shiftKey ? 10 : 1, mv = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }[e.key];
  if (mv) {
    e.preventDefault(); if (sel < 0) sel = 0;
    const q = st.stroke[sel];
    if (commit(moveDot(st.stroke, sel, inStage([q[0] + mv[0], q[1] + mv[1]])), !keyPushed)) { keyPushed = true; note('Dot ' + (sel + 1) + ' moved. Drag Cd ' + st.info.Cd.toFixed(2) + '.'); }
  } else if (e.key === ',' || e.key === '.') {
    e.preventDefault(); sel = ((sel < 0 ? 0 : sel + (e.key === '.' ? 1 : -1)) + n) % n; tell('Dot ' + (sel + 1) + ' of ' + n + ' selected.');
  } else if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault(); if (sel >= 0) removeAt(sel, true);
  } else if (e.key === 'Enter') {
    e.preventDefault(); if (sel < 0) sel = 0;
    const a = st.stroke[sel], b = st.stroke[(sel + 1) % n], px = withDot(sel, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
    if (px && commit(px)) { sel = sel + 1; note('Dot ' + (sel + 1) + ' added. The body has ' + st.stroke.length + ' dots.'); }
  } else if (e.key === 'Escape') { sel = -1; tell('No dot selected.'); }
});
cs.addEventListener('keyup', e => { if (e.key.startsWith('Arrow')) keyPushed = false; }); // one Undo step for a run of arrow presses

if (undoBtn) undoBtn.addEventListener('click', undo);
document.addEventListener('keydown', e => { // Ctrl+Z or Cmd+Z on the Body page, unless you're typing
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'z') return;
  const t = e.target; if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
  if ($('#page-body').hidden || !undoStack.length) return;
  e.preventDefault(); undo();
});

/* a warning under the canvas, or (no msg) the how-to-draw help */
export function say(msg) {
  $('#sketchNote').dataset.snap = '';
  $('#sketchNote').innerHTML = msg ? '<b style="color:var(--warn)">' + msg + '</b>' :
    '<b>Draw with the mouse or your finger.</b> Press on the empty grid, drag around the outline of a car side view, and let go. The nose is on the right. Draw around the dashed shapes: they are the driver and the parts inside. If your line cuts into one, it is pushed out to fit. <b>Drag a dot</b> to change the shape, <b>double-click the line</b> (or double-tap) to add a dot, and <b>right-click a dot</b> (or hold your finger on it) to remove it.';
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
    const kgOf = px => { const b = bodyMass(analyze(px), st.frame ?? 'steel', st.panels ?? 'steel'); return b.interior + b.frameM + b.panelM; };
    const kg = Math.round(kgOf(res.px) - kgOf(st.stroke));
    msg = moveText(res.moved, hard.wb, kg);
  } else if (res.moved.length) msg = moveText(res.moved, hard.wb);
  else if (parts && lastMoved) msg = 'Everything fits inside your own drawing again.';
  lastMoved = res.moved.length;
  tell(msg); $('#sketchNote').dataset.snap = msg; // B19 edit: kept, so an edit's own sentence can follow it
  setBody(res.px, hard.axlesPx);
  return msg;
}

/* load a new outline (px on the stage): a drawing, sat on the floor, or a preset. Returns the snap's sentence ('' if nothing moved).
   B19 edit: edit true keeps the count of dots it started with. A load from outside (a saved car) starts a fresh Undo, unless pushOutline() came just before */
export function setStroke(px, edit = false) {
  if (!keepUndo) { undoStack = []; updUndo(); }
  keepUndo = false;
  if (!edit) baseCount = px.length;
  if (sel >= px.length) sel = -1;
  st.stroke = px; return applySnap(false);
}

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

/* B19 edit: the kid's own line, thin (dashed where the snap pushed the body out), with a dot on each corner; the selected dot has a bigger ring and a ✕ */
function drawDots(x, px, snapped) {
  const k = 1 / scale(), ink = cssv('--cv-ink'), acc = cssv('--accent'), bg = cssv('--cv');
  x.save(); x.lineJoin = 'round';
  x.beginPath(); px.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath();
  if (snapped) { x.strokeStyle = bg; x.lineWidth = 3.5 * k; x.globalAlpha = 0.6; x.stroke(); x.setLineDash([4 * k, 3 * k]); } // a pale halo, so the dashes show inside the body
  x.strokeStyle = ink; x.lineWidth = 1.2 * k; x.globalAlpha = 0.85; x.stroke(); x.setLineDash([]); x.globalAlpha = 1;
  const r = EDIT.dotPx / 2 * k;
  px.forEach((p, i) => {
    const big = i === sel && !stroke;
    x.beginPath(); x.arc(p[0], p[1], big ? r * 1.6 : r, 0, 7); x.fillStyle = acc; x.fill();
    x.lineWidth = (big ? 3 : 2) * k; x.strokeStyle = big ? ink : bg; x.stroke();
  });
  if (sel >= 0 && sel < px.length && !drag && px === st.stroke) { // the ✕ that removes the selected dot
    const [cx, cy] = xAt(sel), R = 9 * k, d = 3.5 * k;
    x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fillStyle = cssv('--warn'); x.fill(); x.lineWidth = 2 * k; x.strokeStyle = bg; x.stroke();
    x.beginPath(); x.moveTo(cx - d, cy - d); x.lineTo(cx + d, cy + d); x.moveTo(cx + d, cy - d); x.lineTo(cx - d, cy + d); x.strokeStyle = '#fff'; x.stroke();
  }
  if (shrink) { // a removed dot shrinking away
    const f = 1 - (performance.now() - shrink.t) / EDIT.shrinkMs;
    if (f <= 0) shrink = null; else { x.globalAlpha = f; x.beginPath(); x.arc(shrink.p[0], shrink.p[1], r * 1.6 * f, 0, 7); x.fillStyle = acc; x.fill(); }
  }
  x.restore();
}

/* the body as it looks right now, for the 3D view: while a dot is dragged, the snapped line so far */
let liveFrom = null, live = null;
export function liveInfo() {
  if (!drag || !preview) return st.info;
  if (preview !== liveFrom) { liveFrom = preview; live = analyze(preview, hardFor().axlesPx); }
  return live;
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
  } else if (drag && (drag.moved || drag.added)) { // B19 edit: a dot on the move, and a faint line of what the snap will make of it
    wheels(); drawGhosts(x, hard);
    if (previewDirty) { previewDirty = false; preview = snap(sitOnFloor(drag.px), hard).px; }
    if (preview) { x.save(); x.beginPath(); preview.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.globalAlpha = 0.18; x.fillStyle = st.color; x.fill(); x.globalAlpha = 0.6; x.strokeStyle = ink; x.lineWidth = 1.5; x.stroke(); x.restore(); }
    drawDots(x, drag.px, false);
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
    if (st.stroke) drawDots(x, st.stroke, st.pts !== st.stroke); // B19 edit
  } else { wheels(); drawGhosts(x, hard); }
}

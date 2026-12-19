// Entry point: tabs, presets, paint, sim speed, run button and the frame loop.
import { PRESETS, COLORS } from './tuning.js';
import { presetPx } from './body.js';
import { Sim } from './sim.js';
import { $, $$, hi } from './dom.js';
import { st, app, spec, driver } from './state.js';
import { drawSketch, say } from './sketch.js';
import { drawTunnel } from './tunnel.js';
import { drawDrive } from './drive.js';
import { drawTrace, pickGhosts } from './trace.js';
import { buildBin, setBody, refreshSpec } from './bin.js';
import { updateHud, resetSim } from './hud.js';
import { logRun } from './log.js';

function showTab(t) {
  st.tab = t;
  for (const k of ['sketch', 'tunnel', 'drive']) { $('#tab-' + k).setAttribute('aria-selected', k === t); $('#view-' + k).hidden = k !== t; }
}
$$('.tabs button').forEach(b => b.addEventListener('click', () => showTab(b.id.replace('tab-', ''))));
Object.entries(PRESETS).forEach(([k, v]) => {
  const b = document.createElement('button'); b.className = 'chip'; b.textContent = v.n; b.setAttribute('aria-pressed', k === 'sedan');
  b.addEventListener('click', () => { $$('#presets .chip').forEach(o => o.setAttribute('aria-pressed', o === b)); setBody(presetPx(k)); say(); });
  $('#presets').appendChild(b);
});
COLORS.forEach((col, i) => {
  const b = document.createElement('button'); b.className = 'sw'; b.style.background = col; b.setAttribute('aria-label', 'Paint ' + (i + 1)); b.setAttribute('aria-pressed', i === 0);
  b.addEventListener('click', () => { st.color = col; $$('#colors .sw').forEach(o => o.setAttribute('aria-pressed', o === b)); });
  $('#colors').appendChild(b);
});
[1, 4, 12, 40].forEach(m => {
  const b = document.createElement('button'); b.className = 'chip'; b.textContent = '\u00d7' + m; b.setAttribute('aria-pressed', m === st.mult);
  b.addEventListener('click', () => { st.mult = m; $$('#mults .chip').forEach(o => o.setAttribute('aria-pressed', o === b)); });
  $('#mults').appendChild(b); $('#mults').style.display = 'inline-flex'; $('#mults').style.gap = '6px';
});
[['cruise', 'Cruise test'], ['trial', 'Time trial']].forEach(([m, label]) => {
  const b = document.createElement('button'); b.className = 'chip'; b.textContent = label; b.setAttribute('aria-pressed', m === st.mode);
  b.addEventListener('click', () => { st.mode = m; $$('#modes .chip').forEach(o => o.setAttribute('aria-pressed', o === b)); resetSim(); refreshSpec(); });
  $('#modes').appendChild(b); $('#modes').style.display = 'inline-flex'; $('#modes').style.gap = '6px';
});
$('#run').addEventListener('click', () => {
  $('#result').innerHTML = '';
  app.sim = new Sim(spec(), st.mode === 'trial' ? Infinity : st.vc / 3.6, logRun, driver()); acc = 0;
});
$('#stop').addEventListener('click', resetSim);

/* ---------- main loop ---------- */
const xtr = hi($('#ctr'), 760, 150); // the speed trace under the track strip
let acc = 0, lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; app.idleWheel += dt * 0.8;
  const sim = app.sim;
  if (sim && !sim.done) {
    acc += dt * st.mult; let n = 0;
    while (acc >= 0.02 && n < 1500 && !sim.done) { sim.step(0.02); acc -= 0.02; n++; }
    if (acc > 1) acc = 0;
    updateHud();
  }
  if (st.tab === 'sketch') drawSketch();
  else if (st.tab === 'tunnel') drawTunnel(dt);
  else { drawDrive(); const g = pickGhosts(app.sim, st.log, st.mode); drawTrace(xtr, app.sim, g.ghost, g.best); }
  requestAnimationFrame(frame);
}
buildBin();
setBody(presetPx('sedan'));
showTab('sketch');
requestAnimationFrame(frame);

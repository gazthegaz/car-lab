// Entry point: the page nav (PAGES, with the hash so the back button works), Back/Next, presets, paint, sim speed, run button and the frame loop.
import { PRESETS, COLORS, CHASSIS } from './tuning.js';
import { presetPx } from './body.js';
import { Sim } from './sim.js';
import { $, $$, hi } from './dom.js';
import { st, app, spec, driver } from './state.js';
import { drawSketch, setStroke, pushOutline } from './sketch.js'; // B19 edit: pushOutline
import { drawView3d } from './view3d.js'; // the 3D car on the Body page
import { drawTunnel } from './tunnel.js';
import { drawDrive } from './drive.js';
import { drawTrace, pickGhosts } from './trace.js';
import { buildPage, refreshSpec } from './bin.js';
import { PAGES, pageShown } from './pages.js';
import { buildSummary, drawSummaryCar } from './summary.js';
import { updateHud, resetSim } from './hud.js';
import { courseDone } from './log.js'; // B23: each course's Sim reports here; the Hill circuit's logs the run
import { TRACKS } from './tuning.js'; // B23
import { keepPace } from './courses.js'; // the long courses keep pace with the Hill circuit
import { shelfSeen, wireShelf } from './shelf.js'; // B11 trophy shelf
import { startCar, scheduleSave, wireSaves } from './saves.js'; // B16 saves
import { wireChallenges } from './challengeview.js'; // B17 challenges
import { renderCompare, wireCompare } from './compare.js'; // B15 compare

/* ---------- the page nav ---------- */
const shown = () => PAGES.filter(p => pageShown(p));
const pageOf = id => shown().find(p => p.id === id);

function buildNav() {
  const list = shown();
  $('#pnav').innerHTML = ['build', 'test'].map(step => '<div class="step" role="presentation"><span class="steplbl" aria-hidden="true">' + (step === 'build' ? 'Build' : 'Test') + '</span><div class="steptabs" role="presentation">' +
    list.filter(p => p.step === step).map(p => '<button role="tab" id="tab-' + p.id + '" aria-controls="page-' + p.id + '" aria-selected="false" tabindex="-1"><span class="n">' + (list.indexOf(p) + 1) + '</span>' + p.n + '</button>').join('') + '</div></div>').join('');
  // B18 layout: on a phone the strip scrolls; a soft fade shows the edge that has more tabs
  const fade = () => { const n = $('#pnav'); n.classList.toggle('more-l', n.scrollLeft > 2); n.classList.toggle('more-r', n.scrollLeft + n.clientWidth < n.scrollWidth - 2); };
  $('#pnav').addEventListener('scroll', fade, { passive: true }); new ResizeObserver(fade).observe($('#pnav'));
  $('#pnav').addEventListener('click', e => { const b = e.target.closest('[role="tab"]'); if (b) go(b.id.slice(4)); });
  $('#pnav').addEventListener('keydown', e => {
    const i = list.findIndex(p => p.id === st.page), j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: list.length - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault();
    const p = list[(j + list.length) % list.length]; go(p.id); $('#tab-' + p.id).focus();
  });
}

/* go to a page through the hash, so the phone's back button returns to the page before */
function go(id) { if (location.hash.slice(1) !== id) location.hash = id; else showPage(id); }

function showPage(id) {
  const list = shown(), p = pageOf(id) || list[0], i = list.indexOf(p);
  st.page = p.id;
  for (const q of PAGES) {
    $('#page-' + q.id).hidden = q.id !== p.id;
    const t = $('#tab-' + q.id);
    if (t) { t.setAttribute('aria-selected', q.id === p.id); t.tabIndex = q.id === p.id ? 0 : -1; }
  }
  const strip = $('#pnav'), tab = $('#tab-' + p.id); // keep the chosen tab in view on a phone, without moving the page
  strip.scrollLeft = Math.max(0, tab.offsetLeft - strip.clientWidth / 2 + tab.offsetWidth / 2);
  const prev = list[i - 1], next = list[i + 1];
  $('#prevPg').hidden = !prev; $('#nextPg').hidden = !next;
  if (prev) $('#prevPg').textContent = '\u2190 ' + prev.n;
  if (next) $('#nextPg').textContent = 'Next: ' + next.n + ' \u2192';
  if ($('.stage').getBoundingClientRect().top < 0) $('.stage').scrollIntoView();
  if (p.id === 'compare') renderCompare(); // B15 compare
  shelfSeen(); // B18 layout: when wide the trophies are in the side column, so a page change means they were seen
  refreshSpec();
}
$('#prevPg').addEventListener('click', () => { const l = shown(); go(l[l.indexOf(pageOf(st.page)) - 1].id); });
$('#nextPg').addEventListener('click', () => { const l = shown(); go(l[l.indexOf(pageOf(st.page)) + 1].id); });
window.addEventListener('hashchange', () => showPage(location.hash.slice(1)));

Object.entries(PRESETS).forEach(([k, v]) => {
  const b = document.createElement('button'); b.className = 'chip'; b.textContent = v.n; b.setAttribute('aria-pressed', k === 'sedan');
  b.addEventListener('click', () => {
    pushOutline(); // B19 edit: Undo can bring the old outline back
    st.preset = k; // B16 saves
    const was = st.chassis.wb, wb = v.wb || 'medium';
    $$('#presets .chip').forEach(o => o.setAttribute('aria-pressed', o === b)); st.chassis.wb = st.chassis.bodyWb = wb; setStroke(presetPx(k)); // B13b: presets go through the snap too
    if (wb !== was) $('#sketchNote').insertAdjacentHTML('beforeend', ' <b>The ' + v.n.toLowerCase() + ' body brings a ' + CHASSIS.wb[wb].n.toLowerCase() + ' wheelbase.</b> Change it on the <a href="#chassis">Chassis page</a>.'); // B18 layout: the one pick that writes to an earlier page says so
  });
  $('#presets').appendChild(b);
});
COLORS.forEach((col, i) => {
  const b = document.createElement('button'); b.className = 'sw'; b.style.background = col; b.setAttribute('aria-label', 'Paint ' + (i + 1)); b.setAttribute('aria-pressed', i === 0);
  b.addEventListener('click', () => { st.color = col; $$('#colors .sw').forEach(o => o.setAttribute('aria-pressed', o === b)); drawSummaryCar(); scheduleSave(); /* B16 saves */ });
  $('#colors').appendChild(b);
});
[1, 4, 12, 40, 100].forEach(m => { // B23: ×100 sim speed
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
  // B23: the same car, driver and mode on every course at once; they step together
  const c = spec(), vt = st.mode === 'trial' ? Infinity : st.vc / 3.6, drv = driver(), run = app.run = { outs: [], o: null, c };
  app.sims = TRACKS.map((T, i) => new Sim(c, vt, s => courseDone(run, i, s), drv, T)); app.sim = app.sims[0]; acc = 0;
});
$('#stop').addEventListener('click', resetSim);

/* ---------- main loop ---------- */
const xtr = hi($('#ctr'), 760, 150); // the speed trace under the track strip
let acc = 0, lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now; app.idleWheel += dt * 0.8;
  const sims = app.sims; // B23: one per course
  if (sims.some(s => !s.done)) {
    acc += dt * st.mult; let n = 0;
    while (acc >= 0.02 && n < 1500 && sims.some(s => !s.done)) { keepPace(sims, 0.02); acc -= 0.02; n++; } // Speedway and Endurance keep pace with the Hill circuit
    if (acc > 1) acc = 0;
    app.late = acc; // sim seconds not stepped yet: the chase view glides over them
    updateHud();
  }
  const view = (pageOf(st.page) || {}).view; // only the visible page's canvas is drawn
  if (view === 'sketch') { drawSketch(); drawView3d(dt); }
  else if (view === 'tunnel') drawTunnel(dt);
  else if (view === 'drive') { drawDrive(); const g = pickGhosts(app.sim, st.log, st.mode); drawTrace(xtr, app.sim, g.ghost, g.best); }
  requestAnimationFrame(frame);
}
buildSummary();
wireShelf();
buildNav();
PAGES.forEach(p => buildPage(p.id));
wireChallenges(); // B17 challenges: the Challenges button and dialog, and the banner if one is active
wireSaves(); wireCompare(); /* B15 compare */ startCar(); // B16 saves: the autosaved car, or the default car (the body snapped to the hard points, B13b)
showPage(location.hash.slice(1) || shown()[0].id); // B18 layout: the app opens on page 1 (Power); old #body links still work
requestAnimationFrame(frame);

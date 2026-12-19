// The HUD during a drive: updateHud() reads app.sim and the spec; resetSim() clears the sim, the HUD and the last report.
import { clamp } from './util.js';
import { $, fmt } from './dom.js';
import { app, spec } from './state.js';
import { finishAll } from './courses.js'; // B23

$('#hud').className = 'hud';
$('#hud').innerHTML =
  '<div class="stat"><small>Speed</small><strong id="hSp">0</strong> <em>km/h</em></div>' +
  '<div class="stat"><small>Distance</small><strong id="hDi">0</strong> <em>of 3,600 m</em></div>' +
  '<div class="stat"><small>Power at wheels</small><strong id="hPw">0</strong> <em>kW</em></div>' +
  '<div class="stat"><small>Energy left</small><strong id="hEn">100</strong> <em>%</em><div class="meter"><i id="mEn"></i></div></div>' +
  '<div class="stat" id="hBaBox" hidden><small>Hybrid battery</small><strong id="hBa">100</strong> <em>%</em><div class="meter"><i id="mBa"></i></div></div>' +
  '<div class="stat"><small>Brake heat</small><strong id="hBt">20</strong> <em>\u00b0C</em><div class="meter hot"><i id="mBt"></i></div></div>' +
  '<div class="stat"><small>Clock</small><strong id="hTm">0.0</strong> <em>s</em></div>' +
  '<div class="stat"><small>Sideways grip used</small><strong id="hGr">0</strong> <em>%</em><div class="meter"><i id="mGr"></i></div></div>';

export function updateHud() {
  const s = app.sim, c = spec();
  $('#hSp').textContent = s ? fmt(s.v * 3.6) : '0';
  $('#hDi').textContent = s ? fmt(s.x) : '0';
  $('#hPw').textContent = s ? fmt(s.P / 1000) : '0';
  const pct = s ? clamp(s.E / c.E0 * 100, 0, 100) : 100;
  $('#hEn').textContent = fmt(pct); $('#mEn').style.width = pct + '%';
  $('#hBaBox').hidden = !c.mot;
  if (c.mot) { const b = s ? clamp(s.B / c.mot.B0 * 100, 0, 100) : 100; $('#hBa').textContent = fmt(b); $('#mBa').style.width = b + '%'; }
  const T = s ? s.T : 20; $('#hBt').textContent = fmt(T); $('#mBt').style.width = clamp((T - 20) / 480 * 100, 0, 100) + '%';
  const gu = s ? s.gripUse * 100 : 0; $('#hGr').textContent = fmt(gu); $('#mGr').style.width = clamp(gu, 0, 100) + '%';
  $('#mGr').parentNode.classList.toggle('hot', gu > 90);
  $('#hTm').textContent = s ? fmt(s.finishT ?? s.t, 1) : '0.0';
}

export function resetSim() {
  // B23: if the Hill circuit is logged, finish the other courses at once so their results land in its row (about 20 ms); a run stopped before that is dropped, as before
  if (app.run?.o) finishAll(app.sims);
  app.sim = null; app.sims = []; app.run = null; $('#result').innerHTML = ''; updateHud(); } // B23: all three courses

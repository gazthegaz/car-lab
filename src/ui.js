// HUD, results report, run log, parts bin and spec sheet.
import { G, RHO, SYS, WHEEL, TIRE, BRAKE } from './tuning.js';
import { analyze } from './body.js';
import { clamp } from './util.js';
import { $, $$, fmt } from './dom.js';
import { st, app, spec } from './state.js';
import { buildTunnel } from './tunnel.js';

$('#hud').className = 'hud';
$('#hud').innerHTML =
  '<div class="stat"><small>Speed</small><strong id="hSp">0</strong> <em>km/h</em></div>' +
  '<div class="stat"><small>Distance</small><strong id="hDi">0</strong> <em>of 3,600 m</em></div>' +
  '<div class="stat"><small>Power at wheels</small><strong id="hPw">0</strong> <em>kW</em></div>' +
  '<div class="stat"><small>Energy left</small><strong id="hEn">100</strong> <em>%</em><div class="meter"><i id="mEn"></i></div></div>' +
  '<div class="stat"><small>Brake heat</small><strong id="hBt">20</strong> <em>\u00b0C</em><div class="meter hot"><i id="mBt"></i></div></div>';

export function updateHud() {
  const s = app.sim, c = spec();
  $('#hSp').textContent = s ? fmt(s.v * 3.6) : '0';
  $('#hDi').textContent = s ? fmt(s.x) : '0';
  $('#hPw').textContent = s ? fmt(s.P / 1000) : '0';
  const pct = s ? clamp(s.E / c.E0 * 100, 0, 100) : 100;
  $('#hEn').textContent = fmt(pct); $('#mEn').style.width = pct + '%';
  const T = s ? s.T : 20; $('#hBt').textContent = fmt(T); $('#mBt').style.width = clamp((T - 20) / 480 * 100, 0, 100) + '%';
}

function notes(o, c) {
  const L = [];
  if (c.Cd > 0.65) L.push('It feels like towing a parachute. The air piles up on the front and leaves a messy wake behind (Cd ' + c.Cd.toFixed(2) + ').');
  else if (c.Cd < 0.3) L.push('Very slippery shape. The air slides around it and closes up smoothly behind (Cd ' + c.Cd.toFixed(2) + ').');
  else L.push('Average shape for the air (Cd ' + c.Cd.toFixed(2) + '). A rounder nose and a tapered tail would cut the drag.');
  if (o.maxT > 420) L.push('The brakes got scorching hot on the way down (peak ' + fmt(o.maxT) + ' \u00b0C) and started to fade. Try disc brakes, a lighter car, or regenerative braking.');
  else if (o.heat > o.drag * 0.6 && c.regen === 0) L.push('A lot of energy was thrown away as brake heat. A system that can regenerate would save some of it.');
  if (c.regen > 0 && o.regen > 0) L.push('Regenerative braking put back ' + fmt(o.regen / 3600, 0) + ' Wh on the downhill and the stops.');
  if (c.m > 1900) L.push('Heavy car (' + fmt(c.m) + ' kg). Climbing and stopping both cost more with extra mass.');
  if (c.eff < 0.4) L.push('Only about ' + fmt(c.eff * 100) + '% of the fuel energy reaches the wheels. The rest leaves as heat from the engine.');
  else L.push('About ' + fmt(c.eff * 100) + '% of the stored energy reaches the wheels. Most of the losses are in the air, the tires and the brakes.');
  if (c.mu < 0.8) L.push('Hard tires roll easily but grip less, so braking distances are longer.');
  if (c.mu > 1.2) L.push('Grippy tires stop well but cost extra energy to roll.');
  return L;
}

export function logRun(s) {
  const o = s.out, c = s.c;
  const verdict = { stopped: 'Stopped safely', crash: 'Crashed', empty: 'Out of energy', stuck: "Couldn't climb", slow: 'Too slow' }[o.kind];
  if ($('#log td.empty')) $('#log').innerHTML = '';
  const tr = document.createElement('tr');
  tr.innerHTML = '<td>' + (st.log.length + 1) + '</td><td>' + c.S.name + '</td><td>' + c.Cd.toFixed(2) + '</td><td>' + fmt(c.m) + ' kg</td><td>' + fmt(s.vt * 3.6) + ' km/h</td><td>' + fmt(o.whkm) + '</td><td>' + fmt(o.maxT) + ' \u00b0C</td><td>' + verdict + '</td>';
  $('#log').prepend(tr); st.log.push(o);
  const head = {
    stopped: 'Stopped ' + fmt(Math.max(o.left, 0)) + ' m before the wall', crash: 'Hit the wall at ' + fmt(o.vImpact * 3.6) + ' km/h',
    empty: 'Ran out of energy after ' + fmt(o.dist) + ' m', stuck: 'Could not get up the hill (' + fmt(o.dist) + ' m)', slow: 'Took too long'
  }[o.kind];
  const tot = Math.max(o.net, 1), row = (n, v, col) => '<div>' + n + '</div><div class="track"><i style="width:' + clamp(v / tot * 100, 0, 100) + '%;background:' + col + '"></i></div><div class="v">' + fmt(v / 3600, 1) + ' Wh</div>';
  const good = o.kind === 'stopped';
  $('#result').innerHTML = '<div class="res"><h3 class="' + (good ? 'ok' : 'bad') + '">' + head + '</h3>' +
    '<div class="grid">' +
    '<div class="stat"><small>Time</small><strong>' + fmt(o.t) + '</strong> <em>s</em></div>' +
    '<div class="stat"><small>Average</small><strong>' + fmt(o.avg * 3.6) + '</strong> <em>km/h</em></div>' +
    '<div class="stat"><small>Energy used</small><strong>' + fmt(o.net / 3600) + '</strong> <em>Wh</em></div>' +
    '<div class="stat"><small>Efficiency</small><strong>' + fmt(o.whkm) + '</strong> <em>Wh per km</em></div>' +
    '<div class="stat"><small>Estimated range</small><strong>' + fmt(o.range) + '</strong> <em>km on this load</em></div></div>' +
    '<h3 style="font-size:20px;margin-bottom:2px">Where the energy went</h3><div class="flow">' +
    row('Pushing through air', o.drag, '#3b8fc4') + row('Rolling the tires', o.roll, '#8a97a3') + row('Brake heat', o.heat, '#d9552b') + row('Lost in the engine or motor', o.loss, '#c9a227') +
    '</div><h3 style="font-size:20px;margin-bottom:2px">Test driver notes</h3><ul>' + notes(o, c).map(n => '<li>' + n + '</li>').join('') + '</ul></div>';
}

export function resetSim() { app.sim = null; $('#result').innerHTML = ''; updateHud(); }

export function setBody(px) {
  st.pts = px; st.info = analyze(px); resetSim(); refreshSpec(); buildTunnel();
}

function optBtns(group, map, key, withHint) {
  return '<div class="' + (withHint ? 'opts' : 'seg') + '" data-g="' + group + '">' + Object.entries(map).map(([k, v]) =>
    '<button class="opt" data-k="' + k + '" aria-pressed="' + (st[key] === k) + '"><b>' + (v.name || v.n) + '</b>' + (withHint ? '<span>' + v.hint + '</span>' : '') + '</button>').join('') + '</div>';
}

export function buildBin() {
  $('#bin').innerHTML =
    '<h2>Parts bin</h2>' +
    '<div class="grp"><h3>Power system</h3>' + optBtns('sys', SYS, 'sys', true) + '</div>' +
    '<div class="grp"><h3>Storage size</h3><div class="row"><span id="sizeLbl"></span><output id="sizeOut"></output></div><input class="rng" id="size" type="range" min="25" max="100" step="5" value="' + st.size + '"></div>' +
    '<div class="grp"><h3>Wheels</h3>' + optBtns('wheel', WHEEL, 'wheel') + '</div>' +
    '<div class="grp"><h3>Tires</h3>' + optBtns('tire', TIRE, 'tire') + '</div>' +
    '<div class="grp"><h3>Brakes</h3>' + optBtns('brake', BRAKE, 'brake') + '</div>' +
    '<div class="grp"><h3>Cruise speed</h3><div class="row"><span>Driver aims for</span><output id="vcOut"></output></div><input class="rng" id="vc" type="range" min="30" max="140" step="5" value="' + st.vc + '"></div>' +
    '<div class="spec"><h3 style="font-size:15px;color:var(--muted);text-transform:uppercase;letter-spacing:.07em;font-family:var(--body);font-weight:600">Spec sheet</h3>' +
    '<div class="stats"><div class="stat"><small>Mass</small><strong id="sM"></strong> <em>kg</em></div><div class="stat"><small>Drag Cd</small><strong id="sC"></strong></div><div class="stat"><small>Front area</small><strong id="sA"></strong> <em>m\u00b2</em></div></div>' +
    '<div class="row"><span>Power to hold <b id="sV"></b> on flat road</span><output id="sP"></output></div>' +
    '<div class="split"><i id="sAir" style="background:#3b8fc4"></i><i id="sRoll" style="background:#8a97a3"></i></div>' +
    '<div class="legend"><span><b style="background:#3b8fc4"></b>air</span><span><b style="background:#8a97a3"></b>tires</span></div></div>';
  $$('#bin [data-g]').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('.opt'); if (!b) return;
    st[g.dataset.g] = b.dataset.k; $$('.opt', g).forEach(o => o.setAttribute('aria-pressed', o === b));
    resetSim(); refreshSpec();
  }));
  $('#size').addEventListener('input', e => { st.size = +e.target.value; resetSim(); refreshSpec(); });
  $('#vc').addEventListener('input', e => { st.vc = +e.target.value; resetSim(); refreshSpec(); });
}

export function refreshSpec() {
  if (!st.info || !$('#sM')) return;
  const c = spec(), S = SYS[st.sys], v = st.vc / 3.6;
  $('#sM').textContent = fmt(c.m); $('#sC').textContent = c.Cd.toFixed(2); $('#sA').textContent = c.A.toFixed(1);
  $('#sizeLbl').textContent = S.name.indexOf('Battery') === 0 ? 'Battery' : 'Fuel or tank';
  $('#sizeOut').textContent = fmt(c.capKWh) + ' kWh \u00b7 ' + fmt(c.storeM) + ' kg';
  $('#vcOut').textContent = st.vc + ' km/h'; $('#sV').textContent = st.vc + ' km/h';
  const pa = 0.5 * RHO * c.Cd * c.A * v * v * v, pr = c.Crr * c.m * G * v, tot = pa + pr;
  $('#sP').textContent = fmt(tot / 1000, 1) + ' kW';
  $('#sAir').style.width = (pa / Math.max(tot, 1) * 100) + '%'; $('#sRoll').style.width = (pr / Math.max(tot, 1) * 100) + '%';
  $('#tunNote').innerHTML = '<b>Cd ' + c.Cd.toFixed(2) + '.</b> At ' + st.vc + ' km/h the air pushes back with about <b>' + fmt(0.5 * RHO * c.Cd * c.A * v * v) + ' N</b>, roughly the weight of ' + fmt(0.5 * RHO * c.Cd * c.A * v * v / G) + ' kg hanging off the bumper. Blue lines are smooth air. Orange lines are swirling, which is where the drag comes from. Change the cruise speed slider to change the wind.';
  updateHud();
}

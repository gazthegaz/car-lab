// Parts bin and spec sheet: buildBin() draws the bin, refreshSpec() fills the spec sheet, setBody(px) loads a new outline. B02a (the parts pages) replaces this file.
import { G, RHO, SYS, WHEEL, TIRE, BRAKE, SUSP, MATERIAL, POWER_PRESETS, ENGINE, LAYOUT, FUEL, ASPIRATION, TUNE, GEARBOX, HYBRID, MOTOR, BATTERY, FC_STACK, H2_TANK } from './tuning.js';
import { powerPicks, layoutFits, snapLayout } from './spec/power.js';
import { analyze } from './body.js';
import { $, $$, fmt } from './dom.js';
import { st, spec } from './state.js';
import { buildTunnel } from './tunnel.js';
import { updateHud, resetSim } from './hud.js';
import { money, priceWord, boldWord, skillWord } from './report.js';

export function setBody(px) {
  st.pts = px; st.info = analyze(px); resetSim(); refreshSpec(); buildTunnel();
}

const PRICE_ROWS = [['car', 'Basic car (seats, glass, lights)'], ['frame', 'Frame'], ['panels', 'Body panels'], ['power', 'Power system and storage'], ['wheels', 'Wheels and tyres'], ['brakes', 'Brakes'], ['suspension', 'Suspension']];

function optBtns(group, map, key, withHint) {
  return '<div class="' + (withHint ? 'opts' : 'seg') + '" data-g="' + group + '">' + Object.entries(map).map(([k, v]) =>
    '<button class="opt" data-k="' + k + '" aria-pressed="' + (st[key] === k) + '"><b>' + (v.name || v.n) + '</b>' + (withHint ? '<span>' + v.hint + '</span>' : '') + '</button>').join('') + '</div>';
}

export function buildBin() {
  $('#bin').innerHTML =
    '<h2>Parts bin</h2>' +
    '<div class="grp"><h3>Power system</h3>' + optBtns('sys', SYS, 'sys', true) +
    '<details class="cust" id="pwrCust"><summary>Customise</summary><div id="pwrBody"></div></details></div>' +
    '<div class="grp"><h3>Storage size</h3><div class="row"><span id="sizeLbl"></span><output id="sizeOut"></output></div><input class="rng" id="size" type="range" min="25" max="100" step="5" value="' + st.size + '"></div>' +
    '<div class="grp"><h3>Frame material</h3>' + optBtns('frame', Object.fromEntries(Object.entries(MATERIAL).filter(([, v]) => v.frame)), 'frame') + '</div>' +
    '<div class="grp"><h3>Body panels</h3>' + optBtns('panels', MATERIAL, 'panels') + '<p class="hint" id="matHint" style="margin:6px 0 0;font-size:13px;color:var(--muted)"></p></div>' +
    '<div class="grp"><h3>Wheels</h3>' + optBtns('wheel', WHEEL, 'wheel') + '</div>' +
    '<div class="grp"><h3>Tires</h3>' + optBtns('tire', TIRE, 'tire') + '</div>' +
    '<div class="grp"><h3>Brakes</h3>' + optBtns('brake', BRAKE, 'brake') + '</div>' +
    '<div class="grp"><h3>Suspension</h3>' + optBtns('susp', SUSP, 'susp') + '</div>' +
    '<div class="grp"><h3>Cruise speed</h3><div class="row"><span>Driver aims for</span><output id="vcOut"></output></div><input class="rng" id="vc" type="range" min="30" max="140" step="5" value="' + st.vc + '"></div>' +
    '<div class="grp"><h3>Test driver</h3><div class="row"><span>Boldness in bends</span><output id="boldOut"></output></div><input class="rng" id="bold" type="range" min="60" max="130" step="5" value="' + st.bold + '" aria-label="Driver boldness">' +
    '<div class="row"><span>Skill</span><output id="skillOut"></output></div><input class="rng" id="skill" type="range" min="0" max="100" step="10" value="' + st.skill + '" aria-label="Driver skill"></div>' +
    '<div class="spec"><h3 style="font-size:15px;color:var(--muted);text-transform:uppercase;letter-spacing:.07em;font-family:var(--body);font-weight:600">Spec sheet</h3>' +
    '<div class="stats"><div class="stat"><small>Mass</small><strong id="sM"></strong> <em>kg</em></div><div class="stat"><small>Drag Cd</small><strong id="sC"></strong></div><div class="stat"><small>Front area</small><strong id="sA"></strong> <em>m\u00b2</em></div></div>' +
    '<div class="row"><span>Power</span><output id="sPw"></output></div>' +
    '<div class="row"><span>0 to 100 km/h</span><output id="s100"></output></div>' +
    '<div class="row"><span>Sideways grip in corners</span><output id="sG"></output></div>' +
    '<div class="row"><span>Tips over at</span><output id="sT"></output></div>' +
    '<div class="row"><span>Centre of mass height</span><output id="sH"></output></div>' +
    '<div class="row"><span>Ride comfort</span><output id="sR"></output></div>' +
    '<div class="row" style="margin-top:6px"><span><b>Price</b></span><output id="sPrice" style="font-weight:700"></output></div>' +
    '<details id="sCost"><summary style="cursor:pointer;font-size:13px;color:var(--muted)">Where the money goes</summary><div id="sCostRows"></div></details>' +
    '<div class="row" style="margin-top:6px"><span>Power to hold <b id="sV"></b> on flat road</span><output id="sP"></output></div>' +
    '<div class="split"><i id="sAir" style="background:#3b8fc4"></i><i id="sRoll" style="background:#8a97a3"></i></div>' +
    '<div class="legend"><span><b style="background:#3b8fc4"></b>air</span><span><b style="background:#8a97a3"></b>tires</span></div></div>';
  $$('#bin [data-g]').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('.opt'); if (!b) return;
    st[g.dataset.g] = b.dataset.k; $$('.opt', g).forEach(o => o.setAttribute('aria-pressed', o === b));
    if (g.dataset.g === 'sys') { st.power = null; renderPower(); }
    resetSim(); refreshSpec();
  }));
  $('#pwrBody').addEventListener('click', e => {
    const b = e.target.closest('.opt'); if (!b || b.disabled) return;
    if (b.dataset.pre) {
      const pre = POWER_PRESETS[b.dataset.pre];
      st.sys = pre.sys; st.power = { ...pre.power, preset: b.dataset.pre, presetName: pre.n };
      $$('#bin [data-g="sys"] .opt').forEach(o => o.setAttribute('aria-pressed', o.dataset.k === st.sys));
    } else setPart(b.dataset.f, b.dataset.f === 'L' ? +b.dataset.v : b.dataset.v);
    renderPower(); resetSim(); refreshSpec();
  });
  $('#pwrBody').addEventListener('input', e => {
    if (!e.target.dataset.f) return;
    setPart(e.target.dataset.f, +e.target.value); renderPower(true); resetSim(); refreshSpec();
  });
  $('#pwrBody').addEventListener('change', e => { if (e.target.dataset.f) { renderPower(); refreshSpec(); } });
  renderPower();
  $('#size').addEventListener('input', e => { st.size = +e.target.value; resetSim(); refreshSpec(); });
  $('#vc').addEventListener('input', e => { st.vc = +e.target.value; resetSim(); refreshSpec(); });
  $('#bold').addEventListener('input', e => { st.bold = +e.target.value; resetSim(); refreshSpec(); });
  $('#skill').addEventListener('input', e => { st.skill = +e.target.value; resetSim(); refreshSpec(); });
}

export function refreshSpec() {
  if (!st.info || !$('#sM')) return;
  const c = spec(), v = st.vc / 3.6;
  $('#sM').textContent = fmt(c.m); $('#sC').textContent = c.Cd.toFixed(2); $('#sA').textContent = c.A.toFixed(1);
  $('#sizeLbl').textContent = { ev: 'Battery', h2: 'Hydrogen tank' }[c.picks.type] || 'Fuel tank';
  $('#sizeOut').textContent = fmt(c.capKWh) + ' kWh \u00b7 ' + fmt(c.storeM) + ' kg';
  $('#vcOut').textContent = st.mode === 'trial' ? 'flat out (time trial)' : st.vc + ' km/h'; $('#sV').textContent = st.vc + ' km/h';
  const pa = 0.5 * RHO * c.Cd * c.A * v * v * v, pr = c.Crr * c.m * G * v, tot = pa + pr;
  $('#sP').textContent = fmt(tot / 1000, 1) + ' kW';
  $('#sG').textContent = (c.aLat / G).toFixed(2) + ' g';
  $('#sH').textContent = c.hcg.toFixed(2) + ' m';
  const topHeavy = c.aTip < c.aLat;
  $('#sT').textContent = (c.aTip / G).toFixed(2) + ' g' + (topHeavy ? ' \u2014 before it slides!' : '');
  $('#sT').style.color = topHeavy ? 'var(--warn)' : '';
  $('#boldOut').textContent = st.bold + '% of the limit \u00b7 ' + boldWord(st.bold / 100);
  $('#skillOut').textContent = st.skill + '% \u00b7 ' + skillWord(st.skill / 100);
  $('#sR').textContent = '\u2605'.repeat(c.ride) + '\u2606'.repeat(3 - c.ride);
  $('#sR').setAttribute('aria-label', c.ride + ' of 3 stars');
  $('#sPw').textContent = fmt(c.Pmax / 1000) + ' kW' + (c.mot ? ' (engine ' + fmt((c.Pmax - c.mot.P) / 1000) + ' + motor ' + fmt(c.mot.P / 1000) + ')' : '');
  $('#s100').textContent = isFinite(c.t100) ? c.t100.toFixed(1) + ' s' : 'never (too weak)';
  if ($('#pwrSum')) $('#pwrSum').textContent = powerSummary(c);
  $('#matHint').textContent = 'Frame: ' + MATERIAL[st.frame].hint + ' Panels: ' + MATERIAL[st.panels].hint;
  $('#sPrice').textContent = money(c.cost) + ' \u00b7 ' + priceWord(c.cost);
  $('#sCostRows').innerHTML = PRICE_ROWS.map(([k, label]) => '<div class="row"><span>' + label + (k === 'frame' ? ' (' + MATERIAL[st.frame].n.toLowerCase() + ', ' + fmt(c.frameM) + ' kg)' : k === 'panels' ? ' (' + MATERIAL[st.panels].n.toLowerCase() + ', ' + fmt(c.panelM) + ' kg)' : '') + '</span><output>' + money(c.costParts[k]) + '</output></div>' +
    (k === 'power' ? c.powerCosts.filter(x => x[1] > 0).map(([n, d]) => '<div class="row" style="padding-left:14px;font-size:13px;color:var(--muted)"><span>' + n + '</span><output>' + money(d) + '</output></div>').join('') : '')).join('');
  $('#sAir').style.width = (pa / Math.max(tot, 1) * 100) + '%'; $('#sRoll').style.width = (pr / Math.max(tot, 1) * 100) + '%';
  $('#tunNote').innerHTML = '<b>Cd ' + c.Cd.toFixed(2) + '.</b> At ' + st.vc + ' km/h the air pushes back with about <b>' + fmt(0.5 * RHO * c.Cd * c.A * v * v) + ' N</b>, roughly the weight of ' + fmt(0.5 * RHO * c.Cd * c.A * v * v / G) + ' kg hanging off the bumper. Blue lines are smooth air. Orange lines are swirling, which is where the drag comes from. Change the cruise speed slider to change the wind.';
  updateHud();
}

/* ---------- Customise: the power system's parts ---------- */

/* change one part. The preset chip turns off, and the simple hybrid becomes one with its own battery. */
function setPart(f, v) {
  const p = { ...powerPicks(st), [f]: v };
  delete p.preset; delete p.presetName; delete p.simple;
  if (f === 'L') p.layout = snapLayout(p.L, p.layout);
  st.power = p;
}

const chipRow = (title, f, map, cur, fits = () => true) => {
  const sel = map[cur];
  return '<h4>' + title + '</h4><div class="chips">' + Object.entries(map).map(([k, v]) => {
    const ok = fits(k);
    return '<button class="opt" data-f="' + f + '" data-v="' + k + '" aria-pressed="' + (String(cur) === k) + '"' + (ok ? '' : ' disabled') + ' title="' + (ok ? v.hint : 'Doesn\u2019t fit this engine size') + '">' + v.n + '</button>';
  }).join('') + '</div>' + (sel && sel.hint ? '<p class="hint">' + sel.hint + '</p>' : '');
};

const slider = (title, f, min, max, step, val, unit, d) => '<h4>' + title + ': <output>' + val.toFixed(d) + ' ' + unit + '</output></h4><input class="rng" type="range" data-f="' + f + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '" aria-label="' + title + '">';

/* the one-line summary under the parts */
function powerSummary(c) {
  const p = c.picks, bits = [fmt(c.Pmax / 1000) + ' kW', fmt(c.Fmax) + ' N push', fmt(c.pt) + ' kg', fmt(c.eff * 100) + ' % efficient', money(c.costParts.power)];
  if (p.type === 'ice' || p.type === 'hybrid') bits.push('sounds like ' + LAYOUT[p.layout].sound);
  return bits.join(' \u00b7 ');
}

/* draws the Customise panel for the chosen power system. keepSliders: don't redraw while a slider is being dragged */
function renderPower(keepSliders) {
  const p = powerPicks(st), el = $('#pwrBody');
  if (keepSliders && p.type === 'hybrid') {
    $$('input[data-f]', el).forEach(r => { r.previousElementSibling.querySelector('output').textContent = (+r.value).toFixed(r.dataset.f === 'battKWh' ? 1 : 0) + (r.dataset.f === 'battKWh' ? ' kWh' : ' kW'); });
    $$('[data-pre]', el).forEach(b => b.setAttribute('aria-pressed', 'false'));
    return;
  }
  const presets = Object.entries(POWER_PRESETS).filter(([, v]) => v.sys === st.sys);
  let h = presets.length ? '<h4>Presets</h4><div class="chips">' + presets.map(([k, v]) => '<button class="opt" data-pre="' + k + '" aria-pressed="' + (p.preset === k) + '" title="' + v.hint + '">' + v.n + '</button>').join('') + '</div>' +
    (p.preset ? '<p class="hint">' + POWER_PRESETS[p.preset].hint + '</p>' : '') : '';
  if (p.type === 'ice' || p.type === 'hybrid') {
    const sizes = Object.fromEntries(ENGINE.sizes.map(L => [L.toFixed(1), { n: L.toFixed(1) + ' L' }])); // '1.0' keys keep their order
    const boxes = Object.fromEntries(Object.entries(GEARBOX).filter(([, g]) => p.type === 'hybrid' || !g.hybridOnly));
    h += chipRow('Fuel', 'fuel', FUEL, p.fuel) + chipRow('Engine size', 'L', sizes, p.L.toFixed(1)) +
      chipRow('Cylinders', 'layout', LAYOUT, p.layout, k => layoutFits(p.L, k)) + chipRow('Air intake', 'asp', ASPIRATION, p.asp) +
      chipRow('Tune', 'tune', TUNE, p.tune) + chipRow('Gearbox', 'gearbox', boxes, p.gearbox);
    if (p.type === 'hybrid') h += slider('Electric motor', 'motorKW', HYBRID.motorMin, HYBRID.motorMax, 2, p.motorKW, 'kW', 0) +
      slider('Hybrid battery', 'battKWh', HYBRID.battMin, HYBRID.battMax, 0.1, p.battKWh, 'kWh', 1) +
      '<p class="hint">' + (p.simple ? 'This is the simple hybrid: the car\u2019s computer shares the work and it counts as one tank. Change any part to give the motor its own battery.'
        : 'The motor uses its battery first. When the battery is flat the engine works alone, until braking charges it again. The storage slider is the fuel tank.') + '</p>';
  } else if (p.type === 'ev') h += chipRow('Motor', 'motor', MOTOR, p.motor) + chipRow('Battery', 'battery', BATTERY, p.battery);
  else h += chipRow('Fuel cell stack', 'stack', FC_STACK, p.stack) + chipRow('Hydrogen tanks', 'tank', H2_TANK, p.tank);
  el.innerHTML = h + '<p class="sum" id="pwrSum"></p>';
}

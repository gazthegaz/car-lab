// HUD, results report, run log, parts bin and spec sheet.
import { G, RHO, SYS, WHEEL, TIRE, BRAKE, SUSP, TRACK, CORNER, MATERIAL, MASS, GRIP, POWER_PRESETS, ENGINE, LAYOUT, FUEL, ASPIRATION, TUNE, GEARBOX, HYBRID, MOTOR, BATTERY, FC_STACK, H2_TANK } from './tuning.js';
import { powerPicks, layoutFits, snapLayout } from './spec/power.js';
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

/* 'the Hairpin', but just 'Turn 1' */
const theCorner = i => i < 0 ? 'a bend' : (/^Turn /.test(TRACK.corners[i].n) ? '' : 'the ') + TRACK.corners[i].n;

export const boldWord = b => b < 0.75 ? 'Timid' : b < 0.95 ? 'Careful' : b <= 1.0 ? 'Bold' : 'Reckless';
export const skillWord = k => k < 0.3 ? 'Learner' : k < 0.7 ? 'Average' : k < 0.95 ? 'Good' : 'Pro';

function notes(o, c, drv) {
  const L = [];
  if (c.Cd > 0.65) L.push('It feels like towing a parachute. The air piles up on the front and leaves a messy wake behind (Cd ' + c.Cd.toFixed(2) + ').');
  else if (c.Cd < 0.3) L.push('Very slippery shape. The air slides around it and closes up smoothly behind (Cd ' + c.Cd.toFixed(2) + ').');
  else L.push('Average shape for the air (Cd ' + c.Cd.toFixed(2) + '). A rounder nose and a tapered tail would cut the drag.');
  if (o.maxT > 420) L.push('The brakes got scorching hot on the way down (peak ' + fmt(o.maxT) + ' \u00b0C) and started to fade. Try disc brakes, a lighter car, or regenerative braking.');
  else if (o.heat > o.drag * 0.6 && c.regen === 0) L.push('A lot of energy was thrown away as brake heat. A system that can regenerate would save some of it.');
  if (c.regen > 0 && o.regen > 0) L.push('Regenerative braking put back ' + fmt(o.regen / 3600, 0) + ' Wh on the downhill and the stops.');
  if (st.frame === 'carbon' || st.panels === 'carbon') L.push('Carbon fibre saved ' + fmt(MASS.frame + MASS.bodyPerArea * st.info.area - c.frameM - c.panelM) + ' kg over an all-steel body, but the frame and panels cost ' + money(c.costParts.frame + c.costParts.panels) + '. Lighter cars climb, stop and turn with less energy.');
  powerNotes(o, c).forEach(n => L.push(n));
  if (c.m > 1900) L.push('Heavy car (' + fmt(c.m) + ' kg). Climbing and stopping both cost more with extra mass.');
  if (c.eff < 0.4) L.push('Only about ' + fmt(c.eff * 100) + '% of the fuel energy reaches the wheels. The rest leaves as heat from the engine.');
  else L.push('About ' + fmt(c.eff * 100) + '% of the stored energy reaches the wheels. Most of the losses are in the air, the tires and the brakes.');
  const cv = o.cornerV.map(v => fmt(v * 3.6)), tight = TRACK.corners.reduce((a, k, i) => k.radius < TRACK.corners[a].radius ? i : a, 0);
  if (o.kind === 'stopped') { const fast = o.cornerV.indexOf(Math.max(...o.cornerV)); L.push('Corners: ' + TRACK.corners.length + ' of them. The slowest was ' + theCorner(tight) + ' (' + TRACK.corners[tight].radius + ' m radius) at ' + cv[tight] + ' km/h. The fastest was ' + theCorner(fast) + ' at ' + cv[fast] + ' km/h. Tighter corners need more grip, so the driver slows right down for them.'); }
  if (o.trial && o.kind === 'stopped') L.push('Time trial: flat out on the straights (top speed ' + fmt(o.top * 3.6) + ' km/h), braking hard for every bend. Then ' + fmt(Math.max(o.left, 0)) + ' m to spare at the wall. Going fast costs energy: ' + fmt(o.whkm) + ' Wh per km.');
  const bend = theCorner(o.corner);
  if (o.kind === 'rolled') L.push('Top heavy! The centre of mass is ' + c.hcg.toFixed(2) + ' m up, but the wheels are only ' + CORNER.trackWidth + ' m apart. In ' + bend + ' the sideways push got bigger than the car could take without lifting its inside wheels (it tips at ' + (c.aTip / G).toFixed(2) + ' g). Try a lower body, stiffer suspension, or a calmer driver.');
  else if (o.kind === 'spun') L.push('The driver asked the tyres for about ' + fmt(o.maxUse * 100) + ' % of their grip in ' + bend + '. Past ' + fmt(CORNER.spinAt * 100) + ' % the car cannot hold its line and spins off. A calmer or more skilled driver would slow down more before the bend.');
  else if (o.slides > 0) L.push('The tyres ran out of sideways grip and the car slid wide ' + o.slides + (o.slides > 1 ? ' times.' : ' time.') + ' Sliding scrubs off speed and wastes energy.');
  if (c.aTip < c.aLat && o.kind !== 'rolled') L.push('Watch out: this car tips over (' + (c.aTip / G).toFixed(2) + ' g) before its tyres slide (' + (c.aLat / G).toFixed(2) + ' g). Top-heavy cars need a careful driver.');
  if (drv.boldness < 0.75 && o.kind === 'stopped') L.push('Timid driver: very safe, but slow through the bends.');
  if (drv.skill < 0.3 && o.kind === 'stopped') L.push('Learner driver: reacts late and guesses the grip, so the bends get close to the limit.');
  if (c.Su.k > 0.5) L.push('Comfort suspension lets the body lean in corners, which costs grip (' + (c.aLat / G).toFixed(2) + ' g). Sport or Race would corner faster, but the ride gets bumpier.');
  else if (c.Su.k < 0.25) L.push('Race suspension keeps the car flat in corners (' + (c.aLat / G).toFixed(2) + ' g of grip). Fast, but every bump comes straight through the seat.');
  if (c.hcg < 0.62 && c.S.storeH < 0.35) L.push('The heavy battery sits low in the floor. That keeps the centre of mass low (' + c.hcg.toFixed(2) + ' m), so the car leans less in corners.');
  else if (c.hcg > 0.75) L.push('Tall body, high centre of mass (' + c.hcg.toFixed(2) + ' m). Weight swings onto the outside wheels in corners, so it can\'t corner as fast.');
  if (c.mu < 0.8) L.push('Hard tires roll easily but grip less, so braking distances are longer.');
  if (c.mu > 1.2) L.push('Grippy tires stop well but cost extra energy to roll.');
  return L;
}

/* notes about the power system: turbo lag, the hybrid battery, all-wheel drive, thirsty engines */
function powerNotes(o, c) {
  const L = [], p = c.picks, kWh = j => fmt(j / 3600, 0) + ' Wh';
  if (c.boostV > 12) L.push('Turbo lag: the ' + ASPIRATION[p.asp].n.toLowerCase() + ' is spun by the exhaust, so it hardly helps until about ' + fmt(c.boostV * 3.6) + ' km/h. Below that the engine only makes ' + fmt(c.Plow / 1000) + ' of its ' + fmt(c.Pmax / 1000) + ' kW. A twin turbo or a supercharger gives the push sooner.');
  if (c.mot) {
    const secs = c.mot.B0 * c.mot.eff / c.mot.P;
    if (o.flats > 0) L.push('The ' + c.mot.kWh.toFixed(1) + ' kWh hybrid battery ran flat after ' + fmt(o.flatX) + ' m' + (o.flats > 1 ? ' (and ' + o.flats + ' times in all)' : '') + '. Flat out, the ' + fmt(c.mot.P / 1000) + ' kW motor empties it in about ' + fmt(secs) + ' s. Then the engine worked alone until braking put some charge back.');
    else L.push('The hybrid battery never ran flat: the ' + fmt(c.mot.P / 1000) + ' kW motor helped all the way round.');
    L.push('Fuel used: ' + kWh(o.fuel) + '. Battery used: ' + kWh(o.batt) + '.');
  }
  if (c.drive > GRIP.driveShare) L.push('All-wheel drive: all four tyres push, so it can use much more of their grip to launch. 0 to 100 km/h in ' + c.t100.toFixed(1) + ' s.');
  if (c.motorP && c.Pmax / 1000 < c.motorP - 0.5) L.push('The battery can only give ' + fmt(c.Pmax / 1000) + ' kW, so the ' + fmt(c.motorP) + ' kW motor never gets its full power. A bigger battery or a different chemistry would help.');
  if ((p.type === 'ice' || p.type === 'hybrid') && p.L >= 4) L.push('Big engine, big thirst: the ' + p.L.toFixed(1) + ' L ' + LAYOUT[p.layout].n + ' turns only ' + fmt(c.eff * 100) + ' % of its fuel into push when cruising, and this drive used ' + fmt(o.whkm) + ' Wh per km. It also weighs ' + fmt(c.pt) + ' kg with its gearbox.');
  if (p.tune === 'race') L.push('Race tune: huge power, but race engines waste more fuel and cost ' + money(c.powerCosts[0][1]) + '.');
  return L;
}

export function logRun(s) {
  const o = s.out, c = s.c;
  const verdict = { stopped: 'Stopped safely', crash: 'Crashed', empty: 'Out of energy', stuck: "Couldn't climb", slow: 'Too slow', rolled: 'Rolled over', spun: 'Spun off' }[o.kind];
  if ($('#log td.empty')) $('#log').innerHTML = '';
  const tr = document.createElement('tr');
  tr.innerHTML = '<td>' + (st.log.length + 1) + '</td><td>' + c.name + '</td><td>' + c.Cd.toFixed(2) + '</td><td>' + fmt(c.m) + ' kg</td><td>' + money(c.cost) + '</td><td>' + (o.trial ? 'Time trial' : fmt(s.vt * 3.6) + ' km/h') + '</td><td>' + (o.dist >= 1000 ? fmt(o.whkm) : '\u2013') + '</td><td>' + fmt(o.maxT) + ' \u00b0C</td><td>' + fmt(s.drv.boldness * 100) + '% \u00b7 ' + skillWord(s.drv.skill) + '</td><td>' + (o.trial && o.kind === 'stopped' ? fmt(o.finishT, 1) + ' s' : verdict) + '</td>';
  $('#log').prepend(tr); st.log.push(o);
  const prevBest = st.best, newBest = o.trial && o.kind === 'stopped' && (prevBest === null || o.finishT < prevBest);
  if (newBest) st.best = o.finishT;
  const head = {
    stopped: o.trial ? 'Time trial: ' + fmt(o.finishT, 1) + ' s' + (newBest && prevBest !== null ? ', a new best!' : '') : 'Stopped ' + fmt(Math.max(o.left, 0)) + ' m before the wall', crash: 'Hit the wall at ' + fmt(o.vImpact * 3.6) + ' km/h',
    empty: 'Ran out of energy after ' + fmt(o.dist) + ' m', stuck: 'Could not get up the hill (' + fmt(o.dist) + ' m)', slow: 'Took too long',
    rolled: 'Rolled over in ' + theCorner(o.corner) + ' at ' + fmt(o.vImpact * 3.6) + ' km/h', spun: 'Spun off in ' + theCorner(o.corner) + ' at ' + fmt(o.vImpact * 3.6) + ' km/h'
  }[o.kind];
  const tot = Math.max(o.net, 1), row = (n, v, col) => '<div>' + n + '</div><div class="track"><i style="width:' + clamp(v / tot * 100, 0, 100) + '%;background:' + col + '"></i></div><div class="v">' + fmt(v / 3600, 1) + ' Wh</div>';
  const good = o.kind === 'stopped';
  const reached = o.cornerV.filter(v => v > 0), slowest = reached.length ? Math.min(...reached) : 0;
  $('#result').innerHTML = '<div class="res"><h3 class="' + (good ? 'ok' : 'bad') + '">' + head + '</h3>' +
    '<div class="grid">' +
    (o.trial ? '<div class="stat"><small>Trial time</small><strong>' + (o.finishT === null ? 'DNF' : fmt(o.finishT, 1)) + '</strong> <em>' + (o.finishT === null ? 'did not finish' : 's') + '</em></div>' +
      '<div class="stat"><small>Best time</small><strong>' + (st.best === null ? '\u2013' : fmt(st.best, 1)) + '</strong> <em>s</em></div>' +
      '<div class="stat"><small>Top speed</small><strong>' + fmt(o.top * 3.6) + '</strong> <em>km/h</em></div>' : '') +
    (o.trial && o.t100 !== null ? '<div class="stat"><small>0 to 100 km/h</small><strong>' + fmt(o.t100, 1) + '</strong> <em>s on the track</em></div>' : '') +
    '<div class="stat"><small>Time</small><strong>' + fmt(o.t) + '</strong> <em>s</em></div>' +
    '<div class="stat"><small>Car price</small><strong>' + money(c.cost) + '</strong> <em>' + priceWord(c.cost) + '</em></div>' +
    '<div class="stat"><small>This drive cost</small><strong>' + (o.fillCost < 1 ? fmt(o.fillCost * 100) + '</strong> <em>cents</em>' : '$' + o.fillCost.toFixed(2) + '</strong> <em>to fill back up</em>') + '</div>' +
    '<div class="stat"><small>Average</small><strong>' + fmt(o.avg * 3.6) + '</strong> <em>km/h</em></div>' +
    '<div class="stat"><small>Energy used</small><strong>' + fmt(o.net / 3600) + '</strong> <em>Wh</em></div>' +
    (c.mot ? '<div class="stat"><small>Fuel used</small><strong>' + fmt(o.fuel / 3600) + '</strong> <em>Wh</em></div><div class="stat"><small>Battery used</small><strong>' + fmt(o.batt / 3600) + '</strong> <em>Wh' + (o.flats ? ', ran flat' : '') + '</em></div>' : '') +
    '<div class="stat"><small>Efficiency</small><strong>' + fmt(o.whkm) + '</strong> <em>Wh per km</em></div>' +
    '<div class="stat"><small>Estimated range</small><strong>' + fmt(o.range) + '</strong> <em>km on this load</em></div>' +
    '<div class="stat"><small>Slowest corner</small><strong>' + fmt(slowest * 3.6) + '</strong> <em>km/h</em></div></div>' +
    '<h3 style="font-size:20px;margin-bottom:2px">Where the energy went</h3><div class="flow">' +
    row('Pushing through air', o.drag, '#3b8fc4') + row('Rolling the tires', o.roll, '#8a97a3') + row('Tires scrubbing in corners', o.scrub, '#9b6fc0') + row('Brake heat', o.heat, '#d9552b') + row('Lost in the engine or motor', o.loss, '#c9a227') +
    '</div><h3 style="font-size:20px;margin-bottom:2px">Test driver notes</h3><ul>' + notes(o, c, s.drv).map(n => '<li>' + n + '</li>').join('') + '</ul></div>';
}

export function resetSim() { app.sim = null; $('#result').innerHTML = ''; updateHud(); }

export function setBody(px) {
  st.pts = px; st.info = analyze(px); resetSim(); refreshSpec(); buildTunnel();
}

/* money: $31,200, or $1.2M for the truly silly builds */
export const money = d => d >= 1e6 ? '$' + (d / 1e6).toFixed(1) + 'M' : '$' + fmt(Math.round(d / 100) * 100);
const PRICE_ROWS = [['car', 'Basic car (seats, glass, lights)'], ['frame', 'Frame'], ['panels', 'Body panels'], ['power', 'Power system and storage'], ['wheels', 'Wheels and tyres'], ['brakes', 'Brakes'], ['suspension', 'Suspension']];
/* what kind of car the price says it is */
const priceWord = d => d < 25000 ? 'budget' : d < 45000 ? 'family car' : d < 80000 ? 'premium' : d < 150000 ? 'sports car' : d < 1e6 ? 'supercar money' : 'race-team money';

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

// Parts pages: buildPage(id) sets up a page from GROUPS (src/pages.js), refreshSpec() updates the summary, the visible page and the notes, setBody(px) loads a new outline. Also B01's power Customise panel and PRICE_ROWS (the summary's price rows).
import { G, RHO, POWER_PRESETS, ENGINE, LAYOUT, FUEL, ASPIRATION, TUNE, GEARBOX, HYBRID, MOTOR, BATTERY, FC_STACK, H2_TANK } from './tuning.js';
import { powerPicks, layoutFits, snapLayout } from './spec/power.js';
import { analyze } from './body.js';
import { $, $$, fmt } from './dom.js';
import { st, spec } from './state.js';
import { buildTunnel } from './tunnel.js';
import { updateHud, resetSim } from './hud.js';
import { money, skillWord } from './report.js';
import { PAGES, GROUPS, pageGroups, groupHtml, groupDeltas, pickEntry, setPath } from './pages.js';
import { refreshSummary } from './summary.js';
import { resnap } from './sketch.js';

/* axlesPx: where the chassis axles are on the drawing stage (B13b) */
export function setBody(px, axlesPx) {
  st.pts = px; st.info = analyze(px, axlesPx); resetSim(); refreshSpec(); buildTunnel();
}

const PRICE_ROWS = [['car', 'Basic car (seats, glass, lights)'], ['frame', 'Frame'], ['panels', 'Body panels'], ['power', 'Power system and storage'], ['wheels', 'Wheels and tyres'], ['brakes', 'Brakes'], ['suspension', 'Suspension'], ['aero', 'Aero parts'], ['extras', 'Safety and comfort extras'], ['chassis', 'Chassis (engine position, track)']];

/* ---------- The parts pages ---------- */

const groupOf = (id, key) => GROUPS.find(g => g.page === id && g.key === key);

/* Sets up page id once: its teach line, its group boxes (quick picks, then one Customise expander if it needs one) and one listener per kind of event. */
export function buildPage(id) {
  const P = PAGES.find(p => p.id === id), page = $('#page-' + id);
  if (P.teach) page.insertAdjacentHTML('afterbegin', '<p class="note teach">' + P.teach + (P.link ? ' <a href="#' + P.link[0] + '">' + P.link[1] + '</a>' : '') + '</p>');
  const gs = pageGroups(id), custom = id === 'power' || gs.some(g => g.depth === 'custom');
  if (!gs.length && !custom) return;
  const el = document.createElement('div'); el.className = 'groups'; page.appendChild(el);
  el.innerHTML = '<div class="qg"></div>' + (custom ? '<details class="cust" id="' + (id === 'power' ? 'pwrCust' : 'cust-' + id) + '"><summary>Customise</summary>' + (id === 'power' ? '<div id="pwrBody"></div>' : '') + '<div class="cg"></div></details>' : '');
  el.addEventListener('click', e => {
    const b = e.target.closest('.opt[data-k]'), box = b && b.closest('.grp[data-key]');
    if (!box || b.disabled) return;
    pickEntry(groupOf(id, box.dataset.key), st, b.dataset.k);
    if (id === 'power') renderPower();
    resetSim(); refreshSpec();
  });
  // sliders: while dragging only the numbers change; letting go redraws the page (deltas, show/hide)
  el.addEventListener('input', e => {
    const box = e.target.closest('.grp[data-key]'); if (!box || e.target.type !== 'range') return;
    const g = groupOf(id, box.dataset.key), v = +e.target.value;
    g.pick ? g.pick(st, v) : setPath(st, g.key, v); resetSim(); refreshSpec(true);
  });
  el.addEventListener('change', e => { if (e.target.closest('.grp[data-key]') && e.target.type === 'range') refreshSpec(); });
  if (id === 'power') bindPower();
}

/* draws the visible page's groups again, keeping keyboard focus on the same button */
function renderGroups(id, c) {
  const el = $('#page-' + id + ' .groups'); if (!el) return;
  const a = document.activeElement, box = a && a.closest && a.closest('#page-' + id + ' .grp[data-key]');
  const focus = box && [box.dataset.key, a.dataset.k];
  const html = depth => pageGroups(id).filter(g => (g.depth || 'quick') === depth).map(g => groupHtml(g, st, c, groupDeltas(g, st, c))).join('');
  $('.qg', el).innerHTML = html('quick');
  if ($('.cg', el)) $('.cg', el).innerHTML = html('custom');
  if (focus) { const b = $$('.grp[data-key] [data-k]', el).find(x => x.closest('.grp').dataset.key === focus[0] && x.dataset.k === focus[1]); if (b) b.focus(); }
}

/* while a slider moves: just the readouts and labels of the visible page */
function renderOutputs(id, c) {
  for (const g of pageGroups(id)) {
    if (!g.out && typeof g.label !== 'function') continue;
    const box = $$('#page-' + id + ' .grp[data-key]').find(x => x.dataset.key === g.key); if (!box) continue;
    if (g.out && $('output', box)) $('output', box).textContent = g.out(c, st);
    if (typeof g.label === 'function' && $('.row span', box)) $('.row span', box).textContent = g.label(c, st);
  }
}

/* live: a slider is being dragged, so don't redraw the page's buttons */
export function refreshSpec(live) {
  if (!st.info) return;
  if (!live && resnap()) return; // B13b: the parts changed, so the body was snapped again from the kid's own line (that refreshed everything)
  const c = spec(), v = st.vc / 3.6;
  refreshSummary(c);
  if (st.page) live ? renderOutputs(st.page, c) : renderGroups(st.page, c);
  if ($('#pwrSum')) $('#pwrSum').textContent = powerSummary(c);
  $('#drvLine').innerHTML = 'Driver: ' + st.bold + ' % \u00b7 ' + skillWord(st.skill / 100) + ' \u00b7 ' + (st.mode === 'trial' ? 'flat out (time trial)' : 'cruise ' + st.vc + ' km/h') + ' (change on the <a href="#driver">Driver page</a>)';
  $('#tunNote').innerHTML = '<b>Cd ' + c.Cd.toFixed(2) + '.</b> At ' + st.vc + ' km/h the air pushes back with about <b>' + fmt(0.5 * RHO * c.Cd * c.A * v * v) + ' N</b>, roughly the weight of ' + fmt(0.5 * RHO * c.Cd * c.A * v * v / G) + ' kg hanging off the bumper. Blue lines are smooth air. Orange lines are swirling, which is where the drag comes from. Change the cruise speed on the <a href="#driver">Driver page</a> to change the wind.';
  updateHud();
}

export { PRICE_ROWS }; // the summary's "where the money goes" rows (src/summary.js)

/* B01's Customise panel listeners (B02b moves these parts into GROUPS) */
function bindPower() {
  $('#pwrBody').addEventListener('click', e => {
    const b = e.target.closest('.opt'); if (!b || b.disabled) return;
    if (b.dataset.pre) {
      const pre = POWER_PRESETS[b.dataset.pre];
      st.sys = pre.sys; st.power = { ...pre.power, preset: b.dataset.pre, presetName: pre.n };
    } else setPart(b.dataset.f, b.dataset.f === 'L' ? +b.dataset.v : b.dataset.v);
    renderPower(); resetSim(); refreshSpec();
  });
  $('#pwrBody').addEventListener('input', e => {
    if (!e.target.dataset.f) return;
    setPart(e.target.dataset.f, +e.target.value); renderPower(true); resetSim(); refreshSpec(true);
  });
  $('#pwrBody').addEventListener('change', e => { if (e.target.dataset.f) { renderPower(); refreshSpec(); } });
  renderPower();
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

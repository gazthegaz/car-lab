// Parts pages: buildPage(id) sets up a page from GROUPS (src/pages.js), refreshSpec() updates the summary, the visible page and the notes, setBody(px) loads a new outline. Also PRICE_ROWS (the summary's price rows).
import { G, RHO } from './tuning.js';
import { powerLine } from './groups/power.js';
import { analyze } from './body.js';
import { $, $$, fmt } from './dom.js';
import { st, spec } from './state.js';
import { buildTunnel } from './tunnel.js';
import { updateHud, resetSim } from './hud.js';
import { skillWord } from './report.js';
import { PAGES, GROUPS, pageGroups, groupHtml, groupDeltas, pickEntry, setPath } from './pages.js';
import { refreshSummary } from './summary.js';
import { resnap } from './sketch.js';
import { scheduleSave } from './saves.js'; // B16 saves

/* axlesPx: where the chassis axles are on the drawing stage (B13b) */
export function setBody(px, axlesPx) {
  st.pts = px; st.info = analyze(px, axlesPx); resetSim(); refreshSpec(); buildTunnel();
}

const PRICE_ROWS = [['car', 'Basic car (seats, glass, lights)'], ['frame', 'Frame'], ['panels', 'Body panels'], ['power', 'Power system and storage'], ['wheels', 'Wheels and tyres'], ['brakes', 'Brakes'], ['suspension', 'Suspension'], ['aero', 'Aero parts'], ['extras', 'Safety and comfort extras'], ['chassis', 'Chassis (engine position, track)'], ['drive', 'All-wheel drive']];

/* ---------- The parts pages ---------- */

const groupOf = (id, key) => GROUPS.find(g => g.page === id && g.key === key);

/* Sets up page id once: its teach line, its group boxes (quick picks, then one Customise expander if it needs one) and one listener per kind of event. */
export function buildPage(id) {
  const P = PAGES.find(p => p.id === id), page = $('#page-' + id);
  if (P.teach) page.insertAdjacentHTML('afterbegin', '<p class="note teach">' + P.teach + (P.link ? ' <a href="#' + P.link[0] + '">' + P.link[1] + '</a>' : '') + '</p>');
  const gs = pageGroups(id), custom = gs.some(g => g.depth === 'custom');
  if (!gs.length) return;
  const el = document.createElement('div'); el.className = 'groups'; page.appendChild(el);
  el.innerHTML = '<div class="qg"></div>' + (custom ? '<details class="cust" id="cust-' + id + '"><summary>Customise</summary><div class="cg"></div>' + (id === 'power' ? '<p class="sum" id="pwrSum"></p>' : '') + '</details>' : '');
  el.addEventListener('click', e => {
    const b = e.target.closest('.opt[data-k]'), box = b && b.closest('.grp[data-key]');
    if (!box || b.disabled) return;
    pickEntry(groupOf(id, box.dataset.key), st, b.dataset.k);
    resetSim(); refreshSpec();
  });
  // sliders: while dragging only the numbers change; letting go redraws the page (deltas, show/hide)
  el.addEventListener('input', e => {
    const box = e.target.closest('.grp[data-key]'); if (!box || e.target.type !== 'range') return;
    const g = groupOf(id, box.dataset.key), v = +e.target.value;
    g.pick ? g.pick(st, v) : setPath(st, g.key, v); resetSim(); refreshSpec(true);
  });
  el.addEventListener('change', e => { if (e.target.closest('.grp[data-key]') && e.target.type === 'range') refreshSpec(); });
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
  scheduleSave(); // B16 saves: autosave a moment after the last change
  if (!live && resnap()) return; // B13b: the parts changed, so the body was snapped again from the kid's own line (that refreshed everything)
  const c = spec(), v = st.vc / 3.6;
  refreshSummary(c);
  if (st.page) live ? renderOutputs(st.page, c) : renderGroups(st.page, c);
  if ($('#pwrSum')) $('#pwrSum').textContent = powerLine(c); // the power system in one line, under its Customise parts
  $('#drvLine').innerHTML = 'Driver: ' + st.bold + ' % \u00b7 ' + skillWord(st.skill / 100) + ' \u00b7 ' + (st.mode === 'trial' ? 'flat out (time trial)' : 'cruise ' + st.vc + ' km/h') + ' (change on the <a href="#driver">Driver page</a>)';
  $('#tunNote').innerHTML = '<b>Cd ' + c.Cd.toFixed(2) + '.</b> At ' + st.vc + ' km/h the air pushes back with about <b>' + fmt(0.5 * RHO * c.Cd * c.A * v * v) + ' N</b>, roughly the weight of ' + fmt(0.5 * RHO * c.Cd * c.A * v * v / G) + ' kg hanging off the bumper. Blue lines are smooth air. Orange lines are swirling, which is where the drag comes from. Change the cruise speed on the <a href="#driver">Driver page</a> to change the wind.';
  updateHud();
}

export { PRICE_ROWS }; // the summary's "where the money goes" rows (src/summary.js)

// The car summary on every page: buildSummary() draws it once, refreshSummary(c) fills it (picture, five stats with a change flash, the full spec sheet). Wide: a right column. Narrow: a bottom bar that opens as a sheet.
import { G, RHO, MATERIAL, SUMMARY } from './tuning.js';
import { $, $$, fmt, hi, kwHp, nmLbft } from './dom.js';
import { st } from './state.js';
import { drawCar } from './draw.js';
import { money, priceWord } from './report.js';
import { PRICE_ROWS } from './bin.js';
import { SPEC_ROWS } from './groups/chassis.js'; // B13a
import { shelfOpened } from './shelf.js'; // B18 layout: the trophies sit in the summary

/* The five stats. pre/post: the short labels in the narrow bar. better: +1 when a bigger number is better, −1 when smaller is better. */
const STATS = [
  { f: 'm', n: 'Mass', post: 'kg', unit: 'kg', better: -1, show: c => fmt(c.m), d: x => fmt(Math.abs(Math.round(x))) + ' kg', round: x => Math.round(x) },
  { f: 'cost', n: 'Price', unit: '', better: -1, show: c => money(c.cost), d: x => money(Math.abs(x)), round: x => Math.round(x / 100) * 100 },
  { f: 't100', n: '0\u2013100', pre: '0\u2013100 ', post: 's', unit: 's', better: -1, show: c => isFinite(c.t100) ? c.t100.toFixed(1) : 'never', d: x => Math.abs(x).toFixed(1) + ' s', round: x => isFinite(x) ? Math.round(x * 10) / 10 : x },
  { f: 'aLat', n: 'Grip', post: 'g', unit: 'g', better: 1, show: c => (c.aLat / G).toFixed(2), d: x => (Math.abs(x) / G).toFixed(2) + ' g', round: x => Math.round(x / G * 100) / 100 * G },
  { f: 'Cd', n: 'Drag Cd', pre: 'Cd ', unit: '', better: -1, show: c => c.Cd.toFixed(2), d: x => Math.abs(x).toFixed(2), round: x => Math.round(x * 100) / 100 },
];

let pic, mini, last = null;

export function buildSummary() {
  const el = $('#summary');
  el.innerHTML =
    '<button class="sumbar" id="sumBar" aria-expanded="false" aria-controls="sumFull"><canvas id="sumMini" aria-hidden="true"></canvas><span class="nums">' +
      STATS.map(s => '<span class="sn" data-s="' + s.f + '">' + (s.pre ? '<em>' + s.pre + '</em>' : '') + '<b data-v></b>' + (s.post ? '<em>' + s.post + '</em>' : '') + '<i class="fl" data-fl></i></span>').join('') +
      '</span><span class="open" aria-hidden="true">\u25b4</span></button>' +
    '<div class="sumfull" id="sumFull">' +
      '<div class="sumhead"><h2>Your car</h2><button class="btn ghost close" id="sumClose" aria-label="Close the summary">\u2715</button></div>' +
      '<canvas id="sumPic" aria-label="Your car"></canvas>' +
      '<div class="stats five">' + STATS.map(s => '<div class="stat" data-s="' + s.f + '"><small>' + s.n + '</small><strong data-v></strong>' + (s.unit ? ' <em>' + s.unit + '</em>' : '') + '<i class="fl" data-fl></i></div>').join('') + '</div>' +
      '<details class="sheet"><summary>Full spec sheet</summary>' +
        '<div class="row"><span>Power</span><output id="sPw"></output></div>' +
        '<div class="row"><span>Front area</span><output id="sA"></output></div>' +
        '<div class="row"><span>Tips over at</span><output id="sT"></output></div>' +
        '<div class="row"><span>Centre of mass height</span><output id="sH"></output></div>' +
        '<div class="row"><span>Ride comfort</span><output id="sR"></output></div>' +
        SPEC_ROWS.map((r, i) => '<div class="row"><span>' + r.label + '</span><output id="sX' + i + '"></output></div>').join('') + // B13a: weight balance
        '<div class="row" style="margin-top:6px"><span><b>Price</b></span><output id="sPrice" style="font-weight:700"></output></div>' +
        '<div id="sCostRows"></div>' +
        '<div class="row" style="margin-top:6px"><span>Power to hold <b id="sV"></b> on flat road</span><output id="sP"></output></div>' +
        '<div class="split"><i id="sAir" style="background:var(--e-air)"></i><i id="sRoll" style="background:var(--e-roll)"></i></div>' +
        '<div class="legend"><span><b style="background:var(--e-air)"></b>air</span><span><b style="background:var(--e-roll)"></b>tyres</span></div>' +
      '</details>' +
      '<a class="btn go" href="#drive">Test drive \u2192</a>' +
      '<div class="mycars"><button class="btn ghost" id="myCars" type="button">My cars</button><button class="btn ghost" id="startOver" type="button">Start over</button><button class="btn ghost" id="undoOver" type="button" hidden>Undo</button></div>' + // B16 saves: the #saves dialog, Start over and its Undo (src/saves.js)
      '<section id="shelf" class="shelf" aria-label="Trophies"></section>' + // B18 layout: the trophies, under the summary (wide) or in the sheet (phone)
    '</div>';
  pic = hi($('#sumPic'), SUMMARY.picW, SUMMARY.picH);
  mini = hi($('#sumMini'), SUMMARY.miniW, SUMMARY.miniH);
  const open = on => { el.classList.toggle('open', on); $('#sumBar').setAttribute('aria-expanded', on); document.body.classList.toggle('sheet-open', on); };
  $('#sumBar').addEventListener('click', () => { $('#summary .sheet').open = true; open(true); shelfOpened(); }); // on a phone, tapping the bar shows everything (B18 layout: the trophies' dots clear)
  $('#sumClose').addEventListener('click', () => { open(false); $('#sumBar').focus(); });
  $('#summary .go').addEventListener('click', () => open(false));
  // B18 layout: the page's bottom padding follows the phone bar's real height (its numbers can wrap), so the bar never hides the end of the page
  new ResizeObserver(() => { const h = $('#sumBar').offsetHeight; if (h) document.documentElement.style.setProperty('--barH', h + 'px'); }).observe($('#sumBar')); // 0 while hidden: keep the last
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && el.classList.contains('open')) { open(false); $('#sumBar').focus(); } });
}

/* draws the car side-on, fitted into a w × h box */
function picture(x, w, h, pad) {
  const a = st.info; x.clearRect(0, 0, w, h); if (!a) return;
  const sc = Math.min((w - 2 * pad) / a.L, (h - 2 * pad) / (a.H + 0.25));
  drawCar(x, a, sc, (w - a.L * sc) / 2, h - pad - 0.2 * sc, 0, Math.max(0.75, sc / 60));
}

/* the paint or the wheels changed: redraw both pictures */
export function drawSummaryCar() {
  if (!pic) return;
  picture(pic, SUMMARY.picW, SUMMARY.picH, 6); picture(mini, SUMMARY.miniW, SUMMARY.miniH, 2);
}

/* show the change beside a stat for SUMMARY.flashMs: green when better, orange when worse */
function flash(f, text, good) {
  for (const el of $$('#summary [data-s="' + f + '"] [data-fl]')) {
    el.textContent = text; el.className = 'fl ' + (good ? 'up' : 'down');
    void el.offsetWidth; el.classList.add('on'); // restart the fade
    clearTimeout(el._t); el._t = setTimeout(() => { el.className = 'fl'; el.textContent = ''; }, SUMMARY.flashMs);
  }
}

export function refreshSummary(c) {
  if (!pic) return;
  for (const s of STATS) {
    for (const v of $$('#summary [data-s="' + s.f + '"] [data-v]')) v.textContent = s.show(c);
    if (!last) continue;
    const a = s.round(last[s.f]), b = s.round(c[s.f]);
    if (a === b) continue;
    if (!isFinite(a) || !isFinite(b)) flash(s.f, isFinite(b) ? 'now ' + b.toFixed(1) + ' s' : 'never', isFinite(b));
    else { const d = b - a; flash(s.f, (d < 0 ? '\u2212' : '+') + s.d(d), d * s.better > 0); }
  }
  last = Object.fromEntries(STATS.map(s => [s.f, c[s.f]]));
  drawSummaryCar();
  // the full spec sheet
  const v = st.vc / 3.6, pa = 0.5 * RHO * c.Cd * c.A * v * v * v, pr = c.Crr * c.m * G * v, tot = pa + pr;
  $('#sPw').textContent = kwHp(c.Pmax) + (c.mot ? ' (engine ' + fmt((c.Pmax - c.mot.P) / 1000) + ' + motor ' + fmt(c.mot.P / 1000) + ' kW)' : '') + ' \u00b7 ' + nmLbft(c.torque);
  $('#sA').textContent = c.A.toFixed(1) + ' m\u00b2';
  const topHeavy = c.aTip < c.aLat;
  $('#sT').textContent = (c.aTip / G).toFixed(2) + ' g' + (topHeavy ? ' \u2014 before it slides!' : '');
  $('#sT').style.color = topHeavy ? 'var(--warn)' : '';
  $('#sH').textContent = c.hcg.toFixed(2) + ' m';
  $('#sR').textContent = '\u2605'.repeat(c.ride) + '\u2606'.repeat(5 - c.ride);
  $('#sR').setAttribute('aria-label', c.ride + ' of 5 stars');
  SPEC_ROWS.forEach((r, i) => { $('#sX' + i).textContent = r.value(c); });
  $('#sPrice').textContent = money(c.cost) + ' \u00b7 ' + priceWord(c.cost);
  $('#sCostRows').innerHTML = PRICE_ROWS.filter(([k]) => k in c.costParts).map(([k, label]) => '<div class="row"><span>' + label + (k === 'frame' ? ' (' + MATERIAL[st.frame].n.toLowerCase() + ', ' + fmt(c.frameM) + ' kg)' : k === 'panels' ? ' (' + MATERIAL[st.panels].n.toLowerCase() + ', ' + fmt(c.panelM) + ' kg)' : '') + '</span><output>' + money(c.costParts[k]) + '</output></div>' +
    (k === 'power' ? c.powerCosts.filter(x => x[1] > 0).map(([n, d]) => '<div class="row sub"><span>' + n + '</span><output>' + money(d) + '</output></div>').join('') : '')).join('');
  $('#sV').textContent = st.vc + ' km/h';
  $('#sP').textContent = fmt(tot / 1000, 1) + ' kW';
  $('#sAir').style.width = (pa / Math.max(tot, 1) * 100) + '%'; $('#sRoll').style.width = (pr / Math.max(tot, 1) * 100) + '%';
}

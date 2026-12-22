// B17 challenges, the DOM part. wireChallenges() adds the "Challenges" button under My cars in the car summary, sets up the
// dialog (#challengesDlg: one card per challenge, Start or Try again, Reset challenges) and draws the banner (#chBanner) if one is active.
// challengeResult(s) after each run: checks the active challenge on the run's hidden tests, saves any new stars, returns the result card HTML.
// The pure part (checking, stars, the saved record) is src/challenges.js; the challenges themselves are CHALLENGES in tuning.js.
import { CHALLENGES, PRESETS, GRADES } from './tuning.js';
import { st, DEFAULTS } from './state.js';
import { $, fmt } from './dom.js';
import { money, theCorner } from './report.js';
import { PAGES } from './pages.js';
import { applyBuild, saveNow } from './saves.js';
import { readyKey } from './builds.js';
import { byId, checkChallenge, labCost, sayOf, record, loadChallenges, saveChallenges } from './challenges.js';

let saved = loadChallenges(); // { active, done }, read once at start
let dlg;

const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const put = () => saveChallenges(saved); // a full or blocked storage keeps the stars for this visit
const total = () => CHALLENGES.reduce((a, ch) => a + (saved.done[ch.id]?.stars ?? 0), 0);
const lowFirst = t => t.charAt(0).toLowerCase() + t.slice(1);

/* ★★☆, with the earned ones coloured */
const starRow = n => '<span class="chstars" aria-label="' + n + ' of 3 stars">' + [0, 1, 2].map(i => '<b class="' + (i < n ? 'on' : '') + '" aria-hidden="true">' + (i < n ? '\u2605' : '\u2606') + '</b>').join('') + '</span>';
/* "114.6 s", "2.43 points" */
const show = (ch, v) => fmt(v, ch.dp ?? 0) + ' ' + ch.unit;
/* a star cut: "118 s", "2.4 points" (no extra zeros) */
const cut = (ch, v) => v.toLocaleString(undefined, { maximumFractionDigits: ch.dp ?? 0 }) + ' ' + ch.unit;
const TEST = { trial: 'the time trial', cruise: 'the ' + GRADES.cruiseKmh + ' km/h cruise', both: 'both tests' };
const rulesOf = ch => ch.keep.map(k => sayOf(k, { lab: labCost() }));

/* 'Truck · Battery electric · $38,800' (as the badges say it) */
const carLine = c => [st.preset ? PRESETS[st.preset].n : 'Your own shape', c.name, money(c.cost)].join(' \u00b7 ');

/* ---------- the banner above the page tabs ---------- */
function drawBanner() {
  const el = $('#chBanner'); if (!el) return;
  const ch = byId(saved.active);
  el.hidden = !ch;
  if (!ch) { el.innerHTML = ''; return; }
  const n = saved.done[ch.id]?.stars ?? 0;
  el.innerHTML = '<span class="chb-what"><span aria-hidden="true">' + ch.icon + '</span> <b>' + esc(ch.n) + '</b>' + (n ? ' ' + starRow(n) : '') +
    ' \u00b7 ' + esc(lowFirst(ch.goal)) + (ch.keep.length ? ' \u00b7 ' + esc(rulesOf(ch).map(lowFirst).join(' \u00b7 ')) : '') + '</span>' +
    '<span class="chb-btns"><button type="button" class="linkbtn" data-ch="open">Challenges</button><button type="button" class="linkbtn" data-ch="stop">Stop challenge</button></span>';
}

/* ---------- the dialog: one card per challenge ---------- */
function render() {
  dlg.innerHTML = '<div class="saveshead"><h2>Challenges \u00b7 ' + total() + ' of ' + CHALLENGES.length * 3 + ' stars</h2>' +
    '<button class="btn ghost close" data-ch="close" aria-label="Close Challenges">\u2715</button></div>' +
    '<p class="chintro">Each challenge hands you a car and a goal. Fix the car, run it, and earn up to 3 stars.</p>' +
    '<ul class="chlist">' + CHALLENGES.map(ch => {
      const d = saved.done[ch.id], on = saved.active === ch.id;
      return '<li class="chcard' + (on ? ' on' : '') + '"><div class="chtop"><span class="chicon" aria-hidden="true">' + ch.icon + '</span><b>' + esc(ch.n) + '</b>' + starRow(d?.stars ?? 0) + '</div>' +
        '<p class="chgoal">' + esc(ch.goal) + '</p>' +
        (ch.keep.length ? '<ul class="chkeep">' + rulesOf(ch).map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') +
        '<p class="chbest">' + (d && d.best !== null ? 'best ' + esc(show(ch, d.best)) : 'not passed yet') + (on ? ' \u00b7 <b>playing now</b>' : '') + '</p>' +
        '<button class="btn' + (d || on ? ' ghost' : '') + '" data-ch="start" data-id="' + ch.id + '">' + (d || on ? 'Try again' : 'Start') + '</button></li>';
    }).join('') + '</ul>' +
    '<button type="button" class="shelf-reset" data-ch="reset">Reset challenges</button>';
}

function open() { render(); dlg.showModal(); }

function start(ch) {
  if (!confirm('Start \u2018' + ch.n + '\u2019? Your current car will be replaced. Save it in My cars first if you want to keep it.')) return;
  applyBuild({ ...DEFAULTS, ...ch.start, chassis: { ...DEFAULTS.chassis, ...ch.start.chassis } });
  saved.active = ch.id; put(); saveNow();
  drawBanner(); refreshButton();
  dlg.close();
  $('#summary.open #sumClose')?.click(); // on a phone, close the summary sheet too
  location.hash = PAGES[0].id;
}

function stop() { saved.active = null; put(); drawBanner(); }

/* the summary's button shows the star count */
function refreshButton() { const b = $('#chOpen'); if (b) b.innerHTML = '<span aria-hidden="true">\u{1F3C1}</span> Challenges \u00b7 ' + total() + ' of ' + CHALLENGES.length * 3 + ' \u2605'; }

/* ---------- after a run ---------- */
const ENDS = { rolled: o => 'Rolled over in ' + theCorner(o.corner), spun: o => 'Spun off in ' + theCorner(o.corner), crash: () => 'Hit the wall',
  empty: () => 'Ran out of energy', stuck: () => 'Couldn\u2019t climb the hill', slow: () => 'Too slow to finish' };

/* s: the finished Sim (its out.card set). The result card for the active challenge, or '' when none is active. */
export function challengeResult(s) {
  const ch = byId(saved.active); if (!ch || readyKey(st)) return ''; // a ready-made car wins no stars (the trophies' note says so)
  const o = s.out, r = { c: s.c, cruise: o.card.tests.cruise, trial: o.card.tests.trial, card: o.card, run: o,
    st: { ...st, log: null, bold: Math.round(s.drv.boldness * 100), skill: Math.round(s.drv.skill * 100) }, lab: labCost() };
  const res = checkChallenge(ch, r), was = saved.done[ch.id] ?? null;
  const rec = record(ch, was, res, today(), carLine(s.c)); // stars and the best only go up
  if (rec) saved.done[ch.id] = rec;
  put(); drawBanner(); refreshButton();
  const goal = cut(ch, ch.stars[0]), on = ' on ' + TEST[ch.test] + '.';
  let h;
  if (res.pass) {
    const next = ch.stars[res.stars];
    h = '<strong>Challenge passed! ' + starRow(res.stars) + '</strong><p>' + ch.icon + ' ' + esc(ch.n) + ': ' + esc(show(ch, res.score)) + ' (goal ' + esc(goal) + ')' + on +
      (next !== undefined ? ' Next star at ' + esc(cut(ch, next)) + '.' : ' All three stars!') + '</p>';
    const best = saved.done[ch.id];
    if (best.stars > res.stars || best.best !== res.score) h += '<p class="chsub">Your best: ' + starRow(best.stars) + ' ' + esc(show(ch, best.best)) + '.</p>';
  } else {
    const what = res.end ? ENDS[res.end.kind]?.(res.end) ?? 'Didn\u2019t finish' : res.score === null ? 'No score' : show(ch, res.score) + ' (goal ' + goal + ')';
    const why = !res.end && res.stars >= 1 ? ' That meets the goal, but a rule is broken.' : '';
    h = '<strong>Not yet: ' + esc(what) + '</strong><p>' + ch.icon + ' ' + esc(ch.n) + on + why + '</p>' +
      (res.rules.length ? '<ul class="chrules">' + res.rules.map(x => '<li class="' + (x.ok ? 'ok' : 'no') + '"><span aria-hidden="true">' + (x.ok ? '\u2713' : '\u2717') + '</span> ' +
        (x.ok ? esc(x.say) : esc((x.now ? x.now + ': ' + lowFirst(x.say) : x.say)) + ' <span class="sr">(broken)</span>') + '</li>').join('') + '</ul>' : '') +
      '<p class="chsub">Hint: ' + esc(ch.hint) + '</p>';
  }
  return '<div class="chresult ' + (res.pass ? 'pass' : 'notyet') + '" role="status">' + h + '</div>';
}

/* ---------- wiring ---------- */
export function wireChallenges() {
  dlg = $('#challengesDlg');
  $('#summary .mycars')?.insertAdjacentHTML('afterend', '<button class="btn ghost chopen" id="chOpen" type="button"></button>');
  refreshButton(); drawBanner();
  document.addEventListener('click', e => {
    if (e.target.closest('#chOpen')) return open();
    const b = e.target.closest('[data-ch]'); if (!b) return;
    switch (b.dataset.ch) {
      case 'open': return open();
      case 'close': return dlg.close();
      case 'stop': return stop();
      case 'start': return start(byId(b.dataset.id));
      case 'reset':
        if (!confirm('Reset all your challenge stars? This can\u2019t be undone.')) return;
        saved = { active: null, done: {} }; put(); drawBanner(); refreshButton(); render();
    }
  });
}

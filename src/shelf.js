// The trophy shelf (B11). awardBadges(s) after each run: checks the badges, saves new ones, returns the "New badge!" banner HTML.
// renderShelf() draws the shelf into #shelf on the Body page; shelfOpened() also clears the "new" dots. Badge data: BADGES in tuning.js.
import { BADGES, GRADES } from './tuning.js';
import { checkBadges, newBadges, loadBadges, saveBadges } from './badges.js';
import { money } from './report.js';
import { $ } from './dom.js';

let saved = loadBadges();   // { id: { at, car } }, read once at start
const fresh = new Set();    // ids earned since the Body page was last opened (they get a dot)
const FROM = { trial: 'on the time trial', cruise: 'on the ' + GRADES.cruiseKmh + ' km/h cruise' };
const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

/* 'Teardrop · Battery electric · $31,500': the body (the pressed "Start from" chip, or your own shape), power and price */
const carLine = c => [$('#presets .chip[aria-pressed="true"]')?.textContent || 'Your own shape', c.name, money(c.cost)].join(' \u00b7 ');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

/* After a run (s: the finished Sim, its out.card set): save any new badges and return the banner, or '' */
export function awardBadges(s) {
  const o = s.out, r = { c: s.c, cruise: o.card.tests.cruise, trial: o.card.tests.trial, card: o.card, run: o };
  const won = newBadges(checkBadges(r), saved);
  if (!won.length) return '';
  const at = today(), car = carLine(s.c);
  for (const id of won) { saved[id] = { at, car }; fresh.add(id); }
  saveBadges(saved);
  const rows = won.map(id => BADGES.find(b => b.id === id)).map(b => '<li><span class="bicon" aria-hidden="true">' + b.icon + '</span><b>' + esc(b.n) + '</b>' +
    (b.test ? ' <em>' + FROM[b.test] + '</em>' : '') + '<span class="bhint">' + esc(b.hint) + '</span></li>').join('');
  return '<div class="newbadge" role="status" aria-live="polite"><strong>New badge' + (won.length > 1 ? 's' : '') + '!</strong><ul>' + rows + '</ul><a href="#body">See your trophy shelf</a></div>';
}

/* the shelf: a heading with the count, one chip per badge, an info line and "Reset badges" */
export function renderShelf() {
  const el = $('#shelf'); if (!el) return;
  const got = BADGES.filter(b => saved[b.id]).length;
  el.innerHTML = '<h2 class="shelf-h">Trophy shelf \u00b7 ' + got + ' of ' + BADGES.length + '</h2><div class="shelf-row">' +
    BADGES.map(b => {
      const has = !!saved[b.id];
      return '<button class="badge' + (has ? ' got' : '') + '" data-badge="' + b.id + '"' + (has ? ' aria-pressed="false"' : ' aria-disabled="true"') + ' aria-label="' + esc(b.n) + (has ? ', earned' + (fresh.has(b.id) ? ', new' : '') : ', not yet: ' + esc(b.hint)) + '">' +
        '<span class="bicon" aria-hidden="true">' + b.icon + '</span><b>' + esc(b.n) + '</b>' + (has ? '' : '<span class="bhint">' + esc(b.hint) + '</span>') +
        (fresh.has(b.id) ? '<i class="dot" aria-hidden="true"></i>' : '') + '</button>';
    }).join('') + '</div><p class="shelf-info" aria-live="polite"></p><button class="shelf-reset" type="button">Reset badges</button>';
}

/* the Body page just opened: draw the shelf with its dots, then forget the dots for next time */
export function shelfOpened() { renderShelf(); fresh.clear(); }

/* taps on the shelf: an earned chip shows when and on which car; "Reset badges" asks first */
export function wireShelf() {
  const el = $('#shelf'); if (!el) return;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-badge]');
    if (b && saved[b.dataset.badge]) {
      const x = saved[b.dataset.badge], on = b.getAttribute('aria-pressed') !== 'true';
      el.querySelectorAll('.badge.got').forEach(o => o.setAttribute('aria-pressed', o === b && on));
      $('.shelf-info', el).textContent = on ? BADGES.find(k => k.id === b.dataset.badge).n + ': earned ' + x.at + ' with ' + x.car + '.' : '';
    }
    if (e.target.closest('.shelf-reset') && confirm('Reset all your badges? The shelf goes back to grey.')) {
      saved = {}; fresh.clear(); saveBadges(saved); renderShelf();
    }
  });
}

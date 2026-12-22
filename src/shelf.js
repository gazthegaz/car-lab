// The trophies (B11). awardBadges(s) after each run: checks the badges, saves new ones, returns the "New badge!" banner HTML.
// B18: the trophies live in the car summary (#shelf): the side column when wide, the bottom sheet on a phone. A compact grid of
// icon buttons; tapping one says its name and when you earned it, or its hint. renderShelf() draws it; shelfOpened() draws it,
// then forgets the "new" dots (called when the sheet opens on a phone); shelfSeen() clears the dots now, when wide (called on each page change).
// Badge data: BADGES in tuning.js.
import { BADGES, GRADES, SCREEN, READY } from './tuning.js';
import { checkBadges, newBadges, loadBadges, saveBadges } from './badges.js';
import { money } from './report.js';
import { $ } from './dom.js';
import { st } from './state.js';
import { readyKey } from './builds.js';

let saved = loadBadges();   // { id: { at, car } }, read once at start
const fresh = new Set();    // ids earned since the trophies were last seen (they get a dot)
const FROM = { trial: 'on the time trial', cruise: 'on the ' + GRADES.cruiseKmh + ' km/h cruise' };
const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const wide = () => matchMedia('(min-width: ' + SCREEN.wideFromPx + 'px)').matches; // the summary is a side column (styles.css)

/* 'Teardrop · Battery electric · $31,500': the body (the pressed "Start from" chip, or your own shape), power and price */
const carLine = c => [$('#presets .chip[aria-pressed="true"]')?.textContent || 'Your own shape', c.name, money(c.cost)].join(' \u00b7 ');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

/* the phone bar's open button gets a small dot while there are new badges */
const barDot = () => $('#sumBar')?.classList.toggle('newb', fresh.size > 0);

/* After a run (s: the finished Sim, its out.card set): save any new badges and return the banner, or '' */
export function awardBadges(s) {
  const k = readyKey(st);
  if (k) return '<p class="note">No trophies or stars for the ' + esc(READY[k].n) + ' as it comes: somebody else designed it! Change a part to make it your own.</p>';
  const o = s.out, r = { c: s.c, cruise: o.card.tests.cruise, trial: o.card.tests.trial, card: o.card, run: o };
  const won = newBadges(checkBadges(r), saved);
  if (!won.length) return '';
  const at = today(), car = carLine(s.c);
  for (const id of won) { saved[id] = { at, car }; fresh.add(id); }
  saveBadges(saved);
  renderShelf(); barDot();
  const rows = won.map(id => BADGES.find(b => b.id === id)).map(b => '<li><span class="bicon" aria-hidden="true">' + b.icon + '</span><b>' + esc(b.n) + '</b>' +
    (b.test ? ' <em>' + FROM[b.test] + '</em>' : '') + '<span class="bhint">' + esc(b.hint) + '</span></li>').join('');
  return '<div class="newbadge" role="status" aria-live="polite"><strong>New badge' + (won.length > 1 ? 's' : '') + '!</strong><ul>' + rows + '</ul>' +
    '<button type="button" class="linkbtn see-trophies">See your trophies</button></div>';
}

/* the shelf: a heading with the count, one small icon button per badge, an info line and "Reset badges" */
export function renderShelf() {
  const el = $('#shelf'); if (!el) return;
  const got = BADGES.filter(b => saved[b.id]).length;
  el.innerHTML = '<h2 class="shelf-h" tabindex="-1">Trophies \u00b7 ' + got + ' of ' + BADGES.length + '</h2><div class="shelf-grid">' +
    BADGES.map(b => {
      const has = !!saved[b.id], isNew = fresh.has(b.id);
      return '<button type="button" class="badge' + (has ? ' got' : '') + '" data-badge="' + b.id + '" aria-pressed="false" aria-label="' + esc(b.n) + (has ? ', earned' + (isNew ? ', new' : '') : ', not earned yet') + '">' +
        '<span class="bicon" aria-hidden="true">' + b.icon + '</span>' + (isNew ? '<i class="dot" aria-hidden="true"></i>' : '') + '</button>';
    }).join('') + '</div><p class="shelf-info" aria-live="polite"></p><button class="shelf-reset" type="button">Reset badges</button>';
}

/* the trophies are on screen now (the phone sheet opened): draw them with their dots, then forget the dots for next time */
export function shelfOpened() { renderShelf(); fresh.clear(); barDot(); }

/* a page change: when wide the trophies were in view in the side column, so the dots go now. On a phone, nothing (the sheet clears them). */
export function shelfSeen() { if (!fresh.size || !wide()) return; fresh.clear(); renderShelf(); barDot(); }

/* the banner's "See your trophies": on a phone open the sheet and scroll to them; when wide scroll the side column to them */
function showTrophies() {
  if (!wide() && !$('#summary').classList.contains('open')) $('#sumBar').click();
  const el = $('#shelf'); if (!el) return;
  el.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  $('.shelf-h', el).focus({ preventScroll: true });
}

/* taps on the shelf: a badge says its name and when you earned it (or its hint); "Reset badges" asks first */
export function wireShelf() {
  const el = $('#shelf'); if (!el) return;
  renderShelf();
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-badge]');
    if (b) {
      const k = BADGES.find(x => x.id === b.dataset.badge), x = saved[k.id], on = b.getAttribute('aria-pressed') !== 'true';
      el.querySelectorAll('.badge').forEach(o => o.setAttribute('aria-pressed', o === b && on));
      $('.shelf-info', el).textContent = !on ? '' : x ? k.n + ': earned ' + x.at + ' with ' + x.car + '.' : k.n + ': ' + k.hint;
    }
    if (e.target.closest('.shelf-reset') && confirm('Reset all your badges? The trophies go back to grey.')) {
      saved = {}; fresh.clear(); saveBadges(saved); renderShelf(); barDot();
    }
  });
  document.addEventListener('click', e => { if (e.target.closest('.see-trophies')) showTrophies(); });
}

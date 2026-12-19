// The run log: logRun(sim) is the Sim's onFinish. It grades the build (the report card), adds a row, keeps the best trial time, then shows the report and any new badges.
// B12b: the row shows the experiment. Inputs that changed since the last run are dark, the rest muted; Wh per km and the trial time
// show the change since the last run in the same mode; the best of each column is green.
import { $, $$, fmt } from './dom.js';
import { st } from './state.js';
import { VERDICT, money, skillWord, showReport, cardHtml } from './report.js';
import { reportCard } from './grades.js';
import { awardBadges } from './shelf.js'; // B11 badges
import { challengeResult } from './challengeview.js'; // B17 challenges
import { LOG } from './tuning.js';
import { keepBuild, pinCell, pinButton, syncPins } from './compare.js'; // B15 compare
import { mountWhatIf } from './whatif.js'; // B14 what-if

/* the change since the last run, small, green when better (lower), orange when worse. Nothing if it rounds to zero. */
const delta = (now, was, d) => {
  if (was === null || was === undefined) return '';
  const x = Number((now - was).toFixed(d));
  return x === 0 ? '' : ' <small class="' + (x < 0 ? 'up' : 'down') + '">' + (x < 0 ? '\u2212' : '+') + fmt(Math.abs(x), d) + '</small>';
};

export function logRun(s) {
  const o = s.out, c = s.c;
  o.card = reportCard(c, st.sys, s.drv, o); // the A to F card, kept on the log entry (st.log)
  o.build = keepBuild(c, st); // B15 compare: the car itself, so any row can be pinned later
  // the inputs this row shows, as shown (so "changed" means a change you can see)
  o.row = { sys: c.name, Cd: c.Cd.toFixed(2), m: fmt(c.m) + ' kg', cost: money(c.cost), mode: o.trial ? 'Time trial' : fmt(s.vt * 3.6) + ' km/h', drv: fmt(s.drv.boldness * 100) + '% \u00b7 ' + skillWord(s.drv.skill),
    whkm: o.dist >= LOG.minWhkmM ? Math.round(o.whkm) : null, time: o.trial && o.kind === 'stopped' ? Number(o.finishT.toFixed(1)) : null };
  // the two hidden standard tests (the ones the report card, badges and challenges use), so every row has a lap time and a 90 km/h Wh per km
  const T = o.card.tests;
  o.row.lap = T.trial.kind === 'stopped' ? Number(T.trial.finishT.toFixed(1)) : null; o.row.lapKind = T.trial.kind;
  o.row.std = T.cruise.dist >= LOG.minWhkmM ? Math.round(T.cruise.whkm) : null;
  const was = st.log[st.log.length - 1]?.row ?? null;
  const same = [...st.log].reverse().find(p => p.trial === o.trial)?.row ?? null; // the last run in the same mode
  const input = k => '<td' + (was ? ' class="' + (was[k] === o.row[k] ? 'same' : 'chg') + '"' : '') + '>' + o.row[k] + '</td>';
  if ($('#log td.empty')) $('#log').innerHTML = '';
  const tr = document.createElement('tr');
  tr.innerHTML = '<td>' + (st.log.length + 1) + '</td>' + input('sys') + input('Cd') + input('m') + input('cost') + input('mode') +
    '<td data-whkm="' + (o.row.whkm ?? '') + '">' + (o.row.whkm === null ? '\u2013' : fmt(o.row.whkm) + delta(o.row.whkm, same?.whkm, 0)) + '</td><td>' + fmt(o.maxT) + ' \u00b0C</td>' + input('drv') +
    '<td data-time="' + (o.row.time ?? '') + '">' + (o.row.time === null ? VERDICT[o.kind] : fmt(o.row.time, 1) + ' s' + delta(o.row.time, same?.time, 1)) + '</td>' +
    '<td data-lap="' + (o.row.lap ?? '') + '">' + (o.row.lap === null ? VERDICT[o.row.lapKind] : fmt(o.row.lap, 1) + ' s' + delta(o.row.lap, was?.lap, 1)) + '</td>' +
    '<td data-std="' + (o.row.std ?? '') + '">' + (o.row.std === null ? '\u2013' : fmt(o.row.std) + delta(o.row.std, was?.std, 0)) + '</td>' +
    '<td class="grade g' + o.card.overall + '">' + o.card.overall + '</td>' + pinCell(st.log.length + 1); // B15 compare: the Pin cell
  $('#log').prepend(tr); st.log.push(o);
  markBest('whkm'); markBest('time'); markBest('lap'); markBest('std');
  const prevBest = st.best, newBest = o.trial && o.kind === 'stopped' && (prevBest === null || o.finishT < prevBest);
  if (newBest) st.best = o.finishT;
  showReport(s, { best: st.best, newBest, prevBest, prev: st.log[st.log.length - 2] ?? null, prevN: st.log.length - 1 });
  mountWhatIf(s); // B14 what-if
  $('#result .grid')?.insertAdjacentHTML('beforebegin', cardHtml(o.card));
  $('#result .res')?.insertAdjacentHTML('afterbegin', awardBadges(s)); // B11: "New badge!" above the card
  $('#result .res')?.insertAdjacentHTML('afterbegin', challengeResult(s)); // B17 challenges: the result card at the top, above the badges
  $('#result .res')?.insertAdjacentHTML('afterbegin', pinButton(st.log.length)); syncPins(); // B15 compare: 📌 Pin for compare, top right
}

/* the best (lowest) number in a column goes green; only that one */
function markBest(k) {
  const cells = $$('#log td[data-' + k + ']').filter(td => td.dataset[k] !== ''), lo = Math.min(...cells.map(td => +td.dataset[k]));
  for (const td of cells) td.classList.toggle('best', +td.dataset[k] === lo);
}

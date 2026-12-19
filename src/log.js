// The run log: logRun(sim) is the Sim's onFinish. It grades the build (the report card), adds a row, keeps the best trial time, then shows the report and any new badges.
import { $, fmt } from './dom.js';
import { st } from './state.js';
import { VERDICT, money, skillWord, showReport, cardHtml } from './report.js';
import { reportCard } from './grades.js';
import { awardBadges } from './shelf.js'; // B11 badges

export function logRun(s) {
  const o = s.out, c = s.c;
  o.card = reportCard(c, st.sys, s.drv, o); // the A to F card, kept on the log entry (st.log)
  if ($('#log td.empty')) $('#log').innerHTML = '';
  const tr = document.createElement('tr');
  tr.innerHTML = '<td>' + (st.log.length + 1) + '</td><td>' + c.name + '</td><td>' + c.Cd.toFixed(2) + '</td><td>' + fmt(c.m) + ' kg</td><td>' + money(c.cost) + '</td><td>' + (o.trial ? 'Time trial' : fmt(s.vt * 3.6) + ' km/h') + '</td><td>' + (o.dist >= 1000 ? fmt(o.whkm) : '\u2013') + '</td><td>' + fmt(o.maxT) + ' \u00b0C</td><td>' + fmt(s.drv.boldness * 100) + '% \u00b7 ' + skillWord(s.drv.skill) + '</td><td>' + (o.trial && o.kind === 'stopped' ? fmt(o.finishT, 1) + ' s' : VERDICT[o.kind]) + '</td><td class="grade g' + o.card.overall + '">' + o.card.overall + '</td>';
  $('#log').prepend(tr); st.log.push(o);
  const prevBest = st.best, newBest = o.trial && o.kind === 'stopped' && (prevBest === null || o.finishT < prevBest);
  if (newBest) st.best = o.finishT;
  showReport(s, { best: st.best, newBest, prevBest, prev: st.log[st.log.length - 2] ?? null, prevN: st.log.length - 1 });
  $('#result .grid')?.insertAdjacentHTML('beforebegin', cardHtml(o.card));
  $('#result .res')?.insertAdjacentHTML('afterbegin', awardBadges(s)); // B11: "New badge!" above the card
}

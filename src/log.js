// The run log: logRun(sim) is the Sim's onFinish. It adds a row, keeps the best trial time, then shows the report.
import { $, fmt } from './dom.js';
import { st } from './state.js';
import { VERDICT, money, skillWord, showReport } from './report.js';

export function logRun(s) {
  const o = s.out, c = s.c;
  if ($('#log td.empty')) $('#log').innerHTML = '';
  const tr = document.createElement('tr');
  tr.innerHTML = '<td>' + (st.log.length + 1) + '</td><td>' + c.name + '</td><td>' + c.Cd.toFixed(2) + '</td><td>' + fmt(c.m) + ' kg</td><td>' + money(c.cost) + '</td><td>' + (o.trial ? 'Time trial' : fmt(s.vt * 3.6) + ' km/h') + '</td><td>' + (o.dist >= 1000 ? fmt(o.whkm) : '\u2013') + '</td><td>' + fmt(o.maxT) + ' \u00b0C</td><td>' + fmt(s.drv.boldness * 100) + '% \u00b7 ' + skillWord(s.drv.skill) + '</td><td>' + (o.trial && o.kind === 'stopped' ? fmt(o.finishT, 1) + ' s' : VERDICT[o.kind]) + '</td>';
  $('#log').prepend(tr); st.log.push(o);
  const prevBest = st.best, newBest = o.trial && o.kind === 'stopped' && (prevBest === null || o.finishT < prevBest);
  if (newBest) st.best = o.finishT;
  showReport(s, { best: st.best, newBest, prevBest, prev: st.log[st.log.length - 2] ?? null, prevN: st.log.length - 1 });
}

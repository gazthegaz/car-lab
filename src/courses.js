// B23 (three courses), pure: no DOM. Every test drive runs the car on all of TRACKS at once (Hill circuit, Speedway, Endurance).
// courseLabel(T), ending(o), slim(o), resultCell(outs, trial, hillDelta), courseTable(outs, c), courseNote(T, o, hill, c, drv), runAll(c, vt, drv).
// outs: one Sim.out per course in TRACKS order (undefined while that course is still driving).
import { TRACKS, COURSE_NOTES, PACE } from './tuning.js';
import { Sim } from './sim.js';
import { VERDICT, labRun } from './report.js';
import { fmt } from './dom.js';

export { TRACKS };

/* 'Speedway · 6 km' or 'Endurance · 36 km, 9 laps' (the distance to the finish line) */
export const courseLabel = T => T.n + ' \u00b7 ' + fmt(T.finish / 1000, T.finish % 1000 ? 1 : 0) + ' km' + (T.lap ? ', ' + Math.round(T.finish / T.lap) + ' laps' : '');

/* how one course went, in a few characters: the trial time ('115.2'), or the ending word ('Out of energy') */
export const ending = o => o.trial && o.kind === 'stopped' && o.finishT !== null ? fmt(o.finishT, 1) : VERDICT[o.kind];

/* a course's result without its speed trace (only the Hill circuit draws one), to keep the run log small */
export const slim = o => { const { trace, ...rest } = o; return rest; };

/* the run log's Result cell: '115.2 · 142.1 · 576.1 s', or '115.2 s · 142.1 s · Out of energy'. Each part is a <span data-t{course id}> so the best of each course can go green.
   Still driving: '…'. All three the same word (a cruise that stopped safely everywhere): the word once. hillDelta: the Hill circuit's change, as HTML. */
export function resultCell(outs, trial, hillDelta = '') {
  const parts = TRACKS.map((T, i) => {
    const o = outs[i];
    if (!o) return { html: '<span>\u2026</span>', word: '\u2026', time: false };
    const time = trial && o.kind === 'stopped' && o.finishT !== null, w = ending(o);
    return { html: '<span data-t' + T.id + '="' + (time ? o.finishT.toFixed(1) : '') + '">' + w + '%s' + (i === 0 ? hillDelta : '') + '</span>', word: w, time };
  });
  if (!parts.some(p => p.time) && parts.every(p => p.word === parts[0].word) && parts[0].word !== '\u2026') return parts[0].html.replace('%s', '');
  // all times: one ' s' at the end; a mix: each time gets its own
  const all = parts.every(p => p.time);
  return parts.map(p => p.html.replace('%s', p.time && !all ? ' s' : '')).join(' \u00b7 ') + (all ? ' s' : '');
}

/* how much stored energy is left at the end, 0 to 1 (a hybrid counts its fuel and its own battery together) */
export const energyLeft = (o, c) => Math.max(0, 1 - o.net / (c.E0 + (c.mot ? c.mot.B0 : 0)));

/* the report's small table under the headline: one row per course */
export function courseTable(outs, c) {
  const row = (T, i) => {
    const o = outs[i], name = '<th scope="row" title="' + T.about + '">' + T.n + '<small class="ctabout">' + T.tests + '</small></th>';
    if (!o) return '<tr>' + name + '<td colspan="6" class="muted">driving\u2026</td></tr>';
    const time = o.trial && o.kind === 'stopped' && o.finishT !== null ? fmt(o.finishT, 1) + ' s' : o.kind === 'stopped' ? fmt(o.t) + ' s' : VERDICT[o.kind];
    return '<tr>' + name + '<td class="' + (o.kind === 'stopped' ? '' : 'bad') + '">' + time + '</td><td>' + fmt(o.avg * 3.6) + '</td><td>' + fmt(o.top * 3.6) + '</td><td>' + fmt(o.whkm) +
      '</td><td class="ctbrake">' + fmt(o.maxT) + '</td><td>' + fmt(energyLeft(o, c) * 100) + ' %</td></tr>';
  };
  return '<table class="ctable"><thead><tr><th>Course</th><th>' + (outs[0]?.trial ? 'Time' : 'Time to stop') + '</th><th>Average km/h</th><th>Top km/h</th><th>Wh per km</th><th class="ctbrake">Brakes \u00b0C</th><th>Energy left</th></tr></thead><tbody>' +
    TRACKS.map(row).join('') + '</tbody></table>';
}

/* what the store is called, for "the battery ran out" */
const storeWord = c => ({ ev: 'battery', h2: 'hydrogen tank' }[c.picks.type] ?? 'fuel tank');
const on = T => (T.lap ? 'On ' : 'On the ') + T.n; // 'On the Speedway', 'On Endurance'
const ended = (T, o) => on(T) + ' the drive ended early: ' + VERDICT[o.kind].toLowerCase() + ' after ' + fmt(o.dist / 1000, 1) + ' km.';

/* At most one report note for a course other than the Hill circuit, only when it says something the Hill circuit doesn't. Or null.
   T: the course, o: its drive (Sim.out), hill: the Hill circuit's drive, c: the car (buildSpec), drv: the driver. */
export function courseNote(T, o, hill, c, drv) {
  if (!o || T.id === 'hill') return null;
  if (o.kind === 'empty' && hill.kind !== 'empty') return on(T) + ' the ' + storeWord(c) + ' ran out after ' + fmt(o.dist / 1000, 1) + ' km of the ' + fmt(T.finish / 1000) + ' km. A bigger ' + storeWord(c) + ' or a more efficient car would go further.';
  if (o.kind !== 'stopped' && o.kind !== hill.kind) return ended(T, o);
  if (o.kind !== 'stopped' || hill.kind !== 'stopped') return null;
  if (T.lap) return o.maxT > hill.maxT + COURSE_NOTES.brakeHotterC ? on(T) + ' the brakes reached ' + fmt(o.maxT) + ' \u00b0C (' + fmt(hill.maxT) + ' \u00b0C on the Hill circuit): ' + Math.round(T.finish / T.lap) + ' laps of hard stops add up.' : null;
  if (!o.trial) return null;
  const vt = Infinity, L = labRun(vt, drv, T), LH = labRun(vt, drv);
  if (L.kind !== 'stopped' || LH.kind !== 'stopped') return null;
  const gap = (L.finishT - o.finishT) / L.finishT, gapH = (LH.finishT - hill.finishT) / LH.finishT, s = L.finishT - o.finishT;
  const vs = s >= 0 ? 'beat the lab sedan by ' + fmt(s, 1) + ' s' : 'was ' + fmt(-s, 1) + ' s behind the lab sedan';
  if (gap - gapH > COURSE_NOTES.gapShift) return on(T) + ' your top speed of ' + fmt(o.top * 3.6) + ' km/h paid off: you ' + vs + '. Long straights reward power and a slippery shape.';
  if (gapH - gap > COURSE_NOTES.gapShift) return on(T) + ' you ' + vs + ', worse than on the Hill circuit. Long straights need more power and less drag (Cd ' + c.Cd.toFixed(2) + ') to go fast.';
  return null;
}

/* drives every unfinished Sim to its end at once (a reset or part change mid-run: the courses still running land in their row). sims: [Sim, …] */
export function finishAll(sims, dt = 0.02) { for (const s of sims) while (!s.done) s.step(dt); }

/* One sim step for the whole race. sims[0] (the Hill circuit) takes one step; every other course steps until it is
   as far through its course as the Hill circuit car is (a share of the course length), so all three finish together.
   Once the Hill circuit is done the others are driven to their end. Each course's own clock (s.t) is still its real race time. */
export function keepPace(sims, dt = 0.02) {
  const lead = sims[0];
  if (!lead.done) lead.step(dt);
  if (lead.done) return finishAll(sims, dt);
  const share = lead.x / lead.track.length;
  for (const s of sims.slice(1)) for (let n = 0; !s.done && s.x / s.track.length < share && n < PACE.maxSteps; n++) s.step(dt);
}

/* every course, driven to the end: [Sim.out, …] in TRACKS order (tests and quick checks; the app steps them in its frame loop) */
export function runAll(c, vt, drv, dt = 0.02) {
  return TRACKS.map(T => { const s = new Sim(c, vt, null, drv, T); while (!s.done) s.step(dt); return s.out; });
}

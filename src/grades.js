// The A to F report card. Pure: no DOM, safe to test in Node. reportCard(c, sys, drv, run) → { g, gpa, overall, persona, ms }.
// Runs two hidden standard tests of the car (a 90 km/h cruise and a time trial) and grades the build from them. Numbers: GRADES and PERSONAS in tuning.js.
import { G, TRACK, GRADES, PERSONAS, SCORE, RIDE_STARS } from './tuning.js';
import { Sim } from './sim.js';

export const LETTERS = ['F', 'D', 'C', 'B', 'A']; // index = score

/* x against cuts [A, B, C, D] → score 4 (A) to 0 (F). lowerIsBetter: the cuts are "at most" (times, costs), else "at least". */
export function letter(x, cuts, lowerIsBetter) {
  if (x === null || x === undefined || Number.isNaN(x)) return SCORE.F;
  const i = cuts.findIndex(k => lowerIsBetter ? x <= k : x >= k);
  return i < 0 ? SCORE.F : SCORE.A - i;
}

/* one full drive of car c, start to stop. vt: target speed (m/s), Infinity for the time trial */
function run(c, vt, drv) {
  const sim = new Sim(c, vt, null, drv);
  while (!sim.done) sim.step(GRADES.dt);
  return sim.out;
}

/* the two hidden standard tests, with the kid's driver */
export const standardTests = (c, drv) => ({ cruise: run(c, GRADES.cruiseKmh / 3.6, drv), trial: run(c, Infinity, drv) });

/* ---------- words ---------- */
const num = (n, d = 0) => n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const money = d => '$' + num(Math.round(d / 100) * 100);
const gs = a => (a / G).toFixed(2) + ' g';
const corner = (i, T = TRACK) => i < 0 ? 'a bend' : (/^Turn /.test(T.corners[i].n) ? '' : 'the ') + T.corners[i].n; // B23: T, the course (the Hill circuit if left out)
const BAD_END = ['rolled', 'spun', 'crash'];
const why = o => ({
  rolled: 'it rolled over in ' + corner(o.corner), spun: 'it spun off in ' + corner(o.corner), crash: 'it hit the wall',
  empty: 'it ran out of energy', stuck: "it couldn't climb the hill", slow: 'it took far too long',
}[o.kind] ?? 'it did not finish');
const and = xs => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1];
/* "Under 110 s gets a B." The next grade up and what it needs, or nothing at A. */
const next = (score, cuts, say) => score >= SCORE.A ? ' Top marks.' : ' ' + say(cuts[SCORE.A - score - 1]) + ' gets a' + (score === SCORE.F ? ' D' : (LETTERS[score + 1] === 'A' ? 'n A' : ' ' + LETTERS[score + 1])) + '.';
const QUIET_WORDS = { ev: 'a quiet motor', h2: 'a quiet motor', hybrid: 'a mostly quiet hybrid', ice: 'a noisy engine' };

/* ---------- the seven grades ---------- */
/* Each: (c, t, ctx) → { score, line } where t = { cruise, trial }, ctx = { failed, ends }. Lines start with the letter added later. */
const RULES = {
  speed(c, { trial }) {
    if (trial.kind !== 'stopped' || trial.finishT === null) return { score: SCORE.F, line: why(trial) + ' on the time trial.' };
    const s = letter(trial.finishT, GRADES.speed, true);
    return { score: s, line: num(trial.finishT, 1) + ' s on the time trial.' + next(s, GRADES.speed, k => 'Under ' + k + ' s') };
  },
  handling(c) {
    const tips = c.aTip < c.aLat, s = letter(Math.min(c.aLat, c.aTip) / G, GRADES.handling, false);
    return { score: s, line: (tips ? 'it would tip over at ' + gs(c.aTip) + ', before the tyres slide.' : gs(c.aLat) + ' of grip in bends.') + next(s, GRADES.handling, k => k.toFixed(2) + ' g') };
  },
  efficiency(c, { cruise }) {
    const k = GRADES.compare, cmp = ' A family EV uses about ' + k.evWhkm + '; a petrol car burns about ' + k.petrolWhkm + ' in fuel.';
    if (cruise.kind !== 'stopped') return { score: SCORE.F, line: why(cruise) + ' on the ' + GRADES.cruiseKmh + ' km/h cruise.' + cmp };
    const s = letter(cruise.whkm, GRADES.efficiency, true), engine = c.picks.type === 'ice';
    return { score: s, line: num(cruise.whkm) + ' Wh per km at ' + GRADES.cruiseKmh + ' km/h.' + cmp + (s === SCORE.F && engine ? ' Most of the fuel leaves the engine as heat.' : '') };
  },
  range(c, { cruise }) {
    if (cruise.kind !== 'stopped') return { score: SCORE.F, line: why(cruise) + ' on the ' + GRADES.cruiseKmh + ' km/h cruise.' };
    const s = letter(cruise.range, GRADES.range, false);
    return { score: s, line: 'about ' + num(cruise.range) + ' km on a full load.' + next(s, GRADES.range, k => k + ' km') };
  },
  safety(c, { cruise, trial }, { ends }) {
    const warn = [];
    if (c.aTip < GRADES.tipRatio * c.aLat) warn.push('it tips easily (at ' + gs(c.aTip) + ')');
    if (c.bdec < GRADES.weakBrakes) warn.push((c.bdec < c.B.dec ? 'weak stops: the tyres can\u2019t hold more (' : 'weak brakes (') + c.bdec.toFixed(1) + ' m/s\u00b2)'); // B22: say when the tyres, not the brakes, are the limit
    if (trial.maxT > GRADES.hotBrakesC) warn.push('the brakes faded (' + num(trial.maxT) + ' \u00b0C)');
    if (cruise.slides + trial.slides > 0) warn.push('it slid wide');
    const bad = ends.find(o => BAD_END.includes(o.kind));
    if (bad) return { score: SCORE.F, line: why(bad) + '.' + (warn.length ? ' Also: ' + and(warn) + '.' : '') };
    const s = letter(warn.length, GRADES.safety, true);
    return { score: s, line: warn.length ? and(warn) + '.' : 'stops hard, stays flat, brakes stay cool.' };
  },
  comfort(c) {
    const type = c.picks.type;
    const quiet = GRADES.quiet[type] ?? 0; // a smooth engine layout (inline 6, V8) is already in the ride stars (c.ride)
    const heavy = c.m >= GRADES.heavyKg, big = c.r >= GRADES.bigWheelM;
    const pts = GRADES.perStar * (c.ride + GRADES.starBase) + quiet + (heavy ? GRADES.heavyBonus : 0) - (big ? GRADES.bigWheelLoss : 0);
    const bits = [c.Su.label + ' (' + c.ride + ' of ' + RIDE_STARS.max + ' stars)', QUIET_WORDS[type] ?? 'its power system'];
    if (heavy) bits.push('a heavy body that floats over bumps');
    if (big) bits.push('thin tyres on big wheels');
    const line = and(bits) + '.';
    return { score: letter(pts, GRADES.comfort, false), line: line[0].toUpperCase() + line.slice(1) };
  },
  cost(c) {
    const s = letter(c.cost, GRADES.cost, true);
    return { score: s, line: money(c.cost) + '. A family car costs about ' + money(GRADES.compare.familyCost) + '.' };
  },
};
export const GRADE_NAMES = { speed: 'Speed', handling: 'Handling', efficiency: 'Efficiency', range: 'Range', safety: 'Safety', comfort: 'Comfort', cost: 'Cost' };

/* Grades the build. tests: { cruise, trial } from standardTests, run: the kid's own drive (Sim.out), or null.
   sys: the quick pick's key, used only if the car has no power picks. */
export function gradeBuild(c, sys, tests, run = null) {
  const ends = [tests.cruise, tests.trial, run].filter(o => o);
  const ctx = { ends, failed: ends.some(o => BAD_END.includes(o.kind)) };
  const car = c.picks ? c : { ...c, picks: { type: { gas: 'ice', hyb: 'hybrid' }[sys] ?? sys } };
  const g = {};
  for (const [k, rule] of Object.entries(RULES)) {
    const { score, line } = rule(car, tests, ctx), L = LETTERS[score];
    g[k] = { score, letter: L, line: GRADE_NAMES[k] + ' ' + L + ': ' + line.charAt(0).toUpperCase() + line.slice(1) };
  }
  const gpa = Object.values(g).reduce((a, x) => a + x.score, 0) / Object.keys(g).length;
  let score = letter(gpa, GRADES.overall, false);
  if (ends.some(o => o.kind !== 'stopped')) score = Math.min(score, GRADES.failCap);
  const p = PERSONAS.find(x => x.when(g, car, ctx));
  return { g, gpa, overall: LETTERS[score], score, persona: { n: p.n, hint: p.hint } };
}

/* The whole card: runs the two hidden tests, then grades. ms: how long that took. */
export function reportCard(c, sys, drv, run = null) {
  const t0 = Date.now(), tests = standardTests(c, drv);
  return { ...gradeBuild(c, sys, tests, run), tests, ms: Date.now() - t0 };
}

// B17 challenges, pure apart from the storage calls. checkChallenge(ch, r) → { pass, stars, score, rules: [{ say, ok, now }], end }.
// r is the badges' { c, cruise, trial, card, run } plus st (the car's settings) and lab (the lab sedan's price; added here if missing).
// The saved record: carlab.challenges.v1 = { active: id | null, done: { [id]: { stars, best, at, car } } }. Data: CHALLENGES in tuning.js.
import { CHALLENGES } from './tuning.js';
import { buildSpec } from './sim.js';
import { stateFor } from './builds.js';
import { loadJSON, saveJSON } from './store.js';

export const CH_KEY = 'carlab.challenges.v1';
export const byId = id => CHALLENGES.find(ch => ch.id === id) ?? null;

/* the lab sedan's price, $ (worked out once) */
let lab = null;
export const labCost = () => lab ??= buildSpec(stateFor({})).cost;

/* a rule's words: plain, or made from { lab } */
export const sayOf = (rule, x = { lab: labCost() }) => typeof rule.say === 'function' ? rule.say(x) : rule.say;

/* how many of the three cuts the score meets: 0 to 3. A score exactly on a cut earns that star. */
export function starsFor(ch, score) {
  if (score === null || score === undefined || !Number.isFinite(score)) return 0;
  return ch.stars.filter(k => ch.lower ? score <= k : score >= k).length;
}

/* the tests a challenge checks, as drive endings */
const ends = (ch, r) => ch.test === 'both' ? [r.cruise, r.trial] : [r[ch.test]];

/* grade one run: pass needs the test(s) to end with a safe stop, every rule ok, and the score to meet the first cut.
   end: the first test that didn't stop safely ({ kind, corner }), or null */
export function checkChallenge(ch, r0) {
  const r = r0.lab === undefined ? { ...r0, lab: labCost() } : r0;
  const safe = o => { try { return !!o.ok(r); } catch { return false; } };
  const rules = ch.keep.map(k => ({ say: sayOf(k, r), ok: safe(k), now: k.now ? (() => { try { return k.now(r); } catch { return ''; } })() : '' }));
  let score = null;
  try { score = ch.score(r); } catch { score = null; }
  const bad = ends(ch, r).find(o => !o || o.kind !== 'stopped') ?? null;
  const stars = bad ? 0 : starsFor(ch, score);
  return { pass: !bad && rules.every(x => x.ok) && stars >= 1, stars, score: bad ? null : score, rules, end: bad && { kind: bad.kind, corner: bad.corner } };
}

/* better(ch, a, b): is score a better than score b? (null is never better) */
export const better = (ch, a, b) => a !== null && (b === null || b === undefined || (ch.lower ? a < b : a > b));

/* a pass recorded: stars and the best score only go up. Returns the new record for that challenge. */
export function record(ch, was, res, at, car) {
  if (!res.pass) return was ?? null;
  const w = was ?? { stars: 0, best: null, at, car };
  const out = { ...w, stars: Math.max(w.stars, res.stars) };
  if (better(ch, res.score, w.best)) Object.assign(out, { best: res.score, at, car });
  return out;
}

/* the saved record, made safe: always { active, done } */
export function normChallenges(v) {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const done = {};
  if (o.done && typeof o.done === 'object') for (const ch of CHALLENGES) {
    const d = o.done[ch.id];
    if (d && typeof d === 'object' && Number.isFinite(d.stars)) done[ch.id] = { stars: Math.max(0, Math.min(3, Math.round(d.stars))), best: Number.isFinite(d.best) ? d.best : null, at: String(d.at ?? ''), car: String(d.car ?? '') };
  }
  return { active: byId(o.active) ? o.active : null, done };
}
export const loadChallenges = () => normChallenges(loadJSON(CH_KEY, null));
export const saveChallenges = v => saveJSON(CH_KEY, v);

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stateFor } from '../src/builds.js';
import { buildSpec } from '../src/sim.js';
import { reportCard } from '../src/grades.js';
import { checkChallenge, starsFor, record, normChallenges, loadChallenges } from '../src/challenges.js';
import { CHALLENGES, POWER_PRESETS } from '../src/tuning.js';

/* B17: each recipe is applied on top of the challenge's starting car. One that passes with at least 1 star (see the comments in tuning.js). */
const DIESEL4 = { sys: 'gas', power: { ...POWER_PRESETS.diesel4.power, preset: 'diesel4', presetName: POWER_PRESETS.diesel4.n } };
const RECIPES = {
  quickCheap: { tire: 'grip' },
  longCharge: { preset: 'tear', frame: 'alu', panels: 'alu', tire: 'hard' },
  thrifty: { ...DIESEL4, preset: 'tear' },
  truck: { tire: 'grip', susp: 'race', chassis: { track: 'wide' } },
  coolBrakes: { brake: 'big', wheel: 'l' },
  brick: { frame: 'alu', panels: 'alu', tire: 'hard' },
  sprint: { preset: 'tear', size: 50, frame: 'alu', panels: 'alu', tire: 'slick', susp: 'race' },
  hydrogen: { preset: 'tear', frame: 'alu', panels: 'alu', tire: 'hard', size: 100 },
  petrolPass: { ...DIESEL4, preset: 'tear', tire: 'grip', susp: 'soft' },
};

const on = (a, b = {}) => ({ ...a, ...b, chassis: { ...a.chassis, ...b.chassis } });
/* the challenge record for one car: its spec, the card's two hidden tests and its settings (snapped as in the app) */
function run(partial) {
  const s = stateFor(partial), c = buildSpec(s);
  const card = reportCard(c, s.sys, { boldness: s.bold / 100, skill: s.skill / 100 });
  return { c, cruise: card.tests.cruise, trial: card.tests.trial, card, run: null, st: s };
}

for (const ch of CHALLENGES) {
  test('challenges: ' + ch.n + ', the starting car fails', () => {
    assert.equal(checkChallenge(ch, run(ch.start)).pass, false);
  });
  test('challenges: ' + ch.n + ', the recipe passes', () => {
    const res = checkChallenge(ch, run(on(ch.start, RECIPES[ch.id])));
    assert.ok(res.pass && res.stars >= 1, JSON.stringify({ score: res.score, stars: res.stars, rules: res.rules }));
  });
}

test('challenges: a broken rule fails even when the score passes (Tame the truck on slicks, race, wide, at boldness 85 %: 116.4 s)', () => {
  const ch = CHALLENGES.find(x => x.id === 'truck');
  const res = checkChallenge(ch, run(on(ch.start, { ...RECIPES.truck, tire: 'slick', bold: 85 })));
  assert.equal(res.pass, false);
  assert.ok(res.stars >= 1, 'the time itself is good enough');
  assert.equal(res.rules.find(r => /boldness/i.test(r.say)).ok, false);
});

test('challenges: a score exactly on a cut earns that star, lower or higher is better', () => {
  const low = { stars: [118, 115, 112], lower: true }, high = { stars: [300, 340, 380], lower: false };
  assert.equal(starsFor(low, 115), 2); assert.equal(starsFor(low, 115.01), 1); assert.equal(starsFor(low, 120), 0); assert.equal(starsFor(low, 100), 3);
  assert.equal(starsFor(high, 340), 2); assert.equal(starsFor(high, 339), 1); assert.equal(starsFor(high, 299), 0); assert.equal(starsFor(high, null), 0);
});

test('challenges: stars and the best score only go up', () => {
  const ch = { lower: true };
  const a = record(ch, null, { pass: true, stars: 2, score: 114.6 }, 'd1', 'car1');
  const b = record(ch, a, { pass: true, stars: 1, score: 116.1 }, 'd2', 'car2');
  assert.deepEqual(b, a);
  assert.equal(record(ch, a, { pass: false, stars: 3, score: 100 }, 'd3', 'x'), a);
  const c = record(ch, a, { pass: true, stars: 3, score: 111 }, 'd4', 'car4');
  assert.equal(c.stars, 3); assert.equal(c.best, 111);
});

test('challenges: every entry has its fields, three cuts in order and a unique id', () => {
  for (const ch of CHALLENGES) {
    for (const k of ['id', 'n', 'icon', 'goal', 'hint', 'unit']) assert.equal(typeof ch[k], 'string', ch.id + ' ' + k);
    assert.ok(ch.start && typeof ch.start === 'object', ch.id);
    assert.ok(['trial', 'cruise', 'both'].includes(ch.test), ch.id);
    assert.ok(Array.isArray(ch.keep) && ch.keep.every(k => typeof k.ok === 'function' && ['string', 'function'].includes(typeof k.say)), ch.id);
    assert.equal(typeof ch.score, 'function', ch.id);
    assert.equal(ch.stars.length, 3, ch.id);
    const [a, b, c] = ch.stars;
    assert.ok(ch.lower ? a > b && b > c : a < b && b < c, ch.id + ' cuts in order');
    assert.ok(RECIPES[ch.id], ch.id + ' has a recipe');
  }
  assert.equal(new Set(CHALLENGES.map(c => c.id)).size, CHALLENGES.length);
});

test('challenges: no localStorage (Node, private mode) means nothing saved, and no error; a broken record is made safe', () => {
  assert.deepEqual(loadChallenges(), { active: null, done: {} });
  assert.deepEqual(normChallenges({ active: 'nope', done: { truck: { stars: 9, best: 'x' }, other: { stars: 1 } } }), { active: null, done: { truck: { stars: 3, best: null, at: '', car: '' } } });
});

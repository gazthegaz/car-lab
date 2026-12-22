import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSpec, DEFAULTS } from './helpers.js';
import { reportCard, letter } from '../src/grades.js';
import { GRADES } from '../src/tuning.js';

const card = (opts = {}) => {
  const o = { ...DEFAULTS, ...opts };
  return reportCard(makeSpec(o), o.sys, { boldness: o.boldness, skill: o.skill });
};

test('report card: the default car is a B Family car, with Speed C and Efficiency B', () => {
  const r = card();
  assert.equal(r.overall, 'B');
  assert.equal(r.g.speed.letter, 'C');
  assert.equal(r.g.efficiency.letter, 'B');
  assert.equal(r.persona.n, 'Family car');
  assert.match(r.g.speed.line, /115\.\d s/);
});

test('report card: every grade line shows its number', () => {
  const r = card(), t = r.tests;
  const want = { speed: t.trial.finishT.toFixed(1), handling: '0.8', efficiency: String(Math.round(t.cruise.whkm)), range: String(Math.round(t.cruise.range)), comfort: '3 of 5 stars', cost: '$30,4' };
  for (const [k, s] of Object.entries(want)) assert.ok(r.g[k].line.includes(s), r.g[k].line);
  assert.match(r.g.safety.line, /^Safety A: /);
});

test('report card: a slippery teardrop with grippy tyres and comfy springs gets an A', () => {
  assert.equal(card({ body: 'tear', frame: 'hss', panels: 'hss', tire: 'grip', susp: 'soft' }).overall, 'A');
});

test('report card: a reckless driver spins it, so Safety is F and the overall is at most D', () => {
  const r = card({ boldness: 1.2 });
  assert.equal(r.g.safety.letter, 'F');
  assert.ok(r.score <= GRADES.failCap);
  assert.equal(r.persona.n, 'Crash-test dummy');
});

test('report card: a heavy gasoline truck is a Tank', () => {
  assert.equal(card({ body: 'truck', sys: 'gas', susp: 'soft', tire: 'hard' }).persona.n, 'Tank');
});

test('report card: a failed run of the kid\'s own caps the overall at D', () => {
  const o = { ...DEFAULTS }, c = makeSpec(o);
  const r = reportCard(c, o.sys, { boldness: o.boldness, skill: o.skill }, { kind: 'empty' });
  assert.equal(r.overall, 'D');
});

test('letter: 110 s is a B, 110.1 s is a C; at least-cuts work too', () => {
  assert.equal(letter(110, GRADES.speed, true), 3);
  assert.equal(letter(110.1, GRADES.speed, true), 2);
  assert.equal(letter(1.15, GRADES.handling, false), 4);
  assert.equal(letter(0.59, GRADES.handling, false), 0);
});

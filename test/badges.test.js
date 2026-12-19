import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSpec, DEFAULTS } from './helpers.js';
import { reportCard } from '../src/grades.js';
import { checkBadges, newBadges, loadBadges } from '../src/badges.js';
import { BADGES } from '../src/tuning.js';

/* the badge record for one build: its spec, the card's two hidden tests and the card */
const record = (opts = {}) => {
  const o = { ...DEFAULTS, ...opts }, c = makeSpec(o);
  const card = reportCard(c, o.sys, { boldness: o.boldness, skill: o.skill });
  return { c, cruise: card.tests.cruise, trial: card.tests.trial, card, run: null };
};

test('badges: the default car earns none', () => {
  assert.deepEqual(checkBadges(record()), []);
});

test('badges: Mountain goat (teardrop, EV 50 %, all carbon, grippy, race) climbs the hill on 400 to 470 Wh', () => {
  const r = record({ body: 'tear', size: 50, frame: 'carbon', panels: 'carbon', tire: 'grip', susp: 'race' });
  assert.ok(checkBadges(r).includes('goat'));
  assert.ok(r.trial.climbWh > 400 && r.trial.climbWh <= 470, String(r.trial.climbWh));
});

test('badges: Roly-poly, a truck on slick tyres with a bold driver rolls over', () => {
  assert.ok(checkBadges(record({ body: 'truck', tire: 'slick', boldness: 1.0 })).includes('roly'));
});

// B13b: the wedge got a cabin (heavier, and its nose snaps up over a front engine), so this recipe moved to the sedan with a small turbo
test('badges: Cheap and fast (sedan, 2.0 L small turbo, grippy, sport springs, small wheels)', () => {
  const power = { type: 'ice', fuel: 'gasoline', L: 2.0, layout: 'i4', asp: 'turboS', tune: 'road', gearbox: 'manual5' };
  assert.ok(checkBadges(record({ body: 'sedan', sys: 'gas', power, tire: 'grip', susp: 'sport', wheel: 's' })).includes('cheapFast'));
});

// B20: real-market prices made sport engines cheaper, so the big V8 truck no longer reaches $150,000; a twin-turbo V12, like a Rolls-Royce SUV, does
test('badges: Luxury liner, a truck with a twin-turbo V12 hybrid and comfort springs, costs $150,000 or more and rides like a sofa', () => {
  const power = { type: 'hybrid', fuel: 'gasoline', L: 6.5, layout: 'v12', asp: 'twin', tune: 'sport', gearbox: 'auto8', motorKW: 100, battKWh: 5 };
  assert.ok(checkBadges(record({ body: 'truck', sys: 'hyb', susp: 'soft', power })).includes('luxury'));
});

test('badges: newBadges returns only the ids not saved yet', () => {
  assert.deepEqual(newBadges(['quick', 'eco', 'roly'], { eco: { at: '2026-12-19', car: 'x' } }), ['quick', 'roly']);
  assert.deepEqual(newBadges(['quick'], {}), ['quick']);
});

test('badges: no localStorage (Node, private mode) means no badges, and no error', () => {
  assert.deepEqual(loadBadges(), {});
});

test('badges: every badge has an id, name, icon, hint and a when(), and the ids are unique', () => {
  for (const b of BADGES) {
    for (const k of ['id', 'n', 'icon', 'hint']) assert.equal(typeof b[k], 'string', b.id + ' ' + k);
    assert.equal(typeof b.when, 'function', b.id);
  }
  assert.equal(new Set(BADGES.map(b => b.id)).size, BADGES.length);
});

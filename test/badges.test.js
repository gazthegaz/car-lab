import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSpec, DEFAULTS } from './helpers.js';
import { buildSpec } from '../src/sim.js';
import { analyze, presetPx } from '../src/body.js';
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

test('badges: Cheap and fast (wedge, gasoline, grippy, race, small wheels)', () => {
  assert.ok(checkBadges(record({ body: 'wedge', sys: 'gas', tire: 'grip', susp: 'race', wheel: 's' })).includes('cheapFast'));
});

test('badges: Luxury liner, a truck with a big V8 hybrid and comfort springs, costs $150,000 or more and rides like a sofa', () => {
  const o = { ...DEFAULTS, body: 'truck', sys: 'hyb', susp: 'soft' };
  const power = { type: 'hybrid', fuel: 'gasoline', L: 6.5, layout: 'v8', asp: 'na', tune: 'sport', gearbox: 'auto8', motorKW: 100, battKWh: 5 };
  const c = buildSpec({ info: analyze(presetPx(o.body)), sys: o.sys, size: o.size, wheel: o.wheel, wheelC: null, tire: o.tire, brake: o.brake, susp: o.susp, frame: o.frame, panels: o.panels, power, suspC: null });
  const card = reportCard(c, o.sys, { boldness: o.boldness, skill: o.skill });
  assert.ok(checkBadges({ c, cruise: card.tests.cruise, trial: card.tests.trial, card, run: null }).includes('luxury'));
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

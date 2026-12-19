import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { drive, makeSpec, DEFAULTS } from './helpers.js';
import { notes, NOTE_RULES, STATS } from '../src/report.js';

const here = new URL('.', import.meta.url);

test('buildSpec gives the same numbers as before the split (test/fixtures/spec-before-split.json)', () => {
  const fixture = JSON.parse(readFileSync(new URL('fixtures/spec-before-split.json', here)));
  for (const { name, opts, spec } of fixture) {
    const c = makeSpec(opts);
    for (const [k, v] of Object.entries(spec)) assert.equal(isFinite(c[k]) ? c[k] : 'Infinity', v, name + ': ' + k);
  }
});

test('no spec piece touches the DOM', () => {
  const dir = new URL('../src/spec/', here);
  for (const f of readdirSync(dir)) {
    const s = readFileSync(new URL(f, dir), 'utf8');
    assert.ok(!/dom\.js|document\.|window\./.test(s), f);
    assert.match(s, /^\/\/ Spec piece: apply\(state, spec\)/, f + ' states its contract on line 1');
  }
});

test('every report note rule gives a string or null; the default car gets the Cd note first', () => {
  const { out, spec } = drive();
  const drv = { boldness: DEFAULTS.boldness, skill: DEFAULTS.skill };
  for (const rule of NOTE_RULES) { const n = rule(out, spec, drv); assert.ok(n === null || typeof n === 'string'); }
  assert.match(notes(out, spec, drv)[0], /^Average shape for the air \(Cd 0\.47\)/);
  for (const m of STATS) { const x = m(out, spec, { best: null }); assert.ok(x === null || ('label' in x && 'value' in x && 'unit' in x)); }
});

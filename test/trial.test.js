import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive } from './helpers.js';
import { TRACK, STOP_X } from '../src/tuning.js';

test('time trial: the default car finishes, gets a time and stops before the wall', () => {
  const { out, maxX } = drive({ trial: true });
  assert.equal(out.kind, 'stopped');
  assert.ok(out.finishT > 0, 'has a finish time');
  assert.ok(out.finishT < out.t, 'the clock stops at the finish line, before the car stops');
  assert.ok(maxX < STOP_X);
});

test('time trial is faster than cruising at 90 km/h, and costs more energy per km', () => {
  const trial = drive({ trial: true }).out, cruise = drive({ vc: 90 }).out;
  assert.ok(trial.finishT < cruise.finishT, `${trial.finishT} s vs ${cruise.finishT} s`);
  assert.ok(trial.whkm > cruise.whkm);
});

test('flat out: the car goes faster than the cruise slider allows', () => {
  assert.ok(drive({ trial: true }).out.top * 3.6 > 140);
});

test('the finish time is where the car crosses the line, not a whole step later', () => {
  let tCross = null;
  const { out } = drive({ trial: true }, { onStep(s) { if (tCross === null && s.x >= TRACK.finish) tCross = s.t; } });
  assert.ok(out.finishT <= tCross && out.finishT > tCross - 0.021);
});

test('a slippery shape beats a brick in the time trial', () => {
  assert.ok(drive({ trial: true, body: 'tear' }).out.finishT < drive({ trial: true, body: 'brick' }).out.finishT);
});

test('grippy tyres and race suspension beat hard tyres and comfort', () => {
  const fast = drive({ trial: true, tire: 'grip', susp: 'race' }).out, slow = drive({ trial: true, tire: 'hard', susp: 'soft' }).out;
  assert.ok(fast.finishT < slow.finishT);
});

test('a bolder pro sets a faster time; a bold learner does not finish', () => {
  const careful = drive({ trial: true, boldness: 0.85, skill: 1 }).out, bold = drive({ trial: true, boldness: 1.1, skill: 1 }).out;
  assert.ok(bold.finishT < careful.finishT);
  const wild = drive({ trial: true, boldness: 1.1, skill: 0.3 }).out;
  assert.notEqual(wild.kind, 'stopped');
  assert.equal(wild.finishT, null, 'did not finish');
});

test('cruise mode is not a time trial', () => {
  assert.equal(drive({}).out.trial, false);
});

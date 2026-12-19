// B05 aero: wings, add-ons, downforce and DRS. One car, one drive each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSpec, cornerSpeed, Sim, cornerAt } from '../src/sim.js';
import { analyze, presetPx } from '../src/body.js';
import { TRACK } from '../src/tuning.js';
import { notes } from '../src/report.js';
import { GROUPS, downforceLine } from '../src/groups/aero.js';
import { drive, makeSpec, relErr, DEFAULTS, DT } from './helpers.js';

/* the default sedan with aero parts */
const aeroSpec = (wing, aero = []) => buildSpec({ info: analyze(presetPx('sedan')), sys: 'ev', size: 80, wheel: 'm', tire: 'std', brake: 'disc', susp: 'sport', frame: 'steel', panels: 'steel', power: null, wing, aero });
const kink = TRACK.corners.findIndex(k => k.n === 'Downhill kink');

test('no aero parts: the same car as before', () => {
  const a = aeroSpec('none'), b = makeSpec();
  for (const k of ['Cd', 'm', 'hcg', 'aLat', 'aTip', 'cost', 't100']) assert.equal(a[k], b[k], k);
  assert.equal(a.ClA, 0); assert.equal(a.act, null);
});

test('downforce lets the driver aim faster on a 220 m bend, and changes nothing with ClA 0', () => {
  const c = makeSpec();
  assert.equal(cornerSpeed({ ...c, ClA: 0 }, 220), cornerSpeed(c, 220));
  assert.ok(cornerSpeed({ ...c, ClA: 1 }, 220) > cornerSpeed({ ...c, ClA: 0 }, 220));
});

test('big wing: more Cd, more Wh at 90 km/h, faster through the Downhill kink', () => {
  const none = aeroSpec('none'), big = aeroSpec('bigwing');
  assert.ok(big.Cd > none.Cd);
  assert.ok(drive({}, { spec: big }).out.net > drive({}, { spec: none }).out.net);
  const t0 = drive({ trial: true }, { spec: none }).out, t1 = drive({ trial: true }, { spec: big }).out;
  assert.ok(t1.cornerV[kink] > t0.cornerV[kink]);
  assert.ok(t1.dfMax > 0);
});

test('tray + wheel covers: lower Cd and fewer Wh than no aero', () => {
  const none = aeroSpec('none'), tc = aeroSpec('none', ['tray', 'covers']);
  assert.ok(tc.Cd < none.Cd);
  assert.ok(drive({}, { spec: tc }).out.net < drive({}, { spec: none }).out.net);
});

test('the active wing drags less on a straight than in a bend (DRS)', () => {
  const c = aeroSpec('active'), v = 30;
  const dragAt = x => { const s = new Sim(c, v, null); s.x = x; s.v = v; s.mode = 'drive'; s.step(DT); return { drag: s.drag, drs: s.drs }; };
  const bend = TRACK.corners[kink].at + 10, straight = TRACK.corners[0].at - 300;
  assert.equal(cornerAt(straight), -1);
  const a = dragAt(straight), b = dragAt(bend);
  assert.ok(a.drs && !b.drs);
  assert.ok(a.drag < b.drag);
});

test('energy books balance for the big-wing and active-wing builds', () => {
  for (const wing of ['bigwing', 'active']) {
    const { out, sim, W } = drive({ trial: true }, { spec: aeroSpec(wing, ['splitter', 'tray', 'diffuser']) });
    assert.ok(relErr(out.net, out.drag + out.roll + out.scrub + out.heat + out.loss) < 1e-9, wing + ': bars');
    // work at the wheels = sinks + motion left at the finish (the trial ends at rest, at the start's height)
    const sinks = out.drag + out.roll + out.scrub + out.heat + sim.regenMech;
    assert.ok(relErr(W, sinks) < 0.005, `${wing}: wheels ${W} vs sinks ${sinks}`);
  }
});

test('the report talks about downforce, the drag bill and DRS', () => {
  const { out, spec } = drive({ trial: true }, { spec: aeroSpec('active') });
  const n = notes(out, spec, { boldness: DEFAULTS.boldness, skill: DEFAULTS.skill }).join(' ');
  assert.match(n, /Downforce: in the Downhill kink/);
  assert.match(n, /Wh of extra air drag/);
  assert.match(n, /DRS: the active wing lay flat for/);
  assert.ok(out.drsT > 0);
  assert.equal(GROUPS.length, 2);
  assert.match(downforceLine(aeroSpec('bigwing')), /^Downforce at 150 km\/h: 1,04\d N \(like 10\d kg\)$/);
});

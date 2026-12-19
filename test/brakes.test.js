// B06 (brakes): big vented and carbon-ceramic brakes, cooling ducts, brakes that need big rims.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drive, DEFAULTS, DT, relErr } from './helpers.js';
import { Sim, buildSpec } from '../src/sim.js';
import { analyze, presetPx } from '../src/body.js';
import { notes } from '../src/report.js';
import { GROUPS, fitBrakes } from '../src/groups/brakes.js';

// makeSpec doesn't pass brakeX, so build the state here
const spec = (o = {}) => buildSpec({ ...DEFAULTS, info: analyze(presetPx('sedan')), power: null, wheelC: null, suspC: null, ...o });
const trial = o => { const c = spec(o); return drive({ ...o, trial: true }, { spec: c }); };
const gas = { sys: 'gas' };

test('gasoline sedan time trial: drums cook above 500 °C, discs stay below 350 °C', () => {
  assert.ok(trial({ ...gas, brake: 'drum' }).out.maxT > 500);
  assert.ok(trial(gas).out.maxT < 350);
});

test('carbon-ceramics do not fade at 600 °C; discs do', () => {
  const fadeAt = (o, T) => { const s = new Sim(spec(o), 25, null, { boldness: 0.85, skill: 0.8 }); s.T = T; s.step(DT); return s.fade; };
  assert.equal(fadeAt({ brake: 'ceramic', wheel: 'l' }, 600), 1);
  assert.ok(fadeAt({}, 600) < 1);
});

test('cooling ducts lower the peak temperature and raise Cd', () => {
  const off = trial(gas), on = trial({ ...gas, brakeX: ['ducts'] });
  assert.ok(on.out.maxT < off.out.maxT);
  assert.ok(on.spec.Cd > off.spec.Cd);
});

test('big vented discs: tyre-limited on Standard tyres (about the same stop as Disc, and a note says so), stronger on Semi-slicks', () => {
  const disc = spec({ wheel: 'l' }), big = spec({ wheel: 'l', brake: 'big' }), semi = spec({ wheel: 'l', brake: 'big', tire: 'semi' });
  // B22 (tyre load): the tyres set the stop, and the heavier discs load them a touch more, so a hair less than Disc
  assert.ok(big.bdec < big.B.dec && big.bdec <= disc.bdec && disc.bdec - big.bdec < 0.05, big.bdec + ' vs ' + disc.bdec);
  assert.ok(semi.bdec > big.bdec);
  assert.ok(notes(drive({ wheel: 'l' }, { spec: big }).out, big, {}).some(n => /tyres can only stop/.test(n)));
});

test('carbon-ceramic on a 17-inch rim is refused; shrinking the wheels snaps it to Disc', () => {
  const g = GROUPS.find(x => x.key === 'brake');
  assert.equal(g.off(g.table.ceramic, { wheel: 'm', wheelC: null }), 'Needs 19-inch wheels or bigger');
  assert.equal(g.off(g.table.ceramic, { wheel: 'l', wheelC: null }), null);
  assert.equal(spec({ brake: 'ceramic' }).brakeKey, 'disc');
  const st = { wheel: 'm', wheelC: null, brake: 'ceramic' };
  assert.ok(fitBrakes(st));
  assert.equal(st.brake, 'disc');
});

test('energy books balance with heavy spinning brakes and ducts', () => {
  const o = { wheel: 'l', brake: 'big', brakeX: ['ducts'] }, c = spec(o), { out, sim, W: work } = drive(o, { spec: c });
  assert.ok(c.mi > c.m);
  assert.ok(relErr(out.net, out.drag + out.roll + out.scrub + out.heat + out.loss) < 1e-9);
  assert.ok(relErr(work, out.drag + out.roll + out.scrub + out.heat + sim.regenMech) < 0.005);
});

test('shrinking the wheels swaps brakes that no longer fit back to Disc', async () => {
  const { GROUPS } = await import('../src/groups/wheels.js');
  const st = { wheel: 'l', wheelC: null, brake: 'ceramic' };
  GROUPS.find(g => g.n === 'Wheels').pick(st, 'm');
  assert.equal(st.brake, 'disc');
});

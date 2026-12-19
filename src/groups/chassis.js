// Chassis page option groups: export GROUPS, an array of groups (the shape is in src/pages.js); src/groups/index.js collects every page. Pure: no DOM.
// B13a (chassis): wheelbase, track and engine or motor position (B18 moved them here from the Body page). Also SPEC_ROWS: lines for the spec sheet.
// B21: which wheels push (front, rear or all-wheel drive).
import { CHASSIS, MOUNT, DRIVE, MOTOR, GRIP } from '../tuning.js';
import { layoutWith, mountFits, mountKey, wantedMount, driveKey } from '../spec/chassis.js';
import { powerPicks } from '../spec/power.js';

const keyOf = (table, entry) => Object.keys(table).find(k => table[k] === entry);
/* st with one chassis pick changed (a copy: st itself is never touched) */
const withPick = (st, f, k) => ({ ...st, chassis: { ...(st.chassis || {}), [f]: k } });
const tooShort = 'Too short for this engine';
/* sets one chassis pick on st itself (a fresh chassis object, so a copy of st that shares the old one is never touched) */
const setPick = (st, f, k) => { st.chassis = { ...(st.chassis || {}), [f]: k }; };

/* "Weight 47 % front · 53 % rear, balanced", for the spec sheet */
export const balanceText = c => 'Weight ' + Math.round(c.wf * 100) + ' % front \u00b7 ' + (100 - Math.round(c.wf * 100)) + ' % rear, ' + c.balance;
/* one line on what the balance does */
export const balanceHint = c => c.balance === 'nose-heavy' ? 'Pushes wide in corners.' : c.balance === 'tail-heavy' ? 'The tail can swing out.' : 'Both ends grip evenly.';

export const GROUPS = [
  { page: 'chassis', n: 'Wheelbase', key: 'chassis.wb', table: CHASSIS.wb, look: 'seg',
    off: (e, st) => { const s = withPick(st, 'wb', keyOf(CHASSIS.wb, e)); return layoutWith(s, wantedMount(s)).fits ? null : tooShort; } },
  { page: 'chassis', n: 'Track width', key: 'chassis.track', table: CHASSIS.track, look: 'seg', delta: ['m', 'cost', 'aLat'] },
  { page: 'chassis', n: 'Engine or motor position', key: 'chassis.mount', table: MOUNT, delta: ['m', 'cost', 't100', 'aLat'],
    value: st => mountKey(st), // st.chassis.mount null means the power system's own position: this is the one in use
    only: (e, st) => mountFits(keyOf(MOUNT, e), powerPicks(st)),
    off: (e, st) => layoutWith(st, keyOf(MOUNT, e)).fits ? null : tooShort,
    out: c => balanceText(c) + '. ' + balanceHint(c) },
  // B21: front, rear or all-wheel drive. Front and rear move the engine or motor to the position that drives those wheels;
  // all-wheel drive keeps the position and adds a shaft and a front diff (hydrogen: a second motor). Electric: Twin motors on the Power page.
  { page: 'chassis', n: 'Which wheels push', key: 'chassis.drive', table: DRIVE.pick, delta: ['m', 'cost', 't100', 'aLat'],
    value: st => driveKey(st),
    off: (e, st) => {
      const k = keyOf(DRIVE.pick, e), p = powerPicks(st), twin = p.type === 'ev' && MOTOR[p.motor].drive > GRIP.driveShare;
      if (twin) return k === 'all' ? null : 'Twin motors drive all four wheels. Pick another motor on the Power page.';
      if (k === 'all') return p.type === 'ev' ? 'Pick Twin motors on the Power page' : null;
      const m = twoWheelMount(st, k);
      return !m ? 'Front-wheel drive needs the engine in front' : layoutWith(st, m).fits ? null : tooShort;
    },
    pick: (st, k) => {
      if (k === 'all') { if (powerPicks(st).type !== 'ev') setPick(st, 'drive', 'all'); return; }
      const m = twoWheelMount(st, k); if (!m) return;
      setPick(st, 'drive', null);
      if (m !== mountKey(st)) setPick(st, 'mount', m);
    },
    // always a line (groupHtml prints whatever note returns): which wheels push, and with AWD, how
    note: (c, st) => { const d = driveKey(st), type = powerPicks(st).type;
      return d === 'all' && type !== 'ev' ? 'All-wheel drive (4WD) sends some push to every wheel, whichever position the ' + (type === 'h2' ? 'motor is in: a second small motor drives the other axle.' : 'engine is in: an extra shaft and a small gearbox at the other axle carry it.')
      : d === 'all' ? 'Twin motors: all four wheels push.' : 'Only the ' + (d === 'front' ? 'front' : 'back') + ' wheels push.'; } },
];

/* B21: the engine or motor position that drives these wheels ('front' or 'rear'): the one in use if it already does,
   else its neighbour (a front engine turns sideways for front drive); null if none can (a mid or rear engine can't drive the front) */
function twoWheelMount(st, k) {
  const now = mountKey(st), p = powerPicks(st);
  if (MOUNT[now].drive === k) return now;
  const swap = p.type === 'ev' || p.type === 'h2' ? { front: 'motorF', rear: 'motorR' }[k] : MOUNT[now].eng.axle === 'front' ? { front: 'frontF', rear: 'frontR' }[k] : null;
  return swap && mountFits(swap, p) ? swap : null;
}

/* Spec sheet rows: { label, value(c) } */
export const SPEC_ROWS = [
  { label: 'Weight balance', value: c => balanceText(c) },
];

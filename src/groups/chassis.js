// Chassis page option groups: export GROUPS, an array of groups (the shape is in src/pages.js); src/groups/index.js collects every page. Pure: no DOM.
// B13a (chassis): wheelbase, track and engine or motor position (B18 moved them here from the Body page). Also SPEC_ROWS: lines for the spec sheet.
import { CHASSIS, MOUNT } from '../tuning.js';
import { layoutWith, mountFits, mountKey, wantedMount } from '../spec/chassis.js';
import { powerPicks } from '../spec/power.js';

const keyOf = (table, entry) => Object.keys(table).find(k => table[k] === entry);
/* st with one chassis pick changed (a copy: st itself is never touched) */
const withPick = (st, f, k) => ({ ...st, chassis: { ...(st.chassis || {}), [f]: k } });
const tooShort = 'Too short for this engine';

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
];

/* Spec sheet rows: { label, value(c) } */
export const SPEC_ROWS = [
  { label: 'Weight balance', value: c => balanceText(c) },
];

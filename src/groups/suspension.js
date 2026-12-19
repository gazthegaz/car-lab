// Option groups for the Suspension page: exports GROUPS in the shape of docs/briefs/B02a-parts-pages.md (src/pages.js renders them). Pure: no DOM.
import { SUSP, SUSP_TYPE, SPRINGS, DAMPERS, RIDE_HEIGHT, AIR_FIRM, ANTIROLL } from '../tuning.js';
import { bundle } from '../spec/suspension.js';

/* which kind of suspension is picked (no Customise picks yet = the quick pick's springs and dampers) */
const type = st => st.suspC?.type ?? 'parts';
const isParts = st => type(st) === 'parts', isCoil = st => type(st) === 'coil', isAir = st => type(st) === 'air';

/* a quick pick throws away the Customise picks */
export const pickSuspQuick = (st, k) => { st.susp = k; st.suspC = null; };

/* any Customise pick first copies the quick pick's parts, then changes one of them */
const NUMBER = new Set(['stiff', 'drop']);
export const pickSuspPart = (st, k, key) => {
  if (!st.suspC) st.suspC = bundle(st.susp);
  const field = key.split('.')[1];
  st.suspC[field] = NUMBER.has(field) ? Number(k) : k;
};
const part = key => (st, k) => pickSuspPart(st, k, key);

/* 0.03 → "3 cm lower", -0.02 → "2 cm higher" */
const cm = d => Math.round(d * 100) === 0 ? 'standard' : Math.abs(Math.round(d * 100)) + ' cm ' + (d > 0 ? 'lower' : 'higher');
const stars = n => n + (n === 1 ? ' star' : ' stars');

export const GROUPS = [
  { page: 'suspension', n: 'Suspension', key: 'susp', table: SUSP, pick: pickSuspQuick, custom: st => !!st.suspC },
  { page: 'suspension', depth: 'custom', n: 'Type', key: 'suspC.type', table: SUSP_TYPE, pick: part('suspC.type') },
  { page: 'suspension', depth: 'custom', n: 'Springs', key: 'suspC.springs', table: SPRINGS, show: isParts, pick: part('suspC.springs') },
  { page: 'suspension', depth: 'custom', n: 'Dampers', key: 'suspC.dampers', table: DAMPERS, show: isParts, pick: part('suspC.dampers') },
  { page: 'suspension', depth: 'custom', n: 'Ride height', key: 'suspC.height', table: RIDE_HEIGHT, show: isParts, look: 'seg', pick: part('suspC.height'), delta: ['m', 'cost', 'Cd'] },
  { page: 'suspension', depth: 'custom', n: 'Stiffness', key: 'suspC.stiff', slider: { min: 1, max: 10, step: 1 }, show: isCoil, pick: part('suspC.stiff'),
    out: (c, st) => (st.suspC?.stiff ?? '') + ' of 10 · ' + stars(c.ride) },
  { page: 'suspension', depth: 'custom', n: 'Height', key: 'suspC.drop', slider: { min: -0.02, max: 0.06, step: 0.01 }, show: isCoil, pick: part('suspC.drop'),
    out: (c, st) => cm(st.suspC?.drop ?? 0) },
  { page: 'suspension', depth: 'custom', n: 'Air pressure', key: 'suspC.firm', table: AIR_FIRM, show: isAir, look: 'seg', pick: part('suspC.firm') },
  { page: 'suspension', depth: 'custom', n: 'Anti-roll bar', key: 'suspC.bars', table: ANTIROLL, pick: part('suspC.bars'), delta: ['m', 'cost', 'aTip'] },
];

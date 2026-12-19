// Option groups for the Wheels & tyres page (B04): GROUPS in B02a's shape (docs/briefs/B02a-parts-pages.md). Pure: no DOM.
import { WHEEL, TIRE, RIM_SIZE, RIM_MAT, TYRE_WIDTHS, ASPECT, TYRE } from '../tuning.js';
import { wheelOf, wontFit as tooBig, radius } from '../spec/wheels.js';
import { fitBrakes } from './brakes.js';

/* Small tables for the Customise buttons, built from tuning.js so the renderer gets n and hint.
   v: the number itself (table keys are strings). */
export const RIM_INCHES = Object.fromEntries(Object.keys(RIM_SIZE).map(k => [k, { n: k + '"', v: +k, hint: k + '-inch rim. Bigger rims weigh and cost more.' }]));
export const WIDTH_MM = Object.fromEntries(TYRE_WIDTHS.map(w => [w, { n: String(w), v: w,
  hint: w + ' mm wide. ' + (w > TYRE.refWidth ? 'Wider grips more, but rolls harder and catches more air.' : w < TYRE.refWidth ? 'Narrower rolls easier, but grips less.' : 'A normal width.') }]));
export const ASPECT_PCT = Object.fromEntries(Object.entries(ASPECT).map(([k, a]) => [k, { n: k + ' %', v: +k, hint: a.hint }]));

/* the quick pick: back to a plain wheel with alloy rims */
export function pickWheelQuick(st, k) { st.wheel = k; st.wheelC = null; fitBrakes(st); }

/* a Customise part: copy the quick pick into st.wheelC first, then change one field */
const pickWheelPart = field => (st, k) => {
  const { rim, width, aspect, mat } = wheelOf(st);
  st.wheelC = { rim, width, aspect, mat };
  st.wheelC[field] = field === 'mat' ? k : Number(k);
  fitBrakes(st); // smaller rims: brakes that no longer fit go back to Disc (B06)
};

/* grey out sizes that make the wheel too small or too big for the wheel arch */
const wontFit = field => (e, st) => tooBig({ ...wheelOf(st), [field]: e.v });

/* the size line for the spec sheet: '245/40 R19 · 66 cm across' (the summary can show it) */
export const sizeLine = st => { const w = wheelOf(st); return w.width + '/' + w.aspect + ' R' + w.rim + ' \u00b7 ' + Math.round(radius(w) * 200) + ' cm across'; };

export const GROUPS = [
  { page: 'wheels', n: 'Wheels', key: 'wheel', table: WHEEL, look: 'seg', pick: pickWheelQuick, custom: st => !!st.wheelC },
  { page: 'wheels', n: 'Tyres', key: 'tire', table: TIRE, delta: ['m', 'cost', 'aLat'] },
  { page: 'wheels', depth: 'custom', n: 'Rim size', key: 'wheelC.rim', table: RIM_INCHES, look: 'seg', off: wontFit('rim'), pick: pickWheelPart('rim') },
  { page: 'wheels', depth: 'custom', n: 'Rim material', key: 'wheelC.mat', table: RIM_MAT, pick: pickWheelPart('mat') },
  { page: 'wheels', depth: 'custom', n: 'Tyre width', key: 'wheelC.width', table: WIDTH_MM, look: 'seg', off: wontFit('width'), pick: pickWheelPart('width') },
  { page: 'wheels', depth: 'custom', n: 'Sidewall', key: 'wheelC.aspect', table: ASPECT_PCT, look: 'seg', off: wontFit('aspect'), pick: pickWheelPart('aspect') },
];

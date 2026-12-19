// Option groups for the Aero page (B05): GROUPS in the shape of src/pages.js (B02a, the parts pages). Pure: no DOM.
import { WING, AERO_ADDONS, AERO_FIT, G } from '../tuning.js';
import { fmt } from '../dom.js';

/* "Downforce at 150 km/h: 1,040 N (like 106 kg)" */
export const downforceLine = c => c.ClA ? 'Downforce at ' + AERO_FIT.specKmh + ' km/h: ' + fmt(c.df) + ' N (like ' + fmt(c.df / G) + ' kg)' : 'No downforce';

export const GROUPS = [
  { page: 'aero', n: 'Rear wing', key: 'wing', table: WING, delta: ['m', 'cost', 'Cd'], out: downforceLine },
  { page: 'aero', n: 'Add-ons', key: 'aero', table: AERO_ADDONS, multi: true, delta: ['m', 'cost', 'Cd'], out: downforceLine },
];

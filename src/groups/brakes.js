<<<<<<< HEAD
// Option groups for the Brakes page (B06): GROUPS in B02a's shape (docs/briefs/B02a-parts-pages.md). Pure: no DOM.
// st.brake is a BRAKE key; st.brakeX is [] or ['ducts'] (the cooling ducts, a one-entry on/off table).
import { BRAKE, BRAKE_DUCTS } from '../tuning.js';
import { wheelOf } from '../spec/wheels.js';
import { brakeWontFit } from '../spec/brakes.js';

/* the rim size the kid has picked, inches */
export const rimOf = st => wheelOf(st).rim;

/* grey out brakes too big for the rim */
const tooBig = (e, st) => brakeWontFit(e, rimOf(st));

/* After the wheels change: if the brakes no longer fit, snap them to Disc.
   Returns a one-line note to flash, or null if nothing changed. */
export function fitBrakes(st) {
  const B = BRAKE[st.brake];
  if (!B || !brakeWontFit(B, rimOf(st))) return null;
  st.brake = 'disc';
  return B.n + ' brakes need ' + B.minRim + '-inch wheels or bigger, so they were swapped for Disc brakes.';
}

export const GROUPS = [
  { page: 'brakes', n: 'Brakes', key: 'brake', table: BRAKE, off: tooBig, delta: ['m', 'cost'] },
  { page: 'brakes', n: 'Cooling', key: 'brakeX', table: { ducts: BRAKE_DUCTS }, multi: true, delta: ['cost', 'Cd'] },
=======
// Brakes page option groups: export GROUPS, an array of groups (the shape is in src/pages.js). Add a group here; src/groups/index.js collects every page.
import { BRAKE } from '../tuning.js';

export const GROUPS = [
  { page: 'brakes', n: 'Brakes', key: 'brake', table: BRAKE, look: 'seg' },
>>>>>>> main
];

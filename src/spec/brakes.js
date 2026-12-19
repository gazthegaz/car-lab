// Spec piece: apply(state, spec) adds the brakes (B, bdec, brakeKey, brakeSnap, ducts), the brakes' mass item, spinExtra, Cd extra and costParts.brakes. Needs spec.mu, spec.r and spec.wheel from wheels.js, spec.Cd from body.js. Pure: no DOM.
import { BRAKE, BRAKE_DUCTS, G, GRIP } from '../tuning.js';
import { isOn } from './extras.js';

/* the rim size of the wheel, inches */
const rimOf = c => c.wheel?.rim ?? Infinity;

/* null if this brake fits inside the rim, or a short reason why not */
export const brakeWontFit = (B, rim) => rim < B.minRim ? 'Needs ' + B.minRim + '-inch wheels or bigger' : null;

/* cooling ducts are on: state.ducts (true) or 'ducts' in state.brakeX (the parts page's on/off list) */
export const ductsOn = state => isOn(state.ducts) || (Array.isArray(state.brakeX) && state.brakeX.includes('ducts'));

/* B22: the strongest stop, m/s²: the brakes' own limit or the tyres' grip, whichever is lower.
   The tyres' side uses the tyre load factor c.loadF (1 until buildSpec knows the mass). */
export const brakeDec = c => Math.min(c.B.dec, c.mu * G * GRIP.brakeLimit * (c.loadF ?? 1));

/* Reads state.brake, state.ducts and state.brakeX. The strongest stop is the brakes' own limit or the tyres' grip, whichever is lower.
   Brakes too big for the rim (the kid shrank the wheels afterwards) fall back to Disc; brakeSnap says which brake was dropped. */
export function apply(state, c) {
  let key = state.brake;
  c.brakeSnap = null;
  if (brakeWontFit(BRAKE[key], rimOf(c))) { c.brakeSnap = key; key = 'disc'; }
  const ducts = ductsOn(state), base = BRAKE[key];
  // ducts blow more air over the brakes: the cooling that grows with speed goes up
  const B = ducts ? { ...base, k1: base.k1 * BRAKE_DUCTS.k1Mul } : base;
  Object.assign(c, { B, brakeKey: key, ducts });
  c.bdec = brakeDec(c); // buildSpec works it out again once the mass (and so the tyre load) is known
  if (B.mass) {
    // bigger or lighter discs than normal: they sit at the wheel centres and spin with the wheels
    c.massItems.push({ n: 'brakes', kg: B.mass, h: c.r });
    c.spinExtra += B.mass;
  }
  if (ducts) c.Cd += BRAKE_DUCTS.dCd;
  c.costParts.brakes = B.cost + (ducts ? BRAKE_DUCTS.cost : 0);
}

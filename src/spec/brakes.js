// Spec piece: apply(state, spec) adds the brakes (B, bdec) and costParts.brakes; no mass item. Needs spec.mu from wheels.js. Pure: no DOM.
import { BRAKE, G, GRIP } from '../tuning.js';

/* Reads state.brake. The strongest stop is the brakes' own limit or the tyres' grip, whichever is lower. */
export function apply(state, c) {
  const B = BRAKE[state.brake];
  Object.assign(c, { B, bdec: Math.min(B.dec, c.mu * G * GRIP.brakeLimit) });
  c.costParts.brakes = B.cost;
}

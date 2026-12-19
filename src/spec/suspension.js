// Spec piece: apply(state, spec) adds the suspension (Su, k, ride), its mass item and costParts.suspension. Needs spec.frameStiff, spec.powerRide and spec.r. Pure: no DOM.
import { SUSP } from '../tuning.js';
import { clamp } from '../util.js';

/* Reads state.susp. k: how much weight shifts in corners (a stiff frame helps). ride: 1 to 3 stars. */
export function apply(state, c) {
  const Su = SUSP[state.susp ?? 'sport'];
  Object.assign(c, { Su, k: Su.k - c.frameStiff, ride: clamp(Math.round(Su.ride + c.powerRide), 1, 3) });
  c.massItems.push({ n: 'suspension', kg: Su.mass, h: c.r }); // springs and bars sit at wheel-centre height
  c.costParts.suspension = Su.cost;
}

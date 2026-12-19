// Spec piece: apply(state, spec) adds the wheels and tyres (r, Crr, mu), the wheels' mass item and costParts.wheels. Pure: no DOM.
import { WHEEL, TIRE, MASS, ROLLING } from '../tuning.js';

/* Reads state.wheel and state.tire. Bigger wheels roll easier but weigh more. */
export function apply(state, c) {
  const W = WHEEL[state.wheel], T = TIRE[state.tire];
  Object.assign(c, { r: W.r, mu: T.mu, Crr: T.crr * Math.pow(ROLLING.refRadius / W.r, ROLLING.exponent) });
  c.massItems.push({ n: 'wheels', kg: 4 * (MASS.wheelBase + MASS.wheelPerRadius * (W.r - MASS.wheelRefRadius)), h: W.r });
  c.costParts.wheels = W.cost + T.cost;
}

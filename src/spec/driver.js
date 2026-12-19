// Spec piece: apply(state, spec) adds the driver's mass item (MASS.driver at CORNER.seatHeight); no fields, no cost. Pure: no DOM.
import { MASS, CORNER } from '../tuning.js';

export function apply(state, c) {
  c.massItems.push({ n: 'driver', kg: MASS.driver, h: CORNER.seatHeight });
}

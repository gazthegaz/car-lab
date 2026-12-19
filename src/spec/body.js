// Spec piece: apply(state, spec) adds Cd, A, the frame and panel materials and masses, the body mass item and costParts.frame and .panels. Pure: no DOM.
import { MATERIAL, MASS, CORNER } from '../tuning.js';

/* Reads state.info (the drawn outline's numbers), state.frame and state.panels. */
export function apply(state, c) {
  const a = state.info, frame = state.frame ?? 'steel', panels = state.panels ?? 'steel', Fr = MATERIAL[frame], Pa = MATERIAL[panels];
  const frameM = MASS.frame * Fr.mul, panelM = MASS.bodyPerArea * a.area * Pa.mul;
  Object.assign(c, {
    Cd: a.Cd, A: a.A, area: a.area, frame, panels, frameM, panelM,
    frameStiff: Fr.stiff, // a stiff frame helps the suspension (taken off its k)
  });
  // seats, glass and dashboard, plus frame and panels: the body's mass sits bodyCg of the way up the body
  c.massItems.push({ n: 'body', kg: MASS.interior + frameM + panelM, h: CORNER.clearance + CORNER.bodyCg * a.H });
  c.costParts.frame = frameM * Fr.costPerKg;
  c.costParts.panels = panelM * Pa.costPerKg;
}

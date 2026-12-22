// Spec piece: apply(state, spec) adds Cd, A, the frame and panel materials and masses, the body mass item and costParts.frame and .panels. Pure: no DOM.
import { MATERIAL, MASS, CORNER, COST } from '../tuning.js';

/* what a drawn body weighs, kg: { interior, frameM, panelM }. info: the outline's numbers (body.js analyze) */
export function bodyMass(info, frame = 'steel', panels = 'steel') {
  const size = Math.pow(info.L / MASS.refLength, MASS.lengthPower);
  return { interior: size * MASS.interior, frameM: size * MASS.frame * MATERIAL[frame].mul, panelM: MASS.bodyPerArea * info.area * MATERIAL[panels].mul };
}

/* Reads state.info (the drawn outline's numbers), state.frame and state.panels. */
export function apply(state, c) {
  const a = state.info, frame = state.frame ?? 'steel', panels = state.panels ?? 'steel', Fr = MATERIAL[frame], Pa = MATERIAL[panels];
  const { interior, frameM, panelM } = bodyMass(a, frame, panels), steel = bodyMass(a), h = CORNER.clearance + CORNER.bodyCg * a.H;
  // a ready-made car's body: what this simple sum misses about the real one. Reshape the body and it's your own, so this goes away.
  const real = state.real && state.preset && state.real.body === state.preset ? state.real : null, num = (v, d, lo, hi) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : d)), kg = real ? num(real.kg, 0, -300, 1500) : 0;
  Object.assign(c, {
    Cd: a.Cd * (real ? num(real.CdMul, 1, 0.3, 1.5) : 1), A: a.A, area: a.area, frame, panels, frameM, panelM,
    metalSaved: steel.frameM + steel.panelM - frameM - panelM, // kg lighter than the same body in steel
    bodyM: interior + frameM + panelM, bodyH: h,
    frameStiff: Fr.stiff, // a stiff frame helps the suspension (taken off its k)
  });
  // seats, glass and dashboard, plus frame and panels: the body's mass sits bodyCg of the way up the body
  c.massItems.push({ n: 'body', kg: c.bodyM, h });
  if (real) c.costParts.car += num(real.cost, 0, -5000, 5000); // a simpler or fancier cabin than the usual one
  if (kg) c.massItems.push({ n: 'the real car\u2019s extra parts', kg, h });
  c.costParts.frame = frameM * Fr.costPerKg;
  c.costParts.panels = panelM * Pa.costPerKg * COST.panelMul;
}

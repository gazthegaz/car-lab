// Spec piece: apply(state, spec) adds the wheels and tyres (r, Crr, mu, tyre, Cd extra, spinExtra, spinAdd, rideP), the wheels' mass item and costParts.wheels. Needs spec.Cd from body.js. Pure: no DOM.
import { WHEEL, TIRE, ROLLING, RIM_SIZE, RIM_MAT, TYRE, ASPECT } from '../tuning.js';

/* The wheel the kid built: state.wheelC ({ rim, width, aspect, mat }), or the quick pick with alloy rims. */
export const wheelOf = state => state.wheelC ?? { ...WHEEL[state.wheel], mat: 'alloy' };

/* how it's printed on a real tyre: '245/40 R19' */
export const tyreSize = w => w.width + '/' + w.aspect + ' R' + w.rim;

/* wheel radius, m: half the rim plus the sidewall */
export const radius = w => (w.rim * TYRE.inch / 2 + w.width * w.aspect / 100) / 1000;

/* null if the wheel fits in the wheel arch, or a short reason why not */
export const wontFit = w => { const r = radius(w); return r < TYRE.rMin || r > TYRE.rMax ? "Won't fit in the wheel arch" : null; };

/* one tyre's mass, kg: rubber per m² of (width × wheel diameter) */
const tyreKg = (w, T) => TYRE.kgPerM2 * w.width / 1000 * 2 * radius(w) * T.massMul;

/* Reads state.wheel, state.wheelC and state.tire. */
export function apply(state, c) {
  const w = wheelOf(state), T = TIRE[state.tire], As = ASPECT[w.aspect], Rim = RIM_SIZE[w.rim], Mat = RIM_MAT[w.mat];
  const r = radius(w), wr = w.width / TYRE.refWidth;
  const corner = Rim.m * Mat.massMul + tyreKg(w, T);
  // a normal wheel of this size: alloy rim, ordinary tyre. Lighter or heavier than that spins up easier or harder.
  const normal = Rim.m + tyreKg(w, TIRE.std);
  Object.assign(c, {
    r, wheel: w,
    mu: T.mu * Math.pow(wr, TYRE.muWidthExp) * As.mu,
    Crr: T.crr * Math.pow(wr, TYRE.crrWidthExp) * Math.pow(ROLLING.refRadius / r, ROLLING.exponent),
  });
  c.Cd += TYRE.dCdPerMm * (w.width - TYRE.refWidth); // fat tyres stick out into the air
  c.spinExtra += 4 * (corner - normal);
  c.spinAdd += As.spin;
  c.rideP += As.ride + T.ride;
  const tyreCost = T.cost * Math.pow(wr, TYRE.costWidthExp) * As.costMul;
  c.tyre = { size: tyreSize(w), cost: tyreCost, life: T.life, spin: As.spin };
  c.massItems.push({ n: 'wheels', kg: 4 * corner, h: r });
  c.costParts.wheels = Rim.cost * Mat.costMul + tyreCost;
}

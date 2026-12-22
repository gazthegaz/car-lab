// Spec piece: apply(state, spec) adds the power system (picks, push, efficiency, storage), its two mass items and costParts.power. Pure: no DOM.
// Also the composer that turns power-system part picks into the numbers the physics needs.
import { SYS, ENGINE, LAYOUT, FUEL, ASPIRATION, TUNE, GEARBOX, HYBRID, MOTOR, BATTERY, EV, FC_STACK, H2_TANK, FC, GRIP, KWH, CORNER, TORQUE, MASS } from '../tuning.js';

/* the picks to use: the kid's custom picks, or the quick pick's bundle */
export const powerPicks = state => state.power ?? SYS[state.sys].power;

/* can this many cylinders make an engine of L litres? */
export const layoutFits = (L, layout) => {
  const per = L / LAYOUT[layout].count;
  return per >= ENGINE.minLPerCyl - 1e-9 && per <= ENGINE.maxLPerCyl + 1e-9;
};

/* the fitting layout closest in cylinder count, if the chosen one doesn't fit this size */
export function snapLayout(L, layout) {
  if (layoutFits(L, layout)) return layout;
  const n = LAYOUT[layout].count;
  return Object.keys(LAYOUT).filter(k => layoutFits(L, k)).sort((a, b) => Math.abs(LAYOUT[a].count - n) - Math.abs(LAYOUT[b].count - n))[0];
}

/* A fuel engine. Powers in kW, push in N, masses in kg, cost in $. */
export function engine(p) {
  const fu = FUEL[p.fuel], ly = LAYOUT[p.layout], as = ASPIRATION[p.asp], tu = TUNE[p.tune], gb = GEARBOX[p.gearbox], L = p.L;
  const Pna = L * ENGINE.kWPerL * fu.powerMul * ly.powerMul * tu.revMul;
  const Fna = ENGINE.F2L * Math.pow(L / ENGINE.refL, ENGINE.forceExp) * fu.forceMul * gb.forceMul;
  const boostP = 1 + (as.powerMul - 1) * tu.boostMul, boostF = 1 + (as.forceMul - 1) * tu.boostMul;
  const block = (ENGINE.base + ENGINE.perL * L + ENGINE.perCyl * ly.count) * fu.massMul + ly.mass;
  const cost = p.rated?.cost ?? (ENGINE.costBase + ENGINE.costPerL * L + ENGINE.costPerCyl * ly.count + ly.cost + fu.cost + as.cost) * tu.costMul;
  const R = p.rated, P = R ? R.kW : Pna * boostP, F = R ? R.N * gb.forceMul : Fna * boostF; // rated: a real engine's own numbers (POWER_PRESETS)
  return {
    P, F, Plow: P / boostP, Flow: F / boostF, boostV: as.boostV,
    T: R ? R.Nm : L * TORQUE.NmPerL * fu.forceMul * boostF, // N·m, the engine's twist (shown only)
    pt: block + as.mass + gb.mass, dh: ly.dh,
    eff: fu.eff * Math.pow(ENGINE.refL / L, ENGINE.sizePenalty) * ly.effMul * as.effMul * tu.effMul * gb.effMul,
    shifts: gb.shifts, shiftTime: gb.shiftTime, ride: ly.ride, price: fu.price,
    costs: [['Engine (' + L.toFixed(1) + ' L ' + ly.n + ', ' + tu.n.toLowerCase() + ' tune)', cost], ['Gearbox', gb.cost], ['Fuel tank', ENGINE.tankCost]],
  };
}

/* A hybrid's electric motor: kW in, push (N), mass (kg) and cost ($) out */
export const hybridMotor = kW => ({ P: kW, F: HYBRID.motorF * Math.sqrt(kW), mass: HYBRID.motorMass + HYBRID.motorMassPerKW * kW, cost: HYBRID.motorCost + HYBRID.motorCostPerKW * kW });

/* Power system: picks + storage slider (%) -> the numbers the sim needs.
   P, Plow kW; F, Flow N; pt kg (engine, motor, gearbox; a hybrid's battery too); cap kWh at 100 %;
   mk kg per kWh of storage; mot: a hybrid's motor and battery (null for one energy store). */
export function powerUnit(p, size) {
  const one = { boostV: 0, dh: 0, shifts: 0, shiftTime: 0, ride: 0, drive: GRIP.driveShare, mot: null };
  if (p.type === 'ice' || p.type === 'hybrid') {
    const e = engine(p);
    const u = { ...one, ...e, acc: ENGINE.acc, regen: 0, cap: FUEL[p.fuel].cap, mk: ENGINE.mk, storeH: ENGINE.storeH, costs: e.costs };
    if (p.type === 'ice') return { ...u, capKWh: u.cap * size / 100 };
    const mo = hybridMotor(p.motorKW), cap = FUEL[p.fuel].cap * HYBRID.tankMul;
    const h = {
      ...u, P: e.P + mo.P, F: e.F + mo.F, T: e.T + mo.P * TORQUE.motorNmPerKW, Plow: e.Plow + mo.P, Flow: e.Flow + mo.F,
      pt: e.pt + mo.mass + HYBRID.battMk * p.battKWh + HYBRID.extraMass, acc: HYBRID.acc, cap, capKWh: cap * size / 100, storeH: HYBRID.storeH,
      costs: [...e.costs, ['Electric motor (' + Math.round(p.motorKW) + ' kW)', mo.cost], ['Hybrid battery (' + p.battKWh.toFixed(1) + ' kWh)', HYBRID.battCost * p.battKWh], ['Inverter and wiring', HYBRID.extraCost]],
    };
    // the simple quick pick: one shared tank, blended efficiency
    if (p.simple) return { ...h, eff: e.eff * HYBRID.simpleEffMul, regen: HYBRID.simpleRegen };
    return { ...h, regen: HYBRID.regen, mot: { P: mo.P, F: mo.F, eff: HYBRID.motorEff, kWh: p.battKWh } };
  }
  if (p.type === 'ev') {
    const mo = MOTOR[p.motor], b = BATTERY[p.battery], R = p.rated, cap = R?.kWh ?? EV.cap, capKWh = cap * size / 100, P = Math.min(R?.kW ?? mo.P, capKWh * b.cRate), F = R?.N ?? mo.F; // rated: a real car's own numbers
    return {
      ...one, P, F, T: R?.Nm ?? mo.P * TORQUE.motorNmPerKW, Plow: P, Flow: F, pt: mo.mass, eff: mo.eff * b.effMul, regen: mo.regen * b.regenMul, acc: EV.acc,
      cap, capKWh, mk: b.mk, storeH: EV.storeH, drive: mo.drive, price: EV.price, motorP: R?.kW ?? mo.P,
      costs: [[mo.n, R?.cost ?? mo.cost], [b.n + ' battery (' + Math.round(capKWh) + ' kWh)', b.costPerKWh * capKWh]],
    };
  }
  const s = FC_STACK[p.stack], tk = H2_TANK[p.tank], capKWh = FC.cap * size / 100;
  return {
    ...one, P: s.P, F: FC.F, T: s.P * TORQUE.motorNmPerKW, Plow: s.P, Flow: FC.F, pt: s.mass + FC.mass, eff: s.eff, regen: FC.regen, acc: FC.acc,
    cap: FC.cap, capKWh, mk: tk.mk, storeH: tk.storeH, price: FC.price,
    costs: [['Fuel cell (' + s.n + ')', s.cost], ['Motor', FC.motorCost], ['Hydrogen tanks', tk.costPerKWh * capKWh]],
  };
}

/* a short name for the run log */
export function powerName(state) {
  const p = powerPicks(state);
  if (!state.power) return SYS[state.sys].name;
  if (p.preset) return p.presetName;
  if (p.type === 'ev') return MOTOR[p.motor].n + ', ' + BATTERY[p.battery].n;
  if (p.type === 'h2') return FC_STACK[p.stack].n + ' fuel cell';
  const e = p.L.toFixed(1) + ' L ' + LAYOUT[p.layout].n + (p.asp === 'na' ? '' : ' ' + ASPIRATION[p.asp].n.toLowerCase()) + (p.fuel === 'diesel' ? ' diesel' : '');
  return p.type === 'hybrid' ? e + ' + ' + Math.round(p.motorKW) + ' kW hybrid' : e;
}

/* Spec piece. Reads state.sys, state.power and state.size. Mass items: the powertrain
   (engine, motor, gearbox) and the energy store (battery or tank), each at its own height. */
export function apply(state, c) {
  const picks = powerPicks(state), pu = powerUnit(picks, state.size), capKWh = pu.capKWh, storeM = capKWh * pu.mk;
  Object.assign(c, {
    picks, name: powerName(state), S: { ...SYS[state.sys], storeH: pu.storeH }, capKWh, E0: capKWh * KWH,
    Pmax: pu.P * 1000, Fmax: pu.F, torque: pu.T /* N·m, shown on the spec sheet only */, Plow: pu.Plow * 1000, Flow: pu.Flow, boostV: pu.boostV, drive: pu.drive,
    mot: pu.mot && { P: pu.mot.P * 1000, F: pu.mot.F, eff: pu.mot.eff, kWh: pu.mot.kWh, B0: pu.mot.kWh * KWH },
    eff: pu.eff, regen: pu.regen, acc: pu.acc * 1000, storeM, storeH: pu.storeH, pt: pu.pt,
    powerCosts: pu.costs, price: pu.price, shifts: pu.shifts, shiftTime: pu.shiftTime, motorP: pu.motorP,
    powerRide: pu.ride, // added to the suspension's ride stars (a rough engine shakes the seat)
  });
  c.massItems.push({ n: 'powertrain', kg: pu.pt, h: CORNER.powertrainHeight + pu.dh }, { n: 'energy store', kg: storeM, h: pu.storeH },
    { n: 'stronger parts', kg: MASS.perKW * pu.P, h: CORNER.powertrainHeight }); // gears, shafts, pipes and cooling, spread along the car
  c.costParts.power = pu.costs.reduce((x, y) => x + y[1], 0);
}

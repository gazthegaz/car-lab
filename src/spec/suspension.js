// Spec piece: apply(state, spec) adds the suspension (Su, k, kRoll, drop, airLow, rideP), its mass item and costParts.suspension, and changes Cd for the ride height. Needs spec.frameStiff, spec.powerRide, spec.r and spec.Cd. Pure: no DOM.
import { SUSP, SUSP_BASE, SPRINGS, DAMPERS, ANTIROLL, RIDE_HEIGHT, RIDE_DRAG, SUSP_TYPE, SUSP_CUSTOM } from '../tuning.js';

const tidy = x => Math.round(x * 1e6) / 1e6; // 0.55 − 0.08 − 0.05 − 0.04 is exactly 0.38, not 0.37999999

/* The Customise picks a quick pick stands for: its parts, standard height, and the Customise starting settings. */
export const bundle = key => {
  const q = SUSP[key] ?? SUSP.sport;
  return { type: 'parts', springs: q.springs, dampers: q.dampers, bars: q.bars, height: 'std', stiff: SUSP_CUSTOM.stiff, drop: SUSP_CUSTOM.drop, firm: SUSP_CUSTOM.firm };
};

/* What a set of suspension parts adds up to. parts: a SUSP quick pick or { type, springs, dampers, bars, height, stiff, drop, firm }.
   Returns { n, label (for sentences), type, k, kRoll, mass (kg), cost ($), ride (bumpiness points), drop (m lower than standard), air, stiff }.
   k and kRoll here leave out the frame (apply takes the frame's stiffness off). */
export function suspension(parts) {
  const type = parts.type ?? 'parts', T = SUSP_TYPE[type], bar = ANTIROLL[parts.bars ?? 'none'];
  let items, drop = 0;
  if (type === 'coil') {
    const s = parts.stiff ?? SUSP_CUSTOM.stiff, P = T.perStiff;
    drop = parts.drop ?? SUSP_CUSTOM.drop;
    items = [{ dk: P.dk * s, dRoll: P.dRoll * s, ride: P.ride * s + Math.max(0, drop - T.freeDrop) * T.lowRide, mass: T.mass, cost: T.cost }, bar];
  } else if (type === 'air') {
    items = [{ ...T.firm[parts.firm ?? SUSP_CUSTOM.firm], mass: T.mass, cost: T.cost }, bar];
  } else {
    const h = RIDE_HEIGHT[parts.height ?? 'std'];
    drop = h.drop;
    items = [SPRINGS[parts.springs], DAMPERS[parts.dampers], bar, h];
  }
  const sum = f => tidy(items.reduce((x, it) => x + (it[f] ?? 0), 0));
  return {
    n: parts.n ?? T.n, type,
    label: parts.n ? parts.n + ' suspension' : type === 'parts' ? 'Custom springs and dampers' : T.n, // 'Sport suspension', 'Coilovers' stiff: type === 'coil' ? (parts.stiff ?? SUSP_CUSTOM.stiff) : null,
    k: tidy(SUSP_BASE.k - sum('dk')), kRoll: tidy(SUSP_BASE.kRoll - sum('dRoll')),
    mass: sum('mass'), cost: sum('cost'), ride: sum('ride'), drop, air: type === 'air',
  };
}

/* Reads state.susp (the quick pick) and state.suspC (null = the quick pick's parts, or the kid's own picks).
   k: how much weight shifts in corners (grip). kRoll: how much the body leans (tipping). A stiff frame helps both.
   drop: how much lower than standard the sprung parts sit (buildSpec moves them). rideP: bumpiness points (stars come in buildSpec). */
export function apply(state, c) {
  const Su = suspension(state.suspC ?? SUSP[state.susp ?? 'sport']);
  Object.assign(c, { Su, k: Su.k - c.frameStiff, kRoll: Su.kRoll - c.frameStiff, drop: Su.drop });
  c.Cd += -RIDE_DRAG * Su.drop * 100; // lower cars push less air underneath
  if (Su.air) c.airLow = { at: SUSP_TYPE.air.lowAt / 3.6, dCd: -RIDE_DRAG * SUSP_TYPE.air.lowDrop * 100 };
  // a rough engine shakes the seat: one of its old stars (1 to 3) is one bumpiness point
  c.rideP = (c.rideP ?? 0) + Su.ride - c.powerRide;
  c.massItems.push({ n: 'suspension', kg: Su.mass, h: c.r }); // springs and bars sit at wheel-centre height
  c.costParts.suspension = Su.cost;
}

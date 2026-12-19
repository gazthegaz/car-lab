// Spec piece: apply(state, spec) adds stability control (esc, spinAt), the roll cage (safety, stiffer k) and comfort extras (acc, ride), their mass items and costParts.extras. Needs spec.k, spec.acc, spec.ride (and spec.spinAt, spec.kRoll, spec.rideP if set). Pure: no DOM.
import { ESC, CAGE, COMFORT, EXTRAS, CORNER } from '../tuning.js';
import { clamp } from '../util.js';

/* an on/off pick is on: true, or a non-empty list (a one-entry on/off table in the parts pages) */
export const isOn = v => v === true || (Array.isArray(v) && v.length > 0);
/* the comfort extras picked: a list of COMFORT keys */
export const comfortPicks = state => (Array.isArray(state.comfort) ? state.comfort : []).filter(k => COMFORT[k]);

/* Reads state.esc, state.cage and state.comfort (all off when missing: today's car). */
export function apply(state, c) {
  const H = state.info.H, midH = CORNER.clearance + EXTRAS.hShare * H, esc = isOn(state.esc), cage = isOn(state.cage), picks = comfortPicks(state);
  let cost = 0;
  c.esc = esc; c.cage = cage; c.comfort = picks; c.safety = cage ? 1 : 0; c.acPower = 0;
  if (esc) {
    // the slide limit rises: ESC catches the slide before it turns into a spin
    c.spinAt = (c.spinAt ?? CORNER.spinAt) + ESC.spinAdd;
    c.massItems.push({ n: 'stability control', kg: ESC.mass, h: midH });
    cost += ESC.cost;
  }
  if (cage) {
    c.massItems.push({ n: 'roll cage', kg: CAGE.mass, h: CORNER.clearance + CAGE.hShare * H });
    c.k -= CAGE.stiff;
    if (c.kRoll !== undefined) c.kRoll -= CAGE.stiff;
    cost += CAGE.cost;
  }
  let ride = 0;
  for (const k of picks) {
    const x = COMFORT[k];
    c.massItems.push({ n: x.n.toLowerCase(), kg: x.mass, h: midH });
    c.acc += x.acc * 1000; // kW to W: runs the whole drive, from the main energy store
    if (k === 'ac') c.acPower = x.acc * 1000;
    ride += x.ride; cost += x.cost;
  }
  if (ride) {
    if (c.rideP !== undefined) c.rideP += ride; // bumpiness points: buildSpec turns them into stars
    else c.ride = clamp(Math.round(c.Su.ride + c.powerRide - ride * EXTRAS.starsPerPoint), 1, 3);
  }
  if (cost) c.costParts.extras = cost;
}

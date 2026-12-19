// Spec piece: apply(state, spec) adds the chassis (wb, track, mount, layout), scales the front area A by the track, the mounting's mass items and costParts.chassis. Needs spec.A (body.js) and spec.picks (power.js). Pure: no DOM.
// Also layout(state): where every heavy part sits, and chassisTotals(spec): the weight split, launch grip and cornering balance (buildSpec runs it after all pieces).
// B21: driveKey(state), which wheels push; all-wheel drive adds a mass item, spinning mass, costParts.drive, a drivetrain loss (c.eff, c.mot.eff) and c.awd.
import { CHASSIS, MOUNT, LAYOUT, MOTOR, GRIP, CORNER, MASS, DRIVE } from '../tuning.js';
import { powerPicks } from './power.js';

/* the kid's chassis picks, with the defaults filled in.
   bodyWb: the wheelbase the body preset comes with (the truck's is long); spin is measured from it, so a preset keeps its numbers. */
export const chassisOf = state => ({ wb: 'medium', track: 'normal', mount: null, bodyWb: 'medium', drive: null, ...(state.chassis || {}) });

/* B21: the wheels that push, 'front', 'rear' or 'all'. chassis.drive 'all' adds all-wheel drive to an engine, hybrid or
   hydrogen car; anything else (null) is the position's own drive. Electric cars get 'all' only from Twin motors. */
/* B21: an electric car gets all-wheel drive from Twin motors, so a power switch to electric clears the AWD pick
   (it must not come back by itself on a later switch to hydrogen or an engine). Changes state in place. */
export function dropEvDrive(state) {
  if (state.chassis && state.chassis.drive != null && powerPicks(state).type === 'ev') state.chassis = { ...state.chassis, drive: null };
  return state;
}

export function driveKey(state, picks = powerPicks(state), mount = mountKey(state, picks)) {
  return picks.type !== 'ev' && chassisOf(state).drive === 'all' ? 'all' : MOUNT[mount].drive;
}

/* does this mount suit these power picks? Twin motors (AWD) only fit 'motorAWD', and 'motorAWD' only fits them. */
export function mountFits(key, picks) {
  const M = MOUNT[key];
  if (!M || !M.for.includes(picks.type)) return false;
  const awd = picks.type === 'ev' && MOTOR[picks.motor].drive > GRIP.driveShare;
  return picks.type !== 'ev' || !!M.awd === awd;
}

/* the power system's own position: an engine preset's mount, else front engine with front drive, or a motor at the back (twin motors: one at each end) */
export function defaultMount(picks) {
  if (picks.mount && mountFits(picks.mount, picks)) return picks.mount; // an engine preset's own position (POWER_PRESETS)
  if (picks.type === 'ice' || picks.type === 'hybrid') return 'frontF';
  return mountFits('motorAWD', picks) ? 'motorAWD' : 'motorR';
}

/* the mount the kid asked for: their pick if it suits the power system, otherwise the default (null = the default) */
export function wantedMount(state, picks = powerPicks(state)) {
  const k = chassisOf(state).mount;
  return k && mountFits(k, picks) ? k : defaultMount(picks);
}

/* the mount in use: the one asked for, unless the engine and driver don't fit on this wheelbase; then the default */
export function mountKey(state, picks = powerPicks(state)) {
  const k = wantedMount(state, picks);
  return layoutWith(state, k).fits ? k : defaultMount(picks);
}

/* how long the engine block looks from the side, m (B13b draws the same box). 0 for electric motors. */
export function engineLength(picks, mount) {
  if (picks.type !== 'ice' && picks.type !== 'hybrid') return 0;
  const E = CHASSIS.eng, ly = LAYOUT[picks.layout], n = ly.count, kind = picks.layout[0]; // 'i', 'v' or 'f'
  const s = Math.cbrt(picks.L / n / E.refLPerCyl), p = E.pitch * s;
  if (MOUNT[mount].sideways) return E.width[kind] * s; // sitting sideways: we see its width
  return (kind === 'i' ? E.inlineBase + n * p : E.vBase + n / 2 * p) + E.gearbox;
}

/* Where the heavy parts sit, in metres: x forward from the rear axle (front axle at x = wb).
   Returns the axles, the driver's hip, the engine (centre, front and back edge) or motors, the fuel tank or battery,
   and fits: false (with why) when the engine and driver can't both fit between the axles. */
export const layout = state => layoutWith(state, mountKey(state));

/* the same, with the engine or motor at a given mount (the option buttons use it to check what fits) */
export function layoutWith(state, mount) {
  const ch = chassisOf(state), picks = powerPicks(state), M = MOUNT[mount];
  const wb = CHASSIS.wb[ch.wb].m, track = CHASSIS.track[ch.track].m, len = engineLength(picks, mount);
  // the engine: measured from its axle, to its centre or its front edge
  const base = M.eng.axle === 'front' ? wb : M.eng.axle === 'rear' ? 0 : wb / 2;
  const engX = M.eng.edge === 'front' ? base + M.eng.at - len / 2 : base + M.eng.at;
  const engine = { x: engX, len, front: engX + len / 2, back: engX - len / 2 };
  // the driver: a long engine in front pushes them back; one behind pushes them forward
  let hip = wb - M.hip;
  if (len > 0 && M.eng.axle === 'front') hip = Math.min(hip, engine.back - CHASSIS.seatGap - CHASSIS.seatFront);
  if (len > 0 && M.eng.axle === 'rear') hip = Math.max(hip, engine.front + CHASSIS.seatGap + CHASSIS.seatBack);
  const store = { x: M.tank === 'rear' ? CHASSIS.tankRear : M.tank === 'front' ? wb - CHASSIS.tankFront : wb / 2 };
  const why = hip < 0 ? 'the driver would sit behind the back wheels' : hip + CHASSIS.legs > wb ? 'the driver\u2019s feet would poke past the front wheels' : null;
  return { wb, track, mount, axles: { rear: 0, front: wb }, driver: { x: hip }, engine, store, fits: !why, why };
}

/* Reads state.chassis, state.sys and state.power. */
export function apply(state, c) {
  const ch = chassisOf(state), lay = layout(state), M = MOUNT[lay.mount], T = CHASSIS.track[ch.track];
  const wide = lay.track / CHASSIS.refTrack; // a wider car has a wider frame and a wider front
  Object.assign(c, { chassis: ch, layout: lay, wb: lay.wb, track: lay.track, mount: lay.mount, A: c.A * wide });
  // where each mass item sits along the car (any item not listed sits mid-wheelbase)
  c.massAt = { driver: lay.driver.x, powertrain: lay.engine.x, 'energy store': lay.store.x, 'engine mounting': lay.engine.x };
  if (M.kg > 0) c.massItems.push({ n: 'engine mounting', kg: M.kg, h: CORNER.powertrainHeight });
  if (wide !== 1) c.massItems.push({ n: 'frame width', kg: (c.frameM ?? MASS.frame) * (wide - 1), h: CHASSIS.extraH });
  c.costParts.chassis = M.cost + T.cost;
  // B21: all-wheel drive added to an engine, hybrid or hydrogen car (an electric car's Twin motors are already in its power system)
  if (driveKey(state, c.picks, lay.mount) === 'all' && c.picks.type !== 'ev') {
    const D = c.picks.type === 'h2' ? DRIVE.h2 : DRIVE.awd;
    // where the kit sits: a hydrogen car's second motor on the other axle; an engine car's shaft and gearbox toward the axle it adds
    const x = c.picks.type === 'h2' ? (M.drive === 'front' ? 0 : lay.wb) : lay.wb * (M.drive === 'front' ? D.xShareSideways : D.xShare);
    c.massItems.push({ n: 'all-wheel drive', kg: D.kg, h: D.h, x });
    c.spinExtra += D.spin;
    c.drive = D.share; // regen can use both axles too
    c.eff *= D.effMul; if (c.mot) c.mot = { ...c.mot, eff: c.mot.eff * D.effMul }; // the extra gears' loss shows up as drivetrain loss
    c.costParts.drive = D.cost;
    c.awd = { kg: D.kg, spin: D.spin, loss: 1 - D.effMul, latBonus: D.latBonus };
  }
}

/* After all pieces: the weight split, the launch grip and the cornering balance.
   Sets wf, launch, balanceEx, spinAt, slideScrub; returns the share of grip the car can use (1 inside the band). */
export function chassisTotals(c) {
  const wb = c.wb, at = c.massAt || {};
  // the share of the weight on the front wheels: each part's mass times how far forward it sits
  c.wf = c.massItems.reduce((x, it) => x + it.kg * (it.x ?? at[it.n] ?? wb / 2), 0) / (c.m * wb);
  const ex = Math.max(0, Math.abs(c.wf - 0.5) - CHASSIS.balanceBand), nose = c.wf > 0.5;
  c.balanceEx = ex;
  c.balance = ex === 0 ? 'balanced' : nose ? 'nose-heavy' : 'tail-heavy';
  // the balance and the wheelbase (compared with the body's own) move the spin limit, but never below minSpinAt
  const base = c.spinAt ?? CORNER.spinAt, wbSpin = CHASSIS.wb[c.chassis.wb].spin - CHASSIS.wb[c.chassis.bodyWb].spin;
  c.spinAt = Math.max(base + (nose ? 1 : -1) * CHASSIS.spinPerEx * ex + wbSpin, Math.min(base, CHASSIS.minSpinAt));
  c.slideScrub = CORNER.slideScrub * (nose ? 1 + CHASSIS.scrubPerEx * ex : Math.max(CHASSIS.minScrubMul, 1 - CHASSIS.scrubPerEx * ex));
  // speeding up shifts weight onto the back wheels: good for rear drive, bad for front drive
  const M = MOUNT[c.mount], shift = c.mu * c.hcg / wb;
  const raw = M.drive === 'all' ? c.drive : M.drive === 'front' ? c.wf / (1 + shift) : (1 - c.wf) / Math.max(1 - shift, 1e-6);
  c.launch = Math.min(CHASSIS.launchCap, raw);
  // B21: all-wheel drive pushes with all four tyres; launch2wd is the position's own drive (for the report's 0-100 note)
  // (never worse than the position's own: a mid engine already squashes the back tyres down hard)
  if (c.awd) { c.awd.launch2wd = c.launch; c.launch = Math.max(c.launch, Math.min(CHASSIS.launchCap, c.drive)); }
  return (1 - CHASSIS.balanceLoss * ex) * (c.awd ? 1 + c.awd.latBonus : 1);
}

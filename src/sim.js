// Physics core: track, car spec and the time-stepped simulation.
// Pure: no DOM, safe to test in Node.
import { COST, G, RHO, KWH, TRACK, GRIP, BRAKE_HEAT, DRIVER, CORNER, EV, HYBRID, SIM, TYRE, UNSPRUNG, RIDE_STARS, ESC, TRACE_EVERY_M } from './tuning.js';
import { AERO_FIT } from './tuning.js'; // B05 aero
import * as body from './spec/body.js';
import * as power from './spec/power.js';
import * as driver from './spec/driver.js';
import * as wheels from './spec/wheels.js';
import * as brakes from './spec/brakes.js';
import * as suspension from './spec/suspension.js';
import * as aero from './spec/aero.js';
import * as extras from './spec/extras.js';
import * as chassis from './spec/chassis.js';
import { clamp, sm } from './util.js';

/* B23: every course helper takes the course (an entry of TRACKS), and leaves it out for the Hill circuit (TRACK).
   A course with laps (T.lap, m) repeats its hill every lap. */
export function trackH(x, T = TRACK) {
  const d = T.lap ? x % T.lap : x;
  return T.hillHeight * sm(clamp((d - T.climbStart) / T.rampLength, 0, 1)) - T.hillHeight * sm(clamp((d - T.descentStart) / T.rampLength, 0, 1));
}
export const trackGrade = (x, T = TRACK) => (trackH(x + 2, T) - trackH(x - 2, T)) / 4;

/* which way the road points at distance d, in radians (0 at the start; right bends add, left bends subtract) */
export const headingAt = (d, T = TRACK) => T.corners.reduce((h, k) => h + (k.dir === 'right' ? 1 : -1) * clamp(d - k.at, 0, k.len) / k.radius, 0);

/* index of the corner at distance x, or -1 on a straight */
export const cornerAt = (x, T = TRACK) => T.corners.findIndex(k => x >= k.at && x < k.at + k.len);

/* B22: tyre load. A tyre grips a little less per kilo the harder it is pressed down.
   m: car mass (kg), extraN: extra push down from downforce (N). Gives 1 at CORNER.refTireLoad kg per tyre,
   less for heavier cars, more for lighter ones (up to CORNER.maxLoadBonus). Bends, braking, launches and regen all use it. */
export function loadGrip(m, extraN = 0) {
  const perTyre = (m + extraN / G) / 4;
  return Math.min(CORNER.maxLoadBonus, Math.pow(CORNER.refTireLoad / perTyre, CORNER.loadSens));
}

/* B22: how many times more corner grip the tyres have with Fdf newtons of downforce on a car of m kg (1 = none).
   Worked out fresh from m every time, so a copy of the car with a new mass (the What if sweeps) can't go stale.
   Never below 1: pressing the tyres down never takes grip away. */
export const downGrip = (m, Fdf) => Fdf > 0 ? Math.max(1, (1 + Fdf / (m * G)) * loadGrip(m, Fdf) / loadGrip(m)) : 1;

/* Sideways grip limit, m/s². mu: tyre grip, m: car mass (kg), hcg: centre of mass height (m),
   k: suspension weight-transfer factor (see SUSP). track: left-to-right wheel distance (m, B13a's chassis). */
export function cornerGrip({ mu, m, hcg, k, track = CORNER.trackWidth }) {
  const load = loadGrip(m);
  const transfer = 1 - k * hcg / track;
  return mu * G * load * transfer;
}

/* Sideways push (m/s²) at which the car tips onto two wheels. hcg: centre of mass height (m),
   kRoll: how much the body leans (softer springs and thinner anti-roll bars lean more). track: left-to-right wheel distance (m, B13a). */
export const tipLimit = ({ hcg, kRoll, track = CORNER.trackWidth }) => G * (track / 2) / hcg * (1 - kRoll * CORNER.rollTip);

export const DEFAULT_DRIVER = { boldness: DRIVER.boldness, skill: 1 };

/* the corner speed the driver aims for, m/s. They respect whichever comes first:
   sliding or tipping, but a less skilled driver overestimates both.
   B05 aero: downforce grows with speed², so grip does too: v² = q × (1 + D v²), solved for v².
   B22: the tyres' share of that grows a little slower (loaded tyres grip less per kilo; tipping is geometry and
   keeps the full 1 + D v²), so the answer is found by halving: never above the B05 sum, which stays the ceiling. */
export function cornerSpeed(c, radius, drv = DEFAULT_DRIVER) {
  const misj = 1 + DRIVER.misjudge * (1 - drv.skill), q0 = drv.boldness * misj * radius;
  const q = q0 * Math.min(c.aLat, c.aTip), D = 0.5 * RHO * (c.ClA || 0) / (c.m * G);
  const v2max = q / Math.max(1 - q * D, AERO_FIT.cornerFloor);
  if (!D) return Math.sqrt(v2max);
  // the bend speed² the driver would aim for if the downforce were worth what it is at speed² v2
  const aim = v2 => { const s = D * v2; return q0 * Math.min(c.aLat * downGrip(c.m, s * c.m * G), c.aTip * (1 + s)); };
  if (aim(v2max) >= v2max) return Math.sqrt(v2max);
  if (!(aim(q) >= q)) return Math.sqrt(q); // can't happen (downGrip is never below 1), but never trust a halving without a start
  let lo = q, hi = v2max; // aim(lo) >= lo, aim(hi) < hi
  for (let i = 0; i < AERO_FIT.cornerSteps; i++) { const mid = 0.5 * (lo + hi); if (aim(mid) >= mid) lo = mid; else hi = mid; }
  return Math.sqrt(lo);
}

/* The spec pieces, in order. Each one's apply(state, spec) adds its own fields, mass items and costParts entry
   (contract: README "Contracts for adding features"). A new option area is a new piece plus one line here. */
const PIECES = [body, wheels, brakes, power, chassis, driver, suspension, aero, extras];
// Order matters: brakes need wheels' mu, suspension needs body's frameStiff, power's powerRide and wheels' r;
// extras (B07) adds to k, kRoll, acc, spinAdd and rideP, so it comes after suspension and power.
// chassis (B13a) needs body's A and power's picks, and scales A before anything else reads it.
// This order also adds the masses up in the same order as before the split, so the numbers match to the last digit.

/* state: {info, sys, power, size, wheel, tire, brake, susp, frame, panels, chassis}. power: null = the quick pick's parts.
   Runs the pieces, then works out the totals: m, hcg, aLat, aTip, ride, cost and t100. */
export function buildSpec(state) {
  // spinExtra: kg spinning in the wheels beyond a normal wheel's. spinAdd: changes to the spin limit. rideP: bumpiness points.
  const c = { massItems: [], costParts: { car: COST.base }, spinExtra: 0, spinAdd: 0, rideP: 0 };
  for (const piece of PIECES) piece.apply(state, c);
  // ride height: everything sitting on the springs moves down by drop (m); wheels and what hangs with them stay put
  if (c.drop) for (const it of c.massItems) if (!UNSPRUNG.includes(it.n)) it.h -= c.drop;
  // ride comfort: 5 stars, minus 2 for each bumpiness point (1 to 5 stars)
  c.ride = clamp(Math.round(RIDE_STARS.max - RIDE_STARS.perPoint * (c.rideP ?? 0)), 1, RIDE_STARS.max);
  c.m = c.massItems.reduce((x, it) => x + it.kg, 0);
  // B04: spinning mass. mi is the mass the car feels when speeding up or braking: spinning wheels count extra.
  c.mi = c.m + TYRE.spin * c.spinExtra;
  c.spinAt = CORNER.spinAt + c.spinAdd; // B04: ask the tyres for more than this share of their grip and the car spins
  // centre of mass height: each part's mass times its height, averaged
  c.hcg = c.massItems.reduce((x, it) => x + it.kg * it.h, 0) / c.m;
  // B22: the tyre load factor, worked out once: bends, braking, launches and regen all use it
  c.loadF = loadGrip(c.m); c.bdec = brakes.brakeDec(c);
  // B13a (chassis): the weight split, launch grip and balance; a car past the balance band loses some grip
  const balanceGrip = chassis.chassisTotals(c);
  c.aLat = cornerGrip(c) * balanceGrip; c.aTip = tipLimit(c);
  // the price tag, part by part ($)
  c.cost = Object.values(c.costParts).reduce((x, y) => x + y, 0);
  c.t100 = zeroTo100(c);
  return c;
}

/* turbo lag: how much of the full boost the engine gives at road speed v (m/s), 0 to 1 */
export const boost = (c, v) => c.boostV > 0 ? clamp(v / c.boostV, 0, 1) : 1;

/* one power source's push at speed v (N): limited by its force and by its power */
const pushOf = (P, F, Plow, Flow, b, v) => Math.min(Flow + (F - Flow) * b, (Plow + (P - Plow) * b) / Math.max(v, 2));

/* The force the power system can put down at speed v, N (before the tyres).
   fuel / batt: is there anything left in the tank / the hybrid's battery? */
export function pushAt(c, v, fuel = true, batt = true) {
  const b = boost(c, v), M = c.mot;
  if (!M) return fuel ? pushOf(c.Pmax, c.Fmax, c.Plow, c.Flow, b, v) : 0;
  const eng = fuel ? pushOf(c.Pmax - M.P, c.Fmax - M.F, c.Plow - M.P, c.Flow - M.F, b, v) : 0;
  return eng + (batt ? motorPush(c, v) : 0);
}
/* a hybrid's electric motor push at speed v, N */
export const motorPush = (c, v) => Math.min(c.mot.F, c.mot.P / Math.max(v, 2));

/* 0 to 100 km/h on flat road, flat out, s: the sim's own forces plus time lost changing gear.
   Infinity if the car never gets there. */
export function zeroTo100(c, dt = SIM.t100Step) {
  let v = 0, t = 0;
  while (v < 100 / 3.6) {
    const Fd = Math.min(pushAt(c, v), c.mu * c.launch * c.m * G * (c.loadF ?? 1)); // B13a: launch = the driven wheels' share of grip; B22: tyre load
    const a = (Fd - 0.5 * RHO * c.Cd * c.A * v * v - c.Crr * c.m * G) / (c.mi ?? c.m); // B04: spinning mass
    if (a <= 0 || t > SIM.t100Cap) return Infinity;
    v += a * dt; t += dt;
  }
  return t + c.shifts * c.shiftTime;
}

/* B23: track is the course (an entry of TRACKS); leave it out for the Hill circuit, which gives exactly the numbers from before B23 */
export class Sim {
  constructor(c, vt, onFinish, drv = DEFAULT_DRIVER, track = TRACK) {
    this.track = track; this.c = c; this.vt = vt; this.onFinish = onFinish; this.drv = drv; this.x = 0; this.v = 0; this.t = 0; this.E = c.E0;
    this.drag = 0; this.roll = 0; this.heat = 0; this.regenMech = 0; this.regenGain = 0; this.T = BRAKE_HEAT.ambient; this.maxT = BRAKE_HEAT.ambient; this.top = 0;
    this.P = 0; this.slow = 0; this.done = false; this.out = null; this.wheelAng = 0; this.air = 0; this.fade = 1; this.mode = '';
    this.scrub = 0; this.corner = -1; this.alat = 0; this.gripUse = 0; this.maxUse = 0; this.slides = 0; this.sliding = false; this.trial = !isFinite(vt); this.finishT = null; this.tipUse = 0; this.maxTip = 0; this.lastCorner = -1;
    this.slideAt = -1; // B13a: the first corner where the tyres slid
    this.cornerV = track.corners.map(() => Infinity);
    this.aimV = new Map(); // B22: the driver's target speed for each bend radius (m/s), worked out once: the car and the driver don't change during a drive
    this.trace = []; // speed samples for the trace, one every TRACE_EVERY_M metres: { v (m/s), mode }
    // a hybrid's battery (J), the work the engine and the motor did at the wheels (J), and when the battery ran flat
    this.B = c.mot ? c.mot.B0 : 0; this.We = 0; this.Wm = 0; this.flats = 0; this.flatX = null; this.wasFlat = false; this.t100 = null;
    // a hybrid's motor can't be stronger than its battery can feed (HYBRID.cRate), W
    this.motP = c.mot ? Math.min(c.mot.P, c.mot.kWh * HYBRID.cRate * 1000) : 0;
    this.accUsed = 0; // energy the pumps, fans and computers really got, J
    this.lowT = 0; // s the air suspension spent sunk low
    this.dfMax = 0; this.drsT = 0; this.drs = false; this.dragAero = 0; // B05 aero: peak downforce (N), DRS open time (s), is it open now, drag energy from the aero parts (J, part of drag)
    this.escT = 0; // B07: seconds stability control spent braking a slide
    this.awdJ = 0; // B21: energy the all-wheel-drive gears wasted, J (already inside the drivetrain loss; bookkeeping only)
    this.climbE0 = null; this.climbE1 = null; // B11: energy stored (J, both stores) at the foot of the hill and at its top. Bookkeeping only.
  }
  /* the engine's push at speed v, N: its own force and power limits (a hybrid's engine is the total minus the motor) */
  enginePush(v) {
    const c = this.c, M = c.mot, b = boost(c, v);
    return M ? pushOf(c.Pmax - M.P, c.Fmax - M.F, c.Plow - M.P, c.Flow - M.F, b, v) : pushOf(c.Pmax, c.Fmax, c.Plow, c.Flow, b, v);
  }
  /* a hybrid's motor push at speed v, N, limited by what its battery can feed */
  motorPush(v) { return Math.min(this.c.mot.F, this.motP / Math.max(v, 2)); }
  step(dt) {
    const c = this.c, T = this.track, STOP_X = T.length, v = this.v, gr = trackGrade(this.x, T), th = Math.atan(gr), sn = Math.sin(th), cs_ = Math.cos(th);
    const ci = cornerAt(this.x, T);
    // B05 aero: an active wing's flap opens on straights when not braking (less drag, less downforce).
    // Downforce presses the tyres down: more grip, a higher tip limit and more rolling resistance.
    const open = !!c.act && ci < 0 && this.mode !== 'brake' && this.mode !== 'regen';
    // air suspension sinks low above its speed, and the air pushes a little less (booked in drag, not dragAero)
    const low = !!c.airLow && v > c.airLow.at;
    const Cd = c.Cd + (open ? c.act.dCd : 0) + (low ? c.airLow.dCd : 0), dCdAero = (c.dCdAero || 0) + (open ? c.act.dCd : 0);
    const Fdf = 0.5 * RHO * (c.ClA || 0) * (open ? c.act.keep : 1) * v * v, share = Fdf / (c.m * G), lf = c.loadF ?? 1;
    // B22: downforce loads the tyres further, so each newton of it adds a little less grip (downGrip). Tipping is geometry: full share.
    const aLatV = c.aLat * downGrip(c.m, Fdf), aTipV = c.aTip * (1 + share);
    const Fdrag = 0.5 * RHO * Cd * c.A * v * v, Froll = v > 0.02 ? c.Crr * (c.m * G * cs_ + Fdf) : 0, Fgrade = c.m * G * sn;
    // cornering: sideways push needed, and tyre scrub it costs
    const alat = ci >= 0 ? v * v / T.corners[ci].radius : 0, use = alat / aLatV;
    let Fscrub = c.m * alat * CORNER.scrub * Math.min(use, 1);
    // B13a: the chassis balance sets slideScrub (nose-heavy cars plough and scrub more) and spinAt
    if (use > 1) { Fscrub += c.m * (alat - aLatV) * c.slideScrub; if (!this.sliding) { this.slides++; if (this.slideAt < 0) this.slideAt = ci; } this.sliding = true; }
    else this.sliding = false;
    // The driver. Skilled drivers feel fading brakes and plan with what they can really do now;
    // less skilled ones react late: they act on what they saw a moment ago, when everything was further away.
    const drv = this.drv, unskill = 1 - drv.skill;
    this.fade = clamp(1 - (this.T - (c.B.fadeStart ?? BRAKE_HEAT.fadeStart)) / BRAKE_HEAT.fadeSpan, BRAKE_HEAT.fadeMin, 1); // B06: each brake has its own fade start
    const bnow = c.bdec * (1 - (1 - this.fade) * drv.skill), late = DRIVER.reactSlow * unskill * v;
    const dist = STOP_X - this.x, aStop = Math.min(DRIVER.brakeUse, DRIVER.planBrake * drv.boldness / DRIVER.boldness) * bnow;
    let vt = Math.min(this.vt, Math.sqrt(Math.max(0, 2 * aStop * Math.max(dist + late - DRIVER.planMargin, 0))));
    if (dist < DRIVER.stopZone) vt = 0;
    for (const k of T.corners) { // slow down in time for each corner ahead
      if (this.x >= k.at + k.len) continue;
      let vk = this.aimV.get(k.radius);
      if (vk === undefined) { vk = cornerSpeed(c, k.radius, drv); this.aimV.set(k.radius, vk); }
      const d = k.at - this.x + late;
      vt = Math.min(vt, d <= 0 ? vk : Math.sqrt(vk * vk + 2 * aStop * Math.max(d - CORNER.cornerMargin, 0)));
    }
    let aCmd = clamp(DRIVER.gain * (vt - v), -c.bdec * DRIVER.brakeUse, this.trial ? DRIVER.trialAccel : DRIVER.maxAccel);
    const aReq = v * v / (2 * Math.max(dist + late - DRIVER.panicMargin, 0.5));
    if (v > 0.5 && aReq > DRIVER.panicAt * bnow) aCmd = -Math.min(c.bdec * DRIVER.brakeUse, aReq * DRIVER.panicGain + DRIVER.panicExtra);
    let Fneed = c.mi * aCmd + Fdrag + Froll + Fscrub + Fgrade; // B04: mi, spinning wheels need extra push to speed up
    // accessories run first: from the fuel tank (or main battery), then from a hybrid's own battery
    const accJ = c.acc * dt, accFuel = Math.min(accJ, Math.max(this.E, 0)), accBatt = c.mot ? Math.min(accJ - accFuel, Math.max(this.B, 0)) : 0;
    const Eleft = this.E - accFuel, Bleft = this.B - accBatt;
    const fuel = Eleft > SIM.storeEmpty, batt = !!c.mot && Bleft > SIM.storeEmpty;
    let Fd = 0, Fe = 0, Fm = 0, Freg = 0, Ffric = 0;
    if (Fneed > 0) {
      // turbo lag, an empty tank or battery, and the tyres (all-wheel drive can use more of their grip)
      const FeMax = fuel ? this.enginePush(v) : 0, FmMax = batt ? this.motorPush(v) : 0;
      Fd = Math.min(Fneed, FeMax + FmMax, c.mu * c.launch * c.m * G * cs_ * lf); // B13a: launch (pushing), drive stays for regen; B22: tyre load
      // a hybrid's motor works first, from its battery; the engine does the rest
      Fm = Math.min(Fd, FmMax); Fe = Fd - Fm;
    } else {
      const need = -Fneed;
      const grip = c.mu * c.drive * c.m * G * cs_ * lf; // B22: tyre load
      // a hybrid with its own battery regens through its motor, into that battery
      if (c.mot) { if (v > 1 && this.B < c.mot.B0) Freg = Math.min(need, this.motP * GRIP.regenPower / Math.max(v, 2), grip); }
      else if (c.regen > 0 && v > 1 && this.E < c.E0) Freg = Math.min(need, c.Pmax * GRIP.regenPower / Math.max(v, 2), grip);
      Ffric = Math.min(need - Freg, c.bdec * c.m * this.fade);
    }
    // B07 stability control: while sliding, cut the power and brake the slide back.
    // The extra braking is in Ffric, so it's booked as brake heat and warms the brakes.
    if (c.esc && use > 1) {
      Fd = 0; Fe = 0; Fm = 0;
      const extra = Math.min(c.m * (alat - aLatV) * ESC.brake, c.bdec * c.m * this.fade - Ffric);
      if (extra > 0) { Ffric += extra; this.escT += dt; }
    }
    const move = F => { // new speed and average speed this step for a drive push F
      const vn = Math.max(0, v + (F - Fdrag - Froll - Fscrub - Fgrade - Freg - Ffric) / c.mi * dt); // B04: mi
      return [vn, 0.5 * (v + vn)];
    };
    let [vn, vm] = move(Fd);
    // Can the stores pay for this push? If the battery runs out this step, the engine may take over,
    // but only up to its own limits and only while there's fuel. Less push means less speed, so the
    // smaller bill always fits.
    if (Fd > 0 && vm > 0) {
      if (c.mot && Fm > 0) {
        const FmPay = Math.max(Bleft, 0) * c.mot.eff / (vm * dt);
        if (Fm > FmPay) { const FeMax = fuel ? this.enginePush(v) : 0; Fe = Math.min(Fe + Fm - FmPay, FeMax); Fm = FmPay; }
      }
      Fe = Math.min(Fe, Math.max(Eleft, 0) * c.eff / (vm * dt));
      if (Fe + Fm < Fd) { Fd = Fe + Fm; [vn, vm] = move(Fd); }
    }
    const dx = vn * dt;
    if (low) this.lowT += dt;
    if (this.t100 === null && vn >= 100 / 3.6) this.t100 = this.t + dt * (100 / 3.6 - v) / Math.max(vn - v, 1e-9);
    if (this.finishT === null && this.x + dx >= T.finish) this.finishT = this.t + dt * (T.finish - this.x) / Math.max(dx, 1e-9);
    this.x += dx; this.v = vn; this.t += dt;
    const Pm = Fm * vm, Pe = Fe * vm; this.P = Pm + Pe;
    if (c.awd) this.awdJ += (Pe / c.eff + (c.mot ? Pm / c.mot.eff : 0)) * c.awd.loss * dt; // B21: what the stores paid beyond the same push without the extra gears
    this.We += Pe * dt; this.Wm += Pm * dt; this.accUsed += accFuel + accBatt;
    if (c.mot) this.B = Math.max(0, Bleft - Pm / c.mot.eff * dt);
    this.E = Math.max(0, Eleft - Pe / c.eff * dt);
    this.drag += Fdrag * vm * dt; this.dragAero += 0.5 * RHO * dCdAero * c.A * v * v * vm * dt; this.roll += Froll * vm * dt; this.scrub += Fscrub * vm * dt;
    this.corner = ci; this.alat = alat; this.gripUse = use; this.maxUse = Math.max(this.maxUse, use);
    if (ci >= 0) { this.cornerV[ci] = Math.min(this.cornerV[ci], vn); this.lastCorner = ci; }
    // tyres can only push sideways as hard as their grip allows; past the tip limit the car rolls
    this.tipUse = Math.min(alat, aLatV) / aTipV;
    this.drs = open; if (open) this.drsT += dt; this.dfMax = Math.max(this.dfMax, Fdf); // B05 aero
    this.maxTip = Math.max(this.maxTip, this.tipUse);
    const Qh = Ffric * vm * dt; this.heat += Qh;
    const rm = Freg * vm * dt; this.regenMech += rm; const rg = rm * c.regen; this.regenGain += rg;
    if (c.mot) {
      this.B = Math.min(c.mot.B0, this.B + rg);
      const flat = this.B <= SIM.storeEmpty;
      if (flat && !this.wasFlat) { this.flats++; if (this.flatX === null) this.flatX = this.x; }
      this.wasFlat = flat;
    } else this.E = Math.min(c.E0, this.E + rg);
    this.T += Qh / c.B.C - (this.T - BRAKE_HEAT.ambient) * (c.B.k0 + c.B.k1 * vm) * dt; this.maxT = Math.max(this.maxT, this.T);
    // B11: note the stored energy at the foot of the hill and at the top, to count what the climb cost
    if (this.climbE0 === null && this.x >= T.climbStart) this.climbE0 = this.E + this.B;
    if (this.climbE1 === null && this.x >= T.climbStart + T.rampLength) this.climbE1 = this.E + this.B;
    this.top = Math.max(this.top, vn); this.wheelAng += vn * dt / c.r; this.air += vn * dt;
    this.mode = Freg > 50 ? 'regen' : (Ffric > 50 ? 'brake' : (Fd > 50 ? 'drive' : 'coast'));
    while (Math.floor(this.x / TRACE_EVERY_M) > this.trace.length) this.trace.push({ v: vn, mode: this.mode }); // record only
    // end checks
    if (this.tipUse > 1) { this.finish('rolled', vn); return; }
    if (use > c.spinAt) { this.finish('spun', vn); return; } // B04: per-car spin limit; B13a adds the chassis balance
    if (this.x >= STOP_X) { this.x = STOP_X; this.finish(vn > 0.8 ? 'crash' : 'stopped', vn); return; }
    if (this.t > 20 && vn < 0.1 && this.x > STOP_X - 40) { this.finish('stopped', 0); return; }
    if (this.E <= SIM.storeEmpty && (!c.mot || this.B <= SIM.storeEmpty) && vn < 0.1) { this.slow += dt; if (this.slow > 2) { this.finish('empty', 0); return; } }
    else if (vn < 0.25 && this.t > 6 && this.x < STOP_X - 40) { this.slow += dt; if (this.slow > 12) { this.finish('stuck', 0); return; } }
    else this.slow = 0;
    if (this.t > T.maxTime) this.finish('slow', 0);
  }
  finish(kind, vImpact) {
    const c = this.c, STOP_X = this.track.length; this.done = true;
    // energy taken out of the fuel tank (or main battery) and out of a hybrid's own battery, J
    const fuel = Math.max(0, c.E0 - Math.max(this.E, 0)), batt = c.mot ? c.mot.B0 - this.B : 0, net = fuel + batt, dist = this.x;
    const loss = Math.max(0, net - this.drag - this.roll - this.scrub - this.heat);
    this.out = {
      kind, vImpact, t: this.t, dist, avg: this.t > 0 ? dist / this.t : 0, top: this.top, net, whkm: dist > 50 ? net / 3600 / (dist / 1000) : 0,
      range: net > 0 ? c.E0 / net * dist / 1000 : 0, drag: this.drag, roll: this.roll, scrub: this.scrub, heat: this.heat, loss, regen: this.regenGain, maxT: this.maxT, left: STOP_X - dist,
      trial: this.trial, finishT: this.finishT, fillCost: fuel / KWH * c.price + batt / KWH * EV.price, fuel, batt, flats: this.flats, flatX: this.flatX, tyreWear: c.tyre.cost * dist / (c.tyre.life * 1000) /* B04: $ of rubber worn off */, t100: this.t100, lowT: this.lowT, maxUse: this.maxUse, maxTip: this.maxTip, slides: this.slides, corner: this.lastCorner, cornerV: this.cornerV.map(v => isFinite(v) ? v : 0), trace: this.trace.slice(),
      escT: this.escT, accUsed: this.accUsed, // B07 extras
      dfMax: this.dfMax, drsT: this.drsT, dragAero: this.dragAero, // B05 aero
      climbWh: this.climbE1 === null ? null : (this.climbE0 - this.climbE1) / 3600 // B11: Wh taken from the stores on the climb, null if it never got to the top
    };
    this.out.awdWh = this.awdJ / 3600; // B21: Wh the all-wheel-drive gears wasted
    this.out.slideAt = this.slideAt; // B13a: where it first slid (for the understeer note)
    this.out.course = this.track.id; // B23: which course ('hill', 'speedway' or 'endurance')
    if (this.onFinish) this.onFinish(this);
  }
}

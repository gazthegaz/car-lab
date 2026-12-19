// Physics core: track, car spec and the time-stepped simulation.
// Pure: no DOM, safe to test in Node.
import { MATERIAL, COST, G, RHO, KWH, STOP_X, TRACK, MASS, ROLLING, GRIP, BRAKE_HEAT, DRIVER, CORNER, SYS, WHEEL, TIRE, BRAKE, SUSP } from './tuning.js';
import { clamp, sm } from './util.js';

export const trackH = x => TRACK.hillHeight * sm(clamp((x - TRACK.climbStart) / TRACK.rampLength, 0, 1)) - TRACK.hillHeight * sm(clamp((x - TRACK.descentStart) / TRACK.rampLength, 0, 1));
export const trackGrade = x => (trackH(x + 2) - trackH(x - 2)) / 4;

/* which way the road points at distance d, in radians (0 at the start; right bends add, left bends subtract) */
export const headingAt = d => TRACK.corners.reduce((h, k) => h + (k.dir === 'right' ? 1 : -1) * clamp(d - k.at, 0, k.len) / k.radius, 0);

/* index of the corner at distance x, or -1 on a straight */
export const cornerAt = x => TRACK.corners.findIndex(k => x >= k.at && x < k.at + k.len);

/* Sideways grip limit, m/s². mu: tyre grip, m: car mass (kg), hcg: centre of mass height (m),
   k: suspension weight-transfer factor (see SUSP). */
export function cornerGrip({ mu, m, hcg, k }) {
  const load = Math.min(CORNER.maxLoadBonus, Math.pow(CORNER.refTireLoad / (m / 4), CORNER.loadSens));
  const transfer = 1 - k * hcg / CORNER.trackWidth;
  return mu * G * load * transfer;
}

/* Sideways push (m/s²) at which the car tips onto two wheels. hcg: centre of mass height (m),
   k: suspension weight-transfer factor (softer leans more). */
export const tipLimit = ({ hcg, k }) => G * (CORNER.trackWidth / 2) / hcg * (1 - k * CORNER.rollTip);

export const DEFAULT_DRIVER = { boldness: DRIVER.boldness, skill: 1 };

/* the corner speed the driver aims for, m/s. They respect whichever comes first:
   sliding or tipping, but a less skilled driver overestimates both. */
export function cornerSpeed(c, radius, drv = DEFAULT_DRIVER) {
  const believed = Math.min(c.aLat, c.aTip) * (1 + DRIVER.misjudge * (1 - drv.skill));
  return Math.sqrt(drv.boldness * believed * radius);
}

/* state: {info, sys, size, wheel, tire, brake, susp} */
export function buildSpec(state) {
  const a = state.info, S = SYS[state.sys], W = WHEEL[state.wheel], T = TIRE[state.tire], B = BRAKE[state.brake], Su = SUSP[state.susp ?? 'sport'];
  const capKWh = S.cap * state.size / 100;
  const Fr = MATERIAL[state.frame ?? 'steel'], Pa = MATERIAL[state.panels ?? 'steel'];
  const frameM = MASS.frame * Fr.mul, panelM = MASS.bodyPerArea * a.area * Pa.mul;
  const bodyM = MASS.interior + frameM + panelM, wheelM = 4 * (MASS.wheelBase + MASS.wheelPerRadius * (W.r - MASS.wheelRefRadius)), storeM = capKWh * S.mk;
  const m = bodyM + wheelM + S.pt + storeM + MASS.driver + Su.mass;
  // centre of mass height: each part's mass times its height, averaged
  const hcg = (bodyM * (CORNER.clearance + CORNER.bodyCg * a.H) + (wheelM + Su.mass) * W.r + S.pt * CORNER.powertrainHeight +
    storeM * S.storeH + MASS.driver * CORNER.seatHeight) / m;
  const k = Su.k - Fr.stiff; // a stiff frame helps the suspension
  const aLat = cornerGrip({ mu: T.mu, m, hcg, k }), aTip = tipLimit({ hcg, k });
  // the price tag, part by part ($)
  const costParts = {
    car: COST.base, frame: frameM * Fr.costPerKg, panels: panelM * Pa.costPerKg,
    power: S.cost + S.costPerKWh * capKWh, wheels: W.cost + T.cost, brakes: B.cost, suspension: Su.cost
  };
  const cost = Object.values(costParts).reduce((x, y) => x + y, 0);
  return {
    m, Cd: a.Cd, A: a.A, Crr: T.crr * Math.pow(ROLLING.refRadius / W.r, ROLLING.exponent), mu: T.mu, r: W.r, S, B, capKWh, E0: capKWh * KWH,
    Pmax: S.P * 1000, Fmax: S.F, eff: S.eff, regen: S.regen, acc: S.acc * 1000, bdec: Math.min(B.dec, T.mu * G * GRIP.brakeLimit), storeM, Su, hcg, aLat, aTip, frameM, panelM, costParts, cost, price: S.price
  };
}

export class Sim {
  constructor(c, vt, onFinish, drv = DEFAULT_DRIVER) {
    this.c = c; this.vt = vt; this.onFinish = onFinish; this.drv = drv; this.x = 0; this.v = 0; this.t = 0; this.E = c.E0;
    this.drag = 0; this.roll = 0; this.heat = 0; this.regenMech = 0; this.regenGain = 0; this.T = BRAKE_HEAT.ambient; this.maxT = BRAKE_HEAT.ambient; this.top = 0;
    this.P = 0; this.slow = 0; this.done = false; this.out = null; this.wheelAng = 0; this.air = 0; this.fade = 1; this.mode = '';
    this.scrub = 0; this.corner = -1; this.alat = 0; this.gripUse = 0; this.maxUse = 0; this.slides = 0; this.sliding = false; this.trial = !isFinite(vt); this.finishT = null; this.tipUse = 0; this.maxTip = 0; this.lastCorner = -1;
    this.cornerV = TRACK.corners.map(() => Infinity);
  }
  step(dt) {
    const c = this.c, v = this.v, gr = trackGrade(this.x), th = Math.atan(gr), sn = Math.sin(th), cs_ = Math.cos(th);
    const Fdrag = 0.5 * RHO * c.Cd * c.A * v * v, Froll = v > 0.02 ? c.Crr * c.m * G * cs_ : 0, Fgrade = c.m * G * sn;
    // cornering: sideways push needed, and tyre scrub it costs
    const ci = cornerAt(this.x), alat = ci >= 0 ? v * v / TRACK.corners[ci].radius : 0, use = alat / c.aLat;
    let Fscrub = c.m * alat * CORNER.scrub * Math.min(use, 1);
    if (use > 1) { Fscrub += c.m * (alat - c.aLat) * CORNER.slideScrub; if (!this.sliding) this.slides++; this.sliding = true; }
    else this.sliding = false;
    // The driver. Skilled drivers feel fading brakes and plan with what they can really do now;
    // less skilled ones react late: they act on what they saw a moment ago, when everything was further away.
    const drv = this.drv, unskill = 1 - drv.skill;
    this.fade = clamp(1 - (this.T - BRAKE_HEAT.fadeStart) / BRAKE_HEAT.fadeSpan, BRAKE_HEAT.fadeMin, 1);
    const bnow = c.bdec * (1 - (1 - this.fade) * drv.skill), late = DRIVER.reactSlow * unskill * v;
    const dist = STOP_X - this.x, aStop = Math.min(DRIVER.brakeUse, DRIVER.planBrake * drv.boldness / DRIVER.boldness) * bnow;
    let vt = Math.min(this.vt, Math.sqrt(Math.max(0, 2 * aStop * Math.max(dist + late - DRIVER.planMargin, 0))));
    if (dist < DRIVER.stopZone) vt = 0;
    for (const k of TRACK.corners) { // slow down in time for each corner ahead
      if (this.x >= k.at + k.len) continue;
      const vk = cornerSpeed(c, k.radius, drv), d = k.at - this.x + late;
      vt = Math.min(vt, d <= 0 ? vk : Math.sqrt(vk * vk + 2 * aStop * Math.max(d - CORNER.cornerMargin, 0)));
    }
    let aCmd = clamp(DRIVER.gain * (vt - v), -c.bdec * DRIVER.brakeUse, this.trial ? DRIVER.trialAccel : DRIVER.maxAccel);
    const aReq = v * v / (2 * Math.max(dist + late - DRIVER.panicMargin, 0.5));
    if (v > 0.5 && aReq > DRIVER.panicAt * bnow) aCmd = -Math.min(c.bdec * DRIVER.brakeUse, aReq * DRIVER.panicGain + DRIVER.panicExtra);
    let Fneed = c.m * aCmd + Fdrag + Froll + Fscrub + Fgrade;
    let Fd = 0, Freg = 0, Ffric = 0;
    if (Fneed > 0) {
      let av = Math.min(c.Fmax, c.Pmax / Math.max(v, 2), c.mu * GRIP.driveShare * c.m * G * cs_);
      if (this.E <= 0) av = 0;
      Fd = Math.min(Fneed, av);
    } else {
      const need = -Fneed;
      if (c.regen > 0 && v > 1 && this.E < c.E0) Freg = Math.min(need, c.Pmax * GRIP.regenPower / Math.max(v, 2), c.mu * GRIP.driveShare * c.m * G * cs_);
      Ffric = Math.min(need - Freg, c.bdec * c.m * this.fade);
    }
    const Fnet = Fd - Fdrag - Froll - Fscrub - Fgrade - Freg - Ffric;
    let vn = Math.max(0, v + Fnet / c.m * dt);
    if (v === 0 && Fnet < 0) vn = 0;
    const dx = vn * dt, vm = 0.5 * (v + vn);
    if (this.finishT === null && this.x + dx >= TRACK.finish) this.finishT = this.t + dt * (TRACK.finish - this.x) / Math.max(dx, 1e-9);
    this.x += dx; this.v = vn; this.t += dt;
    const Pw = Fd * vm; this.P = Pw;
    this.E -= (Pw / c.eff * dt) + c.acc * dt;
    this.drag += Fdrag * vm * dt; this.roll += Froll * vm * dt; this.scrub += Fscrub * vm * dt;
    this.corner = ci; this.alat = alat; this.gripUse = use; this.maxUse = Math.max(this.maxUse, use);
    if (ci >= 0) { this.cornerV[ci] = Math.min(this.cornerV[ci], vn); this.lastCorner = ci; }
    // tyres can only push sideways as hard as their grip allows; past the tip limit the car rolls
    this.tipUse = Math.min(alat, c.aLat) / c.aTip; this.maxTip = Math.max(this.maxTip, this.tipUse);
    const Qh = Ffric * vm * dt; this.heat += Qh;
    const rm = Freg * vm * dt; this.regenMech += rm; const rg = rm * c.regen; this.regenGain += rg; this.E = Math.min(c.E0, this.E + rg);
    this.T += Qh / c.B.C - (this.T - BRAKE_HEAT.ambient) * (c.B.k0 + c.B.k1 * vm) * dt; this.maxT = Math.max(this.maxT, this.T);
    this.top = Math.max(this.top, vn); this.wheelAng += vn * dt / c.r; this.air += vn * dt;
    this.mode = Freg > 50 ? 'regen' : (Ffric > 50 ? 'brake' : (Fd > 50 ? 'drive' : 'coast'));
    // end checks
    if (this.tipUse > 1) { this.finish('rolled', vn); return; }
    if (use > CORNER.spinAt) { this.finish('spun', vn); return; }
    if (this.x >= STOP_X) { this.x = STOP_X; this.finish(vn > 0.8 ? 'crash' : 'stopped', vn); return; }
    if (this.t > 20 && vn < 0.1 && this.x > STOP_X - 40) { this.finish('stopped', 0); return; }
    if (this.E <= 0 && vn < 0.1) { this.slow += dt; if (this.slow > 2) { this.finish('empty', 0); return; } }
    else if (vn < 0.25 && this.t > 6 && this.x < STOP_X - 40) { this.slow += dt; if (this.slow > 12) { this.finish('stuck', 0); return; } }
    else this.slow = 0;
    if (this.t > 1500) this.finish('slow', 0);
  }
  finish(kind, vImpact) {
    const c = this.c; this.done = true;
    const net = Math.max(0, c.E0 - Math.max(this.E, 0)), dist = this.x;
    const loss = Math.max(0, net - this.drag - this.roll - this.scrub - this.heat);
    this.out = {
      kind, vImpact, t: this.t, dist, avg: this.t > 0 ? dist / this.t : 0, top: this.top, net, whkm: dist > 50 ? net / 3600 / (dist / 1000) : 0,
      range: net > 0 ? c.E0 / net * dist / 1000 : 0, drag: this.drag, roll: this.roll, scrub: this.scrub, heat: this.heat, loss, regen: this.regenGain, maxT: this.maxT, left: STOP_X - dist,
      trial: this.trial, finishT: this.finishT, fillCost: net / KWH * c.price, maxUse: this.maxUse, maxTip: this.maxTip, slides: this.slides, corner: this.lastCorner, cornerV: this.cornerV.map(v => isFinite(v) ? v : 0)
    };
    if (this.onFinish) this.onFinish(this);
  }
}

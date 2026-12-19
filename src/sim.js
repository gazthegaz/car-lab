// Physics core: track, car spec and the time-stepped simulation.
// Pure: no DOM, safe to test in Node.
import { G, RHO, KWH, STOP_X, TRACK, MASS, ROLLING, GRIP, BRAKE_HEAT, DRIVER, CORNER, SYS, WHEEL, TIRE, BRAKE, SUSP } from './tuning.js';
import { clamp, sm } from './util.js';

export const trackH = x => TRACK.hillHeight * sm(clamp((x - TRACK.climbStart) / TRACK.rampLength, 0, 1)) - TRACK.hillHeight * sm(clamp((x - TRACK.descentStart) / TRACK.rampLength, 0, 1));
export const trackGrade = x => (trackH(x + 2) - trackH(x - 2)) / 4;

/* index of the corner at distance x, or -1 on a straight */
export const cornerAt = x => TRACK.corners.findIndex(k => x >= k.at && x < k.at + k.len);

/* Sideways grip limit, m/s². mu: tyre grip, m: car mass (kg), hcg: centre of mass height (m),
   k: suspension weight-transfer factor (see SUSP). */
export function cornerGrip({ mu, m, hcg, k }) {
  const load = Math.min(CORNER.maxLoadBonus, Math.pow(CORNER.refTireLoad / (m / 4), CORNER.loadSens));
  const transfer = 1 - k * hcg / CORNER.trackWidth;
  return mu * G * load * transfer;
}

/* fastest speed the test driver takes a corner of this radius, m/s */
export const cornerSpeed = (c, radius) => Math.sqrt(CORNER.driverUse * c.aLat * radius);

/* state: {info, sys, size, wheel, tire, brake, susp} */
export function buildSpec(state) {
  const a = state.info, S = SYS[state.sys], W = WHEEL[state.wheel], T = TIRE[state.tire], B = BRAKE[state.brake], Su = SUSP[state.susp ?? 'sport'];
  const capKWh = S.cap * state.size / 100;
  const bodyM = MASS.bodyBase + MASS.bodyPerArea * a.area, wheelM = 4 * (MASS.wheelBase + MASS.wheelPerRadius * (W.r - MASS.wheelRefRadius)), storeM = capKWh * S.mk;
  const m = bodyM + wheelM + S.pt + storeM + MASS.driver + Su.mass;
  // centre of mass height: each part's mass times its height, averaged
  const hcg = (bodyM * (CORNER.clearance + CORNER.bodyCg * a.H) + (wheelM + Su.mass) * W.r + S.pt * CORNER.powertrainHeight +
    storeM * S.storeH + MASS.driver * CORNER.seatHeight) / m;
  const aLat = cornerGrip({ mu: T.mu, m, hcg, k: Su.k });
  return {
    m, Cd: a.Cd, A: a.A, Crr: T.crr * Math.pow(ROLLING.refRadius / W.r, ROLLING.exponent), mu: T.mu, r: W.r, S, B, capKWh, E0: capKWh * KWH,
    Pmax: S.P * 1000, Fmax: S.F, eff: S.eff, regen: S.regen, acc: S.acc * 1000, bdec: Math.min(B.dec, T.mu * G * GRIP.brakeLimit), storeM, Su, hcg, aLat
  };
}

export class Sim {
  constructor(c, vt, onFinish) {
    this.c = c; this.vt = vt; this.onFinish = onFinish; this.x = 0; this.v = 0; this.t = 0; this.E = c.E0;
    this.drag = 0; this.roll = 0; this.heat = 0; this.regenMech = 0; this.regenGain = 0; this.T = BRAKE_HEAT.ambient; this.maxT = BRAKE_HEAT.ambient; this.top = 0;
    this.P = 0; this.slow = 0; this.done = false; this.out = null; this.wheelAng = 0; this.air = 0; this.fade = 1; this.mode = '';
    this.scrub = 0; this.corner = -1; this.alat = 0; this.gripUse = 0; this.maxUse = 0; this.slides = 0; this.sliding = false;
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
    // the driver feels fading brakes and plans with what they can really do now
    this.fade = clamp(1 - (this.T - BRAKE_HEAT.fadeStart) / BRAKE_HEAT.fadeSpan, BRAKE_HEAT.fadeMin, 1);
    const bnow = c.bdec * this.fade;
    const dist = STOP_X - this.x, aStop = DRIVER.planBrake * bnow;
    let vt = Math.min(this.vt, Math.sqrt(Math.max(0, 2 * aStop * Math.max(dist - DRIVER.planMargin, 0))));
    if (dist < DRIVER.stopZone) vt = 0;
    for (const k of TRACK.corners) { // slow down in time for each corner ahead
      if (this.x >= k.at + k.len) continue;
      const vk = cornerSpeed(c, k.radius), d = k.at - this.x;
      vt = Math.min(vt, d <= 0 ? vk : Math.sqrt(vk * vk + 2 * aStop * Math.max(d - CORNER.cornerMargin, 0)));
    }
    let aCmd = clamp(DRIVER.gain * (vt - v), -c.bdec * DRIVER.brakeUse, DRIVER.maxAccel);
    const aReq = v * v / (2 * Math.max(dist - DRIVER.panicMargin, 0.5));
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
    this.x += dx; this.v = vn; this.t += dt;
    const Pw = Fd * vm; this.P = Pw;
    this.E -= (Pw / c.eff * dt) + c.acc * dt;
    this.drag += Fdrag * vm * dt; this.roll += Froll * vm * dt; this.scrub += Fscrub * vm * dt;
    this.corner = ci; this.alat = alat; this.gripUse = use; this.maxUse = Math.max(this.maxUse, use);
    if (ci >= 0) this.cornerV[ci] = Math.min(this.cornerV[ci], vn);
    const Qh = Ffric * vm * dt; this.heat += Qh;
    const rm = Freg * vm * dt; this.regenMech += rm; const rg = rm * c.regen; this.regenGain += rg; this.E = Math.min(c.E0, this.E + rg);
    this.T += Qh / c.B.C - (this.T - BRAKE_HEAT.ambient) * (c.B.k0 + c.B.k1 * vm) * dt; this.maxT = Math.max(this.maxT, this.T);
    this.top = Math.max(this.top, vn); this.wheelAng += vn * dt / c.r; this.air += vn * dt;
    this.mode = Freg > 50 ? 'regen' : (Ffric > 50 ? 'brake' : (Fd > 50 ? 'drive' : 'coast'));
    // end checks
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
      maxUse: this.maxUse, slides: this.slides, cornerV: this.cornerV.map(v => isFinite(v) ? v : 0)
    };
    if (this.onFinish) this.onFinish(this);
  }
}

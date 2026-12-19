// Physics core: track, car spec and the time-stepped simulation.
// Pure: no DOM, safe to test in Node.
import { G, RHO, KWH, STOP_X, SYS, WHEEL, TIRE, BRAKE } from './parts.js';
import { clamp, sm } from './util.js';

export const trackH = x => 45 * sm(clamp((x - 700) / 800, 0, 1)) - 45 * sm(clamp((x - 2000) / 800, 0, 1));
export const trackGrade = x => (trackH(x + 2) - trackH(x - 2)) / 4;

/* state: {info, sys, size, wheel, tire, brake} */
export function buildSpec(state) {
  const a = state.info, S = SYS[state.sys], W = WHEEL[state.wheel], T = TIRE[state.tire], B = BRAKE[state.brake];
  const capKWh = S.cap * state.size / 100;
  const bodyM = 300 + 160 * a.area, wheelM = 4 * (9 + 45 * (W.r - 0.28)), storeM = capKWh * S.mk;
  const m = bodyM + wheelM + S.pt + storeM + 75;
  return {
    m, Cd: a.Cd, A: a.A, Crr: T.crr * Math.pow(0.33 / W.r, 0.3), mu: T.mu, r: W.r, S, B, capKWh, E0: capKWh * KWH,
    Pmax: S.P * 1000, Fmax: S.F, eff: S.eff, regen: S.regen, acc: S.acc * 1000, bdec: Math.min(B.dec, T.mu * G * 0.95), storeM
  };
}

export class Sim {
  constructor(c, vt, onFinish) {
    this.c = c; this.vt = vt; this.onFinish = onFinish; this.x = 0; this.v = 0; this.t = 0; this.E = c.E0;
    this.drag = 0; this.roll = 0; this.heat = 0; this.regenMech = 0; this.regenGain = 0; this.T = 20; this.maxT = 20; this.top = 0;
    this.P = 0; this.slow = 0; this.done = false; this.out = null; this.wheelAng = 0; this.air = 0; this.fade = 1; this.mode = '';
  }
  step(dt) {
    const c = this.c, v = this.v, gr = trackGrade(this.x), th = Math.atan(gr), sn = Math.sin(th), cs_ = Math.cos(th);
    const Fdrag = 0.5 * RHO * c.Cd * c.A * v * v, Froll = v > 0.02 ? c.Crr * c.m * G * cs_ : 0, Fgrade = c.m * G * sn;
    const dist = STOP_X - this.x, aStop = 0.5 * c.bdec;
    let vt = Math.min(this.vt, Math.sqrt(Math.max(0, 2 * aStop * Math.max(dist - 12, 0))));
    if (dist < 14) vt = 0;
    let aCmd = clamp(3 * (vt - v), -c.bdec * 0.95, 3.0);
    const aReq = v * v / (2 * Math.max(dist - 8, 0.5));
    if (v > 0.5 && aReq > 0.6 * c.bdec) aCmd = -Math.min(c.bdec * 0.95, aReq * 1.15 + 0.3);
    let Fneed = c.m * aCmd + Fdrag + Froll + Fgrade;
    let Fd = 0, Freg = 0, Ffric = 0;
    this.fade = clamp(1 - (this.T - 300) / 400, 0.35, 1);
    if (Fneed > 0) {
      let av = Math.min(c.Fmax, c.Pmax / Math.max(v, 2), c.mu * 0.6 * c.m * G * cs_);
      if (this.E <= 0) av = 0;
      Fd = Math.min(Fneed, av);
    } else {
      const need = -Fneed;
      if (c.regen > 0 && v > 1 && this.E < c.E0) Freg = Math.min(need, c.Pmax * 0.6 / Math.max(v, 2), c.mu * 0.6 * c.m * G * cs_);
      Ffric = Math.min(need - Freg, c.bdec * c.m * this.fade);
    }
    const Fnet = Fd - Fdrag - Froll - Fgrade - Freg - Ffric;
    let vn = Math.max(0, v + Fnet / c.m * dt);
    if (v === 0 && Fnet < 0) vn = 0;
    const dx = vn * dt, vm = 0.5 * (v + vn);
    this.x += dx; this.v = vn; this.t += dt;
    const Pw = Fd * vm; this.P = Pw;
    this.E -= (Pw / c.eff * dt) + c.acc * dt;
    this.drag += Fdrag * vm * dt; this.roll += Froll * vm * dt;
    const Qh = Ffric * vm * dt; this.heat += Qh;
    const rm = Freg * vm * dt; this.regenMech += rm; const rg = rm * c.regen; this.regenGain += rg; this.E = Math.min(c.E0, this.E + rg);
    this.T += Qh / c.B.C - (this.T - 20) * (c.B.k0 + c.B.k1 * vm) * dt; this.maxT = Math.max(this.maxT, this.T);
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
    const loss = Math.max(0, net - this.drag - this.roll - this.heat);
    this.out = {
      kind, vImpact, t: this.t, dist, avg: this.t > 0 ? dist / this.t : 0, top: this.top, net, whkm: dist > 50 ? net / 3600 / (dist / 1000) : 0,
      range: net > 0 ? c.E0 / net * dist / 1000 : 0, drag: this.drag, roll: this.roll, heat: this.heat, loss, regen: this.regenGain, maxT: this.maxT, left: STOP_X - dist
    };
    if (this.onFinish) this.onFinish(this);
  }
}

// Turns part picks into the numbers the physics needs. Pure: no DOM.
import * as T from './tuning.js';
const sum = (parts, f) => parts.reduce((a, p) => a + (p[f] || 0), 0);

/* Expands legacy/quick-pick strings into full part picks. */
export function normalize(st) {
  const sys = T.SYS[st.sys ?? 'ev'];
  const susp = typeof st.susp === 'object' ? st.susp : T.SUSP[st.susp ?? 'sport'];
  return {
    power: st.power ?? sys.power, sysInfo: sys,
    susp: { springs: susp.springs, dampers: susp.dampers, bars: susp.bars },
    frame: st.frame ?? 'steel', panels: st.panels ?? 'steel',
    tire: st.tire ?? 'std', width: st.width ?? 'w205',
    wheel: st.wheel ?? 'm', wheelMat: st.wheelMat ?? 'alloy',
    brake: st.brake ?? 'disc', aero: st.aero ?? [], size: st.size ?? 80,
  };
}

/* Power system: returns the same fields the old SYS table had, plus Plow/Flow/boostV, cost and 0-100 shift data. */
export function powerUnit(p, size) {
  const cost = [];
  if (p.type === 'ice' || p.type === 'hybrid') {
    const E = T.ENGINE, fu = T.FUEL[p.fuel], L = T.DISPLACEMENT[p.disp].L, cy = T.CYLINDERS[p.cyl], as = T.ASPIRATION[p.asp], gb = T.GEARBOX[p.gearbox];
    const Pna = L * E.kWPerL * fu.powerMul * cy.powerMul, Fna = E.F2L * Math.pow(L / E.refL, E.forceExp) * fu.forceMul * gb.forceMul;
    let P = Pna * as.powerMul, F = Fna * as.forceMul, Plow = Pna, Flow = Fna;
    let pt = (E.base + E.perL * L + E.perCyl * cy.count) * fu.massMul + as.mass + gb.mass;
    let eff = fu.eff * Math.pow(E.refL / L, E.sizePenalty) * cy.effMul * as.effMul * gb.effMul;
    let regen = 0, acc = E.acc, cap = fu.cap, storeH = E.storeH;
    cost.push(['Engine', E.costBase + E.costPerL * L + E.costPerCyl * cy.count + fu.cost], ['Air intake', as.cost], ['Gearbox', gb.cost], ['Fuel tank', T.COST.fuelTank]);
    if (p.type === 'hybrid') {
      const k = T.HYBRID[p.kit];
      P += k.P; F += k.F; Plow += k.P; Flow += k.F; pt += k.mass; eff *= k.effMul; regen = k.regen; acc = k.acc; cap = k.cap; storeH = k.storeH;
      cost.push(['Hybrid kit', k.cost]);
    }
    const capKWh = cap * size / 100;
    return { P, F, Plow, Flow, boostV: as.boostV, pt, eff, regen, acc, cap, capKWh, mk: E.mk, storeH, drive: T.GRIP.driveShare, shifts: gb.shifts, shiftTime: gb.shiftTime, price: T.ENERGY_PRICE[fu.price], cost, ride: cy.ride };
  }
  if (p.type === 'ev') {
    const mo = T.MOTOR[p.motor], b = T.BATTERY[p.battery], capKWh = T.EV.cap * size / 100;
    const P = Math.min(mo.P, capKWh * b.cRate);
    cost.push(['Motor', mo.cost], ['Battery', b.costPerKWh * capKWh]);
    return { P, F: mo.F, Plow: P, Flow: mo.F, boostV: 0, pt: mo.mass, eff: mo.eff * b.effMul, regen: mo.regen * b.regenMul, acc: T.EV.acc, cap: T.EV.cap, capKWh, mk: b.mk, storeH: b.storeH, drive: mo.drive, shifts: 0, shiftTime: 0, price: T.ENERGY_PRICE.grid, cost, ride: 0 };
  }
  const s = T.FC_STACK[p.stack], tk = T.H2_TANK[p.tank], capKWh = T.FC.cap * size / 100;
  cost.push(['Fuel cell', s.cost], ['Motor', T.FC.motorCost], ['Hydrogen tanks', tk.costPerKWh * capKWh]);
  return { P: s.P, F: T.FC.F, Plow: s.P, Flow: T.FC.F, boostV: 0, pt: s.mass + T.FC.mass, eff: s.eff, regen: T.FC.regen, acc: T.FC.acc, cap: T.FC.cap, capKWh, mk: tk.mk, storeH: tk.storeH, drive: T.GRIP.driveShare, shifts: 0, shiftTime: 0, price: T.ENERGY_PRICE.hydrogen, cost, ride: 0 };
}

export function suspension(s, frameStiff = 0, extraRide = 0) {
  const parts = [T.SPRINGS[s.springs], T.DAMPERS[s.dampers], T.ANTIROLL[s.bars]];
  const score = 3 - sum(parts, 'ride') + extraRide;
  return {
    k: T.SUSP_BASE.k - sum(parts, 'dk') - frameStiff, kRoll: T.SUSP_BASE.kRoll - sum(parts, 'dRoll') - frameStiff,
    mass: sum(parts, 'mass'), drop: T.SPRINGS[s.springs].drop, rideScore: score, ride: Math.max(1, Math.min(3, Math.round(score))),
    cost: sum(parts, 'cost'), n: parts.map(p => p.n).join(' \u00b7 '),
  };
}

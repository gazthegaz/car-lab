// Power page option groups: export GROUPS, an array of groups (the shape is in src/pages.js). Add a group here; src/groups/index.js collects every page.
// The quick picks (power system, storage size), then Customise: presets and B01's engine, motor, battery and fuel cell parts. Pure: no DOM.
import { SYS, POWER_PRESETS, ENGINE, LAYOUT, FUEL, ASPIRATION, TUNE, GEARBOX, HYBRID, MOTOR, BATTERY, FC_STACK, H2_TANK } from '../tuning.js';
import { powerPicks, layoutFits, snapLayout } from '../spec/power.js';
import { fmt, kwHp, nmLbft } from '../dom.js';
import { dropEvDrive } from '../spec/chassis.js'; // B21
import { money } from '../report.js';

/* which kind of power system the car has now */
const type = st => powerPicks(st).type;
const isEngine = st => type(st) === 'ice' || type(st) === 'hybrid';
const isHybrid = st => type(st) === 'hybrid';

/* Change one part. st.power is copied, never edited in place. The preset chip turns off,
   and the simple hybrid becomes one with its own battery. A new engine size snaps the cylinders to ones that fit. */
export function setPart(st, f, v) {
  const p = { ...powerPicks(st), [f]: v };
  delete p.preset; delete p.presetName; delete p.simple;
  if (['L', 'layout', 'fuel', 'asp', 'tune', 'motor', 'battery'].includes(f)) delete p.rated; // a changed engine isn't the real one any more; a new gearbox leaves it alone
  if (f === 'L') p.layout = snapLayout(p.L, p.layout);
  st.power = p;
}

/* Start from a famous engine: its own power system and parts. An engine position the kid set
   on the chassis is cleared, so the preset's own position applies. */
export function pickPreset(st, k) {
  const pre = POWER_PRESETS[k];
  st.sys = pre.sys; st.power = { ...pre.power, preset: k, presetName: pre.n };
  if (st.chassis) st.chassis = { ...st.chassis, mount: null }; // null = the power system's own position (B13a)
}

/* true when the power parts are not exactly the quick pick's bundle (the quick pick card shows "Custom") */
export const powerCustom = st => {
  const a = st.power, b = SYS[st.sys].power;
  return !!a && [...new Set([...Object.keys(a), ...Object.keys(b)])].some(k => a[k] !== b[k]);
};

/* the engine sizes as a table: '1.0' keys (strings that keep their order), v = litres */
export const SIZES = Object.fromEntries(ENGINE.sizes.map(L => [L.toFixed(1), { n: L.toFixed(1) + ' L', v: L }]));

/* the reason a cylinder layout can't make an engine this size, or null if it can */
const layoutOff = (v, st) => {
  const L = powerPicks(st).L, k = Object.keys(LAYOUT).find(x => LAYOUT[x] === v);
  if (layoutFits(L, k)) return null;
  return L.toFixed(1) + ' L is too ' + (L / v.count < ENGINE.minLPerCyl ? 'small' : 'big') + ' for ' + v.count + ' cylinders';
};

const D = ['m', 'cost', 't100'];
/* one part group inside Customise: its key is st.power.f, its value comes from the picks (the quick pick's bundle when st.power is null) */
const part = (n, f, table, show, more = {}) => ({ page: 'power', depth: 'custom', n, key: 'power.' + f, table, look: 'chips', show,
  value: st => powerPicks(st)[f], pick: (st, k) => setPart(st, f, k), delta: D, ...more });
const knob = (n, f, min, max, step, unit, d, more = {}) => ({ page: 'power', depth: 'custom', n, key: 'power.' + f, slider: { min, max, step }, show: isHybrid,
  value: st => powerPicks(st)[f], pick: (st, v) => setPart(st, f, +v), out: (c, st) => (+powerPicks(st)[f]).toFixed(d) + ' ' + unit, ...more });

/* the one-line summary at the bottom of Customise */
export function powerLine(c) {
  const p = c.picks, bits = [kwHp(c.Pmax), nmLbft(c.torque), fmt(c.Fmax) + ' N push', fmt(c.pt) + ' kg', fmt(c.eff * 100) + ' % efficient', money(c.costParts.power)];
  if (p.type === 'ice' || p.type === 'hybrid') bits.push('sounds like ' + LAYOUT[p.layout].sound);
  return bits.join(' \u00b7 ');
}

export const GROUPS = [
  // a new power system starts from its quick pick's parts (st.power = null); clicking the picked one again resets its parts
  { page: 'power', n: 'Power system', key: 'sys', table: SYS, pick: (st, k) => { st.sys = k; st.power = null; dropEvDrive(st); /* B21: electric AWD is Twin motors */ }, delta: D, custom: powerCustom },
  { page: 'power', n: 'Storage size', key: 'size', slider: { min: 25, max: 100, step: 5 },
    label: c => ({ ev: 'Battery', h2: 'Hydrogen tank' }[c.picks.type] || 'Fuel tank'),
    out: c => fmt(c.capKWh) + ' kWh \u00b7 ' + fmt(c.storeM) + ' kg' },

  /* ---------- Customise ---------- */
  { page: 'power', depth: 'custom', n: 'Start from a famous engine', key: 'power.preset', table: POWER_PRESETS, look: 'chips', delta: D,
    show: st => Object.values(POWER_PRESETS).some(v => v.sys === st.sys), only: (v, st) => v.sys === st.sys, pick: pickPreset },
  // fuel-burning engines (the gasoline quick pick and the hybrid)
  part('Fuel', 'fuel', FUEL, isEngine),
  part('Engine size', 'L', SIZES, isEngine, { value: st => powerPicks(st).L?.toFixed(1), pick: (st, k) => setPart(st, 'L', +k) }),
  part('Cylinders', 'layout', LAYOUT, isEngine, { off: layoutOff }),
  part('Air intake', 'asp', ASPIRATION, isEngine),
  part('Tune', 'tune', TUNE, isEngine),
  part('Gearbox', 'gearbox', GEARBOX, isEngine, { only: (v, st) => isHybrid(st) || !v.hybridOnly }),
  // the hybrid's own motor and battery
  knob('Electric motor', 'motorKW', HYBRID.motorMin, HYBRID.motorMax, 2, 'kW', 0),
  knob('Hybrid battery', 'battKWh', HYBRID.battMin, HYBRID.battMax, 0.1, 'kWh', 1, {
    note: (c, st) => powerPicks(st).simple ? 'This is the simple hybrid: the car\u2019s computer shares the work and it counts as one tank. Change any part to give the motor its own battery.'
      : 'The motor uses its battery first. When the battery is flat the engine works alone, until braking charges it again. The storage slider is the fuel tank.' }),
  // battery electric
  part('Motor', 'motor', MOTOR, st => type(st) === 'ev'),
  part('Battery', 'battery', BATTERY, st => type(st) === 'ev'),
  // hydrogen
  part('Fuel cell stack', 'stack', FC_STACK, st => type(st) === 'h2'),
  part('Hydrogen tanks', 'tank', H2_TANK, st => type(st) === 'h2'),
];

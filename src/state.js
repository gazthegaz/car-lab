// Shared app state. power: null = the quick pick's parts, or the kid's own power-system picks (see spec/power.js).
// wheelC: null = the wheel quick pick, or the kid's own { rim, width, aspect, mat } (see spec/wheels.js).
// suspC: the same for the suspension (see spec/suspension.js).
// chassis.mount: null = the power system's own engine or motor position (see spec/chassis.js).
import { COLORS } from './tuning.js';
import { buildSpec } from './sim.js';

export const st = { pts: null, info: null, color: COLORS[0], sys: 'ev', power: null, size: 80, wheel: 'm', wheelC: null, tire: 'std', brake: 'disc', susp: 'sport', suspC: null, frame: 'steel', panels: 'steel', vc: 90, mode: 'cruise', best: null, bold: 85, skill: 80, page: 'power', mult: 4, log: [] };
Object.assign(st, { wing: 'none', aero: [] }); // B05 aero: rear wing key, list of add-on keys
Object.assign(st, { chassis: { wb: 'medium', track: 'normal', mount: null, bodyWb: 'medium', drive: null } }); // B13a chassis: wheelbase, track, engine position (null = the power system's own); B21 drive: 'all' for all-wheel drive, null = the position's own
export const app = { sim: null, idleWheel: 0, sims: [], run: null, late: 0 }; // B23: sims, one Sim per course (sim is sims[0], the Hill circuit); run, this drive's results (log.js)
export const spec = () => buildSpec(st);
export const driver = () => ({ boldness: st.bold / 100, skill: st.skill / 100 });
// B07 extras, all off: stability control, roll cage ([] or ['on']) and comfort extras (a list of COMFORT keys)
Object.assign(st, { esc: [], cage: [], comfort: [] });
// B06 brakes: cooling ducts off ([] or ['ducts'])
Object.assign(st, { brakeX: [] });
// B13b: the kid's own outline before snapping (px, sat on the floor); changing parts snaps again from it
Object.assign(st, { stroke: null });
Object.assign(st, { preset: 'sedan' }); // B16 saves: the "Start from" body in use, or null for the kid's own drawing
Object.assign(st, { real: null }); // a ready-made car's body numbers, { body, kg, CdMul, cost } (READY in tuning.js), or null
// B16 saves: the app's starting car. Keep this last: state fields go above it.
export const DEFAULTS = structuredClone(st);

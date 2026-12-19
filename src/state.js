// Shared app state. power: null = the quick pick's parts, or the kid's own power-system picks (see spec/power.js).
import { COLORS } from './tuning.js';
import { buildSpec } from './sim.js';

export const st = { pts: null, info: null, color: COLORS[0], sys: 'ev', power: null, size: 80, wheel: 'm', tire: 'std', brake: 'disc', susp: 'sport', frame: 'steel', panels: 'steel', vc: 90, mode: 'cruise', best: null, bold: 85, skill: 80, tab: 'sketch', mult: 4, log: [] };
Object.assign(st, { wing: 'none', aero: [] }); // B05 aero: rear wing key, list of add-on keys
export const app = { sim: null, idleWheel: 0 };
export const spec = () => buildSpec(st);
export const driver = () => ({ boldness: st.bold / 100, skill: st.skill / 100 });
// B07 extras, all off: stability control, roll cage ([] or ['on']) and comfort extras (a list of COMFORT keys)
Object.assign(st, { esc: [], cage: [], comfort: [] });

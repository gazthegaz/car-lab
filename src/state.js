// Shared app state.
import { COLORS } from './tuning.js';
import { buildSpec } from './sim.js';

export const st = { pts: null, info: null, color: COLORS[0], sys: 'ev', size: 80, wheel: 'm', tire: 'std', brake: 'disc', susp: 'sport', vc: 90, tab: 'sketch', mult: 4, log: [] };
export const app = { sim: null, idleWheel: 0 };
export const spec = () => buildSpec(st);

// Power page option groups: export GROUPS, an array of groups (the shape is in src/pages.js). Add a group here; src/groups/index.js collects every page.
import { SYS } from '../tuning.js';
import { fmt } from '../dom.js';

export const GROUPS = [
  // a new power system starts from its quick pick's parts (st.power = null)
  { page: 'power', n: 'Power system', key: 'sys', table: SYS, pick: (st, k) => { st.sys = k; st.power = null; }, delta: ['m', 'cost', 't100'] },
  { page: 'power', n: 'Storage size', key: 'size', slider: { min: 25, max: 100, step: 5 },
    label: c => ({ ev: 'Battery', h2: 'Hydrogen tank' }[c.picks.type] || 'Fuel tank'),
    out: c => fmt(c.capKWh) + ' kWh \u00b7 ' + fmt(c.storeM) + ' kg' },
];

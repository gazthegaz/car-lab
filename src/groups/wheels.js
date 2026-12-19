// Wheels & tyres page option groups: export GROUPS, an array of groups (the shape is in src/pages.js). Add a group here; src/groups/index.js collects every page.
import { WHEEL, TIRE } from '../tuning.js';

export const GROUPS = [
  { page: 'wheels', n: 'Wheels', key: 'wheel', table: WHEEL, look: 'seg' },
  { page: 'wheels', n: 'Tyres', key: 'tire', table: TIRE, look: 'seg', delta: ['m', 'cost', 'aLat'] },
];

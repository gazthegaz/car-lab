// Suspension page option groups: export GROUPS, an array of groups (the shape is in src/pages.js). Add a group here; src/groups/index.js collects every page.
import { SUSP } from '../tuning.js';

export const GROUPS = [
  { page: 'suspension', n: 'Suspension', key: 'susp', table: SUSP, look: 'seg', delta: ['m', 'cost', 'aLat'] },
];

// Materials page option groups: export GROUPS, an array of groups (the shape is in src/pages.js). Add a group here; src/groups/index.js collects every page.
import { MATERIAL } from '../tuning.js';

export const GROUPS = [
  { page: 'materials', n: 'Frame', key: 'frame', table: MATERIAL, only: v => v.frame },
  { page: 'materials', n: 'Body panels', key: 'panels', table: MATERIAL },
];

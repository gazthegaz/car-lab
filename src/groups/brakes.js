// Brakes page option groups: export GROUPS, an array of groups (the shape is in src/pages.js). Add a group here; src/groups/index.js collects every page.
import { BRAKE } from '../tuning.js';

export const GROUPS = [
  { page: 'brakes', n: 'Brakes', key: 'brake', table: BRAKE, look: 'seg' },
];

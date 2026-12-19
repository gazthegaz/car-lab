// Driver page option groups: export GROUPS, an array of groups (the shape is in src/pages.js). Add a group here; src/groups/index.js collects every page.
// B07: stability control, an on/off pick as a one-entry multi table (st.esc is [] or ['on']).
import { ESC } from '../tuning.js';
import { boldWord, skillWord } from '../report.js';

export const GROUPS = [
  { page: 'driver', n: 'Cruise speed', key: 'vc', slider: { min: 30, max: 140, step: 5 }, label: 'The driver aims for',
    out: (c, st) => st.mode === 'trial' ? 'flat out (time trial)' : st.vc + ' km/h' },
  { page: 'driver', n: 'Boldness', key: 'bold', slider: { min: 60, max: 130, step: 5 }, label: 'Boldness in bends',
    out: (c, st) => st.bold + '% of the limit \u00b7 ' + boldWord(st.bold / 100) },
  { page: 'driver', n: 'Skill', key: 'skill', slider: { min: 0, max: 100, step: 10 }, label: 'Skill',
    out: (c, st) => st.skill + '% \u00b7 ' + skillWord(st.skill / 100) },
  { page: 'driver', n: 'Stability control', key: 'esc', table: { on: ESC }, multi: true },
];

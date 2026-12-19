// Option groups for the safety and comfort extras (shape: docs/briefs/B02a-parts-pages.md). Pure data: no DOM.
// B07: the roll cage (Materials page) and the comfort extras (Body page). st.cage is [] or ['on']; st.comfort lists COMFORT keys.
import { CAGE, COMFORT } from '../tuning.js';

export const GROUPS = [
  { page: 'materials', n: 'Roll cage', key: 'cage', table: { on: CAGE }, multi: true, delta: ['m', 'cost', 'aTip'] },
  { page: 'body', n: 'Comfort extras', key: 'comfort', table: COMFORT, multi: true },
];

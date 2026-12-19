// Option groups for the Driver page (shape: docs/briefs/B02a-parts-pages.md). Pure data: no DOM.
// B07: stability control, an on/off pick as a one-entry multi table (st.esc is [] or ['on']).
import { ESC } from '../tuning.js';

export const GROUPS = [
  { page: 'driver', n: 'Stability control', key: 'esc', table: { on: ESC }, multi: true },
];

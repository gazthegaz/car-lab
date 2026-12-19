// DOM and canvas helpers (browser only).
import { UNITS } from './tuning.js';
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const cssv = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
export const fmt = (n, d = 0) => n.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
/* power in W -> '283 kW (380 hp)'; torque in N·m -> '650 N·m (479 lb·ft)' */
export const kwHp = W => fmt(W / 1000) + ' kW (' + fmt(W / 1000 * UNITS.hpPerKW) + ' hp)';
export const nmLbft = Nm => fmt(Nm) + ' N\u00b7m (' + fmt(Nm * UNITS.lbftPerNm) + ' lb\u00b7ft)';

/* sets up a canvas at 2x resolution with a w x h drawing space */
export function hi(c, w, h) {
  c.width = w * 2; c.height = h * 2; c.style.aspectRatio = w + ' / ' + h;
  const x = c.getContext('2d'); x.setTransform(2, 0, 0, 2, 0, 0); return x;
}

// Spec piece: apply(state, spec) adds the rear wing and aero add-ons: Cd change, ClA (downforce area), act (DRS flap), df (downforce at AERO_FIT.specKmh), mass item and costParts.aero. Needs body's Cd. Pure: no DOM.
import { WING, AERO_ADDONS, AERO_FIT, CORNER, RHO } from '../tuning.js';

/* Reads state.wing (a WING key, default 'none') and state.aero (a list of AERO_ADDONS keys, default none). */
export function apply(state, c) {
  const wing = WING[state.wing] ? state.wing : 'none';
  const addons = (state.aero || []).filter(k => AERO_ADDONS[k]);
  const parts = [WING[wing], ...addons.map(k => AERO_ADDONS[k])];
  const sum = f => parts.reduce((x, p) => x + p[f], 0);
  c.wing = wing; c.aero = addons;
  c.dCdAero = sum('dCd');            // how much the aero parts change Cd (the report books their drag)
  c.Cd += c.dCdAero;
  c.ClA = sum('ClA');                 // downforce area, m²: downforce N = ½ × air density × ClA × speed²
  c.act = WING[wing].open || null;    // the active wing's flap: { dCd, keep } when open, or null
  const v = AERO_FIT.specKmh / 3.6;
  c.df = 0.5 * RHO * c.ClA * v * v;   // downforce at AERO_FIT.specKmh, N
  const kg = sum('mass');
  if (kg > 0) c.massItems.push({ n: 'aero', kg, h: CORNER.clearance + AERO_FIT.bootH * state.info.H });
  if (parts.some(p => p.cost > 0)) c.costParts.aero = sum('cost');
}

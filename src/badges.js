// Badges: checkBadges(r) → the ids a car earned; newBadges(earned, saved) → the ones not saved before.
// r = { c, cruise, trial, card, run } (see BADGES in tuning.js). Pure apart from loadBadges / saveBadges,
// which keep { [id]: { at: 'YYYY-MM-DD', car } } in localStorage and never throw (private mode, Node).
import { BADGES } from './tuning.js';

export const STORE_KEY = 'carlab.badges.v1';

/* the ids of every badge whose condition is true for r, in BADGES order */
export const checkBadges = r => BADGES.filter(b => { try { return !!b.when(r); } catch { return false; } }).map(b => b.id);

/* the earned ids that aren't in the saved map yet */
export const newBadges = (earned, saved) => earned.filter(id => !saved || !Object.hasOwn(saved, id));

/* the saved badges, or {} if there are none, they're broken or storage is off */
export function loadBadges() {
  try {
    const v = JSON.parse(globalThis.localStorage?.getItem(STORE_KEY) ?? 'null');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

/* save the map; false if storage is off (the badges still work for this visit) */
export function saveBadges(map) {
  try { globalThis.localStorage.setItem(STORE_KEY, JSON.stringify(map)); return true; } catch { return false; }
}

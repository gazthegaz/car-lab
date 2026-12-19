// Storage helpers that never throw (private mode, a full quota, or Node with no localStorage).
// loadJSON(key, fallback) → the parsed value or fallback. saveJSON(key, value) → true if it was saved. storageWorks() → can we save at all?
const ls = () => globalThis.localStorage;

/* the value saved under key, or fallback if there is none, it's broken or storage is off */
export function loadJSON(key, fallback) {
  try {
    const t = ls()?.getItem(key);
    return t == null ? fallback : JSON.parse(t);
  } catch { return fallback; }
}

/* save value under key; false if storage is off or full */
export function saveJSON(key, value) {
  try { ls().setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

/* true if this browser lets us save: write a test key and remove it */
export function storageWorks() {
  try { const k = 'carlab.test'; ls().setItem(k, '1'); ls().removeItem(k); return true; } catch { return false; }
}

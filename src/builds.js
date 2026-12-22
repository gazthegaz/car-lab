// Saved builds, pure (Node can test it). Key carlab.builds.v1: bump to v2 only if a field changes meaning, with one MIGRATE[1](obj) step.
// A build is { v: 1, st: { every key of DEFAULTS except SKIP } }. toSaved(st) makes one; fromSaved(obj) / readBuild(obj) load one safely
// (unknown keys dropped, wrong types and unknown picks back to the default, sliders clamped, missing fields from DEFAULTS).
// bodyOf(state) → { px, info }: the body snapped around the state's parts, as the app does. stateFor(partial) → a whole state ready for buildSpec.
// The stored object is { auto: build | null, slots: [{ name, at, build } | null, …] }; saveSlot, renameSlot and deleteSlot return a new one.
import { DEFAULTS } from './state.js';
import { buildSpec } from './sim.js';
import { GROUPS, getPath, setPath } from './pages.js';
import { analyze, presetPx, snap, hardOf } from './body.js';
import { PRESETS, SYS, SAVES, READY } from './tuning.js';
import { dropEvDrive } from './spec/chassis.js'; // B21: an electric build never keeps an AWD pick

export const BUILDS_KEY = 'carlab.builds.v1';
/* worked out from other fields (the outline and its numbers), belong to this visit (the run log, the best time), or are preferences (the page, the sim speed) */
export const SKIP = ['pts', 'info', 'log', 'best', 'page', 'mult'];
/* fields whose default may be swapped for null */
const NULLABLE = ['power', 'wheelC', 'suspC', 'stroke', 'preset', 'real'];

const plain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const kind = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'number' ? (Number.isFinite(v) ? 'number' : 'bad') : typeof v;
const sameKind = (v, d) => kind(v) === kind(d) || (plain(v) && plain(d));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* round each point of a drawing to 1/SAVES.roundPx px, so it saves small and loads back exactly */
export const roundPx = px => px.map(([x, y]) => [Math.round(x * SAVES.roundPx) / SAVES.roundPx, Math.round(y * SAVES.roundPx) / SAVES.roundPx]);
const isStroke = s => Array.isArray(s) && s.length >= 3 && s.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite));

/* the car in st as a build to save */
export function toSaved(state) {
  const out = {};
  for (const k of Object.keys(DEFAULTS)) {
    if (SKIP.includes(k) || state[k] === undefined) continue;
    out[k] = k === 'stroke' && state.stroke ? roundPx(state.stroke) : structuredClone(state[k]);
  }
  return { v: 1, st: dropEvDrive(out) };
}

/* DEFAULTS with each known, right-shaped field of saved copied in (no pts or info yet) */
function migrate(saved) {
  const s = structuredClone(DEFAULTS);
  if (!plain(saved)) return s;
  for (const k of Object.keys(DEFAULTS)) {
    if (SKIP.includes(k) || !Object.hasOwn(saved, k)) continue;
    const v = saved[k], d = DEFAULTS[k];
    if (k === 'chassis') { // merged over the default chassis, one field at a time
      if (!plain(v)) continue;
      for (const [ck, cd] of Object.entries(d)) if (Object.hasOwn(v, ck) && (sameKind(v[ck], cd) || ((ck === 'mount' || ck === 'drive') && (v[ck] === null || typeof v[ck] === 'string')))) s.chassis[ck] = v[ck];
    } else if (v === null && NULLABLE.includes(k)) s[k] = null;
    else if (d === null ? NULLABLE.includes(k) && (plain(v) || typeof v === 'string' || Array.isArray(v)) : sameKind(v, d)) s[k] = structuredClone(v);
  }
  dropEvDrive(s); // B21
  if (s.stroke !== null && !isStroke(s.stroke)) s.stroke = null;
  if (s.preset !== null && !Object.hasOwn(PRESETS, s.preset)) s.preset = DEFAULTS.preset;
  if (s.preset === null && !s.stroke) s.preset = DEFAULTS.preset; // no drawing to load: the default body
  if (!['cruise', 'trial'].includes(s.mode)) s.mode = DEFAULTS.mode;
  if (!/^#[0-9a-f]{6}$/i.test(s.color)) s.color = DEFAULTS.color;
  for (const g of GROUPS) { // quick picks from their tables, sliders inside their range, add-ons from their lists
    const def = getPath(DEFAULTS, g.key);
    if (def === undefined) continue; // inside a Customise object that is null by default: the spec check below catches a bad one
    const v = getPath(s, g.key);
    if (g.slider) { if (typeof v === 'number') setPath(s, g.key, clamp(v, g.slider.min, g.slider.max)); }
    else if (g.table && g.multi) { if (Array.isArray(v)) setPath(s, g.key, v.filter((x, i) => Object.hasOwn(g.table, x) && v.indexOf(x) === i)); }
    else if (g.table && v !== null && !Object.hasOwn(g.table, String(v))) setPath(s, g.key, def);
  }
  return s;
}

/* the body for a state: { px, info, stroke } snapped around its parts. A preset body comes from today's preset. */
export function bodyOf(state) {
  const stroke = state.preset ? presetPx(state.preset) : state.stroke;
  const hard = hardOf(state), res = snap(stroke, hard);
  return { px: res.px, info: analyze(res.px, hard.axlesPx), stroke };
}

/* a whole state ready for buildSpec, like the app's st after loading */
const fill = s => { const b = bodyOf(s); return Object.assign(s, { stroke: b.stroke, pts: b.px, info: b.info }); };

/* does the car build? buildSpec must not throw, and its mass and price must be numbers */
function builds(s) {
  try { const c = buildSpec(s); return Number.isFinite(c.m) && Number.isFinite(c.cost); } catch { return false; }
}

/* load a saved build: { st: a whole state, ok: false if it couldn't be read and the default car came back instead } */
export function readBuild(obj) {
  try {
    if (plain(obj) && obj.v === 1 && plain(obj.st)) {
      const s = fill(migrate(obj.st));
      if (builds(s)) return { st: s, ok: true };
    }
  } catch { /* fall through to the default car */ }
  return { st: fill(migrate(null)), ok: false };
}
export const fromSaved = obj => readBuild(obj).st;

/* DEFAULTS plus a few fields (the same checks as loading), with the body snapped as the app does. Tests and challenges build cars with it. */
export const stateFor = (partial = {}) => fromSaved({ v: 1, st: partial });

/* ---------- ready-made cars (READY) ---------- */

/* the driver, the paint and the kind of test aren't part of the car */
const NOT_CAR = ['color', 'bold', 'skill', 'vc', 'mode', 'stroke'];
const carKey = s => JSON.stringify(Object.keys(DEFAULTS).filter(k => !SKIP.includes(k) && !NOT_CAR.includes(k)).map(k => [k, s[k]]), (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v);
let readyKeys = null; // each ready-made car's picks, worked out once
/* the ready-made car this is, exactly as it came (its READY key), or null once any part is changed. These win no trophies or stars. */
export function readyKey(state) {
  readyKeys ??= Object.keys(READY).map(k => [k, carKey(stateFor(READY[k].car))]);
  const me = carKey(state); return readyKeys.find(([, x]) => x === me)?.[0] ?? null;
}

/* ---------- the stored object ---------- */

/* the stored object, made safe: always { auto, slots } with SAVES.slots slots */
export function normStore(obj) {
  const o = plain(obj) ? obj : {};
  const slots = Array.from({ length: SAVES.slots }, (_, i) => {
    const x = Array.isArray(o.slots) ? o.slots[i] : null;
    return plain(x) && plain(x.build) ? { name: String(x.name ?? '').slice(0, SAVES.nameMax) || 'My car', at: String(x.at ?? ''), build: x.build } : null;
  });
  return { auto: plain(o.auto) ? o.auto : null, slots };
}

/* today as 'YYYY-MM-DD' (as the badges do) */
export const today = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

/* "Teardrop · Gasoline engine", with " 2", " 3" if that name is taken */
export function defaultName(state, store) {
  const base = (state.preset ? PRESETS[state.preset].n : 'My own shape') + ' \u00b7 ' + (SYS[state.sys]?.name ?? 'My car');
  const taken = new Set(store.slots.filter(Boolean).map(x => x.name));
  let name = base.slice(0, SAVES.nameMax);
  for (let n = 2; taken.has(name); n++) name = (base.slice(0, SAVES.nameMax - String(n).length - 1) + ' ' + n);
  return name;
}

/* the first empty slot, or -1 when all are full */
export const firstEmpty = store => store.slots.findIndex(x => !x);

export function saveSlot(store, i, build, name, at = today()) {
  const slots = store.slots.slice(); slots[i] = { name: String(name).slice(0, SAVES.nameMax), at, build };
  return { ...store, slots };
}
/* a blank name keeps the old one */
export function renameSlot(store, i, name) {
  const t = String(name).trim().slice(0, SAVES.nameMax);
  if (!store.slots[i] || !t) return store;
  const slots = store.slots.slice(); slots[i] = { ...slots[i], name: t };
  return { ...store, slots };
}
export function deleteSlot(store, i) {
  const slots = store.slots.slice(); slots[i] = null;
  return { ...store, slots };
}

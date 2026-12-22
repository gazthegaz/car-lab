// B16 saves, the DOM part. applyBuild(stateOrBuild) is the one way to load a whole car (challenges and compare use it too).
// Autosave: scheduleSave() after each change (bin.js refreshSpec, the paint swatches), saveNow() on pagehide; startCar() loads the autosaved car at start-up.
// wireSaves() sets up the "My cars" dialog (#saves), opened by the #myCars button in the car summary. The pure part is src/builds.js.
import { st, DEFAULTS } from './state.js';
import { PRESETS, COLORS, SAVES, SYS, READY } from './tuning.js';
import { presetPx } from './body.js';
import { buildSpec } from './sim.js';
import { $, $$, fmt, hi } from './dom.js';
import { setStroke } from './sketch.js';
import { drawCar } from './draw.js';
import { money } from './report.js';
import { PAGES } from './pages.js';
import { loadJSON, saveJSON, storageWorks } from './store.js';
import { pinFromSave } from './compare.js'; // B15 compare
import { BUILDS_KEY, SKIP, toSaved, readBuild, bodyOf, normStore, defaultName, firstEmpty, saveSlot, renameSlot, deleteSlot } from './builds.js';

const esc = t => String(t).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const getStore = () => normStore(loadJSON(BUILDS_KEY, null));
const putStore = s => saveJSON(BUILDS_KEY, s);
const REFUSED = 'That saved car couldn\u2019t be read, so here\u2019s the lab sedan.';

/* ---------- loading a whole car ---------- */

/* load a car: a saved build { v, st } or any state-like object (DEFAULTS, a challenge's car). false if it couldn't be read (the default car is loaded instead) */
export function applyBuild(x) {
  const isBuild = x && typeof x === 'object' && 'v' in x && 'st' in x;
  const { st: s, ok } = readBuild(isBuild ? x : { v: 1, st: x });
  for (const k of Object.keys(s)) if (!SKIP.includes(k)) st[k] = s[k];
  // the controls that live outside GROUPS
  const keys = Object.keys(PRESETS);
  $$('#presets .chip').forEach((b, i) => b.setAttribute('aria-pressed', keys[i] === st.preset));
  $$('#colors .sw').forEach((b, i) => b.setAttribute('aria-pressed', COLORS[i] === st.color));
  $$('#modes .chip').forEach((b, i) => b.setAttribute('aria-pressed', ['cruise', 'trial'][i] === st.mode));
  $$('#mults .chip').forEach(b => b.setAttribute('aria-pressed', b.textContent === '\u00d7' + st.mult));
  // no resetSim() here: setStroke → setBody resets the sim once the body exists (at start-up there is none yet)
  setStroke(st.preset ? presetPx(st.preset) : st.stroke); // snaps, then refreshes the summary and the visible page
  return ok;
}

/* at start-up: the autosaved car, or the default car */
export function startCar() {
  const auto = getStore().auto;
  if (!auto) { setStroke(presetPx(st.preset)); return; }
  if (!applyBuild(auto)) $('#sketchNote').innerHTML = '<b>' + REFUSED + '</b>';
}

/* ---------- autosave ---------- */
let timer = null;
export function scheduleSave() { clearTimeout(timer); timer = setTimeout(saveNow, SAVES.autoMs); if (undo) hideUndo(); }
export function saveNow() {
  clearTimeout(timer); timer = null;
  if (!st.info) return;
  const s = getStore(); s.auto = toSaved(st); putStore(s); // a full or blocked storage just means no autosave this time
}

/* ---------- Start over (beside My cars): back to DEFAULTS, keeping the saved cars, badges and run log. Undo for SAVES.undoMs or until the next change ---------- */
let undo = null, undoTimer = null;
function hideUndo() { undo = null; clearTimeout(undoTimer); const b = $('#undoOver'); if (b) b.hidden = true; }
function startOver() {
  if (!confirm('Start over with the default car? Your saved cars stay.')) return;
  const before = toSaved(st);
  applyBuild(DEFAULTS); saveNow();
  undo = before; $('#undoOver').hidden = false; // armed after applyBuild, so its own refresh doesn't clear it
  clearTimeout(undoTimer); undoTimer = setTimeout(hideUndo, SAVES.undoMs);
}
function undoStartOver() { const b = undo; hideUndo(); if (b) { applyBuild(b); hideUndo(); saveNow(); } }

/* ---------- the "My cars" dialog ---------- */
let dlg, msg = '', renaming = -1, escRename = false;

/* a small side view of a saved car, in its own paint and wheels (drawCar reads them from st, so swap them in for a moment) */
function picture(cv, s, info) {
  const x = hi(cv, SAVES.picW, SAVES.picH), pad = 3, keep = { color: st.color, wheel: st.wheel, wheelC: st.wheelC };
  const sc = Math.min((SAVES.picW - 2 * pad) / info.L, (SAVES.picH - 2 * pad) / (info.H + 0.25));
  Object.assign(st, { color: s.color, wheel: s.wheel, wheelC: s.wheelC });
  try { drawCar(x, info, sc, (SAVES.picW - info.L * sc) / 2, SAVES.picH - pad - 0.2 * sc, 0, 1); } finally { Object.assign(st, keep); }
}

function render() {
  const store = getStore(), on = storageWorks(), full = firstEmpty(store) < 0;
  const note = !on ? 'Saving is off in this browser, so your cars last until you close the page.' : full ? 'All ' + SAVES.slots + ' spaces are full. Tap Save here on a car to replace it.' : '';
  const cars = store.slots.map(x => x && readBuild(x.build)), ready = Object.fromEntries(Object.keys(READY).map(k => [k, readBuild(readyBuild(k)).st]));
  dlg.innerHTML =
    '<div class="saveshead"><h2>My cars</h2><button class="btn ghost close" data-act="close" aria-label="Close My cars">\u2715</button></div>' +
    '<p class="savesmsg" role="status">' + esc(msg || note) + '</p>' +
    '<button class="btn" data-act="new"' + (on && !full ? '' : ' disabled') + '>Save this car</button>' +
    '<ul class="slots">' + store.slots.map((x, i) => {
      const here = '<button class="btn ghost" data-act="here" data-i="' + i + '"' + (on ? '' : ' disabled') + '>Save here</button>';
      if (!x) return '<li class="slot empty"><span class="slotempty">Empty</span>' + here + '</li>';
      const s = cars[i].st, c = buildSpec(s);
      const name = renaming === i ? '<input class="slotname" data-i="' + i + '" maxlength="' + SAVES.nameMax + '" aria-label="New name">' : '<b class="slotname">' + esc(x.name) + '</b>';
      return '<li class="slot"><canvas data-pic="' + i + '" aria-hidden="true"></canvas>' + name +
        '<small>' + esc(x.at) + '</small><span class="slotline">' + esc((SYS[s.sys]?.name ?? '') + ' \u00b7 ' + money(c.cost) + ' \u00b7 ' + fmt(c.m) + ' kg') + '</span>' +
        '<div class="slotbtns"><button class="btn" data-act="load" data-i="' + i + '">Load</button><button class="btn ghost" data-act="rename" data-i="' + i + '">Rename</button>' +
        '<button class="btn ghost" data-act="del" data-i="' + i + '">Delete</button>' + '<button class="btn ghost" data-act="compare" data-i="' + i + '">Compare</button>' /* B15 compare */ + (full ? here : '') + '</div></li>';
    }).join('') + '</ul><h3>Ready-made cars</h3><p class="savesmsg">Real cars with their real power, weight and price. They win no trophies or stars until you change a part.</p><ul class="slots">' + Object.entries(READY).map(([k, r]) => {
      const c = buildSpec(ready[k]);
      return '<li class="slot"><canvas data-ready="' + k + '" aria-hidden="true"></canvas><b class="slotname">' + esc(r.n) + '</b><span class="slotline">' + esc(r.hint + ' ' + fmt(r.is.hp) + ' hp \u00b7 ' + money(c.cost) + ' \u00b7 ' + fmt(c.m) + ' kg') + '</span>' +
        '<div class="slotbtns"><button class="btn" data-act="ready" data-k="' + k + '">Load</button><button class="btn ghost" data-act="readyCompare" data-k="' + k + '">Compare</button></div></li>';
    }).join('') + '</ul>';
  for (const k in READY) picture($('[data-ready="' + k + '"]', dlg), ready[k], ready[k].info);
  store.slots.forEach((x, i) => { if (x) picture($('[data-pic="' + i + '"]', dlg), cars[i].st, cars[i].st.info); });
  const inp = $('input.slotname', dlg);
  if (inp) { inp.value = store.slots[renaming].name; inp.focus(); inp.select(); }
}

/* a ready-made car as a build, with your own paint, driver and test choices */
const readyBuild = k => ({ v: 1, st: { ...toSaved(DEFAULTS).st, color: st.color, bold: st.bold, skill: st.skill, vc: st.vc, mode: st.mode, ...READY[k].car } });

/* save the current car in slot i; false (with a message) if storage is full */
function saveTo(i) {
  let store = getStore();
  store = saveSlot(store, i, toSaved(st), defaultName(st, store));
  msg = putStore(store) ? '' : 'No room to save. Delete a car first.';
}

function endRename(keep) {
  const inp = $('input.slotname', dlg); if (renaming < 0 || !inp) return;
  const i = renaming; renaming = -1;
  if (keep) { const s = renameSlot(getStore(), i, inp.value); msg = putStore(s) ? '' : 'No room to save. Delete a car first.'; }
  render();
}

function onClick(e) {
  const b = e.target.closest('button[data-act]'); if (!b) return;
  const i = Number(b.dataset.i), store = getStore(), name = store.slots[i]?.name;
  msg = '';
  switch (b.dataset.act) {
    case 'close': dlg.close(); return;
    case 'new': { const j = firstEmpty(store); if (j >= 0) saveTo(j); break; }
    case 'here': if (!store.slots[i] || confirm('Replace "' + name + '" with this car?')) saveTo(i); break;
    case 'rename': renaming = i; break;
    case 'del': if (confirm('Delete "' + name + '"? This can\'t be undone.')) { if (!putStore(deleteSlot(store, i))) msg = 'Couldn\u2019t delete that car.'; } break;
    case 'load':
      if (!confirm('Load "' + name + '"? Your current car will be replaced. Save it first if you want to keep it.')) return;
      if (!applyBuild(store.slots[i].build)) alert(REFUSED);
      return done();
    case 'ready':
      if (!confirm('Load the ' + READY[b.dataset.k].n + '? Your current car will be replaced. Save it first if you want to keep it.')) return;
      applyBuild(readyBuild(b.dataset.k)); return done();
    case 'readyCompare': pinFromSave({ name: READY[b.dataset.k].n, build: readyBuild(b.dataset.k) }); dlg.close(); $('#summary.open #sumClose')?.click(); location.hash = 'compare'; return;
    case 'compare': pinFromSave(store.slots[i]); dlg.close(); $('#summary.open #sumClose')?.click(); location.hash = 'compare'; return; // B15 compare: pin it as A
  }
  render();
}

/* after loading: close the dialog (and the phone's summary sheet) and go to the first page */
function done() {
  dlg.close(); saveNow();
  $('#summary.open #sumClose')?.click();
  location.hash = PAGES[0].id;
}

export function wireSaves() {
  dlg = $('#saves');
  document.addEventListener('click', e => { if (e.target.closest('#startOver')) startOver(); else if (e.target.closest('#undoOver')) undoStartOver(); });
  document.addEventListener('click', e => { if (e.target.closest('#myCars')) { msg = ''; renaming = -1; render(); dlg.showModal(); } });
  dlg.addEventListener('click', onClick);
  dlg.addEventListener('keydown', e => {
    if (!e.target.matches('input.slotname')) return;
    if (e.key === 'Enter') { e.preventDefault(); endRename(true); }
    else if (e.key === 'Escape') { e.preventDefault(); escRename = true; setTimeout(() => { escRename = false; }); endRename(false); }
  });
  dlg.addEventListener('focusout', e => { if (e.target.matches('input.slotname')) endRename(true); });
  dlg.addEventListener('cancel', e => { if (renaming >= 0 || escRename) e.preventDefault(); }); // Escape while renaming cancels the rename, not the dialog
  addEventListener('pagehide', saveNow);
}

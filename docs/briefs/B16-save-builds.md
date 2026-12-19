# B16. Saving builds: autosave and "My cars"

| | |
|---|---|
| Status | in progress (brief/B16-save-builds) |
| Depends on | B11 (badges): its try/catch storage pattern. B13b (snapping): `st.stroke`. B12b: the lab sedan, which this brief fixes. Runs beside B14 (what-if) and B18 (layout and phone polish); B15 (compare) and B17 (challenges) build on it |
| Check | npm test, and Verify in the browser at 1280 px and 375 px, including a private window. No physics change, so no full review |

## Why

This is feature c of the author's first spec. Today a reload throws the car away, and a kid can't keep a favourite build to come back to. This brief adds two things:

- **Autosave**, so a reload keeps the car.
- **A few named save slots** with a picture of each car, so a kid can keep their best builds.

It also gives later briefs one safe way to load a whole car: B17 needs it for a challenge's starting car, and B15 for comparing saved cars.

## Scope

### 1. What a saved build is

- **`DEFAULTS`** (in `state.js`): a deep copy of `st` taken at the end of `state.js`, after every `Object.assign` line. A comment says "keep this last: state fields go above it". It is the app's starting car.
- **A saved build** is `{ v: 1, st: { …every key of DEFAULTS except SKIP } }`.
  - `SKIP = ['pts', 'info', 'log', 'best', 'page', 'mult']`: these are worked out from other fields (the outline and its numbers), belong to this visit (the run log, the best time) or are preferences (the page, the sim speed).
  - Everything else is kept: parts, Customise picks, chassis, driver sliders, cruise speed, mode, paint, aero, extras and the drawing.
- **The drawing.** `st.stroke` is the kid's own line before snapping, in stage px (760 × 340), already sat on the floor. Store it with each number rounded to 0.1 px.
  - A new field **`st.preset`** says which "Start from" body is in use (`'sedan'` by default), or `null` for the kid's own drawing.
    - The preset chips set it (`main.js`).
    - Finishing a drawing sets it to `null` (`sketch.js` `endStroke`).
  - On load, a preset body is rebuilt from `presetPx(st.preset)`, so preset cars follow any later tweak to the presets. A drawn body uses its saved stroke. Either way it goes through `setStroke`, so it snaps around today's parts.
- **Loading is migration.** `fromSaved(obj)` starts from `structuredClone(DEFAULTS)` and copies in each saved key that is known and has the right shape:
  - the same type as the default (number, string, array, plain object), or `null` where the default allows it (`power`, `wheelC`, `suspC`, `chassis.mount`, `stroke`, `preset`);
  - `chassis` is merged over `DEFAULTS.chassis`;
  - quick-pick values are checked against their tables: for each GROUPS entry with a `table`, no `multi` and a key with no dot, a value that isn't a key of the table becomes the default;
  - slider values are clamped to the group's `slider` min and max;
  - unknown keys are dropped.
  - Missing fields come from DEFAULTS, so **a build saved today still loads after later briefs add fields**.
  - A final check: `buildSpec` on the loaded state inside try/catch. If it throws or gives a mass or price that isn't a finite number, the build is refused and the app says "That saved car couldn't be read, so here's the lab sedan."
- **Versions.** The key stays `carlab.builds.v1` while fields are only added. Bump to `v2` only if a field changes meaning, with one `MIGRATE[1](obj)` step. Say so in the file's first line.

### 2. Storage

- One key: `localStorage['carlab.builds.v1'] = { auto: build | null, slots: [ { name, at, build } | null, … ] }`, with `SAVES.slots` (6) entries.
  - `at` is the date, 'YYYY-MM-DD', as in B11.
- A small `src/store.js` holds the try/catch helpers B11 wrote inline: `loadJSON(key, fallback)` and `saveJSON(key, value) → true | false`. Neither ever throws (private mode, a full quota, or Node). B17 uses them too. `badges.js` stays as it is.
- **Private mode or no storage:** everything works for the visit. The "My cars" panel says "Saving is off in this browser, so your cars last until you close the page." Its Save buttons are disabled. Test whether storage works by writing and removing a test key.
- **Full storage:** if a save fails, say "No room to save. Delete a car first."

### 3. Autosave

- Save the current build as `auto` about `SAVES.autoMs` (800 ms) after the last change. Hook it in at:
  - `refreshSpec` (`bin.js`): every part, slider and drawing change goes through it;
  - the paint swatch click (`main.js`).
- Also save straight away on `pagehide`.
- **At start-up** (`main.js`), in place of `setStroke(presetPx('sedan'))`: if there is an `auto` build, apply it; otherwise start the default car as today.
- `applyBuild(stateLike)` (`src/saves.js`) is the one way to load a whole car. B17 and B15 use it.
  1. Migrate the build.
  2. `Object.assign(st, …)`.
  3. Sync the controls that live outside GROUPS: the preset chips (`aria-pressed` from `st.preset`), the paint swatches, the mode chips and the sim speed chips.
  4. `resetSim()`.
  5. `setStroke(st.preset ? presetPx(st.preset) : st.stroke)`, which snaps and refreshes everything.
  6. Draw the visible page again.
- **The run log and the best time are not saved.** A reload gives a fresh log with the same car.

### 4. The lab sedan comes from DEFAULTS

`report.js` takes `LAB_ST = structuredClone(st)` when it loads (B12b). With autosave restoring the car at start-up, that copy could be the kid's car. Replace it with `structuredClone(DEFAULTS)` (and its info from `presetPx('sedan')`, as now). This was noted at B12b's merge in `docs/notes.md`.

### 5. "My cars"

- **A "My cars" button** in the car summary, under "Test drive →". On a phone it sits inside the bottom sheet. It opens a native `<dialog id="saves">` with an `aria-label`; Escape and a ✕ button close it.
- **Six slot cards in a grid**: 3 across when wide, 2 at 375 px. Each filled card shows:
  - **a picture of the car**: a small canvas (about 160 × 64) drawn from the saved build with `drawCar` in its own paint. Worked out from the build when the dialog opens: snap the stroke around the build's hard points (`hardOf`, `snap` and `analyze`, all pure, from `body.js`). No images are stored;
  - **the name**, the date, and one line: "Battery electric · $31,500 · 1,546 kg" (from `buildSpec`);
  - **buttons:** **Load**, **Rename** and **Delete**.
- **An empty slot** shows "Empty" and a **Save here** button.
- **At the top:** "**Save this car**" puts the current car in the first empty slot. When all six are full it says "All 6 spaces are full. Tap Save here on a car to replace it." Each filled card then also gets a **Save here** (replace) button with a `confirm()`.
- **The default name** is the body (the pressed preset's name, or "My own shape") and the power system: "Teardrop · Battery electric". Add " 2", " 3" when the name is already taken.
- **Rename:** an inline text input in the card (up to `SAVES.nameMax`, 30 characters). Enter or leaving the field saves it, and Escape cancels.
  - Shown as text, never as HTML: escape it like `shelf.js` does.
- **Delete:** a `confirm('Delete "…"? This can\'t be undone.')`.
- **Load:** a `confirm('Load "…"? Your current car will be replaced. Save it first if you want to keep it.')`, then `applyBuild`. The dialog closes, and the app goes to the first page.
- ~~"Start again with the lab sedan" link in the dialog~~: replaced by **Start over** (section 6), kept apart from My cars.

### 6. Start over (added mid-build at the author's request)

With autosave, a reload no longer gives a fresh car, so the car summary gets a **Start over** button beside My cars.

- It loads `DEFAULTS` through `applyBuild` (the drawn stroke goes, the default sedan comes back): the same spec and drive as a first visit.
- It keeps the saved slots, the badges and the run log.
- One `confirm('Start over with the default car? Your saved cars stay.')`.
- An **Undo** button then brings back the car from just before, for `SAVES.undoMs` (10 s) or until the next change.
- A 44 px ghost button: a button, but not a primary one.
- Every button is a real button: at least 44 px tall on a phone, with a hover and a pressed state.

## Not in scope

- Sharing a build by link or file, and import and export. These could be a later brief: a build is small enough for a URL hash.
- Saving the run log, the best time or the report.
- Syncing between tabs or devices. The last save wins.
- Saving badges differently (B11's key stays).
- Compare (B15) and challenges (B17). They only use `applyBuild` and `store.js`.

## Where it goes

**Owns (new files):**
- `src/store.js`: `loadJSON` and `saveJSON`.
- `src/builds.js`, pure (Node can test it): `SKIP`, `toSaved(st)`, `fromSaved(obj)`, `bodyOf(build) → { px, info }` (the snapped outline, for pictures and for tests), `stateFor(partial) → a full state` (DEFAULTS plus the partial, migrated, with `stroke`, `pts` and `info` filled in by snapping as the app does, so Node tests build cars exactly like the app; B17 uses it), and the slot functions `saveSlot`, `renameSlot` and `deleteSlot` on the stored object.
- `src/saves.js`, the DOM part: `applyBuild`, autosave (`scheduleSave`, `saveNow`), and the "My cars" dialog.
- `test/saves.test.js`.

**Shared files, each touched only by a small hook marked `// B16 saves`:**
- `src/state.js`: `st.preset = 'sedan'` (one `Object.assign` line), and `export const DEFAULTS` as the last line.
- `src/report.js`: `LAB_ST` from `DEFAULTS`.
- `src/main.js`:
  - the preset click sets `st.preset = k`;
  - the paint click calls `scheduleSave()`;
  - start-up applies the autosaved build;
  - `addEventListener('pagehide', saveNow)`.
- `src/sketch.js` `endStroke`: `st.preset = null`.
- `src/bin.js` `refreshSpec`: `scheduleSave()`.
- `src/summary.js` `buildSummary`: the "My cars" button.
- `index.html`: `<dialog id="saves">`.
- `src/tuning.js`, **at the end**: `SAVES = { slots: 6, autoMs: 800, nameMax: 30 }`, each with a kid comment.
- `styles.css`, **at the end**: one marked block for the dialog and the slot cards.
- `README.md`: code map lines for the three new files.

B18 (layout and phone polish) also edits `main.js` and `summary.js`. Keep these hooks to single lines so either brief can merge first.

## Acceptance

- `test/saves.test.js`, one car each:
  - `DEFAULTS` has every key `st` has when it loads, and `st.preset` is `'sedan'`.
  - Round trip: a teardrop with gasoline, sport tyres, race suspension, boldness 100 and red paint goes through `toSaved`, then `JSON.stringify`, `JSON.parse` and `fromSaved`. Its `buildSpec` mass, price and Cd match the original exactly.
  - `stateFor({})` gives the default car: its `buildSpec` mass and price equal the app's starting car, and a time trial is about 115 s.
  - A drawn body (`preset: null` with a stroke) comes back with the same `bodyOf` info (length, height, area) as before saving.
  - Migration: a build missing `wing`, `chassis.track` and `brakeX`, with an unknown key `foo`, loads with the defaults for the missing fields and no `foo`.
  - Bad values: `tire: 'banana'` becomes `'std'`, and `bold: 500` is clamped to the slider's maximum.
  - Broken data: `fromSaved('nonsense')`, `fromSaved(null)` and `fromSaved({ v: 1, st: { sys: 42 } })` don't throw, and give the default car.
  - The lab sedan follows DEFAULTS: with `st.sys = 'gas'` set before `labSpec()` is first called, `labSpec().cost` equals the default car's price. Put `st` back afterwards.
  - `loadJSON` and `saveJSON` with no `localStorage` (as in Node) return the fallback and `false`, and don't throw.
- All other tests pass unchanged. The default car's numbers are unchanged.

## Verify

1. Clear localStorage and load the page: the default car, as today.
2. Pick the teardrop, gasoline, sport tyres and red paint. Change boldness. Reload: the same car, paint and slider values. The run log is empty.
3. Draw your own body and reload: the same drawing, snapped as before. Pick the truck and reload: the truck and its long wheelbase.
4. Open My cars and press Save this car: slot 1 shows the picture, "Teardrop · Gasoline engine", today's date and the price. Rename it "Red rocket", then reload: still there.
5. Change the car, then Load "Red rocket" and accept the confirm: the red teardrop is back. Delete it and accept the confirm: the slot is empty.
6. Run the kid's car, then the lab sedan comparison still shows "lab sedan 115.2 s" for a time trial (not the kid's car).
7. In a private window, saving is turned off with the message, and everything else works. Fill all six slots: the message about full slots shows.
8. At 375 px the dialog fits, there are 2 cards across, the buttons are at least 44 px tall, and nothing scrolls sideways. Dark theme is readable. The console has no errors.

## Questions (the implementer takes the defaults)

- **Implementer's choices:**
  - *"Start over" or "New car"?* Start over: it gives back the same default sedan, not a blank, so "new car" would promise something else.
  - *The dialog's "Start again with the lab sedan" link?* Dropped, so there's one reset, kept apart from My cars.
  - *Drawn bodies are rounded to 0.1 px when drawn*, not only when saved, so a reload gives exactly the same numbers.
  - *`stateFor({ preset: 'truck' })` keeps the default medium wheelbase*: it loads, it doesn't click the chip. Pass `chassis` too for the truck's long one.
  - *Card pictures* swap the build's paint and wheels into `st` for a moment, because `drawCar` reads them from `st` (no change to `draw.js`).

- **How many slots?** Default: 6 (`SAVES.slots`).
- **Store the picture as an image?** Default: no. Draw it from the build when the dialog opens, so storage stays small and the picture always matches today's drawing code.
- **Save the run log too?** Default: no. A reload starts a fresh log, and the badges keep the record of achievements.
- **Should a preset body use its saved outline or today's preset?** Default: today's preset (`presetPx(st.preset)`), so presets stay up to date. Drawn bodies keep their stroke.
- **Confirm before Load?** Default: yes, because the current car isn't kept anywhere except the autosave, which the load replaces.
- **Where is the "My cars" button?** Default: the car summary (the side column when wide, the bottom sheet on a phone). If B18 has merged, put it under the summary and above the trophy shelf.

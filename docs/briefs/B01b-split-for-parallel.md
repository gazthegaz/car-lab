# B01b. Split the code so briefs can run in parallel

| | |
|---|---|
| Status | in review (brief/B01b-split-for-parallel) |
| Depends on | B01 (the engine builder). Runs beside B01c (hybrid fixes), which only touches `Sim` and `tuning.js` tables: leave `Sim` alone |
| Check | npm test, plus the default car and a few builds giving identical numbers before and after (pure refactor). No review. |

## Why

The author, 2026-12-19: "if refactoring the code helps to go faster let's do it." The next wave runs three or four implementers at once:
- B02a (the parts pages);
- suspension, wheels and tyres, and aero options;
- B10 (the report card).

Today they would all edit `src/ui.js` and `buildSpec` in `src/sim.js`, and spend their time on merge conflicts. Split them so each brief owns its own files.

## Scope

1. **Spec pieces.** `buildSpec(state)` becomes a short pipeline over per-area modules in `src/spec/`:
   - `body.js`: Cd, A, materials, frame and panel mass;
   - `power.js`: B01's composer, moved from `src/build.js` if it lives there;
   - `suspension.js`;
   - `wheels.js`: wheels and tyres;
   - `brakes.js`;
   - `aero.js`: empty for now.

   Each piece exports `apply(state, spec)`, which adds its fields, its mass items (mass and height, for hcg) and its `costParts` entry. `buildSpec` runs them in order, then works out the totals in one place: m, hcg, aLat, aTip, cost and t100. A new option area is a new piece plus one line in the list.
2. **UI split.** `src/ui.js` becomes:
   - `bin.js`: parts bin and spec sheet (B02a will replace it with pages);
   - `report.js`: verdict, head, result grid, energy flow and `notes()`;
   - `log.js`: the run log;
   - `hud.js`: the HUD.

   **Report notes become a list of small rule functions** in `report.js`, each `(out, spec, drv) → string | null`. A brief adds a note by adding a function, not by editing a long if-chain.
3. **The result grid is a list of stat makers**, so B10 (the report card) can add its card without touching the others.
4. **Note thresholds into `tuning.js`.** While moving the report notes into rule functions, move their inline thresholds into a `NOTES` table in `src/tuning.js`, with units and kid comments: B01's `c.boostV > 12`, `p.L >= 4` and the `0.5` kW, and the older notes' numbers. The values stay the same, so the text stays the same.
5. **No behaviour change.** Every test passes unchanged, apart from import paths.

## Not in scope

Any new option, new text or UI change.

## Where it goes

`src/sim.js` (buildSpec only), the new `src/spec/*.js`, `src/ui.js` and its split, `src/main.js` imports, the README code map, and test imports.

## Acceptance

- `npm test` is green.
- A new test checks that `buildSpec` gives exactly the same m, Cd, Pmax, Fmax, eff, hcg, aLat, aTip, cost and t100 as before. Record a fixture of about 12 builds from `main` before the split; the default car, the B01 presets and carbon must be among them.
- `ui.js` is gone or under 50 lines.
- No file in `src/spec/` imports the DOM.

## Verify

The app looks and behaves exactly as before. Run one cruise and one time trial and compare the report text with `main`: it should be identical. The console has no errors.

## Questions

- **Should the fixture stay?** Default: yes, as `test/fixtures/spec-before-split.json`, so later briefs can see whether they changed old numbers.
  - Taken: kept, with 14 builds (default car, the six engine presets, carbon, gas, simple hybrid, hydrogen, two EVs, an own-battery diesel hybrid). Checked again after B01c (hybrid fixes) merged: no spec number changed.
- **Where does the driver's mass go?** Not in the brief. Taken: its own tiny piece, `src/spec/driver.js`, so B13 (driver and chassis) has a home for it. The piece order (body, wheels, brakes, power, driver, suspension, aero) adds the masses in the old order, so the numbers match to the last digit.
- **Where do resetSim, setBody and money live?** Taken: `resetSim` in `hud.js`, `setBody` in `bin.js`, `money`, `priceWord`, `boldWord`, `skillWord` and the verdict words in `report.js`. `ui.js` is gone; `sketch.js` imports `setBody` from `bin.js` (import path only).
- **Should the carbon note still read the app state?** Taken: no. The body piece puts `frame`, `panels` and `area` on the spec, so every note rule only reads `(out, spec, drv)`.

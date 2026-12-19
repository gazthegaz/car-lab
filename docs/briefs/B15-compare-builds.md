# B15. Compare two builds side by side

| | |
|---|---|
| Status | done 2026-12-19, merged e238912 |
| Depends on | B12a and B12b: `src/trace.js`, the energy bars in `report.js` and the run log. B10 (the report card). B16 (saving builds): `applyBuild`, `builds.js` and saved cars as a source, so start this after B16 merges. B18 (layout and phone polish) owns the page order, so this brief adds its page at the end of the Test half |
| Check | npm test, and Verify in the browser at 1280 px and 375 px, in light and dark. No physics change, so no full review |

## Why

This is feature b of the author's first spec. Kids learn by changing one thing and comparing. Today they can only compare a run with the run just before it: the ghost on the trace and the second energy bar. They can't set their best car against their newest idea and see every difference at once.

This brief lets a kid **pin** one build as **A** and put the newest run beside it as **B**. They see the key numbers, the energy bars on one scale, the speed traces overlaid and the report cards.

## Scope

### 1. What gets compared

- **A build** is a car plus its results:
  - `label`: what the kid sees ("Run 3", or a save's name);
  - `c`: the car, from `buildSpec`;
  - `card`: B10's report card, which holds the two hidden tests, `tests.cruise` and `tests.trial`;
  - `run`: the kid's own drive, or null;
  - `saved`: a B16 build of the state, for "Load this car";
  - `picture: { info, color }`, to draw the car.
- **Fair drives.** The comparison uses **the two hidden standard tests** that every run already has (`o.card.tests`): the 90 km/h cruise and the time trial, each with that build's own driver. Both cars are measured the same way, whichever mode the kid ran. One muted line says so: "Both cars on the same two drives: a 90 km/h cruise and the time trial."
- **Keep what's needed on each run.** In `logRun`, add `o.build = { c, saved: toSaved(st), picture: { info: st.info, color: st.color } }` to each log entry, so any row can be pinned later.

### 2. How a kid picks the two

- **A is pinned with "📌 Pin for compare"**, from any of three places:
  - **the report:** a ghost button at the top right. It pins this run as A and changes to "Pinned as A ✓".
  - **a run-log row:** a new last column, "Compare", with a small **Pin** button in each row. Only the button is a control, so the row stays display-only (B12's rule). The pinned row's button reads "A ✓" (`aria-pressed="true"`).
  - **"My cars"** (B16): a **Compare** button on each saved car. It builds the car from the save (`fromSaved`, `bodyOf`, `buildSpec`), runs `reportCard` for its two hidden tests (a few ms), and pins it as A under the save's name.
  - Pinning again replaces A.
- **B is the newest run by default.**
  - A `<select>` on the Compare page, "Compare with", lists the logged runs ("Run 7 (newest)", "Run 6", …), so a kid can choose another.
  - If the car has changed since the newest run, a muted line says "Your car has changed since run 7. Run it to compare the new version."
- **Swap** puts A and B the other way round. **Clear** unpins A.
- **Before anything is pinned**, the Compare page shows one line: "Pin a run to compare it: press 📌 Pin for compare on a report or a run-log row."

### 3. The Compare page

A new page at the end of `PAGES`: `{ id: 'compare', n: 'Compare', step: 'test', view: 'compare', teach: 'Put two cars side by side and see what your change really did.' }`. Top to bottom:

1. **Two pictures, "A: Run 3" and "B: Run 7 (newest)"**, each about 220 × 80, drawn from each build's `picture` with `drawCar`, the way the summary draws the car. Each has a **Load this car** button: `applyBuild` after a `confirm()`.
2. **Key numbers:** a quiet table with columns A, B and Change.

   | Row | From |
   |---|---|
   | Price | `c.cost` |
   | Mass | `c.m` |
   | Power | `c.Pmax` (kW) |
   | Drag Cd | `c.Cd` |
   | 0–100 km/h | `c.t100` |
   | Time trial | `tests.trial.finishT`, or how it ended |
   | Energy at 90 km/h | `tests.cruise.whkm` |
   | Range at 90 km/h | `tests.cruise.range` |
   | Overall grade | `card.overall` |

   - Change is B − A, in B12b's delta style: `--good` when better, `--warn` when worse, and nothing when it rounds to zero.
   - Rows that changed are `--ink` 600 weight and the rest are muted, as in the run log.
   - Whole numbers with separators, in the report's units.
3. **Report cards side by side:** one row per grade, with A's chip, B's chip and the grade name. A small ▲ in `--good` marks a grade that went up, and a ▼ in `--warn` one that went down.
4. **Where the energy went:** a seg control picks **Cruise 90 km/h** or **Time trial**, starting on the mode of B's own run.
   - Two stacked bars, "A: Run 3" and "B: Run 7", **on one shared Wh scale**, drawn by `report.js`'s energy bars.
   - The growth note names the slice that changed most from A to B.
5. **Speed traces overlaid**, for the test the seg control picks: a `<canvas>` 760 × 150 drawn by `drawTrace`.
   - B is the main line, coloured by braking and regen, with B's corner speeds.
   - A is the dashed ghost, labelled "A".
   - One muted line under it gives the biggest time gap: "B was 6.1 s faster. It gained most in the Hairpin (52 → 61 km/h)."

All of it is display only, apart from the pin, select, seg, swap, clear and load controls, which look like controls (B12's rule).

### 4. Reuse, not copies

- `report.js`: export the energy bars as `energyBars(runs, note)`, with `runs = [[out, label, lossName], …]`. `showReport` calls it with this run and the last, as today, so the report doesn't change.
- `trace.js`: `drawTrace` also accepts a finished drive in place of the live Sim, `{ trace, done: true, x: out.dist, trial: out.trial }`. The ghost gets an optional `label`; without one it stays `'run ' + n`, as today.
- `grades.js` and `cardHtml` stay as they are. The side-by-side cards are a small renderer in `compare.js` that uses the same `.chip-grade` classes.

## Not in scope

- Comparing more than two builds, or a table of every run.
- Keeping the pinned A after a reload. It lasts for the visit; to keep a car, a kid saves it in My cars.
- New measures, or drives beyond the two hidden tests.
- Changes to the report, the run log's other columns, or the ghost on the Test drive page.

## Where it goes

**Owns (new files):**
- `src/compare.js`:
  - `pinFromRun(o, n)`, `pinFromSave(slot)`, and the pinned state;
  - `compareRows(A, B)`: pure, returns the key-number rows with their deltas and better or worse;
  - `renderCompare()`: the DOM.
- `test/compare.test.js`.

**Shared files, each touched only by a small hook marked `// B15 compare`:**
- `src/log.js` `logRun`: store `o.build`, and add the Pin cell to the row.
- `src/report.js`: the pin button in `showReport`, and the `energyBars` export above. The report must look exactly as before, apart from the button.
- `src/trace.js`: the optional ghost `label`, and accepting a finished drive.
- `src/pages.js`: the Compare page at the end of `PAGES`.
- `src/main.js` `showPage`: `if (p.id === 'compare') renderCompare();`.
- `src/saves.js` (B16): the Compare button on each slot card.
- `index.html`: `<div class="view" id="page-compare" …>` with its canvas, and a "Compare" `<th>` in the run log. The empty row's colspan goes to 12.
- `src/tuning.js`, **at the end**: any new numbers (`COMPARE.picW`, `COMPARE.picH`), each with a kid comment.
- `styles.css`, **at the end**: one marked block.
- `README.md`: the code map line.

## Acceptance

- `test/compare.test.js`, one car each:
  - `compareRows` for the default car against itself: every change is empty and no row is marked changed.
  - The default car (A) against the same car on sport tyres (B): the time trial change is about −8.4 s and marked better. The price change is +$300 and marked worse.
  - Gasoline (A) against the default electric car (B): energy at 90 km/h is marked better for B, and the power row changed.
  - `energyBars` with two runs: the bar of the run that used twice the energy is twice as long (B12a's rule, through the new signature).
- `test/trace.test.js` and every other test pass unchanged.

## Verify

1. Run a time trial of the default car. Press 📌 Pin for compare on the report: it reads "Pinned as A ✓".
2. Switch to sport tyres and run a time trial. Open Compare: A is run 1 and B is run 2 (newest). The time trial shows −8.4 s in green and the price +$300 in orange. The Speed and Handling grades have a ▲.
3. Switch the seg to Cruise 90 km/h: the bars and the trace change to the cruise test.
4. Press Pin on run 2's log row, then pick run 1 in "Compare with": A and B swap places in the numbers.
5. Save a car in My cars, change the car and run it. Press Compare on the saved card: A carries the save's name and its numbers. Load this car brings it back after a confirm.
6. Change a part without running: the "Your car has changed since run N" line appears.
7. At 375 px: the pictures stack, the table fits (Change can drop under each value), the trace scales, the buttons are at least 44 px tall, and nothing scrolls sideways. Dark theme is readable. The console has no errors.

## Questions (the implementer takes the defaults)

- **Compare the kid's own runs, or the hidden standard tests?** Default: the standard tests, so both cars are measured on the same drives. The mode of the kid's own run only picks which test the bars and trace start on.
- **Is B always the newest run?** Default: yes, unless "Compare with" picks another.
- **Can a saved car be compared without running it?** Default: yes. Its two hidden tests run when it is pinned.
- **A page of its own, or a section under the report?** Default: its own page at the end of the Test half, because the report is already long. B18 (layout and phone polish) sets the final page order.
- **Keep A after a reload?** Default: no.

Implementer's choices:

- **The tab strip.** Compare is its own tab (the brief's default), so the strip now wraps at 1280 px. It wraps tidily, though: Build on the first row and Test (Wind tunnel, Test drive, Compare) on the second, because each half wraps as one piece. B17's Challenges tab will make it two rows anyway.
- **The report's pin button** is added in `log.js`, next to the badge banner, because that's where the run number is known. `showReport` is unchanged apart from the `energyBars` call, so the report looks exactly as before.
- **`energyBars(runs, note)`.** The growth note (runs[1] → runs[0]) appears only when `note` is given. Compare passes no note and writes its own line instead: "The biggest change: air went from 639 to 719 Wh." It names the slice that changed most in Wh, whether it went up or down.
- **`drawCar` has an optional `look`** (`{ color, wheel, wheelC }`, default `st`), so A and B are drawn in their own paint and wheels. The "My cars" pictures still swap `st` as before.
- **Changes are worked out from the numbers as shown**, so the Change column always matches A and B. For example, 264 → 274 Wh/km reads +10, not +11.
- **Power** is shown as "140 kW (188 hp)", and more power counts as better. The overall grade's change reads "▲ 1 grade".
- **"Your car has changed since run N"** ignores the drive mode, which isn't part of the car. A change of cruise speed counts as a change.
- **Swap with a saved car as A:** B becomes that saved car, and it shows as an extra first entry in "Compare with". Picking a run there goes back to the log.
- **Load this car** stays on the Compare page afterwards, so the kid sees the "car has changed" line, rather than jumping to page 1 as My cars does.
- **A pinned saved car with no runs yet** shows "A: … is pinned. Run a test drive to get a B to compare with it."


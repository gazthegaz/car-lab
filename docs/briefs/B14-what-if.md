# B14. "What if?": power curves and quick sweeps on the report

| | |
|---|---|
| Status | in progress (brief/B14-what-if) |
| Depends on | B12 (the data display): the report, the lab sedan's cached drive and the Tufte rules. Nothing else in this wave, so it can run beside B16 (saving builds) and B18 (layout and phone polish) |
| Check | npm test, and Verify in the browser at 1280 px and 375 px, in light and dark. No physics change (it only runs hidden drives of copies), so no full review |

## Why

This is feature a of the author's first spec. Let a kid ask "what if I change X?" and see the answer without building and driving it again. Today a kid needs one run for each change, and the run log shows single points, not the shape of the trade-off. Two pictures teach the core lessons of Car Lab at a glance:

1. **Power to keep going, against speed.** The power to push the air grows with the cube of speed, but rolling grows only in step with speed, and a hill adds a big slice. Kids see why 140 km/h is so expensive.
2. **Energy per km, against one input.** Sweep cruise speed, mass, drag (Cd) or tyres across a range and draw the curve, with the kid's own car marked. "Change one thing" becomes a whole line of answers at once.

## Scope

### 1. Where it shows

- A closed `<details class="whatif">` at the end of the report's "Where the energy went" section: after the energy bars and their growth note, before "Test driver notes". Its summary reads **"What if…? Try changes without building them"**.
- **Nothing is computed until it is opened.** Opening it draws chart 1 at once and runs the default sweep for chart 2.
- It uses the car and driver **of this run** (`s.c`, `s.drv`, `s.vt`) and a copy of `st` taken when the report is drawn. Changing parts later doesn't change an old report.

### 2. Chart 1: "Power to keep going"

This chart is worked out from formulas, with no drives. At speed v (m/s) on a straight road, at steady speed:

- rolling: `Crr × m × g × v`
- air: `½ × ρ × Cd × A × v³`
- hill: `m × g × v × slope`, where slope is the climb's average, `TRACK.hillHeight / TRACK.rampLength` (5.6 %)

These match the "Power to hold … on flat road" line on the summary's spec sheet (`summary.js`), so the two never disagree. Export them as `powerParts(c, v) → { roll, air, hill }` in W.

The chart is an inline SVG, about 640 × 220 logical px, at `width:100%`:
- **Axes:** x runs from 0 to `WHATIF.powerTopKmh` (160 km/h), or to the car's top speed if that is higher. y is kW, from 0.
- **Stacked areas, back to front:** rolling at the bottom (`--e-roll`), then air on top of it (`--e-air`). Above them, a dashed line labelled **"uphill (5.6 % slope)"** shows rolling + air + hill.
- **Direct labels, no legend:** "rolling" and "air" sit inside their areas near the right end, and the dashed line is labelled at its right end.
- **A horizontal line for the car's most power** (`c.Pmax`), labelled "most your motor can give: 150 kW". Say "engine", "motor" or "engine + motor" to match the car, using the report's `LOSS_NAME` words.
  - Where the flat curve crosses this line is about the top speed on the flat. Where the uphill line crosses it is the top speed up the hill.
  - Label each crossing that falls inside the chart: "top speed on the flat ≈ 185 km/h", "uphill ≈ 150 km/h".
- **A tick at the kid's cruise speed** (90 km/h after a time trial), with one readout line under the chart: "At 90 km/h: air 9.8 kW + rolling 4.1 kW = 13.9 kW on the flat. Up the hill: 33 kW."
- **One muted takeaway line:** "Twice the speed needs 8 times the power for the air, but only twice for the tyres."
- **Grid:** three faint kW lines at round numbers, labelled at the left, and km/h ticks at 0, 50, 100 and 150. No frame.

### 3. Chart 2: "Energy per km if you change…"

A row of chips picks the input. They are real controls: `.chip`, `aria-pressed`, and reachable by keyboard. Each choice runs **quick hidden drives** of copies of the car, with `GRADES.dt` and the run's driver, then draws one line (or bars, for tyres):

| Chip | x axis | What changes on the copy | Drives |
|---|---|---|---|
| **Cruise speed** (default) | `WHATIF.speeds`: 30 to 140 km/h in steps of 10 | the target speed | 12 cruise drives |
| **Mass** | the car's mass + `WHATIF.massKg` (−400, −200, 0, +200, +400 kg) | ballast: `m` and `mi` both change by the same kg, and nothing else (grip, centre of mass and price stay) | 5 cruise drives |
| **Drag (Cd)** | `WHATIF.cds`: 0.20 to 0.90 in steps of 0.10, plus the car's own | `Cd` only | 8 or 9 cruise drives |
| **Tyres** | the TIRE quick picks, in table order | a real rebuild: `pickEntry` on the Wheels page's tyre group, on a deep copy of `st`, then `buildSpec` (the same way `groupDeltas` tries picks) | a cruise and a time trial each |

- **y axis:** Wh per km on a cruise at the run's cruise speed. After a time trial it uses 90 km/h, and the subtitle says so: "cruise at 90 km/h".
- **The kid's own car** is a 6 px `--accent` dot on the line, labelled "your car: 264 Wh/km". On the speed sweep the dot sits at the run's cruise speed.
- **The lab sedan** shows on the speed sweep only, as a 1 px `--muted` line of the default car at the same speeds, labelled "lab sedan" at its right end. It never changes, so cache it per driver, like `labRun`.
- **A drive that doesn't finish** (rolled, spun, stuck, ran out of energy, crashed) leaves a gap in the line. Mark the gap with a small ✕ and the word from `VERDICT` at that x ("rolled over"). Kids learn where a change breaks the car.
- **Tyres are bars, in two rows:** Wh per km on the cruise, and time trial seconds. There is one bar per tyre, and the car's current tyre is outlined in `--accent`. This shows the tyre trade-off: grippy tyres are fast but thirsty.
- **One muted takeaway line** from the data, for example:
  - speed: "Going from 90 to 120 km/h uses 58 % more energy per km."
  - mass: "Each 100 kg more costs about 9 Wh per km."
  - Cd: "Cutting Cd by 0.1 saves about 24 Wh per km at 90 km/h."
  - tyres: "Full slicks: 15 s faster, but 14 % more energy than Eco."
- **The same quiet style as B12:** thin lines, a faint grid, direct labels, no legend, and no pointer cursor on the chart.

### 4. Keep it cheap

- Each sweep must finish in **under about 200 ms** on a laptop. Today, 12 cruise drives of the default car take about 80 ms in Node. Run it straight after the click, with no worker and no animation.
- Cache results by sweep and build (a key from the state copy and the driver), so reopening a chart or switching back to it is instant.

## Not in scope

- Sweeping other inputs (wheels, brakes, power parts). The sweep list is data in `whatif.js`, so a later brief can add each with one line.
- Changing the car from the chart ("use this"). It is display only.
- Time trial sweeps of speed, mass or Cd. Only tyres get a time trial row.
- Hover readouts, or tapping points.
- Any change to the physics, the rest of the report or the run log.

## Where it goes

**Owns (new files):**
- `src/whatif.js`:
  - `powerParts(c, v)`;
  - `sweep(kind, stateCopy, c, drv, vt) → [{ x, label, out }]`, which is pure and testable in Node;
  - `mountWhatIf(s)`, the DOM part: the details, the chips and the two SVG charts.
  - Its first line states the contract.
- `test/whatif.test.js`.

**Shared files, each touched only by a small hook marked `// B14 what-if`:**
- `src/report.js` `showReport`: one empty `<div class="whatif-slot"></div>` after the energy bars and the growth note. Also export `LOSS_NAME` (`VERDICT` is already exported).
- `src/log.js` `logRun`: one line after `showReport`: `mountWhatIf(s)`.
- `src/tuning.js`, **at the end**: `WHATIF = { powerTopKmh, speeds, massKg, cds }`, each with a kid comment ("km/h, the cruise speeds the what-if chart tries").
- `styles.css`, **at the end**, in one marked block: `.whatif`, its row of chips, and the SVG's colours as CSS variables, so dark mode works.
- `README.md`: one code map line.

## Acceptance

- `test/whatif.test.js`, one car each:
  - `powerParts` for the default car at 90 km/h: air + rolling equals the summary's formula (`½ρCdAv³ + Crr·m·g·v`) to within 0.1 W.
  - Doubling the speed makes `air` 8 times bigger and `roll` 2 times bigger, to within 0.1 %.
  - The speed sweep's 90 km/h point for the default car gives the same Wh/km as a normal 90 km/h cruise of it, so the dot lies on the line.
  - The Cd sweep for the default car: Cd 0.30 uses less energy per km than Cd 0.60.
  - The tyre sweep rebuilds with the real tyre: its Full slick time trial matches a normal time trial of the default car on full slicks.
- `test/sim.test.js` (the energy books) and all the other tests pass unchanged.
- Opening "What if…?" on the default car draws both charts in under 200 ms (Verify step 2).
- The default car's report, its numbers and the quick picks are unchanged (rule 6).
- At 375 px, every chip is at least 44 px tall and nothing scrolls sideways (B18's phone rules).

## Verify

1. Run the default car on a 90 km/h cruise. The report has a closed "What if…?" after the energy bars. The Performance panel shows no long task after the run.
2. Open it.
   - Chart 1 shows rolling and air stacked, the dashed uphill line, the "most your motor can give" line, and the readout at 90 km/h.
   - Chart 2 shows Wh/km from 30 to 140 km/h, with the dot at 90 and the lab sedan's line on top of it.
   - A temporary `performance.now()` log around the sweep shows under 200 ms. Remove it before committing.
3. Tap Mass, then Drag (Cd), then Tyres. Each chart draws at once, and the takeaway line changes. Tyres shows two rows of bars, with Standard outlined.
4. Build the truck with full slicks and boldness 100 %, and run a cruise. The tyre sweep's time trial row shows ✕ "rolled over" on the grippiest tyres.
5. Run a time trial. The subtitle says "cruise at 90 km/h", and chart 1's tick is at 90.
6. Dark theme: every line and label is readable. At 375 px, both charts fit the width, the labels don't overlap, and nothing scrolls sideways.
7. Hover the charts: no pointer and no change. The chips react like the other chips. The console has no errors.

## Questions (the implementer takes the defaults)

- **SVG or canvas?** Default: inline SVG. It scales cleanly on phones, its text is real text, and it needs no `hi()`. The speed trace stays on canvas.
- **Wh/km at the kid's cruise speed, or always at 90?** Default: at the run's cruise speed, and at 90 km/h after a time trial.
- **Mass as ballast, or a real rebuild?** Default: ballast (only `m` and `mi` change), so the line shows the effect of mass alone. The subtitle says "the same car, with weight added or taken away".
- **Show the lab sedan on the mass and Cd sweeps too?** Default: no, only on the speed sweep, to keep the others clean.
- **Should speed, mass and Cd sweeps also show time trial seconds?** Default: no. Only tyres, where that trade-off is the lesson.
- **Which slope for chart 1's hill?** Default: the climb's average slope (5.6 %). The steepest part is 1.5 times that. Mention it in the takeaway line only if it fits.

### Implementer's choices (B14 build)

- **Chart size:** the SVGs are drawn at the panel's real width (measured, and redrawn on resize) rather than a fixed 640 × 220 viewBox, so their text stays 12 px on a phone instead of shrinking to about 6 px. The height is `WHATIF.chartH` (220 px). Under `WHATIF.phoneW` (480 px) a few labels get shorter ("uphill", "top on the flat").
- **Extra numbers in `WHATIF`:** `powerMaxKmh` (400 km/h, the power chart never goes further), `powerHeadroom` (15 % above the top value), `minKg` (200 kg, the mass sweep skips lighter cars), `chartH`, `phoneW`.
- **The most-power label** also shows horsepower ("140 kW (188 hp)"), with the summary's `kwHp`. A hybrid says "engine + motor"; the rest use `LOSS_NAME`.
- **Takeaway when the kid's own point didn't finish:** the speed, mass and Cd lines say where it first broke ("At 70 km/h it rolled over.").
- **After a time trial,** the speed sweep's subtitle says "Your dot is a cruise at 90 km/h (this run was a time trial)"; the others start "Cruise at 90 km/h ·".
- **The tyre sweep** rebuilds from the state copy taken when the report is drawn; the other sweeps change copies of the run's car (`s.c`).
- **The chips always open on Cruise speed** for each new report.

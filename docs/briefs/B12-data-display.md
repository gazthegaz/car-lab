# B12. Better data display (a Tufte pass)

| | |
|---|---|
| Status | B12a done 2026-12-19, merged 7caf668; B12b in review (brief/B12b-data-display) |
| Depends on | B01b (the split): `report.js`, `log.js`, `hud.js`. The B02a and B10 parts of item 6 land after those briefs |
| Check | npm test, Verify in the browser in light and dark at 1280 px and 375 px. Physics unchanged (the sim only *records* more), so no full review |

## Why

The author (2026-12-19): "we are kind of cartoony which is nice because it's easy and approachable, but go read some edward tufte and think if any of that can apply and help us build better data in our UI." And: "affordances are good, and that is clickable should look clickable."

**Keep the cartoon.** The scene canvas, the sketch, the paint and the chips stay as they are. Tufte applies to the *data graphics*: the result report, the energy flow, the track strip, the run log and the spec numbers. A cruise test and a time trial of the default car show four problems:

1. **No "compared to what?"** "625 Wh per km" means nothing to a kid without a reference. Is it good? The only comparison anywhere is the trial's best time.
2. **The *where* is missing.** The report says the Hairpin was slowest at 52 km/h, but nothing pictures the drive: where the car was fast, where it braked, where the hill was. That is the story of the run.
3. **Twelve equal tiles.** The result grid gives "Time 129 s" and "Trial time 115.2 s" the same weight as "Slowest corner" and "This drive cost". Those two times disagree (one includes the run-off), which confuses. The headline gets lost.
4. **Ink without data.** The flow bars show "638.3 Wh" (a false decimal), each bar sits on its own white track, and the spec sheet's two-colour bar needs a legend.

## The rule: quiet data, obvious controls

Data ink stays quiet: thin lines, muted grids, no boxes around numbers. **Controls stay obviously controls**, and are never stripped in the name of data-ink:
- anything you can click or tap has a visible border or fill, a hover state, a pressed state and `cursor:pointer`, like today's `.chip`, `.opt` and `.btn`;
- nothing that only displays data looks clickable: no pointer cursor, no hover change, no button-like border on stat tiles, bars or charts.

In this brief the charts are **display only**. If a later brief makes a chart or a log row interactive (tap a run to make it the ghost, say), it must get those affordances, and a run-log row you can select looks like a `.opt` (border, hover, pressed).

## Scope

In priority order. Items 1–4 are the payoff. Items 5 and 6 are optional and can be dropped.

### 1. The speed trace (the biggest win)

A layered graphic under the track strip: **speed against distance**, with the hill and the corners behind it, and the previous run as a ghost on the same axes. It answers "where did I lose time?" and "where did the energy go?" at a glance: Tufte's micro/macro reading, the whole run and each corner in one picture.

```
 km/h
 150 ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
          ╱‾‾╲   ╱‾╲      ╱‾‾‾‾╲          ╱‾‾‾‾‾‾‾╲   ╱‾‾‾‾‾‾‾╲    ╱‾╲
 100 ┄┄┄ ╱┄┄┄┄╲┄╱┄┄┄╲┄┄┄┄╱┄┄┄┄┄┄╲┄┄┄┄┄┄┄┄╱┄┄┄┄┄┄┄┄┄╲┄╱┄┄┄┄┄┄┄┄┄╲┄┄╱┄┄┄╲┄
       ╱      ●       ●           ●     ╱           ●             ●     ╲
  50 ┄╱┄┄┄┄52 Hairpin┄71┄┄┄┄┄┄┄┄┄88┄┄┄╱┄┄┄┄hill 45 m┄94┄┄┄┄┄┄┄┄┄┄┄61┄┄┄┄┄╲
     ╱                       ░░░░░░░░░░░░░░░░░░░░░░░░░░░                 ╲
   0                   ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░
     (corner bands shaded behind; dashed ghost "run 3" not drawn here)
```

- **Canvas:** a new `<canvas id="ctr">`, 760 × 150 logical px (use `hi()` from `dom.js`, like `#cd` and `#co`), straight under `#co` in the drive view with the same 8 px gap. Not interactive: no pointer cursor.
- **The same x scale as the track strip:** `X0 = 24`, `X1 = 736`, `sx(d) = X0 + d / STOP_X * (X1 − X0)`. Share one `sx` so the strip and the trace line up to the pixel: each numbered band on the strip sits straight above its dip.
- **Layers, back to front:**
  1. **Elevation:** `trackH(d)` as a filled area in `--cv-grid`, in the bottom 40 % of the plot. One label, "hill 45 m", in `--muted` at the top of the hill. No axis.
  2. **Corner bands:** `--accent` at 0.18 alpha, full height, as on the strip. No numbers (the strip has them).
  3. **Speed grid:** 1 px `--cv-grid` lines at 50, 100 and 150 km/h only. Labels "50", "100", "150" in `--muted` 11 px at the left edge, and "km/h" once by the top one. No frame and no x axis line, because the strip above is the x axis.
  4. **Ghost:** the previous run, 1.5 px `--muted`, dashed `[4, 3]`, labelled once at its right end: "run 3".
  5. **This run:** 2.5 px, coloured by what the car was doing: `--cv-ink` driving or coasting, `--e-heat` braking, `--good` regenerating. Label the first braking stretch "braking" and the first regen stretch "regen", once each, 11 px, in their colour.
  6. **Corner minimums:** a 3 px dot and the speed in km/h ("52") at each corner's lowest point, 11 px, 600 weight, `--cv-ink`. The slowest corner also gets its name ("52 Hairpin").
- **Live:** the line grows while the car drives, and the ghost is there from the start, so it's a race against your last run.
- **Before any run:** the elevation, bands and grid, plus one muted line in the middle: "Your speed will be drawn here."
- **Ghost choice:** the previous run. In time-trial mode, if the best trial isn't the previous run, also draw the best at 1 px in `--good`, labelled "best".
- **Data the Sim must record:** `sim.trace`, one sample **every 10 m** (`TRACE_EVERY_M` in `tuning.js`): `{ v, mode }` in m/s with `'drive' | 'coast' | 'brake' | 'regen'` (`sim.mode` already has these). Push a sample when `floor(x / 10)` goes up: up to 360 a run. `finish()` copies it to `out.trace`. **Record only, no physics change,** so the energy books are untouched.

### 2. One energy bar per run, on a shared scale (small multiples)

Today there are five separate bars, each scaled to this run's total. You can't see the parts make a whole, and you can't compare two runs.

```
Where the energy went
this run  |▓▓▓ air 638 ▓▓▓|rl|s|▓▓▓▓ brake heat 812 ▓▓▓▓|▓▓ motor 536 ▓▓|  2,244 Wh  +472 back from regen
run 3     |▓ air 331 ▓|rl|s|heat|▓ motor 256|  947 Wh
          rolling 166 ┘   └ scrub 92
Brake heat ×6 when flat out.
```

- **One stacked bar per run,** segments in today's order: air, rolling, scrub, brake heat, engine or motor. 22 px tall, a 1 px `--panel` gap between segments, no track behind.
- **The scale is absolute Wh, shared by the bars shown:** the longest total fills the width, so a run that used twice the energy has a bar twice as long. This is the "compared to what?" the old bars couldn't answer.
- **Show this run and the previous run.** Two is enough; the run log holds the rest.
- **Direct labels, no legend:** the name and Wh go *inside* a segment at least 70 px wide (`#fff` on light, `--accent-ink` on dark; check contrast). Narrower segments get their label below, with a 1 px leader, in the segment's colour.
- **Numbers:** whole Wh with separators (`fmt(v / 3600)`), never decimals. The total goes right of the bar.
- **Regen:** muted text after the total, "+472 Wh back from regen", in `--good`. It isn't part of the "used" total.
- **The growth note:** when a segment grew more than 2× since the previous run, one muted line names the biggest: "Brake heat ×6 when flat out."
- **Colours move into CSS variables** `--e-air`, `--e-roll`, `--e-scrub`, `--e-heat`, `--e-loss` (today's hex in light, slightly lighter in dark), used by these bars, the trace and the spec-sheet split, so one thing has one colour everywhere.
- DOM, not canvas (flex `<div>`s like today's `.split`), so screen readers read it. Not interactive.

### 3. Compared to the default car on the same drive

Every key result gets one quiet reference: **the lab sedan (the default car) driven the same way.** Kids changed one thing; this shows what that one thing did.

- In `report.js`, after a run, build the default car's spec and run it headless with the *same mode, cruise speed and driver*: about 8,000 steps, a few ms. Cache it by mode, cruise speed, boldness and skill.
- **Efficiency gets a small scale** (a one-line bullet graph), full width, about 40 px tall, DOM:

```
Efficiency  625 Wh per km
0 ───[EVs]──│──────●──[petrol cars]──────────────────────── 2,500
   150–200  lab sedan 264   your car     600–800
```

  - your car: a 10 px `--accent` dot, labelled "your car";
  - the lab sedan: a 2 × 14 px `--muted` tick, labelled "lab sedan 264";
  - real-world bands: a faint `--cv-grid` fill with 11 px `--muted` labels, EVs 150–200 and petrol cars 600–800 Wh/km, from a new `REF` table in `tuning.js` ("a real family EV on a normal road uses about 160 Wh per km; a petrol car at 7 L per 100 km uses about 620");
  - the scale runs from 0 to `max(2500, value × 1.1)`, linear;
  - one muted sentence under it: "Our course is hilly with ten corners, so every car uses more here than on a normal road."
- **Time, price and range tiles** get a muted second line: "lab sedan 115.2 s". When this run *is* the lab sedan, the line says "this is the lab sedan".

### 4. Fewer, ranked result numbers

Twelve equal tiles become one headline, four key numbers and a quiet details line. The same data, with less ink and a clear order.

```
Before (12 tiles)                         After
[Trial][Best][Top][Time][Price]            Time trial: 115.2 s                      (h3, as now)
[Cost][Avg][Used][Eff][Range]              [Time 115.2 s][Energy 625 Wh/km][Price $30,900][Range 102 km]
[Slowest corner]                             best 113.8    [efficiency scale]   family car     on this load
                                           Top 175 km/h · average 100 km/h · 2,244 Wh used ·
                                           34 cents to fill up · slowest corner 52 km/h (Hairpin)
```

- **Four `.stat` tiles:** time (trial time in trial mode, time to stop in cruise mode), energy (Wh per km, with item 3's scale under the tiles), price and range.
- **One details line** in `.note` style for the rest: numbers in `--ink` 600 weight, words in `--muted`.
- **Drop the duplicate "Time" in trial mode.** "Best time" becomes the time tile's second line ("best 113.8 s") and the ghost on the trace.
- Keep B01b's list of stat makers; this changes the list, not the mechanism. B10's report card adds its own block below.

### 5. Run log: show the experiment (optional, cheap, high value)

The log exists so kids "change one thing and compare". Make the one thing and its result visible.

- **Changed cells:** input cells (Power, Cd, Mass, Price, Cruise, Driver) that differ from the previous run's row get `--ink` 600 weight; unchanged inputs go `--muted`. No borders or fills, so they don't look like buttons (the rows aren't clickable).
- **Result deltas:** Wh per km and Result (trial time) show the change from the previous run *in the same mode*, in small text after the value: "264 −38", `--good` when better, `--warn` when worse.
- **Best in column:** the best Wh per km and the best trial time are bold in `--good`. Nothing else is bold.
- **Data:** `log.js` keeps per row the inputs it shows (`sys`, `Cd`, `m`, `cost`, `mode`, `vc`, `bold`, `skill`), not just `out`.

### 6. Optional, in order of payoff

- **Sparklines in the run log header:** a 72 × 16 inline SVG under "Wh per km" and "Result", one point per run, oldest on the left. A 1 px `--muted` line, the latest point as a 3 px `--accent` dot and the best as a 3 px `--good` dot. Hidden with fewer than 3 runs.
- **HUD meters with their limits:** a 2 px `--warn` tick on the brake-heat meter where fade starts (`BRAKE_HEAT.fadeStart`), labelled "fade", and one on the grip meter at 100 %, labelled "slides". The meter teaches the limit, not just a level.
- **The spec sheet's air/tyres split** (in B02a's full spec sheet): labels inside the bar ("air 62 %", "tyres 38 %"), and no legend.
- **Car summary** (B02a): a muted "sedan 1,546" line under each of the five stats, hidden when the value equals the sedan's. B02a's change flash is "compared to the last pick"; this is "compared to normal".
- **B10's grade bars:** if B10 draws a bar per grade, make each one a thin (8 px) bullet graph: faint alternating `--bg`/`--cv-grid` bands for the grade cut-offs, labelled only A and F at the ends, the car's mark in `--accent` and the lab sedan's tick in `--muted`. The letters stay big and friendly.

## Not in scope

- The scene canvas, the sketch, the wind tunnel and the cartoon look. Fonts and palette stay.
- New physics or new results. Everything comes from what the Sim already knows, plus the recorded trace.
- Making the charts interactive (hover readouts, tapping a run to make it the ghost). If added later, they follow "the rule" above.
- Comparing two saved builds side by side (notes item 6). The ghost and the two-bar view are the light version.
- Chart libraries. Canvas 2D and DOM only.

## Where it goes

- `src/sim.js`: record `trace` in `Sim.step`, and copy it to `out.trace` in `finish()`. Nothing else.
- `src/tuning.js`: `REF` (real-world Wh/km bands) and `TRACE_EVERY_M`, with units and kid comments.
- `src/trace.js` (new): `drawTrace(ctx, sim, ghost, best)` into `#ctr`. It owns the shared `sx`, and `drive.js` imports it for the strip.
- `src/report.js` (from B01b): the four tiles and details line, the stacked energy bars, the efficiency scale, and the lab-sedan reference run with its cache.
- `src/log.js` (from B01b): changed cells, deltas, best, optional sparklines.
- `src/hud.js` (from B01b): the optional meter ticks.
- `src/main.js`: call `drawTrace` in the frame loop when the drive view is visible.
- `index.html`: `<canvas id="ctr">` under `#co`.
- `styles.css`: the `--e-*` variables (light and dark), `.ebar`, `.escale`, and the log's changed and best cells.
- `test/trace.test.js` (new).

### Shared files with other briefs

| File | B02a (the parts pages) | B10 (the report card) | This brief |
|---|---|---|---|
| `index.html` | moves the drive canvases into the Test drive page | — | adds `#ctr` beside `#co`; whoever merges second keeps them together |
| `src/report.js` | — | adds the report card block | tiles, energy bars, efficiency scale |
| `src/summary.js` | creates it | — | optional "sedan …" lines, after B02a |
| `styles.css` | nav, summary, flash | card and grades | `--e-*`, bars, scale, log cells |
| `src/main.js` | `showPage` | — | one `drawTrace` call |

To keep conflicts small, do items 1–5 first (`sim.js`, `trace.js`, `report.js`, `log.js`), and leave the B02a and B10 parts of item 6 until those merge. For two implementers, split it: **B12a** = items 1 and 2 (the trace and the energy bars), **B12b** = items 3, 4 and 5.

## Acceptance

- All tests pass. The default car's numbers and its time trial (about 115 s) are unchanged.
- `test/trace.test.js`, short tests of these rules:
  - the default cruise run's `out.trace` has one sample per 10 m driven (within 1), and every mode is one of the four;
  - inside each corner, the trace's lowest `v` matches `out.cornerV` within 1 km/h;
  - the energy books still balance on a run that records the trace;
  - the lab-sedan reference run for the default car gives the same Wh/km as the run itself.
- No number in the result report shows decimal Wh or kg.
- Two runs' energy bars share one scale: twice the energy draws twice as long.
- Nothing that only shows data has a pointer cursor or a hover change; every control still has its border, hover and pressed states.
- At 375 px everything fits: the trace scales, narrow segments' labels drop below, and nothing scrolls sideways.

## Verify

1. Open Test drive. Under the track strip: the hill, the corner bands, the speed grid and "Your speed will be drawn here."
2. Run a cruise test. The speed line grows as the car drives, flat at 90 with dips at the corners, orange where it brakes and green where it regenerates. Each dip has its speed, the Hairpin is named, and the dips line up under the numbered bands of the strip.
3. The result shows four tiles, one details line, one energy bar with direct labels, and an efficiency scale with the dot, "this is the lab sedan" and the real-world bands.
4. Run a time trial. The cruise run is now a dashed ghost labelled with its run number. Two bars share one scale; the trial's is more than twice as long, and the note says brake heat grew most.
5. Switch to Gasoline and run a cruise test. The engine segment fills most of the bar, the dot lands near the petrol band, and the log row shows Power as the changed cell and "+730" Wh/km in orange.
6. Hover the charts and stat tiles: no pointer and no change. Hover the chips and buttons: they still react.
7. Dark theme: all colours and labels are readable. 375 px: the trace, bars and scale fit.
8. The console has no errors.

## Author's choices (2026-12-19)

Show both the real-world ranges and the lab sedan. Colour the speed line by braking and regen. Build it as two implementers: **B12a** (the speed trace and energy bars) and **B12b** (the rest).

## Questions

- **Real-world bands, or the lab sedan only?** Default: both. The lab sedan is the fair comparison (the same course); the bands connect it to real cars. One muted sentence explains why lab numbers are higher.
- **How many runs in the energy small multiple?** Default: this run and the previous one.
- **Which ghost on the trace?** Default: the previous run, plus the best trial in time-trial mode when that is a different run.
- **Colour the speed line by mode, or plain?** Default: by mode (ink, orange, green). It joins "where" with "where the energy went", which is the lesson. If it looks busy, use a plain line with orange ticks along the bottom where it braked.
- **Tap a log row to choose the ghost?** Default: not now (display only). If the author wants it, the rows get `.opt`-style affordances per the rule.
- **B12a choices (implementer, 2026-12-19):**
  - B12a built items 1 and 2 only. The lab-sedan reference run, the efficiency scale with the real-world bands (`REF`), the four tiles and the run-log cells stay in B12b, as the split says.
  - "hill 45 m" sits low inside the hill, in the stretch farthest from any corner. At the top of the hill it collided with the dip labels of corners 5 to 7.
  - Where two corner dips are close (2 and 3, 5 and 6), the second speed label drops one line.
  - Text inside a bar slice is white or dark, whichever contrasts more with the slice. White on today's gold and grey failed contrast.
  - Labels under thin slices hang on leaders. A small search picks the side and line so no leader crosses a label.
  - At 375 px the regen line goes under the labels.
  - The growth note says "when flat out" when a time trial follows a cruise test, and "since run N" otherwise.
  - The engine-or-motor slice is named for the car: "motor" (EV), "engine" (petrol or hybrid), "fuel cell" (hydrogen).
  - `bin.js`'s spec-sheet split still uses its own hex colours. It is B02a's file, so moving it to `--e-air`/`--e-roll` is left for later.
- **B12b choices (implementer, 2026-12-19):**
  - B12b built items 3, 4 and 5. Item 6 (sparklines, meter ticks, spec-sheet labels, summary "sedan" lines, grade bullets) is not built. The spec sheet's air/tyres split now uses `--e-air` and `--e-roll` (it lives in `summary.js`, not `bin.js`).
  - The lab sedan is the app's state before any click (a copy taken when `report.js` loads), so it follows the defaults if they ever change. It is run with `GRADES.dt`, the app's step.
  - "This is the lab sedan" means the drive gave exactly the lab sedan's numbers (time, energy, distance and price). Paint doesn't count.
  - If the lab sedan doesn't finish with this driver, its time line says how it ended ("lab sedan rolled over") and the scale and range drop its tick and line.
  - The time tile's "best" line is hidden when this run is the best (the headline already says "a new best!").
  - The scale's labels sit on lines like the energy bars': band labels above, "your car" and "lab sedan 264" below, dropping a line when they would touch. When this run is the lab sedan, the tick's label says "this is the lab sedan".
  - The details line keeps fuel and battery for hybrids, tyre wear and 0 to 100 km/h (trial), so nothing from the old grid is lost.
  - The run log compares what each cell shows, so "changed" means a change you can see (boldness 85 to 86 shows; a mass change under 1 kg doesn't). The first row has no previous run, so nothing is muted. A trial-to-cruise switch marks Cruise as changed.
  - Deltas round like the cell: none when they round to zero. Best in column is across all runs, both modes.
  - The report refits its labels when it comes into view (a ResizeObserver on `#result`), so a run that finishes on another page lays out right when you come back. This also fixes B12a's energy-bar labels in that case.
  - `LOG.minWhkmM` (1 km) moved the log's old bare 1000 into `tuning.js`.

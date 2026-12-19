# B10. The A–F report card

| | |
|---|---|
| Status | done 2026-12-19, merged fd55a1f |
| Depends on | — (works on today's `main`; B01 (the engine builder) keeps the quick picks' numbers, so the thresholds below hold after it lands) |
| Check | npm test, Verify in the browser. No physics change, so no full review |
| Followed by | B11 (achievements): its badges read these grades |

## Why

The result report is a wall of numbers. Kids understand grades. After each run they should see at a glance what their car is good and bad at, why, and what the next grade up needs. A personality name ("Supercar", "Eco commuter", "Tank") makes the pattern of grades stick and gives them something to aim for.

## Scope

1. **Two standard tests behind every card.** The card grades the *build*, not the kid's chosen mode. After any run, `reportCard` runs two hidden sims of the same car with the kid's driver sliders (each takes 1–12 ms in Node):
   - a **cruise at 90 km/h** (`GRADES.cruiseKmh`), for Efficiency and Range;
   - a **time trial**, for Speed and brake heat.
   The kid's own run counts too: if it failed, the caps in item 4 apply.
2. **Seven grades, A to F** (scores A=4, B=3, C=2, D=1, F=0). "≤" cuts are for "lower is better".

   | Grade | Measure (fields) | A | B | C | D | F |
   |---|---|---|---|---|---|---|
   | Speed | trial `out.finishT` (s) | ≤ 100 | ≤ 110 | ≤ 120 | ≤ 132 | slower, or did not finish |
   | Handling | `min(c.aLat, c.aTip) / G` (g): grip in bends, or tipping if that comes first | ≥ 1.15 | ≥ 0.95 | ≥ 0.80 | ≥ 0.60 | less |
   | Efficiency | cruise `out.whkm` (Wh per km from storage) | ≤ 170 | ≤ 230 | ≤ 300 | ≤ 800 | more, or cruise not finished |
   | Range | cruise `out.range` (km) | ≥ 350 | ≥ 250 | ≥ 180 | ≥ 110 | less, or cruise not finished |
   | Safety | warnings, below: start at A, one letter down per warning | 0 | 1 | 2 | 3 | 4, or any rolled / spun / crash |
   | Comfort | comfort points, below | ≥ 8 | ≥ 6 | ≥ 4 | ≥ 3 | less |
   | Cost | `c.cost` ($) | ≤ 25,000 | ≤ 35,000 | ≤ 50,000 | ≤ 80,000 | more |

   - **Safety warnings:** tips nearly as soon as it slides (`c.aTip < 1.2 × c.aLat`); weak brakes (`c.bdec < 8` m/s²); brakes faded in the trial (`trial.maxT > 420` °C, the same line as the brake-heat note); slid in either test (`cruise.slides + trial.slides > 0`).
   - **Comfort points:** `2 × c.Su.ride` + quiet power (EV 2, hydrogen 2, hybrid 1, gasoline 0) + 1 if `c.m ≥ 1800` kg (heavy cars float over bumps) − 1 if `c.r ≥ 0.40` m (big wheels, thin tyre walls).
3. **Overall grade:** the average score of all seven. A ≥ 3.25, B ≥ 2.4, C ≥ 1.7, D ≥ 1.0, else F.
4. **Failure caps:** if either test or the kid's own run ends in anything but `stopped`, the overall is at most D. Rolled, spun or crash also makes Safety F.
5. **Personality name:** the first rule that matches, with one kid sentence each.

   | Name | When | Hint |
   |---|---|---|
   | Crash-test dummy | any test rolled, spun or crashed | "Exciting, but it didn't make it round in one piece." |
   | Supercar | Speed A and Cost D or F | "Blisteringly fast, and priced like it." |
   | Go-kart | `c.m < 1200`, Handling ≥ B, Comfort ≤ D | "Light, sharp and every bump hurts." |
   | Muscle car | Speed ≥ B and Efficiency F | "Fast in a straight line, and very thirsty." |
   | Hot hatch | Speed ≥ B and Cost ≥ B | "Quick, and you can afford it." |
   | Eco commuter | Efficiency A and Speed ≤ C | "Sips energy. Nobody's in a hurry." |
   | Tank | `c.m ≥ 2000` and Speed ≤ D | "Huge and heavy. It gets there… eventually." |
   | Limousine | Comfort A and Cost ≤ D | "Smooth, quiet and very expensive." |
   | Sofa on wheels | Comfort A | "Soft and comfy, like a sofa." |
   | Road tripper | Range A | "Goes and goes without a refill." |
   | Gas guzzler | Efficiency F | "Most of the fuel leaves as heat." |
   | Barn door | `c.Cd ≥ 0.7` | "The air hates this shape." |
   | Family car | Speed, Handling, Efficiency, Range and Comfort all B or C | "Does everything pretty well." |
   | All-rounder | otherwise | "A bit of everything." |

6. **One kid line per grade:** the number, then a comparison or what the next grade needs.
   - Speed: "Speed C: 115.2 s on the time trial. Under 110 s gets a B." Did not finish: "Speed F: it spun off in the Hairpin."
   - Handling: "Handling C: 0.86 g of grip in bends. 0.95 g gets a B." If tipping comes first: "Handling D: it would tip over at 0.62 g, before the tyres slide."
   - Efficiency: "Efficiency C: 264 Wh per km at 90 km/h. A family EV uses about 160; a petrol car burns about 600 in fuel."
   - Range: "Range C: about 243 km on a full load. 250 km gets a B."
   - Safety: "Safety A: stops hard, stays flat, brakes stay cool." Otherwise list the warnings: "Safety C: weak brakes (6.5 m/s²) and it slid wide."
   - Comfort: "Comfort B: Sport suspension (3 of 5 stars) and a quiet motor."
   - Cost: "Cost B: $30,900. A family car costs about $30,000."
   Comparison numbers (160, 600, 30,000) live in `GRADES.compare`.
7. **Where kids see it:** a card at the top of `#result`, above the stat grid. A big overall letter, the personality name and hint, then seven rows (name, letter chip, line). Letter colours: A/B green, C neutral, D/F orange (reuse the `ok`/`bad` colours). The run log gets a **Grade** column with the overall letter.

## Not in scope

- Badges and saving (B11 (achievements)).
- Changing the sim, the physics, the course or the driver.
- Grade history or compare-two-builds.

## Where it goes

- `src/tuning.js`: `GRADES` (the cuts in the tables above, `cruiseKmh: 90`, `overall` cuts, the safety warning numbers, `comfort` points with `quiet` per system, `compare` benchmarks) and `PERSONAS` (`[{ n, hint, when: (g, c, tests) => … }]`, in order). Numbers with a kid comment each.
- `src/grades.js` (new, pure, no DOM):
  - `letter(x, cuts, lowerIsBetter)` → score 0–4;
  - `standardTests(c, drv)` → `{ cruise, trial }` (two `Sim` runs at `DT = 0.02`, like `test/helpers.js`);
  - `gradeBuild(c, sys, tests, run)` → `{ g: { speed: { score, letter, line }, … }, gpa, overall, persona: { n, hint } }`. `run` is the kid's `out` (for the cap).
  - `reportCard(c, sys, drv, run)` calls both.
- `src/ui.js`: `logRun` calls `reportCard(c, st.sys, s.drv, o)` once, renders the card, adds the Grade column and stores the card on the log entry (`st.log`) for B11. `notes()` unchanged.
- `index.html`: the Grade header in the run log. `styles.css`: the card and letter chips.
- `test/grades.test.js` (new). `README.md`: the code map line.
- After B01: comfort's `quiet` for fuel engines comes from B01's engine smoothness if it exposes one; quick picks stay as above.

## Acceptance

Measured on today's `main` (driver 85 %, skill 80 %); the tests check these:

| Build | Speed | Hand. | Eff. | Range | Safety | Comfort | Cost | Overall | Name |
|---|---|---|---|---|---|---|---|---|---|
| **Default car** | C 115.2 s | C 0.86 g | C 264 | C 243 km | A | B | B $30.9k | **B** (2.57) | Family car |
| Gasoline quick pick | C | C | F 994 | D | A | C | B | C (2.00) | Gas guzzler |
| Teardrop, high-strength steel, grippy, comfort | B 107 s | B | B 222 | B | A | A | B | **A** (3.29) | Hot hatch |
| Wedge, all carbon, grippy, race | A 98.7 s | A | C | B | A | C | D $64k | B | Supercar |
| Teardrop, all carbon, hard tyres, large wheels | D | D | A 158 | A | B | C | D | C | Eco commuter |
| Truck, gasoline, comfort, hard tyres | F 151.6 s | F 0.52 g | F | F | B | B | B | **D** (1.29) | Tank |
| Truck, gas, comfort, hard, drum, boldness 120 %, skill 0 | F (spun) | F | F | F | F | B | B | **F** (0.86) | Crash-test dummy |
| Brick quick pick | C | C | D | D | A | B | B | C | Barn door |
| Wedge, gas, grippy, race, small wheels | B | A | F | D | B | F | B | C | Go-kart |
| Truck, hydrogen 100 %, all carbon, comfort | D | D | D | D | A | A | F $123k | C | Limousine |

- `test/grades.test.js`, one car each: the default car (overall B, Speed C, Efficiency C, name Family car); the teardrop A build (overall A); default with boldness 120 % (Safety F, overall ≤ D, Crash-test dummy); the truck (Tank); `letter` edges (110 s is B, 110.1 s is C); every grade line contains its number.
- All existing tests pass unchanged. The energy books are untouched.

## Verify

1. Run the default time trial. The card shows overall B, "Family car" and seven lines; Speed says 115 s.
2. Switch to a cruise run at 50 km/h. The card is the same (it grades the build at 90 km/h).
3. Teardrop, high-strength steel frame and panels, grippy tyres, comfort suspension: overall A.
4. Boldness 120 %: the run spins, Safety is F and the overall is D, "Crash-test dummy".
5. Gasoline: Efficiency F with the "petrol car burns about 600" line.
6. The run log shows a Grade column. The console has no errors.

## Questions

- **Grade the build or the kid's run?** Default: the build, from the two hidden standard tests, so a 30 km/h cruise can't fake an A for efficiency. The kid's driver sliders do count (driving is part of the car's story), and the kid's own failed run caps the overall.
- **Gasoline always fails Efficiency.** That is the honest lesson (about 74 % leaves as heat). Default: keep it; the F line names the reason. Hybrids reach D.
- **Is Safety too generous?** The default gets A, because it has good brakes and stays flat. Default: keep it; Safety is for spotting tippy, weak-braked or sliding builds.
- **Personality name:** decided by the author (2026-12-19): "Eco commuter", not a real model name. Gasoline cars getting an honest F for Efficiency is also approved.
- **Should the card show on the summary too?** Default: no, the result report only. B11 shows badges on the front page.
- **Implementer's choices (B10 build):**
  - Thresholds kept as written. Re-run after B01 (the engine builder): every Acceptance row matches; the V8 and twin-turbo six come out Muscle car (Speed B, Efficiency F, Cost F, overall D), the V8 in a wedge with grippy tyres is a Supercar (94 s), the F1 hybrids get Cost F ($1.1M+) and Speed B on the sedan body. The spread looks right, so no cut moved.
  - Comfort's `quiet` adds B01's engine smoothness (`LAYOUT.ride`, e.g. inline 6 +0.5, V8 +0.2) for fuel engines; the quick picks use an inline 4 (0), so their grades are unchanged.
  - A kid's own run that rolled, spun or crashed also makes Safety F and the name Crash-test dummy (item 4 groups it with the tests).
  - The card is kept as `out.card` on the run's log entry in `st.log`, for B11 (achievements).
  - Hidden tests take about 3 to 17 ms in the browser (the first run is the slowest), 2 to 21 ms in Node.
  - Fixed a bug outside scope in `src/report.js` `head()`: it built every headline at once and threw on a time trial that spun or rolled (`fmt(null)`), so the report never showed. Now `fmt(o.finishT ?? 0, 1)`.

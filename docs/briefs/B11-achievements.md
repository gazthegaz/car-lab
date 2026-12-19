# B11. Achievements: badges on the front page

| | |
|---|---|
| Status | ready (start after B10 (the report card) and B02a (parts pages) are merged) |
| Depends on | B10 (the report card): its standard tests and grades. B02a (parts pages): the Body page |
| Check | npm test, Verify in the browser. One bookkeeping field in the sim (`climbWh`), no new force, so no full review |

## Why

The author (2026-12-19): badges on the front page for benchmarks like efficiency, time trial times and comfort, plus combos: cheap and fast, cheap and efficient, the most expensive luxury car, featherweight, mountain goat, daily driver, glass cannon, brick that flies. Badges give kids goals that mix two or three measures, so they have to trade one thing off against another. This is also the first spec's **challenge mode**: each grey badge on the shelf is a challenge with its target in the hint. No separate challenge mode is needed.

## Scope

1. **Badges are data.** `BADGES` in `src/tuning.js`: `[{ id, n, icon, hint, when: r => … }]`. Adding a badge is one line.
   - `r` is `{ c, cruise, trial, card, run }`: the spec, B10's two standard tests (cruise at 90 km/h and a time trial, with the kid's driver), B10's card (`card.g.comfort.score`, `card.overall` as scores A=4 … F=0) and the kid's own `out`.
   - Export `A=4, B=3, C=2, D=1, F=0` beside it so conditions read `r.card.g.comfort.score === A`.
   - `ok(o)` means `o.kind === 'stopped'`.
2. **The badges.** All numbers were measured on today's `main` (default driver unless said). Each has a build that earns it and none is earned by the default car or any single quick pick.

   | id | Name | Condition | Earned today by |
   |---|---|---|---|
   | `cheapFast` | Cheap and fast | `ok(trial)`, `trial.finishT ≤ 106` s, `c.cost ≤ 28,000` | Wedge, gasoline, grippy, race, small wheels: 104.9 s, $26.8k |
   | `cheapEco` | Cheap and efficient | `ok(cruise)`, `cruise.whkm ≤ 180`, `c.cost ≤ 25,000` | Teardrop, EV 25 %, hard tyres, small wheels, drums, comfort: 176 Wh/km, $23.4k |
   | `luxury` | Luxury liner | `c.cost ≥ 150,000`, Comfort A, `ok(cruise)` and `ok(trial)` | Truck, hydrogen 100 %, all carbon, comfort: $123k |
   | `feather` | Featherweight | `c.m < 900` kg and `ok(trial)` | Wedge, EV 25 %, all carbon, small wheels: 812 kg |
   | `goat` | Mountain goat | `ok(trial)`, `trial.finishT ≤ 105`, `trial.climbWh ≤ 470` | Teardrop, EV 50 %, all carbon, grippy, race: 97.4 s, 463 Wh |
   | `daily` | Daily driver | Comfort A, Efficiency ≥ B, Range ≥ B, Cost ≥ B | Teardrop, aluminium frame and panels, comfort |
   | `glass` | Glass cannon | `ok(trial)`, `trial.finishT ≤ 105`, Safety D or F | Wedge, gas, grippy, race, small wheels, drums, boldness 100 %: 102.0 s, Safety F |
   | `brick` | Brick that flies | `c.Cd ≥ 0.75`, `ok(trial)`, `trial.finishT ≤ 105` | Brick, all carbon, grippy, race: Cd 0.86, 103.0 s |
   | `eco` | Eco star | `ok(cruise)`, `cruise.whkm ≤ 150` | Teardrop, EV 25 %, all carbon, small wheels: 141 Wh/km |
   | `quick` | Quick lap | `ok(trial)`, `trial.finishT ≤ 105` | Teardrop, aluminium, grippy: 103.2 s |
   | `demon` | Speed demon | `ok(trial)`, `trial.finishT ≤ 97` | Teardrop, EV 25 %, all carbon, grippy, race, small wheels: 96.2 s |
   | `carpet` | Magic carpet | Comfort A, `ok(trial)`, `trial.finishT ≤ 106` | Teardrop, aluminium, grippy, comfort: 105.1 s |
   | `hauler` | Long hauler | `ok(cruise)`, `cruise.range ≥ 400` km | Teardrop, all carbon, hard tyres, large wheels: 405 km |
   | `top` | Top of the class | B10 overall A | Teardrop, high-strength steel, grippy, comfort (3.29) |
   | `roly` | Roly-poly | `cruise`, `trial` or `run` ended `rolled` | Truck, gasoline, grippy, large wheels, boldness 100 % |

   Hints say the target in kid words, e.g. Mountain goat: "A lap under 105 s using less than 470 Wh to climb the hill. Light cars climb cheaply." Roly-poly: "Roll a car over. Failing is part of the fun!" Pick one emoji `icon` each.
3. **Climb energy.** `Sim` records the stored energy when it passes `TRACK.climbStart` and the hilltop (`climbStart + rampLength`); `finish()` adds `climbWh` (Wh drawn on the climb, `null` if it never reached the top). Bookkeeping only: no force, the energy books are untouched. After B01, count both of the hybrid's stores.
4. **Checking.** After every run, `logRun` already has B10's card. Call `checkBadges(r)` (pure, in `src/badges.js`) → the ids whose `when` is true; any not already saved are **new**.
5. **Saving.** `localStorage['carlab.badges.v1'] = { [id]: { at: 'YYYY-MM-DD', car: 'Teardrop · Battery electric · $31,500' } }`. Read once at start; a missing or broken value means no badges. If localStorage is unavailable, badges still work for the session.
6. **The trophy shelf, on the Body page** (page 1, the front page) above the sketch canvas:
   - a heading "Trophy shelf · 4 of 15";
   - one round chip per badge, in `BADGES` order: earned ones in colour with the icon and name; not yet earned ones greyed with the icon, name and hint shown (the challenge to aim for);
   - tapping an earned chip shows the date and car that earned it;
   - a small "Reset badges" link at the end, with a `confirm()`.
   On a phone the shelf scrolls sideways in one row, like B02a's tab strip.
7. **The "new badge!" moment.** When a run earns new badges, a banner appears at the top of the result report, above B10's card: "New badge! ⛰ Mountain goat", the hint, and a "See your trophy shelf" link to `#body`. A short pop-in animation (none with `prefers-reduced-motion`), and `aria-live="polite"`. The new chips get a dot on the shelf until the Body page is next opened.

## Not in scope

- Leaderboards, sharing or online accounts.
- Saving builds (the "localStorage" feature in notes item 6 is a separate brief; this saves badges only).
- Changing the grade cuts (B10) or any physics.
- Sounds.

## Where it goes

- `src/tuning.js`: `BADGES` and the `A … F` score constants, each condition with a kid comment.
- `src/badges.js` (new, pure apart from the two storage helpers): `checkBadges(r)`, `loadBadges()`, `saveBadges(map)`, `newBadges(earned, saved)`.
- `src/sim.js`: `climbWh` in `Sim` and `out`.
- `src/ui.js`: in `logRun`, build `r`, check, save and render the banner. A `renderShelf()` for the Body page.
- `src/main.js` (or B02a's `showPage`): render the shelf when the Body page opens and clear the "new" dots.
- `index.html`: `<div id="shelf">` on the Body page. `styles.css`: shelf chips, greyed state, banner.
- `test/badges.test.js` (new). `README.md`: the code map line.

## Acceptance

- `test/badges.test.js`, one car each:
  - the default car earns no badges;
  - the Mountain goat build earns `goat`, and its `trial.climbWh` is between 400 and 470;
  - the Roly-poly build earns `roly`;
  - the Cheap and fast build earns `cheapFast`;
  - `newBadges` returns only ids not already saved;
  - every `BADGES` entry has `id`, `n`, `icon`, `hint` and a `when` function, and the ids are unique.
- `test/sim.test.js` (the energy books) passes unchanged.
- All other tests pass unchanged.

## Verify

1. Clear localStorage and load the page. The Body page shows "Trophy shelf · 0 of 15", all grey with their hints.
2. Run the default car in both modes: no banner.
3. Build the Cheap and fast car (wedge, gasoline, grippy, race, small wheels) and run anything. The banner says "New badge!" for Cheap and fast and Quick lap.
4. Go to Body: both chips are in colour with a dot. Tap one: the date and car show. Reload: they are still earned.
5. Truck, gasoline, grippy, large wheels, boldness 100 %, time trial: it rolls, and Roly-poly appears.
6. Reset badges, confirm: the shelf is grey again.
7. With reduced motion on, the banner appears without animation. The console has no errors.

## Questions

- **Should badges come from the standard tests or only the kid's own run?** Default: the standard tests (B10's), so a cruise run can earn a time-trial badge if the car is fast enough. The banner says which test it came from ("on the time trial").
- **Luxury liner at $150k** (the author, 2026-12-19; B01 is merged). Check that a comfort-A build exists, with a carbon V8 or V12. Old note: **Luxury liner at $120k?** Today's priciest builds reach about $123k, so it is hard but reachable. Default: $120k now; after B01 (the engine builder) a carbon V8 or V12 reaches $150–250k, so raise it to $150k then and recheck that a comfort-A build exists (B01's engine smoothness feeds B10's comfort).
- **Show the priciest luxury car ever built?** Default: yes, cheaply: the Luxury liner chip's saved `car` line shows its price. No separate record table.
- **Do badges need the driver at defaults?** Default: no. Driver sliders count (Speed demon and Glass cannon need a bold driver), because driving is part of the challenge.
- **Shelf on the Body page or in the summary?** Default: the Body page, as the author asked for the front page. The summary stays focused on the car's numbers.
- **Will B01 make badges too easy?** Quick picks keep their numbers, so every condition above still holds. B01 makes the speed badges easier with big engines; recheck Quick lap and Speed demon when it merges and tighten them in `BADGES` if a one-click preset earns them.

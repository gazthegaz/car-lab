# B17. Challenge mode: set tasks with stars

| | |
|---|---|
| Status | in review (brief/B17-challenges) |
| Depends on | B11 (badges): the `r` it checks, and its storage pattern. B10 (the report card): `card.tests` and `card.gpa`. B16 (saving builds): `applyBuild` to load a starting car, `store.js`, `st.preset`, and `stateFor` in `builds.js` for the tests. Start this after B16 merges. B18 (layout and phone polish) owns the page order, so this brief adds its page at the end of the Test half |
| Check | npm test, and Verify in the browser at 1280 px and 375 px. No physics change, so no full review |

## Why

This is feature d of the author's first spec: set tasks with a target and limits, like "Get under 110 s for under $32,000" or "Cruise 300 km on one charge".

B11's badges are open goals that any car can stumble into. A challenge is different. It **hands the kid a car**, often a bad one, sets a **goal** and some **rules to keep**, and then grades how well they did with **1 to 3 stars**. It's a puzzle with a starting point, which is a different game from collecting badges.

The notes said challenge mode "may fold into achievements". The default here keeps the two **separate but alike**: a separate list, stored next to the badges, built the same way.

## Scope

### 1. Challenges are data

`CHALLENGES` goes at the end of `src/tuning.js`, one entry each:

```js
{ id, n, icon, start: { …a partial st, e.g. preset: 'truck', tire: 'slick', bold: 100 },
  test: 'trial' | 'cruise',                        // which hidden test is checked (B10's card.tests)
  goal: 'A time trial in 118 s or less',           // kid words
  keep: [{ say: 'Keep boldness at 100 % or more', ok: r => r.st.bold >= 100 }, …],
  score: r => number | null,                       // the measure the stars are based on (null = didn't finish)
  unit: 's', lower: true,                          // lower is better (or false)
  stars: [118, 115, 112],                          // what 1, 2 and 3 stars need
  hint: 'Grippy tyres alone tip it over. What keeps a tall car flat in bends?' }
```

- `r` is B11's `{ c, cruise, trial, card, run }`, **plus `st`**: a copy of the state when it ran, so rules can check the body or the driver.
- **Passing** means three things are true:
  - the checked test ended `stopped`;
  - every `keep` rule is ok;
  - the score meets `stars[0]`.
- **Stars** are how many of the three cuts the score meets: 1 to 3.
- Adding a challenge is one entry. Every one must be passable (see Acceptance).

### 2. The challenges

The numbers below were measured on today's `main`, with the default driver (boldness 85, skill 80). They used `analyze(presetPx(body))` without B13b's snap, so **measure them again** with the snapped body (`stateFor`) and adjust the cuts so that:
- the starting car fails;
- the recipe passes;
- 3 stars needs more than the obvious one-click fix.

Write each 3-star build in a comment.

| id | Name | Starting car | Test | Goal (1 star) | Keep | Stars | Fails today | Passes today with |
|---|---|---|---|---|---|---|---|---|
| `quickCheap` | Quick and cheap 💨 | the default car | trial | ≤ 110 s | price ≤ $32,000 | 110 / 107 / 104 s | 115.1 s | sport tyres: 106.7 s, $31,200 |
| `longCharge` | 300 km on one charge 🔋 | the default car | cruise | range ≥ 300 km | battery electric | 300 / 340 / 380 km | 243 km | teardrop, aluminium frame and panels, eco tyres: 361 km |
| `thrifty` | Thrifty petrol ⛽ | the default car with gasoline | cruise | ≤ 800 Wh/km | an engine only (`c.picks.type === 'ice'`) | 800 / 750 / 700 | 994 Wh/km | Diesel 4 preset, teardrop: 749 Wh/km |
| `truck` | Tame the truck 🚚 | truck, full slicks, boldness 100 % | trial | ≤ 118 s | the truck body (`st.preset === 'truck'`), boldness ≥ 100 % | 118 / 115 / 112 s | rolls over | sport tyres, race suspension, wide track: 114.6 s (sport tyres alone: 116.1 s, 1 star) |
| `coolBrakes` | Cool brakes 🧊 | the default car with gasoline and drum brakes | trial | peak brake heat ≤ 300 °C, and the lap ≤ 120 s | an engine only | 300 / 250 / 200 °C | 607 °C | big vented discs, large wheels: 192 °C, 118.0 s |
| `brick` | Slippery brick 🧱 | brick | cruise | ≤ 320 Wh/km | still boxy: Cd ≥ 0.75 | 320 / 300 / 285 | 380 Wh/km | aluminium frame and panels, eco tyres: 312 Wh/km |
| `sprint` | Electric sprint ⚡ | the default car | trial | ≤ 100 s | battery electric, price ≤ $40,000 | 100 / 97 / 95 s | 115.1 s (slicks alone: 100.9 s) | teardrop, battery 50 %, aluminium, full slicks, race suspension: 95.8 s, $37,300 |
| `hydrogen` | Hydrogen highway 💧 | the default car with hydrogen | cruise | range ≥ 300 km | hydrogen | 300 / 330 / 360 km | 220 km | teardrop, aluminium, eco tyres, tank 100 %: 372 km |
| `petrolPass` | Top marks for petrol 🎓 | the default car with gasoline | both (the card) | overall grade B or better | an engine or hybrid, price ≤ $32,000 | B / average 2.7 / A | C | Diesel 4, teardrop, sport tyres, comfort suspension: B (2.43), $30,200 |

- "Peak brake heat" is `trial.maxT`. "Range" is `cruise.range`. The overall grade is `card.overall`, and its average is `card.gpa`.
- Hints say *what to think about*, never the recipe.
- The first challenge is the easy introduction: one change passes it.

### 3. Playing one

- **The Challenges page** is a new page in `PAGES` at the end of the Test half: `{ id: 'challenges', n: 'Challenges', step: 'test', view: 'challenges', teach: 'Each challenge hands you a car and a goal. Fix the car, run it, and earn up to 3 stars.' }`.
  - Its heading: "Challenges · 11 of 27 stars".
  - One card per challenge, showing: the icon and name, the goal, the rules to keep, the stars earned (★★☆, in the colours of B11's earned chips), the best score so far ("best 114.6 s"), and a **Start** button (**Try again** once one has been tried).
  - A small "Reset challenges" link at the end, with a `confirm()`.
- **Start** confirms: "Start 'Tame the truck'? Your current car will be replaced. Save it in My cars first if you want to keep it." Then:
  - `applyBuild({ ...DEFAULTS, ...start })`;
  - set the active challenge;
  - go to the first page.
- **While a challenge is active**, a slim banner sits above the page tabs on every page: "🚚 Tame the truck · time trial in 118 s or less · keep the truck, boldness 100 % · **Stop challenge**". It uses `role="status"` and wraps on a phone.
- **After every run** while a challenge is active, check it from the run's card (no extra drives; the two hidden tests are already in `o.card.tests`). Then put a result card at the top of the report, above B11's badge banner:
  - **Passed:** "Challenge passed! ★★☆ Tame the truck: 114.6 s (goal 118 s). Next star at 112 s."
  - **Not yet:** "Not yet: 121.3 s (goal 118 s)". Then each rule with ✓ or ✗, for example "✗ Boldness is 90 %: keep it at 100 % or more". Then the hint.
  - A drive that didn't finish says how it ended ("Rolled over in the Hairpin").
- **Stars only go up.** A worse pass never lowers the saved stars or the best score.
- **The challenge stays active** after it is passed, so the kid can go for more stars. Stop challenge ends it; the car stays as it is.

### 4. Storage

- `localStorage['carlab.challenges.v1'] = { active: id | null, done: { [id]: { stars, best, at, car } } }`. It uses B16's `loadJSON` and `saveJSON`, so it never throws, and private mode works for the visit.
- `car` is the same kind of one-line description B11 uses ("Truck · Battery electric · $38,800").
- It is separate from `carlab.badges.v1`. Badges and challenges don't award each other.

## Not in scope

- Timed or online challenges, and leaderboards.
- Locking parts in the UI. Rules are checked after the run, not enforced while building, so kids can see what breaking a rule does.
- Challenges made by kids.
- Changes to the badges or their shelf.

## Where it goes

**Owns (new files):**
- `src/challenges.js`, pure apart from the storage calls: `checkChallenge(ch, r) → { pass, stars, score, rules: [{ say, ok }] }`, plus `loadChallenges` and `saveChallenges` built on `store.js`.
- `src/challengeview.js`: the page, the banner, the result card, and Start and Stop.
- `test/challenges.test.js`.

**Shared files, each touched only by a small hook marked `// B17 challenges`:**
- `src/tuning.js`, **at the end**: `CHALLENGES`, with a kid comment on each line's numbers.
- `src/pages.js`: the Challenges page at the end of `PAGES`.
- `src/log.js` `logRun`: one line after the badge banner, which adds the result card at the top of `.res`.
- `src/main.js`: `showPage` renders the page when it opens, and start-up draws the banner if a challenge is active.
- `index.html`: `<div id="chBanner">` just above `#pnav`, and `<div class="view" id="page-challenges" …>`.
- `styles.css`, **at the end**: one marked block.
- `README.md`: the code map lines.

## Acceptance

- `test/challenges.test.js`. Each challenge gets two short tests, each one car with its two hidden tests (`reportCard`), built with B16's `stateFor` so the body is snapped as in the app:
  - **its starting car fails**;
  - **its recipe passes** with at least 1 star.
  - Keep each recipe as data beside the test (`RECIPES = { truck: { tire: 'grip', susp: 'race', chassis: { track: 'wide' } }, … }`). The test applies it on top of the starting car.
- `checkChallenge` returns `pass: false`, with the failing rule's `ok: false`, when the score passes but a rule is broken. For example, Tame the truck at boldness 85.
- Stars: a score exactly on a cut earns that star. Lower is better for times, Wh/km and heat, and higher is better for range and grade.
- Every `CHALLENGES` entry has `id`, `n`, `icon`, `start`, `test`, `goal`, `keep`, `score`, `stars` (3 numbers, in order) and `hint`, and the ids are unique.
- All other tests pass unchanged. The default car and the quick picks are unchanged.

## Verify

1. Clear localStorage. Open Challenges: 9 cards, "0 of 27 stars".
2. Start Tame the truck and confirm: the truck with slicks and boldness 100 % is loaded, and the banner shows on every page.
3. Run a time trial: it rolls. The report opens with "Not yet: Rolled over…", the rules with ✓, and the hint.
4. Pick sport tyres, race suspension and the wide track, then run a time trial: "Challenge passed! ★★☆". The Challenges page shows 2 stars and best 114.6 s (or the remeasured numbers). Reload: still there.
5. Drop boldness to 85 and run: "Not yet", with "✗ Boldness is 85 %". The saved stars stay at 2.
6. Stop challenge: the banner goes and the car stays. Reset challenges, confirm: 0 stars.
7. At 375 px the cards stack, the banner wraps, the buttons are at least 44 px tall, and nothing scrolls sideways. Dark theme is readable. The console has no errors.

## Questions (the implementer takes the defaults)

- **Fold the challenges into the badges?** Default: no. A separate list with stars, stored next to the badges in the same way. Badges are for discovering; challenges are puzzles with a starting car.
- **Check the kid's own run, or the hidden tests?** Default: the hidden tests (B10's), like the badges, so the challenge's test counts whichever mode the kid ran.
- **Enforce the rules while building (lock parts)?** Default: no. Check them after the run and show ✓ or ✗.
- **Where does the page go?** Default: at the end of the Test half. B18 (layout and phone polish) owns the final order.
- **Keep the challenge active after passing?** Default: yes, to chase more stars, until Stop challenge.

### Implementer's choices (B17)

- **Home: a dialog, not a page.** No new tab (the strip is nearly full at 1280 px). A "Challenges · n of 27 ★" button under My cars in the car summary opens `#challengesDlg` (built like My cars); the banner has a "Challenges" link too. The button is inserted by `challengeview.js`, so `summary.js` and `pages.js` are untouched.
- **Prices are relative to the lab sedan.** Each price rule is "the lab sedan's price plus $X", rounded to $100 (Quick and cheap and Top marks: plus $1,200, today $32,100; Electric sprint: plus $9,000, today $39,900), so they follow B20's prices. Re-measured after merging B20: no numbers moved.
- **Re-measured with `stateFor`:** the snapped bodies gave the designer's numbers. Cuts changed: Cool brakes 300 / 220 / 170 °C (big discs on large wheels, 192 °C, is 2 stars; add ducts, 162 °C, for 3); Hydrogen highway 300 / 340 / 380 km (the recipe's 372 km is 2 stars); Top marks for petrol is scored on the average grade points, 2.4 (a B) / 2.55 / 2.7 (an A, 3.25, isn't reachable for petrol under the price cap; the best found is 2.71). Each 3-star build is in a comment in `tuning.js`.
- **Tame the truck starts on the long wheelbase,** as the truck chip does in the app.
- **The "rule broken" test** uses the truck on slicks, race suspension and the wide track at boldness 85 % (116.4 s): the recipe on sport tyres at 85 % is 119.1 s, which misses the goal anyway.
- **Reset challenges** also ends the active challenge.

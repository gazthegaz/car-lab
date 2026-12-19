# B03. Suspension parts

| | |
|---|---|
| Status | done 2026-12-19, merged ca3f2fb |
| Depends on | B01b (the code split: `src/spec/suspension.js`, note rules in `src/report.js`), B02a (`GROUPS` in `src/pages.js`) |
| Check | npm test, Verify in the browser, **full review** (it adds a drag change at speed and splits grip from lean) |

## Why

The author (2026-12-19) asked for springs, dampers and anti-roll bars, "coilovers and air suspension too". Today there are three one-click setups (Comfort, Sport, Race) with one number `k` for both grip and lean. Kids should discover that:
- anti-roll bars stop the lean (so the car tips later) but add little grip; dampers do the opposite;
- a lowered car grips, tips later and slips through the air, but the ride gets harsh;
- a lifted truck rolls over;
- air suspension buys comfort with money and weight; coilovers buy grip with comfort.

## Scope

1. **Quick picks stay** Comfort, Sport and Race, now bundles of parts, with exactly today's k, mass, cost and ride (CLAUDE.md rule 6).
2. **Split `k`** into `k` (weight transfer: grip) and `kRoll` (body lean: tipping). `tipLimit` uses `kRoll`; the rear-view lean drawing in `src/drive.js` uses `kRoll` too.
3. **Customise** (on the Suspension page): suspension type, then its parts.
   - **Springs and dampers** (the normal kind): springs, dampers (including Active), anti-roll bar, ride height.
   - **Coilovers:** a stiffness slider (1–10), a height slider (2 cm up to 6 cm down) and the anti-roll bar.
   - **Air suspension:** Soft or Firm, the anti-roll bar. It sinks 3 cm above 100 km/h for less drag.
4. **Ride height** moves every sprung part (body, engine, battery, driver, extras) up or down, so it changes the centre of mass, and changes Cd by 0.002 per cm.
5. **Comfort becomes a 1–5 star score** (today 1–3), so tyres (B04) and extras (B07) can nudge it. Quick picks: Comfort 5, Sport 3, Race 1. `spec.ride` feeds the Comfort grade of B10 (the report card).
6. **Report notes** (rules in `src/report.js`): lifted car rolled; slammed or stiff-coilover ride; air suspension lowered itself (share of the drive spent low).

## Not in scope

- Bumps on the road, or ride affecting the driver. Comfort is a score only.
- Air suspension lowering the centre of mass at speed (drag only; grip and tipping use the parked height).
- Front and rear settings (understeer, oversteer).

## Tables (`src/tuning.js`)

```js
/* ---------- Suspension parts ----------
   k     = 0.55 − the parts' dk     how much weight shifts in corners (lower grips better)
   kRoll = 0.55 − the parts' dRoll  how much the body leans (lower tips later)
   ride  = bumpiness points: comfort stars = 5 − 2 × total ride points (1 to 5 stars)
   mass kg, cost $ (all four corners) */
export const SUSP_BASE = { k: 0.55, kRoll: 0.55 };
export const SPRINGS = {
  soft:   { n: 'Soft',   dk: 0,    dRoll: 0,    ride: 0,   mass: 0, cost: 600, hint: 'Floats over bumps, leans in bends.' },
  medium: { n: 'Medium', dk: 0.08, dRoll: 0.08, ride: 0.4, mass: 2, cost: 700, hint: 'A bit of both.' },
  stiff:  { n: 'Stiff',  dk: 0.16, dRoll: 0.16, ride: 0.8, mass: 4, cost: 900, hint: 'Flat in bends. You feel every pebble.' },
};
export const DAMPERS = {
  basic:  { n: 'Basic',  dk: 0,    dRoll: 0,    ride: 0,    mass: 0, cost: 900,  hint: 'Lets the car bounce a little.' },
  sport:  { n: 'Sport',  dk: 0.05, dRoll: 0.02, ride: 0.3,  mass: 1, cost: 1400, hint: 'Holds the tyres on the road.' },
  race:   { n: 'Race',   dk: 0.10, dRoll: 0.04, ride: 0.7,  mass: 2, cost: 3500, hint: 'Keeps the tyres pressed down hard. Very firm.' },
  active: { n: 'Active (computer)', dk: 0.08, dRoll: 0.04, ride: -0.3, mass: 8, cost: 4500, hint: 'A computer firms them up in bends and softens them on bumps.' },
};
export const ANTIROLL = {
  none:  { n: 'None',      dk: 0,    dRoll: 0,    ride: 0,   mass: 0, cost: 0,   hint: 'Left and right move on their own.' },
  thin:  { n: 'Thin bar',  dk: 0.04, dRoll: 0.07, ride: 0.3, mass: 3, cost: 400, hint: 'A twisty bar ties left and right together, so the body leans less.' },
  thick: { n: 'Thick bar', dk: 0.09, dRoll: 0.15, ride: 0.5, mass: 6, cost: 600, hint: 'Hardly any lean, so it tips much later.' },
};
/* drop: m lower than standard (negative = raised). Lower cars push less air under them. */
export const RIDE_HEIGHT = {
  raised:  { n: 'Raised 4 cm',  drop: -0.04, ride: -0.3, cost: 600, hint: 'Lift kit: comfy and tough-looking, but the weight sits higher.' },
  std:     { n: 'Standard',     drop: 0,     ride: 0,    cost: 0,   hint: '' },
  lowered: { n: 'Lowered 3 cm', drop: 0.03,  ride: 0.3,  cost: 400, hint: 'Short springs: lower weight, less drag.' },
  slammed: { n: 'Slammed 6 cm', drop: 0.06,  ride: 0.8,  cost: 900, hint: 'Almost scraping. Grips and slips through the air, but ouch.' },
};
export const RIDE_DRAG = 0.002; // Cd change for each cm the car sits lower (more if raised)
export const SUSP_TYPE = {
  parts: { n: 'Springs and dampers', hint: 'The normal kind: pick each part.' },
  coil:  { n: 'Coilovers', mass: 4, cost: 5500, hint: 'Race-style springs you can screw up and down, and set from soft to rock hard.',
           perStiff: { dk: 0.03, dRoll: 0.025, ride: 0.2 }, // per step of the 1–10 stiffness slider
           lowRide: 20 },                                    // ride points per m lower than 3 cm (bump stops start to hit)
  air:   { n: 'Air suspension', mass: 25, cost: 7500, hint: 'Air bags instead of springs, with a pump and tank. Super comfy and it sinks low at speed.',
           lowAt: 100, lowDrop: 0.03,                        // km/h, and how far it sinks above that (m)
           firm: { soft: { dk: 0.02, dRoll: 0, ride: -0.4 }, firm: { dk: 0.13, dRoll: 0.10, ride: 0.5 } } },
};
export const AIR_FIRM = { soft: { n: 'Soft', hint: 'Like a sofa. Floats and leans in fast bends.' }, firm: { n: 'Firm', hint: 'Pumped up hard for corners.' } };

/* quick picks: bundles. These give today's k, kRoll, mass, cost and ride exactly. */
export const SUSP = {
  soft:  { n: 'Comfort', hint: '…', springs: 'soft',   dampers: 'basic', bars: 'none'  },
  sport: { n: 'Sport',   hint: '…', springs: 'medium', dampers: 'sport', bars: 'thin'  },
  race:  { n: 'Race',    hint: '…', springs: 'stiff',  dampers: 'race',  bars: 'thick' },
};
```

Check: Sport is 0.55 − (0.08 + 0.05 + 0.04) = 0.38 for k and 0.55 − (0.08 + 0.02 + 0.07) = 0.38 for kRoll, 6 kg, $2,500, ride 1.0 point = 3 stars. Comfort 0.55, 0 kg, $1,500, 5 stars; Race 0.20, 12 kg, $5,000, 1 star.

## How it changes the spec (`src/spec/suspension.js`)

State: `st.susp` (quick pick key, as today) and `st.suspC`, null or `{ type, springs, dampers, bars, height, stiff, drop, firm }`. Null means the quick pick's bundle. Picking any Customise part copies the bundle into `st.suspC` first, as B01 does with `st.power`; clicking a quick pick sets it back to null.

`apply(state, spec)`:
- parts = springs, dampers, bar, ride height (type `parts`); or `{ perStiff × stiff, coil mass and cost }`, the bar, and `max(0, drop − 0.03) × lowRide` ride points (type `coil`); or `{ firm entry, air mass and cost }` and the bar (type `air`).
- `k = 0.55 − Σdk − frame.stiff`, `kRoll = 0.55 − ΣdRoll − frame.stiff`.
- `drop` = height table, the coilover slider, or 0 (air). Every mass item except wheels, tyres and brakes has its height lowered by `drop`.
- `spec.Cd += −RIDE_DRAG × drop × 100`.
- Air: `spec.airLow = { at: 100 / 3.6, dCd: −RIDE_DRAG × 3 }`.
- `spec.rideP += Σride` (B04 and B07 add to it). Totals: `spec.ride = clamp(round(5 − 2 × rideP), 1, 5)` stars.
- mass item `Σmass` at wheel height, `costParts.suspension = Σcost`.

In `src/sim.js`: `tipLimit({ hcg, k: kRoll })`. In `Sim.step`, the drag line uses `Cd = c.Cd + (c.airLow && v > c.airLow.at ? c.airLow.dCd : 0)`; this is still all booked in `drag`, so the books balance. (B05 edits the same line; whoever merges second folds the two.)

## Numbers (prototype, sedan EV 80 %, time trial, driver 85 % / skill 80 %)

| Build | Grip g | Tips at g | Cd | Stars | $ total | Time trial s | Cruise 90: Wh |
|---|---|---|---|---|---|---|---|
| Comfort | 0.81 | 1.31 | 0.465 | 5 | 29,859 | 117.2 | 955 |
| Sport (default) | 0.86 | 1.39 | 0.465 | 3 | 30,859 | 115.2 | 947 |
| Race | 0.92 | 1.47 | 0.465 | 1 | 33,359 | 113.1 | 940 |
| Race, slammed | 0.92 | 1.66 | 0.453 | 1 | 34,259 | 112.8 | 930 |
| Sport, raised | 0.85 | 1.29 | 0.473 | 4 | 31,459 | 115.5 | 954 |
| Soft + Active + thin bar | 0.85 | 1.36 | 0.465 | 5 | 33,859 | 115.8 | 953 |
| Coilovers 2 / 5 / 8 / 10, 3 cm low | 0.85 / 0.87 / 0.90 / 0.92 | 1.45–1.55 | 0.459 | 4 / 2 / 1 / 1 | 34,259 | 115.7 / 114.7 / 113.7 / 113.0 | 946–933 |
| Air, Soft | 0.83 | 1.35 | 0.465 | 5 | 36,259 | 116.8 | 965 |
| Air, Firm | 0.86 | 1.39 | 0.465 | 3 | 36,259 | 115.4 | 958 |

Truck, gasoline, Sport tyres, pro driver at boldness 100 %: Race **rolls**, Sport raised **rolls**, coilovers 10 at 6 cm low with a thick bar **finishes in 121.0 s** (tips at 1.15 g instead of 1.04 g).

## Acceptance

- All tests pass. Existing test edits: `SUSP.x.k` in `test/corner.test.js` (2 places) and `test/driver.test.js` (1 place) become `suspension(SUSP.x).k` / `.kRoll` (export a pure `suspension(parts)` from `src/spec/suspension.js`).
- Legacy guard: the three quick picks give today's k, kRoll, mass, cost, and stars 5 / 3 / 1.
- New short tests (`test/suspension.test.js`):
  - a thick bar raises the tip limit more than race dampers do, and race dampers raise grip more than a thick bar;
  - slammed has a lower hcg and lower Cd than standard; raised the reverse;
  - coilover stiffness 10 grips more and has fewer stars than stiffness 2;
  - air suspension costs more and weighs more than Comfort, with the same 5 stars;
  - the air car's drag above 100 km/h is lower than below (one step at each speed);
  - the bold truck: Race rolls, stiff low coilovers with a thick bar finish;
  - energy books balance for the air car and a slammed car.

## Verify

1. Suspension page: Comfort, Sport, Race look and run as before, with 5, 3 and 1 stars.
2. Customise, Coilovers: drag stiffness from 2 to 10. Grip goes up, stars go down. Height 6 cm: tips-at rises, Cd drops.
3. Truck body, Race, Raised 4 cm, boldness 100 %: time trial rolls, and the note blames the lift.
4. Air, Soft: 5 stars, +22 kg against Comfort. Run a time trial: the note says it sat low for part of the drive.
5. The console has no errors.

## Try this

- Thick bar versus race dampers on the Truck: which one stops it rolling?
- Lift the truck 4 cm. Now drive it bold.
- Slam the sedan: 6 cm lower saves 2 % energy at 90 km/h and tips at 1.66 g instead of 1.47 g. How many stars are left?
- Air suspension costs $7,500. Is a 5-star ride worth 22 kg and 1.6 s?

## Where it goes

- `src/tuning.js`: the tables above.
- `src/spec/suspension.js`: `suspension(parts)` and `apply`.
- `src/sim.js`: `tipLimit` with `kRoll`; the `airLow` drag term. `src/drive.js`: lean uses `kRoll`.
- `src/report.js`: three note rules.
- `src/pages.js`:

```js
{ page: 'suspension', n: 'Suspension', key: 'susp', table: SUSP, pick: pickSuspQuick, custom: st => !!st.suspC },
{ page: 'suspension', depth: 'custom', n: 'Type', key: 'suspC.type', table: SUSP_TYPE, pick: pickSuspPart },
{ page: 'suspension', depth: 'custom', n: 'Springs', key: 'suspC.springs', table: SPRINGS, show: isParts, pick: pickSuspPart },
{ page: 'suspension', depth: 'custom', n: 'Dampers', key: 'suspC.dampers', table: DAMPERS, show: isParts, pick: pickSuspPart },
{ page: 'suspension', depth: 'custom', n: 'Ride height', key: 'suspC.height', table: RIDE_HEIGHT, show: isParts, look: 'seg', pick: pickSuspPart },
{ page: 'suspension', depth: 'custom', n: 'Stiffness', key: 'suspC.stiff', slider: { min: 1, max: 10, step: 1 }, show: isCoil, out: c => c.ride + ' stars' },
{ page: 'suspension', depth: 'custom', n: 'Height', key: 'suspC.drop', slider: { min: -0.02, max: 0.06, step: 0.01 }, show: isCoil, out: (c, st) => cm(st.suspC.drop) },
{ page: 'suspension', depth: 'custom', n: 'Air pressure', key: 'suspC.firm', table: AIR_FIRM, show: isAir, look: 'seg' },
{ page: 'suspension', depth: 'custom', n: 'Anti-roll bar', key: 'suspC.bars', table: ANTIROLL, pick: pickSuspPart, delta: ['m', 'cost', 'aTip'] },
```
`pickSuspPart` copies the quick-pick bundle into `st.suspC` (type `parts`, height `std`, stiff 5, drop 0.03, firm `soft`) before setting the field.

## Questions

- **Is 5-star comfort OK?** Default: yes, quick picks show 5 / 3 / 1 stars instead of 3 / 2 / 1. The order stays the same.
- **Should the air car's lower height help grip too?** Default: no, drag only. Simpler to explain.
- **Can a car be slammed with soft springs?** Default: yes. There are no bumps to scrape on, so it just gets the stars penalty.
- **Implementer's choices (2026-12-19):**
  - Customise groups live in `src/groups/suspension.js` (wave rule), not `src/pages.js`. Every Customise group, sliders and Air pressure too, uses `pickSuspPart`, so `st.suspC` is never written while null.
  - Ride height is applied in `buildSpec` after all pieces (every mass item not named in `UNSPRUNG` in `tuning.js` drops by `spec.drop`), so extras added by later pieces move too. Stars are worked out there as well, from `spec.rideP`.
  - An engine's smoothness (`powerRide`, in old 1–3 stars) counts as one bumpiness point per old star.
  - Air suspension weighs +28 kg against Comfort (25 kg air kit + the thin bar copied from Sport); the +22 kg in Verify 4 is against Sport.
  - The old "Race suspension keeps the car flat" note stays quiet for coilovers, which get their own harsh-ride note.

# B04. Wheels and tyres

| | |
|---|---|
| Status | in progress (brief/B04-wheels-and-tyres) |
| Depends on | B01b (the code split: `src/spec/wheels.js`, note rules in `src/report.js`), B02a (`GROUPS`) |
| Check | npm test, Verify in the browser, **full review** (spinning mass and a per-car spin limit change `Sim.step`) |

Brakes are their own brief: B06 (brakes).

## Why

The author (2026-12-19): "there are lots more choices for wheel, like size, and compound." They want real wheel sizes, rim materials, tyre widths, sidewalls and compounds from eco to full slick, each changing grip, rolling resistance, mass, comfort and price. The tyre size shows the way it's printed on a real tyre, **245/40 R19**, so kids can read it off a real car.

Kids should discover that:
- the tyres decide a lot: eco tyres save 8 % energy and lose 14 s; slicks gain 14 s;
- slicks wear out: about $180 of rubber per drive;
- big shiny wheels cost money and comfort but barely change the time; carbon rims cost $9,000 for 0.3 s;
- a tall sidewall is comfy and forgiving: it can save a learner from a spin;
- a sedan on slicks grips so hard that it would tip before it slides.

## Scope

1. **Quick picks stay:** Wheels Small / Medium / Large and Tyres Eco / Standard / Sport, with today's numbers (under 0.5 % drift in radius, 0.001 s in the default time trial). The Tyres group gains All-season, Semi-slick and Full slick as plain picks (one click, no depth).
2. **Customise** (Wheels & tyres page): rim diameter 14–22", rim material, tyre width 155–335 mm, sidewall (aspect) 30–70 %. The spec line shows the size, "245/40 R19", and the overall wheel diameter.
3. **Spinning mass:** wheels that are lighter or heavier than a normal alloy wheel of the same size count 1.6 times in speeding up and braking.
4. **Spin limit per car:** a tall sidewall raises it, a low profile lowers it (today 1.4 for everyone).
5. **Tyre wear cost** per drive, from the compound's life in km.
6. **Report notes:** slick wear ("$182 of rubber"), grip so high the car tips before sliding, eco tyres limited the bends, a spin that a taller sidewall might have caught.

## Not in scope

- Wet roads (no wet track). All-season says so in its hint.
- Tyre temperature and grip fading as tyres wear.
- Wheel size raising the body or changing gearing.
- Brakes (B06).

## Tables (`src/tuning.js`)

```js
/* ---------- Wheels ----------
   A tyre size like 245/40 R19 means: 245 mm wide, the sidewall is 40 % as tall as the tyre is wide,
   and it fits a 19-inch rim. Wheel radius = rim / 2 + sidewall = 19 × 25.4 / 2 + 245 × 0.40 mm. */
export const RIM_SIZE = { // one alloy rim, kg; a set of four, $
  14: { m: 4.86, cost: 600 },  15: { m: 5.37, cost: 700 },  16: { m: 5.89, cost: 800 },
  17: { m: 6.40, cost: 900 },  18: { m: 6.93, cost: 1020 }, 19: { m: 7.45, cost: 1140 },
  20: { m: 7.98, cost: 1270 }, 21: { m: 8.50, cost: 1400 }, 22: { m: 9.03, cost: 1550 },
};
export const RIM_MAT = {
  steel:  { n: 'Steel',  massMul: 1.35, costMul: 0.4, hint: 'Cheap and tough, but heavy.' },
  alloy:  { n: 'Alloy',  massMul: 1.0,  costMul: 1.0, hint: 'Cast aluminium. What most cars have.' },
  forged: { n: 'Forged', massMul: 0.75, costMul: 3,   hint: 'Squeezed under huge pressure: lighter and stronger.' },
  carbon: { n: 'Carbon', massMul: 0.5,  costMul: 9,   hint: 'Feather-light, eye-watering price.' },
};
export const TYRE = {
  kgPerM2: 36,         // tyre mass per m² of (width × wheel diameter)
  refWidth: 205,       // mm, the width today's tyres have
  muWidthExp: 0.2,     // grip × (width / 205) ^ 0.2: wider grips a bit more
  crrWidthExp: 0.25,   // rolling resistance × (width / 205) ^ 0.25
  dCdPerMm: 0.0001,    // Cd added per mm wider than 205 (fat tyres stick out into the air)
  costWidthExp: 1.5,   // tyre price × (width / 205) ^ 1.5
  rMin: 0.26, rMax: 0.45, // m, wheel radius that fits in the wheel arch
  spin: 0.6,           // a kg spinning in the wheel counts as 1.6 kg when speeding up or braking
};
export const TYRE_WIDTHS = [155, 175, 195, 205, 225, 245, 275, 305, 335]; // mm
/* sidewall (aspect), % of width. mu: grip ×, spin: added to the spin limit, ride: bumpiness points */
export const ASPECT = {
  30: { mu: 1.04, spin: -0.12, ride: 0.5,  costMul: 1.5,  hint: 'Rubber band tyre: sharp, harsh, and it lets go suddenly.' },
  35: { mu: 1.03, spin: -0.09, ride: 0.4,  costMul: 1.35, hint: '' },
  40: { mu: 1.02, spin: -0.06, ride: 0.3,  costMul: 1.2,  hint: 'Sports car look.' },
  45: { mu: 1.01, spin: -0.03, ride: 0.2,  costMul: 1.1,  hint: '' },
  50: { mu: 1.0,  spin: 0,     ride: 0,    costMul: 1,    hint: '' },
  55: { mu: 1.0,  spin: 0,     ride: 0,    costMul: 1,    hint: 'Normal family car.' },
  60: { mu: 1.0,  spin: 0.03,  ride: -0.1, costMul: 1,    hint: '' },
  65: { mu: 1.0,  spin: 0.05,  ride: -0.2, costMul: 1,    hint: '' },
  70: { mu: 0.98, spin: 0.08,  ride: -0.3, costMul: 1,    hint: 'Tall soft sidewall: comfy, and it warns you before it slides.' },
};
/* ---------- Tyre compounds ----------  (the Tyres quick group; hard/std/grip keep their keys and numbers)
   mu grip, crr rolling resistance, cost a set of four at 205 mm, life km before they're worn out */
export const TIRE = {
  hard:      { n: 'Eco',        mu: 0.75, crr: 0.008, cost: 500,  life: 80000, massMul: 1,    ride: 0,   hint: 'Hard rubber that rolls easily. Saves energy, slides early.' },
  allseason: { n: 'All-season', mu: 0.92, crr: 0.010, cost: 550,  life: 60000, massMul: 1.05, ride: 0,   hint: 'Grips in rain and snow too. On this dry track, a bit less grip.' },
  std:       { n: 'Standard',   mu: 1.0,  crr: 0.011, cost: 600,  life: 50000, massMul: 1,    ride: 0,   hint: '…' },
  grip:      { n: 'Sport',      mu: 1.3,  crr: 0.016, cost: 900,  life: 25000, massMul: 1,    ride: 0,   hint: '…' },
  semi:      { n: 'Semi-slick', mu: 1.42, crr: 0.019, cost: 1600, life: 8000,  massMul: 1.05, ride: 0.2, hint: 'Track-day tyre with hardly any tread. Wears fast.' },
  slick:     { n: 'Full slick', mu: 1.65, crr: 0.024, cost: 2800, life: 150,   massMul: 1.1,  ride: 0.3, hint: 'Race tyre, no tread at all. Huge grip, gone in 150 km.' },
};
/* wheel quick picks: sizes chosen so the radius matches today's 0.28 / 0.33 / 0.40 m */
export const WHEEL = {
  s: { n: 'Small',  rim: 14, width: 205, aspect: 50, hint: '205/50 R14' },
  m: { n: 'Medium', rim: 17, width: 205, aspect: 55, hint: '205/55 R17' },
  l: { n: 'Large',  rim: 21, width: 205, aspect: 65, hint: '205/65 R21' },
};
```

The rim masses are calibrated so that, with a 205 mm tyre, each quick pick weighs exactly what today's formula gives (9.0, 11.3 and 14.4 kg a corner). That is about 60 % of a real wheel and tyre; see Questions.

## How it changes the spec (`src/spec/wheels.js`)

State: `st.wheel`, `st.tire` as today, plus `st.wheelC`: null or `{ rim, width, aspect, mat }` (null = the `WHEEL` pick, alloy). Picking a Customise part copies the pick into `st.wheelC` first.

```
r        = (rim × 25.4 / 2 + width × aspect / 100) / 1000           m
tyreM    = TYRE.kgPerM2 × width/1000 × 2r × tire.massMul             kg, one tyre
corner   = RIM_SIZE[rim].m × mat.massMul + tyreM                      kg
legacy   = MASS.wheelBase + MASS.wheelPerRadius × (r − MASS.wheelRefRadius)   (today's formula)
wr       = width / 205
mu       = tire.mu × wr^0.2 × ASPECT.mu          Crr = tire.crr × wr^0.25 × (0.33 / r)^0.3 (as today)
Cd      += 0.0001 × (width − 205)
spinExtra += 4 × (corner − legacy)               spinAt += ASPECT.spin      rideP += ASPECT.ride + tire.ride
cost     = RIM_SIZE.cost × mat.costMul + tire.cost × wr^1.5 × ASPECT.costMul
spec.tyre = { size: '245/40 R19', cost (tyres only), life }
```
Mass item: `4 × corner` at height r. Entries with r outside 0.26–0.45 m are greyed with "Won't fit in the wheel arch".

Totals in `buildSpec` (add once, B06 and B07 use them too): `mi = m + TYRE.spin × spinExtra`, `spinAt = CORNER.spinAt + Σspin adds`.

In `Sim.step`: use `c.mi` for inertia only. `Fneed = c.mi × aCmd + …` and `vn = v + Fnet / c.mi × dt`. Weight forces (grade, rolling, brake and grip limits) keep `c.m`. Spin check: `use > c.spinAt`. In `finish()`: `out.tyreWear = c.tyre.cost × dist / (c.tyre.life × 1000)` ($), shown next to the drive cost but not added to `fillCost` (so the drive-cost test stays).

**Energy books:** forces still go through the same sinks. The extra spinning energy (½ × spin × spinExtra × v²) is part of "motion", which is zero at the start and at the stop, so both balance tests hold. Prototype: errors under 1e-5 for a carbon-rim slick build, cruise and time trial.

## Numbers (prototype, sedan EV 80 %, Sport suspension, disc brakes, driver 85 % / skill 80 %)

| Build | Grip g | Mass kg | Stars | $ total | Time trial s | Cruise 90: Wh | Wear $ per drive |
|---|---|---|---|---|---|---|---|
| 205/55 R17 Standard (default) | 0.86 | 1546 | 3 | 30,859 | 115.2 | 947 | 0.04 |
| 175/65 R15 Eco, steel rims | 0.63 | 1545 | 3 | 30,033 | 128.9 | 869 | 0.02 |
| 155/70 R19 Eco (skinny and tall) | 0.60 | 1546 | 4 | 30,828 | 131.2 | 849 | 0.01 |
| 205/55 R17 All-season | 0.79 | 1547 | 3 | 30,809 | 118.5 | 932 | 0.03 |
| 205/55 R17 Sport | 1.12 | 1546 | 3 | 31,159 | 106.8 | 985 | 0.13 |
| 245/40 R19 Sport, steel / alloy / forged / carbon | 1.18 | 1565 / 1555 / 1547 / 1540 | 2 | 31,226 / 31,910 / 34,190 / 41,030 | 105.4 / 105.3 / 105.2 / 105.0 | 1002 / 995 / 991 / 986 | 0.20 |
| 275/30 R22 Sport | 1.23 | 1566 | 2 | 33,006 | 104.2 | 1001 | 0.30 |
| 245/40 R19 Semi-slick | 1.29 | 1556 | 2 | 33,007 | 102.9 | 1032 | 1.13 |
| 305/30 R20 Full slick, forged | 1.60 | 1558 | 1 | 40,791 | 101.5 | 1114 | **182** |
| 205/55 R17 Full slick | 1.42 | 1548 | 2 | 33,059 | 101.2 | 1077 | 67 |
| 205/30 R17 / 205/70 R17 Standard | 0.90 / 0.84 | | 2 / 4 | | 113.7 / 116.0 | 951 / 943 | |

On the wide slick the sedan tips at 1.39 g but grips to 1.60 g, so the driver is limited by tipping: the narrow slick is as fast. B03's slammed coilovers fix that.

Learner (skill 50 %, boldness 105 %), 205/xx R17 Standard: aspect 70 **finishes**, aspect 55 **spins**. At skill 30 %, boldness 100 %: 70 finishes, 55 spins; at boldness 95 %, 55 finishes, 30 spins.

## Acceptance

- All tests pass. Existing test edits:
  - `test/corner.test.js` "grip 0.4 to 1.3 g" and `test/driver.test.js` "a normal sedan always slides before it tips" loop over `TIRE`; limit both to the quick picks `['hard', 'std', 'grip']` (slicks really do pass 1.3 g, and tip a sedan).
- Legacy guard: the 3 × 3 wheel and tyre quick picks give today's m, hcg, Crr, mu and cost within 0.5 %, and the default time trial within 0.05 s.
- New short tests (`test/wheels.test.js`):
  - `size` reads "245/40 R19", and r for 205/55 R17 is 0.329 m;
  - carbon rims: lower `mi` and m than alloy, and a quicker time trial;
  - wider tyres: more grip, more Crr, more Cd;
  - slicks: more grip than semi-slicks, and `tyreWear` over $100 for one drive;
  - the learner on 205/70 finishes where 205/55 spins (one drive each);
  - energy books balance for carbon-rim slicks.

## Verify

1. Wheels & tyres page: the quick picks give the same spec as before. The spec line shows "205/55 R17".
2. Customise: 19", 245 mm, 40 %. The size reads 245/40 R19, stars drop, the wheel in the car picture grows.
3. Full slick: run a time trial. The report shows the rubber cost and the tip-before-slide note.
4. 22" with 70 % sidewall greys out: won't fit.
5. The console has no errors.

## Try this

- Eco tyres: 8 % less energy, 14 s slower. Which would you pick for a long trip?
- Carbon rims cost $9,000 more than alloys. How much faster?
- Slicks: $182 of rubber for one 3.6 km drive. How much is a whole race?
- A wobbly learner keeps spinning? Try a taller sidewall.
- Put slicks on the sedan and look at "tips at". Now go to Suspension and lower it.

## Where it goes

- `src/tuning.js`: the tables above (`WHEEL` and `TIRE` replaced, `MASS.wheel*` kept for the legacy formula).
- `src/spec/wheels.js`: `apply`, plus `tyreSize(w)`.
- `src/sim.js`: `mi`, `spinAt`, `tyreWear`. `src/draw.js` already draws the wheel from `c.r`.
- `src/report.js`: four note rules.
- `src/pages.js`:

```js
{ page: 'wheels', n: 'Wheels', key: 'wheel', table: WHEEL, look: 'seg', pick: pickWheelQuick, custom: st => !!st.wheelC },
{ page: 'wheels', n: 'Tyres', key: 'tire', table: TIRE, delta: ['m', 'cost', 'aLat'] },
{ page: 'wheels', depth: 'custom', n: 'Rim size', key: 'wheelC.rim', table: RIM_INCHES, look: 'seg', off: wontFit, pick: pickWheelPart },
{ page: 'wheels', depth: 'custom', n: 'Rim material', key: 'wheelC.mat', table: RIM_MAT, pick: pickWheelPart },
{ page: 'wheels', depth: 'custom', n: 'Tyre width', key: 'wheelC.width', table: WIDTH_MM, look: 'seg', off: wontFit, pick: pickWheelPart },
{ page: 'wheels', depth: 'custom', n: 'Sidewall', key: 'wheelC.aspect', table: ASPECT_PCT, look: 'seg', off: wontFit, pick: pickWheelPart },
```
`RIM_INCHES`, `WIDTH_MM` and `ASPECT_PCT` are small derived tables (`{ 19: { n: '19"', hint } }`, `{ 245: { n: '245', hint } }`, `{ 40: { n: '40 %', hint } }`) built in `pages.js` from the tuning tables, so the renderer gets `n` and `hint`.

## Questions

- **Real wheel weights?** Decided by the author (2026-12-19): **use real weights.** A 17" alloy plus tyre is about 19 kg a corner. Take the difference (29 kg) off `MASS.interior` so the default car stays exact. The Small and Large picks move by about 10 kg; that's an approved one-time exception to rule 6. Update any test numbers it moves, and say which in the hand-back.
- **Should wear make slicks lose grip during the drive?** Default: no, wear is only a cost. 3.6 km barely scratches them.
- **Should wet grip exist?** Default: no wet track, no wet numbers.
- *(Implementer)* **Real weights, the numbers.** Rims 7.3 kg (14") to 14.8 kg (22"), tyres 67 kg per m² of width × diameter (205/55 R17: 9.0 kg), so Medium is 19.0 kg a corner. `MASS.interior` 110 → 78.888 kg. Small is 7 kg lighter, Large 10 kg heavier. The lower centre of mass makes every car's time trial about 0.06 s quicker (default 115.15 → 115.09 s), so the legacy guard allows 0.1 s, not 0.05 s.
- *(Implementer)* **Spinning mass reference.** With real weights, "a normal wheel of the same size" is the alloy rim plus a Standard-weight tyre of that size, so every quick pick has `mi = m`. `MASS.wheelBase`, `wheelPerRadius` and `wheelRefRadius` are no longer used and were removed.
- *(Implementer)* **Ride.** Wheels add to `spec.rideP` (started at 0 in `buildSpec`), but nothing reads it until B03 (suspension parts) adds its star formula, so the stars don't move yet.
- *(Implementer)* **Old tyre notes.** The "Hard tires" note became the "Eco tyres limited the bends" note. The general "tips before it slides" note stays quiet when the tyre note says it.

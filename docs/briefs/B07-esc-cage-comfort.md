# B07. Stability control, roll cage and comfort extras

| | |
|---|---|
| Status | in progress (brief/B07-esc-cage-comfort) |
| Depends on | B01b (spec pieces), B02a (`GROUPS`), B04 (wheels and tyres) |
| Check | npm test, Verify in the browser, **full review** (stability control adds a braking force in `Sim.step`) |

Engine position, ballast and weight balance are in B13 (chassis and constrained sketch), not here.

## Why

Three small options, each a real tradeoff a kid can find on this course:
- **Stability control (ESC):** saves a learner from spinning, but slows down a bold pro. That's why racing drivers switch it off.
- **Roll cage:** safety for 40 kg up high. It makes the car tip a little sooner.
- **Comfort extras:** air conditioning costs 6 % of an electric car's energy at 90 km/h; sound deadening buys a star of comfort for 25 kg.

## Scope

1. **Stability control** (Driver page): on or off (default off = today). When the car slides (`use > 1`), ESC cuts the power and brakes to bring it back, and the spin limit rises by 0.25. It uses one grip number for the whole car; if B13's front/rear weight split is present it may scale `spinAdd` later, otherwise treat the car as 50/50.
2. **Roll cage** (Materials page): on or off. +40 kg at 80 % of the body height, stiffens the frame (`k` and `kRoll` −0.03, like carbon), sets `spec.safety` for B10 (the report card). A rolled car's report says the driver is safe.
3. **Comfort extras** (Body page): air conditioning (+22 kg, +1.0 kW accessories), sound deadening (+25 kg, nicer ride).
4. **Report notes:** ESC stepped in for X s; the cage kept you safe; the AC used X Wh.

## Not in scope

- Engine position, ballast, weight balance (B13).
- Traction and launch control: today's car already acts as if it had perfect traction control (push is capped at grip), so switching it off needs a wheelspin model. Later, if B01's big engines make it worth it.
- ABS (see B06 (brakes)). Radiators and cooling (no engine heat model yet).

## Tables (`src/tuning.js`)

```js
/* ---------- Stability control ----------
   While sliding: no power, and the brakes add force = mass × (sideways need − grip) × brake.
   spinAdd: how much further past the grip limit the car can go before it spins. */
export const ESC = { n: 'Stability control (ESC)', spinAdd: 0.25, brake: 1.0, mass: 1, cost: 400, hint: 'A computer that brakes single wheels to stop a slide turning into a spin.' };
export const CAGE = { n: 'Roll cage', mass: 40, hShare: 0.8, stiff: 0.03, cost: 3000, hint: 'Steel tubes round the driver. Safe if you roll, and stiffer, but heavy and high up.' };
export const COMFORT = { // acc: extra accessory power, kW; ride: bumpiness points (negative = comfier)
  ac:    { n: 'Air conditioning', mass: 22, acc: 1.0, ride: 0,    cost: 1500, hint: 'Cool air, but the pump runs all the time: 1 kW.' },
  quiet: { n: 'Sound deadening',  mass: 25, acc: 0,   ride: -0.3, cost: 800,  hint: 'Thick mats under the carpet. Quieter and smoother, heavier.' },
};
```

## How it changes the spec

- ESC (`src/spec/driver.js`, a new tiny piece): `spec.esc = true`, `spinAt += 0.25`, mass item 1 kg, `costParts.extras += 400`.
- Cage and comfort (`src/spec/body.js`): mass items at `clearance + 0.8 H` (cage) and `clearance + 0.5 H` (extras); cage `k −= 0.03`, `kRoll −= 0.03`, `spec.safety = 1`; `acc += Σacc × 1000` W; `rideP += Σride` (B03's comfort stars); costs into `costParts.extras`.
- `Sim.step`, after the brake forces:
```js
if (c.esc && use > 1) {             // stability control: cut power, brake the slide back
  Fd = 0;
  const extra = Math.min(c.m * (alat - aLatV) * ESC.brake, c.bdec * c.m * this.fade - Ffric);
  if (extra > 0) { Ffric += extra; this.escT += dt; }
}
```
  (`aLatV` is B05's downforce grip; use `c.aLat` if B05 isn't merged.) `Fd` must be assigned with `let`. The extra braking is in `Ffric`, so it's booked as brake heat and warms the brakes.

**Energy books:** ESC braking is `heat`; AC is `acc`, already in the drivetrain-loss check (`spec.acc × t`). Prototype balance errors under 1e-5 for an ESC learner and an AC build.

## Numbers (prototype, time trial)

Default EV, pro driver (skill 100 %):

| Boldness | No ESC | ESC |
|---|---|---|
| 100 % | 110.5 s | 110.6 s |
| 105 % | **108.8 s** | 110.0 s |
| 120 % | 105.1 s | 108.7 s |
| 125 % | **spun** | 108.3 s |

340 kW sedan (stand-in for B01's V8), 225/45 R18 Sport tyres, learner (skill 50 %): without ESC it finishes up to boldness 100 % (91.1 s) and spins at 105 %; with ESC it finishes even at 115 % (91.4 s, ESC busy for 24 s).

Roll cage on the default car: +40 kg, $3,000, tips at 1.35 g instead of 1.39, 115.4 s instead of 115.2. On a carbon car it still corners at 0.93 g.

Air conditioning, cruise at 90 km/h: electric 947 → 1,003 Wh (**+6 %**); gasoline 3,568 → 3,660 Wh (+3 %). Sound deadening: 3 → 4 stars, +25 kg.

## Acceptance

- All tests pass, no existing test edits (every default is today's car).
- New short tests (`test/extras.test.js`):
  - a pro at boldness 125 % spins without ESC and finishes with it; at 105 % ESC is slower;
  - the cage adds 40 kg, lowers the tip limit and sets `safety`;
  - AC raises Wh at 90 km/h by 3–10 %;
  - sound deadening gives one more star than without;
  - energy books balance for an ESC learner.

## Verify

1. Driver page: ESC switch. Boldness 125 %, skill 100 %: off spins, on finishes, with an ESC note.
2. Materials page: roll cage. Mass +40 kg, tips at drops a little.
3. Body page: air conditioning. Run a 90 km/h cruise: energy goes up, and the note says how much the AC used.
4. The console has no errors.

## Try this

- Is ESC faster or slower? Try it with a wild learner and with a bold pro.
- How far would the electric car go with the AC off?
- A roll cage on a top-heavy truck: safer if it rolls, but does it roll sooner?

## Where it goes

- `src/tuning.js`: the tables above.
- `src/spec/driver.js` (new, tiny) and `src/spec/body.js`.
- `src/sim.js`: the ESC block and `out.escT`.
- `src/report.js`: three note rules.
- `src/pages.js`:

```js
{ page: 'driver', n: 'Stability control', key: 'esc', toggle: ESC },
{ page: 'materials', n: 'Roll cage', key: 'cage', toggle: CAGE, delta: ['m', 'cost', 'aTip'] },
{ page: 'body', n: 'Comfort extras', key: 'comfort', table: COMFORT, multi: true },
```
If B02a has no `toggle`, use a one-entry `multi` table.

## Questions

- **ESC on or off by default?** Default: off, so the default car and every test stay as today. Real new cars have it on.
- **Should a cage let a rolled car carry on?** Default: no. The run still ends; only the report text and the Safety grade change.
- **(implementer) Where do the pieces live?** One new spec piece, `src/spec/extras.js`, last in `PIECES` (after suspension and power, so it can adjust `k`, `acc` and `ride`), instead of editing `driver.js` and `body.js`.
- **(implementer) On/off without a `toggle` in B02a (the parts pages):** one-entry `multi` tables, `{ on: ESC }` and `{ on: CAGE }`, so `st.esc` and `st.cage` are `[]` or `['on']`. The spec piece also accepts `true`. Groups are in `src/groups/driver.js` and `src/groups/extras.js`.
- **(implementer) Before B04 (wheels and tyres) lands:** ESC sets `spec.spinAt = (spinAt ?? CORNER.spinAt) + 0.25`, and the spin check reads `c.spinAt ?? CORNER.spinAt`. If B04 works out `spinAt` as a total in `buildSpec`, fold ESC's 0.25 into its sum.
- **(implementer) Before B03 (suspension parts) lands:** sound deadening adds to `spec.rideP` if it exists; otherwise it recomputes today's 1 to 3 stars with 2 stars per bumpiness point (`EXTRAS.starsPerPoint`). Default car: 2 → 3 stars.
- **(implementer) Price row:** `costParts.extras` is only set when an extra is picked. It needs a row in the spec sheet's price list (`PRICE_ROWS`), which was out of bounds for this brief.

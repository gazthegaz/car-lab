# B13a. Chassis and engine position

| | |
|---|---|
| Status | in review (brief/B13a-chassis-and-mounting) |
| Depends on | B01 (the engine builder): engine litres, layout, `pt`, `dh`, motors. B01b (split the code): the `src/spec/` pieces |
| Followed by | B13b (hard points and snap drawing), which draws the shapes this brief places |
| Check | npm test, Verify in the browser, **full review** (it changes cornering, spinning and launch grip) |

## Why

The author (2026-12-19): "we should probably have the shape of the car dictated by the configuration, I don't think we have mounting position for the engine in yet, but we should add that, and make the process of drawing the car constrained to the limitations of the underlying chassis."

Today the wheels sit at 22 % and 78 % of whatever the kid draws, and nothing knows where the engine, the driver or the battery is. So a mid-engine supercar and a front-drive family car corner and launch exactly alike. Kids should discover that:
- **where the heavy parts sit** changes how a car corners and launches;
- a heavy nose makes the car **push wide (understeer)**, which is slow but safe;
- a heavy tail makes it **swing round (oversteer)**, and a bold driver can spin it;
- the wheels that push need weight on them: a rear engine with rear drive **launches hardest** of the two-wheel-drive cars;
- a wide track grips and resists tipping, but it is heavier and pushes more air.

This brief adds the chassis and its physics. B13b makes the drawing wrap around it.

## Scope

1. **Chassis picks** on the Body page, above the canvas (a "Chassis" group):
   - **Wheelbase**, the distance between the axles: Short 2.4 m, Medium 2.7 m, Long 3.0 m.
   - **Track**, the distance between the left and right wheels: Narrow 1.45 m, Normal 1.6 m, Wide 1.75 m.
   - **Engine or motor position.** The options depend on the power system:

     | Key | Name | For | Driven wheels | Extra |
     |---|---|---|---|---|
     | `frontF` | Front engine, front-wheel drive | gas, diesel, hybrid | front | engine sits sideways |
     | `frontR` | Front engine, rear-wheel drive | gas, diesel, hybrid | rear | +15 kg prop shaft, +$1,500 |
     | `mid` | Mid engine (behind the driver) | gas, diesel, hybrid | rear | +10 kg, +$6,000, no back seat |
     | `rear` | Rear engine (behind the back wheels) | gas, diesel, hybrid | rear | +$2,000 |
     | `motorR` | Motor at the back, battery in the floor | electric, hydrogen | rear | — |
     | `motorF` | Motor at the front, battery in the floor | electric, hydrogen | front | — |
     | `motorAWD` | A motor at each end | electric with B01's twin motors | all four | set by the motor pick, not chosen here |

   - Defaults: Medium, Normal, and the power system's own position (`frontF` for gas and hybrid, `motorR` for electric and hydrogen). The truck preset sets Long.
   - Hints, one sentence each (tweak freely):
     - `frontF`: "Engine over the front wheels, which also do the pushing. Roomy and cheap, but the nose is heavy."
     - `frontR`: "Engine in front, a shaft sends the power to the back wheels. The classic sports-car layout."
     - `mid`: "Engine right behind your seat. The best balance and a strong launch, but no back seat and it costs more."
     - `rear`: "Engine behind the back wheels. Launches brilliantly, but the heavy tail can swing round in corners."
     - `motorR`/`motorF`: "Electric motors are small, so the battery under the floor sets the balance."
2. **Layout, one place for positions.** A pure `layout(state)` returns where every heavy part sits, in metres, with x measured forward from the rear axle and y up from the ground: the axles, the driver, the engine block (or motors), and the fuel tank, battery or hydrogen tanks. B13b draws exactly these boxes; this brief uses their centres for the weight split. The box sizes and rules are in B13b's hard-point table; this brief needs only their x centres:
   - **Driver hip** behind the front axle: `frontF` 1.35 m, `frontR` 1.40 m, `mid` 0.95 m, `rear` 1.30 m, motors 1.25 m. A long engine pushes the driver back (front engines) or forward (mid) until the seat clears it by 0.1 m.
   - **Engine centre:** `frontF` 0.1 m ahead of the front axle; `frontR` front edge 0.15 m ahead of the front axle; `mid` 0.45 m ahead of the rear axle; `rear` front edge 0.05 m ahead of the rear axle. Motors sit on their axle.
   - **Fuel tank:** 0.4 m ahead of the rear axle for front engines; 0.3 m behind the front axle for mid and rear. **Battery** and hydrogen tunnel tank: mid-wheelbase.
   - **Everything else** (body, frame, interior, wheels, suspension): mid-wheelbase. Drawing a long nose does not change the balance (see Questions).
3. **Weight split.** `wf = Σ(mᵢ·xᵢ) / (m·WB)`, the share of the weight on the front wheels. Show it on the spec sheet as "Weight 56 % front · 44 % rear" with a one-word balance: **balanced** (40–60 %), **nose-heavy** or **tail-heavy**.
4. **Cornering balance.** In `src/sim.js` (or B01b's totals step), with `ex = max(0, |wf − 0.5| − CHASSIS.balanceBand)`:
   - `aLat = cornerGrip(...) × (1 − CHASSIS.balanceLoss × ex)`. The busier end's tyres give up first, so the car can't use all four tyres' grip. Band 0.10 and loss 2.0: a 63/37 car loses about 6 % grip.
   - `cornerGrip` and `tipLimit` use the chassis track instead of `CORNER.trackWidth`.
   - **Nose-heavy (understeer):** `spinAt = CORNER.spinAt + CHASSIS.spinPerEx × ex`, and `slideScrub = CORNER.slideScrub × (1 + CHASSIS.scrubPerEx × ex)`. The car ploughs wide and scrubs off speed, so it rarely spins.
   - **Tail-heavy (oversteer):** `spinAt = CORNER.spinAt − CHASSIS.spinPerEx × ex`, `slideScrub = CORNER.slideScrub × max(0.5, 1 − CHASSIS.scrubPerEx × ex)`. The tail steps out without scrubbing much speed, and it spins sooner.
   - **Wheelbase** adds `CHASSIS.wbSpin`: Short −0.05, Medium 0, Long +0.05 to `spinAt` ("a long car is calmer when it slides; a short one snaps round sooner").
   - Starting numbers: `spinPerEx` 4, `scrubPerEx` 5. `Sim.step` reads `c.spinAt` and `c.slideScrub` instead of the `CORNER` constants.
5. **Launch grip.** Speeding up shifts weight onto the back wheels. With `μ` the tyre grip, `h` the centre-of-mass height and `WB` the wheelbase:
   - front drive: `launch = wf / (1 + μh/WB)`;
   - rear drive: `launch = (1 − wf) / (1 − μh/WB)`;
   - all-wheel drive: B01's 0.95.
   - Cap it at 0.95. It replaces `c.drive` wherever the wheels **push** (the sim and `zeroTo100`). **Regen keeps B01's share** (`pu.drive`), so cruise energy numbers don't move.
6. **Track costs.** Frame mass and frontal area scale with track / 1.6 m. Wide adds $800; Narrow saves $300.
7. **Explanations:**
   - the spec sheet's balance word with a one-line hint (nose-heavy: "pushes wide in corners"; tail-heavy: "the tail can swing out");
   - report notes: "Your nose-heavy car ran wide at Hairpin: the front tyres gave up first (understeer)". "Your tail-heavy car spun at Turn 1: the back tyres gave up first (oversteer). Try a calmer driver or move the engine forward." "Rear-wheel drive with the weight at the back: great launch, 0–100 in 4.7 s."

## Not in scope

- The ghost shapes and the snap drawing: that is B13b.
- Yaw, turn-in and steering feel, and power oversteer on the way out of a corner. The sim has one grip number per car; this stays one number plus a balance.
- Brake balance (front-heavy cars brake better in real life): the brakes stay as today.
- Staggered tyres (wider at the back) and ride height: B04 (wheels and tyres) and B03 (suspension) can add them later.
- Back seats and luggage space.

## Where it goes

- `src/tuning.js`: `CHASSIS` (wheelbases, tracks, balanceBand, balanceLoss, spinPerEx, scrubPerEx, wbSpin, track costs) and `MOUNT` (name, hint, `for` power types, driven wheels, driver hip, engine and tank rules, mass, cost). Every number with units and a kid comment.
- `src/spec/chassis.js` (new, B01b's piece pattern): `layout(state)`, the weight split, and the chassis's mass and cost items. It runs after `power.js`. The totals step then works out aLat, aTip, spinAt, slideScrub and launch.
- `src/sim.js`: `Sim.step` reads `c.spinAt`, `c.slideScrub` and `c.launch`; `zeroTo100` uses `c.launch`.
- `src/state.js`: `st.chassis = { wb: 'medium', track: 'normal', mount: null }`. `null` means the power system's default. Switching power type resets a mount that doesn't fit.
- The Body page (B02a's `GROUPS`, page `body`): three groups. Engine position uses `only()` for the power type and `off()` for "Too short for this engine" (when the driver would end up behind the rear axle, or a mid engine's driver would have their feet past the front axle).
- Report note rules (B01b's list) and the spec sheet line.
- `test/chassis.test.js` (new).

## Acceptance

- All tests pass. **Quick picks keep their numbers:** for each of the 4 power quick picks on each body preset with the default chassis, `m`, `aLat`, `aTip`, `spinAt`, `slideScrub`, `t100` and the default-driver time trial are unchanged (within 0.1 %). The prototype puts them all between 44 % and 59 % front, inside the band. `launch` may differ from 0.6, but `t100` must not move, because those cars are power-limited.
- The energy books balance for a front-, mid- and rear-engine V8 and a tail-heavy car that spins. Nothing new is stored; slide scrub is already booked.
- Short tests of the rules (6.5 L NA V8, sport tune, standard tyres, sedan):
  - mid engine beats front engine with front drive on 0–100 and on the time trial;
  - rear engine, rear drive launches hardest of the 2WD cars (highest `launch`);
  - a rear-engine car spins at boldness 1.05, skill 0.8, where the front-engine car does not;
  - Wide track has a higher `aTip` and a higher `A` than Narrow;
  - a 6.5 L V12 with `mid` greys out Short with a reason.

## Verify

1. Load the page. The Body page shows the Chassis group. The default car's numbers and time trial (about 115 s) are as before. The spec sheet says "Weight 47 % front · 53 % rear, balanced".
2. Gasoline, Customise "Big V8 (no turbo)". Switch Front-FWD → Mid → Rear. The weight split, 0–100 and grip change.
3. Rear engine with boldness 1.1: the car spins, and the note explains oversteer. Front engine, same driver: it runs wide and finishes, and the note explains understeer.
4. Wide track: grip and tip-over limit rise, and so do mass and price.
5. The console has no errors.

## Prototype numbers

From `drive` and `makeSpec` on the B01 branch, with the formulas above. 6.5 L NA V8, sport tune, standard tyres, sedan, Medium, Normal. Today's car has no position (0.6 launch share, full grip).

| | Front % | Grip g | Hairpin km/h | 0–100 s | Time trial s | Boldness 1.05, skill 0.8 |
|---|---|---|---|---|---|---|
| Today | — | 0.859 | 52 | 5.50 | 108.6 | finishes |
| Front, FWD | 63 | 0.812 | 51 | 6.26 | 112.1 | finishes (even at 1.2) |
| Front, RWD | 56 | 0.859 | 52 | 6.02 | 109.7 | finishes |
| Mid | 44 | 0.859 | 52 | 4.77 | **107.1** | finishes |
| Rear | 36 | 0.783 | 50 | **4.67** | 110.0 | **spins** |

- Mid engine wins the time trial: full grip and a strong launch.
- Rear engine launches best but loses grip in bends and is tail-happy.
- Front-drive V8 can't put its power down (launch share 0.52) and pushes wide, but it never spins.
- Quick picks (sedan): gas 56 %, hybrid 59 %, electric 47 %, hydrogen 45 % front. All are inside the band, so they are unchanged.
- The default electric car on Front motor or Back motor gives the same 0–100 (7.22 s) and time trial (115.2 s): it is power-limited.

## Questions

- **Should the drawn body's shape move the balance (a long nose adds front weight)?** Default: no. Body mass sits mid-wheelbase, so drawing never surprises the kid with a spin, and quick picks stay unchanged. The prototype found this would push the teardrop hybrid to 63 % front.
- **Is a 10 % band (40–60) too forgiving?** Default: keep it. Real road cars live in it; the band makes extreme layouts matter and keeps quick picks unchanged.
- **Should wheelbase change frame mass?** Default: no. The drawn side area already makes long cars heavier.
- **Can a big diesel go mid-engined in a brick?** Default: yes, everything is allowed (CLAUDE.md rule 4), except a wheelbase that physically can't fit the engine and driver, which is greyed out with a reason.

### Implementer's choices (B13a build)

- **Seat size, for the "driver pushed by the engine" rule:** the seat reaches 0.45 m behind the hip (a reclined back) and 0.25 m ahead of it, clearing the engine by 0.1 m. 0.45 m is what makes a 6.5 L V12 mid-engine too long for Short while a 6.5 L V8 still fits (`CHASSIS.seatBack`).
- **Engine box length** follows B13b's formula, gearbox included for lengthways engines (V8 0.97 m, V12 1.10 m). The whole powertrain mass (with a hybrid's motor and battery) sits at the box centre.
- **Engine presets carry their own position (author's choice):** `mount` in `POWER_PRESETS`: Big V8 and twin-turbo 6 front-RWD, both F1 hybrids mid, Eco 3 and Diesel 4 front-FWD. A position the kid picks on the Body page still wins (`bin.js`, which applies presets, wasn't edited; B02b can clear `st.chassis.mount` when a preset is picked).
- **Front engine, rear drive comes out 59 % front, not the prototype's 56 %** (0–100 6.36 s, not 6.02 s), using the rule as written (front edge 0.15 m ahead of the front axle, gearbox behind).
- **The truck preset picks Long; every other preset picks Medium** (`PRESETS.*.wb`).
- **A mount that doesn't fit the power system is ignored, not erased:** the spec falls back to the default (`mountKey`), but `st.chassis.mount` keeps the old pick until the kid chooses again.
- **Spec sheet line:** `SPEC_ROWS` and the Engine position group's `out` in `src/groups/body.js` give "Weight 47 % front · 53 % rear, balanced". `bin.js` was left alone (B02a replaces it), so the old spec sheet doesn't show it, and `PRICE_ROWS` has no `chassis` row yet (the total includes it).
- **The mount group has `value(st)`**, a field not in B02a's shape, so the pressed button shows the mount in use when `st.chassis.mount` is null.

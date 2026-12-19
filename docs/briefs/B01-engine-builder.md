# B01. The engine builder

| | |
|---|---|
| Status | done 2026-12-19, merged aecab7e |
| Depends on | — (materials and prices are already on `main`) |
| Check | npm test, Verify in the browser, **full review** (it changes the physics: turbo lag, all-wheel drive, the hybrid's two stores) |

## Why

The author wants to build real car-culture engines and feel the difference. Their examples (2026-12-19):
- "a twin turbo inline 6, or a big naturally aspirated v8";
- a carbon-fibre car that costs "like 200k";
- a hybrid where you set "the engine and electric motor power and battery size";
- F1's last two engine eras as a balance to play with. In 2014–2025 a 1.6 L turbo V6 did most of the work with a 120 kW motor. In the 2026 rules the electric side is up to 350 kW, about half the power.

Kids should discover that:
- a big engine is fast but thirsty and heavy;
- turbos lag;
- a hybrid's battery runs out if the motor is huge and the battery small;
- speed costs money.

## Scope

The power system gets sub-parts behind a **Customise** expander. The four quick picks (gasoline, battery electric, hybrid, hydrogen) stay one-click and give **exactly today's numbers** (CLAUDE.md rule 6).

1. **Fuel engines** (gasoline and diesel):
   - **Size:** 1.0, 1.6, 2.0, 3.0, 4.0, 5.0 and 6.5 L.
   - **Cylinders and layout:** inline 3, inline 4, inline 6, V6, V8, V10, V12, flat 4 and flat 6.
     - Inline is narrow and tall. An inline 6 is long but very smooth.
     - A V is shorter and wider, and sits a bit lower, with a bigger rumble.
     - Flat (boxer) sits lowest, which helps the centre of mass.
     - Layout changes mass, centre-of-mass height, cost, ride (smoothness) and a one-line sound description in the hint ("silky hum", "big rumble"). No real audio.
     - Only sensible sizes per cylinder count are offered (see `minLPerCyl`/`maxLPerCyl` in the proposal).
   - **Aspiration:** normal (naturally aspirated), small turbo, big turbo, **twin turbo**, supercharger. Twin turbo is two smaller turbos: nearly the big turbo's power with much less lag, for more money and weight.
   - **Tune:** road, sport, race.
     - Race is a high-revving race engine: much more power, worse efficiency, very expensive.
     - Calibrate it so the F1-style presets below reach about their real engine powers.
   - **Gearbox:** 5-speed manual, 8-speed automatic, 7-speed twin-clutch.
   - Formulas and starting numbers: proposal §1b (ENGINE, DISPLACEMENT, CYLINDERS, FUEL, ASPIRATION, GEARBOX) and §2.
2. **Hybrid: engine, motor and battery set separately.**
   - The engine has all the fuel-engine sub-parts above.
   - A **motor power slider** from 10 to 400 kW.
   - A **battery size slider** from 0.5 to 20 kWh. The existing storage slider stays the fuel tank.
   - **Two energy stores:** a fuel tank and a battery.
     - The motor draws from the battery while it has charge, up to the motor's power. The engine supplies the rest.
     - Regen charges the battery, limited by the motor's power and the battery's room.
     - An empty battery means the engine alone.
   - Both stores go in the energy books. The report shows fuel used and battery used.
   - Kids should see a big motor with a small battery run flat partway round.
3. **Electric:**
   - motor sizes, including twin motors for all-wheel drive;
   - battery chemistries: lead-acid, sodium-ion, LFP, NMC, solid-state.
   - A small battery limits power: P = min(motor, kWh × C-rate).
   - From proposal §1b.
4. **Hydrogen:** stack sizes and 350 or 700 bar tanks, from proposal §1b.
5. **Turbo lag** (by road speed, as the proposal does) and **all-wheel drive** (share of grip the driven wheels can use): proposal §2b.
6. **0–100 km/h time** on the spec sheet, worked out with the sim's own force model plus gear-change time (proposal §2). The time trial result also shows the measured 0–100 from the run.
7. **Engine presets** inside Customise, each just a bundle of sub-parts:
   - "Eco 3-cylinder"
   - "Big V8 (no turbo)"
   - "Twin-turbo inline 6"
   - "Diesel 4"
   - "F1 2014-style hybrid": 1.6 L V6, single turbo, race tune, about 560 kW engine, 120 kW motor, about 1.1 kWh battery
   - "F1 2026-style hybrid": 1.6 L V6, single turbo, race tune, about 400 kW engine, 350 kW motor, the same small battery
8. **Prices** for every new part. Calibrate them so that:
   - the default family car stays about $30k;
   - an all-carbon body with a big V8 or twin-turbo six and sport tune lands at **$150–250k** ("supercar money");
   - the F1-style builds land over $1M, shown as "$1.2M".
9. **Explanations:**
   - a short hint on every option;
   - report notes on turbo lag, the hybrid battery running flat, AWD launches and big-engine thirst.
   Kid-friendly with real units.

## Not in scope

- Suspension sub-parts (springs, dampers, bars): a later brief.
- Tyre widths, wheel materials, bigger or ceramic brakes, aero: a later brief.
- Real engine audio.
- The A–F report card.
- Changing the course or the driver model.

## Where it goes

- `src/tuning.js`: the new tables. Every number gets units and a kid comment. Keep `SYS` at its 4 quick picks (proposal §6); presets go in a separate table.
- `src/build.js` (new, pure, no DOM): composes picks into spec fields. Start from `docs/proposals/engine-proto/build.js` and `parts_tables.js`. They were written against commit 63edb55, before the new course and materials, so adapt them to today's `buildSpec`, which already has the materials, `costParts` and `cost`.
- `src/sim.js`:
  - `buildSpec` calls the composer;
  - in `Sim.step`: turbo lag, AWD, the hybrid's battery and fuel stores;
  - `finish()` reports fuel and battery used.
  `docs/proposals/engine-proto/sim.diff` has the prototype's edits.
- `src/state.js`: the power picks (null means use the quick pick).
- `src/ui.js`:
  - the Customise expander under Power system, showing only the sub-parts for the chosen system;
  - the presets and the hybrid sliders;
  - 0–100 on the spec sheet, plus the new report notes.
  Keep the bin readable on a phone.
- `test/power.test.js` (new). Adjust existing tests only as proposal §6 says.
- `README.md`: the code map line for `build.js`.

## Acceptance

- All tests pass, and the existing tests still pass unchanged except for the edits proposal §6 lists.
- **A legacy guard test:** each of the 4 quick picks composes to today's m, Pmax, Fmax, eff, regen and cost (within 0.1 %). The default car's time trial is still about 115 s.
- The energy books balance for a list of rich builds: big turbo, twin turbo, V8, AWD EV, lead-acid, both F1-style hybrids.
- Short tests of the rules:
  - a supercharger beats a big turbo to 100 km/h, and the big turbo has more top speed;
  - twin turbo lags less than big turbo;
  - AWD beats 2WD from 0–100 at equal power;
  - a hybrid with a 350 kW motor and a 1 kWh battery empties its battery on the course, and its engine then does the work;
  - V8 > inline 4 in mass and cost, and flat 6 has a lower centre of mass than inline 6;
  - `t100` is finite for every quick pick and preset.
- The price targets in Scope item 8 hold (a test with the three builds).

## Verify

1. Load the page. The parts bin and spec sheet look as before, plus a price and a 0–100 time. The default car still runs as before.
2. Open Customise under Gasoline and pick "Big V8 (no turbo)". Mass, 0–100 and price change. Run a time trial: faster, with more Wh/km.
3. Pick "Twin-turbo inline 6", then switch it to a big turbo. 0–100 gets slower and a lag note appears.
4. Make all-carbon and Big V8 with sport tune. The price shows supercar money.
5. Hybrid: pick "F1 2026-style hybrid" and run a time trial. The report says the battery ran flat and shows fuel and battery used. Compare with "F1 2014-style".
6. Battery electric with twin motors: the AWD launch note appears.
7. The console has no errors.

## Questions

- **How detailed is the hybrid model?** Default: one battery and one fuel tank, the motor first, with no clever strategy (no "save battery for the straights"). A smarter strategy can come later.
- **Should the race tune wear out the engine?** Default: no wear model. Cost and efficiency are the downsides.
- **Can an F1 engine go in a brick truck?** Default: yes, every combination is allowed (CLAUDE.md rule 4). It will probably spin or tip, which is the fun.
- **How should the presets show up?** Default: a row of chips at the top of Customise. Picking a part afterwards turns the preset chip off.

Choices made while building (implementer):

- All four defaults above were taken as written. The engine never charges the battery; only braking does.
- **The one-click Hybrid stays the simple kind** (one shared tank, blended efficiency 0.34), so its runs are unchanged (rule 6). Changing any part in Customise, or moving a slider, gives the motor its own battery. Picking those same parts by hand therefore drives a bit differently from the quick pick. Customise says so in a hint.
- **2014 vs 2026 engines:** the same sub-parts can't give both 560 kW and 400 kW, so the 2014 preset uses the big turbo and the 2026 one the small turbo (559 and 399 kW with race tune).
- **Race tune** multiplies revs (×2.6) and boost (×1.93), so it adds most to turbo engines. Sport tune costs ×7 and race ×120 on the engine's price, to hit the price targets.
- **EV battery C-rates** are set so the Battery electric quick pick keeps 140 kW even at 25 % (NMC 7 C). Lead-acid (1.5 C) and small packs do limit power.
- Hybrid battery energy is priced at the wall rate in "This drive cost". AWD is only offered as the EV's twin motors.
- Measured 0–100 on the track has no gear-change time, so it reads a little quicker than the spec sheet for manuals and automatics.

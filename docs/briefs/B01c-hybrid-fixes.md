# B01c. Hybrid fixes from the B01 review

| | |
|---|---|
| Status | done 2026-12-19, merged ebd42f6 |
| Depends on | B01 (the engine builder), merged |
| Runs beside | B01b (split the code). Stay out of `buildSpec`, `src/ui.js` and `src/build.js`; touch only `Sim` in `src/sim.js`, `src/tuning.js` and tests |
| Check | npm test; no review (small and covered by tests) |

## Why

The independent review of B01 (the engine builder) found that a hybrid whose fuel tank runs dry creates energy from nowhere. It found this in a build you can make in the app, by up to 35 Wh. The top-line books still balance because `loss` is whatever is left over, so only the drivetrain cross-check catches it. That breaks rule 5 (the energy books balance).

## Scope

1. **Empty tank:**
   - When the fuel store is empty, accessories and any shortfall come from the hybrid battery.
   - When both stores are empty, there's no drive and the run ends as `empty`, the way it does today for other cars.
   - `E` must never go below 0. Today it goes negative at `src/sim.js` around `this.E -= …` (line 164), and `finish()` hides the difference.
2. **The battery runs out mid-step:**
   - The available push (`av`) counts motor force only up to what the battery can pay for this step.
   - The engine's share (`Pe = Pw - Pm`) must respect the engine's own force and power limits, and needs fuel left.
   - No step may give the engine more push than its spec.
3. **Hybrid battery power limit:**
   - Give the hybrid battery a C-rate in `tuning.js` (default `HYBRID.cRate: 30` per hour, about what an F1 battery can do).
   - The motor's power is limited to `min(motor kW, battery kWh × cRate)`, so a tiny battery can't feed a huge motor.
   - The F1 presets must still reach their motor power (1.1 kWh × 30 ≈ 33 kW is too low). Set the default so both presets keep 120 and 350 kW: about 350 / 1.1 ≈ 320 C. Say what you chose and why in a kid comment: race batteries are built to empty fast.
4. **Rule 2 (numbers in `tuning.js`):**
   - Move `BATT_EMPTY` and the 0–100 cap (60 s) and step (0.01 s) from `src/sim.js` into `tuning.js`.
   - Add units and kid comments for the fields the review listed:
     - `LAYOUT` powerMul, effMul, cost;
     - `ASPIRATION` mass, cost;
     - `GEARBOX` mass, cost, forceMul;
     - `MOTOR` P, F, mass, regen, cost;
     - `BATTERY` effMul, regenMul;
     - `FC_STACK` P, mass, eff, cost;
     - `TUNE` effMul.
   - Mark the fitted one-click hybrid constants (`motorF`, `extraMass`, `extraCost`, `simpleEffMul`) as "calibrated so the one-click Hybrid gives its old numbers".
5. **Tests:**
   - The reviewer's case finishes with `E ≥ 0`, and the drivetrain cross-check holds: truck body, storage 25 %, hybrid with a 6.5 L V12, twin turbo, race tune, auto8, motor 10 kW, battery 20 kWh, time trial.
   - A hybrid with both stores empty ends `empty`.
   - The C-rate limits a 400 kW motor on a 0.5 kWh battery.
   - The quick picks and the default car stay unchanged.

## Not in scope

UI text, report notes and the spec-sheet vs track 0–100 difference (B01b moves the note thresholds), plus anything in `buildSpec` or `build.js`. If the C-rate cap must be applied in the composer, apply it in `Sim` instead, using the spec fields.

## Verify

`npm test` passes. Run the F1 2026-style preset in a time trial: it is still about 109 s and its battery still runs flat several times.

## Questions

- **C-rate value:** default as above. Keep both F1 presets at their motor power.
  - Chose `HYBRID.cRate: 320` (1.1 kWh × 320 = 352 kW, just above the 2026 preset's 350 kW motor).
- **zeroTo100's 60 s cap and 0.01 s step:** `SIM.t100Cap` and `SIM.t100Step` are in `tuning.js`, but `zeroTo100` still uses its literals, because B01b (split the code) is moving it and this brief may touch only `Sim`. Wire them up after B01b merges.
- **C-rate and the spec sheet:** the cap lives in `Sim` (`sim.motP`), so the spec sheet's 0–100 and power for a capped build (say 400 kW on 0.5 kWh) still show the uncapped motor. Only builds below 320 C are affected.
- **Regen on a capped battery:** a hybrid's regen also uses the capped motor power (the battery can't soak up charge faster than it can give it).
- **Non-hybrid cars** also pay for each push from what's left in the store this step, so no car's store goes below 0. The quick picks' runs are unchanged to the bit.

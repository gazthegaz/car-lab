# B22: tyre load sensitivity everywhere

| | |
|---|---|
| Status | done 2026-12-19, merged 903bbb1 |
| Depends | everything merged (B01 to B21) |
| Owns | `src/sim.js` (grip paths), `src/spec/brakes.js` (`bdec`), `CORNER` load numbers in `src/tuning.js`, `test/load.test.js` (new) |

## Why

The author compared a 1,726 kg, 490 kW hybrid with an 859 kg, 110 kW car: they were only 11.5 s apart on the time trial, and asked if that's realistic. Mostly it is (power stops helping once the tyres are the limit, and the course is short and twisty). But a real tyre grips a little less per kilo as the load on it grows, and the lab only models that **in bends**, and only partly:

- `cornerGrip` (`src/sim.js`) uses `(CORNER.refTireLoad / (m / 4)) ^ CORNER.loadSens`, with loadSens 0.2 and refTireLoad 350 kg. A 1,726 kg car gets 0.959 and a 1,546 kg car (the default) 0.980.
- **Light cars are capped** at `maxLoadBonus` 1.05, so an 859 kg car gets 1.05 where the rule gives about 1.10.
- **Braking ignores it:** `bdec = min(B.dec, mu · G · GRIP.brakeLimit)` (`src/spec/brakes.js`). A heavy car stops as hard per kilo as a light one on the same tyres.
- **Pushing ignores it:** launch and regen grip are `c.mu · c.launch · c.m · G` (`src/sim.js`, three places).
- **Downforce ignores it:** `aLatV = c.aLat · (1 + share)` adds downforce at full value. The tyres are already loaded, so each extra newton presses for a little less.

Kids should feel that "light is fast" holds in braking zones and on launches too, not only in bends.

## Scope

1. **One load factor.** A function `loadGrip(m, extraN = 0)` (pure, exported from `src/sim.js`) gives the grip factor for a car of mass m with extra downforce N, using the existing `CORNER.refTireLoad` and `loadSens`. `cornerGrip` uses it.
2. **The cap.** Raise or remove `maxLoadBonus` so light cars get their honest bonus. Default: raise it to 1.12, with a kid comment ("a very light car's tyres aren't working hard, so they grip a bit more per kilo, up to 12 % more"), and check that nothing light becomes absurd (the Featherweight badge build, the lightest carbon builds).
3. **Braking:** the tyre side of `bdec` uses the same factor. The brake hardware limit `B.dec` stays as it is.
4. **Pushing and regen:** the three `c.mu · … · c.m · G` grip limits use the factor too. Work it out once per car in `buildSpec` (`c.loadF`) so `Sim.step` stays cheap.
5. **Downforce:** in `Sim.step`, the downforce grip gain uses the load factor at the extra load instead of the straight `(1 + share)`. Keep it cheap (one `pow` a step is fine; or a close fit). The tip limit's `(1 + share)` is geometry, not tyre grip, so it stays.
6. **Keep the default car at about 115 s.** The default car is 1,546 kg, close to the reference, so it should barely move: its time trial must stay within ±1 s and it must still finish, stop before the wall and not slide (CLAUDE.md rule 4). If it moves more, adjust `refTireLoad` so the default is the reference, and say so.
7. **Rebaseline:** this changes every car a little, which the author approved ("Yes, add it"). Update `test/fixtures/spec-before-split.json` and the pinned times in `test/power.test.js`, `test/drive.test.js` (B21's hard-coded numbers) and others, and list every number that moved by more than 1 % in the hand-back. Re-check the badges (each still earnable, the default car earns none) and the challenges (each starting car fails, each recipe passes), adjusting recipes or star cuts only if needed, and say which.
8. **Report note:** one note in `NOTE_RULES` for heavy cars, when the load factor cost more than about 3 % of grip: "Your car is heavy, so each tyre carries a lot. Tyres grip a little less per kilo when they're loaded, so a heavy car corners, brakes and launches a bit softer." And the opposite for very light cars, if it reads well.

## Not in scope

- Per-axle or per-wheel loads, weight transfer in braking (the lab has one load for all four tyres).
- Tyre temperature or wear changing grip.
- Changing the tyre compounds' `mu` values.

## Acceptance (one car, one drive each)

- `loadGrip` gives 1 at the reference load, less for heavier, more (up to the cap) for lighter.
- The same car made 50 % heavier (mass only) brakes at a lower `bdec` on tyre-limited brakes.
- A light car's launch grip is higher than a heavy car's on the same tyres.
- A car with a big wing gains less corner grip from downforce than the straight `(1 + share)` gave.
- The energy books balance on a time trial for a heavy hybrid with a wing (rule 5).
- The default car's time trial is within ±1 s of before (about 115 s), it finishes, stops and doesn't slide.
- The author's two cars, rebuilt as closely as you can (A: a heavy hybrid around 1,700 kg and 490 kW; B: an 859 kg petrol car around 110 kW), are further apart than 11.5 s. Report the new gap.

## Verify

1. Default car time trial in the browser: about 115 s, the report and the trace look as before.
2. A heavy build (truck, big hybrid): the new note shows.
3. The What if panel's Mass sweep: the energy line still draws, and the tyre sweep still works.
4. Console clean.

## Questions (the implementer takes the defaults)

- Should wider tyres soften the effect (a bigger contact patch)? Default: no, not in this brief; mention whether it would be easy.
- Exponent: keep `loadSens` 0.2 (real road tyres are about 0.1 to 0.2). Default: keep it.

**Implementer's choices (B22):**
- Wider tyres: not done (default). It would be easy: `loadGrip` could take the tyre width and scale `refTireLoad` by it, one line plus one tuning number.
- `loadSens` stays 0.2 and `refTireLoad` stays 350 kg: the default car moved only +0.12 s (115.09 to 115.21 s).
- The driver's corner speed with a wing (`cornerSpeed`) now uses the same load factor (found by halving, 40 steps), so the driver doesn't aim for downforce grip the tyres no longer give. Without a wing it's the same sum as before.
- The author's-cars acceptance line assumed the gap grows. In the rebuild where the heavy hybrid is the faster car the gap shrinks; where the light car is faster it grows. Both are in the hand-back.

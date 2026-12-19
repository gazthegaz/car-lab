# B13b. Hard points and snap drawing

| | |
|---|---|
| Status | in progress (brief/B13b-hard-points-and-snap) |
| Depends on | B13a: `layout(state)` and the chassis picks. B02a: the Body page that holds the sketch canvas |
| Check | npm test, Verify in the browser at 1280 px and 375 px. No physics change beyond the body outline, so no full review |

## Why

The author (2026-12-19): "make the process of drawing the car constrained to the limitations of the underlying chassis", and then: "if a kid draws through the constraints (Also we need a driver) agreed it should just snap to the limits."

Today a kid can draw a 30 cm-tall racer with nobody inside and wheels that poke through the roof. After B13a the car has real wheels, an engine, a driver and a battery in fixed places. The body has to wrap around them. Kids should see that:
- a big V12 needs a long bonnet, and a flat 6 lets the bonnet sit low;
- an electric car sits taller, because the battery is under the floor;
- the driver's head sets the lowest roof you can have;
- a sleek low shape is only possible with a small, low engine and a lying-down driver position (a later idea).

## Scope

1. **Ghost shapes on the sketch canvas.** They are drawn before and after drawing, from B13a's `layout(state)`:
   - dashed outline, a light fill (about 15 %), and a short label inside each, in muted 11 px text: "6.5 L V8", "driver", "battery 64 kWh", "fuel tank". Label the shape directly, with no legend.
   - The wheels are drawn as real wheels at the chassis axles, with no longer any 22 % and 78 % rule. The ground line and the floor line (ground clearance) are always shown.
2. **The hard points** (metres; x forward from the rear axle, y up from the ground). Every one gets a **margin of 0.05 m** that the body must clear:

   | Hard point | Shape | Size and place |
   |---|---|---|
   | Wheels and arches | the top half of a circle | wheel radius (from `WHEEL`) + 0.05 m, at each axle. The body must cover the top half of each wheel. |
   | Floor | a line | as today, the drawing is moved up or down so its lowest point sits on the floor line, 0.2 m above the ground. A curved underside (the teardrop's) is kept. |
   | **Driver (every car)** | seat, legs, head | hip 0.40 m above the ground at B13a's hip x; knees and dash 0.9 m ahead of the hip at 0.55 m; head top 0.85 m above the hip, over the 0.3 m behind the hip. Roof clearance over the head: the 0.05 m margin. |
   | Engine block | a box | see below; placed by B13a's mounting rules, centre height `CORNER.powertrainHeight` + B01's `dh` |
   | Battery floor (electric) | a slab | from rear axle + 0.1 m to front axle − 0.1 m, on the floor, 0.08 + kWh / 600 m tall. **It raises the driver's seat** by its height − 0.08 m. |
   | Hybrid battery | a box | 0.4 × 0.2 m under the back seat |
   | Fuel tank | a box | (0.3 + kWh / 400) × 0.25 m on the floor, at B13a's tank x |
   | Hydrogen tanks | a tunnel tank and a round tank | a 1.2 × 0.3 m tunnel tank mid-floor, and a round tank over the rear axle, 0.40 m across at 700 bar or 0.50 m at 350 bar, centre 0.55 m up |
   | Electric motors | small circles | 0.3 m across, on their axle (inside the wheel ghost, so they never force anything) |

   **The engine box from B01's picks.** `s = ∛(litres per cylinder / 0.5)`, cylinder pitch `p = 0.09·s` m:
   - length: inline `0.2 + n·p`; V or flat `0.25 + (n/2)·p`. Add 0.3 m of gearbox behind a lengthways engine.
   - height: inline `0.65·s`, V `0.55·s`, flat `0.40·s`.
   - width: inline `0.55·s`, V `0.70·s`, flat `0.85·s`.
   - **Front engine, front drive sits sideways**, so its side-view length is its width.
   - Examples: 2.0 L inline 4 sideways is 0.55 × 0.65 m; 3.0 L inline 6 is 1.04 × 0.65 m; 6.5 L V8 is 0.97 × 0.64 m; 6.5 L V12 is 1.10 × 0.56 m; 3.0 L flat 6 is 0.82 × 0.40 m.
3. **Snap drawing (the author's choice).** When the kid lets go, any part of the line that cuts into a hard point is pushed out to the hard point plus its margin. There is no "not buildable" state, and the kid can never get stuck.
   - **How:** after `smoothStroke`, sit the lowest point on the floor line. Then turn the outline into a top line and a bottom line, sampled every 5 cm along x. For each x:
     - `top = max(drawn top, highest hard point + margin)`;
     - `bottom = min(drawn bottom, lowest hard point − margin)`, never below the floor line (this only matters for a raised seat or a tank in a body drawn with a high belly).
   - Where the hard points reach past the drawn line (a rear engine behind a short tail, say), the outline is extended to cover them, closed with a rounded 10 cm end.
   - Rebuild the polygon from the two lines and smooth it once.
   - **If nothing needed snapping, keep the drawn points exactly as drawn,** so presets and good drawings keep today's Cd.
   - Shapes that fold back on themselves (a C shape) become their outside outline. This is fine for drag.
   - **Show what moved:** the stretches that were pushed out glow in the accent colour for 1.5 s (no fade with `prefers-reduced-motion`). The note under the canvas says what moved and why, for the biggest push: "The roof was pushed up 12 cm to fit the driver's head." "The bonnet grew 18 cm to fit the 6.5 L V12."
4. **Keep the kid's own line.** Store the kid's unsnapped stroke (`st.stroke`) next to the snapped outline (`st.info`).
   - **Changing parts after drawing** (a bigger engine, an electric battery, bigger wheels, another wheelbase or position) re-snaps **from the kid's own line**. The bay grows when it has to, and the note says so ("Your V12 didn't fit, so the bonnet grew 18 cm, +14 kg").
   - Going back to a small engine shrinks it back to what they drew. It never ratchets.
5. **Presets.** A preset is placed so that its middle sits over the middle of the wheelbase. It then goes through the same snap.
   - The prototype checked every preset against the default chassis and these engines: electric, 2.0 L i4 sideways, V8 and i6 front-RWD, V8 mid, flat-6 rear and V12 front.
   - **The wedge must change:** its old roof is 0.4–0.5 m too low for any seated driver. The new wedge is a mid-engine wedge with a cabin bubble: `[[0,0],[4.4,0],[4.4,0.3],[3.3,0.6],[2.7,1.22],[1.9,1.25],[0,0.95]]`. Cd goes from 0.658 to 0.603 and mass from 1378 to 1527 kg; the default-car time trial on the wedge goes from 113.1 to 115.0 s. With a front engine its nose snaps up about 0.1–0.2 m, which is the point.
   - The sedan, brick, teardrop and truck fit everything except a rear engine on the sedan and brick: their tails grow a few cm.
6. **Body numbers come from the snapped outline:** Cd, frontal area and side area as today. Body panel mass follows the side area, as today, so a grown bay costs kilograms. Frontal area also scales with B13a's track.

## Not in scope

- Chassis physics: B13a.
- A lying-down race seat (F1 style, which allows a much lower roof): a later option.
- Dragging the hard points about by hand.
- Wheel arch cut-outs in the body (the wheels are drawn over the body, as today).
- Wings and spoilers drawn on the body: B05 (aero).

## Where it goes

- `src/body.js` (pure): `hardPoints(layout, picks)` returns the shapes; `snap(stroke, hard)` returns `{ px, moved: [{ part, cm, at }] }`; `presetPx` places presets over the wheelbase. `analyze` also records `info.axles` (the axle x positions in body metres).
- `src/sketch.js`: draw the ghosts and the wheels from the layout, run `snap` on `endStroke`, the glow and the note, and keep `st.stroke`.
- `src/draw.js` and `src/drive.js`: the wheels at `info.axles`, not 0.22 and 0.78.
- `src/state.js`: `st.stroke`.
- A re-snap hook: whenever the power, wheel or chassis picks change, `setBody(snap(st.stroke, …))`.
- `src/tuning.js`: `HARD` (margin, seat height, head height, legs, battery slab, tank sizes, engine pitch and height factors) with kid comments, and the new wedge in `PRESETS`.
- `test/body.test.js`: new snap tests.

## Acceptance

- All tests pass. The sedan, brick, teardrop and truck presets give today's Cd, A and area exactly with their default power picks (nothing snapped). Only the wedge changes, to the numbers above.
- Short tests of the rules:
  - a 30 cm-tall stroke snaps up to clear the driver's head (roof ≥ head top + 0.05 m);
  - a 6.5 L V12 front-RWD bay is longer than a 2.0 L i4's;
  - a flat 6 lets a lower bonnet through without snapping than an inline 6 does;
  - an electric car's roof must be higher than the same car with gasoline (the battery raises the seat);
  - snap from the stored stroke is the same after switching V12 → i4 → V12 → i4 (no ratchet);
  - a drawing that clears everything comes back point-for-point unchanged.
- The default car's time trial is still about 115 s.

## Verify

1. Body page: the ghosts show the driver, the battery slab and the wheels at the chassis axles, each labelled.
2. Draw a very low, flat car. It snaps up over the head and the wheels, the snapped parts glow, and the note says how far.
3. Power: Gasoline, "Big V8 (no turbo)", then a 6.5 L V12. Back on Body, the bonnet has grown, and the note says so. Switch back to the i4: the drawing returns.
4. Pick Mid: the engine ghost moves behind the seat, and the driver moves forward.
5. Pick each preset: all look right. The wedge now has a cabin.
6. At 375 px the labels stay readable (hide the labels for shapes under 40 px wide). The console has no errors.

## Questions

- **Snap, red "not buildable" warnings, or auto-wrap?** Decided by the author: snap.
- **Should cabin length depend on the wheelbase?** Default: no separate rule. The driver sits at B13a's hip position for the chosen wheelbase and mount, and the kid draws the cabin over them. A longer wheelbase simply leaves room for a longer cabin or a bigger engine.
- **Should snapped pushes cost something besides mass?** Default: no. Mass and drag from the bigger shape are the cost.
- **Should hard points show while the kid is drawing?** Default: yes. The ghosts stay visible under the live stroke, so kids can draw around them first time.
- **Implementer's choices (B13b build):**
  - *Floor sit for presets:* only drawings are sat on the floor line. Presets keep their own heights, so the sedan's belly stays 5 cm up (`info.gap`, and the wheels are drawn to match). Sitting the sedan down made the one-click Gasoline and Hybrid sedans snap 1–3 cm, which would break rule 6.
  - *Bottom line:* a hard point only pulls the belly down when its bottom (less the margin) is above the floor: the raised driver's seat. Shapes on the floor (battery slab, tanks) and the round hydrogen tank only push the top up, so the teardrop's curved underside is kept for every quick pick.
  - *Wheels:* the arch only pushes the top up (the top half of the wheel must be covered); the body must also reach over the whole arch, or it grows there.
  - *Hybrid battery:* under the back seat with a front engine; with a mid or rear engine there is no back seat, so it goes under the driver's seat.
  - *Moves under 1 cm* are not reported or glowed (smoothing noise). The note names the biggest move: the roof over the head, the bonnet (or the back) over an engine.
  - *Glow:* accent colour over a pale halo, because the default paint is the accent colour and the glow vanished on it.
  - *Quick picks that change:* only the wedge (as the brief says). With the one-click Gasoline or Hybrid the new wedge's nose snaps up 18–20 cm, and with Large wheels on Electric or Hydrogen it grows 13 cm over the front wheels.

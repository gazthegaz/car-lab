# B06. Brakes

| | |
|---|---|
| Status | done 2026-12-19, merged fac8b0a |
| Depends on | B01b (`src/spec/brakes.js`), B02a (`GROUPS`), B04 (wheels and tyres) |
| Check | npm test, Verify in the browser. Small physics change (per-brake fade start), no full review needed |

## Why

Brakes turn speed into heat, and the long downhill makes that visible. Today there are drum and disc. Kids should discover that:
- drums on a fast car cook to 600–700 °C and fade;
- big brakes only stop harder if the tyres can grip that hard;
- carbon-ceramics are lighter and shrug off heat, for $11,000;
- cooling ducts are a cheap fix, with a sliver of drag;
- big brakes need big wheels (a real constraint).

## Scope

1. `BRAKE` gains **Big vented discs** and **Carbon-ceramic**, each with mass, a minimum rim size and (ceramic) a later fade start. Drum and Disc keep today's numbers.
2. **Cooling ducts** (on/off): more cooling at speed, a little drag.
3. Brake mass counts as spinning mass (B04's `spinExtra`): discs spin with the wheel.
4. Options that don't fit the rim are greyed: "Needs 18-inch wheels or bigger".
5. **Report notes:** fade with the peak temperature (exists, keep); big brakes limited by the tyres ("your tyres can only stop at 0.95 g; try stickier tyres").

## Not in scope

- ABS. Today's brakes already stop at 95 % of tyre grip and never lock, which is what ABS does, so turning it off would need a lock-up model. Mention it in the Disc hint instead.
- Brake balance, pad compounds, brake wear.
- Downforce adding braking grip (see B05 (aero)).

## Tables (`src/tuning.js`)

```js
/* ---------- Brakes ----------
   dec   strongest stop, m/s² (also limited by tyre grip: 0.95 × mu × g)
   C     heat capacity, J per °C (bigger = heats up slower)
   k0    cooling while parked, per second;  k1 extra cooling per m/s of speed
   mass  kg compared with normal discs (spins with the wheels);  minRim  smallest rim, inches
   fadeStart  °C where this brake starts to fade (default BRAKE_HEAT.fadeStart, 300) */
export const BRAKE = {
  drum:    { n: 'Drum', dec: 6.5, C: 2200, k0: 0.010, k1: 0.0006, mass: 0, minRim: 13, cost: 600, hint: '…' },
  disc:    { n: 'Disc', dec: 9.5, C: 4200, k0: 0.014, k1: 0.0010, mass: 0, minRim: 14, cost: 1200, hint: 'Like ABS: the computer never lets the wheels lock.' },
  big:     { n: 'Big vented discs', dec: 11, C: 6500, k0: 0.016, k1: 0.0014, mass: 12, minRim: 18, cost: 2800, hint: 'Thick discs with air channels inside. Soak up lots of heat. Heavier.' },
  ceramic: { n: 'Carbon-ceramic', dec: 12, C: 4000, k0: 0.020, k1: 0.0016, mass: -14, minRim: 19, fadeStart: 650, cost: 11000, hint: 'Supercar brakes: light, and they work even glowing hot.' },
};
export const BRAKE_DUCTS = { n: 'Cooling ducts', k1Mul: 1.6, dCd: 0.004, cost: 400, hint: 'Pipes that blow cold air onto the brakes. A little extra drag.' };
```

## How it changes the spec (`src/spec/brakes.js`)

State: `st.brake` (as today), `st.ducts` (boolean, default false).

`apply`: `spec.B = { ...BRAKE[k], k1: k1 × (ducts ? 1.6 : 1) }`; `bdec = min(B.dec, mu × g × GRIP.brakeLimit)` (as today); mass item `B.mass` at wheel height; `spinExtra += B.mass`; `Cd += ducts ? 0.004 : 0`; `costParts.brakes = B.cost + (ducts ? 400 : 0)`.

`src/sim.js`: `this.fade = clamp(1 − (this.T − (c.B.fadeStart ?? BRAKE_HEAT.fadeStart)) / BRAKE_HEAT.fadeSpan, …)`. Nothing else changes; brake heat stays booked in `heat`.

## Numbers (prototype, time trial, driver 85 % / skill 80 %)

| Build | Brakes | Peak °C | Time trial s | $ total |
|---|---|---|---|---|
| Gasoline sedan | Drum | **607 (fades)** | 120.5 | 24,539 |
| | Disc | 323 | 117.4 | 25,139 |
| | Disc + ducts | 269 | 117.4 | 25,539 |
| | Big vented | 189 | 117.7 (12 kg heavier; tyres can't use it) | 26,739 |
| | Carbon-ceramic | 263 | 117.1 | 34,939 |
| Gasoline truck, Race | Drum / Disc / Big + ducts | 699 / 368 / 189 | 134.1 / 132.1 / 132.3 | |
| 340 kW sedan on semi-slicks (B01 V8 stand-in) | Drum | 711 | 100.1 | |
| | Disc / Disc + ducts | 473 / 387 | 94.9 / 94.7 | |
| | Big + ducts | 243 | 93.7 | |

Watch out: on the 340 kW semi-slick sedan, Big vented alone and Carbon-ceramic made the driver brake later and arrive at the Hairpin at 69.5 km/h instead of 65.4, and the car **rolled** (that car tips at 1.36 g before it slides at 1.40 g). This is the existing driver lag at corner entry plus a top-heavy build, and it's fair "failure is fun". Write the roll note so it names the late braking. Don't tune it away in this brief.

## Acceptance

- All tests pass, no existing test edits (Drum and Disc unchanged).
- New short tests (`test/brakes.test.js`):
  - the gasoline sedan's time trial: drum peak above 500 °C, disc below 350 °C;
  - ceramic doesn't fade at 600 °C (fade = 1), disc does;
  - ducts lower the peak temperature and raise Cd;
  - big vented on Standard tyres: same `bdec` as Disc (tyre-limited); on Semi-slicks, higher;
  - ceramic on a 17-inch rim is refused (`off` gives a reason).

## Verify

1. Brakes page: Drum and Disc as before. Big vented and Carbon-ceramic are greyed on Medium wheels with "Needs 18-inch wheels or bigger".
2. Large wheels, Carbon-ceramic: the car is 14 kg lighter. Run the gasoline time trial: peak about 260 °C, no fade note.
3. Drum plus ducts: the peak drops by about 50 °C.
4. The console has no errors.

## Try this

- Drum brakes on the gasoline car: watch the temperature on the way down the hill.
- Big brakes on normal tyres: no faster, 12 kg heavier. Now add Sport tyres.
- Ducts cost $400 and save 54 °C. Ceramics cost $9,800 more than discs and save 60 °C. Which is the better deal?

## Where it goes

- `src/tuning.js`: `BRAKE`, `BRAKE_DUCTS`.
- `src/spec/brakes.js`: `apply`.
- `src/sim.js`: `fadeStart` per brake.
- `src/report.js`: the tyre-limited note.
- `src/pages.js`:

```js
{ page: 'brakes', n: 'Brakes', key: 'brake', table: BRAKE, off: (e, st) => rimOf(st) < e.minRim ? 'Needs ' + e.minRim + '-inch wheels or bigger' : null },
{ page: 'brakes', n: 'Cooling', key: 'ducts', toggle: BRAKE_DUCTS },
```
If B02a has no `toggle`, use a one-entry `multi` table `{ ducts: BRAKE_DUCTS }` with key `brakeX`.

## Questions

- **What if the kid shrinks the wheels after picking ceramics?** Default: snap the brakes to Disc and flash a one-line note.
- **ABS as an option?** Default: no (see Not in scope).
- **Implementer's choices (B06 (brakes)):**
  - No `toggle` in B02a (the parts pages), so ducts are a one-entry `multi` table, key `brakeX` (`[]` or `['ducts']`), default `[]` in `src/state.js`.
  - Brakes are cards, not `seg`, so "Needs 18-inch wheels or bigger" shows on the greyed button (with `seg` it only shows as a tooltip).
  - Shrinking the wheels after big brakes: the spec drives the car on Disc (and the report says so). `fitBrakes(st)` in `src/groups/brakes.js` snaps `st.brake` to Disc and returns the one-line note, but nothing calls it yet: that needs a hook in the wheels pick or `src/bin.js`, outside this brief's files.
  - The fade note waits for the brake's own fade start (ceramic: 350 °C later than the others); Drum and Disc read as before.
  - Drum hint written: "Old-style brakes hidden inside a drum. Cheap, but they trap the heat."

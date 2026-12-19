# B21: all-wheel drive for every power type

| | |
|---|---|
| Status | in review (brief/B21-all-wheel-drive) |
| Depends | B13a (chassis: `MOUNT`, `chassisTotals`, `c.launch`), B18 (the Chassis page), B01 (engines) |
| Owns | a new drive group on the Chassis page (`src/groups/chassis.js` or wherever B18 put the chassis groups), a `DRIVE` table at the end of `src/tuning.js`, `src/spec/chassis.js` (drive split), `test/drive.test.js` (new) |

## Why

The author: "also need four wheel drive options don't we?" Today only the electric "Twin motors (AWD)" drives all four wheels (`MOTOR.dual.drive: 0.95`, `M.drive === 'all'` in `chassisTotals`). Engine cars, hybrids and hydrogen cars can only be front- or rear-wheel drive. Real cars from a Subaru to an Audi quattro, a Lamborghini or a Porsche 911 Turbo send power to all four wheels, and the trade-off is a good lesson: better launch and grip, paid for with weight, cost and a little energy lost in the extra shafts and gears.

## Scope

1. **A drive choice on the Chassis page:** Front-wheel drive, Rear-wheel drive, All-wheel drive. It defaults to the drive the engine position already implies (`MOUNT[k].drive`), so **every quick pick and preset keeps its numbers** (rule 6) until a kid changes it. Store it as `st.chassis.drive` (null = the position's own).
2. **Which combinations exist:**
   - Engine and hybrid cars: AWD with any engine position (front-engine AWD like a Subaru, mid-engine AWD like a Lamborghini, rear-engine AWD like a 911 Turbo). FWD is only offered with a front engine (grey the others out with the reason, as B13a does for Short).
   - Electric: keep the twin-motor pick as the AWD option (it already adds the second motor). On the drive group, AWD for an EV means "pick Twin motors": either switch the motor for the kid or grey it out with "Pick Twin motors on the Power page". Pick the clearer one and say why.
   - Hydrogen: AWD adds a second small front motor (mass and cost from the `DRIVE` table).
3. **Physics, all booked:**
   - **Launch:** AWD uses `M.drive === 'all'`: launch grip = a `DRIVE.awd.launch` share (about 0.9 of all four tyres) through the same `c.launch` path B13a already has.
   - **Grip in bends:** a small bonus for pulling out of corners (AWD splits the push so the tyres have more left for turning). Keep it small, for example +2 % `aLat`, and put it in `DRIVE`.
   - **Mass:** about +60–75 kg for a transfer case, prop shaft and front diff, low down at axle height (a mass item, so `hcg` and the weight split move).
   - **Drivetrain loss:** about 2–4 % more lost in the extra gears, applied as an efficiency multiplier on the engine or motor, so it shows up in the energy books under drivetrain loss (rule 5). The books must still balance.
   - **Spinning mass:** the extra shafts spin, so add to `spinExtra`.
   - **Cost:** about $2,000–3,500 (check against real AWD option prices; B20 (market prices) is calibrating prices at the same time, so leave a comment pointing there).
   - **Regen:** a hybrid or hydrogen car with AWD can regen through both axles: use `c.drive` like the twin-motor EV does.
4. **Report notes** in `NOTE_RULES`: one when AWD set a faster 0–100 than 2WD would ("All-wheel drive: all four tyres push, so 0–100 in 4.1 s instead of 4.8 s"), and one when it cost energy on the cruise ("The all-wheel-drive gears used 23 Wh more on the cruise").
5. **Hard points (B13b):** AWD adds a prop shaft and front diff. If it's simple, add a small hard point for the front diff on front-engine cars so the drawing makes room; otherwise say why not.

## Not in scope

- Torque vectoring, locking diffs, a live front/rear torque split slider (maybe later).
- 4×4 low range, off-road.
- Changing which motor an EV has beyond the twin-motor link above.

## Acceptance (one car, one drive each)

- Every quick pick and engine preset has identical spec numbers and drives with `st.chassis.drive` null.
- A 6.5 L V8, front engine: AWD gives a faster 0–100 than rear drive, and higher mass and cost.
- The same car on the 90 km/h cruise: AWD uses more Wh than rear drive.
- The energy books balance for an AWD hybrid on the time trial.
- FWD is greyed out for a mid engine, with the reason shown.

## Verify

1. Chassis page: the drive group shows the position's own drive pressed for the default car.
2. Power: Big V8. Chassis: All-wheel drive. The summary flashes the 0–100 drop, the weight and the price; the time trial shows the AWD note.
3. Cruise test: the energy bar's drivetrain slice grows, and the note names the Wh.
4. Phone at 375 px (B18's rules), light and dark, console clean.

## Questions (the implementer takes the defaults)

- Should AWD default on for any preset? Default: no, presets keep their B13a positions and drives. Mention which real cars would be AWD (the F1 cars aren't).
- "4WD" or "AWD"? Default: label it "All-wheel drive (4WD)" once in the hint, then "AWD".

### Implementer's choices

- **AWD defaults on for no preset** (the default). Real cars that would be AWD: a twin-turbo six like a BMW M3 Competition xDrive, many diesels in Europe (Audi quattro TDI); the F1 cars are rear drive, and the Big V8 is a muscle car (rear drive).
- **"AWD" or "4WD":** "All-wheel drive (4WD)" once in the hint and the group note, then "AWD"/"all-wheel drive".
- **Electric:** greyed out with "Pick Twin motors on the Power page" rather than switching the motor. Switching would silently change a Power page pick (+160 kW, +$8,000) from the Chassis page; greyed with the reason is clearer and keeps each page owning its picks. With Twin motors, Front and Rear are greyed ("Twin motors drive all four wheels").
- **Front / Rear buttons move the position:** on a front engine, Front-wheel drive switches to "Front engine, front-wheel drive" (the engine turns sideways) and Rear switches back; on an electric or hydrogen car they pick the front or back motor. Mid and rear engines can't drive the front, so Front is greyed with "Front-wheel drive needs the engine in front". `st.chassis.drive` is only ever `'all'` or null.
- **Launch:** AWD uses the better of `DRIVE.awd.share` (0.9) and the position's own launch, so a mid-engine car is never worse off (it already reaches the 0.95 cap).
- **Grip bonus (+2 %) only for B21's AWD,** not the existing Twin motors EV, so the EV quick picks keep their numbers. Proposal: give Twin motors the same +2 % later, as a deliberate change.
- **Hydrogen:** the second motor adds no power (the fuel cell is the limit); it sits on the other axle, 45 kg, $3,000, 2 % more loss.
- **Prices:** $2,300 (BMW xDrive and Mercedes 4MATIC are about $2,000–2,500 extra in the US; Toyota's AWD Camry about $1,500). A comment points at B20 (market prices).
- **Hard point for the front diff: not added.** The front diff sits between the front wheels at axle height, inside the space the front wheel arches already keep clear, so it would never move the drawing; it would only add a file to B19's (edit the body) area.
- **After the physics review:**
  - The front positions are now "Front engine, sideways" and "Front engine, lengthways", with no drive words. The drive group says which wheels push, with a line under it every time ("Only the back wheels push." or how AWD does it). This way the position labels never contradict the drive group and never change by themselves.
  - With AWD, "Front engine, lengthways" still pays its own 15 kg and $1,500. Real AWD cars built that way (Audi quattro, BMW xDrive) keep the shaft to the back wheels and add one to the front (comment in `DRIVE`).
  - A sideways front engine's AWD kit sits toward the back axle (`xShareSideways` 0.4), where its extra gearbox is.
  - Switching to electric clears `st.chassis.drive`. An electric build never saves or loads it (`dropEvDrive`).
  - A note explains why AWD can make 0–100 slower (a power-limited car, e.g. hydrogen 7.2 to 7.5 s).
  - Wording: no "diff" or "dearer".
- **Cruise note** counts only what the extra gears wasted (`out.awdWh`, booked inside the drivetrain loss); the heavier car's extra rolling and climbing shows in the other slices.

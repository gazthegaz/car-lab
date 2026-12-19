# B05. Aero: wings, splitter, diffuser, active wing and DRS

| | |
|---|---|
| Status | done 2026-12-19, merged f63c633 |
| Depends on | B01b (the code split: `src/spec/aero.js`, note rules in `src/report.js`), B02a (`GROUPS`) |
| Check | npm test, Verify in the browser, **full review** (downforce changes rolling, grip, tipping and the driver's corner speed) |

## Why

Kids love wings. The honest lesson is that **downforce only pays in fast bends, and drag costs on every straight**. This course has one really fast bend (the Downhill kink, 220 m) and a few medium ones, so a big wing gains under a second and costs about 6 % more energy. A flat underbody does the reverse: less drag and a little downforce, for money. An active wing with DRS gets the downforce in bends and drops the drag on straights, for a lot of money.

## Scope

1. **Rear wing** (one choice): none, lip spoiler, ducktail, rear wing, big race wing, active wing with DRS.
2. **Add-ons** (any mix): front splitter, underbody tray, diffuser, wheel covers.
3. **Downforce** `Fdf = ½ ρ ClA v²` (N) presses the tyres down:
   - more cornering grip and a higher tip limit, both × (1 + Fdf / weight);
   - more rolling resistance, `Crr × (weight + Fdf)`.
4. **The driver knows about downforce**: corner speed uses the closed form below.
5. **Active wing / DRS:** the flap opens (less drag, 15 % of the downforce) on straights when not braking, and closes in bends and under braking.
6. The Aero page appears (B02a shows a page once it has a group). The spec shows "Downforce at 150 km/h: 1,040 N (like 106 kg)".
7. **Report notes:** downforce at the fastest bend in kg; the wing cost X Wh of drag; DRS was open for X s.

## Not in scope

- Downforce helping braking or traction (corners only; keeps the driver's stopping plan simple).
- Front/rear aero balance.
- A faster track to make wings pay more. If the author wants wings to win, that's a course change.

## Tables (`src/tuning.js`)

```js
/* ---------- Aero parts ----------
   dCd: change to drag. ClA: downforce area, m². Downforce N = ½ × air density × ClA × speed².
   At 150 km/h, ClA 1.0 pushes down with about 1,040 N, like 106 kg sitting on the car, but weighing nothing. */
export const WING = {
  none:     { n: 'None',            dCd: 0,      ClA: 0,    mass: 0,  cost: 0,    hint: 'Clean and simple.' },
  lip:      { n: 'Lip spoiler',     dCd: -0.008, ClA: 0.06, mass: 2,  cost: 300,  hint: 'A little lip that tidies the air leaving the boot. Less drag!' },
  ducktail: { n: 'Ducktail',        dCd: -0.004, ClA: 0.15, mass: 4,  cost: 700,  hint: 'A flick-up tail, like old Porsches. A bit of grip for free.' },
  wing:     { n: 'Rear wing',       dCd: 0.03,   ClA: 0.45, mass: 7,  cost: 1500, hint: 'An upside-down aeroplane wing: pushes the back down.' },
  bigwing:  { n: 'Big race wing',   dCd: 0.07,   ClA: 1.0,  mass: 12, cost: 4000, hint: 'Huge downforce in fast bends. Drag everywhere else.' },
  active:   { n: 'Active wing + DRS', dCd: 0.07, ClA: 1.0,  mass: 14, cost: 7000, hint: 'Flattens itself on the straights, like F1 DRS, and stands up for bends and braking.',
              open: { dCd: -0.06, keep: 0.15 } },   // flap open: drag change, share of downforce kept
};
export const AERO_ADDONS = {
  splitter: { n: 'Front splitter', dCd: 0.006,  ClA: 0.2,  mass: 4, cost: 600,  hint: 'A shelf under the nose: air above pushes it down.' },
  tray:     { n: 'Underbody tray', dCd: -0.015, ClA: 0.05, mass: 6, cost: 900,  hint: 'A flat floor: air slides underneath instead of tumbling.' },
  diffuser: { n: 'Diffuser',       dCd: -0.006, ClA: 0.3,  mass: 5, cost: 1600, hint: 'Fins at the back that suck the car down. Works best with a flat floor.' },
  covers:   { n: 'Wheel covers',   dCd: -0.008, ClA: 0,    mass: 2, cost: 300,  hint: 'Flat wheel faces stir up less air.' },
};
```

## How it changes the spec (`src/spec/aero.js`)

State: `st.wing` (key, default `none`), `st.aero` (array, default `[]`).

`apply`: `Cd += Σ dCd`, `ClA = Σ ClA`, mass item `Σ mass` at height `clearance + 0.8 × H` (boot height), `costParts.aero = Σ cost`, `spec.act = WING[wing].open || null`.

`src/sim.js`:
```js
// Sim.step, before the forces
const open = c.act && ci < 0 && this.mode !== 'brake';           // flap opens on straights
const Cd = c.Cd + (open ? c.act.dCd : 0);                          // (B03 adds its air-suspension term here)
const Fdf = 0.5 * RHO * c.ClA * (open ? c.act.keep : 1) * v * v, share = Fdf / (c.m * G);
const aLatV = c.aLat * (1 + share), aTipV = c.aTip * (1 + share);
Froll = c.Crr * (c.m * G * cs_ + Fdf);   use = alat / aLatV;   slide scrub uses aLatV;   tipUse = min(alat, aLatV) / aTipV
// cornerSpeed: v² = q·a·(1 + D v²) solved for v², where q = boldness × misjudge × radius, a = min(aLat, aTip), D = ½ρClA / (m g)
const q = drv.boldness * Math.min(c.aLat, c.aTip) * (1 + DRIVER.misjudge * (1 - drv.skill)) * radius;
return Math.sqrt(q / Math.max(1 - q * 0.5 * RHO * (c.ClA || 0) / (c.m * G), 0.2));
```
With ClA = 0 every line gives today's numbers. The wet-patch tests still work: they scale `c.aLat`, and `aLatV` is worked out from it each step.

**Energy books:** the extra rolling force is booked in `roll`, drag in `drag`. Downforce itself does no work (it pushes down, the car moves along). Prototype: balance errors under 1e-5 for the active-wing build.

## Numbers (prototype, time trial, driver 85 % / skill 80 %)

Default EV sedan:

| Aero | Cd | ClA | $ total | Time trial s | Cruise 90: Wh | Downhill kink km/h |
|---|---|---|---|---|---|---|
| none | 0.465 | 0 | 30,859 | 115.2 | 947 | 146 |
| Lip | 0.457 | 0.06 | 31,159 | 115.1 | 943 | 146 |
| Rear wing | 0.495 | 0.45 | 32,359 | 115.0 | 972 | 148 |
| Big race wing | 0.535 | 1.0 | 34,859 | 114.8 | **1003 (+6 %)** | 151 |
| Splitter + tray + diffuser | 0.450 | 0.55 | 33,959 | 115.0 | 945 | 148 |
| Tray + wheel covers | 0.442 | 0.05 | 32,059 | 115.2 | **936** | 146 |

A carbon sedan with a 340 kW engine (stand-in for B01's big V8), semi-slicks and Race suspension:

| Aero | Time trial s | Trial Wh | Cruise 90: Wh | Downhill kink km/h | Peak downforce N |
|---|---|---|---|---|---|
| none | 90.2 | 12,269 | 3,539 | 187 | 0 |
| Big race wing | 89.4 | 12,797 | 3,785 | 202 | 2,405 |
| Big wing + splitter + tray + diffuser | 89.4 | 12,868 | 3,791 | 209 | 3,804 |
| Active wing + the same add-ons | 89.4 | 12,632 | 3,636 | 209 | 3,835 |

## Acceptance

- All tests pass with no existing test edits (no aero = today's numbers).
- New short tests (`test/aero.test.js`):
  - `cornerSpeed` with ClA 1 is higher than with 0 on a 220 m bend, and equal on a ClA 0 car;
  - big wing: more Cd, more Wh at 90 km/h, faster through the Downhill kink;
  - tray + covers: lower Cd and fewer Wh than none;
  - the active wing's drag on a straight is lower than in a bend (one step each);
  - energy books balance for the big-wing and active-wing builds.

## Verify

1. The Aero page appears. Nothing picked: the car runs exactly as before.
2. Big race wing: Cd goes up and the summary flashes orange. Time trial: the note gives the downforce in kg at the Downhill kink and the extra Wh.
3. Active wing: the drive view shows "DRS open" on straights. The note says how long it was open.
4. The console has no errors.

## Try this

- Put a big wing on the family car. Faster? How much more energy?
- Tray + wheel covers: cheapest energy saving on the page.
- On a fast car the big wing takes the Downhill kink at 202 km/h instead of 187. Where else does it help?
- Active wing: same lap time as the fixed wing, 4 % less energy, $3,000 more.

## Where it goes

- `src/tuning.js`: `WING`, `AERO_ADDONS`.
- `src/spec/aero.js` (the empty piece from B01b): `apply`.
- `src/sim.js`: downforce in `step` and `cornerSpeed`; `out.dfMax`, `out.drsT`.
- `src/drive.js`: "DRS open" label and the wing in the side view (a small rectangle over the tail is enough).
- `src/report.js`: three note rules.
- `src/pages.js`:

```js
{ page: 'aero', n: 'Rear wing', key: 'wing', table: WING, delta: ['m', 'cost', 'Cd'] },
{ page: 'aero', n: 'Add-ons', key: 'aero', table: AERO_ADDONS, multi: true, delta: ['m', 'cost', 'Cd'] },
```

## Questions

- **Should downforce help braking too?** Default: no. It would make the driver's stopping plan depend on speed.
- **Should DRS only work in the time trial, like F1's rule?** Default: no, it opens on every straight in both modes.
- **Are wings a quick pick or Customise?** Default: both groups are quick (one click each); there are no sub-parts.
- *Implementer (B05):* DRS also stays shut during regenerative braking, not only friction braking: for an EV almost all braking is regen, and the brief says "closes under braking".
- *Implementer (B05):* the old `AERO` table (body drag formula) already existed, so the new placement and note numbers are `AERO_FIT` (boot height share, 150 km/h for the spec line, 10 kg note threshold, the corner-speed safety floor 0.2).
- *Implementer (B05):* the spec line "Downforce at 150 km/h…" is `downforceLine(c)` in `src/groups/aero.js`, given to both groups as `out`. B02a's renderer only shows `out` for sliders, so showing it on the Aero page needs B02a (or a follow-up) to render `out` for table groups too.
- *Implementer (B05):* `costParts.aero` only appears when something costs money, so old cars keep identical price rows. `PRICE_ROWS` in `src/bin.js` needs `['aero', 'Aero parts']` (not added: `src/bin.js` is off limits in this wave).

# Car Lab: richer parts design (proposal)

Status: design pass only. No repo files were changed. Everything below was **prototyped in a scratch copy**
(`docs/proposals/engine-proto/ (build.js, parts_tables.js, sim.diff; the prototype was based on commit 63edb55, before the new course and materials)`: `src/build.js` is new, `src/sim.js` and `src/tuning.js` are patched)
and the **existing suite passes (53/53)** there with three small test edits (see section 6).
The four existing power systems, three suspensions, three tyres, two brakes come out **numerically identical**
to today (mass, hcg, aLat, aTip, Pmax, Cd, Crr, bdec: exact; Fmax/eff within 0.007 %; run times and stopping
distances identical to 3 decimals).

## 0. The big idea

1. **Parts are built from sub-parts.** Every category gets a small catalogue of *sub-part* tables
   (engine size, cylinders, aspiration, gearbox, hybrid kit; motor, battery chemistry; stack, tank;
   springs, dampers, anti-roll bars; frame and panel materials; tyre compound and width; wheel material;
   brakes; aero add-ons).
2. **Today's options become "quick picks"** that are just bundles of sub-parts. `SYS.gas` is
   *2.0 L petrol, 4 cylinders, no turbo, 5-speed manual*. `SUSP.sport` is *medium springs, sport dampers, thin bar*.
   Kids who never open "Customise" see exactly today's app, plus a price tag and a 0-100 time.
3. **A single composer (`src/build.js`) turns picks into the same spec fields `buildSpec` already returns**
   (m, Cd, A, Crr, mu, Pmax, Fmax, eff, regen, acc, bdec, B, Su.k, hcg, aLat, aTip) plus a few new ones:
   `Plow, Flow, boostV` (turbo lag), `drive` (share of grip the driven wheels can use; AWD), `ClA` (downforce),
   `Su.kRoll` (lean, separate from grip), `B.fadeStart`, `shifts, shiftTime`, `t100`, `cost`, `costParts`, `price`.
4. **Cost is a first-class output**: every part has a `cost` in US dollars; the spec sheet shows the build total
   and a breakdown; the results show "this drive cost 12 ¢" using `ENERGY_PRICE`.

## 1. Option tables (ready to paste into `src/tuning.js`)

### 1a. Changes to existing tables

```js
/* MASS: split bodyBase (300) into interior + frame so materials can scale the frame */
export const MASS = {
  interior: 110,       // kg, seats, glass, dashboard (the same whatever the material)
  frame: 190,          // kg, the chassis frame in steel (MATERIAL.mul scales it)
  bodyPerArea: 160,    // kg per m² of side-view area (body panels; MATERIAL.mul scales it)
  wheelBase: 9, wheelPerRadius: 45, wheelRefRadius: 0.28, driver: 75,   // unchanged
};

/* SYS becomes quick picks: same keys, names, hints, colours; numbers now come from parts */
export const SYS = {
  gas: { name: 'Gasoline engine', hint: '…', col: '#c8440f', power: { type: 'ice', fuel: 'gasoline', disp: 'l20', cyl: 'c4', asp: 'na', gearbox: 'manual5' } },
  ev:  { name: 'Battery electric', hint: '…', col: '#0b7a9c', power: { type: 'ev', motor: 'std', battery: 'nmc' } },
  hyb: { name: 'Hybrid', hint: '…', col: '#8a6d00', power: { type: 'hybrid', fuel: 'gasoline', disp: 'l16', cyl: 'c4', asp: 'na', gearbox: 'ecvt', kit: 'full' } },
  h2:  { name: 'Hydrogen fuel cell', hint: '…', col: '#6a4fb3', power: { type: 'h2', stack: 'm', tank: 'b700' } },
};

/* SUSP becomes quick picks over the three suspension part tables */
export const SUSP = {
  soft:  { n: 'Comfort', springs: 'soft',   dampers: 'basic', bars: 'none'  },
  sport: { n: 'Sport',   springs: 'medium', dampers: 'sport', bars: 'thin'  },
  race:  { n: 'Race',    springs: 'stiff',  dampers: 'race',  bars: 'thick' },
};

/* WHEEL gains cost; new WHEEL_MAT scales wheel mass and cost */
export const WHEEL = { s: { n: 'Small', r: 0.28, cost: 600 }, m: { n: 'Medium', r: 0.33, cost: 900 }, l: { n: 'Large', r: 0.40, cost: 1400 } };
export const WHEEL_MAT = {
  steel:  { n: 'Steel',  massMul: 1.25, costMul: 0.5, hint: 'Cheap and tough, heavy.' },
  alloy:  { n: 'Alloy',  massMul: 1.0,  costMul: 1.0, hint: '' },
  forged: { n: 'Forged', massMul: 0.8,  costMul: 2.5, hint: 'Squeezed under huge pressure: lighter and stronger.' },
  carbon: { n: 'Carbon', massMul: 0.55, costMul: 8,   hint: 'Feather-light, eye-watering price.' },
};

/* TIRE is now the compound (cost = set of four at Normal width); width is TIRE_WIDTH below */
export const TIRE = {
  hard:  { n: 'Eco (hard)',     crr: 0.008, mu: 0.75, cost: 500 },
  std:   { n: 'Standard',       crr: 0.011, mu: 1.0,  cost: 600 },
  grip:  { n: 'Sport (grippy)', crr: 0.016, mu: 1.3,  cost: 900 },
  slick: { n: 'Semi-slick',     crr: 0.02,  mu: 1.4,  cost: 1600 },
};

/* BRAKE gains mass (kg vs a normal disc set), cost, optional fadeStart (°C, overrides BRAKE_HEAT.fadeStart) */
export const BRAKE = {
  drum:    { n: 'Drum',             dec: 6.5,  C: 2200, k0: 0.010, k1: 0.0006, mass: 0,   cost: 600 },
  disc:    { n: 'Disc',             dec: 9.5,  C: 4200, k0: 0.014, k1: 0.0010, mass: 0,   cost: 1200 },
  big:     { n: 'Big vented discs', dec: 10.5, C: 6500, k0: 0.016, k1: 0.0014, mass: 10,  cost: 2500 },
  ceramic: { n: 'Carbon-ceramic',   dec: 11,   C: 3500, k0: 0.020, k1: 0.0016, mass: -12, cost: 9000, fadeStart: 650 },
};
```

### 1b. New tables

```js
/* =====================================================================
   PARTS CATALOGUE (richer build options)
   Every part has: n (name), hint (one line a kid can read), cost ($, US dollars).
   Masses are kg, powers kW, forces N. Multipliers (…Mul) are "times the normal one".
   ===================================================================== */

/* ---------- What a car costs before you pick anything ----------
   Seats, glass, lights, wiring, paint, putting it together. */
export const COST = {
  base: 8000,          // $, every car pays this
  fuelTank: 300,       // $, a plain petrol or diesel tank (any size)
};

/* ---------- Energy prices, for "this drive cost …" ----------
   $ per kWh of stored energy taken out of the tank or battery. */
export const ENERGY_PRICE = {
  gasoline: 0.12,  // about $1.10 a litre, 9 kWh in a litre
  diesel: 0.11,    // about $1.10 a litre, 10 kWh in a litre
  grid: 0.15,      // charging at home
  hydrogen: 0.40,  // about $13 a kg, 33 kWh in a kg
};

/* ---------- Fuel-burning engines ----------
   Power  = litres × kWPerL × fuel.powerMul × cylinders.powerMul × aspiration.powerMul
   Push   = F2L × (litres / refL) ^ forceExp × fuel.forceMul × aspiration.forceMul × gearbox.forceMul
   Mass   = base + perL × litres + perCyl × cylinders (+ aspiration, gearbox)
   Eff    = fuel.eff × (refL / litres) ^ sizePenalty × cylinders.effMul × aspiration.effMul × gearbox.effMul
   A big engine cruising gently is like a weightlifter carrying a lunchbox: it wastes effort. */
export const ENGINE = {
  kWPerL: 55,        // kW per litre, a normal non-turbo petrol engine
  F2L: 4200,         // N of push at the wheels in first gear from a 2.0 litre engine
  forceExp: 0.7,     // push grows a bit slower than size (small engines get shorter gears)
  base: 40,          // kg, block, pumps and starter that every engine has
  perL: 45,          // kg per litre of engine
  perCyl: 5,         // kg per cylinder (pistons, valves)
  refL: 2.0,         // litres, the size that gets fuel.eff exactly
  sizePenalty: 0.12, // how much bigger engines lose at part load (0 = never)
  costBase: 1500, costPerL: 1500, costPerCyl: 400, // $
  minLPerCyl: 0.25, maxLPerCyl: 0.75, // litres per cylinder that make a sensible engine
  acc: 1.0,          // kW, pumps, fan, alternator
  cap: 140,          // kWh of fuel at 100 % on the slider (about 15 litres)
  mk: 0.2,           // kg per kWh: fuel and tank are light
  storeH: 0.45,      // m, tank height
};
export const DISPLACEMENT = { // litres
  l10: { n: '1.0 L', L: 1.0 }, l16: { n: '1.6 L', L: 1.6 }, l20: { n: '2.0 L', L: 2.0 },
  l30: { n: '3.0 L', L: 3.0 }, l50: { n: '5.0 L', L: 5.0 },
};
export const CYLINDERS = {
  c3: { n: '3', count: 3, powerMul: 0.95, effMul: 1.02, ride: -0.3, hint: 'Light and thrifty, but buzzy.' },
  c4: { n: '4', count: 4, powerMul: 1.0, effMul: 1.0, ride: 0, hint: 'The everyday choice.' },
  c6: { n: '6', count: 6, powerMul: 1.04, effMul: 0.97, ride: 0.1, hint: 'Smooth, revs higher, a bit more friction.' },
  c8: { n: '8', count: 8, powerMul: 1.06, effMul: 0.94, ride: 0.1, hint: 'Big rumble, lots of friction inside.' },
};
export const FUEL = {
  gasoline: { n: 'Petrol', powerMul: 1.0, forceMul: 1.0, massMul: 1.0, eff: 0.26, cost: 0, cap: 140, price: 'gasoline', hint: 'Revs high and makes power.' },
  diesel: { n: 'Diesel', powerMul: 0.75, forceMul: 1.25, massMul: 1.2, eff: 0.32, cost: 2500, cap: 155, price: 'diesel', hint: 'Lots of low-down push and thrifty, but heavy and slow to rev.' },
};
/* Aspiration: how air gets into the engine.
   A turbo is spun by the exhaust, so it needs speed before it wakes up:
   below boostV it gives only the normal engine's power and push, rising to full boost at boostV. */
export const ASPIRATION = {
  na: { n: 'Normal', powerMul: 1.0, forceMul: 1.0, effMul: 1.0, boostV: 0, mass: 0, cost: 0, hint: 'Breathes on its own. Simple and instant.' },
  turboS: { n: 'Small turbo', powerMul: 1.3, forceMul: 1.15, effMul: 1.05, boostV: 8, mass: 10, cost: 1200, hint: 'Exhaust spins a fan that blows in more air. Wakes up quickly.' },
  turboL: { n: 'Big turbo', powerMul: 1.7, forceMul: 1.35, effMul: 1.03, boostV: 20, mass: 14, cost: 2000, hint: 'Huge power, but nothing happens until about 70 km/h (turbo lag).' },
  super: { n: 'Supercharger', powerMul: 1.35, forceMul: 1.3, effMul: 0.93, boostV: 0, mass: 18, cost: 2500, hint: 'Belt-driven blower: instant boost, but it steals some of the engine\u2019s own work.' },
};
/* Gearbox. shifts = gear changes on the way to 100 km/h, shiftTime = s lost per change. */
export const GEARBOX = {
  manual5: { n: '5-speed manual', mass: 20, forceMul: 1.0, effMul: 1.0, shifts: 2, shiftTime: 0.35, cost: 1200, hint: 'Light, cheap, efficient. Changing gear by hand is slow.' },
  auto8: { n: '8-speed automatic', mass: 45, forceMul: 1.1, effMul: 0.97, shifts: 3, shiftTime: 0.2, cost: 3000, hint: 'Short first gear for a strong start. Heavy, and its oil pump costs a little energy.' },
  dct7: { n: '7-speed twin-clutch', mass: 35, forceMul: 1.05, effMul: 0.99, shifts: 3, shiftTime: 0.03, cost: 4500, hint: 'Shifts in a blink. Expensive.' },
  ecvt: { n: 'e-CVT (hybrids)', mass: 15, forceMul: 1.0, effMul: 1.0, shifts: 0, shiftTime: 0, cost: 2000, hint: 'No gears at all: the motor and engine share the work.', hybridOnly: true },
};
/* Hybrid kit: bolted onto an engine. Adds a motor and a small battery. */
export const HYBRID = {
  mild: { n: 'Mild hybrid (48 V)', P: 10, F: 800, mass: 25, effMul: 1.08, regen: 0.2, acc: 0.8, cap: 140, storeH: 0.45, cost: 1500, hint: 'A starter-motor on steroids. Small help, small price.' },
  full: { n: 'Full hybrid', P: 12, F: 1907, mass: 83, effMul: 1.2731, regen: 0.5, acc: 0.5, cap: 100, storeH: 0.4, cost: 4500, hint: 'Drives on electricity in town and catches braking energy.' },
  plugin: { n: 'Plug-in hybrid', P: 40, F: 3000, mass: 200, effMul: 1.55, regen: 0.6, acc: 0.5, cap: 100, storeH: 0.38, cost: 9000, hint: 'A 12 kWh battery you charge at home, so short trips are mostly electric. Heavy and pricey.' },
};

/* ---------- Electric ----------
   eff = motor.eff × battery.effMul. Power is limited by how fast the battery can give it:
   Pmax = min(motor.P, kWh × battery.cRate). */
export const MOTOR = {
  compact: { n: 'Compact motor', P: 70, F: 3500, mass: 55, eff: 0.91, regen: 0.6, drive: 0.6, cost: 1800, hint: 'Small and efficient. Fine for town.' },
  std: { n: 'Standard motor', P: 140, F: 6500, mass: 90, eff: 0.9, regen: 0.65, drive: 0.6, cost: 3000, hint: 'Strong push from a standstill.' },
  perf: { n: 'Performance motor', P: 220, F: 8500, mass: 115, eff: 0.88, regen: 0.65, drive: 0.6, cost: 5200, hint: 'Huge power, and it catches more braking energy, but it wastes a little when cruising.' },
  dual: { n: 'Twin motors (all-wheel drive)', P: 300, F: 11000, mass: 160, eff: 0.87, regen: 0.7, drive: 0.95, cost: 8500, hint: 'One motor per axle: all four tyres push, so it launches hardest.' },
};
/* Battery chemistry. mk = kg per kWh for the whole pack, cRate = kW it can give per kWh stored. */
export const BATTERY = {
  lead: { n: 'Lead-acid', mk: 28, effMul: 0.85, cRate: 1.5, regenMul: 0.6, storeH: 0.3, costPerKWh: 150, hint: 'Like a car starter battery. Very heavy: why early electric cars were slow.' },
  sodium: { n: 'Sodium-ion', mk: 8, effMul: 0.98, cRate: 3, regenMul: 1, storeH: 0.3, costPerKWh: 75, hint: 'Made from salt instead of lithium. Cheap, but heavier.' },
  lfp: { n: 'Lithium iron phosphate', mk: 7, effMul: 1.0, cRate: 3, regenMul: 1, storeH: 0.3, costPerKWh: 95, hint: 'Tough, safe and long-lasting. A bit heavy.' },
  nmc: { n: 'Lithium NMC', mk: 5.5, effMul: 1.0, cRate: 4, regenMul: 1, storeH: 0.3, costPerKWh: 130, hint: 'Packs lots of energy per kilogram.' },
  solid: { n: 'Solid-state (prototype)', mk: 3.6, effMul: 1.01, cRate: 5, regenMul: 1, storeH: 0.3, costPerKWh: 350, hint: 'Light and powerful. Still being invented, so very expensive.' },
};
export const EV = { cap: 80, acc: 0.3 }; // kWh at 100 % on the slider; kW accessories

/* ---------- Hydrogen ---------- */
export const FC_STACK = {
  s: { n: '80 kW stack', P: 80, mass: 55, eff: 0.57, cost: 12000, hint: 'Small stack, works hard, still efficient.' },
  m: { n: '120 kW stack', P: 120, mass: 75, eff: 0.55, cost: 18000, hint: '' },
  l: { n: '160 kW stack', P: 160, mass: 100, eff: 0.53, cost: 24000, hint: 'More power, a bit less efficient when cruising.' },
};
export const H2_TANK = {
  b350: { n: '350 bar tanks', mk: 0.9, storeH: 0.55, costPerKWh: 18, hint: 'Cheaper, but bulky and heavier.' },
  b700: { n: '700 bar tanks', mk: 0.6, storeH: 0.5, costPerKWh: 30, hint: 'Squeezed harder: lighter, smaller, pricier.' },
};
export const FC = { F: 5500, mass: 65, regen: 0.45, acc: 0.6, cap: 120, motorCost: 3000 }; // motor + buffer battery

/* ---------- Suspension parts ----------
   k  = base − springs.dk − dampers.dk − bars.dk        (weight transfer: lower grips better)
   kRoll = base − the same with dRoll                   (body lean: lower tips later)
   ride = 3 − springs.ride − dampers.ride − bars.ride (+ cylinders.ride), shown as 1–3 stars
   drop: springs that lower the car, m (everything except wheels sits this much lower) */
export const SUSP_BASE = { k: 0.55, kRoll: 0.55 };
export const SPRINGS = {
  soft: { n: 'Soft', dk: 0, dRoll: 0, ride: 0, mass: 0, drop: 0, cost: 400, hint: 'Floats over bumps, leans in bends.' },
  medium: { n: 'Medium', dk: 0.08, dRoll: 0.08, ride: 0.4, mass: 2, drop: 0, cost: 500, hint: '' },
  stiff: { n: 'Stiff', dk: 0.16, dRoll: 0.16, ride: 0.8, mass: 4, drop: 0, cost: 600, hint: 'Flat in bends, you feel every pebble.' },
  lowered: { n: 'Lowered', dk: 0.12, dRoll: 0.12, ride: 0.9, mass: 3, drop: 0.04, cost: 900, hint: 'Short stiff springs: the whole car sits 4 cm lower.' },
};
export const DAMPERS = {
  basic: { n: 'Basic', dk: 0, dRoll: 0, ride: 0, mass: 0, cost: 400, hint: 'Lets the car bounce a bit.' },
  sport: { n: 'Sport', dk: 0.05, dRoll: 0.02, ride: 0.3, mass: 1, cost: 900, hint: '' },
  race: { n: 'Race', dk: 0.10, dRoll: 0.04, ride: 0.7, mass: 2, cost: 2000, hint: 'Holds the tyres down hard, very firm.' },
  active: { n: 'Active (computer)', dk: 0.08, dRoll: 0.04, ride: -0.5, mass: 8, cost: 3500, hint: 'A computer firms them up in bends and softens them on bumps. Comfort and grip, at a price.' },
};
export const ANTIROLL = {
  none: { n: 'None', dk: 0, dRoll: 0, ride: 0, mass: 0, cost: 0, hint: '' },
  thin: { n: 'Thin bar', dk: 0.04, dRoll: 0.07, ride: 0.3, mass: 3, cost: 250, hint: 'Ties left and right together so the body leans less.' },
  thick: { n: 'Thick bar', dk: 0.09, dRoll: 0.15, ride: 0.5, mass: 6, cost: 450, hint: 'Hardly any lean, so it tips much later. Bumpier on one-wheel bumps.' },
};

/* ---------- Body and chassis materials ----------
   body mass = MASS.interior + frame.mul × MASS.frame + panels.mul × MASS.bodyPerArea × side area
   cost      = costPerKg × that part's mass
   stiff: a stiff frame lets the suspension do its job (subtracted from k) */
export const MATERIAL = {
  steel: { n: 'Steel', mul: 1.0, costPerKg: 5, stiff: 0, frame: true, hint: 'Strong, cheap, heavy.' },
  hss: { n: 'High-strength steel', mul: 0.88, costPerKg: 7, stiff: 0.01, frame: true, hint: 'Same steel, cleverer recipe: thinner sheets do the job.' },
  alu: { n: 'Aluminium', mul: 0.72, costPerKg: 14, stiff: 0.01, frame: true, hint: 'Much lighter, costs more to make and join.' },
  glass: { n: 'Fibreglass', mul: 0.82, costPerKg: 12, stiff: 0, frame: false, hint: 'Easy to mould into any shape. Too floppy for a frame.' },
  carbon: { n: 'Carbon fibre', mul: 0.55, costPerKg: 90, stiff: 0.03, frame: true, hint: 'Race-car stuff: super light and stiff, super expensive.' },
};

/* ---------- Tyres: width (compound is the TIRE table) ---------- */
export const TIRE_WIDTH = {
  w175: { n: 'Narrow', mm: 175, muMul: 0.94, crrMul: 0.93, dCd: -0.005, mass: -1, costMul: 0.8, hint: 'Slices through the air, less grip.' },
  w205: { n: 'Normal', mm: 205, muMul: 1.0, crrMul: 1.0, dCd: 0, mass: 0, costMul: 1.0, hint: '' },
  w245: { n: 'Wide', mm: 245, muMul: 1.06, crrMul: 1.08, dCd: 0.008, mass: 1.5, costMul: 1.3, hint: 'More rubber on the road, more drag.' },
  w285: { n: 'Extra wide', mm: 285, muMul: 1.1, crrMul: 1.15, dCd: 0.015, mass: 3, costMul: 1.7, hint: '' },
};

/* ---------- Aero add-ons (pick any) ----------
   dCd: change to drag; ClA: downforce, m² (downforce N = ½ ρ ClA v²).
   Downforce presses the tyres down: more grip in fast bends, a bit more rolling resistance. */
export const AERO_PARTS = {
  lip: { n: 'Lip spoiler', dCd: -0.01, ClA: 0.05, mass: 2, cost: 300, hint: 'A little lip that tidies up the air leaving the roof.' },
  wing: { n: 'Big rear wing', dCd: 0.06, ClA: 0.8, mass: 8, cost: 1800, hint: 'Pushes the back down in fast bends. Costs drag everywhere.' },
  splitter: { n: 'Front splitter', dCd: 0.01, ClA: 0.2, mass: 3, cost: 500, hint: 'Pushes the nose down.' },
  floor: { n: 'Flat floor + diffuser', dCd: -0.025, ClA: 0.3, mass: 6, cost: 2200, hint: 'Smooths the air under the car. Less drag AND more grip, but pricey.' },
  covers: { n: 'Aero wheel covers', dCd: -0.01, ClA: 0, mass: 2, cost: 300, hint: 'Flat wheels stir up less air.' },
};
```

## 2. How each field changes `buildSpec` / the sim

### 2a. Composer (`src/build.js`, new, pure, ~70 lines)

`buildSpec(state)` first calls `normalize(state)`, which accepts **both** the old flat state
(`sys:'gas', susp:'race', tire:'grip'`, what the tests and today's UI pass) **and** the new rich state
(`power:{…}, susp:{springs,dampers,bars}, frame, panels, width, wheelMat, aero:[…]`). Missing fields
default to the legacy part (steel, Normal width, alloy, no aero).

**Power unit** (`powerUnit(p, size)` returns P, F, Plow, Flow, boostV, pt, eff, regen, acc, cap, capKWh, mk, storeH, drive, shifts, shiftTime, price, cost[], ride):

| Type | Formula |
|---|---|
| Engine (ICE) | `Pna = L·kWPerL·fuel.powerMul·cyl.powerMul`; `Fna = F2L·(L/refL)^forceExp·fuel.forceMul·gearbox.forceMul` |
| | `P = Pna·asp.powerMul`, `F = Fna·asp.forceMul`, **`Plow = Pna`, `Flow = Fna`, `boostV = asp.boostV`** |
| | `pt = (base + perL·L + perCyl·cyl)·fuel.massMul + asp.mass + gearbox.mass` |
| | `eff = fuel.eff·(refL/L)^sizePenalty·cyl.effMul·asp.effMul·gearbox.effMul` (big engines loaf at part load) |
| | `regen 0, acc ENGINE.acc, cap fuel.cap, mk ENGINE.mk, storeH ENGINE.storeH` |
| Hybrid | engine as above **plus kit**: `P += kit.P, F += kit.F` (also added to Plow/Flow: the motor fills turbo lag), `pt += kit.mass, eff ×= kit.effMul`, `regen/acc/cap/storeH = kit.*` |
| Electric | `capKWh = EV.cap·size/100`; **`P = min(motor.P, capKWh·battery.cRate)`** (a small or lead battery can't feed a big motor); `F = motor.F`; `pt = motor.mass`; `eff = motor.eff·battery.effMul`; `regen = motor.regen·battery.regenMul`; `mk = battery.mk`; `drive = motor.drive` |
| Hydrogen | `P = stack.P`, `F = FC.F`, `pt = stack.mass + FC.mass`, `eff = stack.eff`, `mk/storeH = tank.*`, `regen/acc/cap = FC.*` |

**Suspension** (`suspension(picks, frameStiff, extraRide)`):
`k = SUSP_BASE.k − Σdk − frame.stiff`, `kRoll = SUSP_BASE.kRoll − ΣdRoll − frame.stiff`,
`mass = Σmass`, `drop = springs.drop`, `rideScore = 3 − Σride + cyl.ride`, `ride = clamp(round(rideScore), 1, 3)` stars.
Grip uses `k` (weight transfer), tipping uses `kRoll` (body lean). Anti-roll bars cut lean a lot and grip a little;
dampers the other way round. Presets are tuned so that k = kRoll exactly as today (0.55 / 0.38 / 0.20).

**Body and the rest** (in `buildSpec`):

```
frameM  = MASS.frame · frame.mul            panelM = MASS.bodyPerArea · area · panels.mul
bodyM   = MASS.interior + frameM + panelM
wheelM  = 4·((wheelBase + wheelPerRadius·(r − refR))·wheelMat.massMul + width.mass) + brake.mass
aeroM   = Σ aero.mass
m       = bodyM + wheelM + pt + storeM + driver + Su.mass + aeroM
hcg     = as today, but every sprung item (body, powertrain, store, driver) sits Su.drop lower;
          aero parts sit at roof height (clearance + H)
mu      = tire.mu · width.muMul             Crr = tire.crr · width.crrMul · (refR/r)^exp
Cd      = body Cd + width.dCd + Σ aero.dCd   ClA = Σ aero.ClA
bdec    = min(brake.dec, mu·g·brakeLimit)    (as today)
cost    = COST.base + frameM·frame.costPerKg + panelM·panels.costPerKg + power costs
          + Su.cost + wheel.cost·wheelMat.costMul + tire.cost·width.costMul + brake.cost + Σ aero.cost
t100    = zeroTo100(spec)
```

```js
// Turns part picks into the numbers the physics needs. Pure: no DOM.
import * as T from './tuning.js';
const sum = (parts, f) => parts.reduce((a, p) => a + (p[f] || 0), 0);

/* Expands legacy/quick-pick strings into full part picks. */
export function normalize(st) {
  const sys = T.SYS[st.sys ?? 'ev'];
  const susp = typeof st.susp === 'object' ? st.susp : T.SUSP[st.susp ?? 'sport'];
  return {
    power: st.power ?? sys.power, sysInfo: sys,
    susp: { springs: susp.springs, dampers: susp.dampers, bars: susp.bars },
    frame: st.frame ?? 'steel', panels: st.panels ?? 'steel',
    tire: st.tire ?? 'std', width: st.width ?? 'w205',
    wheel: st.wheel ?? 'm', wheelMat: st.wheelMat ?? 'alloy',
    brake: st.brake ?? 'disc', aero: st.aero ?? [], size: st.size ?? 80,
  };
}

/* Power system: returns the same fields the old SYS table had, plus Plow/Flow/boostV, cost and 0-100 shift data. */
export function powerUnit(p, size) {
  const cost = [];
  if (p.type === 'ice' || p.type === 'hybrid') {
    const E = T.ENGINE, fu = T.FUEL[p.fuel], L = T.DISPLACEMENT[p.disp].L, cy = T.CYLINDERS[p.cyl], as = T.ASPIRATION[p.asp], gb = T.GEARBOX[p.gearbox];
    const Pna = L * E.kWPerL * fu.powerMul * cy.powerMul, Fna = E.F2L * Math.pow(L / E.refL, E.forceExp) * fu.forceMul * gb.forceMul;
    let P = Pna * as.powerMul, F = Fna * as.forceMul, Plow = Pna, Flow = Fna;
    let pt = (E.base + E.perL * L + E.perCyl * cy.count) * fu.massMul + as.mass + gb.mass;
    let eff = fu.eff * Math.pow(E.refL / L, E.sizePenalty) * cy.effMul * as.effMul * gb.effMul;
    let regen = 0, acc = E.acc, cap = fu.cap, storeH = E.storeH;
    cost.push(['Engine', E.costBase + E.costPerL * L + E.costPerCyl * cy.count + fu.cost], ['Air intake', as.cost], ['Gearbox', gb.cost], ['Fuel tank', T.COST.fuelTank]);
    if (p.type === 'hybrid') {
      const k = T.HYBRID[p.kit];
      P += k.P; F += k.F; Plow += k.P; Flow += k.F; pt += k.mass; eff *= k.effMul; regen = k.regen; acc = k.acc; cap = k.cap; storeH = k.storeH;
      cost.push(['Hybrid kit', k.cost]);
    }
    const capKWh = cap * size / 100;
    return { P, F, Plow, Flow, boostV: as.boostV, pt, eff, regen, acc, cap, capKWh, mk: E.mk, storeH, drive: T.GRIP.driveShare, shifts: gb.shifts, shiftTime: gb.shiftTime, price: T.ENERGY_PRICE[fu.price], cost, ride: cy.ride };
  }
  if (p.type === 'ev') {
    const mo = T.MOTOR[p.motor], b = T.BATTERY[p.battery], capKWh = T.EV.cap * size / 100;
    const P = Math.min(mo.P, capKWh * b.cRate);
    cost.push(['Motor', mo.cost], ['Battery', b.costPerKWh * capKWh]);
    return { P, F: mo.F, Plow: P, Flow: mo.F, boostV: 0, pt: mo.mass, eff: mo.eff * b.effMul, regen: mo.regen * b.regenMul, acc: T.EV.acc, cap: T.EV.cap, capKWh, mk: b.mk, storeH: b.storeH, drive: mo.drive, shifts: 0, shiftTime: 0, price: T.ENERGY_PRICE.grid, cost, ride: 0 };
  }
  const s = T.FC_STACK[p.stack], tk = T.H2_TANK[p.tank], capKWh = T.FC.cap * size / 100;
  cost.push(['Fuel cell', s.cost], ['Motor', T.FC.motorCost], ['Hydrogen tanks', tk.costPerKWh * capKWh]);
  return { P: s.P, F: T.FC.F, Plow: s.P, Flow: T.FC.F, boostV: 0, pt: s.mass + T.FC.mass, eff: s.eff, regen: T.FC.regen, acc: T.FC.acc, cap: T.FC.cap, capKWh, mk: tk.mk, storeH: tk.storeH, drive: T.GRIP.driveShare, shifts: 0, shiftTime: 0, price: T.ENERGY_PRICE.hydrogen, cost, ride: 0 };
}

export function suspension(s, frameStiff = 0, extraRide = 0) {
  const parts = [T.SPRINGS[s.springs], T.DAMPERS[s.dampers], T.ANTIROLL[s.bars]];
  const score = 3 - sum(parts, 'ride') + extraRide;
  return {
    k: T.SUSP_BASE.k - sum(parts, 'dk') - frameStiff, kRoll: T.SUSP_BASE.kRoll - sum(parts, 'dRoll') - frameStiff,
    mass: sum(parts, 'mass'), drop: T.SPRINGS[s.springs].drop, rideScore: score, ride: Math.max(1, Math.min(3, Math.round(score))),
    cost: sum(parts, 'cost'), n: parts.map(p => p.n).join(' \u00b7 '),
  };
}
```

### 2b. Sim changes (`src/sim.js`, 8 small edits; full diff in `scratchpad/sim.diff`)

```js
/* turbo lag: share of full boost at speed v */
export const boost = (c, v) => c.boostV > 0 ? clamp(v / c.boostV, 0, 1) : 1;
/* force the power system can put down at speed v, before the tyres */
export const pushAt = (c, v) => { const b = boost(c, v);
  return Math.min(c.Flow + (c.Fmax - c.Flow) * b, (c.Plow + (c.Pmax - c.Plow) * b) / Math.max(v, 2)); };
/* downforce as a share of weight */
export const downforceShare = (c, v) => 0.5 * RHO * (c.ClA || 0) * v * v / (c.m * G);

/* 0-100 km/h, flat road, flat out: same force model as the sim, plus gear-change time */
export function zeroTo100(c, dt = 0.01) {
  let v = 0, t = 0;
  while (v < 100 / 3.6) {
    const Fd = Math.min(pushAt(c, v), c.mu * c.drive * c.m * G);
    const a = (Fd - 0.5 * RHO * c.Cd * c.A * v * v - c.Crr * c.m * G) / c.m;
    if (a <= 0 || t > 60) return Infinity;      // UI shows "never"
    v += a * dt; t += dt;
  }
  return t + c.shifts * c.shiftTime;
}
```

In `Sim.step`:

| Today | Proposed | Why |
|---|---|---|
| `Math.min(c.Fmax, c.Pmax / Math.max(v, 2), c.mu * GRIP.driveShare * …)` | `Math.min(pushAt(c, v), c.mu * c.drive * …)` | turbo lag, AWD |
| regen grip cap `GRIP.driveShare` | `c.drive` | AWD regens on both axles |
| `Froll = c.Crr * c.m * G * cs_` | `c.Crr * (c.m * G * cs_ + 0.5 * RHO * c.ClA * v * v)` | downforce loads tyres (still booked as "rolling", so the energy books balance) |
| `use = alat / c.aLat` | `aLatV = c.aLat * (1 + downforceShare(c, v))`, `use = alat / aLatV` (also in slide scrub and `tipUse`) | downforce grip grows with v² |
| `BRAKE_HEAT.fadeStart` | `c.B.fadeStart ?? BRAKE_HEAT.fadeStart` | ceramics fade later |
| `cornerSpeed`: `sqrt(bold·believed·r)` | `q = bold·(1+misjudge·(1−skill))·r`; `D = ½ρClA/(m g)`; `v² = min(q·aLat / max(1 − q·aLat·D, 0.2), q·aTip)` | closed form of `v² = q·aLat·(1 + D v²)`; identical when ClA = 0 |
| `tipLimit({hcg, k: Su.k})` in buildSpec | `k: Su.kRoll` | bars vs dampers |
| `finish()` | add `out.price = net / KWH * c.price` ($) | running cost |

Also `src/drive.js:19` (body lean drawing) should use `c.Su.kRoll` instead of `c.Su.k`.
Everything else (energy accounting, driver, brake heat) is untouched; `GRIP.driveShare` stays as the 2WD default.

## 3. What the numbers do (prototype runs: sedan body, 80 % storage, Sport suspension, Standard tyres, disc brakes, driver 85 % / skill 80 %)

| Build | Mass kg | Power kW | eff | 0-100 s | Cost $ | Grip g | Cruise 90: Wh | Drive cost | Time trial s |
|---|---|---|---|---|---|---|---|---|---|
| gas legacy | 1296 | 110 | 0.260 | 9.9 | 24,289 | 0.88 | 2909 | $0.35 | 97.4 |
| ev legacy | 1546 | 140 | 0.900 | 7.2 | 28,009 | 0.86 | 802 | $0.12 | 94.7 |
| hyb legacy | 1350 | 100 | 0.340 | 8.0 | 28,989 | 0.87 | 2190 | $0.26 | 98.2 |
| h2 legacy | 1301 | 120 | 0.550 | 7.2 | 40,569 | 0.88 | 1307 | $0.52 | 94.7 |
| 1.0 3cyl NA | 1246 | 52 | 0.288 | 17.0 | 22,389 | 0.89 | 2552 | $0.31 | 112.3 |
| 1.0 3cyl small turbo | 1256 | 68 | 0.303 | 14.3 | 23,589 | 0.88 | 2449 | $0.29 | 106.9 |
| 2.0 big turbo | 1310 | 187 | 0.268 | 8.3 | 26,289 | 0.88 | 2845 | $0.34 | 90.2 |
| 2.0 big turbo dct | 1325 | 187 | 0.265 | 7.4 | 29,589 | 0.88 | 2894 | $0.35 | 89.9 |
| 2.0 supercharger | 1314 | 149 | 0.242 | 7.8 | 26,789 | 0.88 | 3152 | $0.38 | 92.2 |
| 2.0 small turbo | 1306 | 143 | 0.273 | 8.9 | 25,489 | 0.88 | 2786 | $0.33 | 93.5 |
| 2.0 auto8 | 1321 | 110 | 0.252 | 9.2 | 26,089 | 0.88 | 3034 | $0.36 | 97.2 |
| 3.0 V6 | 1351 | 172 | 0.240 | 7.8 | 26,589 | 0.87 | 3229 | $0.39 | 91.0 |
| 5.0 V8 | 1451 | 292 | 0.219 | 6.0 | 30,389 | 0.86 | 3707 | $0.44 | 85.4 |
| 5.0 V8 super auto | 1494 | 394 | 0.198 | 5.5 | 34,689 | 0.86 | 4185 | $0.50 | 83.9 |
| 2.0 diesel turboS | 1339 | 107 | 0.336 | 8.1 | 27,989 | 0.87 | 2307 | $0.25 | 96.7 |
| mild hybrid 1.6 | 1303 | 98 | 0.288 | 9.8 | 25,189 | 0.88 | 2596 | $0.31 | 98.9 |
| plugin 2.0 turboS | 1495 | 183 | 0.423 | 5.7 | 35,289 | 0.86 | 1813 | $0.22 | 90.1 |
| ev compact | 1511 | 70 | 0.910 | 14.2 | 26,809 | 0.87 | 823 | $0.12 | 108.9 |
| ev compact lfp | 1607 | 70 | 0.910 | 15.1 | 24,569 | 0.86 | 855 | $0.13 | 110.3 |
| ev perf | 1571 | 220 | 0.880 | 5.4 | 30,209 | 0.86 | 801 | $0.12 | 88.2 |
| ev dual | 1616 | 256 | 0.870 | 4.3 | 33,509 | 0.85 | 802 | $0.12 | 85.9 |
| ev dual size25 | 1374 | 80 | 0.870 | 7.8 | 27,789 | 0.87 | 798 | $0.12 | 101.2 |
| ev lead | 2986 | 96 | 0.765 | 17.3 | 29,289 | 0.78 | 1686 | $0.25 | 115.8 |
| ev lead 25 | 1754 | 30 | 0.765 | 34.3 | 22,689 | 0.85 | 1083 | $0.16 | 132.8 |
| ev solid | 1424 | 140 | 0.909 | 6.6 | 42,089 | 0.87 | 754 | $0.11 | 93.3 |
| ev sodium | 1706 | 140 | 0.882 | 8.0 | 24,489 | 0.85 | 876 | $0.13 | 96.5 |
| h2 350 | 1330 | 120 | 0.550 | 7.4 | 39,417 | 0.87 | 1325 | $0.53 | 95.2 |
| h2 small | 1281 | 80 | 0.570 | 8.6 | 34,569 | 0.88 | 1262 | $0.50 | 101.1 |
| ev alu | 1303 | 140 | 0.900 | 6.1 | 32,417 | 0.90 | 724 | $0.11 | 91.5 |
| ev carbon | 1155 | 140 | 0.900 | 5.4 | 66,624 | 0.93 | 677 | $0.10 | 89.3 |
| ev hss+glass | 1401 | 140 | 0.900 | 6.5 | 31,510 | 0.88 | 755 | $0.11 | 92.8 |
| ev lowered | 1547 | 140 | 0.900 | 7.2 | 28,409 | 0.88 | 802 | $0.12 | 94.3 |
| ev active soft | 1548 | 140 | 0.900 | 7.2 | 30,259 | 0.83 | 804 | $0.12 | 95.4 |
| ev wing | 1554 | 140 | 0.900 | 7.3 | 29,809 | 0.86 | 853 | $0.13 | 95.0 |
| ev floor+covers+lip | 1556 | 140 | 0.900 | 7.2 | 30,809 | 0.86 | 773 | $0.12 | 94.4 |
| ev wide slick | 1558 | 140 | 0.900 | 7.5 | 30,129 | 1.33 | 989 | $0.15 | 87.7 |
| ev narrow eco | 1542 | 140 | 0.900 | 7.2 | 27,809 | 0.61 | 723 | $0.11 | 103.6 |
| gas drum trial | 1296 | 110 | 0.260 | 9.9 | 23,689 | 0.88 | 2887 | $0.35 | 99.1 |
| ev ceramic | 1534 | 140 | 0.900 | 7.2 | 35,809 | 0.86 | 798 | $0.12 | 94.6 |
| ev big brakes | 1556 | 140 | 0.900 | 7.3 | 29,309 | 0.86 | 806 | $0.12 | 94.8 |

All of these stop safely before the wall in cruise and time trial. Notable: the wing build is *slower* in the time trial (drag on every straight, under 3 % extra grip at these bend speeds) and that is the honest lesson; the drum-brake gasoline time trial peaks at 620 °C and fades.

## 4. "Try this" experiments (what a kid should discover)

Each is backed by the prototype numbers above.

1. **Turbo lag.** 2.0 L engine: Big turbo makes 187 kW vs the Supercharger's 149 kW, yet the supercharged car hits
   100 km/h first (7.8 s vs 8.3 s). Watch the "power at wheels" HUD stay low from a standstill. Now switch to a small turbo.
2. **Supercharger tax.** Same engine, cruise at 90: Supercharger uses 3,152 Wh, small turbo 2,786 Wh. The blower steals engine work.
3. **Downsizing.** A 5.0 L V8 does 0-100 in 6 s but uses 3,707 Wh; a 1.0 L 3-cylinder small turbo uses 2,449 Wh, and buzzes (ride stars drop).
4. **More power stops helping.** Supercharged V8 + 8-speed auto: 394 kW, but only 0.5 s quicker than the plain V8. The tyres are the limit.
   Twin electric motors (all-wheel drive) get 4.3 s from 256 kW because all four tyres push.
5. **Small battery, big motor.** Twin motors with the storage slider at 25 %: power drops from 256 kW to 80 kW (the battery can't give it faster).
6. **Why early electric cars were slow.** Lead-acid at 80 %: the car weighs almost 3 tonnes. At 25 %: 34 s to 100 km/h.
7. **Cheaper vs lighter batteries.** Sodium-ion saves about $3,500 over NMC but adds 160 kg; solid-state saves 120 kg and costs $14,000 more.
8. **Running cost vs buying cost.** Hydrogen car: $40,600 to build and 52 ¢ for this drive. Electric: $28,000 and 12 ¢. Gasoline: $24,300 and 35 ¢. How many drives until the EV pays back?
9. **Carbon fibre.** 390 kg lighter, quicker everywhere, brakes run 100 °C cooler, 15 % less energy, and $38,000 more. Is aluminium the sweet spot?
10. **Wings are for race tracks.** A big wing makes the car *slower* here and uses 6 % more energy. A flat floor + diffuser does the opposite (less drag *and* a little downforce) but costs $2,200.
11. **Tyres decide a lot.** Narrow eco tyres: 723 Wh but only 0.61 g of grip. Extra-wide semi-slicks: 1.33 g and 7 s faster in the time trial, but 23 % more energy.
12. **Bars vs dampers.** Thick anti-roll bars push the tip-over point way up but add little grip; active dampers give 3-star comfort *and* decent grip for $3,500. Try both on the Truck body.
13. **Lowered springs.** 4 cm lower: tips at 1.52 g instead of 1.39 g. The ride gets harsher.
14. **Brake fade.** Gasoline + drum brakes in the time trial: 620 °C at the bottom of the hill. Normal discs: 336 °C, big vented discs: 198 °C. Carbon-ceramics run at 320 °C, but they don't fade until 650 °C and are 12 kg lighter.

Turn several into **challenges** (optional, later): "Fastest time trial under $30,000", "Cheapest car that stops before the wall at 120 km/h", "Lowest cost per drive under 10 s 0-100".

## 5. Parts bin layout

Principle: **one simple pick per category, depth behind a "Customise" disclosure**, numbers that matter always visible.

```
┌─ Parts bin ───────────────────────────────────────────────┐
│ Power system   [Gasoline] [Electric] [Hybrid] [Hydrogen]  │  ← today's 4 cards (quick picks)
│   ▸ Customise engine                                      │  ← <details>, closed by default
│       Fuel        [Petrol] [Diesel]                       │
│       Size        [1.0][1.6][2.0][3.0][5.0] L             │
│       Cylinders   [3][4][6][8]   (impossible ones greyed  │
│                                   with "too small for 8") │
│       Air intake  [Normal][Small turbo][Big turbo][Super] │
│       Gearbox     [5-man][8-auto][7-DCT]                  │
│     → 110 kW · 4,200 N · 170 kg · 26 % · $8,800           │  ← live one-line summary
│ Storage size  ────●──────  64 kWh · 352 kg · $8,320       │
│                                                           │
│ Body material  [Steel] [Aluminium] [Carbon]               │  ← quick pick sets frame+panels
│   ▸ Customise   Frame […]  Panels […]                     │
│ Wheels  [S][M][L]          ▸ Material […]                 │
│ Tyres   [Eco][Std][Sport][Semi-slick]  ▸ Width […]        │
│ Brakes  [Drum][Disc][Big discs][Ceramic]                  │
│ Suspension [Comfort][Sport][Race]                         │
│   ▸ Customise   Springs […]  Dampers […]  Anti-roll […]   │
│ Aero add-ons  ☐ Lip ☐ Wing ☐ Splitter ☐ Floor ☐ Covers    │  ← checkboxes, all off
├───────────────────────────────────────────────────────────┤
│ Spec sheet   Mass · Cd · Area                             │
│   0-100 km/h  7.2 s       Price  $28,009  ▸ breakdown     │  ← NEW: two headline numbers
│   Grip 0.86 g · Tips 1.39 g · Ride ★★☆                    │
│   Price bar: [body|power|battery|chassis|aero] stacked    │  ← reuse the .split bar style
└───────────────────────────────────────────────────────────┘
```

Details:
- When a kid changes a sub-part, the parent quick pick shows **"Custom"** (aria-pressed false on all four) and keeps its
  colour. Clicking a quick pick again resets the sub-parts to that bundle.
- Each sub-part button shows `n` and, on hover/focus, `hint` plus its deltas ("+14 kg, +$1,200, +30 % power").
- Gate depth by age with one toggle at the top of the bin: **"Show advanced parts"** (stored in `st.advanced`).
  Off: only the quick picks + aero checkboxes. On: the Customise expanders appear.
- Results panel: add "This drive cost 12 ¢" and "0-100 km/h" to the stat grid; add a run-log column for price.
- New driver notes (`notes()` in ui.js), e.g. turbo lag ("The big turbo didn't wake up until 72 km/h …"),
  battery-limited power, wing drag, brake fade on ceramics vs discs, "you paid $38,000 for carbon fibre and saved 15 % energy".
- Invalid engine combos: disable buttons where `L / cylinders` is outside `ENGINE.minLPerCyl … maxLPerCyl`;
  if a size change makes the current cylinder count invalid, snap to the nearest valid one. e-CVT only shows for hybrids;
  manual/auto/DCT are hidden for hybrids. Fibreglass is not offered for the frame (`frame: false`).

State shape (in `state.js`): keep `sys`, `susp`, `tire`, `wheel`, `brake`, `size` as today and add
`power` (null = use SYS bundle), `susp` may be a string or `{springs,dampers,bars}`, `frame`, `panels`, `width`, `wheelMat`, `aero: []`, `advanced`.

## 6. Risks to existing tests

Verified in the prototype: **53/53 pass** after these edits.

| Test | Risk | Fix |
|---|---|---|
| corner: "more mass … less grip", "higher centre of mass …" use `SUSP.sport.k` | `SUSP` entries no longer carry `k` | use `suspension(SUSP.sport).k` (import from build.js). Alternative: keep literal `k` on the quick picks plus a test that it matches the parts (duplicated truth, not recommended). |
| driver: "stiffer suspension leans less" uses `SUSP.soft.k / race.k` with `tipLimit` | same | use `suspension(SUSP.x).kRoll` |
| corner: "grip 0.4 to 1.3 g" loops all `TIRE` keys | semi-slick reaches 1.32 g (wedge, Race) | allow 1.45 g for `slick` (real semi-slicks do pull ~1.3-1.4 g). Or keep the test strict and set slick `mu` 1.3 with lower crr penalty (weaker lesson). |
| sim: energy-balance and wheel-work tests loop `Object.keys(SYS)` | adding more quick picks to `SYS` makes these slower and every pick must finish | keep `SYS` at the 4 legacy picks; put "starter builds" (muscle car, eco box…) in a separate `BUILDS` table. |
| corner: "battery sits low: EV has the lowest hcg" loops `SYS` | a lead-acid or sodium quick pick would be even lower | same: don't add those to `SYS` |
| driver/sim: default car stops before the wall, driver tests | composer could drift legacy numbers | legacy reproduced exactly (see header). Add a guard test: each `SYS`/`SUSP`/`TIRE` quick pick composes to today's values (table of expected m, Pmax, Fmax, eff, k). |
| energy books with downforce | extra rolling force must be booked | it goes into `Froll` → `this.roll`, so both balance tests still pass |
| wet-patch tests mutate `s.c.aLat` | still works: step derives `aLatV` from `c.aLat` each step | none |

**New tests worth adding:** turbo lag (big turbo slower 0-100 than supercharger, faster top-end); AWD beats 2WD 0-100 at equal power;
`P = min(motor.P, kWh·cRate)`; ceramic doesn't fade below 650 °C; carbon < aluminium < steel mass and the reverse for cost;
energy-balance loop over a list of rich builds (turbo, AWD, aero, lead-acid) not just `SYS`; `t100` finite for every quick pick;
cost equals the sum of `costParts`; every part in every new table has `n`, `cost` (where applicable) and numeric fields (catches typos).

## 7. Suggested build order

1. `build.js` + MASS split + SUSP/SYS as bundles + `kRoll` + legacy guard test (no UI change; app looks identical).
2. Cost and 0-100 on the spec sheet, drive cost in results (pure UI, high value).
3. Power customise expander (engine / EV / H2 sub-parts) + turbo lag in the sim.
4. Materials, tyre width, brakes, suspension expander.
5. Aero add-ons (downforce in step + cornerSpeed).
6. Notes, challenges, `BUILDS` starter cars.

## 8. Open questions / simplifications to be honest about

- Turbo lag is modelled on **road speed**, not engine rpm or time; it reads right in a launch and on the hill climb, but a real
  turbo also lags after every gear change. Good enough for the lesson.
- Plug-in hybrid uses a **blended efficiency** (one energy store). A true two-store model (battery first, then fuel) is a bigger sim change.
- Gearbox shift time only affects the 0-100 number; the track sim doesn't pause for shifts.
- Ride comfort is still a spec-sheet star rating; nothing in the drive uses it. A later step could make bad ride shake the driver
  (e.g. reduce effective skill a little on Race suspension).
- Wing downforce is small at this track's bend speeds (under 3 %). That's realistic; if the owner wants wings to pay off,
  add a faster track or a high-speed sweeper rather than inflating `ClA`.
- Costs are rough 2020s US retail ballparks for a kids' game, not a pricing model.

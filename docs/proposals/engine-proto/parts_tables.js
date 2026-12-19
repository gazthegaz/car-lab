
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
   Push   = litres × NPerL  × fuel.forceMul × aspiration.forceMul × gearbox.forceMul
   Mass   = base + perL × litres + perCyl × cylinders (+ aspiration, gearbox)
   Eff    = fuel.eff × (refL / litres) ^ sizePenalty × cylinders.effMul × aspiration.effMul × gearbox.effMul
   A big engine cruising gently is like a weightlifter carrying a lunchbox: it wastes effort. */
export const ENGINE = {
  kWPerL: 55,        // kW per litre, a normal non-turbo petrol engine
  NPerL: 2100,       // N of push at the wheels per litre, in first gear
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
  diesel: { n: 'Diesel', powerMul: 0.75, forceMul: 1.4, massMul: 1.2, eff: 0.32, cost: 2500, cap: 155, price: 'diesel', hint: 'Lots of low-down push and thrifty, but heavy and slow to rev.' },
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
  full: { n: 'Full hybrid', P: 12, F: 2140, mass: 83, effMul: 1.273, regen: 0.5, acc: 0.5, cap: 100, storeH: 0.4, cost: 4500, hint: 'Drives on electricity in town and catches braking energy.' },
  plugin: { n: 'Plug-in hybrid', P: 40, F: 3000, mass: 200, effMul: 1.55, regen: 0.6, acc: 0.5, cap: 100, storeH: 0.38, cost: 9000, hint: 'A 12 kWh battery you charge at home, so short trips are mostly electric. Heavy and pricey.' },
};

/* ---------- Electric ----------
   eff = motor.eff × battery.effMul. Power is limited by how fast the battery can give it:
   Pmax = min(motor.P, kWh × battery.cRate). */
export const MOTOR = {
  compact: { n: 'Compact motor', P: 70, F: 3500, mass: 55, eff: 0.91, regen: 0.6, drive: 0.6, cost: 1800, hint: 'Small and efficient. Fine for town.' },
  std: { n: 'Standard motor', P: 140, F: 6500, mass: 90, eff: 0.9, regen: 0.65, drive: 0.6, cost: 3000, hint: 'Strong push from a standstill.' },
  perf: { n: 'Performance motor', P: 220, F: 8500, mass: 115, eff: 0.88, regen: 0.65, drive: 0.6, cost: 5200, hint: 'Huge power, but it wastes a little when cruising.' },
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
  wing: { n: 'Big rear wing', dCd: 0.06, ClA: 0.6, mass: 8, cost: 1800, hint: 'Pushes the back down in fast bends. Costs drag everywhere.' },
  splitter: { n: 'Front splitter', dCd: 0.01, ClA: 0.2, mass: 3, cost: 500, hint: 'Pushes the nose down.' },
  floor: { n: 'Flat floor + diffuser', dCd: -0.025, ClA: 0.3, mass: 6, cost: 2200, hint: 'Smooths the air under the car. Less drag AND more grip, but pricey.' },
  covers: { n: 'Aero wheel covers', dCd: -0.01, ClA: 0, mass: 2, cost: 300, hint: 'Flat wheels stir up less air.' },
};

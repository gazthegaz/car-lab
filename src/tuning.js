// =====================================================================
//  CAR LAB TUNING FILE
//  Every number that shapes the physics lives here. Change one, reload
//  the page, and run the same car again to see what it does.
//  Run `npm test` after big changes to check the energy books still balance.
// =====================================================================

/* ---------- The world ---------- */
export const G = 9.81;      // gravity, m/s²
export const RHO = 1.2;     // air density, kg/m³ (sea level, about 20 °C)
export const KWH = 3.6e6;   // joules in one kilowatt-hour (fixed, don't change)

/* ---------- How the sim counts ---------- */
export const SIM = {
  storeEmpty: 1e-6,  // J: a fuel tank or battery with less than this left counts as empty (a millionth of a joule)
  t100Cap: 60,       // s: the spec sheet gives up on 0 to 100 km/h after this long ("never gets there")
  t100Step: 0.01,    // s: the spec sheet's 0 to 100 km/h counts time in steps this small
};

/* ---------- The test track ----------
   Flat start, a smooth hill up, a flat top, a smooth hill down, then a wall.
   Ten corners on the way, like a (much simpler) racing circuit. */
export const TRACK = {
  id: 'hill', n: 'Hill circuit', about: 'Short and twisty: ten corners and a big hill. Grip and weight matter most.', tests: 'grip and weight', // B23: about, the strip's tooltip; tests, the report table's short line
  maxTime: 1500,      // s: a drive slower than this is called "Too slow" (25 minutes)
  length: 3600,       // m, distance from start to the wall
  finish: 3200,       // m, time trial finish line (the rest is run-off to stop before the wall)
  hillHeight: 45,     // m, how high the hill climbs
  climbStart: 700,    // m, where the climb begins
  descentStart: 2000, // m, where the way down begins
  rampLength: 800,    // m, how long each slope is (steepest part is 1.5 × height / ramp)
  /* Corners: stretches of road that curve. n = name, at = where it starts (m), len = how long (m),
     radius = how tight (m, smaller is tighter), dir = which way it turns.
     Turn angle = len / radius (in radians; 3.14 is a U-turn). Leave a few metres between corners. */
  corners: [
    { n: 'Turn 1', at: 420, len: 70, radius: 35, dir: 'right' },      // hard braking after the start straight
    { n: 'Esses (left)', at: 600, len: 70, radius: 90, dir: 'left' },  // quick left...
    { n: 'Esses (right)', at: 690, len: 70, radius: 90, dir: 'right' },// ...then right
    { n: 'Climbing sweeper', at: 1000, len: 160, radius: 150, dir: 'right' },
    { n: 'Chicane (left)', at: 1560, len: 35, radius: 30, dir: 'left' },
    { n: 'Chicane (right)', at: 1605, len: 35, radius: 30, dir: 'right' },
    { n: 'Hairpin', at: 1800, len: 85, radius: 28, dir: 'left' },      // the slowest corner on the track
    { n: 'Downhill kink', at: 2350, len: 90, radius: 220, dir: 'right' },// flat out for most cars
    { n: 'Valley bend', at: 2850, len: 110, radius: 60, dir: 'left' },
    { n: 'Last corner', at: 3030, len: 75, radius: 70, dir: 'right' }, // onto the finish straight
  ],
};
export const STOP_X = TRACK.length;

/* ---------- Cornering ----------
   In a corner the tyres must push the car sideways: v² / radius, in m/s².
   How much sideways push the tyres can give:
     grip limit = tyre mu × g × load effect × weight-transfer effect
   Load effect: tyres grip a bit less per kilogram when pressed harder, so heavy cars lose some grip.
   Weight transfer: in a corner weight shifts onto the outside wheels. A high centre of mass
   and soft springs shift more, and that costs grip. */
export const CORNER = {
  trackWidth: 1.6,       // m, distance between the left and right wheels
  clearance: 0.2,        // m, gap under the body
  bodyCg: 0.3,           // the body's own mass sits this share of its height above the bottom
  powertrainHeight: 0.45,// m, height of the engine or motor's centre
  seatHeight: 0.55,      // m, height of the driver's centre
  refTireLoad: 375,      // kg on each tyre where grip is "normal" (a 1,500 kg car)
  loadSens: 0.2,         // how fast grip per kg drops as tyres are loaded more (0 = never). B22: in bends, braking, launches, regen and downforce
  maxLoadBonus: 1.12,    // B22: a very light car's tyres aren't working hard, so they grip a bit more per kilo, up to 12 % more
  cornerMargin: 5,       // m, driver aims to be at corner speed this far before the bend
  scrub: 0.04,           // at the limit, this share of the sideways force is lost as tyre scrub
  slideScrub: 2,         // when sliding, how hard the extra sideways force scrubs speed
  spinAt: 1.4,           // asking the tyres for more than this share of their grip spins the car off
  /* Tipping over: a car lifts its inside wheels when the sideways push (in g) beats
     (track width / 2) / centre-of-mass height. Soft suspension lets the body lean out,
     which brings that point closer by up to rollTip × the suspension's k. */
  rollTip: 0.3,
};

/* ---------- Suspension: see "Suspension parts" at the end of this file ---------- */

/* ---------- Body shape to drag ----------
   Cd = base + front × F³ + rear × R³   (checked against ten real cars, see READY)
   Cubed, because air copes well with a gently rounded car and only gives up on a really blunt one: half as blunt costs an eighth as much.
   F: how much of the nose faces straight into the wind (0 to 1)
   R: how sharply the tail drops off, making a messy wake (0 to 1) */
export const AERO = {
  cdBase: 0.21,      // what every car has, even a perfect teardrop: skin friction, wheels, mirrors, gaps
  cdFront: 0.48,     // cost of a completely flat nose
  cdRear: 0.17,      // cost of a completely chopped-off tail (the messy wake)
  cdCurve: 3,        // the "cubed": bigger lets gently rounded shapes off more lightly
  rearSteepness: 1.2,// how quickly a sloping tail counts as "chopped off"
  frontalWidth: 1.6, // m, car width; frontal area = height × this
};

/* ---------- How mass adds up (kg) ---------- */
export const MASS = {
  /* Checked against ten real cars (see READY). A longer car is also wider, taller inside and needs a stronger floor,
     so the frame and the insides grow with length squared: twice as long is four times as heavy. */
  refLength: 4.3,      // m, the length the frame and interior numbers below are for (the sedan's)
  lengthPower: 2,      // the "squared"
  interior: 430,       // kg, seats, glass, dashboard, doors' insides, wiring, heater (the same whatever the material)
  frame: 190,          // kg, the chassis frame if it is made of steel (MATERIAL.mul scales it)
  bodyPerArea: 60,     // kg of steel body panels per m² of side-view area (MATERIAL.mul scales it)
  perKW: 0.5,          // kg for each kW of power: bigger gears, shafts, pipes and radiators to handle it
  driver: 75,          // kg
};

/* ---------- Tyres rolling ----------
   Bigger wheels roll a bit easier: Crr × (refRadius / radius) ^ exponent */
export const ROLLING = { refRadius: 0.33, exponent: 0.3 };

/* ---------- Grip shares ---------- */
export const GRIP = {
  driveShare: 0.6,   // share of tyre grip the driven wheels can use to push or regen
  regenPower: 0.6,   // regen can take back this share of the motor's max power
  brakeLimit: 0.95,  // brakes can use this share of full tyre grip
};

/* ---------- Brake heat and fade ---------- */
export const BRAKE_HEAT = {
  ambient: 20,     // °C, air temperature the brakes cool toward
  fadeStart: 300,  // °C, brakes start losing power above this
  fadeSpan: 400,   // °C, over this many degrees they fade to fadeMin
  fadeMin: 0.35,   // brakes never drop below this share of full power
};

/* ---------- The test driver ---------- */
export const DRIVER = {
  gain: 3,             // 1/s, how hard the driver reacts to a speed error
  maxAccel: 3.0,       // m/s², fastest the driver tries to speed up
  planBrake: 0.5,      // share of max braking the driver plans to use when slowing for the wall
  planMargin: 12,      // m, aim to be stopped this far before the wall
  stopZone: 14,        // m, inside this distance the driver just wants zero speed
  brakeUse: 0.95,      // share of max braking the driver is willing to use
  panicAt: 0.6,        // brake hard once the needed slowing passes this share of max braking
  panicGain: 1.15,     // brake this much harder than the bare minimum when panicking
  panicExtra: 0.3,     // m/s², plus this much extra
  panicMargin: 8,      // m, panic braking aims to stop this far before the wall
  /* Boldness (slider): share of the limit the driver aims for in bends, 0.6 to 1.3.
     Above 1 the driver asks for more grip than the tyres have. Bold drivers also brake later and harder. */
  boldness: 0.85,      // the default, and the boldness planBrake is set for
  trialAccel: 10,      // m/s², time trial: the driver floors it (power and grip still limit it)
  /* Skill (slider, 0 to 1): 1 = judges grip and brakes perfectly. Lower skill means: */
  misjudge: 0.2,       // a skill-0 driver thinks the car has 20 % more grip than it does
  reactSlow: 0.4,      // s, a skill-0 driver reacts this much later than a pro
};

/* ---------- Power systems: the four quick picks ----------
   One click picks a whole power system. Each one is a bundle of the parts below
   (see "Power system parts"), and gives exactly the numbers the game always had.
   Open "Customise" in the parts bin to change the parts one by one. */
export const SYS = {
  gas: { name: 'Gasoline engine', hint: 'Fuel packs lots of energy per kilogram, but most of it leaves as heat.', col: '#c8440f',
    power: { type: 'ice', fuel: 'gasoline', L: 2.0, layout: 'i4', asp: 'na', tune: 'road', gearbox: 'manual5' } },
  ev: { name: 'Battery electric', hint: 'A very efficient motor that can also run backwards to recharge. The battery is heavy.', col: '#0b7a9c',
    power: { type: 'ev', motor: 'std', battery: 'nmc' } },
  hyb: { name: 'Hybrid', hint: 'A smaller engine plus a motor. It recovers some braking energy.', col: '#8a6d00',
    power: { type: 'hybrid', fuel: 'gasoline', L: 1.6, layout: 'i4', asp: 'na', tune: 'road', gearbox: 'ecvt', motorKW: 12, battKWh: 1.0, simple: true } },
  h2: { name: 'Hydrogen fuel cell', hint: 'Hydrogen reacts to make electricity. The tank is strong and heavy.', col: '#6a4fb3',
    power: { type: 'h2', stack: 'm', tank: 'b700' } },
};

/* ---------- Engine presets (inside "Customise") ----------
   Each is just a bundle of the parts below. sys = which quick pick it lives under.
   mount: where the engine sits, like the real car (MOUNT, B13a); a position the kid picks on the Body page wins. */
export const POWER_PRESETS = {
  eco3: { n: 'Eco 3-cylinder', sys: 'gas', hint: 'A tiny engine with a small turbo. Thrifty, cheap and slow.',
    power: { type: 'ice', fuel: 'gasoline', L: 1.0, layout: 'i3', asp: 'turboS', tune: 'road', gearbox: 'manual5' , mount: 'frontF' } },
  v8: { n: 'Big V8 (no turbo)', sys: 'gas', hint: 'A 6.5 litre muscle-car V8. Huge power, huge thirst, big rumble.',
    power: { type: 'ice', fuel: 'gasoline', L: 6.5, layout: 'v8', asp: 'na', tune: 'sport', gearbox: 'auto8' , mount: 'frontR' } },
  tti6: { n: 'Twin-turbo inline 6', sys: 'gas', hint: 'A smooth 3 litre six with two turbos, like a German sports car.',
    power: { type: 'ice', fuel: 'gasoline', L: 3.0, layout: 'i6', asp: 'twin', tune: 'sport', gearbox: 'dct7' , mount: 'frontR' } },
  /* A real engine: rated = the numbers from its maker, used in place of the sums below (setting a new size, fuel, cylinders,
     air intake or tune goes back to the sums). kW and Nm: BMW's 473 hp and 406 lb-ft. N: push in first gear, set so a whole M3
     does 0-100 km/h in about 4.2 s, like the real one. cost: $, set so a whole M3 costs what the real one does. */
  s58: { n: 'BMW M3 straight six', sys: 'gas', hint: 'The real M3 engine: 473 hp and 406 lb\u00b7ft from 3 litres and two turbos, with a 6-speed manual.',
    power: { type: 'ice', fuel: 'gasoline', L: 3.0, layout: 'i6', asp: 'twin', tune: 'sport', gearbox: 'manual6', mount: 'frontR', rated: { kW: 353, Nm: 550, N: 16500, cost: 58800 } } },
  diesel4: { n: 'Diesel 4', sys: 'gas', hint: 'A 2 litre diesel: strong push low down and very thrifty.',
    power: { type: 'ice', fuel: 'diesel', L: 2.0, layout: 'i4', asp: 'turboS', tune: 'road', gearbox: 'auto8' , mount: 'frontF' } },
  f1_2014: { n: 'F1 2014-style hybrid', sys: 'hyb', hint: 'F1 from 2014 to 2025: a 1.6 L V6 turbo race engine does most of the work, with a 120 kW motor.',
    power: { type: 'hybrid', fuel: 'gasoline', L: 1.6, layout: 'v6', asp: 'turboL', tune: 'race', gearbox: 'dct7', motorKW: 120, battKWh: 1.1 , mount: 'mid' } },
  f1_2026: { n: 'F1 2026-style hybrid', sys: 'hyb', hint: 'The 2026 F1 rules: less fuel, a smaller turbo, and a 350 kW motor, so about half the power is electric.',
    power: { type: 'hybrid', fuel: 'gasoline', L: 1.6, layout: 'v6', asp: 'turboS', tune: 'race', gearbox: 'dct7', motorKW: 350, battKWh: 1.1 , mount: 'mid' } },
};

/* ==================== Power system parts ==================== */

/* ---------- Fuel-burning engines ----------
   power (kW) = litres × kWPerL × fuel.powerMul × layout.powerMul × tune.revMul × boost
     where boost = 1 + (aspiration.powerMul − 1) × tune.boostMul
   push (N)   = F2L × (litres / refL) ^ forceExp × fuel.forceMul × gearbox.forceMul × (the same boost idea with forceMul)
   mass (kg)  = (base + perL × litres + perCyl × cylinders) × fuel.massMul + layout.mass + aspiration.mass + gearbox.mass
   efficiency = fuel.eff × (refL / litres) ^ sizePenalty × layout.effMul × aspiration.effMul × tune.effMul × gearbox.effMul
   A big engine cruising gently is like a weightlifter carrying a lunchbox: it wastes effort. */
export const ENGINE = {
  sizes: [1.0, 1.6, 2.0, 3.0, 4.0, 5.0, 6.5], // litres you can pick
  kWPerL: 55,        // kW per litre from a normal road engine with no turbo
  F2L: 4200,         // N of push at the wheels in first gear from a 2.0 litre engine
  forceExp: 0.7,     // push grows a bit slower than size (small engines get shorter gears)
  refL: 2.0,         // litres, the size that gets fuel.eff exactly
  sizePenalty: 0.12, // how much bigger engines waste at gentle cruising (0 = not at all)
  base: 70,          // kg, pumps, starter and covers every engine has
  perL: 30,          // kg per litre of engine
  perCyl: 5,         // kg per cylinder (pistons, rods, valves)
  costBase: 1000,    // $, every engine
  costPerL: 1500,    // $ per litre
  costPerCyl: 400,   // $ per cylinder
  minLPerCyl: 0.25,  // litres per cylinder: smaller than this and the cylinders are too tiny to build
  maxLPerCyl: 0.85,  // litres per cylinder: bigger than this and the pistons are too huge to spin fast
  acc: 1.0,          // kW, water pump, fan, alternator
  mk: 0.2,           // kg per kWh: fuel is light
  storeH: 0.45,      // m, height of the fuel tank's centre
  tankCost: 300,     // $, a fuel tank (about the same whatever its size)
};

/* Cylinders and layout. count = cylinders, mass = extra kg for this shape of block,
   powerMul = power times this (more, smaller cylinders can rev higher),
   effMul = efficiency times this (more cylinders rub more, so they waste a bit more fuel),
   cost = extra $ for this shape of block,
   dh = how much higher (+) or lower (−) the engine sits, m. Lower helps cornering.
   ride = smoothness added to the ride comfort stars. sound = what it sounds like. */
export const LAYOUT = {
  i3: { n: 'Inline 3', count: 3, powerMul: 0.95, effMul: 1.02, mass: 0, dh: 0, ride: -0.6, cost: 0, sound: 'a buzzy thrum', hint: 'Three in a row. Light and thrifty, but it shakes a bit.' },
  i4: { n: 'Inline 4', count: 4, powerMul: 1.0, effMul: 1.0, mass: 0, dh: 0, ride: 0, cost: 0, sound: 'a busy hum', hint: 'Four in a row: the everyday engine.' },
  i6: { n: 'Inline 6', count: 6, powerMul: 1.04, effMul: 0.98, mass: 15, dh: 0.04, ride: 0.5, cost: 1500, sound: 'a silky hum', hint: 'Six in a row. Long and tall, but the smoothest engine there is.' },
  v6: { n: 'V6', count: 6, powerMul: 1.04, effMul: 0.97, mass: 10, dh: -0.02, ride: 0, cost: 1500, sound: 'a throaty growl', hint: 'Two rows of three in a V. Short and wide, sits a bit lower.' },
  v8: { n: 'V8', count: 8, powerMul: 1.06, effMul: 0.95, mass: 20, dh: -0.02, ride: 0.2, cost: 12000, sound: 'a big rumble', hint: 'Two rows of four. The classic muscle-car rumble.' },
  v10: { n: 'V10', count: 10, powerMul: 1.08, effMul: 0.93, mass: 30, dh: -0.03, ride: 0, cost: 16000, sound: 'a high howl', hint: 'Two rows of five. Revs high and howls. Thirsty.' },
  v12: { n: 'V12', count: 12, powerMul: 1.1, effMul: 0.92, mass: 40, dh: -0.03, ride: 0.5, cost: 25000, sound: 'a silky scream', hint: 'Twelve cylinders: super smooth, super thirsty, super expensive.' },
  f4: { n: 'Flat 4', count: 4, powerMul: 1.0, effMul: 0.99, mass: 10, dh: -0.12, ride: -0.1, cost: 1000, sound: 'an off-beat burble', hint: 'A "boxer": the pistons punch sideways. Sits very low in the car.' },
  f6: { n: 'Flat 6', count: 6, powerMul: 1.04, effMul: 0.97, mass: 20, dh: -0.12, ride: 0.3, cost: 3000, sound: 'a flat-six wail', hint: 'Six boxer cylinders: low, smooth and sporty.' },
};

/* Fuel. eff = share of the fuel's energy that reaches the wheels from a 2 litre engine.
   cap = kWh of fuel with the storage slider at 100 % (about 15 litres). price = $ per kWh of fuel. */
export const FUEL = {
  gasoline: { n: 'Petrol', powerMul: 1.0, forceMul: 1.0, massMul: 1.0, eff: 0.26, cost: 0, cap: 140, price: 0.12, hint: 'Revs high and makes power. About $1.10 a litre.' },
  diesel: { n: 'Diesel', powerMul: 0.75, forceMul: 1.25, massMul: 1.2, eff: 0.32, cost: 2500, cap: 155, price: 0.11, hint: 'Lots of low-down push and thrifty, but heavy and slow to rev.' },
};

/* Aspiration: how air gets into the engine. More air means more fuel can burn, so more power.
   A turbo is spun by the exhaust, so it needs speed before it wakes up: below boostV (m/s of road speed)
   you only get the no-turbo engine, rising to full boost at boostV. That is turbo lag.
   mass = extra kg for the turbo or blower and its pipes, cost = extra $. */
export const ASPIRATION = {
  na: { n: 'Normal', powerMul: 1.0, forceMul: 1.0, effMul: 1.0, boostV: 0, mass: 0, cost: 0, hint: 'Breathes on its own. Simple, and the power comes instantly.' },
  turboS: { n: 'Small turbo', powerMul: 1.35, forceMul: 1.15, effMul: 1.05, boostV: 8, mass: 10, cost: 1200, hint: 'The exhaust spins a fan that blows in more air. Wakes up by about 30 km/h.' },
  turboL: { n: 'Big turbo', powerMul: 1.7, forceMul: 1.35, effMul: 1.03, boostV: 20, mass: 14, cost: 2000, hint: 'Huge power, but it hardly helps until about 70 km/h (turbo lag).' },
  twin: { n: 'Twin turbo', powerMul: 1.6, forceMul: 1.3, effMul: 1.03, boostV: 10, mass: 22, cost: 4500, hint: 'Two smaller turbos: nearly the big turbo\u2019s power with much less lag. Pricier and heavier.' },
  super: { n: 'Supercharger', powerMul: 1.4, forceMul: 1.3, effMul: 0.93, boostV: 0, mass: 18, cost: 2500, hint: 'A belt-driven blower: instant boost, but it steals some of the engine\u2019s own work.' },
};

/* Tune: how hard the engine is built to work.
   revMul = more revs, more power. boostMul = how much harder the turbo or blower blows.
   effMul = efficiency times this (a hard-working engine burns fuel less carefully).
   costMul multiplies the whole engine's price: race engines are hand-built from exotic metals.
   Sport is 4.5 so a twin-turbo sport six lands a loaded BMW M3 near its real price, about $90,000 (B20). */
export const TUNE = {
  road: { n: 'Road', revMul: 1.0, boostMul: 1.0, effMul: 1.0, costMul: 1, hint: 'Built to last for years and sip fuel.' },
  sport: { n: 'Sport', revMul: 1.15, boostMul: 1.4, effMul: 0.96, costMul: 4.5, hint: 'Revs higher and boosts harder. More power, a bit thirstier, much pricier.' },
  race: { n: 'Race', revMul: 2.6, boostMul: 1.93, effMul: 0.85, costMul: 120, hint: 'A screaming race engine: revs about 2½ times higher and boosts much harder. Huge power, thirsty, and costs more than a house.' },
};

/* Gearbox. shifts = gear changes on the way to 100 km/h, shiftTime = seconds lost in each change.
   mass = kg of gearbox, cost = $, forceMul = push times this (a short first gear pushes harder),
   effMul = efficiency times this (gears and oil pumps waste a little). */
export const GEARBOX = {
  manual5: { n: '5-speed manual', mass: 20, forceMul: 1.0, effMul: 1.0, shifts: 2, shiftTime: 0.35, cost: 1200, hint: 'Light, cheap and efficient. Changing gear by hand is slow.' },
  manual6: { n: '6-speed manual', mass: 30, forceMul: 1.05, effMul: 1.0, shifts: 2, shiftTime: 0.3, cost: 1800, hint: 'One more gear than the 5-speed, so the engine stays in its happy zone. You still do the shifting!' },
  auto8: { n: '8-speed automatic', mass: 45, forceMul: 1.1, effMul: 0.97, shifts: 3, shiftTime: 0.2, cost: 3000, hint: 'A short first gear for a strong start. Heavy, and its oil pump costs a little energy.' },
  dct7: { n: '7-speed twin-clutch', mass: 35, forceMul: 1.05, effMul: 0.99, shifts: 3, shiftTime: 0.03, cost: 4500, hint: 'Two clutches take turns, so it shifts in a blink. Expensive.' },
  cvt: { n: 'CVT (no steps)', mass: 35, forceMul: 1.0, effMul: 0.94, shifts: 0, shiftTime: 0, cost: 1500, hint: 'A belt between two cones that change size, so there are no gear steps. Smooth and cheap, but the belt wastes some energy.' },
  ecvt: { n: 'e-CVT (hybrids only)', mass: 15, forceMul: 1.0, effMul: 1.0, shifts: 0, shiftTime: 0, cost: 2000, hybridOnly: true, hint: 'No gears at all: the motor and engine share the work smoothly.' },
};

/* Hybrid: an engine (all the parts above) plus an electric motor and its own battery.
   The motor uses the battery first, up to its power. The engine does the rest. Braking charges the battery.
   An empty battery means the engine works alone until braking puts some charge back.
   The fuel tank is the storage slider. */
export const HYBRID = {
  motorMin: 10, motorMax: 400,   // kW, the motor power slider
  battMin: 0.5, battMax: 20,     // kWh, the battery size slider
  motorF: 550.6,                 // N of push per √kW: a 100 kW motor pushes about 5,500 N (calibrated so the one-click Hybrid gives its old numbers)
  motorMass: 8, motorMassPerKW: 0.2, // kg, plus kg per kW
  motorCost: 500, motorCostPerKW: 40, // $, plus $ per kW
  motorEff: 0.9,                 // share of the battery's energy that reaches the wheels
  regen: 0.6,                    // share of the braking the motor catches that ends up in the battery
  battMk: 30,                    // kg per kWh: small hybrid batteries are built to give power fast, so they're heavy for their size
  battCost: 800,                 // $ per kWh
  extraMass: 36.6,               // kg, inverter, wiring and cooling (calibrated so the one-click Hybrid gives its old numbers)
  extraCost: 2420,               // $, inverter, wiring and cooling (calibrated so the one-click Hybrid gives its old numbers)
  /* kW the battery can give for each kWh it stores (its "C-rate", per hour). The motor can never be
     stronger than battery kWh × cRate, so a tiny battery can't feed a huge motor.
     Race hybrid batteries are built to empty fast: an F1 battery holds only about 1.1 kWh but feeds
     a 350 kW motor, about 320 times its size each hour. 320 lets both F1-style presets keep their motors
     (1.1 kWh × 320 = 352 kW). A road car's battery manages only about 5 (see BATTERY). */
  cRate: 320,
  acc: 0.5,                      // kW, pumps and computers
  tankMul: 100 / 140,            // the tank is smaller than a plain engine car's
  storeH: 0.4,                   // m, height of the fuel tank's centre
  /* The one-click Hybrid quick pick is the simple kind: the car's computer shares the work, and the
     game counts the fuel and the small battery as one tank. Its efficiency is the engine's times this. */
  simpleEffMul: 1.27314, simpleRegen: 0.5, // simpleEffMul is calibrated so the one-click Hybrid gives its old numbers
};

/* ---------- Electric ----------
   power = the smaller of motor.P and kWh stored × battery.cRate (a small battery can't give power fast enough).
   efficiency = motor.eff × battery.effMul.
   drive = share of tyre grip the driven wheels can use (0.6 for two driven wheels, 0.95 for all four).
   MOTOR: P = most power, kW. F = strongest push from a standstill, N. mass = kg. eff = share of the
   battery's energy that reaches the wheels. regen = share of the braking it catches that goes back
   into the battery. cost = $. */
export const MOTOR = {
  compact: { n: 'Compact motor', P: 70, F: 3500, mass: 55, eff: 0.91, regen: 0.6, drive: 0.6, cost: 3200, hint: 'Small and efficient. Fine for town.' },
  std: { n: 'Standard motor', P: 140, F: 6500, mass: 90, eff: 0.9, regen: 0.65, drive: 0.6, cost: 7000, hint: 'A strong push from a standstill.' },
  perf: { n: 'Performance motor', P: 220, F: 8500, mass: 115, eff: 0.88, regen: 0.65, drive: 0.6, cost: 12000, hint: 'Huge power. Wastes a little more when cruising.' },
  dual: { n: 'Twin motors (AWD)', P: 300, F: 11000, mass: 160, eff: 0.87, regen: 0.7, drive: 0.95, cost: 22000, hint: 'One motor on each axle: all four tyres push, so it launches hardest.' },
};
/* Battery chemistry. mk = kg per kWh for the whole pack, cRate = kW it can give for each kWh stored,
   costPerKWh = $ per kWh. effMul = the motor's efficiency times this (some batteries waste energy as heat),
   regenMul = regen times this (some batteries can't soak up charge fast when you brake). */
export const BATTERY = {
  lead: { n: 'Lead-acid', mk: 28, effMul: 0.85, cRate: 1.5, regenMul: 0.6, costPerKWh: 150, hint: 'Like a starter battery. Very heavy: that is why early electric cars were slow.' },
  sodium: { n: 'Sodium-ion', mk: 9.5, effMul: 0.98, cRate: 4, regenMul: 1, costPerKWh: 75, hint: 'Made with salt instead of lithium. Cheap, but heavier.' },
  lfp: { n: 'LFP (lithium iron)', mk: 8.5, effMul: 1.0, cRate: 5, regenMul: 1, costPerKWh: 95, hint: 'Tough, safe and long-lasting. A bit heavy.' },
  nmc: { n: 'NMC (lithium)', mk: 7, effMul: 1.0, cRate: 7, regenMul: 1, costPerKWh: 130, hint: 'Packs lots of energy into each kilogram.' },
  solid: { n: 'Solid-state', mk: 5, effMul: 1.01, cRate: 8, regenMul: 1, costPerKWh: 350, hint: 'Light and powerful. Still being invented, so very expensive.' },
};
export const EV = { cap: 80, acc: 0.3, storeH: 0.3, price: 0.15 }; // kWh at 100 % on the slider; kW of accessories; battery height (m, low in the floor); $ per kWh from the wall

/* ---------- Hydrogen ----------
   FC_STACK: P = most power, kW. mass = kg. eff = share of the hydrogen's energy that reaches the wheels.
   cost = $. */
export const FC_STACK = {
  s: { n: '80 kW stack', P: 80, mass: 55, eff: 0.57, cost: 19000, hint: 'A small stack. It works hard but stays efficient.' },
  m: { n: '120 kW stack', P: 120, mass: 75, eff: 0.55, cost: 24000, hint: 'The usual size.' },
  l: { n: '160 kW stack', P: 160, mass: 100, eff: 0.53, cost: 31000, hint: 'More power, a little less efficient.' },
};
/* mk = kg per kWh of hydrogen (mostly the tank), storeH = tank height, m */
export const H2_TANK = {
  b350: { n: '350 bar tanks', mk: 0.9, storeH: 0.55, costPerKWh: 18, hint: 'Cheaper, but bulky and heavier.' },
  b700: { n: '700 bar tanks', mk: 0.6, storeH: 0.5, costPerKWh: 30, hint: 'Squeezed twice as hard: lighter and smaller, but pricier.' },
};
/* F = push (N), mass = motor and buffer battery (kg), cap = kWh at 100 % on the slider,
   price = $ per kWh of hydrogen (about $13 a kg) */
export const FC = { F: 5500, mass: 65, regen: 0.45, acc: 0.6, cap: 120, motorCost: 3000, price: 0.40 };


/* ---------- What every car costs before you pick parts ----------
   Seats, glass, lights, wiring, paint, and putting it all together.
   B20: the part prices are checked against about ten real 2026 cars, from a $24,000 Kia to a $240,000
   McLaren (test/prices.test.js), so a car built here costs about what the real one does. */
export const COST = {
  base: 5500,      // $
  panelMul: 2.67,  // a kg of body panel costs this many times a kg of frame: it is pressed, smoothed, painted and fitted
};

/* ---------- Body and frame materials ----------
   size      = (length / MASS.refLength) squared
   body mass = size × (MASS.interior + frame material mul × MASS.frame) + panel material mul × MASS.bodyPerArea × side area
   cost      = costPerKg × the mass of that part (× COST.panelMul for the panels)
   stiff     a stiffer frame lets the suspension do its job: less weight shifts in corners (taken off the suspension's k)
   frame     false if it is too floppy to build a frame from */
export const MATERIAL = {
  steel: { n: 'Steel', mul: 1.0, costPerKg: 5, stiff: 0, frame: true, hint: 'Strong and cheap, but heavy.' },
  hss: { n: 'High-strength steel', mul: 0.88, costPerKg: 7, stiff: 0.01, frame: true, hint: 'A cleverer steel recipe: thinner sheets do the same job.' },
  alu: { n: 'Aluminium', mul: 0.72, costPerKg: 14, stiff: 0.01, frame: true, hint: 'Much lighter. Costs more to make and join.' },
  glass: { n: 'Fibreglass', mul: 0.82, costPerKg: 12, stiff: 0, frame: false, hint: 'Easy to mould into any shape. Too bendy for a frame.' },
  carbon: { n: 'Carbon fibre', mul: 0.55, costPerKg: 150, stiff: 0.03, frame: true, hint: 'Race-car stuff: super light and stiff, super expensive.' },
};

/* Wheels and tyres (WHEEL, TIRE and their parts) are at the end of this file. */

/* ---------- Brakes ----------
   dec   strongest stop, m/s² (also limited by tyre grip: 0.95 × mu × g)
   C     heat capacity, J per °C (bigger = heats up slower)
   k0    cooling while parked, per second;  k1  extra cooling per m/s of speed (air flowing over them)
   mass  kg compared with normal discs, all four (they spin with the wheels);  minRim  smallest rim they fit inside, inches
   fadeStart  °C where this brake starts to fade (if missing: BRAKE_HEAT.fadeStart, 300)
   cost: all four, $ */
export const BRAKE = {
  drum:    { n: 'Drum', dec: 6.5, C: 2200, k0: 0.010, k1: 0.0006, mass: 0, minRim: 13, cost: 600, hint: 'Old-style brakes hidden inside a drum. Cheap, but they trap the heat.' },
  disc:    { n: 'Disc', dec: 9.5, C: 4200, k0: 0.014, k1: 0.0010, mass: 0, minRim: 14, cost: 1200, hint: 'Pads squeeze a spinning disc. Like ABS: the computer never lets the wheels lock.' },
  big:     { n: 'Big vented discs', dec: 11, C: 6500, k0: 0.016, k1: 0.0014, mass: 12, minRim: 18, cost: 2800, hint: 'Thick discs with air channels inside. Soak up lots of heat. Heavier.' },
  ceramic: { n: 'Carbon-ceramic', dec: 12, C: 4000, k0: 0.020, k1: 0.0016, mass: -14, minRim: 19, fadeStart: 650, cost: 11000, hint: 'Supercar brakes: light, and they work even glowing hot.' },
};

/* ---------- Preset bodies ----------  outline points [x, y] in metres, nose on the right.
   wb: the chassis wheelbase the preset picks (CHASSIS.wb; medium if not given) */
export const PRESETS = {
  sedan: { n: 'Sedan', p: [[0.1, 0.25], [0.4, 0.05], [4.0, 0.05], [4.4, 0.25], [4.4, 0.5], [3.5, 0.78], [2.85, 1.33], [1.7, 1.38], [0.8, 1.0], [0.1, 0.8]] },
  // the BMW M3 (2021 to 2027): 4.79 m long and 1.43 m tall
  sports: { n: 'Sports sedan', wb: 'long', p: [[0.02, 0.35], [0.12, 0.12], [0.35, 0], [4.45, 0], [4.7, 0.08], [4.79, 0.3], [4.68, 0.52], [4.3, 0.66], [3.45, 0.8], [2.65, 1.18], [2.3, 1.23], [1.85, 1.22], [1.4, 1.14], [0.7, 0.88], [0.1, 0.86], [0, 0.65]] },
  // a small five-door: short nose, tall cabin, chopped tail
  hatch: { n: 'Hatchback', wb: 'short', p: [[0, 0.3], [0.1, 0.05], [0.3, 0], [3.55, 0], [3.75, 0.1], [3.8, 0.35], [3.68, 0.58], [3.05, 0.8], [2.4, 1.28], [1.9, 1.32], [0.6, 1.24], [0.2, 0.8], [0.02, 0.66]] },
  brick: { n: 'Brick', p: [[0, 0], [4, 0], [4, 1.4], [0, 1.4]] },
  // B13b: a mid-engine wedge with a cabin bubble, tall enough for a seated driver (the old flat wedge had no room for one)
  wedge: { n: 'Wedge', p: [[0, 0], [4.4, 0], [4.4, 0.3], [3.3, 0.6], [2.7, 1.22], [1.9, 1.25], [0, 0.95]] },
  tear: { n: 'Teardrop', p: [[0, 0.5], [0.79, 0.22], [1.68, 0.05], [2.49, 0], [3.19, 0.02], [3.81, 0.12], [4.25, 0.3], [4.3, 0.5], [3.99, 0.8], [3.46, 1.15], [2.75, 1.35], [2.04, 1.38], [1.33, 1.15], [0.62, 0.85], [0.18, 0.62]] },
  // a cab in the middle and an open bed at the back
  pickup: { n: 'Pickup', wb: 'long', p: [[0, 0.15], [0.15, 0], [5.4, 0], [5.55, 0.15], [5.6, 0.7], [5.45, 0.95], [4.3, 1.08], [3.75, 1.62], [3.5, 1.7], [2.3, 1.7], [2.05, 1.62], [1.95, 1.05], [0.03, 1.05]] },
  truck: { n: 'Truck', wb: 'long', p: [[0, 0], [5.6, 0], [5.6, 0.9], [5.2, 1.0], [4.6, 1.05], [4.5, 1.9], [0, 1.9]] }
};

export const COLORS = ['#0b7a9c', '#c8440f', '#d9a400', '#2f8f4e', '#7a5bc7', '#8a97a3'];

/* ---------- Test driver notes ----------
   When each note in the report shows up. Change a number here and the note
   appears for more (or fewer) cars. The note's words live in src/report.js. */
export const NOTES = {
  dragHigh: 0.65,      // Cd above this: "like towing a parachute"
  dragLow: 0.25,       // Cd below this: "very slippery shape"
  brakeHotC: 420,      // °C, brakes hotter than this at their peak get the "scorching hot" note
  brakeHeatShare: 0.6, // brake heat bigger than this share of the air's energy counts as "a lot thrown away"
  heavyKg: 1900,       // kg, cars heavier than this get the "heavy car" note
  loadHeavy: 0.97,     // B22: tyres this loaded (3 % or more grip lost per kilo, about 1,740 kg and up) get the "loaded tyres" note
  loadLight: 1.05,     // B22: tyres this lightly loaded (5 % or more grip gained per kilo, about 1,180 kg and under) get the "light tyres" note
  lowEff: 0.4,         // below this share of energy reaching the wheels, blame the engine's heat
  timid: 0.75,         // boldness below this (75 % of the limit) is a timid driver
  learner: 0.3,        // skill below this (30 %) is a learner driver
  softK: 0.5,          // suspension k above this leans a lot (Comfort)
  stiffK: 0.25,        // suspension k below this keeps the car flat (Race)
  lowCgM: 0.62,        // m, centre of mass below this is "low"...
  lowStoreM: 0.35,     // m, ...when the battery or tank sits lower than this
  highCgM: 0.75,       // m, centre of mass above this is "tall body, high centre of mass"
  hardMu: 0.8,         // tyre grip below this: hard tyres, longer stops
  grippyMu: 1.2,       // tyre grip above this: grippy tyres, more rolling loss
  lagMs: 12,           // m/s (about 43 km/h), turbos that wake up later than this get the "turbo lag" note
  battShortKW: 0.5,    // kW, if the battery gives the motor this much less than it could use, say so
  bigEngineL: 4,       // litres, engines this big or bigger get the "big thirst" note
};

/* ---------- The car summary (on every page) ----------
   Sizes of the little car pictures, in screen pixels, and how long a change shows. */
export const SUMMARY = {
  picW: 280, picH: 100,  // px, the picture in the summary column
  miniW: 64, miniH: 28,  // px, the tiny picture in the bottom bar on a phone
  flashMs: 1500,         // ms, how long "−42 kg" shows beside a number after you change something
};


/* ---------- Suspension parts ----------
   k     = 0.55 − the parts' dk     how much weight shifts in corners (lower grips better)
   kRoll = 0.55 − the parts' dRoll  how much the body leans (lower tips later)
   ride  = bumpiness points: comfort stars = 5 − 2 × total ride points (1 to 5 stars)
   mass kg, cost $ (all four corners) */
export const SUSP_BASE = { k: 0.55, kRoll: 0.55 };
export const RIDE_STARS = {
  max: 5,      // the comfiest ride: 5 stars
  perPoint: 2, // each bumpiness point takes away 2 stars
};
export const SPRINGS = {
  soft:   { n: 'Soft',   dk: 0,    dRoll: 0,    ride: 0,   mass: 0, cost: 600, hint: 'Floats over bumps, leans in bends.' },
  medium: { n: 'Medium', dk: 0.08, dRoll: 0.08, ride: 0.4, mass: 2, cost: 700, hint: 'A bit of both.' },
  stiff:  { n: 'Stiff',  dk: 0.16, dRoll: 0.16, ride: 0.8, mass: 4, cost: 900, hint: 'Flat in bends. You feel every pebble.' },
};
export const DAMPERS = {
  basic:  { n: 'Basic',  dk: 0,    dRoll: 0,    ride: 0,    mass: 0, cost: 900,  hint: 'Lets the car bounce a little.' },
  sport:  { n: 'Sport',  dk: 0.05, dRoll: 0.02, ride: 0.3,  mass: 1, cost: 1400, hint: 'Holds the tyres on the road.' },
  race:   { n: 'Race',   dk: 0.10, dRoll: 0.04, ride: 0.7,  mass: 2, cost: 3500, hint: 'Keeps the tyres pressed down hard. Very firm.' },
  active: { n: 'Active (computer)', dk: 0.08, dRoll: 0.04, ride: -0.3, mass: 8, cost: 4500, hint: 'A computer firms them up in bends and softens them on bumps.' },
};
export const ANTIROLL = {
  none:  { n: 'None',      dk: 0,    dRoll: 0,    ride: 0,   mass: 0, cost: 0,   hint: 'Left and right move on their own.' },
  thin:  { n: 'Thin bar',  dk: 0.04, dRoll: 0.07, ride: 0.3, mass: 3, cost: 400, hint: 'A twisty bar ties left and right together, so the body leans less.' },
  thick: { n: 'Thick bar', dk: 0.09, dRoll: 0.15, ride: 0.5, mass: 6, cost: 600, hint: 'Hardly any lean, so it tips much later.' },
};
/* drop: m lower than standard (negative = raised). Lower cars push less air under them. */
export const RIDE_HEIGHT = {
  raised:  { n: 'Raised 4 cm',  drop: -0.04, ride: -0.3, cost: 600, hint: 'Lift kit: comfy and tough-looking, but the weight sits higher.' },
  std:     { n: 'Standard',     drop: 0,     ride: 0,    cost: 0,   hint: 'The height the factory picked.' },
  lowered: { n: 'Lowered 3 cm', drop: 0.03,  ride: 0.3,  cost: 400, hint: 'Short springs: lower weight, less drag.' },
  slammed: { n: 'Slammed 6 cm', drop: 0.06,  ride: 0.8,  cost: 900, hint: 'Almost scraping. Grips and slips through the air, but ouch.' },
};
export const RIDE_DRAG = 0.002; // Cd change for each cm the car sits lower (more if raised)
/* Parts that hang below the springs don't move when the car is lowered or raised (mass item names). */
export const UNSPRUNG = ['wheels', 'tyres', 'tires', 'brakes', 'suspension'];
export const SUSP_TYPE = {
  parts: { n: 'Springs and dampers', hint: 'The normal kind: pick each part.' },
  coil:  { n: 'Coilovers', mass: 4, cost: 5500, hint: 'Race-style springs you can screw up and down, and set from soft to rock hard.',
           perStiff: { dk: 0.03, dRoll: 0.025, ride: 0.2 }, // per step of the 1–10 stiffness slider
           freeDrop: 0.03,                                   // m: down to 3 cm lower the ride stays the same...
           lowRide: 20 },                                    // ...then this many ride points per m lower (bump stops start to hit)
  air:   { n: 'Air suspension', mass: 25, cost: 7500, hint: 'Air bags instead of springs, with a pump and tank. Super comfy and it sinks low at speed.',
           lowAt: 100, lowDrop: 0.03,                        // km/h, and how far it sinks above that (m)
           firm: { soft: { dk: 0.02, dRoll: 0, ride: -0.4 }, firm: { dk: 0.13, dRoll: 0.10, ride: 0.5 } } },
};
export const AIR_FIRM = { soft: { n: 'Soft', hint: 'Like a sofa. Floats and leans in fast bends.' }, firm: { n: 'Firm', hint: 'Pumped up hard for corners.' } };
/* where Customise starts: the coilover sliders' first settings */
export const SUSP_CUSTOM = {
  stiff: 5,    // coilover stiffness, 1 (soft) to 10 (rock hard)
  drop: 0.03,  // m, coilovers start 3 cm lower than standard
  firm: 'soft',
};

/* quick picks: bundles. These give the old k, kRoll, mass, cost and ride exactly. */
export const SUSP = {
  soft:  { n: 'Comfort', hint: 'Soft springs and no anti-roll bar: comfy, but it leans in bends.', springs: 'soft',   dampers: 'basic', bars: 'none'  },
  sport: { n: 'Sport',   hint: 'Medium springs, sport dampers and a thin bar: good at both.',     springs: 'medium', dampers: 'sport', bars: 'thin'  },
  race:  { n: 'Race',    hint: 'Stiff springs, race dampers and a thick bar: flat and grippy, but bumpy.', springs: 'stiff', dampers: 'race', bars: 'thick' },
};

/* When the suspension notes in the report show up */
export const SUSP_NOTES = {
  slamDrop: 0.06,  // m, a car this much lower than standard counts as "slammed"
  stiffCoil: 8,    // coilover stiffness this high or more counts as "stiff"
  harshStars: 2,   // a ride this many stars or fewer is harsh
};

/* ---------- Wheels ----------  (B04: wheels and tyres)
   A tyre size like 245/40 R19 means: 245 mm wide, the sidewall is 40 % as tall as the tyre is wide,
   and it fits a 19-inch rim. Wheel radius = rim / 2 + sidewall = 19 × 25.4 / 2 + 245 × 0.40 mm.
   Real weights: a 17-inch alloy rim is about 10 kg and its 205/55 tyre about 9 kg, so 19 kg a corner. */
export const RIM_SIZE = { // m: one alloy rim, kg. cost: a set of four alloy rims, $
  14: { m: 7.3, cost: 600 },  15: { m: 8.2, cost: 700 },  16: { m: 9.1, cost: 800 },
  17: { m: 10.0, cost: 900 }, 18: { m: 10.9, cost: 1020 }, 19: { m: 11.8, cost: 1140 },
  20: { m: 12.8, cost: 1270 }, 21: { m: 13.8, cost: 1400 }, 22: { m: 14.8, cost: 1550 },
};
export const RIM_MAT = { // massMul: rim weight × this. costMul: rim price × this
  steel:  { n: 'Steel',  massMul: 1.35, costMul: 0.4, hint: 'Cheap and tough, but heavy.' },
  alloy:  { n: 'Alloy',  massMul: 1.0,  costMul: 1.0, hint: 'Cast aluminium. What most cars have.' },
  forged: { n: 'Forged', massMul: 0.75, costMul: 3,   hint: 'Squeezed under huge pressure: lighter and stronger.' },
  carbon: { n: 'Carbon', massMul: 0.5,  costMul: 9,   hint: 'Feather-light, eye-watering price.' },
};
export const TYRE = {
  inch: 25.4,          // mm in one inch
  kgPerM2: 67,         // kg of tyre per m² of (width × wheel diameter): a 205/55 R17 tyre weighs about 9 kg
  refWidth: 205,       // mm, the width the quick-pick tyres have
  muWidthExp: 0.2,     // grip × (width / 205) ^ 0.2: wider grips a bit more
  crrWidthExp: 0.25,   // rolling resistance × (width / 205) ^ 0.25: wider rolls a bit harder
  dCdPerMm: 0.0001,    // Cd added per mm wider than 205 (fat tyres stick out into the air)
  costWidthExp: 1.5,   // tyre price × (width / 205) ^ 1.5: wide tyres use a lot more rubber
  rMin: 0.26, rMax: 0.45, // m, the wheel radius has to be between these to fit in the wheel arch
  spin: 0.6,           // a wheel spins as well as rolls, so each kg lighter or heavier than a normal alloy
                       // wheel counts as 1.6 kg when speeding up or braking
};
export const TYRE_WIDTHS = [155, 175, 195, 205, 225, 245, 275, 305, 335]; // mm, the tyre widths you can buy
/* Sidewall (aspect): how tall the sidewall is, as a % of the tyre's width.
   mu: grip ×. spin: added to the spin limit (a tall sidewall bends and warns you first).
   ride: bumpiness points (more = harsher). costMul: tyre price × this (low-profile tyres are dearer). */
export const ASPECT = {
  30: { mu: 1.04, spin: -0.12, ride: 0.5,  costMul: 1.5,  hint: 'Rubber band tyre: sharp, harsh, and it lets go suddenly.' },
  35: { mu: 1.03, spin: -0.09, ride: 0.4,  costMul: 1.35, hint: 'Very low profile: sharp steering, hard ride.' },
  40: { mu: 1.02, spin: -0.06, ride: 0.3,  costMul: 1.2,  hint: 'Sports car look.' },
  45: { mu: 1.01, spin: -0.03, ride: 0.2,  costMul: 1.1,  hint: 'A little sporty.' },
  50: { mu: 1.0,  spin: 0,     ride: 0,    costMul: 1,    hint: 'Normal road tyre.' },
  55: { mu: 1.0,  spin: 0,     ride: 0,    costMul: 1,    hint: 'Normal family car.' },
  60: { mu: 1.0,  spin: 0.03,  ride: -0.1, costMul: 1,    hint: 'A bit softer over bumps.' },
  65: { mu: 1.0,  spin: 0.05,  ride: -0.2, costMul: 1,    hint: 'Soft and forgiving.' },
  70: { mu: 0.98, spin: 0.08,  ride: -0.3, costMul: 1,    hint: 'Tall soft sidewall: comfy, and it warns you before it slides.' },
};
/* ---------- Tyre compounds ----------  (the Tyres quick picks; hard, std and grip keep their old numbers)
   mu: grip (1.0 = a normal road tyre on dry tarmac). crr: rolling resistance (lower rolls easier).
   cost: a set of four 205 mm tyres, $. life: km before they're worn out. massMul: tyre weight × this.
   ride: bumpiness points (more = harsher). */
export const TIRE = {
  hard:      { n: 'Eco',        mu: 0.75, crr: 0.008, cost: 500,  life: 80000, massMul: 1,    ride: 0,   hint: 'Hard rubber that rolls easily. Saves energy, slides early.' },
  allseason: { n: 'All-season', mu: 0.92, crr: 0.010, cost: 550,  life: 60000, massMul: 1.05, ride: 0,   hint: 'Grips in rain and snow too. On this dry track, a bit less grip.' },
  std:       { n: 'Standard',   mu: 1.0,  crr: 0.011, cost: 600,  life: 50000, massMul: 1,    ride: 0,   hint: 'An ordinary road tyre: fair grip, fair rolling, lasts years.' },
  grip:      { n: 'Sport',      mu: 1.3,  crr: 0.016, cost: 900,  life: 25000, massMul: 1,    ride: 0,   hint: 'Softer, stickier rubber. Corners faster, costs energy to roll.' },
  semi:      { n: 'Semi-slick', mu: 1.42, crr: 0.019, cost: 1600, life: 8000,  massMul: 1.05, ride: 0.2, hint: 'Track-day tyre with hardly any tread. Wears fast.' },
  slick:     { n: 'Full slick', mu: 1.65, crr: 0.024, cost: 2800, life: 150,   massMul: 1.1,  ride: 0.3, hint: 'Race tyre, no tread at all. Huge grip, gone in 150 km.' },
};
/* Wheel quick picks: sizes chosen so the radius matches the old 0.28 / 0.33 / 0.40 m wheels */
export const WHEEL = {
  s: { n: 'Small',  rim: 14, width: 205, aspect: 50, hint: '205/50 R14' },
  m: { n: 'Medium', rim: 17, width: 205, aspect: 55, hint: '205/55 R17' },
  l: { n: 'Large',  rim: 21, width: 205, aspect: 65, hint: '205/65 R21' },
};
/* When the wheel and tyre notes show up in the report */
export const WHEEL_NOTES = {
  wearUSD: 20,     // $, tyre wear bigger than this in one drive gets the "rubber" note
  tipMu: 1.2,      // tyre grip above this, on a car that tips before it slides, blames the tyres
};
/* ---------- The report card (A to F) ----------
   After every drive the car gets seven grades. Each one comes from two hidden
   standard tests of the same car with the same driver: a cruise at 90 km/h
   and a time trial. So the card grades the car, not the kind of drive you picked.
   Each list of cuts is [A, B, C, D]: beat the first number for an A, and so on.
   Miss all four and it's an F. Scores: A = 4, B = 3, C = 2, D = 1, F = 0. */
export const GRADES = {
  cruiseKmh: 90,       // km/h, the speed of the hidden cruise test (Efficiency and Range)
  dt: 0.02,            // s, the hidden tests step the physics this often, like the test drive does
  speed: [100, 110, 120, 132],          // s on the time trial, lower is better (slower, or not finishing, is F)
  handling: [1.15, 0.95, 0.80, 0.60],   // g of sideways push before it slides or tips, higher is better
  efficiency: [175, 240, 310, 800],     // Wh per km at 90 km/h, lower is better
  range: [350, 250, 180, 110],          // km on a full load at 90 km/h, higher is better
  cost: [25000, 35000, 50000, 80000],   // $ for the car, lower is better
  /* Safety starts at A and drops one letter per warning. 4 warnings, or any roll, spin or crash, is F. */
  safety: [0, 1, 2, 3],                 // warnings for A, B, C, D
  tipRatio: 1.2,       // a car that tips before 1.2 × the push that makes it slide is "tippy"
  weakBrakes: 8,       // m/s², brakes that stop slower than this are "weak"
  hotBrakesC: 420,     // °C, brakes hotter than this in the time trial start to fade
  /* Comfort points: springs, a quiet power system, and the size of the car and wheels. */
  comfort: [8, 6, 4, 3],                // comfort points for A, B, C, D
  perStar: 1,          // points per ride-comfort star (Comfort suspension has 5 stars)...
  starBase: 1,         // ...plus this many, so Comfort 5 stars = 6 points, Sport 3 = 4, Race 1 = 2, as before
  quiet: { ev: 2, h2: 2, hybrid: 1, ice: 0 }, // points for a quiet power system: electric motors hum, engines roar
  heavyKg: 1800,       // kg, cars this heavy or heavier float over bumps...
  heavyBonus: 1,       // ...and get this many extra points
  bigWheelM: 0.40,     // m, wheels this big (radius) or bigger have thin tyre walls...
  bigWheelLoss: 1,     // ...and lose this many points
  /* The overall grade is the average score of all seven. */
  overall: [3.25, 2.4, 1.7, 1.0],       // average score for A, B, C, D
  failCap: 1,          // if a drive doesn't end with a safe stop, the overall is at most a D (score 1)
  /* Real cars to compare with, so the numbers mean something. */
  compare: {
    evWhkm: 160,       // Wh per km, a family electric car at motorway speed
    petrolWhkm: 600,   // Wh per km, the fuel a petrol family car burns at motorway speed
    familyCost: 30000, // $, about what a new family car costs
  },
};

/* What kind of car is it? The first one that matches wins.
   g: the grades ({ speed: { score }, … }, 4 = A ... 0 = F), c: the car, t: { failed } (true if any drive rolled, spun or crashed). */
export const SCORE = { A: 4, B: 3, C: 2, D: 1, F: 0 }; // points for each letter
export const PERSONAS = [
  { n: 'Crash-test dummy', hint: "Exciting, but it didn't make it round in one piece.", when: (g, c, t) => t.failed },
  { n: 'Supercar', hint: 'Blisteringly fast, and priced like it.', when: g => g.speed.score === SCORE.A && g.cost.score <= SCORE.D },
  { n: 'Go-kart', hint: 'Light, sharp and every bump hurts.', when: (g, c) => c.m < 1200 && g.handling.score >= SCORE.B && g.comfort.score <= SCORE.D }, // under 1200 kg
  { n: 'Muscle car', hint: 'Fast in a straight line, and very thirsty.', when: g => g.speed.score >= SCORE.B && g.efficiency.score === SCORE.F },
  { n: 'Hot hatch', hint: 'Quick, and you can afford it.', when: g => g.speed.score >= SCORE.B && g.cost.score >= SCORE.B },
  { n: 'Eco commuter', hint: "Sips energy. Nobody's in a hurry.", when: g => g.efficiency.score === SCORE.A && g.speed.score <= SCORE.C },
  { n: 'Tank', hint: 'Huge and heavy. It gets there\u2026 eventually.', when: (g, c) => c.m >= 2000 && g.speed.score <= SCORE.D }, // 2000 kg or more
  { n: 'Limousine', hint: 'Smooth, quiet and very expensive.', when: g => g.comfort.score === SCORE.A && g.cost.score <= SCORE.D },
  { n: 'Sofa on wheels', hint: 'Soft and comfy, like a sofa.', when: g => g.comfort.score === SCORE.A },
  { n: 'Road tripper', hint: 'Goes and goes without a refill.', when: g => g.range.score === SCORE.A },
  { n: 'Gas guzzler', hint: 'Most of the fuel leaves as heat.', when: g => g.efficiency.score === SCORE.F },
  { n: 'Barn door', hint: 'The air hates this shape.', when: (g, c) => c.Cd >= 0.7 }, // drag coefficient 0.7 or more
  { n: 'Family car', hint: 'Does everything pretty well.', when: g => ['speed', 'handling', 'efficiency', 'range', 'comfort'].every(k => g[k].score === SCORE.B || g[k].score === SCORE.C) },
  { n: 'All-rounder', hint: 'A bit of everything.', when: () => true },
];

/* ---------- Aero parts (B05) ----------
   dCd: change to drag. ClA: downforce area, m². Downforce N = ½ × air density × ClA × speed².
   At 150 km/h, ClA 1.0 pushes down with about 1,040 N, like 106 kg sitting on the car, but weighing nothing.
   mass: kg. cost: $. */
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
/* where aero parts sit and when the report talks about them */
export const AERO_FIT = {
  bootH: 0.8,        // aero parts sit this share of the way up the body (about boot height), for the centre of mass
  specKmh: 150,      // km/h, the spec sheet says how hard the parts push down at this speed
  noteKg: 10,        // kg, the report mentions downforce only if it was worth at least this much at the fastest bend
  cornerFloor: 0.2,  // the driver's corner-speed sum never lets downforce more than about double the speed (keeps the maths safe)
  cornerSteps: 40,   // B22: with downforce, the driver finds the corner speed by halving the guess this many times (more = more exact)
};
/* ---------- Stability control (ESC) ----------
   While the car slides (asking the tyres for more grip than they have), ESC cuts the power
   and brakes: extra brake force = mass × (sideways need − grip) × brake, N.
   spinAdd: how much further past the grip limit the car can go before it spins (0.25 = 25 % more).
   mass in kg, cost in $. */
export const ESC = { n: 'Stability control (ESC)', spinAdd: 0.25, brake: 1.0, mass: 1, cost: 400, hint: 'A computer that brakes single wheels to stop a slide turning into a spin.' };

/* ---------- Roll cage ----------
   mass: kg of steel tubes. hShare: they sit this share of the way up the body (0.8 = near the roof).
   stiff: how much flatter the stiffer frame keeps the car (taken off the suspension's k, like carbon). cost in $. */
export const CAGE = { n: 'Roll cage', mass: 40, hShare: 0.8, stiff: 0.03, cost: 3000, hint: 'Steel tubes round the driver. Safe if you roll, and stiffer, but heavy and high up.' };

/* ---------- Comfort extras ----------
   mass in kg, cost in $. acc: extra power the accessories use all the time, kW.
   ride: bumpiness points (negative = comfier; see RIDE_STARS for how points become stars). */
export const COMFORT = {
  ac:    { n: 'Air conditioning', mass: 22, acc: 1.0, ride: 0,    cost: 1500, hint: 'Cool air, but the pump runs all the time: 1 kW.' },
  luxury: { n: 'Luxury cabin',    mass: 150, acc: 0.2, ride: -0.1, cost: 3000, hint: 'Big powered seats, thick glass, screens and lots of speakers. Lovely, but it weighs as much as two grown-ups.' },
  quiet: { n: 'Sound deadening',  mass: 25, acc: 0,   ride: -0.3, cost: 800,  hint: 'Thick mats under the carpet. Quieter and smoother, heavier.' },
};

/* ---------- Where the extras sit ----------
   hShare: the ESC box, the AC and the mats sit this share of the way up the body (0.5 = halfway). */
export const EXTRAS = { hShare: 0.5 };

/* ---------- Badges (B11) ----------
   Goals to aim for. Each badge is one line: id, n (its name), icon, hint (the challenge, in kid words)
   and when(r), which says if a car earned it. r = { c, cruise, trial, card, run }:
     c      the car (cost in $, m in kg, Cd)
     cruise the hidden 90 km/h cruise test (whkm: Wh per km, range: km)
     trial  the hidden time trial (finishT: s, climbWh: Wh used to climb the hill)
     card   the report card: card.g.comfort.score and so on, card.score for the overall (A = 4 … F = 0)
     run    your own test drive (or null)
   test (optional): which hidden test earns it, 'trial' or 'cruise', so the banner can say "on the time trial".
   Adding a badge is one more line. Every badge must be earnable, and the default car earns none. */
export const { A, B, C, D, F } = SCORE; // grade points, so conditions read like "comfort is A"
export const ok = o => !!o && o.kind === 'stopped'; // the drive ended with a safe stop
export const BADGES = [
  { id: 'cheapFast', test: 'trial', n: 'Cheap and fast', icon: '\u{1F4B8}', hint: 'A lap in 106 s or less, on a car costing $28,000 or less.',
    when: r => ok(r.trial) && r.trial.finishT <= 106 && r.c.cost <= 28000 },
  { id: 'cheapEco', test: 'cruise', n: 'Cheap and efficient', icon: '\u{1FA99}', hint: 'Cruise on 180 Wh per km or less, on a car costing $25,000 or less.',
    when: r => ok(r.cruise) && r.cruise.whkm <= 180 && r.c.cost <= 25000 },
  // Comfort A needs a quiet power system or a heavy car: an engine-only car can't get it, so think electric, hydrogen or a big heavy hybrid
  { id: 'luxury', n: 'Luxury liner', icon: '\u{1F48E}', hint: 'Build a car costing $150,000 or more with an A for comfort, and finish both tests.',
    when: r => r.c.cost >= 150000 && r.card.g.comfort.score === A && ok(r.cruise) && ok(r.trial) },
  { id: 'feather', test: 'trial', n: 'Featherweight', icon: '\u{1FAB6}', hint: 'Build a car lighter than 900 kg that finishes the time trial.',
    when: r => r.c.m < 900 && ok(r.trial) },
  { id: 'goat', test: 'trial', n: 'Mountain goat', icon: '\u{1F410}', hint: 'A lap in 105 s or less, using 490 Wh or less to climb the hill. Light cars climb cheaply.',
    when: r => ok(r.trial) && r.trial.finishT <= 105 && r.trial.climbWh !== null && r.trial.climbWh <= 490 },
  { id: 'daily', n: 'Daily driver', icon: '\u{1F697}', hint: 'Get an A for comfort and at least a B for handling, efficiency, range and cost.',
    when: r => r.card.g.comfort.score === A && [r.card.g.handling, r.card.g.efficiency, r.card.g.range, r.card.g.cost].every(g => g.score >= B) },
  { id: 'glass', test: 'trial', n: 'Glass cannon', icon: '\u{1F4A5}', hint: 'A lap in 105 s or less, with a D or F for safety. Fast but fragile!',
    when: r => ok(r.trial) && r.trial.finishT <= 105 && r.card.g.safety.score <= D },
  { id: 'brick', test: 'trial', n: 'Brick that flies', icon: '\u{1F9F1}', hint: 'A lap in 105 s or less with a boxy body (drag Cd 0.75 or more).',
    when: r => r.c.Cd >= 0.75 && ok(r.trial) && r.trial.finishT <= 105 },
  { id: 'eco', test: 'cruise', n: 'Eco star', icon: '\u{1F331}', hint: 'Cruise at 90 km/h on 160 Wh per km or less.',
    when: r => ok(r.cruise) && r.cruise.whkm <= 160 },
  // 99 s, not 105: slick tyres alone on the default car already do 100.3 s, and one click shouldn't earn a badge
  { id: 'quick', test: 'trial', n: 'Quick lap', icon: '\u23F1\uFE0F', hint: 'Finish the time trial in 99 s or less.',
    when: r => ok(r.trial) && r.trial.finishT <= 99 },
  { id: 'demon', test: 'trial', n: 'Speed demon', icon: '\u{1F525}', hint: 'Finish the time trial in 97 s or less.',
    when: r => ok(r.trial) && r.trial.finishT <= 97 },
  { id: 'carpet', test: 'trial', n: 'Magic carpet', icon: '\u{1F9DE}', hint: 'Get an A for comfort and a lap in 106 s or less.',
    when: r => r.card.g.comfort.score === A && ok(r.trial) && r.trial.finishT <= 106 },
  { id: 'hauler', test: 'cruise', n: 'Long hauler', icon: '\u{1F69A}', hint: 'Go 380 km or more on a full load at 90 km/h.',
    when: r => ok(r.cruise) && r.cruise.range >= 380 },
  { id: 'top', n: 'Top of the class', icon: '\u{1F393}', hint: 'Get an A overall on the report card.',
    when: r => r.card.score === A },
  { id: 'roly', n: 'Roly-poly', icon: '\u{1F643}', hint: 'Roll a car over. Failing is part of the fun!',
    when: r => [r.cruise, r.trial, r.run].some(o => o && o.kind === 'rolled') },
];

/* ---------- The speed trace and the energy bars (the report's pictures) ---------- */
export const TRACE_EVERY_M = 10; // m, the speed trace writes down the car's speed once every 10 metres
export const TRACE = {
  topKmh: 170,  // km/h, the speed trace is this tall unless a car goes faster
};
export const ENERGY_BARS = {
  growth: 2,    // when a part of the energy bar grew more than 2 times since the last run, say which one grew most
  insidePx: 70, // px, a slice of the bar this wide (or wider) has its name inside; thinner slices get it underneath
};

/* ---------- Real cars to compare with (the report's efficiency scale) ----------
   A real family EV on a normal road uses about 160 Wh per km; a petrol car at 7 L per 100 km burns about 620.
   Our course is hilly with ten corners, so every car uses more here. */
export const REF = {
  evWhkm: [150, 200],     // Wh per km, the range real family electric cars use on a normal road
  petrolWhkm: [600, 800], // Wh per km, the fuel real petrol family cars burn on a normal road
  scaleWhkm: 1200,        // Wh per km, the efficiency scale runs from 0 to here...
  scaleRoom: 1.1,         // ...or to 1.1 times your car's number, if your car uses more than that
};
export const LOG = {
  minWhkmM: 1000, // m, a drive shorter than 1 km is too short for a fair Wh per km, so the run log shows a dash
};

/* ---------- Brake cooling ducts (B06) ----------
   k1Mul: the cooling from moving air (BRAKE k1) is multiplied by this.
   dCd: extra drag (added to Cd). cost in $. */
export const BRAKE_DUCTS = { n: 'Cooling ducts', k1Mul: 1.6, dCd: 0.004, cost: 400, hint: 'Pipes that blow cold air onto the brakes. A little extra drag.' };


/* ---------- Chassis (B13a) ----------
   Where the wheels are, and how a car behaves when its weight sits more on one end.
   wf = the share of the car's weight on the front wheels (0.5 = half and half). */
export const CHASSIS = {
  /* Wheelbase: the distance between the front and back axles, m.
     spin: added to CORNER.spinAt. A long car is calmer when it slides; a short one snaps round sooner. */
  wb: {
    short: { n: 'Short', m: 2.4, spin: -0.05, hint: 'Wheels close together: nimble, but it snaps round sooner when it slides.' },
    medium: { n: 'Medium', m: 2.7, spin: 0, hint: 'The usual distance between the axles.' },
    long: { n: 'Long', m: 3.0, spin: 0.05, hint: 'Wheels far apart: calm and steady when it slides, and room for a big engine.' },
  },
  /* Track: the distance between the left and right wheels, m. The body's mass and the car's front area
     grow with it (times track / normal track). cost: extra $ (a narrow car saves a little). */
  track: {
    narrow: { n: 'Narrow', m: 1.45, cost: -300, hint: 'Light and slips through the air, but it tips over sooner.' },
    normal: { n: 'Normal', m: 1.6, cost: 0, hint: 'The usual width.' },
    wide: { n: 'Wide', m: 1.75, cost: 800, hint: 'Grips and resists tipping, but it is heavier and pushes more air.' },
  },
  refTrack: 1.6,     // m, the track the body mass and front area are measured at
  /* Balance: inside this band (0.40 to 0.60 on the front) the car uses all four tyres' grip.
     Past it, the busier end's tyres give up first. */
  balanceBand: 0.10, // how far from 50/50 the weight can be before it matters (0.10 = 40 % to 60 % front)
  balanceLoss: 2.0,  // grip lost for each bit past the band: 63 % front loses about 6 % grip
  spinPerEx: 4,      // nose-heavy cars spin later (spinAt goes up), tail-heavy ones sooner, by this × how far past the band
  scrubPerEx: 5,     // nose-heavy cars scrub more speed when they slide (they plough wide); tail-heavy ones less
  minScrubMul: 0.5,  // a tail-heavy car still scrubs at least half as much as a balanced one
  minSpinAt: 1.05,   // the balance and wheelbase never bring the spin limit below this: the tyres must at least slide a bit (105 % of their grip) before it spins
  launchCap: 0.95,   // the driven wheels can never use more than this share of the tyres' grip to push
  /* Where the heavy parts sit, m */
  tankRear: 0.4,     // fuel tank ahead of the rear axle, for front engines
  tankFront: 0.3,    // fuel tank behind the front axle, for mid and rear engines
  /* The driver's seat, m. It must clear the engine by seatGap. */
  seatBack: 0.45,    // the seat back (leaning back, with its padding) reaches this far behind the driver's hip
  seatFront: 0.25,   // the seat cushion reaches this far ahead of the hip
  legs: 0.9,         // the driver's feet reach this far ahead of the hip
  seatGap: 0.1,      // the gap between the seat and the engine
  /* The engine block's length from its picks (B13b draws the same box).
     s = cube root of (litres per cylinder / refLPerCyl); cylinder pitch = pitch × s.
     length: inline base + n × pitch; V or flat base + n/2 × pitch. Sideways engines show their width instead. */
  eng: {
    refLPerCyl: 0.5,   // litres per cylinder of a "normal size" cylinder
    pitch: 0.09,       // m, the length each cylinder takes in a row
    inlineBase: 0.2,   // m, the ends of an inline block (timing belt, flywheel)
    vBase: 0.25,       // m, the ends of a V or flat block
    width: { i: 0.55, v: 0.70, f: 0.85 }, // m (× s), how wide the block is: inline, V, flat
    gearbox: 0.3,      // m of gearbox behind an engine that sits lengthways
  },
  launchNoteWf: 0.45,  // rear-drive cars with at most this share of weight on the front get the "great launch" note
};

/* ---------- Engine or motor position (B13a) ----------
   for: the power types it suits (ice = gas or diesel engine). drive: the wheels that push.
   hip: the driver's hip behind the front axle, m.
   eng: where the engine goes: axle it is measured from, how far ahead of it (m, minus = behind),
     and whether that is the block's centre or its front edge.
   tank: the fuel tank sits near the 'rear' axle or the 'front' axle ('mid' = mid-wheelbase).
   kg: extra mass (a prop shaft, a subframe), cost: extra $ (a mid engine needs its own frame, cooling
   and gearbox, which is a big part of why a Corvette costs more than a Mustang). */
export const MOUNT = {
  frontF: { n: 'Front engine, sideways', for: ['ice', 'hybrid'], drive: 'front', hip: 1.35, eng: { axle: 'front', at: 0.1, edge: 'centre' }, sideways: true, tank: 'rear', kg: 0, cost: 0,
    hint: 'Engine turned sideways over the front wheels, which usually do the pushing. Roomy and cheap, but the nose is heavy.' },
  frontR: { n: 'Front engine, lengthways', for: ['ice', 'hybrid'], drive: 'rear', hip: 1.40, eng: { axle: 'front', at: 0.15, edge: 'front' }, tank: 'rear', kg: 15, cost: 1500,
    hint: 'Engine pointing forwards, and a shaft sends the power to the back wheels. The classic sports-car layout.' },
  mid: { n: 'Mid engine (behind the driver)', for: ['ice', 'hybrid'], drive: 'rear', hip: 0.95, eng: { axle: 'rear', at: 0.45, edge: 'centre' }, tank: 'front', kg: 10, cost: 15000,
    hint: 'Engine right behind your seat. The best balance and a strong launch, but no back seat and it costs more.' },
  rear: { n: 'Rear engine (behind the back wheels)', for: ['ice', 'hybrid'], drive: 'rear', hip: 1.30, eng: { axle: 'rear', at: 0.05, edge: 'front' }, tank: 'front', kg: 0, cost: 2000,
    hint: 'Engine behind the back wheels. Launches brilliantly, but the heavy tail can swing round in corners.' },
  motorR: { n: 'Motor at the back, battery in the floor', for: ['ev', 'h2'], drive: 'rear', hip: 1.25, eng: { axle: 'rear', at: 0, edge: 'centre' }, tank: 'mid', kg: 0, cost: 0,
    hint: 'Electric motors are small, so the battery under the floor sets the balance.' },
  motorF: { n: 'Motor at the front, battery in the floor', for: ['ev', 'h2'], drive: 'front', hip: 1.25, eng: { axle: 'front', at: 0, edge: 'centre' }, tank: 'mid', kg: 0, cost: 0,
    hint: 'Electric motors are small, so the battery under the floor sets the balance.' },
  motorAWD: { n: 'A motor at each end', for: ['ev'], drive: 'all', hip: 1.25, eng: { axle: 'both', at: 0, edge: 'centre' }, tank: 'mid', kg: 0, cost: 0, awd: true,
    hint: 'Twin motors: one on each axle, so all four wheels push. Set by the motor pick.' },
};

/* ---------- Hard points (B13b) ----------
   The solid things inside the car that the body you draw has to wrap around.
   Metres: x forward from the back axle, y up from the ground.
   If your drawing cuts into one, the line is pushed out to clear it. */
export const HARD = {
  margin: 0.05,      // m, the gap the body must leave around every hard point (5 cm)
  step: 0.05,        // m, the outline is checked every 5 cm along the car
  endRound: 0.1,     // m, how far a rounded end sticks out where the body had to grow past your line
  glowS: 1.5,        // s, how long the pushed-out parts of the line glow
  /* The driver: everyone gets one */
  hip: 0.40,         // m, the driver's hip above the ground (sitting on the seat)
  head: 0.85,        // m, the top of the head above the hip
  headBack: 0.3,     // m, the head and back reach this far behind the hip
  legs: 0.9,         // m, the knees and dashboard reach this far ahead of the hip
  knee: 0.55,        // m, the knees and dashboard above the ground
  /* Electric cars: the battery is a flat slab under the floor, between the wheels */
  slabEnd: 0.1,      // m, the slab stops this far inside each axle
  slabBase: 0.08,    // m, the slab's thickness with no battery cells (case and cooling)
  slabKWhPerM: 600,  // kWh per metre of slab height: 64 kWh adds about 11 cm
  /* Hybrid battery: a small box under the back seat */
  hybL: 0.4, hybH: 0.2, // m, length and height
  /* Fuel tank on the floor: (tankBase + kWh / tankKWhPerM) long, tankH tall */
  tankBase: 0.3, tankKWhPerM: 400, tankH: 0.25, // m, kWh per m of length, m
  /* Hydrogen: a long tank in a tunnel down the middle, and a round tank over the back axle */
  h2TunnelL: 1.2, h2TunnelH: 0.3, // m
  h2Round: { b350: 0.50, b700: 0.40 }, // m across: 350 bar needs a bigger tank for the same hydrogen
  h2RoundY: 0.55,    // m, the round tank's centre above the ground
  motorD: 0.3,       // m across, an electric motor (it sits inside the wheel, so it never pushes the body)
  /* Engine block height = factor × s (s grows with the size of each cylinder, see CHASSIS.eng) */
  engH: { i: 0.65, v: 0.55, f: 0.40 }, // inline engines are tall; flat ones lie down
};

/* ---------- Horsepower and torque (for showing only; the physics uses kW and N) ----------
   Car magazines in the US quote power in horsepower and twist in pound-feet, so we show both. */
export const UNITS = {
  hpPerKW: 1.341,     // 1 kW is about 1.34 horsepower
  lbftPerNm: 0.7376,  // 1 newton-metre of twist is about 0.74 pound-feet
};
export const TORQUE = {
  NmPerL: 100,        // N·m of twist per litre from a normal engine with no turbo (a 2.0 L makes about 200)
  motorNmPerKW: 2,    // N·m per kW for an electric motor: they twist hard from a standstill
};

/* ---------- "What if…?" under the report (B14) ----------
   Two pictures: the power it takes to keep going at each speed, and the energy per km
   if you change one thing. The second one quietly drives copies of your car. */
export const WHATIF = {
  powerTopKmh: 160,   // km/h, the power chart goes at least this fast (further if your car's top speed is higher)
  powerMaxKmh: 400,   // km/h, but never further than this, even for a rocket
  powerHeadroom: 1.15, // the power chart's top is 15 % above the biggest number on it, so lines don't touch the edge
  speeds: [30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140], // km/h, the cruise speeds the what-if chart tries
  massKg: [-400, -200, 0, 200, 400], // kg, weight taken off or added (like sandbags) to see what mass costs
  minKg: 200,         // kg, the lightest the what-if will make a car (lighter than this isn't a car)
  cds: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9], // drag numbers (Cd) the what-if tries, as slippery as a fish to as draggy as a box
  chartH: 220,        // px, how tall each chart is drawn
  phoneW: 480,        // px, charts narrower than this use shorter labels
};

/* ---------- B18: the screen (layout only; nothing here changes the physics) ---------- */
export const SCREEN = {
  wideFromPx: 940,      // px, from this window width the car summary is a column at the side (styles.css uses the same width)
  labelPx: 11,          // px, the drive scene, track strip and speed trace keep their small labels at least this big on screen
  thinLabelsPx: 560,    // px, a speed trace narrower than this on screen labels only the slowest corner (the strip shows every other corner number)
};

/* ---------- B16 saves: autosave and "My cars" ---------- */
export const SAVES = {
  slots: 6,       // how many cars fit in "My cars"
  autoMs: 800,    // ms: after you stop changing things, the car is saved this long later (0.8 s)
  nameMax: 30,    // the longest name a saved car can have, in letters
  roundPx: 10,    // a drawing's points are kept to 1/10 of a stage pixel (1 mm), so a saved car stays small
  picW: 160, picH: 64, // px, the little picture of each saved car
  undoMs: 10000,  // ms: after Start over, the Undo button waits 10 s (or until you change something)
};

/* ---------- B21: which wheels push (front, rear or all four) ----------
   All-wheel drive (4WD) sends some of the engine's push to every wheel through a transfer box, an extra shaft
   and a small gearbox at the other axle (a differential: it lets the left and right wheels turn at different speeds in a bend). All four tyres push, so it launches harder and pulls out of bends better.
   The price: more weight, more money, and a little energy lost turning the extra gears.
   Electric cars get all-wheel drive from Twin motors on the Power page (MOTOR.dual). */
export const DRIVE = {
  pick: { // the buttons on the Chassis page
    front: { n: 'Front-wheel drive', hint: 'The front wheels pull the car along. Needs the engine (or motor) at the front.' },
    rear: { n: 'Rear-wheel drive', hint: 'The back wheels push. Speeding up squashes the back tyres down, so they grip better.' },
    all: { n: 'All-wheel drive', hint: 'All-wheel drive (4WD): all four tyres push, so it launches hardest. Heavier, costs more, and the extra gears waste a little energy.' },
  },
  /* An engine or hybrid car: transfer box, shaft and a small gearbox at the other axle.
     A front engine pointing forwards (Front engine, lengthways) still pays its own 15 kg and $1,500 for the shaft to the back:
     real AWD cars built like that (Audi quattro, BMW xDrive) have that shaft, and add a second one to the front. */
  awd: {
    share: 0.9,     // all four tyres can use 90 % of their grip to push (two driven wheels: about 60 %)
    latBonus: 0.02, // +2 % grip in bends: the push is split four ways, so each tyre has more left for turning
    kg: 70,         // kg, the transfer box, the extra shaft and the small gearbox at the other axle (a real set weighs 60 to 80 kg)
    h: 0.3,         // m, it sits low, about as high as the wheel centres
    xShare: 0.6,    // where it sits: 60 % of the way from the back axle to the front (the gearbox at the front axle pulls it forward)...
    xShareSideways: 0.4, // ...but a sideways front engine already drives the front, so its extra gearbox sits at the back axle: 40 %
    spin: 8,        // kg: the extra shafts spin, so speeding up feels like 8 kg more of spinning wheel
    effMul: 0.97,   // 3 % more of the engine's push is lost in the extra gears
    cost: 2300,     // $, what the all-wheel-drive version of a real car costs extra (BMW xDrive, Mercedes 4MATIC: about $2,000 to $2,500). Same scale as B20 (market prices).
  },
  /* A hydrogen car: a second small motor on the other axle (no shaft needed, just wires) */
  h2: {
    share: 0.9,     // like above: all four tyres push
    latBonus: 0.02, // +2 % grip in bends
    kg: 45,         // kg, the second motor and its electronics
    h: 0.3,         // m, it sits low, between the wheels
    spin: 3,        // kg of extra spinning mass: a small motor's rotor
    effMul: 0.98,   // 2 % more lost: two motors working part-time waste a bit more than one
    cost: 3000,     // $, a second small motor and its electronics (the same as the first motor, FC.motorCost). Same scale as B20 (market prices).
  },
  noteS: 0.1,       // s, say how much faster (or slower) AWD made the 0-100 only when it changed by at least this much
  noteWh: 1,        // Wh, say what the extra gears used on the cruise only when it was at least this much
};

/* ---------- B19 edit: changing the body's outline with dots ---------- */
export const EDIT = {
  maxDots: 24,      // a new drawing keeps at most this many dots (a finger line has 50 to 150 points: too many to grab)
  minDots: 6,       // a body keeps at least this many dots (or as many as it started with, if fewer: the brick has 4)
  simplifyPx: 2,    // px on the stage (2 cm): dropping a dot may move the line this little, or more if there are too many dots
  longPressMs: 500, // ms: hold your finger on a dot this long (half a second) and it is removed
  undo: 30,         // Undo remembers this many outlines
  hitTouchPx: 44,   // px on the screen: how close your finger must be to grab a dot (a 44 px square around it)
  hitMousePx: 24,   // px on the screen: the same for a mouse, which points more exactly
  segHitPx: 12,     // px on the screen: how close to the line a double-click must be to add a dot there
  dotPx: 7,         // px on the screen: how big a dot looks
  doubleMs: 400,    // ms: two clicks or taps closer together than this are a double-click
  slopPx: 6,        // px on the screen: a finger can wobble this much and still count as holding still
  shrinkMs: 200,    // ms: a removed dot shrinks away for this long
  tolStep: 1.25,    // if a drawing still has too many dots, the 2 cm above is raised by a quarter and tried again
  maxAddMul: 1.5,   // you can add dots up to this many times maxDots (24 × 1.5 = 36)
};

/* ---------- B17 challenges: set tasks with 1 to 3 stars ----------
   Each challenge hands you a car (start: the fields that differ from the default car), a goal and some rules to keep.
   It is checked on one of the two hidden tests (test: 'trial', 'cruise', or 'both' for the report card).
   r is the badges' { c, cruise, trial, card, run } plus st (the car's settings when it ran) and lab (the lab sedan's price, $).
   score(r): the number the stars are about, or null if the test didn't end with a safe stop.
   stars: what 1, 2 and 3 stars need. lower: true when a smaller number is better (times, Wh per km, heat).
   unit and dp: how the score reads ("114.6 s"). A rule's say can be words, or words made from { lab }; now(r) says how the car is doing.
   Prices are "the lab sedan plus $X", so they move with the part prices. Every challenge's starting car fails, and the recipe in
   test/challenges.test.js passes. Numbers measured with the default driver (boldness 85 %, skill 80) unless the challenge sets one. */
const okEnd = o => !!o && o.kind === 'stopped';          // the drive ended with a safe stop
const usd = d => '$' + (Math.round(d / 100) * 100).toLocaleString('en-US');
const capAt = (lab, extra) => Math.round((lab + extra) / 100) * 100; // $, the price limit: the lab sedan plus extra, to the nearest $100
const priceRule = extra => ({ say: x => 'Price ' + usd(capAt(x.lab, extra)) + ' or less (the lab sedan plus ' + usd(extra) + ')',
  ok: r => Math.round(r.c.cost / 100) * 100 <= capAt(r.lab, extra), now: r => 'Price is ' + usd(r.c.cost) });
const isType = (types, say) => ({ say, ok: r => types.includes(r.c.picks?.type), now: r => 'Power is ' + r.c.name });
export const CHALLENGES = [
  // 115.3 s at the start. Sport tyres alone: 106.7 s, $30,700 (2 stars).
  // 3 stars: sport tyres, battery 50 %, race suspension: 103.0 s, $30,000.
  { id: 'quickCheap', n: 'Quick and cheap', icon: '\u{1F4A8}', start: {}, test: 'trial',
    goal: 'A time trial in 110 s or less', keep: [priceRule(1200)], // $1,200 more than the lab sedan, at most
    score: r => okEnd(r.trial) ? r.trial.finishT : null, unit: 's', dp: 1, lower: true,
    stars: [110, 107, 104], // s for 1, 2 and 3 stars
    hint: 'The tyres are the only part touching the road. Which part would let it corner faster without costing much?' },
  // 268 km at the start. Teardrop, aluminium frame and panels, eco tyres: 321 km (1 star).
  // 3 stars: the same with the battery at 100 %: 373 km.
  { id: 'longCharge', n: '300 km on one charge', icon: '\u{1F50B}', start: {}, test: 'cruise',
    goal: 'A range of 300 km or more at 90 km/h', keep: [isType(['ev'], 'Battery electric')],
    score: r => okEnd(r.cruise) ? r.cruise.range : null, unit: 'km', dp: 0, lower: false,
    stars: [300, 335, 370], // km for 1, 2 and 3 stars
    hint: 'Range is how much energy you carry divided by how fast you use it. What does the car push against at 90 km/h?' },
  // 869 Wh per km at the start. The Diesel 4 engine alone: 728 Wh per km (1 star).
  // 3 stars: Diesel 4, teardrop, aluminium frame and panels, narrow track: 611 Wh per km.
  { id: 'thrifty', n: 'Thrifty petrol', icon: '\u26FD', start: { sys: 'gas' }, test: 'cruise',
    goal: 'Cruise on 750 Wh per km or less', keep: [isType(['ice'], 'An engine only (no electric motor)')],
    score: r => okEnd(r.cruise) ? r.cruise.whkm : null, unit: 'Wh per km', dp: 0, lower: true,
    stars: [750, 690, 630], // Wh per km for 1, 2 and 3 stars
    hint: 'Some engines waste less of their fuel as heat. And a lighter car needs less push up every hill.' },
  // Rolls over at the start. Sport tyres alone: 114.7 s (1 star).
  // 3 stars: sport tyres, race suspension, wide track, aluminium frame and panels: 111.8 s.
  { id: 'truck', n: 'Tame the truck', icon: '\u{1F69A}', start: { preset: 'truck', chassis: { wb: 'long', bodyWb: 'long' }, tire: 'slick', bold: 100 }, test: 'trial',
    goal: 'A time trial in 118 s or less',
    keep: [{ say: 'Keep the truck body', ok: r => r.st.preset === 'truck', now: () => 'The body is not the truck' },
      { say: 'Keep boldness at 100 % or more', ok: r => r.st.bold >= 100, now: r => 'Boldness is ' + r.st.bold + ' %' }], // %
    score: r => okEnd(r.trial) ? r.trial.finishT : null, unit: 's', dp: 1, lower: true,
    stars: [118, 113.5, 112], // s for 1, 2 and 3 stars
    hint: 'Grippy tyres alone tip it over. What keeps a tall car flat in bends, and what makes it harder to tip?' },
  // 668 °C (and a 119.0 s lap) at the start. Plain discs: 354 °C, not yet. Discs and ducts: 297 °C (1 star).
  // Big vented discs on large wheels: 211 °C, 116.3 s (2 stars). 3 stars: the same with cooling ducts: 181 °C.
  { id: 'coolBrakes', n: 'Cool brakes', icon: '\u{1F9CA}', start: { sys: 'gas', brake: 'drum' }, test: 'trial',
    goal: 'Peak brake heat of 310 \u00b0C or less on the time trial',
    keep: [isType(['ice'], 'An engine only (no electric motor)'),
      { say: 'A lap of 120 s or less', ok: r => okEnd(r.trial) && r.trial.finishT <= 120, now: r => okEnd(r.trial) ? 'The lap is ' + r.trial.finishT.toFixed(1) + ' s' : 'No lap time' }], // s
    score: r => okEnd(r.trial) ? r.trial.maxT : null, unit: '\u00b0C', dp: 0, lower: true,
    stars: [310, 220, 190], // °C for 1, 2 and 3 stars
    hint: 'An engine car can\u2019t charge a battery when it slows, so all that speed becomes brake heat. How could the brakes hold more heat, or lose it faster?' },
  // 361 Wh per km at the start. Aluminium frame and panels, eco tyres: 316 Wh per km (1 star).
  // 3 stars: aluminium, eco tyres, narrow track, battery 50 %: 274 Wh per km.
  { id: 'brick', n: 'Slippery brick', icon: '\u{1F9F1}', start: { preset: 'brick' }, test: 'cruise',
    goal: 'Cruise on 320 Wh per km or less',
    keep: [{ say: 'Stay boxy: drag Cd 0.75 or more', ok: r => r.c.Cd >= 0.75, now: r => 'Drag Cd is ' + r.c.Cd.toFixed(2) }], // Cd, a brick is about 0.86
    score: r => okEnd(r.cruise) ? r.cruise.whkm : null, unit: 'Wh per km', dp: 0, lower: true,
    stars: [320, 300, 285], // Wh per km for 1, 2 and 3 stars
    hint: 'You can\u2019t fix the shape, so the air drag stays. What else uses energy on a flat cruise?' },
  // 115.3 s at the start. Full slicks alone: 100.3 s, not yet. Teardrop, battery 50 %, aluminium, full slicks, race suspension: 96.3 s, $36,000 (2 stars).
  // 3 stars: the same with the hatchback body: about 94.5 s, $35,500.
  { id: 'sprint', n: 'Electric sprint', icon: '\u26A1', start: {}, test: 'trial',
    goal: 'A time trial in 99 s or less',
    keep: [isType(['ev'], 'Battery electric'), priceRule(9000)], // $9,000 more than the lab sedan, at most
    score: r => okEnd(r.trial) ? r.trial.finishT : null, unit: 's', dp: 1, lower: true,
    stars: [99, 97, 95], // s for 1, 2 and 3 stars
    hint: 'Grip helps in the bends, but every kilogram has to be pushed up the hill and slowed for the corners.' },
  // 255 km at the start. Teardrop, aluminium frame and panels, eco tyres, tank 100 %: 353 km (2 stars).
  // 3 stars: the same in carbon fibre: 374 km.
  { id: 'hydrogen', n: 'Hydrogen highway', icon: '\u{1F4A7}', start: { sys: 'h2' }, test: 'cruise',
    goal: 'A range of 300 km or more at 90 km/h', keep: [isType(['h2'], 'Hydrogen fuel cell')],
    score: r => okEnd(r.cruise) ? r.cruise.range : null, unit: 'km', dp: 0, lower: false,
    stars: [300, 335, 365], // km for 1, 2 and 3 stars
    hint: 'A bigger tank carries more, but it\u2019s heavy. What else makes each kilometre cheaper?' },
  // C (2.14 points) at the start. Diesel 4, teardrop, sport tyres, comfort suspension: B, 2.43 points, $27,200 (1 star).
  // 3 stars: Diesel 4, teardrop, semi-slicks, comfort suspension, tank 100 %: 2.71 points, $27,500.
  { id: 'petrolPass', n: 'Top marks for petrol', icon: '\u{1F393}', start: { sys: 'gas' }, test: 'both',
    goal: 'An overall grade of B or better (2.4 points)',
    keep: [isType(['ice', 'hybrid'], 'An engine or a hybrid'), priceRule(1200)], // $1,200 more than the lab sedan, at most
    score: r => okEnd(r.trial) && okEnd(r.cruise) ? r.card.gpa : null, unit: 'points', dp: 2, lower: false,
    stars: [GRADES.overall[1], 2.55, 2.7], // average grade points for 1, 2 and 3 stars (A = 4 … F = 0; a B needs 2.4)
    hint: 'The card has seven grades. Which ones can an engine car still lift without costing much?' },
];

/* ---------- B15 compare: two builds side by side ---------- */
export const COMPARE = {
  picW: 220, picH: 80, // px, the picture of car A and car B on the Compare page
};

/* ---------- B23: three courses ----------
   Every test drive runs the car on all three at once. Each has the Hill circuit's shape: a start, corners,
   one hill (or one hill per lap), a finish line, then run-off and a wall. The Hill circuit is TRACK, unchanged. */
export const SPEEDWAY = {
  id: 'speedway', n: 'Speedway', about: 'Fast: two long straights and wide sweeping bends. Power, top speed and a slippery shape matter most.', tests: 'power and drag',
  maxTime: 2500,      // s: slower than this (about 42 minutes) is "Too slow"
  length: 6400,       // m, start to the wall
  finish: 6000,       // m, the finish line (then 400 m of run-off)
  hillHeight: 10,     // m: just a gentle rise
  climbStart: 2600,   // m, where the rise begins
  descentStart: 3600, // m, where the way back down begins
  rampLength: 600,    // m, how long each slope is
  corners: [
    { n: 'Turn 1', at: 1800, len: 90, radius: 45, dir: 'right' },          // heavy braking at the end of the 1.8 km start straight
    { n: 'Long sweeper', at: 2050, len: 300, radius: 300, dir: 'left' },    // fast and wide
    { n: 'Banked bend', at: 2500, len: 250, radius: 400, dir: 'left' },
    { n: 'Hairpin', at: 4350, len: 90, radius: 40, dir: 'right' },         // heavy braking at the end of the 1.6 km back straight
    { n: 'Fast kink', at: 4650, len: 200, radius: 250, dir: 'right' },
    { n: 'Last sweeper', at: 5100, len: 260, radius: 350, dir: 'left' },    // then flat out to the finish
  ],
};
/* The endurance course: laps of one 4 km loop. ENDURANCE_LOOP is one lap; ENDURANCE repeats it. */
export const ENDURANCE_LOOP = {
  lap: 4000, // m, one lap
  laps: 9,   // laps to the finish: 9 × 4 km = 36 km, long enough for a small battery to run out
  corners: [ // at: metres from the start of the lap
    { n: 'Turn 1', at: 600, len: 60, radius: 40, dir: 'right' },
    { n: 'Climbing bend', at: 1200, len: 120, radius: 120, dir: 'left' },
    { n: 'Hilltop hairpin', at: 1800, len: 80, radius: 30, dir: 'right' },
    { n: 'Downhill bend', at: 2300, len: 110, radius: 90, dir: 'left' },
    { n: 'Last corner', at: 2700, len: 70, radius: 50, dir: 'right' },      // then the 1.2 km straight to the lap line
  ],
};
export const ENDURANCE = {
  id: 'endurance', n: 'Endurance', about: 'Long: nine laps, 36 km. Range, brake heat, tyre wear and wasted energy add up.', tests: 'range and brakes',
  maxTime: 6000,      // s: slower than this (100 minutes) is "Too slow"
  lap: ENDURANCE_LOOP.lap,
  length: ENDURANCE_LOOP.lap * ENDURANCE_LOOP.laps + 400, // m: 36 km, then 400 m of run-off
  finish: ENDURANCE_LOOP.lap * ENDURANCE_LOOP.laps,       // m: the finish line after the last lap
  hillHeight: 30,     // m, how high each lap climbs
  climbStart: 900,    // m into each lap, where the climb begins
  descentStart: 1900, // m into each lap, where the way down begins
  rampLength: 500,    // m, how long each slope is
  corners: Array.from({ length: ENDURANCE_LOOP.laps }, (_, i) => ENDURANCE_LOOP.corners.map(k => ({ ...k, n: k.n + ', lap ' + (i + 1), at: k.at + i * ENDURANCE_LOOP.lap }))).flat(),
};
/* the three courses in the order the app shows them */
export const TRACKS = [TRACK, SPEEDWAY, ENDURANCE];
/* B23: when the report adds a note about the other two courses */
export const COURSE_NOTES = {
  gapShift: 0.05,   // share of the time: a Speedway gap to the lab sedan this much bigger or smaller than on the Hill circuit gets a note (0.05 = 5 %)
  brakeHotterC: 60, // °C: Endurance brakes this much hotter than on the Hill circuit get a note
};


/* Keeping pace (three courses at once): the Speedway and Endurance cars are stepped faster, so each is as far
   through its course (as a share of its length) as the Hill circuit car is, and all three finish together.
   Their clocks still show the real race time. */
export const PACE = {
  maxSteps: 20000, // most extra sim steps one course may take in one frame (a stuck car can't freeze the page)
};

/* The 3D car on the Body page. The kid draws a side view; these numbers guess the rest:
   how round it is, where the windows start, and how the little picture is drawn. Looks only: none of them change the physics. */
export const CAR3D = {
  // the shape, m unless it says otherwise
  slice: 0.1,          // the body is cut into slices this long, like a loaf of bread
  belt: 0.6,           // share of the body's height where the windows start
  roofWidth: 0.76,     // the roof is this share of the body's width (the sides lean in above the windows' bottom edge)
  sill: 0.25,          // below this height the sides tuck in a little...
  tuck: 0.06,          // ...by up to this share of the width
  edge: 0.06,          // rounding along the top and bottom edges
  endRound: 0.7,       // how far from the nose and the tail the car starts to get narrower
  noseTaper: 0.22,     // how much narrower the very front is (0.22 = 22 %)
  tailTaper: 0.1,      // and the very back
  glassSlope: 0.3,     // a roof line steeper than this, above the windows' bottom edge, is a windscreen
  glassBack: 1.5,      // windows reach this far behind the driver
  pillar: 0.45,        // the post between the windows is this far behind the driver's hips
  archGap: 0.06,       // dark gap around each wheel
  wheelOut: 0.02,      // the wheels stick out this far
  wheelSides: 18,      // a wheel is drawn with this many straight edges
  // the picture
  w: 320, h: 144,      // px, small on purpose: big chunky dots like an old games console
  shades: 7,           // how many steps from dark to light
  dark: 0.58,          // brightness of a face turned right away from the lamp (1 = full)
  light: [-0.3, 0.8, 0.65], // where the lamp is, seen from the camera: left, up, towards you
  camDist: 11,         // m, camera to car
  pxPerM: 56,          // px for 1 m at the car (smaller if the car wouldn't fit)
  yaw: 0.65, pitch: 0.3, // radians, the first view: from the front corner, a little from above
  pitchMin: 0.05, pitchMax: 1.2, // radians, how low and how high you can look from
  lensNear: 0.4,       // m, nothing nearer to the camera than this is drawn
  spin: 0.35,          // radians a second, the slow turn before you touch it
  dragTurn: 0.01,      // radians for each px you drag
  keyTurn: 0.15,       // radians for each arrow key press
  // paint for the parts that aren't body colour
  glass: '#2a4658', tyre: '#1b2329', rim: '#b8c3cc', spoke: '#59656f', trim: '#20282e', head: '#fff3c4', tail: '#d33a2c', line: '#0a141c',
};

/* The chase view of the test drive: the same 3D car on a 3D road, seen from behind. Looks only: the sim's numbers stay the same. */
export const CHASE = {
  w: 320, h: 126,      // px, the same chunky dots as the 3D car
  back: 9.5,           // m, the camera follows this far behind the middle of the car...
  up: 3.1,             // ...this high above the road...
  tilt: 0.13,          // radians, looking down this much
  lag: 9,              // m, the camera turns into a bend this much later than the car, so you see the car's side
  lens: 250,           // px for 1 m at 1 m away: bigger zooms in
  ahead: 280,          // m of road drawn in front of the car
  haze: 150,           // m, from here on things fade into the sky
  hills: 1.5,          // hills are drawn this much steeper than they are, so you can see them
  step: 4,             // m, the road is made of pieces this long
  road: 5, edge: 0.3, kerb: 1, grass: 27, // m: half the road's width, the white edge line, the kerb in bends, and the grass on each side
  insideGrass: 0.8,    // on the inside of a bend the grass reaches this share of the way to the bend's centre
  trees: 13,           // m between trees
  chevrons: 9,         // m between the arrow boards in a bend
  signAhead: 70,       // m before a bend: its yellow warning sign
  leanMin: 3, leanSoft: 14, // degrees the body leans at 1 g: stiffest springs, and how much soft springs add
  dive: 2.2, squat: 1.3, // degrees the nose dips when braking, and rises when pushing hard
  settle: 7,           // how quickly the body follows (bigger = quicker)
  // no flashing: eyes see anything that blinks more than about 3 times a second as flicker, so patterns that pass faster melt into one plain colour
  meltFrom: 1.5, meltTo: 3.5,       // times a second, for big things (grass and road stripes, trees, signs): from here they start to melt, and here they're melted
  lineFrom: 3, lineTo: 7,           // the same for small things: the dashed line and the kerbs
  thingsLeft: 0.25,                 // melted trees and signs keep this share of their own colour, so you still see them go by
  stripeFar: 35, stripeGone: 85,    // m ahead: far stripes are thinner than a dot, so they melt too
  blurFrom: 45, blurTo: 200, blurS: 0.14, // m/s on screen: from here the road blurs, and here it blurs most: the picture then trails by this many seconds
  textS: 0.4,                       // s, the words over the test drive stay at least this long, so they can be read
  day: { sky: '#7fc4ea', low: '#d9eff7', hill: '#86aab0', grass: ['#5da24e', '#549646'], road: ['#5c656d', '#57606a'], line: '#f4f6f7', trunk: '#6d5238', tree: '#2f7a44' },
  night: { sky: '#131c3a', low: '#5a4a72', hill: '#27304c', grass: ['#264a3a', '#214235'], road: ['#363d49', '#323944'], line: '#c9d2de', trunk: '#40342c', tree: '#1c4a38' }, // dark mode: dusk
};

/* ---------- Ready-made cars (in "My cars") ----------
   Real cars, each a whole set of picks. They win no trophies or stars until a part is changed.
   is: the real car: horsepower, kg with a 75 kg driver, seconds from 0 to 100 km/h, drag (Cd) and US price, $. Power and most prices are the
       makers' own; the weights, times and drag are published or typical figures, so treat them as "about".
   car: the picks (see src/state.js); anything left out stays as the app starts. Your paint, driver and test choices stay as they are.
   power.rated: the real engine's or motor's own numbers instead of the lab's sums. kW, Nm: its power and twist. kWh: a full battery.
       N (first-gear push) and cost ($) are set so the whole car matches the real one's 0-100 and price.
   real: what the lab's simple body sums miss, for this body only: kg of extra parts (minus = lighter), drag times CdMul, and $ on the cabin. */
export const READY = {
  m3: { n: 'BMW M3 manual (2027)', hint: 'Rear-wheel drive, 6-speed manual.', is: { hp: 473, kg: 1780, t100: 4.2, Cd: 0.33, cost: 90000 },
    car: { preset: 'sports', sys: 'gas', size: 100, real: { body: 'sports', kg: -128, CdMul: 1.15 },
      power: { ...POWER_PRESETS.s58.power, preset: 's58', presetName: POWER_PRESETS.s58.n },
      chassis: { wb: 'long', track: 'normal', mount: null, bodyWb: 'long', drive: null }, wheelC: { rim: 19, width: 275, aspect: 35, mat: 'alloy' }, tire: 'grip', brake: 'big', suspC: { type: 'parts', springs: 'medium', dampers: 'active', bars: 'thin', height: 'std', stiff: 5, drop: 0.03, firm: 'soft' }, frame: 'steel', panels: 'steel', wing: 'lip', aero: [], esc: ['on'], comfort: ['ac', 'luxury', 'quiet'] } },
  gts: { n: 'McLaren GTS (2026)', hint: 'A mid-engine supercar.', is: { hp: 626, kg: 1595, t100: 3.2, Cd: 0.35, cost: 229900 },
    car: { preset: 'wedge', sys: 'gas', size: 100, real: { body: 'wedge', kg: 17, CdMul: 1 },
      power: { type: 'ice', fuel: 'gasoline', L: 4, layout: 'v8', asp: 'twin', tune: 'sport', gearbox: 'dct7', mount: 'mid', preset: 'real', presetName: 'McLaren V8 twin turbo', rated: { kW: 467, Nm: 630, N: 14700, cost: 156300 } },
      chassis: { wb: 'medium', track: 'wide', mount: null, bodyWb: 'medium', drive: null }, wheelC: { rim: 20, width: 305, aspect: 30, mat: 'forged' }, tire: 'grip', brake: 'ceramic', susp: 'race', frame: 'carbon', panels: 'alu', wing: 'lip', aero: [], esc: ['on'], comfort: ['ac'] } },
  vette: { n: 'Chevrolet Corvette (2026)', hint: 'Mid engine, V8.', is: { hp: 490, kg: 1725, t100: 3.3, Cd: 0.32, cost: 79000 },
    car: { preset: 'wedge', sys: 'gas', size: 100, real: { body: 'wedge', kg: 57, CdMul: 0.92 },
      power: { type: 'ice', fuel: 'gasoline', L: 6.2, layout: 'v8', asp: 'na', tune: 'road', gearbox: 'dct7', mount: 'mid', preset: 'real', presetName: 'Corvette 6.2 L V8', rated: { kW: 365, Nm: 630, N: 14900, cost: 33200 } },
      chassis: { wb: 'medium', track: 'wide', mount: null, bodyWb: 'medium', drive: null }, wheelC: { rim: 20, width: 305, aspect: 30, mat: 'alloy' }, tire: 'grip', brake: 'big', susp: 'sport', frame: 'alu', panels: 'glass', wing: 'lip', aero: [], esc: ['on'], comfort: ['ac'] } },
  mustang: { n: 'Ford Mustang GT manual (2026)', hint: 'An American muscle car.', is: { hp: 480, kg: 1772, t100: 5, Cd: 0.36, cost: 51000 },
    car: { preset: 'sports', sys: 'gas', size: 100, real: { body: 'sports', kg: -9, CdMul: 1.23 },
      power: { type: 'ice', fuel: 'gasoline', L: 5, layout: 'v8', asp: 'na', tune: 'road', gearbox: 'manual6', mount: 'frontR', preset: 'real', presetName: 'Mustang 5.0 L V8', rated: { kW: 358, Nm: 563, N: 11100, cost: 27200 } },
      chassis: { wb: 'medium', track: 'normal', mount: null, bodyWb: 'medium', drive: null }, wheelC: { rim: 19, width: 275, aspect: 40, mat: 'alloy' }, tire: 'grip', brake: 'big', susp: 'sport', frame: 'steel', panels: 'steel', wing: 'none', aero: [], esc: ['on'], comfort: ['ac'] } },
  camry: { n: 'Toyota Camry hybrid (2026)', hint: 'An everyday family car.', is: { hp: 225, kg: 1640, t100: 7.5, Cd: 0.27, cost: 30000 },
    car: { preset: 'sedan', sys: 'hyb', size: 100, real: { body: 'sedan', kg: 221, CdMul: 1.01 },
      power: { type: 'hybrid', fuel: 'gasoline', L: 2.5, layout: 'i4', asp: 'na', tune: 'road', gearbox: 'ecvt', mount: 'frontF', preset: 'real', presetName: 'Camry 2.5 L hybrid', rated: { kW: 137, Nm: 221, N: 4300, cost: 5800 }, motorKW: 31, battKWh: 1 },
      chassis: { wb: 'medium', track: 'normal', mount: null, bodyWb: 'medium', drive: null }, wheelC: { rim: 17, width: 205, aspect: 65, mat: 'alloy' }, tire: 'allseason', brake: 'disc', susp: 'soft', frame: 'hss', panels: 'steel', wing: 'none', aero: [], esc: ['on'], comfort: ['ac', 'quiet'] } },
  prius: { n: 'Toyota Prius (2026)', hint: 'The famous fuel saver.', is: { hp: 194, kg: 1480, t100: 7.6, Cd: 0.27, cost: 28550 },
    car: { preset: 'tear', sys: 'hyb', size: 100, real: { body: 'tear', kg: 128, CdMul: 1.17 },
      power: { type: 'hybrid', fuel: 'gasoline', L: 2, layout: 'i4', asp: 'na', tune: 'road', gearbox: 'ecvt', mount: 'frontF', preset: 'real', presetName: 'Prius 2.0 L hybrid', rated: { kW: 112, Nm: 188, N: 3500, cost: 5300 }, motorKW: 33, battKWh: 1 },
      chassis: { wb: 'medium', track: 'normal', mount: null, bodyWb: 'medium', drive: null }, wheelC: { rim: 17, width: 195, aspect: 60, mat: 'alloy' }, tire: 'allseason', brake: 'disc', susp: 'soft', frame: 'hss', panels: 'steel', wing: 'none', aero: [], esc: ['on'], comfort: ['ac'] } },
  model3: { n: 'Tesla Model 3 (2026)', hint: 'A rear-drive electric car.', is: { hp: 260, kg: 1823, t100: 5.2, Cd: 0.22, cost: 42500 },
    car: { preset: 'sedan', sys: 'ev', size: 100, real: { body: 'sedan', kg: -3, CdMul: 0.79 },
      power: { type: 'ev', motor: 'perf', battery: 'nmc', preset: 'real', presetName: 'Model 3 motor', rated: { kW: 194, Nm: 350, N: 11200, cost: 14000, kWh: 78 } },
      chassis: { wb: 'medium', track: 'normal', mount: null, bodyWb: 'medium', drive: null }, wheelC: { rim: 18, width: 245, aspect: 45, mat: 'alloy' }, tire: 'std', brake: 'disc', susp: 'sport', frame: 'hss', panels: 'steel', wing: 'none', aero: [], esc: ['on'], comfort: ['ac', 'quiet'] } },
  r1t: { n: 'Rivian R1T (2026)', hint: 'An electric adventure truck.', is: { hp: 665, kg: 3175, t100: 3.6, Cd: 0.3, cost: 80000 },
    car: { preset: 'pickup', sys: 'ev', size: 100, real: { body: 'pickup', kg: 239, CdMul: 0.65 },
      power: { type: 'ev', motor: 'dual', battery: 'nmc', preset: 'real', presetName: 'Rivian twin motors', rated: { kW: 496, Nm: 1124, N: 32000, cost: 30300, kWh: 109 } },
      chassis: { wb: 'long', track: 'wide', mount: null, bodyWb: 'long', drive: null }, wheelC: { rim: 21, width: 275, aspect: 55, mat: 'alloy' }, tire: 'std', brake: 'big', susp: 'sport', suspC: { type: 'air', springs: 'medium', dampers: 'sport', bars: 'none', height: 'std', stiff: 5, drop: 0.03, firm: 'soft' }, frame: 'steel', panels: 'alu', wing: 'none', aero: ['tray'], esc: ['on'], comfort: ['ac', 'quiet'] } },
  f150: { n: 'Ford F-150 V8 4x4 (2026)', hint: 'A big pickup truck.', is: { hp: 400, kg: 2295, t100: 6.5, Cd: 0.4, cost: 55000 },
    car: { preset: 'pickup', sys: 'gas', size: 100, real: { body: 'pickup', kg: 21, CdMul: 0.83 },
      power: { type: 'ice', fuel: 'gasoline', L: 5, layout: 'v8', asp: 'na', tune: 'road', gearbox: 'auto8', mount: 'frontR', preset: 'real', presetName: 'F-150 5.0 L V8', rated: { kW: 298, Nm: 556, N: 10200, cost: 22200 } },
      chassis: { wb: 'long', track: 'wide', mount: null, bodyWb: 'long', drive: 'all' }, wheelC: { rim: 18, width: 275, aspect: 65, mat: 'alloy' }, tire: 'allseason', brake: 'disc', susp: 'soft', frame: 'steel', panels: 'alu', wing: 'none', aero: [], esc: ['on'], comfort: ['ac'] } },
  mirage: { n: 'Mitsubishi Mirage (2024)', hint: 'A tiny, cheap city car.', is: { hp: 78, kg: 1020, t100: 12, Cd: 0.28, cost: 16700 },
    car: { preset: 'hatch', sys: 'gas', size: 100, real: { body: 'hatch', kg: -13, CdMul: 0.82, cost: -400 },
      power: { type: 'ice', fuel: 'gasoline', L: 1.2, layout: 'i3', asp: 'na', tune: 'road', gearbox: 'cvt', mount: 'frontF', preset: 'real', presetName: 'Mirage 1.2 L', rated: { kW: 58, Nm: 100, N: 2600, cost: 1500 } },
      chassis: { wb: 'short', track: 'narrow', mount: null, bodyWb: 'short', drive: null }, wheelC: { rim: 14, width: 175, aspect: 65, mat: 'steel' }, tire: 'hard', brake: 'drum', susp: 'soft', frame: 'steel', panels: 'steel', wing: 'none', aero: [], esc: ['on'], comfort: ['ac'] } },
};

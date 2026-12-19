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

/* ---------- The test track ----------
   Flat start, a smooth hill up, a flat top, a smooth hill down, then a wall.
   Ten corners on the way, like a (much simpler) racing circuit. */
export const TRACK = {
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
  refTireLoad: 350,      // kg on each tyre where grip is "normal"
  loadSens: 0.2,         // how fast grip per kg drops as tyres are loaded more (0 = never)
  maxLoadBonus: 1.05,    // light cars can gain at most this much grip
  cornerMargin: 5,       // m, driver aims to be at corner speed this far before the bend
  scrub: 0.04,           // at the limit, this share of the sideways force is lost as tyre scrub
  slideScrub: 2,         // when sliding, how hard the extra sideways force scrubs speed
  spinAt: 1.4,           // asking the tyres for more than this share of their grip spins the car off
  /* Tipping over: a car lifts its inside wheels when the sideways push (in g) beats
     (track width / 2) / centre-of-mass height. Soft suspension lets the body lean out,
     which brings that point closer by up to rollTip × the suspension's k. */
  rollTip: 0.3,
};

/* ---------- Suspension ----------
   k     how much weight transfer hurts grip (lower = stiffer, flatter in corners)
   mass  extra kg for stiffer springs, bars and dampers
   ride  comfort over bumps, 1 to 3 stars */
export const SUSP = {
  soft: { n: 'Comfort', k: 0.55, mass: 0, ride: 3, cost: 1500 },
  sport: { n: 'Sport', k: 0.38, mass: 6, ride: 2, cost: 2500 },
  race: { n: 'Race', k: 0.2, mass: 12, ride: 1, cost: 5000 },
};

/* ---------- Body shape to drag ----------
   Cd = base + front × F + rear × R
   F: how much of the nose faces straight into the wind (0 to 1)
   R: how sharply the tail drops off, making a messy wake (0 to 1) */
export const AERO = {
  cdBase: 0.06,      // skin friction every body has, even a perfect teardrop
  cdFront: 0.28,     // cost of a blunt nose
  cdRear: 0.52,      // cost of a chopped-off tail (the wake is the big one)
  rearSteepness: 1.2,// how quickly a sloping tail counts as "chopped off"
  frontalWidth: 1.6, // m, car width; frontal area = height × this
};

/* ---------- How mass adds up (kg) ---------- */
export const MASS = {
  interior: 110,       // kg, seats, glass, dashboard (the same whatever the material)
  frame: 190,          // kg, the chassis frame if it is made of steel (MATERIAL.mul scales it)
  bodyPerArea: 160,    // kg of steel body panels per m² of side-view area (MATERIAL.mul scales it)
  wheelBase: 9,        // kg per wheel at the smallest size
  wheelPerRadius: 45,  // extra kg per wheel for each metre of radius above wheelRefRadius
  wheelRefRadius: 0.28,// m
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

/* ---------- Power systems ----------
   P     motor/engine power, kW
   F     max push force at low speed, N
   pt    mass of engine, motor and gearbox, kg
   cap   energy stored when the slider is at 100 %, kWh
   mk    storage mass, kg per kWh (battery is heavy, fuel is light)
   eff   share of stored energy that reaches the wheels (0 to 1)
   regen share of braking energy put back into storage (0 to 1)
   acc   accessories always on (lights, pumps, computers), kW
   storeH height of the battery or tank's centre, m (batteries sit low in the floor)
   cost       price of the engine or motor, gearbox and electronics, $
   costPerKWh price of each kWh of storage (batteries are pricey, a fuel tank costs about the same whatever its size)
   price      what a kWh of stored energy costs to fill up, $ (petrol about $1.10 a litre, power from the wall, hydrogen about $13 a kg) */
export const SYS = {
  gas: { name: 'Gasoline engine', hint: 'Fuel packs lots of energy per kilogram, but most of it leaves as heat.', P: 110, F: 4200, pt: 170, cap: 140, mk: 0.2, eff: 0.26, regen: 0, acc: 1.0, storeH: 0.45, col: '#c8440f', cost: 7600, costPerKWh: 0, price: 0.12 },
  ev: { name: 'Battery electric', hint: 'A very efficient motor that can also run backwards to recharge. The battery is heavy.', P: 140, F: 6500, pt: 90, cap: 80, mk: 5.5, eff: 0.9, regen: 0.65, acc: 0.3, storeH: 0.3, col: '#0b7a9c', cost: 5000, costPerKWh: 130, price: 0.15 },
  hyb: { name: 'Hybrid', hint: 'A smaller engine plus a motor. It recovers some braking energy.', P: 100, F: 5500, pt: 230, cap: 100, mk: 0.2, eff: 0.34, regen: 0.5, acc: 0.5, storeH: 0.4, col: '#8a6d00', cost: 12000, costPerKWh: 0, price: 0.12 },
  h2: { name: 'Hydrogen fuel cell', hint: 'Hydrogen reacts to make electricity. The tank is strong and heavy.', P: 120, F: 5500, pt: 140, cap: 120, mk: 0.6, eff: 0.55, regen: 0.45, acc: 0.6, storeH: 0.5, col: '#6a4fb3', cost: 21000, costPerKWh: 30, price: 0.40 }
};

/* ---------- What every car costs before you pick parts ----------
   Seats, glass, lights, wiring, paint, and putting it all together. */
export const COST = { base: 8000 }; // $

/* ---------- Body and frame materials ----------
   body mass = MASS.interior + frame material mul × MASS.frame + panel material mul × MASS.bodyPerArea × side area
   cost      = costPerKg × the mass of that part
   stiff     a stiffer frame lets the suspension do its job: less weight shifts in corners (taken off the suspension's k)
   frame     false if it is too floppy to build a frame from */
export const MATERIAL = {
  steel: { n: 'Steel', mul: 1.0, costPerKg: 5, stiff: 0, frame: true, hint: 'Strong and cheap, but heavy.' },
  hss: { n: 'High-strength steel', mul: 0.88, costPerKg: 7, stiff: 0.01, frame: true, hint: 'A cleverer steel recipe: thinner sheets do the same job.' },
  alu: { n: 'Aluminium', mul: 0.72, costPerKg: 14, stiff: 0.01, frame: true, hint: 'Much lighter. Costs more to make and join.' },
  glass: { n: 'Fibreglass', mul: 0.82, costPerKg: 12, stiff: 0, frame: false, hint: 'Easy to mould into any shape. Too bendy for a frame.' },
  carbon: { n: 'Carbon fibre', mul: 0.55, costPerKg: 90, stiff: 0.03, frame: true, hint: 'Race-car stuff: super light and stiff, super expensive.' },
};

/* ---------- Wheels ----------  r = radius, m */
export const WHEEL = { s: { n: 'Small', r: 0.28, cost: 600 }, m: { n: 'Medium', r: 0.33, cost: 900 }, l: { n: 'Large', r: 0.40, cost: 1400 } }; // cost: set of four, $

/* ---------- Tyres ----------
   crr  rolling resistance coefficient (lower rolls easier)
   mu   grip (1.0 = a normal road tyre on dry tarmac) */
export const TIRE = { hard: { n: 'Hard', crr: 0.008, mu: 0.75, cost: 500 }, std: { n: 'Standard', crr: 0.011, mu: 1.0, cost: 600 }, grip: { n: 'Grippy', crr: 0.016, mu: 1.3, cost: 900 } }; // cost: set of four, $

/* ---------- Brakes ----------
   dec  strongest stop, m/s² (also limited by tyre grip)
   C    heat capacity, J per °C (bigger = heats up slower)
   k0   cooling while parked, per second
   k1   extra cooling per m/s of speed (air flowing over them) */
export const BRAKE = { drum: { n: 'Drum', dec: 6.5, C: 2200, k0: 0.010, k1: 0.0006, cost: 600 }, disc: { n: 'Disc', dec: 9.5, C: 4200, k0: 0.014, k1: 0.0010, cost: 1200 } }; // cost: all four, $

/* ---------- Preset bodies ----------  outline points [x, y] in metres, nose on the right */
export const PRESETS = {
  sedan: { n: 'Sedan', p: [[0.1, 0.25], [0.4, 0.05], [4.0, 0.05], [4.4, 0.25], [4.4, 0.5], [3.5, 0.78], [2.85, 1.33], [1.7, 1.38], [0.8, 1.0], [0.1, 0.8]] },
  brick: { n: 'Brick', p: [[0, 0], [4, 0], [4, 1.4], [0, 1.4]] },
  wedge: { n: 'Wedge', p: [[0, 0], [4.4, 0], [4.4, 0.3], [3.0, 0.5], [0, 1.25]] },
  tear: { n: 'Teardrop', p: [[0, 0.5], [0.9, 0.22], [1.9, 0.05], [2.8, 0], [3.6, 0.02], [4.3, 0.12], [4.8, 0.3], [4.85, 0.5], [4.5, 0.8], [3.9, 1.15], [3.1, 1.35], [2.3, 1.38], [1.5, 1.15], [0.7, 0.85], [0.2, 0.62]] },
  truck: { n: 'Truck', p: [[0, 0], [5.6, 0], [5.6, 0.9], [5.2, 1.0], [4.6, 1.05], [4.5, 1.9], [0, 1.9]] }
};

export const COLORS = ['#0b7a9c', '#c8440f', '#d9a400', '#2f8f4e', '#7a5bc7', '#8a97a3'];

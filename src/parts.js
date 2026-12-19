// Data tables: physics constants, parts and preset bodies.
export const G = 9.81, RHO = 1.2, KWH = 3.6e6, STOP_X = 3600;

export const SYS = {
  gas: { name: 'Gasoline engine', hint: 'Fuel packs lots of energy per kilogram, but most of it leaves as heat.', P: 110, F: 4200, pt: 170, cap: 140, mk: 0.2, eff: 0.26, regen: 0, acc: 1.0, col: '#c8440f' },
  ev: { name: 'Battery electric', hint: 'A very efficient motor that can also run backwards to recharge. The battery is heavy.', P: 140, F: 6500, pt: 90, cap: 80, mk: 5.5, eff: 0.9, regen: 0.65, acc: 0.3, col: '#0b7a9c' },
  hyb: { name: 'Hybrid', hint: 'A smaller engine plus a motor. It recovers some braking energy.', P: 100, F: 5500, pt: 230, cap: 100, mk: 0.2, eff: 0.34, regen: 0.5, acc: 0.5, col: '#8a6d00' },
  h2: { name: 'Hydrogen fuel cell', hint: 'Hydrogen reacts to make electricity. The tank is strong and heavy.', P: 120, F: 5500, pt: 140, cap: 120, mk: 0.6, eff: 0.55, regen: 0.45, acc: 0.6, col: '#6a4fb3' }
};
export const WHEEL = { s: { n: 'Small', r: 0.28 }, m: { n: 'Medium', r: 0.33 }, l: { n: 'Large', r: 0.40 } };
export const TIRE = { hard: { n: 'Hard', crr: 0.008, mu: 0.75 }, std: { n: 'Standard', crr: 0.011, mu: 1.0 }, grip: { n: 'Grippy', crr: 0.016, mu: 1.3 } };
export const BRAKE = { drum: { n: 'Drum', dec: 6.5, C: 2200, k0: 0.010, k1: 0.0006 }, disc: { n: 'Disc', dec: 9.5, C: 4200, k0: 0.014, k1: 0.0010 } };
export const PRESETS = {
  sedan: { n: 'Sedan', p: [[0.1, 0.25], [0.4, 0.05], [4.0, 0.05], [4.4, 0.25], [4.4, 0.5], [3.5, 0.78], [2.85, 1.33], [1.7, 1.38], [0.8, 1.0], [0.1, 0.8]] },
  brick: { n: 'Brick', p: [[0, 0], [4, 0], [4, 1.4], [0, 1.4]] },
  wedge: { n: 'Wedge', p: [[0, 0], [4.4, 0], [4.4, 0.3], [3.0, 0.5], [0, 1.25]] },
  tear: { n: 'Teardrop', p: [[0, 0.5], [0.9, 0.22], [1.9, 0.05], [2.8, 0], [3.6, 0.02], [4.3, 0.12], [4.8, 0.3], [4.85, 0.5], [4.5, 0.8], [3.9, 1.15], [3.1, 1.35], [2.3, 1.38], [1.5, 1.15], [0.7, 0.85], [0.2, 0.62]] },
  truck: { n: 'Truck', p: [[0, 0], [5.6, 0], [5.6, 0.9], [5.2, 1.0], [4.6, 1.05], [4.5, 1.9], [0, 1.9]] }
};
export const COLORS = ['#0b7a9c', '#c8440f', '#d9a400', '#2f8f4e', '#7a5bc7', '#8a97a3'];

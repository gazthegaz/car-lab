// B20 (market prices): real cars built in the lab cost about what they cost in the showroom.
// Market prices are 2026 US prices, as a typical buyer options them, before tax (sources in docs/briefs/B20-market-prices.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSpec } from '../src/sim.js';
import { analyze, presetPx } from '../src/body.js';
import { makeSpec } from './helpers.js';

const TOL = 0.15; // the lab price may be 15 % above or below the market price

/* the app's own starting picks (src/state.js), with extras off */
const BASE = { sys: 'ev', size: 80, wheel: 'm', wheelC: null, tire: 'std', brake: 'disc', susp: 'sport', suspC: null, frame: 'steel', panels: 'steel', power: null,
  wing: 'none', aero: [], esc: [], cage: [], comfort: [], brakeX: [], chassis: { wb: 'medium', track: 'normal', mount: null } };
const price = o => buildSpec({ ...BASE, ...o, info: analyze(presetPx(o.body)) }).cost;
const ice = (L, layout, asp, tune, gearbox, mount) => ({ type: 'ice', fuel: 'gasoline', L, layout, asp, tune, gearbox, mount });
const wheel = (rim, width, aspect, mat = 'alloy') => ({ rim, width, aspect, mat });
const comfy = { comfort: ['ac'], esc: ['on'] }, plush = { comfort: ['ac', 'quiet'], esc: ['on'] };

const near = (name, market, opts) => test(`prices: ${name} costs about ${'$' + market.toLocaleString('en-US')}`, () => {
  const c = price(opts);
  assert.ok(Math.abs(c / market - 1) <= TOL, `${name}: lab $${Math.round(c)} vs market $${market}`);
});

test('prices: the lab sedan (the default car) stays a family car, $28,000 to $34,000', () => {
  const c = makeSpec().cost;
  assert.ok(c >= 28000 && c <= 34000, String(c));
});

near('a cheap small car (Kia K4)', 24000, { body: 'sedan', sys: 'gas', susp: 'soft', ...comfy });
near('a family sedan (Toyota Camry hybrid)', 33400, { body: 'sedan', sys: 'hyb', power: { ...ice(2.0, 'i4', 'na', 'road', 'ecvt', 'frontF'), type: 'hybrid', motorKW: 100, battKWh: 1.0 }, ...comfy });
near('a Prius-type hybrid', 32000, { body: 'tear', sys: 'hyb', susp: 'soft', ...comfy });
near('a family EV (Tesla Model 3, rear drive)', 43900, { body: 'sedan', power: { type: 'ev', motor: 'perf', battery: 'nmc' }, size: 100, wheelC: wheel(18, 235, 45), ...plush });
near("the author's M3 (twin-turbo six, manual, loaded)", 90000, { body: 'sedan', sys: 'gas', power: ice(3.0, 'i6', 'twin', 'sport', 'manual5', 'frontR'), wheelC: wheel(19, 275, 35), tire: 'grip', brake: 'big', ...plush });
near('a V8 muscle car (Mustang GT Premium)', 53000, { body: 'sedan', sys: 'gas', power: ice(6.5, 'v8', 'na', 'road', 'manual5', 'frontR'), wheelC: wheel(19, 255, 40), tire: 'grip', brake: 'big', ...comfy });
near('a mid-engine car (Corvette Stingray 2LT)', 79000, { body: 'wedge', sys: 'gas', power: ice(6.5, 'v8', 'na', 'road', 'dct7', 'mid'), wheelC: wheel(20, 305, 30), tire: 'grip', brake: 'big', frame: 'alu', panels: 'glass', ...plush, chassis: { wb: 'medium', track: 'wide', mount: null } });
near('a hydrogen car (Toyota Mirai)', 53000, { body: 'sedan', sys: 'h2', wheelC: wheel(19, 235, 55), ...plush });
near('a V8 pickup (F-150 XLT)', 55000, { body: 'truck', sys: 'gas', power: ice(5.0, 'v8', 'na', 'road', 'auto8', 'frontR'), wheelC: wheel(20, 275, 55), tire: 'allseason', susp: 'soft', ...plush, chassis: { wb: 'long', track: 'wide', mount: null } });
near('a carbon supercar (McLaren GTS)', 240000, { body: 'wedge', sys: 'gas', power: ice(4.0, 'v8', 'twin', 'sport', 'dct7', 'mid'), wheelC: wheel(20, 305, 30, 'forged'), tire: 'grip', brake: 'ceramic', susp: 'race', frame: 'carbon', panels: 'carbon', ...plush, chassis: { wb: 'medium', track: 'wide', mount: null } });

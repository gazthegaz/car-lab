import { Sim, buildSpec } from '../src/sim.js';
import { analyze, presetPx } from '../src/body.js';

export const DEFAULTS = { body: 'sedan', sys: 'ev', size: 80, wheel: 'm', tire: 'std', brake: 'disc', susp: 'sport', frame: 'steel', panels: 'steel', vc: 90, boldness: 0.85, skill: 0.8 };
export const DT = 0.02; // same fixed step the app uses

export function makeSpec(opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  return buildSpec({ info: analyze(presetPx(o.body)), sys: o.sys, size: o.size, wheel: o.wheel, wheelC: o.wheelC ?? null, tire: o.tire, brake: o.brake, susp: o.susp, frame: o.frame, panels: o.panels, power: o.power ?? null, suspC: o.suspC ?? null, chassis: o.chassis });
}

/* Runs a full test drive. `onStep(sim)` is called after every step.
   Also adds up the work done at the wheels (W), which the sim doesn't store. */
export function drive(opts = {}, { spec = makeSpec(opts), onStep } = {}) {
  const o = { ...DEFAULTS, ...opts };
  const sim = new Sim(spec, o.trial ? Infinity : o.vc / 3.6, null, { boldness: o.boldness, skill: o.skill });
  let W = 0, maxX = 0, steps = 0;
  while (!sim.done) {
    sim.step(DT); W += sim.P * DT; maxX = Math.max(maxX, sim.x); steps++;
    if (onStep) onStep(sim);
    if (steps > 1e6) throw new Error('sim never finished');
  }
  return { sim, out: sim.out, spec, W, maxX };
}

export const relErr = (a, b) => Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b), 1e-9);

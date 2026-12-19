// Every page's option groups, in page order. A new page file gets one import and one spread here.
import { GROUPS as body } from './body.js';
import { GROUPS as materials } from './materials.js';
import { GROUPS as power } from './power.js';
import { GROUPS as suspension } from './suspension.js';
import { GROUPS as wheels } from './wheels.js';
import { GROUPS as brakes } from './brakes.js';
import { GROUPS as aero } from './aero.js';
import { GROUPS as driver } from './driver.js';

export const GROUPS = [...body, ...materials, ...power, ...suspension, ...wheels, ...brakes, ...aero, ...driver];

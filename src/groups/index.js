// Every page's option groups, in page order. A new page file gets one import and one spread here.
import { GROUPS as power } from './power.js';
import { GROUPS as chassis } from './chassis.js'; // B18: wheelbase, track and engine position, moved from the Body page
import { GROUPS as body } from './body.js';
import { GROUPS as materials } from './materials.js';
import { GROUPS as suspension } from './suspension.js';
import { GROUPS as wheels } from './wheels.js';
import { GROUPS as brakes } from './brakes.js';
import { GROUPS as aero } from './aero.js';
import { GROUPS as driver } from './driver.js';
import { GROUPS as extras } from './extras.js'; // B07: the roll cage (Materials) and comfort extras (Body)

export const GROUPS = [...power, ...chassis, ...wheels, ...brakes, ...suspension, ...body, ...materials, ...aero, ...driver, ...extras];

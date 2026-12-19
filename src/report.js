// The report after a drive: verdict, head, result grid (STATS: stat makers), energy bars (this run and the last, one scale) and test driver notes (NOTE_RULES: (out, spec, drv) → string | null).
import { G, TRACK, CORNER, GRIP, MASS, ASPIRATION, LAYOUT, NOTES, ASPECT, WHEEL_NOTES, SUSP_NOTES, SUSP_TYPE, CAGE, ENERGY_BARS } from './tuning.js';
import { RHO, AERO_FIT } from './tuning.js'; // B05 aero
import { BRAKE, BRAKE_HEAT } from './tuning.js'; // B06 brakes

import { CHASSIS, MOUNT } from './tuning.js'; // B13a chassis
import { zeroTo100 } from './sim.js'; // B13a: did the launch grip set the 0-100 time?
import { clamp } from './util.js';
import { $, fmt } from './dom.js';

/* 'the Hairpin', but just 'Turn 1' */
export const theCorner = i => i < 0 ? 'a bend' : (/^Turn /.test(TRACK.corners[i].n) ? '' : 'the ') + TRACK.corners[i].n;

export const boldWord = b => b < 0.75 ? 'Timid' : b < 0.95 ? 'Careful' : b <= 1.0 ? 'Bold' : 'Reckless';
export const skillWord = k => k < 0.3 ? 'Learner' : k < 0.7 ? 'Average' : k < 0.95 ? 'Good' : 'Pro';

/* money: $31,200, or $1.2M for the truly silly builds */
export const money = d => d >= 1e6 ? '$' + (d / 1e6).toFixed(1) + 'M' : '$' + fmt(Math.round(d / 100) * 100);
/* what kind of car the price says it is */
export const priceWord = d => d < 25000 ? 'budget' : d < 45000 ? 'family car' : d < 80000 ? 'premium' : d < 150000 ? 'sports car' : d < 1e6 ? 'supercar money' : 'race-team money';

/* how each drive ended, in a few words (the run log uses these) */
export const VERDICT = { stopped: 'Stopped safely', crash: 'Crashed', empty: 'Out of energy', stuck: "Couldn't climb", slow: 'Too slow', rolled: 'Rolled over', spun: 'Spun off' };

const g = a => (a / G).toFixed(2) + ' g', Wh = j => fmt(j / 3600, 0) + ' Wh';
const isEngine = p => p.type === 'ice' || p.type === 'hybrid';
/* B04: the most a sidewall can add to the spin limit (the tallest one) */
const TALL_SPIN = Math.max(...Object.values(ASPECT).map(a => a.spin));
/* B04: grippy tyres on a car that tips before it slides */
const tyresTip = c => c.aTip < c.aLat && c.mu > WHEEL_NOTES.tipMu;

/* Test driver notes, in the order they appear. Each rule: (out, spec, drv) → one note, or null.
   out: the drive's result (Sim.out), spec: the car (buildSpec), drv: {boldness, skill}. Thresholds: NOTES in tuning.js. */
export const NOTE_RULES = [
  (o, c) => c.Cd > NOTES.dragHigh ? 'It feels like towing a parachute. The air piles up on the front and leaves a messy wake behind (Cd ' + c.Cd.toFixed(2) + ').'
    : c.Cd < NOTES.dragLow ? 'Very slippery shape. The air slides around it and closes up smoothly behind (Cd ' + c.Cd.toFixed(2) + ').'
    : 'Average shape for the air (Cd ' + c.Cd.toFixed(2) + '). A rounder nose and a tapered tail would cut the drag.',
  // B05 aero: downforce at the fastest bend, the aero parts' drag bill, and how long DRS was open
  (o, c) => {
    if (!c.ClA) return null;
    const i = o.cornerV.indexOf(Math.max(...o.cornerV)), v = o.cornerV[i], kg = 0.5 * RHO * c.ClA * v * v / G;
    return v > 0 && kg >= AERO_FIT.noteKg ? 'Downforce: in ' + theCorner(i) + ' (' + fmt(v * 3.6) + ' km/h) the air pushed the car down like ' + fmt(kg) + ' kg sitting on it, for extra grip. Downforce grows with speed: at half the speed it is only a quarter.' : null;
  },
  (o, c) => {
    const wh = (o.dragAero || 0) / 3600;
    return !c.dCdAero && !c.act || Math.abs(wh) < 1 ? null : wh > 0 ? 'The wing and aero parts cost ' + fmt(wh) + ' Wh of extra air drag on this drive.'
      : 'The aero parts saved ' + fmt(-wh) + ' Wh of air drag on this drive.';
  },
  (o, c) => c.act ? 'DRS: the active wing lay flat for ' + fmt(o.drsT) + ' s of the ' + fmt(o.t) + ' s drive, on the straights. It stood up again for every bend and every time the driver braked.' : null,
  // B06: the fade note waits longer for brakes that start to fade later (carbon-ceramic)
  (o, c) => o.maxT > NOTES.brakeHotC + ((c.B.fadeStart ?? BRAKE_HEAT.fadeStart) - BRAKE_HEAT.fadeStart) ? 'The brakes got scorching hot on the way down (peak ' + fmt(o.maxT) + ' \u00b0C) and started to fade. Try disc brakes, a lighter car, or regenerative braking.'
    : o.heat > o.drag * NOTES.brakeHeatShare && c.regen === 0 ? 'A lot of energy was thrown away as brake heat. A system that can regenerate would save some of it.' : null,
  // B06: big brakes are only as good as the tyres; brakes too big for the rim fell back to Disc
  (o, c) => c.B.dec > BRAKE.disc.dec && c.bdec < c.B.dec ? 'Your brakes could stop at ' + g(c.B.dec) + ', but your tyres can only stop at ' + g(c.bdec) + '. Try stickier tyres to use them.' : null,
  (o, c) => c.brakeSnap ? BRAKE[c.brakeSnap].n + ' brakes need ' + BRAKE[c.brakeSnap].minRim + '-inch wheels or bigger, so this car used Disc brakes instead.' : null,
  (o, c) => c.regen > 0 && o.regen > 0 ? 'Regenerative braking put back ' + fmt(o.regen / 3600, 0) + ' Wh on the downhill and the stops.' : null,
  (o, c) => c.frame === 'carbon' || c.panels === 'carbon' ? 'Carbon fibre saved ' + fmt(MASS.frame + MASS.bodyPerArea * c.area - c.frameM - c.panelM) + ' kg over an all-steel body, but the frame and panels cost ' + money(c.costParts.frame + c.costParts.panels) + '. Lighter cars climb, stop and turn with less energy.' : null,
  // the power system: turbo lag, the hybrid battery, all-wheel drive, thirsty engines
  (o, c) => c.boostV > NOTES.lagMs ? 'Turbo lag: the ' + ASPIRATION[c.picks.asp].n.toLowerCase() + ' is spun by the exhaust, so it hardly helps until about ' + fmt(c.boostV * 3.6) + ' km/h. Below that the engine only makes ' + fmt(c.Plow / 1000) + ' of its ' + fmt(c.Pmax / 1000) + ' kW. A twin turbo or a supercharger gives the push sooner.' : null,
  (o, c) => !c.mot ? null : o.flats > 0 ? 'The ' + c.mot.kWh.toFixed(1) + ' kWh hybrid battery ran flat after ' + fmt(o.flatX) + ' m' + (o.flats > 1 ? ' (and ' + o.flats + ' times in all)' : '') + '. Flat out, the ' + fmt(c.mot.P / 1000) + ' kW motor empties it in about ' + fmt(c.mot.B0 * c.mot.eff / c.mot.P) + ' s. Then the engine worked alone until braking put some charge back.'
    : 'The hybrid battery never ran flat: the ' + fmt(c.mot.P / 1000) + ' kW motor helped all the way round.',
  (o, c) => c.mot ? 'Fuel used: ' + Wh(o.fuel) + '. Battery used: ' + Wh(o.batt) + '.' : null,
  // B07: the air conditioning's share of the energy
  (o, c) => c.acPower > 0 && o.net > 0 ? 'The air conditioning used ' + Wh(c.acPower * o.t) + ' (' + fmt(c.acPower * o.t / o.net * 100) + ' % of the energy) keeping you cool. Switch it off and the car goes further.' : null,
  (o, c) => c.drive > GRIP.driveShare ? 'All-wheel drive: all four tyres push, so it can use much more of their grip to launch. 0 to 100 km/h in ' + c.t100.toFixed(1) + ' s.' : null,
  (o, c) => c.motorP && c.Pmax / 1000 < c.motorP - NOTES.battShortKW ? 'The battery can only give ' + fmt(c.Pmax / 1000) + ' kW, so the ' + fmt(c.motorP) + ' kW motor never gets its full power. A bigger battery or a different chemistry would help.' : null,
  (o, c) => isEngine(c.picks) && c.picks.L >= NOTES.bigEngineL ? 'Big engine, big thirst: the ' + c.picks.L.toFixed(1) + ' L ' + LAYOUT[c.picks.layout].n + ' turns only ' + fmt(c.eff * 100) + ' % of its fuel into push when cruising, and this drive used ' + fmt(o.whkm) + ' Wh per km. It also weighs ' + fmt(c.pt) + ' kg with its gearbox.' : null,
  (o, c) => c.picks.tune === 'race' ? 'Race tune: huge power, but race engines waste more fuel and cost ' + money(c.powerCosts[0][1]) + '.' : null,
  (o, c) => c.m > NOTES.heavyKg ? 'Heavy car (' + fmt(c.m) + ' kg). Climbing and stopping both cost more with extra mass.' : null,
  (o, c) => c.eff < NOTES.lowEff ? 'Only about ' + fmt(c.eff * 100) + '% of the fuel energy reaches the wheels. The rest leaves as heat from the engine.'
    : 'About ' + fmt(c.eff * 100) + '% of the stored energy reaches the wheels. Most of the losses are in the air, the tires and the brakes.',
  o => {
    if (o.kind !== 'stopped') return null;
    const cv = o.cornerV.map(v => fmt(v * 3.6)), tight = TRACK.corners.reduce((a, k, i) => k.radius < TRACK.corners[a].radius ? i : a, 0), fast = o.cornerV.indexOf(Math.max(...o.cornerV));
    return 'Corners: ' + TRACK.corners.length + ' of them. The slowest was ' + theCorner(tight) + ' (' + TRACK.corners[tight].radius + ' m radius) at ' + cv[tight] + ' km/h. The fastest was ' + theCorner(fast) + ' at ' + cv[fast] + ' km/h. Tighter corners need more grip, so the driver slows right down for them.';
  },
  o => o.trial && o.kind === 'stopped' ? 'Time trial: flat out on the straights (top speed ' + fmt(o.top * 3.6) + ' km/h), braking hard for every bend. Then ' + fmt(Math.max(o.left, 0)) + ' m to spare at the wall. Going fast costs energy: ' + fmt(o.whkm) + ' Wh per km.' : null,
  (o, c) => o.kind === 'rolled' ? 'Top heavy! The centre of mass is ' + c.hcg.toFixed(2) + ' m up, but the wheels are only ' + c.track + ' m apart. In ' + theCorner(o.corner) + ' the sideways push got bigger than the car could take without lifting its inside wheels (it tips at ' + g(c.aTip) + '). Try a lower body, stiffer suspension, or a calmer driver.'
    : o.kind === 'spun' ? 'The driver asked the tyres for about ' + fmt(o.maxUse * 100) + ' % of their grip in ' + theCorner(o.corner) + '. Past ' + fmt(c.spinAt * 100) + ' % the car cannot hold its line and spins off. A calmer or more skilled driver would slow down more before the bend.'
    : o.slides > 0 && !(c.esc && o.escT > 0) ? 'The tyres ran out of sideways grip and the car slid wide ' + o.slides + (o.slides > 1 ? ' times.' : ' time.') + ' Sliding scrubs off speed and wastes energy.' : null,
  // B13a (chassis): where the weight sits
  (o, c) => o.kind === 'spun' && c.balance === 'tail-heavy' ? 'Your tail-heavy car spun at ' + theCorner(o.corner) + ': the back tyres gave up first (oversteer). Try a calmer driver or move the engine forward.'
    : o.kind !== 'spun' && o.slides > 0 && c.balance === 'nose-heavy' ? 'Your nose-heavy car ran wide at ' + theCorner(o.slideAt) + ': the front tyres gave up first (understeer). Slow, but safe: it scrubs off speed instead of spinning.' : null,
  (o, c) => o.kind === 'stopped' && MOUNT[c.mount].drive === 'rear' && c.wf <= CHASSIS.launchNoteWf && c.t100 < zeroTo100({ ...c, launch: GRIP.driveShare }) ? 'Rear-wheel drive with the weight at the back: great launch, 0\u2013100 in ' + c.t100.toFixed(1) + ' s. Speeding up shifts weight onto the back wheels, right where the push is.' : null,
  // B07: stability control and the roll cage
  (o, c) => c.esc && o.escT > 0 ? 'Stability control stepped in for ' + fmt(o.escT, 1) + ' s: when the car started to slide it cut the power and braked single wheels to bring it back. Safer, but slower. That is why racing drivers switch it off.'
    : c.esc && o.kind === 'stopped' ? 'Stability control was ready, but the car never slid, so it never had to step in.' : null,
  // B06: big brakes let the driver brake later, so a top-heavy car can arrive at the bend too fast
  (o, c) => o.kind === 'rolled' && c.B.dec > BRAKE.disc.dec ? 'The big brakes let the driver brake later and harder, so the car arrived at ' + theCorner(o.corner) + ' a little too fast. A top-heavy car punishes late braking. A calmer driver, or a lower car, would make it.' : null,
  (o, c) => c.cage && o.kind === 'rolled' ? 'The roll cage kept the driver safe when the car went over. It did its job, but its ' + fmt(CAGE.mass) + ' kg sit high up, which makes the car tip a little sooner.' : null,
  // suspension: a lift kit that tipped it over
  (o, c) => o.kind === 'rolled' && c.drop < 0 ? 'The ' + fmt(-c.drop * 100) + ' cm lift raised the body, the engine and the driver, so all that weight sat higher (centre of mass ' + c.hcg.toFixed(2) + ' m) and the car tipped at just ' + g(c.aTip) + '. Put it back to standard height, or lower it, and it tips later.' : null,
  // B04: a spin that a taller sidewall might have caught
  (o, c) => o.kind === 'spun' && c.tyre.spin < TALL_SPIN && o.maxUse <= c.spinAt + TALL_SPIN - c.tyre.spin ? 'A taller sidewall might have caught that spin. Tall, soft sidewalls bend and warn the driver before the tyre lets go: with 70 % sidewalls the limit would be ' + fmt((c.spinAt + TALL_SPIN - c.tyre.spin) * 100) + ' %.' : null,
  // B04: tyres that grip harder than the car can stay upright
  (o, c) => tyresTip(c) && o.kind !== 'rolled' ? 'These tyres grip so hard (' + g(c.aLat) + ') that the car would tip over (' + g(c.aTip) + ') before they slide. The driver had to stay under the tip limit, so some of that grip was wasted. A lower car could use it all.' : null,
  (o, c) => c.aTip < c.aLat && o.kind !== 'rolled' && !tyresTip(c) ? 'Watch out: this car tips over (' + g(c.aTip) + ') before its tyres slide (' + g(c.aLat) + '). Top-heavy cars need a careful driver.' : null,
  (o, c, drv) => drv.boldness < NOTES.timid && o.kind === 'stopped' ? 'Timid driver: very safe, but slow through the bends.' : null,
  (o, c, drv) => drv.skill < NOTES.learner && o.kind === 'stopped' ? 'Learner driver: reacts late and guesses the grip, so the bends get close to the limit.' : null,
  (o, c) => c.Su.k > NOTES.softK ? 'Comfort suspension lets the body lean in corners, which costs grip (' + g(c.aLat) + '). Sport or Race would corner faster, but the ride gets bumpier.'
    : c.Su.k < NOTES.stiffK && c.Su.type !== 'coil' ? 'Race suspension keeps the car flat in corners (' + g(c.aLat) + ' of grip). Fast, but every bump comes straight through the seat.' : null,
  (o, c) => c.ride > SUSP_NOTES.harshStars ? null
    : c.Su.type === 'coil' && c.Su.stiff >= SUSP_NOTES.stiffCoil ? 'Coilovers wound up to ' + c.Su.stiff + ' of 10: the car stays flat and grips (' + g(c.aLat) + '), but the ride is only ' + c.ride + (c.ride > 1 ? ' stars' : ' star') + '. Every crack in the road comes through the seat.'
    : c.drop >= SUSP_NOTES.slamDrop ? 'Slammed ' + fmt(c.drop * 100) + ' cm: low weight and less drag (Cd ' + c.Cd.toFixed(3) + '), but the springs are so short the ride is only ' + c.ride + (c.ride > 1 ? ' stars' : ' star') + '.' : null,
  (o, c) => c.airLow && o.lowT > 0 ? 'The air suspension sank ' + fmt(SUSP_TYPE.air.lowDrop * 100) + ' cm whenever the car went faster than ' + fmt(SUSP_TYPE.air.lowAt) + ' km/h: ' + fmt(o.lowT / Math.max(o.t, 1e-9) * 100) + ' % of this drive. Sitting low, it slipped through the air a little easier.' : null,
  (o, c) => c.hcg < NOTES.lowCgM && c.S.storeH < NOTES.lowStoreM ? 'The heavy battery sits low in the floor. That keeps the centre of mass low (' + c.hcg.toFixed(2) + ' m), so the car leans less in corners.'
    : c.hcg > NOTES.highCgM ? 'Tall body, high centre of mass (' + c.hcg.toFixed(2) + ' m). Weight swings onto the outside wheels in corners, so it can\'t corner as fast.' : null,
  // B04: eco tyres limited the bends
  (o, c) => {
    if (c.mu >= NOTES.hardMu) return null;
    const reached = o.cornerV.filter(v => v > 0);
    return 'Eco tyres limited the bends: they only grip ' + g(c.aLat) + (reached.length ? ', so the slowest corner was taken at ' + fmt(Math.min(...reached) * 3.6) + ' km/h' : '') + '. They roll easily and save energy, but stopping takes longer too.';
  },
  (o, c) => c.mu > NOTES.grippyMu ? 'Grippy tires stop well but cost extra energy to roll.' : null,
  // B04: slicks wear out
  o => o.tyreWear > WHEEL_NOTES.wearUSD ? 'These tyres wear out fast: this ' + (o.dist / 1000).toFixed(1) + ' km drive used about $' + fmt(o.tyreWear) + ' of rubber. A whole race would need several sets.' : null,
];

export const notes = (o, c, drv) => NOTE_RULES.map(rule => rule(o, c, drv)).filter(n => n);

/* The result grid, in order. Each stat maker: (out, spec, ctx) → { label, value, unit }, or null to skip it.
   ctx: { best } (the best trial time so far, s, or null). */
export const STATS = [
  o => o.trial ? { label: 'Trial time', value: o.finishT === null ? 'DNF' : fmt(o.finishT, 1), unit: o.finishT === null ? 'did not finish' : 's' } : null,
  (o, c, x) => o.trial ? { label: 'Best time', value: x.best === null ? '\u2013' : fmt(x.best, 1), unit: 's' } : null,
  o => o.trial ? { label: 'Top speed', value: fmt(o.top * 3.6), unit: 'km/h' } : null,
  o => o.trial && o.t100 !== null ? { label: '0 to 100 km/h', value: fmt(o.t100, 1), unit: 's on the track' } : null,
  o => ({ label: 'Time', value: fmt(o.t), unit: 's' }),
  (o, c) => ({ label: 'Car price', value: money(c.cost), unit: priceWord(c.cost) }),
  o => ({ label: 'This drive cost', value: o.fillCost < 1 ? fmt(o.fillCost * 100) : '$' + o.fillCost.toFixed(2), unit: o.fillCost < 1 ? 'cents' : 'to fill back up' }),
  o => ({ label: 'Tyre wear', value: o.tyreWear < 1 ? fmt(o.tyreWear * 100) : '$' + fmt(o.tyreWear), unit: o.tyreWear < 1 ? 'cents of rubber' : 'of rubber' }), // B04
  o => ({ label: 'Average', value: fmt(o.avg * 3.6), unit: 'km/h' }),
  o => ({ label: 'Energy used', value: fmt(o.net / 3600), unit: 'Wh' }),
  (o, c) => c.mot ? { label: 'Fuel used', value: fmt(o.fuel / 3600), unit: 'Wh' } : null,
  (o, c) => c.mot ? { label: 'Battery used', value: fmt(o.batt / 3600), unit: 'Wh' + (o.flats ? ', ran flat' : '') } : null,
  o => ({ label: 'Efficiency', value: fmt(o.whkm), unit: 'Wh per km' }),
  o => ({ label: 'Estimated range', value: fmt(o.range), unit: 'km on this load' }),
  o => {
    const reached = o.cornerV.filter(v => v > 0);
    return { label: 'Slowest corner', value: fmt((reached.length ? Math.min(...reached) : 0) * 3.6), unit: 'km/h' };
  },
];

/* Where the energy went: one stacked bar per run (this run and the one before), on one shared Wh scale.
   Each slice: [short name, key in out, colour variable]. The engine-or-motor slice is named for the car. */
const SLICES = [['air', 'drag', '--e-air'], ['rolling', 'roll', '--e-roll'], ['scrub', 'scrub', '--e-scrub'], ['brake heat', 'heat', '--e-heat'], [null, 'loss', '--e-loss']];
const LOSS_NAME = { ice: 'engine', hybrid: 'engine', ev: 'motor', h2: 'fuel cell' };
const lossNames = new WeakMap(); // out → what its engine-or-motor slice is called (the old run's car may differ)
const sliceName = (o, n) => n ?? lossNames.get(o) ?? 'engine or motor';
const used = o => SLICES.reduce((a, [, k]) => a + Math.max(o[k], 0), 0);

function energyBars(o, prev, prevN) {
  const runs = [[o, 'this run'], ...(prev ? [[prev, 'run ' + prevN]] : [])], most = Math.max(...runs.map(([r]) => used(r)), 1);
  const bar = ([r, label]) => '<div class="erun"><small>' + label + '</small><div class="ebar" style="width:calc((100% - 6.5em) * ' + (used(r) / most).toFixed(4) + ')">' +
    SLICES.map(([n, k, col]) => r[k] > 0 ? '<i style="flex-grow:' + r[k] + ';background:var(' + col + ')" data-label="' + sliceName(r, n) + ' ' + fmt(r[k] / 3600) + '"><span>' + sliceName(r, n) + ' ' + fmt(r[k] / 3600) + '</span></i>' : '').join('') +
    '</div><b>' + fmt(used(r) / 3600) + ' Wh</b>' + (r.regen > 0 ? '<em>+' + fmt(r.regen / 3600) + ' Wh back from regen</em>' : '') + '<div class="eunder"></div></div>';
  let grew = null; // the slice that grew most, if it more than doubled
  if (prev) for (const [n, k] of SLICES) {
    const was = prev[k] / 3600, now = o[k] / 3600, x = now / was;
    if (was >= 1 && x > ENERGY_BARS.growth && (!grew || x > grew.x)) grew = { n: sliceName(o, n), x };
  }
  const why = grew ? (o.trial && !prev.trial ? ' when flat out' : ' since run ' + prevN) : '';
  return '<div class="ebars">' + runs.map(bar).join('') + '</div>' +
    (grew ? '<p class="note">' + grew.n[0].toUpperCase() + grew.n.slice(1) + ' \u00d7' + fmt(grew.x, grew.x < 3 ? 1 : 0) + why + '.</p>' : '');
}

/* white or dark text, whichever stands out more on this slice's colour ('rgb(r, g, b)') */
const lum = c => { const [r, g, b] = c.match(/[\d.]+/g).map(n => { n /= 255; return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const textOn = bg => { const L = lum(bg); return (1.05) / (L + 0.05) >= (L + 0.05) / (lum('rgb(20,33,43)') + 0.05) ? '#fff' : '#14212b'; };

/* Slices too thin for their name get it underneath, on a short line, in their colour. Needs the page laid out. */
export function fitEnergyLabels(root = document) {
  for (const run of root.querySelectorAll('.erun')) {
    const under = run.querySelector('.eunder'); under.innerHTML = '';
    const left = run.querySelector('.ebar').getBoundingClientRect().left, room = run.getBoundingClientRect().width, thin = [];
    for (const i of run.querySelectorAll('.ebar i')) {
      i.classList.remove('thin');
      const r = i.getBoundingClientRect(), fits = r.width >= Math.max(ENERGY_BARS.insidePx, i.firstChild.scrollWidth + 8);
      i.classList.toggle('thin', !fits); i.style.color = textOn(getComputedStyle(i).backgroundColor);
      if (!fits) thin.push({ i, mid: r.left - left + r.width / 2 });
    }
    // Each label hangs on a leader from its slice: right of the leader or left of it, on line 0, 1, 2...
    // Labels may not overlap on a line, and no leader may cross a label. Search for the fewest lines that works.
    const tags = thin.map(({ i, mid }) => {
      const tag = document.createElement('span'); tag.textContent = i.dataset.label; tag.style.color = i.style.background; under.appendChild(tag);
      return { tag, mid, w: tag.getBoundingClientRect().width };
    });
    const ok = (p, q) => !(p.L === q.L && p.a < q.b + 6 && p.b > q.a - 6) && !(q.L > p.L && q.mid > p.a - 3 && q.mid < p.b + 3) && !(p.L > q.L && p.mid > q.a - 3 && p.mid < q.b + 3);
    const spots = t => [mid => mid + 4, mid => mid - 4 - t.w].map(f => f(t.mid)).filter(a => a >= 0 && a + t.w <= room);
    const fit = (k, lines, placed) => {
      if (k === tags.length) return placed;
      const t = tags[k];
      for (let L = 0; L < lines; L++) for (const a of spots(t)) {
        const p = { a, b: a + t.w, L, mid: t.mid };
        if (placed.every(q => ok(p, q))) { const got = fit(k + 1, lines, [...placed, p]); if (got) return got; }
      }
      return null;
    };
    let placed = null;
    for (let lines = 1; !placed && lines <= tags.length; lines++) placed = fit(0, lines, []);
    placed = placed || tags.map((t, L) => ({ a: Math.max(0, Math.min(t.mid + 4, room - t.w)), L, mid: t.mid })); // no tidy fit: one per line
    placed.forEach((p, k) => {
      const tag = tags[k].tag;
      tag.style.left = p.a + 'px'; tag.style.top = (4 + p.L * 15) + 'px';
      tag.style.setProperty('--x', (p.mid - p.a) + 'px'); tag.style.setProperty('--h', (4 + p.L * 15 + 7) + 'px');
    });
    const lanes = placed.length ? Math.max(...placed.map(p => p.L)) + 1 : 0;
    under.style.height = (lanes ? 4 + lanes * 15 + 4 : 0) + 'px';
  }
}
let fitting = false;
const watchFit = () => { // fit again when the page changes width or the theme flips (the text colour depends on it)
  if (fitting) return; fitting = true;
  addEventListener('resize', () => fitEnergyLabels()); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => fitEnergyLabels());
};

/* the headline: how the drive ended */
function head(o, newBest, prevBest) {
  return {
    stopped: o.trial ? 'Time trial: ' + fmt(o.finishT ?? 0, 1) + ' s' + (newBest && prevBest !== null ? ', a new best!' : '') : 'Stopped ' + fmt(Math.max(o.left, 0)) + ' m before the wall', crash: 'Hit the wall at ' + fmt(o.vImpact * 3.6) + ' km/h',
    empty: 'Ran out of energy after ' + fmt(o.dist) + ' m', stuck: 'Could not get up the hill (' + fmt(o.dist) + ' m)', slow: 'Took too long',
    rolled: 'Rolled over in ' + theCorner(o.corner) + ' at ' + fmt(o.vImpact * 3.6) + ' km/h', spun: 'Spun off in ' + theCorner(o.corner) + ' at ' + fmt(o.vImpact * 3.6) + ' km/h'
  }[o.kind];
}

/* draws the report for a finished sim. best: best trial time so far (s, or null); newBest, prevBest: did this run beat prevBest? */
export function showReport(s, { best, newBest, prevBest, prev = null, prevN = 0 }) {
  const o = s.out, c = s.c;
  lossNames.set(o, LOSS_NAME[c.picks.type] ?? 'engine or motor');
  const stat = x => '<div class="stat"><small>' + x.label + '</small><strong>' + x.value + '</strong> <em>' + x.unit + '</em></div>';
  $('#result').innerHTML = '<div class="res"><h3 class="' + (o.kind === 'stopped' ? 'ok' : 'bad') + '">' + head(o, newBest, prevBest) + '</h3>' +
    '<div class="grid">' + STATS.map(m => m(o, c, { best })).filter(x => x).map(stat).join('') + '</div>' +
    '<h3 style="font-size:20px;margin-bottom:2px">Where the energy went</h3>' + energyBars(o, prev, prevN) +
    '<h3 style="font-size:20px;margin-bottom:2px">Test driver notes</h3><ul>' + notes(o, c, s.drv).map(n => '<li>' + n + '</li>').join('') + '</ul></div>';
  fitEnergyLabels($('#result')); watchFit();
}

/* The A to F report card (from grades.js reportCard): big overall letter, the car's personality, then one row per grade. */
const chip = L => '<b class="chip-grade g' + L + '">' + L + '</b>';
export const cardHtml = r => '<div class="rcard"><div class="rcard-top">' + chip(r.overall).replace('chip-grade', 'chip-grade big') +
  '<div><strong>' + r.persona.n + '</strong><em>' + r.persona.hint + '</em></div></div><div class="rcard-rows">' +
  Object.values(r.g).map(x => chip(x.letter) + '<div>' + x.line + '</div>').join('') + '</div></div>';

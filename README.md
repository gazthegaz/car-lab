# Car Lab

Sketch a car body, pick what powers it, then see where the energy goes.
A browser car design and energy simulator for kids, inspired by the 1990s
educational car-building games.

No build step and no runtime dependencies: plain HTML, CSS and ES modules.

Play it: https://gazthegaz.github.io/car-lab/

## Run it

```bash
npm start
```

Then open http://127.0.0.1:5173/. (Any static server works. Opening
`index.html` straight from disk won't, because browsers block ES modules on `file://`.)

## Test it

```bash
npm test
```

Uses Node's built-in test runner (Node 20 or newer). The tests check the physics core:
the energy books balance, shape changes drag, badges are earnable (and the default car earns none), each challenge's starting car fails and its recipe passes, regen works on the downhill,
heavier cars heat their brakes more, cornering grip responds to weight, height and suspension, heavy cars brake and launch a bit softer per kilo (tyre load), turbos lag, a hybrid's battery can run flat, the quick picks keep their old numbers, wings add grip in fast bends but cost drag, all-wheel drive launches harder but weighs, costs and wastes a little more, real cars built in the lab cost about their showroom price, the default car stops before the wall, and on the Speedway and Endurance (B23) the books balance, power pays off and a small tank runs dry.

## Tweak it

All the physics numbers live in [`src/tuning.js`](src/tuning.js): power systems and their parts (engines, turbos, gearboxes, motors, batteries),
wheels, tyres, brakes, suspension, which wheels push (`DRIVE`), the three courses and their corners (`TRACKS`: the Hill circuit `TRACK`, `SPEEDWAY`, `ENDURANCE`), cornering grip, the drag formula, how mass adds up and how the
test driver behaves. Each one has its unit next to it. Change one, reload, and
run the same car again.

## Code map

| File | What it does |
| --- | --- |
| `src/tuning.js` | Every tunable number |
| `src/body.js` | Turns a drawn outline into length, height, area and Cd; the hard points (`hardPoints`, `hardOf`: wheels, driver, engine, battery, tanks) and `snap`, which pushes the outline out to clear them |
| `src/sim.js` | Track shape (B23: `trackH`, `trackGrade`, `headingAt`, `cornerAt` and `Sim` take the course, the Hill circuit if left out), `buildSpec` (runs the spec pieces, then totals), `loadGrip` and `downGrip` (B22: tyres grip a little less per kilo when loaded; bends, braking, launches, regen and downforce use them) and the step-by-step physics (it also records a speed sample every 10 m in `trace`) |
| `src/spec/body.js` | Spec piece: Cd, frontal area, frame and panel materials |
| `src/spec/wheels.js` | Spec piece: wheels and tyres (tyre size, rims, compounds, spinning mass, spin limit, wear) |
| `src/groups/wheels.js` | Option groups for the Wheels & tyres page (`GROUPS`, the Customise pickers) |
| `src/spec/brakes.js` | Spec piece: brakes (drum to carbon-ceramic, cooling ducts, minimum rim size) |
| `src/groups/brakes.js` | The Brakes page's option groups (`GROUPS`), and `fitBrakes` to swap brakes that no longer fit the rim |
| `src/spec/power.js` | Spec piece: the power system, plus the composer that turns part picks (engine, motor, battery, fuel cell) into numbers |
| `src/spec/chassis.js` | Spec piece: wheelbase, track and engine position; `layout(state)` (where the heavy parts sit) and the weight split, launch grip and balance; `driveKey(state)` (which wheels push), `dropEvDrive(state)` (a switch to electric, or an electric save, clears the AWD pick) and the all-wheel-drive kit (B21: mass, spinning mass, cost, the extra gears' loss) |
| `src/spec/driver.js` | Spec piece: the driver's mass and seat height |
| `src/spec/suspension.js` | Spec piece: suspension parts (springs, dampers, anti-roll bar, ride height, coilovers, air), plus `suspension(parts)`, which adds them up |
| `src/groups/suspension.js` | The Suspension page's option groups (`GROUPS`): the quick picks and Customise |
| `src/spec/aero.js` | Spec piece: rear wing and aero add-ons (Cd change, downforce area ClA, the DRS flap) |
| `src/pages.js` | The parts pages as data: `PAGES` (the nav, in build order: see *Page order* below), `GROUPS`, `getPath`/`setPath`, delta labels and `groupHtml`. Pure: no DOM |
| `src/groups/<page>.js` | One file per page (power, chassis, wheels, brakes, suspension, body, materials, aero, driver), each exporting that page's option groups (`GROUPS`) |
| `src/groups/power.js` | The Power page's groups: the power system and storage quick picks, then Customise (famous-engine presets, engine, hybrid, motor, battery and fuel cell parts) |
| `src/groups/index.js` | Collects every page file's groups into one list |
| `src/groups/aero.js` | The Aero page's option groups (`GROUPS`) |
| `src/spec/extras.js` | Spec piece: stability control, roll cage and comfort extras (air conditioning, sound deadening) |
| `src/groups/driver.js` | Option groups for the Driver page: cruise speed, boldness and skill sliders, and stability control |
| `src/groups/extras.js` | Option groups for the roll cage (Materials page) and comfort extras (Body page) |
| `src/groups/chassis.js` | Option groups for the Chassis page (wheelbase, track width, engine or motor position, which wheels push), plus spec sheet rows (`SPEC_ROWS`, the weight balance) |
| `src/groups/body.js` | The Body page has no groups of its own (the drawing is `sketch.js`); it passes on `SPEC_ROWS` from `chassis.js` for older imports |
| `src/sketch.js` | Drawing the body: the hard-point ghosts, snapping (`setStroke`, and `resnap` when the parts change, from the kid's own line in `st.stroke`), the glow and the note. B19: a drawing is simplified to at most 24 dots on release; pressing a dot or the line edits (drag a dot, double-click the line to add one, right-click, long press or the ✕ to remove one), pressing the empty grid draws afresh; the live snap preview while dragging; the outline Undo (`pushOutline`, the Undo button, Ctrl/Cmd+Z); the keyboard (arrows, comma and full stop, Delete, Enter, Escape) |
| `src/car3d.js` | The 3D car, pure: `slices` (the outline cut into upright slices), `build3d` (triangles from the side drawing, wheels, wing and paint) and `render3d` (draws them into a small pixel picture, any angle). Looks only: the physics never reads it |
| `src/chase.js` | The chase view's world, pure: `course3d` (road, kerbs, trees, signs, finish banner and wall as triangles, made once per course), `pose` (how the body leans and dips) and `drawChase` (camera, road and car into two pictures, drawn by `paint` in `car3d.js`). Looks only |
| `src/chaseview.js` | The Side / Chase switch on the Test drive page (remembered in `carlab.view`), and the chase view on the drive canvas: sky, hills, shadow, tyre smoke; dusk colours in dark mode |
| `src/view3d.js` | The 3D car on the Body page: slow turn, drag or arrow keys, rebuilt when the car changes (`liveInfo` in `sketch.js` gives the shape while a dot is dragged) |
| `src/edit.js` | B19, pure: `simplify` (Ramer–Douglas–Peucker on a closed outline), `nearestDot`, `nearestSegment`, `addDot`, `removeDot`, `moveDot` and `pushUndo` |
| `src/tunnel.js` | Wind tunnel smoke |
| `src/drive.js` | Test drive scene and track strip (labels stay readable on a phone; a narrow strip shows every other corner number); B23: a name line over each course's strip and a thin strip with a dot for the Speedway and Endurance |
| `src/courses.js` | B23, pure: the three courses in one run. `courseLabel`, `ending`, `finishAll` (a reset mid-run finishes the courses still driving, so their row fills in), the run log's `resultCell`, the report's `courseTable`, `courseNote` (at most one note per extra course) and `runAll` |
| `src/bin.js` | Builds each page from its groups (quick picks, then one Customise expander), `refreshSpec()` and `PRICE_ROWS` |
| `src/trace.js` | The speed trace under the track strip (this run or a finished drive, the last run as a ghost with an optional label, the best trial), the x scale `sx` the strip shares, and `textScale` (how much to grow labels on a small screen) |
| `src/summary.js` | The car summary on every page: picture, five stats with a change flash, the full spec sheet and the trophies; a bottom bar on a phone (its real height sets `--barH`, the page's bottom padding) |
| `src/hud.js` | The HUD during a drive |
| `src/report.js` | The report: verdict, report card, four result tiles with the lab sedan (the default car, driven the same way) under each, the efficiency scale, a details line, energy bars (`energyBars(runs, note)`: this run and the last, on one scale; Compare uses it too) and test driver notes |
| `src/whatif.js` | "What if…?" under the report's energy bars (B14): `powerParts` (the power to hold a speed), `sweep` (quick hidden drives of copies of the car: cruise speed, mass, Cd, tyres; the list is `SWEEPS`) and `mountWhatIf`, which draws the two SVG charts when it's opened |
| `src/grades.js` | The A to F report card: two hidden standard tests (90 km/h cruise, time trial), seven grades and a personality name. Pure: no DOM |
| `src/log.js` | The run log (B23: `courseDone` is every course's onFinish; the Hill circuit's logs the row and the report, the others fill in the Result cell and the course table): changed inputs, the change since the last run in the same mode, the best in each column (and, after each run, any new badges) |
| `src/badges.js` | Badges: `checkBadges(r)`, `newBadges`, and the small try/catch `loadBadges`/`saveBadges` (localStorage `carlab.badges.v1`). The badges themselves are `BADGES` in `src/tuning.js` |
| `src/shelf.js` | The trophies (`#shelf`, a grid of small badge buttons in the car summary: the side column when wide, the bottom sheet on a phone) and the "New badge!" banner in the report |
| `src/store.js` | `loadJSON(key, fallback)`, `saveJSON(key, value) → true \| false` and `storageWorks()`: localStorage helpers that never throw (private mode, a full quota, Node) |
| `src/builds.js` | Saved builds, pure: `toSaved(st)`, `fromSaved(obj)` / `readBuild(obj)` (safe loading: unknown keys dropped, bad picks back to the default, sliders clamped, missing fields from `DEFAULTS`), `bodyOf(state)`, `stateFor(partial)`, `readyKey(state)` (the unchanged ready-made car it is, or null: those win no trophies or stars), and the slot functions on the stored object (`carlab.builds.v1`) |
| `src/saves.js` | `applyBuild` (the one way to load a whole car), autosave (`scheduleSave`, `saveNow`, `startCar`), Start over with its Undo, and the "My cars" dialog (`#saves`), with the ready-made cars (`READY` in `src/tuning.js`) |
| `src/challenges.js` | Challenges, pure: `checkChallenge(ch, r)` → `{ pass, stars, score, rules }`, `starsFor`, `record` (stars and the best only go up), and the safe `loadChallenges`/`saveChallenges` (localStorage `carlab.challenges.v1`, separate from the badges). The challenges themselves are `CHALLENGES` in `src/tuning.js` |
| `src/challengeview.js` | The Challenges button (under My cars in the car summary) and dialog (`#challengesDlg`), Start (loads the challenge's car with `applyBuild`), the banner above the page tabs (`#chBanner`, with Stop challenge), and the result card at the top of the report |
| `src/compare.js` | B15: pin a build as A (`pinFromRun`, `pinFromSave`) and set it beside B (the newest run, or one picked) on the Compare page: `compareRows` (the key numbers with their changes), `gradeRows`, `traceGap`, all pure; `renderCompare` draws the page, reusing `energyBars` (`report.js`) and `drawTrace` (`trace.js`) |
| `src/main.js` | Startup (opens on page 1, Power), the page nav (with the back button), Back/Next and the frame loop (B23: Run starts one Sim per course in `TRACKS`; they step together) |

`test/fixtures/spec-before-split.json` holds `buildSpec` numbers for 14 builds from before the split (B22, tyre load, moved five 0–100 times).
If a test says one changed, your brief changed an old car's numbers: make sure it meant to.

## Page order

The pages follow what each one reads, so nothing sends you back (`test/pages.test.js` checks it):

| # | Page | Reads picks from |
| --- | --- | --- |
| 1 | Power | itself |
| 2 | Chassis | Power (which engine positions fit, whether the engine is too long) |
| 3 | Wheels & tyres | itself (it swaps brakes that no longer fit) |
| 4 | Brakes | Wheels (big discs need bigger rims) |
| 5 | Suspension | itself |
| 6 | Body | Power, Chassis and Wheels (the dashed hard points the drawing snaps around) |
| 7 | Materials | Body (panel mass grows with the drawn side) |
| 8 | Aero | Body (the wing adds to the body's drag) |
| 9 | Driver | itself |
| 10 | Wind tunnel | Body and Aero |
| 11 | Test drive | everything |
| 12 | Compare | the run log and the pinned car (B15) |

The one exception: a "Start from" body sets the wheelbase (the truck brings a long one), and the Body page says so.

## Contracts for adding features

Add to a list; don't edit a long function. The first comment line of every file states its contract.

- **A spec piece** (`src/spec/name.js`) exports `apply(state, spec)`, then gets one line in `PIECES` in `src/sim.js`.
  - Reads `state` (never writes it) and fields earlier pieces set (say which in its first line).
  - Writes its own fields on `spec`, pushes each mass as `spec.massItems.push({ n, kg, h })` (`h`: height of its centre above the road, m) and sets `spec.costParts.key = $`.
  - Never sets the totals: `buildSpec` works out `m`, `hcg`, `aLat`, `aTip`, `cost` and `t100` after all pieces. No DOM.
  - A new `costParts` key also needs a row in `PRICE_ROWS` in `src/bin.js`.
- **A report note** is one function in `NOTE_RULES` (`src/report.js`): `(out, spec, drv) → string | null`.
  `out` is `Sim.out`, `spec` is `buildSpec`'s result, `drv` is `{ boldness, skill }` (0.6 to 1.3, 0 to 1). Return `null` to stay quiet. Place it where it should read in the list.
- **A result tile** is one function in `STATS` (`src/report.js`): `(out, spec, ctx) → { label, value, unit, sub } | null`. Keep it to four: smaller numbers go in `DETAILS`.
  `ctx` is `{ best, lab }` (best trial time, s, or `null`; `lab` is `{ o, same }`, the lab sedan's drive and whether this run is it). `value` is already formatted text; `sub` is muted lines under it.
- **A details-line number** is one function in `DETAILS` (`src/report.js`): `(out, spec) → words with the number in <b> | null`.
- **An option group** is one entry in `GROUPS` in `src/groups/<page>.js` (the shape is in `src/pages.js`): `page`, `n`, `key` (a `st` path, dots allowed), and a `table`, a `slider` or `multi`.
  Optional: `depth: 'custom'` (inside the page's Customise), `look: 'seg'` or `'chips'`, `show(st)`, `value(st)` (the current value, when it isn't simply at `key`), `custom(st)` (true puts a "Custom" tag on the picked quick pick), `note(c, st)` (a hint line under the group), `only(entry, st)`, `off(entry, st)`, `pick(st, k)`, `delta: ['m', 'cost', …]`, `label`, `out(c, st)`.
  A page with no groups and no view is hidden from the nav. A new option in an existing table needs no UI code.
- **Loading a whole car** (B16): `applyBuild(x)` in `src/saves.js`, where `x` is a saved build `{ v: 1, st }` or any state-like object (`DEFAULTS`, a challenge's car). It migrates, copies into `st`, syncs the chips outside `GROUPS`, resets the sim and snaps the body. Returns `false` if the build couldn't be read (the default car is loaded instead).
  - In Node, `stateFor(partial)` (`src/builds.js`) gives a whole state like the app's: `DEFAULTS` plus the partial, checked, with `stroke`, `pts` and `info` snapped. `buildSpec(stateFor({ sys: 'gas' }))` is the default car with a gasoline engine.
  - A new `st` field goes in `src/state.js` above `DEFAULTS`; old saves get its default. Bump `carlab.builds.v1` to `v2` only if a field changes meaning.
  - Storage goes through `loadJSON` / `saveJSON` (`src/store.js`).
- **New numbers** go in `src/tuning.js`, in real units with a kid comment: a new table per option area (like `SUSP`), note thresholds in `NOTES`, sim limits in `SIM`.
  Add new tables at the end of the file, so parallel briefs don't collide.

# Car Lab

Sketch a car body, pick what powers it, then see where the energy goes.
A browser car design and energy simulator for kids, inspired by the 1990s
educational car-building games.

No build step and no runtime dependencies: plain HTML, CSS and ES modules.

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
the energy books balance, shape changes drag, regen works on the downhill,
heavier cars heat their brakes more, cornering grip responds to weight, height and suspension, turbos lag, a hybrid's battery can run flat, the quick picks keep their old numbers, and the default car stops before the wall.

## Tweak it

All the physics numbers live in [`src/tuning.js`](src/tuning.js): power systems and their parts (engines, turbos, gearboxes, motors, batteries),
wheels, tyres, brakes, suspension, the track and its corners, cornering grip, the drag formula, how mass adds up and how the
test driver behaves. Each one has its unit next to it. Change one, reload, and
run the same car again.

## Code map

| File | What it does |
| --- | --- |
| `src/tuning.js` | Every tunable number |
| `src/body.js` | Turns a drawn outline into length, height, area and Cd |
| `src/build.js` | Turns power-system part picks (engine, motor, battery, fuel cell) into the numbers the physics needs |
| `src/sim.js` | Track shape, car spec and the step-by-step physics |
| `src/sketch.js` | Drawing the body |
| `src/tunnel.js` | Wind tunnel smoke |
| `src/drive.js` | Test drive scene and track strip |
| `src/ui.js` | Parts bin, spec sheet, HUD, results and run log |
| `src/main.js` | Startup, tabs and the frame loop |

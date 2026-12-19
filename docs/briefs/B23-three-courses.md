# B23: three courses

| | |
|---|---|
| Status | ready (start after B22, tyre load, merges: both touch `src/sim.js`) |
| Depends | everything merged; B22 |
| Owns | `TRACKS` in `src/tuning.js` (the current `TRACK` becomes one entry), a course picker on the Test drive page, `src/courses.js` (new, pure: course helpers and the "all three courses" runs), `test/courses.test.js` (new) |

## Why

The author compared a 1,726 kg, 490 kW hybrid with an 859 kg, 110 kW car and asked why the time trial was so close. The answer: our one course is short and twisty, so above about 200 kW the tyres can't use more power and the straights end before power pays off. The author: "let's run the test on multiple courses? one like this, short and twisty, one with longer straights, and one that is an endurance test so we can get more data on how the cars perform?"

Three courses teach three different lessons: grip and weight (twisty), power and drag (fast), and energy, range, brake heat and tyre wear (endurance).

## Scope

1. **Courses as data.** `TRACKS` in `src/tuning.js`, each with the shape `TRACK` has today (length, finish, hill, corners), a name, a one-line kid description, and a `laps` count where it applies.
   - **Hill circuit** (the current course, unchanged, key `twisty`): 3.2 km, ten corners, the 45 m hill. Every number about it stays exactly as it is.
   - **Speedway** (key `fast`): about 6 km, two straights of at least 1.2 km each, fast sweepers (radius 250 m and up), two heavy braking zones into slower corners, gentle hills. Design it so a 450 kW car is clearly faster than a 110 kW car (measure the author's two cars on it: the gap should be much bigger than on the twisty course), and so top speed and drag (Cd) matter.
   - **Endurance** (key `endurance`): about 20 km made of laps of a mixed 4 km loop (a hill, a few slow corners, a medium straight). It tests range (some cars should run out of energy, which is a result, not a bug: rule 4), brake heat over many stops, tyre wear, and the efficiency of the drivetrain. Its result is the time, plus the energy and money used.
   Each must keep the energy books balanced (rule 5) and let the default car finish, stop before the wall and not slide (rule 4 holds on every course).
2. **One place to read the course.** Everything that reads `TRACK` today (`src/sim.js`, `src/drive.js`, `src/trace.js`, `src/report.js`, `src/whatif.js`, `src/grades.js`) takes the course instead. `Sim` gets the course as an argument (default: the twisty one), so any code that doesn't pass one gets today's numbers exactly. Keep `TRACK` exported as the twisty course so old imports still work.
3. **Picker.** On the Test drive page, a "Course" row of three buttons next to Mode, each with its kid description and length. The strip, the trace and the drive scene follow the course. The choice is saved with the build (B16) and restored on reload; old saves load on the twisty course.
4. **The standard tests stay put.** The report card, badges and challenges keep using the twisty course's hidden cruise and time trial, so no grade, badge or challenge changes.
5. **"How does it do on every course?"** In the report, a closed panel like What if (B14): opening it drives the car's time trial on all three courses as hidden runs and shows one small table, one row per course: time (or how it ended), average speed, top speed, Wh per km, brake peak, energy left, and the fill-up and tyre cost. Work it out only when opened, cache it per build. Under about 300 ms for all three on a laptop; say what it costs.
6. **Run log and Compare.** The run log's mode cell says which course ("Time trial · Speedway"). The best time is kept per course. On the Compare page, add each course's time to the key numbers if it's cheap (it reuses item 5's cache); otherwise say why not.
7. **Sim speed.** The endurance course is long, so add a ×100 sim speed button (or make ×40 faster on long courses) so a kid doesn't wait more than about 20 s.
8. **Report notes** that fit each course: on the Speedway, how much time the top speed or drag cost or saved; on Endurance, whether the car ran out of energy and how far it got, and how hot the brakes got by the end.

## Not in scope

- A track editor, real-world track copies, weather.
- New badges or challenges for the new courses (a later brief can add them).
- Pit stops, refuelling or recharging during the endurance run.

## Acceptance (one car, one drive each)

- With no course passed, `Sim` gives exactly today's numbers (the fixture and pinned times don't move).
- The default car finishes, stops before the wall and doesn't slide on all three courses.
- On the Speedway, the author's heavy fast car (about 1,730 kg, 490 kW) beats the light 110 kW car by much more than on the twisty course. Report both gaps.
- On Endurance, a car with a small battery (for example the electric quick pick at 20 % storage) runs out of energy, and the report says how far it got.
- The energy books balance on the Speedway and on Endurance (one car each, a hybrid for one of them).
- An old save without a course loads on the twisty course.

## Verify

1. Test drive: pick each course; the strip, trace and scene change; run the default car on each (time trial), and read the result and notes.
2. Open "How does it do on every course?" on the default car and on a V8: the table fills in, quickly.
3. Reload: the course choice comes back.
4. Phone at 375 px (B18's rules: 44 px targets, nothing scrolls sideways), light and dark, console clean.

## Questions (the implementer takes the defaults)

- Course names. Default: Hill circuit, Speedway, Endurance.
- Should the Speedway be a closed loop drawn as one? Default: keep today's straight-line model (start, finish, run-off, wall) for every course; the endurance laps are drawn as one long strip with lap marks.
- Does the cruise test run on every course? Default: yes, at the driver's cruise speed.

# B23: three courses

| | |
|---|---|
| Status | ready (start after B22, tyre load, merges: both touch `src/sim.js`) |
| Depends | everything merged; B22 |
| Owns | `TRACKS` in `src/tuning.js` (the current `TRACK` becomes one entry), the stacked course strips, `src/courses.js` (new, pure: course helpers), `test/courses.test.js` (new) |

## Why

The author compared a 1,726 kg, 490 kW hybrid with an 859 kg, 110 kW car and asked why the time trial was so close. The answer: our one course is short and twisty, so above about 200 kW the tyres can't use more power and the straights end before power pays off. The author: "let's run the test on multiple courses? one like this, short and twisty, one with longer straights, and one that is an endurance test so we can get more data on how the cars perform?"

Three courses teach three different lessons: grip and weight (twisty), power and drag (fast), and energy, range, brake heat and tyre wear (endurance).

## Scope

The author: "why not just expand the base idea? More features isn't necessarily better, we can run on all three courses at once or something?" So: **no course picker, no extra panel, no new mode.** Every test drive is the same button as today, and it now drives the car on all three courses at the same time.

1. **Courses as data.** `TRACKS` in `src/tuning.js`, each with the shape `TRACK` has today (length, finish, hill, corners), a name and a one-line kid description.
   - **Hill circuit** (the current course, unchanged): 3.2 km, ten corners, the 45 m hill. Every number about it stays exactly as it is.
   - **Speedway:** about 6 km, two straights of at least 1.2 km each, fast sweepers (radius 250 m and up), two heavy braking zones into slower corners, gentle hills. Design it so power, top speed and drag (Cd) clearly matter: measure the author's two cars on it (a heavy ~490 kW hybrid and a light ~110 kW car); the gap should be much bigger than on the Hill circuit.
   - **Endurance:** about 20 km of laps of a mixed 4 km loop (a hill, a few slow corners, a medium straight). It tests range (some cars run out of energy: a result, not a bug, rule 4), brake heat over many stops, tyre wear and drivetrain efficiency.
   Each keeps the energy books balanced (rule 5), and the default car finishes, stops before the wall and doesn't slide on every course (rule 4).
2. **One run, three courses.** Pressing Run test drive starts three Sims, one per course, with the same car, driver and mode (cruise or time trial). They step together.
   - **What you watch:** the drive scene follows the Hill circuit as today. Under it, the course strip becomes three thin strips stacked (one per course, each with its name and length), each with its own moving dot, so a kid sees the cars race on all three at once. The two shorter courses finish first and their dots park at the finish while Endurance carries on.
   - **Sim speed:** the long course needs more speed, so either the Endurance Sim steps faster than the others to finish about when the Hill circuit does, or add a ×100 button. Pick the simpler one that keeps a whole run under about 20 s at the top sim speed, and say which.
   - **Cost:** three Sims per frame must stay smooth; measure it.
3. **One report, three columns.** The report's headline and tiles show the Hill circuit as today. Add one small table right under the headline, one row per course: time (or how it ended), average speed, top speed, Wh per km, brake peak, energy left. That is the whole new UI in the report.
4. **Speed trace and energy bars** stay on the Hill circuit (they're drawn to its strip). Don't add per-course traces.
5. **Run log:** the Result cell becomes three short times ("115.2 · 178.4 · 702.1 s", or the ending word), with a column header naming the courses in order. The best time is kept per course.
6. **Standard tests stay put.** The report card, badges, challenges, What if and Compare keep using the Hill circuit's hidden tests, so nothing earned or graded changes. (Compare may add the two other times to its key numbers if it's one line; otherwise leave it.)
7. **Code:** everything that reads `TRACK` today (`src/sim.js`, `src/drive.js`, `src/trace.js`, `src/report.js`, `src/whatif.js`, `src/grades.js`) takes the course as an argument, defaulting to the Hill circuit, so any code that doesn't pass one gets today's numbers exactly. Keep `TRACK` exported as the Hill circuit.
8. **Report notes:** at most one per extra course, only when it says something the Hill circuit doesn't (for example "On the Speedway your top speed of 260 km/h won 14 s" or "On Endurance the battery ran out after 12.4 km").

## Not in scope

- A track editor, real-world track copies, weather.
- A course picker, a per-course mode, or a separate "every course" panel (the author wants one run that covers all three).
- New badges or challenges for the new courses (a later brief can add them).
- Pit stops, refuelling or recharging during the endurance run.

## Acceptance (one car, one drive each)

- With no course passed, `Sim` gives exactly today's numbers (the fixture and pinned times don't move).
- The default car finishes, stops before the wall and doesn't slide on all three courses.
- On the Speedway, the author's heavy fast car (about 1,730 kg, 490 kW) beats the light 110 kW car by much more than on the twisty course. Report both gaps.
- On Endurance, a car with a small battery (for example the electric quick pick at 20 % storage) runs out of energy, and the report says how far it got.
- The energy books balance on the Speedway and on Endurance (one car each, a hybrid for one of them).

## Verify

1. Test drive, time trial, default car: three strips with three dots racing; the Hill circuit result is as before (about 115 s); the three-row table fills in.
2. A V8 and the author's light car: the Speedway gap is much bigger than the Hill circuit gap.
3. The electric quick pick at 20 % storage: Endurance ends with "Out of energy" and the note says how far it got.
4. Phone at 375 px (B18's rules: 44 px targets, nothing scrolls sideways), light and dark, console clean.

## Questions (the implementer takes the defaults)

- Course names. Default: Hill circuit, Speedway, Endurance.
- Should the Speedway be a closed loop? Default: keep today's straight-line model (start, finish, run-off, wall) for every course; the Endurance strip shows lap marks.
- Cruise mode runs on every course too, at the driver's cruise speed. Default: yes.

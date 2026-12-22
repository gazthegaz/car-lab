# Car Lab

A browser car design and energy simulator for kids (about 8 to 14), inspired by the old Mac game Car Builder. Kids sketch a body, pick parts and test drive on a hilly 10-corner course, then see where the energy and money went. It's vanilla JS ES modules and canvas, with no build step and no runtime dependencies.

- `npm start`: dev server on http://127.0.0.1:5173. The browser preview config is `car-lab`.
- `npm test`: the whole suite, about 2 seconds. Everyone runs all of it.
- Code map: `README.md`. Every tunable number is in `src/tuning.js`.

## Rules

If anything contradicts these, stop and ask the author.

1. **No frameworks, no runtime deps, no build step.** It must stay hostable as static files (GitHub Pages).
2. **Every number lives in `src/tuning.js`**, in real units, with a comment a kid could follow.
3. **Kid-friendly explanations:** short sentences, real units (km/h, kg, kWh, $).
4. **Extreme builds may fail; that's the fun.** Tests never forbid failure for extreme builds. Only the **default car** (sedan, EV 80 %, sport suspension, steel, 90 km/h, boldness 85, skill 80) must finish, stop before the wall and not slide. Its time trial is about 115 s.
5. **The energy books balance.** Energy from storage = air + rolling + scrub + brake heat + drivetrain loss + motion left. Every new force or store is booked, and `test/sim.test.js` holds this.
6. **Quick picks stay simple and keep their numbers.** Depth hides behind a "Customise" expander; a one-click pick gives the same results as before.
7. **Tests are short tests of a rule:** one car, one drive. No long sweeps.
8. **Check anything visible in the browser** before calling it done, including the console.
9. **Commit after each piece of work,** saying what changed and how to try it. **Then push `main`,** with the tests green: the repo is public and the push updates the live game (https://gazthegaz.github.io/car-lab/). Push only `main`, never brief branches, and never force-push.
10. **Say "inspired by" Car Builder;** never use its name or branding in the app.
11. **Never a bare brief number to the author:** write "B01 (the engine builder)", never "B01" alone.

## Roles

Each session says which role it took in its first message.

- **Project Manager** (the default). Talks with the author, keeps the work moving and hands analysis or big builds to subagents.
  - Author ideas sent mid-task get folded in or queued in `docs/notes.md`, and the PM says where each one went.
  - Small things it just does.
- **Designer.** Turns a feature into a brief in `docs/briefs/Bnn-name.md`: why, scope, not in scope, where it goes, acceptance, verify, and questions with defaults. The PM does this itself for most features, or uses a subagent for a big design pass.
- **Implementer.** One brief, one Opus subagent in its own worktree on `brief/Bnn-name` (see `.claude/agents/implementer.md`).
  - Stays in scope, and takes the brief's defaults rather than stopping to ask.
  - Runs `npm test` and the Verify steps.
  - Hands back a few lines for the merge message, then commits on its branch.
- **Orchestrator** (the PM, when the author asks).
  - Starts implementers.
  - Checks each one once: tests green, Verify in the browser, a read of the diff. A `brief-reviewer` subagent only when the physics or energy books change.
  - Merges into `main` with the result in the merge message, then adds one line to `docs/notes.md`.

**Keep bookkeeping light:** no status boards and no ceremony. A brief's Status line, one notes file and the git log are the whole record.

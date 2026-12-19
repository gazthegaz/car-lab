# B02b. Customise as data

| | |
|---|---|
| Status | in review (brief/B02b-customise-as-data) |
| Depends on | B01 (the engine builder), B02a (parts pages) |
| Check | npm test, Verify in the browser. No physics change, so no full review |

## Why

B02a renders every quick pick from `GROUPS`, but B01's engine builder is still hand-written UI on the Power page. The options briefs B03–B09 (suspension parts, wheels, tyres, brakes, aero) need one proven pattern for Customise groups. Moving B01 onto `GROUPS` proves it on the hardest page: show and hide, greyed options, presets and sliders.

## Scope

1. **B01's sub-parts become `depth: 'custom'` groups on the Power page.** These are fuel, size, cylinders, aspiration, tune, gearbox, motor, battery chemistry, stack and tank, plus the hybrid's motor power and battery size sliders.
   - Use `show(st)` for the power type: engine groups for fuel cars and hybrids, motor and battery groups for EVs, stack and tank for hydrogen.
   - Use `off(entry, st)` for impossible combinations, for example "Too small for 8 cylinders" from `ENGINE.minLPerCyl`/`maxLPerCyl`. Use `pick(st, k)` for B01's copy-on-write `st.power` and its cylinder snapping.
2. **Presets as a group:** `{ page: 'power', depth: 'custom', n: 'Start from a famous engine', key: 'powerPreset', table: ENGINE_PRESETS, look: 'chips' }`. Add `look: 'chips'` to `groupHtml` (the `.chip` style). Picking a part afterwards clears the chip, as B01 does.
3. **The "Custom" state on quick picks:** when `st.power` differs from the bundle of its quick pick, the quick pick card shows a small "Custom" tag. Clicking the card again resets it to the bundle. Make this generic: a group can carry `custom(st)`, which returns true to show the tag. The options briefs reuse it for the suspension quick picks.
4. **0–100 in the deltas** for every Power group: `delta: ['m', 'cost', 't100']`.
5. **Delete B01's hand-written expander code** from `src/ui.js`.

## Not in scope

- New options or physics.
- Other pages' Customise groups. Those come with their own briefs, B03–B09.

## Where it goes

- `src/pages.js`: the Power groups, and the `chips` look and `custom` tag in `groupHtml`.
- `src/ui.js`: remove the B01 expander.
- `test/pages.test.js`: the tests below.

## Acceptance

- All tests pass, including B01's `test/power.test.js` unchanged.
- New short tests:
  - every B01 sub-part table appears as the `table` of some Power group;
  - with `st.sys = 'gas'`, no motor or battery group shows, and with `'ev'`, no engine group shows;
  - `groupHtml` for cylinders greys out V12 at 1.0 L and gives the reason;
  - picking the "Big V8" preset and then a small turbo clears the preset chip.
- B01's Verify steps 2–6 still pass in the browser, now on the Power page.

## Verify

1. On the Power page, open Customise under Gasoline. It shows the same parts as B01, with deltas that include 0–100.
2. Pick 1.0 L. V8 and V12 grey out with a reason.
3. Pick "F1 2026-style hybrid". The motor and battery sliders show, and the Hybrid card says "Custom". Click Hybrid, and it resets.
4. The console has no errors.

## Questions

- **Where does the Customise expander sit when the power type changes?** Default: it stays open, and only the groups for the new type show.
- **Can a slider group show the deltas too?** Default: no. The summary flash covers sliders.
- *Implementer's choices:*
  - **The preset key** is `power.preset`, not `powerPreset`, so B01's `st.power.preset` (and the run log name) keep working.
  - **All B01 sub-part tables use `look: 'chips'`**, as B01 did. A greyed chip shows its reason ("1.0 L is too small for 8 cylinders") where the delta would go, so it can be read on a phone.
  - **Two small additions to the group shape:** `get(st)` (the current value when it isn't at `key`: the parts read the quick pick's bundle while `st.power` is null) and `note(c, st)` (a hint line under a group: the hybrid's "simple hybrid" line).
  - **"Custom" for Power** means `st.power` differs from the quick pick's bundle, so re-picking the part that is already on does not tag it. Suspension and Wheels already carried `custom(st)`; the tag now draws for them too.
  - **The one-line power summary** stays under the Customise parts (`powerLine` in `src/groups/power.js`).
  - **A hidden group skips its delta labels** (`groupDeltas`), so an electric car never reads engine parts it doesn't have.


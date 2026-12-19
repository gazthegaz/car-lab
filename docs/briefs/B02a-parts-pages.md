# B02a. Parts pages and the car summary

| | |
|---|---|
| Status | in review (brief/B02a-parts-pages) |
| Depends on | B01 (the engine builder): its `st.power`, `c.t100` and Customise expander |
| Check | npm test, Verify in the browser at 1280 px and 375 px. No physics change, so no full review |
| Followed by | B02b (Customise as data): moves B01's expander into the data-driven groups |

**Page list (the target for the options briefs B03–B09).** The default list, in this order, with two small rules:

| # | Page id | Name | Holds today |
|---|---|---|---|
| 1 | `body` | Body | sketch canvas, presets, paint |
| 2 | `materials` | Materials | frame, panels |
| 3 | `power` | Power | power system, storage size, B01's Customise |
| 4 | `suspension` | Suspension | Comfort / Sport / Race |
| 5 | `wheels` | Wheels & tyres | wheels, tyres |
| 6 | `brakes` | Brakes | drum, disc |
| 7 | `aero` | Aero | nothing yet |
| 8 | `driver` | Driver | boldness, skill, **cruise speed** |
| 9 | `tunnel` | Wind tunnel | the tunnel view |
| 10 | `drive` | Test drive | the drive view, run log stays below the page |

- **A page with no option groups and no view is hidden** from the nav, so Aero appears the day its brief adds a group.
- **Cruise speed moves to the Driver page** ("the driver aims for"). It is a driving choice, not a part.

## Why

The author (2026-12-19): the UI "needs to scale better as we start fleshing out our choice options, probably need pages for each of the basic concepts, like materials, engine configuration, suspension option, etc."

Today every option sits in one long Parts bin column. B01 adds an engine builder, and B03–B09 add suspension parts, wheels, tyres, brakes and aero. One column won't hold that, especially on a phone. Kids should:
- find one idea per page, with one or two sentences on what it does;
- see what each change does to mass, price, 0–100, grip and Cd, wherever they are.

## Scope

1. **Pages.** The 10 pages above replace the three tabs and the Parts bin.
   - Each page opens with its **teach line** (below) in the `.note` style, then its option groups.
   - Body, Wind tunnel and Test drive keep their canvases and controls exactly as today.
   - Run log and Things to try stay below `.lab`, unchanged.
2. **Navigation.** One numbered tab strip at the top of the stage card, the same on every screen size.
   - Two labelled runs: **Build** (1–7) and **Test** (8–10). Number plus short name, like today's tabs.
   - It scrolls sideways when it doesn't fit (`overflow-x:auto`, `scroll-snap`), and the active tab scrolls into view. No hamburger menu.
   - At the bottom of every page: **← Back** and **Next: Materials →** buttons. Big tap targets (44 px tall).
   - The page lives in the URL hash (`#materials`), so the phone's back button works. An unknown hash goes to Body.
   - Arrow keys move between tabs (`role="tablist"`, as today).
   - All pages are always open. Nothing is locked.
3. **The car summary**, visible on every page. It replaces the spec sheet.
   - **Wide (≥ 940 px):** a sticky right column (300 px, where the bin is today). It has:
     - a small car picture (`drawCar` from `src/draw.js`, in the kid's paint colour, about 280 × 100);
     - five stats: **Mass** kg, **Price** $, **0–100** s, **Grip** g, **Drag Cd**;
     - a "Full spec sheet" `<details>` with today's rows: tips over at, centre of mass, ride stars, price breakdown, power to hold the cruise speed with the air and tyres bar;
     - a **Test drive →** button that opens the Test drive page.
   - **Narrow (< 940 px):** a bar fixed to the bottom of the screen, about 60 px tall: the picture at 64 × 28 plus the five numbers in one line (Mass · $ · 0–100 · g · Cd, short labels). Tapping it opens the full summary as a sheet over the page, and ✕ closes it. Add bottom padding to `body` so the bar never hides content.
   - **Change flash:** when a summary number changes, show the change beside it for 1.5 s ("−42 kg", "+$3,100"), green when better and orange when worse. Better means lighter, cheaper, faster 0–100, more grip, lower Cd. With `prefers-reduced-motion`, show it without the fade.
4. **Option groups come from data.** `GROUPS` in `src/pages.js` lists every option group. One generic renderer draws them, so **a new option in an existing table needs no UI code, and a new table needs one line in `GROUPS`.** The data shape is below.
5. **Quick pick and Customise.** Each page shows its `depth: 'quick'` groups. Any `depth: 'custom'` groups go inside one closed `<details class="custom">` called **Customise** at the bottom of the page. A page with no custom groups has no expander.
   - In this brief, the Power page mounts **B01's existing Customise expander as is**, under the quick picks. B02b converts it.
6. **Delta labels.** Every option button shows what picking it would change, under its name, in small muted text: "−42 kg · +$3,100". Work it out with `buildSpec` on a copy of `st` with that option set, for the **visible page only**. Show nothing when there is no change. A group can ask for more fields with `delta: ['m', 'cost', 't100']`.
7. **Teach lines** (`PAGES[i].teach`; tweak the wording freely, but keep it to two sentences):
   - **Body:** "The shape decides how hard the air pushes back. A smooth nose and a gently sloping tail slip through; a flat back drags a big messy wake."
   - **Materials:** "Every kilogram has to be pushed up hills and slowed for corners. Lighter materials save energy, but they cost more to make."
   - **Power:** "This is where the energy is stored and turned into push. Engines lose most of their fuel's energy as heat; motors waste little, but batteries are heavy."
   - **Suspension:** "Springs and dampers hold the body steady. Stiff ones keep the car flat in corners so the tyres grip, but every bump comes through the seat."
   - **Wheels & tyres:** "The tyres are the only part touching the road. Grippy tyres corner and stop better, but they take more energy to roll."
   - **Brakes:** "Brakes turn speed into heat. Bigger brakes can soak up more heat before they get too hot and fade."
   - **Aero:** "Wings push the car down onto the road for grip in fast corners. The price is more drag on the straights."
   - **Driver:** "The same car can be quick or slow depending on who drives it. A bold driver uses more of the grip, and a skilled one judges it right."
   - **Wind tunnel:** keep today's `#tunNote`.
   - **Test drive:** "Ten corners, a hill and a wall at the end. Then see where every bit of energy went." Below the run bar add one line: "Driver: 85 % · Good · cruise 90 km/h (change on the Driver page)", with "Driver page" linking to `#driver`.

### The data shape (`src/pages.js`, pure, no DOM)

```js
export const PAGES = [
  { id: 'body', n: 'Body', step: 'build', view: 'sketch', teach: '…' },
  { id: 'materials', n: 'Materials', step: 'build', teach: '…' },
  // … in the order of the table above
  { id: 'tunnel', n: 'Wind tunnel', step: 'test', view: 'tunnel' },
  { id: 'drive', n: 'Test drive', step: 'test', view: 'drive', teach: '…' },
];

export const GROUPS = [
  { page: 'power', n: 'Power system', key: 'sys', table: SYS, look: 'cards' },
  { page: 'power', n: 'Storage size', key: 'size', slider: { min: 25, max: 100, step: 5 },
    out: (c, st) => fmt(c.capKWh) + ' kWh · ' + fmt(c.storeM) + ' kg' },
  { page: 'materials', n: 'Frame', key: 'frame', table: MATERIAL, only: v => v.frame },
  { page: 'materials', n: 'Body panels', key: 'panels', table: MATERIAL },
  { page: 'wheels', n: 'Wheels', key: 'wheel', table: WHEEL, look: 'seg' },
  // … tires, brakes, susp, vc, bold, skill
];
```

**A group** has:
- `page`: a `PAGES` id;
- `n`: the heading;
- `key`: the `st` path it reads and writes. Dots are allowed (`'power.cyl'`).
- One of:
  - `table`: a `tuning.js` object, one button per entry;
  - `slider: { min, max, step }`, with `out(c, st)` for the readout;
  - `multi: true`, for a table of on/off add-ons (aero). `st[key]` is then an array of keys.
- Optional fields:
  - `depth`: `'quick'` (the default) or `'custom'`;
  - `look`: `'cards'` (name plus hint, the default) or `'seg'` (short names in one row, with the chosen one's hint under the row);
  - `show(st)`: hide the whole group when false (for example, engine parts only for fuel cars);
  - `only(entry, st)`: leave out entries that make no sense here (fibreglass frame);
  - `off(entry, st)`: return a short reason to show the entry greyed out with that reason as its hint ("Too small for 8 cylinders");
  - `pick(st, k)`: a custom setter for special cases (B01's copy-on-write `st.power`). By default it sets the path;
  - `delta`: the spec fields for the delta label (default `['m', 'cost']`).

**A table entry** needs `n` (or `name`, as `SYS` has), and should have a one-sentence `hint`. Everything else is physics or price, as now.

The page lives on the **group, not the table entry**. One table can feed two groups (`MATERIAL` feeds frame and panels), and `tuning.js` stays about physics.

## Not in scope

- Converting B01's expander into groups. That is B02b.
- New options or new physics. Those are B03–B09.
- localStorage, compare two builds, the report card, a theme toggle.
- Changing the canvases, the HUD, the result report or the run log.

## Where it goes

- `src/pages.js` (new): `PAGES`, `GROUPS`, `getPath(st, key)`, `setPath(st, key, v)`, and pure `groupHtml(g, st, c, deltas)`, which returns an HTML string. Pure, so node can test it.
- `src/summary.js` (new): `buildSummary()` and `refreshSummary(c)`. It covers the picture, the five stats, the flash, the full spec sheet (moved from `buildBin`/`refreshSpec`) and the narrow-screen sheet.
- `src/ui.js`:
  - `buildBin` becomes `buildPage(id)`, which renders the page's groups with `groupHtml` and binds one delegated click/input listener per page. It then calls `pick` or `setPath`, `resetSim()` and `refreshSpec()`.
  - `refreshSpec` keeps its name (others call it). It calls `refreshSummary`, refreshes the visible page's pressed states, deltas and slider readouts, and keeps updating `#tunNote`.
  - The HUD, `notes`, `logRun` and `money` stay unchanged.
- `src/main.js`: `showTab` becomes `showPage(id)` with the hash. The frame loop draws the sketch, tunnel or drive canvas only when the visible page has that `view`.
- `src/state.js`: `st.tab` becomes `st.page` (default `'body'`). The other keys and defaults stay unchanged.
- `index.html`: the nav strip, one `<div class="view" id="page-…">` per page (the three canvases move into Body, Wind tunnel and Test drive), `<aside id="summary">`, and Back/Next.
- `styles.css`: the nav strip, the summary column and bottom bar, the delta text and the flash. Reuse `.opt`, `.seg`, `.stat`, `.chip` and `.note`.
- `test/pages.test.js` (new).
- `README.md`: code map lines for `pages.js` and `summary.js`.

## Acceptance

- All existing tests pass unchanged. The default car's numbers and its time trial (about 115 s) are unchanged, because `st` keys and defaults are the same.
- `test/pages.test.js`, short tests of these rules:
  - every group's `page` is in `PAGES`, and every page but Wind tunnel has a `teach` line;
  - every entry of every group's table has `n` or `name`;
  - `groupHtml` for `SYS` with the default `st` gives 4 buttons, with only `ev` pressed;
  - the frame group leaves out fibreglass;
  - `setPath`/`getPath` round-trip a dotted key;
  - every option the old bin offered is reachable: each of `sys, size, frame, panels, wheel, tire, brake, susp, vc, bold, skill` is some group's key.
- At 375 px wide, nothing scrolls sideways except the nav strip, and the bottom bar shows all five numbers.

## Verify

1. Load the page. It opens on Body with the sedan. The summary shows the mass, price, 0–100, grip and Cd, and a small sedan picture.
2. Click through Next to Test drive. Every page has its teach line, and Aero is hidden. Run the default time trial: about 115 s, as before.
3. Materials: pick carbon panels. The labels showed "−… kg · +$…" before the click. The summary flashes lighter (green) and dearer (orange).
4. Power: B01's Customise works as it did. Pick "Big V8 (no turbo)", and 0–100 flashes in the summary.
5. Change the paint on Body. The summary picture changes colour.
6. Narrow the window to 375 px. The tab strip scrolls, and the bottom bar shows the five numbers. Tap it, and the full spec sheet opens. Close it. The phone or browser back button returns to the previous page.
7. The console has no errors.

## Author's choices (2026-12-19)

Ten tabs, as listed. Wind tunnel stays page 9. The delta labels show on every option button.

**Affordances** (the author, 2026-12-19: "affordances are good, and that is clickable should look clickable"). Every control must look pressable or draggable:
- buttons and chips get a visible border, a fill, a hover/press state and a pointer cursor;
- sliders get a real thumb;
- tabs look like tabs;
- the Customise expander shows a clear chevron and reads as a button.

Nothing clickable may look like plain text, and nothing that isn't clickable may look like a button. Add it to Acceptance: check every page at 375 px and 1280 px.

## Questions

- **Ten tabs is a lot. Group them more?** Default: no. One numbered strip with Build and Test labels, plus Next buttons, teaches the order and keeps everything one tap away.
- **Must kids go in order?** Default: no. Every page is always open.
- **Do the delta labels clutter the cards?** Default: show them. Under 500 px show only the mass and price.
- **The proposal's global "Show advanced parts" switch?** Default: none. The per-page Customise expander does the same job.
- **Where should the wind tunnel go?** Default: page 9, in the Test run. The Aero page links to it ("See it in the wind tunnel →").

**Implementer's choices (2026-12-19)**

- **Where does `PRICE_ROWS` live?** Kept in `src/bin.js` (the README contract is unchanged) and exported for `src/summary.js`. Added `['aero', 'Aero parts']` for B05 (aero).
- **Tables with no `hint` (wheels, tyres, brakes, suspension)?** Not added here: B03, B04 and B06 own those tables. They use `look: 'seg'` like the old bin.
- **Group fields beyond the brief:** `label` (text or `(c, st) => text`) for a slider's row, and `out(c, st)` also shows under table groups (B05's downforce line).
- **Sliders and deltas:** sliders show no delta labels. While a slider drags, only readouts update; letting go redraws the page.
- **Tab strip at 1280 px:** the ten tabs don't quite fit beside the summary, so the Build and Test halves wrap onto two rows. Under 940 px it is one row that scrolls sideways.
- **Bottom bar tap:** opens the summary with the full spec sheet already expanded.
- **Run log and Things to try:** stay below every page, as today.
- **Delta labels and picks that edit in place:** `groupDeltas` tries each pick on a deep copy of `st` (all but the outline and the log), because B03's suspension pick changes `st.suspC` in place.
- **`src/groups/extras.js`** (B07: roll cage on Materials, comfort extras on Body) is registered in `src/groups/index.js` as it is, not split into the page files.

# B18. Layout and phone polish: page order, a Chassis page, trophies at the side, and under 500 px

| | |
|---|---|
| Status | done 2026-12-19, merged 5d2fde9 |
| Depends on | B02a (the parts pages), B11 (the trophy shelf), B13a (chassis), B13b (snapping). Nothing in this wave |
| Owns | **The page order** (`PAGES` in `src/pages.js`) and **where the trophy shelf sits** (`src/shelf.js` and its mount point), plus the phone CSS |
| Check | npm test, and Verify in the browser at 360, 375, 414 and 500 px, in landscape at 740 × 360, and at 1024 and 1280 px, in light and dark. No physics change, so no full review |

## Why

The author's first impressions (2026-12-19):

- "The build order is kind of wonky, like I'm going to have to go forward and backwards."
- "The trophy case should probably be on the side."

Feature e of the first spec asks for phone polish under 500 px. All three are about layout, and they touch the same files (`pages.js`, `main.js`, `index.html`, `styles.css`, `shelf.js`, `summary.js`), so they are one brief.

**The backtracking comes from real dependencies.** Since B13b, the Body page's drawing snaps around the engine, battery, tanks and wheels. The engine position and wheelbase (on the Body page today) depend on the power system picked later, on the Power page. The brakes depend on the wheel size. A kid who draws first, then picks a V8, sees the drawing change behind them. A real car is designed package first, then style: what makes it go and what holds it up, then the shape around them.

## Scope

### 1. The new page order

| # | Page | Its picks read (from the code) | Comes after |
|---|---|---|---|
| 1 | **Power** | its own picks (`sys`, `power`, `size`). Picking a power system clears `chassis.mount` to the system's own position (`groups/power.js`) | — |
| 2 | **Chassis** (new page: the wheelbase, track and engine position groups move here from Body) | the engine position only offers positions that fit the power type (`mountFits(…, powerPicks(st))`). The wheelbase and position are greyed out when the engine is too long (`layoutWith`) | Power |
| 3 | **Wheels & tyres** | their own picks. Changing the wheels calls `fitBrakes`, which swaps brakes that no longer fit | — |
| 4 | **Brakes** | the rim size: `minRim` (big discs need 18 inches, carbon-ceramic 19) | Wheels |
| 5 | **Suspension** | its own picks (`susp`, `suspC`) | — |
| 6 | **Body** (the drawing, the "Start from" bodies, the paint, and the comfort extras as now) | the hard points: `hardOf(state)` reads the power picks, the storage size (battery slab, tank length), the wheel radius (arches), and the chassis layout (wheelbase, engine position) | Power, Chassis, Wheels |
| 7 | **Materials** (the frame, panels and roll cage) | the panels' mass scales with the drawn side area | Body |
| 8 | **Aero** | the wing and add-ons. The drag change adds to the body's Cd | Body |
| 9 | **Driver** | its own sliders | — |
| 10 | **Wind tunnel** | the body and aero | Body, Aero |
| 11 | **Test drive** | everything | all |

- **Check every row against the code before moving pages.** Grep each `src/groups/*.js` file for the `st.` fields and spec fields its `show`, `only`, `off`, `note`, `value` and `label` read, and `src/body.js` `hardOf` for what the drawing reads. If a group reads a page that comes later, move the group or the page and say so in this brief's Questions. Put the final table in the README's code map notes.
- **One known exception, kept:** a "Start from" body sets the wheelbase. The truck brings `long` (`main.js`, `PRESETS.truck.wb`), so the truck's numbers stay the same (rule 6). When a body changes the wheelbase, the Body page says so once in the sketch note: "The truck body brings a long wheelbase. Change it on the Chassis page." This is the only pick that writes to an earlier page.
- **The Chassis page** gets a teach line: "The chassis is the skeleton: how far apart the wheels are and where the heavy engine sits. Where the weight sits changes how the car turns." The three groups move from `groups/body.js` to a new `groups/chassis.js` with `page: 'chassis'`. `SPEC_ROWS` and `balanceText` can stay where they are or move with them; the summary's import must still work.
- **Teach lines that point backwards are rewritten:**
  - Power now opens the app: "Start with what makes it go. Engines lose most of their fuel's energy as heat; motors waste little, but batteries are heavy."
  - Body: "Now draw the body around the parts you picked: the dashed shapes are the driver, the engine or battery, and the wheels."
- **The app opens on Power (page 1).** An empty or unknown hash goes to the first shown page, not `'body'` (`main.js`: `showPage(location.hash.slice(1) || shown()[0].id)`, and `st.page` defaults to `'power'`). Old `#body` links still work.
- **The default car stays complete from the start**, as now: the drawing, the parts and the driver are all set before any click, so a kid can open Test drive and run straight away.
- **Pages from other briefs:** B15 (compare) and B17 (challenges) add their pages at the end of the Test half. If they have merged first, place them there; if not, they follow the rule in their own briefs.
- `test/pages.test.js` gets a short rule test: no page's groups read a page that comes after it. Keep a small table in the test of `{ page: [the st fields its groups read] }` and of which page owns each field, and check the order. The test is the dependency table above, made checkable.

### 2. The trophy shelf moves to the side

This replaces the collapsed one-row shelf idea.

- **It leaves the Body page.** `<section id="shelf">` moves out of `#page-body`, so the drawing area is no longer pushed down, on a phone or a desktop.
- **At 940 px and wider:** the shelf sits in the side column under the car summary (after "Test drive →", and after B16's "My cars" button if that has merged).
  - The heading reads "Trophies · 3 of 15".
  - A compact grid of small badge buttons, icon only, about 40 × 40 px, 5 across. Earned ones are in colour; the rest are greyed.
  - **Tapping one** shows a line under the grid: an earned one says its name and when and with which car ("Mountain goat: earned 2026-12-19 with Teardrop · Battery electric · $31,500."), and a greyed one says its name and hint (the challenge). The tapped one shows `aria-pressed`, and each has an `aria-label` with its name and state.
  - "Reset badges" stays as a small link at the end.
  - The side column is sticky. If it gets taller than the window, it scrolls by itself (`max-height: calc(100dvh - 24px); overflow-y: auto`).
- **Under 940 px:** the same grid sits in the summary's bottom sheet, under the spec sheet.
  - When a new badge is earned, the bar's open button gets a small dot.
  - B11's banner link "See your trophy shelf" becomes "See your trophies". It opens the sheet and scrolls to the trophies on a phone, and scrolls to and focuses the side shelf when wide.
- **"New" dots:** they clear when the trophies are seen. That means the next page change when wide (the shelf is in view on every page), or when the sheet opens on a phone. `shelfOpened()` is called from those two places, not from the Body page.
- `renderShelf()` keeps its data and wording. Only the markup and CSS change, so the badge tests still pass.

### 3. Phone polish under 500 px

Audit every page at 360 to 500 px and fix what fails these rules:

- **Tap targets are at least 44 × 44 px** (the hit area; what is drawn can be smaller): tabs, chips, `.opt`, the paint swatches (26 px today), the sim speed and mode chips, Back and Next, the Customise summary, "Full spec sheet", the bar's open button (32 px today), the sheet's ✕, the trophy buttons, "Reset badges" (13 px underlined text today), the slider thumbs (22 px today), and the report's links.
- **No sideways scrolling of the page, ever.** `document.documentElement.scrollWidth` equals the window width on every page, before and after a run. Only these scroll sideways inside themselves, on purpose: the tab strip, and the run log table (`.tw`).
- **The known issues**, from `docs/notes.md` and the merge notes:
  1. **The tab strip.** It wraps to two rows at laptop width (B02a, "author to judge"). With the new Chassis page it has 11 tabs, plus Compare and Challenges later.
     - On a phone, it stays one scrolling row with a soft fade at the edge that has more tabs, and the chosen tab is kept in view (as now). Tabs are 44 px tall.
     - On a desktop, aim for one row at 1280 px (tighter padding, and the "Build" and "Test" labels kept). Two rows are fine from 940 to 1279 px.
  2. **The trophy shelf height** (B11 and B12b, "author to judge"): solved by item 2.
  3. **The summary's bottom bar.** At 360 px its five stats wrap to two or three lines, but `body{padding-bottom:76px}` is fixed, so the bar covers the end of the page.
     - Lay the stats out in a tidy grid (3 + 2) under 420 px.
     - Set the page's bottom padding from the bar's real height (a ResizeObserver writes a CSS variable).
  4. **Safe areas.** Add `viewport-fit=cover` to the viewport meta. Give the bottom bar and sheet `padding-bottom: env(safe-area-inset-bottom)`, and the page left and right `env(safe-area-inset-left/right)` for landscape notches. Use `dvh`, not `vh`, for the sheet's `max-height` (85 dvh), so the mobile browser bars don't hide its end.
  5. **Drawing with a finger.**
     - The canvas has `touch-action:none` already. Check on a touch device or emulation that a stroke never scrolls the page, and that a long press doesn't bring up the text-selection callout: add `-webkit-user-select:none; -webkit-touch-callout:none` on `canvas.draw`.
     - At 360 px the 760 × 340 stage is only 360 × 161 on screen. In portrait under 500 px, add one muted line under the canvas: "Tip: turn your phone sideways for a bigger drawing area."
  6. **Small canvas text.** The drive scene (`#cd`), the track strip (`#co`) and the speed trace (`#ctr`) are drawn 760 px wide and shrink to under half on a phone, so their 11 px labels become about 5 px.
     - Scale their label fonts by `760 / canvas width on screen`, as B13b's ghost labels do, so text is at least 10 CSS px.
     - Where labels would then crowd, keep the dots and drop the labels: on the trace under 560 px, label only the slowest corner, and on the strip, show every other corner number.
  7. **The report.** Tiles go 2 across under 500 px. The efficiency scale and energy bars already fit at 375 px (B12); check again at 360. The details line wraps.
  8. **The run log.** Under 500 px, hide the Cd, Brake peak and Driver columns, and keep the table's own sideways scroll for the rest.
- **Hover on touch screens:** wrap hover-only colour changes in `@media (hover:hover)`, so a tapped chip doesn't stay highlighted.
- **Rule 10 fix while in `index.html`'s head:** the `<meta name="claude:search">` description names the old game. Reword it to "inspired by 1990s educational car-building games", and keep the rest.

## Not in scope

- New features or new data on any page.
- Changing physics, prices or any quick pick's numbers (the default car's time trial stays at about 115 s).
- A separate phone layout or app. It stays one responsive page.
- The UI of B14 (what-if), B15 (compare), B16 (saving builds), B17 (challenges) and B19 (editing the body). Each of those meets these phone rules in its own Acceptance. If one has merged before this brief, audit it too.
- The faint real-world bands in light mode (B12b, "author to judge"). That's a colour question, not a layout one, and it waits for the author.

## Where it goes

**Owns:**
- `src/pages.js`: the `PAGES` order, the Chassis page, and the teach lines.
- `src/groups/chassis.js` (new): the three chassis groups, moved from `groups/body.js`. Update `groups/index.js`.
- `src/shelf.js`: the compact grid markup, and where it mounts.
- `styles.css`: the phone rules, the side shelf, the tab strip and the safe areas. Edit in place; the CSS for the shelf, nav and summary bar is already this brief's to change.
- `index.html`: the viewport meta, the claude:search wording, `#page-chassis`, and the shelf moved out of `#page-body`.
- `test/pages.test.js`: the page-order rule test.

**Shared files, touched by small hooks marked `// B18 layout`:**
- `src/main.js`:
  - the first page;
  - `shelfOpened()` on page change;
  - the "brings a long wheelbase" note on preset clicks.
- `src/summary.js`: the shelf mount in the side column and sheet, the bar's height variable, and the new-badge dot on the open button.
- `src/state.js`: `page: 'power'`.
- `src/drive.js` and `src/trace.js`: font scaling and label thinning under 560 px.
- `src/sketch.js`: none. B19 owns it.
- `README.md`: the code map (`groups/chassis.js`), the page order, and the shelf's new place.

B16 (saving builds) also adds one line each to `main.js` and `summary.js`. Keep to small hooks so either can merge first.

## Acceptance

- `test/pages.test.js`: the page-order rule (no group reads a later page) passes. The old page tests pass with the new order.
- All other tests pass unchanged. The default car and every quick pick give the same numbers (`test/split.test.js` fixtures).
- At 360, 375, 414 and 500 px, on every page, before and after a run: `document.documentElement.scrollWidth === innerWidth`, and every control is at least 44 × 44 px. Check with a short console snippet that lists the controls under 44 px. Paste the snippet into the brief's Questions, so B14 to B19 can reuse it.
- At 1280 px, the drawing canvas's top is within 140 px of the page tabs' bottom: the shelf no longer pushes it down.

## Verify

1. Clear the hash and load at 1280 px. The app opens on Power, page 1. The tabs read Power, Chassis, Wheels & tyres, Brakes, Suspension, Body, Materials, Aero, Driver, Wind tunnel, Test drive, in one row.
2. Pick the V8 preset, then Chassis: the engine positions offered fit an engine. Pick large wheels, then Brakes: carbon-ceramic is offered. Open Body: the dashed shapes show the V8 and the large wheels, and the default body is snapped around them. Nothing asks you to go back.
3. Pick the Truck body: the note says it brings a long wheelbase, and Chassis shows Long.
4. The side column shows "Trophies · 0 of 15" under the summary. Tap a grey trophy: its hint shows. Earn Quick lap (a wedge on full slicks, time trial). The banner's "See your trophies" link scrolls to it, and its dot clears on the next page change.
5. At 375 px: the Body page's canvas sits straight under the tabs. The bottom bar shows the five numbers in a 3 + 2 grid, and the page's end isn't hidden behind it. Open the sheet: the trophies are there, under the spec sheet. Draw a body with touch emulation: the page doesn't scroll.
6. At 360 px on the Test drive page, after a run: the trace's labels are readable (at least 10 px). The report tiles go 2 across. The run log hides three columns. The console snippet reports no page-wide sideways scrolling and no controls under 44 px.
7. In landscape at 740 × 360, with notch emulation: nothing sits under the notch or the home bar.
8. Dark theme at 375 and 1280 px is readable. The console has no errors.

## Questions (the implementer takes the defaults)

- **Where does the app open?** Default: Power, page 1. The car is complete already, so Test drive works straight away too.
- **Why does Suspension come before Body?** Default: nothing in the drawing reads the suspension today, so it could go either side. It sits with the other mechanical parts, before the styling. If the implementer finds that ride height feeds the hard points, it must stay before Body.
- **Comfort extras on Body?** Default: they stay on the Body page under the drawing (nothing depends on them). If the Body page feels crowded, move them to Materials beside the roll cage and say so here.
- **The trophy grid on a phone: in the sheet, or behind a 🏆 button on the bottom bar?** Default: in the sheet, with a dot on the bar's open button for new badges. The bar is already full at 360 px.
- **Desktop tab strip:** one row at 1280 px, two rows allowed from 940 to 1279 px.
- **The console snippet** for the 44 px and sideways-scroll checks (paste in the console, then `await check44()`; it visits every page and opens every Customise; `[]` means all good):

  ```js
  window.check44 = async () => {
    const W = ms => new Promise(r => setTimeout(r, ms)), bad = [];
    const small = () => [...document.querySelectorAll('button,a[href],input,select,summary,[role=tab]')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && (Math.round(r.width) < 44 || Math.round(r.height) < 44); }).map(e => (e.id || e.className || e.tagName) + ' ' + Math.round(e.getBoundingClientRect().width) + '×' + Math.round(e.getBoundingClientRect().height));
    for (const t of document.querySelectorAll('[role=tab]')) {
      location.hash = t.id.slice(4); await W(150); document.querySelectorAll('details').forEach(d => d.open = true); await W(50);
      const sw = document.documentElement.scrollWidth - innerWidth, s = small(); if (sw || s.length) bad.push({ page: t.id.slice(4), sideways: sw, small: s });
    }
    return bad;
  };
  ```
  For the phone sheet, open it (tap the bar) and run the `small()` filter on `#summary button, #summary summary, #summary a`.

**Implementer's choices (B18):**
- **The dependency check:** every row of the table matched the code. Nothing moved beyond the brief. The test keeps the table (`READS`, `OWNER`) and also reads each group's `show`/`only`/`off`/`note`/`value`/`label` (and `hardOf`) through a Proxy, for each power system, so a new group that reads a later page fails it.
- **Group names on the Chassis page:** "Chassis: wheelbase" and "Chassis: track" became "Wheelbase" and "Track width" (the page name already says chassis).
- **`src/groups/body.js`** is kept as a tiny file with no groups that passes on `SPEC_ROWS` and `balanceText` from `chassis.js`, so B14 or others that import it still work. It can go once nothing imports it.
- **The wheelbase note** shows whenever a "Start from" body changes the wheelbase (the truck to long, and back to medium from the truck), with a link to the Chassis page.
- **Trophy buttons** are 44 × 44 px (drawn and hit area alike), 5 across. Greyed ones can be tapped too (they show their hint), so they're no longer `aria-disabled`.
- **"See your trophies"** is a button, not a `#body` link (a hash would change page).
- **Dots:** when wide they clear on the next page change after a run; on a phone they show when the sheet opens, then clear.
- **44 px hit areas** apply under 940 px and on any touch screen (`pointer:coarse`), not on a desktop with a mouse, so the desktop look is unchanged. Links inside a sentence get a taller hit area with padding and a matching negative margin, so line spacing stays the same.
- **Segmented rows** (nine rim sizes, six widths, sidewalls) wrap on a phone rather than squeeze under 44 px.
- **Canvas labels:** 11 CSS px on screen. On a narrow trace (under 560 px) the hill label goes, only "100 km/h" labels the speed lines (on the right), and only the slowest corner is named; the strip drops "start" and "finish" (the flag stays) and shows every other corner number; the drive scene's corner line gets shorter ("Hairpin in 120 m: aim 52 km/h"). The 940, 11 and 560 px live in `SCREEN` in `tuning.js`.
- **Comfort extras** stay on the Body page.
- **Notch emulation:** the browser pane can't emulate a notch, so the safe-area padding (`env(...)`) was checked in the CSS only, not on a device.
- **Touch drawing:** checked by CSS (`touch-action:none`, no callout), not with real touch input.


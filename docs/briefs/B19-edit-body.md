# B19. Edit the body: drag, add and remove dots on the outline

| | |
|---|---|
| Status | in progress (brief/B19-edit-body) |
| Depends on | B13b (snapping, merged): `st.stroke`, `setStroke`, `resnap`, `snap`, `sitOnFloor` and `analyze`. Wave 2: start after B18 (layout and phone polish) merges, because B18 moves the Body page in the nav and takes the trophy shelf off it. This brief only adds a small row of buttons under the canvas, so it doesn't clash with that. If B16 (saving builds) has merged, also set `st.preset = null` on the first edit |
| Owns | Editing in `src/sketch.js` |
| Check | npm test, and Verify in the browser at 1280 px and 375 px, with a mouse, touch emulation and the keyboard. No physics change (the body's numbers still come from `analyze` on the snapped outline), so no full review |

## Why

The author (2026-12-19): "it would be nice to be able to edit the body, maybe with a line drawing metaphor borrowed from tools like miro where you could double click on a point to add a dot that you can drag and drop to redraw an area, and right click to remove."

Today the only way to change a shape is to draw it all again, so a kid who nearly has the perfect teardrop loses it trying to fix the tail. Dots on the outline let them **tweak one thing and see the drag change**, which is the core lesson of the Body page.

## Scope

### 1. Dots on the outline

- **After a drawing, or on any "Start from" body**, the kid's own line (`st.stroke`) shows as a thin line with **handle dots**: 7 px circles in `--accent` with a `--cv` ring, drawn on top of the snapped body.
  - Where snapping pushed the body out, the kid's own line still shows thin and dashed inside it, so they can see what they drew and what the parts needed.
- **Presets keep their own points.** The presets are polygons of 4 to 15 points (`PRESETS[k].p`), so their dots are their corners, exactly as `presetPx` places them. **A preset you haven't edited is unchanged** (rule 6): no simplifying, no smoothing.
- **Drawings are simplified when you let go.** A finger stroke has 50 to 150 points, a cloud of dots.
  - After `smoothStroke` and `sitOnFloor`, `endStroke` simplifies it with Ramer–Douglas–Peucker to at most `EDIT.maxDots` (24) points.
    - Start with a tolerance of `EDIT.simplifyPx` (2 px), and raise it until the count fits.
    - Never go below `EDIT.minDots` (6).
  - **The simplified line becomes `st.stroke`.** What the kid sees is exactly what is measured: the outline's edges are straight lines between dots, as in Miro's line tool.
  - A drawn shape's numbers change very slightly from today: Cd by about 0.01 at 2 px. Say so in the Body note the first time a drawing is simplified. Drawings aren't quick picks, so rule 6 holds.

### 2. Editing

All coordinates are stage px (760 × 340). Hit areas are worked out in screen px, using the canvas's on-screen scale, as `drawGhosts` already does.

- **Drag a dot** to move it.
  - While dragging, the kid's line follows the pointer. The snapped result shows live as a faint line, worked out with `snap(newStroke, hardOf(st))` at most once per animation frame.
  - **On release**, the new line goes through `sitOnFloor`, then the same size checks as a drawing (at least 1.5 m long and 0.45 m tall, at most about 6.4 m long). Then `setStroke`, which snaps, glows and refreshes everything, exactly like a new drawing.
  - If a size check fails, the dot springs back and the note gives the same message a drawing gets.
  - Dragging into a hard point is fine: the release snaps the body out around it, with the usual glow and note.
- **Add a dot:** double-click on the line (double-tap on touch) within the hit distance of a segment. The dot goes on the segment at that spot, and you can drag it at once. No more than `EDIT.maxDots` × 1.5 (36).
- **Remove a dot:** right-click it (`contextmenu`, with `preventDefault` on the canvas only). Or select it with a tap, then press the small ✕ button that appears beside it.
  - On touch, a **long press** (`EDIT.longPressMs`, 500 ms) on a dot also removes it, with a short shrink as a sign (none with reduced motion).
  - The line can't go below `EDIT.minDots` (6) dots, or below the dots it started with if that is fewer (the brick has 4). Then nothing is removed, and the note says "A body needs at least 6 dots."
- **Selecting:** a click or tap on a dot selects it: a bigger ring and the ✕. A tap on the line or the empty canvas clears the selection.
- **Hit areas:** at least 44 × 44 screen px around each dot on touch (`pointerType === 'touch'`) and 24 px with a mouse, while the dot itself stays 7 px. Segments are hit within 12 screen px. When two dots' hit areas overlap, the nearer one wins.
- **The cursor:** `grab` over a dot, `grabbing` while dragging, `copy` over the line (double-click adds), and `crosshair` elsewhere (a fresh drawing).

### 3. Draw or edit, with no mode switch

- **Pressing on a dot or the line edits. Pressing on empty canvas starts a fresh drawing**, as today.
- **The safest default is Undo, not a confirm.** A fresh drawing replaces the old outline only when it is let go and passes the size checks. Too-short strokes are already ignored (fewer than 8 points), so a stray tap does nothing. After a replacement, the note says "New shape drawn. **Undo** brings your old one back." A confirm box would interrupt every honest redraw, and kids learn to click through it. Undo is always there and costs nothing.
- **The first edit of a preset** turns it into the kid's own shape: the "Start from" chips are unpressed, and `st.preset = null` if B16 has merged. `resnap` keeps working as in B13b, because the edited line is `st.stroke`.

### 4. Undo

- An **Undo** button (`↶ Undo`, a `.btn ghost`) in a small bar under the canvas, beside "Start from". It is disabled when there is nothing to undo. **Ctrl+Z or Cmd+Z** does the same, unless focus is in a text field.
- It keeps the last `EDIT.undo` (30) outlines. Every change of `st.stroke` pushes one: a drawing, a preset click, a drag, an added dot, a removed dot, or a group of arrow-key moves (one push when the key is let go).
- Undo restores the outline, the preset chip and `st.preset` if B16 has merged, through `setStroke`. Parts changes are not undone; this is an outline undo.
- No redo (see Questions).

### 5. Keyboard and screen readers

- The canvas becomes focusable (`tabindex="0"`), with a visible focus ring. Its `aria-label` says "Drawing area. Arrow keys move the selected dot, Delete removes it, comma and full stop pick the previous or next dot."
- When it gets focus, the first dot is selected.
- **Arrow keys** move the selected dot 1 cm (1 stage px); with **Shift**, 10 cm. **,** and **.** pick the previous and next dot. **Delete** or **Backspace** removes the selected dot. **Enter** adds a dot halfway to the next one. **Escape** clears the selection.
- After each move, a polite live region (the existing `#sketchNote`) says what changed: "Dot 5 moved. Drag Cd 0.31."

## Not in scope

- Curved segments, Bézier handles, or smoothing an edited line.
- Moving the whole body, or scaling and stretching it.
- Redo.
- Editing the hard points or the wheels from the canvas (they come from the parts pages).
- Changing `snap`, `analyze`, the Cd formula or any preset.

## Where it goes

**Owns:**
- `src/sketch.js`:
  - pointer handling for draw versus edit;
  - simplifying in `endStroke`;
  - dots, selection, the ✕, and the live snap preview;
  - the undo stack;
  - the keyboard.
- `src/edit.js` (new, pure, so Node can test it):
  - `simplify(px, maxDots, tolPx)`;
  - `nearestDot(px, p, r)` and `nearestSegment(px, p, r)`;
  - `addDot(px, segIndex, p)`, `removeDot(px, i, min)` and `moveDot(px, i, p)`, each returning a new array;
  - `pushUndo(stack, px, max)`.
- `test/edit.test.js`.

**Shared files, each touched only by a small hook marked `// B19 edit`:**
- `index.html`: the Undo button in the Body page's bar, and `tabindex="0"` on `#cs`.
- `src/main.js`: preset clicks push the old outline onto the undo stack (one call into `sketch.js`).
- `src/tuning.js`, **at the end**: `EDIT = { maxDots: 24, minDots: 6, simplifyPx: 2, longPressMs: 500, undo: 30, hitTouchPx: 44, hitMousePx: 24, segHitPx: 12 }`, each with a kid comment ("px on the screen: how close your finger must be to grab a dot").
- `styles.css`, **at the end**: the canvas focus ring and the Undo bar.
- `README.md`: the code map lines for `edit.js` and the new `sketch.js` duties.

## Acceptance

- `test/edit.test.js`, one shape each:
  - `simplify` of a 120-point smoothed ellipse gives at most 24 and at least 6 points, and every original point is within the final tolerance of the simplified line.
  - `simplify` of a preset (the sedan's 10 points) with `maxDots` 24 returns it unchanged.
  - `removeDot` refuses below the minimum (the brick's 4 points stay 4). `addDot` puts the new point on the chosen segment.
  - Moving one dot of the teardrop's tail up by 30 px and running `analyze` gives a different `R`, and so a different Cd. Moving it back gives the original Cd exactly.
  - A preset that was never edited gives exactly today's `analyze` numbers. The split fixtures (`test/split.test.js`) pass unchanged.
  - `pushUndo` keeps at most 30 entries, dropping the oldest.
- All other tests pass unchanged. The default car's time trial is still about 115 s.

## Verify

1. Open Body with the sedan: 10 dots on its corners. The summary's Cd is unchanged from before this brief.
2. Drag the tail's top dot down and to the left. A faint snapped line follows. Let go: the body snaps, the Cd in the summary changes and flashes, and the sedan chip is no longer pressed.
3. Double-click the middle of the roof: a dot appears. Drag it up. Right-click it: it's gone. Try to right-click the brick's corners away: "A body needs at least 6 dots" (and the brick keeps 4).
4. Drag a roof dot down into the driver's head: on release, the line snaps out around the head with the glow and note.
5. Press Ctrl+Z (Cmd+Z on a Mac) three times: each step comes back. The Undo button greys out when the stack is empty.
6. Draw a new shape on empty canvas: it replaces the old one with no confirm, and the note offers Undo. Undo brings the old shape back. A quick tap on empty canvas does nothing.
7. Draw a wobbly shape: 24 dots or fewer, evenly sensible, not a cloud.
8. Touch emulation at 375 px: dots are easy to grab (44 px), dragging doesn't scroll the page, a long press removes a dot, and the ✕ works.
9. Keyboard: tab into the canvas, then use the arrows, comma and full stop, Delete and Enter. The focus ring shows, and the note reads the change.
10. Change the power system to the V8: the edited outline snaps again around the engine (B13b's resnap), and its dots stay on the kid's line. Dark theme is readable. The console has no errors.

## Questions (the implementer takes the defaults)

- **Confirm before a fresh drawing replaces an edited shape?** Default: no. Use Undo, as explained in Scope 3. A confirm interrupts every honest redraw, and kids click through it anyway.
- **Straight edges between dots, or a smooth curve through them?** Default: straight edges. What you see is what's measured, and presets stay exactly as they are. A smoothed edit mode could come later.
- **Simplify drawings at once, or only on the first edit?** Default: at once, on release. Then the dots shown are the line that is measured, and there's no hidden switch.
- **Remove a dot on touch: long press, or a ✕?** Default: both. Long press for speed, and the ✕ on the selected dot because long press is hard to discover.
- **Redo?** Default: no. Undo covers the "oops"; add redo later if kids ask.
- **Show the dots all the time, or only on hover or tap?** Default: all the time on the Body page. They are the affordance that says "you can change this" (B12's rule: controls look like controls).

### Implementer's choices (B19)

- All the defaults above were taken: no confirm, straight edges, simplify on release, long press and ✕, no redo, dots always shown.
- **Double-click timing:** a double-click or double-tap is found by the canvas itself (two presses on the line within `EDIT.doubleMs`, 400 ms), so it works the same for mouse and touch. The second press grabs the new dot at once.
- **Extra numbers in `EDIT`:** `dotPx` (7), `doubleMs` (400), `slopPx` (6: how far a finger may wobble before a press becomes a drag), `shrinkMs` (200), `tolStep` (1.25: how much the 2 px tolerance grows each try) and `maxAddMul` (1.5).
- **Long press is for touch and pen only.** With a mouse, holding still on a dot before dragging must not remove it; the mouse has right-click.
- **Loading a car (start-up, My cars, Start over, challenges) starts a fresh Undo.** Otherwise Undo after a load would paste the last car's outline onto the new car. `setStroke` clears the stack unless `pushOutline()` came just before it.
- **The brick's minimum:** when the line started with fewer than 6 dots, the note says "A body needs at least 6 dots, or as many as it started with (4)."
- **Notes:** a mouse or finger drag ends with "Drag Cd 0.47 → 0.38." Removing says "Dot 4 removed. Drag Cd 0.43." The first drawing says how many dots it became and that the numbers come from exactly that line.
- **The kid's line where the snap pushed out** is drawn dashed over a pale halo, so it shows on a dark body too.
- **Focus:** a click on the canvas doesn't select a dot; only a keyboard Tab into it does (`:focus-visible`).
- **`#sketchNote` got `aria-live="polite"`,** so every note under the canvas is read out, not only the keyboard ones.

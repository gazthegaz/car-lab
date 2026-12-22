# Notes

One file for what isn't code: what's waiting on the author, what's next, the decisions in force, and how the author likes to work. Keep it short and condense when it grows.

## Waiting on the author

- **Prices:** after B01 (the engine builder), check that carbon plus a big V8 or twin-turbo six is about $200k and that a family car is about $30k.

## Next, in order

1. **B01 (the engine builder):** `docs/briefs/B01-engine-builder.md`.
   Then **B01b (split the code for parallel work)**: spec pieces per area and the UI split, so the next wave can run at once.
   Next wave, in parallel: B02a (the parts pages), the options briefs (B03 and up) and B10 (the report card); then B11 (achievements).
2. **Suspension parts:** springs, dampers, anti-roll bars.
3. **Wheels, tyres, brakes, aero:** widths, semi-slicks, ceramic brakes, spoilers.
4. **A–F report card:** six sub-grades (Speed, Handling, Efficiency, Range, Safety, Comfort) plus Cost, and a personality name ("supercar", "Prius type").
5. **Achievements** (the author, 2026-12-19): badges on the front page for benchmarks such as efficiency, time trial times, comfort and more. They tie into the report card and challenge mode. A designer sets the targets from real run numbers, and they're saved with localStorage. Combo ideas from the author (2026-12-19):
   - **cheap and fast:** a quick time trial under a price cap;
   - **cheap and efficient:** low Wh/km under a price cap;
   - **most expensive luxury car:** a high price plus top comfort.
   More, agreed 2026-12-19:
   - **featherweight:** under 900 kg and it still finishes;
   - **mountain goat:** a fast time with the least hill energy;
   - **daily driver:** good comfort, efficiency and price all at once;
   - **glass cannon:** fastest time trial with an F on safety;
   - **brick that flies:** a boxy body with a fast time anyway.
   Badges can mix two or three measures (price, time, Wh/km, comfort, grip), not only one benchmark each.
6. **Features a–e from the first spec:**
   - a "what if" panel with power curves;
   - compare two builds;
   - localStorage;
   - challenge mode (may fold into achievements);
   - mobile polish under 500 px.
   - Author, 2026-12-19: the page order makes you go back and forth, and the trophy shelf belongs on the side. Folded into B18 (layout and phone polish).
   - Author, 2026-12-19: edit the body like a whiteboard tool (drag dots, double-click to add, right-click to remove). Brief B19 (edit the body).
   - Author, 2026-12-19: a reset button (folded into B16, save builds); challenges stay separate from badges (B17 as written); prices against the market (B20, the M3 at about $90k as one anchor); all-wheel drive for every power type (B21, after B18); hp and lb·ft added beside kW and N·m (349c2bc).

The design proposal for items 1–3, with tables and formulas, is in `docs/proposals/config-design.md`. Prototype code is in `docs/proposals/engine-proto/`.

## Decisions in force

- **Driver:** boldness is the share of the grip limit used in bends. Skill sets misjudged grip and late reactions. Tipping happens past the tip limit, spinning past 140 % of grip.
- **Time trial:** flat out. The clock stops at 3,200 m, and the last 400 m is run-off before the wall.
- **Course:** ten named corners. Names appear in the scene and report, numbers on the track strip.
- **Materials:** frame (190 kg in steel) and panels (160 kg per m² of side area) scale by material. Stiffer frames help cornering. Fibreglass is panels only. All-steel weighs what the old body did.
- **Wheels use real weights** (the author, 2026-12-19). It's an approved one-time exception to rule 6 (quick picks keep their numbers); the default car stays exact.
- **Prices:** in US dollars. A car is $8,000 base plus each part, with storage priced per kWh. A drive's cost is the energy used times its price per kWh.

## The author

Builds Car Lab for their kids, and maybe later other kids, as edutainment about aero, energy, weight and cost.

- **Sends ideas mid-task as short messages** (2026-12-19). Fold them in or queue them here, and don't lose the main thread.
- **Loves real car culture** (2026-12-19): a twin-turbo inline 6, a big NA V8, a carbon "200k" supercar, F1's hybrid eras.
- **Failure is fun** (2026-12-18): "it's ok if people are able to configure vehicles to extremes that fail".
- **Wants to share it eventually** (2026-12-18): a public repo plus Pages. Discuss first.
- **Launch freely after the split** (2026-12-19): "once the split is done you have my approval to run as many briefs as you want." Machine cost is nil (2 s tests, no build). Limits are tokens and merge order.
- **Use subagents to go faster, but don't overengineer the docs** (2026-12-19): "I don't want to waste a million tokens on book keeping".

## Merged briefs

(One line each: brief, date, commit.)

- B01 (the engine builder), 2026-12-19, aecab7e. The review found an empty-tank hybrid energy leak and a missing hybrid C-rate; fixes are in B01c (hybrid fixes). Later: the spec-sheet 0–100 includes gear changes but the track one doesn't; a hybrid's "estimated range" mixes its two stores.
- B21 (all-wheel drive): 2026-12-19. Features a-e and the author's extras are all in.
- B19 (edit the body with dots), B17 (challenges, in a dialog), B15 (compare, its own tab: the tab strip is now two rows, Build and Test): 2026-12-19. Author to judge: race tune multiplies engine price x120 (a race V8 is about $2.2M); challenge names and star cuts; dot size on phones.
- B16 (save builds, Start over), B18 (page order, Chassis page, trophies on the side, phone polish), B14 (What if panel), B20 (market prices: 11 real cars within 20 %, M3 $90k): 2026-12-19. Author to judge: priceWord calls a $67k Corvette 'premium' (sports car starts at $80k, in report.js); a $90k M3 gets Cost F.
- B13b (snap drawing and the driver): 2026-12-19. The wave is complete. Author to judge: driver figure and glow, a very low drawing becomes a turret cabin, the wedge's roof clears the driver's head by 2.6 cm.
- B13a (chassis), B02b (Customise as data), B11 (badges), B12b (lab sedan, ranked tiles, run log): 2026-12-19. Note: B12b's lab sedan copies st at load; when saving builds to localStorage lands (feature c), take the copy from DEFAULTS instead. Author to judge: shelf height on desktop, real-world bands faint in light mode.
- B02a (parts pages), B12a (speed trace and energy bars), B06 (brakes): 2026-12-19. Author to judge: tab strip wraps to two rows at laptop width; trace colours; brake hints and notes.
- B05 (aero), B10 (report card), B04 (wheels and tyres), B03 (suspension), B07 (stability control, cage, comfort): 2026-12-19. Follow-ups for B02a or later: price rows for aero, chassis and extras; the Safety grade should read the roll cage (spec.safety).
- B01b (split the code), 2026-12-19. Contracts are in README. Later: the Race tune note quotes the whole engine's cost.
- B01c (hybrid fixes), 2026-12-19, ebd42f6. Hybrid battery C-rate 320. Later: the spec sheet doesn't show the C-rate cap on power and 0–100 for tiny-battery hybrids.
- 2026-12-19: B22 (tyre load everywhere) and B23 (three courses at once) merged. Author to judge: Endurance 20 km vs 35 km (decided: 36 km, 9 laps), the Big V8 stops 1 m from the wall on Endurance, x4 Endurance takes about 2.4 min.
- 2026-12-22: the 3D car on the Body page (step 1 of the author's "16-bit faux 3D" idea), worked out from the side drawing. Next, step 2: a chase view of the time trial on the Hill circuit using the same car (a Side / Chase switch). Author to judge: does the guessed shape look like the kid's car; window height, roof width and light are in CAR3D.
- 2026-12-22: the chase view (step 2 of the 3D idea): a Side / Chase switch on the Test drive page; it follows the Hill circuit, the three strips stay. Chase is the default (the author, 2026-12-22). Author to judge: camera height and distance (CHASE in tuning.js), hills drawn 1.5 times steeper. Not shown yet: brakes glowing, the DRS flap moving.
- 2026-12-22: chase view flicker (reported by the author) fixed: striped grass, kerbs and road strobed from x12 up. Stripes now melt into a plain colour when they pass too fast or are far away, the road blurs at high sim speed, and the car glides between sim steps.
- 2026-12-22: chase view flicker, second pass (the author still saw it): the first fix only caught frame-to-frame strobing. Now anything passing more than about 3 times a second melts (stripes, trees, signs, from x4), and the words on the scene hold for at least 0.4 s. For the author to judge: how soft trees and signs look at x4 and up.
- 2026-12-22: the real cause of the chase view flicker was Safari (the author uses it): the road and car pictures shared one hidden canvas, and Safari copied it late, so the car overwrote the road. Each picture now has its own canvas. Check canvas changes in Safari too, not only Chrome.
- 2026-12-22: the author has a manual 2027 BMW M3 and could not build it. Added a 6-speed manual, the real M3 engine (rated numbers instead of the sums), a Sports sedan body, a Luxury cabin extra, and the whole car under My cars, Ready-made cars. Known gaps: about 100 kg light, and the lab gives it Cd 0.50 (real: about 0.33).
- 2026-12-22: ready-made cars, asked for by the author ("another 5 or more... based on real cars... shouldn't be able to hit any achievements"): M3, McLaren GTS, Corvette, Mustang GT, Camry hybrid, Prius, Model 3, Rivian R1T, F-150, Mirage. Each carries its real power, and corrections for the weight, drag and price the lab's sums miss (this closes the M3's gaps above). As they come they win no trophies or stars; change any part and it counts as your own. New for all cars: CVT, Hatchback and Pickup bodies. For the author to judge: that rule, and the published weights, times and drag, which are "about".
- 2026-12-22: drag and prices retuned against the ten real cars, asked for by the author ("fix drag and prices"). Cd is now 0.21 + 0.48 F³ + 0.17 R³, so ordinary bodies land near real ones (sedan 0.27, wedge 0.35, brick still 0.86). Cheaper base car and small engines, dearer V8, V10, V12, big motors and fuel cells. Trophy, star and test numbers moved to fit. The teardrop's lead over the sedan is small now, because the sedan is already slippery.
- 2026-12-22: weights retuned against the ten real cars, asked for by the author ("Fix the weights"). The frame and interior now grow with length squared, most of the body is seats, glass and wiring (so aluminium and carbon save less, as in real life), powerful cars carry 0.5 kg per kW of stronger parts, and batteries include their case and cooling. A wider track widens the whole body. The teardrop is now as long as the sedan. Normal tyre load is 375 kg. Trophy and star numbers moved to fit. Still off: the Rivian comes out about 240 kg light, the Camry 220 kg light (the sedan is a smaller car), the M3 130 kg heavy.
- 2026-12-22: on GitHub, decided by the author: public repo `gazthegaz/car-lab`, live on GitHub Pages, and `main` is pushed after each piece of work. Old brief branches stay local.

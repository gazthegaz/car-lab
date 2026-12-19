# B20: market prices

| | |
|---|---|
| Status | in progress (brief/B20-market-prices) |
| Depends | everything merged so far (B01 to B13b). Runs beside B14, B16 and B18. |
| Owns | the `$` numbers in `src/tuning.js` (COST, ENGINE cost fields, MATERIAL, part `cost` fields), `test/prices.test.js` (new), the fixture's `cost` values |

## Why

The author wants the prices to feel like the real market, so a kid who builds "an M3" sees about what an M3 costs. One data point from the author: a BMW M3, rear-wheel drive, manual, with most options, is "probably pushing $90k US". Our numbers were set by feel, one part at a time, and drift: the twin-turbo six preset car costs about $125k today.

## Scope

1. **Reference cars.** Pick about 10 real cars (2025–2026 US prices, as-optioned typical, not base) that our parts can build reasonably closely. Include at least:
   - a family sedan (Camry or Accord), and a family EV (Tesla Model 3 RWD or similar), close to the lab sedan;
   - a Prius-type hybrid;
   - the author's M3 (3.0 L twin-turbo inline 6, rear drive, manual, about $90k loaded);
   - a V8 muscle car (Mustang GT or Camaro SS);
   - a mid-engine car (Corvette Stingray);
   - a Toyota Mirai (hydrogen);
   - a cheap small car (about $20–25k);
   - a carbon supercar or hypercar (the author's "carbon fibre, about $200k" idea), and a pickup or big SUV for the truck.
   Look the prices up (manufacturer sites, Edmunds, Car and Driver); write each with its source and date in a table in this brief.
2. **Build each one in the lab** with `stateFor` or `makeSpec`: body, power picks, wheels, brakes, suspension, materials, extras. Record our price next to the market price.
3. **Fix the parts, not the cars.** Change part prices (engine per litre or per cylinder, turbos, gearboxes, motors, battery $/kWh, tanks, materials, wheels, brakes, extras, the base car cost) so most reference cars land within about ±20 %, with no fudge factor per car. Real-world anchors help: battery packs about $120–150 per kWh at the pack level, aluminium vs carbon body costs, a turbo costing a few thousand. Where a car can't be matched without wrecking others, say why in the brief and leave it.
4. **Keep the lab sedan near $30k** (the family-car anchor the report card, badges and kids' expectations use). If it has to move, keep it within $28–34k and say so.
5. **Recheck everything that reads price:**
   - the report card's Cost grade cuts (`GRADES.cost`) and `priceWord`;
   - the badges: Cheap and fast ($28k), Cheap and efficient ($25k), Luxury liner ($150k). Each badge must still be earnable by a real build, and the default car and one-click changes must still earn none (rerun B11's checks in `test/badges.test.js`);
   - the B17 challenges brief's price limits: if they now look wrong, update the numbers in `docs/briefs/B17-challenges.md` (B17 isn't built yet).
6. **Tests:** `test/prices.test.js`, one short test per reference car class (rule 7): the lab build lands within the tolerance you set of its market price. Update the cost values in `test/fixtures/spec-before-split.json` (cost only; no other field may move) and any test that pins a price.

## Not in scope

- Physics: no mass, power or grip number moves. Only `$`.
- Fuel and electricity prices for the fill-up cost (leave them unless one is clearly wrong; then say so).
- Running costs, insurance, depreciation.

## Acceptance

- `npm test` passes. The fixture diff touches only `cost` fields.
- At least 8 reference cars within ±20 % of market; the table in this brief shows all of them.
- The default car is $28–34k, and its time trial and cruise are unchanged.
- Every badge still earnable; the default car earns none.

## Verify

1. Build the author's M3 in the browser (Power: twin-turbo 6 preset or Customise 3.0 L i6 twin turbo, manual; rear drive; sport suspension; big wheels and good brakes; extras): price about $80–100k.
2. The default car's price in the summary, and the report card Cost line.
3. Console clean.

## Questions (the implementer takes the defaults)

- Which year's prices? Default: current 2026 US prices, as optioned by a typical buyer (not stripped base, not every option), before tax.
- The lab cars are sketches, not exact copies. Default: match the price class, not the trim: within ±20 % is a pass.

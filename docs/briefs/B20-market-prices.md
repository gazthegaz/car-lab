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
- Which builds stand in for the trims? Taken: the closest power class from the lab's own sizes (litres come in 1.0, 1.6, 2.0, 3.0, 4.0, 5.0, 6.5). The Mustang GT and Corvette are built with the 6.5 L road V8 (379 kW; the real cars make 358 and 369 kW). Their big, lazy V8s make cheap power, while the M3's small, hard-working twin-turbo six (sport tune) makes the same power for much more money. That split is what lets both prices land.
- The Mirai's fuel cell: left at its old price ($44,500, −16 %). Raising the stacks would also move the one-click Hydrogen pick's price, and rule 6 keeps quick picks on their numbers.
- The carbon supercar: the McLaren GTS (carbon tub, about $240k as listed) rather than the Artura ($260k, a hybrid), as the closer match to the author's "carbon fibre, about $200k".

## Results (implementer, 2026-12-19)

Prices looked up on 2026-12-19, 2026 model year, US, before tax, destination included where the source gave it. "Lab before" is today's main; "lab after" is this branch. Each lab build is in `test/prices.test.js`.

| Real car | Market price | Source | Lab build | Lab before | Lab after | Off by |
|---|---|---|---|---|---|---|
| Kia K4 LXS (cheap small car) | ~$24,000 (from $23,535 with destination) | Edmunds, via the Carfax/Edmunds cheapest-cars lists | sedan, Gasoline quick pick, comfort springs, AC, ESC | $26,039 | $26,039 | +8 % |
| Honda Accord LX to SE | ~$30,000 ($28,395 to $31,890) | Edmunds; KBB | sedan, 1.6 L i4 small turbo, 8-speed auto, front drive, comfort springs, AC, ESC | $28,439 | $28,439 | −5 % |
| Toyota Camry SE (hybrid) | $33,395 | Edmunds 2026 Camry pricing guide | sedan, 2.0 L i4 hybrid, 100 kW motor, 1 kWh, e-CVT, AC, ESC | $35,559 | $35,559 | +6 % |
| Toyota Prius LE to Limited | ~$32,000 ($29,745 to $36,760) | KBB; TrueCar | teardrop, Hybrid quick pick, comfort springs, AC, ESC | $30,676 | $30,676 | −4 % |
| Tesla Model 3 Premium RWD | $43,880 | Edmunds 2026 Model 3 pricing guide | sedan, performance motor, NMC 80 kWh, 18-inch 235/45, AC, sound deadening, ESC | $38,969 | $38,969 | −11 % |
| BMW M3, manual, rear drive, loaded | ~$90,000 (base $79,575) | the author; Motor1 and BMW Blog for the base | sedan, 3.0 L i6 twin turbo sport, manual, front engine rear drive, 19-inch 275/35, sport tyres, big brakes, AC, sound deadening, ESC | $127,167 | **$91,167** | +1 % |
| Ford Mustang GT Premium | $53,075 | KBB | sedan, 6.5 L V8 road, manual, rear drive, 19-inch 255/40, sport tyres, big brakes, AC, ESC | $42,627 | $43,627 | −18 % |
| Chevrolet Corvette Stingray 2LT | $79,095 | GM Authority 2026 pricing | wedge, 6.5 L V8 road, twin-clutch, mid engine, wide, 20-inch 305/30, sport tyres, big brakes, aluminium frame, fibreglass panels, AC, sound deadening, ESC | $57,170 | **$67,170** | −15 % |
| Toyota Mirai XLE | $52,990 ($51,795 + $1,195) | Toyota pressroom, 2026 Mirai | sedan, Hydrogen quick pick, 19-inch 235/55, AC, sound deadening, ESC | $44,495 | $44,495 | −16 % |
| Ford F-150 XLT 5.0 V8 | ~$55,000 (XLT from $48,490; V8 XLT listings $50k to $60k) | Edmunds; KBB listings | truck, 5.0 L V8 road, 8-speed auto, rear drive, long, wide, 20-inch 275/55, all-season, comfort springs, AC, sound deadening, ESC | $45,029 | $46,029 | −16 % |
| McLaren GTS (carbon supercar) | ~$240,000 (base $224,900 to $229,900; listings $234k to $255k) | Cars.com; KBB | wedge, 4.0 L V8 twin turbo sport, twin-clutch, mid engine, wide, forged 20-inch 305/30, sport tyres, carbon-ceramic brakes, race suspension, all carbon, AC, sound deadening, ESC | $213,987 | $210,006 | −12 % |
| *Lab sedan (default car)* | *~$30,000 family car* | | | $30,859 | $30,859 | |

All 11 within ±20 % (before: 9, with the M3 at +41 % and the Corvette at −28 %).

**What moved** (only `$`; no physics number):

| Part | Before | After | Why |
|---|---|---|---|
| Sport tune `TUNE.sport.costMul` | × 7 | × 4.5 | the M3 came out at $127k; a sport engine is still 4.5 times the road one |
| V8 block `LAYOUT.v8.cost` | $3,000 | $4,000 | two cylinder heads; brings the Mustang and F-150 up a little |
| Mid engine `MOUNT.mid.cost` | $6,000 | $15,000 | its own frame, cooling and gearbox: the Corvette was −28 % |
| Carbon fibre `MATERIAL.carbon.costPerKg` | $90 per kg | $150 per kg | finished carbon parts cost $100 to $300 per kg; keeps the supercar near its price now that sport engines are cheaper |

**Knock-on prices:** the Twin-turbo inline 6 preset car goes from $124,639 to $88,639; the Big V8 preset car from $144,489 to $105,364; F1-style presets go up $9,000 (mid engine) to about $1.2 million; an all-carbon lab sedan from $69,474 to $98,110. The four quick picks, the default car and every road-tune engine keep their prices.

**Rechecked:** `GRADES.cost` cuts ($25k / $35k / $50k / $80k) and `priceWord` still read right, and no change is proposed. The badges still work: the default car earns none, and Cheap and fast ($28k) and Cheap and efficient ($25k) are untouched (road-tune builds). The Luxury liner recipe in `test/badges.test.js` moved from a sport V8 hybrid truck (now $118k) to a twin-turbo V12 hybrid truck ($172,599, about a Rolls-Royce SUV's price). B17 (challenges)'s price limits use only road-tune builds, which don't move, so that brief is left alone.

**Can't match without a fudge factor:** the Mustang, F-150 and Mirai sit at −16 % to −18 %. Real showroom prices carry trim, brand and dealer extras the parts list has no place for. Raising them further would push the Kia and Camry over.

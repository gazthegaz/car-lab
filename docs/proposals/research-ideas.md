# Research: ideas from other games and kids' car programmes

A Designer's research pass, 2026-12-19. It asks what else we could simplify into Car Lab, judged by what a kid learns, fun, fit with our model and cost to build. It leaves out what's already in the briefs: engines and hybrids, suspension, wheels and tyres, aero, brakes, stability control, the report card, achievements, data display, chassis and engine position. Web search was used for Gran Turismo, Greenpower, Shell Eco-marathon and Pinewood Derby. The rest, and the physics numbers, come from general knowledge and are marked "about".

## Ranked ideas

Fit means fit with our model: a 1-D drive, energy books, grip, tipping and brake heat. **S**, **M** and **L** are small, medium and large builds.

| # | Idea | Inspired by | What kids learn | Fun | Fit | Build |
|---|---|---|---|---|---|---|
| 1 | **Gravity racer:** no engine, start at the top of the hill | Soapbox derby, Pinewood Derby | Potential energy becomes speed, and drag and rolling steal it. Heavy doesn't fall faster but beats the drag. | High | Perfect: the energy books with one store | S |
| 2 | **Places to race:** altitude and surface (sea level, mountain, wet, gravel) | GT weather, Pikes Peak, rally | Thin air cuts drag *and* engine power, but not turbos or EVs. Wet means less grip and longer stops. | High | One number each (`RHO`, tyre mu, rolling resistance) | S |
| 3 | **Licence tests:** short tests on one piece of the course | GT licences | Each test isolates one idea: launch, stopping distance, brake heat, eco climb. | High | Uses course segments that already exist | M |
| 4 | **Class rating and rivals:** a PI number, classes D to S, three rival cars as ghosts | GT PP, Forza PI, Trackmania ghosts | Power per tonne, and why racing classes balance cars. Ballast and a power restrictor let you fit a class. | Very high | Rivals are just preset builds run through the same sim | M |
| 5 | **CO₂ and footprint:** g of CO₂ per km plus "made from" CO₂ | Greenpower, life-cycle studies | Tailpipe against power station against factory. When does an EV pay back its battery? | Medium | Uses the energy books we already keep | S–M |
| 6 | **Final drive slider:** short (quick) to tall (fast) | GT and Forza gearing | Torque times gearing is push. Short gears accelerate but cap top speed. | Medium | Scales push and caps top speed | S |
| 7 | **Customer orders:** "a family wants 5 seats, $30k, 400 km" | Automation, Car Mechanic Sim | Designing to a spec, and that cost is a constraint | High | Report card numbers become pass or fail | M |
| 8 | **Crash test:** drive into a barrier at 50 km/h, show the g | NCAP, F1 in Schools | ½mv² must go somewhere. More crumple distance means fewer g. | High | The wall is already there. Crumple length comes from B13a (chassis and engine position) | M |
| 9 | **Cargo and towing:** +300 kg, or a trailer with its own drag | Delivery vans, BeamNG | Mass costs energy on hills, and we get some of it back downhill with regen | Medium | Mass plus frontal area | S |
| 10 | **Energy-capped race:** finish 3 laps on a fixed Wh | Greenpower F24, Formula E | Pacing. Lifting and coasting beats flat out. | High | Energy books plus a lap counter | M |
| 11 | **Eco-marathon mode:** pick your average speed, score km per kWh | Shell Eco-marathon | Drag grows with v², so slow is efficient, but the clock matters | Medium | Cruise test with a speed slider | S |
| 12 | **Force-versus-speed chart:** the engine's push against drag, rolling and hill force | GT dyno, Automation | Top speed is where the lines cross, and it's different on a hill | Medium | Extends the planned "what if" panel | S |
| 13 | **Tyre pressure** | GT, Forza tuning | Low pressure grips and rides softly, but rolls harder | Low | Three numbers | S |
| 14 | **Tyre wear over laps, and pit stops** | GT, F1 | Grip fades as tyres wear, so there's a choice: pit or push | Medium | Needs multi-lap racing first | L |
| 15 | **Car company mode:** a budget, sales and a year | Automation | Profit, and building for a market | High | Mostly new game | L |
| 16 | **Limited-slip differential** | GT, Forza | Corner exit traction | Low | Hard to show in 1-D | M |

Skipped: fuel-load weight (15 litres is about 11 kg, too small to feel), and LSD and tyre wear as first picks (poor fit or large).

## Top 5

### 1. Gravity racer (S)

This is the purest energy lesson we can give, and kids already know it from the Pinewood Derby and soapbox derby. It's a "No engine" power pick, or a mode, that starts at rest on the 45 m hilltop. A 1,000 kg car holds m·g·h = 441 kJ (123 Wh). Without losses it would reach √(2gh) = 30 m/s (107 km/h) at the bottom. With losses the books show where it went: rolling resistance alone, with a rolling coefficient of 0.01, would use it all up in about 4.5 km, and drag takes more the faster you go. The score is the distance rolled before stopping. Kids discover that:
- a heavy, slippery car rolls further, because its drag is small compared with its weight;
- boldness in corners matters, because braking throws away height you can't get back.

Pinewood folklore says to put the weight at the back. One measured study found mid-to-rear best, which makes a nice "test it yourself" hint.

### 2. Places to race: altitude and surface (S)

This adds a venue picker on the Drive page.

| Venue | Air density | Tyre mu | Rolling | Effect |
|---|---|---|---|---|
| Sea level | 1.20 | ×1.0 | ×1.0 | today's course |
| Mountain town, 1,600 m | about 1.00 | ×1.0 | ×1.0 | 17 % less drag |
| Peak, 4,300 m | about 0.80 | ×1.0 | ×1.0 | a third less drag |
| Wet | 1.20 | ×0.7 | ×1.0 | |
| Gravel | 1.20 | ×0.55 | ×3 | |

The best lesson is that an engine without a turbo loses power with the air, about 10 % per 1,000 m, while turbos (up to a point) and EVs don't. So the B01 (the engine builder) choices change ranking at altitude, as they do at Pikes Peak. Downforce from B05 (aero) falls too. Wet stopping from 100 km/h grows from about 39 m to 56 m (v²/2μg). It costs one number per venue in `tuning.js`. The existing wet-patch tests show the sim already accepts a changed grip.

### 3. Licence tests (M)

These are tutorials disguised as tests, like the GT licences. There are five short tests, each on a piece of the course, each with bronze, silver and gold targets set from real runs:
- **Launch:** 0 to 200 m.
- **Stop in the box:** stop before the Hairpin within 5 m.
- **Cool brakes:** get down the hill with brakes under 300 °C.
- **Eco climb:** climb the hill on the fewest Wh.
- **Flat-out kink:** take the Downhill kink without lifting.

Each failure message names the part to change ("drums cooked at 640 °C: try discs"). This teaches the parts pages one idea at a time, before a kid meets the whole lap. Golds could feed B11 (achievements).

### 4. Class rating and rival ghosts (M)

PI is shown before driving, a number from 100 to 999. GT and Forza both use one so that races are fair. A simple version is mostly power per tonne, nudged by grip and drag. The classes are:

| Class | D | C | B | A | S |
|---|---|---|---|---|---|
| kW per tonne | under 60 | 60–100 | 100–160 | 160–250 | over 250 |

Each class has three named rival builds in `tuning.js`, such as a "Hot hatch" or a "Muscle car". They run through the same sim and appear as ghosts on the track strip next to the B12 (data display) previous-run ghost. Ballast (kg) and a power restrictor (%) let a kid squeeze a car into a lower class, as GT does. Kids learn the trade directly: if you lose power, can you win on handling?

### 5. CO₂ and footprint (S–M)

Here are the figures, all about:

| Source | CO₂ |
|---|---|
| Petrol at the tailpipe | 2.3 kg per litre, about 0.26 kg per kWh of fuel |
| Grid electricity, world average | about 0.45 kg per kWh (0.03 in Norway, 0.7 on coal) |
| Making steel | about 2 kg per kg |
| Making aluminium | about 12 kg per kg |
| Making carbon fibre | about 25 kg per kg |
| Making a battery | about 75 kg per kWh |

The result card shows "g CO₂ per km while driving" and "t CO₂ to build". From these it gives a payback distance. A 60 kWh EV battery is about 4.5 t. At 68 g/km for the EV against 160 g/km for petrol, the EV pays back after about 50,000 km, and on a coal grid it never does. A grid picker (Coal, Average, Hydro) makes it vivid. It could become a 7th report card grade, "Planet", or a B11 (achievements) badge.

## Surprising finds

- GT's ballast and restrictor *lower* a car's rating on purpose. That makes "make it slower to fit the class" a real strategy, and it's easy for us.
- Shell Eco-marathon prototypes have done thousands of km per litre. The petrol record is 3,771 km/L. It's a great "how far can you go?" anchor.
- Greenpower F24 gives every team the same 24 V motor and batteries. The whole contest is mass, drag, rolling and driving, which is our energy books exactly.

## Sources

- [Gran Turismo 7 manual: Performance Points and BoP](https://gran-turismo.com/gb/gt7/manual/tips/05)
- [Digital Trends: raising and lowering PP in GT7](https://digitaltrends.com/gaming/how-to-raise-and-lower-pp-in-gran-turismo-7)
- [Greenpower F24 regulations 2023](https://greenpower.co.uk/sites/default/files/uploads/F24%20Technical%20and%20Sporting%20Regulations%202023.pdf)
- [Shell Eco-marathon (Wikipedia)](https://en.wikipedia.org/wiki/Shell_Eco-marathon)
- [Scout Life: Pinewood Derby weight placement](https://scoutlife.org/hobbies-projects/pinewood-derby/157814/pinewood-derby-weight/)
- [College of Wooster thesis on Pinewood Derby weight](https://physics.wooster.edu/wp-content/uploads/2021/08/Junior-IS-Thesis-Web_2015_Schattgen.pdf)
- General knowledge, not fetched: Forza PI classes, Automation, Trackmania ghosts, NCAP, air density with altitude, and CO₂ factors (IEA and life-cycle studies, about).

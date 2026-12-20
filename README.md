# Coast Flight

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/kongkrich/coast-flight-game/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/kongkrich/coast-flight-game/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A flight game about a light aircraft over a coast of hills and water, entered in the
[make.fun](https://make.fun/bounty/best-flight-game-20261220-1200) best flight game bounty.
Everything the browser needs sits in `game/`: no build step, no library, no request leaving
the machine.

![the aircraft waiting on the strip before the departure](screenshots/1-departure.jpg)

## What kind of flight it is

The aeroplane is a small one and it behaves like one. Underneath the drawing is the standard
two-degree-of-freedom point-mass model — no rotation matrix, no six-axis body:

- speed follows the thrust along the nose minus the drag holding it back;
- the flight path angle follows the lift along that path minus the weight along it;
- the pitch attitude is whatever the elevator is asked for, and the angle of attack is that
  attitude minus the flight path angle;
- the wing quits working past its limiting angle, so the lift drops away with the stall.

The figures are a real aeroplane's: 1150 kg, a 19.68 square metre wing, a cruise around
60 m/s, a stall at 25 m/s and a top speed of 88 m/s with everything open. The stall, the drag
that grows with the angle of attack, the extra drag and the extra fuel burn of a lowered gear,
and the fuel gauge running down: all of them are in the model, and none of them were tuned to
make a screenshot look right.

![the coast below and the hills ahead, the instruments lit](screenshots/2-over-the-coast.jpg)

## The ground under you

The world is a function of how far along the coast you are, so it can be read at any point
without keeping a mesh in memory: two trains of sine waves for the hills, a beach, a sea that
rises slowly as the coast runs on, and three **runway strips** cut as level shelves into the
hills. The shelves matter — an aircraft on final has level ground under it before it ever
reaches the threshold.

## The four missions

They are flown as one sortie, each with a goal you can see in the world and a check that reads
the aircraft's own state:

1. **Departure** — get off the strip, climb to 300 m and hold it.
2. **Target Ring** — take the three target rings, in order.
3. **Circuit** — turn past the beacon, then come back to the strip.
4. **Landing** — put it down on the strip: on the centreline, under 4 m/s down, on the wheels.

What makes the sortie a decision rather than a set piece is the fuel, the stall and the clock.

![the aircraft on final, the runway under the nose](screenshots/3-on-final.jpg)

## Flying it

| key | what it does |
|---|---|
| `W` / `S` or `↑` / `↓` | pitch: nose up, nose down |
| `A` / `D` or `←` / `→` | roll |
| `Q` / `E` | rudder |
| `R` / `Shift` | throttle up |
| `F` / `Ctrl` | throttle down |
| `G` | landing gear |
| `B` | wheel brakes |
| mouse | look around |

There is wind, and it is not a constant. A headwind grows along the coast and a crosswind
swings slowly from one side to the other, so the pilot keeps correcting for both.

## Running it

Any static server will do; `serve.ts` is a small one that comes with the repository:

```
node serve.ts            # http://localhost:8080
```

Three query parameters stage a single frame of a real flight each — `?shot=start`,
`?shot=play` and `?shot=end` — and those are the frames in `screenshots/`.

The test in `tools/flight-test.mjs` flies the whole sortie with a simple autopilot and checks
it: take off, climb, the three rings, the approach, the landing.

```
node tools/flight-test.mjs
```

## What is in the repository

| file | what it does |
|---|---|
| `game/src/flight-model.js` | every tuning number and colour, together in one place |
| `game/src/flight-physics.js` | the flying: lift, drag, thrust, the stall, the gear, the fuel |
| `game/src/world.js` | the terrain, the sea, the strips and the rings |
| `game/src/mission.js` | the four missions and what counts as flying them |
| `game/src/input.js` | the keyboard and the mouse |
| `game/src/render.js` | what the pilot sees: the world, the cockpit and the instruments |
| `game/src/shots.js` | the screenshot scenes, flown by the same pilot the test uses |
| `game/src/main.js` | the game loop and the screens |
| `main.ts` | hands the entry in: copies `game/` and `screenshots/` and writes the dossier |
| `tools/flight-test.mjs` | the test that flies the sortie and checks it |

## Licence

MIT. See `LICENSE`.

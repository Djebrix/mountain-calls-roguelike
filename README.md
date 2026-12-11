# When the Mountain Calls

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Djebrix/mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Djebrix/mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike for desktop browsers. One adventurer (`@`), one
seeded mountain pass of **nine connected regions**, one quest per seed —
recover the Sunken Bell, break the curse, or drive out the Pale Beast. A
carved stone somewhere in the pass tells the one true clue. Gear found along
the way — storm lantern, climbing rope, moon charm, Ironbrand blade — gates
the dark, the chasm and the cursed mist. Leave a region and come back, and
the pass has changed: rockfall seals old ground and new things move in.
Death ends the run, and the run reports its outcome.

## How to play

Serve `game/` with any static server (or `node serve.ts`) and open
`game/index.html` in desktop Chrome. No network, no build step.

- **Move:** arrow keys, WASD, or hjkl — every step is a turn, and the pass answers
- **Fight:** bump into a foe to strike it; wolves, crows, bandits, wraiths and the beast strike back
- **Gear:** walk over it to take it. Lantern parts the dark (`:`), rope crosses the chasm (`~`), charm parts the cursed mist (`%`), blade hits harder. Bitter herbs (`+`) heal
- **Clue:** the carved stone (`?`) tells the truth about where the quest waits
- **Wait:** `.` — **Help:** `?` — **New run:** `n` — **Click a tile** to walk there
- **Win:** finish the quest (carry the bell home, break the curse at the shrine, or slay the beast). At 0 HP the mountain keeps you, and the run reports turns, foes slain, regions visited, gear and clue.

`?seed=N` fixes the seed; `?shot=title|play|combat|changed|outcome` stages a
scene (used for the screenshots in `screenshots/`).

## Layout

- `game/index.html` — page, panel, overlays (no external requests)
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/world.js` — seeded generation (9 regions, quest, clue, gear gates, backtracking) and turn rules
- `game/src/render.js` — ASCII canvas drawing + side panel
- `game/src/input.js` — keyboard map
- `game/src/shots.js` — deterministic screenshot staging
- `game/src/main.js` — boot, screens, turn loop, click-to-move
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library

All art is drawn in code — no borrowed assets, no external files.

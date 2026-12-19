# SKYWARD — Dawn Patrol

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ranstar04/best-flight-game-20261219-1200/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ranstar04/best-flight-game-20261219-1200/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Thread twelve golden gates up an island valley at first light, then land on
runway 36 as the sky turns to dusk. A complete flight game in plain static
files: no network requests, no image or audio assets — the terrain, aircraft,
instruments and engine sound are all generated in code.

![Dawn climb-out toward gate 1](screenshots/1-dawn-gate.jpg)

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). Keyboard and mouse:

- **Mouse** steers · **A / D** or **← →** roll · **↑ ↓** pitch
- **W / S** throttle (or mouse wheel) · **SHIFT** boost
- **C** cockpit / chase camera · **P** pause · **R** restart · **M** mute

Centre each gate for bonus points. Too slow and she stalls; too low and the
valley keeps the aeroplane. After gate 12, line up on runway 36, keep the sink
rate gentle, and grease the landing for the Skyward Ace grade.

## What's inside

- `game/` — the playable game: `index.html` plus ES modules under `game/src/`
  (`world.js` analytic island terrain and course, `render.js` perspective
  heightfield painter with dawn-to-dusk light, `cockpit.js` aircraft, lit
  gauges and HUD, `audio.js` synthesised engine/wind/chimes, `main.js` flight
  model and game flow).
- `main.ts` — Node 22 hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game at 1280×720.

Run the hand-in locally with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`.

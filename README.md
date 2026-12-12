# TIDEWRIGHT — Chart the Drowned Locks

[![make.fun bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Akhmad045/tidewright-drowned-locks-20261212/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Akhmad045/tidewright-drowned-locks-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An original maze game built for the make.fun bounty
[Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200)
(referral code: `4g7knchf`).

You are the tidewright re-charting a flooded canal city. Sail **8 drowned
locks** — each bigger than the last, each adding a new way the water fights
back. Your parchment **chart fills in as you explore**; the gold **EXIT**
gate is always marked, but the way to it never is. Every run is **timed
and counted**, with par times, par steps, medals and scores.

## The locks

1. **Dawn Canal** — learn the water: fog, chart, EXIT beacon.
2. **Sluice Market** — the brass sluice key opens the lock gate; first patrol crab.
3. **Tide Bell Basin** — tide gates open and shut on the bell cycle.
4. **Current Rows** — arrow currents shove you one way.
5. **Whirlpool Yard** — twin whirlpools swap your place.
6. **Coral Breakwater** — take the mallet, smash cracked coral shortcuts.
7. **Storm Lock** — everything at once, crabs hunting.
8. **The Drowned Crown** — the last, largest lock.

Tools that change the route: sluice key, tide gates, currents, whirlpools,
mallet, a 3-pulse compass that points at the key then the EXIT, and chalk
marks so a dead end only fools you once. Chart fragments hide in dead ends
(wrong turns can pay), buoy checkpoints set your respawn, and a crab catch
washes you back with **+5s and −1 heart** (wrong turns cost).

## Play

Open `game/index.html` in desktop Chrome — plain static files, no build
step, no network. **WASD / arrows** sail, **click** a causeway to sail
there, **C** compass, **X** chalk, **P** pause, **R** restart, **H** help,
**L** lock list, **M** mute. Sound is synthesized with WebAudio; there are
no asset files at all.

## Source layout

One clear job per file under `game/src/`:

- `level-catalog.js` — the eight locks, pars, palettes, medals, scoring
- `maze-generator.js` — seeded mazes, BFS, key/gate/tide/current placement
- `fog-of-war-map.js` — explored set, chart % and the parchment minimap
- `sentry-ai.js` — patrol crabs that leave their loop to hunt you
- `player-controller.js` — keyboard sailing + click-to-sail pathfinding
- `game-state.js` — run state, clock, steps, pickups, tide, win/lose
- `renderer.js` — causeways, coral walls, gates, crabs, your coracle
- `hud-and-panels.js` — sidebar TIME/STEPS/chart and every panel
- `audio-synth.js` — WebAudio harbour sounds, no files
- `screenshot-scenes.js` — staged mid-run scenes for the screenshots
- `main.js` — boot, loop, mouse and button wiring

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and
writes `/output/dossier.json` with `buildDossier` from
`vendor/makefun-game.ts` (the kit's copy, unchanged).

## License

MIT — see [LICENSE](LICENSE).

# TIDELOCK — the maze breathes with the tide

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Haddad05/tidelock-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Haddad05/tidelock-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

Entry for the [Make the best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200) on make.fun.

**TIDELOCK — the maze breathes with the tide: 12 flooded levels, 4 districts, 78 tide-gates, 36 pearls, 3 modes, 36 medals, 12 feats.**

A drowned city in isometric 2.5D. Every seven seconds the tide-beat flips:
flood gates sink beneath the water while ebb gates rise dripping out of it,
and the fastest route through the maze reroutes with them. The brass
tide-gauge in the HUD counts down to the next beat, so a good run is timed,
not lucky — ride a gate as it sinks, or wait it out in a dead end while a
crab warden closes in.

## What's in the game

- **12 levels across 4 districts** — Coral Steps, Brass Docks, Kelp Vaults,
  Storm Crown — each with its own palette, growing mazes (7×5 up to 14×10
  lattice), more gates, more crabs, and a par time.
- **78 tide-gates** total. Half sink on the flood beat, half on the ebb.
  Gates are timed shortcuts cut through spare walls: the spanning-tree maze
  always stays solvable with every gate shut, so the tide changes the
  *fastest* route, never whether a route exists. A gate rising under your
  boots shoves you back to dry stone.
- **3 modes**: Campaign, Time Trial (beat the flood clock or drown), and
  Dark Tide (night flood, pearl-light vision, slower charting).
- **36 pearls** hidden in dead ends (3 per level), a **brass key** guarding
  the exit arch from level 4 on, **currents** that shove you downstream,
  **whirlpool** shortcut pairs, and **crab wardens** that hunt you through
  the corridors (3 hearts; a pinch costs one).
- **The chart fills as you explore** — a live minimap inks in walls,
  corridors, gates (green sunk, amber risen), pearls, crabs and the exit as
  you chart them, with a "% charted" counter.
- **Every run is timed and counted**: big timer (or flood countdown), step
  counter, pearl and heart pips, key status, and the tide-gauge.
- **36 medals** (gold/silver/bronze per level, judged on time, pearls and
  untouched hearts), **12 feats** (Gate Rider, Current Rider, Dry Boots,
  Night Swimmer…), level unlocks, and a persistent save.
- **Feel**: smooth tile-to-tile gliding with splash particles, click-to-walk
  pathfinding that replans around shut gates, screen-space floaters, a
  golden exit beacon you can steer by, and procedural WebAudio — surf,
  splashes, pearl chimes, the deep rumble of a tide-beat — with mute.

## Controls

- **WASD / arrow keys** — move
- **Mouse click** — walk to a tile (pathfinds around walls and shut gates)
- **P / Esc** — pause · **M** — mute · **Enter** — play / next level

## Running it

Static files, no build step, no network request, no external assets — every
pixel and sound is procedural.

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or open `game/index.html` from any static server. The entry program
(Node 22, standard library only) hands the game in:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with `buildDossier` from `vendor/makefun-game.ts` (the kit
copy, unchanged).

## Source layout

One clear job per file, under `game/src/`:

- `config.js` — content tables: districts, 12 levels, modes, feats, medals
- `maze.js` — seeded generation (backtracker + braid), gates, pearls, key,
  currents, whirlpools, BFS pathfinding
- `tide.js` — the tide engine: beat timing, gate sink/rise, countdown
- `render.js` — isometric 2.5D renderer: extruded walls, sinking gates,
  exit beacon, crab wardens, particles
- `ui.js` — harbour menu, HUD with tide-gauge and filling chart, results
- `audio.js` — procedural WebAudio surf and effects
- `main.js` — game state, input, run loop, save, screenshot staging

## Files

- `main.ts` — entry program (copies game + screenshots, writes dossier)
- `serve.ts` — tiny static server for local play
- `vendor/makefun-game.ts` — kit library, unchanged
- `game/` — the game (`index.html` + `src/*.js`)
- `screenshots/` — 4 real renders: cover run, menu, tide-beat, escape
- `shots.json` — screenshot staging queries (`?shot=cover|menu|tide|win`)
- `STRATEGY.md` — design, the revision round, and verification
- `LICENSE` — MIT © 2026 NASRUL HADAD

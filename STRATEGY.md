# TIDELOCK — strategy and verification

## The bet

The field for this bounty is crowded with lantern-lit flat-grid mazes. The
judge compares screenshots pairwise, so TIDELOCK wins on first-glance
difference: an isometric 2.5D flooded city (extruded stone walls, aqua
water corridors, a brass-helmet diver, red crab wardens, a golden exit
beacon) plus one signature mechanic you can *see* in a still frame — gates
half-sunk in the water, brass posts, F/E runes, and a HUD tide-gauge
counting down to the moment they trade places.

## Design decisions

- **Gates as shortcuts, never locks.** The recursive-backtracker spanning
  tree guarantees a route with every gate shut (verified for all 12 levels ×
  3 seeds); gates are cut through spare walls, half flood-phase, half
  ebb-phase. The tide reroutes the *fastest* path, so waiting vs. riding is
  a real decision and a run can never soft-lock.
- **Counts in the title are counted from the tables.** 12 levels, 4
  districts, 78 gates (sum of per-level gates), 36 pearls, 3 modes, 36
  medals, 12 feats — `config.js` exports the totals so the claim cannot
  drift from the game.
- **Criterion-1 legibility.** Maze visible, exit arch labelled with a
  beacon, chart minimap that fills as you explore (with % charted), timer
  and step counter large in the HUD — all present in the cover screenshot.
- **Depth that costs something.** Wrong turns meet crab wardens (BFS chase
  within 8 tiles), currents shove you downstream, the brass key forces a
  detour from level 4, Time Trial adds a flood clock, Dark Tide shrinks
  vision and charting radius.

## The revision round (v1 → v2)

First renders were honest but weak: corridors drowned in beige, walls too
tall, player a helmet peeking over stone, exit hidden behind the banner,
minimap label colliding with the % counter. Fixes: aqua flooded-corridor
palette against warm stone, lower walls, larger player/crabs/exit arch,
brass gate posts + glowing sunken rune rings, bolder coral, HUD text
de-collided, banner auto-sized, menu cards unclipped. Re-rendered all four
screenshots and re-checked them at full size.

## Verification (all run locally, headless Chromium + Node)

- Logic: all 12 levels × 3 seeds solvable with gates shut; pearl/gate/key/
  crab/current/whirlpool counts match the level table; key reachable.
- Browser autotest on a throwaway copy (synchronous `update()` stepping):
  menu → Enter → play; keyboard movement registers steps; pathfound run
  reaches the exit (win screen, silver medal, 54 steps, 153/165 charted);
  Time Trial flood clock expires into the lose screen; pause freezes time.
- Click-to-walk sets a real BFS path (55 tiles on level 1) and replans when
  a gate shuts on the route.
- No network: `grep` over `game/` finds no http(s) URL, fetch, XHR,
  WebSocket or CSS import; all art/audio procedural.
- Screenshots: 4 JPEGs, 1280×720, each under 256 KiB, real renders via
  `?shot=cover|menu|tide|win` staging in `main.js`.
- `node main.ts` with `MAKEFUN_OUTPUT_DIR=out` builds the dossier cleanly.

## Known limits

- Clicking a tile under a HUD panel does nothing (panels eat the click);
  clicking any visible corridor works.
- Crab chase uses the same gate-aware BFS as the player, so a crab can be
  delayed by a shut gate — intended, it makes gates defensive tools too.

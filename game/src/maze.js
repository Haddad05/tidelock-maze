// Seeded maze generation for TIDELOCK. A recursive-backtracker spanning tree
// guarantees the exit is always reachable with every tide-gate shut; gates are
// then cut through spare walls as timed shortcuts, so the tide changes the
// fastest route, never whether a route exists. Pearls hide in dead ends, the
// brass key sits far from both doors, crabs patrol the long corridors.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const key2 = (x, y) => x + ',' + y;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function generateMaze(level, seed) {
  const rng = mulberry32(seed);
  const W = level.w * 2 + 1, H = level.h * 2 + 1;
  const wall = new Uint8Array(W * H).fill(1);
  const at = (x, y) => y * W + x;
  // Carve the spanning tree over odd lattice cells.
  const stack = [[1, 1]];
  wall[at(1, 1)] = 0;
  const seen = new Set([key2(1, 1)]);
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const opts = DIRS.map(([dx, dy]) => [cx + dx * 2, cy + dy * 2, cx + dx, cy + dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && !seen.has(key2(nx, ny)));
    if (!opts.length) { stack.pop(); continue; }
    const [nx, ny, mx, my] = opts[Math.floor(rng() * opts.length)];
    wall[at(mx, my)] = 0; wall[at(nx, ny)] = 0;
    seen.add(key2(nx, ny));
    stack.push([nx, ny]);
  }
  // Braid a few loops so a wrong turn can still recover.
  for (let i = 0; i < level.w; i++) {
    const x = 1 + Math.floor(rng() * (W - 2)), y = 1 + Math.floor(rng() * (H - 2));
    if (wall[at(x, y)] && ((x % 2 === 0) !== (y % 2 === 0))) wall[at(x, y)] = 0;
  }

  const start = { x: 1, y: 1 };
  const distFrom = (sx, sy, passable) => {
    const d = new Map([[key2(sx, sy), 0]]);
    const q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift(), dd = d.get(key2(x, y));
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || d.has(key2(nx, ny))) continue;
        if (!passable(nx, ny)) continue;
        d.set(key2(nx, ny), dd + 1); q.push([nx, ny]);
      }
    }
    return d;
  };
  const openFloor = (x, y) => !wall[at(x, y)];
  const distStart = distFrom(start.x, start.y, openFloor);
  // Exit: the reachable floor farthest from the start (bottom-right biased).
  let exit = { x: W - 2, y: H - 2 }, best = -1;
  for (const [k, d] of distStart) {
    const [x, y] = k.split(',').map(Number);
    const score = d + (x + y) * 0.35;
    if (score > best) { best = score; exit = { x, y }; }
  }
  const distExit = distFrom(exit.x, exit.y, openFloor);
  const solution = [];
  { // walk the shortest path back from exit for map staging / par checks
    let cur = { ...exit };
    while (!(cur.x === start.x && cur.y === start.y)) {
      solution.push({ ...cur });
      const d = distStart.get(key2(cur.x, cur.y));
      const nxt = DIRS.map(([dx, dy]) => ({ x: cur.x + dx, y: cur.y + dy }))
        .find(p => distStart.get(key2(p.x, p.y)) === d - 1);
      if (!nxt) break;
      cur = nxt;
    }
    solution.push({ ...start });
    solution.reverse();
  }

  const floors = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!wall[at(x, y)]) floors.push({ x, y });
  const neighbours = (x, y) => DIRS.filter(([dx, dy]) => {
    const nx = x + dx, ny = y + dy;
    return nx >= 0 && ny >= 0 && nx < W && ny < H && !wall[at(nx, ny)];
  }).length;
  const deadEnds = floors.filter(p => neighbours(p.x, p.y) === 1 &&
    !(p.x === start.x && p.y === start.y) && !(p.x === exit.x && p.y === exit.y));
  const shuffled = arr => arr.map(v => [rng(), v]).sort((a, b) => a[0] - b[0]).map(v => v[1]);

  const used = new Set([key2(start.x, start.y), key2(exit.x, exit.y)]);
  const take = (pool, n, minDist = 4) => {
    const out = [];
    for (const p of shuffled(pool)) {
      if (out.length >= n) break;
      if (used.has(key2(p.x, p.y))) continue;
      if ((distStart.get(key2(p.x, p.y)) ?? 0) < minDist) continue;
      used.add(key2(p.x, p.y)); out.push({ ...p });
    }
    return out;
  };

  const pearls = take(deadEnds.length >= 3 ? deadEnds : floors, 3, 5);
  while (pearls.length < 3) pearls.push(...take(floors, 3 - pearls.length, 3));
  let brassKey = null;
  if (level.key) {
    const pool = floors.filter(p => !used.has(key2(p.x, p.y)))
      .sort((a, b) => (Math.min(distStart.get(key2(b.x, b.y)) ?? 0, distExit.get(key2(b.x, b.y)) ?? 0) -
                       Math.min(distStart.get(key2(a.x, a.y)) ?? 0, distExit.get(key2(a.x, a.y)) ?? 0)));
    brassKey = pool[Math.floor(rng() * Math.min(6, pool.length))] || null;
    if (brassKey) used.add(key2(brassKey.x, brassKey.y));
  }

  // Tide-gates: spare wall tiles with floor on two opposite sides. Half sink
  // on the flood beat, half on the ebb, so some shortcut is always opening.
  const gatePool = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (!wall[at(x, y)]) continue;
    const horiz = !wall[at(x - 1, y)] && !wall[at(x + 1, y)] && wall[at(x, y - 1)] && wall[at(x, y + 1)];
    const vert = !wall[at(x, y - 1)] && !wall[at(x, y + 1)] && wall[at(x - 1, y)] && wall[at(x + 1, y)];
    if (horiz || vert) gatePool.push({ x, y, axis: horiz ? 'h' : 'v' });
  }
  const gates = shuffled(gatePool).slice(0, level.gates)
    .map((g, i) => ({ ...g, phase: i % 2, sink: g.phase === 0 ? 1 : 0 }));
  const gateSet = new Set(gates.map(g => key2(g.x, g.y)));

  // Currents: floor tiles whose arrow shoves you one tile downstream.
  const currents = take(floors, level.currents, 4).map(p => {
    const opts = DIRS.filter(([dx, dy]) => openFloor(p.x + dx, p.y + dy));
    const [dx, dy] = opts[Math.floor(rng() * opts.length)] || [1, 0];
    return { ...p, dx, dy };
  });
  // Whirlpool pairs: step in, surface at the twin.
  const whirlpools = [];
  for (let i = 0; i < level.whirl; i++) {
    const pair = take(floors, 2, 6);
    if (pair.length === 2) whirlpools.push({ a: pair[0], b: pair[1] });
  }
  const crabSpawns = take(floors, level.crabs, 9);

  return { W, H, wall, start, exit, solution, pearls, brassKey, gates, gateSet,
           currents, whirlpools, crabSpawns, rng, seed };
}

// BFS path over tiles passable right now (gates count only while sunk).
export function findPath(maze, from, to, gateOpen) {
  const prev = new Map([[key2(from.x, from.y), null]]);
  const q = [{ ...from }];
  while (q.length) {
    const cur = q.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let k = key2(cur.x, cur.y);
      while (k) { const [x, y] = k.split(',').map(Number); path.push({ x, y }); k = prev.get(k); }
      return path.reverse();
    }
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy, k = key2(nx, ny);
      if (nx < 0 || ny < 0 || nx >= maze.W || ny >= maze.H || prev.has(k)) continue;
      const isGate = maze.gateSet.has(k);
      if (maze.wall[ny * maze.W + nx] && !(isGate && gateOpen(nx, ny))) continue;
      prev.set(k, key2(cur.x, cur.y));
      q.push({ x: nx, y: ny });
    }
  }
  return null;
}

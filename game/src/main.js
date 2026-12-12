// TIDELOCK main: game state, input (WASD/arrows + click-to-walk), the run
// loop (timer, step counter, hearts, pearls, brass key), crab wardens that
// hunt through the corridors, currents that shove you downstream, whirlpool
// shortcuts, medals/feats/save, and screenshot staging (?shot=cover|menu|
// tide|win) so the entry screenshots are real renders of this exact code.

import { VIEW_W, VIEW_H, LEVELS, DISTRICTS, medalFor } from './config.js';
import { generateMaze, findPath, key2, DIRS } from './maze.js';
import { createTide, advanceTide, gateIsOpen, gateMap } from './tide.js';
import { drawWorld, iso, screenToTile } from './render.js';
import { drawHUD, drawMenu, drawResult } from './ui.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W; canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = Number(params.get('seed') || 1);

function loadSave() {
  const blank = { unlocked: 0, medals: {}, pearlsBanked: 0, feats: [], districtsCleared: 0, best: {} };
  try { return { ...blank, ...JSON.parse(localStorage.getItem('tidelock-save-v1') || '{}') }; }
  catch { return blank; }
}
function storeSave() {
  try { localStorage.setItem('tidelock-save-v1', JSON.stringify(G.save)); } catch { /* private mode */ }
}

const G = {
  screen: 'menu', mode: 'campaign', menuMode: 'campaign', menuLevel: 0,
  levelIndex: 0, level: LEVELS[0], district: DISTRICTS[0],
  maze: null, tide: createTide(), gateMap: new Map(), currentMap: new Map(), whirlSet: new Set(),
  player: { x: 1, y: 1, px: 1, py: 1, face: 1, moving: false },
  crabs: [], pearlsTaken: new Set(), hasKey: false, hearts: 3,
  steps: 0, time: 0, explored: new Set(), particles: [], floaters: [],
  cam: { x: VIEW_W / 2, y: 160 }, mouse: { x: -99, y: -99 }, buttons: [],
  paused: false, muted: false, invuln: 0, banner: null, result: null, loseReason: '',
  path: [], held: [], save: loadSave(), runStats: null, shotFreeze: false,
};
window.__tidelock = G;

function say(text) { if (statusEl) statusEl.textContent = text; }

function startLevel(index, mode) {
  G.levelIndex = index;
  G.level = LEVELS[index];
  G.district = DISTRICTS[G.level.district];
  G.mode = mode;
  const seed = 1000 * (index + 1) + SEED * 77 + (mode === 'dark' ? 5000 : mode === 'trial' ? 9000 : 0);
  G.maze = generateMaze(G.level, seed);
  G.tide = createTide();
  G.gateMap = gateMap(G.maze);
  G.currentMap = new Map(G.maze.currents.map(c => [key2(c.x, c.y), c]));
  G.whirlSet = new Set(G.maze.whirlpools.flatMap(w => [key2(w.a.x, w.a.y), key2(w.b.x, w.b.y)]));
  G.player = { x: G.maze.start.x, y: G.maze.start.y, px: G.maze.start.x, py: G.maze.start.y, face: 1, moving: false };
  G.crabs = G.maze.crabSpawns.map(s => ({ x: s.x, y: s.y, px: s.x, py: s.y, tx: s.x, ty: s.y, wait: Math.random() * 0.6, spawn: { ...s } }));
  G.pearlsTaken = new Set();
  G.hasKey = false; G.hearts = 3; G.steps = 0; G.time = 0;
  G.explored = new Set(); G.particles = []; G.floaters = [];
  G.path = []; G.held = []; G.paused = false; G.invuln = 0; G.result = null;
  G.runStats = { gateCrossings: 0, currentsRidden: 0, whirlUsed: false, heartsLost: 0, currentCooldown: 0 };
  reveal(G.player.x, G.player.y);
  snapCamera();
  G.screen = 'play';
  banner(`${G.level.name} — reach the golden EXIT`);
  say(`Level ${index + 1}, ${G.level.name}. Reach the exit arch.`);
}

function reveal(cx, cy) {
  const r = G.mode === 'dark' ? 2.4 : 3.2;
  for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
    for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      if (x < 0 || y < 0 || x >= G.maze.W || y >= G.maze.H) continue;
      if (Math.hypot(x - cx, y - cy) <= r) G.explored.add(key2(x, y));
    }
}

function snapCamera() {
  const p = iso(G.player.px, G.player.py);
  G.cam.x = VIEW_W / 2 - p.x;
  G.cam.y = VIEW_H / 2 - 30 - p.y;
}

function banner(text) { G.banner = { text, life: 2.6 }; }

function floater(tileX, tileY, text, color = '#ffd166') {
  const p = iso(tileX, tileY);
  G.floaters.push({ x: p.x + G.cam.x, y: p.y + G.cam.y - 64, text, color, life: 1.6, maxLife: 1.6 });
}

function splash(tileX, tileY, color = 'rgba(220,250,250,0.9)', n = 10, spread = 46) {
  const p = iso(tileX, tileY);
  for (let i = 0; i < n; i++) {
    G.particles.push({
      x: p.x + G.cam.x + (Math.random() - 0.5) * 26,
      y: p.y + G.cam.y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * spread, vy: -30 - Math.random() * 55,
      r: 1.6 + Math.random() * 2.6, color, life: 0.55 + Math.random() * 0.4, maxLife: 0.9,
    });
  }
}

function passable(x, y) {
  if (x < 0 || y < 0 || x >= G.maze.W || y >= G.maze.H) return false;
  if (!G.maze.wall[y * G.maze.W + x]) return true;
  return gateIsOpen(G.tide, G.maze, x, y);
}

let bumpCooldown = 0;
function tryStep(dx, dy) {
  const pl = G.player;
  const nx = pl.x + dx, ny = pl.y + dy;
  if (dx) pl.face = dx;
  if (!passable(nx, ny)) {
    if (bumpCooldown <= 0) {
      bumpCooldown = 0.35;
      const gate = G.gateMap.get(key2(nx, ny));
      if (gate) { floater(nx, ny, gate.phase === 0 ? 'Flood gate shut — wait for the beat' : 'Ebb gate shut — wait for the beat', '#6ee7f0'); sfx.locked(); }
      else sfx.bump();
    }
    return false;
  }
  pl.fromX = pl.x; pl.fromY = pl.y;
  pl.x = nx; pl.y = ny; pl.moving = true;
  return true;
}

function onEnterCell(x, y) {
  G.steps += 1;
  reveal(x, y);
  sfx.step();
  splash(x, y, 'rgba(220,250,250,0.75)', 5, 30);
  const k = key2(x, y);
  if (G.gateMap.has(k)) {
    G.runStats.gateCrossings += 1;
    sfx.gateCross();
    floater(x, y, 'Gate ridden!', '#2ec4a6');
    splash(x, y, 'rgba(120,240,220,0.95)', 16, 70);
  }
  const pearl = G.maze.pearls.find(p => p.x === x && p.y === y);
  if (pearl && !G.pearlsTaken.has(k)) {
    G.pearlsTaken.add(k);
    sfx.pearl(G.pearlsTaken.size);
    floater(x, y, `Pearl ${G.pearlsTaken.size}/3`, '#fff6e3');
    splash(x, y, 'rgba(255,240,200,0.95)', 18, 60);
  }
  if (G.maze.brassKey && !G.hasKey && G.maze.brassKey.x === x && G.maze.brassKey.y === y) {
    G.hasKey = true;
    sfx.key();
    banner('BRASS KEY HELD — the exit arch is open');
    floater(x, y, 'Brass key!', GOLD_TEXT);
  }
  const whirl = G.maze.whirlpools.find(w =>
    (w.a.x === x && w.a.y === y) || (w.b.x === x && w.b.y === y));
  if (whirl && !G.runStats.whirlCooldown) {
    const dest = (whirl.a.x === x && whirl.a.y === y) ? whirl.b : whirl.a;
    splash(x, y, 'rgba(110,231,240,0.95)', 24, 80);
    G.player.x = dest.x; G.player.y = dest.y;
    G.player.px = dest.x; G.player.py = dest.y;
    G.path = [];
    G.runStats.whirlUsed = true;
    G.runStats.whirlCooldown = 1.2;
    reveal(dest.x, dest.y);
    splash(dest.x, dest.y, 'rgba(110,231,240,0.95)', 24, 80);
    floater(dest.x, dest.y, 'Whirlpool!', '#6ee7f0');
    sfx.whirl();
    snapCamera();
    return;
  }
  if (x === G.maze.exit.x && y === G.maze.exit.y) {
    if (G.level.key && !G.hasKey) {
      banner('LOCKED — find the brass key first');
      sfx.locked();
    } else {
      winRun();
    }
  }
}
const GOLD_TEXT = '#ffd166';

function awardFeat(id, list) {
  if (!G.save.feats.includes(id)) { G.save.feats.push(id); list.push(id); }
}

function winRun() {
  const medal = medalFor(G.level, G.time, G.pearlsTaken.size, G.runStats.heartsLost);
  const stars = medal === 'gold' ? 3 : medal === 'silver' ? 2 : 1;
  const order = { bronze: 1, silver: 2, gold: 3 };
  const prev = G.save.medals[G.levelIndex];
  if (!prev || order[medal] > order[prev]) G.save.medals[G.levelIndex] = medal;
  G.save.unlocked = Math.max(G.save.unlocked, Math.min(LEVELS.length - 1, G.levelIndex + 1));
  G.save.pearlsBanked = Math.min(36, G.save.pearlsBanked + G.pearlsTaken.size);
  const cleared = new Set(Object.keys(G.save.medals).map(Number));
  G.save.districtsCleared = [0, 1, 2, 3].filter(d =>
    LEVELS.every((l, i) => l.district !== d || cleared.has(i))).length;
  const newFeats = [];
  awardFeat('first-escape', newFeats);
  if (G.pearlsTaken.size >= 3) awardFeat('pearl-3', newFeats);
  if (G.save.pearlsBanked >= 18) awardFeat('pearl-18', newFeats);
  if (medal === 'gold') awardFeat('gold-1', newFeats);
  if (Object.values(G.save.medals).filter(m => m === 'gold').length >= 6) awardFeat('gold-6', newFeats);
  if (G.runStats.gateCrossings > 0) awardFeat('gate-rider', newFeats);
  if (G.runStats.currentsRidden >= 5) awardFeat('current-rider', newFeats);
  if (G.runStats.whirlUsed) awardFeat('whirl', newFeats);
  if (G.level.crabs > 0 && G.runStats.heartsLost === 0) awardFeat('untouched', newFeats);
  if (G.save.districtsCleared >= 1) awardFeat('district-1', newFeats);
  if (G.save.districtsCleared >= 4) awardFeat('district-4', newFeats);
  if (G.mode === 'dark') awardFeat('dark-1', newFeats);
  const featNames = { 'first-escape': 'First Escape', 'pearl-3': 'Pearl Diver', 'pearl-18': 'Pearl Hoard',
    'gold-1': 'Gilded', 'gold-6': 'Tide Royalty', 'gate-rider': 'Gate Rider',
    'current-rider': 'Current Rider', 'whirl': 'Through the Whirl', 'untouched': 'Dry Boots',
    'district-1': 'Coral Cleared', 'district-4': 'Storm Crowned', 'dark-1': 'Night Swimmer' };
  G.result = { medal, stars, newFeats: newFeats.map(id => featNames[id]) };
  storeSave();
  G.screen = 'win';
  sfx.win();
  splash(G.maze.exit.x, G.maze.exit.y, 'rgba(255,209,102,0.95)', 42, 110);
  say(`Escaped in ${Math.floor(G.time)} seconds with ${G.pearlsTaken.size} pearls. ${medal} medal.`);
}

function loseRun(reason) {
  G.loseReason = reason;
  G.screen = 'lose';
  sfx.lose();
  say(reason);
}

function hurtCrab(crab) {
  if (G.invuln > 0) return;
  G.hearts -= 1;
  G.runStats.heartsLost += 1;
  G.invuln = 2;
  sfx.hurt(); sfx.crab();
  floater(G.player.x, G.player.y, 'Crab warden! -1 heart', '#ff8a70');
  splash(G.player.px, G.player.py, 'rgba(255,120,100,0.9)', 16, 70);
  crab.x = crab.spawn.x; crab.y = crab.spawn.y; crab.px = crab.x; crab.py = crab.y; crab.tx = crab.x; crab.ty = crab.y;
  if (G.hearts <= 0) loseRun('THE CRABS KEEP THE CITY');
}

function updateCrabs(dt) {
  const speed = 2.1 + G.levelIndex * 0.14;
  for (const crab of G.crabs) {
    const dx = crab.tx - crab.px, dy = crab.ty - crab.py;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.02) {
      const step = Math.min(dist, speed * dt);
      crab.px += dx / dist * step; crab.py += dy / dist * step;
      if (Math.hypot(crab.tx - crab.px, crab.ty - crab.py) <= 0.02) {
        crab.px = crab.tx; crab.py = crab.ty; crab.x = crab.tx; crab.y = crab.ty;
      }
    } else {
      crab.wait -= dt;
      if (crab.wait <= 0) {
        crab.wait = 0.12;
        const toPlayer = findPath(G.maze, crab, G.player, (x, y) => gateIsOpen(G.tide, G.maze, x, y));
        let next = null;
        if (toPlayer && toPlayer.length > 1 && toPlayer.length <= 8) next = toPlayer[1];
        else {
          const opts = DIRS.map(([ddx, ddy]) => ({ x: crab.x + ddx, y: crab.y + ddy }))
            .filter(p => passable(p.x, p.y));
          next = opts[Math.floor(Math.random() * opts.length)];
        }
        if (next) { crab.tx = next.x; crab.ty = next.y; }
      }
    }
    if (Math.hypot(crab.px - G.player.px, crab.py - G.player.py) < 0.55) hurtCrab(crab);
  }
}

function update(dt) {
  bumpCooldown = Math.max(0, bumpCooldown - dt);
  if (G.banner) G.banner.life -= dt;
  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 190 * dt; p.life -= dt; }
  G.particles = G.particles.filter(p => p.life > 0);
  for (const f of G.floaters) { f.y -= 34 * dt; f.life -= dt; }
  G.floaters = G.floaters.filter(f => f.life > 0);
  if (G.screen !== 'play' || G.paused || G.shotFreeze) return;

  G.time += dt;
  G.invuln = Math.max(0, G.invuln - dt);
  if (G.runStats.whirlCooldown) G.runStats.whirlCooldown = Math.max(0, G.runStats.whirlCooldown - dt);
  if (G.mode === 'trial' && G.time >= G.level.par * 1.5) { loseRun('THE FLOOD TOOK THE CITY'); return; }

  const flipped = advanceTide(G.tide, G.maze, dt);
  if (flipped) {
    sfx.gateFlip();
    banner(G.tide.phase === 0 ? 'TIDE-BEAT — FLOOD GATES SINK, EBB GATES RISE' : 'TIDE-BEAT — EBB GATES SINK, FLOOD GATES RISE');
    for (const g of G.maze.gates) splash(g.x, g.y, 'rgba(200,245,250,0.9)', 7, 55);
    // A gate rising under your boots shoves you back to dry stone.
    const under = G.gateMap.get(key2(G.player.x, G.player.y));
    if (under && under.phase !== G.tide.phase && G.player.fromX !== undefined) {
      G.player.x = G.player.fromX; G.player.y = G.player.fromY;
      G.path = [];
      floater(G.player.x, G.player.y, 'The gate rose under you!', '#6ee7f0');
    }
  }

  const pl = G.player;
  const dx = pl.x - pl.px, dy = pl.y - pl.py;
  const dist = Math.hypot(dx, dy);
  if (dist > 0.02) {
    const step = Math.min(dist, 5.4 * dt);
    pl.px += dx / dist * step; pl.py += dy / dist * step;
    pl.moving = true;
    if (Math.hypot(pl.x - pl.px, pl.y - pl.py) <= 0.02) {
      pl.px = pl.x; pl.py = pl.y; pl.moving = false;
      onEnterCell(pl.x, pl.y);
    }
  } else {
    pl.moving = false;
    // Currents shove you downstream after a beat standing in them.
    const cur = G.currentMap.get(key2(pl.x, pl.y));
    G.runStats.currentCooldown = Math.max(0, G.runStats.currentCooldown - dt);
    if (cur && G.runStats.currentCooldown <= 0 && passable(pl.x + cur.dx, pl.y + cur.dy)) {
      G.runStats.currentCooldown = 0.8;
      G.runStats.currentsRidden += 1;
      sfx.current();
      floater(pl.x, pl.y, 'Current!', '#6ee7f0');
      tryStep(cur.dx, cur.dy);
    } else if (G.path.length) {
      const next = G.path[0];
      if (Math.abs(next.x - pl.x) + Math.abs(next.y - pl.y) !== 1) G.path = [];
      else if (tryStep(next.x - pl.x, next.y - pl.y)) G.path.shift();
      else G.path = []; // a gate shut on the route: replan by clicking again
    } else if (G.held.length) {
      const [hdx, hdy] = G.held[G.held.length - 1];
      tryStep(hdx, hdy);
    }
  }
  updateCrabs(dt);

  // Camera glides after the player.
  const target = iso(pl.px, pl.py);
  G.cam.x += (VIEW_W / 2 - target.x - G.cam.x) * Math.min(1, dt * 5);
  G.cam.y += (VIEW_H / 2 - 30 - target.y - G.cam.y) * Math.min(1, dt * 5);
}

// ---- Input ---------------------------------------------------------------
const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};
window.addEventListener('keydown', e => {
  sfx.unlock();
  if (KEY_DIRS[e.code]) {
    e.preventDefault();
    const d = KEY_DIRS[e.code];
    if (!G.held.some(h => h[0] === d[0] && h[1] === d[1])) G.held.push(d);
    G.path = [];
  } else if (e.code === 'KeyM') toggleMute();
  else if (e.code === 'KeyP' || e.code === 'Escape') { if (G.screen === 'play') G.paused = !G.paused; }
  else if (e.code === 'Enter' || e.code === 'Space') {
    if (G.screen === 'menu') startLevel(G.menuLevel, G.menuMode);
    else if (G.screen === 'win' && G.levelIndex < LEVELS.length - 1) startLevel(G.levelIndex + 1, G.mode);
    else if (G.screen === 'lose') startLevel(G.levelIndex, G.mode);
  }
});
window.addEventListener('keyup', e => {
  const d = KEY_DIRS[e.code];
  if (d) G.held = G.held.filter(h => !(h[0] === d[0] && h[1] === d[1]));
});

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * VIEW_W / r.width, y: (e.clientY - r.top) * VIEW_H / r.height };
}
canvas.addEventListener('pointermove', e => { G.mouse = canvasPos(e); });
canvas.addEventListener('pointerdown', e => {
  sfx.unlock();
  const pos = canvasPos(e);
  G.mouse = pos;
  for (const b of [...G.buttons].reverse()) {
    if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
      handleAction(b.action);
      return;
    }
  }
  if (G.screen === 'play' && !G.paused) {
    const tile = screenToTile(G, pos.x, pos.y);
    const path = findPath(G.maze, G.player, tile, (x, y) => gateIsOpen(G.tide, G.maze, x, y));
    if (path && path.length > 1) {
      G.path = path.slice(1);
      splash(tile.x, tile.y, 'rgba(255,209,102,0.9)', 8, 40);
      sfx.click();
    }
  }
});

function toggleMute() {
  G.muted = !isMuted();
  setMuted(G.muted);
}

function handleAction(action) {
  sfx.click();
  if (action === 'play') startLevel(G.menuLevel, G.menuMode);
  else if (action === 'next') startLevel(Math.min(LEVELS.length - 1, G.levelIndex + 1), G.mode);
  else if (action === 'replay') startLevel(G.levelIndex, G.mode);
  else if (action === 'menu') { G.screen = 'menu'; setupMenuBackdrop(); }
  else if (action === 'pause') G.paused = !G.paused;
  else if (action === 'mute') toggleMute();
  else if (action.startsWith('mode:')) G.menuMode = action.slice(5);
  else if (action.startsWith('level:')) G.menuLevel = Number(action.slice(6));
}

function setupMenuBackdrop() {
  const keepScreen = G.screen;
  startLevel(4, 'campaign');
  // Stage a lively harbour scene behind the menu: mid-maze, chart partly inked.
  stageAlongSolution(0.42, 2, 74, 63);
  G.screen = 'menu';
  G.shotFreeze = false;
  if (keepScreen === 'menu') G.screen = 'menu';
}

// Walk the solution path on paper: player mid-maze, chart filled along the
// route taken, pearls banked — the honest mid-run state screenshots need.
function stageAlongSolution(frac, pearls, seconds, steps) {
  const sol = G.maze.solution;
  let idx = Math.min(sol.length - 2, Math.max(1, Math.floor(sol.length * frac)));
  for (let k = 0; k < 14; k++) {
    const cand = Math.min(sol.length - 2, idx + k);
    const p = sol[cand];
    const southOpen = !G.maze.wall[(p.y + 1) * G.maze.W + p.x] || !G.maze.wall[p.y * G.maze.W + p.x + 1];
    if (southOpen) { idx = cand; break; }
  }
  // Park a crab warden a few tiles ahead so screenshots show the threat.
  if (G.crabs.length) {
    const ahead = sol[Math.min(sol.length - 1, idx + 11)];
    Object.assign(G.crabs[0], { x: ahead.x, y: ahead.y, px: ahead.x, py: ahead.y, tx: ahead.x, ty: ahead.y });
  }
  for (let i = 0; i <= idx; i++) reveal(sol[i].x, sol[i].y);
  const here = sol[idx];
  G.player.x = here.x; G.player.y = here.y; G.player.px = here.x; G.player.py = here.y;
  G.player.face = 1;
  G.pearlsTaken = new Set(G.maze.pearls.slice(0, pearls).map(p => key2(p.x, p.y)));
  if (G.level.key) G.hasKey = true;
  G.time = seconds; G.steps = steps;
  G.hearts = 3;
  snapCamera();
}

function stageShot(name) {
  G.shotFreeze = true;
  if (name === 'menu') {
    G.save = { unlocked: 7, medals: { 0: 'gold', 1: 'gold', 2: 'silver', 3: 'gold', 4: 'silver', 5: 'bronze', 6: 'silver' },
               pearlsBanked: 19, feats: ['first-escape', 'pearl-3', 'gold-1', 'gate-rider', 'whirl', 'untouched'],
               districtsCleared: 2, best: {} };
    G.menuLevel = 7; G.menuMode = 'campaign';
    startLevel(4, 'campaign');
    stageAlongSolution(0.42, 2, 74, 63);
    G.screen = 'menu';
  } else if (name === 'tide') {
    startLevel(7, 'campaign'); // The Sunken Choir
    stageAlongSolution(0.55, 2, 96, 88);
    G.tide.phase = 1; G.tide.beat = 1; G.tide.t = 0.4;
    for (const g of G.maze.gates) g.sink = g.phase === 1 ? 0.62 : 0.38; // mid-trade
    banner('TIDE-BEAT — EBB GATES SINK!');
    G.banner.life = 99;
    for (const g of G.maze.gates) splash(g.x, g.y, 'rgba(200,245,250,0.95)', 9, 60);
    G.screen = 'play';
  } else if (name === 'win') {
    startLevel(4, 'campaign');
    stageAlongSolution(0.97, 3, 71, 92);
    G.player.x = G.maze.exit.x; G.player.y = G.maze.exit.y;
    G.player.px = G.maze.exit.x; G.player.py = G.maze.exit.y;
    reveal(G.maze.exit.x, G.maze.exit.y);
    snapCamera();
    G.result = { medal: 'gold', stars: 3, newFeats: ['Gate Rider'] };
    G.screen = 'win';
  } else { // cover: the hero mid-run shot
    startLevel(4, 'campaign'); // The Brass Sluice
    stageAlongSolution(0.48, 2, 72, 87);
    G.tide.t = 2.6;
    G.banner = null;
    G.screen = 'play';
  }
  G.shotFreeze = true;
}

if (SHOT) stageShot(SHOT);
else setupMenuBackdrop();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  G.buttons = [];
  update(dt);
  drawWorld(ctx, G, t);
  if (G.screen === 'menu') drawMenu(ctx, G, t);
  else {
    drawHUD(ctx, G, t);
    if (G.screen === 'win') drawResult(ctx, G, t, true);
    if (G.screen === 'lose') drawResult(ctx, G, t, false);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

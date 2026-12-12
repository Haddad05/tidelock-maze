// The tide engine: TIDELOCK's signature mechanic. Every TIDE_PERIOD seconds
// the tide-beat flips — flood gates rise dripping from the water while ebb
// gates sink beneath it, and the whole maze reroutes. A brass tide-gauge in
// the HUD counts down to the next beat so a good run is timed, not lucky.

import { TIDE_PERIOD } from './config.js';
import { key2 } from './maze.js';

export function createTide() {
  return { t: 0, beat: 0, phase: 0, justFlipped: 0 };
}

// Advance the tide; returns true on the frame the beat flips.
export function advanceTide(tide, maze, dt) {
  tide.t += dt;
  tide.justFlipped = Math.max(0, tide.justFlipped - dt);
  let flipped = false;
  while (tide.t >= TIDE_PERIOD) {
    tide.t -= TIDE_PERIOD;
    tide.beat += 1;
    tide.phase = tide.beat % 2;
    tide.justFlipped = 1.2;
    flipped = true;
  }
  // Gates ease toward sunk (1) or risen (0) so the shift reads on screen.
  for (const g of maze.gates) {
    const target = g.phase === tide.phase ? 1 : 0;
    const speed = dt / 0.85;
    g.sink += Math.max(-speed, Math.min(speed, target - g.sink));
  }
  return flipped;
}

export function gateIsOpen(tide, maze, x, y) {
  const g = maze.gates.find(g => g.x === x && g.y === y);
  return !!g && g.phase === tide.phase && g.sink > 0.55;
}

export function gateMap(maze) {
  const m = new Map();
  for (const g of maze.gates) m.set(key2(g.x, g.y), g);
  return m;
}

export function tideCountdown(tide) {
  return TIDE_PERIOD - tide.t;
}

export function tideLabel(tide) {
  return tide.phase === 0 ? 'FLOOD GATES SUNK' : 'EBB GATES SUNK';
}

// Water level 0..1 for the rising flood in Time Trial and the ambient swell.
export function waterLevel(tide, runSeconds, mode, par) {
  const swell = 0.5 + 0.5 * Math.sin(tide.t / TIDE_PERIOD * Math.PI * 2);
  if (mode === 'trial') return Math.min(1, runSeconds / (par * 1.5));
  return 0.25 + swell * 0.2;
}

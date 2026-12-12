// TIDELOCK content tables: 4 flooded districts, 12 hand-tuned levels, 3 modes,
// 36 pearls, 36 medals and 12 feats. Every count named in the entry title is
// counted from these tables, so the title never promises what the game lacks.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TIDE_PERIOD = 7; // seconds per tide-beat: gates trade places

export const DISTRICTS = [
  { name: 'Coral Steps', sky: ['#0b3d55', '#0e6b7a', '#f2b880'], water: '#0a5d74', deep: '#06394d',
    floor: '#7cc9b2', floorAlt: '#63b7a0', wallTop: '#f0dfba', wallL: '#a8895e', wallR: '#82663f',
    accent: '#ff7a59', deco: '#ff9d76' },
  { name: 'Brass Docks', sky: ['#123a4d', '#14666b', '#f7c873'], water: '#0b5a63', deep: '#07333d',
    floor: '#6fb8ab', floorAlt: '#57a294', wallTop: '#e6d2a4', wallL: '#96754a', wallR: '#73552f',
    accent: '#e8a33d', deco: '#f2c14e' },
  { name: 'Kelp Vaults', sky: ['#072f3a', '#0b5560', '#9fd8b4'], water: '#084f57', deep: '#042e38',
    floor: '#5fae94', floorAlt: '#4c9a80', wallTop: '#d3ddb2', wallL: '#7d8f5c', wallR: '#5c6d40',
    accent: '#57c98a', deco: '#7fe0a8' },
  { name: 'Storm Crown', sky: ['#1b2340', '#274b6d', '#e8a2b4'], water: '#14425e', deep: '#0a2438',
    floor: '#6d9fc0', floorAlt: '#5a8ab0', wallTop: '#ddd6ea', wallL: '#857aa0', wallR: '#655a80',
    accent: '#ff5d7a', deco: '#ffb3c2' },
];

// w/h are maze lattice cells; the rendered tile grid is (2w+1) x (2h+1).
export const LEVELS = [
  { name: 'First Flooding',   district: 0, w: 7,  h: 5, gates: 3, crabs: 0, currents: 2, whirl: 0, key: false, par: 45 },
  { name: 'Shell Market',     district: 0, w: 8,  h: 6, gates: 4, crabs: 1, currents: 3, whirl: 0, key: false, par: 60 },
  { name: 'Coral Gatehouse',  district: 0, w: 9,  h: 6, gates: 5, crabs: 1, currents: 4, whirl: 1, key: false, par: 75 },
  { name: 'Low Water Lanes',  district: 1, w: 9,  h: 7, gates: 5, crabs: 1, currents: 4, whirl: 1, key: true,  par: 90 },
  { name: 'The Brass Sluice', district: 1, w: 10, h: 7, gates: 6, crabs: 2, currents: 5, whirl: 1, key: true,  par: 105 },
  { name: 'Harbour of Bells', district: 1, w: 10, h: 8, gates: 6, crabs: 2, currents: 6, whirl: 1, key: true,  par: 120 },
  { name: 'Kelp Cellars',     district: 2, w: 11, h: 8, gates: 7, crabs: 2, currents: 6, whirl: 2, key: true,  par: 135 },
  { name: 'The Sunken Choir', district: 2, w: 11, h: 8, gates: 7, crabs: 3, currents: 7, whirl: 2, key: true,  par: 150 },
  { name: 'Vault of Tides',   district: 2, w: 12, h: 9, gates: 8, crabs: 3, currents: 7, whirl: 2, key: true,  par: 165 },
  { name: 'Storm Steps',      district: 3, w: 12, h: 9, gates: 8, crabs: 3, currents: 8, whirl: 2, key: true,  par: 180 },
  { name: 'Crown Currents',   district: 3, w: 13, h: 9, gates: 9, crabs: 4, currents: 8, whirl: 2, key: true,  par: 200 },
  { name: 'The Tidelock',     district: 3, w: 14, h: 10, gates: 10, crabs: 4, currents: 9, whirl: 2, key: true, par: 230 },
];

export const MODES = [
  { id: 'campaign', name: 'Campaign', blurb: 'Escape all 12 levels. No clock but the tide.' },
  { id: 'trial',    name: 'Time Trial', blurb: 'The water rises: beat the flood clock or drown.' },
  { id: 'dark',     name: 'Dark Tide', blurb: 'Night flood. Your pearl-light sees only so far.' },
];

export const PEARLS_PER_LEVEL = 3;
export const TOTAL_PEARLS = LEVELS.length * PEARLS_PER_LEVEL; // 36
export const TOTAL_GATES = LEVELS.reduce((s, l) => s + l.gates, 0); // 78 tide-gates
export const TOTAL_MEDALS = LEVELS.length * 3; // gold / silver / bronze per level = 36

export const FEATS = [
  { id: 'first-escape', name: 'First Escape', how: 'Reach the exit arch once' },
  { id: 'pearl-3', name: 'Pearl Diver', how: 'Take all 3 pearls in one run' },
  { id: 'pearl-18', name: 'Pearl Hoard', how: 'Bank 18 pearls across the campaign' },
  { id: 'gold-1', name: 'Gilded', how: 'Earn a gold medal' },
  { id: 'gold-6', name: 'Tide Royalty', how: 'Earn 6 gold medals' },
  { id: 'gate-rider', name: 'Gate Rider', how: 'Cross a tide-gate as it sinks' },
  { id: 'current-rider', name: 'Current Rider', how: 'Ride 5 currents in one run' },
  { id: 'whirl', name: 'Through the Whirl', how: 'Take a whirlpool shortcut' },
  { id: 'untouched', name: 'Dry Boots', how: 'Finish a crab level untouched' },
  { id: 'district-1', name: 'Coral Cleared', how: 'Clear the Coral Steps' },
  { id: 'district-4', name: 'Storm Crowned', how: 'Clear the Storm Crown' },
  { id: 'dark-1', name: 'Night Swimmer', how: 'Escape in Dark Tide mode' },
];

export function medalFor(level, seconds, pearls, heartsLost) {
  const t = seconds / level.par;
  if (t <= 0.75 && pearls >= 2 && heartsLost === 0) return 'gold';
  if (t <= 1.15 && pearls >= 1) return 'silver';
  return 'bronze';
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

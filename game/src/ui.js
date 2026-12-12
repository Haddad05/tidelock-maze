// Screens and HUD for TIDELOCK: the harbour menu with mode cards and the
// 12-level chart, the in-run HUD (timer, step counter, pearls, hearts, brass
// tide-gauge, and the chart that fills in as you explore), plus win/lose
// panels with medals. Everything is canvas; buttons register hit-rects.

import { VIEW_W, VIEW_H, LEVELS, DISTRICTS, MODES, FEATS, TIDE_PERIOD, fmtTime } from './config.js';
import { roundRect } from './render.js';
import { key2 } from './maze.js';
import { tideCountdown, tideLabel } from './tide.js';

const INK = '#eaf7f5', DIM = '#a8cfd4', GOLD = '#ffd166', PANEL = 'rgba(5,36,48,0.86)';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = PANEL; roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(140,220,230,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
}

function button(ctx, G, x, y, w, h, label, action, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  ctx.fillStyle = opts.primary ? (hover ? '#f2b84b' : '#e8a33d') : (hover ? 'rgba(30,110,130,0.95)' : 'rgba(13,70,88,0.92)');
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffe3ae' : 'rgba(140,220,230,0.5)';
  ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = opts.primary ? '#3a2703' : INK;
  ctx.font = `800 ${opts.font || 19}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  G.buttons.push({ x, y, w, h, action });
}

function heart(ctx, cx, cy, s, filled) {
  ctx.fillStyle = filled ? '#ff5d7a' : 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.9);
  ctx.bezierCurveTo(cx - s * 1.4, cy, cx - s * 0.7, cy - s * 1.1, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.7, cy - s * 1.1, cx + s * 1.4, cy, cx, cy + s * 0.9);
  ctx.fill();
}

export function drawMinimap(ctx, G, x, y, w, h) {
  const m = G.maze;
  panel(ctx, x, y, w, h, 14);
  ctx.fillStyle = GOLD; ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.fillText('CHART — fills as you go', x + 12, y + 21);
  const exploredPct = Math.round(100 * G.explored.size / (m.W * m.H));
  ctx.fillStyle = DIM; ctx.textAlign = 'right';
  ctx.fillText(exploredPct + '% charted', x + w - 12, y + 21);
  const gx = x + 12, gy = y + 30, gw = w - 24, gh = h - 42;
  const cw = gw / m.W, ch = gh / m.H;
  ctx.fillStyle = 'rgba(8,60,80,0.9)';
  roundRect(ctx, gx - 3, gy - 3, gw + 6, gh + 6, 8); ctx.fill();
  for (let ty = 0; ty < m.H; ty++) for (let tx = 0; tx < m.W; tx++) {
    if (!G.explored.has(key2(tx, ty))) continue;
    const isWall = m.wall[ty * m.W + tx];
    const gate = G.gateMap.get(key2(tx, ty));
    ctx.fillStyle = gate ? (gate.phase === G.tide.phase ? '#2ec4a6' : '#e8a33d')
      : isWall ? '#7d9aa8' : '#e8dcc0';
    ctx.fillRect(gx + tx * cw + 0.5, gy + ty * ch + 0.5, cw - 1, ch - 1);
  }
  // Exit + key markers once charted; pearls glint.
  const dot = (px, py, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(gx + (px + 0.5) * cw, gy + (py + 0.5) * ch, r, 0, Math.PI * 2); ctx.fill();
  };
  if (G.explored.has(key2(m.exit.x, m.exit.y))) {
    dot(m.exit.x, m.exit.y, GOLD, 6);
    ctx.fillStyle = '#3a2703'; ctx.font = '900 9px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('EXIT', gx + (m.exit.x + 0.5) * cw, gy + (m.exit.y + 0.5) * ch + 3);
  }
  if (m.brassKey && !G.hasKey && G.explored.has(key2(m.brassKey.x, m.brassKey.y))) dot(m.brassKey.x, m.brassKey.y, '#e8a33d', 4);
  for (const p of m.pearls) if (!G.pearlsTaken.has(key2(p.x, p.y)) && G.explored.has(key2(p.x, p.y))) dot(p.x, p.y, '#fff6e3', 3);
  for (const c of G.crabs) if (G.explored.has(key2(c.x, c.y))) dot(c.x, c.y, '#ff5d4d', 3.5);
  // Player arrow.
  const px = gx + (G.player.px + 0.5) * cw, py = gy + (G.player.py + 0.5) * ch;
  ctx.fillStyle = '#0e7d86';
  ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
}

export function drawHUD(ctx, G, t) {
  // Top-left run panel: level, big timer, step counter, pearls, hearts, key.
  panel(ctx, 16, 14, 342, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(`${G.district.name.toUpperCase()} · LEVEL ${G.levelIndex + 1}/12`, 32, 40);
  ctx.fillStyle = INK; ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(G.level.name, 32, 66);
  const trial = G.mode === 'trial';
  const shown = trial ? Math.max(0, G.level.par * 1.5 - G.time) : G.time;
  ctx.fillStyle = trial && shown < 15 ? '#ff7a59' : INK;
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText((trial ? 'FLOOD ' : '') + fmtTime(shown), 32, 106);
  ctx.fillStyle = DIM; ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`STEPS ${G.steps}`, 152, 106);
  // Pearls + hearts + key on the right of the panel.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < G.pearlsTaken.size ? '#fff6e3' : 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.arc(258 + i * 26, 52, 9, 0, Math.PI * 2); ctx.fill();
    if (i < G.pearlsTaken.size) { ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.arc(255 + i * 26, 49, 3, 0, Math.PI * 2); ctx.fill(); }
  }
  for (let i = 0; i < 3; i++) heart(ctx, 258 + i * 26, 84, 9, i < G.hearts);
  if (G.level.key) {
    ctx.fillStyle = G.hasKey ? GOLD : 'rgba(255,255,255,0.25)';
    ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(G.hasKey ? 'KEY HELD' : 'FIND THE KEY', 346, 120);
    ctx.textAlign = 'left';
  }

  // Centre tide-gauge: the signature mechanic, readable at a glance.
  const gx = VIEW_W / 2 - 195, gy = 14, gw = 390, gh = 84;
  panel(ctx, gx, gy, gw, gh);
  const frac = tideCountdown(G.tide) / TIDE_PERIOD;
  const cx = gx + 42, cy = gy + gh / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = G.tide.phase === 0 ? GOLD : '#6ee7f0';
  ctx.beginPath(); ctx.arc(cx, cy, 26, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); ctx.stroke();
  ctx.fillStyle = INK; ctx.font = '900 21px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(Math.ceil(tideCountdown(G.tide)), cx, cy + 7);
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('TIDE-BEAT', gx + 84, gy + 30);
  ctx.fillStyle = INK; ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(tideLabel(G.tide), gx + 84, gy + 55);
  ctx.fillStyle = DIM; ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillText('gates trade places at zero', gx + 84, gy + 74);
  // F / E legend chips.
  for (const [i, label, col] of [[0, 'F flood', GOLD], [1, 'E ebb', '#6ee7f0']]) {
    const lx = gx + gw - 168 + i * 84;
    ctx.fillStyle = G.tide.phase === i ? col : 'rgba(255,255,255,0.14)';
    roundRect(ctx, lx, gy + 12, 78, 24, 12); ctx.fill();
    ctx.fillStyle = G.tide.phase === i ? '#07333d' : DIM;
    ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, lx + 39, gy + 28);
  }

  drawMinimap(ctx, G, VIEW_W - 316, 14, 300, 196);

  // Bottom hints + controls.
  panel(ctx, 16, VIEW_H - 58, 520, 44, 12);
  ctx.fillStyle = DIM; ctx.font = '700 16px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows move · click a tile to walk · dodge crabs', 32, VIEW_H - 30);
  button(ctx, G, VIEW_W - 316, VIEW_H - 58, 96, 44, G.paused ? 'Resume' : 'Pause', 'pause', { font: 16 });
  button(ctx, G, VIEW_W - 208, VIEW_H - 58, 96, 44, G.muted ? 'Unmute' : 'Mute', 'mute', { font: 16 });
  button(ctx, G, VIEW_W - 100, VIEW_H - 58, 84, 44, 'Menu', 'menu', { font: 16 });

  if (G.banner && G.banner.life > 0) {
    ctx.globalAlpha = Math.min(1, G.banner.life);
    ctx.font = '900 21px system-ui, sans-serif';
    const bw = ctx.measureText(G.banner.text).width + 56, bx = VIEW_W / 2 - bw / 2, by = 108;
    ctx.fillStyle = 'rgba(5,36,48,0.88)'; roundRect(ctx, bx, by, bw, 46, 23); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = GOLD; ctx.textAlign = 'center';
    ctx.fillText(G.banner.text, VIEW_W / 2, by + 30);
    ctx.globalAlpha = 1;
  }
  if (G.paused) {
    ctx.fillStyle = 'rgba(3,20,30,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = INK; ctx.font = '900 54px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.fillStyle = DIM; ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText('The tide waits for no one — except now. Press P to resume.', VIEW_W / 2, VIEW_H / 2 + 28);
  }
}

const MEDAL_COL = { gold: '#ffd166', silver: '#dfe9ec', bronze: '#e09a5f' };

export function drawMenu(ctx, G, t) {
  ctx.fillStyle = 'rgba(3,22,34,0.45)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Title block.
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD; ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('THE MAZE BREATHES WITH THE TIDE', 56, 92);
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(3,24,36,0.85)'; ctx.fillText('TIDELOCK', 60, 186);
  ctx.fillStyle = '#f4fbfa'; ctx.fillText('TIDELOCK', 54, 180);
  ctx.fillStyle = DIM; ctx.font = '600 20px system-ui, sans-serif';
  const lines = [
    'A drowned city, twelve flooded levels, and gates that',
    'sink and rise on every tide-beat. Ride the current, chart',
    'the maze as you go, and reach the golden exit arch.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, 56, 222 + i * 28));
  // Content counts — all real, all in the game.
  const stats = [
    ['12', 'levels · 4 districts'], ['78', 'tide-gates'], ['36', 'pearls'],
    ['3', 'modes'], ['36', 'medals'], ['12', 'feats'],
  ];
  stats.forEach(([n, label], i) => {
    const x = 56 + (i % 3) * 168, y = 330 + Math.floor(i / 3) * 76;
    panel(ctx, x, y, 154, 64, 12);
    ctx.fillStyle = GOLD; ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(n, x + 14, y + 38);
    ctx.fillStyle = DIM; ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(label, x + 14, y + 56);
  });
  ctx.fillStyle = INK; ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(`Pearls banked ${G.save.pearlsBanked}/36 · Feats ${G.save.feats.length}/12 · Districts cleared ${G.save.districtsCleared}/4`, 56, 522);
  ctx.fillStyle = DIM; ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('Keyboard WASD / arrows · mouse click-to-walk · M mute · P pause', 56, 552);
  button(ctx, G, 56, 584, 300, 64, `▶  PLAY LEVEL ${G.menuLevel + 1}`, 'play', { primary: true, font: 23 });
  button(ctx, G, 372, 584, 190, 64, G.muted ? 'Unmute' : 'Mute', 'mute', { font: 18 });

  // Right panel: modes + level chart.
  const px = 640, pw = 584;
  panel(ctx, px, 56, pw, 608, 20);
  ctx.fillStyle = GOLD; ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('MODE', px + 26, 92);
  MODES.forEach((mode, i) => {
    const x = px + 26 + i * 182, y = 104, w = 170, h = 86;
    const sel = G.menuMode === mode.id;
    ctx.fillStyle = sel ? 'rgba(232,163,61,0.92)' : 'rgba(13,70,88,0.9)';
    roundRect(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = sel ? '#ffe3ae' : 'rgba(140,220,230,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = sel ? '#3a2703' : INK;
    ctx.font = '800 19px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(mode.name, x + 14, y + 30);
    ctx.font = '600 12.5px system-ui, sans-serif';
    ctx.fillStyle = sel ? '#5d4212' : DIM;
    wrapText(ctx, mode.blurb, x + 14, y + 50, w - 26, 16);
    G.buttons.push({ x, y, w, h, action: 'mode:' + mode.id });
  });
  ctx.fillStyle = GOLD; ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('TWELVE FLOODED LEVELS — pick your flood', px + 26, 232);
  LEVELS.forEach((level, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = px + 26 + col * 182, y = 246 + row * 88, w = 170, h = 76;
    const locked = i > G.save.unlocked;
    const sel = G.menuLevel === i;
    ctx.fillStyle = sel ? 'rgba(20,110,130,0.98)' : 'rgba(10,52,68,0.9)';
    roundRect(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = sel ? GOLD : 'rgba(140,220,230,0.35)'; ctx.lineWidth = sel ? 2.5 : 1.2; ctx.stroke();
    ctx.fillStyle = locked ? 'rgba(234,247,245,0.4)' : INK;
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillText(locked ? '🔒 ' + (i + 1) : String(i + 1), x + 12, y + 30);
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(level.name, x + 12, y + 52);
    ctx.fillStyle = DIM; ctx.font = '600 12px system-ui, sans-serif';
    ctx.fillText(`${DISTRICTS[level.district].name} · ${level.gates} gates`, x + 12, y + 68);
    const medal = G.save.medals[i];
    if (medal) {
      ctx.fillStyle = MEDAL_COL[medal];
      ctx.beginPath(); ctx.arc(x + w - 20, y + 22, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2703'; ctx.font = '900 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(medal[0].toUpperCase(), x + w - 20, y + 26);
      ctx.textAlign = 'left';
    }
    if (!locked) G.buttons.push({ x, y, w, h, action: 'level:' + i });
  });
  ctx.fillStyle = DIM; ctx.font = '600 14px system-ui, sans-serif';
  const featNames = FEATS.filter(f => G.save.feats.includes(f.id)).map(f => f.name);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(featNames.length ? 'Feats: ' + featNames.slice(0, 4).join(' · ') + (featNames.length > 4 ? ` +${featNames.length - 4} more` : '') : 'Feats await: First Escape · Pearl Diver · Gate Rider · Dry Boots…', px + 26, 622);
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, yy); line = ''; yy += lh; }
    line += word + ' ';
  }
  ctx.fillText(line.trim(), x, yy);
}

export function drawResult(ctx, G, t, won) {
  ctx.fillStyle = 'rgba(3,20,30,0.5)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 620, h = 470, x = VIEW_W / 2 - w / 2, y = VIEW_H / 2 - h / 2;
  panel(ctx, x, y, w, h, 24);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? GOLD : '#ff8a70';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(won ? 'ESCAPED THE TIDE!' : G.loseReason || 'THE WATER TAKES YOU', VIEW_W / 2, y + 76);
  ctx.fillStyle = DIM; ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(`${G.district.name} · ${G.level.name} · ${MODES.find(m => m.id === G.mode).name}`, VIEW_W / 2, y + 108);
  if (won && G.result) {
    // Stars + medal.
    for (let i = 0; i < 3; i++) {
      const sx = VIEW_W / 2 - 70 + i * 70, sy = y + 158;
      star(ctx, sx, sy, 26, i < G.result.stars ? GOLD : 'rgba(255,255,255,0.15)');
    }
    ctx.fillStyle = MEDAL_COL[G.result.medal];
    ctx.beginPath(); ctx.arc(VIEW_W / 2, y + 222, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2703'; ctx.font = '900 15px system-ui, sans-serif';
    ctx.fillText(G.result.medal.toUpperCase(), VIEW_W / 2, y + 228);
    if (G.result.newFeats.length) {
      ctx.fillStyle = '#7fe0a8'; ctx.font = '800 18px system-ui, sans-serif';
      ctx.fillText('Feat earned: ' + G.result.newFeats.join(' · '), VIEW_W / 2, y + 272);
    }
  }
  const rows = [
    ['Time', fmtTime(G.time) + (won ? `  (par ${fmtTime(G.level.par)})` : '')],
    ['Steps counted', String(G.steps)],
    ['Pearls', `${G.pearlsTaken.size} / 3`],
    ['Chart explored', Math.round(100 * G.explored.size / (G.maze.W * G.maze.H)) + '%'],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 312 + i * 0; // single row of stat chips below
    const cx = x + 82 + i * 152;
    ctx.fillStyle = DIM; ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillText(k.toUpperCase(), cx, ry);
    ctx.fillStyle = INK; ctx.font = '900 23px system-ui, sans-serif';
    ctx.fillText(v, cx, ry + 32);
  });
  const by = y + h - 84;
  if (won && G.levelIndex < LEVELS.length - 1) {
    button(ctx, G, x + 40, by, 250, 56, 'Next district ▶', 'next', { primary: true, font: 20 });
    button(ctx, G, x + 306, by, 140, 56, 'Replay', 'replay', { font: 18 });
    button(ctx, G, x + 462, by, 118, 56, 'Menu', 'menu', { font: 18 });
  } else {
    button(ctx, G, x + 90, by, 250, 56, won ? 'Play again' : 'Try again', 'replay', { primary: true, font: 20 });
    button(ctx, G, x + 360, by, 170, 56, 'Menu', 'menu', { font: 18 });
  }
}

function star(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

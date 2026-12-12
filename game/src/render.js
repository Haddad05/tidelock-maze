// Isometric 2.5D renderer for TIDELOCK: extruded stone walls on a flooded
// island, tide-gates that visibly sink and rise, a golden exit beacon you can
// steer by, crab wardens, pearls, currents and whirlpools — all procedural
// canvas, no images. Painter-sorted by x+y so the player slips behind walls.

import { VIEW_W, VIEW_H } from './config.js';
import { key2 } from './maze.js';

export const TW = 64, TH = 32, WALL_H = 30;

export function iso(x, y, z = 0) {
  return { x: (x - y) * TW / 2, y: (x + y) * TH / 2 - z };
}
export function screenToTile(G, sx, sy) {
  const wx = sx - G.cam.x, wy = sy - G.cam.y;
  const gx = (wx / (TW / 2) + wy / (TH / 2)) / 2;
  const gy = (wy / (TH / 2) - wx / (TW / 2)) / 2;
  return { x: Math.round(gx), y: Math.round(gy) };
}

const hash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
};

function diamond(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2); ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round((n >> 16) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

export function drawBackdrop(ctx, G, t) {
  const d = G.district;
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, d.sky[0]); sky.addColorStop(0.55, d.sky[1]); sky.addColorStop(1, d.deep);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Low sun / moon glow on the horizon.
  const sun = ctx.createRadialGradient(1060, 118, 8, 1060, 118, 260);
  sun.addColorStop(0, 'rgba(255,214,150,0.95)');
  sun.addColorStop(0.18, 'rgba(255,180,110,0.45)');
  sun.addColorStop(1, 'rgba(255,180,110,0)');
  ctx.fillStyle = sun; ctx.fillRect(760, 0, 520, 420);
  ctx.fillStyle = '#ffe3ae';
  ctx.beginPath(); ctx.arc(1060, 118, 34, 0, Math.PI * 2); ctx.fill();
  // Distant drowned towers and islands.
  ctx.fillStyle = 'rgba(6,34,46,0.55)';
  const towers = [[90, 210, 46, 150], [170, 250, 30, 105], [1130, 235, 38, 125], [1210, 270, 26, 90], [40, 300, 90, 60]];
  for (const [x, y, w, h] of towers) {
    ctx.fillRect(x, y - h, w, h);
    ctx.beginPath(); ctx.moveTo(x - 6, y - h); ctx.lineTo(x + w / 2, y - h - 26); ctx.lineTo(x + w + 6, y - h); ctx.fill();
  }
  // Open water with drifting foam strokes.
  ctx.strokeStyle = 'rgba(190,240,245,0.20)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const y = 300 + hash(i, 7) * 400;
    const x = ((hash(i, 13) * 1500 + t * (14 + hash(i, 3) * 22)) % 1500) - 110;
    const len = 26 + hash(i, 5) * 60;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len / 2, y - 4, x + len, y); ctx.stroke();
  }
}

function drawIslandBase(ctx, G, t) {
  const m = G.maze, d = G.district;
  const corners = [iso(-1.4, -1.4), iso(m.W + 0.4, -1.4), iso(m.W + 0.4, m.H + 0.4), iso(-1.4, m.H + 0.4)];
  const pts = corners.map(p => ({ x: p.x + G.cam.x, y: p.y + G.cam.y }));
  // Cliff sides dropping into the sea.
  for (const [a, b] of [[3, 2], [2, 1]]) {
    ctx.beginPath();
    ctx.moveTo(pts[a].x, pts[a].y); ctx.lineTo(pts[b].x, pts[b].y);
    ctx.lineTo(pts[b].x, pts[b].y + 54); ctx.lineTo(pts[a].x, pts[a].y + 54);
    ctx.closePath();
    ctx.fillStyle = shade(d.wallR, 0.72); ctx.fill();
  }
  ctx.beginPath();
  pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
  ctx.closePath();
  ctx.fillStyle = shade(d.floor, 0.82); ctx.fill();
  // Foam lapping the island rim.
  ctx.strokeStyle = `rgba(220,250,250,${0.35 + 0.2 * Math.sin(t * 2)})`;
  ctx.lineWidth = 3; ctx.stroke();
}

function drawFloor(ctx, G, x, y, t) {
  const d = G.district, m = G.maze;
  const p = iso(x, y); const cx = p.x + G.cam.x, cy = p.y + G.cam.y;
  if (cx < -90 || cx > VIEW_W + 90 || cy < -90 || cy > VIEW_H + 90) return;
  const alt = (x + y) % 2 === 0;
  diamond(ctx, cx, cy, TW - 2, TH - 2);
  ctx.fillStyle = alt ? d.floor : d.floorAlt; ctx.fill();
  // Wet sheen + stone seams.
  diamond(ctx, cx, cy - 1, TW - 14, TH - 8);
  ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fill();
  ctx.strokeStyle = 'rgba(235,255,250,0.28)'; ctx.lineWidth = 1.6;
  const rip = hash(x * 7, y * 7);
  if (rip > 0.45) { ctx.beginPath(); ctx.ellipse(cx + (rip - 0.7) * 30, cy + 2, 9, 3.6, 0, 0.3, 2.6); ctx.stroke(); }
  if (hash(x, y) > 0.72) { // puddle glint
    ctx.fillStyle = 'rgba(140,220,235,0.35)';
    ctx.beginPath(); ctx.ellipse(cx + (hash(y, x) - 0.5) * 22, cy, 11, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  const k = key2(x, y);
  if (x === m.start.x && y === m.start.y) { // brass compass rose
    ctx.strokeStyle = '#b8862e'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.ellipse(cx, cy, 17, 8.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#e8a33d';
    ctx.beginPath(); ctx.moveTo(cx, cy - 9); ctx.lineTo(cx + 4, cy); ctx.lineTo(cx, cy + 9); ctx.lineTo(cx - 4, cy); ctx.fill();
  }
  const cur = G.currentMap.get(k);
  if (cur) { // current chevrons sliding downstream
    const off = (t * 26) % 18 - 9;
    const ex = (cur.dx - cur.dy) * 0.62, ey = (cur.dx + cur.dy) * 0.31;
    ctx.strokeStyle = 'rgba(24,140,170,0.85)'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    for (const s of [-9, 3]) {
      const bx = cx + ex * (s + off * 0.4), by = cy + ey * (s + off * 0.4);
      ctx.beginPath();
      ctx.moveTo(bx - ey * 7 - ex * 5, by + ex * 3.5 - ey * 5);
      ctx.lineTo(bx + ex * 6, by + ey * 6);
      ctx.lineTo(bx + ey * 7 - ex * 5, by - ex * 3.5 - ey * 5);
      ctx.stroke();
    }
  }
  if (G.whirlSet.has(k)) { // whirlpool spiral
    ctx.strokeStyle = 'rgba(30,170,200,0.9)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 6 + i * 6, 3 + i * 3, 0, t * 3 + i, t * 3 + i + 3.6);
      ctx.stroke();
    }
  }
}

function drawWallBlock(ctx, G, x, y, height, t, gate) {
  const d = G.district;
  const p = iso(x, y); const cx = p.x + G.cam.x, cy = p.y + G.cam.y;
  if (cx < -100 || cx > VIEW_W + 100 || cy < -140 || cy > VIEW_H + 100) return;
  const top = cy - height;
  const w = TW - 3, h = TH - 2;
  // Left and right faces.
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy); ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx, top + h / 2); ctx.lineTo(cx - w / 2, top);
  ctx.closePath(); ctx.fillStyle = gate ? '#14606e' : d.wallL; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + w / 2, cy); ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx, top + h / 2); ctx.lineTo(cx + w / 2, top);
  ctx.closePath(); ctx.fillStyle = gate ? '#0d4753' : d.wallR; ctx.fill();
  // Waterline stain.
  ctx.fillStyle = 'rgba(10,90,110,0.35)';
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy); ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx + w / 2, cy - 7); ctx.lineTo(cx, cy + h / 2 - 7); ctx.lineTo(cx - w / 2, cy - 7);
  ctx.closePath(); ctx.fill();
  // Top face.
  diamond(ctx, cx, top, w, h);
  ctx.fillStyle = gate ? '#1d7d8f' : (hash(x * 11, y * 11) > 0.5 ? d.wallTop : shade(d.wallTop, 0.93)); ctx.fill();
  if (!gate) { diamond(ctx, cx, top, w - 16, h - 9); ctx.fillStyle = 'rgba(120,90,50,0.13)'; ctx.fill(); }
  ctx.strokeStyle = 'rgba(60,45,25,0.25)'; ctx.lineWidth = 1; ctx.stroke();
  const r = hash(x, y);
  if (gate) {
    // Brass chevrons + phase rune: gold flood / cyan ebb.
    const col = gate.phase === 0 ? '#ffd166' : '#6ee7f0';
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(cx, top, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#07333d';
    ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(gate.phase === 0 ? 'F' : 'E', cx, top + 0.5);
    ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round';
    const dir = gate.axis === 'h' ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(cx - 13 * dir, top + 6); ctx.lineTo(cx, top - 1); ctx.lineTo(cx + 13 * dir, top + 6);
    ctx.stroke();
    // Brass gate posts frame the passage whether sunk or risen.
    ctx.fillStyle = '#c9973f';
    const postH = 16 + (1 - gate.sink) * 10;
    ctx.fillRect(cx - w / 2 + 2, cy - postH, 5, postH);
    ctx.fillRect(cx + w / 2 - 7, cy - postH, 5, postH);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(cx - w / 2 + 4.5, cy - postH - 3, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + w / 2 - 4.5, cy - postH - 3, 4, 0, Math.PI * 2); ctx.fill();
    if (gate.sink > 0.8) { // open: glowing rune ring on the water
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(cx, cy + 1, 22, 10, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (gate.sink > 0.08 && gate.sink < 0.95) { // foam ring while moving
      ctx.strokeStyle = 'rgba(230,255,255,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, cy + 2, 30, 13, 0, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (r > 0.5) { // coral / kelp tuft on the cap
    ctx.strokeStyle = d.accent; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 7, top - 1);
      ctx.quadraticCurveTo(cx + i * 11, top - 13, cx + i * 15, top - 18 - r * 8);
      ctx.stroke();
    }
    ctx.fillStyle = d.accent;
    ctx.beginPath(); ctx.arc(cx, top - 18 - r * 8, 4, 0, Math.PI * 2); ctx.fill();
  } else if (r < 0.16) { // brass rivet plate
    ctx.fillStyle = '#c9973f';
    diamond(ctx, cx, top, 20, 10); ctx.fill();
  }
}

function drawExit(ctx, G, t) {
  const m = G.maze;
  const p = iso(m.exit.x, m.exit.y);
  const cx = p.x + G.cam.x, cy = p.y + G.cam.y;
  const locked = G.level.key && !G.hasKey;
  // Beacon of light so the way out is always worth steering toward.
  const beam = ctx.createLinearGradient(cx, cy - 300, cx, cy);
  beam.addColorStop(0, 'rgba(255,209,102,0)');
  beam.addColorStop(1, locked ? 'rgba(255,150,90,0.30)' : 'rgba(255,209,102,0.5)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy); ctx.lineTo(cx - 4, cy - 300); ctx.lineTo(cx + 4, cy - 300); ctx.lineTo(cx + 13, cy);
  ctx.closePath(); ctx.fill();
  // Golden arch.
  ctx.fillStyle = '#8a5f1d';
  ctx.fillRect(cx - 28, cy - 70, 11, 70); ctx.fillRect(cx + 17, cy - 70, 11, 70);
  ctx.fillStyle = '#e8a33d';
  ctx.fillRect(cx - 32, cy - 82, 64, 14);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(cx, cy - 89, 9.5 + Math.sin(t * 3) * 1.5, 0, Math.PI * 2); ctx.fill();
  // Portal shimmer.
  const portal = ctx.createRadialGradient(cx, cy - 28, 3, cx, cy - 28, 30);
  portal.addColorStop(0, locked ? 'rgba(255,170,110,0.75)' : 'rgba(255,240,190,0.95)');
  portal.addColorStop(1, 'rgba(255,170,60,0.05)');
  ctx.fillStyle = portal;
  ctx.beginPath(); ctx.ellipse(cx, cy - 33, 18, 33, 0, 0, Math.PI * 2); ctx.fill();
  // Flag.
  ctx.strokeStyle = '#5d4212'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(cx, cy - 82); ctx.lineTo(cx, cy - 112); ctx.stroke();
  ctx.fillStyle = locked ? '#ff7a59' : '#2ec4a6';
  const wave = Math.sin(t * 6) * 3;
  ctx.beginPath(); ctx.moveTo(cx, cy - 112); ctx.lineTo(cx + 28, cy - 104 + wave); ctx.lineTo(cx, cy - 95); ctx.fill();
  // Label.
  ctx.font = '800 16px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(4,30,40,0.72)';
  const label = locked ? 'EXIT — LOCKED' : 'EXIT';
  const w = ctx.measureText(label).width + 16;
  roundRect(ctx, cx - w / 2, cy - 140, w, 24, 12); ctx.fill();
  ctx.fillStyle = locked ? '#ffb59d' : '#ffe3ae';
  ctx.fillText(label, cx, cy - 124);
}

function drawPearl(ctx, cx, cy, t, i) {
  const bob = Math.sin(t * 3 + i * 2.1) * 3;
  const glow = ctx.createRadialGradient(cx, cy - 14 + bob, 2, cx, cy - 14 + bob, 26);
  glow.addColorStop(0, 'rgba(255,245,220,0.9)'); glow.addColorStop(1, 'rgba(255,245,220,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy - 14 + bob, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5b4a68'; // open shell
  ctx.beginPath(); ctx.ellipse(cx, cy - 3, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6e3';
  ctx.beginPath(); ctx.arc(cx, cy - 13 + bob, 7.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath(); ctx.arc(cx - 2.5, cy - 16 + bob, 2.6, 0, Math.PI * 2); ctx.fill();
}

function drawKey(ctx, cx, cy, t) {
  const bob = Math.sin(t * 2.6) * 4;
  const glow = ctx.createRadialGradient(cx, cy - 18 + bob, 2, cx, cy - 18 + bob, 30);
  glow.addColorStop(0, 'rgba(255,209,102,0.85)'); glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy - 18 + bob, 30, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e8a33d'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx - 8, cy - 22 + bob, 8, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - 2, cy - 17 + bob); ctx.lineTo(cx + 15, cy - 6 + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 10, cy - 9 + bob); ctx.lineTo(cx + 13, cy - 1 + bob); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 15, cy - 6 + bob); ctx.lineTo(cx + 19, cy + 1 + bob); ctx.stroke();
}

function drawCrab(ctx, G, crab, t) {
  const p = iso(crab.px, crab.py);
  const cx = p.x + G.cam.x, cy = p.y + G.cam.y;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1.22, 1.22); ctx.translate(-cx, -cy);
  ctx.fillStyle = 'rgba(4,30,40,0.30)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 3, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b23a2e'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const wig = Math.sin(t * 14 + i * 2 + (s > 0 ? 1.5 : 0)) * 3;
    ctx.beginPath();
    ctx.moveTo(cx + s * 12, cy - 6 + i * 3);
    ctx.lineTo(cx + s * (24 + i * 2), cy + 2 + i * 2 + wig);
    ctx.stroke();
  }
  ctx.fillStyle = '#d94f3d';
  ctx.beginPath(); ctx.ellipse(cx, cy - 11, 17, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f0765f';
  ctx.beginPath(); ctx.ellipse(cx, cy - 15, 12, 7, 0, 0, Math.PI * 2); ctx.fill();
  for (const s of [-1, 1]) { // claws snapping
    const snap = Math.sin(t * 5 + (s > 0 ? 2 : 0)) * 3;
    ctx.fillStyle = '#d94f3d';
    ctx.beginPath(); ctx.arc(cx + s * 21, cy - 16 + snap, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8f2b1f';
    ctx.beginPath(); ctx.arc(cx + s * 24, cy - 18 + snap, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(cx - 5, cy - 22, 3.4, 0, Math.PI * 2); ctx.arc(cx + 5, cy - 22, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(cx - 5, cy - 22, 1.7, 0, Math.PI * 2); ctx.arc(cx + 5, cy - 22, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx, G, t) {
  const pl = G.player;
  const p = iso(pl.px, pl.py);
  const cx = p.x + G.cam.x, cy = p.y + G.cam.y;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1.3, 1.3); ctx.translate(-cx, -cy);
  const moving = pl.moving ? 1 : 0;
  const bob = moving ? Math.abs(Math.sin(t * 13)) * 4 : Math.sin(t * 2.4) * 1.6;
  ctx.fillStyle = 'rgba(4,30,40,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
  // Ripple ring in the floodwater.
  ctx.strokeStyle = `rgba(220,250,250,${0.5 + 0.25 * Math.sin(t * 5)})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(cx, cy + 3, 19 + Math.sin(t * 5) * 3, 8, 0, 0, Math.PI * 2); ctx.stroke();
  const flip = pl.face < 0 ? -1 : 1;
  // Cloak.
  ctx.fillStyle = '#0e7d86';
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy - 2 - bob * 0.4);
  ctx.quadraticCurveTo(cx - 14, cy - 30 - bob, cx, cy - 36 - bob);
  ctx.quadraticCurveTo(cx + 14, cy - 30 - bob, cx + 12, cy - 2 - bob * 0.4);
  ctx.quadraticCurveTo(cx, cy + 3, cx - 12, cy - 2 - bob * 0.4);
  ctx.fill();
  ctx.fillStyle = '#0a5f68';
  ctx.beginPath(); ctx.ellipse(cx, cy - 8 - bob * 0.5, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Scarf in district accent.
  ctx.fillStyle = G.district.accent;
  ctx.beginPath(); ctx.ellipse(cx, cy - 33 - bob, 9, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - flip * 6, cy - 32 - bob);
  ctx.quadraticCurveTo(cx - flip * 20, cy - 26 - bob + Math.sin(t * 6) * 3, cx - flip * 22, cy - 16 - bob);
  ctx.lineTo(cx - flip * 11, cy - 20 - bob);
  ctx.fill();
  // Brass diving helmet.
  const hy = cy - 46 - bob;
  const helm = ctx.createRadialGradient(cx - 5, hy - 6, 3, cx, hy, 17);
  helm.addColorStop(0, '#ffe3ae'); helm.addColorStop(0.6, '#e8a33d'); helm.addColorStop(1, '#9c6a1e');
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(cx, hy, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#9c6a1e';
  ctx.beginPath(); ctx.arc(cx, hy - 16, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#07333d';
  ctx.beginPath(); ctx.arc(cx + flip * 5, hy + 2, 6.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a5212'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx + flip * 5, hy + 2, 6.2, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(190,240,250,0.9)';
  ctx.beginPath(); ctx.arc(cx + flip * 3, hy - 1, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7a5212';
  for (const a of [0.6, 2.2, 3.8, 5.4]) { ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 12.5, hy + Math.sin(a) * 12.5, 1.8, 0, Math.PI * 2); ctx.fill(); }
  // Pearl satchel glow.
  ctx.fillStyle = '#fff6e3';
  ctx.beginPath(); ctx.arc(cx + flip * 12, cy - 16 - bob, 4.5, 0, Math.PI * 2); ctx.fill();
  if (G.invuln > 0 && Math.floor(t * 12) % 2 === 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy - 28 - bob, 24, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWorld(ctx, G, t) {
  drawBackdrop(ctx, G, t);
  drawIslandBase(ctx, G, t);
  const m = G.maze;
  // Floors first (they never occlude), then depth-sorted walls and actors.
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    if (!m.wall[y * m.W + x]) drawFloor(ctx, G, x, y, t);
    else if (G.gateMap.has(key2(x, y))) drawFloor(ctx, G, x, y, t); // gate bed
  }
  const items = [];
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
    if (!m.wall[y * m.W + x]) continue;
    const gate = G.gateMap.get(key2(x, y));
    items.push({ d: x + y, fn: () => {
      const hgt = gate ? 7 + (WALL_H - 7) * (1 - gate.sink) : WALL_H + hash(x * 3, y * 3) * 7;
      drawWallBlock(ctx, G, x, y, hgt, t, gate);
    } });
  }
  m.pearls.forEach((p, i) => {
    if (G.pearlsTaken.has(key2(p.x, p.y))) return;
    items.push({ d: p.x + p.y + 0.4, fn: () => {
      const s = iso(p.x, p.y); drawPearl(ctx, s.x + G.cam.x, s.y + G.cam.y, t, i);
    } });
  });
  if (m.brassKey && !G.hasKey) items.push({ d: m.brassKey.x + m.brassKey.y + 0.4, fn: () => {
    const s = iso(m.brassKey.x, m.brassKey.y); drawKey(ctx, s.x + G.cam.x, s.y + G.cam.y, t);
  } });
  items.push({ d: m.exit.x + m.exit.y + 0.2, fn: () => drawExit(ctx, G, t) });
  for (const crab of G.crabs) items.push({ d: crab.px + crab.py + 0.5, fn: () => drawCrab(ctx, G, crab, t) });
  items.push({ d: G.player.px + G.player.py + 0.55, fn: () => drawPlayer(ctx, G, t) });
  items.sort((a, b) => a.d - b.d);
  for (const it of items) it.fn();

  // Particles (splashes, sparkles, gate foam).
  for (const p of G.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floating score text.
  ctx.textAlign = 'center';
  for (const f of G.floaters) {
    ctx.font = '800 21px system-ui, sans-serif';
    ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
    ctx.fillStyle = 'rgba(4,30,40,0.75)';
    ctx.fillText(f.text, f.x + 2, f.y + 2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  if (G.mode === 'dark' && G.screen === 'play') {
    const p = iso(G.player.px, G.player.py);
    const cx = p.x + G.cam.x, cy = p.y + G.cam.y - 30;
    const fog = ctx.createRadialGradient(cx, cy, 90, cx, cy, 430);
    fog.addColorStop(0, 'rgba(3,14,26,0)');
    fog.addColorStop(0.55, 'rgba(3,14,26,0.55)');
    fog.addColorStop(1, 'rgba(3,14,26,0.94)');
    ctx.fillStyle = fog; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Gentle vignette for a finished-game frame.
  const vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 380, VIEW_W / 2, VIEW_H / 2, 820);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(2,18,26,0.42)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

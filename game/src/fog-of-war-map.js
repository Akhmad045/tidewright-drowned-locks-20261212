// fog-of-war-map.js — the chart that fills as you explore.
// Causeways you have sailed near are inked onto the parchment chart in the
// sidebar; the rest stays blank water. The gold EXIT is always charted —
// a tidewright always knows where the gate is, just not the way to it.

import { keyOf } from './maze-generator.js';

export const SIGHT_RADIUS = 3;

export function revealAround(state, cx, cy, radius = SIGHT_RADIUS) {
  const { lock, explored } = state;
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (x < 0 || y < 0 || x >= lock.cols || y >= lock.rows) continue;
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy <= radius * radius + 1) explored.add(keyOf(x, y));
    }
  }
}

export function chartedPercent(state) {
  let floorSeen = 0;
  for (const k of state.explored) if (!state.lock.walls.has(k)) floorSeen++;
  return Math.min(100, Math.round(100 * floorSeen / state.lock.floorCount));
}

export function drawChartMap(ctx, state, box) {
  const { lock, explored } = state;
  const { x, y, w, h } = box;
  // Parchment
  ctx.save();
  ctx.fillStyle = '#f7ead0';
  roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = '#b98a4b'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#7a5320';
  ctx.font = '900 16px Georgia, serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('🗺 CHART', x + 12, y + 16);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#0b3d4a';
  ctx.font = '900 17px Georgia, serif';
  ctx.fillText(chartedPercent(state) + '% charted', x + w - 12, y + 16);

  const mapY = y + 30, mapH = h - 40;
  const tile = Math.min((w - 20) / lock.cols, mapH / lock.rows);
  const ox = x + (w - tile * lock.cols) / 2;
  const oy = mapY + (mapH - tile * lock.rows) / 2;
  // Blank water where you have not been
  ctx.fillStyle = '#cfe3e2';
  ctx.fillRect(ox, oy, tile * lock.cols, tile * lock.rows);
  for (let ty = 0; ty < lock.rows; ty++) {
    for (let tx = 0; tx < lock.cols; tx++) {
      const k = keyOf(tx, ty);
      if (!explored.has(k)) continue;
      ctx.fillStyle = lock.walls.has(k) ? '#8a5a33' : '#fff8e6';
      ctx.fillRect(ox + tx * tile, oy + ty * tile, tile + 0.5, tile + 0.5);
    }
  }
  const dot = (t, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (t.x + 0.5) * tile, oy + (t.y + 0.5) * tile, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (lock.key && !state.hasKey && explored.has(keyOf(lock.key.x, lock.key.y))) dot(lock.key, '#d99a06', 4);
  if (lock.door && explored.has(keyOf(lock.door.x, lock.door.y))) dot(lock.door, '#7a4a12', 4);
  // EXIT always charted, in gold, with a ring so it reads when shrunk.
  dot(lock.exit, '#ffb703', Math.max(5, tile * 0.42));
  ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (lock.exit.x + 0.5) * tile, oy + (lock.exit.y + 0.5) * tile, Math.max(7, tile * 0.55), 0, Math.PI * 2);
  ctx.stroke();
  // You, in coral with a white rim.
  dot(state.player, '#ffffff', Math.max(5, tile * 0.45));
  dot(state.player, '#e4572e', Math.max(3.5, tile * 0.34));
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

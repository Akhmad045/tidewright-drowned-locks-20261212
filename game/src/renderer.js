// renderer.js — draws the flooded canal maze.
// Cream causeways, coral walls with a lit top edge, a gold EXIT gate with
// a beacon you can find from across the lock, brass lock gate, blue tide
// gates with countdown arcs, arrow currents, spiral whirlpools, patrol
// crabs and your little coracle. Unexplored water stays dark; explored
// causeways light up, so the chart filling is visible in the maze itself.

import { keyOf } from './maze-generator.js';
import { tideGateOpen, tideSecondsLeft } from './game-state.js';
import { roundRect } from './fog-of-war-map.js';

export const VIEW = { width: 1280, height: 800 };
export const MAZE_BOX = { x: 24, y: 104, w: 876, h: 636 };
export const SIDE_BOX = { x: 916, y: 104, w: 340, h: 636 };

export function mazeMetrics(lock) {
  const tile = Math.min(MAZE_BOX.w / lock.cols, MAZE_BOX.h / lock.rows);
  return {
    tile,
    ox: MAZE_BOX.x + (MAZE_BOX.w - tile * lock.cols) / 2,
    oy: MAZE_BOX.y + (MAZE_BOX.h - tile * lock.rows) / 2,
  };
}
export function tileAtPixel(lock, px, py) {
  const m = mazeMetrics(lock);
  return { x: Math.floor((px - m.ox) / m.tile), y: Math.floor((py - m.oy) / m.tile) };
}

export function drawScene(ctx, state) {
  const pal = state.level.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, pal.water); grad.addColorStop(1, pal.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawWaterSparkle(ctx, state);
  ctx.save();
  if (state.shakeT > 0) {
    const s = state.shakeT * 10;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawMaze(ctx, state);
  ctx.restore();
  drawHeader(ctx, state);
}

function drawWaterSparkle(ctx, state) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const x = ((i * 173) % 1240) + 20;
    const y = ((i * 97) % 760) + 20 + Math.sin(state.time * 1.3 + i) * 3;
    ctx.beginPath();
    ctx.arc(x, y, 9, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.restore();
}

function drawHeader(ctx, state) {
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff8e6';
  ctx.font = '900 44px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('TIDEWRIGHT', 24, 42);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = '#bfe8e2';
  ctx.fillText('Chart the Drowned Locks — a maze that fills its own map', 24, 76);
  ctx.textAlign = 'right';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(state.level.name, VIEW.width - 24, 40);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#bfe8e2';
  ctx.fillText('WASD / arrows sail · click a causeway to sail there', VIEW.width - 24, 72);
  ctx.restore();
}

function drawMaze(ctx, state) {
  const { lock } = state;
  const pal = state.level.palette;
  const m = mazeMetrics(lock);
  const T = m.tile;
  const X = tx => m.ox + tx * T, Y = ty => m.oy + ty * T;

  // Basin frame
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  roundRect(ctx, m.ox - 10, m.oy - 10, lock.cols * T + 20, lock.rows * T + 20, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,248,230,0.35)'; ctx.lineWidth = 2; ctx.stroke();

  for (let ty = 0; ty < lock.rows; ty++) {
    for (let tx = 0; tx < lock.cols; tx++) {
      const k = keyOf(tx, ty);
      const seen = state.explored.has(k);
      const isWall = lock.walls.has(k) && !state.broken.has(k);
      if (isWall) {
        ctx.fillStyle = seen ? pal.coral : '#1a5568';
        ctx.fillRect(X(tx), Y(ty), T + 0.5, T + 0.5);
        if (seen) {
          ctx.fillStyle = 'rgba(255,255,255,0.20)';
          ctx.fillRect(X(tx), Y(ty), T + 0.5, Math.max(2, T * 0.18));
          ctx.fillStyle = pal.coralDark;
          ctx.fillRect(X(tx), Y(ty) + T * 0.82, T + 0.5, T * 0.18);
        }
      } else {
        ctx.fillStyle = seen ? pal.sand : '#0c2c3a';
        ctx.fillRect(X(tx), Y(ty), T + 0.5, T + 0.5);
        if (seen) {
          ctx.fillStyle = pal.sandEdge;
          ctx.fillRect(X(tx), Y(ty) + T - 2, T + 0.5, 2);
        }
      }
    }
  }

  const seenAt = t => state.explored.has(keyOf(t.x, t.y));
  // Chalk marks
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, T * 0.09); ctx.lineCap = 'round';
  for (const k of state.chalk) {
    const [cx, cy] = k.split(',').map(Number);
    const px = X(cx) + T / 2, py = Y(cy) + T / 2, r = T * 0.26;
    ctx.beginPath();
    ctx.moveTo(px - r, py - r); ctx.lineTo(px + r, py + r);
    ctx.moveTo(px + r, py - r); ctx.lineTo(px - r, py + r);
    ctx.stroke();
  }
  // Currents: animated arrows
  for (const c of lock.currents) {
    if (!seenAt(c)) continue;
    drawCurrentArrow(ctx, X(c.x) + T / 2, Y(c.y) + T / 2, T, c.dx, c.dy, state.time);
  }
  for (const w of lock.whirlpools) {
    if (seenAt(w.a)) drawWhirlpool(ctx, X(w.a.x) + T / 2, Y(w.a.y) + T / 2, T, state.time);
    if (seenAt(w.b)) drawWhirlpool(ctx, X(w.b.x) + T / 2, Y(w.b.y) + T / 2, T, -state.time);
  }
  // Cracked coral
  for (const c of lock.crackedWalls) {
    if (state.broken.has(keyOf(c.x, c.y)) || !seenAt(c)) continue;
    ctx.strokeStyle = '#3d1408'; ctx.lineWidth = Math.max(1.6, T * 0.07);
    ctx.beginPath();
    ctx.moveTo(X(c.x) + T * 0.2, Y(c.y) + T * 0.1);
    ctx.lineTo(X(c.x) + T * 0.45, Y(c.y) + T * 0.45);
    ctx.lineTo(X(c.x) + T * 0.3, Y(c.y) + T * 0.8);
    ctx.moveTo(X(c.x) + T * 0.45, Y(c.y) + T * 0.45);
    ctx.lineTo(X(c.x) + T * 0.8, Y(c.y) + T * 0.65);
    ctx.stroke();
  }
  if (lock.buoy && seenAt(lock.buoy)) drawBuoy(ctx, X(lock.buoy.x) + T / 2, Y(lock.buoy.y) + T / 2, T, state);
  lock.fragments.forEach((f, i) => {
    if (!state.fragmentsFound.has(i) && seenAt(f))
      drawFragment(ctx, X(f.x) + T / 2, Y(f.y) + T / 2, T, state.time + i);
  });
  if (lock.key && !state.hasKey && seenAt(lock.key))
    drawBrassKey(ctx, X(lock.key.x) + T / 2, Y(lock.key.y) + T / 2, T, state.time);
  if (lock.mallet && !state.hasMallet && seenAt(lock.mallet))
    drawMallet(ctx, X(lock.mallet.x) + T / 2, Y(lock.mallet.y) + T / 2, T);
  for (const g of lock.tideGates) drawTideGate(ctx, state, g, X(g.x), Y(g.y), T, seenAt(g));
  if (lock.door) drawLockGate(ctx, state, X(lock.door.x), Y(lock.door.y), T, seenAt(lock.door));
  drawExitGate(ctx, state, X(lock.exit.x), Y(lock.exit.y), T);
  // Start flag
  ctx.fillStyle = '#0b3d4a';
  ctx.font = `bold ${Math.max(10, T * 0.42)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('⚓', X(lock.start.x) + T / 2, Y(lock.start.y) + T / 2);

  for (const crab of state.sentries) {
    if (seenAt({ x: Math.round(crab.px), y: Math.round(crab.py) }) ||
        Math.hypot(crab.px - state.player.px, crab.py - state.player.py) < 5.5)
      drawPatrolCrab(ctx, X(crab.px) + T / 2, Y(crab.py) + T / 2, T, crab);
  }
  drawCompassPulse(ctx, state, m);
  drawPlayerBoat(ctx, state, X(state.player.px) + T / 2, Y(state.player.py) + T / 2, T);
  // Particles
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(m.ox + p.x * T, m.oy + p.y * T, Math.max(1.5, p.size * T), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// A small dark pill behind gate labels so EXIT / LOCK / TIDE read at a
// glance even when the screenshot is shrunk to a contact-sheet cell.
function labelPill(ctx, text, cx, cy, T, bg = 'rgba(4,30,40,0.88)', fg = '#ffd166') {
  ctx.save();
  ctx.font = `900 ${Math.max(11, T * 0.44)}px Georgia, serif`;
  const w = ctx.measureText(text).width + 12;
  const h = Math.max(16, T * 0.62);
  ctx.fillStyle = bg;
  roundRect(ctx, cx - w / 2, cy - h / 2, w, h, h / 2); ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, cx, cy + 1);
  ctx.restore();
}

function drawExitGate(ctx, state, x, y, T) {
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 3.2);
  ctx.save();
  // Beacon glow so the way out is findable even through fog.
  const glow = ctx.createRadialGradient(x + T / 2, y + T / 2, 2, x + T / 2, y + T / 2, T * (1.7 + pulse * 0.5));
  glow.addColorStop(0, 'rgba(255,209,102,0.75)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - T * 2, y - T * 2, T * 5, T * 5);
  ctx.fillStyle = '#ffb703';
  roundRect(ctx, x + T * 0.06, y + T * 0.02, T * 0.88, T * 0.96, T * 0.3); ctx.fill();
  ctx.fillStyle = '#fff3b0';
  roundRect(ctx, x + T * 0.2, y + T * 0.16, T * 0.6, T * 0.82, T * 0.24); ctx.fill();
  labelPill(ctx, '★ EXIT', x + T / 2, y - T * 0.34, T, '#ffb703', '#5c3a00');
  ctx.fillStyle = '#7a4a00';
  ctx.font = `${Math.max(12, T * 0.62)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★', x + T / 2, y + T * 0.52);
  ctx.restore();
}

function drawLockGate(ctx, state, x, y, T, seen = true) {
  ctx.save();
  if (!seen) ctx.globalAlpha = 0.4;
  ctx.fillStyle = state.hasKey ? '#2a9d8f' : '#8a5a12';
  ctx.fillRect(x + T * 0.05, y + T * 0.05, T * 0.9, T * 0.9);
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2, T * 0.1);
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(x + T * i / 4, y + T * 0.08);
    ctx.lineTo(x + T * i / 4, y + T * 0.92);
    ctx.stroke();
  }
  if (seen) labelPill(ctx, state.hasKey ? 'LOCK OPEN' : '🔒 LOCK', x + T / 2, y - T * 0.34, T,
    state.hasKey ? '#2a9d8f' : 'rgba(4,30,40,0.88)', '#ffffff');
  ctx.fillStyle = '#fff8e6';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `${Math.max(11, T * 0.55)}px Georgia, serif`;
  ctx.fillText(state.hasKey ? '🔓' : '🔒', x + T / 2, y + T / 2);
  ctx.restore();
}

function drawTideGate(ctx, state, gate, x, y, T, seen = true) {
  const open = tideGateOpen(gate, state.tideTime);
  const left = tideSecondsLeft(gate, state.tideTime);
  ctx.save();
  if (!seen) ctx.globalAlpha = 0.35;
  ctx.fillStyle = open ? 'rgba(42,157,143,0.30)' : 'rgba(29,78,216,0.75)';
  ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
  ctx.strokeStyle = open ? '#2a9d8f' : '#93c5fd';
  ctx.lineWidth = Math.max(2, T * 0.11);
  if (!open) {
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x + T * i / 4, y + T * 0.06);
      ctx.lineTo(x + T * i / 4, y + T * 0.94);
      ctx.stroke();
    }
  } else {
    ctx.strokeRect(x + T * 0.1, y + T * 0.1, T * 0.8, T * 0.8);
  }
  // Countdown arc: how long until the bell flips this gate.
  ctx.strokeStyle = left < 1.2 ? '#ef476f' : '#ffffff';
  ctx.lineWidth = Math.max(2, T * 0.09);
  ctx.beginPath();
  ctx.arc(x + T / 2, y + T / 2, T * 0.36, -Math.PI / 2,
    -Math.PI / 2 + Math.PI * 2 * Math.min(1, left / 6));
  ctx.stroke();
  if (seen) labelPill(ctx, open ? 'TIDE OPEN' : 'TIDE SHUT', x + T / 2, y - T * 0.34, T,
    open ? '#1273a8' : '#1d4ed8', '#ffffff');
  ctx.restore();
}

function drawCurrentArrow(ctx, cx, cy, T, dx, dy, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.atan2(dy, dx));
  const bob = Math.sin(time * 5) * T * 0.06;
  ctx.fillStyle = '#1273a8';
  ctx.beginPath();
  ctx.moveTo(T * 0.34 + bob, 0);
  ctx.lineTo(-T * 0.05 + bob, -T * 0.26);
  ctx.lineTo(-T * 0.05 + bob, -T * 0.1);
  ctx.lineTo(-T * 0.36 + bob, -T * 0.1);
  ctx.lineTo(-T * 0.36 + bob, T * 0.1);
  ctx.lineTo(-T * 0.05 + bob, T * 0.1);
  ctx.lineTo(-T * 0.05 + bob, T * 0.26);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawWhirlpool(ctx, cx, cy, T, time) {
  ctx.save();
  ctx.strokeStyle = '#0e7c86'; ctx.lineWidth = Math.max(2, T * 0.09); ctx.lineCap = 'round';
  for (let arm = 0; arm < 3; arm++) {
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = time * 2.4 + arm * (Math.PI * 2 / 3) + i * 0.32;
      const r = T * 0.05 + i * T * 0.026;
      const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawBuoy(ctx, cx, cy, T, state) {
  const bob = Math.sin(state.time * 2.6) * T * 0.05;
  ctx.save();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(cx, cy + bob, T * 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.beginPath(); ctx.arc(cx, cy + bob, T * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b3d4a';
  ctx.font = `900 ${Math.max(8, T * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('B', cx, cy + bob);
  ctx.restore();
}

function drawFragment(ctx, cx, cy, T, time) {
  const bob = Math.sin(time * 3) * T * 0.07;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(Math.sin(time * 1.6) * 0.25);
  ctx.fillStyle = '#fff8e6';
  ctx.strokeStyle = '#b98a4b'; ctx.lineWidth = 1.6;
  roundRect(ctx, -T * 0.26, -T * 0.2, T * 0.52, T * 0.4, 3); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#e4572e'; ctx.lineWidth = Math.max(1.6, T * 0.06);
  ctx.beginPath();
  ctx.moveTo(-T * 0.18, T * 0.1); ctx.lineTo(-T * 0.04, -T * 0.08);
  ctx.lineTo(T * 0.08, T * 0.04); ctx.lineTo(T * 0.18, -T * 0.1);
  ctx.stroke();
  ctx.restore();
}

function drawBrassKey(ctx, cx, cy, T, time) {
  const bob = Math.sin(time * 3.4) * T * 0.08;
  ctx.save();
  ctx.translate(cx, cy + bob); ctx.rotate(-0.6);
  ctx.strokeStyle = '#b97e06'; ctx.lineWidth = Math.max(2.4, T * 0.13); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(-T * 0.2, 0, T * 0.17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-T * 0.04, 0); ctx.lineTo(T * 0.34, 0);
  ctx.moveTo(T * 0.22, 0); ctx.lineTo(T * 0.22, T * 0.18);
  ctx.moveTo(T * 0.34, 0); ctx.lineTo(T * 0.34, T * 0.22);
  ctx.stroke();
  ctx.fillStyle = '#7a4a00';
  ctx.font = `900 ${Math.max(8, T * 0.3)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillText('KEY', 0, -T * 0.42);
  ctx.restore();
}

function drawMallet(ctx, cx, cy, T) {
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(0.7);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-T * 0.07, -T * 0.05, T * 0.14, T * 0.44);
  ctx.fillStyle = '#5b3a1e';
  roundRect(ctx, -T * 0.3, -T * 0.34, T * 0.6, T * 0.3, 4); ctx.fill();
  ctx.restore();
}

function drawPatrolCrab(ctx, cx, cy, T, crab) {
  ctx.save();
  ctx.translate(cx, cy);
  const wiggle = Math.sin(crab.clawPhase) * T * 0.05;
  if (crab.snapT > 0.08) {
    // Snap telegraph: claws up, warning mark — dodge now.
    ctx.fillStyle = '#ef476f';
    ctx.font = `900 ${Math.max(14, T * 0.62)}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', 0, -T * 0.72);
    ctx.scale(1.14, 1.14);
  }
  ctx.strokeStyle = '#a4133c'; ctx.lineWidth = Math.max(2, T * 0.08); ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let leg = 0; leg < 3; leg++) {
      ctx.beginPath();
      ctx.moveTo(side * T * 0.24, T * (0.02 + leg * 0.12));
      ctx.lineTo(side * T * 0.46, T * (0.16 + leg * 0.13) + wiggle * side);
      ctx.stroke();
    }
    // Claw
    ctx.fillStyle = '#ef476f';
    ctx.beginPath();
    ctx.arc(side * T * 0.4, -T * 0.3 + wiggle, T * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = crab.hunting ? '#d90429' : '#ef476f';
  ctx.beginPath();
  ctx.ellipse(0, 0, T * 0.34, T * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(side * T * 0.13, -T * 0.2, T * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a1a2e';
    ctx.beginPath(); ctx.arc(side * T * 0.13, -T * 0.2, T * 0.045, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
  }
  ctx.restore();
}

function drawPlayerBoat(ctx, state, cx, cy, T) {
  const p = state.player;
  const bob = Math.sin(state.time * 3) * T * 0.04;
  const bump = state.bumpT > 0 ? Math.sin(state.bumpT * 40) * T * 0.05 : 0;
  ctx.save();
  ctx.translate(cx + bump * p.dirX, cy + bob + bump * p.dirY);
  ctx.scale(1.32, 1.32);
  // Wake ring
  ctx.strokeStyle = 'rgba(11,61,74,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, T * 0.3, T * 0.42, T * 0.14, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Coracle hull
  ctx.fillStyle = '#7a4a12';
  ctx.beginPath();
  ctx.ellipse(0, T * 0.16, T * 0.4, T * 0.24, 0, 0, Math.PI);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9712a';
  ctx.beginPath();
  ctx.ellipse(0, T * 0.16, T * 0.4, T * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tidewright: teal coat, cream hat, coral scarf pointing the way
  ctx.fillStyle = '#0e7c86';
  roundRect(ctx, -T * 0.16, -T * 0.28, T * 0.32, T * 0.42, T * 0.12); ctx.fill();
  ctx.fillStyle = '#f2c29b';
  ctx.beginPath(); ctx.arc(0, -T * 0.36, T * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.beginPath(); ctx.ellipse(0, -T * 0.47, T * 0.26, T * 0.09, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-T * 0.15, -T * 0.62, T * 0.3, T * 0.16);
  ctx.fillStyle = '#e4572e';
  const sx = p.dirX * T * 0.3, sy = -T * 0.24 + p.dirY * T * 0.12;
  ctx.beginPath();
  ctx.moveTo(0, -T * 0.24); ctx.lineTo(sx, sy - T * 0.08); ctx.lineTo(sx, sy + T * 0.08);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawCompassPulse(ctx, state, m) {
  if (state.compassPulse <= 0 || !state.compassTarget) return;
  const T = m.tile;
  const px = m.ox + (state.player.px + 0.5) * T, py = m.oy + (state.player.py + 0.5) * T;
  const tx = m.ox + (state.compassTarget.x + 0.5) * T, ty = m.oy + (state.compassTarget.y + 0.5) * T;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,209,102,0.9)';
  ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.setLineDash([]);
  const r = T * (1 + (3 - state.compassPulse) * 0.9);
  ctx.strokeStyle = 'rgba(255,209,102,0.55)';
  ctx.beginPath(); ctx.arc(tx, ty, r, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

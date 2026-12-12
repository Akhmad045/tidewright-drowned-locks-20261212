// hud-and-panels.js — the sidebar clock/counter/chart and every panel.
// TIME and STEPS are set huge so a timed, counted run reads at a glance
// even shrunk to a contact sheet; the chart sits above them, filling in.
// Panels (title, help, levels, pause, win, lose) float over the live
// maze so the game itself is always in frame behind them.

import { LEVELS } from './level-catalog.js';
import { drawChartMap, roundRect, chartedPercent } from './fog-of-war-map.js';
import { formatClock, objectiveText, tideGateOpen, tideSecondsLeft } from './game-state.js';
import { MAZE_BOX, SIDE_BOX } from './renderer.js';
import { isMuted } from './audio-synth.js';

export function sidebarButtons(state) {
  const x = SIDE_BOX.x + 14, w = (SIDE_BOX.w - 38) / 2;
  const rows = [
    [['pause', state.screen === 'paused' ? '▶ Resume' : '⏸ Pause'], ['restart', '↺ Restart']],
    [['help', '？ Help'], ['levels', '☰ Locks']],
    [['compass', `🧭 Compass ×${state.compassLeft}`], ['chalk', '✕ Chalk (X)']],
    [['mute', isMuted() ? '🔇 Sound off' : '🔊 Sound on'], ['next', '⏭ Next lock']],
  ];
  const buttons = [];
  rows.forEach((row, r) => row.forEach(([id, label], c) => {
    buttons.push({ id, label, x: x + c * (w + 10), y: 604 + r * 40, w, h: 34 });
  }));
  return buttons;
}

export function drawSidebar(ctx, state) {
  const { x, y, w, h } = SIDE_BOX;
  ctx.save();
  ctx.fillStyle = 'rgba(6,38,48,0.72)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,248,230,0.4)'; ctx.lineWidth = 2; ctx.stroke();

  drawChartMap(ctx, state, { x: x + 14, y: y + 14, w: w - 28, h: 238 });

  // The timed, counted run — big enough to read shrunk.
  const statY = y + 268;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#bfe8e2'; ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText('⏱ TIME', x + w / 4, statY);
  ctx.fillText('👣 STEPS', x + w * 3 / 4, statY);
  ctx.fillStyle = '#ffffff'; ctx.font = '900 46px "Courier New", monospace';
  ctx.fillText(formatClock(state.seconds), x + w / 4, statY + 34);
  ctx.fillText(String(state.steps), x + w * 3 / 4, statY + 34);
  ctx.fillStyle = '#ffd166'; ctx.font = 'bold 14px Georgia, serif';
  ctx.fillText(`par ${formatClock(state.level.parSeconds)}`, x + w / 4, statY + 66);
  ctx.fillText(`par ${state.level.parSteps}`, x + w * 3 / 4, statY + 66);

  // Hearts, key, mallet, fragments
  const rowY = statY + 96;
  ctx.fillStyle = '#ff8fab'; ctx.font = '22px Georgia, serif';
  ctx.fillText('♥'.repeat(state.hearts) + '♡'.repeat(Math.max(0, 3 - state.hearts)),
    x + 52, rowY);
  ctx.fillStyle = '#fff8e6'; ctx.font = 'bold 15px Georgia, serif';
  const kit = [
    state.lock.key ? (state.hasKey ? '🗝 key ✓' : '🗝 key ?') : null,
    state.lock.mallet ? (state.hasMallet ? '🔨 mallet ✓' : '🔨 mallet ?') : null,
    `fragments ${state.fragmentsFound.size}/${state.lock.fragments.length}`,
  ].filter(Boolean).join('  ·  ');
  ctx.fillText(kit, x + w / 2 + 34, rowY);

  // Tide status
  if (state.lock.tideGates.length) {
    const g = state.lock.tideGates[0];
    const open = tideGateOpen(g, state.tideTime);
    ctx.fillStyle = open ? '#7bf1d3' : '#93c5fd';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(`🔔 tide gates ${open ? 'OPEN' : 'SHUT'} · bell in ${Math.ceil(tideSecondsLeft(g, state.tideTime))}s`,
      x + w / 2, rowY + 28);
  }

  // Objective + latest message
  ctx.fillStyle = '#ffe9b8'; ctx.font = 'italic 16px Georgia, serif';
  wrapText(ctx, '🎯 ' + objectiveText(state), x + w / 2, rowY + 58, w - 36, 20, 2);
  if (state.messageT > 0 && state.message) {
    ctx.fillStyle = 'rgba(255,209,102,0.16)';
    roundRect(ctx, x + 14, rowY + 84, w - 28, 44, 9); ctx.fill();
    ctx.fillStyle = '#fff8e6'; ctx.font = 'bold 15px Georgia, serif';
    wrapText(ctx, state.message, x + w / 2, rowY + 96, w - 44, 18, 2);
  }

  for (const b of sidebarButtons(state)) drawButton(ctx, b);
  ctx.restore();
}

function drawButton(ctx, b) {
  ctx.save();
  ctx.fillStyle = '#0e7c86';
  roundRect(ctx, b.x, b.y, b.w, b.h, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(255,248,230,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
  ctx.restore();
}

export function wrapText(ctx, text, cx, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if (ctx.measureText(line + ' ' + word).width > maxWidth && line) {
      lines.push(line); line = word;
      if (lines.length === maxLines) break;
    } else line = line ? line + ' ' + word : word;
  }
  if (line && lines.length < maxLines) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lineHeight));
  return lines.length;
}

function panel(ctx, w, h) {
  const x = MAZE_BOX.x + (MAZE_BOX.w - w) / 2;
  const y = MAZE_BOX.y + (MAZE_BOX.h - h) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(4,30,40,0.88)';
  roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  return { x, y, w, h, cx: x + w / 2 };
}

export function drawPanel(ctx, state) {
  if (state.screen === 'playing') return;
  ctx.save();
  if (state.screen === 'title') {
    const p = panel(ctx, 640, 470);
    ctx.fillStyle = '#ffd166'; ctx.font = '900 58px Georgia, serif';
    ctx.fillText('TIDEWRIGHT', p.cx, p.y + 62);
    ctx.fillStyle = '#fff8e6'; ctx.font = 'italic 21px Georgia, serif';
    ctx.fillText('Chart the Drowned Locks', p.cx, p.y + 106);
    ctx.font = '18px Georgia, serif'; ctx.fillStyle = '#d9f2ee';
    wrapText(ctx, 'Sail 8 flooded canal mazes. Your chart fills as you explore; ' +
      'the gold EXIT gate always shows, the way to it never does. ' +
      'Grab the sluice key, mind the tide bell, ride currents, ' +
      'dodge patrol crabs — every run is timed and counted.',
      p.cx, p.y + 152, 560, 26, 4);
    ctx.font = 'bold 19px Georgia, serif'; ctx.fillStyle = '#ffe9b8';
    ctx.fillText('WASD / arrows — sail      Click — sail there', p.cx, p.y + 282);
    ctx.fillText('C compass · X chalk · P pause · R restart · H help', p.cx, p.y + 314);
    ctx.fillStyle = '#0e7c86';
    roundRect(ctx, p.cx - 150, p.y + 348, 300, 56, 14); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 25px Georgia, serif';
    ctx.fillText('▶  SAIL LOCK 1', p.cx, p.y + 377);
    ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#bfe8e2';
    ctx.fillText('or press Space · L for the lock list', p.cx, p.y + 432);
  } else if (state.screen === 'help') {
    const p = panel(ctx, 660, 520);
    ctx.fillStyle = '#ffd166'; ctx.font = '900 36px Georgia, serif';
    ctx.fillText('HOW TO CHART A LOCK', p.cx, p.y + 44);
    ctx.textAlign = 'left'; ctx.font = '17px Georgia, serif'; ctx.fillStyle = '#eafaf7';
    const lines = [
      '🗺  CHART — the parchment map fills as you explore. % charted counts.',
      '★  EXIT — gold gate, always marked. Reach it to finish the lock.',
      '🗝  SLUICE KEY — opens the brass LOCK gate. It hides in a far branch.',
      '🔔  TIDE GATES — open/shut on the bell cycle. Arc = time to the flip.',
      '➜  CURRENTS — arrow tiles shove you one way. Ride or avoid.',
      '🌀  WHIRLPOOLS — twins swap your place across the lock.',
      '🔨  MALLET — walk into cracked coral to smash a shortcut.',
      '🦀  PATROL CRABS — a catch washes you to the buoy: +5s, −1 heart.',
      '🗺  FRAGMENTS — chart pieces in dead ends. Wrong turns can pay.',
      '🧭  COMPASS (C) — 3 pulses point at the key, then the EXIT.',
      '✕  CHALK (X) — mark a tile so a dead end only fools you once.',
      '⏱  Medals: beat par time AND par steps for GOLD.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, p.x + 36, p.y + 92 + i * 31));
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 17px Georgia, serif';
    ctx.fillText('H or Esc to return to the water', p.cx, p.y + p.h - 30);
  } else if (state.screen === 'levels') {
    const p = panel(ctx, 620, 520);
    ctx.fillStyle = '#ffd166'; ctx.font = '900 36px Georgia, serif';
    ctx.fillText('THE EIGHT LOCKS', p.cx, p.y + 44);
    LEVELS.forEach((lvl, i) => {
      const y = p.y + 92 + i * 50;
      const locked = i + 1 > state.unlocked;
      ctx.fillStyle = i === state.levelIndex ? 'rgba(255,209,102,0.22)' : 'rgba(255,255,255,0.06)';
      roundRect(ctx, p.x + 40, y - 21, p.w - 80, 42, 10); ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = locked ? '#7d9aa3' : '#fff8e6';
      ctx.font = 'bold 19px Georgia, serif';
      ctx.fillText(`${locked ? '🔒' : '⚓'} ${lvl.name}`, p.x + 58, y);
      ctx.textAlign = 'right'; ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#bfe8e2';
      const best = state.bestScores[i];
      ctx.fillText(locked ? 'chart the lock before' :
        `${lvl.cols}×${lvl.rows} · par ${formatClock(lvl.parSeconds)}${best ? ' · best ' + best : ''}`,
        p.x + p.w - 58, y);
      ctx.textAlign = 'center';
    });
    ctx.fillStyle = '#ffe9b8'; ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText('Click a lock to sail it · L or Esc to return', p.cx, p.y + p.h - 26);
  } else if (state.screen === 'paused') {
    const p = panel(ctx, 420, 240);
    ctx.fillStyle = '#ffd166'; ctx.font = '900 42px Georgia, serif';
    ctx.fillText('⏸ PAUSED', p.cx, p.y + 62);
    ctx.fillStyle = '#eafaf7'; ctx.font = '18px Georgia, serif';
    ctx.fillText(`Time ${formatClock(state.seconds)} · Steps ${state.steps} · Charted ${chartedPercent(state)}%`, p.cx, p.y + 116);
    ctx.fillText('P or Esc to resume · R to restart', p.cx, p.y + 162);
  } else if (state.screen === 'won' && state.result) {
    const r = state.result;
    const p = panel(ctx, 560, 470);
    ctx.font = '54px Georgia, serif';
    ctx.fillText(r.medal === 'GOLD' ? '🏆' : r.medal === 'SILVER' ? '🥈' : '🥉', p.cx, p.y + 56);
    ctx.fillStyle = '#ffd166'; ctx.font = '900 40px Georgia, serif';
    ctx.fillText(`${state.level.name.split('·')[1]?.trim() ?? 'Lock'} CHARTED!`, p.cx, p.y + 116);
    ctx.fillStyle = '#fff8e6'; ctx.font = 'bold 24px Georgia, serif';
    ctx.fillText(`${r.medal} MEDAL · SCORE ${r.score}`, p.cx, p.y + 158);
    ctx.font = '20px Georgia, serif'; ctx.fillStyle = '#d9f2ee';
    ctx.fillText(`⏱ Time ${formatClock(r.seconds)}  (par ${formatClock(state.level.parSeconds)})`, p.cx, p.y + 204);
    ctx.fillText(`👣 Steps ${r.steps}  (par ${state.level.parSteps})`, p.cx, p.y + 240);
    ctx.fillText(`🗺 Fragments ${r.fragments}/${state.lock.fragments.length} · Charted ${r.charted}% · ♥ ${state.hearts} left`, p.cx, p.y + 276);
    ctx.fillStyle = '#0e7c86';
    roundRect(ctx, p.cx - 170, p.y + 312, 340, 56, 14); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 23px Georgia, serif';
    ctx.fillText(state.levelIndex < LEVELS.length - 1 ? '▶  NEXT LOCK (N)' : '▶  SAIL AGAIN (R)', p.cx, p.y + 341);
    ctx.font = '15px Georgia, serif'; ctx.fillStyle = '#bfe8e2';
    ctx.fillText('R replay this lock for a better medal · L lock list', p.cx, p.y + 402);
  } else if (state.screen === 'lost') {
    const p = panel(ctx, 520, 340);
    ctx.font = '52px Georgia, serif';
    ctx.fillText('🦀', p.cx, p.y + 58);
    ctx.fillStyle = '#ef476f'; ctx.font = '900 38px Georgia, serif';
    ctx.fillText('WASHED OUT!', p.cx, p.y + 118);
    ctx.fillStyle = '#eafaf7'; ctx.font = '19px Georgia, serif';
    wrapText(ctx, `The patrol crabs took all 3 hearts at ${formatClock(state.seconds)} ` +
      `and ${state.steps} steps, ${chartedPercent(state)}% charted. ` +
      'The chart you filled is still in your head — sail it again.',
      p.cx, p.y + 162, 440, 26, 3);
    ctx.fillStyle = '#0e7c86';
    roundRect(ctx, p.cx - 150, p.y + 252, 300, 54, 14); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.font = '900 23px Georgia, serif';
    ctx.fillText('↺  SAIL AGAIN (R)', p.cx, p.y + 280);
  }
  ctx.restore();
}

// Click targets inside panels, in logical 1280x800 coordinates.
export function panelClick(state, px, py) {
  const inBox = (x, y, w, h) => px >= x && px <= x + w && py >= y && py <= y + h;
  const cx = MAZE_BOX.x + MAZE_BOX.w / 2, cy = MAZE_BOX.y + MAZE_BOX.h / 2;
  if (state.screen === 'title' && inBox(cx - 150, cy - 235 + 348, 300, 56)) return 'start';
  if (state.screen === 'won' && inBox(cx - 170, cy - 235 + 312, 340, 56)) return 'next';
  if (state.screen === 'lost' && inBox(cx - 150, cy - 170 + 252, 300, 54)) return 'restart';
  if (state.screen === 'levels') {
    for (let i = 0; i < LEVELS.length; i++) {
      const y = cy - 260 + 92 + i * 50;
      if (inBox(cx - 270, y - 21, 540, 42) && i + 1 <= state.unlocked) return 'level:' + i;
    }
  }
  return null;
}

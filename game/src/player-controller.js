// player-controller.js — keyboard sailing and click-to-sail.
// WASD/arrows glide tile to tile with input buffering (a turn pressed a
// beat early still lands); clicking a causeway pathfinds there through
// open gates. Walking into cracked coral with the mallet breaks it;
// walking into the lock gate without the key tells you why it won't move.

import { findPath, isPassable, keyOf } from './maze-generator.js';
import { onPlayerArriveTile, say, splash, tideGateOpen, toggleChalk, useCompass } from './game-state.js';
import { sfx } from './audio-synth.js';

const SAIL_SPEED = 6.4; // tiles per second
const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
};

export function passableForPlayer(state, x, y) {
  const gate = state.lock.tideGates.find(t => t.x === x && t.y === y);
  const tideOpen = !gate || tideGateOpen(gate, state.tideTime) ||
    (state.player.x === x && state.player.y === y);
  return isPassable(state.lock, x, y,
    { hasKey: state.hasKey, broken: state.broken, tideOpen });
}

function tryStep(state, dx, dy) {
  const p = state.player;
  const nx = p.x + dx, ny = p.y + dy;
  p.dirX = dx; p.dirY = dy;
  const k = keyOf(nx, ny);
  if (state.lock.crackedWalls.some(c => c.x === nx && c.y === ny) && !state.broken.has(k)) {
    if (state.hasMallet) {
      state.broken.add(k); sfx.crack(); state.shakeT = 0.3;
      splash(state, nx + 0.5, ny + 0.5, '#ff6b35', 24, 2);
      say(state, 'Cracked coral smashed! A shortcut where the chart said wall.');
    } else {
      sfx.bump(); state.bumpT = 0.18;
      say(state, 'Cracked coral. A mallet would break this.', 2);
    }
    return false;
  }
  if (state.lock.door && nx === state.lock.door.x && ny === state.lock.door.y && !state.hasKey) {
    sfx.bump(); state.bumpT = 0.18;
    say(state, 'Lock gate. It wants the brass sluice key first.', 2.4);
    return false;
  }
  const gate = state.lock.tideGates.find(t => t.x === nx && t.y === ny);
  if (gate && !tideGateOpen(gate, state.tideTime)) {
    sfx.bump(); state.bumpT = 0.18;
    say(state, 'Tide gate shut. Wait for the bell — or detour.', 2.2);
    return false;
  }
  if (!passableForPlayer(state, nx, ny)) {
    if (state.bumpT <= 0) { sfx.bump(); state.bumpT = 0.18; }
    return false;
  }
  if (state.lock.door && nx === state.lock.door.x && ny === state.lock.door.y && state.hasKey)
    sfx.gate();
  p.x = nx; p.y = ny;
  return true;
}

export function updatePlayer(state, dt) {
  const p = state.player;
  const dx = p.x - p.px, dy = p.y - p.py;
  const dist = Math.hypot(dx, dy);
  if (dist > 0.001) {
    const move = Math.min(dist, SAIL_SPEED * dt);
    p.px += dx / dist * move;
    p.py += dy / dist * move;
    if (Math.hypot(p.x - p.px, p.y - p.py) < 0.02) {
      p.px = p.x; p.py = p.y;
      onPlayerArriveTile(state);
    }
    return;
  }
  if (state.screen !== 'playing') return;
  if (state.forcedStep) {
    const f = state.forcedStep; state.forcedStep = null;
    if (tryStep(state, f.x, f.y)) return;
  }
  const held = state.heldDirs[state.heldDirs.length - 1];
  if (held) { state.clickPath = []; tryStep(state, held[0], held[1]); return; }
  if (state.clickPath.length) {
    const next = state.clickPath[0];
    if (tryStep(state, next.x - p.x, next.y - p.y)) state.clickPath.shift();
    else state.clickPath = [];
  }
}

export function sailToTile(state, tx, ty) {
  if (state.screen !== 'playing') return;
  if (!passableForPlayer(state, tx, ty)) {
    // Clicking a wall/gate still answers: explain the nearest blocker.
    tryStep(state, Math.sign(tx - state.player.x), Math.sign(ty - state.player.y));
    return;
  }
  const path = findPath(state.lock, { x: state.player.x, y: state.player.y },
    { x: tx, y: ty }, { hasKey: state.hasKey, broken: state.broken,
      tideOpen: state.lock.tideGates.every(g => tideGateOpen(g, state.tideTime)) });
  if (path && path.length > 1) {
    state.clickPath = path.slice(1);
    say(state, 'Sailing there — any key takes the helm back.', 1.6);
  } else if (path === null) {
    say(state, state.lock.key && !state.hasKey
      ? 'No way through yet — the lock gate needs its key.'
      : 'No open way there right now. Tide gates change the route.', 2.6);
  }
}

export function attachKeyboard(state, actions) {
  window.addEventListener('keydown', e => {
    if (KEY_DIRS[e.code]) {
      e.preventDefault();
      const dir = KEY_DIRS[e.code];
      if (!state.heldDirs.some(d => d[0] === dir[0] && d[1] === dir[1]))
        state.heldDirs.push(dir);
      if (state.screen === 'title') actions.start();
      return;
    }
    switch (e.code) {
      case 'Space': case 'Enter': e.preventDefault(); actions.primary(); break;
      case 'KeyP': case 'Escape': actions.pause(); break;
      case 'KeyR': actions.restart(); break;
      case 'KeyH': actions.help(); break;
      case 'KeyL': actions.levels(); break;
      case 'KeyC': useCompass(state); break;
      case 'KeyX': if (state.screen === 'playing') toggleChalk(state); break;
      case 'KeyM': actions.mute(); break;
      case 'KeyN': if (state.screen === 'won') actions.next(); break;
    }
  });
  window.addEventListener('keyup', e => {
    const dir = KEY_DIRS[e.code];
    if (dir) state.heldDirs = state.heldDirs.filter(d => !(d[0] === dir[0] && d[1] === dir[1]));
  });
}

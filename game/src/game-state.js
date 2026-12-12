// game-state.js — run state and the rules of a lock.
// Owns hearts, the clock, the step counter, pickups, tide timing, current
// shoves, whirlpool swaps, crab catches and the win/lose flow. Movement
// itself lives in player-controller.js; drawing in renderer.js.

import { LEVELS, medalForRun, scoreForRun } from './level-catalog.js';
import { generateLock, keyOf } from './maze-generator.js';
import { revealAround, chartedPercent } from './fog-of-war-map.js';
import { spawnSentries, crabCaughtPlayer } from './sentry-ai.js';
import { sfx } from './audio-synth.js';

export const TIDE_CYCLE = 9;      // seconds per full tide cycle
export const TIDE_OPEN_FOR = 6;   // gate open this long, shut the rest

export function tideGateOpen(gate, tideTime) {
  const phase = (tideTime + gate.phase * (TIDE_CYCLE / 2)) % TIDE_CYCLE;
  return phase < TIDE_OPEN_FOR;
}
export function tideSecondsLeft(gate, tideTime) {
  const phase = (tideTime + gate.phase * (TIDE_CYCLE / 2)) % TIDE_CYCLE;
  return phase < TIDE_OPEN_FOR ? TIDE_OPEN_FOR - phase : TIDE_CYCLE - phase;
}
export function anyTideGateOpen(state) {
  return state.lock.tideGates.every(g => tideGateOpen(g, state.tideTime));
}

export function createGame() {
  const state = {
    screen: 'title', levelIndex: 0, level: LEVELS[0], lock: null,
    player: { x: 1, y: 1, px: 1, py: 1, dirX: 1, dirY: 0 },
    explored: new Set(), chalk: new Set(), broken: new Set(),
    fragmentsFound: new Set(), sentries: [], particles: [],
    hasKey: false, hasMallet: false, hearts: 3, seconds: 0, steps: 0,
    tideTime: 0, compassLeft: 3, compassPulse: 0, compassTarget: null,
    message: '', messageT: 0, checkpoint: null, catchCooldown: 0,
    whirlpoolCooldown: 0, bumpT: 0, shakeT: 0, result: null,
    unlocked: 1, bestScores: {}, frozenShot: false, time: 0,
    clickPath: [], heldDirs: [],
  };
  try {
    const saved = JSON.parse(localStorage.getItem('tidewright-progress') || '{}');
    if (saved.unlocked) state.unlocked = Math.min(LEVELS.length, saved.unlocked);
    if (saved.bestScores) state.bestScores = saved.bestScores;
  } catch { /* progress is a nicety, never a requirement */ }
  startLevel(state, 0);
  state.screen = 'title';
  return state;
}

export function startLevel(state, levelIndex) {
  state.levelIndex = levelIndex;
  state.level = LEVELS[levelIndex];
  state.lock = generateLock(state.level, state.level.seed);
  state.player = { x: state.lock.start.x, y: state.lock.start.y,
    px: state.lock.start.x, py: state.lock.start.y, dirX: 1, dirY: 0 };
  state.explored = new Set(); state.chalk = new Set(); state.broken = new Set();
  state.fragmentsFound = new Set(); state.particles = [];
  state.sentries = spawnSentries(state.lock, levelIndex);
  state.hasKey = false; state.hasMallet = false; state.hearts = 3;
  state.seconds = 0; state.steps = 0; state.tideTime = 0;
  state.compassLeft = 3; state.compassPulse = 0; state.compassTarget = null;
  state.checkpoint = { ...state.lock.start };
  state.catchCooldown = 0; state.whirlpoolCooldown = 0; state.result = null;
  state.clickPath = []; state.heldDirs = [];
  revealAround(state, state.player.x, state.player.y);
  say(state, state.level.lesson, 6);
  state.screen = 'playing';
}

export function say(state, text, seconds = 3.5) {
  state.message = text; state.messageT = seconds;
}

export function splash(state, x, y, color, count = 16, spread = 1.6) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = (0.4 + Math.random()) * spread;
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2,
      life: 0.7 + Math.random() * 0.5, t: 0, color, size: 0.05 + Math.random() * 0.09 });
  }
}

export function objectiveText(state) {
  if (state.screen === 'won') return 'Lock charted. The next gate is open.';
  if (state.lock.key && !state.hasKey) return 'Find the brass sluice key, then the lock gate.';
  if (state.lock.door && state.hasKey) return 'Key in hand — open the lock gate, reach the gold EXIT.';
  return 'Reach the gold EXIT gate. Fragments hide in dead ends.';
}

// Called by the controller each time the boat settles on a new tile.
export function onPlayerArriveTile(state) {
  const { lock, player } = state;
  state.steps++;
  revealAround(state, player.x, player.y);
  sfx.step();

  if (lock.key && !state.hasKey && player.x === lock.key.x && player.y === lock.key.y) {
    state.hasKey = true; sfx.key();
    splash(state, player.x + 0.5, player.y + 0.5, '#ffd166', 22);
    say(state, 'Brass sluice key! The lock gate will open now.');
  }
  if (lock.mallet && !state.hasMallet && player.x === lock.mallet.x && player.y === lock.mallet.y) {
    state.hasMallet = true; sfx.mallet();
    say(state, 'Mallet taken. Walk into cracked coral to break through.');
  }
  lock.fragments.forEach((f, i) => {
    if (!state.fragmentsFound.has(i) && player.x === f.x && player.y === f.y) {
      state.fragmentsFound.add(i); sfx.fragment();
      splash(state, player.x + 0.5, player.y + 0.5, '#fff3b0', 18);
      say(state, `Chart fragment ${state.fragmentsFound.size}/${lock.fragments.length} — the wrong turn paid off.`);
    }
  });
  if (lock.buoy && player.x === lock.buoy.x && player.y === lock.buoy.y &&
      (state.checkpoint.x !== player.x || state.checkpoint.y !== player.y)) {
    state.checkpoint = { x: player.x, y: player.y }; sfx.buoy();
    say(state, 'Buoy checkpoint set. Crabs wash you back to here.');
  }
  const pool = lock.whirlpools.find(w =>
    (w.a.x === player.x && w.a.y === player.y) || (w.b.x === player.x && w.b.y === player.y));
  if (pool && state.whirlpoolCooldown <= 0) {
    const other = (pool.a.x === player.x && pool.a.y === player.y) ? pool.b : pool.a;
    splash(state, player.x + 0.5, player.y + 0.5, '#7bf1d3', 26, 2.2);
    player.x = other.x; player.y = other.y; player.px = other.x; player.py = other.y;
    state.whirlpoolCooldown = 2.5; state.clickPath = [];
    revealAround(state, player.x, player.y);
    sfx.whirlpool();
    say(state, 'Whirlpool! The twin pool spits you out across the lock.');
    splash(state, player.x + 0.5, player.y + 0.5, '#7bf1d3', 26, 2.2);
    return;
  }
  const current = lock.currents.find(c => c.x === player.x && c.y === player.y);
  if (current) {
    sfx.current();
    state.forcedStep = { x: current.dx, y: current.dy };
    say(state, 'Current! It shoves you along the arrow.', 1.6);
  }
  if (player.x === lock.exit.x && player.y === lock.exit.y) winLevel(state);
}

export function winLevel(state) {
  state.screen = 'won';
  const medal = medalForRun(state.level, state.seconds, state.steps, state.fragmentsFound.size);
  const score = scoreForRun(state.level, state.seconds, state.steps,
    state.fragmentsFound.size, state.hearts);
  state.result = { medal, score, seconds: state.seconds, steps: state.steps,
    fragments: state.fragmentsFound.size, charted: chartedPercent(state) };
  state.unlocked = Math.max(state.unlocked, Math.min(LEVELS.length, state.levelIndex + 2));
  const prev = state.bestScores[state.levelIndex] ?? 0;
  if (score > prev) state.bestScores[state.levelIndex] = score;
  try {
    localStorage.setItem('tidewright-progress',
      JSON.stringify({ unlocked: state.unlocked, bestScores: state.bestScores }));
  } catch { /* ignore */ }
  sfx.win();
  for (let i = 0; i < 5; i++)
    splash(state, state.player.x + 0.5, state.player.y + 0.5,
      ['#ffd166', '#7bf1d3', '#ef476f', '#fff3b0', '#f4842c'][i], 26, 2.6);
}

export function updateRules(state, dt) {
  state.time += dt;
  if (state.messageT > 0) state.messageT -= dt;
  if (state.bumpT > 0) state.bumpT -= dt;
  if (state.shakeT > 0) state.shakeT -= dt;
  if (state.compassPulse > 0) state.compassPulse -= dt;
  if (state.catchCooldown > 0) state.catchCooldown -= dt;
  if (state.whirlpoolCooldown > 0) state.whirlpoolCooldown -= dt;
  for (const p of state.particles) {
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 3.2 * dt;
  }
  state.particles = state.particles.filter(p => p.t < p.life);

  if (state.screen !== 'playing' || state.frozenShot) return;
  state.seconds += dt;
  const before = state.lock.tideGates.map(g => tideGateOpen(g, state.tideTime));
  state.tideTime += dt;
  state.lock.tideGates.forEach((g, i) => {
    if (tideGateOpen(g, state.tideTime) !== before[i]) {
      sfx.tideBell();
      say(state, tideGateOpen(g, state.tideTime)
        ? 'The tide bell rings — tide gates OPEN.' : 'The tide bell rings — tide gates SHUT.', 2.2);
    }
  });

  if (crabCaughtPlayer(state)) {
    state.hearts--;
    state.seconds += 5;
    state.shakeT = 0.45; state.catchCooldown = 2.5; state.clickPath = [];
    sfx.crabCatch();
    splash(state, state.player.px + 0.5, state.player.py + 0.5, '#ef476f', 30, 2.4);
    if (state.hearts <= 0) {
      state.screen = 'lost'; sfx.lose();
      say(state, 'The crabs win this lock. Chart it again, tidewright.', 6);
    } else {
      state.player.x = state.checkpoint.x; state.player.y = state.checkpoint.y;
      state.player.px = state.checkpoint.x; state.player.py = state.checkpoint.y;
      // The crabs scuttle home to gloat, so the buoy is never camped.
      state.sentries = spawnSentries(state.lock, state.levelIndex);
      revealAround(state, state.player.x, state.player.y);
      say(state, `Crab catch! Washed back to the buoy. +5s, ${state.hearts} heart${state.hearts === 1 ? '' : 's'} left.`, 4);
    }
  }
}

export function useCompass(state) {
  if (state.screen !== 'playing') return;
  if (state.compassLeft <= 0) { say(state, 'No compass pulses left this lock.'); return; }
  state.compassLeft--;
  state.compassTarget = (state.lock.key && !state.hasKey) ? state.lock.key : state.lock.exit;
  state.compassPulse = 3;
  revealAround(state, state.compassTarget.x, state.compassTarget.y, 2);
  sfx.compass();
  say(state, state.compassTarget === state.lock.key
    ? 'Compass pulse: the needle points at the sluice key.'
    : 'Compass pulse: the needle points at the EXIT gate.');
}

export function toggleChalk(state) {
  const k = keyOf(state.player.x, state.player.y);
  if (state.chalk.has(k)) state.chalk.delete(k);
  else { state.chalk.add(k); sfx.chalk(); say(state, 'Chalk mark left. Dead ends remember.', 1.8); }
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

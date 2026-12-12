// sentry-ai.js — patrol crabs that guard the causeways.
// Each crab walks a loop between its home and a far patrol tile; if you
// come within scent range it leaves the loop and hunts you tile by tile.
// Up close it stops and telegraphs a claw snap for half a second — dodge
// out of reach or get caught and washed back to the last buoy with a +5s
// penalty, so a wrong turn near a crab costs real time on the clock.

import { findPath } from './maze-generator.js';

export function spawnSentries(lock, levelIndex) {
  return lock.sentries.map((s, i) => ({
    x: s.x, y: s.y, px: s.x, py: s.y,
    home: { ...s.home }, target: { ...s.target },
    path: [], hunting: false, clawPhase: i * 1.7, snapT: 0,
    speed: 1.8 + levelIndex * 0.2,
  }));
}

function nextStepToward(state, crab, goal) {
  const path = findPath(state.lock, { x: crab.x, y: crab.y }, goal,
    { hasKey: true, broken: state.broken });
  return path && path.length > 1 ? path[1] : null;
}

export function updateSentries(state, dt) {
  for (const crab of state.sentries) {
    crab.clawPhase += dt * 6;
    // Telegraph: in snap range the crab plants itself and winds up.
    const playerGap = Math.hypot(crab.px - state.player.px, crab.py - state.player.py);
    if (state.screen === 'playing' && playerGap < 1.15 && state.catchCooldown <= 0) {
      crab.snapT += dt;
      crab.hunting = true;
      continue;
    }
    crab.snapT = 0;
    const dx = crab.x - crab.px, dy = crab.y - crab.py;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.001) {
      const move = Math.min(dist, crab.speed * dt);
      crab.px += dx / dist * move;
      crab.py += dy / dist * move;
      continue;
    }
    crab.px = crab.x; crab.py = crab.y;
    // Decide the next tile only when settled on one.
    const playerDist = Math.abs(state.player.x - crab.x) + Math.abs(state.player.y - crab.y);
    crab.hunting = playerDist <= 4 && state.screen === 'playing';
    let goal = crab.hunting ? { x: state.player.x, y: state.player.y } : crab.target;
    let step = nextStepToward(state, crab, goal);
    if (!step && !crab.hunting) {
      // Reached the patrol end: swap home and target, walk back.
      [crab.home, crab.target] = [crab.target, crab.home];
      step = nextStepToward(state, crab, crab.target);
    }
    if (step && !(step.x === state.lock.exit.x && step.y === state.lock.exit.y)) {
      crab.x = step.x; crab.y = step.y;
    }
  }
}

export function crabCaughtPlayer(state) {
  if (state.catchCooldown > 0 || state.screen !== 'playing') return false;
  // The snap lands only after the wind-up, and only if you are still close.
  return state.sentries.some(crab => crab.snapT > 0.55 &&
    Math.hypot(crab.px - state.player.px, crab.py - state.player.py) < 0.8);
}

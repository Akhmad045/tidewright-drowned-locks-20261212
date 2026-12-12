// screenshot-scenes.js — staged mid-run scenes for the entry screenshots.
// ?shot=cover|key|storm|won walks the boat along real solution paths
// (start -> sluice key -> toward the EXIT) so the chart, fog, timer and
// step counter show exactly what a real run at that moment looks like.
// These are live renders of the game, frozen for the camera.

import { findPath, keyOf } from './maze-generator.js';
import { revealAround } from './fog-of-war-map.js';
import { startLevel, say, winLevel } from './game-state.js';

function walkAlong(state, path) {
  for (const cell of path) {
    state.player.x = cell.x; state.player.y = cell.y;
    revealAround(state, cell.x, cell.y);
    state.steps++;
  }
  state.player.px = state.player.x; state.player.py = state.player.y;
}

function pathTo(state, target, hasKey) {
  return findPath(state.lock, { x: state.player.x, y: state.player.y },
    target, { hasKey, broken: state.broken }) ?? [];
}

// A real run explores: detour into a few side branches (and back) so the
// chart fills in pockets the way a player's map actually looks, and pick
// up any fragment the detour reaches.
function exploreSideBranches(state, count) {
  const floors = [];
  for (let y = 1; y < state.lock.rows - 1; y++)
    for (let x = 1; x < state.lock.cols - 1; x++)
      if (!state.lock.walls.has(keyOf(x, y)) && !state.explored.has(keyOf(x, y)))
        floors.push({ x, y });
  floors.sort((a, b) =>
    (Math.abs(a.x - state.player.x) + Math.abs(a.y - state.player.y)) -
    (Math.abs(b.x - state.player.x) + Math.abs(b.y - state.player.y)));
  for (let i = 0; i < count && floors.length; i++) {
    // Pick by real sailing distance, not Manhattan: the nearest unexplored
    // tile across a wall can be a 60-tile sail away.
    let there = null;
    for (const target of floors.slice(0, 90)) {
      const path = pathTo(state, target, state.hasKey);
      if (path.length >= 7 && path.length <= 30) { there = path; break; }
    }
    if (!there) continue;
    const back = { x: state.player.x, y: state.player.y };
    walkAlong(state, there);
    state.lock.fragments.forEach((f, fi) => {
      if (state.explored.has(keyOf(f.x, f.y))) state.fragmentsFound.add(fi);
    });
    walkAlong(state, pathTo(state, back, state.hasKey));
  }
}

function stageRun(state, levelIndex, fractionToExit, seconds, detours = 2) {
  startLevel(state, levelIndex);
  state.screen = 'playing';
  state.steps = 0;
  if (state.lock.key) {
    walkAlong(state, pathTo(state, state.lock.key, false));
    state.hasKey = true;
    exploreSideBranches(state, detours);
  }
  if (state.lock.mallet) {
    const toMallet = pathTo(state, state.lock.mallet, true);
    if (toMallet.length && toMallet.length < 60) {
      walkAlong(state, toMallet);
      state.hasMallet = true;
    }
  }
  const toExit = pathTo(state, state.lock.exit, true);
  const take = Math.max(1, Math.floor(toExit.length * fractionToExit));
  walkAlong(state, toExit.slice(0, take));
  if (fractionToExit < 1) exploreSideBranches(state, detours);
  // Fragments the route revealed count as found, as in a real run.
  state.lock.fragments.forEach((f, i) => {
    if (state.explored.has(keyOf(f.x, f.y)) && state.fragmentsFound.size < 3)
      state.fragmentsFound.add(i);
  });
  state.seconds = seconds;
  state.tideTime = 2.2; // tide gates open, bell arc mid-count
  state.checkpoint = { ...state.lock.buoy };
  state.frozenShot = true;
  state.messageT = 99;
}

export function stageScreenshotScene(state, name) {
  if (name === 'cover') {
    // Lock 4 mid-run: key in hand, currents + tide gates + crabs in frame,
    // chart about half inked, clock and steps well under way.
    stageRun(state, 3, 0.52, 84, 3);
    say(state, 'Key in hand! Ride the current, beat the tide bell to the EXIT.', 99);
  } else if (name === 'key') {
    // Lock 2: compass pulse just revealed the sluice key a few tiles ahead,
    // lock gate and EXIT still to earn. Chart half inked.
    startLevel(state, 1);
    state.screen = 'playing'; state.steps = 0;
    const toKey = pathTo(state, state.lock.key, false);
    walkAlong(state, toKey.slice(0, Math.max(1, toKey.length - 3)));
    exploreSideBranches(state, 2);
    walkAlong(state, pathTo(state,
      toKey[Math.max(0, toKey.length - 4)], false));
    state.seconds = 41; state.tideTime = 2.2;
    state.compassLeft = 2; state.compassPulse = 3;
    state.compassTarget = state.lock.key;
    revealAround(state, state.lock.key.x, state.lock.key.y, 2);
    state.lock.fragments.forEach((f, i) => {
      if (state.explored.has(keyOf(f.x, f.y)) && state.fragmentsFound.size < 2)
        state.fragmentsFound.add(i);
    });
    state.frozenShot = true; state.messageT = 99;
    say(state, 'Compass pulse: the needle points at the sluice key.', 99);
  } else if (name === 'storm') {
    // Lock 7 deep in: dense maze, whirlpool, mallet, three crabs.
    stageRun(state, 6, 0.66, 128, 1);
    state.hearts = 2;
    say(state, 'Storm Lock: chart 2/3 inked, crabs hunting, EXIT beacon ahead.', 99);
  } else if (name === 'won') {
    // Lock 3 finished: medal panel over the fully-sailed maze + chart.
    stageRun(state, 2, 1.0, 78);
    state.player.x = state.lock.exit.x; state.player.y = state.lock.exit.y;
    state.player.px = state.player.x; state.player.py = state.player.y;
    state.frozenShot = false;
    winLevel(state);
    state.frozenShot = true;
  } else if (name === 'title') {
    startLevel(state, 0);
    state.screen = 'title';
    state.frozenShot = true;
  }
  return state;
}

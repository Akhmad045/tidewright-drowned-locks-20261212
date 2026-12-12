// maze-generator.js — seeded canal mazes with a guaranteed solution.
// Carves a perfect maze, braids in a few loops, then places the sluice
// key, lock gate, tide gates, currents, whirlpools, mallet, cracked coral,
// chart fragments, buoy and patrol crabs so the key is never behind its
// own gate and the gold EXIT is always reachable.

export const DIRS = [
  { x: 1, y: 0, name: 'east' }, { x: -1, y: 0, name: 'west' },
  { x: 0, y: 1, name: 'south' }, { x: 0, y: -1, name: 'north' },
];
export const keyOf = (x, y) => x + ',' + y;

export function seededRng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return function nextRandom() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function carvePerfectMaze(cols, rows, rng) {
  const walls = new Set();
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) walls.add(keyOf(x, y));
  const stack = [{ x: 1, y: 1 }];
  walls.delete(keyOf(1, 1));
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS
      .map(d => ({ x: cur.x + d.x * 2, y: cur.y + d.y * 2, wx: cur.x + d.x, wy: cur.y + d.y }))
      .filter(c => c.x > 0 && c.y > 0 && c.x < cols - 1 && c.y < rows - 1 && walls.has(keyOf(c.x, c.y)));
    if (!options.length) { stack.pop(); continue; }
    const next = options[Math.floor(rng() * options.length)];
    walls.delete(keyOf(next.wx, next.wy));
    walls.delete(keyOf(next.x, next.y));
    stack.push({ x: next.x, y: next.y });
  }
  return walls;
}

function braidLoops(walls, cols, rows, count, rng) {
  // Knock through a few interior walls so the maze has loops: tide gates
  // and currents then offer a real choice between waiting and detouring.
  let removed = 0, guard = 0;
  while (removed < count && guard++ < 400) {
    const x = 1 + Math.floor(rng() * (cols - 2));
    const y = 1 + Math.floor(rng() * (rows - 2));
    if (!walls.has(keyOf(x, y))) continue;
    const horiz = !walls.has(keyOf(x - 1, y)) && !walls.has(keyOf(x + 1, y));
    const vert = !walls.has(keyOf(x, y - 1)) && !walls.has(keyOf(x, y + 1));
    if (horiz !== vert) { walls.delete(keyOf(x, y)); removed++; }
  }
}

export function isPassable(lock, x, y, opts = {}) {
  if (x < 0 || y < 0 || x >= lock.cols || y >= lock.rows) return false;
  const k = keyOf(x, y);
  if (lock.walls.has(k) && !(opts.broken && opts.broken.has(k))) return false;
  if (lock.door && lock.door.x === x && lock.door.y === y && !opts.hasKey) return false;
  if (opts.tideOpen === false && lock.tideGates.some(t => t.x === x && t.y === y)) return false;
  return true;
}

export function findPath(lock, from, to, opts = {}) {
  const prev = new Map([[keyOf(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) {
      const path = [];
      let node = cur;
      while (node) { path.unshift(node); node = prev.get(keyOf(node.x, node.y)); }
      return path;
    }
    for (const d of DIRS) {
      const nx = cur.x + d.x, ny = cur.y + d.y, k = keyOf(nx, ny);
      if (prev.has(k) || !isPassable(lock, nx, ny, opts)) continue;
      prev.set(k, cur); queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

function distancesFrom(lock, from, opts = {}) {
  const dist = new Map([[keyOf(from.x, from.y), 0]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    const d0 = dist.get(keyOf(cur.x, cur.y));
    for (const d of DIRS) {
      const nx = cur.x + d.x, ny = cur.y + d.y, k = keyOf(nx, ny);
      if (dist.has(k) || !isPassable(lock, nx, ny, opts)) continue;
      dist.set(k, d0 + 1); queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

function floorTiles(lock) {
  const out = [];
  for (let y = 0; y < lock.rows; y++) for (let x = 0; x < lock.cols; x++)
    if (!lock.walls.has(keyOf(x, y))) out.push({ x, y });
  return out;
}

function degree(lock, t) {
  return DIRS.filter(d => !lock.walls.has(keyOf(t.x + d.x, t.y + d.y))).length;
}

export function generateLock(level, seed) {
  const rng = seededRng(seed);
  const walls = carvePerfectMaze(level.cols, level.rows, rng);
  braidLoops(walls, level.cols, level.rows, level.braid, rng);
  const lock = {
    cols: level.cols, rows: level.rows, walls,
    start: { x: 1, y: level.rows - 2 }, exit: null, key: null, door: null,
    tideGates: [], currents: [], whirlpools: [], mallet: null,
    crackedWalls: [], fragments: [], sentries: [], buoy: null,
  };
  lock.floorCount = floorTiles(lock).length;
  const dist = distancesFrom(lock, lock.start, { hasKey: true });
  // EXIT: the farthest causeway tile from the start, biased to the far corner.
  let best = -1;
  for (const t of floorTiles(lock)) {
    const score = (dist.get(keyOf(t.x, t.y)) ?? 0) + (t.x + (level.rows - t.y)) * 0.35;
    if (score > best && !(t.x === lock.start.x && t.y === lock.start.y)) { best = score; lock.exit = t; }
  }
  const solution = findPath(lock, lock.start, lock.exit, { hasKey: true });
  const onSolution = new Set(solution.map(c => keyOf(c.x, c.y)));
  const taken = new Set([keyOf(lock.start.x, lock.start.y), keyOf(lock.exit.x, lock.exit.y)]);
  const claim = t => { taken.add(keyOf(t.x, t.y)); return t; };

  if (level.key) {
    // Lock gate sits on the solution at a tile that truly disconnects the
    // EXIT (braided loops must not bypass it); the key hides in a far
    // branch reachable WITHOUT passing the gate. Both checked by BFS.
    const ideal = Math.floor(solution.length * 0.62);
    const doorCandidates = solution
      .map((c, i) => ({ c, i }))
      .filter(({ i }) => i > solution.length * 0.12 && i < solution.length * 0.94)
      .sort((a, b) => Math.abs(a.i - ideal) - Math.abs(b.i - ideal));
    let reach = null;
    for (const { c } of doorCandidates) {
      lock.door = { x: c.x, y: c.y };
      const r = distancesFrom(lock, lock.start, { hasKey: false });
      if (!r.has(keyOf(lock.exit.x, lock.exit.y)) && r.size > lock.floorCount * 0.25) {
        reach = r; break;
      }
    }
    if (!reach) { // fall back to the ideal tile; still solvable, just softer
      lock.door = { ...solution[ideal] };
      reach = distancesFrom(lock, lock.start, { hasKey: false });
    }
    claim(lock.door);
    const candidates = floorTiles(lock)
      .filter(t => reach.has(keyOf(t.x, t.y)) && !taken.has(keyOf(t.x, t.y)))
      .sort((a, b) => {
        const deadA = degree(lock, a) === 1 ? 14 : 0, deadB = degree(lock, b) === 1 ? 14 : 0;
        return (reach.get(keyOf(b.x, b.y)) + deadB) - (reach.get(keyOf(a.x, a.y)) + deadA);
      });
    lock.key = claim(candidates[0]);
  }

  // Buoy checkpoint about halfway along the solution.
  lock.buoy = claim({ ...solution[Math.floor(solution.length * 0.45)] });

  // Tide gates: on the solution (waiting matters) but never on key/door.
  const tideSpots = solution.filter((c, i) =>
    i > 4 && i < solution.length - 4 && !taken.has(keyOf(c.x, c.y)));
  for (let i = 0; i < level.tideGates && tideSpots.length; i++) {
    const at = tideSpots.splice(Math.floor(tideSpots.length * (0.25 + 0.5 * (i / Math.max(1, level.tideGates)))), 1)[0];
    lock.tideGates.push(claim({ x: at.x, y: at.y, phase: i % 2 }));
  }

  // Currents: corridor tiles that shove you along the corridor.
  const corridor = floorTiles(lock).filter(t =>
    !taken.has(keyOf(t.x, t.y)) && degree(lock, t) === 2);
  for (let i = 0; i < level.currents && corridor.length; i++) {
    const t = corridor.splice(Math.floor(rng() * corridor.length), 1)[0];
    const open = DIRS.filter(d => !walls.has(keyOf(t.x + d.x, t.y + d.y)));
    const dir = open[Math.floor(rng() * open.length)];
    lock.currents.push(claim({ x: t.x, y: t.y, dx: dir.x, dy: dir.y }));
  }

  // Whirlpool pairs: one near the start half, its twin far away.
  for (let i = 0; i < level.whirlpools; i++) {
    const far = floorTiles(lock).filter(t => !taken.has(keyOf(t.x, t.y)) &&
      (dist.get(keyOf(t.x, t.y)) ?? 0) > solution.length * 0.55);
    const near = floorTiles(lock).filter(t => !taken.has(keyOf(t.x, t.y)) &&
      (dist.get(keyOf(t.x, t.y)) ?? 0) > 6 && (dist.get(keyOf(t.x, t.y)) ?? 0) < solution.length * 0.4);
    if (far.length && near.length) {
      const a = claim(near[Math.floor(rng() * near.length)]);
      const b = claim(far[Math.floor(rng() * far.length)]);
      lock.whirlpools.push({ a, b });
    }
  }

  if (level.mallet) {
    const spots = floorTiles(lock).filter(t => !taken.has(keyOf(t.x, t.y)) &&
      (dist.get(keyOf(t.x, t.y)) ?? 0) > 5 && (dist.get(keyOf(t.x, t.y)) ?? 0) < solution.length * 0.5);
    if (spots.length) lock.mallet = claim(spots[Math.floor(rng() * spots.length)]);
    // Cracked coral: interior walls with floor on both sides = a shortcut
    // the player can open with the mallet instead of the long way round.
    const crackable = [];
    for (let y = 1; y < level.rows - 1; y++) for (let x = 1; x < level.cols - 1; x++) {
      if (!walls.has(keyOf(x, y))) continue;
      const horiz = !walls.has(keyOf(x - 1, y)) && !walls.has(keyOf(x + 1, y));
      const vert = !walls.has(keyOf(x, y - 1)) && !walls.has(keyOf(x, y + 1));
      if (horiz || vert) crackable.push({ x, y });
    }
    for (let i = 0; i < 3 && crackable.length; i++)
      lock.crackedWalls.push(crackable.splice(Math.floor(rng() * crackable.length), 1)[0]);
  }

  // Chart fragments reward the dead ends a wrong turn leads to.
  const deadEnds = floorTiles(lock)
    .filter(t => !taken.has(keyOf(t.x, t.y)) && degree(lock, t) === 1)
    .sort((a, b) => (dist.get(keyOf(b.x, b.y)) ?? 0) - (dist.get(keyOf(a.x, a.y)) ?? 0));
  const fragmentSpots = deadEnds.length >= level.fragments ? deadEnds
    : [...deadEnds, ...floorTiles(lock).filter(t => !taken.has(keyOf(t.x, t.y)) && !onSolution.has(keyOf(t.x, t.y)))];
  for (let i = 0; i < level.fragments && fragmentSpots.length; i++) {
    const t = fragmentSpots.splice(Math.floor(i * fragmentSpots.length / level.fragments) % fragmentSpots.length, 1)[0];
    lock.fragments.push(claim({ x: t.x, y: t.y }));
  }

  // Patrol crabs: spawn far from start, patrol toward another far tile.
  const farTiles = floorTiles(lock).filter(t => !taken.has(keyOf(t.x, t.y)) &&
    (dist.get(keyOf(t.x, t.y)) ?? 0) > solution.length * 0.35);
  for (let i = 0; i < level.sentries && farTiles.length > 2; i++) {
    const spawn = farTiles.splice(Math.floor(rng() * farTiles.length), 1)[0];
    const target = farTiles[Math.floor(rng() * farTiles.length)];
    lock.sentries.push({ x: spawn.x, y: spawn.y, home: { ...spawn }, target: { ...target } });
    taken.add(keyOf(spawn.x, spawn.y));
  }

  lock.solutionLength = solution.length;
  lock.floorCount = floorTiles(lock).length;
  return lock;
}

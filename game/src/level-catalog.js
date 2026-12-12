// level-catalog.js — the eight drowned locks of TIDEWRIGHT, in order.
// Each lock is bigger than the last and adds one new way the water fights
// back: a sluice key, tide gates on a cycle, one-way currents, whirlpools,
// a mallet for coral walls, and ever more patrol crabs.

export const LEVELS = [
  { name: 'Lock 1 · Dawn Canal', cols: 21, rows: 15, seed: 1201, key: false,
    tideGates: 0, currents: 0, whirlpools: 0, mallet: false, sentries: 0,
    fragments: 3, braid: 2, parSeconds: 45, parSteps: 70,
    lesson: 'Sail the causeways. Chart fills as you explore. Reach the gold EXIT gate.',
    palette: { water: '#0b3d4a', deep: '#072a35', sand: '#f2dfae', sandEdge: '#e3c98d',
      coral: '#e4572e', coralDark: '#b83a1c', accent: '#ffd166' } },
  { name: 'Lock 2 · Sluice Market', cols: 25, rows: 17, seed: 2202, key: true,
    tideGates: 0, currents: 0, whirlpools: 0, mallet: false, sentries: 1,
    fragments: 4, braid: 3, parSeconds: 70, parSteps: 135,
    lesson: 'The lock gate needs the brass sluice key. A patrol crab guards the stalls.',
    palette: { water: '#0a3a52', deep: '#062635', sand: '#f6e3b4', sandEdge: '#e8cf96',
      coral: '#ef476f', coralDark: '#c22a52', accent: '#ffd166' } },
  { name: 'Lock 3 · Tide Bell Basin', cols: 27, rows: 19, seed: 3203, key: true,
    tideGates: 2, currents: 0, whirlpools: 0, mallet: false, sentries: 1,
    fragments: 4, braid: 4, parSeconds: 110, parSteps: 250,
    lesson: 'Tide gates open and close with the bell. Wait, or find the long way round.',
    palette: { water: '#083b3f', deep: '#052729', sand: '#eef0c0', sandEdge: '#d8da9a',
      coral: '#f4842c', coralDark: '#c45f14', accent: '#ffe066' } },
  { name: 'Lock 4 · Current Rows', cols: 31, rows: 21, seed: 4204, key: true,
    tideGates: 2, currents: 5, whirlpools: 0, mallet: false, sentries: 2,
    fragments: 5, braid: 5, parSeconds: 130, parSteps: 275,
    lesson: 'Arrow currents shove you one way. Ride them for shortcuts, fight them at your cost.',
    palette: { water: '#0d2f57', deep: '#081f3a', sand: '#f2dfae', sandEdge: '#dfc084',
      coral: '#e4572e', coralDark: '#ad3718', accent: '#7bf1d3' } },
  { name: 'Lock 5 · Whirlpool Yard', cols: 33, rows: 21, seed: 5205, key: true,
    tideGates: 3, currents: 5, whirlpools: 1, mallet: false, sentries: 2,
    fragments: 5, braid: 6, parSeconds: 130, parSteps: 230,
    lesson: 'Twin whirlpools swap your place. One is a shortcut. The other is a trap with good PR.',
    palette: { water: '#123a4d', deep: '#0a2735', sand: '#f7e8bd', sandEdge: '#e6cd92',
      coral: '#d64570', coralDark: '#a92c50', accent: '#ffd166' } },
  { name: 'Lock 6 · Coral Breakwater', cols: 35, rows: 23, seed: 6206, key: true,
    tideGates: 3, currents: 6, whirlpools: 1, mallet: true, sentries: 3,
    fragments: 6, braid: 7, parSeconds: 155, parSteps: 295,
    lesson: 'Take the mallet. Cracked coral walls break — make your own door where the chart says none.',
    palette: { water: '#0b3d4a', deep: '#062a33', sand: '#f2dfae', sandEdge: '#e0c48a',
      coral: '#ff6b35', coralDark: '#cc4a1d', accent: '#ffe066' } },
  { name: 'Lock 7 · Storm Lock', cols: 39, rows: 25, seed: 7207, key: true,
    tideGates: 4, currents: 8, whirlpools: 1, mallet: true, sentries: 3,
    fragments: 6, braid: 8, parSeconds: 150, parSteps: 215,
    lesson: 'Everything at once, and the crabs have learned your name.',
    palette: { water: '#10243e', deep: '#0a1829', sand: '#e9e2c8', sandEdge: '#cabd93',
      coral: '#ef476f', coralDark: '#b82a50', accent: '#7bf1d3' } },
  { name: 'Lock 8 · The Drowned Crown', cols: 43, rows: 27, seed: 8208, key: true,
    tideGates: 5, currents: 10, whirlpools: 2, mallet: true, sentries: 4,
    fragments: 8, braid: 10, parSeconds: 200, parSteps: 310,
    lesson: 'The last lock. Chart it all, keep your hearts, and take the Crown gate.',
    palette: { water: '#1b2a4a', deep: '#101c33', sand: '#f6e3b4', sandEdge: '#e2c88f',
      coral: '#e4572e', coralDark: '#b83a1c', accent: '#ffd700' } },
];

export function medalForRun(level, seconds, steps, fragmentsFound) {
  const timeOk = seconds <= level.parSeconds;
  const stepOk = steps <= level.parSteps;
  if (timeOk && stepOk && fragmentsFound >= Math.ceil(level.fragments / 2)) return 'GOLD';
  if (timeOk || stepOk) return 'SILVER';
  return 'BRONZE';
}

export function scoreForRun(level, seconds, steps, fragmentsFound, heartsLeft) {
  const base = 1000;
  const fragmentBonus = fragmentsFound * 150;
  const heartBonus = heartsLeft * 200;
  const timeBonus = Math.max(0, Math.round((level.parSeconds * 1.6 - seconds) * 4));
  const stepPenalty = Math.max(0, steps - level.parSteps) * 2;
  return Math.max(100, base + fragmentBonus + heartBonus + timeBonus - stepPenalty);
}

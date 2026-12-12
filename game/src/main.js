// main.js — boot, fixed-step loop, mouse and button wiring for TIDEWRIGHT.
// The whole game is plain static files: open game/index.html in desktop
// Chrome and it plays offline, keyboard and mouse, no network at all.

import { LEVELS } from './level-catalog.js';
import { createGame, startLevel, updateRules, useCompass, toggleChalk } from './game-state.js';
import { attachKeyboard, sailToTile, updatePlayer } from './player-controller.js';
import { updateSentries } from './sentry-ai.js';
import { drawScene, tileAtPixel, VIEW } from './renderer.js';
import { drawSidebar, drawPanel, sidebarButtons, panelClick } from './hud-and-panels.js';
import { stageScreenshotScene } from './screenshot-scenes.js';
import { isMuted, setMuted, sfx } from './audio-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const state = createGame();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageScreenshotScene(state, shot);
else if (params.get('lock')) {
  const n = Math.max(0, Math.min(LEVELS.length - 1, Number(params.get('lock')) - 1 || 0));
  startLevel(state, n);
}

const actions = {
  start() { startLevel(state, state.levelIndex); sfx.click(); },
  primary() {
    if (state.screen === 'title') actions.start();
    else if (state.screen === 'won') actions.next();
    else if (state.screen === 'lost') actions.restart();
    else if (state.screen === 'help' || state.screen === 'levels') state.screen = 'playing';
  },
  pause() {
    if (state.screen === 'playing') state.screen = 'paused';
    else if (state.screen === 'paused') state.screen = 'playing';
    else if (state.screen === 'help' || state.screen === 'levels') state.screen = 'playing';
  },
  restart() { startLevel(state, state.levelIndex); sfx.click(); },
  help() { state.screen = state.screen === 'help' ? 'playing' : 'help'; },
  levels() { state.screen = state.screen === 'levels' ? 'playing' : 'levels'; },
  next() {
    const next = Math.min(LEVELS.length - 1, state.levelIndex + 1);
    startLevel(state, next); sfx.click();
  },
  mute() { setMuted(!isMuted()); if (!isMuted()) sfx.click(); },
};
attachKeyboard(state, actions);

function toLogical(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * VIEW.width / rect.width,
    y: (event.clientY - rect.top) * VIEW.height / rect.height,
  };
}

canvas.addEventListener('pointerdown', event => {
  const { x, y } = toLogical(event);
  const panelAction = panelClick(state, x, y);
  if (panelAction === 'start') return actions.start();
  if (panelAction === 'next') return actions.next();
  if (panelAction === 'restart') return actions.restart();
  if (panelAction && panelAction.startsWith('level:'))
    return startLevel(state, Number(panelAction.split(':')[1]));
  for (const b of sidebarButtons(state)) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      sfx.click();
      if (b.id === 'compass') useCompass(state);
      else if (b.id === 'chalk') toggleChalk(state);
      else actions[b.id]();
      return;
    }
  }
  if (state.screen === 'playing') {
    const tile = tileAtPixel(state.lock, x, y);
    sailToTile(state, tile.x, tile.y);
  }
});

function resize() {
  const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = Math.floor(VIEW.width * scale) + 'px';
  canvas.style.height = Math.floor(VIEW.height * scale) + 'px';
}
addEventListener('resize', resize);
resize();

let last = performance.now();
let statusT = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.screen === 'playing') {
    updatePlayer(state, dt);
    updateSentries(state, dt);
  }
  updateRules(state, dt);
  drawScene(ctx, state);
  drawSidebar(ctx, state);
  drawPanel(ctx, state);
  statusT -= dt;
  if (statusT <= 0) {
    statusT = 1;
    status.textContent = `${state.level.name}. Time ${Math.floor(state.seconds)} seconds, ` +
      `${state.steps} steps, ${state.hearts} hearts. ${state.message}`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

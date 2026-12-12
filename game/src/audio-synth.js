// audio-synth.js — every sound is synthesized with WebAudio, no files.
// Watery plinks for steps, a brass clunk for gates, a splash for crabs,
// and a little harbour-bell arpeggio when a lock is charted.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseSplash(dur = 0.35, gain = 0.16) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 900;
  const amp = ac.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start();
}

export const sfx = {
  step() { tone(340 + Math.random() * 60, 0.07, 'sine', 0.035, 0, 240); },
  bump() { tone(120, 0.1, 'triangle', 0.1, 0, 80); },
  key() { tone(880, 0.14, 'triangle', 0.14); tone(1318, 0.22, 'triangle', 0.14, 0.09); },
  gate() { tone(196, 0.3, 'square', 0.06, 0, 98); tone(587, 0.18, 'triangle', 0.1, 0.12); },
  tideBell() { tone(1046, 0.5, 'sine', 0.08); tone(1568, 0.4, 'sine', 0.05, 0.02); },
  fragment() { tone(1174, 0.16, 'sine', 0.12); tone(1760, 0.24, 'sine', 0.1, 0.08); },
  mallet() { tone(90, 0.22, 'square', 0.16, 0, 55); noiseSplash(0.18, 0.1); },
  crack() { noiseSplash(0.3, 0.22); tone(70, 0.3, 'triangle', 0.18, 0, 45); },
  whirlpool() { tone(300, 0.55, 'sine', 0.13, 0, 900); noiseSplash(0.5, 0.12); },
  current() { noiseSplash(0.25, 0.09); tone(420, 0.2, 'sine', 0.06, 0, 640); },
  crabCatch() { noiseSplash(0.6, 0.24); tone(660, 0.4, 'sawtooth', 0.07, 0, 180); },
  buoy() { tone(784, 0.2, 'sine', 0.11); tone(1046, 0.3, 'sine', 0.11, 0.1); },
  compass() { tone(1568, 0.35, 'sine', 0.09); tone(2093, 0.4, 'sine', 0.07, 0.12); },
  chalk() { noiseSplash(0.08, 0.05); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.42, 'triangle', 0.14, i * 0.13)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, i * 0.16)); },
  click() { tone(700, 0.06, 'triangle', 0.07); },
};

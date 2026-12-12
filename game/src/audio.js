// Procedural WebAudio for TIDELOCK: splashing steps, pearl chimes, the deep
// rumble of a tide-gate trading places, crab clicks and a win arpeggio.
// No audio files, no network; everything is oscillators and filtered noise.

let ctx = null;
let muted = false;
let ambient = null;

export function setMuted(m) {
  muted = m;
  if (ambient) ambient.gain.gain.value = m ? 0 : 0.05;
}
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  // Ambient surf: looping filtered noise breathing with a slow LFO.
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = muted ? 0 : 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 180;
  lfo.connect(lfoGain); lfoGain.connect(filter.frequency);
  src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  src.start(); lfo.start();
  ambient = { gain };
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, freq, vol, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = freq;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  unlock() { ensure(); },
  step() { noiseBurst(0.09, 900 + Math.random() * 500, 0.05); },
  bump() { tone(120, 0.09, 'triangle', 0.10, 70); },
  pearl(n) { tone(880 + n * 160, 0.35, 'sine', 0.18); tone(1320 + n * 160, 0.45, 'sine', 0.10, null, 0.07); },
  key() { [660, 880, 1100].forEach((f, i) => tone(f, 0.22, 'triangle', 0.15, null, i * 0.08)); },
  gateFlip() { tone(58, 0.9, 'sine', 0.30, 38); noiseBurst(0.8, 300, 0.14); },
  gateCross() { noiseBurst(0.25, 1400, 0.10); tone(520, 0.2, 'sine', 0.10, 780); },
  current() { noiseBurst(0.3, 700, 0.12); },
  whirl() { tone(300, 0.55, 'sine', 0.16, 1200); },
  crab() { tone(1800, 0.05, 'square', 0.05); tone(1500, 0.05, 'square', 0.05, null, 0.07); },
  hurt() { tone(320, 0.3, 'sawtooth', 0.14, 110); },
  locked() { tone(196, 0.18, 'triangle', 0.14); tone(185, 0.24, 'triangle', 0.14, null, 0.14); },
  click() { tone(740, 0.07, 'triangle', 0.10); },
  win() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5, 'triangle', 0.16, null, i * 0.11)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, 'triangle', 0.15, null, i * 0.16)); },
};

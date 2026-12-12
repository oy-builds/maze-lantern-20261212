// All sound is synthesized with WebAudio: soft plucks for pickups, a low
// wooden knock for walls, a shimmering arpeggio for the door, and a slow
// two-note lantern hum underneath. No audio files, no network.

let ctx = null;
let master = null;
let muted = false;
let humTimer = 0;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.07, 'triangle', 0.035); },
  bump() { tone(92, 0.12, 'sine', 0.16, 58); },
  shard(n) { const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]; tone(scale[n % scale.length], 0.28, 'sine', 0.16); tone(scale[n % scale.length] * 2, 0.18, 'sine', 0.05); },
  flask() { tone(392, 0.2, 'sine', 0.14, 587.33); tone(783.99, 0.3, 'sine', 0.1, null, 0.09); },
  flare() { tone(1174.66, 0.5, 'sawtooth', 0.05, 2349.32); tone(1567.98, 0.45, 'sine', 0.1, null, 0.05); },
  key() { [659.25, 880, 1318.51].forEach((f, i) => tone(f, 0.34, 'triangle', 0.16, null, i * 0.09)); },
  locked() { tone(146.83, 0.22, 'square', 0.07); tone(138.59, 0.3, 'square', 0.07, null, 0.13); },
  wisp() { tone(880, 0.4, 'sine', 0.14, 220); },
  chalk() { tone(1400, 0.06, 'triangle', 0.05, 900); },
  click() { tone(740, 0.08, 'triangle', 0.1); },
};

export function fanfare() {
  [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
    tone(f, 0.55, 'triangle', 0.17, null, i * 0.11);
    tone(f / 2, 0.55, 'sine', 0.08, null, i * 0.11);
  });
}

export function gameOverSound() {
  [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, 0.6, 'triangle', 0.15, null, i * 0.2));
}

// A quiet breathing hum while the lantern burns; pitch sags as oil runs low,
// so a dying lantern can be heard before it is seen.
export function lanternHum(dt, oilFraction, playing) {
  if (!ctx || muted || !playing) return;
  humTimer -= dt;
  if (humTimer > 0) return;
  humTimer = 2.4;
  const base = 196 + oilFraction * 98;
  tone(base, 2.2, 'sine', 0.028);
  tone(base * 1.5, 2.2, 'sine', 0.014);
  if (oilFraction < 0.22) tone(1174.66, 0.16, 'sine', 0.06, null, 0.4);
}

// Every sound is synthesized with WebAudio — no audio files, no network. The context is
// created on the first user gesture, so the game stays silent until the player plays.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx || muted) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  } catch {
    // Audio is decoration: never let it break the game.
  }
}

function noise(dur, gain, lowpass) {
  if (!ctx || muted) return;
  try {
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    source.start();
  } catch {
    // Decoration only.
  }
}

export const sfx = {
  chop() { noise(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.18, 70); },
  pickup() { tone(660, 0.09, 'sine', 0.16, 990); },
  craft() { tone(420, 0.12, 'triangle', 0.18, 640); tone(840, 0.14, 'sine', 0.12, 840); },
  hit() { noise(0.12, 0.3, 1400); tone(220, 0.1, 'square', 0.12, 110); },
  hurt() { tone(180, 0.22, 'sawtooth', 0.16, 90); },
  eat() { tone(520, 0.08, 'sine', 0.14, 700); },
  wolfDie() { tone(320, 0.4, 'sawtooth', 0.14, 60); },
  howl() { tone(420, 0.9, 'sine', 0.1, 780); tone(630, 0.9, 'sine', 0.06, 940); },
  fire() { noise(0.3, 0.08, 500); },
  place() { tone(240, 0.15, 'triangle', 0.2, 160); noise(0.1, 0.2, 700); },
  dawn() { tone(523, 0.3, 'sine', 0.1, 784); tone(784, 0.4, 'sine', 0.08, 1046); },
};

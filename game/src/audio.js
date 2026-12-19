// SKYWARD sound: everything is synthesised with WebAudio — a radial-engine putter
// whose pitch follows the throttle, wind that rises with airspeed, and little
// chimes for gates. No audio files, nothing fetched.

let ctx = null;
let engine = null;
let wind = null;
let master = null;
export let muted = false;

export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);

  // Engine: two detuned saws through a lowpass, amplitude-chopped by a putter LFO.
  const engGain = ctx.createGain(); engGain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 520; filter.Q.value = 2;
  const oscA = ctx.createOscillator(); oscA.type = 'sawtooth';
  const oscB = ctx.createOscillator(); oscB.type = 'square';
  const putter = ctx.createOscillator(); putter.type = 'sine';
  const putterGain = ctx.createGain(); putterGain.gain.value = 0.35;
  putter.connect(putterGain); putterGain.connect(engGain.gain);
  oscA.connect(filter); oscB.connect(filter);
  filter.connect(engGain); engGain.connect(master);
  oscA.start(); oscB.start(); putter.start();
  engine = { oscA, oscB, putter, gain: engGain, filter };

  // Wind: filtered noise, gain follows airspeed.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer; noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass'; band.frequency.value = 900; band.Q.value = 0.6;
  const windGain = ctx.createGain(); windGain.gain.value = 0;
  noise.connect(band); band.connect(windGain); windGain.connect(master);
  noise.start();
  wind = { gain: windGain, band };
}

export function updateAudio(throttle, speed, flying) {
  if (!ctx || !engine) return;
  const t = ctx.currentTime;
  const rpm = 42 + throttle * 68 + speed * 0.12;
  engine.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
  engine.oscB.frequency.setTargetAtTime(rpm * 0.5 + 1.5, t, 0.08);
  engine.putter.frequency.setTargetAtTime(rpm * 0.5, t, 0.08);
  engine.filter.frequency.setTargetAtTime(380 + throttle * 900, t, 0.1);
  engine.gain.gain.setTargetAtTime(flying ? 0.05 + throttle * 0.075 : 0, t, 0.15);
  wind.gain.gain.setTargetAtTime(flying ? Math.min(0.14, speed * 0.0016) : 0, t, 0.2);
  wind.band.frequency.setTargetAtTime(600 + speed * 9, t, 0.2);
}

function tone(freq, at, dur, type = 'sine', vol = 0.16) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  const t0 = ctx.currentTime + at;
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

export function chimeGate(index) {
  // A rising pentatonic ladder, one rung per gate.
  const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5,
    1568, 1760, 2093, 2349.3];
  const f = scale[Math.min(index, scale.length - 1)];
  tone(f, 0, 0.5, 'sine', 0.18);
  tone(f * 2, 0.02, 0.35, 'sine', 0.06);
  tone(f * 1.5, 0.09, 0.4, 'triangle', 0.08);
}

export function fanfare() {
  [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
    tone(f, i * 0.14, 0.55, 'triangle', 0.16));
}

export function thud() {
  if (!ctx) return;
  tone(58, 0, 0.7, 'sine', 0.4);
  tone(41, 0.02, 0.9, 'triangle', 0.3);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.8;
  return muted;
}

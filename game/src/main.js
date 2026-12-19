// SKYWARD — Dawn Patrol. Fly twelve gates up an island valley at first light and
// land on runway 36 as the sky turns to dusk. Keyboard and mouse, no network,
// no assets: terrain, aircraft, instruments and sound are all generated in code.

import { RINGS, RUNWAY, terrainHeight, valleyCentre } from './world.js';
import { drawWorld } from './render.js';
import { drawPlane, drawCockpit, drawHud, drawMenu, drawEnd, drawPaused } from './cockpit.js';
import { initAudio, updateAudio, chimeGate, fanfare, thud, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let W = 1280, H = 720;

function resize() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  W = Math.max(640, Math.floor(1280 * Math.min(scale, 1.6)));
  H = Math.floor(W * 9 / 16);
  canvas.width = W;
  canvas.height = H;
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;
}
window.addEventListener('resize', resize);
resize();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  mode: 'menu', // menu | flying | paused | landed | crashed
  x: valleyCentre(0), y: 92, z: -160,
  heading: 0, pitch: 0.04, roll: 0,
  speed: 58, vy: 0, throttle: 0.62, boost: 1,
  camera: 'chase', time: 0, elapsed: 0, phase: 0.06,
  ringIndex: 0, score: 0, particles: [],
  message: '', messageUntil: 0, warning: '',
  pointer: null, startButton: null, best: null,
  endLine: '', landingGrade: '', grade: '',
  prevGateSide: 0, shake: 0,
};
try {
  const saved = localStorage.getItem('skyward-best');
  if (saved) state.best = JSON.parse(saved);
} catch { /* private mode: no best score, no problem */ }

function resetFlight() {
  for (const ring of RINGS) ring.passed = false;
  Object.assign(state, {
    x: valleyCentre(-160), y: 88, z: -160,
    heading: 0.02, pitch: 0.05, roll: 0,
    speed: 56, vy: 0, throttle: 0.66, boost: 1,
    elapsed: 0, phase: 0.06, ringIndex: 0, score: 0,
    particles: [], message: 'Gate 1 ahead — centre it!', messageUntil: state.time + 3.2,
    warning: '', prevGateSide: 0, shake: 0,
  });
}

function say(text, seconds = 2.4) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

function burst(x, y, z, colour, count = 46, spread = 15) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * 6.2832;
    const r = Math.random() * spread;
    state.particles.push({
      x, y, z,
      vx: Math.cos(a) * r, vy: Math.random() * 11 - 2, vz: Math.sin(a) * r,
      life: 0, maxLife: 1.1 + Math.random() * 0.9,
      size: 0.55 + Math.random() * 0.8, alpha: 0.95, colour,
    });
  }
}

const keys = new Set();
let mouseSteer = null;
window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  keys.add(e.key.toLowerCase());
  initAudio();
  if (e.key === 'Enter' && state.mode !== 'flying' && state.mode !== 'paused') startFlight();
  if (e.key.toLowerCase() === 'p' && (state.mode === 'flying' || state.mode === 'paused')) {
    state.mode = state.mode === 'flying' ? 'paused' : 'flying';
  }
  if (e.key.toLowerCase() === 'r' && state.mode !== 'menu') startFlight();
  if (e.key.toLowerCase() === 'c') {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    say(state.camera === 'cockpit' ? 'Cockpit view' : 'Chase view', 1.4);
  }
  if (e.key.toLowerCase() === 'm') say(toggleMute() ? 'Sound off' : 'Sound on', 1.4);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointermove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (W / rect.width);
  const py = (e.clientY - rect.top) * (H / rect.height);
  state.pointer = { x: px, y: py };
  mouseSteer = { x: (px / W - 0.5) * 2, y: (py / H - 0.5) * 2 };
});
canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (W / rect.width);
  const py = (e.clientY - rect.top) * (H / rect.height);
  if (state.mode === 'menu') {
    const b = state.startButton;
    if (b && px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h) startFlight();
  } else if (state.mode === 'landed' || state.mode === 'crashed') {
    startFlight();
  }
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.throttle = clamp(state.throttle - Math.sign(e.deltaY) * 0.06, 0, 1);
}, { passive: false });

function startFlight() {
  initAudio();
  resetFlight();
  state.mode = 'flying';
}

// Gentle autopilot for the menu backdrop and the screenshot poses: it flies the
// valley centre line, banking through the bends, so the world is alive behind
// the title and every screenshot is a real frame of the game.
function autopilot(dt, targetY) {
  const lookZ = state.z + 420;
  const wantX = valleyCentre(lookZ);
  const wantHeading = Math.atan2(wantX - state.x, 420);
  let dh = wantHeading - state.heading;
  while (dh > Math.PI) dh -= 6.2832;
  while (dh < -Math.PI) dh += 6.2832;
  state.roll += (clamp(dh * 1.6, -0.62, 0.62) - state.roll) * Math.min(1, dt * 1.8);
  state.heading += Math.sin(state.roll) * 0.42 * dt;
  const wantPitch = clamp((targetY - state.y) * 0.004, -0.16, 0.2);
  state.pitch += (wantPitch - state.pitch) * Math.min(1, dt * 1.6);
  state.speed += (62 - state.speed) * Math.min(1, dt * 0.5);
  state.throttle = 0.68;
  move(dt);
  if (state.z > 5400) { state.z = -160; state.x = valleyCentre(-160); state.heading = 0; }
}

function move(dt) {
  const fx = Math.sin(state.heading), fz = Math.cos(state.heading);
  state.vy = Math.sin(state.pitch) * state.speed;
  state.x += fx * Math.cos(state.pitch) * state.speed * dt;
  state.z += fz * Math.cos(state.pitch) * state.speed * dt;
  state.y += state.vy * dt;
}

function stepFlight(dt) {
  state.elapsed += dt;
  // Daylight slides with progress up the valley: dawn at the start, dusk at 36.
  state.phase = clamp(0.06 + (state.z / 5900) * 0.88, 0.04, 0.97);

  // --- controls
  let rollIn = 0, pitchIn = 0;
  if (keys.has('a') || keys.has('arrowleft')) rollIn -= 1;
  if (keys.has('d') || keys.has('arrowright')) rollIn += 1;
  if (keys.has('arrowup')) pitchIn += 1;
  if (keys.has('arrowdown')) pitchIn -= 1;
  if (mouseSteer && !rollIn && !pitchIn) {
    rollIn = clamp(mouseSteer.x * 1.35, -1, 1);
    pitchIn = clamp(-mouseSteer.y * 1.0, -1, 1);
    if (Math.abs(rollIn) < 0.1) rollIn = 0;
    if (Math.abs(pitchIn) < 0.12) pitchIn = 0;
  }
  if (keys.has('w')) state.throttle = clamp(state.throttle + dt * 0.55, 0, 1);
  if (keys.has('s')) state.throttle = clamp(state.throttle - dt * 0.55, 0, 1);
  const boosting = keys.has('shift') && state.boost > 0;
  if (boosting) state.boost = clamp(state.boost - dt * 0.22, 0, 1);
  else state.boost = clamp(state.boost + dt * 0.045, 0, 1);

  const authority = clamp(state.speed / 46, 0.35, 1.15);
  state.roll += (rollIn * 1.05 - state.roll) * Math.min(1, dt * 3.4);
  state.heading += Math.sin(state.roll) * 0.52 * authority * dt;
  state.pitch = clamp(state.pitch + pitchIn * 0.62 * authority * dt, -0.62, 0.58);
  if (!pitchIn) state.pitch += (0 - state.pitch) * Math.min(1, dt * 0.55);

  // --- energy: throttle pushes, drag and climbing bleed speed, diving gains it
  const thrust = state.throttle * 34 + (boosting ? 17 : 0);
  const drag = 0.0038 * state.speed * state.speed + Math.abs(state.roll) * 2.2;
  state.speed = clamp(state.speed + (thrust - drag - Math.sin(state.pitch) * 26) * dt, 12, 118);

  // Stall: too slow and the nose drops whether you like it or not.
  state.warning = '';
  if (state.speed < 30) {
    state.pitch = clamp(state.pitch - dt * 0.85, -0.62, 0.58);
    state.warning = '⚠ STALL — nose down, add throttle';
    state.shake = 0.5;
  } else if (state.y - terrainHeight(state.x, state.z) < 26 && state.vy < -7) {
    state.warning = '⚠ TERRAIN — pull up';
  }
  if (state.ringIndex >= RINGS.length && state.y > 150) {
    state.warning = 'Descend for runway 36';
  }

  move(dt);
  state.y = Math.min(state.y, 430);

  // Wingtip contrails at speed, exhaust puffs at full throttle.
  if (state.speed > 74 && Math.random() < 0.75) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const rx = Math.cos(state.heading), rz = -Math.sin(state.heading);
    state.particles.push({
      x: state.x + rx * side * 13, y: state.y + 0.6, z: state.z + rz * side * 13,
      vx: 0, vy: -0.4, vz: 0, life: 0, maxLife: 1.5,
      size: 0.85, alpha: 0.4, colour: '#ffffff',
    });
  }

  checkGate();
  checkGround();
}

function checkGate() {
  if (state.ringIndex >= RINGS.length) return;
  const ring = RINGS[state.ringIndex];
  // Signed distance to the gate plane; a sign flip means we crossed it.
  const nx = Math.sin(ring.dir), nz = Math.cos(ring.dir);
  const side = (state.x - ring.x) * nx + (state.z - ring.z) * nz;
  if (state.prevGateSide < 0 && side >= 0) {
    const radial = Math.hypot(
      (state.x - ring.x) - nx * side,
      state.y - ring.y,
      (state.z - ring.z) - nz * side,
    );
    if (radial < ring.r) {
      ring.passed = true;
      const centreBonus = Math.round(160 * (1 - radial / ring.r));
      const points = 400 + centreBonus;
      state.score += points;
      state.ringIndex += 1;
      state.prevGateSide = 0;
      burst(ring.x, ring.y, ring.z, '#ffd166', 52, 17);
      burst(ring.x, ring.y, ring.z, '#7dd3fc', 26, 11);
      chimeGate(state.ringIndex - 1);
      say(radial < ring.r * 0.32
        ? `Dead centre! +${points}`
        : `Gate ${state.ringIndex} clear · +${points}`, 2.2);
      if (state.ringIndex >= RINGS.length) {
        say('All gates! Land on runway 36', 3.4);
      }
      return;
    }
    say('Missed the gate — loop back!', 2.4);
    state.score = Math.max(0, state.score - 120);
  }
  state.prevGateSide = side;
}

function checkGround() {
  const ground = terrainHeight(state.x, state.z);
  if (state.y > ground + 2.2) return;
  // On the runway, slow, flat and lined up: that is a landing, not a crash.
  const onStrip = Math.abs(state.x - RUNWAY.x) < RUNWAY.width * 0.62
    && Math.abs(state.z - RUNWAY.z) < RUNWAY.length * 0.52;
  let dh = state.heading % 6.2832;
  if (dh > Math.PI) dh -= 6.2832;
  if (dh < -Math.PI) dh += 6.2832;
  const aligned = Math.abs(dh) < 0.16;
  if (onStrip && aligned && state.vy > -9 && Math.abs(state.roll) < 0.22 && state.speed < 78) {
    state.y = ground + 2.2;
    const sink = Math.abs(state.vy);
    state.landingGrade = sink < 2.2 ? 'Greased it ✦' : sink < 4.5 ? 'Smooth' : sink < 7 ? 'Firm' : 'Heavy arrival';
    const gates = RINGS.filter((r) => r.passed).length;
    const landingPoints = Math.round(900 - sink * 80 + (gates === RINGS.length ? 600 : 0));
    const timeBonus = Math.max(0, Math.round(1400 - state.elapsed * 7));
    state.score += Math.max(150, landingPoints) + timeBonus;
    state.mode = 'landed';
    state.endLine = gates === RINGS.length
      ? 'Twelve gates and home before dark. The valley salutes you.'
      : `${gates} of ${RINGS.length} gates, and safely down on 36.`;
    state.grade = state.score > 7600 ? '✦ SKYWARD ACE ✦'
      : state.score > 6200 ? 'Dawn Patrol Leader'
        : state.score > 4600 ? 'Valley Runner' : 'Sunday Flyer';
    fanfare();
    burst(state.x, state.y + 4, state.z, '#ffd166', 70, 13);
    saveBest();
  } else {
    state.mode = 'crashed';
    state.shake = 1;
    state.endLine = state.y < 3
      ? 'You ditched in the sea. The lighthouse keeper saw everything.'
      : onStrip && !aligned
        ? 'You reached the runway sideways. Bold. Unwise.'
        : 'The valley keeps another aeroplane. She was a good one.';
    thud();
    burst(state.x, state.y + 3, state.z, '#ff9a5c', 60, 12);
    burst(state.x, state.y + 3, state.z, '#5b6670', 40, 8);
    saveBest();
  }
  updateAudio(0, 0, false);
}

function saveBest() {
  const mm = Math.floor(state.elapsed / 60);
  const ss = Math.floor(state.elapsed % 60);
  if (!state.best || state.score > state.best.score) {
    state.best = { score: state.score, time: `${mm}:${String(ss).padStart(2, '0')}` };
    try { localStorage.setItem('skyward-best', JSON.stringify(state.best)); } catch { /* ignore */ }
  }
}

function stepParticles(dt) {
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    p.vy -= 3.2 * dt;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);
}

// Screenshot poses (?shot=1..4): real frames of the game at four moments of the
// patrol — dawn climb-out, a banked gate, dusk final approach, the cockpit.
function applyShot(n) {
  state.mode = 'flying';
  state.time = 12.4;
  if (n === 1) { // dawn, gate 1 ahead over the river and fields
    Object.assign(state, {
      x: valleyCentre(60) + 20, y: 98, z: 40, heading: 0.16, pitch: 0.05,
      roll: -0.34, speed: 64, throttle: 0.72, phase: 0.10, elapsed: 9, score: 0,
    });
  } else if (n === 2) { // morning, banked hard toward gate 6 over the town
    const g = RINGS[5];
    for (let i = 0; i < 5; i++) RINGS[i].passed = true;
    Object.assign(state, {
      x: g.x + 205, y: g.y + 22, z: g.z - 455, heading: -0.63, pitch: 0.02,
      roll: 0.56, speed: 82, throttle: 0.86, phase: 0.38, elapsed: 52, score: 2480,
      ringIndex: 5,
    });
    say('Gate 5 clear · +512', 9);
  } else if (n === 3) { // dusk final: runway lights ahead, all gates done
    for (const r of RINGS) r.passed = true;
    Object.assign(state, {
      x: RUNWAY.x - 175, y: 86, z: RUNWAY.z - 760, heading: 0.02, pitch: -0.05,
      roll: 0.32, speed: 47, throttle: 0.34, phase: 0.90, elapsed: 118, score: 6410,
      ringIndex: RINGS.length,
    });
    say('All gates! Land on runway 36', 9);
  } else { // cockpit at golden hour, gate ahead, gauges lit
    for (let i = 0; i < 8; i++) RINGS[i].passed = true;
    const g = RINGS[8];
    Object.assign(state, {
      x: g.x - 115, y: g.y + 10, z: g.z - 460, heading: 0.17, pitch: 0.03,
      roll: -0.22, speed: 71, throttle: 0.78, phase: 0.66, elapsed: 84, score: 4120,
      ringIndex: 8, camera: 'cockpit',
    });
  }
  // A few contrail puffs so the still frame still feels like flight.
  for (let i = 0; i < 22; i++) {
    const back = i * 7;
    state.particles.push({
      x: state.x - Math.sin(state.heading) * back + (i % 2 ? 12 : -12),
      y: state.y + 0.4 - i * 0.12,
      z: state.z - Math.cos(state.heading) * back,
      vx: 0, vy: 0, vz: 0, life: i * 0.055, maxLife: 1.6,
      size: 0.9, alpha: 0.42, colour: '#ffffff',
    });
  }
}
if (shot) applyShot(Number(shot) || 1);

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (shot) dt = 0; // frozen pose for the screenshot
  state.time += dt;

  if (!shot) {
    if (state.mode === 'menu') {
      autopilot(dt, 118 + Math.sin(state.time * 0.14) * 26);
      state.phase = 0.14 + 0.1 * Math.sin(state.time * 0.05);
    } else if (state.mode === 'flying') {
      stepFlight(dt);
    } else if (state.mode === 'landed') {
      state.speed = Math.max(0, state.speed - dt * 13);
      state.throttle = Math.max(0, state.throttle - dt * 0.5);
      move(dt);
      state.y = terrainHeight(state.x, state.z) + 2.2;
      state.pitch *= 0.96; state.roll *= 0.94;
    }
    stepParticles(dt);
    updateAudio(state.throttle, state.speed, state.mode === 'flying' || state.mode === 'landed');
  }

  ctx.save();
  if (state.shake > 0.02 && !shot) {
    const a = state.shake * 7;
    ctx.translate((Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
    state.shake *= Math.pow(0.02, dt);
  }
  const cam = drawWorld(ctx, W, H, state);
  if (state.camera === 'cockpit') drawCockpit(ctx, W, H, state);
  else drawPlane(ctx, W, H, state);
  if (state.mode === 'flying' || state.mode === 'paused') drawHud(ctx, W, H, state, cam);
  if (state.mode === 'menu') drawMenu(ctx, W, H, state);
  if (state.mode === 'landed' || state.mode === 'crashed') drawEnd(ctx, W, H, state);
  if (state.mode === 'paused') drawPaused(ctx, W, H);
  ctx.restore();
  window.__skywardReady = true;
  window.__skywardState = state; // handy for play-testing in the console
}
requestAnimationFrame(frame);

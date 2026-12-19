// SKYWARD aircraft and instruments: the chase-view aeroplane (a crimson-and-cream
// dawn-patrol monoplane), the lit cockpit for camera view two, and the HUD —
// compass tape, speed and altitude tapes, gate counter, minimap and objective
// marker. Everything is vector drawing; there are no image assets.

import { RINGS, RUNWAY, valleyCentre } from './world.js';
import { project } from './render.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = 6.2832;

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(8,20,34,0.58)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(148,210,235,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// ---------------------------------------------------------------- the aeroplane
// Rear three-quarter chase view, banked with the roll, nose rising with pitch.
// Wingspan ~430px at 1280 wide: big in frame, instruments on the HUD around it.
export function drawPlane(ctx, w, h, state) {
  const t = state.time;
  const cx = w / 2;
  const cy = h * 0.66 - state.pitch * h * 0.10 + Math.sin(t * 2.1) * 2.2;
  const s = Math.min(w, h) / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll * 0.92);
  ctx.scale(s, s);

  // Soft shadow blob under the aircraft when low (drawn first, unrotated feel).
  // Wings: long tapered monoplane wing with cream tips and crimson underside.
  const wing = (side) => {
    const g = ctx.createLinearGradient(0, 0, side * 235, 0);
    g.addColorStop(0, '#8f1f2e');
    g.addColorStop(0.55, '#c1273d');
    g.addColorStop(0.86, '#e8ddc4');
    g.addColorStop(1, '#f4ecd8');
    ctx.beginPath();
    ctx.moveTo(side * 18, -6);
    ctx.quadraticCurveTo(side * 150, -20, side * 238, -30);
    ctx.quadraticCurveTo(side * 248, -29, side * 246, -18);
    ctx.quadraticCurveTo(side * 150, 8, side * 20, 20);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,10,18,0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Aileron hinge line and sun roundel near the tip.
    ctx.beginPath();
    ctx.moveTo(side * 120, -14);
    ctx.quadraticCurveTo(side * 190, -20, side * 240, -24);
    ctx.strokeStyle = 'rgba(70,14,22,0.4)';
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(side * 196, -13, 17, 6.5, side * -0.06, 0, TAU);
    ctx.fillStyle = '#f6c453';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(side * 196, -13, 9, 3.6, side * -0.06, 0, TAU);
    ctx.fillStyle = '#c1273d';
    ctx.fill();
  };
  wing(-1); wing(1);

  // Tailplane.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 8, 58);
    ctx.quadraticCurveTo(side * 62, 50, side * 92, 44);
    ctx.quadraticCurveTo(side * 96, 52, side * 88, 58);
    ctx.quadraticCurveTo(side * 48, 70, side * 10, 74);
    ctx.closePath();
    ctx.fillStyle = '#a82335';
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,10,18,0.5)';
    ctx.stroke();
  }

  // Fuselage: a tapered teardrop from spinner (far, small) to tail (near).
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#7d1a29');
  body.addColorStop(0.32, '#c1273d');
  body.addColorStop(0.5, '#e0485c');
  body.addColorStop(0.68, '#c1273d');
  body.addColorStop(1, '#7d1a29');
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.quadraticCurveTo(20, -96, 27, -52);
  ctx.quadraticCurveTo(33, -6, 26, 40);
  ctx.quadraticCurveTo(20, 78, 7, 96);
  ctx.lineTo(-7, 96);
  ctx.quadraticCurveTo(-20, 78, -26, 40);
  ctx.quadraticCurveTo(-33, -6, -27, -52);
  ctx.quadraticCurveTo(-20, -96, 0, -118);
  ctx.closePath();
  ctx.fillStyle = body;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,10,18,0.6)';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // Cream cheatline down the spine.
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.quadraticCurveTo(7, -40, 5, 60);
  ctx.quadraticCurveTo(3, 84, 0, 94);
  ctx.quadraticCurveTo(-3, 84, -5, 60);
  ctx.quadraticCurveTo(-7, -40, 0, -112);
  ctx.fillStyle = 'rgba(244,236,216,0.9)';
  ctx.fill();

  // Canopy glass with a dawn highlight, pilot silhouette inside.
  const glass = ctx.createLinearGradient(-16, -78, 16, -20);
  glass.addColorStop(0, '#bfe6f5');
  glass.addColorStop(0.45, '#4d84a8');
  glass.addColorStop(1, '#1d3d57');
  ctx.beginPath();
  ctx.ellipse(0, -46, 16.5, 34, 0, 0, TAU);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,40,60,0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, -38, 8.5, 13, 0, 0, TAU); // helmet
  ctx.fillStyle = 'rgba(24,32,44,0.85)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-6, -62, 5, 15, 0.35, 0, TAU); // sun streak
  ctx.fillStyle = 'rgba(255,240,205,0.75)';
  ctx.fill();
  // Windscreen frame bars.
  ctx.strokeStyle = 'rgba(24,36,50,0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-15, -58); ctx.quadraticCurveTo(0, -64, 15, -58); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(0, -14); ctx.stroke();

  // Engine cowling ring and blurred propeller disc ahead of the nose.
  ctx.beginPath();
  ctx.ellipse(0, -112, 15, 9, 0, 0, TAU);
  ctx.fillStyle = '#5d1420';
  ctx.fill();
  const blur = ctx.createRadialGradient(0, -116, 2, 0, -116, 46);
  blur.addColorStop(0, 'rgba(40,36,40,0)');
  blur.addColorStop(0.75, 'rgba(40,36,40,0.13)');
  blur.addColorStop(0.97, 'rgba(40,36,40,0.30)');
  blur.addColorStop(1, 'rgba(40,36,40,0)');
  ctx.beginPath();
  ctx.ellipse(0, -116, 47, 15, 0, 0, TAU);
  ctx.fillStyle = blur;
  ctx.fill();
  // Two ghost blades sweeping.
  ctx.save();
  ctx.translate(0, -116);
  ctx.rotate(t * 31 % TAU);
  ctx.fillStyle = 'rgba(30,28,32,0.35)';
  ctx.beginPath(); ctx.ellipse(0, -0, 44, 3.4, 0, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(0, -116, 6, 4.4, 0, 0, TAU);
  ctx.fillStyle = '#f6c453';
  ctx.fill();

  // Fin and rudder with the dawn-sun emblem and registration.
  ctx.beginPath();
  ctx.moveTo(0, 30);
  ctx.quadraticCurveTo(3, 66, 4, 98);
  ctx.lineTo(-4, 98);
  ctx.quadraticCurveTo(-3, 64, 0, 30);
  ctx.fillStyle = '#8f1f2e';
  ctx.fill();
  ctx.save();
  ctx.translate(0, 58);
  ctx.scale(0.32, 1);
  ctx.beginPath(); ctx.arc(0, 0, 17, 0, TAU);
  ctx.fillStyle = '#f6c453'; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, TAU);
  ctx.fillStyle = '#e0485c'; ctx.fill();
  ctx.restore();

  // Exhaust stubs with a heat shimmer glow at full throttle.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * 24, -88, 5, 8, side * 0.5, 0, TAU);
    ctx.fillStyle = '#3a3236';
    ctx.fill();
    if (state.throttle > 0.75) {
      ctx.beginPath();
      ctx.ellipse(side * 27, -80, 3.4, 9, side * 0.5, 0, TAU);
      ctx.fillStyle = `rgba(255,150,70,${0.25 + 0.2 * Math.sin(t * 47)})`;
      ctx.fill();
    }
  }

  // Navigation lights: red port, green starboard, white tail strobe.
  const strobe = (t % 1.1) < 0.07;
  const lamp = (x, y, colour, r = 4.2) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4);
    g.addColorStop(0, colour);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, TAU);
    ctx.fillStyle = g; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU);
    ctx.fillStyle = '#ffffff'; ctx.fill();
  };
  lamp(-246, -22, 'rgba(255,60,50,0.9)');
  lamp(246, -22, 'rgba(60,255,140,0.9)');
  if (strobe) lamp(0, 97, 'rgba(255,255,255,0.95)', 5);

  ctx.restore();

  // Wingtip vapour trails when pulling hard.
  if (Math.abs(state.roll) > 0.55 || state.pitch > 0.32) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4 * s;
    for (const side of [-1, 1]) {
      const tipX = cx + side * 246 * s * Math.cos(state.roll * 0.92);
      const tipY = cy + side * 246 * s * Math.sin(state.roll * 0.92) - 22 * s;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.quadraticCurveTo(tipX - side * 30 * s, tipY + 46 * s, tipX - side * 12 * s, tipY + 110 * s);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// ------------------------------------------------------------------- cockpit
function gauge(ctx, x, y, r, label, value, min, max, unit, dangerFrom) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = '#101c28'; ctx.fill();
  ctx.strokeStyle = '#3d5a70'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r - 3, 0, TAU);
  ctx.strokeStyle = 'rgba(255,196,96,0.5)'; ctx.lineWidth = 1.2; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = r * (i % 5 === 0 ? 0.72 : 0.8);
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9);
    const frac = i / 10;
    ctx.strokeStyle = dangerFrom !== undefined && frac >= dangerFrom ? '#ff5a4e' : '#cfe8f2';
    ctx.lineWidth = i % 5 === 0 ? 2.2 : 1.2;
    ctx.stroke();
  }
  const frac = clamp((value - min) / (max - min), 0, 1);
  const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(a) * r * 0.18, y - Math.sin(a) * r * 0.18);
  ctx.lineTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.11, 0, TAU);
  ctx.fillStyle = '#e8eef2'; ctx.fill();
  ctx.fillStyle = '#9fd4e8';
  ctx.font = `600 ${Math.max(9, r * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, x, y + r * 0.52);
  ctx.fillStyle = '#ffffff';
  ctx.font = `700 ${Math.max(11, r * 0.34)}px system-ui, sans-serif`;
  ctx.fillText(`${Math.round(value)}${unit}`, x, y + r * 0.82);
}

export function drawCockpit(ctx, w, h, state) {
  const s = Math.min(w, h) / 720;
  // Nose and propeller ahead, below the sight line.
  ctx.save();
  ctx.translate(w / 2, h * 0.86);
  ctx.scale(s, s);
  const nose = ctx.createLinearGradient(-90, 0, 90, 0);
  nose.addColorStop(0, '#7d1a29'); nose.addColorStop(0.5, '#d63a4e'); nose.addColorStop(1, '#7d1a29');
  ctx.beginPath();
  ctx.moveTo(-96, 130);
  ctx.quadraticCurveTo(-70, -30, -26, -96);
  ctx.quadraticCurveTo(0, -112, 26, -96);
  ctx.quadraticCurveTo(70, -30, 96, 130);
  ctx.closePath();
  ctx.fillStyle = nose; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-7, 130); ctx.quadraticCurveTo(-4, -40, 0, -104);
  ctx.quadraticCurveTo(4, -40, 7, 130); ctx.closePath();
  ctx.fillStyle = 'rgba(244,236,216,0.92)'; ctx.fill();
  ctx.restore();
  // Prop blur disc.
  ctx.save();
  ctx.translate(w / 2, h * 0.86 - 104 * s);
  const blur = ctx.createRadialGradient(0, 0, 10, 0, 0, 148 * s);
  blur.addColorStop(0, 'rgba(30,28,32,0)');
  blur.addColorStop(0.8, 'rgba(30,28,32,0.05)');
  blur.addColorStop(0.97, 'rgba(30,28,32,0.17)');
  blur.addColorStop(1, 'rgba(30,28,32,0)');
  ctx.beginPath(); ctx.arc(0, 0, 148 * s, 0, TAU);
  ctx.fillStyle = blur; ctx.fill();
  ctx.rotate(state.time * 29 % TAU);
  ctx.fillStyle = 'rgba(28,26,30,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 0, 142 * s, 6 * s, 0, 0, TAU); ctx.fill();
  ctx.restore();

  // Dashboard coaming with three lit gauges and a throttle quadrant.
  const dashY = h * 0.80;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, dashY + 26 * s);
  ctx.quadraticCurveTo(w / 2, dashY - 58 * s, w, dashY + 26 * s);
  ctx.lineTo(w, h);
  ctx.closePath();
  const dash = ctx.createLinearGradient(0, dashY, 0, h);
  dash.addColorStop(0, '#24313d'); dash.addColorStop(0.25, '#16222c'); dash.addColorStop(1, '#0b141c');
  ctx.fillStyle = dash; ctx.fill();
  ctx.strokeStyle = 'rgba(255,196,96,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  const gy = h * 0.925, gr = 62 * s;
  gauge(ctx, w / 2 - 210 * s, gy, gr, 'AIRSPEED', state.speed * 1.94, 0, 200, '', 0.85);
  // Attitude ball in the middle.
  ctx.save();
  ctx.beginPath(); ctx.arc(w / 2, gy, gr, 0, TAU); ctx.clip();
  ctx.translate(w / 2, gy);
  ctx.rotate(-state.roll);
  ctx.translate(0, state.pitch * gr * 1.5);
  ctx.fillStyle = '#3d7ca8'; ctx.fillRect(-gr * 1.4, -gr * 1.6, gr * 2.8, gr * 1.6);
  ctx.fillStyle = '#7a5a3a'; ctx.fillRect(-gr * 1.4, 0, gr * 2.8, gr * 1.6);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(-gr * 1.4, -1.4, gr * 2.8, 2.8);
  ctx.restore();
  ctx.beginPath(); ctx.arc(w / 2, gy, gr, 0, TAU);
  ctx.strokeStyle = '#3d5a70'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w / 2 - gr * 0.62, gy); ctx.lineTo(w / 2 - gr * 0.2, gy);
  ctx.lineTo(w / 2 - gr * 0.2, gy + gr * 0.16);
  ctx.moveTo(w / 2 + gr * 0.62, gy); ctx.lineTo(w / 2 + gr * 0.2, gy);
  ctx.lineTo(w / 2 + gr * 0.2, gy + gr * 0.16);
  ctx.stroke();
  ctx.fillStyle = '#9fd4e8';
  ctx.font = `600 ${Math.max(9, gr * 0.24)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', w / 2, gy + gr * 0.78);
  gauge(ctx, w / 2 + 210 * s, gy, gr, 'ALTITUDE', state.y * 3.28, 0, 2000, '', undefined);
  gauge(ctx, w / 2 + 360 * s, gy, gr * 0.72, 'RPM', 900 + state.throttle * 1500, 0, 3000, '', 0.88);
  gauge(ctx, w / 2 - 360 * s, gy, gr * 0.72, 'CLIMB', state.vy * 196, -1000, 1000, '', undefined);
  // Windscreen frame.
  ctx.strokeStyle = 'rgba(16,26,36,0.9)';
  ctx.lineWidth = 16 * s;
  ctx.beginPath();
  ctx.moveTo(w * 0.045, h * 0.86);
  ctx.quadraticCurveTo(w * 0.10, h * 0.30, w * 0.30, h * 0.045);
  ctx.moveTo(w * 0.955, h * 0.86);
  ctx.quadraticCurveTo(w * 0.90, h * 0.30, w * 0.70, h * 0.045);
  ctx.stroke();
  ctx.lineWidth = 10 * s;
  ctx.beginPath();
  ctx.moveTo(w * 0.30, h * 0.045);
  ctx.quadraticCurveTo(w / 2, h * 0.005, w * 0.70, h * 0.045);
  ctx.stroke();
}

// ----------------------------------------------------------------------- HUD
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function drawHud(ctx, w, h, state, cam) {
  const s = Math.min(w, h) / 720;
  const headingDeg = ((state.heading * 180) / Math.PI % 360 + 360) % 360;

  // Compass tape across the top.
  const tapeW = 380 * s, tapeX = w / 2 - tapeW / 2, tapeY = 16 * s;
  panel(ctx, tapeX, tapeY, tapeW, 44 * s, 10 * s);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(tapeX, tapeY, tapeW, 44 * s, 10 * s); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(headingDeg / 15) * 15 + d) % 360 + 360) % 360;
    const offset = ((deg - headingDeg + 540) % 360) - 180;
    const x = w / 2 + offset * (tapeW / 130);
    const label = deg % 45 === 0 ? COMPASS[deg / 45]
      : deg % 30 === 0 ? String(deg / 10).padStart(2, '0') : '·';
    ctx.fillStyle = deg % 45 === 0 ? '#ffd166' : 'rgba(207,232,242,0.75)';
    ctx.font = `700 ${(deg % 45 === 0 ? 19 : 13) * s}px system-ui, sans-serif`;
    ctx.fillText(label, x, tapeY + 27 * s);
    ctx.fillRect(x - 1, tapeY + 34 * s, 2, 6 * s);
  }
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8 * s, tapeY + 2);
  ctx.lineTo(w / 2 + 8 * s, tapeY + 2);
  ctx.lineTo(w / 2, tapeY + 13 * s);
  ctx.closePath();
  ctx.fillStyle = '#ffb84d'; ctx.fill();
  ctx.font = `700 ${15 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${String(Math.round(headingDeg)).padStart(3, '0')}°`, w / 2, tapeY + 58 * s);

  // Mission panel, top left.
  panel(ctx, 18 * s, 16 * s, 228 * s, 104 * s, 12 * s);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 ${17 * s}px system-ui, sans-serif`;
  ctx.fillText('DAWN PATROL', 34 * s, 44 * s);
  ctx.fillStyle = '#eaf6fb';
  ctx.font = `600 ${15 * s}px system-ui, sans-serif`;
  const gatesDone = RINGS.filter((r) => r.passed).length;
  ctx.fillText(`Gates  ${gatesDone} / ${RINGS.length}`, 34 * s, 70 * s);
  const mm = Math.floor(state.elapsed / 60);
  const ss = Math.floor(state.elapsed % 60);
  ctx.fillText(`Time  ${mm}:${String(ss).padStart(2, '0')}`, 34 * s, 92 * s);
  ctx.fillText(`Score  ${state.score}`, 138 * s, 92 * s);
  // Gate pips.
  for (let i = 0; i < RINGS.length; i++) {
    ctx.beginPath();
    ctx.arc(40 * s + i * 16.5 * s, 108 * s, 5.4 * s, 0, TAU);
    ctx.fillStyle = RINGS[i].passed ? '#4ade80' : i === state.ringIndex ? '#ffd166' : 'rgba(160,200,220,0.35)';
    ctx.fill();
  }

  // Minimap, top right: valley, gates, runway, aircraft arrow.
  const mapW = 132 * s, mapH = 196 * s, mapX = w - mapW - 18 * s, mapY = 16 * s;
  panel(ctx, mapX, mapY, mapW, mapH, 12 * s);
  const toMap = (x, z) => [
    mapX + mapW / 2 + (x - valleyCentre(z)) * (mapW / 1900),
    mapY + mapH - 12 * s - ((z + 500) / 6800) * (mapH - 24 * s),
  ];
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mapX, mapY, mapW, mapH, 12 * s); ctx.clip();
  ctx.strokeStyle = 'rgba(94,180,220,0.65)';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  for (let z = -500; z <= 6300; z += 170) {
    const [mx, my] = toMap(valleyCentre(z), z);
    z === -500 ? ctx.moveTo(mx, my) : ctx.lineTo(mx, my);
  }
  ctx.stroke();
  const [rx, ry] = toMap(RUNWAY.x, RUNWAY.z);
  ctx.fillStyle = '#eaf6fb';
  ctx.fillRect(rx - 3 * s, ry - 9 * s, 6 * s, 18 * s);
  RINGS.forEach((ring, i) => {
    const [gx, gy2] = toMap(ring.x, ring.z);
    ctx.beginPath(); ctx.arc(gx, gy2, (i === state.ringIndex ? 5 : 3.4) * s, 0, TAU);
    ctx.fillStyle = ring.passed ? '#4ade80' : i === state.ringIndex ? '#ffd166' : 'rgba(94,234,212,0.8)';
    ctx.fill();
  });
  const [px, py] = toMap(state.x, state.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.heading);
  ctx.beginPath();
  ctx.moveTo(0, -8 * s); ctx.lineTo(5.5 * s, 6 * s); ctx.lineTo(0, 3 * s); ctx.lineTo(-5.5 * s, 6 * s);
  ctx.closePath();
  ctx.fillStyle = '#ff5a4e'; ctx.fill();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = 'rgba(207,232,242,0.85)';
  ctx.font = `700 ${11 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('N ↑', mapX + mapW / 2, mapY + 15 * s);

  // Speed tape (left) and altitude tape (right) in chase view.
  if (state.camera !== 'cockpit') {
    const tape = (x, value, label, unit, step, colour) => {
      const th = 252 * s, ty = h / 2 - th / 2;
      panel(ctx, x, ty, 76 * s, th, 12 * s);
      ctx.save();
      ctx.beginPath(); ctx.roundRect(x, ty, 76 * s, th, 12 * s); ctx.clip();
      ctx.textAlign = 'center';
      const base = Math.round(value / step) * step;
      for (let d = -4; d <= 4; d++) {
        const v = base + d * step;
        if (v < 0) continue;
        const y = h / 2 - (v - value) * (th / (step * 8.6));
        ctx.fillStyle = 'rgba(207,232,242,0.8)';
        ctx.font = `600 ${13 * s}px system-ui, sans-serif`;
        ctx.fillText(String(v), x + 38 * s, y + 4 * s);
        ctx.fillRect(x + 6 * s, y - 1, 10 * s, 2);
        ctx.fillRect(x + 60 * s, y - 1, 10 * s, 2);
      }
      ctx.restore();
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.roundRect(x + 4 * s, h / 2 - 17 * s, 68 * s, 34 * s, 8 * s);
      ctx.fill();
      ctx.fillStyle = '#0b1c2a';
      ctx.font = `800 ${19 * s}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(String(Math.round(value)), x + 38 * s, h / 2 + 7 * s);
      ctx.fillStyle = 'rgba(234,246,251,0.9)';
      ctx.font = `700 ${11.5 * s}px system-ui, sans-serif`;
      ctx.fillText(label, x + 38 * s, ty - 8 * s);
      ctx.fillText(unit, x + 38 * s, ty + th + 18 * s);
    };
    tape(20 * s, state.speed * 1.94, 'AIRSPEED', 'knots', 20, '#ffd166');
    tape(w - 96 * s, state.y * 3.28, 'ALTITUDE', 'feet', 200, '#7dd3fc');
  }

  // Throttle bar, bottom left; vertical speed beside it.
  const barX = 22 * s, barY = h - 40 * s, barW = 190 * s;
  panel(ctx, barX - 6 * s, barY - 30 * s, barW + 12 * s, 56 * s, 10 * s);
  ctx.fillStyle = 'rgba(234,246,251,0.9)';
  ctx.font = `700 ${11.5 * s}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('THROTTLE  W / S', barX, barY - 12 * s);
  ctx.fillStyle = 'rgba(120,170,200,0.3)';
  ctx.beginPath(); ctx.roundRect(barX, barY, barW, 13 * s, 6 * s); ctx.fill();
  const tg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  tg.addColorStop(0, '#38bdf8'); tg.addColorStop(0.7, '#ffd166'); tg.addColorStop(1, '#ff7a4d');
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.roundRect(barX, barY, Math.max(10 * s, barW * state.throttle), 13 * s, 6 * s);
  ctx.fill();
  if (state.boost > 0.02) {
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.roundRect(barX, barY + 16 * s, barW * state.boost, 5 * s, 3 * s);
    ctx.fill();
  }

  // Objective marker on the next gate (or the runway once gates are done).
  const target = state.ringIndex < RINGS.length
    ? RINGS[state.ringIndex]
    : { x: RUNWAY.x, y: RUNWAY.elev + 26, z: RUNWAY.z - RUNWAY.length / 2 };
  const tp = project(cam, target.x, target.y, target.z);
  const dist = Math.hypot(target.x - state.x, target.y - state.y, target.z - state.z);
  if (tp) {
    const mx = clamp(tp.x, 60 * s, w - 60 * s);
    const my = clamp(tp.y, 90 * s, h - 90 * s);
    const onScreen = mx === tp.x && my === tp.y;
    ctx.save();
    ctx.translate(mx, my);
    if (!onScreen) ctx.rotate(Math.atan2(tp.y - my, tp.x - mx) + Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -15 * s); ctx.lineTo(11 * s, 0); ctx.lineTo(0, 15 * s); ctx.lineTo(-11 * s, 0);
    ctx.closePath();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.6 * s; ctx.stroke();
    ctx.fillStyle = 'rgba(255,209,102,0.22)'; ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffe9b0';
    ctx.font = `700 ${13.5 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    const name = state.ringIndex < RINGS.length ? `GATE ${state.ringIndex + 1}` : 'LAND ▸ RUNWAY 36';
    ctx.fillText(`${name} · ${Math.round(dist)} m`, mx, my + 34 * s);
  }

  // Centre flight-path marker.
  ctx.strokeStyle = 'rgba(160,240,200,0.85)';
  ctx.lineWidth = 2.2 * s;
  ctx.beginPath();
  ctx.arc(w / 2, h * 0.52, 11 * s, 0, TAU);
  ctx.moveTo(w / 2 - 26 * s, h * 0.52); ctx.lineTo(w / 2 - 13 * s, h * 0.52);
  ctx.moveTo(w / 2 + 13 * s, h * 0.52); ctx.lineTo(w / 2 + 26 * s, h * 0.52);
  ctx.moveTo(w / 2, h * 0.52 - 24 * s); ctx.lineTo(w / 2, h * 0.52 - 13 * s);
  ctx.stroke();

  // Warnings.
  const warn = state.warning;
  if (warn) {
    const blink = Math.sin(state.time * 7) > -0.25;
    if (blink) {
      ctx.font = `800 ${21 * s}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      const tw = ctx.measureText(warn).width + 44 * s;
      ctx.beginPath();
      ctx.roundRect(w / 2 - tw / 2, h * 0.20, tw, 40 * s, 10 * s);
      ctx.fillStyle = 'rgba(150,24,20,0.78)'; ctx.fill();
      ctx.strokeStyle = '#ffb0a0'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(warn, w / 2, h * 0.20 + 28 * s);
    }
  }
  // Transient message (gate cleared, etc.).
  if (state.message && state.time < state.messageUntil) {
    const a = clamp((state.messageUntil - state.time) / 0.6, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = `800 ${30 * s}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9b0';
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 8 * s;
    ctx.fillText(state.message, w / 2, h * 0.30);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

// ------------------------------------------------------------------ overlays
export function drawMenu(ctx, w, h, state) {
  const s = Math.min(w, h) / 720;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(6,16,30,0.42)');
  g.addColorStop(0.55, 'rgba(6,16,30,0.10)');
  g.addColorStop(1, 'rgba(6,16,30,0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = `700 ${19 * s}px system-ui, sans-serif`;
  ctx.fillText('✦  T H E   D A W N   P A T R O L  ✦', w / 2, h * 0.155);
  ctx.font = `900 ${104 * s}px Georgia, 'Times New Roman', serif`;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 18 * s;
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('SKYWARD', w / 2, h * 0.285);
  ctx.shadowBlur = 0;
  ctx.font = `500 ${20 * s}px system-ui, sans-serif`;
  ctx.fillStyle = 'rgba(234,246,251,0.95)';
  ctx.fillText('Thread twelve golden gates up the valley, then land on runway 36 before dusk.', w / 2, h * 0.345);

  const bw = 300 * s, bh = 62 * s, bx = w / 2 - bw / 2, by = h * 0.40;
  const hover = state.pointer
    && state.pointer.x > bx && state.pointer.x < bx + bw
    && state.pointer.y > by && state.pointer.y < by + bh;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 16 * s);
  const bg = ctx.createLinearGradient(bx, by, bx, by + bh);
  bg.addColorStop(0, hover ? '#ffd97a' : '#f6c453');
  bg.addColorStop(1, hover ? '#f0a83e' : '#dd8f2e');
  ctx.fillStyle = bg; ctx.fill();
  ctx.strokeStyle = 'rgba(255,246,220,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#40260a';
  ctx.font = `800 ${25 * s}px system-ui, sans-serif`;
  ctx.fillText('▶  TAKE OFF', w / 2, by + bh * 0.66);
  state.startButton = { x: bx, y: by, w: bw, h: bh };

  panel(ctx, w / 2 - 330 * s, h * 0.695, 660 * s, 168 * s, 16 * s);
  ctx.fillStyle = '#ffd166';
  ctx.font = `800 ${16 * s}px system-ui, sans-serif`;
  ctx.fillText('HOW TO FLY', w / 2, h * 0.695 + 32 * s);
  ctx.fillStyle = '#eaf6fb';
  ctx.font = `500 ${16.5 * s}px system-ui, sans-serif`;
  const lines = [
    'Mouse steers · A / D or ← → roll · ↑ ↓ pitch',
    'W / S throttle · SHIFT boost · C cockpit view',
    'P pause · R restart · M mute',
    'Centre each golden gate — a clean centre scores bonus points.',
    'Too slow and she stalls. Mind the mountains, grease the landing.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.695 + (62 + i * 26) * s));
  if (state.best) {
    ctx.fillStyle = '#a7f3ea';
    ctx.font = `700 ${16 * s}px system-ui, sans-serif`;
    ctx.fillText(`Best patrol: ${state.best.score} pts · ${state.best.time}`, w / 2, h * 0.695 + 196 * s);
  }
}

export function drawEnd(ctx, w, h, state) {
  const s = Math.min(w, h) / 720;
  ctx.fillStyle = 'rgba(6,16,30,0.52)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  const won = state.mode === 'landed';
  ctx.font = `900 ${64 * s}px Georgia, serif`;
  ctx.fillStyle = won ? '#ffe9b0' : '#ffb0a0';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 14 * s;
  ctx.fillText(won ? 'PATROL COMPLETE' : 'DOWN IN THE VALLEY', w / 2, h * 0.30);
  ctx.shadowBlur = 0;
  ctx.font = `500 ${20 * s}px system-ui, sans-serif`;
  ctx.fillStyle = '#eaf6fb';
  ctx.fillText(state.endLine || '', w / 2, h * 0.375);
  const mm = Math.floor(state.elapsed / 60);
  const ss = Math.floor(state.elapsed % 60);
  const gates = RINGS.filter((r) => r.passed).length;
  panel(ctx, w / 2 - 230 * s, h * 0.43, 460 * s, 196 * s, 16 * s);
  ctx.font = `600 ${19 * s}px system-ui, sans-serif`;
  const rows = [
    ['Gates threaded', `${gates} / ${RINGS.length}`],
    ['Flight time', `${mm}:${String(ss).padStart(2, '0')}`],
    ['Landing', won ? state.landingGrade : '—'],
    ['Score', String(state.score)],
  ];
  rows.forEach(([k, v], i) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(207,232,242,0.85)';
    ctx.fillText(k, w / 2 - 190 * s, h * 0.43 + (46 + i * 40) * s);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${20 * s}px system-ui, sans-serif`;
    ctx.fillText(v, w / 2 + 190 * s, h * 0.43 + (46 + i * 40) * s);
    ctx.font = `600 ${19 * s}px system-ui, sans-serif`;
  });
  if (won) {
    ctx.textAlign = 'center';
    ctx.font = `900 ${44 * s}px Georgia, serif`;
    ctx.fillStyle = '#ffd166';
    ctx.fillText(state.grade, w / 2, h * 0.43 + 188 * s);
  }
  ctx.textAlign = 'center';
  ctx.font = `700 ${18 * s}px system-ui, sans-serif`;
  ctx.fillStyle = '#a7f3ea';
  ctx.fillText('Press ENTER or click to fly the patrol again', w / 2, h * 0.80);
}

export function drawPaused(ctx, w, h) {
  const s = Math.min(w, h) / 720;
  ctx.fillStyle = 'rgba(6,16,30,0.45)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.font = `900 ${54 * s}px Georgia, serif`;
  ctx.fillStyle = '#fff6e0';
  ctx.fillText('PAUSED', w / 2, h * 0.46);
  ctx.font = `500 ${18 * s}px system-ui, sans-serif`;
  ctx.fillStyle = '#eaf6fb';
  ctx.fillText('P to resume · R to restart · C camera · M mute', w / 2, h * 0.535);
}

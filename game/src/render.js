// SKYWARD renderer: a hand-rolled perspective painter on a 2D canvas. The island
// is a camera-space heightfield mesh, gates/runways/props are projected 3D shapes,
// and the light slides from dawn gold to dusk rose across the flight (state.phase).

import { PROPS, RINGS, RUNWAY, HOME_STRIP, terrainHeight, terrainColour, valleyCentre } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

// Four stops of daylight: dawn, morning, afternoon, dusk.
const SKIES = [
  { top: [38, 52, 110], mid: [116, 118, 178], horizon: [255, 183, 120], sun: [255, 214, 150], fog: [246, 190, 140], light: 0.92 },
  { top: [52, 110, 196], mid: [116, 172, 232], horizon: [214, 238, 250], sun: [255, 244, 214], fog: [198, 226, 244], light: 1.06 },
  { top: [58, 104, 188], mid: [124, 168, 224], horizon: [246, 226, 188], sun: [255, 232, 182], fog: [222, 222, 210], light: 1.0 },
  { top: [34, 36, 86], mid: [112, 74, 128], horizon: [255, 138, 102], sun: [255, 176, 120], fog: [228, 150, 128], light: 0.84 },
];

export function skyAt(phase) {
  const t = clamp(phase, 0, 1) * (SKIES.length - 1);
  const i = Math.min(SKIES.length - 2, Math.floor(t));
  const f = t - i;
  const a = SKIES[i], b = SKIES[i + 1];
  return {
    top: mix3(a.top, b.top, f), mid: mix3(a.mid, b.mid, f),
    horizon: mix3(a.horizon, b.horizon, f), sun: mix3(a.sun, b.sun, f),
    fog: mix3(a.fog, b.fog, f), light: lerp(a.light, b.light, f),
  };
}

// Camera sits behind and above the aircraft (or at the pilot's eyes in cockpit
// view) and looks along the heading, pitched a little less than the nose.
export function makeCamera(state, w, h) {
  const sinH = Math.sin(state.heading), cosH = Math.cos(state.heading);
  const chase = state.camera !== 'cockpit';
  const back = chase ? 30 : 0;
  const cam = {
    x: state.x - sinH * back,
    y: state.y + (chase ? 10.5 : 2.2),
    z: state.z - cosH * back,
    sinH, cosH,
    pitch: state.pitch * (chase ? 0.62 : 0.92),
    focal: h * 1.18,
    cx: w / 2, cy: h * 0.52,
    roll: state.roll * (chase ? 0.35 : 0.85),
  };
  cam.sinP = Math.sin(cam.pitch); cam.cosP = Math.cos(cam.pitch);
  return cam;
}

// World point -> screen. Returns null behind the camera. f is forward distance.
export function project(cam, x, y, z) {
  const dx = x - cam.x, dz = z - cam.z;
  const fwd = dx * cam.sinH + dz * cam.cosH;
  const right = dx * cam.cosH - dz * cam.sinH;
  const up0 = y - cam.y;
  const f = fwd * cam.cosP + up0 * cam.sinP;
  if (f < 2) return null;
  const up = up0 * cam.cosP - fwd * cam.sinP;
  let sx = cam.cx + (right / f) * cam.focal;
  let sy = cam.cy - (up / f) * cam.focal;
  if (cam.roll) { // horizon tilts against the bank
    const rx = sx - cam.cx, ry = sy - cam.cy;
    const c = Math.cos(cam.roll), s = Math.sin(cam.roll);
    sx = cam.cx + rx * c - ry * s;
    sy = cam.cy + rx * s + ry * c;
  }
  return { x: sx, y: sy, f, scale: cam.focal / f };
}

function drawSky(ctx, w, h, state, sky, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, css(sky.top));
  g.addColorStop(0.42, css(sky.mid));
  g.addColorStop(0.68, css(sky.horizon));
  g.addColorStop(1, css(sky.horizon));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Sun: fixed in the east, so it swings across the sky as you turn. It sinks
  // toward the horizon as the patrol wears on into dusk.
  const sunAz = 1.85; // radians, east-north-east
  const sunEl = lerp(0.34, 0.05, state.phase);
  const sx = cam.cx + Math.tan(sunAz - state.heading) * cam.focal * 0.72;
  const sy = cam.cy - Math.tan(sunEl - cam.pitch) * cam.focal;
  if (sx > -260 && sx < w + 260 && sy > -260 && sy < h + 120) {
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 300);
    glow.addColorStop(0, css(sky.sun, 0.95));
    glow.addColorStop(0.12, css(sky.sun, 0.55));
    glow.addColorStop(1, css(sky.sun, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 300, sy - 300, 600, 600);
    ctx.beginPath();
    ctx.arc(sx, sy, 30, 0, 6.2832);
    ctx.fillStyle = css([255, 248, 230]);
    ctx.fill();
  }
  // Early stars fade in at dusk.
  if (state.phase > 0.72) {
    ctx.fillStyle = `rgba(255,255,255,${(state.phase - 0.72) * 2.4})`;
    for (let i = 0; i < 90; i++) {
      const px = ((i * 173.3) % w + w) % w;
      const py = ((i * 97.7) % (h * 0.45));
      ctx.fillRect(px, py, i % 5 === 0 ? 2 : 1, i % 5 === 0 ? 2 : 1);
    }
  }
}

function drawClouds(ctx, cam, state, sky) {
  const list = [];
  for (const c of PROPS.clouds) {
    const p = project(cam, c.x, c.y, c.z);
    if (p && p.f < 3400) list.push({ c, p });
  }
  list.sort((a, b) => b.p.f - a.p.f);
  for (const { c, p } of list) {
    const s = c.s * p.scale;
    if (s < 4) continue;
    const warm = mix3([255, 255, 255], sky.horizon, 0.38);
    const shade = mix3(warm, sky.mid, 0.38);
    ctx.globalAlpha = clamp(0.95 - p.f / 3800, 0.18, 0.8) * clamp((p.f - 180) / 320, 0, 1);
    for (let i = 0; i < 7; i++) {
      const ox = (i - 3) * s * 0.46;
      const oy = Math.sin(i * 2.4 + c.tone * 9) * s * 0.13 - Math.abs(i - 3) * -s * 0.02;
      const r = s * (0.42 - Math.abs(i - 3) * 0.055);
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy + r * 0.34, r, r * 0.66, 0, 0, 6.2832);
      ctx.fillStyle = css(shade);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, r * 0.92, r * 0.64, 0, 0, 6.2832);
      ctx.fillStyle = css(warm);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// The heightfield: rows of vertices laid out in camera space, nearer rows denser.
const ROWS = (() => {
  const rows = [];
  let d = 12;
  while (d < 3000) { rows.push(d); d *= 1.118; }
  rows.push(3200);
  return rows;
})();
const COLS = 55;

// Terrain heights on a 20-unit world lattice, cached and bilinearly sampled:
// the mesh vertices move a little each frame, but the island does not, so
// almost every lookup after the first seconds is a Map hit.
const heightCache = new Map();
function cachedHeight(x, z) {
  const gx = Math.floor(x / 20), gz = Math.floor(z / 20);
  const fx = x / 20 - gx, fz = z / 20 - gz;
  const at = (ix, iz) => {
    const key = ix * 100000 + iz;
    let v = heightCache.get(key);
    if (v === undefined) {
      if (heightCache.size > 60000) heightCache.clear();
      v = terrainHeight(ix * 20, iz * 20);
      heightCache.set(key, v);
    }
    return v;
  };
  const a = at(gx, gz), b = at(gx + 1, gz), c = at(gx, gz + 1), d = at(gx + 1, gz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

function drawTerrain(ctx, w, h, cam, state, sky) {
  const verts = [];
  for (const dist of ROWS) {
    const row = [];
    const spread = dist * 1.22 + 26;
    for (let i = 0; i < COLS; i++) {
      const lat = -spread + (2 * spread * i) / (COLS - 1);
      const x = cam.x + cam.sinH * dist + cam.cosH * lat;
      const z = cam.z + cam.cosH * dist - cam.sinH * lat;
      const y = cachedHeight(x, z);
      row.push({ x, y, z, dist, p: project(cam, x, y, z) });
    }
    verts.push(row);
  }
  for (let r = ROWS.length - 2; r >= 0; r--) {
    for (let i = 0; i < COLS - 1; i++) {
      const a = verts[r][i], b = verts[r][i + 1];
      const c = verts[r + 1][i + 1], d = verts[r + 1][i];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const mx = (a.x + c.x) / 2, mz = (a.z + c.z) / 2;
      const mh = (a.y + b.y + c.y + d.y) / 4;
      const spacing = Math.max(8, (ROWS[r + 1] - ROWS[r]));
      const slope = Math.abs(c.y - a.y) / spacing + Math.abs(b.y - a.y) / spacing;
      let col = terrainColour(mx, mz, mh, slope);
      // The river: a bright ribbon down the valley floor.
      if (mh > 1 && mh < 10 && Math.abs(mx - valleyCentre(mz)) < 15) {
        col = [64, 142, 190];
      }
      // Sun shading from the east face plus a faint contour step for relief.
      const face = clamp((a.y - b.y) / spacing, -1, 1);
      let bright = sky.light * (0.9 + face * 0.16);
      if (mh > 3.4) bright *= (Math.floor(mh / 16) % 2 === 0) ? 1 : 0.965;
      col = [col[0] * bright, col[1] * bright, col[2] * bright];
      // Sea glint where the sun catches the water.
      if (mh < 1.1) {
        const glint = Math.sin(Math.floor(mx / 26) * 12.9 + Math.floor(mz / 26) * 78.2 + state.time * 1.7);
        if (glint > 0.93) col = mix3(col, sky.sun, 0.55);
      }
      const fogF = 1 - Math.exp(-a.dist / 2150);
      col = mix3(col, sky.fog, clamp(fogF, 0, 0.86));
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y);
      ctx.lineTo(b.p.x, b.p.y);
      ctx.lineTo(c.p.x, c.p.y);
      ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath();
      ctx.fillStyle = css(col);
      ctx.fill();
      // Hairline stroke in the same colour hides seams between quads.
      ctx.strokeStyle = css(col);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

function drawStrip(ctx, cam, strip, sky, state, isTarget) {
  const hw = strip.width / 2, hl = strip.length / 2;
  const corner = (dx, dz) => project(cam, strip.x + dx, strip.elev + 0.15, strip.z + dz);
  const pts = [corner(-hw, -hl), corner(hw, -hl), corner(hw, hl), corner(-hw, hl)];
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = '#33383f';
  ctx.fill();
  ctx.strokeStyle = 'rgba(240,244,248,0.85)';
  ctx.lineWidth = Math.max(1, pts[0].scale * 0.5);
  ctx.stroke();
  // Threshold piano keys and centreline dashes.
  ctx.fillStyle = 'rgba(245,248,250,0.92)';
  for (let i = -3; i <= 3; i++) {
    if (!i) continue;
    const a = project(cam, strip.x + i * hw * 0.24, strip.elev + 0.2, strip.z - hl + 6);
    const b = project(cam, strip.x + i * hw * 0.24, strip.elev + 0.2, strip.z - hl + 34);
    if (a && b) {
      ctx.lineWidth = Math.max(1, a.scale * 1.5);
      ctx.strokeStyle = 'rgba(245,248,250,0.92)';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  for (let dz = -hl + 60; dz < hl - 40; dz += 44) {
    const a = project(cam, strip.x, strip.elev + 0.2, strip.z + dz);
    const b = project(cam, strip.x, strip.elev + 0.2, strip.z + dz + 22);
    if (a && b) {
      ctx.lineWidth = Math.max(1, a.scale * 0.8);
      ctx.strokeStyle = 'rgba(245,248,250,0.9)';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // Edge lights, brighter as dusk falls.
  const glow = 0.35 + state.phase * 0.65;
  for (let dz = -hl; dz <= hl; dz += 46) {
    for (const side of [-1, 1]) {
      const p = project(cam, strip.x + side * (hw + 2), strip.elev + 0.6, strip.z + dz);
      if (!p) continue;
      const r = clamp(p.scale * 0.85, 1, 5);
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.4, 0, 6.2832);
      ctx.fillStyle = `rgba(255,214,130,${0.16 * glow})`; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832);
      ctx.fillStyle = `rgba(255,226,160,${glow})`; ctx.fill();
    }
  }
  if (isTarget) {
    // Approach light bar reaching out toward the arriving pilot.
    for (let i = 1; i <= 7; i++) {
      const p = project(cam, strip.x, strip.elev + 1.2, strip.z - hl - i * 34);
      if (!p) continue;
      const r = clamp(p.scale * 1.1, 1.2, 6);
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 2.6, 0, 6.2832);
      ctx.fillStyle = `rgba(255,240,200,${0.14 + state.phase * 0.16})`; ctx.fill();
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832);
      ctx.fillStyle = '#fff6da'; ctx.fill();
      if (i % 2 === 0) { // crossbar
        ctx.strokeStyle = 'rgba(255,246,218,0.8)';
        ctx.lineWidth = Math.max(1, r * 0.7);
        ctx.beginPath();
        ctx.moveTo(p.x - r * 4.4, p.y); ctx.lineTo(p.x + r * 4.4, p.y);
        ctx.stroke();
      }
    }
    // PAPI lights beside the threshold: two white, two red when on the slope.
    for (let i = 0; i < 4; i++) {
      const p = project(cam, strip.x - hw - 9 - i * 4.5, strip.elev + 1, strip.z - hl + 90);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, clamp(p.scale * 0.9, 1.2, 5), 0, 6.2832);
      ctx.fillStyle = i < 2 ? '#ffffff' : '#ff4b3e';
      ctx.fill();
    }
  }
}

function drawProps(ctx, cam, state, sky) {
  const items = [];
  const consider = (kind, o, maxF) => {
    const p = project(cam, o.x, o.y ?? 0, o.z);
    if (p && p.f > 6 && p.f < maxF) items.push({ kind, o, p });
  };
  for (const t of PROPS.trees) consider('tree', t, 1500);
  for (const hs of PROPS.houses) consider('house', hs, 1700);
  for (const tb of PROPS.turbines) consider('turbine', tb, 2200);
  for (const bt of PROPS.boats) consider('boat', { ...bt, y: 0 }, 2400);
  consider('lighthouse', PROPS.lighthouse, 3000);
  items.sort((a, b) => b.p.f - a.p.f);
  const fogMix = (col, f) => css(mix3(col, sky.fog, clamp(1 - Math.exp(-f / 1650), 0, 0.9)));

  for (const { kind, o, p } of items) {
    const s = p.scale;
    if (kind === 'tree') {
      const th = 15 * o.s * s;
      if (th < 2.5) continue;
      const pine = o.tone < 0.72;
      const green = pine ? [34, 84, 52] : [74, 128, 58];
      ctx.fillStyle = fogMix([92, 66, 44], p.f);
      ctx.fillRect(p.x - th * 0.03, p.y - th * 0.22, th * 0.06, th * 0.22);
      ctx.fillStyle = fogMix(green, p.f);
      if (pine) {
        for (let i = 0; i < 3; i++) {
          const wdt = th * (0.52 - i * 0.13);
          const base = p.y - th * (0.14 + i * 0.27);
          ctx.beginPath();
          ctx.moveTo(p.x - wdt / 2, base);
          ctx.lineTo(p.x + wdt / 2, base);
          ctx.lineTo(p.x, base - th * 0.42);
          ctx.closePath(); ctx.fill();
        }
      } else {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y - th * 0.62, th * 0.34, th * 0.4, 0, 0, 6.2832);
        ctx.fill();
      }
    } else if (kind === 'house') {
      const bw = 13 * o.s * s, bh = 8 * o.s * s;
      if (bw < 2) continue;
      const walls = [[238, 226, 205], [226, 196, 168], [210, 220, 230], [240, 210, 190]][Math.floor(o.hue * 4) % 4];
      ctx.fillStyle = fogMix(walls, p.f);
      ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
      ctx.fillStyle = fogMix([150, 74, 56], p.f);
      ctx.beginPath();
      ctx.moveTo(p.x - bw * 0.58, p.y - bh);
      ctx.lineTo(p.x + bw * 0.58, p.y - bh);
      ctx.lineTo(p.x, p.y - bh * 1.55);
      ctx.closePath(); ctx.fill();
      if (bw > 7) { // lit windows
        ctx.fillStyle = `rgba(255,206,110,${0.35 + state.phase * 0.6})`;
        const cols = 3;
        for (let i = 0; i < cols; i++) {
          if ((o.lit * 7 + i) % 3 < 1.4) {
            ctx.fillRect(p.x - bw * 0.36 + i * bw * 0.3, p.y - bh * 0.72, bw * 0.13, bh * 0.26);
          }
        }
      }
    } else if (kind === 'turbine') {
      const th = 52 * s;
      if (th < 4) continue;
      ctx.strokeStyle = fogMix([228, 234, 240], p.f);
      ctx.lineWidth = Math.max(1, th * 0.035);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - th); ctx.stroke();
      const hubY = p.y - th;
      ctx.lineWidth = Math.max(1, th * 0.028);
      for (let i = 0; i < 3; i++) {
        const a = state.time * 1.15 + o.phase + (i * 6.2832) / 3;
        ctx.beginPath();
        ctx.moveTo(p.x, hubY);
        ctx.lineTo(p.x + Math.cos(a) * th * 0.42, hubY + Math.sin(a) * th * 0.42);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(p.x, hubY, Math.max(1, th * 0.045), 0, 6.2832);
      ctx.fillStyle = fogMix([240, 244, 248], p.f); ctx.fill();
    } else if (kind === 'boat') {
      const bw = 16 * o.s * s;
      if (bw < 2) continue;
      ctx.fillStyle = fogMix([70, 52, 44], p.f);
      ctx.beginPath();
      ctx.moveTo(p.x - bw / 2, p.y);
      ctx.lineTo(p.x + bw / 2, p.y);
      ctx.lineTo(p.x + bw * 0.34, p.y + bw * 0.16);
      ctx.lineTo(p.x - bw * 0.34, p.y + bw * 0.16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = fogMix([250, 248, 240], p.f);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - bw * 0.95);
      ctx.lineTo(p.x, p.y - bw * 0.05);
      ctx.lineTo(p.x + bw * 0.42, p.y - bw * 0.05);
      ctx.closePath(); ctx.fill();
    } else if (kind === 'lighthouse') {
      const th = 46 * s;
      if (th < 3) continue;
      for (let i = 0; i < 5; i++) {
        const w0 = th * (0.30 - i * 0.028), w1 = th * (0.30 - (i + 1) * 0.028);
        const y0 = p.y - (th * i) / 5, y1 = p.y - (th * (i + 1)) / 5;
        ctx.fillStyle = fogMix(i % 2 ? [244, 240, 232] : [198, 62, 52], p.f);
        ctx.beginPath();
        ctx.moveTo(p.x - w0 / 2, y0); ctx.lineTo(p.x + w0 / 2, y0);
        ctx.lineTo(p.x + w1 / 2, y1); ctx.lineTo(p.x - w1 / 2, y1);
        ctx.closePath(); ctx.fill();
      }
      const lampY = p.y - th * 1.06;
      const beamA = state.time * 0.55;
      ctx.save();
      ctx.globalAlpha = 0.16 + state.phase * 0.2;
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath();
      ctx.moveTo(p.x, lampY);
      ctx.lineTo(p.x + Math.cos(beamA) * th * 4.2, lampY + Math.sin(beamA) * th * 0.5 - th * 0.28);
      ctx.lineTo(p.x + Math.cos(beamA) * th * 4.2, lampY + Math.sin(beamA) * th * 0.5 + th * 0.28);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.arc(p.x, lampY, Math.max(1.5, th * 0.09), 0, 6.2832);
      ctx.fillStyle = '#fff3c4'; ctx.fill();
    }
  }
}

function drawRings(ctx, cam, state) {
  // Far gates first so the next gate always paints over them.
  const order = RINGS.map((ring, i) => ({ ring, i }))
    .sort((a, b) => Math.hypot(b.ring.x - state.x, b.ring.z - state.z)
      - Math.hypot(a.ring.x - state.x, a.ring.z - state.z));
  for (const { ring, i } of order) {
    const centre = project(cam, ring.x, ring.y, ring.z);
    if (!centre || centre.f > 2600) continue;
    const isNext = i === state.ringIndex;
    const passed = ring.passed;
    const right = { x: Math.cos(ring.dir), z: -Math.sin(ring.dir) };
    const pts = [];
    let ok = true;
    for (let k = 0; k <= 44; k++) {
      const a = (k / 44) * 6.2832;
      const px = ring.x + right.x * Math.cos(a) * ring.r;
      const pz = ring.z + right.z * Math.cos(a) * ring.r;
      const py = ring.y + Math.sin(a) * ring.r;
      const p = project(cam, px, py, pz);
      if (!p) { ok = false; break; }
      pts.push(p);
    }
    if (!ok) continue;
    const width = clamp(ring.r * centre.scale * 0.085, 1.6, 30);
    const pulse = isNext ? 0.82 + 0.18 * Math.sin(state.time * 4.2) : 1;
    const main = passed ? 'rgba(74,222,128,0.75)'
      : isNext ? `rgba(255,196,64,${pulse})` : 'rgba(94,234,212,0.5)';
    // Light pillar under the next gate so it reads from far away.
    if (isNext) {
      const ground = project(cam, ring.x, terrainHeight(ring.x, ring.z), ring.z);
      if (ground) {
        const g = ctx.createLinearGradient(0, centre.y, 0, ground.y);
        g.addColorStop(0, 'rgba(255,205,92,0.34)');
        g.addColorStop(1, 'rgba(255,205,92,0)');
        ctx.fillStyle = g;
        const pw = clamp(ring.r * centre.scale * 0.5, 3, 90);
        ctx.fillRect(centre.x - pw / 2, centre.y, pw, Math.max(0, ground.y - centre.y));
      }
    }
    ctx.lineJoin = 'round';
    ctx.beginPath();
    pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = isNext ? 'rgba(255,170,40,0.35)' : 'rgba(20,60,70,0.25)';
    ctx.lineWidth = width * 2.5;
    ctx.stroke();
    ctx.beginPath();
    pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = main;
    ctx.lineWidth = width;
    if (isNext) {
      ctx.setLineDash([width * 2.6, width * 1.15]);
      ctx.lineDashOffset = -state.time * width * 3.2;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    // Bright inner rim.
    ctx.beginPath();
    pts.forEach((p, k) => (k ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = passed ? 'rgba(220,255,230,0.8)' : 'rgba(255,248,225,0.85)';
    ctx.lineWidth = Math.max(1, width * 0.32);
    ctx.stroke();
    // Gate number on a little pennant at the top.
    if (centre.f < 1500) {
      const top = pts[11];
      const fs = clamp(ring.r * centre.scale * 0.42, 9, 34);
      ctx.font = `700 ${fs}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10,24,38,0.55)';
      const label = passed ? '✓' : String(i + 1);
      const tw = ctx.measureText(label).width + fs * 0.7;
      ctx.beginPath();
      ctx.roundRect(top.x - tw / 2, top.y - fs * 1.35, tw, fs * 1.25, fs * 0.32);
      ctx.fill();
      ctx.fillStyle = passed ? '#86efac' : isNext ? '#ffd166' : '#a7f3ea';
      ctx.fillText(label, top.x, top.y - fs * 0.42);
    }
  }
}

function drawParticles(ctx, cam, state) {
  for (const pt of state.particles) {
    const p = project(cam, pt.x, pt.y, pt.z);
    if (!p) continue;
    const r = clamp(pt.size * p.scale, 0.6, 9) * (1 - pt.life / pt.maxLife);
    if (r <= 0.2) continue;
    ctx.globalAlpha = clamp(1 - pt.life / pt.maxLife, 0, 1) * pt.alpha;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.2832);
    ctx.fillStyle = pt.colour;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// One full frame of the world (everything except aircraft and HUD).
export function drawWorld(ctx, w, h, state) {
  const sky = skyAt(state.phase);
  const cam = makeCamera(state, w, h);
  drawSky(ctx, w, h, state, sky, cam);
  drawClouds(ctx, cam, state, sky);
  drawTerrain(ctx, w, h, cam, state, sky);
  drawStrip(ctx, cam, HOME_STRIP, sky, state, false);
  drawStrip(ctx, cam, RUNWAY, sky, state, true);
  drawProps(ctx, cam, state, sky);
  drawRings(ctx, cam, state);
  drawParticles(ctx, cam, state);
  return cam;
}

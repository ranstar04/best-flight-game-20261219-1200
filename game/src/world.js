// SKYWARD world: an analytic island valley. Terrain height is a pure function of
// (x, z) so physics, rendering and collision always agree, with no assets to load.
// x runs east, z runs north, y is altitude in metres-ish units.

export const SEA = 0;
export const COURSE_END_Z = 5600;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// The valley snakes north; everything interesting hangs off this centre line.
export function valleyCentre(z) {
  return 210 * Math.sin(z * 0.00105) + 90 * Math.sin(z * 0.0027 + 1.3);
}

// Runway: a flat strip at the head of the valley, aligned north.
export const RUNWAY = {
  x: valleyCentre(5750),
  z: 5750,
  length: 460,
  width: 38,
  elev: 4,
};
// Home strip behind the start, purely for looks on the climb-out.
export const HOME_STRIP = { x: valleyCentre(-260), z: -260, length: 380, width: 34, elev: 4 };

function stripBlend(x, z, strip) {
  const dx = Math.abs(x - strip.x);
  const dz = Math.abs(z - strip.z);
  const inside = smooth(strip.width * 1.9, strip.width * 0.7, dx)
    * smooth(strip.length * 0.72, strip.length * 0.52, dz);
  return inside;
}

export function terrainHeight(x, z) {
  const cx = valleyCentre(z);
  const d = Math.abs(x - cx);
  // Rolling hills from layered waves (deterministic, no noise table needed).
  let h = 7
    + 13 * Math.sin(x * 0.0075 + 1.7) * Math.cos(z * 0.0058)
    + 8 * Math.sin(x * 0.016 - z * 0.011 + 4.0)
    + 4.5 * Math.sin(x * 0.041 + z * 0.033)
    + 2.2 * Math.cos(x * 0.09 - z * 0.07);
  // Valley walls rise into real mountains away from the centre line.
  const wall = smooth(240, 1150, d);
  h += wall * wall * 195;
  h += smooth(700, 1600, d) * 90 * (0.6 + 0.4 * Math.sin(z * 0.004 + x * 0.002));
  // The valley floor stays gentle and green, with a river flat along the middle.
  const floor = smooth(230, 60, d);
  h = h * (1 - floor * 0.88) + (9.0 + 2.0 * Math.sin(z * 0.01)) * floor * 0.88;
  // Coast: the island falls into the sea far east/west and behind the start.
  h -= smooth(1500, 2300, d) * 260;
  h -= smooth(-500, -1500, z) * 60;
  h -= smooth(6600, 7600, z) * 120;
  // Airfields are graded flat.
  const r = stripBlend(x, z, RUNWAY);
  if (r > 0) h = h * (1 - r) + RUNWAY.elev * r;
  const home = stripBlend(x, z, HOME_STRIP);
  if (home > 0) h = h * (1 - home) + HOME_STRIP.elev * home;
  return h;
}

// The course: twelve gates up the valley, each a little higher and tighter, then
// the runway. `dir` is the heading the gate faces (the course tangent there).
export const RINGS = (() => {
  const gates = [];
  const zs = [420, 820, 1240, 1660, 2080, 2500, 2920, 3340, 3760, 4180, 4600, 5020];
  const alts = [86, 118, 74, 142, 96, 168, 88, 150, 104, 176, 92, 128];
  const sway = [0, -150, 130, -190, 160, -120, 200, -170, 140, -200, 90, -40];
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i];
    const x = valleyCentre(z) + sway[i];
    // Gates face up-valley (the valley tangent), not toward the next offset
    // gate, so each one presents as a circle to a pilot flying the course.
    gates.push({
      x, z, y: alts[i],
      r: 34 - i * 0.9,
      dir: Math.atan2(valleyCentre(z + 220) - valleyCentre(z - 220), 440),
      passed: false,
    });
  }
  return gates;
})();

// Seeded scatter so every visit (and every screenshot) sees the same island.
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const PROPS = (() => {
  const rnd = mulberry(20261219);
  const trees = [];
  const houses = [];
  const turbines = [];
  const boats = [];
  for (let i = 0; i < 2600; i++) {
    const z = -700 + rnd() * 7000;
    const x = valleyCentre(z) + (rnd() - 0.5) * 2600;
    const h = terrainHeight(x, z);
    if (h > 4 && h < 150 && Math.abs(x - valleyCentre(z)) > 55) {
      trees.push({ x, z, y: h, s: 0.75 + rnd() * 0.9, tone: rnd() });
    }
  }
  // Three little towns on the valley floor, windows lit for the dawn patrol.
  for (const tz of [1050, 2750, 4450]) {
    for (let i = 0; i < 46; i++) {
      const z = tz + (rnd() - 0.5) * 420;
      const side = rnd() < 0.5 ? -1 : 1;
      const x = valleyCentre(z) + side * (85 + rnd() * 150);
      const h = terrainHeight(x, z);
      if (h > 2.5 && h < 60) {
        houses.push({ x, z, y: h, s: 0.8 + rnd() * 0.9, hue: rnd(), lit: rnd() });
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    const z = 600 + i * 620 + rnd() * 200;
    const side = i % 2 ? 1 : -1;
    const x = valleyCentre(z) + side * (520 + rnd() * 260);
    turbines.push({ x, z, y: terrainHeight(x, z), phase: rnd() * 6.28 });
  }
  for (let i = 0; i < 14; i++) {
    const z = -900 + rnd() * 6800;
    const side = rnd() < 0.5 ? -1 : 1;
    const x = valleyCentre(z) + side * (1650 + rnd() * 700);
    if (terrainHeight(x, z) < -2) boats.push({ x, z, a: rnd() * 6.28, s: 0.8 + rnd() });
  }
  const clouds = [];
  for (let i = 0; i < 90; i++) {
    const z = -800 + rnd() * 7600;
    clouds.push({
      x: valleyCentre(z) + (rnd() - 0.5) * 3400,
      z, y: 255 + rnd() * 140, s: 30 + rnd() * 52, tone: rnd(),
    });
  }
  const lighthouse = { x: valleyCentre(900) - 1480, z: 900 };
  lighthouse.y = Math.max(2, terrainHeight(lighthouse.x, lighthouse.z));
  return { trees, houses, turbines, boats, clouds, lighthouse };
})();

// Colour of a terrain point, by altitude band, slope and a patchwork-field hash on
// the flat valley floor. Returns [r, g, b]; the renderer applies fog and light.
export function terrainColour(x, z, h, slope) {
  if (h < 1.1) { // sea, deepening away from shore
    const t = clamp(-h / 46, 0, 1);
    return [16 + 26 * (1 - t), 74 + 52 * (1 - t), 112 + 58 * (1 - t)];
  }
  if (h < 3.4) return [216, 196, 148]; // sand
  if (slope > 0.85) { // bare rock on steep faces
    const t = clamp((h - 40) / 220, 0, 1);
    return [96 + 60 * t, 88 + 54 * t, 84 + 52 * t];
  }
  if (h > 262) { // snow caps
    const t = clamp((h - 262) / 70, 0, 1);
    return [196 + 52 * t, 206 + 44 * t, 222 + 30 * t];
  }
  if (h < 26 && Math.abs(x - valleyCentre(z)) < 300) {
    // Patchwork fields: each 95-unit cell gets a crop colour.
    const cell = Math.sin(Math.floor(x / 95) * 127.1 + Math.floor(z / 95) * 311.7) * 43758.5;
    const f = cell - Math.floor(cell);
    const crops = [
      [96, 152, 62], [128, 172, 66], [176, 168, 84],
      [74, 134, 70], [198, 176, 96], [110, 160, 88],
    ];
    return crops[Math.floor(f * crops.length) % crops.length];
  }
  // Grass darkening into pine forest with altitude.
  const t = clamp((h - 18) / 150, 0, 1);
  return [86 - 38 * t, 138 - 52 * t, 66 - 26 * t];
}

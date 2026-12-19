// The valley: a heightfield with a river canyon, a town and one honest runway.
import { WORLD } from './config.js';
import { clamp, hash2, makeRng, smoothstep } from './random.js';

export function riverCentreX(y) {
  return 1150 + Math.sin(y / 1500) * 620 + Math.sin(y / 470) * 130;
}

export function heightAt(x, y) {
  // Rolling hills that grow into a rim of mountains far from home.
  const dist = Math.hypot(x, y);
  let h = 46
    + Math.sin(x / 900) * Math.cos(y / 1100) * 55
    + Math.sin((x + y) / 430) * 26
    + Math.sin(x / 173) * Math.sin(y / 211) * 9;
  h += smoothstep(2600, 7200, dist) * (420 + Math.sin(Math.atan2(y, x) * 5 + 1.3) * 190);
  h += smoothstep(1800, 4200, Math.abs(x)) * 150;
  // River canyon carved east of the field.
  const riverDist = Math.abs(x - riverCentreX(y));
  const canyon = smoothstep(520, 90, riverDist);
  h = h * (1 - canyon * 0.82) + 6 * canyon;
  // Flatten the airfield bowl so the runway and town sit level.
  const field = smoothstep(1500, 520, Math.hypot(x * 1.25, y));
  h = h * (1 - field) + 18 * field;
  return h;
}

export function onRunway(x, y) {
  return Math.abs(x) <= WORLD.runwayHalfWidth && Math.abs(y) <= WORLD.runwayHalfLength;
}

export function groundAt(x, y) {
  return onRunway(x, y) ? 18 : heightAt(x, y);
}

export function terrainColour(x, y, h, slope) {
  if (h < 14) return '#7d9b6a';                       // river banks
  if (h > 430) return slope > 0.55 ? '#8b8fa3' : '#cfd6e4'; // snowy rim
  if (h > 260) return '#6d7f63';                      // high pasture
  const field = hash2(Math.floor(x / 340), Math.floor(y / 340));
  if (field > 0.78) return '#b9a45e';                 // wheat
  if (field > 0.62) return '#8fae5f';                 // meadow
  if (field > 0.3) return '#5f8f52';                  // grass
  return '#4c7a4b';                                   // deep green
}

// Fixed scenery, generated once from a seed so screenshots are honest.
export function buildScenery() {
  const rng = makeRng(20261219);
  const trees = [];
  for (let i = 0; i < 900; i++) {
    const x = (rng() - 0.5) * 13000;
    const y = (rng() - 0.5) * 13000;
    if (Math.abs(x) < 190 && Math.abs(y) < 950) continue;      // keep the strip clear
    if (Math.abs(x - riverCentreX(y)) < 70) continue;           // not in the river
    const h = heightAt(x, y);
    if (h > 400) continue;
    trees.push({ x, y, z: h, s: 7 + rng() * 9, tone: rng() });
  }
  const houses = [];
  for (let i = 0; i < 46; i++) {
    const side = i % 2 ? 1 : -1;
    const x = side * (260 + rng() * 520);
    const y = -780 + rng() * 1560;
    houses.push({ x, y, z: heightAt(x, y), w: 26 + rng() * 30, d: 22 + rng() * 26, hgt: 13 + rng() * 16, roof: rng() });
  }
  const clouds = [];
  for (let i = 0; i < 42; i++) {
    clouds.push({
      x: (rng() - 0.5) * 16000, y: (rng() - 0.5) * 16000,
      z: 780 + rng() * 650, s: 260 + rng() * 520, drift: 2 + rng() * 4,
    });
  }
  const birds = [];
  for (let i = 0; i < 14; i++) {
    birds.push({ cx: (rng() - 0.5) * 5000, cy: (rng() - 0.5) * 5000, r: 180 + rng() * 320, ph: rng() * 9, z: 300 + rng() * 260 });
  }
  return { trees, houses, clouds, birds };
}

export function ringCourse() {
  // Eight lantern rings: a climbing left circuit out over the river and home.
  return [
    { x: 0, y: -1500, z: 430 }, { x: 520, y: -620, z: 470 },
    { x: 1180, y: 260, z: 520 }, { x: 1420, y: 1250, z: 470 },
    { x: 760, y: 2080, z: 560 }, { x: -240, y: 2380, z: 620 },
    { x: -1050, y: 1500, z: 520 }, { x: -760, y: 420, z: 450 },
  ].map((p, i) => ({ ...p, r: 46, id: i, done: false }));
}

export function postCourse() {
  const gates = [];
  for (let i = 0; i < 6; i++) {
    const y = -2100 + i * 820;
    gates.push({ x: riverCentreX(y), y, z: heightAt(riverCentreX(y), y) + 150, r: 58, id: i, done: false });
  }
  const dropY = 3150;
  return { gates, drop: { x: riverCentreX(dropY), y: dropY, z: heightAt(riverCentreX(dropY), dropY) } };
}

export { clamp };

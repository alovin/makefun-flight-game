// Chase-view renderer: projected heightfield, river, town, rings and the aeroplane.
import { WORLD } from './config.js';
import { heightAt, riverCentreX, terrainColour } from './terrain.js';
import { clamp, lerp } from './random.js';

export function makeCamera(plane, cockpit) {
  const back = cockpit ? 0 : 42;
  const up = cockpit ? 2.4 : 13;
  return {
    x: plane.x - Math.sin(plane.heading) * back,
    y: plane.y - Math.cos(plane.heading) * back,
    z: plane.z + up,
    heading: plane.heading,
    pitch: plane.pitch * 0.72 - 0.045,
    roll: plane.roll * 0.55,
  };
}

export function projector(cam, w, h) {
  const sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
  const sinP = Math.sin(cam.pitch), cosP = Math.cos(cam.pitch);
  const sinR = Math.sin(cam.roll), cosR = Math.cos(cam.roll);
  const focal = h * 1.02;
  return function project(x, y, z) {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const fwd = dx * sinH + dy * cosH;
    const right = dx * cosH - dy * sinH;
    const f2 = fwd * cosP + dz * sinP;
    const u2 = dz * cosP - fwd * sinP;
    if (f2 < 4) return null;
    let sx = right / f2 * focal;
    let sy = -u2 / f2 * focal;
    const rx = sx * cosR - sy * sinR;
    const ry = sx * sinR + sy * cosR;
    return { x: w / 2 + rx, y: h / 2 + ry, depth: f2, scale: focal / f2 };
  };
}

function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

export function drawSky(ctx, w, h, cam, time) {
  const horizonY = h / 2 + Math.tan(cam.pitch) * h * 0.9;
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 1));
  sky.addColorStop(0, '#274b7a');
  sky.addColorStop(0.45, '#7fa8c9');
  sky.addColorStop(0.8, '#f2c98a');
  sky.addColorStop(1, '#f7d9a0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // Low sun ahead-left, with a warm halo.
  const sunX = w * 0.72 - Math.sin(cam.heading) * w * 0.18;
  const sunY = horizonY - h * 0.16;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.42);
  glow.addColorStop(0, 'rgba(255,236,190,0.95)');
  glow.addColorStop(0.18, 'rgba(255,205,130,0.45)');
  glow.addColorStop(1, 'rgba(255,205,130,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff3cf';
  ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.032, 0, Math.PI * 2); ctx.fill();
  return horizonY;
}

export function drawTerrain(ctx, w, h, project, cam) {
  const step = 260;
  const range = 6800;
  const quads = [];
  const cx = Math.round(cam.x / step) * step;
  const cy = Math.round(cam.y / step) * step;
  for (let gy = -range; gy < range; gy += step) {
    for (let gx = -range; gx < range; gx += step) {
      const x = cx + gx, y = cy + gy;
      const midX = x + step / 2, midY = y + step / 2;
      const dx = midX - cam.x, dy = midY - cam.y;
      const fwd = dx * Math.sin(cam.heading) + dy * Math.cos(cam.heading);
      if (fwd < -step || fwd > range) continue;
      if (Math.abs(dx * Math.cos(cam.heading) - dy * Math.sin(cam.heading)) > fwd * 1.35 + 900) continue;
      quads.push({ x, y, fwd });
    }
  }
  quads.sort((a, b) => b.fwd - a.fwd);
  for (const q of quads) {
    const corners = [
      [q.x, q.y], [q.x + step, q.y], [q.x + step, q.y + step], [q.x, q.y + step],
    ];
    const pts = corners.map(([x, y]) => project(x, y, heightAt(x, y)));
    if (pts.some((p) => !p)) continue;
    const midH = heightAt(q.x + step / 2, q.y + step / 2);
    const slope = Math.abs(heightAt(q.x + step, q.y) - heightAt(q.x, q.y)) / step;
    let colour = terrainColour(q.x + step / 2, q.y + step / 2, midH, slope);
    // Distance haze toward the sunset.
    const haze = clamp(q.fwd / 6800, 0, 0.72);
    poly(ctx, pts, shade(colour, 1 - haze * 0.35, haze));
  }
  drawRiver(ctx, project, cam);
}

function shade(hex, mul, haze) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  r = lerp(r * mul, 240, haze * 0.55);
  g = lerp(g * mul, 205, haze * 0.55);
  b = lerp(b * mul, 165, haze * 0.55);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

function drawRiver(ctx, project, cam) {
  ctx.lineCap = 'round';
  for (let y = Math.floor((cam.y - 5200) / 240) * 240; y < cam.y + 5600; y += 240) {
    const a = project(riverCentreX(y), y, heightAt(riverCentreX(y), y) + 3);
    const b = project(riverCentreX(y + 240), y + 240, heightAt(riverCentreX(y + 240), y + 240) + 3);
    if (!a || !b) continue;
    ctx.strokeStyle = 'rgba(96,164,205,0.9)';
    ctx.lineWidth = clamp(30 * a.scale, 1, 60);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,242,255,0.55)';
    ctx.lineWidth = clamp(12 * a.scale, 0.5, 22);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
}

export function drawRunway(ctx, project, time) {
  const hw = WORLD.runwayHalfWidth, hl = WORLD.runwayHalfLength, z = 18.6;
  const corners = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]]
    .map(([x, y]) => project(x, y, z));
  if (corners.some((p) => !p)) return;
  poly(ctx, corners, '#3c4149');
  // Threshold bars and centreline dashes.
  ctx.fillStyle = '#e8ecf2';
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const a = project(i * 5.4 - 1.4, -hl + 14, z + 0.2);
    const b = project(i * 5.4 + 1.4, -hl + 74, z + 0.2);
    if (a && b) ctx.fillRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.max(1.5, Math.abs(b.x - a.x)), Math.max(1.5, Math.abs(b.y - a.y)));
  }
  for (let y = -hl + 120; y < hl - 60; y += 110) {
    const a = project(-1.1, y, z + 0.2), b = project(1.1, y + 52, z + 0.2);
    if (!a || !b) continue;
    poly(ctx, [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }], 'rgba(240,244,250,0.92)');
  }
  // Edge lanterns, lit for the evening.
  for (let y = -hl; y <= hl; y += 130) {
    for (const side of [-1, 1]) {
      const p = project(side * (hw + 7), y, z + 2);
      if (!p) continue;
      const pulse = 0.75 + Math.sin(time * 2.4 + y * 0.02) * 0.25;
      ctx.fillStyle = `rgba(255,196,92,${pulse})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(2.6 * p.scale, 1.2, 7), 0, Math.PI * 2); ctx.fill();
    }
  }
  // PAPI-style glide lights beside the threshold.
  for (let i = 0; i < 4; i++) {
    const p = project(-hw - 16 - i * 7, -hl + 210, z + 2);
    if (!p) continue;
    ctx.fillStyle = i < 2 ? '#ff5a4e' : '#ffffff';
    ctx.beginPath(); ctx.arc(p.x, p.y, clamp(3 * p.scale, 1.4, 8), 0, Math.PI * 2); ctx.fill();
  }
}

export function drawScenery(ctx, project, scenery, cam, time) {
  const items = [];
  for (const t of scenery.trees) {
    const d = Math.hypot(t.x - cam.x, t.y - cam.y);
    if (d < 3600) items.push({ kind: 'tree', ...t, d });
  }
  for (const hs of scenery.houses) {
    const d = Math.hypot(hs.x - cam.x, hs.y - cam.y);
    if (d < 4200) items.push({ kind: 'house', ...hs, d });
  }
  items.sort((a, b) => b.d - a.d);
  for (const item of items) {
    const base = project(item.x, item.y, item.z);
    if (!base) continue;
    if (item.kind === 'tree') {
      const top = project(item.x, item.y, item.z + item.s * 2.1);
      if (!top) continue;
      const width = clamp(item.s * 0.85 * base.scale, 1, 42);
      ctx.fillStyle = item.tone > 0.5 ? '#2f5d3a' : '#3d7048';
      ctx.beginPath();
      ctx.moveTo(base.x - width / 2, base.y);
      ctx.lineTo(top.x, top.y);
      ctx.lineTo(base.x + width / 2, base.y);
      ctx.closePath(); ctx.fill();
    } else {
      const wpx = clamp(item.w * base.scale, 2, 130);
      const hpx = clamp(item.hgt * base.scale, 2, 90);
      ctx.fillStyle = '#d9c6a5';
      ctx.fillRect(base.x - wpx / 2, base.y - hpx, wpx, hpx);
      ctx.fillStyle = item.roof > 0.5 ? '#8a4a3a' : '#5d6b7d';
      ctx.beginPath();
      ctx.moveTo(base.x - wpx * 0.58, base.y - hpx);
      ctx.lineTo(base.x, base.y - hpx * 1.45);
      ctx.lineTo(base.x + wpx * 0.58, base.y - hpx);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,205,110,0.95)';
      const win = Math.max(1.2, wpx * 0.09);
      ctx.fillRect(base.x - wpx * 0.3, base.y - hpx * 0.62, win, win);
      ctx.fillRect(base.x + wpx * 0.18, base.y - hpx * 0.62, win, win);
    }
  }
  // Clouds as soft stacked ellipses, birds as little moving chevrons.
  for (const cloud of scenery.clouds) {
    const p = project(cloud.x + Math.sin(time * 0.01) * cloud.drift * 8, cloud.y, cloud.z);
    if (!p || p.depth > 9000) continue;
    const s = clamp(cloud.s * p.scale, 8, 340);
    ctx.fillStyle = 'rgba(255,248,238,0.78)';
    for (const [ox, oy, r] of [[0, 0, 0.5], [-0.42, 0.08, 0.36], [0.44, 0.06, 0.4], [0.1, -0.16, 0.34]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.4, s * r, s * r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(30,40,55,0.8)';
  ctx.lineWidth = 1.6;
  for (const bird of scenery.birds) {
    const a = time * 0.14 + bird.ph;
    const p = project(bird.cx + Math.cos(a) * bird.r, bird.cy + Math.sin(a) * bird.r, bird.z + Math.sin(time + bird.ph) * 8);
    if (!p || p.depth > 2600) continue;
    const flap = Math.sin(time * 7 + bird.ph * 4) * 4;
    const s = clamp(7 * p.scale, 2, 15);
    ctx.beginPath();
    ctx.moveTo(p.x - s, p.y - flap);
    ctx.lineTo(p.x, p.y);
    ctx.lineTo(p.x + s, p.y - flap);
    ctx.stroke();
  }
}

export function drawRing(ctx, project, ring, state, time) {
  // state: 'next' | 'later' | 'done'
  const centre = project(ring.x, ring.y, ring.z);
  if (!centre) return;
  const radius = ring.r * centre.scale;
  if (radius < 3) return;
  const colours = { next: '#ffb340', later: 'rgba(140,200,255,0.75)', done: 'rgba(120,230,160,0.5)' };
  ctx.save();
  ctx.shadowColor = colours[state];
  ctx.shadowBlur = state === 'next' ? 22 : 6;
  ctx.strokeStyle = colours[state];
  ctx.lineWidth = clamp(radius * 0.07, 2, 15);
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y, radius, radius * 0.94, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  // Lanterns around the rim.
  const lanterns = 10;
  for (let i = 0; i < lanterns; i++) {
    const a = (i / lanterns) * Math.PI * 2 + time * (state === 'next' ? 0.5 : 0.08);
    const lx = centre.x + Math.cos(a) * radius;
    const ly = centre.y + Math.sin(a) * radius * 0.94;
    ctx.fillStyle = state === 'done' ? '#9fe8b4' : '#ffd98a';
    ctx.beginPath(); ctx.arc(lx, ly, clamp(radius * 0.045, 1.4, 7), 0, Math.PI * 2); ctx.fill();
  }
  if (state === 'next') {
    ctx.fillStyle = '#fff2d8';
    ctx.font = `700 ${clamp(radius * 0.34, 13, 44)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(String(ring.id + 1), centre.x, centre.y + radius * 0.12);
  }
  ctx.restore();
}

export function drawDropBeacon(ctx, project, drop, time) {
  const base = project(drop.x, drop.y, drop.z);
  const top = project(drop.x, drop.y, drop.z + 190);
  if (!base || !top) return;
  const grad = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
  grad.addColorStop(0, 'rgba(255,170,60,0.85)');
  grad.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = clamp(9 * base.scale, 2, 26);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
  const r = clamp(80 * base.scale, 6, 180) * (1 + Math.sin(time * 3) * 0.06);
  ctx.strokeStyle = '#ffb340';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(base.x, base.y, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff2d8';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAIL DROP', base.x, base.y - r * 0.5);
}

export function drawParcel(ctx, project, parcel) {
  if (!parcel) return;
  const p = project(parcel.x, parcel.y, parcel.z);
  if (!p) return;
  const s = clamp(7 * p.scale, 3, 26);
  ctx.fillStyle = '#c98d4e';
  ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 0.8);
  ctx.strokeStyle = '#7a4d22';
  ctx.strokeRect(p.x - s / 2, p.y - s / 2, s, s * 0.8);
  if (!parcel.landed) {
    ctx.fillStyle = 'rgba(255,240,210,0.92)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - s * 1.15, s * 1.15, s * 0.42, 0, Math.PI, 0);
    ctx.fill();
  }
}

// The aeroplane herself, drawn big in the chase view and banking with the stick.
export function drawAircraft(ctx, w, h, plane, cockpit, time) {
  if (cockpit) return drawCockpit(ctx, w, h, plane, time);
  const cx = w / 2;
  const cy = h * 0.71 + Math.sin(time * 2.1) * 2 + plane.shake * Math.sin(time * 47) * 5;
  const s = Math.min(w, h) / 540;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.roll * 0.92);
  ctx.scale(s, s);
  // Tailplane and fin.
  ctx.fillStyle = '#b8452f';
  ctx.beginPath();
  ctx.moveTo(-58, 34); ctx.lineTo(58, 34); ctx.lineTo(44, 48); ctx.lineTo(-44, 48);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6, 30); ctx.lineTo(0, -34); ctx.lineTo(10, 30);
  ctx.closePath(); ctx.fillStyle = '#d4573b'; ctx.fill();
  ctx.fillStyle = '#f4e3c2';
  ctx.beginPath(); ctx.arc(2, -8, 7, 0, Math.PI * 2); ctx.fill();   // lantern roundel
  // Main wing with cream tips and lit lanterns.
  const wing = ctx.createLinearGradient(-215, 0, 215, 0);
  wing.addColorStop(0, '#e8d9b8'); wing.addColorStop(0.18, '#c94f36');
  wing.addColorStop(0.5, '#e0684a'); wing.addColorStop(0.82, '#c94f36');
  wing.addColorStop(1, '#e8d9b8');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(-218, 8); ctx.lineTo(-30, -14); ctx.lineTo(30, -14); ctx.lineTo(218, 8);
  ctx.lineTo(206, 30); ctx.lineTo(-206, 30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,210,120,0.95)';
  for (const x of [-196, -120, 120, 196]) {
    ctx.beginPath(); ctx.arc(x, 17, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath(); ctx.arc(-214, 14, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#59e39a';
  ctx.beginPath(); ctx.arc(214, 14, 6, 0, Math.PI * 2); ctx.fill();
  // Fuselage, spine and canopy.
  const body = ctx.createLinearGradient(0, -70, 0, 55);
  body.addColorStop(0, '#f0c9a0'); body.addColorStop(0.45, '#d97b52'); body.addColorStop(1, '#a83e2a');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -86);
  ctx.bezierCurveTo(27, -60, 30, -6, 22, 38);
  ctx.bezierCurveTo(14, 56, -14, 56, -22, 38);
  ctx.bezierCurveTo(-30, -6, -27, -60, 0, -86);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,244,214,0.9)';
  ctx.fillRect(-3, -82, 6, 128);
  const canopy = ctx.createLinearGradient(0, -58, 0, -6);
  canopy.addColorStop(0, '#bfe6ff'); canopy.addColorStop(1, '#2c5d84');
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.ellipse(0, -30, 16, 27, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath(); ctx.ellipse(-6, -42, 5, 11, -0.4, 0, Math.PI * 2); ctx.fill();
  // Propeller blur ahead of the nose.
  ctx.save();
  ctx.translate(0, -88);
  ctx.fillStyle = 'rgba(40,36,34,0.16)';
  ctx.beginPath(); ctx.ellipse(0, 0, 66, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(plane.propAngle) * 0.35);
  ctx.fillStyle = 'rgba(40,36,34,0.4)';
  ctx.beginPath(); ctx.ellipse(0, 0, 64, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#3a2e28';
  ctx.beginPath(); ctx.arc(0, -88, 8, 0, Math.PI * 2); ctx.fill();
  // Gear legs when down.
  if (plane.gear) {
    ctx.strokeStyle = '#2e2a28'; ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 34, 26); ctx.lineTo(side * 48, 58); ctx.stroke();
      ctx.fillStyle = '#1d1b1a';
      ctx.beginPath(); ctx.ellipse(side * 50, 64, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (plane.crashed) {
    ctx.fillStyle = 'rgba(60,55,52,0.55)';
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(Math.sin(time * 2 + i) * 26, -40 - i * 17 - (time * 22 + i * 13) % 34, 13 + i * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCockpit(ctx, w, h, plane, time) {
  const dashY = h * 0.78;
  ctx.save();
  // Nose and prop arc.
  ctx.fillStyle = '#c94f36';
  ctx.beginPath();
  ctx.moveTo(w * 0.42, dashY); ctx.quadraticCurveTo(w / 2, h * 0.6, w * 0.58, dashY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,36,34,0.28)';
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.arc(w / 2, h * 0.66, h * 0.17, 0, Math.PI * 2); ctx.stroke();
  // Panel with lit instruments.
  const panel = ctx.createLinearGradient(0, dashY, 0, h);
  panel.addColorStop(0, '#2b3442'); panel.addColorStop(1, '#141a24');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(0, dashY + 26);
  ctx.quadraticCurveTo(w / 2, dashY - 34, w, dashY + 26);
  ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  const gauge = (x, label, frac, colour) => {
    const y = dashY + h * 0.085, r = h * 0.052;
    ctx.fillStyle = '#0d1219';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8fa3ba'; ctx.lineWidth = 2; ctx.stroke();
    const a = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = colour; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); ctx.stroke();
    ctx.fillStyle = '#cfe0f2';
    ctx.font = `600 ${Math.max(10, h * 0.016)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y + r + 16);
  };
  gauge(w * 0.3, 'AIRSPEED', plane.speed / 120, '#ffd98a');
  gauge(w * 0.42, 'ALTITUDE', plane.z / 1600, '#9fd8ff');
  gauge(w * 0.58, 'FUEL', plane.fuel / 100, plane.fuel < 20 ? '#ff7a6a' : '#9fe8b4');
  gauge(w * 0.7, 'THROTTLE', plane.throttle, '#ffb340');
  // Yoke that moves with the stick.
  ctx.save();
  ctx.translate(w / 2, dashY + h * 0.1);
  ctx.rotate(plane.roll * 0.8);
  ctx.strokeStyle = '#0c0f14'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.055, 0); ctx.lineTo(w * 0.055, 0); ctx.stroke();
  ctx.restore();
  ctx.restore();
}

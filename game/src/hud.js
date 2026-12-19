// Instruments and screens: tapes, compass, minimap, title board and debrief.
import { CONTROLS, MISSIONS, compassName, gradeFor, headingDegrees } from './config.js';
import { currentTarget, targetLabel } from './missions.js';
import { altitudeAboveGround } from './aircraft.js';
import { riverCentreX } from './terrain.js';
import { clamp, formatTime, wrapAngle } from './random.js';

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(10,18,30,${alpha})`;
  ctx.strokeStyle = 'rgba(160,195,235,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, colour = '#eaf3ff', weight = 600, align = 'left') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, w, h, game, time) {
  const plane = game.plane;
  drawCompass(ctx, w, plane);
  drawTape(ctx, 26, h * 0.3, h * 0.36, plane.speed * 1.944, 'KT', 10, '#ffd98a');
  drawTape(ctx, w - 104, h * 0.3, h * 0.36, plane.z * 3.281, 'FT', 200, '#9fd8ff');
  drawReticle(ctx, w, h, plane);
  drawHorizon(ctx, w / 2, h - 118, plane);
  drawEnginePanel(ctx, w, h, plane);
  drawMissionPanel(ctx, w, game, time);
  drawMinimap(ctx, w, h, game);
  drawTargetMarker(ctx, w, h, game, time);
  drawWarnings(ctx, w, h, game, time);
}

function drawCompass(ctx, w, plane) {
  const cw = Math.min(520, w * 0.52), x = w / 2 - cw / 2;
  panel(ctx, x, 14, cw, 44, 0.5);
  const deg = headingDegrees(plane.heading);
  for (let d = -60; d <= 60; d += 5) {
    const heading = ((Math.round((deg + d) / 5) * 5) % 360 + 360) % 360;
    const px = w / 2 + d * (cw / 130);
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? '#eaf3ff' : 'rgba(190,215,245,0.5)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(px, 46); ctx.lineTo(px, major ? 32 : 38); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[heading] ?? String(heading / 10).padStart(2, '0');
      text(ctx, label, px, 28, 13, heading === 0 ? '#ffb340' : '#eaf3ff', 700, 'center');
    }
  }
  ctx.fillStyle = '#ffb340';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, 58); ctx.lineTo(w / 2 + 7, 58); ctx.lineTo(w / 2, 48);
  ctx.closePath(); ctx.fill();
  text(ctx, `${String(deg).padStart(3, '0')}° ${compassName(plane.heading)}`, w / 2, 78, 15, '#ffe2ae', 700, 'center');
}

function drawTape(ctx, x, y, height, value, unit, step, colour) {
  panel(ctx, x, y, 78, height, 0.48);
  const midY = y + height / 2;
  const pxPerUnit = height / (step * 7);
  const base = Math.round(value / step) * step;
  for (let v = base - step * 4; v <= base + step * 4; v += step) {
    if (v < 0) continue;
    const py = midY - (v - value) * pxPerUnit;
    if (py < y + 8 || py > y + height - 8) continue;
    ctx.strokeStyle = 'rgba(200,225,250,0.65)';
    ctx.beginPath(); ctx.moveTo(x + 52, py); ctx.lineTo(x + 68, py); ctx.stroke();
    text(ctx, String(Math.round(v)), x + 48, py + 4, 12, '#cfe0f2', 600, 'right');
  }
  ctx.fillStyle = 'rgba(8,14,24,0.92)';
  ctx.strokeStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 6, midY - 17, 66, 34, 6); ctx.fill(); ctx.stroke();
  text(ctx, String(Math.round(value)), x + 39, midY + 2, 19, colour, 800, 'center');
  text(ctx, unit, x + 39, midY + 14, 9, '#9fb8d4', 700, 'center');
}

function drawReticle(ctx, w, h, plane) {
  const cx = w / 2, cy = h / 2;
  ctx.strokeStyle = 'rgba(255,230,180,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 22, cy);
  ctx.moveTo(cx + 22, cy); ctx.lineTo(cx + 42, cy);
  ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 22);
  ctx.stroke();
  // Flight-path marker drifts with sink and bank.
  const fpmY = cy + clamp(-plane.verticalSpeed * 3.2, -70, 90);
  const fpmX = cx + Math.sin(plane.roll) * 26;
  ctx.strokeStyle = '#8fe3ff';
  ctx.beginPath(); ctx.arc(fpmX, fpmY, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(fpmX - 20, fpmY); ctx.lineTo(fpmX - 10, fpmY);
  ctx.moveTo(fpmX + 10, fpmY); ctx.lineTo(fpmX + 20, fpmY);
  ctx.stroke();
}

function drawHorizon(ctx, cx, cy, plane) {
  const r = 46;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = clamp(plane.pitch * 90, -40, 40);
  ctx.fillStyle = '#3d74b8';
  ctx.fillRect(-r - 8, -r - 8 + pitchPx, (r + 8) * 2, r + 8);
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(-r - 8, pitchPx, (r + 8) * 2, r + 8);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r, pitchPx); ctx.lineTo(r, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(180,210,245,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#ffb340'; ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 9, cy); ctx.lineTo(cx, cy + 7);
  ctx.lineTo(cx + 9, cy); ctx.lineTo(cx + 30, cy);
  ctx.stroke();
}

function bar(ctx, x, y, width, frac, colour, label, valueText) {
  text(ctx, label, x, y + 4, 11, '#a9c4e2', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 64, y - 6, width, 11, 5); ctx.fill();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.roundRect(x + 64, y - 6, width * clamp(frac, 0, 1), 11, 5); ctx.fill();
  text(ctx, valueText, x + 72 + width, y + 4, 11, '#eaf3ff', 700);
}

function drawEnginePanel(ctx, w, h, plane) {
  const x = 26, y = h - 132;
  panel(ctx, x, y, 292, 112, 0.55);
  bar(ctx, x + 14, y + 26, 150, plane.throttle, '#ffb340', 'THR', `${Math.round(plane.throttle * 100)}%`);
  bar(ctx, x + 14, y + 52, 150, plane.fuel / 100, plane.fuel < 20 ? '#ff7a6a' : '#9fe8b4', 'FUEL', `${Math.round(plane.fuel)}%`);
  bar(ctx, x + 14, y + 78, 150, plane.hull / 100, plane.hull < 45 ? '#ff7a6a' : '#8fe3ff', 'HULL', `${Math.round(plane.hull)}%`);
  const flags = [
    plane.gear ? 'GEAR ▼' : 'GEAR ▲',
    plane.flaps ? `FLAPS ${plane.flaps}` : 'FLAPS UP',
    `${plane.verticalSpeed >= 0 ? '+' : ''}${Math.round(plane.verticalSpeed * 196.85)} fpm`,
    `${plane.gLoad.toFixed(1)}g`,
  ].join('   ');
  text(ctx, flags, x + 14, y + 102, 12, plane.gear ? '#9fe8b4' : '#cfe0f2', 700);
}

function drawMissionPanel(ctx, w, game, time) {
  const state = game.missionState;
  const x = w - 356, y = 92;
  panel(ctx, x, y, 330, 92, 0.55);
  text(ctx, state.mission.name.toUpperCase(), x + 16, y + 26, 15, '#ffe2ae', 800);
  text(ctx, targetLabel(state), x + 16, y + 50, 14, '#eaf3ff', 600);
  const par = state.mission.parTime ? `par ${formatTime(state.mission.parTime)}` : 'no par';
  text(ctx, `${formatTime(state.elapsed)}   ·   ${par}   ·   bonus +${state.bonus}`, x + 16, y + 74, 13, '#a9c4e2', 600);
  if (state.message && time < state.messageUntil) {
    panel(ctx, w / 2 - 260, 108, 520, 40, 0.62);
    text(ctx, state.message, w / 2, 134, 17, '#ffe9bd', 700, 'center');
  }
}

function drawMinimap(ctx, w, h, game) {
  const size = 168, x = w - size - 26, y = h - size - 26;
  panel(ctx, x, y, size, size, 0.6);
  const scale = size / 9000;
  const toMap = (wx, wy) => [x + size / 2 + wx * scale, y + size / 2 - wy * scale];
  // River and runway.
  ctx.strokeStyle = 'rgba(110,180,230,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let wy = -4500; wy <= 4500; wy += 300) {
    const [mx, my] = toMap(riverCentreX(wy), wy);
    if (wy === -4500) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  }
  ctx.stroke();
  const [rx1, ry1] = toMap(0, -650), [rx2, ry2] = toMap(0, 650);
  ctx.strokeStyle = '#e8ecf2'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(rx1, ry1); ctx.lineTo(rx2, ry2); ctx.stroke();
  // Objectives.
  const state = game.missionState;
  const dots = state.rings.length ? state.rings : state.gates;
  dots.forEach((gate, i) => {
    const [mx, my] = toMap(gate.x, gate.y);
    ctx.fillStyle = gate.done ? '#7fe39a' : i === state.nextIndex ? '#ffb340' : 'rgba(150,205,255,0.8)';
    ctx.beginPath(); ctx.arc(mx, my, i === state.nextIndex ? 5 : 3.4, 0, Math.PI * 2); ctx.fill();
  });
  if (state.drop) {
    const [mx, my] = toMap(state.drop.x, state.drop.y);
    ctx.fillStyle = '#ffb340';
    ctx.fillRect(mx - 4, my - 4, 8, 8);
  }
  // The aeroplane, pointing her heading.
  const [px, py] = toMap(game.plane.x, game.plane.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(game.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, 'N', x + size / 2, y + 16, 12, '#ffe2ae', 800, 'center');
}

function drawTargetMarker(ctx, w, h, game, time) {
  const target = currentTarget(game.missionState, game.plane);
  if (!target) return;
  const plane = game.plane;
  const bearing = Math.atan2(target.x - plane.x, target.y - plane.y);
  const rel = wrapAngle(bearing - plane.heading);
  const dist = Math.hypot(target.x - plane.x, target.y - plane.y, target.z - plane.z);
  // Edge-of-screen arrow when the target is off the nose.
  const ax = w / 2 + Math.sin(rel) * w * 0.36;
  const ay = h * 0.3 - Math.cos(rel) * 30 + Math.sin(time * 3) * 4;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(rel);
  ctx.fillStyle = '#ffb340';
  ctx.beginPath();
  ctx.moveTo(0, -16); ctx.lineTo(11, 10); ctx.lineTo(0, 4); ctx.lineTo(-11, 10);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  text(ctx, `${Math.round(dist)} m`, ax, ay + 30, 13, '#ffe2ae', 700, 'center');
}

function drawWarnings(ctx, w, h, game, time) {
  const plane = game.plane;
  const warnings = [];
  if (plane.stalled) warnings.push(['STALL — nose down, power on', '#ff6a5a']);
  if (plane.fuel < 18 && plane.fuel > 0) warnings.push(['FUEL LOW', '#ffb340']);
  if (plane.fuel <= 0) warnings.push(['ENGINE OUT — glide her home', '#ff6a5a']);
  const agl = altitudeAboveGround(plane);
  if (agl < 90 && plane.verticalSpeed < -7 && !plane.onGround) warnings.push(['SINK RATE', '#ff6a5a']);
  if (agl < 55 && !plane.gear && !plane.onGround && plane.verticalSpeed < -2) warnings.push(['GEAR — press G', '#ffb340']);
  warnings.forEach(([msg, colour], i) => {
    if (Math.sin(time * 6) < -0.55 && colour === '#ff6a5a') return;
    panel(ctx, w / 2 - 210, h * 0.62 + i * 42, 420, 34, 0.66);
    text(ctx, msg, w / 2, h * 0.62 + i * 42 + 23, 16, colour, 800, 'center');
  });
}

// ---- Screens ---------------------------------------------------------------

export function titleLayout(w, h) {
  const cardW = Math.min(430, w * 0.4);
  return MISSIONS.map((mission, i) => ({
    mission,
    x: w * 0.055,
    y: h * 0.34 + i * (h * 0.115),
    w: cardW,
    h: h * 0.1,
  }));
}

export function drawTitle(ctx, w, h, time, hoverIndex) {
  const shadeGrad = ctx.createLinearGradient(0, 0, w * 0.72, 0);
  shadeGrad.addColorStop(0, 'rgba(7,14,26,0.82)');
  shadeGrad.addColorStop(1, 'rgba(7,14,26,0)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'LANTERN SKIES', w * 0.055, h * 0.16, Math.min(74, w * 0.058), '#fff3d8', 900);
  text(ctx, 'R I N G   R U N N E R', w * 0.058, h * 0.16 + 40, 20, '#ffb340', 800);
  text(ctx, 'One little aeroplane, one river valley, four evening sorties.', w * 0.058, h * 0.16 + 72, 16, '#cfe0f2', 500);
  titleLayout(w, h).forEach((card, i) => {
    panel(ctx, card.x, card.y, card.w, card.h, hoverIndex === i ? 0.78 : 0.58);
    if (hoverIndex === i) {
      ctx.strokeStyle = '#ffb340'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(card.x, card.y, card.w, card.h, 10); ctx.stroke();
    }
    text(ctx, card.mission.name, card.x + 18, card.y + 30, 19, '#ffe2ae', 800);
    wrapText(ctx, card.mission.blurb, card.x + 18, card.y + 54, card.w - 36, 15, '#d7e6f7');
  });
  const cx = w * 0.055;
  text(ctx, 'Pick a sortie — click or press 1–4', cx, h * 0.812, 15, '#ffe2ae', 700);
  CONTROLS.slice(0, 5).forEach(([key, what], i) => {
    text(ctx, key, cx, h * 0.845 + i * 20, 13, '#ffd98a', 700);
    text(ctx, what, cx + 168, h * 0.845 + i * 20, 13, '#cfe0f2', 500);
  });
}

function wrapText(ctx, str, x, y, maxWidth, size, colour) {
  ctx.font = `500 ${size}px ${FONT}`;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, ly, size, colour, 500);
      line = word; ly += size + 4;
    } else line = trial;
  }
  if (line) text(ctx, line, x, ly, size, colour, 500);
}

export function drawDebrief(ctx, w, h, game) {
  const state = game.missionState;
  const plane = game.plane;
  ctx.fillStyle = 'rgba(7,14,26,0.55)';
  ctx.fillRect(0, 0, w, h);
  const bw = Math.min(560, w * 0.86), bh = 430;
  const x = w / 2 - bw / 2, y = h / 2 - bh / 2;
  panel(ctx, x, y, bw, bh, 0.88);
  const title = plane.crashed ? 'The valley wins this one'
    : state.won ? 'Sortie complete' : 'Sortie over';
  text(ctx, title, w / 2, y + 58, 32, '#fff3d8', 900, 'center');
  text(ctx, state.mission.name, w / 2, y + 90, 16, '#ffb340', 700, 'center');
  text(ctx, String(state.score), w / 2, y + 168, 76, '#ffe2ae', 900, 'center');
  text(ctx, gradeFor(state.score), w / 2, y + 202, 18, '#eaf3ff', 700, 'center');
  const rows = [
    ['Time', formatTime(state.elapsed)],
    ['Fuel remaining', `${Math.round(plane.fuel)}%`],
    ['Hull', `${Math.round(plane.hull)}%`],
    ['Centre bonus', `+${state.bonus}`],
  ];
  if (plane.landingReport) {
    rows.push(['Touchdown', `${plane.landingReport.words} (${plane.landingReport.total}/100)`]);
  }
  if (state.parcel && state.parcel.miss !== null) {
    rows.push(['Parcel', `${Math.round(state.parcel.miss)} m from the beacon`]);
  }
  rows.forEach(([k, v], i) => {
    text(ctx, k, x + 56, y + 248 + i * 30, 15, '#a9c4e2', 600);
    text(ctx, v, x + bw - 56, y + 248 + i * 30, 15, '#eaf3ff', 700, 'right');
  });
  text(ctx, 'R — fly it again        Esc — sortie board', w / 2, y + bh - 26, 15, '#ffe2ae', 700, 'center');
}

export function drawPaused(ctx, w, h) {
  ctx.fillStyle = 'rgba(7,14,26,0.45)';
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'PAUSED', w / 2, h / 2, 44, '#fff3d8', 900, 'center');
  text(ctx, 'P to resume · Esc for the sortie board', w / 2, h / 2 + 40, 16, '#cfe0f2', 600, 'center');
}

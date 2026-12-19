// Lantern Skies — game loop, screens and the deterministic screenshot poses.
import { MISSIONS } from './config.js';
import { buildScenery } from './terrain.js';
import { newAircraft, stepAircraft } from './aircraft.js';
import { dropParcel, newMissionState, stepMission } from './missions.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  drawAircraft, drawDropBeacon, drawParcel, drawRing, drawRunway,
  drawScenery, drawSky, drawTerrain, makeCamera, projector,
} from './render.js';
import { drawDebrief, drawHud, drawPaused, drawTitle, titleLayout } from './hud.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const audio = createAudio();
const scenery = buildScenery();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const game = {
  screen: 'title',           // title | flying | paused | debrief
  plane: newAircraft(MISSIONS[0].start),
  missionState: newMissionState(MISSIONS[0]),
  cockpit: false,
  time: 0,
  attract: 0,
};

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
addEventListener('resize', resize);
resize();

function startMission(index) {
  const mission = MISSIONS[index];
  game.plane = newAircraft(mission.start);
  if (mission.kind === 'landing') { game.plane.gear = true; game.plane.flaps = 1; }
  game.missionState = newMissionState(mission);
  game.screen = 'flying';
  game.cockpit = false;
  status.textContent = `${mission.name}. ${mission.blurb}`;
  audio.start();
}

function windAt(time) {
  return {
    x: Math.sin(time * 0.13) * 2.6 + Math.sin(time * 0.71) * 1.1,
    y: Math.cos(time * 0.09) * 1.8,
  };
}

function update(dt) {
  game.time += dt;
  if (game.screen === 'title') {
    // Attract flight: a lazy circuit so the board sits over a living valley.
    game.attract += dt;
    const t = game.attract;
    game.plane.x = Math.sin(t * 0.045) * 1500;
    game.plane.y = -900 + Math.cos(t * 0.045) * 1500;
    game.plane.z = 520 + Math.sin(t * 0.11) * 60;
    game.plane.heading = Math.atan2(Math.cos(t * 0.045), -Math.sin(t * 0.045)) + Math.PI / 2;
    game.plane.roll = -0.32;
    game.plane.pitch = 0.02;
    game.plane.speed = 58;
    game.plane.propAngle += dt * 34;
    handleTitleInput();
    return;
  }
  if (input.consumePressed('Escape')) { game.screen = 'title'; return; }
  if (input.consumePressed('KeyP') && (game.screen === 'flying' || game.screen === 'paused')) {
    game.screen = game.screen === 'paused' ? 'flying' : 'paused';
  }
  if (game.screen === 'paused') return;
  if (input.consumePressed('KeyR')) {
    startMission(MISSIONS.indexOf(game.missionState.mission));
    return;
  }
  if (game.screen !== 'flying') return;

  if (input.consumePressed('KeyC')) game.cockpit = !game.cockpit;
  if (input.consumePressed('KeyM')) audio.toggleMute();
  if (input.consumePressed('KeyG') && !game.plane.onGround) game.plane.gear = !game.plane.gear;
  if (input.consumePressed('KeyF')) game.plane.flaps = (game.plane.flaps + 1) % 3;
  if (input.consumePressed('Space') || input.clicked) {
    if (dropParcel(game.missionState, game.plane)) audio.event('gate');
  }
  if (input.wheelThrottle) {
    game.plane.throttle = clamp(game.plane.throttle + input.wheelThrottle, 0, 1);
    input.wheelThrottle = 0;
  }

  const controls = input.sample();
  const events = stepAircraft(game.plane, controls, dt, windAt(game.time));
  const missionEvents = stepMission(game.missionState, game.plane, dt, game.time);
  for (const e of [...events, ...missionEvents]) {
    if (e !== 'stall' || Math.floor(game.time * 2) !== Math.floor((game.time - dt) * 2)) audio.event(e);
  }
  audio.update(game.plane, true);
  if (game.missionState.finished && (game.plane.crashed || game.plane.landed || game.missionState.won)) {
    game.screen = 'debrief';
    status.textContent = `Sortie over. Score ${game.missionState.score}.`;
  } else if (game.missionState.finished && game.missionState.mission.kind === 'post') {
    game.screen = 'debrief';
  }
}

function handleTitleInput() {
  for (let i = 0; i < MISSIONS.length; i++) {
    if (input.consumePressed(`Digit${i + 1}`)) { startMission(i); return; }
  }
  if (input.clicked) {
    const cards = titleLayout(innerWidth, innerHeight);
    const hit = cards.findIndex((c) =>
      input.clickX >= c.x && input.clickX <= c.x + c.w &&
      input.clickY >= c.y && input.clickY <= c.y + c.h);
    if (hit >= 0) startMission(hit);
  }
}

function render() {
  const w = innerWidth, h = innerHeight;
  const cam = makeCamera(game.plane, game.cockpit && game.screen !== 'title');
  const project = projector(cam, w, h);
  drawSky(ctx, w, h, cam, game.time);
  drawTerrain(ctx, w, h, project, cam);
  drawRunway(ctx, project, game.time);
  drawScenery(ctx, project, scenery, cam, game.time);
  const state = game.missionState;
  if (game.screen !== 'title') {
    const gates = state.rings.length ? state.rings : state.gates;
    gates.forEach((gate, i) => {
      drawRing(ctx, project, gate, gate.done ? 'done' : i === state.nextIndex ? 'next' : 'later', game.time);
    });
    if (state.drop && state.nextIndex >= state.gates.length) drawDropBeacon(ctx, project, state.drop, game.time);
    drawParcel(ctx, project, state.parcel);
  }
  drawAircraft(ctx, w, h, game.plane, game.cockpit && game.screen !== 'title', game.time);
  if (game.screen === 'title') {
    const cards = titleLayout(w, h);
    const hover = cards.findIndex((c) =>
      input.mouseX * w >= c.x && input.mouseX * w <= c.x + c.w &&
      input.mouseY * h >= c.y && input.mouseY * h <= c.y + c.h);
    drawTitle(ctx, w, h, game.time, hover);
  } else {
    drawHud(ctx, w, h, game, game.time);
    if (game.screen === 'paused') drawPaused(ctx, w, h);
    if (game.screen === 'debrief') drawDebrief(ctx, w, h, game);
  }
}

// Screenshot poses: real renders of this code, frozen at a chosen moment.
function poseForShot(name) {
  if (name === 'title') {
    game.screen = 'title';
    game.attract = 26;
    update(0.016);
    return;
  }
  if (name === 'play') {
    startMission(0);
    game.plane.x = -150; game.plane.y = -1980; game.plane.z = 448;
    game.plane.heading = 0.1; game.plane.roll = -0.24; game.plane.pitch = 0.05;
    game.plane.speed = 63; game.plane.throttle = 0.74; game.plane.fuel = 86;
    game.missionState.elapsed = 34;
    game.missionState.message = 'Ring 1 — centred +12';
    game.missionState.messageUntil = 999;
    game.time = 34;
    return;
  }
  if (name === 'landing') {
    startMission(2);
    game.cockpit = true;
    game.plane.x = 26; game.plane.y = -1180; game.plane.z = 150;
    game.plane.heading = 0.02; game.plane.roll = 0.06; game.plane.pitch = -0.04;
    game.plane.speed = 41; game.plane.throttle = 0.34; game.plane.fuel = 58;
    game.plane.verticalSpeed = -3.1;
    game.missionState.elapsed = 96;
    game.time = 96;
    return;
  }
  if (name === 'end') {
    startMission(0);
    game.plane.x = 8; game.plane.y = 260; game.plane.z = 21.2;
    game.plane.heading = 0.01; game.plane.roll = 0; game.plane.pitch = 0;
    game.plane.speed = 4; game.plane.throttle = 0; game.plane.fuel = 64;
    game.plane.gear = true; game.plane.landed = true; game.plane.onGround = true;
    game.plane.landingReport = { sink: 0.9, centreOffset: 4, speed: 37, total: 91, words: 'greased it — barely a chirp' };
    const state = game.missionState;
    state.rings.forEach((r) => { r.done = true; });
    state.nextIndex = state.rings.length;
    state.elapsed = 118; state.bonus = 74; state.score = 88;
    state.finished = true; state.won = true;
    game.screen = 'debrief';
    game.time = 118;
  }
}

if (shot) {
  poseForShot(shot);
  render();
  // Keep redrawing the frozen pose so headless capture gets a settled frame.
  setInterval(render, 120);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    update(dt);
    render();
    input.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

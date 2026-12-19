// Flight model: throttle, bank, stall, fuel, gear, flaps and honest landings.
import { WORLD } from './config.js';
import { groundAt, onRunway } from './terrain.js';
import { clamp, wrapAngle } from './random.js';

export function newAircraft(start) {
  return {
    x: start.x, y: start.y, z: start.z,
    heading: start.heading, pitch: 0.02, roll: 0,
    speed: start.speed, throttle: 0.62,
    fuel: 100, hull: 100, gear: false, flaps: 0,
    verticalSpeed: 0, gLoad: 1, stalled: false,
    onGround: false, crashed: false, landed: false,
    landingReport: null, propAngle: 0, shake: 0,
  };
}

// controls: { bank:-1..1, pitch:-1..1 (stick back = +), rudder, throttleDelta }
export function stepAircraft(plane, controls, dt, wind) {
  if (plane.crashed) return [];
  const events = [];
  const authority = clamp(plane.speed / 55, 0.25, 1.25);

  plane.throttle = clamp(plane.throttle + controls.throttleDelta * dt, 0, 1);
  const targetRoll = controls.bank * 1.05;
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.4 * authority);
  plane.pitch = clamp(plane.pitch + controls.pitch * dt * 0.85 * authority, -0.62, 0.55);
  if (Math.abs(controls.pitch) < 0.02) plane.pitch += (0.015 - plane.pitch) * dt * 0.35;

  // Coordinated turn from bank, plus a whisper of rudder.
  const turnRate = Math.tan(clamp(plane.roll, -1.2, 1.2)) * WORLD.gravity / Math.max(plane.speed, 18);
  plane.heading = wrapAngle(plane.heading + (turnRate + controls.rudder * 0.14) * dt);
  plane.gLoad = 1 / Math.max(0.35, Math.cos(plane.roll));

  // Energy: engine pushes, drag and gravity argue back.
  const flapDrag = plane.flaps * 0.16;
  const gearDrag = plane.gear ? 0.09 : 0;
  const drag = 0.00042 * plane.speed * plane.speed * (1 + flapDrag + gearDrag)
    + Math.abs(Math.sin(plane.roll)) * 0.55;
  const thrust = plane.fuel > 0 ? plane.throttle * 7.4 : 0;
  plane.speed += (thrust - drag - Math.sin(plane.pitch) * WORLD.gravity * 0.82) * dt;
  plane.speed = clamp(plane.speed, 0, WORLD.maxSpeed);

  const stall = WORLD.stallSpeed - plane.flaps * 4.5;
  plane.stalled = plane.speed < stall && !plane.onGround;
  if (plane.stalled) {
    plane.pitch -= dt * 0.55;                       // nose drops, as it should
    plane.roll += Math.sin(performance.now() / 130) * dt * 0.5;
    events.push('stall');
  }

  const climb = Math.sin(plane.pitch) * plane.speed
    - (plane.stalled ? 9 : 0)
    + (plane.speed > stall + 6 ? 0 : -2.2);
  plane.verticalSpeed = climb;
  const vx = Math.sin(plane.heading) * Math.cos(plane.pitch) * plane.speed + wind.x;
  const vy = Math.cos(plane.heading) * Math.cos(plane.pitch) * plane.speed + wind.y;
  plane.x += vx * dt;
  plane.y += vy * dt;
  plane.z += climb * dt;
  if (plane.z > WORLD.ceiling) { plane.z = WORLD.ceiling; plane.pitch = Math.min(plane.pitch, 0); }

  plane.fuel = Math.max(0, plane.fuel - dt * (0.14 + plane.throttle * 0.55));
  plane.propAngle += dt * (6 + plane.throttle * 46);
  plane.shake = Math.max(0, plane.shake - dt * 2.2);

  // Ground contact: landing, scraping or arriving all at once.
  const ground = groundAt(plane.x, plane.y);
  const gearHeight = plane.gear ? 3.2 : 1.4;
  if (plane.z <= ground + gearHeight) {
    const sink = -plane.verticalSpeed;
    const aligned = Math.abs(Math.sin(plane.heading)) < 0.24;   // roughly along the strip
    if (onRunway(plane.x, plane.y) && plane.gear && sink < 5.2 && plane.speed > 24 && aligned) {
      if (!plane.onGround) {
        plane.landingReport = gradeTouchdown(sink, plane.x, plane.speed);
        events.push('touchdown');
      }
      plane.onGround = true;
      plane.z = ground + gearHeight;
      plane.pitch += (0 - plane.pitch) * dt * 4;
      plane.roll += (0 - plane.roll) * dt * 4;
      plane.speed = Math.max(0, plane.speed - dt * (plane.throttle > 0.5 ? -2 : 7));
      if (plane.speed < 2.5 && plane.throttle < 0.25) { plane.landed = true; events.push('landed'); }
    } else if (sink < 3.4 && plane.speed < 40 && Math.abs(plane.roll) < 0.35) {
      // A rough field landing: survivable, expensive.
      plane.onGround = true;
      plane.z = ground + gearHeight;
      plane.hull -= dt * 6;
      plane.speed = Math.max(0, plane.speed - dt * 11);
      plane.shake = 0.7;
      if (plane.speed < 2) { plane.landed = true; events.push('landed-rough'); }
    } else {
      plane.crashed = true;
      plane.hull = 0;
      plane.z = ground + 1;
      events.push('crash');
    }
  } else if (plane.z > ground + gearHeight + 6) {
    plane.onGround = false;
  }
  return events;
}

export function gradeTouchdown(sink, centreOffset, speed) {
  const sinkScore = clamp(100 - Math.max(0, sink - 0.7) * 17, 0, 100);
  const centreScore = clamp(100 - Math.abs(centreOffset) * 3.4, 0, 100);
  const speedScore = clamp(100 - Math.abs(speed - 38) * 1.7, 0, 100);
  const total = Math.round(sinkScore * 0.5 + centreScore * 0.3 + speedScore * 0.2);
  const words = total >= 88 ? 'greased it — barely a chirp'
    : total >= 70 ? 'firm and honest'
    : total >= 50 ? 'arrived, mostly by aeroplane'
    : 'the runway filed a complaint';
  return { sink, centreOffset, speed, total, words };
}

export function altitudeAboveGround(plane) {
  return plane.z - groundAt(plane.x, plane.y);
}

// Sortie logic: rings in order, canyon gates plus a parcel, the check-ride landing.
import { postCourse, ringCourse } from './terrain.js';
import { clamp } from './random.js';

export function newMissionState(mission) {
  const state = {
    mission, elapsed: 0, score: 0, finished: false, won: false,
    message: '', messageUntil: 0, splits: [], parcel: null, parcelDropped: false,
    rings: [], gates: [], drop: null, nextIndex: 0, bonus: 0,
  };
  if (mission.kind === 'rings') state.rings = ringCourse();
  if (mission.kind === 'post') {
    const course = postCourse();
    state.gates = course.gates;
    state.drop = course.drop;
  }
  return state;
}

export function currentTarget(state, plane) {
  if (state.mission.kind === 'rings') return state.rings[state.nextIndex] || null;
  if (state.mission.kind === 'post') {
    return state.gates[state.nextIndex] || (state.parcelDropped ? null : state.drop);
  }
  if (state.mission.kind === 'landing') return { x: 0, y: -260, z: 60, r: 60 };
  return null;
}

export function targetLabel(state) {
  const kind = state.mission.kind;
  if (kind === 'rings') return state.nextIndex < state.rings.length
    ? `Ring ${state.nextIndex + 1} of ${state.rings.length}` : 'Course complete — land or press Esc';
  if (kind === 'post') {
    if (state.nextIndex < state.gates.length) return `Canyon gate ${state.nextIndex + 1} of ${state.gates.length}`;
    return state.parcelDropped ? 'Parcel away' : 'Drop the parcel on the beacon — Space';
  }
  if (kind === 'landing') return 'Land on runway 36 — gear G, flaps F';
  return 'Free flight — land anywhere gentle, Esc for the board';
}

function say(state, text, now) {
  state.message = text;
  state.messageUntil = now + 3.2;
}

// Returns event names for sound: 'ring', 'gate', 'parcel-hit', 'parcel-miss', 'win'.
export function stepMission(state, plane, dt, now) {
  const events = [];
  if (state.finished) return events;
  state.elapsed += dt;
  const kind = state.mission.kind;

  const checkGate = (gate, verb) => {
    const d = Math.hypot(plane.x - gate.x, plane.y - gate.y, plane.z - gate.z);
    if (d < gate.r) {
      gate.done = true;
      state.nextIndex += 1;
      const centreBonus = Math.round(clamp(14 - d * 0.22, 2, 14));
      state.bonus += centreBonus;
      state.splits.push(state.elapsed);
      say(state, `${verb} ${state.nextIndex} — centred +${centreBonus}`, now);
      events.push(verb === 'Ring' ? 'ring' : 'gate');
      return true;
    }
    return false;
  };

  if (kind === 'rings' && state.nextIndex < state.rings.length) {
    checkGate(state.rings[state.nextIndex], 'Ring');
    if (state.nextIndex >= state.rings.length) finish(state, plane, true, events, now);
  }
  if (kind === 'post') {
    if (state.nextIndex < state.gates.length) checkGate(state.gates[state.nextIndex], 'Gate');
    if (state.parcel && !state.parcel.landed) {
      const p = state.parcel;
      p.vz -= 9.81 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.z <= state.drop.z + 2) {
        p.landed = true;
        const miss = Math.hypot(p.x - state.drop.x, p.y - state.drop.y);
        p.miss = miss;
        if (miss < 120) {
          state.bonus += Math.round(clamp(30 - miss * 0.2, 6, 30));
          say(state, `Parcel delivered — ${Math.round(miss)} m from the beacon`, now);
          events.push('parcel-hit');
          finish(state, plane, true, events, now);
        } else {
          say(state, `Parcel lost in the pines — ${Math.round(miss)} m off. The post waits.`, now);
          events.push('parcel-miss');
          finish(state, plane, false, events, now);
        }
      }
    }
  }
  if (kind === 'landing' && plane.landed) {
    finish(state, plane, Boolean(plane.landingReport), events, now);
  }
  if (plane.crashed) finish(state, plane, false, events, now);
  if (plane.fuel <= 0 && plane.landed && kind !== 'free') finish(state, plane, false, events, now);
  return events;
}

export function dropParcel(state, plane) {
  if (state.mission.kind !== 'post' || state.parcelDropped) return false;
  if (state.nextIndex < state.gates.length) return false;
  state.parcelDropped = true;
  state.parcel = {
    x: plane.x, y: plane.y, z: plane.z - 3,
    vx: Math.sin(plane.heading) * plane.speed * 0.92,
    vy: Math.cos(plane.heading) * plane.speed * 0.92,
    vz: plane.verticalSpeed, landed: false, miss: null,
  };
  return true;
}

function finish(state, plane, won, events, now) {
  if (state.finished) return;
  state.finished = true;
  state.won = won;
  const par = state.mission.parTime || 240;
  const timeScore = clamp(46 - Math.max(0, state.elapsed - par * 0.55) * 0.24, 4, 46);
  const fuelScore = plane.fuel * 0.16;
  const hullScore = plane.hull * 0.14;
  const landingScore = plane.landingReport ? plane.landingReport.total * 0.34 : 0;
  state.score = won
    ? Math.round(clamp(timeScore + fuelScore + hullScore + state.bonus * 0.55 + landingScore, 5, 100))
    : Math.round(clamp(state.bonus * 0.4 + hullScore, 0, 41));
  say(state, won ? 'Sortie complete' : 'Sortie over', now);
  events.push(won ? 'win' : 'lose');
}

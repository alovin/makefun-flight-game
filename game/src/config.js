// Lantern Skies — shared constants and the four sorties on the board.
export const WORLD = {
  runwayHalfLength: 650,      // metres of tarmac each way from the threshold pair
  runwayHalfWidth: 23,
  ceiling: 2400,              // soft ceiling, metres
  stallSpeed: 27,             // m/s, clean wing
  maxSpeed: 118,
  gravity: 9.81,
};

export const MISSIONS = [
  {
    id: 'rings',
    name: '1 · Ring Run',
    blurb: 'Thread eight lantern rings over the valley before the fuel lamp complains.',
    kind: 'rings',
    parTime: 150,
    start: { x: 0, y: -2600, z: 420, heading: 0, speed: 58 },
  },
  {
    id: 'post',
    name: '2 · Canyon Post',
    blurb: 'Six low gates down the river canyon, then drop the mail parcel on the beacon.',
    kind: 'post',
    parTime: 190,
    start: { x: -1900, y: -3200, z: 520, heading: 0.35, speed: 55 },
  },
  {
    id: 'landing',
    name: '3 · Sunset Landing',
    blurb: 'Bring her home: gear down, gentle sink, centreline. Graded like a check ride.',
    kind: 'landing',
    parTime: 160,
    start: { x: 1500, y: -4200, z: 640, heading: -0.3, speed: 52 },
  },
  {
    id: 'free',
    name: '4 · Free Flight',
    blurb: 'No orders, full tanks. Buzz the town, chase the river, land when you like.',
    kind: 'free',
    parTime: 0,
    start: { x: 0, y: -1600, z: 500, heading: 0, speed: 60 },
  },
];

export const CONTROLS = [
  ['Mouse', 'steer — bank and pitch toward the pointer'],
  ['Wheel / Shift·Ctrl', 'throttle up / down'],
  ['← → or A D', 'bank left / right'],
  ['↑ ↓ or W S', 'nose down / up (stick)'],
  ['Q / E', 'rudder'],
  ['F', 'flaps      G  landing gear'],
  ['Space / Click', 'drop the mail parcel (Canyon Post)'],
  ['C', 'chase / cockpit camera'],
  ['P pause · M mute · R restart · Esc board', ''],
];

export const GRADE_BANDS = [
  [92, 'S — Postmaster of the Sky'],
  [78, 'A — Check-ride clean'],
  [60, 'B — Solid sortie'],
  [42, 'C — Brought her home'],
  [0, 'D — The valley keeps the change'],
];

export function gradeFor(score) {
  for (const [floor, label] of GRADE_BANDS) if (score >= floor) return label;
  return GRADE_BANDS[GRADE_BANDS.length - 1][1];
}

export function compassName(headingRad) {
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const deg = ((headingRad * 180 / Math.PI) % 360 + 360) % 360;
  return names[Math.round(deg / 45) % 8];
}

export function headingDegrees(headingRad) {
  return Math.round(((headingRad * 180 / Math.PI) % 360 + 360) % 360);
}

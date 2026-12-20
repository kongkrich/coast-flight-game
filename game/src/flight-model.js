// Coast Flight — the sheet of numbers.
//
// This file is the only place in the game that holds a figure worth naming. The aeroplane, the
// coast it flies over, the wind that shoves it around, the squall that bruises it, the four
// sorties it is asked to fly and the colours everything is painted in all live here, so the rest
// of the code can be read as behaviour instead of as arithmetic.
//
// The aeroplane's figures describe a real light aircraft: she cruises near 60 m/s, she stalls at
// 25 m/s, and she will not go much past 90 m/s even with everything she has.

/** One tick of the simulation, in seconds: sixty of them a second, whatever the display does. */
export const STEP = 1 / 60;

/** The size of the playfield in the game's own units. The renderer scales it to the window. */
export const FIELD = { width: 1280, height: 720 };

/** The aeroplane, in her own units. */
export const PLANE = {
  /** Nose to tail, in world units. */
  length: 26,
  /** Tip to tip, in world units. */
  span: 24,
  /** How much she weighs, in kilograms. */
  mass: 1150,
  /** The wing's area, in square metres. With the figures here she cruises at 60 m/s, stalls at
   *  25 m/s and tops out at 88 m/s with the throttle wide open. */
  wingArea: 19.68,
  /** How thick the air is at sea level, in kilograms per cubic metre. */
  density: 1.225,
  /** What the world pulls her down with, in metres per second squared. */
  gravity: 9.81,
  /** How hard the wing grabs at a given angle of attack. */
  liftSlope: 5.2,
  /** The best lift-over-drag the wing can manage. */
  maxLiftToDrag: 9.5,
  /** How much attitude the elevator commands, as a fraction of its authority: the elevator trims
   *  her out at a small angle, so a full pull is about fourteen degrees of nose up. */
  pitchTrim: 0.3,
  /** The angle of attack she is trimmed to, in radians: the one that balances her weight in
   *  level flight. The pilot's elevator works against this. */
  trimAlpha: 0.055,
  /** The angle of attack at which the wing gives up, in radians. */
  stallAngle: 0.29,
  /** How much lift is left after the stall, as a fraction of the best. */
  stallLiftFactor: 0.42,
  /** How much the drag grows with the angle of attack: the induced drag. */
  dragInduced: 4.5,
  /** The drag constant: how hard the air pushes back at a given speed. */
  dragConstant: 0.0683,
  /** How fast the nose swings with full elevator, in radians per second at low speed. */
  pitchRate: 0.62,
  /** How fast the nose swings with full elevator, in radians per second at high speed. */
  pitchRateFast: 0.34,
  /** How fast the nose yaws with full rudder, in radians per second. */
  yawRate: 0.42,
  /** How fast she rolls with full aileron, in radians per second. */
  rollRate: 1.5,
  /** How far the elevator travels for a second of holding the key. */
  controlRate: 3.2,
  /** How fast the controls spring back to centre once the key is let go. */
  controlReturn: 4.4,
  /** The ends of the elevator's travel. */
  elevatorMin: -1,
  elevatorMax: 1,
  /** The throttle's ceiling and its floor. */
  throttleMin: 0,
  throttleMax: 1,
  /** How much the throttle moves for a second of holding the key. */
  throttleRate: 0.75,
  /** What the engine drinks at full throttle, in kilograms per second. */
  fuelBurnMax: 0.42,
  /** What she carries at the start of a sortie, in kilograms. */
  fuelStart: 42,
  /** What a hanging gear costs on top of that, per second. */
  gearFuelCost: 0.06,
  /** How much extra drag the gear adds, as a fraction of the base drag. */
  gearDragFactor: 0.16,
  /** The stall speed, in metres per second: below it the wing cannot hold her up. */
  stallSpeed: 26,
  /** The speed she glides best at, in metres per second. */
  bestGlideSpeed: 44,
  /** The most she can do in level flight. */
  maxSpeed: 92,
};

/** What the engine makes at full throttle and sea level, in newtons. */
export const THRUST_MAX = 6400;

/** The coast she flies over. */
export const WORLD = {
  /** How far ahead the ground is built, in metres. */
  viewDistance: 5200,
  /** How high the hills stand above the sea, in metres. */
  relief: 260,
  /** The wavelength of the big hills, in metres. */
  hillWavelength: 1900,
  /** The wavelength of the small hills, in metres. */
  hillWavelengthFine: 620,
  /** How high the small hills stand, in metres. */
  reliefFine: 52,
  /** How much the sea's level changes over the whole coast, in metres. */
  seaSlope: 18,
  /** How many runway strips the coast holds. */
  runwayCount: 3,
};

/** The wind, in metres per second: a slow headwind and a slow crosswind, both of them shifting
 *  with the hour and the place, so the pilot is always correcting for something. */
export const WIND = {
  /** The worst of the headwind, in metres per second. */
  headMax: 4.5,
  /** The worst of the crosswind, in metres per second. */
  crossMax: 1.6,
  /** How long the wind takes to swing from one side to the other, in hours. */
  period: 90,
  /** How much the wind changes over the ground, in metres per second per kilometre. */
  gradient: 0.7,
};

/** The weather: a band of squall lying across the coast, its strength taken from where it is. */
export const WEATHER = {
  /** How wide the squall is, in metres along the coast. */
  width: 2600,
  /** How bad the worst of it is, as a fraction of the wind's maximum. */
  severity: 0.75,
  /** What a second in the worst of it costs the airframe, as a fraction of it. */
  damage: 0.0055,
  /** The airframe's health when the sortie starts. */
  integrity: 1,
};

/** How bad the squall is at a distance along the coast: nothing, then the worst of it, then nothing. */
export function squallSeverity(z) {
  const middle = 7400;
  const d = Math.abs(z - middle) / WEATHER.width;
  if (d >= 1) return 0;
  // A smooth hump, so the aircraft meets it gradually and the middle of it is the worst of it.
  const shape = Math.cos(d * Math.PI * 0.5);
  return shape * shape * WEATHER.severity;
}

/** The sorties, in the order they are flown. */
export const MISSIONS = [
  {
    id: 'departure',
    name: 'Departure',
    brief: 'Take off from the strip, climb to 300 m and hold it.',
    goal: 'reach 300 m',
  },
  {
    id: 'ring',
    name: 'Target Ring',
    brief: 'Fly through the three target rings, in order.',
    goal: 'fly through 3 rings',
  },
  {
    id: 'circuit',
    name: 'Circuit',
    brief: 'Fly the circuit: past the beacon, then back to the strip.',
    goal: 'complete the circuit',
  },
  {
    id: 'landing',
    name: 'Landing',
    brief: 'Land on the strip: on the centreline, under 4 m/s down, on the wheels.',
    goal: 'land safely',
  },
];

/** The palette: a dawn over water, with dark hills behind it. */
export const PALETTE = {
  skyTop: '#2b4a7a',
  skyMid: '#5d86b8',
  skyLow: '#e8a870',
  sea: '#2c4d70',
  seaShallow: '#3d6a90',
  hillFar: '#4a6178',
  hillNear: '#33485c',
  ground: '#4e6440',
  strip: '#4a4f56',
  stripEdge: '#c8c2a8',
  plane: '#d8dde3',
  planeTrim: '#c8442f',
  cockpit: '#1e2530',
  glass: '#7fb3d5',
  hud: '#7ef0b0',
  hudWarn: '#ffb648',
  hudBad: '#ff5a52',
  panel: '#10141b',
  text: '#eef3f8',
  muted: '#8fa0b4',
  ring: '#ffd166',
  ringDone: '#7ef0b0',
  beacon: '#ff5a52',
};

/** The font stack: only fonts a browser already owns, so nothing is fetched over the network. */
export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** The monospace stack, for the instrument readouts. */
export const MONO = 'ui-monospace, "Cascadia Mono", "Consolas", monospace';

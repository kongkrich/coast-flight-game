// The missions: what the aircraft is being asked to do, and whether it did it.
//
// Each mission has a goal the pilot can see in the world (a height, a set of rings, a circuit) and
// a check that reads the aircraft's own state. A mission ends when its goal is met or when the
// sortie goes wrong.

import { MISSIONS, PLANE } from './flight-model.js';

/** How long a mission may run before the sortie is called off, in seconds. */
const MISSION_LIMIT = 420;

/** The sortie: the aircraft, the mission, and everything the mission has recorded. */
export function createSortie(world) {
  return {
    world,
    /** The index of the mission being flown. */
    mission: 0,
    /** How the sortie is going: 'briefing', 'flying' or 'done'. */
    phase: 'briefing',
    /** The seconds flown so far in this mission. */
    time: 0,
    /** The seconds the whole sortie has taken. */
    totalTime: 0,
    /** The number of missions completed. */
    completed: 0,
    /** Whether the sortie ended in a crash. */
    crashed: false,
    /** Why it ended. */
    crashReason: '',
    /** The score the sortie has earned. */
    score: 0,
    /** The best height reached in this mission. */
    peakHeight: 0,
    /** The rings passed, by their id. */
    ringsPassed: 0,
    /** Whether the circuit's beacon has been reached. */
    beaconReached: false,
    /** The furthest point along the world reached. */
    furthestZ: 0,
    /** The mission log: one line per event worth showing. */
    log: [],
  };
}

/** Write a line to the sortie's log, keeping the last few. */
function note(sortie, text) {
  sortie.log.push(text);
  if (sortie.log.length > 4) sortie.log.shift();
}

/** Begin the next mission. */
export function startMission(sortie) {
  sortie.phase = 'briefing';
  sortie.time = 0;
  sortie.peakHeight = 0;
  sortie.ringsPassed = 0;
  sortie.beaconReached = false;
  sortie.mission = Math.min(sortie.mission, MISSIONS.length - 1);
}

/** The mission the sortie is on. */
export function currentMission(sortie) {
  return MISSIONS[sortie.mission];
}

/** The departure: the aircraft is up and holding height over the coast. */
function departureDone(sortie, plane) {
  if (plane.y > 300 && plane.speed > 25) {
    note(sortie, 'Departure complete: through 300 m.');
    return true;
  }
  return false;
}

/** The rings: the aircraft is through all three of them. */
function ringsDone(sortie, plane) {
  const rings = sortie.world.rings;
  for (let i = 0; i < rings.length; i += 1) {
    const ring = rings[i];
    if (ring.passed) continue;
    const dz = plane.z - ring.z;
    const dx = plane.x - ring.x;
    const dy = plane.y - ring.y;
    // The aircraft is through the ring when it crosses the ring's plane near its centre.
    const across = Math.hypot(dx, dy * 1.3);
    if (Math.abs(dz) < ring.radius * 0.8 && across < ring.radius) {
      ring.passed = true;
      sortie.ringsPassed += 1;
      note(sortie, `Ring ${sortie.ringsPassed} of ${rings.length} taken.`);
    }
  }
  if (sortie.ringsPassed >= 3) {
    note(sortie, 'All three rings taken.');
    return true;
  }
  return false;
}

/** The circuit: past the beacon, then back over the strip it came from. */
function circuitDone(sortie, plane) {
  const strips = sortie.world.strips;
  const first = strips[0];
  const second = strips[1];
  if (!sortie.beaconReached && plane.z > first.z + 1800) {
    sortie.beaconReached = true;
    note(sortie, 'Beacon passed: turn back for the strip.');
  }
  if (sortie.beaconReached && Math.abs(plane.z - first.z) < 300 && Math.abs(plane.x) < 200 && plane.y < first.height + 400) {
    note(sortie, 'Circuit complete: back over the strip.');
    return true;
  }
  if (second && Math.abs(plane.z - second.z) < 60) {
    note(sortie, 'Turn now: you are at the far strip.');
  }
  return false;
}

/** The landing: the aircraft is on the ground, on its wheels. */
function landingDone(sortie, plane) {
  if (plane.onGround) {
    note(sortie, 'Landed. Wheels down, on the strip.');
    return true;
  }
  // A landing that goes wrong ends the sortie, not the mission: the pilot gets another attempt.
  return false;
}

/** The check each mission's goal gets, in the order the missions are flown. */
const GOALS = {
  departure: departureDone,
  ring: ringsDone,
  circuit: circuitDone,
  landing: landingDone,
};

/**
 * Read the aircraft's state against the mission's goal. Returns true when the mission is done.
 */
export function checkMission(sortie, plane) {
  const mission = currentMission(sortie);
  sortie.time += 1 / 60;
  sortie.totalTime += 1 / 60;
  sortie.peakHeight = Math.max(sortie.peakHeight, plane.y);
  sortie.furthestZ = Math.max(sortie.furthestZ, plane.z);

  const goal = GOALS[mission.id];
  if (goal && goal(sortie, plane)) return true;

  // The squall's damage is the pressure of the sortie: fly carelessly in it and the airframe gives up.
  if (plane.integrity <= 0.02) {
    sortie.crashed = true;
    sortie.crashReason = 'The airframe gave up';
    return true;
  }
  // The fuel and the stall are the pressure of the sortie.
  if (plane.fuel <= 0 && plane.speed < 20) {
    sortie.crashed = true;
    sortie.crashReason = 'Out of fuel';
    return true;
  }
  if (sortie.time > MISSION_LIMIT) {
    sortie.crashed = true;
    sortie.crashReason = 'Out of time';
    return true;
  }
  return false;
}

/** The score the sortie has earned, from what it did. */
export function sortieScore(sortie, plane) {
  let score = sortie.completed * 1000;
  score += Math.round(Math.max(0, sortie.peakHeight - 300) * 4);
  score += sortie.ringsPassed * 250;
  score += Math.round(sortie.totalTime * 5);
  if (!sortie.crashed) score += 2000;
  if (plane.gear) score += 150;
  return score;
}

/** The best speed the aircraft can settle at, for the HUD's speed tape. */
export const VNE = PLANE.maxSpeed;

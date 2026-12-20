// Flight model, sortie state and mission logic for the ER-9 Petrel amphibian.
import { PLANE, clamp, wrapAngle } from './config.js';
import { CHECKPOINTS, SITES, RINGS, terrainHeightAt, isOverRunway, distanceTo, RUNWAY } from './world.js';

export function createSortie(checkpointIndex = 1) {
  for (const ring of RINGS) ring.done = false;
  const cp = CHECKPOINTS[checkpointIndex];
  const site = SITES[cp.site];
  const heading = Math.atan2(site.x - 0, site.z - 0) * 0 + approachHeading(cp, site);
  const state = {
    checkpoint: checkpointIndex,
    title: cp.title,
    brief: cp.brief,
    light: cp.light,
    x: site.x - Math.sin(heading) * cp.back,
    z: site.z - Math.cos(heading) * cp.back,
    alt: cp.alt,
    heading,
    pitch: 0,
    bank: 0,
    speed: cp.speed,
    throttle: 0.62,
    verticalSpeed: 0,
    fuel: 720,
    hull: 100,
    water: cp.water,
    cargo: cp.cargo,
    flaps: checkpointIndex === 4,
    gear: checkpointIndex === 4,
    cockpit: false,
    paused: false,
    over: false,
    won: false,
    message: cp.brief,
    messageTimer: 7,
    score: 0,
    rescued: 0,
    ringsThreaded: 0,
    firesDoused: 0,
    kitsDropped: 0,
    time: 0,
    wind: 9,
    gust: 0,
    scooping: false,
    dropping: 0,
    dropKind: '',
    landed: false,
    stall: false,
    warning: '',
    objective: objectiveFor(checkpointIndex),
    pendingNext: -1,
    pendingTimer: 0,
    particles: [],
    log: [`Checkpoint ${cp.key}: ${cp.title}`],
  };
  return state;
}
function approachHeading(cp, site) {
  if (cp.site === 'runway') return RUNWAY.heading;
  if (cp.site === 'villageFire') return Math.atan2(site.x - 1900, site.z - 2400);
  if (cp.site === 'ashRing') return Math.atan2(site.x - 3000, site.z - 3800);
  if (cp.site === 'raft') return Math.atan2(site.x - -600, site.z - -7600);
  return Math.atan2(site.x - 200, site.z - 300);
}
export function objectiveFor(index) {
  const names = ['scoopBay', 'villageFire', 'ashRing', 'raft', 'runway'];
  return SITES[names[index]];
}
export function applyCheckpoint(state, index) {
  const fresh = createSortie(index);
  fresh.score = state.score;
  fresh.rescued = state.rescued;
  fresh.cockpit = state.cockpit;
  Object.assign(state, fresh);
  return state;
}
export function updateFlight(state, input, dt) {
  if (state.paused || state.over) return state;
  state.time += dt;
  if (state.pendingNext >= 0) {
    state.pendingTimer -= dt;
    if (state.pendingTimer <= 0) {
      const next = state.pendingNext;
      const keep = { score: state.score, rescued: state.rescued, cockpit: state.cockpit, firesDoused: state.firesDoused, kitsDropped: state.kitsDropped, ringsThreaded: state.ringsThreaded };
      applyCheckpoint(state, next);
      Object.assign(state, keep);
      say(state, `Next rescue: ${state.title}. ${state.brief}`);
    }
  }
  state.messageTimer = Math.max(0, state.messageTimer - dt);
  state.dropping = Math.max(0, state.dropping - dt);
  const targetBank = clamp(input.roll, -1, 1) * 0.92;
  state.bank += (targetBank - state.bank) * Math.min(1, dt * 4.2);
  const turnRate = Math.tan(state.bank) * 9.81 / Math.max(28, state.speed * 0.514);
  state.heading = wrapAngle(state.heading + turnRate * dt * 2.1);
  const targetPitch = clamp(input.pitch, -1, 1) * 0.34;
  state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 3.4);
  state.throttle = clamp(state.throttle + input.throttle * dt * 0.55, 0, 1);
  const drag = state.flaps ? 16 : 0;
  const gearDrag = state.gear ? 7 : 0;
  const accel = (state.throttle - 0.42) * 26 - state.pitch * 34 - drag * 0.22 - gearDrag * 0.18;
  state.speed = clamp(state.speed + accel * dt, 34, PLANE.maxKnots);
  state.stall = state.speed < PLANE.stallKnots + (state.flaps ? -7 : 0);
  if (state.stall) state.pitch -= dt * 0.5;
  const climb = Math.sin(state.pitch) * state.speed * 0.514 * 1.9 + (state.throttle - 0.5) * 7;
  state.verticalSpeed = state.landed ? 0 : climb;
  state.alt = clamp(state.alt + state.verticalSpeed * dt, 8, PLANE.ceilingFeet / 3.281);
  state.gust = Math.sin(state.time * 0.7) * 3.2 + Math.sin(state.time * 2.3) * 1.4;
  const groundSpeed = state.speed * 0.514 * 4.1 * (state.landed ? 0.25 : 1);
  state.x += Math.sin(state.heading) * groundSpeed * dt + state.gust * dt * 0.7;
  state.z += Math.cos(state.heading) * groundSpeed * dt;
  state.fuel = Math.max(0, state.fuel - dt * (0.55 + state.throttle * 1.5));
  updateRescueSystems(state, dt);
  checkTerrainAndLanding(state, dt);
  state.warning = warningFor(state);
  return state;
}
function updateRescueSystems(state, dt) {
  const ground = terrainHeightAt(state.x, state.z);
  const overWater = ground < 4;
  state.scooping = overWater && state.alt < 42 && state.speed > 62 && state.speed < 118 && state.water < PLANE.waterLitres;
  if (state.scooping) {
    state.water = Math.min(PLANE.waterLitres, state.water + dt * 620);
    state.score += dt * 4;
    if (state.water >= PLANE.waterLitres && state.checkpoint === 0) completeCheckpoint(state, 'Tank full. The village fire is waiting.');
    spawnSpray(state, 5);
  }
  for (const ring of RINGS) {
    const d = Math.hypot(ring.x - state.x, ring.z - state.z, ring.alt - state.alt);
    if (d < ring.radius && !ring.done) {
      ring.done = true;
      state.ringsThreaded += 1;
      state.score += 350;
      say(state, `Ring threaded clean. ${state.ringsThreaded} of ${RINGS.length} ash rings.`);
      if (state.checkpoint === 2) state.objective = SITES.supplyZone;
    }
  }
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    p.alt += p.vy * dt;
    p.vy -= (p.kind === 'water' ? 22 : 3) * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}
function checkTerrainAndLanding(state, dt) {
  const ground = terrainHeightAt(state.x, state.z);
  const runwayHere = isOverRunway(state.x, state.z);
  const floor = runwayHere ? RUNWAY.elevation : ground;
  if (state.alt <= floor + 9) {
    const gentle = Math.abs(state.verticalSpeed) < 9 && state.speed < 112 && Math.abs(state.bank) < 0.35;
    if (runwayHere && state.gear && gentle) {
      state.alt = floor + 9;
      state.landed = true;
      state.speed = Math.max(0, state.speed - dt * 26);
      if (state.checkpoint === 4 && state.speed < 34) completeCheckpoint(state, 'Touchdown on runway 04. Refuelled, patched, ready again.');
      else say(state, 'On the strip. Fuel and hull crews are rolling.');
      state.fuel = Math.min(PLANE.tankLitres, state.fuel + dt * 130);
      state.hull = Math.min(100, state.hull + dt * 9);
    } else if (ground < 4 && gentle && state.speed < 96) {
      state.alt = Math.max(14, state.alt);
      say(state, 'Hull kissing the swell. Scoop doors open.');
    } else if (!state.landed) {
      state.hull -= 26;
      state.alt = floor + 46;
      state.pitch = Math.abs(state.pitch) * 0.4;
      say(state, state.hull > 0 ? 'Hard contact. Hull damage logged, climb away.' : 'The Petrel settles into the ash. Press R to fly again.');
      if (state.hull <= 0) { state.over = true; state.won = false; }
    }
  } else if (state.alt > floor + 60) {
    state.landed = false;
  }
  if (state.fuel <= 0) say(state, 'Fuel exhausted. Glide for the strip or the sea.');
}
function warningFor(state) {
  if (state.stall) return 'STALL — nose down, throttle up';
  const groundBelow = terrainHeightAt(state.x, state.z);
  if (groundBelow > 24 && state.alt < groundBelow + 90 && !state.landed) return 'TERRAIN — climb';
  if (state.fuel < 110) return 'LOW FUEL — runway 04';
  if (state.hull < 38) return 'HULL CRITICAL — land gently';
  if (state.scooping) return 'SCOOPING — hold her steady';
  return '';
}
export function releaseLoad(state) {
  if (state.over || state.paused) return;
  if (state.water >= 500) {
    const litres = state.water;
    state.water = 0;
    state.dropping = 1.6;
    state.dropKind = 'water';
    spawnWater(state, 90);
    const d = distanceTo(SITES.villageFire, state);
    if (d < 980) {
      state.firesDoused += 1;
      state.rescued += 14;
      state.score += 900 + Math.round(litres / 4);
      completeCheckpoint(state, 'Water on the fire line. Tern Village breathes again.');
    } else {
      state.score += 120;
      say(state, 'Water away. The fire line wants a closer pass.');
    }
    return;
  }
  if (state.cargo > 0) {
    state.cargo -= 1;
    state.kitsDropped += 1;
    state.dropping = 1.2;
    state.dropKind = 'kit';
    spawnKit(state);
    const pad = distanceTo(SITES.supplyZone, state);
    const raft = distanceTo(SITES.raft, state);
    if (raft < 850) {
      state.rescued += 6;
      state.score += 850;
      completeCheckpoint(state, 'Kit splashes beside the raft. Six souls wave back.');
    } else if (pad < 950) {
      state.rescued += 9;
      state.score += 750;
      completeCheckpoint(state, 'Supply kit on the relief pad. Medics are moving.');
    } else {
      state.score += 90;
      say(state, 'Kit away under canopy. Aim for the lit pad or raft flare.');
    }
    return;
  }
  say(state, 'Nothing to drop. Scoop water or land for cargo.');
}
function completeCheckpoint(state, text) {
  say(state, text);
  state.log.push(text);
  if (state.checkpoint >= 4) {
    state.over = true;
    state.won = true;
    state.score += 1200;
  } else if (state.pendingNext < 0) {
    state.pendingNext = state.checkpoint + 1;
    state.pendingTimer = 4.5;
    say(state, text);
  }
}
export function say(state, text) {
  state.message = text;
  state.messageTimer = 6;
}
function spawnSpray(state, count) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({ kind: 'spray', x: state.x, z: state.z, alt: 8, vx: (Math.random() - 0.5) * 22, vz: (Math.random() - 0.5) * 22, vy: 16 + Math.random() * 20, life: 0.9 });
  }
}
function spawnWater(state, count) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({ kind: 'water', x: state.x + (Math.random() - 0.5) * 30, z: state.z + (Math.random() - 0.5) * 30, alt: state.alt - 8, vx: Math.sin(state.heading) * state.speed * 0.4, vz: Math.cos(state.heading) * state.speed * 0.4, vy: -4 - Math.random() * 8, life: 2.6 });
  }
}
function spawnKit(state) {
  state.particles.push({ kind: 'kit', x: state.x, z: state.z, alt: state.alt - 10, vx: 0, vz: 0, vy: -9, life: 5 });
}
export function objectiveDistance(state) {
  return distanceTo(state.objective, state);
}
export function objectiveBearing(state) {
  return Math.atan2(state.objective.x - state.x, state.objective.z - state.z);
}

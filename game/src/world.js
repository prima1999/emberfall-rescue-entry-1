// The Emberfall archipelago: islands, a volcano, villages, boats and rescue sites.
import { seededRandom } from './config.js';

export const ISLANDS = [
  { name: 'Kala Home Strip', x: 0, z: 0, radius: 1500, height: 90, kind: 'home', hue: 96 },
  { name: 'Mount Emberfall', x: 5200, z: 6800, radius: 2300, height: 980, kind: 'volcano', hue: 28 },
  { name: 'Tern Village', x: 3600, z: 4300, radius: 1250, height: 150, kind: 'village', hue: 112 },
  { name: 'Ashen Cay', x: -4200, z: 5600, radius: 1100, height: 210, kind: 'ash', hue: 44 },
  { name: 'Palm Sisters', x: -5600, z: -1800, radius: 1350, height: 120, kind: 'palm', hue: 128 },
  { name: 'Gull Rock', x: 6400, z: -2600, radius: 950, height: 260, kind: 'rock', hue: 70 },
  { name: 'Lantern Atoll', x: 1200, z: -6200, radius: 1600, height: 70, kind: 'atoll', hue: 150 },
  { name: 'Smoke Reef', x: -1800, z: 9800, radius: 900, height: 180, kind: 'ash', hue: 36 },
];
export const RUNWAY = { x: 0, z: 0, heading: 0.35, length: 1500, width: 90, elevation: 46 };
export const SITES = {
  scoopBay: { name: 'Scoop Bay', x: 1500, z: 2600, alt: 25 },
  villageFire: { name: 'Tern Village fire line', x: 3600, z: 4300, alt: 260 },
  ashRing: { name: 'Ash-cloud supply ring', x: 4550, z: 5650, alt: 720 },
  supplyZone: { name: 'Tern relief pad', x: 3350, z: 4050, alt: 180 },
  raft: { name: 'Night raft, Lantern Atoll', x: 900, z: -5200, alt: 60 },
  runway: { name: 'Kala Home Strip runway 04', x: 0, z: 0, alt: 70 },
};
export const BOATS = [
  { name: 'FV Brine', x: 1850, z: 2950, heading: 0.8, hue: '#e4572e' },
  { name: 'MV Lantern', x: -900, z: -4300, heading: 2.4, hue: '#f2c14e' },
  { name: 'SS Petrel', x: 5600, z: -900, heading: -0.6, hue: '#4ea5d9' },
  { name: 'FV Ashling', x: -3300, z: 7200, heading: 1.7, hue: '#9bc53d' },
];
export const RINGS = [
  { x: 4550, z: 5650, alt: 720, radius: 150 },
  { x: 4100, z: 5000, alt: 620, radius: 140 },
  { x: 3650, z: 4450, alt: 430, radius: 130 },
];
export function islandTrees(island) {
  const rand = seededRandom(Math.abs(Math.round(island.x * 3 + island.z * 7)) + 41);
  const trees = [];
  const count = island.kind === 'volcano' ? 90 : 150;
  for (let i = 0; i < count; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.sqrt(rand()) * island.radius * 0.86;
    trees.push({ dx: Math.cos(angle) * dist, dz: Math.sin(angle) * dist, size: 14 + rand() * 26, lean: rand() - 0.5 });
  }
  return trees;
}
export function villageHouses(island) {
  const rand = seededRandom(9182 + Math.round(island.x));
  const houses = [];
  for (let i = 0; i < 42; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = 180 + rand() * island.radius * 0.55;
    houses.push({ dx: Math.cos(angle) * dist, dz: Math.sin(angle) * dist, w: 34 + rand() * 30, roof: rand() });
  }
  return houses;
}
export function terrainHeightAt(x, z) {
  let height = 0;
  for (const island of ISLANDS) {
    const d = Math.hypot(x - island.x, z - island.z);
    if (d < island.radius) {
      const t = 1 - d / island.radius;
      const cone = island.kind === 'volcano' ? Math.pow(t, 1.35) : Math.pow(t, 0.72);
      height = Math.max(height, island.height * cone);
    }
  }
  return height;
}
export function isOverRunway(x, z) {
  const dx = x - RUNWAY.x;
  const dz = z - RUNWAY.z;
  const along = dx * Math.sin(RUNWAY.heading) + dz * Math.cos(RUNWAY.heading);
  const across = dx * Math.cos(RUNWAY.heading) - dz * Math.sin(RUNWAY.heading);
  return Math.abs(along) < RUNWAY.length / 2 && Math.abs(across) < RUNWAY.width / 2;
}
export function distanceTo(site, plane) {
  return Math.hypot(site.x - plane.x, site.z - plane.z, (site.alt || 0) - plane.alt);
}
export const CHECKPOINTS = [
  { key: '1', title: 'Scoop Run', brief: 'Skim Scoop Bay low and slow to fill the belly tank.', site: 'scoopBay', back: 1500, alt: 82, speed: 92, water: 0, cargo: 6, light: 0.32 },
  { key: '2', title: 'Village Fire Drop', brief: 'Release the water load over the Tern Village fire line.', site: 'villageFire', back: 2100, alt: 315, speed: 112, water: 2400, cargo: 6, light: 0.55 },
  { key: '3', title: 'Ash Ring Supply', brief: 'Thread the ash rings and drop kits on the relief pad.', site: 'ashRing', back: 1850, alt: 760, speed: 122, water: 600, cargo: 6, light: 0.78 },
  { key: '4', title: 'Night Raft Rescue', brief: 'Find the raft flare and drop a kit beside the survivors.', site: 'raft', back: 1750, alt: 260, speed: 98, water: 0, cargo: 4, light: 1.0 },
  { key: '5', title: 'Runway Home', brief: 'Gear down, flaps set, land on runway 04 to refuel and repair.', site: 'runway', back: 2500, alt: 420, speed: 96, water: 0, cargo: 0, light: 0.92 },
];

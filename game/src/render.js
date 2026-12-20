// Scene rendering: sky, sea, volcanic islands, villages, boats, rings and the Petrel.
import { VIEW, clamp, lerp, seededRandom } from './config.js';
import { ISLANDS, BOATS, RINGS, RUNWAY, SITES, islandTrees, villageHouses } from './world.js';

const treeCache = new Map();
const houseCache = new Map();
export function project(state, x, z, alt) {
  const dx = x - state.x;
  const dz = z - state.z;
  const sin = Math.sin(state.heading);
  const cos = Math.cos(state.heading);
  const forward = dx * sin + dz * cos;
  const right = dx * cos - dz * sin;
  if (forward < 18) return null;
  const scale = VIEW.focal / forward;
  const horizon = VIEW.horizon + state.pitch * 430 + state.bank * right * 0.012;
  return {
    x: VIEW.width / 2 + right * scale,
    y: horizon + (state.alt - alt) * scale,
    scale,
    forward,
    right,
  };
}
function skyColors(light) {
  if (light > 0.9) return ['#07182e', '#17365c', '#3d6a8a'];
  if (light > 0.7) return ['#4a3a63', '#c96f4a', '#f2b879'];
  if (light > 0.45) return ['#7ec8e3', '#bfe9f2', '#ffe3b3'];
  return ['#8fd0e8', '#d8f3ee', '#fff0c9'];
}
export function drawScene(ctx, state) {
  drawSky(ctx, state);
  drawOcean(ctx, state);
  const sorted = [...ISLANDS].sort((a, b) => dist2(state, b) - dist2(state, a));
  for (const island of sorted) drawIsland(ctx, state, island);
  drawRunway(ctx, state);
  for (const boat of BOATS) drawBoat(ctx, state, boat);
  if (state.checkpoint === 1 || state.checkpoint === 2) drawFireLine(ctx, state);
  if (state.checkpoint === 2) for (const ring of RINGS) drawRing(ctx, state, ring);
  drawObjectiveMarker(ctx, state);
  drawParticles(ctx, state);
  drawClouds(ctx, state);
  if (!state.cockpit) drawPetrel(ctx, state);
  else drawCockpit(ctx, state);
  if (state.light > 0.9) drawSearchlight(ctx, state);
}
function dist2(state, island) {
  return (island.x - state.x) ** 2 + (island.z - state.z) ** 2;
}
function drawSky(ctx, state) {
  const [top, mid, low] = skyColors(state.light);
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, top);
  grad.addColorStop(0.48, mid);
  grad.addColorStop(0.72, low);
  grad.addColorStop(1, '#155e75');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const sunX = 980 - state.heading * 120;
  const sunY = state.light > 0.9 ? 96 : 150 + state.light * 90;
  ctx.save();
  ctx.globalAlpha = state.light > 0.9 ? 0.9 : 0.95;
  ctx.fillStyle = state.light > 0.9 ? '#f4fbff' : '#fff3b0';
  ctx.beginPath();
  ctx.arc(((sunX % 1400) + 1400) % 1400 - 60, sunY, state.light > 0.9 ? 26 : 44, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(((sunX % 1400) + 1400) % 1400 - 60, sunY, 92, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (state.light > 0.85) {
    const rand = seededRandom(77);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 130; i += 1) ctx.fillRect(rand() * VIEW.width, rand() * 300, 2, 2);
  }
  drawAshPlume(ctx, state);
}
function drawAshPlume(ctx, state) {
  const peak = project(state, 5200, 6800, 1010);
  if (!peak || peak.forward > 16000) return;
  const rand = seededRandom(1234);
  for (let i = 0; i < 46; i += 1) {
    const t = i / 46;
    const x = peak.x + t * 330 * peak.scale * 10 + Math.sin(state.time * 0.4 + i) * 12;
    const y = peak.y - t * 190 - rand() * 30;
    const r = (16 + t * 74) * clamp(peak.scale * 7, 0.25, 1.4);
    ctx.fillStyle = `rgba(70, 62, 66, ${0.34 - t * 0.18})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.5, r * 0.62, -0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 96, 36, 0.85)';
  ctx.beginPath();
  ctx.ellipse(peak.x, peak.y + 4, Math.max(4, 34 * peak.scale * 6), Math.max(2, 9 * peak.scale * 6), 0, 0, Math.PI * 2);
  ctx.fill();
}
function drawOcean(ctx, state) {
  const horizon = VIEW.horizon + state.pitch * 430;
  const grad = ctx.createLinearGradient(0, horizon, 0, VIEW.height);
  if (state.light > 0.9) { grad.addColorStop(0, '#123a5c'); grad.addColorStop(1, '#071f36'); }
  else if (state.light > 0.7) { grad.addColorStop(0, '#7a6a8a'); grad.addColorStop(0.35, '#2e6f8e'); grad.addColorStop(1, '#123f5c'); }
  else { grad.addColorStop(0, '#5fb8cf'); grad.addColorStop(0.4, '#1d7f9e'); grad.addColorStop(1, '#0b4f6e'); }
  ctx.fillStyle = grad;
  ctx.fillRect(0, Math.max(0, horizon), VIEW.width, VIEW.height);
  ctx.strokeStyle = 'rgba(220, 250, 255, 0.20)';
  ctx.lineWidth = 1.4;
  for (let row = 0; row < 22; row += 1) {
    const ahead = 260 + row * row * 34;
    const wx = state.x + Math.sin(state.heading) * ahead;
    const wz = state.z + Math.cos(state.heading) * ahead;
    const left = project(state, wx - Math.cos(state.heading) * 5200, wz + Math.sin(state.heading) * 5200, 0);
    const right = project(state, wx + Math.cos(state.heading) * 5200, wz - Math.sin(state.heading) * 5200, 0);
    if (left && right) {
      ctx.beginPath();
      ctx.moveTo(left.x, left.y + Math.sin(state.time * 2 + row) * 1.5);
      ctx.lineTo(right.x, right.y + Math.cos(state.time * 1.7 + row) * 1.5);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  for (let lane = -7; lane <= 7; lane += 1) {
    const nearX = state.x + Math.cos(state.heading) * lane * 620;
    const nearZ = state.z - Math.sin(state.heading) * lane * 620;
    const farX = nearX + Math.sin(state.heading) * 11000;
    const farZ = nearZ + Math.cos(state.heading) * 11000;
    const a = project(state, nearX, nearZ, 0);
    const b = project(state, farX, farZ, 0);
    if (a && b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
}
function islandPoint(state, island, angle, frac) {
  const wobble = 1 + Math.sin(angle * 3 + island.x * 0.01) * 0.13 + Math.cos(angle * 5) * 0.07;
  const r = island.radius * frac * wobble;
  const x = island.x + Math.cos(angle) * r;
  const z = island.z + Math.sin(angle) * r;
  const alt = island.height * Math.pow(1 - frac, island.kind === 'volcano' ? 1.25 : 0.75);
  return project(state, x, z, alt);
}
function drawIsland(ctx, state, island) {
  const center = project(state, island.x, island.z, island.height * 0.4);
  if (!center || center.forward > 19000) return;
  const peak = project(state, island.x, island.z, island.height);
  const baseLeft = project(state, island.x - Math.cos(state.heading) * island.radius, island.z + Math.sin(state.heading) * island.radius, 0);
  const baseRight = project(state, island.x + Math.cos(state.heading) * island.radius, island.z - Math.sin(state.heading) * island.radius, 0);
  if (peak && baseLeft && baseRight) {
    ctx.beginPath();
    ctx.moveTo(baseLeft.x, baseLeft.y);
    ctx.quadraticCurveTo(lerp(baseLeft.x, peak.x, 0.55), lerp(baseLeft.y, peak.y, 0.72), peak.x, peak.y);
    ctx.quadraticCurveTo(lerp(baseRight.x, peak.x, 0.55), lerp(baseRight.y, peak.y, 0.72), baseRight.x, baseRight.y);
    ctx.closePath();
    ctx.fillStyle = shade(island.kind === 'volcano' ? '#5a463e' : island.kind === 'ash' ? '#77685a' : '#3d7d46', state.light);
    ctx.fill();
  }
  const layers = [
    { frac: 1.0, color: '#e8d29a' },
    { frac: 0.9, color: island.kind === 'ash' ? '#8a7a68' : '#4e9a51' },
    { frac: 0.68, color: island.kind === 'volcano' ? '#6b5548' : island.kind === 'ash' ? '#6e5f52' : '#357a43' },
    { frac: 0.42, color: island.kind === 'volcano' ? '#4a3a36' : '#2c6338' },
    { frac: 0.18, color: island.kind === 'volcano' ? '#33272a' : '#245231' },
  ];
  for (const layer of layers) {
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= 42; i += 1) {
      const p = islandPoint(state, island, (i / 42) * Math.PI * 2, layer.frac);
      if (!p) continue;
      if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
    }
    ctx.closePath();
    ctx.fillStyle = shade(layer.color, state.light);
    ctx.fill();
  }
  drawIslandDetails(ctx, state, island, center);
  if (center.forward < 9000 && center.scale > 0.05) {
    ctx.fillStyle = 'rgba(8,24,34,0.62)';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const labelY = center.y - island.height * center.scale * 0.55 - 18;
    const w = ctx.measureText(island.name).width + 18;
    roundRect(ctx, center.x - w / 2, labelY - 15, w, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#eafcff';
    ctx.fillText(island.name, center.x, labelY);
  }
}
function drawIslandDetails(ctx, state, island, center) {
  if (center.forward > 11000) return;
  if (!treeCache.has(island.name)) treeCache.set(island.name, islandTrees(island));
  for (const tree of treeCache.get(island.name)) {
    const x = island.x + tree.dx;
    const z = island.z + tree.dz;
    const frac = Math.hypot(tree.dx, tree.dz) / island.radius;
    const alt = island.height * Math.pow(1 - frac, 0.8);
    const p = project(state, x, z, alt);
    if (!p || p.forward < 120) continue;
    const s = clamp(tree.size * p.scale * 2.2, 1.2, 17);
    ctx.strokeStyle = 'rgba(62,42,28,0.8)';
    ctx.lineWidth = Math.max(1, s * 0.16);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + tree.lean * s, p.y - s); ctx.stroke();
    ctx.fillStyle = island.kind === 'ash' ? 'rgba(96,84,70,0.9)' : 'rgba(24,96,48,0.92)';
    ctx.beginPath(); ctx.ellipse(p.x + tree.lean * s, p.y - s * 1.15, s * 0.72, s * 0.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (island.kind === 'village' || island.kind === 'home') {
    if (!houseCache.has(island.name)) houseCache.set(island.name, villageHouses(island));
    for (const house of houseCache.get(island.name)) {
      const p = project(state, island.x + house.dx, island.z + house.dz, island.height * 0.42);
      if (!p || p.forward < 160) continue;
      const w = clamp(house.w * p.scale * 2.4, 2, 30);
      const h = w * 0.62;
      ctx.fillStyle = '#f3e2c2';
      ctx.fillRect(p.x - w / 2, p.y - h, w, h);
      ctx.fillStyle = house.roof > 0.5 ? '#c7512f' : '#7a4a8c';
      ctx.beginPath(); ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x, p.y - h * 1.55); ctx.lineTo(p.x + w * 0.62, p.y - h); ctx.closePath(); ctx.fill();
      if (state.light > 0.75) { ctx.fillStyle = '#ffd166'; ctx.fillRect(p.x - w * 0.18, p.y - h * 0.62, w * 0.2, h * 0.3); }
    }
  }
  if (island.kind === 'volcano') drawLava(ctx, state, island);
}
function drawLava(ctx, state, island) {
  const peak = project(state, island.x, island.z, island.height);
  if (!peak) return;
  for (let i = 0; i < 5; i += 1) {
    const angle = 0.7 + i * 1.15;
    ctx.strokeStyle = `rgba(255, ${90 + i * 22}, 30, 0.5)`;
    ctx.lineWidth = clamp(9 * peak.scale * 2.6, 1, 3);
    ctx.beginPath();
    ctx.moveTo(peak.x, peak.y);
    for (let step = 1; step <= 6; step += 1) {
      const frac = step / 7;
      const p = project(state, island.x + Math.cos(angle + step * 0.16) * island.radius * frac * 0.72, island.z + Math.sin(angle + step * 0.16) * island.radius * frac * 0.72, island.height * Math.pow(1 - frac, 1.2));
      if (p) ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
}
function drawRunway(ctx, state) {
  const sin = Math.sin(RUNWAY.heading);
  const cos = Math.cos(RUNWAY.heading);
  const corner = (along, across) => project(state, RUNWAY.x + sin * along + cos * across, RUNWAY.z + cos * along - sin * across, RUNWAY.elevation);
  const pts = [corner(-750, -45), corner(750, -45), corner(750, 45), corner(-750, 45)];
  if (pts.some((p) => !p)) return;
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = '#33414d';
  ctx.fill();
  ctx.strokeStyle = '#f4fbff';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let i = -6; i <= 6; i += 1) {
    const a = corner(i * 105 - 34, 0);
    const b = corner(i * 105 + 34, 0);
    if (a && b) { ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = clamp(5 * a.scale * 8, 1, 6); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
  }
  for (let i = -7; i <= 7; i += 1) {
    for (const side of [-58, 58]) {
      const p = corner(i * 100, side);
      if (!p) continue;
      ctx.fillStyle = state.light > 0.7 ? '#ffe66d' : '#bfefff';
      ctx.beginPath(); ctx.arc(p.x, p.y, clamp(5 * p.scale * 10, 1.2, 5), 0, Math.PI * 2); ctx.fill();
    }
  }
  const tower = project(state, 260, -180, 150);
  if (tower && tower.forward < 9000) {
    const h = clamp(105 * tower.scale * 8, 8, 92);
    ctx.fillStyle = '#e8eef2'; ctx.fillRect(tower.x - h * 0.16, tower.y - h, h * 0.32, h);
    ctx.fillStyle = '#17365c'; ctx.fillRect(tower.x - h * 0.3, tower.y - h * 1.18, h * 0.6, h * 0.24);
    ctx.fillStyle = Math.floor(state.time * 2) % 2 ? '#ff5d5d' : '#7a1f1f';
    ctx.beginPath(); ctx.arc(tower.x, tower.y - h * 1.28, 4, 0, Math.PI * 2); ctx.fill();
  }
}
function drawBoat(ctx, state, boat) {
  const p = project(state, boat.x, boat.z, 8);
  if (!p || p.forward > 12000) return;
  const s = clamp(120 * p.scale * 2.6, 3, 46);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-s * 0.8, s * 0.16, s * 0.9, s * 0.14, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = boat.hue;
  ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.lineTo(s * 0.72, s * 0.34); ctx.lineTo(-s * 0.68, s * 0.34); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4fbff'; ctx.fillRect(-s * 0.28, -s * 0.42, s * 0.52, s * 0.42);
  ctx.strokeStyle = '#243746'; ctx.lineWidth = Math.max(1, s * 0.05);
  ctx.beginPath(); ctx.moveTo(s * 0.34, 0); ctx.lineTo(s * 0.34, -s * 0.78); ctx.stroke();
  ctx.fillStyle = '#ff6b35'; ctx.beginPath(); ctx.moveTo(s * 0.34, -s * 0.78); ctx.lineTo(s * 0.72, -s * 0.62); ctx.lineTo(s * 0.34, -s * 0.48); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawFireLine(ctx, state) {
  const site = SITES.villageFire;
  const base = project(state, site.x, site.z, 150);
  if (!base || base.forward > 7500) return;
  const rand = seededRandom(4242);
  for (let i = 0; i < 54; i += 1) {
    const x = site.x + (rand() - 0.5) * 900;
    const z = site.z + (rand() - 0.5) * 650;
    const p = project(state, x, z, 150 + rand() * 40);
    if (!p) continue;
    const flicker = 0.75 + Math.sin(state.time * 9 + i * 1.7) * 0.25;
    const h = clamp(120 * p.scale * 3.4, 3, 48) * flicker;
    const w = h * 0.42;
    const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y - h);
    grad.addColorStop(0, 'rgba(255,70,20,0.95)');
    grad.addColorStop(0.55, 'rgba(255,150,40,0.9)');
    grad.addColorStop(1, 'rgba(255,220,90,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(p.x - w, p.y); ctx.quadraticCurveTo(p.x - w * 0.2, p.y - h * 0.6, p.x, p.y - h); ctx.quadraticCurveTo(p.x + w * 0.3, p.y - h * 0.55, p.x + w, p.y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(55,48,50,0.34)';
    ctx.beginPath(); ctx.ellipse(p.x + h * 0.35, p.y - h * 1.25, w * 1.5, w * 0.72, -0.3, 0, Math.PI * 2); ctx.fill();
  }
}
function drawRing(ctx, state, ring) {
  const center = project(state, ring.x, ring.z, ring.alt);
  if (!center || center.forward > 14000) return;
  ctx.save();
  ctx.strokeStyle = ring.done ? 'rgba(141,255,154,0.9)' : 'rgba(255,209,102,0.98)';
  ctx.lineWidth = clamp(13 * center.scale * 8, 2.4, 13);
  ctx.shadowColor = ring.done ? '#8dff9a' : '#ffb347';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  for (let i = 0; i <= 44; i += 1) {
    const a = (i / 44) * Math.PI * 2;
    const p = project(state, ring.x + Math.cos(a) * ring.radius, ring.z, ring.alt + Math.sin(a) * ring.radius);
    if (!p) continue;
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
  ctx.restore();
}
function drawObjectiveMarker(ctx, state) {
  const site = state.objective;
  const p = project(state, site.x, site.z, site.alt + 90);
  if (!p) return;
  const bob = Math.sin(state.time * 3) * 7;
  ctx.save();
  ctx.translate(clamp(p.x, 70, VIEW.width - 70), clamp(p.y + bob, 92, VIEW.height - 150));
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.moveTo(0, 22); ctx.lineTo(-15, -8); ctx.lineTo(15, -8); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(8,24,34,0.78)';
  const label = site.name;
  ctx.font = '700 13px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 20;
  roundRect(ctx, -w / 2, -38, w, 24, 12); ctx.fill();
  ctx.fillStyle = '#fff7e6'; ctx.textAlign = 'center'; ctx.fillText(label, 0, -22);
  ctx.restore();
}
function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const s = project(state, p.x, p.z, p.alt);
    if (!s) continue;
    const r = clamp((p.kind === 'kit' ? 26 : 15) * s.scale * 7, 1.4, 15);
    if (p.kind === 'kit') {
      ctx.fillStyle = '#ff8c42'; ctx.fillRect(s.x - r * 0.5, s.y, r, r * 0.8);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(s.x, s.y, r * 1.25, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s.x - r * 1.25, s.y); ctx.lineTo(s.x, s.y + r * 0.3); ctx.lineTo(s.x + r * 1.25, s.y); ctx.stroke();
    } else {
      ctx.fillStyle = p.kind === 'water' ? 'rgba(120,220,255,0.82)' : 'rgba(240,252,255,0.88)';
      ctx.beginPath(); ctx.ellipse(s.x, s.y, r * 0.75, r * 1.25, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (state.dropping > 0 && state.dropKind === 'water') drawWaterCurtain(ctx, state);
}
function drawWaterCurtain(ctx, state) {
  ctx.save();
  ctx.translate(VIEW.width / 2, 545);
  ctx.rotate(-state.bank * 0.55);
  const grad = ctx.createLinearGradient(0, 0, 0, 165);
  grad.addColorStop(0, 'rgba(170,235,255,0.92)');
  grad.addColorStop(1, 'rgba(80,180,240,0.08)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-118, 0); ctx.lineTo(118, 0); ctx.lineTo(188, 168); ctx.quadraticCurveTo(0, 205, -188, 168); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  for (let i = -6; i <= 6; i += 1) { ctx.beginPath(); ctx.moveTo(i * 17, 4); ctx.lineTo(i * 27, 164); ctx.stroke(); }
  ctx.restore();
}
function drawClouds(ctx, state) {
  const rand = seededRandom(20261220);
  for (let i = 0; i < 34; i += 1) {
    const x = (rand() - 0.5) * 15000;
    const z = (rand() - 0.5) * 15000 + 3000;
    const alt = 650 + rand() * 850;
    const p = project(state, x, z, alt);
    if (!p || p.forward > 15000 || p.forward < 1600) continue;
    const s = clamp(620 * p.scale * 2.1, 14, 132);
    ctx.fillStyle = state.light > 0.85 ? 'rgba(210,225,245,0.16)' : 'rgba(255,255,255,0.58)';
    for (const [ox, oy, r] of [[-0.55, 0.08, 0.55], [0, -0.12, 0.78], [0.58, 0.06, 0.58], [0.2, 0.18, 0.66]]) {
      ctx.beginPath(); ctx.ellipse(p.x + ox * s, p.y + oy * s * 0.4, r * s, r * s * 0.42, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}
export function drawPetrel(ctx, state) {
  const cx = VIEW.width / 2;
  const cy = 548 - state.pitch * 120;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-state.bank * 0.62);
  const bob = Math.sin(state.time * 2.1) * 3;
  ctx.translate(0, bob);
  ctx.fillStyle = 'rgba(8,30,44,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 128, 250, 24, 0, 0, Math.PI * 2); ctx.fill();
  drawWing(ctx, -1, state);
  drawWing(ctx, 1, state);
  ctx.fillStyle = '#f4f7f8';
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(42, -86, 52, -10, 40, 76);
  ctx.bezierCurveTo(30, 122, -30, 122, -40, 76);
  ctx.bezierCurveTo(-52, -10, -42, -86, 0, -118);
  ctx.fill();
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath(); ctx.moveTo(-41, 28); ctx.lineTo(41, 28); ctx.lineTo(36, 82); ctx.quadraticCurveTo(0, 104, -36, 82); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#17365c';
  ctx.beginPath(); ctx.ellipse(0, -72, 27, 38, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(170,235,255,0.9)';
  ctx.beginPath(); ctx.ellipse(-8, -84, 12, 22, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#10202b';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('RESCUE', 0, 64);
  drawTail(ctx, state);
  drawPontoon(ctx, -58, state);
  drawPontoon(ctx, 58, state);
  drawPropeller(ctx, -132, -38, state);
  drawPropeller(ctx, 132, -38, state);
  const blink = Math.floor(state.time * 2.4) % 2 === 0;
  ctx.fillStyle = blink ? '#ff4040' : '#6e1b1b';
  ctx.beginPath(); ctx.arc(-292, -18, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = blink ? '#39ff88' : '#17663a';
  ctx.beginPath(); ctx.arc(292, -18, 7, 0, Math.PI * 2); ctx.fill();
  if (state.scooping) drawScoopSpray(ctx, state);
  ctx.restore();
}
function drawWing(ctx, side, state) {
  ctx.save();
  ctx.scale(side, 1);
  const grad = ctx.createLinearGradient(0, 0, 310, 0);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.72, '#dbe9ee');
  grad.addColorStop(1, '#ff6b35');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(24, -48);
  ctx.lineTo(292, -24);
  ctx.quadraticCurveTo(316, -16, 300, 2);
  ctx.lineTo(42, 22);
  ctx.quadraticCurveTo(18, -8, 24, -48);
  ctx.fill();
  ctx.strokeStyle = 'rgba(23,54,92,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#17365c';
  ctx.fillRect(196, -25, 62, 13);
  ctx.fillStyle = state.flaps ? '#ffb347' : '#9fc6d4';
  ctx.fillRect(66, 12, 116, 11);
  ctx.restore();
}
function drawTail(ctx, state) {
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath(); ctx.moveTo(0, 74); ctx.lineTo(-104, 116); ctx.lineTo(-88, 132); ctx.lineTo(0, 108); ctx.lineTo(88, 132); ctx.lineTo(104, 116); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#17365c';
  ctx.beginPath(); ctx.moveTo(0, 52); ctx.lineTo(24, 112); ctx.lineTo(-24, 112); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ER-9', 0, 102);
}
function drawPontoon(ctx, x, state) {
  ctx.strokeStyle = '#405a6b';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x * 0.45, 52); ctx.lineTo(x, 92); ctx.stroke();
  ctx.fillStyle = state.gear ? '#33414d' : '#ffb347';
  ctx.beginPath(); ctx.ellipse(x, 108, 20, 42, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#10202b';
  ctx.beginPath(); ctx.ellipse(x, 132, 13, 18, 0, 0, Math.PI * 2); ctx.fill();
}
function drawPropeller(ctx, x, y, state) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#243746';
  ctx.beginPath(); ctx.ellipse(0, 8, 25, 44, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath(); ctx.ellipse(0, -18, 17, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(240,252,255,0.42)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(0, -22, 58, 17, state.time * 2.6, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(16,32,43,0.72)';
  ctx.lineWidth = 7;
  for (let i = 0; i < 3; i += 1) {
    const a = state.time * 31 + i * Math.PI * 2 / 3;
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(Math.cos(a) * 56, -22 + Math.sin(a) * 16); ctx.stroke();
  }
  ctx.fillStyle = '#f4fbff';
  ctx.beginPath(); ctx.arc(0, -22, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawScoopSpray(ctx, state) {
  ctx.strokeStyle = 'rgba(240,252,255,0.9)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 26; i += 1) {
    const side = i % 2 ? 1 : -1;
    const x = side * (48 + (i % 7) * 13);
    const y = 118 + Math.sin(state.time * 18 + i) * 9;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + side * 54, y - 34, x + side * 112, y + 28); ctx.stroke();
  }
}
function drawCockpit(ctx, state) {
  ctx.save();
  ctx.fillStyle = '#14242f';
  ctx.beginPath();
  ctx.moveTo(0, 720); ctx.lineTo(0, 560); ctx.quadraticCurveTo(320, 500, 640, 522); ctx.quadraticCurveTo(960, 500, 1280, 560); ctx.lineTo(1280, 720); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#0a161f'; ctx.lineWidth = 26;
  ctx.beginPath(); ctx.moveTo(88, 720); ctx.lineTo(268, 468); ctx.moveTo(1192, 720); ctx.lineTo(1012, 468); ctx.stroke();
  const gauges = [
    ['SPEED', Math.round(state.speed), 'kt', 392],
    ['ALT', Math.round(state.alt * 3.281), 'ft', 516],
    ['HDG', Math.round(((state.heading * 180 / Math.PI) % 360 + 360) % 360), 'deg', 640],
    ['FUEL', Math.round(state.fuel), 'L', 764],
    ['WATER', Math.round(state.water), 'L', 888],
  ];
  for (const [label, value, unit, x] of gauges) {
    ctx.fillStyle = '#07141d';
    ctx.beginPath(); ctx.arc(x, 606, 54, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7fe7dc'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#7fe7dc'; ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, x, 582);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 25px system-ui, sans-serif';
    ctx.fillText(String(value), x, 616);
    ctx.fillStyle = '#ffb347'; ctx.font = '700 12px system-ui, sans-serif';
    ctx.fillText(unit, x, 636);
  }
  ctx.strokeStyle = '#dbe9ee'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(640, 720); ctx.lineTo(640 - state.bank * 90, 646); ctx.stroke();
  ctx.strokeStyle = '#10202b'; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(548 - state.bank * 90, 646); ctx.lineTo(732 - state.bank * 90, 646); ctx.stroke();
  ctx.restore();
}
function drawSearchlight(ctx, state) {
  const grad = ctx.createLinearGradient(640, 520, 640, 720);
  grad.addColorStop(0, 'rgba(255,246,190,0.34)');
  grad.addColorStop(1, 'rgba(255,246,190,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.moveTo(612, 522); ctx.lineTo(668, 522); ctx.lineTo(830, 720); ctx.lineTo(450, 720); ctx.closePath(); ctx.fill();
  const raft = project(state, SITES.raft.x, SITES.raft.z, 20);
  if (raft) {
    ctx.fillStyle = '#ff8c42';
    ctx.beginPath(); ctx.ellipse(raft.x, raft.y, clamp(90 * raft.scale * 5, 5, 54), clamp(28 * raft.scale * 5, 2, 17), 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = Math.floor(state.time * 3) % 2 ? '#fff3b0' : '#ff6b35';
    ctx.beginPath(); ctx.arc(raft.x, raft.y - 18, 7, 0, Math.PI * 2); ctx.fill();
  }
}
function shade(hex, light) {
  const n = parseInt(hex.slice(1), 16);
  const f = light > 0.9 ? 0.42 : light > 0.7 ? 0.78 : 1;
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * (light > 0.7 ? 1.02 : 1));
  return `rgb(${r},${g},${b})`;
}
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { lerp };

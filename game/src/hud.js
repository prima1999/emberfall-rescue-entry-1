// Dense rescue HUD: compass, tapes, mission panel, radar, bars and warnings.
import { VIEW, PALETTE, PLANE, clamp, headingDegrees, compassPoint, formatClock, wrapAngle } from './config.js';
import { ISLANDS, SITES } from './world.js';
import { objectiveDistance, objectiveBearing } from './flight.js';
import { roundRect } from './render.js';

export function drawHud(ctx, state) {
  drawCompass(ctx, state);
  drawTape(ctx, state, 'left');
  drawTape(ctx, state, 'right');
  drawMissionPanel(ctx, state);
  drawRadar(ctx, state);
  drawBottomBars(ctx, state);
  drawFlightPathMarker(ctx, state);
  drawMessage(ctx, state);
  if (state.warning) drawWarning(ctx, state);
  if (state.paused) drawOverlay(ctx, 'PAUSED', 'Press P to keep flying the rescue.');
  if (state.over) drawOverlay(ctx, state.won ? 'ARCHIPELAGO SAFE' : 'SORTIE ENDED', `Score ${Math.round(state.score)} · rescued ${state.rescued} · press R to fly again.`);
}
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
}
function drawCompass(ctx, state) {
  const deg = headingDegrees(state.heading);
  panel(ctx, 390, 14, 500, 54);
  ctx.save();
  ctx.beginPath(); ctx.rect(402, 18, 476, 46); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 5) {
    const value = ((deg + d) % 360 + 360) % 360;
    const x = 640 + d * 3.25;
    const major = Math.round(value / 5) % 6 === 0;
    ctx.strokeStyle = major ? '#ffffff' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = major ? 2.4 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 52); ctx.lineTo(x, major ? 34 : 43); ctx.stroke();
    if (major) {
      ctx.fillStyle = value === 0 ? PALETTE.bad : '#eafcff';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(Math.round(value / 30) % 12 === 0 ? 'N' : String(Math.round(value / 10)), x, 30);
    }
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath(); ctx.moveTo(640, 62); ctx.lineTo(630, 48); ctx.lineTo(650, 48); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#10202b';
  roundRect(ctx, 598, 66, 84, 26, 8); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${String(deg).padStart(3, '0')}° ${compassPoint(deg)}`, 640, 85);
}
function drawTape(ctx, state, side) {
  const left = side === 'left';
  const x = left ? 18 : VIEW.width - 112;
  const value = left ? state.speed : state.alt * 3.281;
  const step = left ? 10 : 200;
  panel(ctx, x, 150, 94, 330);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 4, 158, 86, 314); ctx.clip();
  ctx.textAlign = 'center';
  const base = Math.round(value / step) * step;
  for (let i = -7; i <= 7; i += 1) {
    const v = base + i * step;
    if (v < 0) continue;
    const y = 315 - (v - value) * (left ? 2.15 : 0.105);
    ctx.strokeStyle = 'rgba(255,255,255,0.72)';
    ctx.lineWidth = i % 2 === 0 ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x + 12, y); ctx.lineTo(x + (i % 2 === 0 ? 34 : 25), y); ctx.stroke();
    if (i % 2 === 0) {
      ctx.fillStyle = '#eafcff';
      ctx.font = '800 15px system-ui, sans-serif';
      ctx.fillText(String(Math.round(v)), x + 60, y + 5);
    }
  }
  if (left) {
    ctx.fillStyle = 'rgba(255,93,93,0.55)';
    const stallY = 315 - (PLANE.stallKnots - value) * 2.15;
    ctx.fillRect(x + 6, stallY, 12, 150);
  }
  ctx.restore();
  ctx.fillStyle = PALETTE.amber;
  roundRect(ctx, x + 8, 292, 78, 46, 10); ctx.fill();
  ctx.fillStyle = '#10202b';
  ctx.textAlign = 'center';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(String(Math.round(value)), x + 47, 320);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.fillText(left ? 'KNOTS' : 'FEET', x + 47, 334);
  ctx.fillStyle = '#eafcff';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText(left ? 'AIRSPEED' : 'ALTITUDE', x + 47, 142);
  if (!left) {
    ctx.fillStyle = state.verticalSpeed >= 0 ? PALETTE.good : PALETTE.warn;
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(`${state.verticalSpeed >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(state.verticalSpeed * 197))} fpm`, x + 47, 466);
  } else {
    ctx.fillStyle = '#eafcff';
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText(`THR ${Math.round(state.throttle * 100)}%`, x + 47, 466);
  }
}
function drawMissionPanel(ctx, state) {
  panel(ctx, 18, 14, 342, 118);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText(`EMBERFALL RESCUE · CHECKPOINT ${state.checkpoint + 1}/5`, 34, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText(state.title, 34, 70);
  ctx.fillStyle = '#cfeef7';
  ctx.font = '600 14px system-ui, sans-serif';
  wrapText(ctx, state.brief, 34, 92, 310, 18, 2);
  panel(ctx, 920, 14, 342, 118);
  const dist = objectiveDistance(state);
  const bearing = headingDegrees(objectiveBearing(state));
  const rel = wrapAngle(objectiveBearing(state) - state.heading);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 15px system-ui, sans-serif';
  ctx.fillText('OBJECTIVE', 936, 40);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.fillText(state.objective.name, 936, 67);
  ctx.fillStyle = '#cfeef7';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`${(dist / 1000).toFixed(1)} km · bearing ${String(bearing).padStart(3, '0')}°`, 936, 92);
  ctx.save();
  ctx.translate(1218, 88);
  ctx.rotate(rel);
  ctx.fillStyle = PALETTE.good;
  ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-11, 14); ctx.lineTo(0, 6); ctx.lineTo(11, 14); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 16px system-ui, sans-serif';
  ctx.fillText(`SCORE ${Math.round(state.score)}   RESCUED ${state.rescued}   ${formatClock(state.time)}`, 936, 118);
}
function drawRadar(ctx, state) {
  const cx = 1118;
  const cy = 594;
  const r = 88;
  panel(ctx, cx - r - 12, cy - r - 28, r * 2 + 24, r * 2 + 44);
  ctx.fillStyle = '#eafcff';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ARCHIPELAGO RADAR', cx, cy - r - 8);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = 'rgba(10,58,82,0.92)';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.strokeStyle = 'rgba(127,231,220,0.35)';
  for (const rr of [34, 68, 102]) { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.stroke(); }
  const scale = r / 9000;
  for (const island of ISLANDS) {
    const dx = island.x - state.x;
    const dz = island.z - state.z;
    const sin = Math.sin(state.heading);
    const cos = Math.cos(state.heading);
    const fwd = dx * sin + dz * cos;
    const right = dx * cos - dz * sin;
    ctx.fillStyle = island.kind === 'volcano' ? '#c7512f' : '#4e9a51';
    ctx.beginPath(); ctx.ellipse(cx + right * scale, cy - fwd * scale, island.radius * scale, island.radius * scale * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  }
  for (const site of Object.values(SITES)) {
    const dx = site.x - state.x;
    const dz = site.z - state.z;
    const fwd = dx * Math.sin(state.heading) + dz * Math.cos(state.heading);
    const right = dx * Math.cos(state.heading) - dz * Math.sin(state.heading);
    ctx.fillStyle = site === state.objective ? '#ffb347' : 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(cx + right * scale, cy - fwd * scale, site === state.objective ? 6 : 3.4, 0, Math.PI * 2); ctx.fill();
  }
  const sweep = state.time * 1.8 % (Math.PI * 2);
  ctx.strokeStyle = 'rgba(141,255,154,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.sin(sweep) * r, cy - Math.cos(sweep) * r); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(cx, cy - 13); ctx.lineTo(cx - 9, cy + 11); ctx.lineTo(cx, cy + 5); ctx.lineTo(cx + 9, cy + 11); ctx.closePath(); ctx.fill();
}
function drawBottomBars(ctx, state) {
  panel(ctx, 18, 548, 330, 154);
  const bars = [
    ['THROTTLE', state.throttle, PALETTE.cyan, `${Math.round(state.throttle * 100)}%`],
    ['FUEL', state.fuel / PLANE.tankLitres, state.fuel < 140 ? PALETTE.bad : PALETTE.good, `${Math.round(state.fuel)} L`],
    ['WATER TANK', state.water / PLANE.waterLitres, '#58c7f3', `${Math.round(state.water)} L`],
    ['HULL', state.hull / 100, state.hull < 40 ? PALETTE.bad : PALETTE.amber, `${Math.round(state.hull)}%`],
  ];
  ctx.textAlign = 'left';
  bars.forEach(([label, frac, color, text], i) => {
    const y = 578 + i * 30;
    ctx.fillStyle = '#eafcff';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText(label, 34, y);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, 132, y - 11, 128, 14, 7); ctx.fill();
    ctx.fillStyle = color;
    roundRect(ctx, 132, y - 11, 128 * clamp(frac, 0, 1), 14, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(text, 270, y);
  });
  panel(ctx, 390, 664, 500, 42);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px system-ui, sans-serif';
  const flags = [
    state.flaps ? 'FLAPS SET' : 'FLAPS UP',
    state.gear ? 'GEAR DOWN' : 'GEAR UP',
    `CARGO ${state.cargo}`,
    `WIND ${Math.round(state.wind + state.gust)} kt`,
    state.cockpit ? 'COCKPIT' : 'CHASE',
  ];
  ctx.fillText(flags.join('   ·   '), 640, 691);
}
function drawFlightPathMarker(ctx, state) {
  const x = 640 - state.bank * 46;
  const y = 330 - state.pitch * 210;
  ctx.save();
  ctx.strokeStyle = PALETTE.good;
  ctx.lineWidth = 3;
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 5;
  ctx.beginPath(); ctx.arc(x, y, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 42, y); ctx.lineTo(x - 18, y);
  ctx.moveTo(x + 18, y); ctx.lineTo(x + 42, y);
  ctx.moveTo(x, y - 18); ctx.lineTo(x, y - 34);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 2;
  for (const offset of [-72, -36, 36, 72]) {
    ctx.beginPath(); ctx.moveTo(640 - 54, 330 + offset); ctx.lineTo(640 - 24, 330 + offset); ctx.moveTo(640 + 24, 330 + offset); ctx.lineTo(640 + 54, 330 + offset); ctx.stroke();
  }
  ctx.restore();
}
function drawMessage(ctx, state) {
  if (state.messageTimer <= 0) return;
  ctx.save();
  ctx.globalAlpha = clamp(state.messageTimer, 0, 1);
  panel(ctx, 350, 142, 580, 42);
  ctx.fillStyle = '#fff7e6';
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.message, 640, 169);
  ctx.restore();
}
function drawWarning(ctx, state) {
  const flash = Math.floor(state.time * 3) % 2 === 0;
  ctx.fillStyle = flash ? 'rgba(190,30,30,0.92)' : 'rgba(90,16,16,0.92)';
  roundRect(ctx, 470, 196, 340, 42, 12); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.warning, 640, 224);
}
function drawOverlay(ctx, title, body) {
  ctx.fillStyle = 'rgba(5,18,28,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 248, 600, 190);
  ctx.fillStyle = PALETTE.amber;
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 640, 326);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 19px system-ui, sans-serif';
  wrapText(ctx, body, 640, 372, 520, 26, 3, true);
}
function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines, centered = false) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((textLine, i) => ctx.fillText(textLine, centered ? x : x, y + i * lineHeight));
}

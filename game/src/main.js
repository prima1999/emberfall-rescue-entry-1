// Emberfall Rescue entry point: input, game loop and checkpoint wiring.
import { VIEW, KEYS_HELP } from './config.js';
import { createSortie, updateFlight, releaseLoad, applyCheckpoint, say } from './flight.js';
import { drawScene } from './render.js';
import { drawHud } from './hud.js';
import { createAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const state = createSortie(1);
const audio = createAudio();
const keys = new Set();
const mouse = { down: false, x: 0, y: 0 };
let last = performance.now();
let helpOpen = true;

function inputVector() {
  let pitch = 0;
  let roll = 0;
  let throttle = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) pitch += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) pitch -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) roll -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) roll += 1;
  if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Equal')) throttle += 1;
  if (keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('Minus')) throttle -= 1;
  if (mouse.down) {
    roll += (mouse.x / VIEW.width - 0.5) * 2.2;
    pitch += (0.5 - mouse.y / VIEW.height) * 2.0;
  }
  return { pitch, roll, throttle };
}
window.addEventListener('keydown', (event) => {
  audio.ensure();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  if (event.repeat) return;
  keys.add(event.code);
  helpOpen = false;
  if (event.code === 'Space') { releaseLoad(state); audio.chime(true); }
  if (event.code === 'KeyF') { state.flaps = !state.flaps; say(state, state.flaps ? 'Flaps set for slow rescue work.' : 'Flaps up for cruise.'); }
  if (event.code === 'KeyG') { state.gear = !state.gear; say(state, state.gear ? 'Gear down for runway 04.' : 'Gear up, hull ready for water.'); }
  if (event.code === 'KeyC') { state.cockpit = !state.cockpit; say(state, state.cockpit ? 'Cockpit view. Instruments lit.' : 'Chase view. Petrel in frame.'); }
  if (event.code === 'KeyP') state.paused = !state.paused;
  if (event.code === 'KeyM') say(state, audio.toggleMute() ? 'Sound muted.' : 'Engine sound on.');
  if (event.code === 'KeyH') helpOpen = !helpOpen;
  if (event.code === 'KeyR') { applyCheckpoint(state, state.checkpoint); say(state, 'Checkpoint reset. Fly the rescue again.'); }
  const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(event.code);
  if (digit >= 0) { applyCheckpoint(state, digit); audio.chime(true); }
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
canvas.addEventListener('pointerdown', (event) => {
  audio.ensure();
  mouse.down = true;
  mouse.x = event.offsetX * VIEW.width / canvas.clientWidth;
  mouse.y = event.offsetY * VIEW.height / canvas.clientHeight;
  helpOpen = false;
});
window.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = (event.clientX - rect.left) * VIEW.width / rect.width;
  mouse.y = (event.clientY - rect.top) * VIEW.height / rect.height;
});
window.addEventListener('pointerup', () => { mouse.down = false; });
function drawHelp() {
  if (!helpOpen) return;
  ctx.save();
  ctx.fillStyle = 'rgba(5,18,28,0.78)';
  ctx.fillRect(408, 452, 464, 196);
  ctx.strokeStyle = 'rgba(140,220,235,0.65)';
  ctx.strokeRect(408, 452, 464, 196);
  ctx.fillStyle = '#ffb347';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FLY THE RESCUE — press any key', 430, 482);
  ctx.font = '600 14px system-ui, sans-serif';
  KEYS_HELP.slice(0, 6).forEach(([key, action], i) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillText(key, 430, 510 + i * 22);
    ctx.fillStyle = '#cfeef7';
    ctx.fillText(action, 650, 510 + i * 22);
  });
  ctx.restore();
}
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  updateFlight(state, inputVector(), dt);
  audio.update(state);
  drawScene(ctx, state);
  drawHud(ctx, state);
  drawHelp();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__emberfall = {
  get state() {
    return {
      title: state.title,
      checkpoint: state.checkpoint,
      speed: Math.round(state.speed),
      altitudeFeet: Math.round(state.alt * 3.281),
      heading: Math.round(((state.heading * 180 / Math.PI) % 360 + 360) % 360),
      water: Math.round(state.water),
      cargo: state.cargo,
      fuel: Math.round(state.fuel),
      hull: Math.round(state.hull),
      score: Math.round(state.score),
      rescued: state.rescued,
      objective: state.objective.name,
      over: state.over,
      won: state.won,
    };
  },
};

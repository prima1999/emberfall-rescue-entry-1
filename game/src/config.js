// Emberfall Rescue — shared constants for the volcanic-archipelago rescue plane.
export const VIEW = { width: 1280, height: 720, focal: 920, horizon: 318 };
export const PLANE = {
  name: 'ER-9 Petrel',
  stallKnots: 54,
  cruiseKnots: 118,
  maxKnots: 168,
  ceilingFeet: 9200,
  tankLitres: 900,
  waterLitres: 2400,
  cargoKits: 6,
};
export const KEYS_HELP = [
  ['W / S or Up / Down', 'climb and descend'],
  ['A / D or Left / Right', 'bank into a turn'],
  ['Shift / Ctrl', 'throttle up and down'],
  ['Mouse hold + move', 'steer by hand'],
  ['Space', 'drop water or a supply kit'],
  ['F', 'flaps for slow flight'],
  ['G', 'landing gear for the strip'],
  ['C', 'chase view / cockpit view'],
  ['1 - 5', 'jump to a rescue checkpoint'],
  ['P / R / M', 'pause / restart / mute'],
];
export const PALETTE = {
  ink: '#10202b',
  panel: 'rgba(8, 24, 34, 0.72)',
  panelEdge: 'rgba(140, 220, 235, 0.55)',
  amber: '#ffb347',
  rescue: '#ff6b35',
  cyan: '#7fe7dc',
  good: '#8dff9a',
  warn: '#ffd166',
  bad: '#ff5d5d',
  paper: '#f4fbff',
};
export function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
export function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function headingDegrees(heading) {
  const deg = Math.round(((heading * 180) / Math.PI % 360 + 360) % 360);
  return deg === 0 ? 360 : deg;
}
export function compassPoint(degrees) {
  const points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return points[Math.round(degrees / 45) % 8];
}
export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

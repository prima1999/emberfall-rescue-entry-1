// Tiny WebAudio engine hum, wind and rescue chimes. No audio files needed.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let gain = null;
  let muted = false;
  function ensure() {
    if (ctx || typeof window === 'undefined') return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    ctx = new AudioCtor();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    gain = ctx.createGain();
    gain.gain.value = 0.0;
    engine.connect(filter).connect(gain).connect(ctx.destination);
    engine.start();
  }
  function update(state) {
    if (!ctx || !engine || !gain) return;
    engine.frequency.value = 52 + state.throttle * 74 + state.speed * 0.12;
    gain.gain.value = muted || state.paused || state.over ? 0 : 0.018 + state.throttle * 0.026;
  }
  function chime(good = true) {
    ensure();
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = good ? 880 : 220;
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.42);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  }
  function toggleMute() {
    muted = !muted;
    return muted;
  }
  return { ensure, update, chime, toggleMute, get muted() { return muted; } };
}

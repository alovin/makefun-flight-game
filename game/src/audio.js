// Small WebAudio: engine hum, wind, and the lantern chime when a ring is threaded.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch { return false; }
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer; noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 900;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const t = ctx.currentTime + when;
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  return {
    start: ensure,
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    update(plane, flying) {
      if (!ctx) return;
      const on = flying && !muted && !plane.crashed;
      engine.frequency.value = 42 + plane.throttle * 68 + plane.speed * 0.14;
      engineGain.gain.value = on ? 0.018 + plane.throttle * 0.05 : 0;
      windGain.gain.value = on ? Math.min(0.07, plane.speed / 1600) : 0;
    },
    event(name) {
      if (!ensure() || muted) return;
      if (name === 'ring' || name === 'gate') { tone(880, 0.35); tone(1318, 0.5, 'sine', 0.1, 0.09); }
      if (name === 'parcel-hit') { tone(659, 0.3); tone(988, 0.55, 'sine', 0.11, 0.12); }
      if (name === 'parcel-miss' || name === 'lose') tone(196, 0.7, 'triangle', 0.12);
      if (name === 'win') [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'sine', 0.11, i * 0.13));
      if (name === 'touchdown') tone(90, 0.25, 'triangle', 0.16);
      if (name === 'crash') { tone(55, 0.9, 'sawtooth', 0.18); tone(38, 1.1, 'triangle', 0.2, 0.05); }
      if (name === 'stall') tone(1175, 0.09, 'square', 0.028);
    },
  };
}

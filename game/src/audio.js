// Synthesised rink sound: stone rumble, granite clack, brush swish and a soft
// chime for a scored end. No audio files; everything is WebAudio oscillators and
// filtered noise, started on the first user gesture as browsers require.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let rumble = null;
  let swish = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function noiseBuffer() {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function loopNoise(filterType, frequency, gainValue) {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer();
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { gain, target: gainValue };
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    /** The low granite-on-pebble rumble, loudness following the stone's speed. */
    setRumble(speedRatio) {
      if (!ctx) return;
      if (!rumble) rumble = loopNoise('lowpass', 220, 0.16);
      rumble.gain.gain.setTargetAtTime(
        Math.min(0.16, speedRatio * 0.16), ctx.currentTime, 0.08,
      );
    },
    /** Brush on ice while sweeping. */
    setSwish(on) {
      if (!ctx) return;
      if (!swish) swish = loopNoise('bandpass', 2400, 0.05);
      swish.gain.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.05);
    },
    /** Granite meeting granite. */
    clack(strength) {
      if (!ensure()) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1900 + strength * 900, t);
      osc.frequency.exponentialRampToValueAtTime(700, t + 0.07);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.12 + strength * 0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain).connect(master);
      osc.start(t);
      osc.stop(t + 0.16);
    },
    /** A two-note chime when an end is scored. */
    chime(good) {
      if (!ensure()) return;
      const notes = good ? [659, 880] : [440, 349];
      notes.forEach((freq, i) => {
        const t = ctx.currentTime + i * 0.16;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
        osc.connect(gain).connect(master);
        osc.start(t);
        osc.stop(t + 0.75);
      });
    },
  };
}

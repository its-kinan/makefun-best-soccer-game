// audio.js — every sound is synthesized with WebAudio: a kick thump, a
// referee whistle, and crowd noise built from filtered noise. No audio
// files, no network. The context is created on the first user gesture,
// so the page stays silent until the player interacts.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, when) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + (when || 0);
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // Audio noise is cosmetic only and never touches match state; it uses
  // its own local generator, so the game never reads unseeded randomness.
  let noiseSeed = 1234567;
  function noiseSample() {
    noiseSeed = (noiseSeed * 1103515245 + 12345) & 0x7fffffff;
    return (noiseSeed / 0x7fffffff) * 2 - 1;
  }

  function noiseBurst(dur, gain, filterFreq) {
    const c = ensure();
    if (!c || muted) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = noiseSample() * (1 - i / len);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(c.destination);
    src.start();
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },
    kick(power) {
      tone(140 + power * 60, 0.09, 'sine', 0.5);
      noiseBurst(0.06, 0.25, 900);
    },
    whistle(times) {
      const n = times || 1;
      for (let i = 0; i < n; i++) {
        tone(2350, 0.28, 'square', 0.08, i * 0.38);
        tone(2480, 0.28, 'square', 0.05, i * 0.38);
      }
    },
    goalCheer() {
      noiseBurst(1.6, 0.5, 700);
      noiseBurst(1.2, 0.3, 1400);
      tone(523, 0.5, 'triangle', 0.12, 0.1);
      tone(659, 0.5, 'triangle', 0.12, 0.25);
      tone(784, 0.7, 'triangle', 0.14, 0.4);
    },
    setMuted(m) {
      muted = m;
    },
    isMuted() {
      return muted;
    },
  };
}

// EMBERFALL — audio.js
// One job: every sound the game makes, synthesized live with WebAudio.
// No audio files, no network — the game ships silent files and a voice.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let crackle = null;

  const ensure = () => {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  };

  const tone = (freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) => {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  };

  const noiseBurst = (dur, gain = 0.15, filterFreq = 1800) => {
    const ac = ensure();
    if (!ac || muted) return;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(ac.destination);
    src.start();
  };

  return {
    /** Call from the first user gesture: browsers need one. */
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (muted && crackle) { try { crackle.stop(); } catch { /* already stopped */ } crackle = null; }
      return muted;
    },
    get muted() { return muted; },
    chop() { noiseBurst(0.09, 0.2, 900); tone(140, 0.08, 'triangle', 0.1, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.11, 990); },
    craft() { tone(392, 0.12, 'triangle', 0.12); tone(523, 0.16, 'triangle', 0.12, null, 0.09); },
    eat() { tone(300, 0.1, 'sine', 0.1, 420); tone(420, 0.12, 'sine', 0.09, 560, 0.09); },
    hurt() { tone(220, 0.25, 'sawtooth', 0.16, 60); noiseBurst(0.15, 0.14, 500); },
    howl() { tone(520, 1.1, 'sine', 0.05, 760); tone(780, 0.9, 'sine', 0.03, 620, 0.15); },
    dawn() { tone(523, 0.2, 'sine', 0.08); tone(659, 0.2, 'sine', 0.08, null, 0.14); tone(784, 0.3, 'sine', 0.08, null, 0.28); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, null, i * 0.16)); },
    lose() { [330, 262, 196].forEach((f, i) => tone(f, 0.4, 'sawtooth', 0.07, null, i * 0.22)); },
    /** A soft looping fire crackle while a campfire burns nearby. */
    startCrackle() {
      const ac = ensure();
      if (!ac || muted || crackle) return;
      const len = ac.sampleRate * 2;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02; // brown-ish noise
        data[i] = last * 2.4;
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const g = ac.createGain();
      g.gain.value = 0.05;
      src.connect(filter).connect(g).connect(ac.destination);
      src.start();
      crackle = src;
    },
    stopCrackle() {
      if (!crackle) return;
      try { crackle.stop(); } catch { /* already stopped */ }
      crackle = null;
    },
  };
}

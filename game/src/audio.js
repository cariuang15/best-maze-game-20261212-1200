// All sound synthesised in WebAudio: soft night pad, footsteps in the
// leaves, shard chimes, the gate bell. No audio files, no network.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.padNodes = [];
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startPad();
  }

  startPad() {
    // Two detuned triangles through a slow filter: a held night chord.
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain).connect(filter.frequency);
    for (const freq of [196, 246.9, 293.7]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.connect(filter);
      osc.start();
      this.padNodes.push(osc);
    }
    filter.connect(gain).connect(this.master);
    lfo.start();
    this.padNodes.push(lfo);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  step(sprint) {
    // A short filtered noise puff, like leaves underfoot.
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const dur = 0.09;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = sprint ? 900 : 650;
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
  }

  shard(left) {
    this.tone(880, 0.35, 'sine', 0.18);
    this.tone(1318.5, 0.45, 'sine', 0.14, null, 0.08);
    if (left === 0) this.tone(1760, 0.7, 'sine', 0.16, null, 0.18);
  }

  locked() { this.tone(164.8, 0.25, 'square', 0.05, 130); }

  gate() {
    for (const [f, d] of [[523.25, 0], [659.25, 0.12], [783.99, 0.24], [1046.5, 0.38]]) {
      this.tone(f, 0.8, 'triangle', 0.18, null, d);
    }
  }

  win() {
    for (const [f, d] of [[392, 0], [523.25, 0.15], [659.25, 0.3], [783.99, 0.45], [1046.5, 0.65], [1318.5, 0.9]]) {
      this.tone(f, 1.0, 'triangle', 0.18, null, d);
    }
  }

  click() { this.tone(660, 0.08, 'sine', 0.08); }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}

// Synthesised sound only — granite clicks, ice hiss, sweep swish, chimes.
// No audio files, no network. Created lazily on the first user gesture.
export class RinkAudio {
  constructor() { this.ctx = null; this.muted = false; this.slideGain = null; }
  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    this.ctx = new AudioContext();
    const len = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3; }
    this.noise = buffer;
  }
  tone(freq, dur, type, gain, when = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur);
  }
  click(strength) { this.tone(1900 + strength * 260, 0.09, 'triangle', Math.min(0.24, 0.05 + strength * 0.035)); }
  release() { this.tone(240, 0.18, 'sine', 0.12); }
  sweepTick() { this.tone(620, 0.05, 'sine', 0.025); }
  score(good) { [523, 659, 784].forEach((f, i) => this.tone(good ? f : f / 1.5, 0.32, 'sine', 0.11, i * 0.11)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}

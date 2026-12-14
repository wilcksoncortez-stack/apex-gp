// Small Web Audio engine: synthesised motor + tyre noise. Low CPU by design.
export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.on = false;
    this.volume = 0.35;
    this.ducked = false;
  }

  // Team radio talks: the engine drops to 60% so the voice is clear.
  setDuck(on) {
    this.ducked = !!on;
    if (this.master && this.ctx) {
      const v = this.on ? this.volume * (this.ducked ? 0.6 : 1) : 0;
      this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.12);
    }
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.osc1 = this.ctx.createOscillator();
    this.osc1.type = 'sawtooth';
    this.osc2 = this.ctx.createOscillator();
    this.osc2.type = 'square';
    this.gain1 = this.ctx.createGain();
    this.gain1.gain.value = 0.16;
    this.gain2 = this.ctx.createGain();
    this.gain2.gain.value = 0.05;
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 900;
    this.osc1.connect(this.gain1).connect(this.filter);
    this.osc2.connect(this.gain2).connect(this.filter);
    this.filter.connect(this.master);
    this.osc1.start();
    this.osc2.start();
  }

  setEnabled(v) {
    this.on = v;
    if (v) {
      this.init();
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    }
    if (this.master) this.master.gain.value = v ? this.volume * (this.ducked ? 0.6 : 1) : 0;
  }

  update(rpm, throttle, speed, active) {
    if (!this.ctx || !this.on) return;
    const f = 40 + (rpm / 13000) * 190;
    this.osc1.frequency.setTargetAtTime(f, this.ctx.currentTime, 0.04);
    this.osc2.frequency.setTargetAtTime(f * 0.5, this.ctx.currentTime, 0.05);
    this.filter.frequency.setTargetAtTime(500 + throttle * 1600 + rpm * 0.05, this.ctx.currentTime, 0.06);
    const duck = this.ducked ? 0.6 : 1;
    this.master.gain.setTargetAtTime(active ? this.volume * duck * (0.35 + throttle * 0.65) : 0, this.ctx.currentTime, 0.08);
  }
}

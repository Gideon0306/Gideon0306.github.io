// Procedural offline Web Audio synthesizer for Talcher Roam 3D
class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ready = false;
    this.engineOsc = null;
    this.engineSub = null;
    this.engineGain = null;
    this.screechGain = null;
    this.screechFilter = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.sirenPhase = 0;
  }

  init() {
    if (this.ready) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      if (this.ctx.state === "suspended") this.ctx.resume();

      // Master gain
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.35;
      this.master.connect(this.ctx.destination);

      // Engine synth (sawtooth + sub triangle through lowpass)
      const engFilter = this.ctx.createBiquadFilter();
      engFilter.type = "lowpass";
      engFilter.frequency.value = 380;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = "sawtooth";
      this.engineOsc.frequency.value = 65;

      this.engineSub = this.ctx.createOscillator();
      this.engineSub.type = "triangle";
      this.engineSub.frequency.value = 32.5;

      this.engineOsc.connect(engFilter);
      this.engineSub.connect(engFilter);
      engFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      this.engineOsc.start();
      this.engineSub.start();
      this.engFilter = engFilter;

      // Tire screech (filtered white noise)
      const bufSize = this.ctx.sampleRate * 1.5;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      const noiseSrc = this.ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = "bandpass";
      this.screechFilter.frequency.value = 1400;
      this.screechFilter.Q.value = 4.0;

      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;

      noiseSrc.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.master);
      noiseSrc.start();

      // Police siren
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = "triangle";
      this.sirenOsc.frequency.value = 620;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.master);
      this.sirenOsc.start();

      this.ready = true;
    } catch (_) {
      // Audio unavailable
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.35, this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  update(speedAbs, isDrifting, isNitro, wantedLevel, dt) {
    if (!this.ready || !this.ctx) return;
    const t = this.ctx.currentTime;
    const norm = Math.min(1, speedAbs / 45);
    const freq = 58 + norm * 145 + (isNitro ? 38 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(freq * 0.5, t, 0.05);
    this.engFilter.frequency.setTargetAtTime(300 + norm * 900 + (isNitro ? 500 : 0), t, 0.06);
    this.engineGain.gain.setTargetAtTime(0.08 + norm * 0.16, t, 0.05);

    const screechTarget = isDrifting && speedAbs > 6 ? Math.min(0.14, norm * 0.16) : 0;
    this.screechGain.gain.setTargetAtTime(screechTarget, t, 0.04);

    if (wantedLevel > 0) {
      this.sirenPhase += dt * (2.6 + wantedLevel * 0.25);
      const sFreq = 640 + Math.sin(this.sirenPhase) * 210;
      this.sirenOsc.frequency.setTargetAtTime(sFreq, t, 0.04);
      this.sirenGain.gain.setTargetAtTime(0.05, t, 0.15);
    } else {
      this.sirenGain.gain.setTargetAtTime(0, t, 0.2);
    }
  }

  playCrash(intensity = 0.6) {
    if (!this.ready || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(32, t + 0.22);
    g.gain.setValueAtTime(Math.min(0.45, 0.15 + intensity * 0.3), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.25);
  }

  playCheckpoint() {
    if (!this.ready || !this.ctx) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      const st = t + i * 0.055;
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.22, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      osc.connect(g);
      g.connect(this.master);
      osc.start(st);
      osc.stop(st + 0.3);
    });
  }

  playHorn() {
    if (!this.ready || !this.ctx) return;
    const t = this.ctx.currentTime;
    [349.23, 440.0].forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = freq;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1100;
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.02);
      g.gain.setValueAtTime(0.14, t + 0.28);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }
}

window.GameAudio = GameAudio;

// Kepler Nocturne — Procedural WebAudio synthesizer (zero external audio files)
window.KN = window.KN || {};

KN.AudioEngine = class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastPulse = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration, type = 'sine', gainVal = 0.08, endFreq = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playScanTick(progress) {
    const now = performance.now();
    if (now - this.lastPulse < 150) return;
    this.lastPulse = now;
    this.playTone(320 + progress * 480, 0.09, 'triangle', 0.05);
  }

  playDiscovery() {
    this.playTone(523.25, 0.14, 'triangle', 0.09);
    setTimeout(() => this.playTone(659.25, 0.14, 'triangle', 0.09), 85);
    setTimeout(() => this.playTone(783.99, 0.28, 'sine', 0.1), 170);
    setTimeout(() => this.playTone(1046.5, 0.34, 'sine', 0.08), 260);
  }

  playDock() {
    this.playTone(260, 0.14, 'sine', 0.07, 410);
    setTimeout(() => this.playTone(410, 0.2, 'sine', 0.07, 540), 100);
  }

  playBump() {
    this.playTone(125, 0.18, 'sawtooth', 0.08, 45);
  }

  playFail() {
    this.playTone(250, 0.25, 'sawtooth', 0.08, 105);
    setTimeout(() => this.playTone(155, 0.42, 'sawtooth', 0.07, 60), 200);
  }
};

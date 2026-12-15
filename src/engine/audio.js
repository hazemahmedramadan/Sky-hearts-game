/**
 * Lightweight procedural Web Audio synthesizer for SFX and adaptive sky-fantasy music.
 * Requires no external audio files and degrades silently if Web Audio is unavailable.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.sfxVolume = 0.7;
    this.musicVolume = 0.35;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.mood = 'haven'; // 'haven' | 'adventure' | 'race' | 'boss' | 'victory'
  }

  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      this._syncGains();
      this._startMusicLoop();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolumes(sfx, music, muted = this.muted) {
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.musicVolume = Math.max(0, Math.min(1, music));
    this.muted = muted;
    this._syncGains();
  }

  setMood(mood) {
    this.mood = mood;
  }

  _syncGains() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume * 0.55, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.muted ? 0 : this.musicVolume * 0.28, now, 0.08);
  }

  _tone(freq, dur, type = 'sine', vol = 0.25, slideTo = null, delay = 0, dest = null) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.02, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(dest || this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  playJump() {
    this._tone(280, 0.14, 'triangle', 0.25, 560);
  }

  playBounce() {
    this._tone(240, 0.26, 'sine', 0.34, 880);
    this._tone(440, 0.22, 'triangle', 0.18, 980, 0.04);
  }

  playDodge() {
    this._tone(420, 0.12, 'sine', 0.18, 190);
  }

  playSlash(combo = 0) {
    const base = 360 + combo * 75;
    this._tone(base, 0.11, 'sawtooth', 0.14, base * 0.45);
    this._tone(base * 1.4, 0.08, 'triangle', 0.12, base * 0.7);
  }

  playHit(heavy = false) {
    this._tone(heavy ? 120 : 190, 0.14, 'square', heavy ? 0.3 : 0.2, 65);
  }

  playPlayerHurt() {
    this._tone(220, 0.18, 'sawtooth', 0.28, 110);
    this._tone(160, 0.22, 'triangle', 0.22, 85, 0.06);
  }

  playCoin() {
    this._tone(880, 0.09, 'sine', 0.22);
    this._tone(1320, 0.15, 'sine', 0.22, null, 0.06);
  }

  playHeart() {
    this._tone(523.25, 0.12, 'triangle', 0.24);
    this._tone(659.25, 0.12, 'triangle', 0.24, null, 0.07);
    this._tone(783.99, 0.22, 'sine', 0.26, null, 0.14);
  }

  playSwitch() {
    this._tone(587.33, 0.11, 'triangle', 0.24);
    this._tone(880, 0.18, 'triangle', 0.24, null, 0.07);
  }

  playCheckpoint() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this._tone(f, 0.24, 'sine', 0.2, null, idx * 0.07);
    });
  }

  playShard() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, idx) => {
      this._tone(f, 0.32, 'triangle', 0.24, null, idx * 0.08);
    });
  }

  playBossSlam() {
    this._tone(110, 0.35, 'sawtooth', 0.32, 42);
    this._tone(75, 0.4, 'sine', 0.35, 36);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
    notes.forEach((f, idx) => {
      this._tone(f, idx === notes.length - 1 ? 0.65 : 0.2, 'triangle', 0.26, null, idx * 0.11);
    });
  }

  _startMusicLoop() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    const scales = {
      haven: [261.63, 329.63, 392.0, 493.88, 523.25, 493.88, 392.0, 329.63],
      adventure: [293.66, 349.23, 440.0, 523.25, 587.33, 523.25, 440.0, 349.23],
      race: [329.63, 392.0, 493.88, 659.25, 587.33, 493.88, 392.0, 440.0],
      boss: [220.0, 261.63, 311.13, 293.66, 220.0, 196.0, 246.94, 220.0],
      victory: [392.0, 493.88, 587.33, 783.99, 659.25, 587.33, 493.88, 587.33],
    };
    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || this.musicVolume <= 0.01) return;
      const pattern = scales[this.mood] || scales.haven;
      const note = pattern[this.musicStep % pattern.length];
      const dur = this.mood === 'race' ? 0.22 : 0.38;
      const type = this.mood === 'boss' ? 'triangle' : 'sine';
      this._tone(note, dur, type, 0.16, null, 0, this.musicGain);
      if (this.musicStep % 4 === 0) {
        this._tone(note * 0.5, 0.6, 'sine', 0.18, null, 0, this.musicGain);
      }
      this.musicStep++;
    }, 320);
  }
}

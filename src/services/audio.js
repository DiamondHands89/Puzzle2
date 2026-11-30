// Procedural sound effects via WebAudio — no audio assets to ship or license.
// Chips are soft marimba ticks on a pentatonic scale, so several chisels
// working at once sound like a little tune rather than noise.

const PENTATONIC = [0, 2, 4, 7, 9];

function noteFreq(semitonesFromA4) {
  return 440 * Math.pow(2, semitonesFromA4 / 12);
}

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.lastChip = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      const delay = this.ctx.createDelay(1);
      delay.delayTime.value = 0.14;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.22;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.25;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 2800;
      this.master.connect(this.ctx.destination);
      this.master.connect(delay);
      delay.connect(lp);
      lp.connect(fb);
      fb.connect(delay);
      lp.connect(wet);
      wet.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, { type = 'sine', vol = 0.15, attack = 0.004, glide = 0, delay = 0 } = {}) {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * glide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** One chip. `step` walks up the scale as a chisel works through its count. */
  chip(step = 0, slot = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastChip < 0.035) return; // many chisels at once: keep it musical
    this.lastChip = now;
    const deg = (step + slot * 2) % PENTATONIC.length;
    const oct = Math.floor((step + slot * 2) / PENTATONIC.length) % 2;
    const f = noteFreq(PENTATONIC[deg] + 12 * oct + 3);
    this.tone(f, 0.12, { type: 'triangle', vol: 0.06 });
    this.tone(f * 2.01, 0.05, { type: 'sine', vol: 0.025 });
  }

  deploy() {
    this.tone(340, 0.16, { type: 'sine', vol: 0.09, glide: 1.9 });
    this.tone(680, 0.08, { type: 'triangle', vol: 0.03, delay: 0.05 });
  }

  done() {
    [0, 7, 12].forEach((s, i) => this.tone(noteFreq(s + 15), 0.28, { vol: 0.07, delay: i * 0.045 }));
  }

  blocked() {
    this.tone(180, 0.12, { type: 'square', vol: 0.03, glide: 0.8 });
  }

  stall() {
    this.tone(260, 0.2, { type: 'triangle', vol: 0.04, glide: 0.85 });
  }

  win() {
    const seq = [0, 4, 7, 12, 16, 19, 24];
    seq.forEach((s, i) => {
      this.tone(noteFreq(s + 3), 0.6, { vol: 0.1, delay: i * 0.075 });
      this.tone(noteFreq(s + 15), 0.4, { vol: 0.03, type: 'triangle', delay: i * 0.075 });
    });
  }

  fail() {
    this.tone(330, 0.5, { type: 'triangle', vol: 0.08, glide: 0.5 });
    this.tone(247, 0.6, { type: 'sine', vol: 0.06, glide: 0.5, delay: 0.12 });
  }

  unlockSlot() {
    [0, 4, 7, 11, 14].forEach((s, i) => this.tone(noteFreq(s + 8), 0.35, { vol: 0.07, delay: i * 0.05 }));
  }

  coin() {
    this.tone(1318, 0.09, { type: 'square', vol: 0.025 });
    this.tone(1760, 0.22, { type: 'square', vol: 0.025, delay: 0.07 });
  }

  click() {
    this.tone(880, 0.05, { type: 'sine', vol: 0.05 });
  }

  hint() {
    [0, 7, 12].forEach((s, i) => this.tone(noteFreq(s + 10), 0.3, { vol: 0.07, delay: i * 0.05 }));
  }
}

// Lyd. Effektene lages i kode med Web Audio, uten lydfiler. Alt er stille til
// brukeren har trykket på startskjermen, slik nettleserne krever.

import { lyder, standard } from '../config/lyd.js';
import { Musikk } from './musikk.js';

export class Lyd {
  constructor(dirigent) {
    this.d = dirigent;
    this.ctx = null;
    this.effekterPa = true;
    this.musikkPa = true;
    this.sist = {};
  }

  // Kalles fra et klikk.
  start() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.effekter = this.ctx.createGain();
    this.effekter.gain.value = standard.effekter;
    this.effekter.connect(this.ctx.destination);
    this.musikkGain = this.ctx.createGain();
    this.musikkGain.gain.value = standard.musikk;
    this.musikkGain.connect(this.ctx.destination);
    this.musikk = new Musikk(this.ctx, this.musikkGain);
    this.musikk.byttet = (ny) => { this.musikkGain = ny; };
    if (this.musikkPa) this.musikk.start();
  }

  byttEffekter() {
    this.effekterPa = !this.effekterPa;
    return this.effekterPa;
  }

  byttMusikk() {
    this.musikkPa = !this.musikkPa;
    if (this.musikk) { if (this.musikkPa) this.musikk.start(); else this.musikk.stopp(); }
    return this.musikkPa;
  }

  // Musikken dempes under oppgjøret.
  demp(pa) {
    if (!this.ctx) return;
    this.musikkGain.gain.setTargetAtTime(pa ? standard.musikk * 0.3 : standard.musikk, this.ctx.currentTime, 0.1);
  }

  spill(navn, prio = 'normal') {
    const toner = lyder[navn];
    if (!this.ctx || !this.effekterPa || !toner) return;
    // På 4× spilles bare det viktigste, og samme lyd høyst én gang per 80 ms.
    if (this.d.lastNa >= 4 && prio !== 'kritisk') return;
    const na = performance.now();
    if (na - (this.sist[navn] || 0) < 80) return;
    this.sist[navn] = na;

    const t0 = this.ctx.currentTime;
    for (const [form, fra, til, varer, styrke, vent] of toner) {
      const start = t0 + vent;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(styrke * 0.5, start + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + varer);
      gain.connect(this.effekter);
      let kilde;
      if (form === 'stoy') {
        const lengde = Math.ceil(this.ctx.sampleRate * varer);
        const buffer = this.ctx.createBuffer(1, lengde, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < lengde; i++) data[i] = Math.random() * 2 - 1;
        kilde = this.ctx.createBufferSource();
        kilde.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(fra, start);
        filter.frequency.linearRampToValueAtTime(til, start + varer);
        kilde.connect(filter);
        filter.connect(gain);
      } else {
        kilde = this.ctx.createOscillator();
        kilde.type = form;
        kilde.frequency.setValueAtTime(fra, start);
        kilde.frequency.linearRampToValueAtTime(til, start + varer);
        kilde.connect(gain);
      }
      kilde.start(start);
      kilde.stop(start + varer + 0.02);
    }
  }
}

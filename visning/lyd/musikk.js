// Musikken: en kort chiptune-sløyfe av «Jingle Bells» (James Lord Pierpont,
// 1857, i det fri). Arrangementet er vårt eget og spilles med Web Audio.
// Ingen innspilling er brukt.

const HZ = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, C3: 130.81, F3: 174.61, G3: 196.0, D3: 146.83 };

// [tone, lengde i åttedeler]. Refrenget, to ganger med hver sin slutt.
const MELODI = [
  ['E5', 2], ['E5', 2], ['E5', 4], ['E5', 2], ['E5', 2], ['E5', 4],
  ['E5', 2], ['G5', 2], ['C5', 3], ['D5', 1], ['E5', 8],
  ['F5', 2], ['F5', 2], ['F5', 3], ['F5', 1], ['F5', 2], ['E5', 2], ['E5', 2], ['E5', 1], ['E5', 1],
  ['E5', 2], ['D5', 2], ['D5', 2], ['E5', 2], ['D5', 4], ['G5', 4],
  ['E5', 2], ['E5', 2], ['E5', 4], ['E5', 2], ['E5', 2], ['E5', 4],
  ['E5', 2], ['G5', 2], ['C5', 3], ['D5', 1], ['E5', 8],
  ['F5', 2], ['F5', 2], ['F5', 3], ['F5', 1], ['F5', 2], ['E5', 2], ['E5', 2], ['E5', 1], ['E5', 1],
  ['G5', 2], ['G5', 2], ['F5', 2], ['D5', 2], ['C5', 8],
];
// Én basstone per takt (åtte åttedeler).
const BASS = ['C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'D3', 'G3', 'C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'G3', 'C3'];
const ATTEDEL = 0.19;

export class Musikk {
  constructor(ctx, ut) {
    this.ctx = ctx;
    this.ut = ut;
    this.timer = null;
  }

  tone(form, hz, start, varer, styrke) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = form;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(styrke, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + varer);
    o.connect(g);
    g.connect(this.ut);
    o.start(start);
    o.stop(start + varer + 0.02);
  }

  // Legger hele sløyfen i kalenderen og gir lengden i sekunder.
  sloyfe(start) {
    let t = start;
    for (const [tone, lengde] of MELODI) {
      this.tone('square', HZ[tone], t, lengde * ATTEDEL * 0.9, 0.12);
      t += lengde * ATTEDEL;
    }
    BASS.forEach((tone, i) => {
      for (let slag = 0; slag < 2; slag++) {
        this.tone('triangle', HZ[tone], start + (i * 8 + slag * 4) * ATTEDEL, ATTEDEL * 3, 0.22);
      }
    });
    return t - start;
  }

  start() {
    if (this.timer) return;
    let neste = this.ctx.currentTime + 0.1;
    const fyll = () => {
      while (neste < this.ctx.currentTime + 1) neste += this.sloyfe(neste);
    };
    fyll();
    this.timer = setInterval(fyll, 500);
    this.ut.gain.cancelScheduledValues(this.ctx.currentTime);
  }

  // Tonene som alt er lagt i kalenderen, klinger ut. Derfor kobles utgangen fra.
  stopp() {
    clearInterval(this.timer);
    this.timer = null;
    const gammel = this.ut;
    const ny = this.ctx.createGain();
    ny.gain.value = gammel.gain.value;
    ny.connect(this.ctx.destination);
    gammel.disconnect();
    this.ut = ny;
    this.byttet?.(ny);
  }
}

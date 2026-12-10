// Dirigenten spiller beats i den rekkefølgen de kom. Pynt (tenking, søk, puff)
// blokkerer aldri og droppes når køen er lang. Alt annet spilles ett om gangen.
// Farten følger køen: jo mer som venter, jo fortere går det.

import { varighet } from '../config/beats.js';

export class Dirigent {
  constructor() {
    this.ko = [];
    this.animer = [];
    this.grunnfart = 1;   // fra ?fart= og tastene [ og ]
    this.tempo = 0.4;     // hvor fort animasjonene går. 1 er planens tider, lavere er roligere
    this.lastNa = 1;      // 1, 2 eller 4: hvor mye køen presser farten opp
    this.fart = 1;        // grunnfart × tempo × lasten akkurat nå
    this.pause = false;
    this.tid = 0;         // spilletid i sekunder
    this.gar = false;
    this.spiller = null;  // siste beat som ble startet
    this.spill = async () => {};
    this.paBeat = () => {};
    this.generasjon = 0;
  }

  // Sekunder med animasjon som venter, regnet på 1×.
  ventende() {
    let s = 0;
    for (const b of this.ko) if (b.prio !== 'pynt') s += varighet[b.type] ?? 0.25;
    return s;
  }

  last() {
    // Regnet i sekunder slik de faktisk vil ta med dette tempoet.
    const s = this.ventende() / this.tempo;
    return s < 6 ? 1 : s < 15 ? 2 : 4;
  }

  // Kalles for hvert bilde, med sekunder siden sist.
  tikk(dt) {
    if (this.pause) return;
    this.lastNa = this.last();
    this.fart = this.grunnfart * this.tempo * this.lastNa;
    const d = dt * this.fart;
    this.tid += d;
    for (const a of [...this.animer]) {
      a.t += d;
      const f = a.varer <= 0 ? 1 : Math.min(1, a.t / a.varer);
      try { a.fn(f); } catch (feil) { console.error(feil); }
      if (f >= 1) {
        this.animer.splice(this.animer.indexOf(a), 1);
        a.ferdig();
      }
    }
  }

  // Kjører fn(0..1) over «varer» sekunder spilletid.
  anim(varer, fn = () => {}) {
    return new Promise((ferdig) => this.animer.push({ t: 0, varer, fn, ferdig }));
  }

  vent(sek) { return this.anim(sek); }

  leggTil(beat) {
    if (!beat) return;
    this.ko.push(beat);
    this.kjor();
  }

  async kjor() {
    if (this.gar) return;
    this.gar = true;
    const gen = this.generasjon;
    while (this.ko.length && gen === this.generasjon) {
      const b = this.ko.shift();
      try {
        // Verden oppdateres alltid, også når animasjonen droppes.
        b.anvend?.();
        if (b.prio === 'pynt') {
          if (this.last() < 4) { this.paBeat(b); this.spill(b).catch((f) => console.error(f)); }
        } else {
          this.spiller = b;
          this.paBeat(b);
          await this.spill(b);
        }
      } catch (feil) {
        console.error('beat feilet', b.type, feil);
      }
    }
    if (gen === this.generasjon) { this.gar = false; this.spiller = null; this.paBeat(null); }
  }

  get ledig() { return !this.gar && this.ko.length === 0; }

  // Ny kjøring: kast køen og gjør ferdig alt som animeres.
  tom() {
    this.generasjon++;
    this.ko = [];
    const gamle = this.animer;
    this.animer = [];
    for (const a of gamle) a.ferdig();
    this.gar = false;
    this.spiller = null;
  }
}

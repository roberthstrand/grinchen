// Figurene: én per agent. Står på hjemplassen sin, vipper mellom to bilder,
// viser emotes over hodet og legger seg ned når karakteren har falt.

import { P } from './palett.js';

export class Figur {
  constructor(piksel, agent) {
    this.p = piksel;
    this.agent = agent;
    this.rolle = agent.rolle;
    [this.x, this.y] = agent.hjem;
    this.hjem = [...agent.hjem];
    this.sprite = piksel.sprite(`${this.rolle}_idle0`, { ax: 0.5, ay: 1 });
    this.sprite.synlig = false;
    this.emote = piksel.sprite('tenk', { ax: 0.5, ay: 1, lag: 6000 });
    this.emote.synlig = false;
    this.hpBak = piksel.sprite('hvit', { ax: 0.5, ay: 0, lag: 5990, farge: P.natt });
    this.hpFyll = piksel.sprite('hvit', { ax: 0, ay: 0, lag: 5991, farge: P.rod });
    this.hpBak.synlig = this.hpFyll.synlig = false;
    this.synlig = false;
    this.falt = false;
    this.handling = false;   // viser handlingsbildet
    this.tenker = false;
    this.emoteNavn = null;
    this.emoteSlutt = 0;
    this.hp = null;          // { hp, maks } for dem som har livslinje over hodet
    this.blink = 0;          // sekunder igjen med rødt blink
    this.skjult = false;     // midlertidig borte (snikangrep)
    this.fase = Math.random() * 10;
  }

  get hode() { return [this.x, this.y - 22]; }

  visEmote(navn, sek = 0.8) {
    this.emoteNavn = navn;
    this.emoteSlutt = performance.now() + sek * 1000;
  }

  oppdater(na, dt) {
    const s = this.sprite;
    s.synlig = this.synlig && !this.skjult;
    s.x = this.x; s.y = this.y;
    s.lag = 1000 + Math.round(this.y);
    const liggende = this.falt && !this.handling;
    if (liggende) s.sett(`${this.rolle}_falt`);
    else if (this.handling) s.sett(`${this.rolle}_act`);
    else s.sett(`${this.rolle}_idle${Math.floor(na / 500 + this.fase) % 2}`);
    if (this.blink > 0) {
      this.blink -= dt;
      s.farge = Math.floor(this.blink * 16) % 2 ? P.rod : '#ffffff';
    } else {
      s.farge = this.falt ? '#8a93a0' : '#ffffff';
    }

    let emote = null;
    if (this.emoteNavn && na < this.emoteSlutt) emote = this.emoteNavn;
    else if (this.falt) emote = 'svimmel';
    else if (this.tenker) emote = 'tenk';
    const e = this.emote;
    e.synlig = s.synlig && !!emote;
    if (emote) {
      e.sett(emote);
      e.x = this.x;
      e.y = this.y - (liggende ? 15 : 25) - (Math.floor(na / 300) % 2);
    }

    const vis = s.synlig && this.hp && this.hp.maks > 0;
    this.hpBak.synlig = this.hpFyll.synlig = !!vis;
    if (vis) {
      const topp = this.y - (liggende ? 21 : 31);
      this.hpBak.x = this.x; this.hpBak.y = topp; this.hpBak.sx = 18 / 4; this.hpBak.sy = 4 / 4;
      const andel = Math.max(0, Math.min(1, this.hp.hp / this.hp.maks));
      this.hpFyll.x = this.x - 8; this.hpFyll.y = topp + 1;
      this.hpFyll.sx = Math.round(16 * andel) / 4; this.hpFyll.sy = 2 / 4;
      this.hpFyll.synlig = andel > 0;
      this.hpFyll.farge = andel > 0.5 ? P.gronn : andel > 0.25 ? P.gull : P.rod;
    }
  }

  fjern() {
    for (const s of [this.sprite, this.emote, this.hpBak, this.hpFyll]) s.fjern();
  }
}

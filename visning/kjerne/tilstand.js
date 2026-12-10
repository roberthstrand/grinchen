// Verdenen slik visningen kjenner den: agentene, gruppen, kjøringen som pågår og
// rundene som er spilt av. Tall om gruppen kommer fra tavla. Det eneste
// visningen regner ut selv, er gruppen ved start av en kjøring og mellom runder
// som ikke er spilt av ennå. Slike verdier er merket «avledet».

import { roller, ukjentRolle, ledigePlasser, rolleForNavn, rolleForKlasse } from '../config/roller.js';
import { nivaForXp, tilNesteNiva, maksHp } from '../config/klasser.js';

const lik = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const stor = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export class Tilstand {
  constructor() {
    this.lyttere = {};
    this.ukjent = { agenter: new Set(), verktoy: new Set(), typer: new Set(), felt: new Set(), tavlefelt: new Set() };
    this.tavle = null;
    this.nullstill();
  }

  pa(navn, fn) { (this.lyttere[navn] ||= []).push(fn); }
  meld(navn, data) { for (const fn of this.lyttere[navn] || []) fn(data); }

  // Ny kjøring i loggen: alt som hører til kjøringen glemmes. Tavla beholdes.
  nullstill() {
    this.agenter = new Map();
    this.logg = [];
    this.sluppet = [];       // rundene som er spilt av i denne kjøringen
    this.startNr = null;     // kjøringen gruppen er satt opp for
    this.gruppe = null;      // null til en tavle er lest
    this.bareSluttverdier = false;
    this.oppdragTilSkurk = 0;
    this.taktikk = '';
    this.gaver = new Set();  // plantede filer
    this.ferdig = false;
    this.meld('nullstilt');
  }

  // ── Agenter ──

  agent(navn) {
    const nokkel = String(navn || '?').toLowerCase();
    let a = this.agenter.get(nokkel);
    if (a) return a;
    let rolle = rolleForNavn(nokkel);
    if (!rolle) {
      const k = this.tavle?.gruppen.find((g) => lik(g.navn, nokkel));
      rolle = k ? rolleForKlasse(k.klasse) : null;
    }
    // To agenter med samme rolle: den andre får en ledig plass.
    const opptatt = rolle && [...this.agenter.values()].some((x) => x.rolle === rolle.id);
    let hjem = rolle && !opptatt ? rolle.hjem : null;
    if (!hjem) {
      const brukt = [...this.agenter.values()].filter((x) => x.ledigPlass).length;
      hjem = ledigePlasser[brukt % ledigePlasser.length];
    }
    if (!rolle) this.ukjent.agenter.add(nokkel);
    const r = rolle || ukjentRolle;
    a = { nokkel, navn: stor(nokkel), rolle: r.id, farge: r.farge, hjem, ledigPlass: !rolle || opptatt, sett: false };
    this.agenter.set(nokkel, a);
    return a;
  }

  medRolle(id) { return [...this.agenter.values()].find((a) => a.rolle === id) || null; }

  // ── Tavla ──

  settTavle(t) {
    this.tavle = t;
    if (!t) return;
    const k = this.kjoring();
    if (k && this.startNr !== k.nr) {
      this.startNr = k.nr;
      this.settOppGruppe(t, k);
    } else if (!k && !this.gruppe) {
      this.gruppe = t.gruppen.map((c) => ({ ...c, avledet: false }));
    }
    this.kanskjeSnapp();
    this.meld('tavle');
  }

  get harTavle() { return !!this.tavle; }
  kjoring() { return this.tavle?.kjoringer.at(-1) || null; }

  // Runde k (fra 1) i kjøringen som pågår, om tavla har den.
  runde(k) {
    const kj = this.kjoring();
    if (!kj || k > this.tavle.synlig) return null;
    return kj.runder[k - 1] || null;
  }

  antallRunderPaTavla() {
    const kj = this.kjoring();
    return kj ? Math.min(kj.runder.length, this.tavle.synlig) : 0;
  }

  // Gruppen ved start av kjøringen: det tavla sier nå, minus det rundene i
  // kjøringen ga. Gruppen har alltid hvilt til fulle livspoeng ved start.
  settOppGruppe(t, k) {
    this.bareSluttverdier = false;
    if (k.gruppenFor?.length) {
      // Backend har skrevet gruppen ved start: da trengs ingen utregning.
      this.gruppe = k.gruppenFor.map((c) => ({ ...c, avledet: false }));
      for (const r of this.sluppet) { this.anvendTreff(r, true); this.anvendGevinster(r, true); }
      return;
    }
    if (k.runder.length === 0) {
      this.gruppe = t.gruppen.map((c) => ({ ...c, avledet: t.avledet }));
      return;
    }
    const start = [];
    for (const c of t.gruppen) {
      let fatt = 0;
      for (const r of k.runder) for (const g of r.gevinster) if (lik(g.navn, c.navn)) fatt += g.xp;
      const xp = c.xp - fatt;
      const niva = nivaForXp(xp);
      const mh = maksHp(c.klasse, niva);
      if (mh == null || xp < 0) { start.length = 0; break; }
      start.push({ ...c, xp, niva, tilNesteNiva: tilNesteNiva(xp), hp: mh, maksHp: mh, falt: false, avledet: true });
    }
    if (start.length) {
      this.gruppe = start;
      for (const r of this.sluppet) { this.anvendTreff(r, true); this.anvendGevinster(r, true); }
    } else {
      // Ukjent klasse: ingenting å regne ut fra. Vis det tavla sier nå.
      this.gruppe = t.gruppen.map((c) => ({ ...c, avledet: false }));
      this.bareSluttverdier = true;
    }
  }

  // Er alle rundene på tavla spilt av, er tavlas gruppe fasiten.
  kanskjeSnapp() {
    const kj = this.kjoring();
    if (!kj || !this.gruppe || this.tavle.avledet) return;
    if (this.sluppet.length === kj.runder.length) {
      this.gruppe = this.tavle.gruppen.map((c) => ({ ...c, avledet: false }));
      this.bareSluttverdier = false;
    }
  }

  karakter(navn) { return this.gruppe?.find((c) => lik(c.navn, navn)) || null; }

  anvendTreff(r, stille) {
    const t = r.treff;
    const c = t && this.karakter(t.til);
    if (c && !this.bareSluttverdier) {
      c.hp = t.hpEtter; c.maksHp = t.maksHp; c.falt = t.falt; c.avledet = true;
    }
    if (!stille) this.meld('gruppe');
  }

  anvendGevinster(r, stille) {
    if (!this.bareSluttverdier) {
      for (const g of r.gevinster) {
        const c = this.karakter(g.navn);
        if (!c) continue;
        c.xp += g.xp;
        if (g.nyttNiva > 0) {
          const ny = maksHp(c.klasse, g.nyttNiva);
          if (ny != null) { c.hp += ny - c.maksHp; c.maksHp = ny; }
          c.niva = g.nyttNiva;
          c.falt = c.hp === 0;
        }
        c.tilNesteNiva = tilNesteNiva(c.xp);
        c.avledet = true;
      }
    }
    if (!stille) this.meld('gruppe');
  }

  // Runden er spilt av: den vises i rundeloggen, og gruppen rettes mot tavla.
  rundeFerdig(r) {
    this.sluppet.push(r);
    this.kanskjeSnapp();
    this.meld('runde', r);
    this.meld('gruppe');
  }

  // Runden som telleren viser: oppdragene til Grinchen, ellers rundene som er gjort opp.
  rundeNr() { return Math.max(this.oppdragTilSkurk, this.sluppet.length); }
}

export { roller, lik };

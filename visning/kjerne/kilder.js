// Kildene: hendelsesloggen og resultattavla, enten direkte fra backend mens den
// kjører (LiveKilde) eller fra en lagret kjøring (ReplayKilde). Begge bare
// leser. Ingenting her kan bremse eller stoppe agentene.

import { lesKall } from './normaliser.js';
import { nivaForXp, tilNesteNiva, maksHp } from '../config/klasser.js';

async function hentTekst(url) {
  try {
    const svar = await fetch(url + (url.includes('?') ? '&' : '?') + 'v=' + Date.now(), { cache: 'no-store' });
    return svar.ok ? await svar.text() : null;
  } catch {
    return null;
  }
}

// Tavla finnes både som ren JSON og som tavle({...});
function lesTavle(tekst) {
  if (!tekst) return null;
  try { return JSON.parse(tekst); } catch { /* ikke ren JSON */ }
  return lesKall(tekst.replace(/\n/g, ' '), 'tavle')[0] ?? null;
}

export class LiveKilde {
  constructor({ logg, tavle, paNyKjoring, paHendelse, paTavle }) {
    this.loggUrl = logg;
    this.tavleUrl = tavle;
    this.paNyKjoring = paNyKjoring;
    this.paHendelse = paHendelse;
    this.paTavle = paTavle;
    this.linjer = 0;        // linjer levert fra loggen
    this.forste = null;     // første linje, for å oppdage at filen er startet på nytt
    this.sistTavle = null;
    this.tavleMangler = true;
    this.loggMangler = true;
    this.opptatt = false;
    this.ferdigLevert = false;
  }

  start() {
    this.hentLogg();
    this.hentTavle();
    setInterval(() => this.hentLogg(), 400);
    setInterval(() => this.hentTavle(), 1000);
  }

  async hentLogg() {
    if (this.opptatt) return;
    this.opptatt = true;
    try {
      const tekst = await hentTekst(this.loggUrl);
      this.loggMangler = tekst == null;
      if (tekst == null) return;
      const linjer = tekst.split('\n').filter((l) => l.trim());
      if (linjer.length < this.linjer || (this.linjer > 0 && linjer[0] !== this.forste)) {
        this.linjer = 0;
      }
      if (linjer.length === 0) return;
      if (this.linjer === 0) {
        this.forste = linjer[0];
        await this.paNyKjoring();
      }
      const nye = linjer.slice(this.linjer);
      this.linjer = linjer.length;
      for (const ra of lesKall(nye.join('\n'), 'verksted')) await this.paHendelse(ra);
    } finally {
      this.opptatt = false;
    }
  }

  async hentTavle() {
    const tekst = await hentTekst(this.tavleUrl);
    this.tavleMangler = tekst == null;
    if (tekst == null || tekst === this.sistTavle) return;
    const ra = lesTavle(tekst);
    if (!ra) return;
    this.sistTavle = tekst;
    await this.paTavle(ra);
  }
}

// Spiller en lagret kjøring: <fil>.logg.js i loggens egen takt, og <fil>.tavle.js
// slik backend ville skrevet den underveis. En runde blir synlig på tavla når
// klokka passerer tidspunktet den ble registrert.
export class ReplayKilde {
  constructor({ fil, fart, paNyKjoring, paHendelse, paTavle }) {
    this.fil = fil;
    this.fart = fart;
    this.paNyKjoring = paNyKjoring;
    this.paHendelse = paHendelse;
    this.paTavle = paTavle;
    this.tavleMangler = true;
    this.loggMangler = true;
    this.ferdigLevert = false;
    this.pause = false;
  }

  async start() {
    const [logg, tavle] = await Promise.all([hentTekst(this.fil + '.logg.js'), hentTekst(this.fil + '.tavle.js')]);
    this.loggMangler = logg == null;
    this.tavleMangler = tavle == null;
    this.tavle = lesTavle(tavle);
    // Del loggen i kjøringer: løpenummeret starter på nytt for hver.
    this.kjoringer = [];
    let sist = Infinity;
    for (const e of lesKall(logg || '', 'verksted')) {
      const n = Number(e.n) || 0;
      if (n <= sist && n <= 1 || this.kjoringer.length === 0) this.kjoringer.push([]);
      this.kjoringer.at(-1).push(e);
      sist = n;
    }
    this.spill();
  }

  // Tavla slik den så ut «ms» inn i loggkjøring nr. i (fra 0).
  tavleVed(i, ms, slutt) {
    const t = this.tavle;
    if (!t || !Array.isArray(t.kjoringer)) return t;
    const antall = t.kjoringer.length;
    const idx = Math.max(0, antall - (this.kjoringer.length - i));
    const kj = t.kjoringer[idx];
    if (!kj) return t;
    const startet = Date.parse(kj.startet);
    const runder = Array.isArray(kj.runder) ? kj.runder : [];
    let synlig = 0;
    for (const r of runder) {
      const tid = Date.parse(r.tid);
      if (slutt || !Number.isFinite(tid) || !Number.isFinite(startet) || tid - startet <= ms) synlig++;
      else break;
    }
    const siste = idx === antall - 1;
    let gruppen = t.gruppen;
    if (!siste && Array.isArray(gruppen)) {
      // Gruppen etter en tidligere kjøring står ikke på tavla. Den regnes ut
      // fra erfaringen de senere kjøringene ga, og merkes som avledet.
      gruppen = gruppen.map((c) => {
        let senere = 0;
        for (const k of t.kjoringer.slice(idx + 1)) {
          for (const r of k.runder || []) for (const g of r.gevinster || []) {
            if (String(g.navn).toLowerCase() === String(c.navn).toLowerCase()) senere += g.xp || 0;
          }
        }
        const xp = c.xp - senere;
        const niva = nivaForXp(xp);
        const mh = maksHp(c.klasse, niva) ?? c.maksHp;
        return { ...c, xp, niva, tilNesteNiva: tilNesteNiva(xp), hp: mh, maksHp: mh, falt: false };
      });
    }
    return {
      ...t,
      gruppen,
      kjoringer: t.kjoringer.slice(0, idx + 1).map((k, j) => (j === idx
        ? { ...k, ferdig: slutt ? k.ferdig : false, avbrutt: slutt ? k.avbrutt : false }
        : k)),
      _synlig: synlig,
      _avledet: !siste,
    };
  }

  async spill() {
    const sov = (ms) => new Promise((r) => setTimeout(r, ms));
    for (let i = 0; i < this.kjoringer.length; i++) {
      const hendelser = this.kjoringer[i];
      let sistSynlig = -1;
      const tavle = async (ms, slutt) => {
        const t = this.tavleVed(i, ms, slutt);
        if (!t) return;
        if (t._synlig !== sistSynlig || slutt) { sistSynlig = t._synlig; await this.paTavle(t); }
      };
      await tavle(0, false);
      await this.paNyKjoring();
      let klokke = 0;
      let sist = performance.now();
      for (const e of hendelser) {
        const mal = Number(e.ms) || 0;
        while (klokke < mal) {
          await sov(Math.min(40, Math.max(1, (mal - klokke) / this.fart())));
          const na = performance.now();
          if (!this.pause) klokke += (na - sist) * this.fart();
          sist = na;
          await tavle(klokke, false);
        }
        await tavle(Math.max(klokke, mal), false);
        await this.paHendelse(e);
      }
      await tavle(Infinity, true);
      if (i < this.kjoringer.length - 1) await sov(12000 / this.fart());
    }
    this.ferdigLevert = true;
  }

  hentTavle() { return Promise.resolve(); }
  hentLogg() { return Promise.resolve(); }
}

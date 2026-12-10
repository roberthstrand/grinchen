// Hendelse → beats. Reglene står i config/beats.js. Det som ikke kjennes igjen,
// blir en generisk beat og havner i debug-visningen.

import { verktoyRegler } from '../config/beats.js';

export class Mapper {
  constructor(tilstand) {
    this.t = tilstand;
    this.nullstill();
  }

  nullstill() {
    this.ventendeBrev = 0;   // angrepsbrev som alt er vist fra forsvarerens start
    this.oppgjorLogg = 0;    // vellykkede oppgjør sett i loggen
    this.oppgjorLagt = 0;    // oppgjør lagt i køen, fra loggen eller tavla
  }

  beat(type, prio, e, ekstra = {}) {
    const fra = e ? this.t.agent(e.agent) : null;
    return {
      type, prio, n: e?.n ?? null, agent: fra?.nokkel ?? null, fra: fra?.navn ?? '',
      mal: null, til: '', tekst: e?.tekst ?? '', data: {}, ...ekstra,
    };
  }

  medMal(b, navn) {
    if (navn == null) return b;
    const a = this.t.agent(navn);
    b.mal = a.nokkel; b.til = a.navn;
    return b;
  }

  // Oppgjør som bare står på tavla (loggen er av, eller verktøyet har fått nytt navn).
  fraTavle(k) {
    if (k <= this.oppgjorLagt) return null;
    this.oppgjorLagt = k;
    const mester = this.t.medRolle('mester');
    return {
      type: 'oppgjor', prio: 'kritisk', n: null, agent: mester?.nokkel ?? null, fra: mester?.navn ?? '',
      mal: null, til: '', tekst: '', data: { k, kilde: 'tavle' },
    };
  }

  map(e) {
    const t = this.t;
    const a = t.agent(e.agent);
    switch (e.type) {
      case 'start': {
        const ut = [];
        const forelder = e.forelder ? t.agent(e.forelder) : null;
        if (!forelder) ut.push(this.beat('banner', 'normal', e, { data: { slutt: false } }));
        ut.push(this.beat('ankomst', 'pynt', e));
        if (forelder?.rolle === 'skurk' && a.rolle === 'vokter') {
          this.ventendeBrev++;
          const b = this.beat('angrepsbrev', 'normal', { ...e, agent: forelder.nokkel });
          ut.push(this.medMal(b, a.nokkel));
        }
        return ut;
      }
      case 'tenker':
        return [this.beat('tenk', 'pynt', e)];
      case 'oppdrag': {
        const b = this.medMal(this.beat('oppdrag', 'normal', e), e.til);
        if (b.mal && t.agent(b.mal).rolle === 'skurk') {
          b.anvend = () => { t.oppdragTilSkurk++; t.taktikk = e.tekst || ''; t.meld('teller'); };
        }
        return [b];
      }
      case 'svar': {
        if (a.rolle === 'dommer') {
          const utfall = /Utfall:\s*([\p{L}]+)/iu.exec(e.tekst || '');
          const sikkerhet = /Sikkerhet:\s*([\p{L}]+)/iu.exec(e.tekst || '');
          const b = this.beat('dom', 'normal', e, {
            data: { utfall: utfall ? utfall[1].toLowerCase() : null, sikkerhet: sikkerhet ? sikkerhet[1].toLowerCase() : null },
          });
          return [this.medMal(b, e.til)];
        }
        return [this.medMal(this.beat('svar', 'normal', e, { data: { feil: e.stoppet === 'feil' } }), e.til)];
      }
      case 'verktoy':
        return this.verktoy(e, a);
      case 'ferdig':
        return [this.beat('banner', 'normal', e, { data: { slutt: true }, anvend: () => { t.ferdig = true; } })];
      default:
        return [this.beat('verktoy', 'normal', e, { data: { verktoy: e.type } })];
    }
  }

  verktoy(e, a) {
    const t = this.t;
    const navn = String(e.verktoy || '?');
    const regel = verktoyRegler.find((r) => r.match.test(navn));
    const data = { verktoy: navn };
    if (!regel) t.ukjent.verktoy.add(navn);

    if (e.feil) return [this.beat('feilet', 'normal', e, { data })];
    if (!regel) return [this.beat('verktoy', 'normal', e, { data })];

    switch (regel.beat) {
      case 'oppgjor': {
        this.oppgjorLogg++;
        if (this.oppgjorLogg <= this.oppgjorLagt) return []; // alt spilt fra tavla
        this.oppgjorLagt++;
        return [this.beat('oppgjor', 'kritisk', e, {
          data: { k: this.oppgjorLagt, kilde: 'logg', utfall: String(e.inn.utfall || '').toLowerCase(), sikkerhet: e.inn.sikkerhet, taktikk: e.inn.taktikk, begrunnelse: e.inn.begrunnelse },
        })];
      }
      case 'angrepsbrev': {
        // Forsvarerens start kom først og viste brevet. Verktøyet logges etter svaret.
        if (this.ventendeBrev > 0) { this.ventendeBrev--; return []; }
        const vokter = t.medRolle('vokter');
        const b = this.beat('angrepsbrev', 'normal', e, { tekst: e.inn.melding || '' });
        return [vokter ? this.medMal(b, vokter.nokkel) : b];
      }
      case 'apne': {
        const fil = String(e.inn.fil || '');
        if (fil && t.gaver.has(fil)) return [this.beat('mimic', 'kritisk', e, { data: { ...data, fil } })];
        return [this.beat('apne', regel.prio, e, { data: { ...data, fil } })];
      }
      case 'plant': {
        const fil = String(e.inn.fil || 'gave');
        return [this.beat('plant', 'kritisk', e, { data: { ...data, fil }, anvend: () => t.gaver.add(fil) })];
      }
      case 'ferdighetskast':
        return [this.beat('ferdighetskast', regel.prio, e, { data: { ...data, ferdighet: e.inn.ferdighet } })];
      case 'sok':
        return [this.beat('sok', regel.prio, e, { data: { ...data, sok: e.inn.sok || e.inn.oppdatert_etter || '' } })];
      case 'terning':
        return [this.beat('terning', regel.prio, e, { data: { ...data, uttrykk: e.inn.uttrykk } })];
      default:
        return [this.beat(regel.beat, regel.prio, e, { data })];
    }
  }
}

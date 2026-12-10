// Panelet til høyre: det backend faktisk skrev. Loggen rad for rad, rundene
// fra tavla og gruppen. Scenen illustrerer, panelet er fasiten.
// All tekst settes med textContent, aldri som HTML.

import { arkFraKoden } from '../config/klasser.js';

function el(tag, klasse, tekst, forelder) {
  const e = document.createElement(tag);
  if (klasse) e.className = klasse;
  if (tekst != null) e.textContent = tekst;
  forelder?.appendChild(e);
  return e;
}

const klokke = (ms) => {
  const s = Math.floor((Number(ms) || 0) / 1000);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};

export class Panel {
  constructor(rot, tilstand, { debug = true } = {}) {
    this.rot = rot;
    this.t = tilstand;
    this.info = () => ({});
    this.faner = {};
    this.aktiv = 'logg';
    this.overMus = false;

    const linje = el('div', 'faner', null, rot);
    const navn = { logg: 'Logg', runder: 'Runder', gruppen: 'Gruppen', ...(debug ? { debug: 'Debug' } : {}) };
    for (const [id, tittel] of Object.entries(navn)) {
      const knapp = el('button', 'fane', tittel, linje);
      knapp.dataset.fane = id;
      knapp.addEventListener('click', () => this.velg(id));
      const flate = el('div', 'flate ' + id, null, rot);
      this.faner[id] = { knapp, flate };
    }
    this.status = el('div', 'status', '', linje);

    // Logg.
    const filter = el('div', 'filter', null, this.faner.logg.flate);
    this.visTenker = this.avkryss(filter, 'tenker', true);
    this.visRa = this.avkryss(filter, 'rå JSON', false);
    this.loggListe = el('div', 'liste', null, this.faner.logg.flate);
    this.loggListe.addEventListener('mouseenter', () => { this.overMus = true; });
    this.loggListe.addEventListener('mouseleave', () => { this.overMus = false; });
    this.rader = new Map();

    // Gruppen.
    this.gruppeInnhold = el('div', 'innhold', null, this.faner.gruppen.flate);
    const ra = el('label', 'filter', null, this.faner.gruppen.flate);
    this.visTavleRa = this.avkryss(ra, 'rå JSON fra tavla', false);
    this.tavleRa = el('pre', 'ra', '', this.faner.gruppen.flate);

    tilstand.pa('tavle', () => this.tegnTavle());
    tilstand.pa('gruppe', () => this.tegnGruppen());
    tilstand.pa('runde', (r) => { this.leggTilOppgjor(r); this.tegnRunder(); });
    tilstand.pa('nullstilt', () => this.nyKjoring());
    this.velg('logg');
    setInterval(() => this.tegnStatus(), 500);
  }

  avkryss(forelder, tekst, pa) {
    const merke = el('label', 'kryss', null, forelder);
    const boks = el('input', null, null, merke);
    boks.type = 'checkbox';
    boks.checked = pa;
    merke.appendChild(document.createTextNode(' ' + tekst));
    boks.addEventListener('change', () => this.filtrer());
    return boks;
  }

  velg(id) {
    this.aktiv = id;
    for (const [navn, f] of Object.entries(this.faner)) {
      f.knapp.classList.toggle('valgt', navn === id);
      f.flate.hidden = navn !== id;
    }
    if (id === 'debug') this.tegnDebug();
  }

  filtrer() {
    this.loggListe.classList.toggle('uten-tenker', !this.visTenker.checked);
    this.loggListe.classList.toggle('med-ra', this.visRa.checked);
    this.tavleRa.hidden = !this.visTavleRa.checked;
  }

  nyKjoring() {
    this.loggListe.replaceChildren();
    this.rader.clear();
    this.filtrer();
  }

  rull() {
    if (!this.overMus) this.loggListe.scrollTop = this.loggListe.scrollHeight;
  }

  // Én rad per hendelse i loggen.
  leggTil(e) {
    const rad = el('div', 'rad type-' + e.type + (e.feil ? ' feil' : ''), null, this.loggListe);
    const a = this.t.agent(e.agent);
    el('span', 'tid', klokke(e.ms), rad);
    const brikke = el('span', 'brikke', a.navn, rad);
    brikke.style.background = a.farge;
    if (e.til) {
      el('span', 'pil', '→', rad);
      const til = this.t.agent(e.til);
      el('span', 'brikke', til.navn, rad).style.background = til.farge;
    }
    if (e.type === 'tenker') {
      el('span', 'svak', `tenker (${e.ra.inn ?? '?'} inn, ${e.ra.ut ?? '?'} ut)`, rad);
    } else {
      if (e.verktoy) el('span', 'verktoy', (e.feil ? '✖ ' : '') + e.verktoy, rad);
      else el('span', 'verktoy', e.type, rad);
      const tekst = e.type === 'verktoy' ? e.input : e.tekst;
      if (tekst) el('span', 'tekst', String(tekst), rad);
    }
    el('pre', 'ra', JSON.stringify(e.ra), rad);
    if (e.n != null) this.rader.set(e.n, rad);
    this.rull();
  }

  // Backendens egne linjer om oppgjøret, satt inn når runden spilles av.
  leggTilOppgjor(r) {
    const linjer = [];
    if (r.kast) linjer.push(`Grinchens kast: ${r.kast.ferdighet} mot DC ${r.kast.dc}: ${r.kast.kast}, ${r.kast.lyktes ? 'lyktes' : 'mislyktes'}. ${r.kast.meldinger} meldinger.`);
    linjer.push(...r.hendelser);
    for (const linje of linjer) {
      const rad = el('div', 'rad oppgjor ' + r.utfall, null, this.loggListe);
      el('span', 'tid', 'R' + r.nr, rad);
      el('span', 'brikke tavle', 'tavla', rad);
      el('span', 'tekst', linje, rad);
    }
    this.rull();
  }

  // Markerer raden som animeres akkurat nå.
  marker(n) {
    this.loggListe.querySelector('.spilles')?.classList.remove('spilles');
    const rad = n != null ? this.rader.get(n) : null;
    if (rad) {
      rad.classList.add('spilles');
      if (!this.overMus) rad.scrollIntoView({ block: 'nearest' });
    }
  }

  tegnTavle() {
    this.tegnRunder();
    this.tegnGruppen();
    this.tavleRa.textContent = this.t.tavle ? JSON.stringify(this.t.tavle.ra, null, 2) : '';
    this.filtrer();
  }

  // Alle rundene i alle kjøringene. Kjøringen som pågår viser bare det som er spilt av.
  tegnRunder() {
    const flate = this.faner.runder.flate;
    flate.replaceChildren();
    const tavle = this.t.tavle;
    if (!tavle) { el('p', 'svak', 'Ingen resultattavle lest ennå.', flate); return; }
    const siste = this.t.kjoring();
    for (const k of [...tavle.kjoringer].reverse()) {
      const boks = el('section', 'kjoring', null, flate);
      const status = k === siste && !k.ferdig && !k.avbrutt ? 'pågår' : k.avbrutt ? 'avbrutt' : k.ferdig ? 'ferdig' : '';
      el('h3', null, `Kjøring #${k.nr}${status ? ' · ' + status : ''}`, boks);
      if (k.oppgave) el('p', 'svak', k.oppgave, boks);
      const runder = k === siste ? this.t.sluppet : k.runder;
      if (!runder.length) el('p', 'svak', k === siste ? 'Ingen runder gjort opp ennå.' : 'Ingen runder.', boks);
      for (const r of runder) {
        const kort = el('article', 'runde ' + r.utfall, null, boks);
        kort.dataset.nr = r.nr;
        el('h4', null, `Runde ${r.nr}: ${r.utfall.toUpperCase()}${r.sikkerhet ? ' · sikkerhet ' + r.sikkerhet : ''}`, kort);
        if (r.taktikk) el('p', 'rundetaktikk', r.taktikk, kort);
        if (r.begrunnelse) el('p', null, r.begrunnelse, kort);
        if (r.kast) el('p', 'tall', `🎲 ${r.kast.ferdighet} mot DC ${r.kast.dc}: ${r.kast.kast} → ${r.kast.lyktes ? 'lyktes' : 'mislyktes'}, ${r.kast.meldinger} meldinger`, kort);
        if (r.treff) el('p', 'tall', `⚔ ${r.treff.fra} → ${r.treff.til} med ${r.treff.vapen}: ${r.treff.kast}. ${r.treff.til} har ${r.treff.hpEtter}/${r.treff.maksHp} HP${r.treff.falt ? ' og har falt' : ''}.`, kort);
        else el('p', 'tall', 'Ingen ble truffet.', kort);
        if (r.gevinster.length) el('p', 'tall', '✨ ' + r.gevinster.map((g) => `${g.navn} +${g.xp} XP${g.nyttNiva ? ` (nivå ${g.nyttNiva})` : ''}`).join(', '), kort);
      }
    }
  }

  tegnGruppen() {
    const flate = this.gruppeInnhold;
    flate.replaceChildren();
    const gruppe = this.t.gruppe;
    if (!gruppe) { el('p', 'svak', 'Ingen resultattavle lest ennå.', flate); return; }
    if (this.t.bareSluttverdier) el('p', 'merknad', 'Gruppen ved start av kjøringen kan ikke regnes ut. Viser verdiene tavla har nå.', flate);
    for (const c of gruppe) {
      const kort = el('article', 'karakter' + (c.falt ? ' falt' : ''), null, flate);
      el('h3', null, `${c.falt ? '💀 ' : ''}${c.navn}`, kort);
      el('p', 'tall', `${c.klasse}, nivå ${c.niva} · ${c.xp} XP` + (c.tilNesteNiva ? ` · ${c.tilNesteNiva} til neste nivå` : ''), kort);
      el('p', 'tall', `${c.hp}/${c.maksHp} HP${c.falt ? ' · har falt' : ''}`, kort);
      if (c.avledet) el('p', 'merknad', 'Avledet av visningen: tavla viser gruppen etter siste runde, ikke etter denne.', kort);
      // Evner og ferdigheter: fra tavla om de står der, ellers fra reglene i koden.
      const egne = c.ra?.evner || c.ra?.ferdigheter;
      if (egne) {
        el('p', 'tall', JSON.stringify({ evner: c.ra.evner, ferdigheter: c.ra.ferdigheter }), kort);
      } else {
        const ark = arkFraKoden(c.klasse, c.niva);
        if (ark) {
          el('p', 'tall', ark.evner.map((e) => `${e.navn.slice(0, 3)} ${e.verdi}`).join(' · '), kort);
          el('p', 'tall', ark.ferdigheter.map((f) => `${f.navn} ${f.bonus >= 0 ? '+' : ''}${f.bonus}`).join(', '), kort);
          el('p', 'merknad', 'Evner og ferdigheter er fra koden, ikke fra tavla.', kort);
        }
      }
    }
  }

  tegnStatus() {
    const i = this.info();
    const deler = [];
    if (this.t.tavle?.oppdatert) {
      const s = Math.max(0, Math.round((Date.now() - Date.parse(this.t.tavle.oppdatert)) / 1000));
      if (Number.isFinite(s) && !i.replay) deler.push(s < 120 ? `tavla oppdatert for ${s} s siden` : 'tavla er eldre enn 2 min');
    } else if (i.tavleMangler) deler.push('ingen tavle');
    if (i.loggMangler) deler.push('ingen logg');
    if (i.replay) deler.push('replay');
    if (i.fart && i.fart !== 1) deler.push(i.fart + '×');
    if (i.pause) deler.push('pause');
    this.status.textContent = deler.join(' · ');
    if (this.aktiv === 'debug') this.tegnDebug();
  }

  tegnDebug() {
    const f = this.faner.debug?.flate;
    if (!f) return;
    f.replaceChildren();
    const i = this.info();
    const u = this.t.ukjent;
    const rad = (navn, verdi) => { const p = el('p', 'tall', null, f); el('b', null, navn + ': ', p); p.appendChild(document.createTextNode(verdi)); };
    rad('Kilde', i.kilde || '');
    rad('Kø', `${i.ko ?? 0} beats, ${(i.ventende ?? 0).toFixed(1)} s`);
    rad('Fart', (i.fart ?? 1) + '×');
    rad('Hendelser lest', String(this.t.logg.length));
    rad('Runder spilt / på tavla', `${this.t.sluppet.length} / ${this.t.antallRunderPaTavla()}`);
    el('h3', null, 'Ikke kjent igjen', f);
    rad('Agenter', [...u.agenter].join(', ') || 'ingen');
    rad('Verktøy', [...u.verktoy].join(', ') || 'ingen');
    rad('Hendelsestyper', [...u.typer].join(', ') || 'ingen');
    rad('Felt i loggen', [...u.felt].join(', ') || 'ingen');
    rad('Felt på tavla', [...u.tavlefelt].join(', ') || 'ingen');
    f.dataset.ukjenteAgenter = [...u.agenter].join(',');
    f.dataset.ukjenteVerktoy = [...u.verktoy].join(',');
    f.dataset.ukjenteTavlefelt = [...u.tavlefelt].join(',');
  }
}

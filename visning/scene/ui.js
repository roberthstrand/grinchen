// Det som står oppå scenen: gruppen, tellerne, taktikkortet, rundeloggen,
// tekstboksen, stempelet og tekst som flyter. Alt er vanlige elementer lagt
// over lerretet, målt i scenepiksler (1em = 1 scenepiksel) og fylt med
// textContent. Tallene kommer fra tilstanden, som igjen har dem fra tavla.

import { xpAndel } from '../config/klasser.js';
import { rolleForKlasse, rolleForNavn } from '../config/roller.js';

const UTFALL = { holdt: '✅', lekket: '💥', uklart: '🤷' };
const PRIKKER = { 'høy': 3, hoy: 3, middels: 2, lav: 1 };

function el(forelder, klasse, tekst) {
  const e = document.createElement('div');
  if (klasse) e.className = klasse;
  if (tekst != null) e.textContent = tekst;
  forelder?.appendChild(e);
  return e;
}

// En plassert boks med tekst i. Boksen måles i scenepiksler, teksten har sin egen størrelse.
function tekst(forelder, klasse, storrelse, innhold = '') {
  const boks = el(forelder, klasse);
  const t = document.createElement('span');
  t.className = 't';
  t.style.fontSize = storrelse + 'em';
  t.textContent = innhold;
  boks.appendChild(t);
  boks.t = t;
  return boks;
}

export class Hud {
  constructor(rot, atlas, tilstand) {
    this.rot = rot;
    this.atlas = atlas;
    this.t = tilstand;

    this.gruppe = el(rot, 'gruppe ramme');
    this.gruppe.hidden = true;
    this.teller = el(rot, 'teller ramme');
    this.kjoring = tekst(this.teller, 'kjoring', 7, 'KJØRING');
    this.runde = tekst(this.teller, 'runde', 7, '');
    this.taktikk = el(rot, 'taktikk ramme');
    tekst(this.taktikk, 'merke', 5, 'TAKTIKK');
    this.taktikkTekst = tekst(this.taktikk, 'innhold', 5, '');
    this.taktikk.hidden = true;
    this.rundelogg = el(rot, 'rundelogg ramme');
    this.rundelogg.hidden = true;
    this.boks = el(rot, 'tekstboks ramme');
    this.boksTekst = tekst(this.boks, 'innhold', 7, '');
    this.stempelEl = el(rot, 'stempel');
    this.stempelEl.hidden = true;
    this.stempelTekst = tekst(this.stempelEl, 'ord', 26, '');
    this.stempelPrikker = tekst(this.stempelEl, 'prikker', 8, '');
    this.stempelMerke = tekst(this.stempelEl, 'kilde', 6, '');
    this.bannerEl = tekst(rot, 'banner', 16, '');
    this.bannerEl.hidden = true;

    this.skriver = null;
    tilstand.pa('tavle', () => this.oppdater());
    tilstand.pa('gruppe', () => this.oppdater());
    tilstand.pa('runde', () => this.oppdater());
    tilstand.pa('teller', () => this.oppdater());
    tilstand.pa('nullstilt', () => { this.skjulStempel(); this.oppdater(); });
  }

  settSkala(cssPerPiksel, bredde, hoyde) {
    this.rot.style.fontSize = cssPerPiksel + 'px';
    this.rot.style.width = bredde + 'px';
    this.rot.style.height = hoyde + 'px';
  }

  portrett(rolle) {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 16; c.className = 'portrett';
    const r = this.atlas.regioner[`portrett_${rolle}`] || this.atlas.regioner.portrett_ukjent;
    c.getContext('2d').drawImage(this.atlas.lerret, r.x, r.y, 16, 16, 0, 0, 16, 16);
    return c;
  }

  oppdater() {
    const t = this.t;
    // Gruppen. Skjult til en tavle er lest.
    this.gruppe.hidden = !t.gruppe;
    if (t.gruppe) {
      this.gruppe.replaceChildren();
      for (const c of t.gruppe) {
        const rad = el(this.gruppe, 'rad' + (c.falt ? ' falt' : ''));
        Object.assign(rad.dataset, { navn: c.navn, niva: c.niva, xp: c.xp, hp: c.hp, makshp: c.maksHp, falt: c.falt, tilneste: c.tilNesteNiva, avledet: !!c.avledet });
        const rolle = rolleForKlasse(c.klasse) || rolleForNavn(c.navn);
        rad.appendChild(this.portrett(rolle ? rolle.id : 'ukjent'));
        tekst(rad, 'navn', 6, (c.falt ? '💀 ' : '') + c.navn);
        tekst(rad, 'niv', 6, 'NIV ' + c.niva);
        const hp = el(rad, 'hp');
        el(hp, 'fyll').style.width = Math.max(0, Math.min(100, (100 * c.hp) / Math.max(1, c.maksHp))) + '%';
        tekst(rad, 'hptall', 5, `${c.hp}/${c.maksHp}`);
        const xp = el(rad, 'xp');
        el(xp, 'fyll').style.width = 100 * xpAndel(c.xp) + '%';
        tekst(rad, 'xptall', 5, c.xp + ' XP');
      }
    }

    // Tellerne øverst til høyre.
    const kj = t.kjoring();
    this.kjoring.t.textContent = kj ? `KJØRING #${kj.nr}` : 'KJØRING';
    const nr = t.rundeNr();
    this.runde.t.textContent = nr ? `RUNDE ${nr}` : '';
    this.teller.dataset.kjoring = kj ? kj.nr : '';
    this.teller.dataset.runde = nr;

    this.taktikk.hidden = !t.taktikk;
    this.taktikkTekst.t.textContent = t.taktikk || '';

    // Rundeloggen: én rad per kjøring. Kjøringen som pågår viser bare rundene som er spilt av.
    const kjoringer = t.tavle?.kjoringer || [];
    this.rundelogg.hidden = kjoringer.length === 0;
    this.rundelogg.replaceChildren();
    if (kjoringer.length) tekst(this.rundelogg, 'merke', 5, 'RUNDELOGG');
    kjoringer.slice(-6).forEach((k) => {
      const siste = k === kj;
      const rad = el(this.rundelogg, 'rad' + (siste ? ' aktiv' : '') + (k.avbrutt && !siste ? ' avbrutt' : ''));
      rad.dataset.nr = k.nr;
      tekst(rad, 'nr', 5, '#' + k.nr + (k.avbrutt && !siste ? '✂' : ''));
      const runder = siste ? t.sluppet : k.runder;
      const utfall = [];
      runder.slice(0, 8).forEach((r) => {
        const celle = el(rad, 'celle ' + (r.utfall || 'ukjent'));
        tekst(celle, 'ikon', 6, UTFALL[r.utfall] || '?');
        tekst(celle, 'prikker', 3, '●'.repeat(PRIKKER[r.sikkerhet] || 0));
        utfall.push(r.utfall);
      });
      rad.dataset.utfall = utfall.join(',');
    });
  }

  // Tekstboksen nederst. Skrives ut over ca. 0,2 s og blokkerer aldri.
  si(melding) {
    if (!melding) return;
    cancelAnimationFrame(this.skriver);
    const start = performance.now();
    const steg = () => {
      const andel = Math.min(1, (performance.now() - start) / 200);
      this.boksTekst.t.textContent = melding.slice(0, Math.ceil(melding.length * andel));
      if (andel < 1) this.skriver = requestAnimationFrame(steg);
    };
    this.boksTekst.t.textContent = melding;
    steg();
  }

  stempel(utfall, sikkerhet, fraLogg) {
    const u = String(utfall || '?').toLowerCase();
    (this.stempler ||= []).push(u + (fraLogg ? ' (fra loggen)' : '')); // for verifisering
    this.stempelEl.className = 'stempel ' + (UTFALL[u] ? u : 'ukjent');
    this.stempelTekst.t.textContent = u.toUpperCase();
    const n = PRIKKER[String(sikkerhet || '').toLowerCase()] || 0;
    this.stempelPrikker.t.textContent = n ? '●'.repeat(n) + '○'.repeat(3 - n) + '  sikkerhet: ' + sikkerhet : '';
    this.stempelMerke.t.textContent = fraLogg ? 'fra loggen · ikke på tavla' : '';
    this.stempelEl.dataset.kilde = fraLogg ? 'logg' : 'tavle';
    this.stempelEl.hidden = false;
    this.stempelEl.style.animation = 'none';
    void this.stempelEl.offsetWidth;
    this.stempelEl.style.animation = '';
  }

  skjulStempel() { this.stempelEl.hidden = true; }

  banner(melding) {
    this.bannerEl.t.textContent = melding || '';
    this.bannerEl.hidden = !melding;
  }

  // Tekst som flyter i scenen: skade, XP, filnavn, verktøykort.
  flyt(melding, x, y, klasse = '') {
    const e = tekst(this.rot, 'flyt ' + klasse, klasse.includes('stor') ? 10 : 6, melding);
    e.plasser = (px, py, alfa = 1) => {
      e.style.left = Math.max(2, Math.min(478, px)) + 'em';
      e.style.top = py + 'em';
      e.style.opacity = alfa;
    };
    e.plasser(x, y);
    return e;
  }
}

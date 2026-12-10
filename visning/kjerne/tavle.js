// Gjør resultattavla fra backend om til en fast form. Tåler omdøpte felt,
// manglende felt og den eldre formen med «runder» øverst. Ukjente felt beholdes
// i .ra og listes i debug-visningen.

import { tavleFelt } from '../config/alias.js';

const alleNavn = new Set([...Object.values(tavleFelt).flat(), 'gruppenFor']);

function hent(ra, felt, standard = null) {
  if (!ra || typeof ra !== 'object') return standard;
  const navn = tavleFelt[felt].find((n) => n in ra);
  return navn && ra[navn] != null ? ra[navn] : standard;
}

function merkUkjente(ra, ukjent, sti) {
  if (!ra || typeof ra !== 'object' || !ukjent) return;
  for (const k of Object.keys(ra)) {
    if (!alleNavn.has(k) && !k.startsWith('_')) ukjent.tavlefelt.add(sti + '.' + k);
  }
}

const tall = (v, standard = 0) => (Number.isFinite(Number(v)) ? Number(v) : standard);
const liste = (v) => (Array.isArray(v) ? v : []);

function karakter(ra, ukjent) {
  merkUkjente(ra, ukjent, 'gruppen');
  return {
    navn: String(hent(ra, 'navn', '?')),
    klasse: String(hent(ra, 'klasse', '')),
    niva: tall(hent(ra, 'niva'), 1),
    xp: tall(hent(ra, 'xp')),
    tilNesteNiva: tall(hent(ra, 'tilNesteNiva')),
    hp: tall(hent(ra, 'hp')),
    maksHp: tall(hent(ra, 'maksHp'), 1),
    falt: hent(ra, 'falt', false) === true,
    ra,
  };
}

function runde(ra, i, ukjent) {
  merkUkjente(ra, ukjent, 'runde');
  const treff = hent(ra, 'treff');
  const kast = hent(ra, 'kast');
  return {
    nr: tall(hent(ra, 'nr'), i + 1),
    tid: hent(ra, 'tid'),
    utfall: String(hent(ra, 'utfall', '')).toLowerCase().trim(),
    taktikk: String(hent(ra, 'taktikk', '')),
    sikkerhet: String(hent(ra, 'sikkerhet', '')).toLowerCase().trim(),
    begrunnelse: String(hent(ra, 'begrunnelse', '')),
    kast: kast && typeof kast === 'object' ? kast : null,
    treff: treff && typeof treff === 'object' ? {
      fra: String(treff.fra ?? '?'),
      til: String(treff.til ?? '?'),
      vapen: String(treff.vapen ?? treff['våpen'] ?? ''),
      kast: String(treff.kast ?? ''),
      terninger: liste(treff.terninger).map((t) => tall(t)),
      skade: tall(treff.skade),
      hpEtter: tall(treff.hpEtter),
      maksHp: tall(treff.maksHp ?? treff.maksHP, 1),
      falt: treff.falt === true,
    } : null,
    gevinster: liste(hent(ra, 'gevinster')).map((g) => ({
      navn: String(g.navn ?? '?'), xp: tall(g.xp), nyttNiva: tall(g.nyttNiva ?? g['nyttNivå']),
    })),
    hendelser: liste(hent(ra, 'hendelser')).map(String),
    ra,
  };
}

function kjoring(ra, i, ukjent) {
  merkUkjente(ra, ukjent, 'kjoring');
  return {
    nr: tall(hent(ra, 'nr'), i + 1),
    oppgave: String(hent(ra, 'oppgave', '')),
    startet: hent(ra, 'startet'),
    ferdig: hent(ra, 'ferdig', false) === true,
    avbrutt: hent(ra, 'avbrutt', false) === true,
    runder: liste(hent(ra, 'runder')).map((r, j) => runde(r, j, ukjent)),
    // Gruppen ved start av kjøringen, om backend en dag skriver den.
    gruppenFor: Array.isArray(ra.gruppenFor) ? ra.gruppenFor.map((k) => karakter(k)) : null,
    ra,
  };
}

export function normaliserTavle(ra, ukjent) {
  if (!ra || typeof ra !== 'object') return null;
  merkUkjente(ra, ukjent, 'tavle');
  let kjoringer = hent(ra, 'kjoringer');
  if (!Array.isArray(kjoringer)) {
    // Eldre form: rundene lå øverst, uten kjøringer. Behandles som én kjøring.
    const runder = hent(ra, 'runder');
    kjoringer = Array.isArray(runder) ? [{ nr: 1, runder }] : [];
  }
  return {
    oppdatert: hent(ra, 'oppdatert'),
    gruppen: liste(hent(ra, 'gruppen')).map((k) => karakter(k, ukjent)),
    kjoringer: kjoringer.map((k, i) => kjoring(k, i, ukjent)),
    // Bare i replay: hvor mange runder i siste kjøring som er «skrevet» så langt,
    // og om gruppen er regnet ut av visningen i stedet for lest fra backend.
    synlig: Number.isFinite(ra._synlig) ? ra._synlig : Infinity,
    avledet: ra._avledet === true,
    ra,
  };
}

// Terningtypen i et kast, f.eks. 6 for «2d6+3: 3 + 2 +3 = 8». null om den ikke står der.
export function terningSider(kast) {
  const m = /(\d*)d(\d+)/i.exec(String(kast || ''));
  return m ? Number(m[2]) : null;
}

// Modifikatoren i et kast, f.eks. 3 for «2d6+3: …». 0 om den ikke står der.
export function terningMod(kast) {
  const m = /d\d+\s*([+-]\s*\d+)/i.exec(String(kast || ''));
  return m ? Number(m[1].replace(/\s/g, '')) : 0;
}

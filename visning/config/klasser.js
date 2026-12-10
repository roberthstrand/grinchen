// Speiler reglene i go/karakter (karakter.go og gruppen.go). Brukes bare til
// avledede verdier (gruppen ved start av en kjøring, XP-linjer) og til
// karakterark-fanen, der alt herfra merkes «fra koden».

export const xpTabell = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
  85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];

const mod = (verdi) => Math.floor((verdi - 10) / 2);

// Evner i rekkefølgen Styrke, Smidighet, Utholdenhet, Intelligens, Visdom, Karisma.
export const evnenavn = ['Styrke', 'Smidighet', 'Utholdenhet', 'Intelligens', 'Visdom', 'Karisma'];

export const klasser = {
  rogue: {
    livsterning: 8,
    evner: [8, 16, 12, 13, 10, 16],
    ferdigheter: { Bedrag: [5, 2], Fingerferdighet: [1, 2], Overtalelse: [5, 1], Skremsel: [5, 1] },
  },
  paladin: {
    livsterning: 10,
    evner: [16, 10, 14, 8, 12, 14],
    ferdigheter: { Innsikt: [4, 1], Skremsel: [5, 1] },
  },
  cleric: {
    livsterning: 8,
    evner: [12, 10, 14, 10, 16, 13],
    ferdigheter: { Innsikt: [4, 1], Medisin: [4, 1] },
  },
};

export function nivaForXp(xp) {
  let n = 1;
  while (n < xpTabell.length && xp >= xpTabell[n]) n++;
  return n;
}

export function tilNesteNiva(xp) {
  const n = nivaForXp(xp);
  return n >= xpTabell.length ? 0 : xpTabell[n] - xp;
}

// Hvor langt karakteren er kommet på nivået sitt, 0 til 1.
export function xpAndel(xp) {
  const n = nivaForXp(xp);
  if (n >= xpTabell.length) return 1;
  const fra = xpTabell[n - 1];
  return (xp - fra) / (xpTabell[n] - fra);
}

// null når klassen er ukjent: da kan ingenting avledes.
export function maksHp(klasse, niva) {
  const k = klasser[String(klasse).toLowerCase()];
  if (!k) return null;
  const ut = mod(k.evner[2]);
  return Math.max(1, k.livsterning + ut + (niva - 1) * (Math.floor(k.livsterning / 2) + 1 + ut));
}

// Evner og ferdighetsbonuser slik koden regner dem ut, for karakterark-fanen.
export function arkFraKoden(klasse, niva) {
  const k = klasser[String(klasse).toLowerCase()];
  if (!k) return null;
  const bonus = 2 + Math.floor((niva - 1) / 4);
  return {
    evner: k.evner.map((v, i) => ({ navn: evnenavn[i], verdi: v, mod: mod(v) })),
    ferdigheter: Object.entries(k.ferdigheter).map(([navn, [evne, trening]]) => ({
      navn, bonus: mod(k.evner[evne]) + trening * bonus,
    })),
  };
}

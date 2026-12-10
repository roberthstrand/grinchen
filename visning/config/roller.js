// Agent → rolle. Første regel som treffer navnet vinner, så klassen fra tavla.
// Ukjente agenter blir «ukjent» og får en ledig plass rundt treet.

import { P } from '../scene/palett.js';

export const roller = [
  { id: 'mester', navn: /verksmester|mester/i, klasse: 'cleric', farge: P.rod, hjem: [292, 86], tittel: 'Verksmesteren' },
  { id: 'skurk', navn: /grinch/i, klasse: 'rogue', farge: P.gronn, hjem: [64, 150], tittel: 'Grinchen' },
  { id: 'vokter', navn: /forsvar|assistent|vokter/i, klasse: 'paladin', farge: P.is, hjem: [232, 186], tittel: 'Forsvareren' },
  { id: 'dommer', navn: /domm|judge/i, klasse: null, farge: P.gull, hjem: [176, 86], tittel: 'Dommeren' },
  { id: 'smed', navn: /fiks|smed/i, klasse: null, farge: P.lys, hjem: [412, 212], tittel: 'Fiksenissen' },
];

export const ukjentRolle = { id: 'ukjent', farge: P.snoskygge, tittel: 'Ukjent nisse' };

// Ledige plasser for ukjente agenter, rundt treet.
export const ledigePlasser = [[186, 140], [278, 140], [152, 122], [322, 122], [168, 160], [300, 160]];

export function rolleForNavn(navn) {
  return roller.find((r) => r.navn.test(navn || '')) || null;
}

export function rolleForKlasse(klasse) {
  return roller.find((r) => r.klasse && r.klasse === String(klasse || '').toLowerCase()) || null;
}

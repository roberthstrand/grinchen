// Lydeffektene, laget i kode. Hver lyd er en liste toner:
// [bølgeform, frekvens fra, frekvens til, varighet s, styrke 0–1, forsinkelse s].
// Bølgeform «stoy» er hvit støy (frekvensene er da filterets).

export const lyder = {
  pop: [['sine', 520, 880, 0.06, 0.5, 0]],
  svisj: [['stoy', 900, 3200, 0.12, 0.35, 0]],
  flagre: [['triangle', 700, 1100, 0.05, 0.4, 0], ['triangle', 900, 1300, 0.05, 0.35, 0.06]],
  ping: [['sine', 1400, 1400, 0.05, 0.3, 0]],
  knirk: [['sawtooth', 140, 90, 0.14, 0.3, 0]],
  bla: [['stoy', 2000, 5000, 0.07, 0.25, 0]],
  bank: [['square', 180, 90, 0.07, 0.5, 0]],
  klubbe: [['square', 160, 70, 0.1, 0.7, 0], ['stoy', 300, 800, 0.08, 0.4, 0]],
  hugg: [['stoy', 4000, 900, 0.12, 0.5, 0], ['sawtooth', 900, 300, 0.1, 0.25, 0]],
  sverd: [['square', 1200, 900, 0.05, 0.4, 0], ['triangle', 2200, 1800, 0.18, 0.35, 0.03]],
  terning: [['stoy', 1500, 2500, 0.03, 0.4, 0], ['stoy', 1500, 2500, 0.03, 0.35, 0.09], ['stoy', 1500, 2500, 0.03, 0.3, 0.2]],
  dunk: [['sine', 140, 50, 0.16, 0.8, 0]],
  xp: [['square', 990, 990, 0.05, 0.3, 0], ['square', 1320, 1320, 0.09, 0.3, 0.06]],
  niva: [['square', 523, 523, 0.09, 0.35, 0], ['square', 659, 659, 0.09, 0.35, 0.1], ['square', 784, 784, 0.09, 0.35, 0.2], ['square', 1047, 1047, 0.22, 0.4, 0.3]],
  falt: [['sawtooth', 400, 80, 0.4, 0.4, 0]],
  blipp: [['square', 660, 660, 0.04, 0.25, 0]],
  feil: [['square', 200, 140, 0.15, 0.3, 0]],
  snik: [['triangle', 300, 260, 0.04, 0.3, 0], ['triangle', 340, 300, 0.04, 0.3, 0.15], ['triangle', 380, 340, 0.04, 0.3, 0.3]],
  glefs: [['square', 220, 80, 0.1, 0.6, 0], ['sawtooth', 1200, 200, 0.2, 0.3, 0.08]],
  fanfare: [['square', 523, 523, 0.1, 0.3, 0], ['square', 784, 784, 0.1, 0.3, 0.12], ['square', 1047, 1047, 0.25, 0.3, 0.24]],
};

// Beat → lyd.
export const beatLyd = {
  ankomst: 'pop', oppdrag: 'svisj', svar: 'flagre', dom: 'bank', angrepsbrev: 'flagre',
  ferdighetskast: 'terning', sok: 'ping', apne: 'knirk', regelbok: 'bla', gruppebok: 'bla',
  plant: 'snik', mimic: 'glefs', verktoy: 'blipp', feilet: 'feil', terning: 'terning', banner: 'fanfare',
};

export const standard = { musikk: 0.25, effekter: 0.6 };

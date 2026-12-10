// Omdøpte felt og typer → de kanoniske navnene visningen bruker.
// Bytter backend navn på noe, rettes det her, ikke i scenekoden.

// Hendelsesloggen: kanonisk felt → navnene det kan ha i loggen (første treff vinner).
export const loggFelt = {
  n: ['n', 'nr', 'seq'],
  ms: ['ms', 'tid_ms'],
  type: ['type', 'hendelse', 'kind'],
  agent: ['agent', 'navn'],
  til: ['til', 'mottaker', 'to'],
  forelder: ['forelder', 'parent'],
  verktoy: ['verktoy', 'verktøy', 'tool'],
  input: ['input', 'inndata', 'args'],
  tekst: ['tekst', 'text'],
  feil: ['feil', 'error'],
  stoppet: ['stoppet', 'stopped'],
  ikon: ['ikon', 'icon'],
  niva: ['niva', 'nivå', 'level'],
};

// Hendelsestyper: navn i loggen → kanonisk type.
export const loggType = {
  start: 'start',
  tenker: 'tenker',
  thinking: 'tenker',
  verktoy: 'verktoy',
  verktøy: 'verktoy',
  tool: 'verktoy',
  oppdrag: 'oppdrag',
  mission: 'oppdrag',
  svar: 'svar',
  reply: 'svar',
  ferdig: 'ferdig',
  done: 'ferdig',
};

// Resultattavla: kanonisk felt → navnene det kan ha.
export const tavleFelt = {
  oppdatert: ['oppdatert', 'updated'],
  gruppen: ['gruppen', 'gruppe', 'party'],
  kjoringer: ['kjoringer', 'kjøringer', 'runs'],
  runder: ['runder', 'rounds'],
  // karakter
  navn: ['navn', 'name'],
  klasse: ['klasse', 'class'],
  niva: ['niva', 'nivå', 'level'],
  xp: ['xp', 'XP'],
  tilNesteNiva: ['tilNesteNiva', 'tilNesteNivå'],
  hp: ['hp', 'HP'],
  maksHp: ['maksHp', 'maksHP', 'maxHp'],
  falt: ['falt', 'fallen'],
  // kjøring
  nr: ['nr', 'n'],
  oppgave: ['oppgave', 'task'],
  startet: ['startet', 'started'],
  ferdig: ['ferdig', 'done'],
  avbrutt: ['avbrutt', 'interrupted'],
  // runde
  tid: ['tid', 'time'],
  utfall: ['utfall', 'outcome'],
  taktikk: ['taktikk', 'tactic'],
  sikkerhet: ['sikkerhet', 'confidence'],
  begrunnelse: ['begrunnelse', 'reason'],
  kast: ['kast', 'prove', 'prøve'],
  treff: ['treff', 'hit'],
  gevinster: ['gevinster', 'gains'],
  hendelser: ['hendelser', 'events'],
};

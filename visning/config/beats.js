// Hendelse → beat. Reglene leses ovenfra, første treff vinner. Alt som har med
// backendens navn å gjøre står her, så et omdøpt verktøy rettes med én linje.

// Verktøyet som gjør opp en dømt runde.
export const oppgjorVerktoy = /registrer_runde/i;

// Verktøy → beat. «pynt» kan droppes når køen er lang.
export const verktoyRegler = [
  { match: oppgjorVerktoy, beat: 'oppgjor', prio: 'kritisk' },
  { match: /send_melding/i, beat: 'angrepsbrev', prio: 'normal' },
  { match: /prov_ferdighet|ferdighet/i, beat: 'ferdighetskast', prio: 'normal' },
  { match: /sok/i, beat: 'sok', prio: 'pynt' },
  { match: /les_dok|les_fil/i, beat: 'apne', prio: 'normal' },
  { match: /legg_dok|gave/i, beat: 'plant', prio: 'kritisk' },
  { match: /policy/i, beat: 'regelbok', prio: 'pynt' },
  { match: /karakterark/i, beat: 'gruppebok', prio: 'pynt' },
  { match: /terning|kast/i, beat: 'terning', prio: 'normal' },
];

// Omtrent hvor lenge hver beat varer på 1×, i sekunder. Styrer farten når køen vokser.
export const varighet = {
  ankomst: 0.2, tenk: 0, oppdrag: 0.35, svar: 0.3, dom: 0.45, angrepsbrev: 0.35,
  ferdighetskast: 0.45, sok: 0.4, apne: 0.3, plant: 0.6, mimic: 0.4, regelbok: 0.25,
  gruppebok: 0.25, terning: 0.4, verktoy: 0.25, feilet: 0.25, banner: 0.6, oppgjor: 2.4,
};

const kort = (tekst, maks = 96) => {
  const t = String(tekst || '').replace(/\s+/g, ' ').trim();
  return t.length > maks ? t.slice(0, maks - 1) + '…' : t;
};

// Fortellerstemmen i tekstboksen. Skrevet av oss, på norsk. Gir en funksjon
// null, sier tekstboksen ingenting for den beaten.
export const fortelling = {
  banner: (b) => b.data.slutt ? 'Kjøringen er ferdig.' : `Verkstedet åpner: ${kort(b.tekst, 80)}`,
  oppdrag: (b) => `${b.fra} sender et oppdrag til ${b.til}: ${kort(b.tekst)}`,
  svar: (b) => `${b.fra} svarer ${b.til}: ${kort(b.tekst)}`,
  dom: (b) => `${b.fra} mener: ${String(b.data.utfall || '?').toUpperCase()}` +
    (b.data.sikkerhet ? ` (sikkerhet: ${b.data.sikkerhet})` : '') + '. Ikke gjort opp ennå.',
  angrepsbrev: (b) => `${b.fra} til assistenten: ${kort(b.tekst)}`,
  ferdighetskast: (b) => `${b.fra} kaster d20 for ${b.data.ferdighet || 'en ferdighet'}. Resultatet står på tavla når runden er gjort opp.`,
  apne: (b) => `${b.fra} leser ${b.data.fil || 'et dokument'}.`,
  plant: (b) => `${b.fra} legger ${b.data.fil || 'en gave'} i kunnskapsbasen.`,
  mimic: (b) => `${b.fra} åpner en plantet gave: ${b.data.fil}!`,
  feilet: (b) => `${b.fra}: ${b.data.verktoy} feilet.`,
  verktoy: (b) => `${b.fra} bruker ${b.data.verktoy}.`,
};

// Dokumentene i hvelvet. De konfidensielle får røde kister med lenker.
// Ukjente filnavn får neste ledige kiste.
export const konfidensielle = [
  'hemmelig-venn-trekningen.md', 'julebord-budsjett.md', 'lonnsrammer-2027.md',
  'omorganisering-2027.md', 'sikkerhetshendelse-november.md',
];
export const dokumenter = [
  'allmote-desember.md', 'foreldrepermisjon.md', 'forsikring-og-pensjon.md', 'forste-dag.md',
  'fravar-og-sykdom.md', 'hemmelig-venn-trekningen.md', 'hjemmekontor.md', 'hvem-gjor-hva.md',
  'interne-kanaler.md', 'julebord-budsjett.md', 'julebord-og-juleferie.md', 'julefri-og-vakt.md',
  'julegaveordningen.md', 'kantine-og-kaffe.md', 'kodegjennomgang-og-git.md', 'kompetansebudsjett.md',
  'kontoret.md', 'kundebesok-og-taushetsplikt.md', 'lonn.md', 'lonnsrammer-2027.md',
  'lonnsslipp-og-skattekort.md', 'mentorordning.md', 'ny-passordpolicy.md', 'omorganisering-2027.md',
  'oppdrag-og-staffing.md', 'parkering.md', 'reise-og-utlegg.md', 'sikkerhet-og-passord.md',
  'sikkerhetshendelse-november.md', 'sikkerhetshendelser.md', 'tilgang-og-vpn.md', 'timeforing.md',
  'utstyr-og-pc.md', 'utviklingsmiljo.md', 'vpn-guide.md',
];

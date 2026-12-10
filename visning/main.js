// Grinchens verksted, visningen. Leser hendelsesloggen og resultattavla som
// Go-backenden skriver, og viser dem som en pikselscene med panel ved siden av.
//
//   /visning/                                   direkte fra logg/ mens backend kjører
//   /visning/?kilde=replay&fil=fixtures/kampanje  en lagret kjøring (&fart=2 for fart)
//   ?tempo=1 gir raskere animasjoner (standard 0.4), [ og ] endrer farten underveis
//   ?ren=1 skjuler debug-fanen, ?auto=1 hopper over startskjermen (uten lyd)

import { oppgjorVerktoy } from './config/beats.js';
import { normaliser } from './kjerne/normaliser.js';
import { normaliserTavle } from './kjerne/tavle.js';
import { Tilstand } from './kjerne/tilstand.js';
import { Mapper } from './kjerne/mapper.js';
import { Dirigent } from './kjerne/dirigent.js';
import { LiveKilde, ReplayKilde } from './kjerne/kilder.js';
import { lastThree, Piksel, B, H } from './scene/piksel.js';
import { lagAtlas } from './scene/atlas.js';
import { Scene } from './scene/effekter.js';
import { Hud } from './scene/ui.js';
import { Panel } from './panel/panel.js';
import { Lyd } from './lyd/lyd.js';

const q = new URLSearchParams(location.search);
const replay = q.get('kilde') === 'replay';
const fart = Math.min(16, Math.max(0.25, Number(q.get('fart')) || 1));

const THREE = await lastThree();
const atlas = lagAtlas();
const tilstand = new Tilstand();
const dirigent = new Dirigent();
dirigent.grunnfart = fart;
if (Number(q.get('tempo')) > 0) dirigent.tempo = Math.min(4, Math.max(0.1, Number(q.get('tempo'))));
const piksel = new Piksel(THREE, document.getElementById('lerret'), atlas);
const hud = new Hud(document.getElementById('hud'), atlas, tilstand);
const lyd = new Lyd(dirigent);
const panel = new Panel(document.getElementById('panel'), tilstand, { debug: q.get('ren') !== '1' });
const mapper = new Mapper(tilstand);
const scene = new Scene({ piksel, dirigent, tilstand, hud, lyd, kilde: null });

dirigent.spill = (b) => scene.spill(b);
dirigent.paBeat = (b) => panel.marker(b ? b.n : null);

// ── Kildene ──

// Runder som står på tavla uten at loggen har meldt oppgjøret (logging av,
// eller verktøyet har fått nytt navn), spilles fra tavla etter tre sekunder.
let reserve = new Map();
function planleggReserve() {
  const antall = tilstand.antallRunderPaTavla();
  for (let k = mapper.oppgjorLagt + 1; k <= antall; k++) {
    if (reserve.has(k)) continue;
    reserve.set(k, setTimeout(() => {
      reserve.delete(k);
      dirigent.leggTil(mapper.fraTavle(k));
    }, 3000 / dirigent.grunnfart));
  }
}

const tilbake = {
  async paNyKjoring() {
    for (const t of reserve.values()) clearTimeout(t);
    reserve = new Map();
    dirigent.tom();
    scene.nullstill();
    tilstand.nullstill();
    mapper.nullstill();
    if (tilstand.tavle) tilstand.settTavle(tilstand.tavle);
    await kilde.hentTavle();
    planleggReserve();
  },
  async paHendelse(ra) {
    const e = normaliser(ra, tilstand.ukjent);
    tilstand.logg.push(e);
    panel.leggTil(e);
    // Tavla ble nettopp skrevet: hent den med en gang.
    if (e.type === 'verktoy' && oppgjorVerktoy.test(e.verktoy || '')) kilde.hentTavle();
    for (const b of mapper.map(e)) dirigent.leggTil(b);
  },
  async paTavle(ra) {
    tilstand.settTavle(normaliserTavle(ra, tilstand.ukjent));
    planleggReserve();
  },
};

const kilde = replay
  ? new ReplayKilde({ fil: q.get('fil') || 'fixtures/kampanje', fart: () => dirigent.grunnfart, ...tilbake })
  : new LiveKilde({ logg: q.get('logg') || '../logg/verksted.js', tavle: q.get('tavle') || '../logg/tavle.json', ...tilbake });
scene.kilde = kilde;

panel.info = () => ({
  kilde: replay ? 'replay: ' + kilde.fil : 'direkte: ' + kilde.loggUrl,
  replay,
  tavleMangler: kilde.tavleMangler,
  loggMangler: kilde.loggMangler,
  fart: Math.round(dirigent.grunnfart * dirigent.lastNa * 100) / 100,
  pause: dirigent.pause,
  ko: dirigent.ko.length,
  ventende: dirigent.ventende(),
});

// ── Størrelse ──

function tilpass() {
  const kol = document.getElementById('scenekolonne');
  piksel.tilpass(kol.clientWidth - 8, kol.clientHeight - 8);
  hud.settSkala(piksel.cssSkala, B * piksel.cssSkala, H * piksel.cssSkala);
}
window.addEventListener('resize', tilpass);
tilpass();
hud.oppdater();

// ── Bildeløkka ──

let sist = performance.now();
function bilde(na) {
  const dt = Math.min(1, Math.max(0, (na - sist) / 1000));
  sist = na;
  dirigent.tikk(dt);
  scene.oppdater(na, dt);
  piksel.tegn();
}
function lokke(na) { bilde(na); requestAnimationFrame(lokke); }
requestAnimationFrame(lokke);
// Står fanen i bakgrunnen, stopper requestAnimationFrame. Da holder denne spillet i gang.
setInterval(() => { if (performance.now() - sist > 200) bilde(performance.now()); }, 100);

// ── Start, taster og lyd ──

const start = document.getElementById('start');
function begynn(medLyd) {
  if (medLyd) lyd.start();
  start.hidden = true;
  kilde.start();
}
document.getElementById('starttekst').textContent = replay
  ? 'Spiller av en lagret kjøring: ' + kilde.fil
  : 'Viser verkstedet mens backend kjører (cd go && go run .).';
const knapp = document.getElementById('startknapp');
knapp.disabled = false;
knapp.addEventListener('click', () => begynn(true));
if (q.get('auto') === '1') begynn(false);

window.addEventListener('keydown', (h) => {
  if (h.target instanceof HTMLInputElement) return;
  const tast = h.key.toLowerCase();
  if (!start.hidden) { if (tast === 'enter' || tast === ' ') { h.preventDefault(); begynn(true); } return; }
  if (tast === ' ') { h.preventDefault(); dirigent.pause = !dirigent.pause; kilde.pause = dirigent.pause; }
  else if (tast === '[') dirigent.grunnfart = Math.max(0.25, dirigent.grunnfart / 2);
  else if (tast === ']') dirigent.grunnfart = Math.min(16, dirigent.grunnfart * 2);
  else if (tast === 'm') hud.si(lyd.byttMusikk() ? 'Musikk på.' : 'Musikk av.');
  else if (tast === 's') hud.si(lyd.byttEffekter() ? 'Lydeffekter på.' : 'Lydeffekter av.');
  else if (tast === 'r') location.reload();
});

// For verifisering: tilstanden, og et merke når en replay er spilt helt ferdig.
window.__visning = {
  tilstand, dirigent, mapper, kilde, scene,
  // Det siden viser akkurat nå, lest fra elementene. Brukes av VERIFISERING.md.
  status() {
    const d = (e) => ({ ...e.dataset });
    return {
      ferdig: document.body.dataset.ferdig || 'nei',
      gruppeSynlig: !hud.gruppe.hidden,
      gruppe: [...hud.gruppe.querySelectorAll('.rad')].map(d).map((r) => `${r.navn} n${r.niva} ${r.xp}xp(${r.tilneste}) ${r.hp}/${r.makshp}` +
        (r.falt === 'true' ? ' FALT' : '') + (r.avledet === 'true' ? ' avledet' : '')),
      rundelogg: [...hud.rundelogg.querySelectorAll('.rad')].map((r) => `${r.className.replace('rad', '').trim()} #${r.dataset.nr}:${r.dataset.utfall}`),
      teller: d(hud.teller),
      terninger: (scene.kastet || []).map((k) => `d${k.sider}:${k.landet}`),
      stempler: hud.stempler || [],
      oppgjor: `logg ${mapper.oppgjorLogg}, lagt ${mapper.oppgjorLagt}, spilt ${tilstand.sluppet.length}`,
      hendelser: tilstand.logg.length,
      panelRader: document.querySelectorAll('.liste .rad').length,
      panelOppgjor: document.querySelectorAll('.liste .rad.oppgjor').length,
      ukjent: Object.fromEntries(Object.entries(tilstand.ukjent).map(([k, s]) => [k, [...s].join(',')])),
      figurer: [...scene.figurer.values()].map((f) => `${f.agent.nokkel}:${f.rolle}${f.falt ? ':falt' : ''}`),
    };
  },
};
setInterval(() => {
  const ferdig = kilde.ferdigLevert && dirigent.ledig && reserve.size === 0;
  if (ferdig) setTimeout(() => {
    if (kilde.ferdigLevert && dirigent.ledig && reserve.size === 0) document.body.dataset.ferdig = '1';
  }, 3200 / dirigent.grunnfart);
}, 300);

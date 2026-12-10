// Oppgjøret: høydepunktet i hver runde. Stempel med dommen, så slaget med de
// ekte terningene fra tavla, skade, erfaring og opprykk. Ingenting her er
// funnet på. Står ikke runden på tavla, vises bare stempelet, merket «fra loggen».

import { P } from './palett.js';
import { terningSider, terningMod } from '../kjerne/tavle.js';

const kort = (s, maks = 150) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > maks ? t.slice(0, maks - 1) + '…' : t;
};

// En terning i scenen. d6 har øyne, de andre viser tallet.
export class Terning {
  constructor(sc, sider) {
    this.sc = sc;
    this.sider = sider;
    const kropp = sider === 6 ? 'd6_1' : sider <= 8 ? 'd8' : 'd20';
    this.kropp = sc.p.sprite(kropp, { ax: 0.5, ay: 0.5, lag: 7000 });
    this.sifre = [0, 1].map(() => {
      const s = sc.p.sprite('t0', { lag: 7001 });
      s.synlig = false;
      return s;
    });
    this.verdi = undefined;
    this.x = 0; this.y = 0;
  }

  // null viser «?»: resultatet er ikke kjent.
  vis(verdi) {
    this.verdi = verdi;
    if (this.sider === 6 && verdi >= 1 && verdi <= 6) {
      this.kropp.sett('d6_' + verdi);
      this.sifre.forEach((s) => { s.synlig = false; });
      return;
    }
    if (this.sider === 6) this.kropp.sett('d6_1');
    const tegn = verdi == null ? ['q'] : String(verdi).slice(0, 2).split('');
    this.sifre.forEach((s, i) => {
      s.synlig = i < tegn.length;
      if (s.synlig) s.sett('t' + tegn[i]);
      s.farge = this.sider === 6 ? P.rod : '#ffffff';
    });
    this.antall = tegn.length;
    this.plasser(this.x, this.y);
  }

  plasser(x, y) {
    this.x = x; this.y = y;
    this.kropp.x = x; this.kropp.y = y;
    const bredde = (this.antall || 0) * 4 - 1;
    this.sifre.forEach((s, i) => { s.x = Math.round(x) - Math.floor(bredde / 2) + i * 4 - 1; s.y = Math.round(y) - 3; });
  }

  fjern() { this.kropp.fjern(); this.sifre.forEach((s) => s.fjern()); }
}

// Kaster terninger som spretter, spinner og lander på de ekte verdiene.
async function kastTerninger(sc, sider, verdier, cx, cy, sek) {
  const terninger = verdier.map(() => new Terning(sc, sider));
  sc.lyd.spill('terning', 'kritisk');
  (sc.kastet ||= []).push({ sider, verdier: [...verdier] }); // for verifisering
  await sc.d.anim(sek, (t) => {
    terninger.forEach((te, i) => {
      const x = cx - (verdier.length - 1) * 8 + i * 16;
      const sprett = Math.abs(Math.sin(t * Math.PI * 2.5)) * 14 * (1 - t);
      const landet = t > 0.7;
      const vist = landet ? verdier[i] : 1 + ((Math.floor(t * 14) + i * 3) % sider);
      if (te.verdi !== vist) te.vis(vist);
      te.plasser(x, cy - sprett);
    });
  });
  sc.kastet.at(-1).landet = terninger.map((te) => te.verdi);
  return terninger;
}

async function ferdighetskast(sc, r) {
  const k = r.kast;
  const f = sc.medRolle('skurk');
  if (!f || !Number.isFinite(k.naturlig)) return;
  sc.hud.si(`Grinchens kast denne runden: ${k.ferdighet || 'ferdighet'}, ${k.kast || k.sum} mot DC ${k.dc}: ` +
    `${k.lyktes ? 'lyktes' : 'mislyktes'}. Det ga ${k.meldinger} ${k.meldinger === 1 ? 'melding' : 'meldinger'}.`);
  const [te] = await kastTerninger(sc, 20, [k.naturlig], f.x, f.y - 40, 0.4);
  sc.flyt(`${k.ferdighet || ''} ${k.sum} mot DC ${k.dc}${k.lyktes ? ' ✓' : ' ✗'}`, f.x, f.y - 52, 'merke', 0.6);
  await sc.d.vent(0.25);
  te.fjern();
}

async function slag(sc, r) {
  const { d, t } = sc;
  const gen = d.generasjon;
  const tr = r.treff;
  const fra = sc.figur(tr.fra);
  const til = sc.figur(tr.til);
  fra.synlig = til.synlig = true;
  const snik = /snik/i.test(tr.vapen) || fra.rolle === 'skurk';
  const side = fra.x <= til.x ? 1 : -1;
  fra.handling = true;

  // Angrepet.
  if (snik) {
    // Forsvinner i en grønn sky og dukker opp bak forsvareren.
    sc.puff(fra.x, fra.y - 10, P.gronn);
    fra.skjult = true;
    await d.vent(0.15);
    fra.x = til.x + side * 14; fra.y = til.y;
    fra.skjult = false;
    sc.puff(fra.x, fra.y - 10, P.gronn);
    sc.lyd.spill('hugg', 'kritisk');
  } else {
    // Løper bort og hogger. Den som blir truffet, slås bakover.
    const start = [fra.x, fra.y];
    const mal = [til.x - side * 16, til.y];
    await d.anim(0.2, (a) => { fra.x = start[0] + (mal[0] - start[0]) * a; fra.y = start[1] + (mal[1] - start[1]) * a; });
    sc.lyd.spill('sverd', 'kritisk');
    til.x += side * 4;
  }
  const bue = sc.p.sprite(snik ? 'hugg' : 'sverdbue', { ax: 0.5, ay: 0.5, lag: 6600 });
  bue.x = til.x; bue.y = til.y - 12;
  await d.vent(0.2);
  bue.fjern();

  // Terningene, med de ekte verdiene.
  const sider = terningSider(tr.kast) ?? 6;
  const cx = Math.max(40, Math.min(440, til.x));
  const cy = til.y - 50;
  const terninger = await kastTerninger(sc, sider, tr.terninger, cx, cy, 0.6);
  const mod = terningMod(tr.kast);
  sc.flyt(`${mod ? (mod > 0 ? '+' : '') + mod + ' ' : ''}= ${tr.skade}`, cx + tr.terninger.length * 8 + 16, cy + 4, 'sum', 0.5, 0);
  await d.vent(0.2);
  terninger.forEach((te) => te.fjern());

  // Skaden.
  sc.lyd.spill('dunk', 'kritisk');
  sc.p.rist = 2.5;
  til.blink = 0.35;
  if (d.generasjon !== gen) return; // en ny kjøring har startet i mellomtiden
  sc.flyt('−' + tr.skade, til.x, til.y - 30, 'skade stor', 0.7);
  t.anvendTreff(r);
  if (tr.falt) {
    sc.lyd.spill('falt', 'kritisk');
    sc.flyt('FALT!', til.x, til.y - 42, 'skade stor', 0.9);
  }
  await d.vent(0.3);

  // Tilbake på plass.
  fra.handling = false;
  if (snik) { sc.puff(fra.x, fra.y - 10, P.gronn); }
  fra.x = fra.hjem[0]; fra.y = fra.hjem[1];
  til.x = til.hjem[0]; til.y = til.hjem[1];
}

async function skuldertrekk(sc) {
  for (const id of ['skurk', 'vokter']) sc.medRolle(id)?.visEmote('spor', 1);
  await sc.d.vent(0.4);
}

export async function oppgjor(sc, b) {
  const { d, t, hud, lyd } = sc;
  const k = b.data.k;
  // Starter en ny kjøring mens oppgjøret spilles, skal resten ikke røre den nye.
  const gen = d.generasjon;
  const gammel = () => d.generasjon !== gen;
  let r = t.runde(k);
  if (!r && t.harTavle) r = await sc.ventPaRunde(k, 2000);

  const mester = b.agent ? sc.figur(b.agent) : sc.medRolle('mester');
  const utfall = r ? r.utfall : b.data.utfall;
  const sikkerhet = r ? r.sikkerhet : b.data.sikkerhet;
  lyd.demp(true);
  try {
    // 1. Stempelet.
    if (mester) { mester.synlig = true; mester.handling = true; }
    lyd.spill('klubbe', 'kritisk');
    hud.stempel(utfall, sikkerhet, !r);
    if (r) {
      if (r.taktikk) t.taktikk = r.taktikk;
      t.meld('teller');
      hud.si(`Runde ${r.nr}: ${String(utfall).toUpperCase()}${sikkerhet ? ` (sikkerhet: ${sikkerhet})` : ''}. ${kort(r.begrunnelse)}`);
    } else {
      hud.si(`Oppgjør i loggen: ${String(utfall || '?').toUpperCase()}. Runden står ikke på tavla, så verken skade eller XP vises.`);
    }
    await d.vent(0.5);
    if (mester) mester.handling = false;
    if (!r) { await d.vent(0.3); return; }
    if (gammel()) return;

    // 2. Grinchens ferdighetskast for runden, om tavla har det.
    if (r.kast) await ferdighetskast(sc, r);

    // 3. Slaget: angrep, terninger og skade. Uklart gir ingen skade.
    if (r.treff) await slag(sc, r); else await skuldertrekk(sc);
    if (gammel()) return;

    // 4. Erfaring.
    if (r.gevinster.length) {
      lyd.spill('xp', 'kritisk');
      for (const g of r.gevinster) {
        const f = sc.figur(g.navn);
        if (f.synlig) sc.flyt(`+${g.xp} XP`, f.x, f.y - 30, 'xp', 0.8);
      }
      t.anvendGevinster(r);
      await d.vent(0.4);
    }

    // 5. Opprykk.
    for (const g of r.gevinster.filter((x) => x.nyttNiva > 0)) {
      if (gammel()) return;
      const f = sc.figur(g.navn);
      f.synlig = true;
      lyd.spill('niva', 'kritisk');
      const lys = sc.p.sprite('hvit', { ax: 0.5, ay: 1, lag: 990, farge: P.gull, alfa: 0.5 });
      lys.x = f.x; lys.y = f.y; lys.sx = 14 / 4;
      f.visEmote('pil_opp', 1.2);
      sc.flyt(`NIVÅ ${g.nyttNiva}!`, f.x, f.y - 40, 'niva stor', 1);
      await d.anim(0.5, (a) => { lys.sy = (70 * Math.min(1, a * 2)) / 4; lys.alfa = 0.55 * (1 - a * 0.7); });
      lys.fjern();
    }
    if (!gammel()) t.rundeFerdig(r);
  } finally {
    if (!gammel()) hud.skjulStempel();
    lyd.demp(false);
  }
}

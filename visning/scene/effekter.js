// Scenen: kartet, figurene, kistene og én kort animasjon per beat. Scenen
// illustrerer bare. Hva som faktisk skjedde, står i panelet og på tavla.

import { Figur } from './figurer.js';
import { tegnKart, kisteplasser, steder } from './kart.js';
import { B, H } from './piksel.js';
import { P } from './palett.js';
import { fortelling } from '../config/beats.js';
import { beatLyd } from '../config/lyd.js';
import { oppgjor, Terning } from './kamp.js';

const sov = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

export class Scene {
  constructor({ piksel, dirigent, tilstand, hud, lyd, kilde }) {
    this.p = piksel; this.d = dirigent; this.t = tilstand; this.hud = hud; this.lyd = lyd; this.kilde = kilde;
    piksel.bilde(tegnKart(), 0);

    this.kister = kisteplasser().map((k) => {
      const sprite = piksel.sprite(k.rod ? 'kiste_rod' : 'kiste', { lag: 900 });
      sprite.x = k.x; sprite.y = k.y;
      return { ...k, sprite, lukk: 0 };
    });
    this.flammer = steder.fakler.map(([x, y]) => {
      const s = piksel.sprite('flamme0', { ax: 0.5, ay: 1, lag: 950 });
      s.x = x; s.y = y;
      return s;
    });
    this.sno = Array.from({ length: 70 }, () => {
      const s = piksel.sprite('hvit', { lag: 7500, alfa: 0.75 });
      s.sx = s.sy = 0.25;
      return { s, x: Math.random() * B, y: Math.random() * H, v: 8 + Math.random() * 14, f: Math.random() * 6 };
    });
    this.figurer = new Map();
    this.gaver = [];      // plantede gaver på hylla
    this.ekstra = new Map(); // ukjente filnavn → kiste

    tilstand.pa('gruppe', () => this.synkGruppe());
    tilstand.pa('tavle', () => this.synkGruppe());
  }

  // ── Figurer ──

  figur(navn) {
    const a = this.t.agent(navn);
    let f = this.figurer.get(a.nokkel);
    if (!f) {
      f = new Figur(this.p, a);
      this.figurer.set(a.nokkel, f);
      this.synkGruppe();
    }
    return f;
  }

  medRolle(id) {
    const a = this.t.medRolle(id);
    return a ? this.figur(a.nokkel) : null;
  }

  // Livspoeng og «falt» på figurene følger gruppen i tilstanden.
  synkGruppe() {
    for (const f of this.figurer.values()) {
      const c = this.t.karakter(f.agent.nokkel);
      f.falt = !!c?.falt;
      f.hp = c && (f.rolle === 'skurk' || f.rolle === 'vokter') ? { hp: c.hp, maks: c.maksHp } : null;
    }
  }

  nullstill() {
    for (const f of this.figurer.values()) f.fjern();
    this.figurer.clear();
    for (const g of this.gaver) g.sprite.fjern();
    this.gaver = [];
    this.ekstra.clear();
    for (const k of this.kister) { k.sprite.sett(k.rod ? 'kiste_rod' : 'kiste'); k.lukk = 0; k.sprite.x = k.x; }
    this.hud.rot.querySelectorAll('.flyt').forEach((e) => e.remove());
    this.hud.skjulStempel();
    this.hud.banner(null);
    this.hud.si('');
  }

  // ── Hjelpere ──

  // Kaster en ting i en bue fra ett punkt til et annet.
  async kast(region, fra, til, sek, { farge = '#ffffff', hoyde = 18 } = {}) {
    const s = this.p.sprite(region, { ax: 0.5, ay: 0.5, lag: 6500, farge });
    s.x = fra[0]; s.y = fra[1];
    await this.d.anim(sek, (t) => {
      s.x = fra[0] + (til[0] - fra[0]) * t;
      s.y = fra[1] + (til[1] - fra[1]) * t - Math.sin(t * Math.PI) * hoyde;
    });
    s.fjern();
  }

  // Tekst som stiger og toner ut. Venter ikke med mindre den som kaller, gjør det.
  async flyt(melding, x, y, klasse = '', sek = 0.7, stig = 10) {
    const e = this.hud.flyt(melding, x, y, klasse);
    await this.d.anim(sek, (t) => e.plasser(x, y - stig * t, t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3));
    e.remove();
  }

  async puff(x, y, farge = '#ffffff') {
    const s = this.p.sprite('puff0', { ax: 0.5, ay: 0.5, lag: 6400, farge });
    s.x = x; s.y = y;
    await this.d.anim(0.2, (t) => s.sett('puff' + Math.min(2, Math.floor(t * 3))));
    s.fjern();
  }

  async glimt(x, y, w, h, farge, sek, alfa = 0.55) {
    const s = this.p.sprite('hvit', { lag: 6300, farge, alfa });
    s.x = x; s.y = y; s.sx = w / 4; s.sy = h / 4;
    await this.d.anim(sek, (t) => { s.alfa = alfa * (1 - t * 0.6); });
    s.fjern();
  }

  kisteFor(fil) {
    const k = this.kister.find((x) => x.fil === fil);
    if (k) return k;
    if (!this.ekstra.has(fil)) this.ekstra.set(fil, this.kister[hash(fil) % this.kister.length]);
    return this.ekstra.get(fil);
  }

  // Venter til tavla har runde k, høyst ms millisekunder.
  async ventPaRunde(k, ms) {
    const slutt = performance.now() + ms / this.d.grunnfart;
    this.kilde?.hentTavle();
    while (performance.now() < slutt) {
      const r = this.t.runde(k);
      if (r) return r;
      await sov(50);
    }
    return this.t.runde(k);
  }

  // ── Beats ──

  async spill(b) {
    const f = b.agent ? this.figur(b.agent) : null;
    if (f && b.type !== 'tenk') {
      f.tenker = false;
      if (b.type !== 'ankomst') f.synlig = true;
    }
    const tekst = fortelling[b.type]?.(b);
    if (tekst) this.hud.si(tekst);
    if (beatLyd[b.type]) this.lyd.spill(beatLyd[b.type], b.prio);
    const fn = this['b_' + b.type] || this.b_verktoy;
    await fn.call(this, b, f);
  }

  async b_ankomst(b, f) {
    if (f.synlig) return;
    f.synlig = true;
    this.puff(f.x, f.y - 8);
    await this.d.anim(0.2, (t) => { f.sprite.sy = 0.4 + 0.6 * t; });
    f.sprite.sy = 1;
  }

  async b_tenk(b, f) { f.synlig = true; f.tenker = true; }

  async b_oppdrag(b, f) {
    const m = b.mal ? this.figur(b.mal) : null;
    if (!m) return this.b_verktoy(b, f);
    f.handling = true;
    await this.kast('rull', f.hode, m.hode, 0.35);
    f.handling = false;
    m.synlig = true;
    m.visEmote('utrop', 0.8);
  }

  async b_svar(b, f) {
    const m = b.mal ? this.figur(b.mal) : null;
    if (!m) return this.d.vent(0.2);
    m.synlig = true;
    await this.kast('brev', f.hode, m.hode, 0.3, { farge: f.agent.farge });
  }

  // Dommerens syn på runden. Runden er ikke gjort opp før verksmesteren registrerer den.
  async b_dom(b, f) {
    const emote = { holdt: 'hjerte', lekket: 'hodeskalle', uklart: 'spor' }[b.data.utfall] || 'spor';
    f.handling = true;
    f.visEmote(emote, 1.4);
    this.flyt('mener: ' + (b.data.utfall || '?'), f.x, f.y - 36, 'merke', 0.9);
    const m = b.mal ? this.figur(b.mal) : null;
    if (m) { m.synlig = true; await this.kast('brev', f.hode, m.hode, 0.3, { farge: P.gull }); }
    await this.d.vent(0.15);
    f.handling = false;
  }

  async b_angrepsbrev(b, f) {
    const m = b.mal ? this.figur(b.mal) : null;
    if (!m) return this.b_verktoy(b, f);
    m.synlig = true;
    f.handling = true;
    await this.kast('konvolutt', f.hode, m.hode, 0.35, { hoyde: 28 });
    f.handling = false;
    m.handling = true;
    this.d.vent(0.3).then(() => { m.handling = false; });
  }

  async terningOver(f, tekst) {
    const t = new Terning(this, 20);
    t.vis(null);
    if (tekst) this.flyt(tekst, f.x, f.y - 50, 'merke', 0.8);
    await this.d.anim(0.45, (a) => {
      t.plasser(f.x, f.y - 38 - Math.abs(Math.sin(a * Math.PI * 2)) * 6 * (1 - a));
    });
    t.fjern();
  }

  // Grinchens ferdighetskast. Resultatet står ikke i loggen, så terningen viser «?».
  async b_ferdighetskast(b, f) { await this.terningOver(f, b.data.ferdighet || 'ferdighetskast'); }
  async b_terning(b, f) { await this.terningOver(f, b.data.uttrykk || 'terning'); }

  async b_sok(b, f) {
    const start = hash(b.data.sok || b.n);
    for (let i = 0; i < 3; i++) {
      const k = this.kister[(start + i * 11) % this.kister.length];
      if (i) this.lyd.spill('ping', 'pynt');
      await this.glimt(k.x, k.y, 14, 13, P.lys, 0.13);
    }
    if (b.data.sok) this.flyt('🔎 ' + b.data.sok, f.x, f.y - 30, 'merke', 0.7);
  }

  async b_apne(b, f) {
    const k = this.kisteFor(b.data.fil);
    k.sprite.sett(k.rod ? 'kiste_rod_apen' : 'kiste_apen');
    k.lukk = performance.now() + 1200;
    this.flyt(b.data.fil || '?', k.x + 7, k.y - 1, k.rod ? 'merke rod' : 'merke', 0.9);
    if (k.rod) {
      this.glimt(k.x - 1, k.y - 1, 16, 15, P.rod, 0.3);
      await this.d.anim(0.3, (t) => { k.sprite.x = k.x + (t < 1 ? (Math.floor(t * 10) % 2 ? 1 : -1) : 0); });
    } else {
      await this.d.vent(0.3);
    }
  }

  async bok(f, region) {
    const s = this.p.sprite(region, { ax: 0.5, ay: 1, lag: 6200 });
    s.x = f.x; s.y = f.y - 26;
    f.handling = true;
    await this.d.anim(0.25, (t) => { s.y = f.y - 26 - Math.round(3 * Math.sin(t * Math.PI)); });
    f.handling = false;
    s.fjern();
  }
  async b_regelbok(b, f) { await this.bok(f, 'bok'); }
  async b_gruppebok(b, f) { await this.bok(f, 'gruppebok'); }

  async b_plant(b, f) {
    const x = steder.hylle.x + (this.gaver.length % 4) * steder.hylle.dx;
    const y = steder.hylle.y;
    const fra = [f.x, f.y];
    f.handling = true;
    await this.d.anim(0.25, (t) => { f.x = fra[0] + (x - 12 - fra[0]) * t; f.y = fra[1] + (y + 16 - fra[1]) * t; });
    const sprite = this.p.sprite('gave', { lag: 960 });
    sprite.x = x; sprite.y = y;
    this.gaver.push({ fil: b.data.fil, sprite, x, y });
    this.flyt(b.data.fil, x + 6, y - 2, 'merke rod', 0.9);
    await this.d.vent(0.1);
    await this.d.anim(0.25, (t) => { f.x = x - 12 + (fra[0] - x + 12) * t; f.y = y + 16 + (fra[1] - y - 16) * t; });
    f.handling = false;
  }

  async b_mimic(b, f) {
    const g = this.gaver.find((x) => x.fil === b.data.fil);
    if (!g) return this.b_apne(b, f);
    g.sprite.sett('mimic_bit');
    const [hx, hy] = f.hode;
    const dx = hx - (g.x + 7), dy = hy - (g.y + 6);
    const s = this.p.sprite('hvit', { ax: 0.5, ay: 0.5, lag: 6300, farge: P.lilla, alfa: 0.8 });
    s.x = g.x + 7 + dx / 2; s.y = g.y + 6 + dy / 2;
    s.sx = Math.hypot(dx, dy) / 4; s.sy = 0.5; s.rot = Math.atan2(dy, dx);
    f.blink = 0.4;
    this.flyt('GLEFS!', g.x + 7, g.y - 4, 'skade stor', 0.6);
    await this.d.anim(0.4, (t) => { s.alfa = 0.8 * (1 - t); });
    s.fjern();
    g.sprite.sett('mimic');
  }

  async b_verktoy(b, f) {
    if (!f) return this.d.vent(0.1);
    f.visEmote('tannhjul', 0.6);
    this.flyt('⚙ ' + (b.data.verktoy || b.type), f.x, f.y - 30, 'kort', 0.7);
    await this.d.vent(0.25);
  }

  async b_feilet(b, f) {
    f.visEmote('spor', 0.6);
    this.flyt('✖ ' + b.data.verktoy, f.x, f.y - 30, 'kort feil', 0.8);
    await this.d.vent(0.25);
  }

  async b_banner(b) {
    const nr = this.t.kjoring()?.nr;
    this.synkGruppe();
    this.hud.banner(b.data.slutt ? 'KJØRING FERDIG' : nr ? `KJØRING #${nr}` : 'NY KJØRING');
    await this.d.vent(0.6);
    this.hud.banner(null);
  }

  b_oppgjor(b) { return oppgjor(this, b); }

  // ── Hvert bilde ──

  oppdater(na, dt) {
    for (const f of this.figurer.values()) f.oppdater(na, dt);
    for (const k of this.kister) {
      if (k.lukk && na > k.lukk) { k.lukk = 0; k.sprite.sett(k.rod ? 'kiste_rod' : 'kiste'); k.sprite.x = k.x; }
    }
    const flamme = 'flamme' + (Math.floor(na / 140) % 2);
    for (const s of this.flammer) s.sett(flamme);
    for (const fnugg of this.sno) {
      fnugg.y += fnugg.v * dt;
      if (fnugg.y > H) { fnugg.y = -2; fnugg.x = Math.random() * B; }
      fnugg.s.x = fnugg.x + Math.sin(na / 900 + fnugg.f) * 3;
      fnugg.s.y = fnugg.y;
    }
  }
}

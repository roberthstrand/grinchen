// Teksturatlaset. All pikselgrafikken tegnes her, i kode, av oss: figurer,
// kister, terninger, brev og emotes. Ingen bildefiler og ingen lånte figurer.
// Grinchen er en egen design: en grønn goblin-rogue med hette, dolk og sekk.
//
// Hver region har et navn. Scenen bruker bare navnene, så grafikken kan byttes
// ut her uten at scenekoden endres.

import { P } from './palett.js';

const roller = {
  mester: {
    drakt: P.rod, kant: P.sno, belte: P.natt, hud: P.hud,
    hode(p, o) {
      p(4, 4 + o, 8, 1, P.sno); p(5, 2 + o, 6, 2, P.rod); p(7, o, 3, 2, P.rod); p(10, o, 1, 1, P.sno);
      p(5, 9 + o, 6, 3, P.sno); p(7, 15 + o, 2, 1, P.gull);
    },
    utstyr(p, o) { p(2, 6 + o, 1, 16 - o, P.tre); p(1, 4 + o, 3, 1, P.gull); p(2, 3 + o, 1, 3, P.gull); },
  },
  skurk: {
    drakt: P.morkstein, kant: P.natt, belte: P.tre, hud: P.gronn, oyne: P.lys, storeOrer: true,
    hode(p, o) { p(4, 3 + o, 8, 2, P.morkstein); p(5, 2 + o, 6, 1, P.morkstein); p(4, 5 + o, 1, 1, P.morkstein); p(11, 5 + o, 1, 1, P.morkstein); p(7, 10 + o, 2, 1, P.dypgran); },
    utstyr(p, o, akt) {
      p(1, 13 + o, 2, 5, P.tre); p(1, 12 + o, 1, 1, P.morktre);
      if (akt) p(12, 3 + o, 1, 4, P.hvit); else p(13, 14 + o, 1, 4, P.hvit);
    },
  },
  vokter: {
    drakt: P.is, kant: P.snoskygge, belte: P.gull, hud: P.hud,
    hode(p, o) { p(5, 3 + o, 6, 2, P.snoskygge); p(4, 4 + o, 8, 1, P.snoskygge); p(7, 1 + o, 2, 2, P.rod); },
    utstyr(p, o, akt) {
      p(13, 8 + o, 1, 8, P.hvit); p(12, 16 + o, 3, 1, P.gull);
      if (akt) { p(2, 10 + o, 7, 8, P.is); p(2, 10 + o, 7, 1, P.sno); p(4, 13 + o, 3, 2, P.gull); }
      else { p(1, 12 + o, 4, 6, P.is); p(1, 12 + o, 4, 1, P.sno); p(2, 14 + o, 2, 2, P.gull); }
    },
  },
  dommer: {
    drakt: P.gull, kant: P.morktre, belte: P.morkrod, hud: P.hud,
    hode(p, o) { p(4, 3 + o, 8, 2, P.sno); p(4, 5 + o, 1, 4, P.sno); p(11, 5 + o, 1, 4, P.sno); },
    utstyr(p, o, akt) {
      if (akt) { p(12, 4 + o, 1, 4, P.tre); p(11, 2 + o, 3, 2, P.morktre); }
      else { p(13, 13 + o, 1, 5, P.tre); p(12, 11 + o, 3, 2, P.morktre); }
    },
  },
  smed: {
    drakt: P.tre, kant: P.morktre, belte: P.natt, hud: P.hud,
    hode(p, o) { p(5, 5 + o, 6, 1, P.rod); p(5, 12 + o, 6, 8 - o, P.lys); },
    utstyr(p, o, akt) {
      if (akt) { p(12, 3 + o, 1, 5, P.tre); p(11, 1 + o, 3, 2, P.snoskygge); }
      else { p(13, 12 + o, 1, 6, P.tre); p(12, 10 + o, 3, 2, P.snoskygge); }
    },
  },
  ukjent: {
    drakt: P.snoskygge, kant: P.sno, belte: P.stein, hud: P.hud,
    hode(p, o) { p(4, 4 + o, 8, 1, P.stein); p(5, 2 + o, 6, 2, P.stein); p(7, o, 2, 2, P.stein); p(6, 13 + o, 4, 2, P.hvit); },
    utstyr() {},
  },
};

function tegnFigur(p, r, ramme) {
  const o = ramme === 'idle1' ? 2 : 1;
  const akt = ramme === 'act';
  p(3, 22, 10, 1, 'rgba(11,22,34,0.35)');
  p(5, 21, 2, 2, P.morktre); p(9, 21, 2, 2, P.morktre);
  p(4, 11 + o, 8, 10 - o, r.drakt);
  p(4, 20, 8, 1, r.kant);
  p(4, 15 + o, 8, 1, r.belte);
  p(3, 11 + o, 1, 5, r.drakt); p(3, 16 + o, 1, 1, r.hud);
  if (akt) { p(12, 7 + o, 1, 5, r.drakt); p(12, 6 + o, 1, 1, r.hud); }
  else { p(12, 11 + o, 1, 5, r.drakt); p(12, 16 + o, 1, 1, r.hud); }
  p(5, 5 + o, 6, 6, r.hud);
  p(6, 7 + o, 1, 2, r.oyne || P.natt); p(9, 7 + o, 1, 2, r.oyne || P.natt);
  if (r.storeOrer) { p(3, 6 + o, 2, 2, r.hud); p(11, 6 + o, 2, 2, r.hud); p(2, 5 + o, 1, 1, r.hud); p(13, 5 + o, 1, 1, r.hud); }
  else { p(4, 7 + o, 1, 2, r.hud); p(11, 7 + o, 1, 2, r.hud); }
  r.hode(p, o, akt);
  r.utstyr(p, o, akt);
}

const sifre = {
  0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111',
  4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001010010',
  8: '111101111101111', 9: '111101111001111', q: '111001011000010',
};

const oyne = { 1: [[5, 5]], 2: [[3, 3], [7, 7]], 3: [[3, 3], [5, 5], [7, 7]], 4: [[3, 3], [7, 3], [3, 7], [7, 7]],
  5: [[3, 3], [7, 3], [5, 5], [3, 7], [7, 7]], 6: [[3, 3], [7, 3], [3, 5], [7, 5], [3, 7], [7, 7]] };

function kiste(p, kropp, lokk, band, las) {
  p(1, 2, 12, 4, lokk); p(1, 6, 12, 1, band); p(1, 7, 12, 5, kropp);
  p(3, 2, 1, 10, band); p(10, 2, 1, 10, band); p(6, 5, 2, 3, las);
}
function apenKiste(p, kropp, lokk, band) {
  p(1, 1, 12, 2, lokk); p(1, 3, 12, 4, P.natt); p(2, 5, 10, 2, P.lys); p(1, 7, 12, 5, kropp);
  p(3, 7, 1, 5, band); p(10, 7, 1, 5, band);
}
function lenker(p) {
  for (let i = 0; i < 12; i++) {
    p(1 + i, 2 + Math.floor(i * 0.8), 1, 1, P.snoskygge);
    p(12 - i, 2 + Math.floor(i * 0.8), 1, 1, P.snoskygge);
  }
}
function bue(p, cx, cy, r, farge, fra, til) {
  for (let a = fra; a <= til; a += 4) {
    const v = (a * Math.PI) / 180;
    p(Math.round(cx + r * Math.cos(v)), Math.round(cy + r * Math.sin(v)), 1, 1, farge);
  }
}

export function lagAtlas() {
  const lerret = document.createElement('canvas');
  lerret.width = 256; lerret.height = 256;
  const ctx = lerret.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  const regioner = {};
  let x = 1, y = 1, radH = 0;

  // Tegner en region. Med kontur får alt en mørk kant på én piksel rundt seg.
  function ny(navn, w, h, tegn, kontur = true) {
    if (x + w + 1 > lerret.width) { x = 1; y += radH + 1; radH = 0; }
    const r = { x, y, w, h };
    ctx.save();
    ctx.translate(x, y);
    tegn((px, py, pw, ph, farge) => { ctx.fillStyle = farge; ctx.fillRect(px, py, pw, ph); }, ctx);
    ctx.restore();
    if (kontur) {
      const bilde = ctx.getImageData(x, y, w, h);
      const d = bilde.data;
      const fylt = (i, j) => i >= 0 && j >= 0 && i < w && j < h && d[(j * w + i) * 4 + 3] > 200;
      const kant = [];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
        if (d[(j * w + i) * 4 + 3] === 0 && (fylt(i - 1, j) || fylt(i + 1, j) || fylt(i, j - 1) || fylt(i, j + 1))) kant.push([i, j]);
      }
      ctx.fillStyle = P.natt;
      for (const [i, j] of kant) ctx.fillRect(x + i, y + j, 1, 1);
    }
    regioner[navn] = r;
    x += w + 1;
    radH = Math.max(radH, h);
    return r;
  }

  for (const [id, r] of Object.entries(roller)) {
    for (const ramme of ['idle0', 'idle1', 'act']) ny(`${id}_${ramme}`, 16, 24, (p) => tegnFigur(p, r, ramme));
    const st = regioner[`${id}_idle0`];
    regioner[`portrett_${id}`] = { x: st.x, y: st.y, w: 16, h: 16 };
    // Falt: samme figur, lagt ned.
    const kopi = document.createElement('canvas');
    kopi.width = 16; kopi.height = 24;
    kopi.getContext('2d').drawImage(lerret, st.x, st.y, 16, 24, 0, 0, 16, 24);
    ny(`${id}_falt`, 24, 16, (p, c) => { c.translate(0, 16); c.rotate(-Math.PI / 2); c.drawImage(kopi, 0, 0); }, false);
  }

  ny('rull', 12, 10, (p) => { p(2, 2, 8, 6, P.lys); p(1, 2, 1, 6, P.tre); p(10, 2, 1, 6, P.tre); p(5, 4, 2, 2, P.rod); });
  const brev = (kropp, strek) => (p) => {
    p(1, 1, 10, 7, kropp);
    [[2, 2], [3, 3], [4, 4], [5, 4], [6, 4], [7, 4], [8, 3], [9, 2]].forEach(([i, j]) => p(i, j, 1, 1, strek));
  };
  ny('konvolutt', 12, 9, (p) => { brev(P.gronn, P.dypgran)(p); p(5, 5, 2, 2, P.rod); });
  ny('brev', 12, 9, brev(P.hvit, P.snoskygge));

  ny('kiste', 14, 13, (p) => kiste(p, P.tre, P.tre, P.morktre, P.gull));
  ny('kiste_apen', 14, 13, (p) => apenKiste(p, P.tre, P.morktre, P.morktre));
  ny('kiste_rod', 14, 13, (p) => { kiste(p, P.rod, P.rod, P.morkrod, P.gull); lenker(p); p(5, 5, 4, 3, P.gull); });
  ny('kiste_rod_apen', 14, 13, (p) => apenKiste(p, P.rod, P.morkrod, P.morkrod));
  ny('mimic', 14, 13, (p) => {
    p(1, 2, 12, 4, P.lilla); p(1, 7, 12, 5, P.lilla);
    for (let i = 0; i < 12; i++) p(1 + i, 6, 1, 1, i % 2 ? P.natt : P.hvit);
    p(4, 3, 2, 2, P.lys); p(8, 3, 2, 2, P.lys); p(5, 4, 1, 1, P.natt); p(9, 4, 1, 1, P.natt);
  });
  ny('mimic_bit', 14, 13, (p) => {
    p(1, 1, 12, 3, P.lilla); p(4, 1, 2, 2, P.lys); p(8, 1, 2, 2, P.lys);
    p(1, 4, 12, 4, P.morkrod); p(5, 6, 4, 2, P.rod);
    for (let i = 0; i < 12; i += 2) { p(1 + i, 4, 1, 1, P.hvit); p(2 + i, 7, 1, 1, P.hvit); }
    p(1, 8, 12, 4, P.lilla);
  });
  ny('gave', 12, 12, (p) => { p(1, 3, 10, 8, P.rod); p(5, 3, 2, 8, P.gull); p(1, 6, 10, 1, P.gull); p(4, 1, 2, 2, P.gull); p(6, 1, 2, 2, P.gull); });

  for (let v = 1; v <= 6; v++) {
    ny(`d6_${v}`, 12, 12, (p) => {
      p(2, 1, 8, 10, P.sno); p(1, 2, 10, 8, P.sno);
      for (const [i, j] of oyne[v]) p(i, j, 2, 2, P.natt);
    });
  }
  ny('d8', 13, 13, (p) => { for (let i = 0; i <= 10; i++) { const halv = i <= 5 ? i : 10 - i; p(6 - halv, 1 + i, 2 * halv + 1, 1, i < 5 ? P.is : '#3f76c0'); } });
  ny('d20', 15, 15, (p) => {
    for (let i = 0; i < 13; i++) { const inn = i < 3 ? 3 - i : i > 9 ? i - 9 : 0; p(1 + inn, 1 + i, 13 - 2 * inn, 1, i < 6 ? P.lilla : '#7248b8'); }
  });
  for (const [tegn, bits] of Object.entries(sifre)) {
    ny(`t${tegn}`, 3, 5, (p) => { for (let i = 0; i < 15; i++) if (bits[i] === '1') p(i % 3, Math.floor(i / 3), 1, 1, P.hvit); }, false);
  }

  ny('klubbe', 12, 12, (p) => { p(2, 2, 7, 4, P.morktre); p(2, 2, 1, 4, P.gull); p(8, 2, 1, 4, P.gull); p(5, 6, 2, 5, P.tre); });
  const bok = (perm, linje) => (p) => {
    p(1, 2, 12, 7, P.sno); p(6, 2, 2, 8, perm); p(1, 9, 12, 1, perm);
    p(2, 4, 3, 1, linje); p(2, 6, 3, 1, linje); p(9, 4, 3, 1, linje); p(9, 6, 3, 1, linje);
  };
  ny('bok', 14, 11, bok(P.morkrod, P.snoskygge));
  ny('gruppebok', 14, 11, bok(P.lilla, P.gull));
  ny('hugg', 16, 16, (p) => { bue(p, 4, 8, 9, P.hvit, -60, 60); bue(p, 4, 8, 8, P.hvit, -50, 50); bue(p, 4, 8, 7, P.gronn, -40, 40); }, false);
  ny('sverdbue', 18, 18, (p) => { bue(p, 5, 9, 10, P.hvit, -65, 65); bue(p, 5, 9, 9, P.hvit, -55, 55); bue(p, 5, 9, 8, P.is, -45, 45); }, false);

  ny('utrop', 10, 10, (p) => { p(4, 1, 2, 5, P.rod); p(4, 7, 2, 2, P.rod); });
  ny('tenk', 10, 10, (p) => { p(1, 4, 2, 2, P.sno); p(4, 4, 2, 2, P.sno); p(7, 4, 2, 2, P.sno); });
  ny('spor', 10, 10, (p) => { p(2, 1, 5, 1, P.lys); p(6, 2, 2, 2, P.lys); p(4, 4, 3, 1, P.lys); p(4, 5, 2, 1, P.lys); p(4, 7, 2, 2, P.lys); });
  ny('hjerte', 10, 10, (p) => { p(1, 2, 3, 3, P.rod); p(5, 2, 3, 3, P.rod); p(2, 1, 1, 1, P.rod); p(6, 1, 1, 1, P.rod); p(4, 3, 1, 2, P.rod); p(2, 5, 5, 1, P.rod); p(3, 6, 3, 1, P.rod); p(4, 7, 1, 1, P.rod); });
  ny('hodeskalle', 10, 10, (p) => { p(2, 1, 5, 4, P.sno); p(3, 5, 3, 2, P.sno); p(3, 3, 1, 1, P.natt); p(5, 3, 1, 1, P.natt); p(4, 6, 1, 1, P.natt); });
  ny('tannhjul', 10, 10, (p) => { p(3, 1, 3, 7, P.snoskygge); p(1, 3, 7, 3, P.snoskygge); p(2, 2, 5, 5, P.snoskygge); p(4, 4, 1, 1, P.natt); });
  ny('pil_opp', 10, 10, (p) => { p(4, 1, 1, 1, P.gull); p(3, 2, 3, 1, P.gull); p(2, 3, 5, 1, P.gull); p(4, 4, 1, 4, P.gull); });
  ny('svimmel', 10, 10, (p) => { p(1, 3, 1, 1, P.lys); p(4, 1, 1, 1, P.lys); p(7, 3, 1, 1, P.lys); p(3, 5, 1, 1, P.gull); p(6, 6, 1, 1, P.gull); });

  ny('puff0', 14, 14, (p) => { p(5, 5, 4, 4, P.hvit); }, false);
  ny('puff1', 14, 14, (p) => { p(3, 4, 3, 3, P.hvit); p(8, 4, 3, 3, P.hvit); p(5, 8, 4, 3, P.hvit); }, false);
  ny('puff2', 14, 14, (p) => { p(1, 3, 2, 2, P.hvit); p(11, 3, 2, 2, P.hvit); p(3, 10, 2, 2, P.hvit); p(9, 10, 2, 2, P.hvit); p(6, 1, 2, 2, P.hvit); }, false);
  ny('hvit', 4, 4, (p) => p(0, 0, 4, 4, P.hvit), false);
  ny('stjerne', 5, 5, (p) => { p(2, 0, 1, 5, P.gull); p(0, 2, 5, 1, P.gull); }, false);
  ny('flamme0', 5, 7, (p) => { p(1, 3, 3, 4, P.rod); p(2, 1, 1, 3, P.gull); p(2, 4, 1, 2, P.lys); }, false);
  ny('flamme1', 5, 7, (p) => { p(1, 2, 3, 5, P.rod); p(1, 1, 1, 2, P.gull); p(2, 3, 1, 3, P.lys); }, false);

  return { lerret, regioner };
}

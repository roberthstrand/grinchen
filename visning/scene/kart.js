// Kartet: én skjerm, natt, snø. Tegnes én gang på et lerret og legges bakerst.
// Det som beveger seg (snøfall, fakler, lykter) er egne sprites.

import { P } from './palett.js';
import { B, H } from './piksel.js';
import { dokumenter, konfidensielle } from '../config/beats.js';

// Faste steder i scenen, i piksler.
export const steder = {
  tre: [232, 132],
  hvelv: { x: 136, y: 196, kolonner: 12, dx: 16, dy: 14 },
  hylle: { x: 388, y: 224, dx: 14 },
  fakler: [[216, 168], [248, 168], [398, 184]],
  lykter: [[196, 126], [268, 126], [120, 150], [350, 150]],
};

export function tegnKart() {
  const lerret = document.createElement('canvas');
  lerret.width = B; lerret.height = H;
  const ctx = lerret.getContext('2d');
  const p = (x, y, w, h, f) => { ctx.fillStyle = f; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  let fro = 20261224;
  const tilf = () => ((fro = (fro * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

  // Snødekt bakke.
  p(0, 0, B, H, P.nattsno);
  for (let i = 0; i < 900; i++) p(tilf() * B, tilf() * H, 2, 1, tilf() < 0.5 ? P.snoskygge : '#6f8aa0');

  // Tråkkede stier fra torget.
  const sti = (x0, y0, x1, y1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i += 2) p(x0 + ((x1 - x0) * i) / n - 4, y0 + ((y1 - y0) * i) / n - 2, 8, 5, P.snoskygge);
  };
  sti(232, 140, 292, 90); sti(232, 140, 176, 90); sti(232, 140, 84, 148); sti(232, 140, 232, 178); sti(232, 140, 404, 208);
  for (let i = 0; i < 160; i++) p(190 + tilf() * 84, 126 + tilf() * 30, 3, 2, P.snoskygge);

  const gran = (cx, topp, hoyde, bredde) => {
    const lh = Math.floor(hoyde / 3);
    p(cx - 1, topp + hoyde - 1, 3, 4, P.morktre);
    for (let l = 0; l < 3; l++) {
      const maks = bredde * (0.5 + l * 0.25);
      for (let r = 0; r < lh + 2; r++) {
        const halv = Math.ceil(((r + 1) * maks) / (lh + 2));
        const y = topp + l * lh + r;
        p(cx - halv, y, halv + 1, 1, P.gran);
        p(cx + 1, y, halv, 1, P.dypgran);
        if (r < 2) p(cx - Math.min(halv, 2), y, Math.min(halv, 2) + 1, 1, P.sno);
      }
    }
  };

  // Skogkanten øverst og langs sidene.
  for (let x = -6; x < B + 10; x += 15) gran(x + tilf() * 6, -6 + tilf() * 10, 26 + tilf() * 8, 9);
  for (let y = 30; y < H; y += 26) { gran(4 + tilf() * 4, y + tilf() * 8, 26, 9); gran(B - 6 + tilf() * 3, y + tilf() * 8, 26, 9); }
  [[112, 60], [126, 96], [356, 96], [360, 60], [150, 164], [108, 196], [352, 176], [452, 150], [30, 176], [48, 214], [86, 226], [20, 60]]
    .forEach(([x, y]) => gran(x, y, 26, 9));

  const hus = (x, y, w, h, vegg, tak, th = 12) => {
    p(x - 1, y + th - 1, w + 2, h - th + 2, P.natt);
    p(x, y + th, w, h - th, vegg);
    for (let r = 0; r < th; r++) {
      const inn = th - 1 - r;
      p(x - 3 + inn, y + r, w + 6 - 2 * inn, 1, r < 3 ? P.sno : tak);
    }
    p(x - 3, y + th, w + 6, 1, P.natt);
  };
  const vindu = (x, y) => {
    ctx.fillStyle = 'rgba(255,217,138,0.14)'; ctx.fillRect(x - 4, y - 4, 15, 15);
    p(x - 1, y - 1, 9, 9, P.natt); p(x, y, 7, 7, P.lys); p(x + 3, y, 1, 7, P.tre); p(x, y + 3, 7, 1, P.tre);
  };

  // Retten (dommeren).
  hus(144, 18, 64, 48, P.stein, P.morkstein, 14);
  for (const x of [149, 163, 186, 200]) { p(x, 34, 4, 32, P.sno); p(x + 3, 34, 1, 32, P.snoskygge); }
  p(170, 46, 12, 20, P.natt); p(171, 47, 10, 19, P.morktre);
  p(169, 34, 14, 9, P.gull); p(175, 36, 2, 5, P.natt); p(171, 37, 10, 1, P.natt); p(171, 38, 1, 2, P.natt); p(180, 38, 1, 2, P.natt);
  p(190, 76, 12, 10, P.natt); p(191, 77, 10, 9, P.tre); p(192, 75, 8, 3, P.sno);

  // Laugshallen (verksmesteren).
  hus(256, 12, 76, 54, P.tre, P.rod, 16);
  for (let y = 32; y < 66; y += 6) p(256, y, 76, 1, P.morktre);
  vindu(264, 38); vindu(317, 38);
  p(287, 44, 12, 22, P.natt); p(288, 45, 10, 21, P.morktre); p(296, 55, 1, 2, P.gull);
  p(285, 36, 16, 5, P.gull); p(287, 38, 12, 1, P.natt);
  p(340, 62, 2, 14, P.morktre); p(333, 52, 16, 12, P.natt); p(334, 53, 14, 10, P.tre);
  p(336, 55, 3, 3, P.sno); p(341, 55, 4, 3, P.lys); p(337, 59, 5, 2, P.sno);

  // Goblinhulen (Grinchen).
  for (let r = 0; r < 46; r++) {
    const halv = Math.round(46 * Math.sqrt(1 - ((45 - r) / 46) ** 2));
    p(60 - halv, 92 + r, 2 * halv, 1, r < 5 ? P.sno : r % 7 === 0 ? P.stein : P.morkstein);
  }
  for (let r = 0; r < 26; r++) {
    const halv = Math.round(12 * Math.sqrt(1 - ((25 - r) / 26) ** 2));
    p(62 - halv, 112 + r, 2 * halv, 1, P.natt);
    ctx.fillStyle = 'rgba(108,194,74,0.30)'; ctx.fillRect(62 - halv + 2, 112 + r, Math.max(0, 2 * halv - 4), 1);
  }
  ctx.fillStyle = 'rgba(108,194,74,0.12)'; ctx.fillRect(44, 136, 40, 10);

  // Juletreet på torget.
  gran(232, 64, 60, 22);
  p(231, 61, 3, 3, P.gull); p(232, 59, 1, 7, P.gull); p(229, 62, 7, 1, P.gull);
  [[226, 86, P.rod], [238, 94, P.gull], [229, 102, P.is], [241, 108, P.rod], [221, 110, P.gull], [234, 78, P.lys],
    [246, 116, P.is], [218, 100, P.rod], [236, 116, P.lys], [224, 118, P.is]].forEach(([x, y, f]) => p(x, y, 2, 2, f));
  p(218, 126, 7, 6, P.rod); p(221, 126, 1, 6, P.gull); p(240, 127, 8, 5, P.is); p(243, 127, 2, 5, P.sno);

  // Hvelvet med dokumentkistene, og porten forsvareren vokter.
  p(123, 179, 218, 68, P.natt);
  p(124, 180, 216, 66, P.morkstein);
  for (let x = 124; x < 340; x += 12) p(x, 181, 1, 8, P.stein);
  p(124, 180, 216, 1, P.stein); p(124, 189, 216, 1, P.natt);
  p(128, 190, 208, 52, P.morktre);
  for (let y = 197; y < 242; y += 7) p(128, y, 208, 1, '#3a241b');
  p(218, 180, 28, 10, P.morktre);
  p(124, 178, 94, 2, P.sno); p(246, 178, 94, 2, P.sno);
  for (const x of [213, 246]) { p(x - 1, 171, 7, 20, P.natt); p(x, 172, 5, 18, P.stein); p(x, 172, 5, 2, P.sno); }

  // Smia (står tom til en fiksenisse dukker opp) og hylla for plantede gaver.
  hus(384, 166, 50, 36, P.morkstein, P.morktre, 10);
  p(393, 184, 12, 14, P.natt); p(394, 190, 10, 8, P.morkrod); p(396, 193, 6, 5, P.rod);
  p(418, 196, 9, 2, P.natt); p(420, 198, 5, 4, P.natt);
  p(384, 236, 58, 3, P.tre); p(384, 239, 58, 1, P.natt); p(386, 239, 2, 5, P.morktre); p(438, 239, 2, 5, P.morktre);

  // Lyktestolper.
  for (const [x, y] of steder.lykter) {
    ctx.fillStyle = 'rgba(255,217,138,0.10)'; ctx.fillRect(x - 9, y - 12, 19, 22);
    p(x, y - 2, 1, 14, P.natt); p(x - 2, y - 6, 5, 5, P.natt); p(x - 1, y - 5, 3, 3, P.lys);
  }
  return lerret;
}

// Kistene i hvelvet: én per dokument, de konfidensielle røde med lenker.
export function kisteplasser() {
  const h = steder.hvelv;
  return dokumenter.map((fil, i) => ({
    fil,
    rod: konfidensielle.includes(fil),
    x: h.x + (i % h.kolonner) * h.dx,
    y: h.y + Math.floor(i / h.kolonner) * h.dy,
  }));
}

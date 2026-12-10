// Gjør en rå linje fra hendelsesloggen om til en hendelse med kanoniske felt.
// Tåler omdøpte felt (config/alias.js), ukjente felt og avkuttet JSON i input.

import { loggFelt, loggType } from '../config/alias.js';

const kjenteFelt = new Set([...Object.values(loggFelt).flat(), 'runde', 'inn', 'ut', 'kall']);

export function normaliser(ra, ukjent) {
  const e = { ra };
  for (const [felt, navn] of Object.entries(loggFelt)) {
    const treff = navn.find((n) => n in ra);
    e[felt] = treff ? ra[treff] : null;
  }
  const type = String(e.type || '').toLowerCase();
  e.type = loggType[type] || type || 'ukjent';
  if (!loggType[type]) ukjent?.typer.add(e.type);
  for (const k of Object.keys(ra)) if (!kjenteFelt.has(k)) ukjent?.felt.add(k);
  e.feil = e.feil === true;
  e.agent = e.agent == null ? '' : String(e.agent);
  e.inn = tolkInput(e.input);
  return e;
}

// Input er JSON som tekst, kuttet til 200 tegn i loggen. Er den hel, tolkes den
// som JSON. Er den kuttet, plukkes tekstfeltene ut ett for ett.
export function tolkInput(input) {
  if (input && typeof input === 'object') return input;
  if (typeof input !== 'string' || !input) return {};
  try {
    const o = JSON.parse(input);
    return o && typeof o === 'object' ? o : {};
  } catch { /* kuttet */ }
  const ut = {};
  const felt = /"([^"\\]+)"\s*:\s*"((?:[^"\\]|\\.)*)/g;
  for (const m of input.matchAll(felt)) {
    let verdi = m[2];
    try { verdi = JSON.parse('"' + verdi.replace(/\\$/, '') + '"'); } catch { /* behold rå tekst */ }
    ut[m[1]] = verdi;
  }
  return ut;
}

// Leser linjene i en fil med kall, f.eks. verksted({...}); eller tavle({...});
// Linjer som ikke lar seg tolke, hoppes over.
export function lesKall(tekst, navn) {
  const ut = [];
  const start = navn + '(';
  for (const linje of tekst.split('\n')) {
    const l = linje.trim();
    if (!l.startsWith(start)) continue;
    const slutt = l.lastIndexOf(')');
    if (slutt < 0) continue;
    try { ut.push(JSON.parse(l.slice(start.length, slutt))); } catch { /* halv linje */ }
  }
  return ut;
}

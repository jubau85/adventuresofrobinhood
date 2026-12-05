// Schreibt src/wappen1194_daten.js aus tools/wappen1194/wappen_1194.json (Recherche: Siegel, frühe Wappenrollen).
// Aufruf: node tools/wappen1194/daten.mjs
import fs from 'fs';
import path from 'path';
const here = path.dirname(new URL(import.meta.url).pathname);
const d = JSON.parse(fs.readFileSync(path.join(here, 'wappen_1194.json'), 'utf8'));
const T = new Set(['gold', 'silber', 'rot', 'blau', 'gruen', 'schwarz', 'purpur']);
const O = new Set(['quadriert', 'gespalten', 'geteilt', 'balken', 'pfahl', 'schraeg', 'sparren', 'sparren3', 'kreuz', 'geschacht', 'feh', 'pfaehle', 'balken_n', 'rauten', 'schraeg3', 'schildhaupt', 'bord', 'schraeg_bord']);
const C = new Set(['loewe', 'leopard', 'adler', 'hirsch', 'eber', 'rabe', 'kreuz', 'lilie', 'stern', 'turm', 'mond', 'rose', 'fuenfblatt', 'garbe', 'kugel', 'wolfskopf', 'schwerter']);
const out = {};
for (const [k, v] of Object.entries(d)) {
  if (!/^[gk]:[a-z0-9_]+$/.test(k) || !T.has(v.field)) throw new Error(`ungültig: ${k}`);
  if (v.teil && (!O.has(v.teil) || !T.has(v.teilInk))) throw new Error(`Heroldsbild: ${k}`);
  if (v.charge && (!C.has(v.charge) || !T.has(v.ink))) throw new Error(`Wappenbild: ${k}`);
  const e = { field: v.field };
  if (v.teil) { e.teil = v.teil; e.teilInk = v.teilInk; }
  if (v.charge) { e.charge = v.charge; e.ink = v.ink; if (v.n > 1) e.n = v.n; }
  e.wer = String(v.traeger || '').slice(0, 90);
  e.sicher = v.sicher === 'belegt' ? 1 : 0;
  out[k] = e;
}
const body = Object.entries(out).map(([k, e]) => `  ${JSON.stringify(k)}: ${JSON.stringify(e)},`).join('\n');
fs.writeFileSync(path.join(here, '../../src/wappen1194_daten.js'), `// Erzeugt von tools/wappen1194/daten.mjs aus tools/wappen1194/wappen_1194.json – nicht von Hand ändern.
// Wappen um 1194: g:<Gebiet> für die Herren der Karte 1194, k:<Reich> für Könige und große Häuser. sicher 1: Siegel
// oder frühe Wappenrolle des Inhabers oder seiner direkten Linie; 0: zugeschrieben (Familienwappen, später belegt).
export const WAPPEN_1194 = {
${body}
};
`);
console.log(Object.keys(out).length, 'Wappen');

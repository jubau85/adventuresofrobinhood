// Rechnet die Herrschaftskarte 1194 (Aufruf: node tools/karte1194/rechne.mjs [Breite] [Ziel], Vorgabe 2400 und
// daten.json im aktuellen Ordner): Landmaske aus den Spielküsten, gewichtete Flutung von den Saatpunkten,
// Beschriftungspunkte (flut.mjs). Die Seite europa1194.html lädt daten.json (mit komprimierter Kennungskarte) daneben.
// Für das Spiel selbst rechnet spielraster.mjs dieselbe Karte auf das Spielraster um.
import { writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import * as GEO from '../../src/geo.js';
import { BLOECKE, ARTEN, GEBIETE } from './gebiete.js';
import { rechneKarte } from './flut.mjs';

const { W, H, lonW, latN, dLat, dLon, S, px, py, ids, T, blockLabels, warn } = rechneKarte(+(process.argv[2] || 2400));
const rnd = (v) => Math.round(v * 10) / 10;
const rivers = GEO.RIVERS.map((r) => ({ name: r.name, w: r.w, pts: r.pts.map(([lo, la]) => [rnd(px(lo)), rnd(py(la))]) }));
const uplands = GEO.UPLANDS.map((u) => ({ r: u.r * S, a: u.a, pts: u.pts.map(([lo, la]) => [rnd(px(lo)), rnd(py(la))]) }));
const out = {
  W, H, geo: { lonW, latN, dLat, dLon, S },
  bloecke: BLOECKE, arten: ARTEN,
  gebiete: GEBIETE.map((g, i) => ({ id: g.id, name: g.name, block: g.block, art: g.art, herr: g.herr, text: g.text, area: T[i].area, bbox: T[i].bbox, lab: T[i].lab })),
  blockLabels, rivers, uplands,
  ids: deflateRawSync(Buffer.from(ids.buffer), { level: 9 }).toString('base64'),
};
writeFileSync(process.argv[3] || 'daten.json', JSON.stringify(out));
const zero = out.gebiete.filter((g) => g.area === 0).map((g) => g.id);
console.log('Gebiete ohne Fläche:', zero.join(', ') || 'keine');
console.log(warn.join('\n') || 'alle Saaten auf Land');
console.log('Kennungskarte komprimiert:', (out.ids.length / 1024).toFixed(0), 'KB; Blockbeschriftungen:', blockLabels.length);

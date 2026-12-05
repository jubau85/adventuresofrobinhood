// Rechnet die Herrschaftskarte 1194 auf das Raster des Spiels um und schreibt src/herrschaften_daten.js.
// Aufruf: node tools/karte1194/spielraster.mjs [Vorschau.ppm]
// Eine Zelle des Rasters ist 8 × 8 Spielfelder groß (1532 × 1532 Zellen bei 12256 Feldern). Die Kennungskarte steht als
// Lauflängen (Gebiet, Länge) in Varint-Bytes, base64-kodiert, im Modul; src/herrschaften.js packt sie beim Start aus.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BLOECKE, ARTEN, GEBIETE } from './gebiete.js';
import { rechneKarte } from './flut.mjs';
import { MAP } from '../../src/data.js';

const K = 8, W = MAP / K;
console.time('Raster');
const R = rechneKarte(W);
console.timeEnd('Raster');
const { ids, T, blockLabels, warn } = R;

// Lauflängen
const bytes = [];
const varint = (v) => { while (v >= 128) { bytes.push((v & 127) | 128); v >>>= 7; } bytes.push(v); };
let runs = 0;
for (let i = 0; i < ids.length;) {
  const v = ids[i]; let j = i + 1;
  while (j < ids.length && ids[j] === v) j++;
  varint(v); varint(j - i); runs++; i = j;
}
const b64 = Buffer.from(Uint8Array.from(bytes)).toString('base64');

// Beschriftung in Spielfeldern (Mitte der Zelle), Radius des größten freien Kreises in Feldern
const tile = (c) => Math.round((c + 0.5) * K);
const gebiete = GEBIETE.map((g, i) => ({
  id: g.id, name: g.name, block: g.block, art: g.art, herr: g.herr, text: g.text,
  lab: [tile(T[i].lab[0]), tile(T[i].lab[1]), T[i].lab[2] * K], area: T[i].area,
  sitz: [g.seeds[0][0], g.seeds[0][1]],
}));
const reiche = blockLabels.map((b) => ({ block: b.block, x: tile(b.x), y: tile(b.y), r: b.r * K, area: b.area }));

const out = `// Erzeugt von tools/karte1194/spielraster.mjs aus tools/karte1194/gebiete.js – nicht von Hand ändern.
// Herrschaften um 1194: Machtbereiche (Reiche), Arten der Herrschaft, Gebiete mit Herrn, Beschriftungspunkt (Feld x, y,
// Radius) und Sitz (Länge, Breite des ersten Saatpunkts); dazu die Kennungskarte (eine Zelle = ${K} × ${K} Felder).
export const HR_K = ${K};
export const HR_W = ${W};
export const HR_BLOECKE = ${JSON.stringify(BLOECKE)};
export const HR_ARTEN = ${JSON.stringify(ARTEN)};
export const HR_GEBIETE = [
${gebiete.map((g) => '  ' + JSON.stringify(g)).join(',\n')},
];
export const HR_REICHE = ${JSON.stringify(reiche)};
export const HR_RASTER = '${b64}';
`;
const target = fileURLToPath(new URL('../../src/herrschaften_daten.js', import.meta.url));
writeFileSync(target, out);
console.log(`${GEBIETE.length} Gebiete, ${runs} Läufe, Raster ${(b64.length / 1024).toFixed(0)} KB, Modul ${(out.length / 1024).toFixed(0)} KB`);
const zero = gebiete.filter((g) => !g.area).map((g) => g.id);
console.log('Gebiete ohne Fläche:', zero.join(', ') || 'keine');
console.log(warn.join('\n') || 'alle Saaten auf Land');

// Vorschau als PPM: Gebiete in der Farbe ihres Blocks, nach Gebiet leicht abgewandelt, Grenzen dunkel
if (process.argv[2]) {
  const keys = Object.keys(BLOECKE);
  const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
  const px = Buffer.alloc(W * W * 3);
  for (let i = 0; i < ids.length; i++) {
    const v = ids[i];
    let c = [40, 70, 100];
    if (v) {
      const g = GEBIETE[v - 1], base = rgb(BLOECKE[g.block][1]), f = 0.75 + ((v * 37) % 11) / 22;
      c = base.map((x) => Math.min(255, x * f));
      const x = i % W;
      if ((x + 1 < W && ids[i + 1] !== v) || (i + W < ids.length && ids[i + W] !== v)) c = [30, 20, 10];
    }
    px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2];
  }
  writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6 ${W} ${W} 255\n`), px]));
  void keys;
}

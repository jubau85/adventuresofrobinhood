// Rechnet die Herrschaftskarte 1194 (Aufruf: node tools/karte1194/rechne.mjs [Breite] [Ziel], Vorgabe 2400 und
// daten.json im aktuellen Ordner): Landmaske aus den Spielküsten, gewichtete Flutung von den Saatpunkten,
// Beschriftungspunkte. Die Seite europa1194.html lädt daten.json (mit komprimierter Kennungskarte) daneben.
import { writeFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import * as GEO from '../../src/geo.js';
import { BLOECKE, ARTEN, SCHRANKEN, GEBIETE } from './gebiete.js';

const W = +(process.argv[2] || 2400), H = W, N = W * H;
const lonW = -11.229317, latN = 59, dLat = 0.00361328, dLon = 0.00580447, S = W / 6128;
const px = (lon) => (lon - lonW) / dLon * S, py = (lat) => (latN - lat) / dLat * S;

// ---- Landmaske
const land = new Uint8Array(N);
function fillPoly(pts) {
  const P = pts.map(([lo, la]) => [px(lo), py(la)]);
  let y0 = Infinity, y1 = -Infinity;
  for (const [, y] of P) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const xs = [];
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(H - 1, Math.ceil(y1)); y++) {
    const yc = y + 0.5; xs.length = 0;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [xa, ya] = P[i], [xb, yb] = P[j];
      if ((ya > yc) !== (yb > yc)) xs.push(xa + (yc - ya) / (yb - ya) * (xb - xa));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil(xs[k] - 0.5)), b = Math.min(W - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = a; x <= b; x++) land[y * W + x] ^= 1;
    }
  }
}
// jedes Polygon einzeln (gerade-ungerade), dann vereinigen
const polys = [GEO.COAST_GB, GEO.COAST_IRELAND, GEO.COAST_CONTINENT, GEO.COAST_SCANDINAVIA, ...GEO.ISLANDS];
const acc = new Uint8Array(N);
for (const p of polys) { land.fill(0); fillPoly(p); for (let i = 0; i < N; i++) acc[i] |= land[i]; }
land.set(acc);

// ---- Schranken
const block = new Uint8Array(N);
for (const line of SCHRANKEN) {
  for (let k = 0; k + 1 < line.length; k++) {
    const ax = px(line[k][0]), ay = py(line[k][1]), bx = px(line[k + 1][0]), by = py(line[k + 1][1]);
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 4) + 1;
    for (let s = 0; s <= n; s++) {
      const x = Math.floor(ax + (bx - ax) * s / n), y = Math.floor(ay + (by - ay) * s / n);
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
        const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) block[Y * W + X] = 1;
      }
    }
  }
}

// ---- gewichtete Flutung (Dijkstra, mehrere Quellen)
const cost = new Float64Array(N).fill(Infinity), own = new Int16Array(N).fill(-1), wgt = new Float32Array(N);
let hk = new Float64Array(1 << 20), hv = new Int32Array(1 << 20), hn = 0;
function push(k, v) {
  if (hn === hk.length) { const a = new Float64Array(hn * 2); a.set(hk); hk = a; const b = new Int32Array(hn * 2); b.set(hv); hv = b; }
  let i = hn++;
  while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; }
  hk[i] = k; hv[i] = v;
}
function pop() {
  const k = hk[0], v = hv[0]; const lk = hk[--hn], lv = hv[hn]; let i = 0;
  for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; }
  hk[i] = lk; hv[i] = lv; popK = k; return v;
}
let popK = 0;
const warn = [];
GEBIETE.forEach((g, gi) => {
  for (const [lo, la, w] of g.seeds) {
    let x = Math.round(px(lo)), y = Math.round(py(la)), found = -1;
    for (let r = 0; r <= 30 && found < 0; r++) {
      for (let dy = -r; dy <= r && found < 0; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const i = Y * W + X; if (land[i] && !block[i]) { found = i; break; }
      }
    }
    if (found < 0) { warn.push(`${g.id}: Saat [${lo}, ${la}] ohne Land`); continue; }
    if (cost[found] > 0) { cost[found] = 0; own[found] = gi; wgt[found] = w; push(0, found); }
  }
});
const D = Math.SQRT2;
const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, D], [1, -1, D], [-1, 1, D], [-1, -1, D]];
console.time("flut");
while (hn) {
  const i = pop(), k = popK; if (k > cost[i]) continue;
  const x = i % W, y = (i / W) | 0, w = wgt[i], o = own[i];
  for (const [dx, dy, c] of NB) {
    const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const j = Y * W + X; if (!land[j] || block[j]) continue;
    const nk = k + c / w; if (nk < cost[j]) { cost[j] = nk; own[j] = o; wgt[j] = w; push(nk, j); }
  }
}
console.timeEnd("flut");
// ---- zweiter Durchgang: Inseln ohne Saat und Schrankenpixel bekommen den nächsten Herrn (Breitensuche über alles)
{
  const q = new Int32Array(N); let qh = 0, qt = 0; const seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (own[i] >= 0) { q[qt++] = i; seen[i] = 1; }
  const tag = new Int16Array(N).fill(-1); for (let i = 0; i < N; i++) tag[i] = own[i];
  while (qh < qt) {
    const i = q[qh++], x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of NB.slice(0, 4)) {
      const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const j = Y * W + X; if (seen[j]) continue; seen[j] = 1; tag[j] = tag[i]; q[qt++] = j;
    }
  }
  let n = 0; for (let i = 0; i < N; i++) if (land[i] && own[i] < 0) { own[i] = tag[i]; n++; }
  console.log('nachträglich zugeteilt:', n, 'Pixel');
}

// ---- Kennungskarte: 0 = Wasser, sonst Gebietsindex + 1
const ids = new Uint16Array(N);
for (let i = 0; i < N; i++) ids[i] = land[i] ? own[i] + 1 : 0;

// ---- Beschriftungspunkte: Abstand zum Rand (Chamfer 3-4) je Gebiet und je Block-Zusammenhangskomponente
function chamfer(lab) {
  const d = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, l = lab[i];
    if (!l) { d[i] = 0; continue; }
    const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1 || lab[i - 1] !== l || lab[i + 1] !== l || lab[i - W] !== l || lab[i + W] !== l;
    d[i] = edge ? 3 : 1e9;
  }
  for (let y = 1; y < H; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (d[i] <= 3) continue;
    d[i] = Math.min(d[i], d[i - 1] + 3, d[i - W] + 3, d[i - W - 1] + 4, d[i - W + 1] + 4);
  }
  for (let y = H - 2; y >= 0; y--) for (let x = W - 2; x >= 1; x--) {
    const i = y * W + x; if (d[i] <= 3) continue;
    d[i] = Math.min(d[i], d[i + 1] + 3, d[i + W] + 3, d[i + W + 1] + 4, d[i + W - 1] + 4);
  }
  return d;
}
const T = GEBIETE.map((g) => ({ area: 0, bbox: [W, H, -1, -1], lab: [0, 0, -1] }));
{
  const d = chamfer(ids);
  for (let i = 0; i < N; i++) {
    const l = ids[i]; if (!l) continue; const t = T[l - 1], x = i % W, y = (i / W) | 0;
    t.area++; const b = t.bbox; if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y;
    if (d[i] > t.lab[2]) t.lab = [x, y, d[i]];
  }
  for (const t of T) t.lab[2] = Math.round(t.lab[2] / 3);
}
const blockKeys = Object.keys(BLOECKE);
const bl = new Uint16Array(N);
for (let i = 0; i < N; i++) if (ids[i]) bl[i] = blockKeys.indexOf(GEBIETE[ids[i] - 1].block) + 1;
// Zusammenhangskomponenten der Blöcke
const comp = new Int32Array(N).fill(-1), comps = [];
{
  const q = new Int32Array(N);
  for (let s = 0; s < N; s++) {
    if (!bl[s] || comp[s] >= 0) continue;
    const c = comps.length, b = bl[s]; let qh = 0, qt = 0; q[qt++] = s; comp[s] = c; let area = 0;
    while (qh < qt) {
      const i = q[qh++]; area++; const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of NB.slice(0, 4)) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
        const j = Y * W + X; if (bl[j] === b && comp[j] < 0) { comp[j] = c; q[qt++] = j; }
      }
    }
    comps.push({ block: blockKeys[b - 1], area, lab: [0, 0, -1] });
  }
  const d = chamfer(bl);
  for (let i = 0; i < N; i++) { const c = comp[i]; if (c >= 0 && d[i] > comps[c].lab[2]) comps[c].lab = [i % W, (i / W) | 0, d[i]]; }
}
const blockLabels = comps.filter((c) => c.area > 1500).map((c) => ({ block: c.block, x: c.lab[0], y: c.lab[1], r: Math.round(c.lab[2] / 3), area: c.area }));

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

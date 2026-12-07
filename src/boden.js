// Regionale Böden um 1190: welche Klimazone an einer Stelle der Karte liegt (Länge und Breite der Kachel).
//   trocken  Mittelmeerklima (Iberien ohne den grünen Norden, Okzitanien und Provence, Ligurien, Italien südlich des Apennin,
//            Korsika, Sardinien, Sizilien, Balearen, Istrien und Dalmatien, Makedonien): Sommer verdorrt, Winter grün,
//            Hügel mit Garrigue, Wälder aus Kiefer und Steineiche, kein liegender Schnee
//   karg     darin die trockenen Hochebenen und Becken (Meseta, Ebrotal, Südosten Iberiens, Inneres Siziliens)
//   steppe   Tiefebenen im Osten (Alföld, Kleine Ungarische Tiefebene, Walachei): hohes Gras, im Sommer strohgelb
//   moor     Moor und Heide (schottische Highlands und Southern Uplands, Connacht und Donegal, Kambrische Berge, Pennines,
//            North York Moors, Westjütland, Lüneburger Heide, Bretagne, Landes, Veluwe, Drenthe, Südnorwegen)
//   weide    Weideland (Irland, Wales, Nordengland, Galloway, Devon und Cornwall, Normandie, Friesland, Alpenvorland);
//            auch sonst liegen hier und da Weiden zwischen den Wiesen
//   gruen    sonst: Wiesen wie bisher
// Die Zonen sind von Hand gezogene Umrisse. Auf einem groben Raster (16 Kacheln) wird gezählt, welche Zone dort liegt
// (mit verwirbelten Rändern), dann weich gezeichnet: So hat jede Kachel stetige Anteile, mit denen die Farbe des
// Bodens fließend übergeht, und eine Zone, die an den Rändern in Flecken ineinander greift.
import { GEO } from './data.js';
import { makeNoise, fbm } from './rng.js';

const ZONEN = {
  trocken: [
    // Iberien ohne den grünen Norden, Okzitanien, Provence, Ligurien, Italien südlich von Apennin und Po, die Inseln,
    // die Ostküste der Adria und Makedonien (der Südrand der Karte ist offen)
    [[-8.8, 41.4], [-7.6, 41.75], [-6.5, 42.3], [-5.5, 42.5], [-4.0, 42.6], [-2.5, 42.6], [-1.6, 42.7], [-0.5, 42.5],
      [0.8, 42.3], [1.8, 42.25], [2.6, 42.45], [3.1, 42.9], [2.9, 43.2], [2.4, 43.5], [2.6, 43.85], [3.5, 44.0],
      [4.6, 44.5], [5.5, 44.25], [6.5, 44.05], [7.3, 43.95], [7.7, 44.15], [8.5, 44.45], [9.5, 44.3], [10.2, 44.1],
      [11.0, 44.0], [12.3, 43.95], [13.0, 43.65], [13.6, 43.5], [13.5, 45.4], [14.3, 45.3], [15.1, 44.75], [15.7, 44.15],
      [16.5, 43.75], [17.4, 43.35], [18.3, 42.85], [19.2, 42.55], [19.6, 42.0], [20.0, 41.3], [20.6, 40.9], [21.6, 41.0],
      [22.4, 41.4], [23.6, 41.4], [24.6, 41.3], [24.6, 35.5], [-11.5, 35.5], [-11.5, 41.4]],
  ],
  karg: [
    // Nördliche und südliche Meseta
    [[-6.3, 41.9], [-4.5, 42.1], [-2.6, 41.9], [-1.6, 41.4], [-1.0, 40.4], [-1.8, 39.2], [-2.5, 38.6], [-4.0, 38.4], [-5.6, 38.9], [-6.6, 39.6], [-6.9, 40.8]],
    // Ebrotal
    [[-1.9, 42.3], [0.2, 41.9], [0.6, 41.3], [-0.4, 41.0], [-1.6, 41.5]],
    // Südosten (Murcia, Almería)
    [[-2.9, 38.1], [-1.0, 38.4], [-0.6, 37.6], [-2.0, 36.7], [-3.2, 37.2]],
    // Inneres Siziliens
    [[13.0, 37.8], [14.8, 37.9], [14.9, 37.3], [13.4, 37.3]],
  ],
  steppe: [
    // Große Ungarische Tiefebene (Alföld) mit der Batschka und dem Banat
    [[19.0, 48.0], [20.5, 47.9], [21.9, 47.9], [22.4, 47.5], [21.6, 46.3], [20.4, 45.3], [19.4, 45.4], [18.9, 46.2], [18.9, 47.3]],
    // Kleine Ungarische Tiefebene
    [[17.0, 47.9], [18.0, 47.8], [17.9, 47.4], [17.0, 47.5]],
    // Walachei und die Donauebene
    [[22.6, 44.6], [24.6, 44.6], [24.6, 43.6], [22.9, 43.8]],
  ],
  moor: [
    // Schottische Highlands mit Caithness
    [[-6.5, 56.0], [-5.9, 56.1], [-4.7, 56.2], [-3.9, 56.4], [-3.3, 56.7], [-2.95, 57.0], [-3.15, 57.35], [-3.9, 57.48], [-4.4, 57.75], [-3.9, 58.0], [-3.3, 58.3], [-3.1, 58.7], [-6.5, 58.8]],
    // Southern Uplands
    [[-4.6, 55.2], [-2.7, 55.3], [-2.6, 55.75], [-3.6, 55.8], [-4.5, 55.6]],
    // Connacht, Kerry und Donegal
    [[-11.0, 51.3], [-9.4, 51.5], [-9.0, 52.3], [-8.7, 53.0], [-8.9, 53.6], [-8.6, 54.1], [-8.0, 54.6], [-7.3, 55.0], [-7.0, 55.6], [-11.0, 55.6]],
    // Kambrische Berge
    [[-4.2, 52.0], [-3.4, 51.9], [-3.3, 52.6], [-3.6, 53.0], [-4.0, 53.05], [-4.1, 52.6]],
    // Pennines und North York Moors
    [[-2.4, 53.35], [-2.0, 53.35], [-2.05, 54.6], [-2.3, 55.0], [-2.65, 54.6]],
    [[-1.3, 54.3], [-0.6, 54.25], [-0.6, 54.45], [-1.3, 54.45]],
    // Westjütland
    [[8.0, 55.4], [9.1, 55.4], [9.2, 56.3], [9.0, 57.0], [8.4, 57.2], [8.0, 56.5]],
    // Lüneburger Heide, Veluwe, Drenthe
    [[9.6, 52.75], [10.7, 52.75], [10.8, 53.3], [9.7, 53.35]],
    [[5.6, 52.0], [6.1, 52.0], [6.1, 52.4], [5.6, 52.4]],
    [[6.3, 52.7], [7.0, 52.7], [7.0, 53.0], [6.3, 53.0]],
    // Inneres der Bretagne (Monts d'Arrée, Landes von Lanvaux)
    [[-4.4, 48.1], [-3.0, 48.0], [-2.4, 48.2], [-3.2, 48.5], [-4.2, 48.45]],
    // Landes de Gascogne
    [[-1.3, 43.9], [-0.2, 44.0], [-0.3, 44.9], [-1.2, 45.0]],
    // Südnorwegen
    [[5.0, 58.0], [8.0, 58.0], [10.5, 59.2], [10.5, 60.0], [5.0, 60.0]],
  ],
  weide: [
    [[-10.8, 51.2], [-5.3, 51.2], [-5.3, 55.6], [-10.8, 55.6]],                      // Irland
    [[-5.4, 51.5], [-2.9, 51.5], [-2.9, 53.5], [-5.4, 53.5]],                        // Wales
    [[-3.6, 53.9], [-1.6, 53.9], [-1.6, 55.8], [-3.6, 55.4]],                        // Nordengland
    [[-5.3, 54.6], [-3.6, 54.8], [-3.6, 55.9], [-5.3, 55.9]],                        // Galloway und Ayrshire
    [[-5.8, 49.9], [-3.0, 50.6], [-3.0, 51.2], [-5.8, 50.5]],                        // Devon und Cornwall
    [[-1.9, 48.5], [0.5, 48.6], [0.6, 49.6], [-1.9, 49.7]],                          // Normandie
    [[3.1, 51.4], [3.9, 52.3], [4.7, 53.3], [6.5, 53.4], [7.8, 53.9], [8.3, 55.4], [8.9, 54.9], [8.7, 53.9], [7.2, 53.6], [5.0, 52.9], [4.4, 51.6], [3.3, 51.1]], // Friesland
    [[6.0, 46.2], [9.5, 47.3], [12.5, 47.6], [13.5, 47.9], [13.8, 47.3], [11.0, 46.6], [8.0, 45.9], [6.5, 45.8]], // Alpen
  ],
};
const ZONE_KEYS = ['trocken', 'karg', 'steppe', 'moor', 'weide'];
const CELL = 16;

function inPoly(x, y, P) {
  let inside = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const xi = P[i][0], yi = P[i][1], xj = P[j][0], yj = P[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const BOX = {};
for (const k of ZONE_KEYS) BOX[k] = ZONEN[k].map((P) => [Math.min(...P.map((p) => p[0])), Math.max(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[1]))]);

let grid = null, gridW = null, gn = 0, noiseA = null, noiseB = null;
function build(W) {
  gridW = W;
  gn = Math.ceil(W.N / CELL) + 1;
  const warp = makeNoise(4242), raw = ZONE_KEYS.map(() => new Float32Array(gn * gn));
  for (let cj = 0; cj < gn; cj++) for (let ci = 0; ci < gn; ci++) {
    const x = ci * CELL, y = cj * CELL;
    // Ränder verwirbeln (bis gut 0,2 Grad), damit die Zonen keine geraden Kanten haben
    const lon = GEO.lonW + x * GEO.dLon + (warp(ci / 9, cj / 9) - 0.5) * 0.45, lat = GEO.latN - y * GEO.dLat + (warp(ci / 9 + 50, cj / 9) - 0.5) * 0.3;
    ZONE_KEYS.forEach((k, zi) => {
      const P = ZONEN[k], B = BOX[k];
      for (let p = 0; p < P.length; p++) {
        const b = B[p];
        if (lon < b[0] || lon > b[1] || lat < b[2] || lat > b[3]) continue;
        if (inPoly(lon, lat, P[p])) { raw[zi][cj * gn + ci] = 1; break; }
      }
    });
  }
  // Weich zeichnen: Kastenfilter über 5 × 5 Zellen, zweimal (fast wie Gauß), Übergang über rund 100 Kacheln
  grid = raw.map((a) => blur(blur(a)));
  noiseA = makeNoise(9311); noiseB = makeNoise(9377);
}
function blur(a) {
  const r = 2, out = new Float32Array(a.length), tmp = new Float32Array(a.length);
  for (let j = 0; j < gn; j++) for (let i = 0; i < gn; i++) {
    let s = 0, n = 0;
    for (let d = -r; d <= r; d++) { const ii = i + d; if (ii >= 0 && ii < gn) { s += a[j * gn + ii]; n++; } }
    tmp[j * gn + i] = s / n;
  }
  for (let j = 0; j < gn; j++) for (let i = 0; i < gn; i++) {
    let s = 0, n = 0;
    for (let d = -r; d <= r; d++) { const jj = j + d; if (jj >= 0 && jj < gn) { s += tmp[jj * gn + i]; n++; } }
    out[j * gn + i] = s / n;
  }
  return out;
}

// Anteile der Zonen an einer Stelle (stetig, 0 … 1); gibt immer dasselbe Objekt zurück
const SHARE = { trocken: 0, karg: 0, steppe: 0, moor: 0, weide: 0 };
export function bodenAnteile(W, x, y) {
  if (gridW !== W) build(W);
  const fx = Math.max(0, Math.min(gn - 1.001, x / CELL)), fy = Math.max(0, Math.min(gn - 1.001, y / CELL));
  const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * gn + i;
  for (let z = 0; z < ZONE_KEYS.length; z++) {
    const a = grid[z];
    SHARE[ZONE_KEYS[z]] = a[k] * (1 - u) * (1 - v) + a[k + 1] * u * (1 - v) + a[k + gn] * (1 - u) * v + a[k + gn + 1] * u * v;
  }
  return SHARE;
}

// Zone einer Kachel. Am Rand einer Zone greifen beide in Flecken ineinander (Rauschen in Weltkoordinaten).
// Im Moor liegt Heide in Flecken zwischen dem Moorgras, in der Trockenzone karge Erde, im Grünland hier und da Weide.
export function bodenZone(W, i, j) {
  const s = bodenAnteile(W, i + 0.5, j + 0.5);
  if (s.trocken < 0.02 && s.moor < 0.02 && s.steppe < 0.02 && s.weide < 0.02 && s.karg < 0.02) {
    return fbm(noiseB, i / 7, j / 7, 2) > 0.66 ? 'weide' : 'gruen';
  }
  const n1 = fbm(noiseA, i / 11, j / 11, 2), n2 = fbm(noiseB, i / 7, j / 7, 2);
  if (s.moor + (n1 - 0.5) * 0.6 > 0.5) return n2 > 0.56 ? 'heide' : 'moor';
  if (s.trocken + (n1 - 0.5) * 0.6 > 0.5) return n2 > 0.75 - 0.3 * s.karg ? 'karg' : 'trocken';
  if (s.steppe + (n1 - 0.5) * 0.6 > 0.5) return 'steppe';
  return n2 > 0.66 - 0.16 * s.weide ? 'weide' : 'gruen';
}

// Warmer Süden: Anteil der Mittelmeerzone (dort bleibt kein Schnee liegen)
export function warmAnteil(W, x, y) { return bodenAnteile(W, x, y).trocken; }
export function warmAt(W, x, y) { return bodenAnteile(W, x, y).trocken > 0.5; }
// Schneegrenze im warmen Süden (W.elev, Hundertstel): sie steigt nach Süden an. Auf der Kastilischen Hochfläche und im
// mittleren Apennin (ab 41° N) liegt ab 62 Schnee, in Andalusien, Kalabrien und auf Sizilien (37° N) erst ab 96:
// Granada und Cosenza bleiben grün, die Gipfel der Sierra Nevada, der Sila und der Ätna werden weiß
export function schneeGrenze(y) {
  const lat = GEO.latN - y * GEO.dLat;
  return 62 + Math.max(0, Math.min(1, (41 - lat) / 4)) * 34;
}
function erhebung(W, x, y) {
  const i = Math.floor(x), j = Math.floor(y), N = W.N;
  return W.elev && i >= 0 && j >= 0 && i < N && j < N ? W.elev[j * N + i] : 0;
}
// Bleibt hier kein Schnee liegen? Im warmen Süden nicht, außer hoch im Gebirge
export function schneefreiAt(W, x, y) { return warmAt(W, x, y) && erhebung(W, x, y) <= schneeGrenze(y); }
// Wie winterlich es an einer Stelle wird: 0 an der Mittelmeerküste, 1 im Norden und hoch im Gebirge
export function winterKaelte(W, x, y) {
  const berg = Math.max(0, Math.min(1, (erhebung(W, x, y) - (schneeGrenze(y) - 4)) / 8));
  return Math.max(1 - bodenAnteile(W, x, y).trocken, berg);
}

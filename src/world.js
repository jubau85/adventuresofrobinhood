// Weltgenerator: Küsten, Flüsse, Bergland, Siedlungen, Straßen, Häfen, Felder, Bäume, Gebäude.
// Alles ist deterministisch aus dem Seed, daher muss nur der Seed gespeichert werden.

import { MAP, MAP_K, MAP_AREA, CHUNK, HMAX, T, TERRAIN_COST, SETTLEMENTS, geoToTile, GEO_SCALE, POIS, CASTLE_KEEP, MAP_S, GEO } from './data.js';
import { COAST_GB, COAST_IRELAND, COAST_CONTINENT, COAST_SCANDINAVIA, ISLANDS, RIVERS, UPLANDS, FORESTS, SHIP_RIVERS, ALP_KAMM, ALP_PAESSE, scotland } from './geo.js';
import { mulberry32, makeNoise, fbm, rpick, hash2 } from './rng.js';
import { warmAt } from './boden.js';

// ---------------------------------------------------------------- A*
export class MinHeap {
  constructor() { this.keys = []; this.vals = []; }
  get size() { return this.keys.length; }
  push(k, v) {
    const K = this.keys, V = this.vals;
    let i = K.length;
    K.push(k); V.push(v);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (K[p] <= k) break;
      K[i] = K[p]; V[i] = V[p]; i = p;
    }
    K[i] = k; V[i] = v;
  }
  pop() {
    const K = this.keys, V = this.vals;
    const top = V[0];
    const lk = K.pop(), lv = V.pop();
    const n = K.length;
    if (n > 0) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i, mk = lk;
        if (l < n && K[l] < mk) { m = l; mk = K[l]; }
        if (r < n && K[r] < mk) { m = r; }
        if (m === i) break;
        K[i] = K[m]; V[i] = V[m]; i = m;
      }
      K[i] = lk; V[i] = lv;
    }
    return top;
  }
}

const DIRS8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
// Die Suche läuft in einem Ausschnitt von höchstens ASTAR_WIN × ASTAR_WIN Feldern um Start und Ziel: Die Puffer wachsen
// nicht mit der Karte. Weitere Wege führen über das Straßennetz (longPath).
export const ASTAR_WIN = 2048;
let bufN = 0, bufG = null, bufPar = null, bufSeen = null, bufClosed = null, bufStamp = 0;

function ensureBuffers(n) {
  if (bufN === n) return;
  bufN = n;
  bufG = new Float32Array(n * n);
  bufPar = new Int32Array(n * n);
  bufSeen = new Uint32Array(n * n);
  bufClosed = new Uint32Array(n * n);
  bufStamp = 0;
}
// Liegen Start und Ziel zusammen in einem Suchausschnitt?
export function inAstarWindow(N, sx, sy, tx, ty) { const w = Math.min(N, ASTAR_WIN); return Math.abs(tx - sx) < w - 64 && Math.abs(ty - sy) < w - 64; }

// Liefert eine Liste von Kachelindizes (Start bis Ziel) oder null.
export function astar(N, sx, sy, tx, ty, costAt, opts = {}) {
  const Wn = Math.min(N, ASTAR_WIN);
  if (!inAstarWindow(N, sx, sy, tx, ty)) return null;
  ensureBuffers(Wn);
  // Ausschnitt um die Mitte zwischen Start und Ziel
  const x0 = Math.max(0, Math.min(N - Wn, Math.round((sx + tx) / 2 - Wn / 2)));
  const y0 = Math.max(0, Math.min(N - Wn, Math.round((sy + ty) / 2 - Wn / 2)));
  const x1 = x0 + Wn, y1 = y0 + Wn;
  const L = (x, y) => (y - y0) * Wn + (x - x0);
  const diag = opts.diag !== false;
  const maxIter = opts.maxIter || 60000;
  const hMul = opts.hMul ?? 1;
  const st = ++bufStamp;
  const start = sy * N + sx, goal = ty * N + tx;
  const heap = new MinHeap();
  const hfun = (x, y) => {
    const dx = Math.abs(x - tx), dy = Math.abs(y - ty);
    return (diag ? Math.max(dx, dy) + 0.4142 * Math.min(dx, dy) : dx + dy) * hMul;
  };
  const ls = L(sx, sy);
  bufG[ls] = 0; bufSeen[ls] = st; bufPar[ls] = -1;
  heap.push(hfun(sx, sy), start);
  const nd = diag ? 8 : 4;
  let iter = 0;
  while (heap.size && iter++ < maxIter) {
    const cur = heap.pop();
    const cx = cur % N, cy = (cur / N) | 0, lc = L(cx, cy);
    if (cur === goal) {
      const out = [];
      for (let c = lc; c !== -1; c = bufPar[c]) out.push((y0 + ((c / Wn) | 0)) * N + x0 + (c % Wn));
      return out.reverse();
    }
    if (bufClosed[lc] === st) continue;
    bufClosed[lc] = st;
    for (let d = 0; d < nd; d++) {
      const dx = DIRS8[d][0], dy = DIRS8[d][1];
      const nx = cx + dx, ny = cy + dy;
      if (nx < x0 || ny < y0 || nx >= x1 || ny >= y1) continue;
      const ni = ny * N + nx, ln = L(nx, ny);
      if (bufClosed[ln] === st) continue;
      const c = costAt(ni);
      if (c >= 1e8) continue;
      if (dx && dy && (costAt(cy * N + nx) >= 1e8 || costAt(ny * N + cx) >= 1e8)) continue;
      const ng = bufG[lc] + c * DIRS8[d][2];
      if (bufSeen[ln] !== st || ng < bufG[ln]) {
        bufSeen[ln] = st; bufG[ln] = ng; bufPar[ln] = lc;
        heap.push(ng + hfun(nx, ny), ni);
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------- Abfragen
export function tileAt(W, x, y) {
  const i = Math.floor(x), j = Math.floor(y);
  // NaN-fest: Ein Punkt ohne gültige Lage gilt als Wasser (sonst liefe eine Figur mit kaputter Lage überall durch)
  if (!(i >= 0 && j >= 0 && i < W.N && j < W.N)) return T.WATER;
  return W.tiles[j * W.N + i];
}

// Geländehöhe (Pixel) an einem beliebigen Weltpunkt, bilinear aus den Eckpunkten
export function groundZ(W, x, y) {
  const N = W.N, M = W.M;
  if (!(x >= 0 && y >= 0 && x < N && y < N)) return 0;
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const a = W.vh[j * M + i], b = W.vh[j * M + i + 1], c = W.vh[(j + 1) * M + i], d = W.vh[(j + 1) * M + i + 1];
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

// Eis: Im Winter frieren Flüsse und Seen zu (weather.js setzt W.frozen), das Meer nicht. Dann trägt das Eis.
// Im warmen Süden (boden.js) frieren die Flüsse nicht zu.
export function iceTile(W, i) { return !!W.frozen && W.tiles[i] === T.WATER && !W.sea[i] && !warmAt(W, (i % W.N) + 0.5, Math.floor(i / W.N) + 0.5); }
// Liegt der Fluss an dieser Stelle im Eis (Kähne fahren nicht)?
export function flussVereist(W, x, y) { return !!(W && W.frozen) && !warmAt(W, x, y); }
export function iceAt(W, x, y) { const i = Math.floor(x), j = Math.floor(y); return i >= 0 && j >= 0 && i < W.N && j < W.N && iceTile(W, j * W.N + i); }
const openWater = (W, i) => W.tiles[i] === T.WATER && !iceTile(W, i);

// Kann eine Figur hier stehen? Wasser (außer Eis), Mauern und gesperrte Felder nicht, Gebäude genau geprüft.
// animal: Weidetiere dürfen in ihren Pferch.
export function isWalkable(W, x, y, animal = false) {
  if (!(x >= 0.3 && y >= 0.3 && x <= W.N - 0.3 && y <= W.N - 0.3)) return false;
  const i = Math.floor(y) * W.N + Math.floor(x);
  if (openWater(W, i)) return false;
  if (W.block[i] && !(animal && W.penTile && W.penTile[i])) return false;
  return !inObstacle(W, x, y, animal);
}

// ---------------------------------------------------------------- Mauern
// Burgmauern und Palisaden sperren ihre Felder. Straßenfelder bleiben offen: Dort ist das Tor.
export function wallRing(W, s, R) {
  if (castlePlanOf(s, R)) return castleShape(s, R).ring;
  const out = [];
  for (let k = -R; k <= R; k++) out.push([s.tx + k, s.ty - R], [s.tx + k, s.ty + R], [s.tx - R, s.ty + k], [s.tx + R, s.ty + k]);
  return out;
}

// Tore eines Burgrings: die Straßenfelder, an denen die Straße den Ring kreuzt (innen oder außen liegt auch
// Straße). Läuft die Straße ein Stück am Ring entlang, wird dort gemauert; ohne Kreuzung bleibt das mittlere
// Straßenfeld das Tor. Höchstens zwei Tore je Ring (Haupttor und Nebentor, wie bei den Burgen der Zeit): die Straßen,
// die am weitesten hinausführen; nebeneinander liegende Kreuzungen (breite Straße) geben ein Tor.
const RING_GATES = 2;
export function ringCrossings(W, s, R) {
  const N = W.N, road = (x, y) => { const t = W.tiles[y * N + x]; return t === T.ROAD || t === T.BRIDGE; };
  const seen = new Set(), all = [], out = [];
  // Außenrichtung eines geraden Mauerstücks (an den Ecken keine: dort gibt es kein Tor) und Felder im Hof
  const sh = castlePlanOf(s, R) ? castleShape(s, R) : null;
  const outward = (x, y) => {
    if (sh) return sh.normal(x, y);
    const dx = x - s.tx, dy = y - s.ty;
    if (Math.abs(dx) === R && Math.abs(dy) === R) return null;
    return Math.abs(dy) === R ? [0, Math.sign(dy)] : [Math.sign(dx), 0];
  };
  const inYard = (x, y) => (sh ? sh.yard(x, y) : Math.max(Math.abs(x - s.tx), Math.abs(y - s.ty)) < R);
  for (const [x, y] of wallRing(W, s, R)) {
    const i = y * N + x;
    if (seen.has(i) || !road(x, y)) continue;
    seen.add(i);
    const o = outward(x, y);
    if (!o) continue;
    all.push([x, y]);
    const [ox, oy] = o;
    if (road(x + ox, y + oy) || road(x - ox, y - oy)) out.push([x, y]);
  }
  if (!out.length && all.length) out.push(all[Math.floor(all.length / 2)]);
  if (out.length <= 1) return out;
  // Wie weit führt die Straße von der Kreuzung nach außen? (Feld für Feld, auch um Biegungen, höchstens 16)
  const reach = ([x, y]) => {
    const [ox, oy] = outward(x, y);
    let cx = x, cy = y, n = 0;
    const seen2 = new Set([y * N + x]);
    for (let k = 0; k < 16; k++) {
      let next = null;
      for (const [ax, ay] of [[ox, oy], [oy, ox], [-oy, -ox], [ox + oy, oy + ox], [ox - oy, oy - ox]]) {
        const nx = cx + ax, ny = cy + ay, ki = ny * N + nx;
        if (seen2.has(ki) || inYard(nx, ny) || !road(nx, ny)) continue;
        next = [nx, ny]; seen2.add(ki); break;
      }
      if (!next) break;
      [cx, cy] = next; n++;
    }
    return n;
  };
  const ranked = out.map((g) => [g, reach(g)]).sort((a, b) => b[1] - a[1]);
  const keep = [];
  for (const [g] of ranked) {
    if (keep.length >= RING_GATES) break;
    if (keep.some((k) => Math.abs(k[0] - g[0]) + Math.abs(k[1] - g[1]) < 4)) continue;
    keep.push(g);
  }
  return keep;
}
// ---------------------------------------------------------------- Grundriss der Burgen
// Die Burgen der Welt sind keine Quadrate mehr. Wie bei den Burgen der Zeit folgt der Bering dem Gelände: ein Rechteck
// (Ludlow, Richmond), ein Vieleck mit abgeschrägten Ecken (Framlingham, Pembroke), eine Spornburg, die sich zu einer
// Seite hin verjüngt (Château Gaillard, Beeston), oder unregelmäßig mit einer oder zwei abgeschrägten Ecken. Der
// Grundriss in Feldern um die Mitte: halbe Ausdehnung ax, ay (4 oder 5; die Felder bis ±5 hält die Erzeugung ohnehin
// frei) und je Viertel eine Abschrägung [in x, in y] von mindestens zwei Feldern (Viertel 0: −x −y, 1: +x −y, 2: −x +y,
// 3: +x +y). Die Mauer ist der Rand der Fläche (Felder mit einem Nachbarn draußen, auch schräg), so bleibt sie
// geschlossen. Der Bergfried steht nicht mehr in der Mitte, sondern hinten im Hof, weit weg vom Tor (wie in Rochester,
// Dover und Hedingham); davor Halle, Kapelle, Stall oder Schmiede und der Brunnen (render.js castlePieces).
// Deine Burg und die Burgen mit Bauplätzen (Grafschaftssitze der Mitspieler) behalten ihr Quadrat: Dort liegen die Bauplätze.
const CPLAN_R = 4;
export function castlePlanOf(s, R = CPLAN_R) {
  return s && s.cplan && R === CPLAN_R && s.type === 'burg' && !s.ringR && !s.plotSeat ? s.cplan : null;
}
function cpIn(P, dx, dy) {
  const ux = Math.abs(dx), uy = Math.abs(dy);
  if (ux > P.ax || uy > P.ay) return false;
  const c = P.cut[(dx > 0 ? 1 : 0) + (dy > 0 ? 2 : 0)];
  return !(c && ux > P.ax - c[0] && uy > P.ay - c[1]);
}
function cpEdge(P, dx, dy) {
  if (!cpIn(P, dx, dy)) return false;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (!cpIn(P, dx + i, dy + j)) return true;
  return false;
}
const cpYard = (P, dx, dy) => cpIn(P, dx, dy) && !cpEdge(P, dx, dy);
// Form zum Grundriss (zwischengespeichert): ring (Felder der Mauer), yard(x, y) im Hof, normal(x, y) Außenrichtung eines
// geraden Stücks (null an Ecken), corner(x, y) 1 an einer Außenecke, −1 an einer einspringenden Ecke, sonst 0
const SHAPES = new WeakMap();
export function castleShape(s, R = CPLAN_R) {
  const P = castlePlanOf(s, R);
  if (!P) return null;
  let sh = SHAPES.get(P);
  if (sh && sh.tx === s.tx && sh.ty === s.ty) return sh;
  const tx = s.tx, ty = s.ty, ring = [];
  for (let dy = -P.ay; dy <= P.ay; dy++) for (let dx = -P.ax; dx <= P.ax; dx++) if (cpEdge(P, dx, dy)) ring.push([tx + dx, ty + dy]);
  const rel = (f) => (x, y) => f(Math.floor(x) - tx, Math.floor(y) - ty);
  const normal = (dx, dy) => {
    if (!cpEdge(P, dx, dy)) return null;
    const rx = cpEdge(P, dx - 1, dy) && cpEdge(P, dx + 1, dy), ry = cpEdge(P, dx, dy - 1) && cpEdge(P, dx, dy + 1);
    if (rx && !ry) return [0, cpIn(P, dx, dy + 1) ? -1 : 1];
    if (ry && !rx) return [cpIn(P, dx + 1, dy) ? -1 : 1, 0];
    return null;
  };
  const corner = (dx, dy) => {
    if (!cpEdge(P, dx, dy) || normal(dx, dy)) return 0;
    const sx = cpEdge(P, dx + 1, dy) ? 1 : cpEdge(P, dx - 1, dy) ? -1 : 0, sy = cpEdge(P, dx, dy + 1) ? 1 : cpEdge(P, dx, dy - 1) ? -1 : 0;
    if (!sx || !sy) return 0;
    return cpYard(P, dx + sx, dy + sy) ? 1 : -1;
  };
  sh = { tx, ty, P, ring, yard: rel((dx, dy) => cpYard(P, dx, dy)), inPlan: rel((dx, dy) => cpIn(P, dx, dy)), normal: rel(normal), corner: rel(corner) };
  SHAPES.set(P, sh);
  return sh;
}
// Im Hof einer Burg? (Grundriss oder Quadrat mit Rand m; für Belagerung und Mehrspieler)
export function castleYard(s, R, x, y, m = 0.6) {
  const sh = castleShape(s, R);
  if (sh) return sh.yard(x, y);
  return Math.abs(x - s.x) < R - m && Math.abs(y - s.y) < R - m;
}
// Größte halbe Ausdehnung des Rings (für Lager, Fluchtpunkte, Belagerungswerke)
export function castleExtent(s, R = CPLAN_R) { const P = castlePlanOf(s, R); return P ? Math.max(P.ax, P.ay) : R; }

// Gebäude im Hof einer Burg ohne Bauplätze: Grundflächen der Hof-Bilder aus tools/eigen_baukasten.py (castle.js
// EIGEN_PLATZ, *_hof_<stufe>, die größte der drei Stufen) relativ zur Mitte des 2 × 2-Platzes
const CP_HOF = {
  rittersaal: [[-0.05, -0.25, 1.94, 1.4]], kapelle: [[-0.15, -0.2, 1.4, 1.03]], stall: [[-0.1, -0.35, 1.46, 1.09]],
  schmiede: [[-0.15, -0.35, 1.46, 1.15]], unterkunft: [[-0.05, -0.38, 1.82, 1.15]],
};
export function castleYardRects(s) {
  const P = castlePlanOf(s);
  if (!P) return [];
  const out = [];
  for (const b of P.inner) for (const [x, y, wx, wy] of CP_HOF[b.n] || []) out.push([s.tx + b.x0 + 1 + x, s.ty + b.y0 + 1 + y, wx, wy]);
  if (P.well) out.push([s.tx + P.well[0] + 0.5, s.ty + P.well[1] + 0.5, 0.6, 0.6]);
  return out;
}
// Grundriss wählen (nach den Straßen, vor den Häusern): einige Formen aus dem Zufall der Burg, die mit dem wenigsten
// Wasser und den wenigsten Straßenfeldern längs der Mauer gewinnt. Danach Bergfried und Hofgebäude.
function planCastle(W, s) {
  if (s.type !== 'burg' || s.plotSeat) return;
  const N = W.N, rng = mulberry32((W.seed ^ strHash('bering:' + s.id)) >>> 0);
  const tile = (dx, dy) => { const x = s.tx + dx, y = s.ty + dy; return x < 1 || y < 1 || x >= N - 1 || y >= N - 1 ? T.WATER : W.tiles[y * N + x]; };
  const isRoad = (dx, dy) => { const t = tile(dx, dy); return t === T.ROAD || t === T.BRIDGE; };
  const cutPick = () => (rng() < 0.5 ? [2, 2] : rng() < 0.5 ? [3, 2] : [2, 3]);
  const form = () => {
    const P = { ax: 5, ay: 5, cut: [null, null, null, null] }, f = rng();
    if (f < 0.26) {
      P.form = 'rechteck';
      if (rng() < 0.5) P.ay = 4; else P.ax = 4;
      if (rng() < 0.5) P.cut[Math.floor(rng() * 4)] = [2, 2];
    } else if (f < 0.5) {
      P.form = 'vieleck';
      for (let q = 0; q < 4; q++) P.cut[q] = cutPick();
    } else if (f < 0.76) {
      // Spornburg: die beiden Ecken einer Seite tief abgeschrägt, die Seite gegenüber manchmal ein wenig
      P.form = 'sporn';
      const side = Math.floor(rng() * 4), qs = [[0, 1], [1, 3], [2, 3], [0, 2]][side], op = [[2, 3], [0, 2], [0, 1], [1, 3]][side];
      for (const q of qs) P.cut[q] = [3, 3];
      if (rng() < 0.4) for (const q of op) P.cut[q] = [2, 2];
    } else {
      P.form = 'unregelmaessig';
      if (rng() < 0.4) P.ay = 4; else if (rng() < 0.5) P.ax = 4;
      const n = rng() < 0.5 ? 2 : 1;
      for (let k = 0; k < n; k++) P.cut[Math.floor(rng() * 4)] = cutPick();
    }
    return P;
  };
  let best = null;
  for (let k = 0; k < 6; k++) {
    const P = form();
    let water = 0, along = 0;
    s.cplan = P;
    const sh = castleShape(s), gates = ringCrossings(W, s, CPLAN_R), gk = new Set(gates.map(([x, y]) => `${x},${y}`));
    for (const [x, y] of sh.ring) {
      const t = tile(x - s.tx, y - s.ty);
      if (t === T.WATER) water++;
      else if ((t === T.ROAD || t === T.BRIDGE) && !gk.has(`${x},${y}`)) along++;
    }
    for (let dy = -P.ay; dy <= P.ay; dy++) for (let dx = -P.ax; dx <= P.ax; dx++) if (cpYard(P, dx, dy) && tile(dx, dy) === T.WATER) water++;
    if (!placeCastleYard(P, gates.length ? gates.map(([x, y]) => [x - s.tx, y - s.ty]) : [[0, P.ay]], tile, isRoad, rng)) continue;
    const score = water * 3 + along * 2;
    if (!best || score < best.score) best = { P, score };
  }
  if (best) s.cplan = best.P; else delete s.cplan;
}
// Bergfried (4 × 4 Felder vorgemerkt: die Motte der Holzburg braucht so viel, der Donjon 3 × 3) und Hofgebäude
// (Plätze 2 × 2) im Hof, ein Feld Abstand zueinander, die Felder hinter den Toren frei; danach muss der ganze Hof von den
// Toren aus erreichbar bleiben, sonst fällt das zuletzt gesetzte Gebäude weg.
function placeCastleYard(P, gates, tile, isRoad, rng) {
  const yard = (dx, dy) => cpYard(P, dx, dy) && tile(dx, dy) !== T.WATER;
  const K = (x, y) => `${x},${y}`;
  // Felder hinter den Toren (zwei tief)
  const gateIn = new Set();
  const inward = gates.map(([gx, gy]) => {
    const ox = cpEdge(P, gx - 1, gy) && cpEdge(P, gx + 1, gy) ? 0 : cpIn(P, gx + 1, gy) ? 1 : -1;
    const oy = ox ? 0 : cpIn(P, gx, gy + 1) ? 1 : -1;
    for (let d = 1; d <= 2; d++) for (let w = -1; w <= 1; w++) gateIn.add(K(gx + ox * d + (ox ? 0 : w), gy + oy * d + (oy ? 0 : w)));
    return [gx + ox, gy + oy];
  });
  const gm = inward.reduce((a, g) => [a[0] + g[0] / inward.length, a[1] + g[1] / inward.length], [0, 0]);
  // Bergfried: das untere Feld (kx, ky), belegt kx−3 … kx, ky−3 … ky; möglichst weit vom Tor und hinten (−x −y: im Bild
  // dahinter, so bleibt der Hof sichtbar), ohne Straße darunter
  const kc = [];
  for (let ky = -P.ay; ky <= P.ay; ky++) for (let kx = -P.ax; kx <= P.ax; kx++) {
    let ok = true, roads = 0;
    for (let j = 0; j < 4 && ok; j++) for (let i = 0; i < 4; i++) {
      const x = kx - i, y = ky - j;
      if (!yard(x, y) || gateIn.has(K(x, y))) { ok = false; break; }
      if (isRoad(x, y)) roads++;
    }
    if (ok) kc.push({ kx, ky, sc: Math.hypot(kx - 1.5 - gm[0], ky - 1.5 - gm[1]) - (kx + ky) * 0.3 - roads * 1.5 + rng() * 0.4 });
  }
  kc.sort((a, b) => b.sc - a.sc);
  const used = new Set();
  // Ist der Hof (ohne Belegtes) von den Toren aus ganz erreichbar?
  const connected = () => {
    const seen = new Set(), q = inward.filter(([x, y]) => yard(x, y) && !used.has(K(x, y))).map(([x, y]) => [x, y]);
    for (const [x, y] of q) seen.add(K(x, y));
    while (q.length) {
      const [x, y] = q.pop();
      for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + ex, ny = y + ey, k = K(nx, ny);
        if (seen.has(k) || !yard(nx, ny) || used.has(k)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    for (let dy = -P.ay; dy <= P.ay; dy++) for (let dx = -P.ax; dx <= P.ax; dx++) if (yard(dx, dy) && !used.has(K(dx, dy)) && !seen.has(K(dx, dy))) return false;
    return seen.size > 0;
  };
  // Der beste Platz für den Bergfried, der den Hof nicht zerteilt
  const kb = kc.find((c) => {
    used.clear();
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) used.add(K(c.kx - i, c.ky - j));
    return connected();
  });
  if (!kb) return false;
  P.kx = kb.kx; P.ky = kb.ky;
  // Hofgebäude: Halle beim Bergfried, Kapelle, dazu Stall, Schmiede oder Mannschaftshaus nahe am Tor
  const third = ['stall', 'schmiede', 'unterkunft'][Math.floor(rng() * 3)];
  P.inner = [];
  for (const [n, near] of [['rittersaal', 'keep'], ['kapelle', 'far'], [third, 'gate']]) {
    let pb = null;
    for (let y0 = -P.ay; y0 < P.ay; y0++) for (let x0 = -P.ax; x0 < P.ax; x0++) {
      let ok = true;
      for (let j = -1; j < 3 && ok; j++) for (let i = -1; i < 3; i++) {
        const x = x0 + i, y = y0 + j, inside = i >= 0 && i < 2 && j >= 0 && j < 2;
        if (used.has(K(x, y)) || (inside && (!yard(x, y) || isRoad(x, y) || gateIn.has(K(x, y))))) { ok = false; break; }
      }
      if (!ok) continue;
      const cx = x0 + 0.5, cy = y0 + 0.5, dk = Math.hypot(cx - (kb.kx - 1.5), cy - (kb.ky - 1.5)), dg = Math.hypot(cx - gm[0], cy - gm[1]);
      const sc = (near === 'keep' ? -dk : near === 'gate' ? -dg : dg - dk * 0.3) + rng() * 0.3;
      if (!pb || sc > pb.sc) pb = { x0, y0, sc };
    }
    if (!pb) continue;
    const mark = [];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const k = K(pb.x0 + i, pb.y0 + j); if (!used.has(k)) { used.add(k); mark.push(k); } }
    if (!connected()) { for (const k of mark) used.delete(k); continue; }
    P.inner.push({ n, x0: pb.x0, y0: pb.y0 });
  }
  // Brunnen: ein freies Feld im Hof, nicht vor dem Tor, nahe der Mitte des Hofs
  let wb = null;
  for (let dy = -P.ay; dy <= P.ay; dy++) for (let dx = -P.ax; dx <= P.ax; dx++) {
    const k = K(dx, dy);
    if (!yard(dx, dy) || used.has(k) || gateIn.has(k) || isRoad(dx, dy)) continue;
    let free = true;
    for (const [ex, ey] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (used.has(K(dx + ex, dy + ey))) free = false;
    if (!free) continue;
    used.add(k);
    const ok = connected();
    used.delete(k);
    if (!ok) continue;
    const sc = -Math.hypot(dx, dy) + rng() * 0.5;
    if (!wb || sc > wb.sc) wb = { dx, dy, sc };
  }
  P.well = wb ? [wb.dx, wb.dy] : null;
  return true;
}

// Ring deiner Burg sperren: alles außer den Toren (und Wasser, Brücken)
function blockRing(W, arr, s, R) {
  const N = W.N, gates = new Set(ringCrossings(W, s, R).map(([x, y]) => y * N + x));
  for (const [x, y] of wallRing(W, s, R)) {
    if (x < 0 || y < 0 || x >= N || y >= N) continue;
    const i = y * N + x, t = W.tiles[i];
    if (gates.has(i) || t === T.BRIDGE || t === T.WATER) continue;
    arr[i] = 1;
  }
}

function blockTiles(W, arr, list) {
  const N = W.N;
  for (const [x, y] of list) {
    if (x < 0 || y < 0 || x >= N || y >= N) continue;
    const i = y * N + x, t = W.tiles[i];
    if (t === T.ROAD || t === T.BRIDGE || t === T.WATER) continue;
    arr[i] = 1;
  }
}

// Nach einem Ausbau fremder Burgen (holdings.js): Mauern und Bergfriede neu als Hindernis eintragen
export function rebuildStaticWalls(W) { buildStaticWalls(W); }
function buildStaticWalls(W) {
  W.wallStatic = new Uint8Array(W.N * W.N);
  markWalls(W, W.wallStatic);
  // Fels der Hochalpen (Bit 2): sperrt wie eine Mauer, ist aber keine (Minikarte, Sichtlinien)
  if (W.rockIdx) for (const i of W.rockIdx) W.wallStatic[i] |= 2;
  // Grenze der kleinen Kampagne (Bit 4): sperrt wie eine Mauer, ist aber keine (englandGrenze)
  if (W.grenzBand) for (const i of W.grenzBand) W.wallStatic[i] |= 4;
  // Bergfriede der Burgen auch genau als Hindernis
  W.keepObs = W.sites.filter((s) => s.type === 'burg').map((s) => { const k = burgKeep(s), o = keepOffset(s); return makeObstacle(s.x + o[0] + k.dx, s.y + o[1] + k.dy, k.w, k.w); });
  // Halle, Kapelle, Stall und Brunnen im Hof der Burgen mit eigenem Grundriss
  for (const s of W.sites) for (const [x, y, wx, wy] of castleYardRects(s)) W.keepObs.push(makeObstacle(x, y, wx, wy));
  W.ogrid = null;
  refreshBuildingBlocks(W);
}

// Bergfried einer Burg je Stufe (wie bei deiner Burg): Stumpf der Ruine, Holzturm, Steinturm, Donjon
function burgKeep(s) { return CASTLE_KEEP[Math.max(0, Math.min(3, s.castleLevel ?? 2))]; }
// Lage des Bergfrieds gegenüber der Mitte (Burgen mit eigenem Grundriss: hinten im Hof)
export function keepOffset(s) { const P = castlePlanOf(s); return P ? [P.kx, P.ky] : [0, 0]; }
// Stadtmauern, Burgmauern mit Bergfried (wie in render.js castlePieces gezeichnet) und Palisaden. Eine Ruine
// (Grafschaftsburg eines Menschen im Mehrspieler) hat keinen geschlossenen Mauerring.
function markWalls(W, arr) {
  for (const s of W.sites) {
    if (s.cityWall) blockTiles(W, arr, s.cityWall);
    if (s.type === 'burg') {
      // Mauerring mit höchstens zwei Toren (ringCrossings): Straßen am Ring entlang werden gemauert
      if ((s.castleLevel ?? 2) >= 1) blockRing(W, arr, s, s.ringR || 4);
      const k = burgKeep(s), o = keepOffset(s);
      for (const [x, y] of obstacleTiles(W, makeObstacle(s.x + o[0] + k.dx, s.y + o[1] + k.dy, k.w, k.w), false)) arr[y * W.N + x] = 1;
      for (const [rx, ry, wx, wy] of castleYardRects(s)) for (const [x, y] of obstacleTiles(W, makeObstacle(rx, ry, wx, wy), false)) arr[y * W.N + x] = 1;
    }
    if (s.palisade) blockTiles(W, arr, palisadeBand(s, false));
  }
}

// ---------------------------------------------------------------- Gebäude als Hindernis
// Häuser, Kirchen, Hallen, Wahrzeichen, Stände, Brunnen, Zelte und Zäune sind Rechtecke.
// Die Bewegung prüft sie genau, um REACH erweitert (so breit ist eine Figur). Die Wegsuche sperrt
// jedes Feld, dessen Mitte darin liegt; dünne Zäune sperren jedes Feld, das sie berühren.
// Straßen und Brücken sperrt ein Ortsgebäude nie, das Feld vor der Tür bleibt frei.
export const REACH = 0.1;
// Länge der Kathedrale im Spiel je Einheit von len (data.js): 0.8.34 mit den größeren Städten auf 1,75 gewachsen (vorher
// 1,3), seit 0.8.35 wieder ein Fünftel kleiner
export const CATHEDRAL_K = 1.4;
const SOLID_KINDS = { house: 1, church: 1, longhall: 1, klause: 1, stollen: 1, halde: 1, landmark: 1, stall: 1, well: 1, tent: 1, fence: 1, deko: 1 };
function solidRects(b) {
  if (!SOLID_KINDS[b.kind] || !b.wx) return null;
  if (b.kind === 'deko' && !b.solid) return null;
  if (b.kind === 'landmark') {
    if (b.lm === 'tor') return null;
    // Kathedrale: Langhaus und Querschiff statt des ganzen Rechtecks (Maße wie die Bilder aus tools/kirchen_baukasten.py:
    // Westfassade bei +x, Querhaus im Osten)
    if (b.lm === 'kathedrale') { const L = (b.len || 4) * CATHEDRAL_K; return [[b.x, b.y, L * 0.96, L * 0.42], [b.x - L * 0.16, b.y, L * 0.23, Math.min(b.wy, L * 0.6)]]; }
    if (b.lm === 'motte') return [[b.x, b.y, b.wx * 0.7, b.wy * 0.7]];
  }
  if (b.kind === 'tent') return [[b.x, b.y, b.wx * 0.8, b.wy * 0.8]];
  return [[b.x, b.y, b.wx, b.wy]];
}
// Hindernis aus Mitte und Größe; o.b: das Gebäude (steht es?), o.pen: Pferch, den Tiere betreten
export function makeObstacle(x, y, wx, wy, extra = {}) {
  return { x0: x - wx / 2 - REACH, x1: x + wx / 2 + REACH, y0: y - wy / 2 - REACH, y1: y + wy / 2 + REACH, ...extra };
}
function obstaclesOf(b) {
  if (b._obs) return b._obs;
  const rs = solidRects(b);
  return (b._obs = rs ? rs.map(([x, y, wx, wy]) => makeObstacle(x, y, wx, wy, { b })) : []);
}
// Felder, die ein Hindernis für die Wegsuche sperrt
export function obstacleTiles(W, o, keepRoads = true) {
  const N = W.N, out = [];
  const thin = Math.min(o.x1 - o.x0, o.y1 - o.y0) < 0.6 + 2 * REACH;
  for (let ty = Math.floor(o.y0); ty <= Math.floor(o.y1 - 1e-6); ty++) for (let tx = Math.floor(o.x0); tx <= Math.floor(o.x1 - 1e-6); tx++) {
    if (tx < 1 || ty < 1 || tx >= N - 1 || ty >= N - 1) continue;
    const inside = tx + 0.5 > o.x0 && tx + 0.5 < o.x1 && ty + 0.5 > o.y0 && ty + 0.5 < o.y1;
    if (!inside && !thin) continue;
    const t = W.tiles[ty * N + tx];
    if (t === T.WATER || (keepRoads && (t === T.ROAD || t === T.BRIDGE))) continue;
    out.push([tx, ty]);
  }
  return out;
}
// Tür eines Gebäudes: meist vorn (Richtung +y). Liegt dort Wasser, ist sie auf einer anderen Seite.
// Die Tür rückt so weit vor, dass ihr Feld frei bleibt.
export function doorOf(b, W) {
  if (b._door) return b._door;
  let d, n = [0, 1];
  if (b.kind === 'church') d = { x: b.x + b.wx / 2 - 0.45, y: b.y + b.wy / 2 + 0.55 };
  else if (b.kind === 'landmark' && b.lm === 'kathedrale') { const L = (b.len || 4) * CATHEDRAL_K; d = { x: b.x - L * 0.16, y: b.y + L * 0.3 + 0.35 }; }   // Portal im Querhaus
  else if (b.kind === 'stollen') d = { x: b.x - 0.3, y: b.y + b.wy / 2 + 0.45 };
  else if (b.kind === 'klause') d = { x: b.x - 0.1, y: b.y + b.wy / 2 + 0.3 };
  else d = { x: b.x - 0.15, y: b.y + b.wy / 2 + 0.3 };
  if (!W) return d;
  const wet = (p) => W.tiles[Math.floor(p.y) * W.N + Math.floor(p.x)] === T.WATER;
  if (wet(d) && b.kind !== 'landmark') {
    const alt = [[{ x: b.x + 0.15, y: b.y - b.wy / 2 - 0.3 }, [0, -1]], [{ x: b.x + b.wx / 2 + 0.3, y: b.y + 0.1 }, [1, 0]], [{ x: b.x - b.wx / 2 - 0.3, y: b.y + 0.1 }, [-1, 0]]].find(([p]) => !wet(p));
    if (alt) [d, n] = alt;
  }
  const inBody = (p) => obstaclesOf(b).some((o) => { const cx = Math.floor(p.x) + 0.5, cy = Math.floor(p.y) + 0.5; return cx > o.x0 && cx < o.x1 && cy > o.y0 && cy < o.y1; });
  for (let k = 0; k < 3 && inBody(d); k++) d = { x: d.x + n[0] * 0.5, y: d.y + n[1] * 0.5 };
  return (b._door = d);
}
export function buildingTiles(W, b) {
  if (b._bt) return b._bt;
  const out = [];
  for (const o of obstaclesOf(b)) for (const q of obstacleTiles(W, o)) if (!out.some((r) => r[0] === q[0] && r[1] === q[1])) out.push(q);
  return (b._bt = out);
}
// Raster: Feld -> Hindernisse, die hineinragen
function gridAdd(grid, N, o) {
  for (let ty = Math.floor(o.y0); ty <= Math.floor(o.y1); ty++) for (let tx = Math.floor(o.x0); tx <= Math.floor(o.x1); tx++) {
    const i = ty * N + tx;
    const l = grid.get(i);
    if (l) l.push(o); else grid.set(i, [o]);
  }
}
function buildObstacleGrid(W) {
  W.ogrid = new Map();
  for (const b of W.buildings) for (const o of obstaclesOf(b)) gridAdd(W.ogrid, W.N, o);
  for (const o of W.keepObs || []) gridAdd(W.ogrid, W.N, o);
}
// Nächste freie Stelle bei p (für Plätze, die knapp in einem Gebäude oder Stand liegen)
export function freeNear(W, p, maxR = 1.4) {
  if (isWalkable(W, p.x, p.y)) return p;
  for (let r = 0.15; r <= maxR; r += 0.15) {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (isWalkable(W, x, y)) return { ...p, x, y };
    }
  }
  return p;
}
// Steht (x, y) in einem Hindernis? animal: Tiere dürfen in ihren Pferch
export function inObstacle(W, x, y, animal = false) {
  const i = Math.floor(y) * W.N + Math.floor(x);
  for (const grid of [W.ogrid, W.cgrid, W.xgrid]) {
    const l = grid && grid.get(i);
    if (!l) continue;
    for (const o of l) {
      if (x <= o.x0 || x >= o.x1 || y <= o.y0 || y >= o.y1) continue;
      if (o.b && !buildingUp(o.b)) continue;
      if (animal && o.pen) continue;
      return o;
    }
  }
  return null;
}
// Häuser, deren Tür niemand erreicht (Tür zum Fluss, in einer Flussschleife ohne Brücke,
// zwischen Mauer und Nachbarhäusern eingeklemmt), werden gar nicht erst gebaut.
export function siteFlood(W, s, block, pad = 16) {
  const N = W.N, R = Math.ceil((s.clear || 4) + pad), D = 2 * R + 1;
  const seen = new Uint8Array(D * D), q = [];
  const id = (x, y) => (Math.abs(x - s.tx) > R || Math.abs(y - s.ty) > R ? -1 : (y - s.ty + R) * D + (x - s.tx + R));
  const open = (x, y) => x > 0 && y > 0 && x < N - 1 && y < N - 1 && W.tiles[y * N + x] !== T.WATER && !block[y * N + x];
  const push = (x, y) => { const k = id(x, y); if (k >= 0 && !seen[k] && open(x, y)) { seen[k] = 1; q.push(x, y); } };
  for (let k = -R; k <= R; k++) { push(s.tx + k, s.ty - R); push(s.tx + k, s.ty + R); push(s.tx - R, s.ty + k); push(s.tx + R, s.ty + k); }
  while (q.length) {
    const y = q.pop(), x = q.pop();
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  return (x, y) => { const k = id(Math.floor(x), Math.floor(y)); return k >= 0 && seen[k] === 1; };
}
// Gebäude je Ort in Listenreihenfolge (für Schleifen über alle Orte: sonst Orte × Gebäude)
function buildingsBySite(W) {
  const m = new Map();
  for (const b of W.buildings) { if (!b.site) continue; const l = m.get(b.site); if (l) l.push(b); else m.set(b.site, [b]); }
  return m;
}
// Orte in der Nähe eines Punktes über ein grobes Raster (seit den Dörfern in den Lücken über 4000 Orte)
const SITE_CELL = 128;
export function sitesNear(W, x, y, r) {
  let g = W._siteGrid;
  if (!g || g.n !== W.sites.length) {
    g = W._siteGrid = { n: W.sites.length, m: new Map() };
    for (const s of W.sites) { const k = Math.floor(s.x / SITE_CELL) * 4096 + Math.floor(s.y / SITE_CELL); const l = g.m.get(k); if (l) l.push(s); else g.m.set(k, [s]); }
  }
  const out = [], c0 = Math.floor((x - r) / SITE_CELL), c1 = Math.floor((x + r) / SITE_CELL), d0 = Math.floor((y - r) / SITE_CELL), d1 = Math.floor((y + r) / SITE_CELL);
  for (let cx = c0; cx <= c1; cx++) for (let cy = d0; cy <= d1; cy++) for (const s of g.m.get(cx * 4096 + cy) || []) if (Math.abs(s.x - x) <= r && Math.abs(s.y - y) <= r) out.push(s);
  return out;
}
function pruneLockedHouses(W) {
  const N = W.N, drop = new Set();
  const canDrop = (b) => (b.kind === 'house' && !b.kloster) || (b.kind === 'church' && !b.big);
  for (let pass = 0; pass < 3; pass++) {
    const block = new Uint8Array(N * N);
    markWalls(W, block);
    for (const b of W.buildings) if (!drop.has(b)) for (const [x, y] of buildingTiles(W, b)) block[y * N + x] = 1;
    let changed = false;
    const jeOrt = buildingsBySite(W);
    for (const s of W.sites) {
      const bs = (jeOrt.get(s.id) || []).filter((b) => !drop.has(b) && buildingTiles(W, b).length);
      if (!bs.length) continue;
      const reach = siteFlood(W, s, block);
      for (const b of bs) {
        const d = doorOf(b, W);
        if (reach(d.x, d.y)) continue;
        if (canDrop(b)) { drop.add(b); changed = true; continue; }
        // Kirche oder Wahrzeichen mit versperrter Tür: Die Häuser davor weichen
        for (const h of bs) if (h !== b && canDrop(h) && !drop.has(h) && Math.hypot(h.x - d.x, h.y - d.y) < 2.6) { drop.add(h); changed = true; }
      }
    }
    if (!changed) break;
  }
  if (!drop.size) return;
  // Mit dem Haus verschwinden Fässer, Heu und Beete, die daneben standen
  const dropOrt = new Map();
  for (const b of drop) { if (!dropOrt.has(b.site)) dropOrt.set(b.site, []); dropOrt.get(b.site).push(b); }
  const near = (p) => (dropOrt.get(p.site) || []).some((b) => Math.abs(p.x - b.x) < b.wx / 2 + 0.75 && Math.abs(p.y - b.y) < b.wy / 2 + 0.75);
  W.buildings = W.buildings.filter((b) => !drop.has(b) && !(b.kind === 'prop' && near(b)));
  // Gasthäuser neu zuordnen, falls eines wegfiel
  const jeOrt = buildingsBySite(W);
  for (const s of W.sites) {
    if (!s.tavern) continue;
    const tv = (jeOrt.get(s.id) || []).filter((b) => b.tavern);
    s.taverns = tv.map((b) => ({ x: b.x, y: b.y + 0.85 }));
    s.tavern = tv.length ? { x: tv[0].x, y: tv[0].y + 0.85, name: s.tavern.name } : null;
  }
}

// Fingerabdruck des Weltaufbaus. Häuser werden im Spielstand über ihre Nummer gespeichert;
// ändert eine neue Version die Ortsanlage, passen alte Nummern nicht mehr (main.js prüft das).
export function worldSig(W) {
  let h = W.buildings.length;
  for (const b of W.buildings) h = (Math.imul(h, 31) + Math.round(b.x * 10) * 7 + Math.round(b.y * 10)) >>> 0;
  return h;
}
// Steht das Haus (oder sind die Wände schon hoch)? Ruinen und leere Bauplätze bleiben begehbar.
export function buildingUp(b) { return !(b.cons < 0.3); }
export function refreshBuildingBlocks(W) {
  const N = W.N;
  if (!W.ogrid) buildObstacleGrid(W);
  // bcount: wie viele stehende Gebäude ein Feld belegen (für das Nachtragen einzelner Häuser)
  W.bcount = new Uint8Array(N * N);
  for (const b of W.buildings) {
    if (!buildingUp(b)) continue;
    for (const [x, y] of buildingTiles(W, b)) { const i = y * N + x; if (W.bcount[i] < 255) W.bcount[i]++; }
  }
  W.blockStatic = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) W.blockStatic[i] = W.wallStatic[i] | (W.bcount[i] ? 1 : 0);
  setPlayerWalls(W, !!W.playerWalls);
}
// Ein einzelnes Haus ist fertig geworden oder gefallen: nur seine Felder neu eintragen statt der ganzen Karte
// (das ganze Neuaufbauen kostete bei 2448 × 2448 Feldern jedes Mal gut eine Viertelsekunde)
export function updateBuildingBlock(W, b) {
  if (!W.bcount || !W.blockStatic || !W.block) { refreshBuildingBlocks(W); return; }
  const N = W.N, up = buildingUp(b);
  for (const [x, y] of buildingTiles(W, b)) {
    const i = y * N + x;
    const n = up ? Math.min(255, W.bcount[i] + 1) : Math.max(0, W.bcount[i] - 1);
    W.bcount[i] = n;
    const v = W.wallStatic[i] | (n ? 1 : 0);
    if (v === W.blockStatic[i]) continue;
    W.blockStatic[i] = v;
    // Die beweglichen Hindernisse (deine Burg, Mitspieler, Turnierplatz, Belagerung) bleiben, wie sie sind
    W.block[i] = v || (W.dynBlock && W.dynBlock[i]) ? 1 : 0;
  }
}

// Felder der Palisade, mit oder ohne die Toröffnung im Süden
// Halbe Breite der Toröffnung (Bogenmaß): das gemalte Tor ist gut eine Kachel breit, offen bleibt das mittlere Feld
export const PAL_GATE = 0.15;
export function palisadeBand(s, withGate) {
  const list = [];
  const r = s.palisade;
  for (let y = s.ty - 6; y <= s.ty + 6; y++) for (let x = s.tx - 6; x <= s.tx + 6; x++) {
    const d = Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y);
    const a = Math.atan2(y + 0.5 - s.y, x + 0.5 - s.x);
    if (d >= r - 0.55 && d <= r + 0.45 && (withGate || Math.abs(a - Math.PI / 2) > PAL_GATE)) list.push([x, y]);
  }
  return list;
}

// Mauern von Ashcombe (ab der Holzburg) ein- oder ausschalten. rects: Grundflächen der Burggebäude
// (Bergfried, Saal, Türme, Hütten, Pferche ...), die castle.js je nach Ausbau liefert; ohne Angabe
// bleiben die alten. Sie sperren auch Straßenfelder (ein Wachturm kann am Weg stehen).
export function setPlayerWalls(W, on, rects, R, R2) {
  const N = W.N;
  W.playerWalls = on;
  if (R) W.playerR = R;
  // Äußerer Ring der Burg (0: keiner)
  if (R2 !== undefined) W.playerR2 = R2;
  if (rects) W.playerRects = rects;
  // Gebäude deiner Burg und der Burgen deiner Mitspieler (castle.js) zusammen
  if (rects || W.peerDirty) {
    W.castleObs = [...(W.playerRects || []), ...(W.peerRects || [])].map((r) => makeObstacle(r.x, r.y, r.wx, r.wy, { pen: !!r.pen, castle: true }));
    W.cgrid = new Map();
    for (const o of W.castleObs) gridAdd(W.cgrid, N, o);
    W.peerDirty = false;
  }
  W.block = new Uint8Array(W.blockStatic);
  W.penTile = new Uint8Array(N * N);
  // Felder, die nur die beweglichen Hindernisse sperren (für updateBuildingBlock)
  W.dynBlock = new Uint8Array(N * N);
  if (on) {
    const s = W.sites.find((x) => x.type === 'spieler');
    if (s) { blockRing(W, W.block, s, W.playerR || 4); blockRing(W, W.dynBlock, s, W.playerR || 4); }
    if (s && W.playerR2) { blockRing(W, W.block, s, W.playerR2); blockRing(W, W.dynBlock, s, W.playerR2); }
  }
  for (const o of W.castleObs || []) for (const [x, y] of obstacleTiles(W, o, false)) {
    const i = y * N + x;
    if (o.pen && !W.block[i]) W.penTile[i] = 1;
    W.block[i] = 1; W.dynBlock[i] = 1;
  }
  for (const list of Object.values(W.tempObs || {})) for (const o of list) for (const [x, y] of obstacleTiles(W, o, false)) { W.block[y * N + x] = 1; W.dynBlock[y * N + x] = 1; }
  // Breschen und geschlossene Tore einer Belagerung wieder eintragen (siege.js)
  if (W.afterBlock) W.afterBlock();
}

// Mehrspieler: Gebäude auf den Bauplätzen der Burgen deiner Mitspieler
export function setPeerRects(W, rects) {
  W.peerRects = rects;
  W.peerDirty = true;
  if (W.blockStatic) setPlayerWalls(W, !!W.playerWalls);
}

// Hindernisse auf Zeit (z. B. der Turnierplatz): unter einem Schlüssel Rechtecke {x, y, wx, wy}; ohne rects wieder fort
export function setTempObstacles(W, key, rects) {
  W.tempObs = W.tempObs || {};
  if (rects && rects.length) W.tempObs[key] = rects.map((r) => makeObstacle(r.x, r.y, r.wx, r.wy, { temp: key }));
  else delete W.tempObs[key];
  W.xgrid = new Map();
  for (const list of Object.values(W.tempObs)) for (const o of list) gridAdd(W.xgrid, W.N, o);
  if (W.blockStatic) setPlayerWalls(W, !!W.playerWalls);
}

// ---------------------------------------------------------------- Sichtlinie (Fernkampf)
// Liegt zwischen Schütze und Ziel ein gesperrtes Feld (Mauer, Palisade, geschlossenes Tor, Haus, Bergfried), sieht der
// Schütze sein Ziel nicht und kann nur im hohen Bogen darüber schießen (units.js: indirektes Feuer). Ausnahmen: Wer an
// der Innenseite einer Mauer steht, steht auf dem Wehrgang und schießt über die Brüstung; wer drinnen dicht an der
// Mauer steht, zeigt sich über den Zinnen und bleibt treffbar. Innen und außen bestimmt der Mittelpunkt des nächsten
// ummauerten Ortes. Häuser sperren immer, nur nicht das Feld, an dem man selbst oder das Ziel steht.
// Wer vom Wehrgang hinausschießen kann, ist von draußen auch zu treffen: beide Ausnahmen reichen gleich weit
const LOS_NAH = 0.75, LOS_WEHR = 2.2, LOS_ZIEL = LOS_WEHR, LOS_ZELLE = 32;
let losOrte = null;
function losMitte(W, x, y) {
  if (!losOrte || losOrte.W !== W) {
    const g = new Map();
    for (const s of W.sites) {
      if (!(s.cityWall || s.palisade || s.type === 'spieler' || (s.type === 'burg' && (s.castleLevel ?? 2) >= 1))) continue;
      const k = Math.floor(s.x / LOS_ZELLE) * 4096 + Math.floor(s.y / LOS_ZELLE);
      if (!g.has(k)) g.set(k, []);
      g.get(k).push(s);
    }
    losOrte = { W, g };
  }
  let best = null, bd = 40;
  const cx = Math.floor(x / LOS_ZELLE), cy = Math.floor(y / LOS_ZELLE);
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
    for (const s of losOrte.g.get((cx + i) * 4096 + cy + j) || []) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  }
  return best;
}
export function sichtFrei(W, x0, y0, x1, y1) {
  if (!W || !W.block) return true;
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
  if (L < 1.2) return true;
  const N = W.N, steps = Math.ceil(L / 0.3);
  let last = -1;
  for (let k = 1; k < steps; k++) {
    const f = k / steps, x = x0 + dx * f, y = y0 + dy * f;
    if (x < 0 || y < 0 || x >= N || y >= N) continue;
    const i = Math.floor(y) * N + Math.floor(x);
    if (i === last) continue;
    last = i;
    if (!W.block[i]) continue;
    const da = f * L, dz = (1 - f) * L;
    if (da < LOS_NAH || dz < LOS_NAH) continue;
    // Mauer, Palisade, Tor (kein Haus): Wehrgang und Zinnen
    if (!(W.bcount && W.bcount[i])) {
      const s = losMitte(W, x, y);
      if (s) {
        const dw = Math.hypot(x - s.x, y - s.y) - 0.3;
        if (da < LOS_WEHR && Math.hypot(x0 - s.x, y0 - s.y) < dw) continue;
        if (dz < LOS_ZIEL && Math.hypot(x1 - s.x, y1 - s.y) < dw) continue;
      }
    }
    return false;
  }
  return true;
}

// Liegt hier eine Furt? (flaches Wasser: begehbar, aber langsam)
export function fordAt(W, x, y) { return !!(W.ford && W.ford[Math.floor(y) * W.N + Math.floor(x)]); }
export function isBlockedTile(W, x, y) {
  const i = Math.floor(y) * W.N + Math.floor(x);
  return !!W.block[i];
}

// Nächstes freies Feld; (fx, fy): eigentlicher Zielpunkt, damit z. B. bei einer Tür das Feld davor gewählt wird
export function nearestWalkable(W, tx, ty, maxR = 8, fx = tx + 0.5, fy = ty + 0.5) {
  const N = W.N;
  for (let r = 0; r <= maxR; r++) {
    let best = null, bd = Infinity;
    for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
      const x = tx + ox, y = ty + oy;
      if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
      if (openWater(W, y * N + x) || (W.block && W.block[y * N + x])) continue;
      const d = Math.hypot(x + 0.5 - fx, y + 0.5 - fy);
      if (d < bd) { bd = d; best = { x, y }; }
    }
    if (best) return best;
  }
  return null;
}

// Weiter als ROAD_FAR Felder ziehen Gruppen über das Straßennetz (findPath mit roads): Die Feldsuche bleibt auf die
// Stücke zum nächsten Ort am Netz und vom Ort nahe dem Ziel beschränkt. Auf der Karte mit 12256 Feldern kostete eine freie
// Suche zu einem Ort bis 600 Felder weit im Schnitt 28 000 Schritte, jede siebte scheiterte an der Obergrenze.
export const ROAD_FAR = 40 * MAP_S;
// Pfad zwischen zwei Weltpunkten (Fließkomma). Gibt Wegpunkte zurück oder null.
export function findPath(W, fx, fy, tx, ty, maxIter = 60000, roads = false) {
  const N = W.N;
  const cl = (v) => Math.max(0, Math.min(N - 1, Math.floor(v)));
  let sx = cl(fx), sy = cl(fy), gx = cl(tx), gy = cl(ty);
  if (openWater(W, sy * N + sx) || W.block[sy * N + sx]) {
    const a = nearestWalkable(W, sx, sy, 3);
    if (!a) return null;
    sx = a.x; sy = a.y;
  }
  if (openWater(W, gy * N + gx) || W.block[gy * N + gx]) {
    const a = nearestWalkable(W, gx, gy, 8, tx, ty);
    if (!a) return null;
    gx = a.x; gy = a.y; tx = gx + 0.5; ty = gy + 0.5;
  }
  if (sx === gx && sy === gy) return [{ x: tx, y: ty }];
  if (W.landId[sy * N + sx] !== W.landId[gy * N + gx]) return null;
  // Weiter als ein Suchausschnitt (oder für Gruppen weiter als ROAD_FAR): über das Straßennetz
  const inWin = inAstarWindow(N, sx, sy, gx, gy);
  if (!inWin || (roads && Math.hypot(gx - sx, gy - sy) > ROAD_FAR)) {
    const lp = longPath(W, sx, sy, gx, gy, tx, ty);
    if (lp || !inWin) return lp;
  }
  const tiles = W.tiles, extra = W.extraCost, block = W.block;
  const far = Math.hypot(gx - sx, gy - sy);
  const hMul = far > 140 ? 0.95 : far > 70 ? 0.8 : 0.6;
  // Übers Eis geht es langsam und vorsichtig, aber es geht
  const ice = !!W.frozen, sea = W.sea;
  const idx = astar(N, sx, sy, gx, gy, (i) => (block[i] ? 1e9 : ice && tiles[i] === T.WATER && !sea[i] && iceTile(W, i) ? 2.2 : TERRAIN_COST[tiles[i]] + extra[i] * 0.5), { hMul, maxIter });
  if (!idx) return null;
  const pts = idxToPoints(N, idx);
  if (pts.length) pts[pts.length - 1] = { x: tx, y: ty };
  return pts;
}
// Kachelindizes → Wegpunkte; gerade Stücke werden zu einem Punkt zusammengefasst
function idxToPoints(N, idx, pts = []) {
  let pdx = 0, pdy = 0, fresh = true;
  for (let k = 1; k < idx.length; k++) {
    const i = idx[k], x = i % N, y = (i / N) | 0;
    const px = idx[k - 1] % N, py = (idx[k - 1] / N) | 0;
    const dx = x - px, dy = y - py;
    if (!fresh && pts.length && dx === pdx && dy === pdy) pts[pts.length - 1] = { x: x + 0.5, y: y + 0.5 };
    else pts.push({ x: x + 0.5, y: y + 0.5 });
    pdx = dx; pdy = dy; fresh = false;
  }
  return pts;
}
// Lange Wege (weiter als ein Suchausschnitt): zum nächsten Ort am Straßennetz, über die Straßen (kürzester Weg zwischen
// den Orten) zum Ort nahe dem Ziel und von dort zum Ziel
function roadGraph(W) {
  if (W._roadGraph) return W._roadGraph;
  const adj = new Map();
  (W.roadPaths || []).forEach((r, k) => {
    for (const [u, v] of [[r.a, r.b], [r.b, r.a]]) { if (!adj.has(u)) adj.set(u, []); adj.get(u).push({ to: v, k, w: r.idx.length }); }
  });
  return (W._roadGraph = adj);
}
function roadSitesOn(W, land, adj) {
  const m = W._roadSitesByLand || (W._roadSitesByLand = new Map());
  let l = m.get(land);
  if (!l) { l = W.sites.filter((s) => adj.has(s.id) && W.landId[s.ty * W.N + s.tx] === land); m.set(land, l); }
  return l;
}
function longPath(W, sx, sy, gx, gy, tx, ty) {
  const N = W.N, land = W.landId[sy * N + sx], adj = roadGraph(W);
  const byId = new Map(W.sites.map((s) => [s.id, s]));
  // Die vier nächsten Orte am Netz auf derselben Landmasse (Liste je Landmasse einmal gebaut, dann nur die vier
  // kleinsten Abstände heraussuchen statt alle Orte der Welt bei jeder Suche zu sortieren)
  const onLand = roadSitesOn(W, land, adj);
  const near = (x, y) => {
    const best = [];
    for (const s of onLand) {
      const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
      if (best.length < 4) { best.push({ s, d }); best.sort((a, b) => a.d - b.d); }
      else if (d < best[3].d) { best[3] = { s, d }; best.sort((a, b) => a.d - b.d); }
    }
    return best.map((q) => q.s);
  };
  // Erster Abschnitt: vom Start zu einem nahen Ort am Netz
  let A = null, head = null;
  for (const s of near(sx, sy)) { const rp = roadPoint(s); head = findPath(W, sx + 0.5, sy + 0.5, rp.x + 0.5, rp.y + 0.5, 120000); if (head) { A = s; break; } }
  if (!A) return null;
  let B = null, tail = null;
  for (const s of near(gx, gy)) { const rp = roadPoint(s); tail = findPath(W, rp.x + 0.5, rp.y + 0.5, tx, ty, 120000); if (tail) { B = s; break; } }
  if (!B) return null;
  // Kürzeste Folge von Straßen zwischen A und B (Dijkstra über die Orte)
  const dist = new Map([[A.id, 0]]), via = new Map(), done = new Set(), heap = new MinHeap();
  heap.push(0, A.id);
  while (true) {
    if (!heap.size) return null;
    const u = heap.pop();
    if (done.has(u)) continue;
    if (u === B.id) break;
    done.add(u);
    const du = dist.get(u);
    for (const e of adj.get(u) || []) {
      const nd = du + e.w;
      if (nd < (dist.get(e.to) ?? Infinity)) { dist.set(e.to, nd); via.set(e.to, { from: u, k: e.k }); heap.push(nd, e.to); }
    }
  }
  const legs = [];
  for (let v = B.id; v !== A.id; v = via.get(v).from) legs.push({ to: v, ...via.get(v) });
  legs.reverse();
  const pts = head.slice();
  for (const l of legs) {
    const r = W.roadPaths[l.k], idx = r.a === l.from ? r.idx : r.idx.slice().reverse();
    idxToPoints(N, idx, pts);
  }
  for (const q of tail) pts.push(q);
  if (!byId.has(B.id) || !pts.length) return null;
  return pts;
}

// ---------------------------------------------------------------- Generator
// opts.mp: Mehrspieler-Welt ohne Heimburg (jeder Spieler sitzt auf der Burg seiner Grafschaft); alle Teilnehmer
// erzeugen sie gleich. opts.seats: die Burgen, auf denen ein Mensch sitzen kann. Um sie ist Platz für Bauplätze wie
// um Ashcombe und die Sitzburgen der Mitspieler (plotSeat).
let GEN_MP = false, GEN_SEATS = new Set();
// Kleine Kampagne (opts.england): nur die Orte Englands und Wales', des Kriegsschauplatzes Richard gegen Johann
// (war.js THEATERS.england). Das Gelände bleibt ganz Europa, aber niemand kommt über die Grenze (englandGrenze).
let GEN_ENGLAND = false;
export const ENGLAND_REALMS = ['en', 'wa'];
// Die Erzeugung läuft als Generator in Abschnitten: generateWorld rechnet alles auf einmal; prepareWorld gibt die Seite
// nach jedem Abschnitt frei (Ladeleiste, Eingaben) und legt die fertige Welt bereit, die generateWorld dann nur abholt.
let PREPARED = null;
function worldKey(seed, opts) { return `${seed}|${opts.mp ? 1 : 0}|${(opts.seats || []).length}|${opts.test ? 1 : 0}|${opts.england ? 1 : 0}`; }
export function generateWorld(seed, opts = {}) {
  if (PREPARED && PREPARED.key === worldKey(seed, opts)) { const W = PREPARED.W; PREPARED = null; return W; }
  const it = worldSteps(seed, opts);
  let r;
  while (!(r = it.next()).done);
  return r.value;
}
export function prepareWorld(seed, opts = {}, onStep = null) {
  PREPARED = null;
  return new Promise((resolve, reject) => {
    const it = worldSteps(seed, opts);
    const step = () => {
      try {
        const r = it.next();
        if (r.done) { PREPARED = { key: worldKey(seed, opts), W: r.value }; resolve(); return; }
        if (onStep) onStep(r.value[0], r.value[1]);
        setTimeout(step, 0);
      } catch (e) { reject(e); }
    };
    setTimeout(step, 0);
  });
}
function* worldSteps(seed, opts) {
  if (opts.test) return yield* testWorldSteps(seed);
  GEN_MP = !!opts.mp;
  GEN_SEATS = new Set(GEN_MP ? opts.seats || [] : []);
  GEN_ENGLAND = !GEN_MP && !!opts.england;
  const N = MAP;
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(N * N);
  const elev = new Float32Array(N * N);
  // Zusatzkosten der Wegsuche (Furten, Gebäude), in halben Schritten gespeichert
  const extraCost = new Uint8Array(N * N);
  const nE = makeNoise(seed * 7 + 1), nM = makeNoise(seed * 13 + 5), nR = makeNoise(seed * 3 + 11);
  const nW = makeNoise(seed * 17 + 23), nW2 = makeNoise(seed * 19 + 29);
  const K = GEO_SCALE;

  // Küste: gerasterte Umrisse, leicht verwirbelt
  // Weiträumiges Rauschen (Küstenverwirbelung, Höhen, Waldflecken) wird auf groben Rastern berechnet und dazwischen
  // linear verlaufen: Auf der großen Karte spart das den Großteil der Rechenzeit, ohne dass man es sieht
  const poly = rasterLand(N);
  const land = new Uint8Array(N * N);
  const warpX = coarseGrid(N, 8, (x, y) => (fbm(nW, x / (9 * K), y / (9 * K), 3) - 0.5) * 5.5 * K);
  const warpY = coarseGrid(N, 8, (x, y) => (fbm(nW, x / (9 * K) + 71, y / (9 * K) + 37, 3) - 0.5) * 5.5 * K);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const wx = x + sampleGrid(warpX, x, y) + (nW2(x / 2.5, y / 2.5) - 0.5) * 1.3;
    const wy = y + sampleGrid(warpY, x, y) + (nW2(x / 2.5 + 13, y / 2.5 + 7) - 0.5) * 1.3;
    const sx = Math.max(0, Math.min(N - 1, Math.floor(wx))), sy = Math.max(0, Math.min(N - 1, Math.floor(wy)));
    land[y * N + x] = poly[sy * N + sx];
  }
  smoothLand(land, N);
  yield [0.08, 'Küsten'];
  const sea = findSea(land, N);
  // Eingeschlossene Tümpel aus der Verwirbelung werden Land
  for (let i = 0; i < N * N; i++) if (!land[i] && !sea[i]) land[i] = 1;
  const dSea = seaDistance(N, sea, Math.ceil(10 * K));

  yield [0.14, 'Gebirge und Wälder'];
  // Gelände: Höhe aus Bergland und Rauschen, Wald aus Waldgebieten und Rauschen
  const upl = influenceGrid(N, 2, UPLANDS), wood = influenceGrid(N, 2, FORESTS);
  const roughG = coarseGrid(N, 2, (x, y) => 0.85 + (fbm(nE, x / 6 + 40, y / 6 + 40, 3) - 0.5) * 0.9);
  const eG = coarseGrid(N, 8, (x, y) => (fbm(nE, x / (20 * K), y / (20 * K), 4) - 0.5) * 0.2);
  const mG = coarseGrid(N, 4, (x, y) => fbm(nM, x / (13 * Math.sqrt(K)) + 50, y / (13 * Math.sqrt(K)) + 50, 4));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (sea[i]) { tiles[i] = T.WATER; elev[i] = 0.25; continue; }
    const e = 0.42 + sampleGrid(eG, x, y) + Math.min(1, dSea[i] / (10 * K)) * 0.06 + sampleGrid(upl, x, y) * sampleGrid(roughG, x, y);
    elev[i] = e;
    const m = sampleGrid(mG, x, y) + sampleGrid(wood, x, y);
    tiles[i] = e > 0.665 ? T.HILLS : m > 0.62 ? T.FOREST : T.GRASS;
  }

  const W = { N, seed, tiles, elev, extraCost, sea, sites: [], buildings: [], obstTrees: [], CN: N / CHUNK, roads: [], roadPaths: [], solid: new Uint8Array(N * N) };
  yield [0.3, 'Flüsse'];
  connectMouths(W, poly, carveRivers(W, nR), nR);
  W.landId = labelLand(W);
  yield [0.34, 'Hochalpen'];
  let alp = markHighAlps(W);
  yield [0.36, 'Städte und Burgen'];
  placeSettlements(W, rng, alp);
  if (GEN_ENGLAND) englandGrenze(W);
  openAlpSites(W, alp);
  alp = null;
  for (const s of W.sites) clearAround(W, s);
  addShores(W);
  for (const s of W.sites) if (s.type === 'stadt') planCity(W, s);
  yield [0.42, 'Straßen'];
  buildRoads(W);
  yield [0.62, 'Häfen und Furten'];
  placeDocks(W);
  placeFords(W);
  buildRiverRoutes(W);
  closeCityGates(W);
  for (const s of W.sites) planCastle(W, s);
  for (const s of W.sites) addFields(W, s, s.klein ? mulberry32((seed ^ strHash(s.id) ^ 0x5bd1) >>> 0) : rng);
  addFarms(W, rng);
  yield [0.68, 'Häuser'];
  // Städte, Abteien und Orte in Flandern bekommen ihren eigenen Zufall: Änderungen dort verschieben nicht den Rest der Welt
  for (const s of W.sites) genBuildings(W, s, s.realm === 'fl' || s.type === 'stadt' || s.type === 'abtei' || s.klein ? mulberry32((seed ^ strHash(s.id)) >>> 0) : rng);
  for (const f of W.farms) genFarm(W, f, rng);
  placePois(W, rng);
  for (const s of W.sites) placeVillageChurch(W, s, mulberry32((seed ^ strHash(s.id) ^ 0x6b1c) >>> 0));
  { const kirchen = churchesBySite(W); for (const s of W.sites) placeCemetery(W, s, kirchen); }
  yield [0.76, 'Höfe und Lager'];
  pruneLockedHouses(W);
  // Feste Nummer je Gebäude: Schäden werden darüber gespeichert
  W.buildings.forEach((b, i) => { b.idx = i; });
  assignPlots(W);
  scaleBuildings(W);
  placeCamps(W);
  placeWayside(W);
  placeMills(W);
  yield [0.84, 'Hügel und Täler'];
  computeHeights(W);
  flattenSites(W);
  yield [0.96, 'Bäume'];
  prepareChunkObjs(W);
  W.rockIdx = collectAlpRock(W);
  buildStaticWalls(W);
  // Die Erhebung braucht nach der Erzeugung nur noch Hundertstel: ein Byte je Feld statt vier
  const e8 = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) e8[i] = Math.max(0, Math.min(255, Math.round(elev[i] * 100)));
  W.elev = e8;
  // Nur für die Erzeugung gebraucht
  delete W.solid; delete W.vwater;
  delete W._bgrid; delete W._alpBox;
  return W;
}

// Testfeld (Startmenü, main.js startTestfeld): eine eigene kleine Karte neben der großen Welt, in einer Sekunde gebaut.
// In der Mitte ein weites offenes Feld für Feldschlachten, im Westen Ashcombe als Probeburg, im Osten Nottingham zum
// Belagern; ringsum Waldsaum, keine Flüsse, kein Meer. Dieselben Bausteine wie die große Welt (Burgen, Felder, Höhen).
export const TEST_N = 288;
function* testWorldSteps(seed) {
  GEN_MP = false;
  GEN_SEATS = new Set();
  GEN_ENGLAND = false;
  const N = TEST_N, rng = mulberry32(seed);
  const tiles = new Uint8Array(N * N), elev = new Float32Array(N * N), extraCost = new Uint8Array(N * N), sea = new Uint8Array(N * N);
  const nE = makeNoise(seed * 7 + 1), nM = makeNoise(seed * 13 + 5);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, edge = Math.min(x, y, N - 1 - x, N - 1 - y), m = fbm(nM, x / 14, y / 14, 3);
    elev[i] = 0.44 + (fbm(nE, x / 40, y / 40, 3) - 0.5) * 0.08;
    // Waldsaum am Rand, ein paar Gehölze im Norden; die Mitte bleibt offen
    tiles[i] = edge < 12 + m * 12 || (y < N * 0.26 && m > 0.58) ? T.FOREST : T.GRASS;
  }
  yield [0.2, 'Gelände'];
  const W = { N, seed, tiles, elev, extraCost, sea, sites: [], buildings: [], obstTrees: [], CN: N / CHUNK, roads: [], roadPaths: [], solid: new Uint8Array(N * N), test: true };
  W.riverLines = [];
  W.landId = labelLand(W);
  const put = (id, x, y) => { const d = SETTLEMENTS.find((q) => q.id === id); W.sites.push({ ...d, clear: siteRadius(d), tx: x, ty: y, x: x + 0.5, y: y + 0.5, land: W.landId[y * N + x] }); };
  put('ashcombe', Math.round(N * 0.24), Math.round(N * 0.56));
  put('nottingham', Math.round(N * 0.8), Math.round(N * 0.44));
  for (const s of W.sites) clearAround(W, s);
  addShores(W);
  for (const s of W.sites) if (s.type === 'stadt') planCity(W, s);
  buildRoads(W);
  placeDocks(W);
  placeFords(W);
  buildRiverRoutes(W);
  closeCityGates(W);
  for (const s of W.sites) planCastle(W, s);
  for (const s of W.sites) addFields(W, s, s.klein ? mulberry32((seed ^ strHash(s.id) ^ 0x5bd1) >>> 0) : rng);
  W.farms = [];
  yield [0.5, 'Burgen'];
  for (const s of W.sites) genBuildings(W, s, rng);
  W.pois = []; W.wallRuins = [];
  for (const s of W.sites) placeVillageChurch(W, s, mulberry32((seed ^ strHash(s.id) ^ 0x6b1c) >>> 0));
  { const kirchen = churchesBySite(W); for (const s of W.sites) placeCemetery(W, s, kirchen); }
  pruneLockedHouses(W);
  W.buildings.forEach((b, i) => { b.idx = i; });
  assignPlots(W);
  scaleBuildings(W);
  W.camps = [];
  placeWayside(W);
  yield [0.7, 'Hügel'];
  computeHeights(W);
  flattenSites(W);
  yield [0.9, 'Bäume'];
  prepareChunkObjs(W);
  buildStaticWalls(W);
  const e8 = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) e8[i] = Math.max(0, Math.min(255, Math.round(elev[i] * 100)));
  W.elev = e8;
  delete W.solid; delete W.vwater;
  delete W._bgrid;
  return W;
}

// Bauplätze: Einige Häuser am Ortsrand stehen am Anfang noch nicht. Dort wird im Lauf des
// Spiels gebaut (siehe dynamics.js). Eigener Zufall je Ort, damit der Rest der Welt gleich bleibt.
const PLOT_TYPES = { stadt: 1, markt: 1, dorf: 1, burg: 1, halle: 1 };
function assignPlots(W) {
  const jeOrt = buildingsBySite(W);
  for (const s of W.sites) {
    if (!PLOT_TYPES[s.type]) continue;
    const hs = (jeOrt.get(s.id) || []).filter((b) => b.kind === 'house' && !b.tavern && !b.smithy);
    if (hs.length < 4) continue;
    hs.sort((a, b) => Math.hypot(b.x - s.x, b.y - s.y) - Math.hypot(a.x - s.x, a.y - s.y));
    const outer = hs.slice(0, Math.max(3, Math.ceil(hs.length * 0.4)));
    const rng = mulberry32((W.seed ^ (s.x * 7919 + s.y * 104729)) >>> 0);
    const n = Math.max(1, Math.min(14, Math.round(hs.length * 0.09)));
    for (let k = 0; k < n && outer.length; k++) outer.splice(Math.floor(rng() * outer.length), 1)[0].plot = true;
  }
}

// Lagerfeuer im Land: Köhler, Jäger, Reisende und Pilger rasten an Waldrändern und abseits der Wege.
// Eigener Zufall, und die Feuer kommen ans Ende der Gebäudeliste, damit Spielstände passen.
const CAMP_KINDS = [
  { kind: 'koehler', name: 'Köhlerlager', roles: ['holzer', 'waldmann'] },
  { kind: 'reisende', name: 'Rastplatz', roles: ['reisender', 'pilger', 'reisender'] },
  { kind: 'jaeger', name: 'Jägerfeuer', roles: ['jaeger', 'waldmann'] },
  { kind: 'hirten', name: 'Hirtenfeuer', roles: ['hirte', 'reisender'] },
  { kind: 'holzfaeller', name: 'Holzfällerlager', roles: ['holzer', 'holzer'] },
  { kind: 'steinbruch', name: 'Steinbruch', roles: ['bergmann', 'bergmann'], hills: true },
  { kind: 'soeldner', name: 'Waldlager', roles: ['waldmann', 'waldmann', 'reisender'] },
];
function placeCamps(W) {
  const N = W.N, rng = mulberry32((W.seed ^ 0xC0FFEE) >>> 0);
  W.camps = [];
  const settled = new Set(W.sites.map((s) => s.land));
  // Kleine Kampagne: so viele Lager, wie auf England entfallen (landAnteil), und keine jenseits der Grenze
  const anteil = landAnteil(W);
  for (let tries = 0; tries < 30000 * MAP_AREA && W.camps.length < Math.round(60 * MAP_AREA * 0.8 * anteil); tries++) {
    const x = 8 + Math.floor(rng() * (N - 16)), y = 8 + Math.floor(rng() * (N - 16));
    const i = y * N + x;
    if (W.tiles[i] !== T.GRASS || !settled.has(W.landId[i]) || !inEngland(W, x, y)) continue;
    const forest = countAround(W, x, y, 3, T.FOREST);
    if (forest < 6 || countAround(W, x, y, 2, T.WATER) || countAround(W, x, y, 1, T.ROAD)) continue;
    if (sitesNear(W, x, y, 80).some((s) => Math.hypot(s.tx - x, s.ty - y) < s.clear + 9)) continue;
    // Nicht in der Wildnis der Nachbarländer am Kartenrand: höchstens gut 90 km vom nächsten Ort
    if (!sitesNear(W, x, y, 112).some((s) => Math.hypot(s.tx - x, s.ty - y) < 110)) continue;
    if (W.farms.some((f) => Math.hypot(f.tx - x, f.ty - y) < 7)) continue;
    if (W.camps.some((c) => Math.hypot(c.tx - x, c.ty - y) < 22)) continue;
    let kind = CAMP_KINDS[Math.floor(rng() * CAMP_KINDS.length)];
    // Steinbrüche nur am Hang; sonst wird es ein anderes Lager
    if (kind.hills && countAround(W, x, y, 4, T.HILLS) < 3) kind = CAMP_KINDS[Math.floor(rng() * 4)];
    const c = { id: `feuer${W.camps.length}`, type: 'lagerfeuer', camp: kind.kind, roles: kind.roles, name: kind.name, tx: x, ty: y, x: x + 0.5, y: y + 0.5, clear: 2, land: W.landId[i] };
    W.camps.push(c);
    W.tiles[i] = T.GRASS;
    const push = (b) => { b.site = c.id; b.idx = W.buildings.length; W.buildings.push(b); };
    push({ kind: 'fire', x: c.x, y: c.y, noCost: true, camp: true });
    push({ kind: 'prop', prop: 'sitzstamm', x: c.x - 0.9, y: c.y + 0.3, v: rng() });
    push({ kind: 'prop', prop: 'sitzstamm', x: c.x + 0.4, y: c.y + 0.95, v: rng() });
    if (kind.kind === 'koehler') push({ kind: 'prop', prop: 'meiler', x: c.x + 1.6, y: c.y - 1.0, v: rng() });
    else if (rng() < 0.7) push({ kind: 'tent', x: c.x - 0.6, y: c.y - 1.3, wx: 0.9, wy: 0.9, color: ['#6d6a4a', '#7a6a4a', '#8a7a5a'][Math.floor(rng() * 3)], noCost: true });
    if (kind.kind === 'jaeger') push({ kind: 'prop', prop: 'wildbret', x: c.x + 1.0, y: c.y - 0.4, v: rng() });
    if (kind.kind === 'holzfaeller') { push({ kind: 'prop', prop: 'holzstapel', x: c.x + 1.3, y: c.y - 0.6, v: rng() }); push({ kind: 'prop', prop: 'holzstapel', x: c.x + 1.0, y: c.y + 0.9, v: rng() }); }
    if (kind.kind === 'steinbruch') { push({ kind: 'prop', prop: 'erzhaufen', x: c.x + 1.3, y: c.y - 0.5, v: rng() }); push({ kind: 'prop', prop: 'erzhaufen', x: c.x - 1.2, y: c.y - 0.9, v: rng() }); }
    if (kind.kind === 'soeldner') push({ kind: 'tent', x: c.x + 1.1, y: c.y - 1.1, wx: 0.9, wy: 0.9, color: '#6a5a3a', noCost: true });
  }
  // Steinbrüche am Fuß der Hügel und Berge, auch ohne Wald ringsum
  const quarry = CAMP_KINDS.find((k) => k.kind === 'steinbruch');
  let nq = W.camps.filter((c) => c.camp === 'steinbruch').length;
  for (let tries = 0; tries < 30000 * MAP_AREA && nq < Math.round(14 * MAP_AREA * 0.8 * anteil); tries++) {
    const x = 8 + Math.floor(rng() * (N - 16)), y = 8 + Math.floor(rng() * (N - 16));
    const i = y * N + x;
    if (W.tiles[i] !== T.GRASS || !settled.has(W.landId[i]) || !inEngland(W, x, y)) continue;
    if (countAround(W, x, y, 3, T.HILLS) < 7 || countAround(W, x, y, 2, T.WATER) || countAround(W, x, y, 1, T.ROAD)) continue;
    if (sitesNear(W, x, y, 80).some((s) => Math.hypot(s.tx - x, s.ty - y) < s.clear + 8)) continue;
    if (!sitesNear(W, x, y, 112).some((s) => Math.hypot(s.tx - x, s.ty - y) < 110)) continue;
    if (W.farms.some((f) => Math.hypot(f.tx - x, f.ty - y) < 7)) continue;
    if (W.camps.some((c) => Math.hypot(c.tx - x, c.ty - y) < 18)) continue;
    const c = { id: `feuer${W.camps.length}`, type: 'lagerfeuer', camp: quarry.kind, roles: quarry.roles, name: quarry.name, tx: x, ty: y, x: x + 0.5, y: y + 0.5, clear: 2, land: W.landId[i] };
    W.camps.push(c); nq++;
    const push = (b) => { b.site = c.id; b.idx = W.buildings.length; W.buildings.push(b); };
    push({ kind: 'fire', x: c.x, y: c.y, noCost: true, camp: true });
    push({ kind: 'prop', prop: 'sitzstamm', x: c.x - 0.9, y: c.y + 0.3, v: rng() });
    push({ kind: 'prop', prop: 'erzhaufen', x: c.x + 1.3, y: c.y - 0.5, v: rng() });
    push({ kind: 'prop', prop: 'erzhaufen', x: c.x - 1.2, y: c.y - 0.9, v: rng() });
  }
}

// Kleinkram aus dem Paket Orte, nach allen nummerierten Gebäuden angehängt und ohne den Weltzufall (hash2), damit
// sich nichts anderes verschiebt: Wegschreine und Steinkreuze an Wegkreuzungen über Land, ein Baumstumpf mit Axt im
// Holzfällerlager, ein Votivbaum an heiligen Quellen
function placeWayside(W) {
  const N = W.N, tl = W.tiles;
  const road = (x, y) => x >= 0 && y >= 0 && x < N && y < N && (tl[y * N + x] === T.ROAD || tl[y * N + x] === T.BRIDGE);
  const push = (b) => { b.idx = W.buildings.length; W.buildings.push(b); };
  const placed = [];
  for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
    if (tl[y * N + x] !== T.ROAD) continue;
    const deg = road(x - 1, y) + road(x + 1, y) + road(x, y - 1) + road(x, y + 1);
    if (deg < 3 || hash2(x, y, 733) > 0.45) continue;
    if (sitesNear(W, x, y, 80).some((s) => Math.hypot(s.x - x, s.y - y) < s.clear + 6)) continue;
    if (W.camps.some((c) => Math.hypot(c.x - x, c.y - y) < 6) || placed.some(([px, py]) => Math.hypot(px - x, py - y) < 22)) continue;
    // Eine freie Wiesenkachel neben der Kreuzung (nicht zwischen zwei Wegen)
    let spot = null;
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const qx = x + dx, qy = y + dy, t = tl[qy * N + qx];
      if (t !== T.GRASS || W.solid[qy * N + qx] || road(qx + dx, qy) && road(qx, qy + dy)) continue;
      spot = [qx + 0.5 - dx * 0.15, qy + 0.5 - dy * 0.15]; break;
    }
    if (!spot) continue;
    placed.push([x, y]);
    const cross = hash2(x, y, 734) < (sitesNear(W, x, y, 91).some((s) => (s.realm === 'ir' || s.realm === 'sc') && Math.hypot(s.x - x, s.y - y) < 90) ? 0.7 : 0.4);
    push({ kind: 'prop', prop: cross ? 'steinkreuz' : 'wegschrein', x: spot[0], y: spot[1], v: hash2(x, y, 735), wayside: true });
  }
  for (const c of W.camps || []) {
    if (c.camp === 'holzfaeller') push({ kind: 'prop', prop: 'baumstumpf_axt', x: c.x - 1.5, y: c.y - 0.4, v: hash2(c.tx, c.ty, 736), site: c.id });
  }
  for (const s of W.sites) {
    if (s.type === 'einsiedelei' && s.feature === 'quelle') push({ kind: 'prop', prop: 'votivbaum', x: s.x + 3.0, y: s.y - 1.3, v: hash2(s.tx, s.ty, 737), site: s.id });
  }
}

// Mühlen um 1194 (W11, tools/staetten_baukasten.py): Wassermühlen an fast jedem Ort mit Fluss (das Domesday Book zählt in
// England an die 6000), das unterschlächtige Rad im Fluss; im Süden aus Bruchstein mit Mönch-und-Nonne-Ziegeln.
// Bockwindmühlen gibt es erst seit wenigen Jahren und nur im flachen Land: im Osten Englands, in der Normandie und in den
// Niederlanden (Flandern hat seine gemalten, flemishExtras). Ans Ende der Gebäudeliste, mit eigenem Zufall je Ort, damit
// sich nichts anderes verschiebt und Spielstände passen.
// Lage im Bild: Das Rad steht am rechten Giebel (Spiel +x); gespiegelt (flip) steht es nach Spiel +y.
const MUEHLE_ORTE = { dorf: 1, markt: 1, stadt: 2, abtei: 1, burg: 1 };
const MUEHLE_SUED = new Set(['it', 'ko', 'ka', 'le', 'ar', 'na', 'pt', 'si', 'an', 'ok']);
const WINDMUEHLE_REICH = { en: 0.05, nd: 0.05, nl: 0.04 };
function placeMills(W) {
  const N = W.N, tl = W.tiles;
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? -1 : tl[y * N + x]);
  const land = (t) => t === T.GRASS || t === T.SAND;
  // Fließendes Wasser: kein Meer, schmal (auch die doppelt breiten großen Flüsse; ein See ist breiter)
  const fluss = (x, y) => at(x, y) === T.WATER && !W.sea[y * N + x] && countAround(W, x, y, 4, T.WATER) <= 28;
  const push = (b) => { b.idx = W.buildings.length; W.buildings.push(b); markCost(W, b); };
  for (const s of W.sites) {
    const n = MUEHLE_ORTE[s.type];
    if (!n || (s.realm === 'fl' && s.type !== 'abtei')) continue;
    const rng = mulberry32((W.seed ^ strHash(s.id) ^ 0x3a17) >>> 0);
    const R = Math.round(s.clear + 6), sued = MUEHLE_SUED.has(s.realm);
    const spots = [];
    for (let y = s.ty - R; y <= s.ty + R; y++) for (let x = s.tx - R; x <= s.tx + R; x++) {
      const d = Math.hypot(x - s.tx, y - s.ty);
      if (d < Math.min(3, s.clear * 0.4) || d > R || !land(at(x, y))) continue;
      for (const flip of [false, true]) {
        // Wasser vor dem Rad, Land unter dem Haus und dahinter (kein Weg)
        const wx = flip ? x : x + 1, wy = flip ? y + 1 : y, hx = flip ? x : x - 1, hy = flip ? y - 1 : y;
        const t = at(hx, hy);
        if (!fluss(wx, wy) || t < 0 || t === T.WATER || t === T.ROAD || t === T.BRIDGE) continue;
        spots.push([x, y, flip, d + rng() * 4]);
      }
    }
    spots.sort((a, b) => a[3] - b[3]);
    let placed = 0;
    for (const [x, y, flip] of spots) {
      if (placed >= n) break;
      const bx = x + 0.5, by = y + 0.5;
      if (!freeSpot(W, bx, by, 1.0) || (placed && W.buildings.some((b) => b.muehle && b.site === s.id && Math.hypot(b.x - bx, b.y - by) < 5))) continue;
      push({ kind: 'deko', name: sued ? 'wassermuehle_sued' : 'wassermuehle', muehle: 'wasser', x: bx, y: by, wx: flip ? 1.25 : 1.45, wy: flip ? 1.45 : 1.25, flip, solid: true, site: s.id, label: `Wassermühle von ${s.name}` });
      placed++;
    }
    // Bockwindmühle: selten, auf freiem flachem Land vor dem Ort, wo keine Wassermühle steht
    const wk = WINDMUEHLE_REICH[s.realm];
    if (placed || !wk || s.type === 'burg' || rng() > wk) continue;
    if (s.realm === 'en' && GEO.lonW + (s.tx + 0.5) * GEO.dLon < -2.4) continue;
    for (let k = 0; k < 60; k++) {
      const a = rng() * Math.PI * 2, r = s.clear + 1.5 + rng() * 4;
      const x = Math.floor(s.x + Math.cos(a) * r), y = Math.floor(s.y + Math.sin(a) * r);
      if (at(x, y) !== T.GRASS || countAround(W, x, y, 4, T.HILLS) || countAround(W, x, y, 2, T.WATER) || countAround(W, x, y, 1, T.ROAD)) continue;
      if (!freeSpot(W, x + 0.5, y + 0.5, 2.2)) continue;
      push({ kind: 'deko', name: 'bockwindmuehle', muehle: 'wind', x: x + 0.5, y: y + 0.5, wx: 1.0, wy: 1.0, solid: true, site: s.id, label: `Windmühle von ${s.name}` });
      break;
    }
  }
}

// Häuser im richtigen Verhältnis zu den Figuren: Traufe gut eine Menschenhöhe, darüber ein steiles Dach
function scaleBuildings(W) {
  for (const b of W.buildings) {
    if (b.kind === 'house') { b.h = Math.round(b.h * 1.35); b.rh = Math.round(b.rh * 1.3); }
    else if (b.kind === 'church' || b.kind === 'longhall') b.h = Math.round(b.h * 1.3);
  }
}

// Landmasse an einer Stelle (0 = Meer). Gruppen und Wege bleiben auf ihrer Landmasse.
export function landAt(W, x, y) {
  const i = Math.floor(y) * W.N + Math.floor(x);
  return x < 0 || y < 0 || x >= W.N || y >= W.N ? 0 : W.landId[i];
}

// ---------------------------------------------------------------- Grenze der kleinen Kampagne (nur England)
// Erlaubt sind die Landmassen mit Orten (Großbritannien und Inseln mit englischen Orten), nur nicht Schottland.
// Dorthin führt ein Landweg: Ein Streifen Grenzfelder (W.grenzBand, in wallStatic Bit 4) sperrt ihn für alle, auch über
// zugefrorene Flüsse. Irland und das Festland erreicht man nur übers Meer: Fähren dorthin gibt es nicht (ferryRoutes),
// und Schiffe legen dort nicht an (flotte.js). Für Aufbruch, Spawns und Lager fragt inEngland jedes Feld einzeln.
const GRENZ_BREITE = 3;
function englandGrenze(W) {
  const N = W.N;
  W.england = true;
  W.engLands = new Set(W.sites.map((s) => s.land));
  const york = W.sites.find((s) => s.id === 'york');
  W.gbLand = york ? york.land : 0;
  const scot = (x, y) => scotland(GEO.lonW + (x + 0.5) * GEO.dLon, GEO.latN - (y + 0.5) * GEO.dLat);
  const gb = (i) => W.landId[i] === W.gbLand && !W.sea[i];
  // Der Streifen liegt auf der schottischen Seite: jedes schottische Feld, das höchstens GRENZ_BREITE Felder von
  // englischem Land entfernt ist
  const a = geoToTile(-3.95, 56.05), b = geoToTile(-1.6, 54.35), R = GRENZ_BREITE;
  const x0 = Math.max(R, Math.floor(Math.min(a.x, b.x))), x1 = Math.min(N - 1 - R, Math.ceil(Math.max(a.x, b.x)));
  const y0 = Math.max(R, Math.floor(Math.min(a.y, b.y))), y1 = Math.min(N - 1 - R, Math.ceil(Math.max(a.y, b.y)));
  const band = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * N + x;
    if (!gb(i) || !scot(x, y)) continue;
    let nah = false;
    for (let oy = -R; oy <= R && !nah; oy++) for (let ox = -R; ox <= R; ox++) {
      const j = i + oy * N + ox;
      if (gb(j) && !scot(x + ox, y + oy)) { nah = true; break; }
    }
    if (nah) band.push(i);
  }
  W.grenzBand = Int32Array.from(band);
  // Anteil Englands am Land der Karte (Stichproben): Lager, Höfe und Banden der großen Welt werden darauf verkleinert
  let alle = 0, eng = 0;
  for (let y = 8; y < N; y += 16) for (let x = 8; x < N; x += 16) {
    const i = y * N + x;
    if (W.sea[i]) continue;
    alle++;
    if (inEngland(W, x, y)) eng++;
  }
  W.engAnteil = alle ? eng / alle : 1;
  // Rechteck um alle Orte (mit Rand): Dort suchen die Gruppen ihren Platz (units.js randomTile)
  let bx0 = N, by0 = N, bx1 = 0, by1 = 0;
  for (const s of W.sites) { bx0 = Math.min(bx0, s.tx); by0 = Math.min(by0, s.ty); bx1 = Math.max(bx1, s.tx); by1 = Math.max(by1, s.ty); }
  W.engBox = { x0: Math.max(3, bx0 - 80), y0: Math.max(3, by0 - 80), x1: Math.min(N - 3, bx1 + 80), y1: Math.min(N - 3, by1 + 80) };
}
// Liegt das Feld im Spielgebiet? Wasser zählt mit (Schiffe dürfen hinaus), Land nur in England und Wales.
export function inEngland(W, x, y) {
  if (!W || !W.england) return true;
  const N = W.N, tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= N || ty >= N) return false;
  const i = ty * N + tx;
  if (W.sea[i]) return true;
  const l = W.landId[i];
  if (!W.engLands.has(l)) return false;
  return l !== W.gbLand || !scotland(GEO.lonW + (tx + 0.5) * GEO.dLon, GEO.latN - (ty + 0.5) * GEO.dLat);
}
// Für Mengen, die auf die ganze Karte bemessen sind (Lager, Höfe, Banden): in der kleinen Kampagne Englands Anteil
export function landAnteil(W) { return W && W.england ? W.engAnteil || 1 : 1; }

const toTilePts = (pts) => pts.map(([lon, lat]) => geoToTile(lon, lat));

// Umrisse zeilenweise rastern (gerade-ungerade-Regel), 1 = Land
function rasterLand(N) {
  const out = new Uint8Array(N * N);
  const polys = [COAST_GB, COAST_IRELAND, COAST_CONTINENT, COAST_SCANDINAVIA, ...ISLANDS].map(toTilePts);
  const xs = [];
  for (const P of polys) {
    for (let j = 0; j < N; j++) {
      const yc = j + 0.5;
      xs.length = 0;
      for (let k = 0; k < P.length; k++) {
        const p = P[k], q = P[(k + 1) % P.length];
        if ((p.y <= yc) !== (q.y <= yc)) xs.push(p.x + ((yc - p.y) / (q.y - p.y)) * (q.x - p.x));
      }
      xs.sort((u, v) => u - v);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const x0 = Math.max(0, Math.ceil(xs[k] - 0.5)), x1 = Math.min(N - 1, Math.floor(xs[k + 1] - 0.5));
        for (let x = x0; x <= x1; x++) out[j * N + x] = 1;
      }
    }
  }
  return out;
}

// Einzelne Land- und Wasserkrümel entfernen
function smoothLand(land, N) {
  const src = new Uint8Array(land);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && src[(y + dy) * N + x + dx]) n++;
    const i = y * N + x;
    if (src[i] && n <= 1) land[i] = 0;
    else if (!src[i] && n >= 7) land[i] = 1;
  }
}

// Grobes Raster: Werte alle `step` Felder, dazwischen bilinear (für weiträumiges Rauschen und Einflussfelder)
function coarseGrid(N, step, fn) {
  const n = Math.ceil(N / step) + 2, g = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) g[j * n + i] = fn(i * step, j * step);
  return { g, n, step };
}
function sampleGrid(G, x, y) {
  const fx = x / G.step, fy = y / G.step, i = fx | 0, j = fy | 0, tx = fx - i, ty = fy - j, n = G.n, k = j * n + i, g = G.g;
  const a = g[k], b = g[k + 1], c = g[k + n], d = g[k + n + 1];
  return a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
}
// Zeilenweise Flutfüllung (4er-Nachbarschaft) ab (sx, sy): alle Felder, für die open(i) gilt, werden mit set(i) markiert.
// open muss nach set falsch sein. Kommt mit einem kleinen Stapel aus, auch auf riesigen Flächen.
function spanFill(N, sx, sy, open, set) {
  const st = [sx, sy];
  while (st.length) {
    const y = st.pop(), x = st.pop(), row = y * N;
    if (!open(row + x)) continue;
    let l = x, r = x;
    while (l > 0 && open(row + l - 1)) l--;
    while (r < N - 1 && open(row + r + 1)) r++;
    for (let k = l; k <= r; k++) set(row + k);
    for (const ny of [y - 1, y + 1]) {
      if (ny < 0 || ny >= N) continue;
      const nr = ny * N;
      let run = false;
      for (let k = l; k <= r; k++) {
        const o = open(nr + k);
        if (o && !run) st.push(k, ny);
        run = o;
      }
    }
  }
}
// Meer: Wasser, das mit dem Kartenrand verbunden ist
function findSea(land, N) {
  const sea = new Uint8Array(N * N);
  const open = (i) => !land[i] && !sea[i], set = (i) => { sea[i] = 1; };
  for (let k = 0; k < N; k++) for (const i of [k, (N - 1) * N + k, k * N, k * N + N - 1]) if (open(i)) spanFill(N, i % N, (i / N) | 0, open, set);
  return sea;
}

// Abstand (Kacheln, 4er-Nachbarschaft) zum Meer, höchstens cap: zwei Durchgänge über die Karte statt einer Warteschlange
function seaDistance(N, sea, cap) {
  const d = new Uint8Array(N * N), C = Math.min(255, cap);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    if (sea[i]) { d[i] = 0; continue; }
    let v = C;
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (y > 0) v = Math.min(v, d[i - N] + 1);
    d[i] = v;
  }
  for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
    const i = y * N + x;
    let v = d[i];
    if (x < N - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < N - 1) v = Math.min(v, d[i + N] + 1);
    d[i] = v;
  }
  return d;
}

function segDist(px, py, p, q) {
  const dx = q.x - p.x, dy = q.y - p.y, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - p.x) * dx + (py - p.y) * dy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - p.x - t * dx, py - p.y - t * dy);
}

// Einfluss von Linienzügen mit glockenförmigem Abfall aufaddieren, auf einem groben Raster (alle `step` Felder)
function influenceGrid(N, step, list) {
  const n = Math.ceil(N / step) + 2, field = new Float32Array(n * n);
  for (const f of list) {
    const r = f.r * GEO_SCALE;
    const P = toTilePts(f.pts), R = r * 2.6;
    const x0 = Math.max(0, Math.floor((Math.min(...P.map((p) => p.x)) - R) / step)), x1 = Math.min(n - 1, Math.ceil((Math.max(...P.map((p) => p.x)) + R) / step));
    const y0 = Math.max(0, Math.floor((Math.min(...P.map((p) => p.y)) - R) / step)), y1 = Math.min(n - 1, Math.ceil((Math.max(...P.map((p) => p.y)) + R) / step));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const x = i * step, y = j * step;
      let d = Infinity;
      if (P.length === 1) d = Math.hypot(x + 0.5 - P[0].x, y + 0.5 - P[0].y);
      else for (let k = 0; k + 1 < P.length; k++) d = Math.min(d, segDist(x + 0.5, y + 0.5, P[k], P[k + 1]));
      if (d < R) field[j * n + i] += f.a * Math.exp(-(d * d) / (r * r));
    }
  }
  return { g: field, n, step };
}

// Flüsse und Seen als Wasserbänder entlang der Linienzüge, mit leichten Mäandern. Die großen, schiffbaren Flüsse
// (SHIP_RIVERS) werden ab dem Oberlauf doppelt so breit. Die Mittellinie jedes Flusses (mit Breite und Anteil des Laufs)
// kommt nach W.riverLines: für Furten, Flusskähne und Flussschiffe.
function carveRivers(W, nR) {
  const N = W.N;
  W.riverLines = [];
  const mouths = [];
  RIVERS.forEach((r, ri) => {
    const P = toTilePts(r.pts);
    const ship = !r.lake && SHIP_RIVERS.has(r.name);
    const line = r.lake ? null : { name: r.name, ship, pts: [] };
    let L = 0;
    for (let k = 0; k + 1 < P.length; k++) L += Math.hypot(P[k + 1].x - P[k].x, P[k + 1].y - P[k].y);
    let acc = 0;
    for (let k = 0; k + 1 < P.length; k++) {
      const p = P[k], q = P[k + 1], len = Math.hypot(q.x - p.x, q.y - p.y);
      if (len < 1e-6) continue;
      const nx = -(q.y - p.y) / len, ny = (q.x - p.x) / len;
      const steps = Math.ceil(len / 0.3);
      for (let st = 0; st <= steps; st++) {
        const t = st / steps, dd = acc + t * len, f = dd / L;
        const wide = ship ? 1 + Math.min(1, Math.max(0, (f - 0.08) / 0.3)) : 1;
        const w = (r.w[0] + (r.w[1] - r.w[0]) * f) * (r.lake ? GEO_SCALE : 1 + (GEO_SCALE / MAP_S - 1) * 0.35) * wide;   // Flüsse so breit wie beim alten Maßstab, Seen wachsen mit
        const amp = r.lake ? 0.3 : 1.3 * GEO_SCALE * Math.min(1, dd / 6, (L - dd) / 6);
        const off = (nR(dd * 0.09 / GEO_SCALE, ri * 7.3) - 0.5) * 2 * amp;
        const cx = p.x + (q.x - p.x) * t + nx * off, cy = p.y + (q.y - p.y) * t + ny * off;
        for (let y = Math.floor(cy - w); y <= Math.ceil(cy + w); y++) for (let x = Math.floor(cx - w); x <= Math.ceil(cx + w); x++) {
          if (x < 0 || y < 0 || x >= N || y >= N) continue;
          if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= w) W.tiles[y * N + x] = T.WATER;
        }
        if (line && st % 3 === 0) line.pts.push([cx, cy, w, f]);
      }
      acc += len;
    }
    if (line && line.pts.length > 4) W.riverLines.push(line);
    // Ende des Flusses (oder das Tief eines Haffs) für connectMouths merken. Verlässt der Fluss die Karte (der
    // Guadalquivir im Süden), zählt die Stelle, an der er den Rand erreicht
    if (r.lake && !r.tief) return;
    let E = r.tief ? geoToTile(r.tief[0], r.tief[1]) : P[P.length - 1], A = P[Math.max(0, P.length - 2)], rand = false;
    const lo = 3, hi = N - 4, drin = (q) => q.x >= lo && q.y >= lo && q.x <= hi && q.y <= hi;
    if (!r.tief && !drin(E)) {
      for (let k = P.length - 1; k > 0; k--) {
        if (!drin(P[k - 1])) continue;
        const a0 = P[k - 1], b0 = P[k];
        let t = 1;
        for (const [v0, v1] of [[a0.x, b0.x], [a0.y, b0.y]]) { if (v1 < lo) t = Math.min(t, (lo - v0) / (v1 - v0)); if (v1 > hi) t = Math.min(t, (hi - v0) / (v1 - v0)); }
        A = a0; E = { x: a0.x + (b0.x - a0.x) * t, y: a0.y + (b0.y - a0.y) * t }; rand = true;
        break;
      }
    }
    const dl = Math.hypot(E.x - A.x, E.y - A.y) || 1;
    const wEnd = r.tief ? 1.6 : r.w[1] * (1 + (GEO_SCALE / MAP_S - 1) * 0.35) * (ship ? 2 : 1);
    mouths.push({ r, ri, E, wEnd, rand, dx: r.tief ? 0 : (E.x - A.x) / dl, dy: r.tief ? 0 : (E.y - A.y) / dl, line: line && line.pts.length > 4 ? line : null });
  });
  return mouths;
}

// Mündungen: Die Küste wird je Welt verwirbelt, die Flüsse enden aber an festen Punkten. So konnte die Mündung eines
// Flusses ein Stück im Land liegen (die Weichsel endete als See vor der Danziger Bucht), und Schiffe kamen nicht aufs
// Meer. Flüsse, die in Wirklichkeit ins Meer münden (unverwirbelter Umriss: Meer nahe am Ende), bekommen hier eine
// Rinne bis zum nächsten Meer, bevorzugt in Fließrichtung; die Haffe (r.tief) ihr Tief durch die Nehrung.
const MOUTH_REAL = 40, MOUTH_MAX = 110;
function connectMouths(W, poly, mouths, nR) {
  const N = W.N, sea = W.sea, tiles = W.tiles;
  const inMap = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
  for (const m of mouths) {
    const ex = Math.floor(m.E.x), ey = Math.floor(m.E.y);
    if (!inMap(ex, ey)) continue;
    // Flüsse, die in ein Haff münden (r.into): bis in den See führen
    if (m.r.into) { intoLake(W, m, nR); continue; }
    // Mündet der Fluss in Wirklichkeit ins Meer? (Am Kartenrand: ja, er fließt jenseits davon hinein)
    if (!m.r.tief && !m.rand) {
      let real = false;
      for (let y = ey - MOUTH_REAL; y <= ey + MOUTH_REAL && !real; y += 2) for (let x = ex - MOUTH_REAL; x <= ex + MOUTH_REAL; x += 2) if (inMap(x, y) && !poly[y * N + x]) { real = true; break; }
      if (!real) continue;
    }
    // Schon verbunden? Vom Ende aus übers Süßwasser (begrenzt) suchen, ob es ans Meer stößt
    const R0 = m.r.tief ? 90 : Math.ceil(m.wEnd) + 5;
    const seen = new Set(), st = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const x = ex + dx, y = ey + dy; if (inMap(x, y) && tiles[y * N + x] === T.WATER) st.push(y * N + x); }
    let linked = false;
    while (st.length && !linked) {
      const i = st.pop();
      if (seen.has(i)) continue;
      seen.add(i);
      if (sea[i]) { linked = true; break; }
      const x = i % N, y = (i / N) | 0;
      if (Math.abs(x - ex) > R0 || Math.abs(y - ey) > R0) continue;
      for (const j of [i - 1, i + 1, i - N, i + N]) if (j >= 0 && j < N * N && !seen.has(j) && tiles[j] === T.WATER) st.push(j);
    }
    if (linked) continue;
    // Nächstes Meer, Umwege quer zur Fließrichtung kosten mehr
    let best = null, bs = Infinity;
    for (let y = ey - MOUTH_MAX; y <= ey + MOUTH_MAX; y++) for (let x = ex - MOUTH_MAX; x <= ex + MOUTH_MAX; x++) {
      if (!inMap(x, y) || !sea[y * N + x]) continue;
      const vx = x + 0.5 - m.E.x, vy = y + 0.5 - m.E.y, d = Math.hypot(vx, vy);
      if (d > MOUTH_MAX) continue;
      const c = d ? (vx * m.dx + vy * m.dy) / d : 1;
      const sc = d * (1 + 0.7 * (1 - c) * (m.dx || m.dy ? 1 : 0));
      if (sc < bs) { bs = sc; best = { x: x + 0.5, y: y + 0.5, d }; }
    }
    if (!best) continue;
    // Rinne graben: leicht geschwungen, zwei Felder ins Meer hinein. Am Kartenrand erst die Punkte jenseits des Rands
    // aus der Mittellinie nehmen (die Kähne fahren ihr nach)
    if (m.rand && m.line) { const q = m.line.pts; while (q.length && !(q[q.length - 1][0] >= 3 && q[q.length - 1][1] >= 3 && q[q.length - 1][0] <= N - 4 && q[q.length - 1][1] <= N - 4)) q.pop(); }
    carveChannel(W, m, best.x, best.y, best.d, 2, nR);
  }
}
// Rinne vom Flussende (m.E) in Richtung (tx, ty) über d Felder, `over` Felder darüber hinaus
function carveChannel(W, m, tx, ty, d, over, nR) {
  const N = W.N, tiles = W.tiles;
  const L = d + over, ux = (tx - m.E.x) / d, uy = (ty - m.E.y) / d, nx = -uy, ny = ux;
  const steps = Math.ceil(L / 0.3), w = m.wEnd;
  for (let st = 1; st <= steps; st++) {
    const dd = (st / steps) * L, amp = Math.min(1.3 * GEO_SCALE * 0.5, dd / 3, Math.max(0, d - dd) / 3);
    const off = (nR(dd * 0.09 / GEO_SCALE, m.ri * 7.3 + 41) - 0.5) * 2 * amp;
    const cx = m.E.x + ux * dd + nx * off, cy = m.E.y + uy * dd + ny * off;
    for (let y = Math.floor(cy - w); y <= Math.ceil(cy + w); y++) for (let x = Math.floor(cx - w); x <= Math.ceil(cx + w); x++) {
      if (x >= 0 && y >= 0 && x < N && y < N && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= w) tiles[y * N + x] = T.WATER;
    }
    if (m.line && st % 3 === 0) m.line.pts.push([cx, cy, w, 1]);
  }
  (W.mouthChannels || (W.mouthChannels = [])).push({ name: m.r.name, len: Math.round(d) });
}
// Fluss bis in sein Haff: zum nächsten Punkt der Mittellinie des Sees, bis man sicher im Seewasser ist
function intoLake(W, m, nR) {
  const lake = RIVERS.find((r) => r.lake && r.name === m.r.into);
  if (!lake) return;
  const P = toTilePts(lake.pts);
  let L = 0;
  for (let k = 0; k + 1 < P.length; k++) L += Math.hypot(P[k + 1].x - P[k].x, P[k + 1].y - P[k].y);
  let best = null, acc = 0;
  for (let k = 0; k + 1 < P.length; k++) {
    const p = P[k], q = P[k + 1], len = Math.hypot(q.x - p.x, q.y - p.y);
    if (len < 1e-6) continue;
    let t = ((m.E.x - p.x) * (q.x - p.x) + (m.E.y - p.y) * (q.y - p.y)) / (len * len);
    t = Math.max(0, Math.min(1, t));
    const x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t, d = Math.hypot(m.E.x - x, m.E.y - y);
    const f = (acc + t * len) / (L || 1), lw = (lake.w[0] + (lake.w[1] - lake.w[0]) * f) * GEO_SCALE;
    if (!best || d - lw < best.gap) best = { x, y, d, gap: d - lw };
    acc += len;
  }
  // Schon im See (oder daran)? Sonst bis gut zwei Felder in den See hinein graben
  if (!best || best.gap <= m.wEnd + 0.5 || best.d < 1) return;
  carveChannel(W, m, best.x, best.y, best.d, -(best.d - best.gap) + 3, nR);
}

// ---------------------------------------------------------------- Furten
// An schmalen Stellen der Flüsse, fern von Brücken und Orten, führt hier und da eine Furt hindurch: flaches Wasser mit
// Trittsteinen, begehbar, aber langsam. Eine Furt ist ein Brückenfeld mit W.ford (so zählt sie als Flussbett und als
// begehbar); die Wegsuche zahlt dort mehr, damit eine nahe Brücke vorgezogen wird. Eigener Zufall: Furten verschieben
// nichts am Rest der Welt.
const FORD_MAX_W = 5.5;
function placeFords(W) {
  const N = W.N, rng = mulberry32((W.seed ^ 0x5f0d) >>> 0);
  W.ford = new Uint8Array(N * N);
  W.fords = [];
  const water = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); return X >= 0 && Y >= 0 && X < N && Y < N && W.tiles[Y * N + X] === T.WATER && !W.sea[Y * N + X]; };
  const landOk = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); if (X < 1 || Y < 1 || X >= N - 1 || Y >= N - 1) return false; const t = W.tiles[Y * N + X]; return t !== T.WATER && t !== T.BRIDGE && !W.sea[Y * N + X]; };
  const bridgeNear = (x, y, r) => {
    for (let Y = Math.max(0, Math.floor(y - r)); Y <= Math.min(N - 1, Math.floor(y + r)); Y++) for (let X = Math.max(0, Math.floor(x - r)); X <= Math.min(N - 1, Math.floor(x + r)); X++) if (W.tiles[Y * N + X] === T.BRIDGE && !W.ford[Y * N + X]) return true;
    return false;
  };
  for (const line of W.riverLines) {
    const pts = line.pts;
    let next = 30 + rng() * 60;
    let run = 0;
    // Unterhalb eines Hafens keine Furt: sonst kommen die Schiffe von dort nicht aufs Meer
    let portK = pts.length;
    for (const s of W.sites) {
      if (!s.dock) continue;
      for (let k = 0; k < portK; k++) if (Math.abs(pts[k][0] - s.dock.x) < 40 && Math.hypot(pts[k][0] - s.dock.x, pts[k][1] - s.dock.y) < pts[k][2] + 8) { portK = k; break; }
    }
    for (let k = 2; k < Math.min(pts.length - 2, portK - 8); k++) {
      run += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
      if (run < next) continue;
      const [cx, cy, w] = pts[k];
      if (w > FORD_MAX_W / 2 + 0.6 || !water(cx, cy)) continue;
      // Quer zum Fluss bis ans Ufer auf beiden Seiten
      const tx = pts[k + 2][0] - pts[k - 2][0], ty = pts[k + 2][1] - pts[k - 2][1], tl = Math.hypot(tx, ty) || 1;
      const ux = tx / tl, uy = ty / tl, nx = -uy, ny = ux;
      const scan = (sg) => { for (let d = 0.5; d <= 8; d += 0.5) if (!water(cx + nx * d * sg, cy + ny * d * sg)) return d; return null; };
      const a = scan(1), b = scan(-1);
      if (a === null || b === null || a + b > FORD_MAX_W) continue;
      const ax = cx + nx * (a + 0.7), ay = cy + ny * (a + 0.7), bx = cx - nx * (b + 0.7), by = cy - ny * (b + 0.7);
      if (!landOk(ax, ay) || !landOk(bx, by)) continue;
      if (sitesNear(W, cx, cy, 80).some((s) => Math.hypot(s.x - cx, s.y - cy) < (s.clear || 7) + 10)) continue;
      if (W.fords.some((f) => Math.hypot(f.x - cx, f.y - cy) < 45) || bridgeNear(cx, cy, 22)) continue;
      // Die Furt: zwei Felder breit von Ufer zu Ufer
      const L = Math.hypot(ax - bx, ay - by);
      for (let s = 0; s <= L; s += 0.2) {
        const px = bx + ((ax - bx) * s) / L, py = by + ((ay - by) * s) / L;
        for (const o of [-0.5, 0, 0.5]) {
          const X = Math.floor(px + ux * o), Y = Math.floor(py + uy * o), i = Y * N + X;
          if (X < 0 || Y < 0 || X >= N || Y >= N || W.tiles[i] !== T.WATER || W.sea[i]) continue;
          W.tiles[i] = T.BRIDGE; W.ford[i] = 1; W.extraCost[i] += 5;
        }
      }
      W.fords.push({ x: cx, y: cy, ax, ay, bx, by, ux, uy, river: line.name });
      run = 0; next = 60 + rng() * 50;
    }
  }
}

// ---------------------------------------------------------------- Flussschiffe
// Auf den großen Flüssen fahren Kähne zwischen den Städten, Märkten und Burgen am Ufer: Je zwei benachbarte Orte am
// schiffbaren Lauf (ab einem Fünftel des Flusses, ohne Furt dazwischen) sind verbunden. Fahrzeit und Fahrgeld nach der
// Strecke auf dem Fluss. Die Strecke selbst (Indizes der Mittellinie) brauchen die Kähne, die man fahren sieht.
function buildRiverRoutes(W) {
  W.riverRoutes = [];
  const TOWN = { stadt: 1, markt: 1, burg: 1, abtei: 1 };
  for (const line of W.riverLines) {
    if (!line.ship) continue;
    const pts = line.pts, on = [];
    for (const s of W.sites) {
      if (!TOWN[s.type]) continue;
      let best = -1, bd = Infinity;
      for (let k = 0; k < pts.length; k++) {
        if (pts[k][3] < 0.2) continue;
        const d = Math.hypot(pts[k][0] - s.x, pts[k][1] - s.y) - pts[k][2];
        if (d < bd) { bd = d; best = k; }
      }
      if (best >= 0 && bd < (s.clear || 7) + 6) on.push({ s, k: best });
    }
    on.sort((p, q) => p.k - q.k);
    for (let i = 0; i + 1 < on.length; i++) {
      const A = on[i], B = on[i + 1];
      if (B.k - A.k < 25) continue;
      let len = 0, ford = false;
      for (let k = A.k + 1; k <= B.k; k++) {
        len += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
        const X = Math.floor(pts[k][0]), Y = Math.floor(pts[k][1]);
        if (W.ford[Y * W.N + X]) ford = true;
      }
      if (ford) continue;
      W.riverRoutes.push({ a: A.s.id, b: B.s.id, river: line.name, ka: A.k, kb: B.k, cost: Math.max(2, Math.round(len / 45)), hours: Math.max(2, Math.round((len * 0.8) / 7)), ship: 'Flusskahn' });
    }
  }
}

// Zusammenhängende Landmassen nummerieren (Flüsse zählen zum Land)
function labelLand(W) {
  // Ein Byte je Feld: Die Karte hat keine 80 Landmassen (sehr kleine Inseln jenseits der 255. teilen sich eine Nummer)
  const N = W.N, id = new Uint8Array(N * N), sea = W.sea;
  let next = 0;
  let tag = 0;
  const open = (i) => !sea[i] && !id[i], set = (i) => { id[i] = tag; };
  for (let s = 0; s < N * N; s++) {
    if (!open(s)) continue;
    next++; tag = Math.min(255, next);
    spanFill(N, s % N, (s / N) | 0, open, set);
  }
  return id;
}

// ---------------------------------------------------------------- Hochalpen
// Entlang des Alpenhauptkamms (geo.js ALP_KAMM) liegt ein Gürtel aus Fels und Firn, 10 bis 18 km breit. Man quert ihn
// nur über die Pässe von 1194 (ALP_PAESSE): schmale Hochtäler mit Matten. Felsfelder sind Hügel mit großer Erhebung,
// beim Erzeugen in W.solid mit 2 belegt (darauf entsteht nichts, Straßen meiden sie), im Spiel sperrt sie wallStatic
// (Bit 2, buildStaticWalls). Die Höhen wachsen dort weit über HMAX (computeHeights, alpSlopes).
const ALP_HW = 22, ALP_HW_VAR = 26, ALP_RAND = 4, ALP_ENDE = 150, ALP_E = 0.95, ALP_HMAX = 240, ALP_STEIL = 14;
// Flusstäler im Gürtel bleiben offen (ALP_TAL Felder zu beiden Seiten des Wassers), nur nicht am Kamm selbst: Dort trennt
// die Wasserscheide (ALP_SCHEIDE Felder zu jeder Seite) die Täler, sonst wären zwei Täler zusammen ein Pass
const ALP_TAL = 5, ALP_SCHEIDE = 8;
// Abstandsfeld in halben Feldern (gerade 2, schräg 3) über einem Rechteck, 0 = Quelle, höchstens 255
function chamfer8(a, BW, BH) {
  const relax = (k, kk, w) => { const v = a[kk] + w; if (v < a[k]) a[k] = v; };
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) {
    const k = y * BW + x;
    if (x > 0) relax(k, k - 1, 2);
    if (y > 0) { relax(k, k - BW, 2); if (x > 0) relax(k, k - BW - 1, 3); if (x < BW - 1) relax(k, k - BW + 1, 3); }
  }
  for (let y = BH - 1; y >= 0; y--) for (let x = BW - 1; x >= 0; x--) {
    const k = y * BW + x;
    if (x < BW - 1) relax(k, k + 1, 2);
    if (y < BH - 1) { relax(k, k + BW, 2); if (x < BW - 1) relax(k, k + BW + 1, 3); if (x > 0) relax(k, k + BW - 1, 3); }
  }
}
function markHighAlps(W) {
  const N = W.N, nA = makeNoise(W.seed * 29 + 7);
  const pts = ALP_KAMM.map(([lon, lat]) => geoToTile(lon, lat));
  const WARP = 22, R = ALP_HW + ALP_HW_VAR + WARP + 2, LP = ALP_HW + ALP_HW_VAR + WARP + 10;
  let bx0 = N, by0 = N, bx1 = 0, by1 = 0;
  for (const p of pts) { bx0 = Math.min(bx0, p.x); by0 = Math.min(by0, p.y); bx1 = Math.max(bx1, p.x); by1 = Math.max(by1, p.y); }
  const x0 = Math.max(2, Math.floor(bx0 - LP - 16)), y0 = Math.max(2, Math.floor(by0 - LP - 16));
  const x1 = Math.min(N - 3, Math.ceil(bx1 + LP + 16)), y1 = Math.min(N - 3, Math.ceil(by1 + LP + 16));
  const BW = x1 - x0 + 1, BH = y1 - y0 + 1;
  const dist = new Float32Array(BW * BH).fill(1e9), along = new Float32Array(BW * BH);
  // Länge des Kamms bis zu jedem Knick und ein Punkt auf dem Kamm nach seiner Lage
  const cumL = [0];
  for (let s = 0; s + 1 < pts.length; s++) cumL.push(cumL[s] + Math.hypot(pts[s + 1].x - pts[s].x, pts[s + 1].y - pts[s].y));
  const ridgeAt = (a) => {
    a = Math.max(0, Math.min(cumL[cumL.length - 1], a));
    let s = 0;
    while (s < pts.length - 2 && cumL[s + 1] < a) s++;
    const t = (a - cumL[s]) / ((cumL[s + 1] - cumL[s]) || 1);
    return { x: pts[s].x + (pts[s + 1].x - pts[s].x) * t, y: pts[s].y + (pts[s + 1].y - pts[s].y) * t };
  };
  // Abstand jedes Feldes zum Kamm und die Lage entlang des Kamms (für die schmalen Enden)
  let cum = 0;
  for (let s = 0; s + 1 < pts.length; s++) {
    const a = pts[s], b = pts[s + 1], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, L = Math.sqrt(L2);
    const sx0 = Math.max(x0, Math.floor(Math.min(a.x, b.x) - R)), sx1 = Math.min(x1, Math.ceil(Math.max(a.x, b.x) + R));
    const sy0 = Math.max(y0, Math.floor(Math.min(a.y, b.y) - R)), sy1 = Math.min(y1, Math.ceil(Math.max(a.y, b.y) + R));
    for (let y = sy0; y <= sy1; y++) for (let x = sx0; x <= sx1; x++) {
      const px = x + 0.5 - a.x, py = y + 0.5 - a.y;
      const t = Math.max(0, Math.min(1, (px * dx + py * dy) / L2));
      const d = Math.hypot(px - t * dx, py - t * dy), k = (y - y0) * BW + x - x0;
      if (d < dist[k]) { dist[k] = d; along[k] = cum + t * L; }
    }
    cum += L;
  }
  const total = cum;
  // Seitlich verwirbelt: Der Gürtel schlängelt sich um den Kamm, statt ihm wie ein Band zu folgen
  const dw = new Float32Array(BW * BH), aw = new Float32Array(BW * BH);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const k = (y - y0) * BW + x - x0;
    const sx = Math.max(x0, Math.min(x1, Math.round(x + (fbm(nA, x / 90 + 11, y / 90 + 5, 3) - 0.5) * 2 * WARP)));
    const sy = Math.max(y0, Math.min(y1, Math.round(y + (fbm(nA, x / 90 + 41, y / 90 + 77, 3) - 0.5) * 2 * WARP)));
    const kk = (sy - y0) * BW + sx - x0;
    dw[k] = dist[kk]; aw[k] = along[kk];
  }
  const hwAt = (x, y, k) => (ALP_HW + ALP_HW_VAR * fbm(nA, x / 60, y / 60, 3)) * Math.max(0, Math.min(1, aw[k] / ALP_ENDE, (total - aw[k]) / ALP_ENDE));
  // Pässe: quer zum Kamm ein geschwungenes Hochtal; cd = Abstand zum Talrand (für die Flanken)
  const corr = new Uint8Array(BW * BH), cd = new Uint8Array(BW * BH).fill(255);
  ALP_PAESSE.forEach((ps, pi) => {
    const p = geoToTile(ps.pt[0], ps.pt[1]);
    // Richtung des Kamms am Pass, gemittelt über 25 Felder zu beiden Seiten (die Pässe liegen auf Knicken der Linie)
    let best = null;
    for (let s = 0; s + 1 < pts.length; s++) {
      const a = pts[s], b = pts[s + 1], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2));
      const d = Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
      if (!best || d < best.d) best = { d, at: cumL[s] + t * Math.sqrt(L2) };
    }
    const q0 = ridgeAt(best.at - 25), q1 = ridgeAt(best.at + 25), ql = Math.hypot(q1.x - q0.x, q1.y - q0.y) || 1;
    best.tx = (q1.x - q0.x) / ql; best.ty = (q1.y - q0.y) / ql;
    const nx = -best.ty, ny = best.tx;
    for (let u = -LP; u <= LP; u += 0.5) {
      const off = (fbm(nA, u / 22 + pi * 17.3, pi * 5.1 + 3, 2) - 0.5) * 16;
      const cw = 3.2 + 1.6 * fbm(nA, u / 9 + pi * 7.7, pi * 3.3 + 9, 2);
      const cx = p.x + nx * u + best.tx * off, cy = p.y + ny * u + best.ty * off, rr = cw + 12;
      for (let y = Math.floor(cy - rr); y <= cy + rr; y++) for (let x = Math.floor(cx - rr); x <= cx + rr; x++) {
        if (x < x0 || y < y0 || x > x1 || y > y1) continue;
        const k = (y - y0) * BW + x - x0, d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d <= cw) corr[k] = 1;
        else if (d < rr) cd[k] = Math.min(cd[k], Math.ceil(d - cw));
      }
    }
  });
  // Abstand zum nächsten Fluss oder See (nicht zum Meer)
  const wd = new Uint8Array(BW * BH).fill(255);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * N + x, t = W.tiles[i];
    if ((t === T.WATER || t === T.BRIDGE) && !W.sea[i]) wd[(y - y0) * BW + x - x0] = 0;
  }
  chamfer8(wd, BW, BH);
  // Fels, Rand, Passtäler und Flusstäler eintragen
  let rock = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const k = (y - y0) * BW + x - x0, d = dw[k];
    if (d >= ALP_HW + ALP_HW_VAR) continue;
    const hw = hwAt(x, y, k);
    if (d >= hw) continue;
    const i = y * N + x, t = W.tiles[i];
    if (W.sea[i] || t === T.WATER || t === T.BRIDGE) continue;
    if (corr[k]) {
      // Passtal: Almmatten über der Baumgrenze
      if (t === T.FOREST) W.tiles[i] = T.GRASS;
      W.elev[i] = Math.max(0.8, Math.min(0.92, W.elev[i]));
      continue;
    }
    if (wd[k] <= 2 * ALP_TAL && dist[k] >= ALP_SCHEIDE) {
      // Flusstal im Gebirge: begehbar, steile Hänge zu beiden Seiten
      W.elev[i] = Math.max(0.78, Math.min(0.9, W.elev[i]));
      continue;
    }
    const core = hw - ALP_RAND;
    if (d >= core) {
      if (t === T.GRASS) W.tiles[i] = T.HILLS;
      W.elev[i] = Math.max(W.elev[i], 0.8 + 0.12 * (hw - d) / ALP_RAND);
      continue;
    }
    const f = 1 - d / core;
    const pk = 0.55 * fbm(nA, x / 8 + 300, y / 8 + 300, 3) + 0.45 * (1 - Math.abs(2 * fbm(nA, x / 18 + 600, y / 18 + 600, 3) - 1));
    W.elev[i] = Math.min(ALP_E + Math.pow(f, 0.8) * (0.2 + 0.4 * pk), ALP_E + 0.035 * cd[k]);
    W.tiles[i] = T.HILLS;
    W.solid[i] = 2;
    rock++;
  }
  // Abstand zum nächsten Fels (halbe Felder, höchstens 127 Felder): Orte weichen dem Fels aus (placeSettlements)
  const rd = new Uint8Array(BW * BH).fill(255);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (W.solid[y * N + x] === 2) rd[(y - y0) * BW + x - x0] = 0;
  chamfer8(rd, BW, BH);
  // Wasser, das den Kamm quert (sollte es nicht geben): zur Prüfung merken
  W.alpWaterOnRidge = 0;
  for (let k = 0; k < BW * BH; k++) if (wd[k] === 0 && dist[k] < 2) W.alpWaterOnRidge++;
  W._alpBox = { x0, y0, x1, y1 };
  W.alpRock = rock;
  return { x0, y0, x1, y1, BW, BH, dist, dw, hwAt, rd };
}
// Abstand eines Feldes zum nächsten Felsfeld der Hochalpen (in Feldern; außerhalb weit weg)
function alpRockDist(alp, x, y) {
  if (!alp || x < alp.x0 || y < alp.y0 || x > alp.x1 || y > alp.y1) return 1e9;
  return alp.rd[(y - alp.y0) * alp.BW + x - alp.x0] / 2;
}
// Orte, die trotzdem am Fels liegen (kein Platz in der Nähe): Fels ringsum weg und ein Tal hinaus aus dem Gürtel
function openAlpSites(W, alp) {
  const N = W.N;
  const clearRock = (cx, cy, r) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if (x < 0 || y < 0 || x >= N || y >= N || Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > r) continue;
      const i = y * N + x;
      if (W.solid[i] !== 2) continue;
      W.solid[i] = 0;
      W.elev[i] = Math.min(W.elev[i], 0.9);
    }
  };
  let opened = 0;
  for (const s of W.sites) {
    if (alpRockDist(alp, s.tx, s.ty) >= s.clear + 3) continue;
    opened++;
    clearRock(s.x, s.y, s.clear + 3);
    // Bergauf vom Kamm weg (der Abstand zum Kamm wächst), bis der Gürtel endet
    let x = s.tx, y = s.ty;
    for (let step = 0; step < 160; step++) {
      const k = (y - alp.y0) * alp.BW + x - alp.x0;
      if (x <= alp.x0 || y <= alp.y0 || x >= alp.x1 || y >= alp.y1 || alp.dw[k] >= alp.hwAt(x, y, k)) break;
      let bx = x, by = y, bd = alp.dist[k];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const kk = (y + dy - alp.y0) * alp.BW + x + dx - alp.x0;
        if (alp.dist[kk] > bd) { bd = alp.dist[kk]; bx = x + dx; by = y + dy; }
      }
      if (bx === x && by === y) break;
      x = bx; y = by;
      clearRock(x + 0.5, y + 0.5, 2.6);
    }
  }
  W.alpOpened = opened;
}
// Hänge der Hochalpen: Nirgends steigt das Gelände neben begehbarem Land oder Wasser steiler als ALP_STEIL Bildpunkte je
// Feld an. Sonst verdeckte ein Felsen davor Figuren, Bäume und Häuser, die erst nach dem Boden gezeichnet werden.
function alpSlopes(W, vh) {
  const b = W._alpBox, N = W.N, M = W.M;
  const VW = b.x1 - b.x0 + 2, VH = b.y1 - b.y0 + 2;
  const cap = new Float32Array(VW * VH);
  const rockT = (tx, ty) => tx >= 0 && ty >= 0 && tx < N && ty < N && W.solid[ty * N + tx] === 2;
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
    const vx = b.x0 + x, vy = b.y0 + y;
    const allRock = rockT(vx - 1, vy - 1) && rockT(vx, vy - 1) && rockT(vx - 1, vy) && rockT(vx, vy);
    cap[y * VW + x] = allRock ? 1e9 : vh[vy * M + vx];
  }
  const S = ALP_STEIL, D = ALP_STEIL * Math.SQRT2;
  const relax = (k, kk, w) => { const v = cap[kk] + w; if (v < cap[k]) cap[k] = v; };
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
    const k = y * VW + x;
    if (x > 0) relax(k, k - 1, S);
    if (y > 0) { relax(k, k - VW, S); if (x > 0) relax(k, k - VW - 1, D); if (x < VW - 1) relax(k, k - VW + 1, D); }
  }
  for (let y = VH - 1; y >= 0; y--) for (let x = VW - 1; x >= 0; x--) {
    const k = y * VW + x;
    if (x < VW - 1) relax(k, k + 1, S);
    if (y < VH - 1) { relax(k, k + VW, S); if (x < VW - 1) relax(k, k + VW + 1, D); if (x > 0) relax(k, k + VW - 1, D); }
  }
  let top = HMAX + 16;
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
    const kk = (b.y0 + y) * M + b.x0 + x;
    if (cap[y * VW + x] < vh[kk]) vh[kk] = cap[y * VW + x];
    if (vh[kk] > top) top = vh[kk];
  }
  W.hTop = Math.ceil(top);
}
// Felsfelder für wallStatic (bleiben nach der Erzeugung, auch wenn W.solid fort ist)
function collectAlpRock(W) {
  const b = W._alpBox, N = W.N, out = [];
  if (!b) return null;
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
    const i = y * N + x;
    if (W.solid[i] === 2 && W.tiles[i] === T.HILLS) out.push(i);
  }
  return Int32Array.from(out);
}

// Höhen an den Kachelecken: Wasser liegt auf 0, Land steigt mit der Erhebung an
function computeHeights(W) {
  const N = W.N, M = N + 1;
  // Höhen in 16 Bit (Electron 45 kennt Float16Array): genau genug für höchstens HMAX Bildpunkte, halber Speicher
  const vh = new (typeof Float16Array === 'function' ? Float16Array : Float32Array)(M * M), vwater = new Uint8Array(M * M);
  const nD = makeNoise(W.seed * 11 + 3);
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) {
    let s = 0, n = 0, water = false, rc = 0;
    for (let dy = -1; dy <= 0; dy++) for (let dx = -1; dx <= 0; dx++) {
      const tx = x + dx, ty = y + dy;
      if (tx < 0 || ty < 0 || tx >= N || ty >= N) continue;
      const i = ty * N + tx;
      if (W.tiles[i] === T.WATER || W.tiles[i] === T.BRIDGE) water = true;
      if (W.solid[i] === 2) rc++;
      s += W.elev[i]; n++;
    }
    const k = y * M + x;
    if (water) { vh[k] = 0; vwater[k] = 1; continue; }
    const e = n ? s / n : 0.4;
    const t = Math.max(0, Math.min(1, (e - 0.36) / 0.42));
    // Grundform plus Kuppen und Rücken im Hügelland
    const hill = Math.max(0, Math.min(1, (e - 0.52) / 0.16));
    const bumps = hill > 0 ? (fbm(nD, x / 5.5, y / 5.5, 3) - 0.5) * 58 * hill : 0;
    const h = Math.min(HMAX + 16, Math.max(1, Math.pow(t, 1.4) * HMAX * 0.8 + bumps + 2 + (hash2(x, y, 4242) - 0.5) * 0.8));
    // Hochalpen (markHighAlps): Fels und Firn ragen weit über das übrige Land
    vh[k] = rc && e > ALP_E ? Math.min(ALP_HMAX, h + (e - ALP_E) * 300 * rc / 4) : h;
  }
  // Kleine Hügel im Flachland: sanfte Kuppen abseits von Orten, Höfen und Gebäuden
  const busy = new Uint8Array(N * N);
  const markBusy = (cx, cy, r) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if (x >= 0 && y >= 0 && x < N && y < N) busy[y * N + x] = 1;
  };
  for (const s of W.sites) markBusy(s.x, s.y, s.clear + 5);
  for (const f of W.farms) markBusy(f.x, f.y, 4);
  for (const c of W.camps || []) markBusy(c.x, c.y, 2.5);
  for (const b of W.buildings) markBusy(b.x, b.y, Math.max(b.wx || 0.6, b.wy || 0.6) / 2 + 1.2);
  const rk = mulberry32((W.seed ^ 0x51ED) >>> 0);
  let knolls = 0;
  for (let k = 0; k < 4000 * MAP_AREA && knolls < 320 * MAP_AREA; k++) {
    const x = 4 + Math.floor(rk() * (N - 8)), y = 4 + Math.floor(rk() * (N - 8));
    const t0 = W.tiles[y * N + x];
    if ((t0 !== T.GRASS && t0 !== T.FOREST && t0 !== T.FIELD) || W.elev[y * N + x] > 0.55) continue;
    const r = 2 + rk() * 2.6, hh = 13 + rk() * 16;
    let free = true;
    for (let yy = Math.floor(y - r); yy <= y + r && free; yy++) for (let xx = Math.floor(x - r); xx <= x + r; xx++) {
      const ii = yy * N + xx;
      if (busy[ii] || W.tiles[ii] === T.WATER || W.tiles[ii] === T.BRIDGE) { free = false; break; }
    }
    if (!free) continue;
    knolls++;
    if (!W.knollAt) W.knollAt = { x: x + 0.5, y: y + 0.5 };
    if (!W.knollAt2 && t0 === T.GRASS) W.knollAt2 = { x: x + 0.5, y: y + 0.5 };
    for (let vy = Math.floor(y - r); vy <= y + r + 1; vy++) for (let vx = Math.floor(x - r); vx <= x + r + 1; vx++) {
      if (vx < 0 || vy < 0 || vx >= M || vy >= M) continue;
      const kk = vy * M + vx;
      if (vwater[kk]) continue;
      const d = Math.hypot(vx - x - 0.5, vy - y - 0.5) / r;
      if (d < 1) vh[kk] += hh * (0.5 + 0.5 * Math.cos(d * Math.PI));
    }
  }
  W.knolls = knolls;
  // Ufer abflachen: je näher am Wasser, desto niedriger (keine senkrechten Uferwände). Ab 7 Ecken Abstand ist die
  // Höhe ohnehin nicht mehr begrenzt: Die Suche beginnt nur an Wasserecken am Ufer und hört dort auf.
  const DMAX = 7, dist = new Uint8Array(M * M).fill(255);
  let queue = [];
  for (let k = 0; k < M * M; k++) {
    if (!vwater[k]) continue;
    dist[k] = 0;
    const x = k % M, y = (k / M) | 0;
    if ((x > 0 && !vwater[k - 1]) || (x < M - 1 && !vwater[k + 1]) || (y > 0 && !vwater[k - M]) || (y < M - 1 && !vwater[k + M])) queue.push(k);
  }
  for (let dd = 1; dd <= DMAX && queue.length; dd++) {
    const next = [];
    for (const k of queue) {
      const x = k % M, y = (k / M) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= M || ny >= M) continue;
        const nk = ny * M + nx;
        if (dist[nk] !== 255) continue;
        dist[nk] = dd;
        next.push(nk);
        vh[nk] = Math.min(vh[nk], 3 + dd * 11);
      }
    }
    queue = next;
  }
  W.M = M; W.vh = vh; W.vwater = vwater;
  if (W._alpBox) alpSlopes(W, vh);
}

// Orte stehen auf ebenem Grund, Burgen etwas erhöht
function flattenSites(W) {
  const M = W.M;
  for (const s of W.sites) {
    const c = [s.ty * M + s.tx, s.ty * M + s.tx + 1, (s.ty + 1) * M + s.tx, (s.ty + 1) * M + s.tx + 1];
    let target = c.reduce((a, i) => a + W.vh[i], 0) / 4;
    if (s.type === 'spieler' || s.type === 'burg') target += 9;
    target = Math.min(target, HMAX + 16);
    const r = s.clear + 4;
    for (let vy = s.ty - r; vy <= s.ty + r + 1; vy++) for (let vx = s.tx - r; vx <= s.tx + r + 1; vx++) {
      if (vx < 0 || vy < 0 || vx >= M || vy >= M) continue;
      const i = vy * M + vx;
      if (W.vwater[i]) continue;
      const d = Math.hypot(vx - s.x, vy - s.y);
      const w = Math.max(0, Math.min(1, (d - (s.clear - 1)) / 3.5));
      W.vh[i] = target * (1 - w) + W.vh[i] * w;
    }
  }
}

function countAround(W, cx, cy, r, type) {
  let n = 0;
  for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
    const x = cx + ox, y = cy + oy;
    if (x < 0 || y < 0 || x >= W.N || y >= W.N) { if (type === T.WATER) n++; continue; }
    if (ox * ox + oy * oy > r * r) continue;
    if (W.tiles[y * W.N + x] === type) n++;
  }
  return n;
}

// Nächstes Wasserfeld (Abstand in Kacheln) im Umkreis r, sonst Infinity
function waterDist(W, cx, cy, r) {
  let best = Infinity;
  for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
    const x = cx + ox, y = cy + oy;
    if (x < 0 || y < 0 || x >= W.N || y >= W.N) continue;
    if (W.tiles[y * W.N + x] === T.WATER) best = Math.min(best, Math.hypot(ox, oy));
  }
  return best;
}

// Mindestabstand zweier Orte: die eigene Burg braucht Platz, Lager kommen mit wenig aus
function siteGap(a, b) {
  const lager = a.type === 'lager' || b.type === 'lager';
  // Die eigene Burg und die Sitzburgen der Mitspieler brauchen Platz für ihre Bauplätze
  if (a.type === 'spieler' || b.type === 'spieler') return lager ? 30 : 44;
  if (a.plotSeat || b.plotSeat) return lager ? 18 : 26;
  if (lager) return 16;
  return a.clear + b.clear + 2;
}

// Größe eines Ortes in Feldern (Radius): Großstädte füllen mehrere Bildschirme. Seit 0.8.34 sind die Städte gut
// doppelt so groß in der Fläche (Faktor 1,6 statt 1,15 auf cityR); die Schwellen in planCity sind mitgewachsen.
// Dörfer, Märkte, Burgen und Abteien sind weitläufig angelegt: Zwischen den Häusern liegen Gärten und Wege.
const SPREAD = { markt: 1.3, dorf: 1.3, burg: 1.3, abtei: 1.3 };
function siteRadius(def) {
  if (def.type === 'stadt') return Math.round((def.cityR || 13) * 1.6);
  return Math.round(def.clear * (SPREAD[def.type] || 1)) + ({ markt: 2, dorf: 2, burg: 2, abtei: 1, halle: 1 }[def.type] || 0);
}

// Jeder Ort startet an seiner echten Lage und rückt bei Bedarf zur Seite (auf derselben Landmasse).
// Gruben und Einsiedeleien kommen zuletzt: Sie suchen sich einen entlegenen Platz in Wald und Hügeln,
// ein gutes Stück entfernt von Städten, Burgen und Dörfern.
const REMOTE = { mine: 1, einsiedelei: 1 };
const REMOTE_GAP = 17;
function placeSettlements(W, rng, alp = null) {
  const N = W.N;
  // Mehrspieler: keine Heimburg Ashcombe
  // Kleine Kampagne: nur England und Wales, und nichts nördlich der schottischen Grenze
  const defs = GEN_MP ? SETTLEMENTS.filter((d) => d.type !== 'spieler')
    : GEN_ENGLAND ? SETTLEMENTS.filter((d) => ENGLAND_REALMS.includes(d.realm) && !scotland(d.lon, d.lat)) : SETTLEMENTS;
  const order = defs.filter((d) => !REMOTE[d.type]).concat(defs.filter((d) => REMOTE[d.type]));
  for (const def0 of order) {
    const def = { ...def0, clear: siteRadius(def0) };
    // Mehrspieler: Burgen, die ein Mensch halten kann, brauchen Platz für Bauplätze
    if (GEN_SEATS.has(def.id) && def.type === 'burg') { def.plotSeat = true; def.clear = Math.max(def.clear, siteRadius({ type: 'burg', clear: 9 })); }
    const g = geoToTile(def.lon, def.lat);
    const gx = Math.floor(g.x), gy = Math.floor(g.y);
    const near = nearestWalkableTile(W, gx, gy);
    const home = W.landId[near.y * N + near.x];
    const margin = def.clear + 4;
    // Nur Orte in der Nähe können zu nah sein (siteGap höchstens 26 plus beide Radien, Suchradius bis 60)
    const nearSites = W.sites.filter((s) => Math.abs(s.tx - gx) < 140 && Math.abs(s.ty - gy) < 140);
    const tryFind = (strict, maxR) => {
      let best = null, bestScore = Infinity, bestR = -1;
      for (let r = 0; r <= maxR; r++) {
        if (best && r > bestR + 4) break;
        for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
          if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
          const x = gx + ox, y = gy + oy;
          if (x < margin || y < margin || x >= N - margin || y >= N - margin) continue;
          const i = y * N + x;
          if (W.tiles[i] === T.WATER || W.landId[i] !== home) continue;
          // Nicht im Fels der Hochalpen: Die Orte rücken ins Tal oder an den Rand des Gürtels
          if (alp && alpRockDist(alp, x, y) < def.clear + 3) continue;
          if (nearSites.some((s) => Math.hypot(s.tx - x, s.ty - y) < siteGap(s, def))) continue;
          const waterR = def.port ? (def.type === 'burg' || def.type === 'stadt' ? 5 : 4) : def.type === 'lager' ? 3 : def.type === 'stadt' || def.type === 'markt' ? 4 : Math.min(6, Math.max(4, def.clear - 2));
          if (countAround(W, x, y, waterR, T.WATER) > 0) continue;
          let score = Math.hypot(ox, oy);
          if (strict && def.port) {
            const dw = waterDist(W, x, y, 12);
            if (dw > 11) continue;
            score += dw * 0.5;
          }
          if (def.type === 'lager') {
            const f = countAround(W, x, y, 5, T.FOREST);
            if (strict && f < 24) continue;
            score += (70 - f) * 0.15;
          } else if (REMOTE[def.type]) {
            if (def.type === 'mine') score -= countAround(W, x, y, 4, T.HILLS) * 0.35;
            else score -= (countAround(W, x, y, 4, T.FOREST) + countAround(W, x, y, 4, T.HILLS)) * 0.12;
            // Abstand zum Rand des nächsten Ortes: je näher, desto schlechter
            let near = Infinity;
            for (const o of W.sites) if (!REMOTE[o.type] && o.type !== 'lager') near = Math.min(near, Math.hypot(o.tx - x, o.ty - y) - o.clear);
            if (near < REMOTE_GAP) { if (strict && near < 9) continue; score += (REMOTE_GAP - near) * 2.2; }
          } else {
            if (W.tiles[i] === T.HILLS) score += 3;
            score += countAround(W, x, y, 3, T.HILLS) * 0.3;
          }
          if (score < bestScore) { bestScore = score; best = { x, y }; bestR = r; }
        }
      }
      return best;
    };
    const best = tryFind(true, 34) || tryFind(false, 56) || near;
    W.sites.push({ ...def, tx: best.x, ty: best.y, x: best.x + 0.5, y: best.y + 0.5, land: home });
  }
  // Reihenfolge wie in der Liste, damit der Rest der Welt gleich erzeugt wird
  const rank = new Map(SETTLEMENTS.map((d, i) => [d.id, i]));
  W.sites.sort((a, b) => rank.get(a.id) - rank.get(b.id));
}

function nearestWalkableTile(W, tx, ty) {
  const N = W.N;
  for (let r = 0; r < N; r++) {
    for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      if (Math.max(Math.abs(ox), Math.abs(oy)) !== r) continue;
      const x = tx + ox, y = ty + oy;
      if (x >= 0 && y >= 0 && x < N && y < N && W.tiles[y * N + x] !== T.WATER) return { x, y };
    }
  }
  return { x: tx, y: ty };
}

function clearAround(W, s) {
  const N = W.N, r = s.clear;
  for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
    const x = s.tx + ox, y = s.ty + oy;
    if (x < 0 || y < 0 || x >= N || y >= N) continue;
    const d = Math.hypot(ox, oy);
    if (d > r + 0.3) continue;
    const i = y * N + x;
    const t = W.tiles[i];
    if (t === T.WATER) {
      if (d < 3) W.tiles[i] = T.GRASS;    // Kern immer trocken
      continue;
    }
    if (s.type === 'lager' || s.type === 'einsiedelei') { if (d <= 2.5) W.tiles[i] = T.GRASS; continue; }
    if (t === T.FOREST || t === T.HILLS || t === T.SAND) W.tiles[i] = T.GRASS;
  }
}

function addShores(W) {
  const N = W.N, tl = W.tiles;
  const out = new Uint8Array(tl);
  for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
    const i = y * N + x;
    if (tl[i] !== T.GRASS) continue;
    if (tl[i - 1] === T.WATER || tl[i + 1] === T.WATER || tl[i - N] === T.WATER || tl[i + N] === T.WATER) out[i] = T.SAND;
  }
  W.tiles.set(out);
}

// Ummauerte Orte: WALLED sagt, wie weit südlich der Mitte die Straße ankommt, HOF die halbe Breite des Vierecks
// (Hof samt Mauer), in dem keine Straße laufen soll. Ashcombe hält bis zum äußeren Ring der größten Burg (Festung mit
// Vorburg, plots.js) alles frei (seit 0.8.52): Keine Straße läuft mehr an der Palisade entlang oder durch sie hindurch,
// nur die Zufahrt führt geradeaus durch die Tore bis zum Bergfried.
const WALLED = { spieler: 20, burg: 7, halle: 5 };
const HOF = { spieler: 19, burg: 6, halle: 4 };

function roadPoint(s) {
  // Ummauerte Orte werden über das Tor im Süden angefahren, sonst die Ortsmitte
  if (WALLED[s.type]) return { x: s.tx, y: s.ty + WALLED[s.type] };
  return { x: s.tx, y: s.ty };
}

// Straßenkosten: Meer ist unpassierbar, über Flüsse führen Brücken
// In Städten (planCity, W._cityBlock): die Mauer gesperrt, die Blöcke zwischen den Hauptstraßen teuer
const ROAD_COST = { [T.ROAD]: 0.35, [T.BRIDGE]: 0.35, [T.GRASS]: 1, [T.SAND]: 1.3, [T.FIELD]: 1.5, [T.FOREST]: 2.6, [T.HILLS]: 3.2, [T.WATER]: 14 };
function makeRoadCost(W, yard, avoid) {
  const cb = W._cityBlock;
  return (i) => {
    if (W.sea[i]) return 1e9;
    if (W.solid && W.solid[i] === 2) return 1e9;
    if (cb && cb[i] === 2) return 1e9;
    if (yard && yard[i]) return 60;
    if (avoid && avoid[i]) return 40;
    const c = ROAD_COST[W.tiles[i]] ?? 1;
    return cb && cb[i] ? c + 8 : c;
  };
}

function paveRoad(W, idx) {
  for (const i of idx) W.tiles[i] = W.tiles[i] === T.WATER || W.tiles[i] === T.BRIDGE ? T.BRIDGE : T.ROAD;
}

// Knotenorte (seit 0.8.52): Eine Stadt, ein Markt oder eine Burg hat Straßen in mehrere Richtungen, jedes Dorf
// mindestens zwei. Bis dahin hingen Danzig, Posen oder Paris nur an einer einzigen Straße (Spannbaum). Gewählt wird je
// Ort der nächste Nachbar in einer Richtung, in die noch keine Straße führt; ein Knotenort zieht seine Straßen lieber
// zu Orten von Gewicht als ins nächste Dorf.
const KNOTEN = { stadt: 5, markt: 4, burg: 3, spieler: 3, abtei: 2, halle: 2, dorf: 2 };
const KNOTEN_RANG = { stadt: 0, markt: 1, burg: 2, spieler: 2, abtei: 3, halle: 3, dorf: 4 };
function knotWinkel(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return Math.abs(a); }
export function knotenWunsch(s) { return s.klein ? 2 : KNOTEN[s.type] || 0; }
function knotenKanten(sites, base) {
  const key = (a, b) => (a.id < b.id ? a.id + '|' + b.id : b.id + '|' + a.id);
  const paar = new Set(base.map((e) => key(e.a, e.b)));
  const dirs = new Map(sites.map((s) => [s.id, []]));
  const add = (a, b) => { dirs.get(a.id).push(Math.atan2(b.ty - a.ty, b.tx - a.tx)); dirs.get(b.id).push(Math.atan2(a.ty - b.ty, a.tx - b.tx)); };
  for (const e of base) add(e.a, e.b);
  // Raster für die Nachbarsuche
  const C = 64 * MAP_S, grid = new Map();
  for (const s of sites) { const k = ((s.tx / C) | 0) * 4096 + ((s.ty / C) | 0); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); }
  const rank = (s) => (s.klein ? 9 : KNOTEN_RANG[s.type] ?? 5);
  const order = sites.slice().sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1));
  const out = [];
  for (const s of order) {
    const want = knotenWunsch(s), ds = dirs.get(s.id);
    if (ds.length >= want) continue;
    const R = (s.klein ? 22 : 36) * GEO_SCALE, cr = Math.ceil(R / C), cx = (s.tx / C) | 0, cy = (s.ty / C) | 0;
    const cand = [];
    for (let gy = cy - cr; gy <= cy + cr; gy++) for (let gx = cx - cr; gx <= cx + cr; gx++) for (const t of grid.get(gx * 4096 + gy) || []) {
      if (t === s) continue;
      const d = Math.hypot(t.tx - s.tx, t.ty - s.ty);
      if (d <= R) cand.push({ t, d, w: d * (!s.klein && t.klein ? 1.6 : 1) });
    }
    cand.sort((p, q) => p.w - q.w || (p.t.id < q.t.id ? -1 : 1));
    for (const c of cand) {
      if (ds.length >= want) break;
      const t = c.t;
      if (paar.has(key(s, t))) continue;
      const a = Math.atan2(t.ty - s.ty, t.tx - s.tx);
      if (ds.some((b) => knotWinkel(a - b) < Math.PI / 4)) continue;
      // nicht dicht neben einer Straße, die schon am Ziel ankommt
      const at = Math.atan2(s.ty - t.ty, s.tx - t.tx);
      if (dirs.get(t.id).some((b) => knotWinkel(at - b) < Math.PI / 6)) continue;
      paar.add(key(s, t)); add(s, t); out.push({ a: s, b: t, d: c.d });
    }
  }
  return out;
}

function buildRoads(W) {
  const N = W.N;
  // Je Landmasse ein minimaler Spannbaum (Prim) plus ein paar Querverbindungen
  const byLand = new Map();
  for (const s of W.sites) {
    if (s.type === 'lager' || REMOTE[s.type]) continue;
    if (!byLand.has(s.land)) byLand.set(s.land, []);
    byLand.get(s.land).push(s);
  }
  const edges = [];
  for (const sites of byLand.values()) {
    if (sites.length < 2) continue;
    // Prim mit der besten Verbindung je Ort: n² statt n³ (seit den Dörfern in den Lücken gut 4000 Orte)
    const n = sites.length, own = [], inT = new Uint8Array(n), bestD = new Float64Array(n), bestA = new Int32Array(n);
    inT[0] = 1;
    for (let j = 1; j < n; j++) { bestD[j] = Math.hypot(sites[0].tx - sites[j].tx, sites[0].ty - sites[j].ty); bestA[j] = 0; }
    for (let k = 1; k < n; k++) {
      let b = -1;
      for (let j = 0; j < n; j++) if (!inT[j] && (b < 0 || bestD[j] < bestD[b])) b = j;
      own.push({ a: sites[bestA[b]], b: sites[b], d: bestD[b] });
      inT[b] = 1;
      const sb = sites[b];
      for (let j = 0; j < n; j++) if (!inT[j]) { const d = Math.hypot(sb.tx - sites[j].tx, sb.ty - sites[j].ty); if (d < bestD[j]) { bestD[j] = d; bestA[j] = b; } }
    }
    const paar = new Set(own.map((e) => e.a.id < e.b.id ? e.a.id + '|' + e.b.id : e.b.id + '|' + e.a.id));
    const extra = [], weit = 58 * GEO_SCALE;
    for (const a of sites) for (const b of sites) {
      if (a.id >= b.id || Math.abs(a.tx - b.tx) >= weit || Math.abs(a.ty - b.ty) >= weit || paar.has(a.id + '|' + b.id)) continue;
      const d = Math.hypot(a.tx - b.tx, a.ty - b.ty);
      if (d < weit) extra.push({ a, b, d });
    }
    extra.sort((p, q) => p.d - q.d);
    // Querverbindungen wie bisher je großem Ort; zwischen zwei kleinen Dörfern (doerfer.js) nur wenige Feldwege
    const klein = sites.filter((s) => s.klein).length, gross = sites.length - klein;
    const quer = extra.filter((e) => !e.a.klein && !e.b.klein).slice(0, Math.round(gross / 3));
    const feld = extra.filter((e) => e.a.klein || e.b.klein).slice(0, Math.round(klein / 12));
    edges.push(...own, ...quer, ...feld);
    edges.push(...knotenKanten(sites, [...own, ...quer, ...feld]));
  }

  // Innenhöfe ummauerter Orte sind für Straßen tabu
  const yard = new Uint8Array(N * N);
  for (const s of W.sites) {
    const h = HOF[s.type];
    if (!h) continue;
    for (let oy = -h; oy <= h; oy++) for (let ox = -h; ox <= h; ox++) {
      const x = s.tx + ox, y = s.ty + oy;
      if (x >= 0 && y >= 0 && x < N && y < N) yard[y * N + x] = 1;
    }
  }
  // Um Gruben und Einsiedeleien machen die Straßen einen Bogen
  const avoid = new Uint8Array(N * N);
  for (const s of W.sites) {
    if (!REMOTE[s.type]) continue;
    for (let oy = -8; oy <= 8; oy++) for (let ox = -8; ox <= 8; ox++) {
      const x = s.tx + ox, y = s.ty + oy;
      if (x >= 0 && y >= 0 && x < N && y < N && ox * ox + oy * oy <= 64) avoid[y * N + x] = 1;
    }
  }
  const roadCost = makeRoadCost(W, yard, avoid);
  edges.sort((p, q) => p.d - q.d);
  for (const e of edges) {
    const pa = roadPoint(e.a), pb = roadPoint(e.b);
    const idx = astar(N, pa.x, pa.y, pb.x, pb.y, roadCost, { diag: false, maxIter: 600000 * MAP_S, hMul: 0.6 });
    if (!idx) continue;
    paveRoad(W, idx);
    W.roads.push([e.a.id, e.b.id]);
    W.roadPaths.push({ a: e.a.id, b: e.b.id, idx: Int32Array.from(idx) });
  }
  // Zufahrt durch das Tor bis in den Hof
  for (const s of W.sites) {
    const r = WALLED[s.type];
    if (!r) continue;
    for (let k = 0; k <= r; k++) {
      const i = (s.ty + k) * N + s.tx;
      W.tiles[i] = W.tiles[i] === T.WATER ? T.BRIDGE : T.ROAD;
    }
  }

  // Lager der Waldleute, Gruben und Einsiedeleien: sicherstellen, dass sie erreichbar sind (Brücke, wenn nötig)
  for (const camp of W.sites.filter((s) => s.type === 'lager' || REMOTE[s.type])) {
    let nearest = null;
    for (const s of byLand.get(camp.land) || []) {
      const d = Math.hypot(s.tx - camp.tx, s.ty - camp.ty);
      if (!nearest || d < nearest.d) nearest = { s, d };
    }
    if (!nearest) continue;
    const walk = (i) => (W.tiles[i] === T.WATER || W.solid[i] === 2 ? 1e9 : TERRAIN_COST[W.tiles[i]]);
    const ok = astar(N, camp.tx, camp.ty, nearest.s.tx, nearest.s.ty, walk, { maxIter: 250000, hMul: 0.6 });
    if (!ok) {
      const idx = astar(N, camp.tx, camp.ty, nearest.s.tx, nearest.s.ty, roadCost, { diag: false, maxIter: 400000, hMul: 0.45 });
      if (idx) for (const i of idx) if (W.tiles[i] === T.WATER) W.tiles[i] = T.BRIDGE;
    }
  }
}

// Neue Straße im laufenden Spiel (strassen.js): wie beim Erzeugen, aber um Häuser und Mauern herum. Bestehende Brücken
// und Straßen nimmt der Weg gern mit; über einen Fluss schlägt der Bautrupp eine Brücke (teuer, also lieber an der
// schmalsten Stelle), eine Furt auf dem Weg wird zur Brücke. Übers Meer und über Seen (lange Brücken) geht es nicht.
// Felder des Wegs oder null.
export const BRUECKE_MAX = 8;
export function brueckenFelder(W, idx) { return idx.filter((i) => (W.tiles[i] === T.WATER && !W.sea[i]) || (W.tiles[i] === T.BRIDGE && W.ford && W.ford[i])).length; }
export function strassePlanen(W, a, b) {
  const N = W.N;
  if (!W._strasseMeiden) {
    const yard = new Set(), avoid = new Set();
    for (const s of W.sites) {
      const h = HOF[s.type];
      if (h) for (let oy = -h; oy <= h; oy++) for (let ox = -h; ox <= h; ox++) yard.add((s.ty + oy) * N + s.tx + ox);
      if (REMOTE[s.type]) for (let oy = -8; oy <= 8; oy++) for (let ox = -8; ox <= 8; ox++) if (ox * ox + oy * oy <= 64) avoid.add((s.ty + oy) * N + s.tx + ox);
    }
    W._strasseMeiden = { yard, avoid };
  }
  const { yard, avoid } = W._strasseMeiden;
  const cost = (i) => {
    const t = W.tiles[i];
    if (W.sea[i]) return 1e9;
    if (t === T.WATER) return 24;
    if (t !== T.ROAD && t !== T.BRIDGE && !isWalkable(W, (i % N) + 0.5, ((i / N) | 0) + 0.5)) return 1e9;
    if (yard.has(i)) return 60;
    if (avoid.has(i)) return 40;
    return t === T.FIELD ? 4 : t === T.FOREST ? 3.4 : ROAD_COST[t] ?? 1;
  };
  const pa = roadPoint(a), pb = roadPoint(b);
  const idx = astar(N, pa.x, pa.y, pb.x, pb.y, cost, { diag: false, maxIter: 500000, hMul: 0.6 });
  if (!idx) return null;
  let lauf = 0;
  for (const i of idx) {
    if (cost(i) >= 1e9) return null;
    lauf = W.tiles[i] === T.WATER ? lauf + 1 : 0;
    if (lauf > BRUECKE_MAX) return null;
  }
  return idx;
}
// Ein Feld der neuen Straße legen: Wasser wird Brücke, eine Furt wird zur Brücke ausgebaut, sonst Straße
export function strassenFeld(W, i) {
  const t = W.tiles[i];
  if (t === T.WATER) { if (W.sea[i]) return; W.tiles[i] = T.BRIDGE; if (W.ford) W.ford[i] = 0; }
  else if (t === T.BRIDGE) { if (W.ford && W.ford[i]) { W.ford[i] = 0; if (W.extraCost) W.extraCost[i] = Math.max(0, W.extraCost[i] - 5); } }
  else W.tiles[i] = T.ROAD;
}
export function strasseLegen(W, a, b, idx) {
  for (const i of idx) strassenFeld(W, i);
  W.roads.push([a.id, b.id]);
  W.roadPaths.push({ a: a.id, b: b.id, idx: Int32Array.from(idx), neu: true });
  W._roadGraph = null; W._roadSitesByLand = null;
  W.roadsVer = (W.roadsVer || 0) + 1;
}

// Häfen: ein Liegeplatz im Wasser, ein Kai an Land und ein Weg vom Ort dorthin
function placeDocks(W) {
  const N = W.N;
  const water = (x, y) => x >= 0 && y >= 0 && x < N && y < N && W.tiles[y * N + x] === T.WATER;
  for (const s of W.sites) {
    if (!s.port) continue;
    let best = null;
    const cands = [];
    const minR = ({ spieler: 6, burg: 6, halle: 5 }[s.type] || 3) + 2.5;
    for (let y = s.ty - 15; y <= s.ty + 15; y++) for (let x = s.tx - 15; x <= s.tx + 15; x++) {
      if (!water(x, y) || Math.hypot(x - s.tx, y - s.ty) < minR) continue;
      let n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && water(x + dx, y + dy)) n++;
      if (n < 6) continue;
      // Kai: Landfeld direkt neben dem Liegeplatz
      let quay = null;
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const qx = x + dx * 2, qy = y + dy * 2;
        if (qx < 1 || qy < 1 || qx >= N - 1 || qy >= N - 1) continue;
        const t = W.tiles[qy * N + qx];
        if (t !== T.WATER && t !== T.BRIDGE && W.landId[qy * N + qx] === s.land) {
          if (!quay || Math.hypot(qx - s.tx, qy - s.ty) < Math.hypot(quay.x - s.tx, quay.y - s.ty)) quay = { x: qx, y: qy, dx, dy };
        }
      }
      if (!quay) continue;
      const d = Math.hypot(x - s.tx, y - s.ty) + (W.sea[y * N + x] ? 0 : 1.5);
      cands.push({ x, y, d, quay });
      if (!best || d < best.d) best = { x, y, d, quay };
    }
    if (!best) { s.port = false; continue; }
    // Hafenviertel: Je nach Größe des Orts mehrere Liegeplätze nebeneinander am Ufer, jeder mit Steg und Kogge. Der
    // erste (nächste) ist der Hafen für Fähren und Koggen (s.dock, s.quay), die anderen liegen mindestens 4 Felder weiter.
    const want = BERTHS[s.type] || 1;
    cands.sort((a, b2) => a.d - b2.d);
    const chosen = [best];
    for (const c of cands) {
      if (chosen.length >= want) break;
      if (c.d > best.d + 9) break;
      if (chosen.some((o) => Math.hypot(o.x - c.x, o.y - c.y) < 4 || Math.hypot(o.quay.x - c.quay.x, o.quay.y - c.quay.y) < 3)) continue;
      chosen.push(c);
    }
    s.berths = [];
    chosen.forEach((c, k) => {
      const q = c.quay;
      // Steg vom Kai zum Liegeplatz
      const sx = q.x - q.dx, sy = q.y - q.dy;
      if (W.tiles[sy * N + sx] === T.WATER) W.tiles[sy * N + sx] = T.BRIDGE;
      const berth = { dock: { x: c.x + 0.5, y: c.y + 0.5 }, quay: { x: q.x + 0.5, y: q.y + 0.5 }, dir: Math.atan2(c.y - q.y, c.x - q.x) };
      s.berths.push(berth);
      if (k === 0) { s.dock = berth.dock; s.quay = berth.quay; }
      // Weg vom Ort zum Kai: zum ersten Liegeplatz vom Ort aus, zu den anderen vom ersten Kai aus
      const rp = k === 0 ? roadPoint(s) : { x: chosen[0].quay.x, y: chosen[0].quay.y };
      const idx = astar(N, rp.x, rp.y, q.x, q.y, makeRoadCost(W, null), { diag: false, maxIter: 40000, hMul: 0.5 });
      if (idx) paveRoad(W, idx.filter((i) => W.tiles[i] !== T.WATER));
      W.buildings.push({ kind: 'ship', x: berth.dock.x, y: berth.dock.y, site: s.id, dir: berth.dir, noCost: true });
    });
  }
}
// Liegeplätze je Hafen nach Art des Orts
const BERTHS = { stadt: 4, markt: 3, burg: 2, dorf: 2, abtei: 1 };

// Halbmesser der Palisade um eine sächsische Halle
const PALISADE_R = 4.5;
function addFields(W, s, rng) {
  const n = { dorf: 4, halle: 3, abtei: 3, spieler: 3, stadt: 3, markt: 2, burg: 2 }[s.type] || 0;
  const N = W.N;
  // Äcker bleiben außerhalb der Palisade (mit einem Streifen Platz davor)
  const keepR = s.type === 'halle' ? PALISADE_R + 1.4 : 0;
  for (let k = 0; k < n; k++) {
    const a = rng() * Math.PI * 2;
    // Ashcombe: vor dem äußeren Ring der größten Burg, damit die Bauplätze davor Raum haben
    const r = (s.type === 'spieler' ? 21 : s.plotSeat ? 11 : s.cityPlan ? s.clear + 1.5 : 5.5) + rng() * 3;
    const cx = Math.floor(s.x + Math.cos(a) * r), cy = Math.floor(s.y + Math.sin(a) * r);
    const w = 2 + Math.floor(rng() * 3), h = 2 + Math.floor(rng() * 2);
    for (let y = cy; y < cy + h; y++) for (let x = cx; x < cx + w; x++) {
      if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
      const i = y * N + x;
      if (keepR && Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) < keepR) continue;
      if (s.cityPlan && cityInside(s, x + 0.5, y + 0.5, -2)) continue;
      if (W.tiles[i] === T.GRASS) W.tiles[i] = T.FIELD;
    }
  }
}

function markCost(W, b) {
  const N = W.N;
  const x0 = Math.floor(b.x - b.wx / 2 + 0.1), x1 = Math.floor(b.x + b.wx / 2 - 0.1);
  const y0 = Math.floor(b.y - b.wy / 2 + 0.1), y1 = Math.floor(b.y + b.wy / 2 - 0.1);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (x >= 0 && y >= 0 && x < N && y < N) W.extraCost[y * N + x] = 24;
  }
}

// Raster der Gebäude für freeSpot (8 × 8 Felder je Zelle). Während der Erzeugung wächst die Liste nur; wird sie ersetzt
// oder kürzer, entsteht das Raster neu. Ohne Raster prüfte jeder Platz alle Gebäude der Welt (mit Frankreich über 12 000).
const BGRID = 8;
function buildingGrid(W) {
  let g = W._bgrid;
  if (!g || g.list !== W.buildings || g.n > W.buildings.length) g = W._bgrid = { list: W.buildings, n: 0, cells: new Map(), maxHalf: 0 };
  for (; g.n < W.buildings.length; g.n++) {
    const b = W.buildings[g.n];
    const k = Math.floor(b.x / BGRID) * 4096 + Math.floor(b.y / BGRID);
    let c = g.cells.get(k);
    if (!c) g.cells.set(k, (c = []));
    c.push(b);
    g.maxHalf = Math.max(g.maxHalf, (b.wx || 0) / 2 + 0.9, (b.wy || 0) / 2 + 0.9);
  }
  return g;
}
function freeSpot(W, x, y, minGap) {
  const N = W.N;
  const i = Math.floor(y) * N + Math.floor(x);
  if (x < 2 || y < 2 || x > N - 2 || y > N - 2) return false;
  const t = W.tiles[i];
  if (t === T.WATER || t === T.ROAD || t === T.BRIDGE || t === T.FIELD) return false;
  if (solidNear(W, x, y, Math.min(0.95, minGap), Math.min(0.95, minGap))) return false;
  const g = buildingGrid(W), R = Math.max(minGap, g.maxHalf);
  for (let cx = Math.floor((x - R) / BGRID); cx <= Math.floor((x + R) / BGRID); cx++) for (let cy = Math.floor((y - R) / BGRID); cy <= Math.floor((y + R) / BGRID); cy++) {
    const c = g.cells.get(cx * 4096 + cy);
    if (!c) continue;
    for (const b of c) {
      const gx = Math.max(minGap, (b.wx || 0) / 2 + 0.9), gy = Math.max(minGap, (b.wy || 0) / 2 + 0.9);
      if (Math.abs(b.x - x) < gx && Math.abs(b.y - y) < gy) return false;
    }
  }
  return true;
}

// Ist eine Grundfläche frei von Wasser, Straßen und anderen Gebäuden?
// Feste Felder (Stadtmauer, Friedhof) in einem Rechteck um (x, y)?
function solidNear(W, x, y, rx, ry) {
  const N = W.N;
  for (let ty = Math.floor(y - ry); ty <= Math.floor(y + ry); ty++) for (let tx = Math.floor(x - rx); tx <= Math.floor(x + rx); tx++) {
    if (tx >= 0 && ty >= 0 && tx < N && ty < N && W.solid[ty * N + tx]) return true;
  }
  return false;
}
function markSolid(W, x, y, wx, wy) {
  const N = W.N;
  for (let ty = Math.floor(y - wy / 2); ty <= Math.floor(y + wy / 2); ty++) for (let tx = Math.floor(x - wx / 2); tx <= Math.floor(x + wx / 2); tx++) {
    if (tx >= 0 && ty >= 0 && tx < N && ty < N) W.solid[ty * N + tx] = 1;
  }
}

function footprintFree(W, x, y, wx, wy, margin = 0.4) {
  const N = W.N;
  if (solidNear(W, x, y, wx / 2 + margin, wy / 2 + margin)) return false;
  for (let ty = Math.floor(y - wy / 2 - margin); ty <= Math.floor(y + wy / 2 + margin); ty++) {
    for (let tx = Math.floor(x - wx / 2 - margin); tx <= Math.floor(x + wx / 2 + margin); tx++) {
      if (tx < 2 || ty < 2 || tx >= N - 2 || ty >= N - 2) return false;
      const t = W.tiles[ty * N + tx];
      if (t === T.WATER || t === T.ROAD || t === T.BRIDGE) return false;
    }
  }
  const g = buildingGrid(W), R = g.maxHalf + Math.max(wx, wy) / 2 + margin;
  for (let cx = Math.floor((x - R) / BGRID); cx <= Math.floor((x + R) / BGRID); cx++) for (let cy = Math.floor((y - R) / BGRID); cy <= Math.floor((y + R) / BGRID); cy++) {
    const c = g.cells.get(cx * 4096 + cy);
    if (!c) continue;
    for (const b of c) {
      if (Math.abs(b.x - x) < ((b.wx || 0.6) + wx) / 2 + margin && Math.abs(b.y - y) < ((b.wy || 0.6) + wy) / 2 + margin) return false;
    }
  }
  return true;
}

const TAVERN_SIGNS = ['krug', 'krone', 'hirsch', 'eber', 'schwan'];
const TAVERN_NAMES = ['Zum Goldenen Krug', 'Zur Krone', 'Zum Weißen Hirsch', 'Zum Blauen Eber', 'Zum Schwan', 'Zum Roten Löwen', 'Zur Glocke', 'Zum Pilger'];

// Dorfkirchen (seit 0.8.47): Dörfer, Marktflecken, Burgdörfer und die Halle bekommen ihre Kirche nach Landesart (render.js
// churchSprite: dorfkirche_<art>), gut die Hälfte der Weiler in den Lücken eine Kapelle (kapelle_<art>). Gesetzt nach allen
// Häusern und mit eigenem Zufall je Ort: Die übrige Welt und die Nummern der Häuser (Spielstände) bleiben, wie sie waren.
// Abstand zu den Häusern, damit keine Tür zugestellt wird; nicht auf Acker, Ufersand oder Wasser, bei der Halle außerhalb
// der Palisade. In Ungarn eine Rundkirche (fast quadratische Grundfläche).
const DORFKIRCHE_ORTE = new Set(['dorf', 'markt', 'burg', 'halle']);
function placeVillageChurch(W, s, rng) {
  if (!DORFKIRCHE_ORTE.has(s.type) || s.plotSeat) return;
  if (s.type === 'dorf' && s.klein && rng() > 0.55) return;
  if (W.buildings.some((b) => b.site === s.id && (b.kind === 'church' || (b.kind === 'landmark' && b.lm === 'kathedrale')))) return;
  const kap = !!s.klein, rund = s.realm === 'hu', N = W.N;
  const groessen = kap ? (rund ? [[1.6, 1.35]] : [[1.8, 1.15], [1.5, 1.0]]) : rund ? [[2.3, 1.8], [2.0, 1.6]] : [[3.0, 1.4], [2.5, 1.15]];
  const r0 = s.type === 'burg' ? 7.2 : s.type === 'halle' ? 6.6 : s.type === 'markt' ? 4.2 : 3.4;
  const dir = rng() * Math.PI * 2, quer = rng() < 0.5;
  const boden = (x, y, wx, wy) => {
    for (let ty = Math.floor(y - wy / 2 - 0.3); ty <= Math.floor(y + wy / 2 + 0.3); ty++) for (let tx = Math.floor(x - wx / 2 - 0.3); tx <= Math.floor(x + wx / 2 + 0.3); tx++) {
      const t = W.tiles[ty * N + tx];
      if (t === T.FIELD || t === T.SAND || t === T.WATER) return false;
    }
    if (s.palisade) {
      const nx = Math.max(x - wx / 2, Math.min(s.x, x + wx / 2)), ny = Math.max(y - wy / 2, Math.min(s.y, y + wy / 2));
      if (Math.hypot(nx - s.x, ny - s.y) < s.palisade + 1.2) return false;
    }
    return true;
  };
  for (const [l, k] of groessen) for (const along of quer ? [false, true] : [true, false]) {
    const wx = along ? l : k, wy = along ? k : l;
    for (let r = r0; r <= r0 + 5; r += 0.5) {
      const n = Math.max(8, Math.round(r * 6));
      for (let i = 0; i < n; i++) {
        const a = dir + (i / n) * Math.PI * 2, x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
        if (!footprintFree(W, x, y, wx, wy, 0.9) || !boden(x, y, wx, wy)) continue;
        const b = { kind: 'church', x, y, wx, wy, h: kap ? 18 : 24, big: false, dorf: true, site: s.id };
        if (kap) b.kapelle = true;
        W.buildings.push(b);
        markCost(W, b);
        return;
      }
    }
  }
}

// Friedhof neben der Kirche (oder am Ortsrand), umzäunt, mit Steinkreuz
// Die kleinen Dörfer in den Lücken gehören zur Pfarre eines Nachbarortes und haben keinen eigenen Friedhof.
function churchesBySite(W) {
  const m = new Map();
  for (const b of W.buildings) if (b.site && !m.has(b.site) && (b.kind === 'church' || (b.kind === 'landmark' && b.lm === 'kathedrale'))) m.set(b.site, b);
  return m;
}
function placeCemetery(W, s, kirchen) {
  if (s.type === 'lager' || s.type === 'spieler' || s.type === 'mine' || s.type === 'einsiedelei' || s.plotSeat || s.klein) return;
  const church = kirchen ? kirchen.get(s.id) || null : W.buildings.find((b) => b.site === s.id && (b.kind === 'church' || (b.kind === 'landmark' && b.lm === 'kathedrale')));
  const pref = church ? { x: church.x + (church.wx || 2) / 2 + 1.6, y: church.y - 0.6 } : { x: s.x - 4.5, y: s.y - 2.5 };
  const wx = 2.6, wy = 2.0, N = W.N;
  // Abstand halten: zum Wasser mindestens anderthalb Felder (kein Zaun im Fluss), kein Ufersand und kein Acker unter
  // den Gräbern, und bei Hallen ganz außerhalb der Palisade
  const clearOf = (x, y) => {
    for (let ty = Math.floor(y - wy / 2 - 1.5); ty <= Math.floor(y + wy / 2 + 1.5); ty++) for (let tx = Math.floor(x - wx / 2 - 1.5); tx <= Math.floor(x + wx / 2 + 1.5); tx++) {
      if (tx < 0 || ty < 0 || tx >= N || ty >= N) return false;
      const t = W.tiles[ty * N + tx];
      if (t === T.WATER || t === T.BRIDGE) return false;
      const near = tx + 1 > x - wx / 2 - 0.5 && tx < x + wx / 2 + 0.5 && ty + 1 > y - wy / 2 - 0.5 && ty < y + wy / 2 + 0.5;
      if (near && (t === T.SAND || t === T.FIELD)) return false;
    }
    if (s.palisade) {
      const nx = Math.max(x - wx / 2, Math.min(s.x, x + wx / 2)), ny = Math.max(y - wy / 2, Math.min(s.y, y + wy / 2));
      const fx = Math.abs(s.x - x) + wx / 2, fy = Math.abs(s.y - y) + wy / 2;
      // ganz draußen (nächster Punkt weiter weg als die Palisade) oder ganz drinnen (fernster Punkt diesseits)
      if (!(Math.hypot(nx - s.x, ny - s.y) > s.palisade + 1 || Math.hypot(fx, fy) < s.palisade - 1)) return false;
    }
    return true;
  };
  const setze = (x, y) => {
    s.cemetery = { x, y, wx, wy, old: 2 + Math.floor(hash2(Math.round(x), Math.round(y), 5) * 6) };
    markSolid(W, x, y, wx, wy);
    W.buildings.push({ kind: 'friedhof', x, y, wx, wy, site: s.id, noCost: true, label: `Friedhof von ${s.name}` });
  };
  for (const strict of [true, false]) for (let r = 0; r <= (strict ? 10 : 6); r += 0.5) {
    const n = Math.max(1, Math.round(r * 8));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, x = pref.x + Math.cos(a) * r, y = pref.y + Math.sin(a) * r;
      if (!footprintFree(W, x, y, wx, wy, 0.3) || (strict && !clearOf(x, y))) continue;
      setze(x, y);
      return;
    }
  }
  // Große Städte: In den Mauern ist kein Platz mehr, der Friedhof liegt dann vor der Stadt (wie die Friedhöfe vor den
  // Toren vieler Städte um 1190); ganz außerhalb des Grundrisses, mit einem Feld Abstand zur Mauer
  if (s.type !== 'stadt') return;
  const draussen = (x, y) => ![[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([i, j]) => cityInside(s, x + i * (wx / 2 + 1), y + j * (wy / 2 + 1)));
  const R0 = (s.clear || 8) + 1;
  for (let r = R0; r <= R0 + 16; r += 0.75) {
    const n = Math.max(12, Math.round(r * 6));
    for (let k = 0; k < n; k++) {
      const a = 0.4 + (k / n) * Math.PI * 2, x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
      if (!draussen(x, y) || !footprintFree(W, x, y, wx, wy, 0.5) || !clearOf(x, y)) continue;
      setze(x, y);
      return;
    }
  }
}

// ---------------------------------------------------------------- Stadtplan
// Der Grundriss einer Stadt steht vor dem Straßenbau fest (planCity): ein Vieleck aus rechten Winkeln, ein Rechteck mit
// abgetreppten Ecken, damit die Mauer aus geraden Stücken, Ecken und Türmen besteht. Je Viertel um die Ortsmitte eine
// Treppe von Ecken [X, Y]: Ein Feld mit dem Abstand (u, v) zur Mitte liegt in der Stadt, wenn für eine Stufe u ≤ X und
// v ≤ Y gilt. Die äußerste Feldreihe ist der Mauerring. Tore sitzen mitten in den Seiten, Hauptstraßen laufen von dort
// zum rechteckigen Markt. Die Landstraßen nehmen danach den Weg durch die Tore und über die Hauptstraßen (W._cityBlock:
// Mauer gesperrt, Blöcke teuer); Tore, durch die keine Straße führt, werden zugemauert (closeCityGates). Gassen,
// Häuserzeilen, Kirchen und Brunnen setzt genCity.
function cityQuad(dx, dy) { return dx >= 0 ? (dy >= 0 ? 0 : 3) : dy >= 0 ? 1 : 2; }
function inCityPlan(P, s, x, y) {
  const dx = x - s.tx, dy = y - s.ty, u = Math.abs(dx), v = Math.abs(dy);
  for (const [X, Y] of P.q[cityQuad(dx, dy)]) if (u <= X && v <= Y) return true;
  return false;
}
// Liegt der Punkt (Weltkoordinaten) innerhalb der Stadtmauer, um m nach innen? Bei Städten ohne Mauer: im Grundriss.
export function cityInside(s, x, y, m = 0) {
  const P = s.cityPlan;
  if (!P) return Math.hypot(x - s.x, y - s.y) < (s.clear || 8) - 1.5 - m;
  const u = Math.abs(x - s.x), v = Math.abs(y - s.y), e = (P.walled ? 0.5 : -0.5) + m;
  for (const [X, Y] of P.q[cityQuad(Math.floor(x) - s.tx, Math.floor(y) - s.ty)]) if (u < X - e && v < Y - e) return true;
  return false;
}
// Richtung aus der Stadt hinaus an einem Mauerfeld (für Tore: Bettler, Zöllner), oder null
export function cityGateDir(s, x, y) {
  const P = s.cityPlan;
  if (!P) return null;
  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (!inCityPlan(P, s, x + dx, y + dy)) return [dx, dy];
  return null;
}
// Eine Ecke des Grundrisses als Treppe: ohne Stufe, wenn sie in den Kreis lim passt (nicht immer), sonst mit zwei oder
// drei Stufen, jede mindestens drei Felder breit, damit Mauer, Ecke und Turm Platz haben
function cityCorner(A, B, lim, rng) {
  const ok = (x, y) => Math.hypot(x, y) <= lim;
  if (ok(A, B) && rng() < 0.45) return [[A, B]];
  for (let k = 0; k < 40; k++) {
    if (rng() < 0.6) {
      const y1 = Math.round(B * (0.3 + rng() * 0.45)), x1 = Math.round(A * (0.3 + rng() * 0.45));
      if (y1 >= 3 && B - y1 >= 3 && x1 >= 3 && A - x1 >= 3 && ok(A, y1) && ok(x1, B)) return [[A, y1], [x1, B]];
    } else {
      const y1 = Math.round(B * (0.15 + rng() * 0.3)), y2 = Math.round(B * (0.5 + rng() * 0.3));
      const x1 = Math.round(A * (0.15 + rng() * 0.3)), x2 = Math.round(A * (0.5 + rng() * 0.3));
      if (y1 >= 3 && y2 - y1 >= 3 && B - y2 >= 3 && x1 >= 3 && x2 - x1 >= 3 && A - x2 >= 3 && ok(A, y1) && ok(x2, y2) && ok(x1, B)) return [[A, y1], [x2, y2], [x1, B]];
    }
  }
  const c = Math.floor(lim / Math.SQRT2);
  return [[Math.min(A, c), Math.min(B, c)]];
}
// Kleinste Kosten mit Abbiegestrafe (Hauptstraßen laufen lange gerade): Zustand = Feld und Richtung
const CITY_DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
function cityRoute(bx, by, bw, bh, sx, sy, sd, cost, goal) {
  const n = bw * bh * 4, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
  const heap = [], hk = [];
  const push = (st, d) => {
    heap.push(st); hk.push(d);
    let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= hk[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [hk[p], hk[i]] = [hk[i], hk[p]]; i = p; }
  };
  const pop = () => {
    const top = heap[0], last = heap.pop(), lk = hk.pop();
    if (heap.length) {
      heap[0] = last; hk[0] = lk;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && hk[l] < hk[m]) m = l;
        if (r < heap.length && hk[r] < hk[m]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]]; [hk[m], hk[i]] = [hk[i], hk[m]]; i = m;
      }
    }
    return top;
  };
  const s0 = ((sy - by) * bw + (sx - bx)) * 4 + sd;
  dist[s0] = 0; push(s0, 0);
  while (heap.length) {
    const st = pop(), d = dist[st], li = st >> 2, dir = st & 3, x = bx + (li % bw), y = by + ((li / bw) | 0);
    if (goal(x, y)) {
      const out = [];
      for (let q = st; q >= 0; q = prev[q]) { const l = q >> 2; out.push([bx + (l % bw), by + ((l / bw) | 0)]); }
      return out.reverse();
    }
    for (let nd = 0; nd < 4; nd++) {
      if (nd === (dir + 2) % 4) continue;
      const nx = x + CITY_DIRS[nd][0], ny = y + CITY_DIRS[nd][1];
      if (nx < bx || ny < by || nx >= bx + bw || ny >= by + bh) continue;
      const c = cost(nx, ny);
      if (c === Infinity) continue;
      const ns = ((ny - by) * bw + (nx - bx)) * 4 + nd, dd = d + c + (nd !== dir ? 2.6 : 0);
      if (dd < dist[ns]) { dist[ns] = dd; prev[ns] = st; push(ns, dd); }
    }
  }
  return null;
}
function planCity(W, s) {
  const N = W.N, R = s.clear - 1, rng = mulberry32((W.seed ^ strHash(s.id) ^ 0x2f6b1d) >>> 0);
  // Platz bis zum nächsten Ort: Der Grundriss bleibt in seinem Kreis
  let room = R + 1.5;
  for (const o of W.sites) if (o !== s && Math.abs(o.tx - s.tx) < 80 && Math.abs(o.ty - s.ty) < 80) room = Math.min(room, Math.hypot(o.tx - s.tx, o.ty - s.ty) - (o.clear || 4) - 1.5);
  const lim = Math.max(R * 0.8, room);
  const longX = rng() < 0.5, L = R * (0.88 + rng() * 0.12), S = R * (0.64 + rng() * 0.26);
  const side = (base) => Math.max(5, Math.min(Math.floor(lim) - 1, Math.round(base + (rng() - 0.5) * 2.4)));
  const e = side(longX ? L : S), w = side(longX ? L : S), so = side(longX ? S : L), no = side(longX ? S : L);
  const P = { walled: R >= 17, longX, ext: { e, w, s: so, n: no }, q: [cityCorner(e, so, lim, rng), cityCorner(w, so, lim, rng), cityCorner(w, no, lim, rng), cityCorner(e, no, lim, rng)] };
  s.cityPlan = P;
  const x0 = Math.max(2, s.tx - w), x1 = Math.min(N - 3, s.tx + e), y0 = Math.max(2, s.ty - no), y1 = Math.min(N - 3, s.ty + so);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const inP = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && inCityPlan(P, s, x, y);
  // Rand des Grundrisses (Feld mit einem Nachbarn draußen, auch über Eck): ein geschlossener, 4-verbundener Ring
  const ring = new Set();
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!inP(x, y)) continue;
    const i = y * N + x, t = W.tiles[i];
    if (t === T.FOREST || t === T.HILLS) W.tiles[i] = T.GRASS;
    let edge = false;
    for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) if (!inP(x + dx, y + dy)) { edge = true; break; }
    if (edge) ring.add(i);
  }
  // Ring in Umlaufrichtung: links oben beginnen, dann auf der Karte rechts herum
  let start = -1;
  for (const i of ring) if (start < 0 || i < start) start = i;
  const order = [start], seen = new Set([start]);
  for (let cur = start, guard = 0; guard < ring.size; guard++) {
    const x = cur % N, y = (cur / N) | 0;
    let next = -1;
    for (const [dx, dy] of CITY_DIRS) { const j = (y + dy) * N + x + dx; if (ring.has(j) && !seen.has(j)) { next = j; break; } }
    if (next < 0) break;
    order.push(next); seen.add(next); cur = next;
  }
  P.ring = order;
  P.ringOk = seen.size === ring.size;
  const isRing = (x, y) => ring.has(y * N + x);
  const dry = (x, y) => { const t = W.tiles[y * N + x]; return t !== T.WATER && t !== T.BRIDGE; };
  // Tore: auf geraden Mauerstücken (zwei Felder davor und danach in einer Linie), auf festem Boden mit Land davor und
  // dahinter, je Seite das nächste zur Achse durch die Mitte
  const gates = [];
  if (P.walled) {
    const Lr = order.length, at = (k) => { const i = order[((k % Lr) + Lr) % Lr]; return [i % N, (i / N) | 0]; };
    const cands = [];
    for (let k = 0; k < Lr; k++) {
      const [x, y] = at(k), [ax, ay] = at(k - 2), [bx, by] = at(k + 2);
      const horiz = ay === y && by === y && Math.abs(ax - bx) === 4, vert = ax === x && bx === x && Math.abs(ay - by) === 4;
      if (!horiz && !vert) continue;
      let n = null;
      for (const [dx, dy] of horiz ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]]) if (!inP(x + dx, y + dy)) n = [dx, dy];
      if (!n) continue;
      const [nx, ny] = n;
      if (![0, 1, 2, -1, -2].every((f) => dry(x + nx * f, y + ny * f))) continue;
      cands.push({ x, y, nx, ny, sc: (horiz ? Math.abs(x - s.tx) : Math.abs(y - s.ty)) + rng() * 4 });
    }
    // Große Städte haben an den langen Seiten zwei Tore
    for (const [nx, ny] of CITY_DIRS) {
      const side = cands.filter((g) => g.nx === nx && g.ny === ny).sort((a, b) => a.sc - b.sc);
      if (side[0]) gates.push(side[0]);
      const long = longX ? ny !== 0 : nx !== 0;
      const two = R >= 22 && long && side.find((g) => Math.hypot(g.x - side[0].x, g.y - side[0].y) >= 10);
      if (two) gates.push(two);
    }
  } else {
    // Offene Stadt: Die Hauptstraßen enden in der Mitte jeder Seite am Rand des Grundrisses
    for (const [nx, ny] of CITY_DIRS) {
      const d = nx > 0 ? e : nx < 0 ? w : ny > 0 ? so : no, j = Math.round((rng() - 0.5) * 3);
      const x = s.tx + nx * d + (ny ? j : 0), y = s.ty + ny * d + (nx ? j : 0);
      if (inP(x, y) && dry(x, y)) gates.push({ x, y, nx, ny });
    }
  }
  // Markt: ein Rechteck in der Mitte, längs der langen Seite der Stadt
  const big = R >= 30 ? 3 : R >= 22 ? 2 : R >= 17 ? 1 : 0, ml = [4, 6, 8, 10][big], ms = [3, 4, 5, 6][big];
  const mw = longX ? ml : ms, mh = longX ? ms : ml;
  const M = { x0: s.tx - Math.floor(mw / 2) + Math.round((rng() - 0.5) * 2), y0: s.ty - Math.floor(mh / 2) + Math.round((rng() - 0.5) * 2) };
  M.x1 = M.x0 + mw - 1; M.y1 = M.y0 + mh - 1;
  P.market = M;
  const inMarket = (x, y) => x >= M.x0 && x <= M.x1 && y >= M.y0 && y <= M.y1;
  const pave = (x, y) => { const i = y * N + x; if (W.sea[i]) return; W.tiles[i] = W.tiles[i] === T.WATER || W.tiles[i] === T.BRIDGE ? T.BRIDGE : T.ROAD; };
  for (let y = M.y0; y <= M.y1; y++) for (let x = M.x0; x <= M.x1; x++) if (dry(x, y)) pave(x, y);
  // Hauptstraßen: vom Tor zwei Felder geradeaus hinein, dann mit wenigen Biegungen zum Markt; nicht an der Mauer
  // entlang, über Flüsse mit Brücken, schon gepflasterte Wege werden mitbenutzt
  const nearRing = (x, y) => isRing(x + 1, y) || isRing(x - 1, y) || isRing(x, y + 1) || isRing(x, y - 1);
  const cost = (x, y) => {
    if (!inP(x, y) || isRing(x, y) || W.sea[y * N + x]) return Infinity;
    const t = W.tiles[y * N + x];
    return (t === T.ROAD || t === T.BRIDGE ? 0.5 : 1) + (t === T.WATER ? 6 : 0) + (nearRing(x, y) ? 1.6 : 0) + hash2(x, y, 4711) * 0.5;
  };
  for (const g of gates) {
    pave(g.x, g.y);
    let sx = g.x - g.nx, sy = g.y - g.ny;
    if (!inP(sx, sy)) continue;
    pave(sx, sy);
    if (!inMarket(sx, sy) && cost(sx - g.nx, sy - g.ny) < Infinity) { sx -= g.nx; sy -= g.ny; pave(sx, sy); }
    const sd = CITY_DIRS.findIndex(([dx, dy]) => dx === -g.nx && dy === -g.ny);
    const path = cityRoute(x0, y0, bw, bh, sx, sy, sd, cost, inMarket);
    if (path) for (const [x, y] of path) pave(x, y);
  }
  P.gates = gates.map((g) => [g.x, g.y]);
  // Mauer: feste Felder; für den Straßenbau gesperrt, das Innere teuer (die Landstraßen nehmen Tore und Hauptstraßen)
  if (!W._cityBlock) W._cityBlock = new Uint8Array(N * N);
  if (P.walled) s.cityWall = [];
  for (const i of order) {
    const x = i % N, y = (i / N) | 0;
    if (!P.walled || W.tiles[i] === T.WATER) continue;
    s.cityWall.push([x, y]);
    W.solid[i] = 1;
  }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!inP(x, y)) continue;
    const i = y * N + x, t = W.tiles[i];
    if (P.walled && ring.has(i)) { if (t !== T.ROAD) W._cityBlock[i] = 2; }
    else if (t !== T.ROAD && t !== T.BRIDGE) W._cityBlock[i] = 1;
  }
}
// Nach Straßen und Häfen: Ein Tor, vor dem keine Landstraße beginnt, bekommt einen Weg zur nächsten Straße draußen
// (höchstens 18 Felder, nicht durchs Wasser); findet sich keine, wird es zugemauert. Straßenfelder auf dem Ring sind
// danach die Tore.
function closeCityGates(W) {
  const N = W.N;
  const isWay = (i) => W.tiles[i] === T.ROAD || W.tiles[i] === T.BRIDGE;
  for (const s of W.sites) {
    const P = s.cityPlan;
    if (!P || !P.walled) continue;
    for (const [x, y] of P.gates) {
      const d = cityGateDir(s, x, y);
      if (!d || isWay((y + d[1]) * N + x + d[0])) continue;
      const outside = (qx, qy) => qx > 1 && qy > 1 && qx < N - 2 && qy < N - 2 && !inCityPlan(P, s, qx, qy);
      // nicht dicht an der Mauer entlang (außer den ersten Feldern vor dem Tor)
      const hug = (qx, qy) => CITY_DIRS.some(([dx, dy]) => inCityPlan(P, s, qx + dx, qy + dy));
      const free = (qx, qy, first) => outside(qx, qy) && W.tiles[qy * N + qx] !== T.WATER && !W.solid[qy * N + qx] && !W.sea[qy * N + qx] && (first || !hug(qx, qy));
      const ox = x + d[0] * 2, oy = y + d[1] * 2;
      let way = null;
      if (free(x + d[0], y + d[1], true) && free(ox, oy, true)) {
        const prev = new Map([[oy * N + ox, -1]]), q = [oy * N + ox];
        for (let h = 0; h < q.length && !way; h++) {
          const i = q[h], qx = i % N, qy = (i / N) | 0;
          if (Math.abs(qx - ox) + Math.abs(qy - oy) > 18) continue;
          for (const [dx, dy] of CITY_DIRS) {
            const nx = qx + dx, ny = qy + dy, j = ny * N + nx;
            if (prev.has(j) || !outside(nx, ny)) continue;
            prev.set(j, i);
            if (isWay(j)) { way = []; for (let k = i; k >= 0; k = prev.get(k)) way.push(k); break; }
            if (free(nx, ny)) q.push(j);
          }
        }
      }
      // Ohne Straße in der Nähe: ein Feldweg ein paar Felder hinaus
      if (!way) {
        way = [];
        for (let k = 2; k <= 5 && free(x + d[0] * k, y + d[1] * k, k <= 2); k++) way.push((y + d[1] * k) * N + x + d[0] * k);
        if (way.length < 3) { W.tiles[y * N + x] = T.GRASS; continue; }
      }
      W.tiles[(y + d[1]) * N + x + d[0]] = T.ROAD;
      for (const i of way) W.tiles[i] = T.ROAD;
    }
    P.gates = s.cityWall.filter(([x, y]) => W.tiles[y * N + x] === T.ROAD);
  }
  delete W._cityBlock;
}

// Liegt ein Gebäude (ohne Kleinzeug) auf dem Feld?
function tileCovered(W, x, y) {
  const g = buildingGrid(W), R = g.maxHalf + 1;
  for (let cx = Math.floor((x + 0.5 - R) / BGRID); cx <= Math.floor((x + 0.5 + R) / BGRID); cx++) for (let cy = Math.floor((y + 0.5 - R) / BGRID); cy <= Math.floor((y + 0.5 + R) / BGRID); cy++) {
    const c = g.cells.get(cx * 4096 + cy);
    if (!c) continue;
    for (const b of c) {
      if (!b.wx || b.kind === 'prop') continue;
      if (b.x + b.wx / 2 > x + 0.05 && b.x - b.wx / 2 < x + 0.95 && b.y + b.wy / 2 > y + 0.05 && b.y - b.wy / 2 < y + 0.95) return true;
    }
  }
  return false;
}
// Überschneidet die Grundfläche ein anderes Gebäude (Kleinzeug zählt nicht)?
function hitsBuilding(W, x, y, wx, wy, m) {
  const g = buildingGrid(W), R = g.maxHalf + Math.max(wx, wy) / 2 + m;
  for (let cx = Math.floor((x - R) / BGRID); cx <= Math.floor((x + R) / BGRID); cx++) for (let cy = Math.floor((y - R) / BGRID); cy <= Math.floor((y + R) / BGRID); cy++) {
    const c = g.cells.get(cx * 4096 + cy);
    if (!c) continue;
    for (const b of c) {
      if (!b.wx || b.kind === 'prop') continue;
      if (Math.abs(b.x - x) < (b.wx + wx) / 2 + m && Math.abs(b.y - y) < (b.wy + wy) / 2 + m) return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------- Städte
// Im Grundriss aus planCity: Pfarrkirchen in den Vierteln, Gassen parallel zur langen Seite mit Querverbindungen (Blöcke
// von vier Feldern Tiefe), in ummauerten Städten eine Gasse innen an der Mauer, Stände und Brunnen auf dem Markt,
// Gasthäuser, Schmieden und geschlossene Häuserzeilen an den Straßen (dichter an Markt und Hauptstraßen, lockerer an den
// Gassen, Gärten in den Blöcken). Die Mauer hat Türme an allen Außenecken und dazwischen etwa alle sechs Felder.
function genCity(W, s, rng, add, house, props, smithy, tavern, hasCathedral) {
  const N = W.N, R = s.clear - 1, P = s.cityPlan, M = P.market, cx = s.x, cy = s.y;
  const x0 = Math.max(2, s.tx - P.ext.w), x1 = Math.min(N - 3, s.tx + P.ext.e), y0 = Math.max(2, s.ty - P.ext.n), y1 = Math.min(N - 3, s.ty + P.ext.s);
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, loc = (x, y) => (y - y0) * bw + (x - x0);
  const inBox = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const inP = (x, y) => inBox(x, y) && inCityPlan(P, s, x, y);
  const ring = new Set(P.ring), isRing = (x, y) => ring.has(y * N + x);
  const isStreet = (x, y) => { const t = W.tiles[y * N + x]; return t === T.ROAD || t === T.BRIDGE; };
  // Abstand zum Rand (Schritte über die Kanten), Rand = 0
  const dRing = new Int16Array(bw * bh).fill(-1), qd = [];
  for (const i of P.ring) { const x = i % N, y = (i / N) | 0; if (inBox(x, y)) { dRing[loc(x, y)] = 0; qd.push([x, y]); } }
  for (let h = 0; h < qd.length; h++) {
    const [x, y] = qd[h];
    for (const [dx, dy] of CITY_DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inP(nx, ny) || dRing[loc(nx, ny)] >= 0) continue;
      dRing[loc(nx, ny)] = dRing[loc(x, y)] + 1; qd.push([nx, ny]);
    }
  }
  const dr = (x, y) => (inP(x, y) ? dRing[loc(x, y)] : -1);
  // Art der Straße je Feld: 3 Markt und Hauptstraße, 2 Gasse, 1 Mauergasse
  const kind = new Uint8Array(bw * bh);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inP(x, y) && !isRing(x, y) && isStreet(x, y)) kind[loc(x, y)] = 3;
  // Hauptkirche am Markt (wenn keine Kathedrale dasteht), Pfarrkirchen in den Vierteln
  const churches = W.buildings.filter((b) => b.site === s.id && (b.kind === 'church' || b.kind === 'landmark'));
  if (!hasCathedral) {
    const side = rng() < 0.5 ? -1 : 1, spots = [];
    for (let k = 0; k < 12; k++) {
      const o = (k % 2 ? 1 : -1) * Math.floor(k / 2) * 0.5;
      if (P.longX) spots.push({ x: cx + o, y: side < 0 ? M.y0 - 1.35 : M.y1 + 2.35 }, { x: cx + o, y: side < 0 ? M.y1 + 2.35 : M.y0 - 1.35 });
      else spots.push({ x: side < 0 ? M.x0 - 1.35 : M.x1 + 2.35, y: cy + o }, { x: side < 0 ? M.x1 + 2.35 : M.x0 - 1.35, y: cy + o });
    }
    const [wx, wy] = P.longX ? [4.2, 2.0] : [2.0, 4.2];
    let spot = spots.find((p) => footprintFree(W, p.x, p.y, wx, wy, 0.25)), cw = wx, ch = wy;
    if (!spot) { spot = freeArea(W, cx - 3.2, cy - 3.4, 4.2, 2.0, 0.3, 7); cw = 4.2; ch = 2.0; }
    if (!spot) { spot = freeArea(W, cx - 3.2, cy - 3.4, 2.6, 1.2, 0.3, 6); cw = 2.6; ch = 1.2; }
    if (spot) churches.push(add({ kind: 'church', x: spot.x, y: spot.y, wx: cw, wy: ch, h: 30, big: true }));
  }
  for (let k = 0; k < Math.floor(R / 5); k++) {
    for (let tries = 0; tries < 120; tries++) {
      const x = x0 + 2 + Math.floor(rng() * (bw - 4)) + 0.5, y = y0 + 2 + Math.floor(rng() * (bh - 4)) + 0.5;
      if (dr(Math.floor(x), Math.floor(y)) < 4 || churches.some((c) => Math.hypot(c.x - x, c.y - y) < 7)) continue;
      // Pfarrkirche: Saal mit Westturm (render.js churchSprite, pfarr_<stil>), dreimal so lang wie breit
      const along = rng() < 0.5, wx = along ? 3.0 : 1.1, wy = along ? 1.1 : 3.0;
      if (!footprintFree(W, x, y, wx, wy, 0.6)) continue;
      churches.push(add({ kind: 'church', x, y, wx, wy, h: 24, big: false }));
      break;
    }
  }
  // Gassen: nur auf freien Feldern im Innern, nie auf Wasser, nie unter Gebäuden
  const added = [];
  const laneOk = (x, y) => inP(x, y) && !isRing(x, y) && W.tiles[y * N + x] !== T.WATER && !W.solid[y * N + x] && !tileCovered(W, x, y);
  const lane = (x, y, k) => {
    const i = y * N + x, t = W.tiles[i];
    if (t !== T.ROAD && t !== T.BRIDGE) { added.push([i, t, loc(x, y)]); W.tiles[i] = T.ROAD; }
    if (!kind[loc(x, y)]) kind[loc(x, y)] = k;
  };
  if (P.walled) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (dr(x, y) === 1 && laneOk(x, y)) lane(x, y, 1);
  // Gassen längs der langen Seite, alle fünf Felder, mit Lücken; an den Enden bis zur nächsten Straße verlängert
  const H = P.longX, minD = P.walled ? 4 : 2;
  const along = (r, t) => (H ? [t, r] : [r, t]);
  const [r0, r1, t0, t1] = H ? [y0, y1, x0, x1] : [x0, x1, y0, y1];
  const rows = [];
  for (let r = (H ? s.ty : s.tx) + Math.floor(rng() * 5) - 5 * Math.ceil((R + 3) / 5); r <= r1; r += 5) if (r >= r0) rows.push(r);
  const sideStreet = (x, y) => { const [ax, ay] = H ? [0, 1] : [1, 0]; return isStreet(x + ax, y + ay) || isStreet(x - ax, y - ay); };
  for (const r of rows) {
    const runs = [];
    let cur = null;
    for (let t = t0; t <= t1 + 1; t++) {
      const [x, y] = along(r, t);
      const ok = t <= t1 && (isStreet(x, y) ? inP(x, y) : laneOk(x, y) && dr(x, y) >= minD && !sideStreet(x, y));
      if (ok) { if (!cur) cur = [t, t]; else cur[1] = t; } else if (cur) { runs.push(cur); cur = null; }
    }
    for (const [a, b] of runs) {
      if (b - a < 2) continue;
      // Lücke: Ein Stück der langen Gasse fehlt, die Blöcke davor und dahinter wachsen zusammen
      let gapA = Infinity, gapB = -Infinity;
      if (b - a > 11 && rng() < 0.45) { gapA = a + 3 + Math.floor(rng() * (b - a - 8)); gapB = gapA + 2 + Math.floor(rng() * 3); }
      for (let t = a; t <= b; t++) { if (t >= gapA && t <= gapB) continue; const [x, y] = along(r, t); lane(x, y, 2); }
      // Enden verlängern, bis eine Straße kommt (höchstens fünf Felder)
      for (const [end, dir] of [[a, -1], [b, 1]]) {
        const way = [];
        for (let m = 1; m <= 5; m++) {
          const [x, y] = along(r, end + dir * m);
          if (isStreet(x, y)) { for (const [wx, wy] of way) lane(wx, wy, 2); break; }
          if (!laneOk(x, y)) break;
          way.push([x, y]);
        }
      }
    }
  }
  // Querverbindungen von jeder Gasse zur nächsten Straße davor oder dahinter, versetzt alle sechs bis zehn Felder
  for (const r of rows) {
    let next = t0 + 2 + Math.floor(rng() * 5), flip = rng() < 0.5 ? 1 : -1;
    for (let t = t0; t <= t1; t++) {
      const [x, y] = along(r, t);
      if (t < next || !isStreet(x, y) || kind[loc(x, y)] !== 2) continue;
      for (const dir of [flip, -flip]) {
        const way = [];
        let hit = false;
        for (let m = 1; m <= 6; m++) {
          const [qx, qy] = along(r + dir * m, t);
          if (isStreet(qx, qy)) { hit = m >= 2; break; }
          const [ax, ay] = along(r + dir * m, t - 1), [bx2, by2] = along(r + dir * m, t + 1);
          if (!laneOk(qx, qy) || isStreet(ax, ay) || isStreet(bx2, by2)) break;
          way.push([qx, qy]);
        }
        if (!hit) continue;
        for (const [qx, qy] of way) lane(qx, qy, 2);
        next = t + 6 + Math.floor(rng() * 5); flip = -flip;
        break;
      }
    }
  }
  // Alles, was nicht mit dem Markt verbunden ist, wird wieder Wiese
  const reach = new Uint8Array(bw * bh), qr = [[s.tx, s.ty]];
  if (inP(s.tx, s.ty)) reach[loc(s.tx, s.ty)] = 1;
  for (let h = 0; h < qr.length; h++) {
    const [x, y] = qr[h];
    for (const [dx, dy] of CITY_DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!inP(nx, ny) || reach[loc(nx, ny)] || !isStreet(nx, ny)) continue;
      reach[loc(nx, ny)] = 1; qr.push([nx, ny]);
    }
  }
  for (const [i, t, l] of added) if (!reach[l]) { W.tiles[i] = t; kind[l] = 0; }
  // Markt: Stände an den langen Rändern, in der Mitte bleibt die Gasse frei, der Brunnen steht in der Mitte
  const cols = ['#a33b32', '#3d6fa3', '#d6ad4c', '#5b8a3c', '#7d2a52', '#e8e0cc'];
  for (let y = M.y0; y <= M.y1; y++) for (let x = M.x0; x <= M.x1; x++) {
    const edge = H ? (y === M.y0 ? -1 : y === M.y1 ? 1 : 0) : (x === M.x0 ? -1 : x === M.x1 ? 1 : 0);
    if (!edge || rng() < 0.3 || !isStreet(x, y) || W.tiles[y * N + x] === T.BRIDGE) continue;
    const px = x + 0.5 + (H ? (rng() - 0.5) * 0.2 : edge * 0.22), py = y + 0.5 + (H ? edge * 0.22 : (rng() - 0.5) * 0.2);
    if (!clearOfBuildings(W, px, py, 0.8, 0.6, 0.1)) continue;
    add({ kind: 'stall', x: px, y: py, color: rpick(rng, cols), noCost: true, wx: 0.8, wy: 0.6 });
  }
  add({ kind: 'well', x: (M.x0 + M.x1 + 1) / 2 + 0.15, y: (M.y0 + M.y1 + 1) / 2 - 0.25, wx: 0.4, wy: 0.4, noCost: true });
  // Brunnen an Kreuzungen in den Vierteln
  const streets = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (kind[loc(x, y)] && isStreet(x, y) && !isRing(x, y)) streets.push([x, y]);
  for (let k = 0, placed = 0; k < 60 && placed < Math.floor(R / 4); k++) {
    const [x, y] = streets[Math.floor(rng() * streets.length)];
    if (CITY_DIRS.filter(([dx, dy]) => isStreet(x + dx, y + dy)).length < 3 || (x >= M.x0 - 2 && x <= M.x1 + 2 && y >= M.y0 - 2 && y <= M.y1 + 2)) continue;
    const [dx, dy] = rpick(rng, [[1, 1], [1, -1], [-1, 1], [-1, -1]]), wx = x + 0.5 + dx * 0.72, wy = y + 0.5 + dy * 0.72;
    if (!freeSpot(W, wx, wy, 0.9)) continue;
    add({ kind: 'well', x: wx, y: wy, wx: 0.4, wy: 0.4, noCost: true });
    placed++;
  }
  for (let k = 0; k < 1 + Math.floor(R / 7); k++) tavern(3, R * 0.8);
  for (let k = 0; k < 1 + Math.floor(R / 6); k++) smithy();
  // Häuserzeilen: an jeder Straße die Längsseite zur Straße, Haus an Haus; an Markt und Hauptstraßen fast lückenlos, an
  // den Gassen mit Höfen dazwischen, an der Mauergasse locker. In den Blöcken dahinter bleiben Gärten.
  const fill = [0, 0.4, 0.78, 0.94];
  for (let k = streets.length - 1; k > 0; k--) { const j = Math.floor(rng() * (k + 1)); [streets[k], streets[j]] = [streets[j], streets[k]]; }
  streets.sort((a, b) => kind[loc(b[0], b[1])] - kind[loc(a[0], a[1])]);
  const maxRow = Math.round(R * R * 0.62);
  let rowN = 0;
  for (const [x, y] of streets) {
    const kd = kind[loc(x, y)];
    for (const [dx, dy] of CITY_DIRS) {
      if (rowN >= maxRow || rng() > fill[kd]) continue;
      const hx = x + dx, hy = y + dy;
      if (!inP(hx, hy) || isRing(hx, hy) || dr(hx, hy) < 1) continue;
      const t = W.tiles[hy * N + hx];
      if (t === T.ROAD || t === T.BRIDGE || t === T.WATER || W.solid[hy * N + hx]) continue;
      const alongX = dy !== 0, len = 0.88 + rng() * 0.07, dep = 0.8 + rng() * 0.12;
      const wx = alongX ? len : dep, wy = alongX ? dep : len;
      const px = hx + 0.5 - dx * (0.5 - wx / 2 - 0.02) * (alongX ? 0 : 1), py = hy + 0.5 - dy * (0.5 - wy / 2 - 0.02) * (alongX ? 1 : 0);
      if (hitsBuilding(W, px, py, wx, wy, 0.03)) continue;
      rowN++;
      const big = kd === 3 ? rng() < 0.55 : rng() < 0.2;
      const hb = add(house(px, py, {
        wx, wy, h: big ? 22 + rng() * 8 : 15 + rng() * 8, rh: 11 + rng() * 5,
        roof: rng() < 0.3 ? 'tile' : rng() < 0.12 ? 'slate' : 'thatch',
        wall: rpick(rng, ['timber', 'timber', 'plaster', 'stone', 'timber', 'plaster']),
      }));
      // Die Bilder zeigen Tür und Laden auf der Seite nach +y, gespiegelt nach +x: liegt die Straße dort, schaut das
      // Haus zu ihr hin; an Markt und Hauptstraßen ist das Erdgeschoss dann oft ein Laden (ohne Zufallszahl, damit der
      // Rest der Stadt gleich bleibt)
      const face = dy === -1 ? 'y' : dx === -1 ? 'x' : null;
      if (face) { hb.face = face; if (kd === 3 && ((hx * 7349 + hy * 1931) % 10) < 6) hb.shop = true; }
      props(hb);
    }
  }
  // Türme der Stadtmauer: an jeder Außenecke, dazwischen etwa alle sechs Felder, nicht an den Toren
  if (P.walled) {
    const order = P.ring, L = order.length, xy = (k) => { const i = order[((k % L) + L) % L]; return [i % N, (i / N) | 0]; };
    const corner = new Uint8Array(L), towers = [];
    const gate = (k) => W.tiles[order[((k % L) + L) % L]] === T.ROAD;
    for (let k = 0; k < L; k++) {
      const [x, y] = xy(k), [ax, ay] = xy(k - 1), [bx, by] = xy(k + 1);
      const ux = ax - x, uy = ay - y, vx = bx - x, vy = by - y;
      if (ux * vx + uy * vy !== 0) continue;
      corner[k] = inCityPlan(P, s, x + ux + vx, y + uy + vy) ? 2 : 1;
    }
    let since = 0;
    const k0 = Math.max(0, corner.findIndex((c) => c > 0));
    for (let j = 0; j < L; j++) {
      const k = (k0 + j) % L, i = order[k], wet = W.tiles[i] === T.WATER || W.tiles[i] === T.BRIDGE;
      if (corner[k]) { if (corner[k] === 2 && !wet && !gate(k)) towers.push(i); since = 0; continue; }
      since++;
      let ahead = 0;
      while (ahead < 3 && !corner[(k + ahead + 1) % L]) ahead++;
      if (since >= 6 && ahead >= 3 && !wet && !gate(k - 1) && !gate(k) && !gate(k + 1)) { towers.push(i); since = 0; }
    }
    s.cityTowers = towers;
  }
}

// Grundfläche so groß, wie das Wahrzeichen gezeichnet wird (Ringmauer, Querhaus, Baukran)
const LANDMARK_SIZE = { kathedrale: [4, 2.6], tower: [3.7, 3.4], motte: [3.2, 3.2], rundturm: [2.6, 2.6], rundturm_ir: [2.4, 1.6], tuchhalle: [3.4, 1.8], tor: [5.5, 5.5] };

// Freie Stelle für eine Grundfläche in der Nähe eines Wunschortes suchen
function freeArea(W, px, py, wx, wy, margin, maxR) {
  for (let r = 0; r <= maxR; r += 0.5) {
    const n = Math.max(1, Math.round(r * 8));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, x = px + Math.cos(a) * r, y = py + Math.sin(a) * r;
      if (footprintFree(W, x, y, wx, wy, margin)) return { x, y };
    }
  }
  return null;
}

// Nur Gebäude und feste Felder prüfen (Stände und Zelte dürfen auf Straßen und Plätzen stehen)
function clearOfBuildings(W, x, y, wx, wy, margin) {
  if (solidNear(W, x, y, wx / 2 + margin, wy / 2 + margin)) return false;
  for (const b of W.buildings) {
    if (!b.wx || b.kind === 'prop') continue;
    if (Math.abs(b.x - x) < (b.wx + wx) / 2 + margin && Math.abs(b.y - y) < (b.wy + wy) / 2 + margin) return false;
  }
  return true;
}

// Wahrzeichen zuerst setzen, die Häuser ordnen sich darum herum
function placeLandmark(W, s, lm) {
  // Findet die Kathedrale keinen Platz zwischen Hauptstraßen und Fluss, wird sie etwas kürzer gebaut
  for (const f of lm.kind === 'kathedrale' ? [1, 0.86, 0.74] : [1]) if (placeLandmarkAt(W, s, f === 1 ? lm : { ...lm, len: (lm.len || 4) * f })) return;
}
function placeLandmarkAt(W, s, lm) {
  const [wx, wy] = lm.kind === 'kathedrale' ? [(lm.len || 4) * CATHEDRAL_K + (lm.scaffold ? 0.6 : 0.2), (lm.len || 4) * CATHEDRAL_K * 0.62 + 0.2] : LANDMARK_SIZE[lm.kind];
  let pref;
  if (lm.near === 'dock' && s.dock) {
    const dx = s.dock.x - s.x, dy = s.dock.y - s.y, d = Math.hypot(dx, dy) || 1;
    pref = { x: s.x + (dx / d) * 4.5 + (dy / d) * 3.5, y: s.y + (dy / d) * 4.5 - (dx / d) * 3.5 };
  } else {
    const abbey = s.type === 'abtei';
    pref = {
      kathedrale: abbey ? { x: s.x - 0.3, y: s.y - 2.8 } : { x: s.x - 3.8, y: s.y - 4.0 },
      tower: { x: s.x + 4.2, y: s.y + 1.6 }, motte: { x: s.x + 5, y: s.y - 4 }, rundturm: { x: s.x + 4.4, y: s.y + 2.4 }, rundturm_ir: { x: s.x + 3.2, y: s.y - 3.0 },
      tuchhalle: { x: s.x - 2.8, y: s.y - 3.2 }, tor: { x: s.x - 10, y: s.y + 7 },
    }[lm.kind];
  }
  let spot = null;
  // Kathedrale einer Stadt nach Plan (planCity): an einer Seite des Markts, zwischen den Hauptstraßen; sonst weiter weg
  const M = lm.kind === 'kathedrale' && s.cityPlan && s.cityPlan.market;
  if (M) {
    const cands = [];
    for (let k = 0; k < 28; k++) {
      const o = (k % 2 ? 1 : -1) * Math.floor(k / 2) * 0.5;
      cands.push({ x: s.x + o, y: M.y0 - wy / 2 - 0.45 }, { x: s.x + o, y: M.y1 + 1 + wy / 2 + 0.45 }, { x: M.x0 - wx / 2 - 0.45, y: s.y + o }, { x: M.x1 + 1 + wx / 2 + 0.45, y: s.y + o });
    }
    spot = cands.find((p) => footprintFree(W, p.x, p.y, wx, wy, 0.4)) || null;
  }
  for (let r = 0; r <= (M ? Math.max(11, (s.clear - 1) * 0.7) : 7) && !spot; r += 0.5) {
    for (let k = 0; k < Math.max(1, Math.round(r * 8)) && !spot; k++) {
      const a = (k / Math.max(1, Math.round(r * 8))) * Math.PI * 2;
      const x = pref.x + Math.cos(a) * r, y = pref.y + Math.sin(a) * r;
      if (footprintFree(W, x, y, wx, wy, lm.kind === 'tor' ? 0 : 0.4) && (!M || cityInside(s, x, y, 1))) spot = { x, y };
    }
  }
  if (!spot) return false;
  const b = { ...lm, kind: 'landmark', lm: lm.kind, x: spot.x, y: spot.y, wx, wy, site: s.id, label: lm.name };
  W.buildings.push(b);
  if (lm.kind !== 'tor') markCost(W, b);
  return true;
}

function genBuildings(W, s, rng) {
  const add = (b) => { b.site = s.id; W.buildings.push(b); if (b.wx && !b.noCost) markCost(W, b); return b; };
  const house = (x, y, o = {}) => ({
    kind: 'house', x, y,
    wx: o.wx ?? 0.9 + rng() * 0.5, wy: o.wy ?? 0.8 + rng() * 0.4,
    h: (o.h ?? 13 + rng() * 8) * 1.2, rh: (o.rh ?? 11 + rng() * 6) * 1.2,
    wall: o.wall ?? rpick(rng, ['plaster', 'timber', 'timber']),
    roof: o.roof ?? 'thatch', chimney: rng() < 0.45, lit: rng() < 0.75,
  });
  const props = (b) => {
    if (b.kind !== 'house' || rng() > 0.7) return;
    const kinds = s.type === 'stadt' || s.type === 'abtei' ? ['fass', 'fass', 'karren', 'beet', 'kisten'] : ['heu', 'holzstapel', 'fass', 'karren', 'beet', 'heu'];
    const n = rng() < 0.35 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const side = rng() < 0.5;
      const x = side ? b.x + b.wx / 2 + 0.3 + rng() * 0.25 : b.x + (rng() - 0.5) * b.wx * 0.8;
      const y = side ? b.y + (rng() - 0.5) * b.wy * 0.8 : b.y + b.wy / 2 + 0.3 + rng() * 0.25;
      const t = W.tiles[Math.floor(y) * W.N + Math.floor(x)];
      if (t === T.WATER || t === T.ROAD || t === T.BRIDGE) continue;
      W.buildings.push({ kind: 'prop', prop: rpick(rng, kinds), x, y, v: rng(), site: s.id });
    }
  };
  const ring = (count, rMin, rMax, mk, gap = 2.3) => {
    let placed = 0;
    for (let tries = 0; placed < count && tries < count * 60; tries++) {
      const a = rng() * Math.PI * 2, r = rMin + rng() * (rMax - rMin);
      const x = Math.floor(s.x + Math.cos(a) * r) + 0.5, y = Math.floor(s.y + Math.sin(a) * r) + 0.5;
      if (!freeSpot(W, x, y, gap)) continue;
      if (Math.hypot(x - s.x, y - s.y) < 1.6) continue;
      props(add(mk(x, y)));
      placed++;
    }
  };
  // Was später gezeichnet wird, aber nicht in der Gebäudeliste steht, als feste Felder vormerken:
  // die Burgmauer (8 × 8 Felder mit Ecktürmen), die Palisade der Halle (der Ring der Stadtmauer ist schon fest: planCity)
  // Eine Grafschaftsburg im Mehrspieler kann zur Festung werden (Mauerring ±6)
  if (s.type === 'burg') markSolid(W, s.x, s.y, s.plotSeat ? 13.6 : 9.6, s.plotSeat ? 13.6 : 9.6);
  if (s.type === 'halle') {
    for (let a = 0; a < Math.PI * 2; a += 0.12) markSolid(W, s.x + Math.cos(a) * 4.5, s.y + Math.sin(a) * 4.5, 0.4, 0.4);
  }
  if (s.realm === 'fl' && s.type === 'stadt') carveGrachten(W, s, rng);
  const lms = s.landmarks || [];
  for (const lm of lms) placeLandmark(W, s, lm);
  // Fand die Kathedrale keinen Platz, steht am Markt die große Kirche der Gegend
  const hasCathedral = lms.some((l) => l.kind === 'kathedrale') && W.buildings.some((b) => b.site === s.id && b.kind === 'landmark' && b.lm === 'kathedrale');
  // Hafenviertel: hinter den Kaien stehen Speicher, die Lagerhäuser der Kaufleute (in Städten zwei je Kai), davor Fässer
  // und Kisten. Längs zum Ufer, auf trockenem Land ohne Weg darunter, mit Abstand zum Wasser.
  if (s.berths) {
    s.berths.forEach((bt, k) => {
      const n = s.type === 'stadt' ? (k < 2 ? 2 : 1) : s.type === 'markt' ? 1 : k === 0 ? 1 : 0;
      const ix = -Math.cos(bt.dir), iy = -Math.sin(bt.dir), lx = -iy, ly = ix;
      const along = Math.abs(lx) >= Math.abs(ly), wx = along ? 1.9 : 1.15, wy = along ? 1.15 : 1.9;
      let placed = 0;
      for (const d of [2.4, 3.1, 3.8, 4.6]) for (const o of [1.6, -1.6, 0, 3.0, -3.0]) {
        if (placed >= n) break;
        const x = Math.floor(bt.quay.x + ix * d + lx * o) + 0.5, y = Math.floor(bt.quay.y + iy * d + ly * o) + 0.5;
        if (!footprintFree(W, x, y, wx, wy, 0.35) || countAround(W, Math.floor(x), Math.floor(y), 1, T.WATER)) continue;
        add({ kind: 'house', x, y, wx, wy, h: 30, rh: 14, wall: 'stone', roof: 'tile', chimney: false, lit: false, speicher: true });
        for (const [px, py, pr] of [[x + lx * 0.2 - ix * 0.75, y + ly * 0.2 - iy * 0.75, 'fass'], [x - lx * 0.5 - ix * 0.8, y - ly * 0.5 - iy * 0.8, 'kisten']]) {
          const t = W.tiles[Math.floor(py) * W.N + Math.floor(px)];
          if (t !== T.WATER && t !== T.ROAD && t !== T.BRIDGE) W.buildings.push({ kind: 'prop', prop: pr, x: px, y: py, v: rng(), site: s.id });
        }
        placed++;
      }
      // Bootshaus am Ufer neben dem Kai (Schuppen, Naust, Schiffshaus des Arsenals): darf ans Wasser grenzen, steht aber
      // selbst auf trockenem Land; wd: Richtung zum Wasser (das Bild dreht sein Tor dorthin, render.js hafenBau)
      const bw = 1.5, bh = 1.5;
      boot: for (const o of [2.6, -2.6, 3.4, -3.4]) for (const d of [1.0, 1.5, 2.0]) {
        const x = Math.floor(bt.quay.x + ix * d + lx * o) + 0.5, y = Math.floor(bt.quay.y + iy * d + ly * o) + 0.5;
        if (!footprintFree(W, x, y, bw, bh, 0.25)) continue;
        let dry = true;
        for (const [ex, ey] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
          const t = W.tiles[Math.floor(y + ey * bh * 0.45) * W.N + Math.floor(x + ex * bw * 0.45)];
          if (t === T.WATER || t === T.ROAD || t === T.BRIDGE) dry = false;
        }
        if (!dry) continue;
        add({ kind: 'house', x, y, wx: bw, wy: bh, h: 18, rh: 12, wall: 'timber', roof: 'thatch', chimney: false, lit: false, bootshaus: true, wd: bt.dir });
        break boot;
      }
    });
  }
  // Werkstatt mit Amboss (Schmied) für die Tagesarbeit der Bewohner
  const smithy = () => {
    if (!['stadt', 'markt', 'dorf', 'halle', 'burg'].includes(s.type)) return;
    for (let k = 0; k < 40; k++) {
      const a = rng() * Math.PI * 2, r = 3 + rng() * Math.max(3, s.clear * 0.6);
      const x = Math.floor(s.x + Math.cos(a) * r) + 0.5, y = Math.floor(s.y + Math.sin(a) * r) + 0.5;
      if (!freeSpot(W, x, y, 2.3) || Math.hypot(x - s.x, y - s.y) < 2) continue;
      if (s.cityPlan && (!cityInside(s, x, y, 1) || !footprintFree(W, x, y, 1.0, 0.9, 0.05))) continue;
      add({ kind: 'house', x, y, wx: 1.0, wy: 0.9, h: 13, rh: 10, wall: 'timber', roof: 'thatch', chimney: true, lit: true, smithy: true });
      const ax = W.tiles[Math.floor(y + 0.3) * W.N + Math.floor(x + 0.9)] === T.WATER ? x - 0.9 : x + 0.9;
      W.buildings.push({ kind: 'prop', prop: 'amboss', x: ax, y: y + 0.3, v: rng(), site: s.id });
      return;
    }
  };
  // Wirtshaus mit Schild, Bänken und Fässern
  const tavern = (rMin = s.type === 'burg' ? 6.4 : 2.4, rSpan = 2.4) => {
    if (!['stadt', 'markt', 'dorf', 'halle', 'burg'].includes(s.type)) return;
    for (let k = 0; k < 60; k++) {
      const a = rng() * Math.PI * 2, r = rMin + rng() * rSpan;
      const x = Math.floor(s.x + Math.cos(a) * r) + 0.5, y = Math.floor(s.y + Math.sin(a) * r) + 0.5;
      if (!freeSpot(W, x, y, 2.5) || Math.hypot(x - s.x, y - s.y) < 2) continue;
      if (s.type === 'burg' && Math.hypot(x - s.x, y - s.y) < 5.8) continue;
      if (s.cityPlan && (!cityInside(s, x, y, 1) || !footprintFree(W, x, y, 1.5, 1.1, 0.05))) continue;
      add({ kind: 'house', x, y, wx: 1.5, wy: 1.1, h: 17, rh: 12, wall: 'timber', roof: 'thatch', chimney: true, lit: true, tavern: true, sign: rpick(rng, TAVERN_SIGNS) });
      W.buildings.push({ kind: 'prop', prop: 'fass', x: x + 0.95, y: y - 0.2, v: rng(), site: s.id });
      if (!s.tavern) s.tavern = { x, y: y + 0.85, name: `Gasthaus ${rpick(rng, TAVERN_NAMES)}` };
      (s.taverns || (s.taverns = [])).push({ x, y: y + 0.85 });
      return;
    }
  };
  if (s.plotSeat) tavern(s.clear + 8, 3);
  else if (s.type !== 'stadt' && s.type !== 'halle') tavern();
  switch (s.type) {
    case 'stadt':
      genCity(W, s, rng, add, house, props, smithy, tavern, hasCathedral);
      break;
    case 'markt': {
      // Marktplatz neben der Ortsmitte: Zelte im Halbkreis um einen freien Platz, die Stände in der Mitte, dahinter der
      // Pferch. Der Platz wird gesucht: Kein Zelt, kein Stand und kein Zaun darf einen Weg berühren (sonst bleiben Leute
      // und Wagen daran hängen, denn die Wegsuche hält Straßen frei, die genaue Kollision aber nicht), und alles steht auf
      // trockenem Land. Zuerst gesetzt, damit die Häuser sich darum herum ordnen.
      const offRoad = (x, y, wx, wy, m) => {
        for (let ty = Math.floor(y - wy / 2 - m); ty <= Math.floor(y + wy / 2 + m); ty++) for (let tx = Math.floor(x - wx / 2 - m); tx <= Math.floor(x + wx / 2 + m); tx++) {
          const t = W.tiles[ty * W.N + tx];
          if (t === T.ROAD || t === T.BRIDGE || t === T.WATER) return false;
        }
        return true;
      };
      const fits = (x, y, wx, wy) => offRoad(x, y, wx, wy, 0.45) && clearOfBuildings(W, x, y, wx, wy, 0.15);
      // Zelte auf dem Bogen hinter dem Platz (von der Ortsmitte abgewandt), Stände davor, Pferch auf der anderen Seite
      const layout = (mx, my, away) => {
        const tents = [];
        for (let k = 0; k < 5; k++) {
          const a = away + (k - 2) * 0.5;
          tents.push([mx + Math.cos(a) * 2.35, my + Math.sin(a) * 2.35]);
        }
        return { tents, stalls: [[mx - 0.55, my + 0.1], [mx + 0.6, my - 0.2]] };
      };
      let best = null;
      for (const r of [3.4, 4.4, 5.4, 6.6]) {
        for (let d = 0; d < 12 && !best; d++) {
          const dir = (d / 12) * Math.PI * 2, mx = s.x + Math.cos(dir) * r, my = s.y + Math.sin(dir) * r;
          if (!fits(mx, my, 1.8, 1.8)) continue;
          const L = layout(mx, my, dir);
          const ok = L.tents.filter(([x, y]) => fits(x, y, 0.9, 0.9) && offRoad(x, y + 0.35, 0.9, 0.7, 0.2));
          if (ok.length >= 4) best = { mx, my, dir, tents: ok, stalls: L.stalls };
        }
        if (best) break;
      }
      if (best) {
        for (const [x, y] of best.tents) add({ kind: 'tent', x, y, wx: 0.9, wy: 0.9, color: rpick(rng, ['#a33b32', '#3d6fa3', '#d6ad4c', '#e8e0cc', '#5b8a3c']), noCost: true });
        best.stalls.forEach(([x, y], k) => { if (fits(x, y, 0.8, 0.6)) add({ kind: 'stall', x, y, color: k ? '#d6ad4c' : '#a33b32', noCost: true, wx: 0.8, wy: 0.6 }); });
        // Pferch: ein kurzer Zaun seitlich neben dem Platz, nur wo kein Weg verläuft (der Zugang von der Ortsmitte bleibt frei)
        const side = best.dir + Math.PI / 2, px = best.mx + Math.cos(side) * 2.9, py = best.my + Math.sin(side) * 2.9;
        if (offRoad(px, py, 3.0, 0.3, 0.5) && clearOfBuildings(W, px, py, 3.0, 0.3, 0.1)) add({ kind: 'fence', x: px, y: py, x1: px - 1.5, x2: px + 1.5, wx: 3.0, wy: 0.3, noCost: true });
        s.marketSquare = { x: best.mx, y: best.my };
      }
      smithy();
      ring(9, 7, s.clear - 0.5, (x, y) => house(x, y, { roof: rng() < 0.3 ? 'tile' : 'thatch' }));
      ring(7, 3.2, 6.6, (x, y) => house(x, y, { roof: rng() < 0.4 ? 'tile' : 'thatch' }));
      break;
    }
    case 'dorf':
      // Dörfer in den Lücken (doerfer.js): ein paar Katen um Brunnen und Krug, nicht überall ein Schmied
      if (s.klein) { ring(4 + Math.floor(rng() * 3), 2.4, s.clear - 0.8, (x, y) => house(x, y)); if (rng() < 0.4) smithy(); }
      else { ring(8 + Math.floor(rng() * 4), 2.4, s.clear - 0.8, (x, y) => house(x, y)); smithy(); }
      { const wl = freeArea(W, s.x + 0.9, s.y + 0.7, 0.6, 0.6, 0.2, 3); if (wl) add({ kind: 'well', x: wl.x, y: wl.y, wx: 0.4, wy: 0.4, noCost: true }); }
      break;
    case 'halle': {
      const lh = freeArea(W, s.x - 0.4, s.y - 1.6, 3.2, 1.4, 0.3, 2.5) || { x: s.x - 0.4, y: s.y - 1.6 };
      add({ kind: 'longhall', x: lh.x, y: lh.y, wx: 3.2, wy: 1.4, h: 20 });
      tavern(2.4, 1.2);
      if (!s.tavern) tavern(5.6, 2.5);
      ring(3, 2.2, 3.4, (x, y) => house(x, y, { wall: 'wood' }), 1.7);
      s.palisade = PALISADE_R;
      break;
    }
    case 'burg':
      s.castleLevel = s.castleLevel || (s.id === 'torquilstone' ? 3 : 2);
      // Sitzburgen der Mitspieler: Die Gebäude stehen auf Bauplätzen wie bei dir, dazu nur ein paar Katen weiter draußen
      if (s.plotSeat) { ring(s.plotSeat ? 8 : 5, s.clear + 9, s.clear + 11, (x, y) => house(x, y)); break; }
      ring(12, 6.4, s.clear - 0.5, (x, y) => house(x, y));
      smithy();
      break;
    case 'abtei': {
      // Klosteranlage (seit 0.8.39): die Abteikirche als große Basilika nach Landesart (wo eine Kathedrale steht, ist sie
      // die Abteikirche), südlich davon der Konvent mit Kreuzgang, Kapitelsaal, Dormitorium und Refektorium, dazu
      // Zehntscheune und Gästehaus aus Stein, ein Kräutergarten mit Brunnen; die Klosterleute wohnen drumherum.
      // Der Mönchsfriedhof kommt später neben die Kirche (placeCemetery).
      const cat = hasCathedral ? W.buildings.find((b) => b.site === s.id && b.kind === 'landmark' && b.lm === 'kathedrale') : null;
      let kirche = null;
      if (!hasCathedral) {
        for (const [wx, wy] of [[4.6, 2.5], [4.0, 2.2], [3.0, 2.4]]) {
          const ch = freeArea(W, s.x - 0.3, s.y - 2.9, wx, wy, 0.3, 4);
          if (ch) { kirche = add({ kind: 'church', x: ch.x, y: ch.y, wx, wy, h: wx >= 4 ? 40 : 34, big: true, abbey: true, basilika: wx >= 4 }); break; }
        }
      }
      const main = kirche || cat;
      let konvent = null;
      // Der Konvent schließt an die Kirche an: am liebsten südlich, sonst westlich, nördlich oder östlich (der Weg zur
      // Ortsmitte läuft oft schon südlich der Kirche)
      if (main) {
        for (const [dx, dy] of [[0.3, main.wy / 2 + 1.8], [-main.wx / 2 - 2.1, 0.2], [0.3, -main.wy / 2 - 2.65], [main.wx / 2 + 2.1, 0.2]]) {
          const sp = freeArea(W, main.x + dx, main.y + dy, 3.6, 3.0, 0.3, 2);
          if (sp) { konvent = add({ kind: 'house', x: sp.x, y: sp.y, wx: 3.6, wy: 3.0, h: 26, rh: 16, wall: 'stone', roof: 'tile', lit: true, kloster: true }); break; }
        }
      }
      const ref = konvent || main || { x: s.x, y: s.y, wx: 2, wy: 2 };
      // Zehntscheune westlich und Gästehaus südöstlich des Konvents (seine Tür liegt nach Süden und bleibt frei)
      for (const [dx, dy] of [[-ref.wx / 2 - 1.2, 0.3], [ref.wx / 2 + 1.3, ref.wy / 2 + 1.3]]) {
        const sp = freeArea(W, ref.x + dx, ref.y + dy, 1.45, 1.15, 0.3, 2.5);
        if (sp) add({ kind: 'house', x: sp.x, y: sp.y, wx: 1.45, wy: 1.15, h: 18, rh: 12, wall: 'stone', roof: 'tile', lit: true, stein: true });
      }
      // Klostergarten (seit 0.8.42): ein großer Kräutergarten (Beete im Raster, in der Mitte der Brunnen), daneben die
      // Gemüsebeete und der Obstgarten mit Apfelbäumen in Reihen. Die Mönche jäten, ernten und beten dazwischen (life.js).
      const beet = (x, y) => {
        const t = W.tiles[Math.floor(y) * W.N + Math.floor(x)];
        if (t !== T.WATER && t !== T.ROAD && t !== T.BRIDGE) W.buildings.push({ kind: 'prop', prop: 'beet', x, y, v: rng(), site: s.id });
      };
      const RASTER = [-1.35, -0.45, 0.45, 1.35];
      let gp = null;
      for (const [dx, dy] of [[ref.wx / 2 + 2.4, -0.6], [-ref.wx / 2 - 2.3, -1.6], [-0.6, ref.wy / 2 + 3.0], [ref.wx / 2 + 2.2, -ref.wy / 2 - 2.4]]) {
        if ((gp = freeArea(W, ref.x + dx, ref.y + dy, 3.6, 3.6, 0.2, 3))) break;
      }
      if (gp) {
        add({ kind: 'well', x: gp.x, y: gp.y, wx: 0.4, wy: 0.4, noCost: true });
        for (const u of RASTER) for (const v of RASTER) if (Math.abs(u) > 1 || Math.abs(v) > 1) beet(gp.x + u, gp.y + v);
      } else { const wl = freeArea(W, s.x + 0.4, s.y + 1.1, 0.6, 0.6, 0.2, 2.5); if (wl) add({ kind: 'well', x: wl.x, y: wl.y, wx: 0.4, wy: 0.4, noCost: true }); }
      // Gemüsebeete: zwei Reihen neben dem Kräutergarten
      const g0 = gp || ref;
      for (const [dx, dy] of [[0, 2.9], [0, -2.9], [4.0, 0], [-4.0, 0]]) {
        const vg = freeArea(W, g0.x + dx, g0.y + dy, 3.6, 1.8, 0.2, 2.5);
        if (vg) { for (const u of RASTER) for (const v of [-0.45, 0.45]) beet(vg.x + u, vg.y + v); break; }
      }
      // Obstgarten: Apfelbäume in drei Reihen (world.obstTrees, die Bäume zeichnet die Baumschicht)
      for (const [dx, dy] of [[-6.5, 2.0], [6.5, 2.0], [0, 6.5], [-6.5, -3.0], [6.5, -3.0], [0, -7.0]]) {
        const og = freeArea(W, ref.x + dx, ref.y + dy, 5.2, 3.9, 0.3, 4);
        if (!og) continue;
        let n = 0;
        for (const u of [-1.95, -0.65, 0.65, 1.95]) for (const v of [-1.3, 0, 1.3]) {
          const x = og.x + u + (rng() - 0.5) * 0.2, y = og.y + v + (rng() - 0.5) * 0.2, t = W.tiles[Math.floor(y) * W.N + Math.floor(x)];
          if (t === T.WATER || t === T.ROAD || t === T.BRIDGE) continue;
          W.obstTrees.push({ kind: 'laub', obst: true, x, y, v: 0, s: 0.62 + rng() * 0.16, site: s.id });
          n++;
        }
        // Platz freihalten, damit kein Haus zwischen die Bäume gesetzt wird
        if (n) W.buildings.push({ kind: 'prop', prop: 'obstgarten', x: og.x, y: og.y, wx: 5.2, wy: 3.9, site: s.id, noCost: true });
        break;
      }
      ring(6, 5.2, s.clear - 0.3, (x, y) => house(x, y));
      break;
    }
    case 'mine':
      // Stollen im Hang, Abraumhalde, Erzhaufen, Karren und die Hütten der Bergleute
      add({ kind: 'stollen', x: s.x - 0.6, y: s.y - 1.8, wx: 2.4, wy: 1.5, ore: s.ore, noCost: true });
      add({ kind: 'halde', x: s.x + 2.3, y: s.y - 1.5, wx: 2.2, wy: 1.8, ore: s.ore, noCost: true });
      W.buildings.push({ kind: 'prop', prop: 'erzhaufen', ore: s.ore, x: s.x + 0.7, y: s.y + 0.1, v: rng(), site: s.id });
      W.buildings.push({ kind: 'prop', prop: 'karren', x: s.x - 0.5, y: s.y + 0.5, v: rng(), site: s.id });
      W.buildings.push({ kind: 'prop', prop: 'holzstapel', x: s.x - 2.2, y: s.y + 0.4, v: rng(), site: s.id });
      ring(3, 2.6, s.clear + 0.5, (x, y) => house(x, y, { wall: rng() < 0.5 ? 'wood' : 'stone', roof: 'thatch', wx: 1.0, wy: 0.85 }), 1.9);
      break;
    case 'einsiedelei':
      // Klause des Einsiedlers und der heilige Ort daneben
      add({ kind: 'klause', x: s.x - 0.9, y: s.y - 0.7, wx: 1.2, wy: 1.2, h: 15, noCost: true });
      add({ kind: 'mystic', x: s.x + 1.3, y: s.y + 0.2, feature: s.feature, wx: 2.2, wy: 2.0, noCost: true });
      W.buildings.push({ kind: 'prop', prop: 'beet', x: s.x - 1.0, y: s.y + 0.9, v: rng(), site: s.id });
      W.buildings.push({ kind: 'prop', prop: 'holzstapel', x: s.x - 2.0, y: s.y - 0.2, v: rng(), site: s.id });
      break;
    case 'lager':
      for (let k = 0; k < 5; k++) {
        const a = k / 5 * Math.PI * 2 + rng() * 0.4;
        add({ kind: 'tent', x: s.x + Math.cos(a) * 1.9, y: s.y + Math.sin(a) * 1.9, wx: 0.9, wy: 0.9, color: rpick(rng, ['#6d6a4a', '#5c6640', '#7a6a4a']), noCost: true });
      }
      add({ kind: 'fire', x: s.x + 0.2, y: s.y + 0.2, noCost: true });
      break;
    default:
      break;
  }
  if (s.realm === 'fl') flemishExtras(W, s, rng, add);
}

// Kurzer Hash eines Namens (für den eigenen Zufall eines Ortes)
function strHash(str) {
  let h = 2166136261;
  for (let k = 0; k < str.length; k++) h = Math.imul(h ^ str.charCodeAt(k), 16777619);
  return h >>> 0;
}

// Grachten in Brügge: ein Ring zwischen den Ringgassen und ein Arm hinaus durch die Stadtmauer. Wo schon ein Weg liegt,
// wird er zur Brücke; die Hauptstraßen queren den Ring später auf Brücken (genCity), die Ringgassen enden am Wasser.
function carveGrachten(W, s, rng) {
  const N = W.N, R = s.clear - 1, rr = R * 0.56;
  const wet = (x, y) => {
    if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) return;
    const i = y * N + x, t = W.tiles[i];
    if (t === T.WATER || t === T.BRIDGE) return;
    W.tiles[i] = t === T.ROAD ? T.BRIDGE : T.WATER;
  };
  for (let y = Math.floor(s.y - rr - 2); y <= s.y + rr + 2; y++) for (let x = Math.floor(s.x - rr - 2); x <= s.x + rr + 2; x++) {
    if (Math.abs(Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) - rr) < 0.62) wet(x, y);
  }
  const a = rng() * Math.PI * 2;
  for (let r = rr; r < R + 2.5; r += 0.3) wet(Math.floor(s.x + Math.cos(a) * r), Math.floor(s.y + Math.sin(a) * r));
  s.gracht = { r: rr, arm: a };
}

// Flandern: Windmühlen vor dem Ort; in Brügge Lastkähne auf der Gracht und ein Tretkran am Kai
function flemishExtras(W, s, rng, add) {
  const N = W.N;
  const mills = s.type === 'stadt' ? 3 : s.type === 'markt' ? 2 : 1;
  for (let k = 0, placed = 0; k < 120 && placed < mills; k++) {
    const a = rng() * Math.PI * 2, r = s.clear + 0.8 + rng() * 3.5;
    const x = Math.floor(s.x + Math.cos(a) * r) + 0.5, y = Math.floor(s.y + Math.sin(a) * r) + 0.5;
    if (x < 3 || y < 3 || x >= N - 3 || y >= N - 3) continue;
    const t = W.tiles[Math.floor(y) * N + Math.floor(x)];
    if (t !== T.GRASS && t !== T.FIELD) continue;
    if (!freeSpot(W, x, y, 2.4) || countAround(W, Math.floor(x), Math.floor(y), 2, T.WATER) || countAround(W, Math.floor(x), Math.floor(y), 1, T.ROAD)) continue;
    add({ kind: 'deko', name: 'windmuehle', x, y, wx: 1.0, wy: 1.0, solid: true });
    placed++;
  }
  if (!s.gracht) return;
  const { r: rr } = s.gracht;
  const isWet = (x, y) => W.tiles[Math.floor(y) * N + Math.floor(x)] === T.WATER;
  // Lastkähne längs der Gracht, die Längsseite nach der Richtung des Rings
  for (let k = 0, placed = 0; k < 40 && placed < 3; k++) {
    const a = rng() * Math.PI * 2;
    const x = Math.floor(s.x + Math.cos(a) * rr) + 0.5, y = Math.floor(s.y + Math.sin(a) * rr) + 0.5;
    if (!isWet(x, y) || !isWet(x + Math.sin(a) * 0.9, y - Math.cos(a) * 0.9)) continue;
    if (W.buildings.some((b) => b.name === 'lastkahn' && Math.hypot(b.x - x, b.y - y) < 4)) continue;
    // Ringrichtung (−sin a, cos a): mehr entlang y als entlang x heißt, das Bild bleibt ungespiegelt
    add({ kind: 'deko', name: 'lastkahn', x, y, flip: Math.abs(Math.sin(a)) > Math.abs(Math.cos(a)), noCost: true });
    placed++;
  }
  // Tretkran auf einem Feld am Kai, nahe dem Markt
  for (let k = 0; k < 80; k++) {
    const a = rng() * Math.PI * 2, r = rr + (rng() < 0.5 ? -1 : 1);
    const x = Math.floor(s.x + Math.cos(a) * r) + 0.5, y = Math.floor(s.y + Math.sin(a) * r) + 0.5;
    const t = W.tiles[Math.floor(y) * N + Math.floor(x)];
    if (t === T.WATER || t === T.ROAD || t === T.BRIDGE || !countAround(W, Math.floor(x), Math.floor(y), 1, T.WATER)) continue;
    if (!freeSpot(W, x, y, 1.3)) continue;
    add({ kind: 'deko', name: 'tretkran', x, y, wx: 0.9, wy: 0.9, solid: true });
    break;
  }
}

// Einzelhöfe abseits der Orte, nahe an Straßen: Das Land wirkt bewohnt
function addFarms(W, rng) {
  const N = W.N;
  W.farms = [];
  const settled = new Set(W.sites.map((s) => s.land));
  const roadNear = (x, y, r) => {
    for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      const tx = x + ox, ty = y + oy;
      if (tx >= 0 && ty >= 0 && tx < N && ty < N && W.tiles[ty * N + tx] === T.ROAD) return true;
    }
    return false;
  };
  for (let tries = 0; tries < 24000 * MAP_AREA && W.farms.length < Math.round(150 * MAP_AREA * 0.8 * landAnteil(W)); tries++) {
    const x = 10 + Math.floor(rng() * (N - 20)), y = 10 + Math.floor(rng() * (N - 20));
    const i = y * N + x;
    if (W.tiles[i] !== T.GRASS || !settled.has(W.landId[i]) || !inEngland(W, x, y)) continue;
    // Die billigen Prüfungen zuerst (Straße in der Nähe), die Vergleiche mit allen Orten und Höfen zuletzt
    if (countAround(W, x, y, 3, T.WATER) || countAround(W, x, y, 1, T.ROAD) || countAround(W, x, y, 2, T.HILLS) > 3) continue;
    if (!roadNear(x, y, 6)) continue;
    if (sitesNear(W, x, y, 80).some((s) => Math.hypot(s.tx - x, s.ty - y) < s.clear + 7)) continue;
    if (W.farms.some((f) => Math.hypot(f.tx - x, f.ty - y) < 10)) continue;
    W.farms.push({ id: `hof${W.farms.length}`, type: 'hof', name: 'Gehöft', tx: x, ty: y, x: x + 0.5, y: y + 0.5, clear: 3, land: W.landId[i] });
  }
  // Ackerstreifen neben jedem Hof
  for (const f of W.farms) {
    const n = 1 + Math.floor(rng() * 2);
    for (let k = 0; k < n; k++) {
      const a = rng() * Math.PI * 2, r = 2.6 + rng() * 1.5;
      const cx = Math.floor(f.x + Math.cos(a) * r), cy = Math.floor(f.y + Math.sin(a) * r);
      const w = 2 + Math.floor(rng() * 2), h = 2 + Math.floor(rng() * 2);
      for (let yy = cy; yy < cy + h; yy++) for (let xx = cx; xx < cx + w; xx++) {
        if (xx < 1 || yy < 1 || xx >= N - 1 || yy >= N - 1) continue;
        if (W.tiles[yy * N + xx] === T.GRASS) W.tiles[yy * N + xx] = T.FIELD;
      }
    }
  }
}

function genFarm(W, f, rng) {
  const add = (b) => { b.site = f.id; W.buildings.push(b); if (b.wx && !b.noCost) markCost(W, b); return b; };
  add({ kind: 'house', x: f.x, y: f.y, wx: 1.1 + rng() * 0.4, wy: 0.9 + rng() * 0.3, h: (12 + rng() * 4) * 1.2, rh: (12 + rng() * 4) * 1.2, wall: rpick(rng, ['plaster', 'timber', 'timber', 'wood']), roof: 'thatch', chimney: false, lit: rng() < 0.8 });
  if (rng() < 0.55 && freeSpot(W, f.x + 1.8, f.y - 0.6, 1.2)) add({ kind: 'house', x: f.x + 1.8, y: f.y - 0.6, wx: 1.3, wy: 0.9, h: 11, rh: 12, wall: 'wood', roof: 'thatch', chimney: false, lit: false });
  const kinds = ['heu', 'holzstapel', 'beet', 'karren', 'heu', 'beet'];
  const n = 1 + Math.floor(rng() * 3);
  for (let k = 0; k < n; k++) {
    const x = f.x + (rng() - 0.3) * 2.6, y = f.y + 0.9 + rng() * 1.2;
    const t = W.tiles[Math.floor(y) * W.N + Math.floor(x)];
    if (t === T.WATER || t === T.ROAD || t === T.BRIDGE) continue;
    W.buildings.push({ kind: 'prop', prop: rpick(rng, kinds), x, y, v: rng(), site: f.id });
  }
}

// Sehenswürdigkeiten: Stonehenge als Steinkreis, der Hadrianswall als Kette von Mauerresten
function placePois(W, rng) {
  const N = W.N;
  W.pois = [];
  W.wallRuins = [];
  for (const p of POIS) {
    // Kleine Kampagne: nur, was in England liegt
    if (W.england) { const g0 = geoToTile(p.lon, p.lat); if (!inEngland(W, g0.x, g0.y) || W.sea[Math.floor(g0.y) * N + Math.floor(g0.x)]) continue; }
    if (p.kind === 'wall') {
      const P = p.pts.map(([lon, lat]) => geoToTile(lon, lat));
      for (let k = 0; k + 1 < P.length; k++) {
        const a = P[k], b = P[k + 1], len = Math.hypot(b.x - a.x, b.y - a.y), dir = Math.atan2(b.y - a.y, b.x - a.x);
        for (let d = 0; d < len; d += 0.9) {
          const x = a.x + ((b.x - a.x) * d) / len, y = a.y + ((b.y - a.y) * d) / len;
          const t = W.tiles[Math.floor(y) * N + Math.floor(x)];
          if (t === T.WATER || t === T.ROAD || t === T.BRIDGE || t === T.FIELD) continue;
          if (rng() < 0.22) continue;
          W.wallRuins.push({ x, y, dir, h: 6 + rng() * 10, tower: W.wallRuins.length % 9 === 4 });
        }
      }
      const mid = geoToTile(p.lon, p.lat);
      W.pois.push({ ...p, x: mid.x, y: mid.y });
      continue;
    }
    const g = geoToTile(p.lon, p.lat);
    const near = nearestWalkableTile(W, Math.floor(g.x), Math.floor(g.y));
    let spot = { x: near.x + 0.5, y: near.y + 0.5 };
    for (let r = 0; r < 6; r++) { if (footprintFree(W, spot.x, spot.y, 3, 3, 0)) break; spot = { x: near.x + 0.5 + r, y: near.y + 0.5 - r }; }
    W.buildings.push({ kind: 'stonehenge', x: spot.x, y: spot.y, wx: 3, wy: 3, noCost: true, label: p.name, site: null });
    W.pois.push({ ...p, x: spot.x, y: spot.y });
  }
}

// Äcker: je Feld die Saat in Reihen als Objekt (render.js wählt das Bild nach Jahreszeit). Die Reihen laufen in
// Blöcken von 4 × 4 Feldern gleich, damit ein Acker einheitlich aussieht.
// Bäume, Büsche, Felsen, Schilf, Äcker und Mauerreste je Kartenstück (CHUNK × CHUNK Felder). Sie werden erst erzeugt,
// wenn jemand das Stück braucht (Zeichnen, Holzsammler, Turnierplatz), mit eigenem Zufall je Stück: So sieht jedes Stück
// bei jedem Aufruf und bei allen Mitspielern gleich aus, ohne dass Millionen Objekte für die ganze Welt im Speicher liegen.
// Zuletzt benutzte Stücke bleiben zwischengespeichert.
const CHUNK_CACHE_MAX = 6000;
function prepareChunkObjs(W) {
  const N = W.N;
  // Sperrmaske: 2 = Ortskern (nichts), 1 = neben Gebäuden (auf Gras nichts)
  const keep = new Uint8Array(N * N);
  const mark = (cx, cy, r) => {
    for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      if (x >= 0 && y >= 0 && x < N && y < N && Math.hypot(x + 0.5 - cx, y + 0.5 - cy) <= r) keep[y * N + x] = 2;
    }
  };
  for (const s of W.sites) mark(s.x, s.y, s.type === 'lager' ? 2.8 : s.clear + 1);
  for (const f of W.farms) mark(f.x, f.y, 3.6);
  for (const c of W.camps || []) mark(c.x, c.y, 2.2);
  for (const b of W.buildings) {
    const rx = (b.wx || 0.6) / 2 + 0.7, ry = (b.wy || 0.6) / 2 + 0.7;
    for (let y = Math.floor(b.y - ry); y <= Math.floor(b.y + ry); y++) for (let x = Math.floor(b.x - rx); x <= Math.floor(b.x + rx); x++) {
      if (x >= 0 && y >= 0 && x < N && y < N && !keep[y * N + x]) keep[y * N + x] = 1;
    }
  }
  for (const r of W.wallRuins) mark(r.x, r.y, 0.9);
  W.treeKeep = keep;
  // Obstbäume der Klostergärten je Kartenstück
  W.obstAt = new Map();
  for (const o of W.obstTrees || []) {
    const ci = Math.floor(o.y / CHUNK) * W.CN + Math.floor(o.x / CHUNK);
    if (!W.obstAt.has(ci)) W.obstAt.set(ci, []);
    W.obstAt.get(ci).push(o);
  }
  W.ruinsAt = new Map();
  for (const r of W.wallRuins) {
    const ci = Math.floor(r.y / CHUNK) * W.CN + Math.floor(r.x / CHUNK);
    if (!W.ruinsAt.has(ci)) W.ruinsAt.set(ci, []);
    W.ruinsAt.get(ci).push(r);
  }
  W.chunkCache = new Map();
}
export function chunkObjs(W, ci) {
  const C = W.chunkCache;
  let list = C.get(ci);
  if (list) { C.delete(ci); C.set(ci, list); return list; }
  list = genChunkObjs(W, ci);
  C.set(ci, list);
  if (C.size > CHUNK_CACHE_MAX) C.delete(C.keys().next().value);
  return list;
}
function genChunkObjs(W, ci) {
  const N = W.N, CN = W.CN, keep = W.treeKeep, out = [];
  const cx0 = (ci % CN) * CHUNK, cy0 = Math.floor(ci / CN) * CHUNK;
  const rng = mulberry32((W.seed ^ Math.imul(ci + 1, 0x9E3779B1)) >>> 0);
  const nearSite = (x, y) => keep[Math.floor(y) * N + Math.floor(x)] === 2;
  const nearBuilding = (x, y) => keep[Math.floor(y) * N + Math.floor(x)] >= 1;
  for (let y = cy0; y < cy0 + CHUNK; y++) for (let x = cx0; x < cx0 + CHUNK; x++) {
    const t = W.tiles[y * N + x];
    let n = 0, kind = 'laub';
    if (t === T.FOREST) { n = rng() < 0.55 ? 2 : 1; if (rng() < 0.22) kind = 'mix'; }
    else if (t === T.GRASS && rng() < 0.03) n = 1;
    else if ((t === T.GRASS || t === T.SAND) && rng() < 0.045) { n = 1; kind = 'busch'; }
    else if (t === T.HILLS && W.wallStatic && (W.wallStatic[y * N + x] & 2)) {
      // Hochalpen: über der Baumgrenze nur Felsbrocken, darunter am Rand des Felsgürtels vereinzelt Zirben
      const e = W.elev[y * N + x];
      if (rng() < (e > 128 ? 0.05 : 0.1)) { n = 1; kind = 'fels'; } else if (e < 100 && rng() < 0.05) { n = 1; kind = 'nadel'; }
    }
    else if (t === T.HILLS) { if (rng() < 0.12) { n = 1; kind = 'fels'; } else if (rng() < 0.08) { n = 1; kind = 'nadel'; } }
    for (let k = 0; k < n; k++) {
      const ox = x + 0.15 + rng() * 0.7, oy = y + 0.15 + rng() * 0.7;
      if (nearSite(ox, oy)) continue;
      if (t === T.GRASS && nearBuilding(ox, oy)) continue;
      let kk = kind === 'mix' ? (k === 0 ? 'busch' : 'laub') : kind;
      if (kk === 'laub' && (W.elev[y * N + x] > 56 || rng() < 0.3)) kk = 'nadel';
      out.push({ kind: kk, x: ox, y: oy, v: Math.floor(rng() * 3), s: 0.8 + rng() * 0.45 });
    }
    // Schilf an Fluss- und Seeufern, im Wald hier und da ein umgestürzter Stamm oder ein Baumstumpf
    const hx = hash2(x, y, 517);
    let extra = null;
    if ((t === T.GRASS || t === T.SAND) && hx < 0.4) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const j = ny * N + nx;
        if (W.tiles[j] === T.WATER && !W.sea[j]) { extra = { kind: 'schilf', x: x + 0.5 + dx * 0.25, y: y + 0.5 + dy * 0.25 }; break; }
      }
    } else if (t === T.FOREST && hx < 0.022) extra = { kind: 'stamm', x: x + 0.5, y: y + 0.5 };
    else if (t === T.GRASS && hash2(x, y, 522) < 0.03) extra = { kind: 'blumen', x: x + 0.2 + hash2(x, y, 523) * 0.6, y: y + 0.2 + hash2(x, y, 524) * 0.6 };
    else if (t === T.FOREST && hx < 0.045) extra = { kind: 'stumpf', x: x + 0.3 + hash2(x, y, 518) * 0.4, y: y + 0.3 + hash2(x, y, 519) * 0.4 };
    if (extra && !nearSite(extra.x, extra.y) && !nearBuilding(extra.x, extra.y)) {
      out.push({ ...extra, v: Math.floor(hash2(x, y, 520) * 2), s: 0.85 + hash2(x, y, 521) * 0.3 });
    }
  }
  for (const o of (W.obstAt && W.obstAt.get(ci)) || []) out.push(o);
  for (const r of W.ruinsAt.get(ci) || []) out.push({ kind: 'mauer', x: r.x, y: r.y, dir: r.dir, h: r.h, tower: r.tower, v: 0, s: 1 });
  for (let y = cy0; y < cy0 + CHUNK; y++) for (let x = cx0; x < cx0 + CHUNK; x++) {
    if (W.tiles[y * N + x] !== T.FIELD) continue;
    out.push({ kind: 'feld', x: x + 0.5, y: y + 0.5, ori: hash2(x >> 2, y >> 2, 515) < 0.5 ? 'x' : 'y', v: hash2(x, y, 516), s: 1 });
  }
  return out;
}
// Für Tests
if (typeof window !== 'undefined') window.__ritterW = { isWalkable, findPath, iceAt };

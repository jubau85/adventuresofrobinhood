// Bauplätze der eigenen Burg. Der Bergfried bleibt der Kern, ringsum liegen Plätze, die man frei mit Gebäuden
// belegt, manche auch mehrfach (nur Holzfäller ist erlaubt). Die Burgart legt Mauerring und Plätze fest:
// Eine Turmburg hat einen engen Ring mit 4 Plätzen innen und 16 davor, eine Ringburg 8 und 10, eine Festung
// 12 innen und nur noch 4 davor. Innen ist ein Platz 2 × 2 Felder groß, davor 3 × 3. Innen ist alles geschützt;
// davor ruht bei einer Belagerung die Arbeit, und die Belagerer brennen einiges nieder (castle.js).

import { G } from './state.js';
import { T, BUILDINGS } from './data.js';
import { tileAt } from './world.js';

// R: Mauerring der Kernburg (Felder von der Mitte); im Mehrspieler stehen die Grafschaftsburgen in der Welt und behalten
// ihre alte Größe (R0, inner0, outer0). Seit der doppelten Karte ist um Ashcombe Platz für eine weite Burg: Im Hof stehen
// genug Werkstätten und Unterkünfte, und eine Besatzung von vielen Bannern hat Raum. Der äußere Ring liegt RING2 Felder
// weiter draußen (BUILDINGS.aussenring).
// R: Mauerring deiner Burg Ashcombe (seit 0.8.52 je ein Feld weiter, der Hof war zu eng), R0: Sitzburgen im Mehrspieler.
// Der äußere Ring liegt RING2 weiter draußen; bis dorthin hält die Welt Ashcombe frei von Straßen (world.js HOF).
export const CASTLE_TYPES = {
  turm: { name: 'Turmburg', R: 7, R0: 4, inner: 6, inner0: 4, outer: 16, outer0: 16, def: 0, desc: 'Ein enger Mauerring um den Bergfried: wenig Platz im Hof, viel Land davor.' },
  ring: { name: 'Ringburg', R: 9, R0: 5, inner: 12, inner0: 8, outer: 12, outer0: 10, def: 15, desc: 'Ein weiter Mauerring mit Platz für Werkstätten und Unterkünfte im Hof.' },
  festung: { name: 'Festung', R: 11, R0: 6, inner: 18, inner0: 12, outer: 8, outer0: 4, def: 35, desc: 'Ein mächtiger Mauerring, fast alles liegt geschützt im Hof, davor bleibt wenig Land.' },
};
export const RING2 = 7;
export const TYPE_IDS = Object.keys(CASTLE_TYPES);
// Äcker, Weiden, Holzfäller und Steinbruch brauchen Land vor der Mauer
export const OUTER_ONLY = { felder: 1, schafzucht: 1, holzfaeller: 1, steinbruch: 1 };
// Mehrfach baubar (die Erträge addieren sich); alles andere gibt es nur einmal
export const STACKABLE = { felder: 1, schafzucht: 1, holzfaeller: 1, steinbruch: 1, wehr: 1 };
export const PLOT_BUILDINGS = Object.keys(BUILDINGS).filter((id) => id !== 'burg' && id !== 'aussenring');

export function castleType() { const t = G.s && G.s.castle && G.s.castle.type; return CASTLE_TYPES[t] ? t : 'turm'; }
// Mehrspieler: Die Grafschaftsburgen stehen in der Welt und behalten ihre Größe
function seatCastles() { return !!(G.s && G.s.seat); }
export function ringR(type = castleType()) { const d = CASTLE_TYPES[type]; return seatCastles() ? d.R0 : d.R; }
// Äußerer Ring (nur deine eigene Burg Ashcombe): 0, wenn keiner gebaut ist
export function outerR(type = castleType()) { return !seatCastles() && G.s && G.s.castle && G.s.castle.outer ? ringR(type) + RING2 : 0; }

// Lage der Plätze, je Burgart einmal berechnet. Kachelversatz zur Burgmitte: Die Mauer liegt auf ±R, innen bleiben
// der Bergfried (−3 … 0 in beiden Richtungen) und der Weg vom Tor (x −1 … 0) frei; in Ashcombe verteilt spreadInner
// die Plätze über den Hof, in den Sitzburgen des Mehrspielers liegen sie wie bisher dicht um die Mitte. Davor bleibt ein Feld Abstand zur
// Mauer, zwischen den Plätzen ein Weg, und die Straße zum Tor bleibt offen. Wasser, Straßen und Wald sind tabu.
export function plotLayout(s, type = castleType()) {
  const seat = seatCastles(), R = ringR(type), key = `plots_${type}_${R}`;
  if (s[key]) return s[key];
  const d0 = CASTLE_TYPES[type], W = G.world;
  const def = { inner: seat ? d0.inner0 : d0.inner, outer: seat ? d0.outer0 : d0.outer };
  // Das Band des äußeren Rings bleibt frei, auch solange er noch nicht steht (sonst müssten Gebäude beim Bau umziehen)
  const R2 = seat ? 0 : R + RING2;
  const used = new Set(), K = (x, y) => `${x},${y}`;
  const out = [];
  const take = (x0, y0, n, inner) => {
    for (let y = y0; y < y0 + n; y++) for (let x = x0; x < x0 + n; x++) used.add(K(x, y));
    const c = (n - 1) / 2;
    // In der Vorburg: zwischen Kernburg und äußerem Ring
    const vorburg = !inner && !!R2 && Math.max(Math.abs(x0), Math.abs(y0), Math.abs(x0 + n - 1), Math.abs(y0 + n - 1)) < R2 - 1;
    out.push({ i: out.length, dx: x0 + c, dy: y0 + c, x: s.x + x0 + c, y: s.y + y0 + c, size: n, inner, vorburg, x0, y0 });
  };
  // Innen: alle 2 × 2-Lagen, nach Abstand zur Mitte des Hofs; wer zuerst passt, bekommt den Platz
  const freeIn = (x, y) => !(x >= -3 && x <= 0 && y >= -3 && y <= 0) && !((x === -1 || x === 0) && y >= 0) && Math.max(Math.abs(x), Math.abs(y)) <= R - 1;
  const candIn = [];
  for (let y = -(R - 1); y <= R - 2; y++) for (let x = -(R - 1); x <= R - 2; x++) candIn.push([x, y]);
  candIn.sort((a, b) => Math.hypot(a[0] + 0.5 - 1, a[1] + 0.5) - Math.hypot(b[0] + 0.5 - 1, b[1] + 0.5) || a[1] - b[1] || a[0] - b[0]);
  if (seat) {
    for (const [x, y] of candIn) {
      if (out.length >= def.inner) break;
      let ok = true;
      for (let j = 0; j < 2 && ok; j++) for (let i = 0; i < 2; i++) if (!freeIn(x + i, y + j) || used.has(K(x + i, y + j))) { ok = false; break; }
      if (ok) take(x, y, 2, true);
    }
  } else spreadInner(def.inner, R, used, K, take);
  // Davor: 3 × 3-Lagen mit einem Feld Abstand zueinander, nah an der Mauer zuerst
  const tileOk = (x, y) => {
    const t = tileAt(W, s.x + x, s.y + y);
    if (t === T.WATER || t === T.ROAD || t === T.BRIDGE || t === T.FOREST) return false;
    if (W.blockStatic && W.blockStatic[(s.ty + y) * W.N + s.tx + x]) return false;
    return true;
  };
  const freeOut = (x, y) => { const m = Math.max(Math.abs(x), Math.abs(y)); return m >= R + 2 && !(y > R && x >= -2 && x <= 1) && !(R2 && Math.abs(m - R2) <= 1); };
  const candOut = [];
  const M = R + 15 + (R2 ? 3 : 0);
  for (let y = -M; y <= M - 2; y++) for (let x = -M; x <= M - 2; x++) candOut.push([x, y]);
  candOut.sort((a, b) => Math.hypot(a[0] + 1, a[1] + 1) - Math.hypot(b[0] + 1, b[1] + 1) || a[1] - b[1] || a[0] - b[0]);
  const nIn = out.length;
  for (const [x, y] of candOut) {
    if (out.length - nIn >= def.outer) break;
    let ok = true;
    for (let j = -1; j < 4 && ok; j++) for (let i = -1; i < 4; i++) {
      const inside = i >= 0 && i < 3 && j >= 0 && j < 3;
      if (used.has(K(x + i, y + j))) { ok = false; break; }
      if (inside && (!freeOut(x + i, y + j) || !tileOk(x + i, y + j))) { ok = false; break; }
    }
    if (ok) take(x, y, 3, false);
  }
  // Hafenplatz: an einer Burg am Wasser ein Platz 3 × 3 am Ufer, davor in einer Richtung mindestens drei mal drei Felder
  // Wasser für den Steg. Er hängt hinten an der Liste (alte Spielstände behalten ihre Plätze) und trägt nur den Hafen.
  const hb = harborPlot(s, used, R2, M + 4, freeOut);
  if (hb) out.push({ i: out.length, ...hb });
  s[key] = out;
  return out;
}

// Ashcombe (seit 0.8.62): Der Hof ist seit der größeren Burg weit, die Plätze verteilen sich über ihn statt dicht am
// Bergfried zu kleben. Ein Platz hält ein Feld Abstand zum nächsten und zum Lager der Ruine (Zelt und Feuer rechts vor
// dem Bergfried, 1 … 2), und das Feld an der Mauer bleibt frei (dort stehen die Posten); an den beiden vorderen Mauern
// sind es zwei Felder, sonst verdecken Mauer und Ecktürme das Gebäude. Am Bergfried (−3 … 0) und am
// Weg vom Tor (x −1 … 0) darf ein Platz anliegen, sonst fände die enge Turmburg keine sechs Plätze. Jeder neue Platz kommt dorthin, wo er von allem, was schon steht, am
// weitesten weg ist (Bergfried, Lager, die Plätze davor); bei Gleichstand entscheidet die Lage, also fest je Burgart.
function spreadInner(n, R, used, K, take) {
  const lim = R - 2;
  const keep = (x, y) => x >= -3 && x <= 0 && y >= -3 && y <= 0;
  const lager = (x, y) => x >= 1 && x <= 2 && y >= 1 && y <= 2;
  const weg = (x, y) => (x === -1 || x === 0) && y >= 0;
  const anchors = [[-1.5, -1.5], [1.5, 1.5]];
  for (let k = 0; k < n; k++) {
    let best = null, bd = -1;
    // Vorn (+x, +y) zeigen Mauer und Türme zum Betrachter: dort ein Feld mehr Abstand, sonst verdecken sie den Platz
    for (let y = -lim; y <= lim - 2; y++) for (let x = -lim; x <= lim - 2; x++) {
      let ok = true;
      for (let j = -1; j < 3 && ok; j++) for (let i = -1; i < 3; i++) {
        const a = x + i, b = y + j, inside = i >= 0 && i < 2 && j >= 0 && j < 2;
        if (lager(a, b) || used.has(K(a, b)) || (inside && (weg(a, b) || keep(a, b)))) { ok = false; break; }
      }
      if (!ok) continue;
      const cx = x + 0.5, cy = y + 0.5;
      let d = Infinity;
      for (const [ax, ay] of anchors) d = Math.min(d, Math.hypot(cx - ax, cy - ay));
      if (d > bd + 1e-9) { bd = d; best = [x, y]; }
    }
    if (!best) break;
    take(best[0], best[1], 2, true);
    anchors.push([best[0] + 0.5, best[1] + 0.5]);
  }
}

// Richtung zum Wasser: Spiel +x, −x, +y, −y
export const HARBOR_DIRS = { xp: [1, 0], xm: [-1, 0], yp: [0, 1], ym: [0, -1] };
function harborPlot(s, used, R2, M, freeOut) {
  const W = G.world, K = (x, y) => `${x},${y}`;
  const land = (x, y) => { const t = tileAt(W, s.x + x, s.y + y); return t !== T.WATER && t !== T.ROAD && t !== T.BRIDGE && !(W.blockStatic && W.blockStatic[(s.ty + y) * W.N + s.tx + x]); };
  const water = (x, y) => tileAt(W, s.x + x, s.y + y) === T.WATER;
  let best = null;
  for (let y0 = -M; y0 <= M - 2; y0++) for (let x0 = -M; x0 <= M - 2; x0++) {
    let ok = true;
    for (let j = -1; j < 4 && ok; j++) for (let i = -1; i < 4 && ok; i++) {
      const inside = i >= 0 && i < 3 && j >= 0 && j < 3;
      if (used.has(K(x0 + i, y0 + j))) ok = false;
      else if (inside && (!land(x0 + i, y0 + j) || !freeOut(x0 + i, y0 + j))) ok = false;
    }
    if (!ok) continue;
    for (const [dir, [dx, dy]] of Object.entries(HARBOR_DIRS)) {
      // drei mal drei Felder Wasser direkt vor der Seite zum Wasser
      let wet = true;
      for (let a = 0; a < 3 && wet; a++) for (let b = 1; b <= 3 && wet; b++) {
        const x = dx ? (dx > 0 ? x0 + 2 + b : x0 - b) : x0 + a, y = dy ? (dy > 0 ? y0 + 2 + b : y0 - b) : y0 + a;
        if (!water(x, y)) wet = false;
      }
      if (!wet) continue;
      const d = Math.hypot(x0 + 1, y0 + 1);
      if (!best || d < best.d) best = { d, x0, y0, dir };
    }
  }
  if (!best) return null;
  const { x0, y0, dir } = best;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) used.add(K(x0 + i, y0 + j));
  return { dx: x0 + 1, dy: y0 + 1, x: s.x + x0 + 1, y: s.y + y0 + 1, size: 3, inner: false, vorburg: false, x0, y0, harbor: true, water: dir };
}

// Ein Rechteck eines Platzes in Weltkoordinaten (für Kollision und Klick)
export function plotRect(p) { return { x: p.x, y: p.y, wx: p.size, wy: p.size }; }

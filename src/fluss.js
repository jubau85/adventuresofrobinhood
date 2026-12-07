// Binnenschifffahrt: Auf den großen, schiffbaren Flüssen (SHIP_RIVERS in geo.js, doppelt so breit) fahren Kähne
// flussauf und flussab, sobald ein Held in der Nähe ist. Sie folgen der Mittellinie des Flusses (W.riverLines), nur auf
// dem schiffbaren Lauf (ab einem Fünftel des Flusses). Vor einer Furt wenden sie, unter Brücken sieht man sie kaum.
// Nur fürs Auge, nicht im Spielstand. Reisen kann man mit den Flussschiffen über die Anlegestellen (units.js, sail).

import { G } from './state.js';
import { T } from './data.js';
import { tileAt, fordAt, flussVereist } from './world.js';

const BARGES = [];
let bargeT = 0;
const SPACING = 0.9;      // Abstand der Punkte der Mittellinie in Feldern (carveRivers: jeder dritte Schritt zu 0,3)
export function riverBarges() { return BARGES; }

function navigable(line, k) { const q = line.pts[k]; return !!q && q[3] >= 0.2; }

export function updateRiverBarges(dt) {
  const W = G.world, p = G.s && G.s.player;
  if (!W || !p || !W.riverLines) return;
  // Auf dem Eis fährt kein Kahn
  if (flussVereist(W, p.x, p.y)) { BARGES.length = 0; return; }
  bargeT -= dt;
  if (bargeT <= 0) {
    bargeT = 2.5;
    for (let k = BARGES.length - 1; k >= 0; k--) if (Math.hypot(BARGES[k].x - p.x, BARGES[k].y - p.y) > 110) BARGES.splice(k, 1);
    for (const line of W.riverLines) {
      if (!line.ship) continue;
      const mine = BARGES.filter((b) => b.line === line).length;
      if (mine >= 3 || (mine && Math.random() < 0.5)) continue;
      // Ein Stück Fluss in mittlerer Entfernung, damit der Kahn nicht vor deinen Augen auftaucht
      const cand = [];
      for (let k = 0; k < line.pts.length; k += 3) {
        const q = line.pts[k];
        if (!navigable(line, k)) continue;
        const d = Math.hypot(q[0] - p.x, q[1] - p.y);
        if (d > 34 && d < 85 && tileAt(W, q[0], q[1]) === T.WATER) cand.push(k);
      }
      if (!cand.length) continue;
      const k = cand[Math.floor(Math.random() * cand.length)];
      const down = Math.random() < 0.5;
      const art = Math.random() < 0.2 ? 'fischer' : 'handel';
      BARGES.push({ line, s: k, way: down ? 1 : -1, v: down ? 1.05 + Math.random() * 0.3 : 0.6 + Math.random() * 0.25, x: line.pts[k][0], y: line.pts[k][1], dir: 0, alpha: 0, life: 0, sc: art === 'fischer' ? 1 : 0.72, art });
    }
  }
  for (let i = BARGES.length - 1; i >= 0; i--) {
    const b = BARGES[i], pts = b.line.pts;
    b.life += dt;
    b.s += (b.way * b.v * dt) / SPACING;
    const k = Math.floor(b.s);
    if (k < 1 || k >= pts.length - 2 || !navigable(b.line, k)) { BARGES.splice(i, 1); continue; }
    const f = b.s - k, a = pts[k], c = pts[k + 1];
    const x = a[0] + (c[0] - a[0]) * f, y = a[1] + (c[1] - a[1]) * f;
    // Vor einer Furt wenden
    const ax = x + (c[0] - a[0]) * 3 * b.way, ay = y + (c[1] - a[1]) * 3 * b.way;
    if (fordAt(W, ax, ay)) { b.way = -b.way; continue; }
    b.x = x; b.y = y;
    const ang = Math.atan2((c[1] - a[1]) * b.way, (c[0] - a[0]) * b.way);
    b.dir = ang - Math.PI / 2;
    // Unter einer Brücke kaum zu sehen; sanft ein- und ausblenden
    const under = tileAt(W, x, y) === T.BRIDGE && !fordAt(W, x, y);
    const far = Math.hypot(x - G.s.player.x, y - G.s.player.y);
    b.alpha = Math.min(1, b.life / 2, (110 - far) / 15) * (under ? 0.25 : 1);
  }
}
if (typeof window !== 'undefined') window.__ritterFluss = { riverBarges, updateRiverBarges };

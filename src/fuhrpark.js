// Eigene Karren und Wagen (0.8.48): Wer handeln will, braucht Laderaum. Ein Karren oder ein Planwagen fährt hinter
// deinem Zug her und trägt Ware; dafür geht es etwas langsamer voran, und die Zugtiere wollen Futter, die Fuhrknechte
// Lohn. Zu kaufen beim Stellmacher in Städten und auf Märkten, daheim mit einem Stall. In der eigenen Burg lässt du
// die Fuhrwerke stehen, wenn du schnell sein musst (die Ladung, die dann nicht mehr passt, kommt ins Burglager).
import { G, log } from './state.js';
import { makeNpc } from './units.js';
import { bLevel, castleSite, cargoCap } from './castle.js';
import { cargoUsed } from './economy.js';
import { GOODS } from './data.js';

export const FUHR = {
  karren: { name: 'Karren', text: 'einspänniger Kastenkarren mit Klepper und Fuhrknecht', cap: 30, price: 90, futter: 1, speed: 0.92, tpl: 'bauer_karren' },
  wagen: { name: 'Planwagen', text: 'vierrädriger Wagen mit Plane, zwei Zugpferde, ein Fuhrmann', cap: 70, price: 260, futter: 3, speed: 0.85, tpl: 'haendler' },
};
export const FUHR_MAX = 3;
// Für units.js (Tempo des Helden), ohne dass units.js dieses Modul einbinden muss
G.fuhrTempo = () => fuhrTempo();
function fuhrListe() { return G.s.fuhrpark || (G.s.fuhrpark = []); }
export function fuhrAlle() { return fuhrListe(); }
export function fuhrDabei() { return fuhrListe().filter((f) => !f.daheim); }
export function fuhrCap() { return G.s ? fuhrDabei().reduce((a, f) => a + FUHR[f.art].cap, 0) : 0; }
// Tempo des Helden mit Fuhrwerken: der langsamste gibt es vor
export function fuhrTempo() { return G.s ? fuhrDabei().reduce((a, f) => Math.min(a, FUHR[f.art].speed), 1) : 1; }
// Futter und Lohn am Tag, auch für die Fuhrwerke, die daheim stehen
export function fuhrFutter() { return G.s ? fuhrListe().reduce((a, f) => a + FUHR[f.art].futter, 0) : 0; }
function daheimDa(site) { const h = castleSite(); return !!site && site === h; }
// Wo der Stellmacher Fuhrwerke verkauft
export function fuhrMarkt(site) {
  if (!site) return false;
  if (daheimDa(site)) return bLevel('stall') >= 1;
  return site.type === 'stadt' || site.type === 'markt';
}
export function fuhrPreis(art, site) { return Math.round(FUHR[art].price * (daheimDa(site) ? 0.85 : 1)); }
export function fuhrRueck(art) { return Math.round(FUHR[art].price * 0.5); }
export function buyFuhr(site, art) {
  if (!FUHR[art] || !fuhrMarkt(site)) return false;
  if (fuhrListe().length >= FUHR_MAX) { log(`Mehr als ${FUHR_MAX} Fuhrwerke kann dein Zug nicht führen.`, 'bad'); return false; }
  const p = fuhrPreis(art, site);
  if (G.s.gold < p) { log('Nicht genug Gold.', 'bad'); return false; }
  G.s.gold -= p;
  fuhrListe().push({ art, seit: G.s.day });
  log(`Gekauft: ${FUHR[art].name} (${FUHR[art].text}) für ${p} Gold. Laderaum +${FUHR[art].cap}; ihr kommt etwas langsamer voran, und am Tag kosten Futter und Lohn ${FUHR[art].futter} Gold.`, 'good');
  return true;
}
// Verkaufen (halber Preis): nur, wenn die Ladung danach noch Platz hat
export function sellFuhr(i, site) {
  const L = fuhrListe(), f = L[i];
  if (!f || !fuhrMarkt(site)) return false;
  if (!f.daheim && cargoUsed() > cargoCap() - FUHR[f.art].cap) { log(`Erst abladen: Ohne den ${FUHR[f.art].name} passt deine Ladung nicht mehr.`, 'bad'); return false; }
  L.splice(i, 1);
  const p = fuhrRueck(f.art);
  G.s.gold += p;
  log(`Verkauft: ${FUHR[f.art].name} für ${p} Gold.`);
  return true;
}
// In der eigenen Burg stehen lassen oder wieder anspannen
export function parkFuhr(i, daheim) {
  const f = fuhrListe()[i];
  if (!f || !G.s.player || !nahHeim()) return false;
  if (daheim && !f.daheim) {
    f.daheim = true;
    // Was nicht mehr passt, kommt ins Burglager
    let zuviel = cargoUsed() - cargoCap();
    if (zuviel > 0) {
      const st = G.s.castle.storage, moved = [];
      for (const [g, n] of Object.entries(G.s.cargo)) {
        if (zuviel <= 0) break;
        const k = Math.min(n, zuviel);
        if (k <= 0) continue;
        G.s.cargo[g] -= k; st[g] = (st[g] || 0) + k; zuviel -= k; moved.push(`${k} ${GOODS[g] ? GOODS[g].name : g}`);
        if (G.s.cargo[g] <= 0) delete G.s.cargo[g];
      }
      if (moved.length) log(`Abgeladen ins Burglager: ${moved.join(', ')}.`);
    }
    log(`Der ${FUHR[f.art].name} bleibt in der Burg.`);
  } else if (!daheim && f.daheim) { f.daheim = false; log(`Der ${FUHR[f.art].name} fährt wieder mit.`); }
  return true;
}
export function nahHeim() {
  const h = castleSite(), p = G.s && G.s.player;
  return !!h && !!p && Math.hypot(p.x - h.x, p.y - h.y) < 30;
}

// ---------------------------------------------------------------- Der Zug auf der Karte
// Die Fuhrwerke folgen der Spur des Helden, hinter dem Gefolge. Sie sind nur Bild: Sie kämpfen nicht und werden nicht
// angegriffen (wer den Zug überfällt, hält sich an die Ladung).
const fuhrSpur = { pts: [], units: [] };
function spurPunkt(p, pts, dist) {
  let x = p.x, y = p.y, rest = dist;
  for (const q of pts) {
    const d = Math.hypot(q.x - x, q.y - y);
    if (d >= rest) { const k = rest / d; return { x: x + (q.x - x) * k, y: y + (q.y - y) * k }; }
    rest -= d; x = q.x; y = q.y;
  }
  return { x, y };
}
export function fuhrZug() {
  const L = G.s ? fuhrDabei() : [], p = G.s && G.s.player;
  if (!L.length || !p || p.dead || p.hidden || G.bb || p.onShip) { fuhrSpur.units.length = 0; return []; }
  const pts = fuhrSpur.pts, last = pts[0];
  const weit = last ? Math.hypot(p.x - last.x, p.y - last.y) : 99;
  if (weit > 10) { pts.length = 0; pts.push({ x: p.x, y: p.y }); fuhrSpur.units.length = 0; }
  else if (weit > 0.3) { pts.unshift({ x: p.x, y: p.y }); if (pts.length > 90) pts.length = 90; }
  const out = [];
  for (let i = 0; i < L.length; i++) {
    let u = fuhrSpur.units[i];
    if (!u || u.fuhrArt !== L[i].art) {
      u = makeNpc(FUHR[L[i].art].tpl, p.x, p.y);
      u.fuhrArt = L[i].art; u.team = 'player'; u.friendly = true; u.name = FUHR[L[i].art].name;
      fuhrSpur.units[i] = u;
    }
    const ziel = spurPunkt(p, pts, 2.4 + i * 1.5);
    const dx = ziel.x - u.x, dy = ziel.y - u.y, d = Math.hypot(dx, dy);
    if (d > 8) { u.x = ziel.x; u.y = ziel.y; }
    else if (d > 0.03) {
      const k = Math.min(1, 0.12 + d * 0.05);
      u.x += dx * k; u.y += dy * k;
      u.dirX = dx / d; u.dirY = dy / d;
      if (Math.abs(dx - dy) > 0.02) u.facing = dx - dy >= 0 ? 1 : -1;
      u.moving = true;
    } else u.moving = false;
    out.push(u);
  }
  fuhrSpur.units.length = L.length;
  return out;
}

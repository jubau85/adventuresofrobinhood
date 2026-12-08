// Nordseehandel: Von den Häfen an der Ostküste, von Brügge, Bremen, Hamburg, Ribe, Lübeck und Kopenhagen fahren Koggen
// über die Nordsee nach Bergen in Norwegen. Bergen liegt jenseits der Karte: Man legt ab, die Stunden auf See vergehen,
// und in der Fremde öffnet sich eine Tafel mit dem Markt des Ortes. (Ribe und Lübeck waren früher ebenfalls Ziele in der
// Fremde; seit der Karte mit dem Reich und Dänemark sind sie gewöhnliche Häfen mit Fernware auf dem Markt.) Dort gibt es Fernware,
// die es im Königreich nicht gibt (Stockfisch, Pelze, Walrosszahn, Gerfalken, Bernstein, Wachs, Teer); gefragt sind
// englische Wolle, Korn, Zinn, Blei und Wein. Zurück geht es in einen beliebigen Nordseehafen.
// Ohne eigenes Schiff fährt man als Gast auf einer Handelskogge mit (Fahrgeld je Kopf und Pferd) und hat nur das
// eigene Gepäck. Eine eigene Kogge kostet Gold und jeden Tag etwas Unterhalt, fährt umsonst und hat einen großen
// Laderaum. Sie liegt im Hafen, in dem man zuletzt angelegt hat; dort zählt ihr Laderaum beim Handel mit (economy.js),
// und von dort fährt sie auch an der Küste entlang zu den anderen Nordseehäfen.
// Zustand: G.s.abroad = { at, ship } (in der Fremde), G.s.kogge = { at, hold }, G.s.overseas[id] = { stock, day }.
import { G, log } from './state.js';
import { GOODS, OVERSEAS, NORTH_PORTS, KOGGE, T, MAP_S, geoToTile } from './data.js';
import { siteById, cargoFree, addCargo, isNorthPort } from './economy.js';
import { clamp } from './rng.js';
import { isAlly } from './politics.js';
import { passHours } from './sim.js';
import { landParty, inCombat, partyMembers } from './units.js';
import { segelFahrt } from './weather.js';

// Tafeln öffnen und schließen über ui.js (ohne Import, sonst gibt es eine Schleife über mp.js)
const seeOpen = (kind) => { if (G.uiPanel) G.uiPanel(kind); };
const seeClose = () => { if (G.uiPanel) G.uiPanel(null); };

export const OVERSEAS_IDS = Object.keys(OVERSEAS);

// ---------------------------------------------------------------- Entfernungen
function geoKm(a, b) {
  const lat = ((a.lat + b.lat) / 2) * Math.PI / 180;
  return Math.hypot((b.lon - a.lon) * Math.cos(lat) * 111.2, (b.lat - a.lat) * 111.2);
}
// Ort (Hafen der Karte oder Ziel in der Fremde) → Längen- und Breitengrad
function geoOf(id) { const o = OVERSEAS[id]; if (o) return o; const s = siteById(id); return s && s.lon != null ? s : null; }
export function voyageHours(fromId, toId) {
  const a = geoOf(fromId), b = geoOf(toId);
  if (!a || !b) return 24;
  const detour = Math.max((OVERSEAS[fromId] || {}).detour || 1.1, (OVERSEAS[toId] || {}).detour || 1.1);
  return Math.max(8, Math.round((geoKm(a, b) * detour) / 22));
}
// Fahrgeld auf einer fremden Kogge: je Kopf eine Münze für zwei Stunden auf See, Pferde die Hälfte
export function voyageFare(hours) {
  const riders = [G.s.player, ...partyMembers()];
  const horses = riders.filter((u) => u.eq && u.eq.pferd).length;
  const per = Math.max(4, Math.round(hours / 2));
  return Math.round((per * riders.length + horses * Math.ceil(per / 2)) * (isAlly('gilde') ? 0.8 : 1));
}

// ---------------------------------------------------------------- Die eigene Kogge
export function kogge() { return G.s.kogge || null; }
function holdUsed(k = kogge()) { return k ? Object.values(k.hold).reduce((a, n) => a + n, 0) : 0; }
export function holdFree(k = kogge()) { return k ? Math.max(0, KOGGE.hold - holdUsed(k)) : 0; }
export function holdOf(g) { const k = kogge(); return k ? k.hold[g] || 0 : 0; }
export function holdLoad() { return holdUsed(); }
function holdAdd(g, n) { const k = kogge(); k.hold[g] = Math.max(0, (k.hold[g] || 0) + n); if (!k.hold[g]) delete k.hold[g]; }
// Die Kogge liegt hier (oder fährt mit dir in der Fremde)
export function koggeAt(siteId) { const k = kogge(); return !!k && k.at === siteId; }
function ownShipAboard() { const a = G.s.abroad; return a ? !!a.ship : false; }
// Für economy.js: Laderaum der Kogge, wenn sie in diesem Hafen liegt
G.shipHold = (site) => (site && koggeAt(site.id) ? { free: () => holdFree(), has: (g) => holdOf(g), add: (g, n) => holdAdd(g, n) } : null);

export function koggeBlock(site) {
  if (kogge()) return `Du hast schon eine Kogge${siteById(kogge().at) ? ` (sie liegt in ${siteById(kogge().at).name})` : ''}.`;
  if (!isNorthPort(site)) return 'Koggen gibt es nur in den Häfen an der Nordsee.';
  if (G.s.gold < KOGGE.price) return `Eine Kogge kostet ${KOGGE.price} Gold.`;
  return null;
}
export function buyKogge(site) {
  if (koggeBlock(site)) return false;
  G.s.gold -= KOGGE.price;
  G.s.kogge = { at: site.id, hold: {}, day: G.s.day };
  log(`Du kaufst in ${site.name} eine Kogge mit Mannschaft: ein bauchiges Schiff mit hohem Heck und einem Rahsegel, Platz für ${KOGGE.hold} Ladungen. Sie kostet dich jeden Tag ${KOGGE.upkeep} Gold für Mannschaft und Hafengeld.`, 'gold');
  return true;
}
export function sellKogge(site) {
  const k = kogge();
  if (!k || k.at !== site.id) return false;
  if (holdUsed(k)) { log('Erst muss der Laderaum leer sein: Verkaufe die Ladung oder lade sie aus.', 'bad'); return false; }
  G.s.gold += KOGGE.sell;
  G.s.kogge = null;
  log(`Du verkaufst deine Kogge in ${site.name} für ${KOGGE.sell} Gold.`, 'gold');
  return true;
}
// Gepäck an Bord bringen oder ausladen (im Hafen, in dem die Kogge liegt, oder unterwegs in der Fremde)
export function stowAll() {
  let n = 0;
  for (const [g, c] of Object.entries(G.s.cargo)) {
    const m = Math.min(c || 0, holdFree());
    if (m > 0) { holdAdd(g, m); G.s.cargo[g] -= m; n += m; }
  }
  return n;
}
export function unloadAll() {
  let n = 0;
  for (const [g, c] of Object.entries({ ...kogge().hold })) {
    const m = Math.min(c, cargoFree());
    if (m > 0) { holdAdd(g, -m); addCargo(g, m); n += m; }
  }
  return n;
}

// ---------------------------------------------------------------- Märkte in der Fremde
// Seltenes gibt es auch in der Fremde nur wenig
const OS_RARE = { gerfalke: 8, walrosszahn: 16, bernstein: 24 };
function osTarget(o, g) { return o.sells.includes(g) ? OS_RARE[g] || (GOODS[g].fern ? 40 : 30) : 6; }
export function osGoods(id) { const o = OVERSEAS[id]; return [...o.sells, ...o.buys]; }
export function osMarket(id) {
  const all = G.s.overseas || (G.s.overseas = {});
  const o = OVERSEAS[id];
  let m = all[id];
  if (!m) {
    m = all[id] = { stock: {}, day: G.s.day };
    for (const g of osGoods(id)) m.stock[g] = Math.round(osTarget(o, g) * (0.8 + Math.random() * 0.4));
  }
  // Seit dem letzten Besuch hat sich der Markt erholt
  const days = Math.max(0, G.s.day - m.day);
  if (days) {
    const k = 1 - Math.pow(0.82, days);
    for (const g of osGoods(id)) { const t = osTarget(o, g); m.stock[g] = Math.max(0, Math.round((m.stock[g] ?? t) + (t - (m.stock[g] ?? t)) * k)); }
    m.day = G.s.day;
  }
  return m;
}
function osPrice(id, g) {
  const o = OVERSEAS[id], tgt = osTarget(o, g), st = osMarket(id).stock[g] || 0;
  const f = o.sells.includes(g) ? 0.55 : 1.7;
  return GOODS[g].base * f * clamp(1 + ((tgt - st) / (tgt + 20)) * 0.7, 0.55, 1.9);
}
export function osBuyPrice(id, g) { return Math.max(1, Math.ceil(osPrice(id, g) * 1.08 * (isAlly('gilde') ? 0.95 : 1))); }
export function osSellPrice(id, g) { return Math.max(1, Math.floor(osPrice(id, g) * 0.9 * (isAlly('gilde') ? 1.04 : 1))); }
// Was du in der Fremde dabeihast: Gepäck und (mit eigener Kogge) der Laderaum
export function osHave(g) { return (G.s.cargo[g] || 0) + (ownShipAboard() ? holdOf(g) : 0); }
export function osFree() { return cargoFree() + (ownShipAboard() ? holdFree() : 0); }

export function osBuy(g, n) {
  const id = G.s.abroad && G.s.abroad.at;
  if (!id) return { bought: 0, spent: 0 };
  const m = osMarket(id);
  let bought = 0, spent = 0;
  for (let k = 0; k < n; k++) {
    if ((m.stock[g] || 0) <= 0) break;
    if (osFree() <= 0) { if (!bought) log(ownShipAboard() ? 'Gepäck und Laderaum sind voll.' : 'Kein Platz mehr im Gepäck. Mit einer eigenen Kogge hättest du mehr Laderaum.', 'bad'); break; }
    const p = osBuyPrice(id, g);
    if (G.s.gold < p) { if (!bought) log('Nicht genug Gold.', 'bad'); break; }
    G.s.gold -= p; spent += p; m.stock[g]--;
    if (cargoFree() > 0) addCargo(g, 1); else holdAdd(g, 1);
    bought++;
  }
  return { bought, spent };
}
export function osSell(g, n) {
  const id = G.s.abroad && G.s.abroad.at;
  if (!id) return { sold: 0, earned: 0 };
  const m = osMarket(id);
  let sold = 0, earned = 0;
  for (let k = 0; k < n; k++) {
    const fromCargo = (G.s.cargo[g] || 0) > 0;
    if (!fromCargo && !(ownShipAboard() && holdOf(g) > 0)) break;
    const p = osSellPrice(id, g);
    G.s.gold += p; earned += p; m.stock[g] = (m.stock[g] || 0) + 1;
    if (fromCargo) G.s.cargo[g]--; else holdAdd(g, -1);
    sold++;
  }
  return { sold, earned };
}

// ---------------------------------------------------------------- Fahrten
function shipName() { return ownShipAboard() ? 'deine Kogge' : 'die Handelskogge'; }
// Ablegen in einem Nordseehafen, in die Fremde (fromId: Hafen der Karte oder, unterwegs, ein Ziel in der Fremde)
export function voyageBlock(fromId, toId) {
  if (!OVERSEAS[toId] || fromId === toId) return 'Dorthin fährt kein Schiff.';
  // Kleine Kampagne: Sie spielt in England und Wales, über die Nordsee geht keine Fahrt
  if (!G.s.abroad && G.world && G.world.england) return 'Die kleine Kampagne spielt in England und Wales: Über die Nordsee fährst du hier nicht.';
  if (!G.s.abroad && !NORTH_PORTS.includes(fromId)) return 'Von hier fährt keine Kogge über die Nordsee.';
  if (inCombat()) return 'Mitten im Kampf legt kein Schiff ab.';
  const fare = voyageCost(fromId, toId).fare;
  if (G.s.gold < fare) return `Das Fahrgeld beträgt ${fare} Gold.`;
  return null;
}
export function voyageCost(fromId, toId) {
  const h = voyageHours(fromId, toId);
  const ship = G.s.abroad ? ownShipAboard() : koggeAt(fromId);
  return { hours: h, fare: ship ? 0 : voyageFare(h), ship };
}
export function voyage(fromId, toId) {
  const why = voyageBlock(fromId, toId);
  if (why) { log(why, 'bad'); return false; }
  const { hours, fare, ship } = voyageCost(fromId, toId);
  G.s.gold -= fare;
  if (!G.s.abroad && ship) kogge().at = null;
  G.s.abroad = { at: toId, ship: !!ship, from: G.s.abroad ? G.s.abroad.at : fromId };
  G.s.voyages = (G.s.voyages || 0) + 1;
  passHours(hours);
  const o = OVERSEAS[toId];
  log(`Nach ${hours} Stunden auf See legt ${shipName()} in ${o.name} (${o.land}) an.${fare ? ` Fahrgeld: ${fare} Gold.` : ''}`, 'good');
  seeOpen('see');
  return true;
}
// Heimfahrt in einen Nordseehafen der Karte
export function homeBlock(portId) {
  const a = G.s.abroad;
  if (!a) return 'Du bist nicht in der Fremde.';
  if (!NORTH_PORTS.includes(portId) || !siteById(portId)) return 'Dorthin fährt keine Kogge.';
  const fare = voyageCost(a.at, portId).fare;
  if (G.s.gold < fare) return `Das Fahrgeld beträgt ${fare} Gold.`;
  return null;
}
export function sailHome(portId) {
  const why = homeBlock(portId);
  if (why) { log(why, 'bad'); return false; }
  const a = G.s.abroad, { hours, fare } = voyageCost(a.at, portId), to = siteById(portId);
  G.s.gold -= fare;
  passHours(hours);
  if (a.ship && kogge()) kogge().at = portId;
  G.s.abroad = null;
  landParty(to);
  seeClose();
  log(`Nach ${hours} Stunden auf See legt ${a.ship ? 'deine Kogge' : 'die Handelskogge'} in ${to.name} an.${fare ? ` Fahrgeld: ${fare} Gold.` : ''}${a.ship && holdUsed() ? ' Die Ladung bleibt an Bord, bis du sie verkaufst oder auslädst.' : ''}`, 'good');
  return true;
}
// Mit der eigenen Kogge an der Küste entlang zu einem anderen Nordseehafen
export function coastBlock(fromId, toId) {
  if (!koggeAt(fromId)) return 'Deine Kogge liegt nicht hier.';
  if (fromId === toId || !NORTH_PORTS.includes(toId) || !siteById(toId)) return 'Dorthin fährt deine Kogge nicht.';
  if (inCombat()) return 'Mitten im Kampf legt kein Schiff ab.';
  return null;
}
export function coastHours(fromId, toId) { return Math.max(4, Math.round((geoKm(geoOf(fromId), geoOf(toId)) * 1.3) / 22)); }
export function sailCoast(fromId, toId) {
  const why = coastBlock(fromId, toId);
  if (why) { log(why, 'bad'); return false; }
  const h = coastHours(fromId, toId), to = siteById(toId);
  passHours(h);
  kogge().at = toId;
  landParty(to);
  log(`Deine Kogge segelt an der Küste entlang und legt nach ${h} Stunden in ${to.name} an.`, 'good');
  return true;
}

// ---------------------------------------------------------------- Jeden Tag
export function dailyNordsee() {
  const k = kogge();
  if (!k) return;
  G.s.gold = Math.max(0, G.s.gold - KOGGE.upkeep);
}

// Mitten in der Fremde (z. B. nach dem Laden eines Spielstands): die Tafel wieder öffnen
export function abroadCheck() {
  if (!G.s || !G.s.abroad) return;
  G.s.safeTime = Math.max(G.s.safeTime || 0, 3);
  if (!G.ui.panel) seeOpen('see');
}

// ---------------------------------------------------------------- Handelskoggen auf See (nur fürs Auge)
// Von jedem Nordseehafen führt ein Seeweg (Breitensuche über das Wasser) an den Kartenrand in Richtung Norwegen oder
// vor die Küste eines Ziels, das auf der Karte liegt (falls OVERSEAS eines bekommt). Ist der Held in der Nähe eines Hafens, segeln dort Koggen aus und ein. Jeder rechnet das
// für sich (gehört nicht zum Spielstand).
const LANES = {};          // Hafen → { bergen: [[x, y], ...], ... } oder null
const COGS = [];
let laneDist = null, laneQ = null, laneView = null;
// Auf großen Karten sucht die Breitensuche auf einem gröberen Raster (bei 12256 Feldern 4 × 4; Wasser, wenn die Mitte Wasser ist):
// Die Puffer bleiben so groß wie vorher, die Seewege werden auf Feldkoordinaten zurückgerechnet
function laneWorld() {
  const W0 = G.world, C = Math.max(1, Math.ceil(W0.N / 3100));
  if (C === 1) return { W: W0, C };
  if (laneView && laneView.src === W0) return { W: laneView, C };
  const n = Math.ceil(W0.N / C), tiles = new Uint8Array(n * n), sea = new Uint8Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = Math.min(W0.N - 1, y * C + (C >> 1)) * W0.N + Math.min(W0.N - 1, x * C + (C >> 1));
    tiles[y * n + x] = W0.tiles[i]; sea[y * n + x] = W0.sea[i];
  }
  laneView = { src: W0, N: n, tiles, sea };
  return { W: laneView, C };
}
function seaLanes(site) {
  if (site.id in LANES) return LANES[site.id];
  const { W, C } = laneWorld(), N = W.N;
  LANES[site.id] = null;
  if (!site.dock) return null;
  const R = (v) => Math.max(1, Math.round(v / C));
  if (!laneDist) { laneDist = new Int32Array(N * N); laneQ = new Int32Array(N * N); }
  const dist = laneDist, q = laneQ;
  dist.fill(-1);
  const wet = (i) => W.tiles[i] === T.WATER || W.tiles[i] === T.BRIDGE;
  let start = Math.floor(site.dock.y / C) * N + Math.floor(site.dock.x / C);
  // Liegt der Hafen an einem Fluss ohne Ausfahrt, beginnt der Seeweg am nächsten Meeresfeld
  if (!W.sea[start]) {
    let best = -1, bd = Infinity;
    const dx0 = Math.floor(site.dock.x / C), dy0 = Math.floor(site.dock.y / C);
    for (let y = dy0 - R(15 * MAP_S); y <= dy0 + R(15 * MAP_S); y++) for (let x = dx0 - R(15 * MAP_S); x <= dx0 + R(15 * MAP_S); x++) {
      if (x < 0 || y < 0 || x >= N || y >= N || !W.sea[y * N + x] || W.tiles[y * N + x] !== T.WATER) continue;
      const d = Math.hypot(x - dx0, y - dy0);
      if (d < bd) { bd = d; best = y * N + x; }
    }
    if (best >= 0 && bd > 3 / C) start = best;
  }
  // Ziele, die auf der Karte liegen: Die Koggen fahren bis zum nächsten Meeresfeld davor. Bergen liegt jenseits des oberen Kartenrands.
  const inMap = {};
  for (const id of OVERSEAS_IDS) {
    const tg = geoToTile(OVERSEAS[id].lon, OVERSEAS[id].lat), tx = Math.floor(tg.x / C), ty = Math.floor(tg.y / C);
    if (tx < 2 || ty < 2 || tx >= N - 2 || ty >= N - 2) continue;
    let best = -1, bd = Infinity;
    for (let y = ty - R(20 * MAP_S); y <= ty + R(20 * MAP_S); y++) for (let x = tx - R(20 * MAP_S); x <= tx + R(20 * MAP_S); x++) {
      if (x < 0 || y < 0 || x >= N || y >= N || !W.sea[y * N + x] || W.tiles[y * N + x] !== T.WATER) continue;
      const d = Math.hypot(x - tx, y - ty);
      if (d < bd) { bd = d; best = y * N + x; }
    }
    if (best >= 0) inMap[id] = best;
  }
  let head = 0, tail = 0;
  dist[start] = 0; q[tail++] = start;
  const exits = [];
  // Häfen ohne Nordseefahrt: Die Schiffe segeln nur ein Stück auf See hinaus (höchstens LOCAL_LANE Felder) und
  // verschwinden dort; die Suche bleibt klein. Nordseehäfen suchen bis an den Kartenrand Richtung Bergen.
  const local = !NORTH_PORTS.includes(site.id);
  let far = start, farAny = start;
  while (head < tail) {
    const i = q[head++], x = i % N, y = (i - x) / N;
    if (local) {
      if (dist[i] > dist[far] && W.sea[i]) far = i;
      if (dist[i] > dist[farAny]) farAny = i;
      if (dist[i] >= R(LOCAL_LANE)) continue;
    } else if (x >= N - 2 || y <= 1) { exits.push(i); continue; }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
      const j = ny * N + nx;
      if (dist[j] >= 0 || !wet(j)) continue;
      dist[j] = dist[i] + 1; q[tail++] = j;
    }
  }
  const trace = (best) => {
    const path = [];
    let i = best;
    while (i !== start) {
      const x = i % N, y = (i - x) / N;
      path.push([(x + 0.5) * C, (y + 0.5) * C]);
      let nb = -1;
      for (let dy = -1; dy <= 1 && nb < 0; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const j = ny * N + nx;
        if (dist[j] === dist[i] - 1) { nb = j; break; }
      }
      if (nb < 0) break;
      i = nb;
    }
    path.reverse();
    return path.filter((_, k) => k >= R(5) && (k % R(4) === 0 || k === path.length - 1));
  };
  if (local) {
    // Zwei Ziele auf See: das fernste erreichte Meeresfeld und ein zweites, weit genug von ihm entfernt
    const out = {};
    // Liegt das Meer zu weit weg (Flusshafen), fahren die Schiffe den Fluss hinab und verschwinden dort
    if (dist[far] < R(25)) far = farAny;
    if (dist[far] < R(25)) { LANES[site.id] = null; return null; }
    const fx = far % N, fy = (far - fx) / N;
    let second = -1;
    for (let h = 0; h < tail; h++) {
      const i = q[h];
      if ((W.sea[far] && !W.sea[i]) || dist[i] < dist[far] * 0.8) continue;
      const x = i % N, y = (i - x) / N;
      if (Math.hypot(x - fx, y - fy) > R(30) && (second < 0 || dist[i] > dist[second])) second = i;
    }
    const a1 = trace(far);
    if (a1.length > 3) out.see1 = a1;
    if (second >= 0) { const a2 = trace(second); if (a2.length > 3) out.see2 = a2; }
    LANES[site.id] = Object.keys(out).length ? out : null;
    return LANES[site.id];
  }
  if (!exits.length) return null;
  const out = {};
  for (const id of OVERSEAS_IDS) {
    const o = OVERSEAS[id], tg = geoToTile(o.lon, o.lat);
    let best = -1, bs = Infinity;
    if (inMap[id] != null && dist[inMap[id]] >= 0) best = inMap[id];
    else for (const e of exits) { const ex = e % N, ey = (e - ex) / N, sc = dist[e] + Math.hypot(tg.x / C - ex, tg.y / C - ey); if (sc < bs) { bs = sc; best = e; } }
    if (best < 0) continue;
    // Rückwärts von der Ausfahrt zum Liegeplatz: immer zum Nachbarn mit kleinerem Abstand
    const path = [];
    let i = best;
    while (i !== start) {
      const x = i % N, y = (i - x) / N;
      path.push([(x + 0.5) * C, (y + 0.5) * C]);
      let nb = -1;
      for (let dy = -1; dy <= 1 && nb < 0; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const j = ny * N + nx;
        if (dist[j] === dist[i] - 1) { nb = j; break; }
      }
      if (nb < 0) break;
      i = nb;
    }
    path.reverse();
    // Jeden vierten Punkt, die ersten paar Felder am Liegeplatz auslassen (dort liegt schon ein Schiff)
    const pts = path.filter((_, k) => k >= R(5) && (k % R(4) === 0 || k === path.length - 1));
    if (pts.length > 3) out[id] = pts;
  }
  LANES[site.id] = Object.keys(out).length ? out : null;
  return LANES[site.id];
}
function laneLen(pts) { let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); return L; }
function lanePos(pts, s) {
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= l || k === pts.length - 1) { const f = l ? Math.min(1, s / l) : 0; return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, h: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }
    s -= l;
  }
  return { x: pts[0][0], y: pts[0][1], h: 0 };
}
let cogTimer = 0;
// Alle Häfen mit Liegeplatz: Vor jedem segeln Schiffe hinaus und herein, sobald der Held in der Nähe ist
let portList = null;
const LOCAL_LANE = 55 * MAP_S;   // gut 22 km aufs Meer hinaus
export function updateSeaCogs(dt) {
  const W = G.world, p = G.s && G.s.player;
  if (!W || !p) return;
  cogTimer -= dt;
  // Häfen in der Nähe des Helden
  if (cogTimer <= 0) {
    cogTimer = 2;
    if (!portList || portList.W !== W) portList = { W, list: W.sites.filter((s) => s.port && s.dock) };
    for (const s of portList.list) {
      const id = s.id;
      const near = Math.hypot(s.x - p.x, s.y - p.y) < 140;
      const mine = COGS.filter((c) => c.port === id);
      // Weit weg von Hafen und Held: die Kogge verschwindet
      if (!near) { for (const c of mine) if (c.x == null || Math.hypot(c.x - p.x, c.y - p.y) > 90) COGS.splice(COGS.indexOf(c), 1); continue; }
      const L = seaLanes(s);
      const most = s.type === 'stadt' ? 3 : 2;
      if (!L || mine.length >= most || (mine.length && Math.random() < 0.6)) continue;
      const dests = Object.keys(L), dest = dests[Math.floor(Math.random() * dests.length)], pts = L[dest], len = laneLen(pts);
      // Schiffsart: vor Städten auch Kriegsschiffe; Fischer fahren nur ein Stück hinaus und kehren um
      const r = Math.random(), art = s.type === 'stadt' && r < 0.25 ? 'krieg' : r > (s.type === 'dorf' ? 0.4 : 0.7) ? 'fischer' : 'handel';
      if (art === 'fischer') {
        const turn = Math.min(len - 2, 18 + Math.random() * 22);
        COGS.push({ port: id, site: id, art, pts, len, out: true, turn, s: mine.length ? 0 : Math.random() * turn, v: 0.6 + Math.random() * 0.3 });
        continue;
      }
      const out = Math.random() < 0.5;
      // Die ersten Schiffe stehen irgendwo auf dem Seeweg, spätere legen gerade ab oder kommen von See
      COGS.push({ port: id, site: id, art, pts, len, out, s: mine.length ? (out ? 0 : len) : Math.random() * Math.min(len, 80), v: 1.1 + Math.random() * 0.5 });
    }
  }
  for (let k = COGS.length - 1; k >= 0; k--) {
    const c = COGS[k];
    // Wind: vor dem Wind laufen die Koggen rasch, gegen ihn und bei Flaute kriechen sie (nie ganz still, sonst
    // stauen sich die Bilder vor dem Hafen)
    const fw = c.h === undefined ? 1 : Math.max(0.15, segelFahrt(c.h, 'rah', 0.12).f);
    c.s += (c.out ? 1 : -1) * c.v * fw * dt;
    if (c.turn && c.out && c.s > c.turn) c.out = false;
    if (c.s < 0 || c.s > c.len) { COGS.splice(k, 1); continue; }
    const q = lanePos(c.pts, c.s);
    c.x = q.x; c.y = q.y;
    c.h = c.out ? q.h : q.h + Math.PI;
    c.dir = c.h - Math.PI / 2;
    // Am Kartenrand und am Hafen sanft ein- und ausblenden
    c.alpha = Math.min(1, c.s / 6, (c.len - c.s) / 12);
  }
}
export function seaCogs() { return COGS; }
// Deine eigene Kogge neben dem Liegeplatz des Hafens, in dem sie liegt
export function ownKoggeSpot() {
  const k = kogge(), s = k && k.at && siteById(k.at);
  if (!s || !s.dock || !s.quay) return null;
  if (s.koggeSpot === undefined) {
    const W = G.world, N = W.N, ax = s.dock.x - s.quay.x, ay = s.dock.y - s.quay.y, l = Math.hypot(ax, ay) || 1;
    const ux = -ay / l, uy = ax / l;
    s.koggeSpot = null;
    const wet = (x, y) => { const tx = Math.floor(x), ty = Math.floor(y); return tx >= 0 && ty >= 0 && tx < N && ty < N && W.tiles[ty * N + tx] === T.WATER; };
    // Neben dem Liegeplatz längs der Küste, sonst weiter draußen (enge Flusshäfen)
    spot: for (const [d, o] of [[2.4, 0], [-2.4, 0], [2.4, 0.8], [-2.4, 0.8], [3.2, 0], [-3.2, 0], [0, 2.2], [1.6, 1.6], [-1.6, 1.6], [0, 3.2]]) {
      const x = s.dock.x + ux * d + (ax / l) * o, y = s.dock.y + uy * d + (ay / l) * o;
      if ([[0, 0], [ux * 0.8, uy * 0.8], [-ux * 0.8, -uy * 0.8]].every(([ex, ey]) => wet(x + ex, y + ey))) { s.koggeSpot = { x, y, dir: Math.atan2(ay, ax) }; break spot; }
    }
    if (!s.koggeSpot) s.koggeSpot = { x: s.dock.x + (ax / l) * 1.2, y: s.dock.y + (ay / l) * 1.2, dir: Math.atan2(ay, ax) };
  }
  return s.koggeSpot;
}

// Für Tests
if (typeof window !== 'undefined') window.__ritterNordsee = { seaLanes, seaCogs, ownKoggeSpot, voyage, sailHome, sailCoast, buyKogge, osBuy, osSell, osMarket, voyageHours, voyageCost, voyageBlock, coastHours, stowAll, unloadAll };

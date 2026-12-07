// Märkte, Preise, Ladung, Ausrüstungshandel.

import { G, log } from './state.js';
import { GOODS, GOOD_IDS, ITEMS, SHOPS, NORTH_PORTS, DAYS_PER_SEASON, ALLY_TRADE, DAY_LEN } from './data.js';
import { clamp } from './rng.js';
import { isAlly } from './politics.js';
import { cargoCap, bLevel } from './castle.js';
import { ecoTarget, siteEco, dailyWirtschaft, dailyFairs, fairPriceF, siteMakes } from './wirtschaft.js';

// Über eine Tafel je Welt (seit den Dörfern in den Lücken über 4000 Orte)
export function siteById(id) {
  const W = G.world;
  if (!W) return undefined;
  if (!W._siteById || W._siteById.size !== W.sites.length) W._siteById = new Map(W.sites.map((s) => [s.id, s]));
  return W._siteById.get(id);
}

// Fernware (nordsee.js): Nur die Nordseehäfen haben ein wenig davon; im Land ist sie gefragt, je nach Ort. Ribe und Lübeck,
// wo sie herkommt (produces), haben viel davon und billig
export function isNorthPort(site) { return !!site && NORTH_PORTS.includes(site.id); }
const FERN_F = { stadt: 1.6, burg: 1.45, abtei: 1.45, markt: 1.3, dorf: 1.15, spieler: 1.2 };
function fernFactor(site, good) {
  if (isNorthPort(site)) return 1.2;
  if (good === 'wachs' && site.type === 'abtei') return 1.9;
  if (good === 'gerfalke' && (site.type === 'burg' || site.type === 'spieler')) return 1.8;
  if (good === 'pelze' && site.type === 'stadt') return 1.8;
  return FERN_F[site.type] || 1.25;
}

// Normalbestand (wirtschaft.js): Wer etwas herstellt, hat viel; wer es braucht, hält Vorrat. Fernware kennen
// sonst nur die Nordseehäfen ein wenig
function targetStock(site, good) {
  const t = ecoTarget(site, good);
  if (GOODS[good].fern && t <= 6) return isNorthPort(site) ? 3 : 0;
  return t;
}
const makesHere = (site, good) => { const e = siteEco(site); if (!e.makeSet) e.makeSet = new Set(siteMakes(site)); return e.makeSet.has(good); };

export function initTowns() {
  G.s.towns = {};
  for (const s of G.world.sites) {
    const stock = {};
    for (const g of GOOD_IDS) stock[g] = Math.round(targetStock(s, g) * (0.7 + Math.random() * 0.6));
    G.s.towns[s.id] = { stock, quests: [], questDay: 0, giftDay: -1 };
  }
}

// Märkte kompakt für Spielstand und Mehrspieler: Waren mit leerem Lager fallen weg (die Dörfer in den Lücken führen
// nur ein paar Waren), z: 1 merkt sich das; townsVoll füllt sie beim Laden wieder mit 0 auf
export function townsKompakt(towns) {
  const out = {};
  for (const [id, t] of Object.entries(towns || {})) {
    const stock = {};
    for (const [g, n] of Object.entries(t.stock || {})) if (n) stock[g] = n;
    out[id] = { ...t, stock, z: 1 };
  }
  return out;
}
export function townsVoll(towns) {
  for (const t of Object.values(towns || {})) {
    if (!t || !t.z) continue;
    for (const g of GOOD_IDS) if (t.stock[g] == null) t.stock[g] = 0;
    delete t.z;
  }
  return towns;
}

// Fehlende Orte und Waren (z. B. nach einem Update) im Bestand ergänzen
export function ensureTownStock() {
  for (const s of G.world.sites) {
    if (!G.s.towns[s.id]) G.s.towns[s.id] = { stock: {}, quests: [], questDay: 0, giftDay: -1 };
    const town = G.s.towns[s.id];
    for (const g of GOOD_IDS) if (town.stock[g] == null) town.stock[g] = targetStock(s, g);
  }
}

export function price(site, good) {
  const base = GOODS[good].base, made = makesHere(site, good);
  const f = GOODS[good].fern ? (made ? 0.7 : fernFactor(site, good)) : made ? 0.7 : 1.0;
  const tgt = targetStock(site, good);
  const s = G.s.towns[site.id].stock[good] || 0;
  // Knappheit: Was fehlt, wird teuer (bis gut das Doppelte), was überquillt, billig. Fernware: Der Preis fällt beim
  // Verkauf langsamer (es gibt sie sonst nirgends)
  const scarcity = s <= tgt ? clamp(1 + ((tgt - s) / (tgt + (GOODS[good].fern ? 40 : 8))) * 1.3, 1, 2.4) : clamp(1 - ((s - tgt) / (s + tgt)) * 0.8, 0.45, 1);
  return base * f * scarcity;
}

// Verbündete Parteien der neuen Länder: bessere Preise auf den Märkten ihrer Länder (ALLY_TRADE)
function allyTrade(site) { return Object.entries(ALLY_TRADE).some(([f, realms]) => realms.includes(site.realm) && isAlly(f)); }
export function buyPrice(site, good) {
  // Verbündete Krakauer: Salz und Blei in Polen billiger; verbündete Balten: Bernstein und Wachs bei ihnen billiger
  const pl = site.realm === 'pl' && (good === 'salz' || good === 'blei') && isAlly('kleinpolen') ? 0.85 : 1;
  const pr = site.realm === 'pr' && (good === 'bernstein' || good === 'wachs') && isAlly('balten') ? 0.85 : 1;
  return Math.max(1, Math.ceil(price(site, good) * 1.08 * fairPriceF(site, true) * (isAlly('gilde') ? 0.95 : 1) * (site.realm === 'sc' && isAlly('schotten') ? 0.95 : 1) * (site.realm === 'de' && isAlly('kaiser') ? 0.95 : 1) * pl * pr * (allyTrade(site) ? 0.95 : 1)));
}

export function sellPrice(site, good) {
  return Math.max(1, Math.floor(price(site, good) * 0.9 * fairPriceF(site, false) * (isAlly('gilde') ? 1.04 : 1) * (site.realm === 'sc' && isAlly('schotten') ? 1.04 : 1) * (site.realm === 'de' && isAlly('kaiser') ? 1.04 : 1) * (allyTrade(site) ? 1.04 : 1)));
}

export function cargoUsed() {
  let n = 0;
  for (const g of GOOD_IDS) n += G.s.cargo[g] || 0;
  return n;
}

export function cargoFree() { return Math.max(0, cargoCap() - cargoUsed()); }

export function addCargo(good, n) { G.s.cargo[good] = (G.s.cargo[good] || 0) + n; }

// Liegt deine Kogge in diesem Hafen, geht, was nicht mehr ins Gepäck passt, in ihren Laderaum (nordsee.js)
function shipHold(site) { return G.shipHold ? G.shipHold(site) : null; }
export function buy(site, good, n) {
  const town = G.s.towns[site.id], ship = shipHold(site);
  let bought = 0, spent = 0;
  for (let k = 0; k < n; k++) {
    if (town.stock[good] <= 0) break;
    const toShip = cargoFree() <= 0 && ship && ship.free() > 0;
    if (cargoFree() <= 0 && !toShip) { if (!bought) log(ship ? 'Gepäck und Laderaum der Kogge sind voll.' : 'Kein Platz mehr für Ladung. Stallungen und Gefolge erhöhen die Tragkraft.', 'bad'); break; }
    const p = buyPrice(site, good);
    if (G.s.gold < p) { if (!bought) log('Nicht genug Gold.', 'bad'); break; }
    G.s.gold -= p; spent += p;
    town.stock[good]--;
    if (toShip) ship.add(good, 1); else addCargo(good, 1);
    bought++;
  }
  if (bought && G.onStock) G.onStock(site.id, good, -bought);
  return { bought, spent };
}

export function sell(site, good, n) {
  const town = G.s.towns[site.id], ship = shipHold(site);
  let sold = 0, earned = 0;
  for (let k = 0; k < n; k++) {
    const fromShip = (G.s.cargo[good] || 0) <= 0 && ship && ship.has(good) > 0;
    if ((G.s.cargo[good] || 0) <= 0 && !fromShip) break;
    const p = sellPrice(site, good);
    G.s.gold += p; earned += p;
    town.stock[good]++;
    if (fromShip) ship.add(good, -1); else G.s.cargo[good]--;
    sold++;
  }
  if (sold && G.onStock) G.onStock(site.id, good, sold);
  return { sold, earned };
}

// Aus dem Burglager verkaufen, ohne die Ware selbst herzuschaffen: Händler holen sie ab und behalten ein Zehntel als
// Fuhrlohn. keep: so viel bleibt im Lager liegen.
export const HAUL = 0.9;
export function storedSellPrice(site, good) { return Math.max(1, Math.floor(sellPrice(site, good) * HAUL)); }
export function sellStored(site, good, n, keep = 0) {
  const town = G.s.towns[site.id], st = G.s.castle.storage;
  let sold = 0, earned = 0;
  for (let k = 0; k < n; k++) {
    if ((st[good] || 0) <= keep) break;
    const p = storedSellPrice(site, good);
    G.s.gold += p; earned += p;
    town.stock[good]++;
    st[good]--;
    sold++;
  }
  if (sold && G.onStock) G.onStock(site.id, good, sold);
  return { sold, earned };
}

// Jeden Tag: Herstellung nach Jahreszeit, Werkstätten, Verbrauch, Händler zwischen den Orten (wirtschaft.js), Messen
export function dailyEconomy() {
  dailyWirtschaft();
  dailyFairs();
}

// ---------------------------------------------------------------- Ausrüstung
// Was ein Ort an Ausrüstung hat, hängt an seinen Handwerkern (0.8.48): Ein Dorfschmied macht Messer, Speere und
// Kurzschwerter; Langschwerter und Kettenhemden schmiedet erst ein Meister mit Gesellen, Ritterschwerter und
// Kettenrüstungen nur ein Waffenschmied (in großen Städten, auf Burgen, wo ein Hammerwerk Stahl macht). Bögen schnitzt
// der Bogner (die besten bei den Waldleuten), Pferde gibt es nach Zucht: Klepper überall, Zelter beim Pferdehändler,
// Schlachtrösser aus einem Marstall. In der eigenen Burg zählen Schmiede und Stall.
export const WERK_NAME = {
  schmied: ['kein Schmied', 'Dorfschmied', 'Meisterschmied mit Gesellen', 'Waffenschmied'],
  bogner: ['kein Bogner', 'Bogenschnitzer', 'Bogner', 'Meisterbogner'],
  pferde: ['keine Pferde', 'Bauernpferde', 'Pferdehändler', 'Marstall'],
};
// [Schmied, Pferde] je Ortsart
const WERK_ART = { dorf: [1, 1], halle: [2, 1], lager: [1, 0], abtei: [1, 2], markt: [2, 2], stadt: [2, 2], burg: [3, 3] };
export function itemWerk(id) { const it = ITEMS[id]; return it.slot === 'pferd' ? 'pferde' : it.kind === 'bogen' ? 'bogner' : 'schmied'; }
export function werkStufe(site, art) {
  if (site.type === 'spieler') return art === 'pferde' ? bLevel('stall') : bLevel('schmiede');
  const [sm, pf] = WERK_ART[site.type] || [0, 0];
  if (art === 'pferde') return pf;
  if (art === 'bogner' && site.type === 'lager') return 3;
  if ((site.type === 'stadt' || site.type === 'markt') && (siteEco(site).works.includes('stahl') || (site.cityR || 0) >= 15)) return 3;
  return sm;
}
function kannMachen(site, id) { return ITEMS[id].tier <= werkStufe(site, itemWerk(id)); }
function shopSortiment(site) {
  if (site.type === 'spieler') return Object.keys(ITEMS).filter((id) => ITEMS[id].tier > 0);
  return SHOPS[site.type] || [];
}
export function shopItems(site) { return shopSortiment(site).filter((id) => kannMachen(site, id)); }
// Was es hier gäbe, wenn die Handwerker besser wären: [{ art, stufe, ids }]
export function shopBeyond(site) {
  const out = {};
  for (const id of shopSortiment(site)) {
    if (kannMachen(site, id)) continue;
    const w = itemWerk(id), art = site.type === 'spieler' && w === 'bogner' ? 'schmied' : w, k = `${art}:${ITEMS[id].tier}`;
    (out[k] || (out[k] = { art, stufe: ITEMS[id].tier, ids: [] })).ids.push(id);
  }
  return Object.values(out).sort((a, b) => a.stufe - b.stufe);
}

// ---------------------------------------------------------------- Bestellungen
// Einfaches liegt fertig im Laden; Besseres wird auf Bestellung gemacht: bezahlen, warten, abholen. Der Handwerker
// arbeitet ein Stück nach dem anderen. Arbeitszeit in Tagen nach Stufe (Pferde: von der Weide holen und einreiten).
const MACH_TAGE = { schmied: [0, 0, 1, 2], bogner: [0, 0, 0.5, 1.5], pferde: [0, 0, 0.5, 1] };
function tagJetzt() { return G.s.day + G.s.time / DAY_LEN; }
function bestellListe() { return G.s.orders || (G.s.orders = []); }
export function ordersAt(site) { return bestellListe().filter((o) => o.site === site.id); }
export function orderDays(site, id) {
  const art = itemWerk(id);
  let d = MACH_TAGE[art][ITEMS[id].tier] || 0;
  // In der eigenen Burg arbeitet ein Handwerker in einer voll ausgebauten Werkstatt schneller
  if (d && site.type === 'spieler' && werkStufe(site, art) >= 3) d *= 0.75;
  return d;
}
export function orderReady(site, id) {
  const art = itemWerk(id), now = tagJetzt();
  const frei = ordersAt(site).filter((o) => itemWerk(o.item) === art).reduce((a, o) => Math.max(a, o.ready), now);
  return frei + orderDays(site, id);
}
export function fmtWarte(d) {
  const h = Math.max(1, Math.round(d * 24));
  return h < 20 ? `${h} Stunden` : d < 1.25 ? 'einen Tag' : `${String(Math.round(d * 2) / 2).replace('.', ',')} Tage`;
}
function orderLabel(o, site) { return `${ITEMS[o.item].name} beim ${WERK_NAME[itemWerk(o.item)][werkStufe(site, itemWerk(o.item))]} ${site.type === 'spieler' ? 'deiner Burg' : `in ${site.name}`}`; }
// Fertige Stücke abholen (wer vor Ort ist)
export function pickOrder(site) {
  const now = tagJetzt(), fertig = ordersAt(site).filter((o) => o.ready <= now);
  if (!fertig.length) return 0;
  G.s.orders = bestellListe().filter((o) => !fertig.includes(o));
  for (const o of fertig) G.s.inventory.push(o.item);
  log(`Abgeholt: ${fertig.map((o) => ITEMS[o.item].name).join(', ')}. ${fertig.length > 1 ? 'Sie liegen' : 'Es liegt'} jetzt in deiner Truhe; anlegen kannst du unter „Gefolge“.`, 'good');
  return fertig.length;
}
// Nah genug, um selbst abzuholen?
function orderNah(site) {
  const p = G.s.player;
  if (!p || !site) return false;
  return Math.hypot(p.x - site.x, p.y - site.y) < (site.cityR || 6) + 14;
}
// Jede Weile: Fertiges melden; ist der Held gerade dort, nimmt er es gleich mit
let orderNext = 0;
export function auftragTick() {
  const L = G.s && G.s.orders;
  if (!L || !L.length || !G.world) return;
  const now = tagJetzt();
  if (now < orderNext && orderNext - now < 0.05) return;   // (ein neuer Spielstand fängt früher an)
  orderNext = now + 0.02;
  for (const o of L) {
    if (o.ready > now || o.told) continue;
    const site = siteById(o.site);
    if (!site) { o.told = true; continue; }
    if (orderNah(site)) { pickOrder(site); return; }
    o.told = true;
    log(`Fertig: ${orderLabel(o, site)}. Hol es dort ab.`, 'gold');
  }
}

// Spitzenausrüstung braucht Werkstoffe: Der Waffenschmied verarbeitet Stahl aus der Steiermark oder der Lombardei,
// Leder und Tuch. Gibt es sie am Ort nicht (oder in deiner Burg nicht im Lager), wird nichts daraus.
export const ITEM_NEEDS = {
  ritterschwert: { stahl: 2, leder: 1 }, kriegshammer: { stahl: 2, holz: 1 }, eibenbogen: { holz: 2, leinen: 1 },
  daenenaxt: { stahl: 1, holz: 1 }, kettenruestung: { stahl: 3, leder: 2, tuch: 1 }, wappenschild: { holz: 1, leder: 2, farbstoff: 1 },
};
function needStock(site) {
  if (site.type === 'spieler') return (g) => (G.s.castle.storage[g] || 0) + (G.s.cargo[g] || 0);
  const st = G.s.towns[site.id].stock;
  return (g) => st[g] || 0;
}
export function itemNeedText(id) { const n = ITEM_NEEDS[id]; return n ? Object.entries(n).map(([g, k]) => `${k} ${GOODS[g].name}`).join(', ') : ''; }
export function itemBlock(site, id) {
  if (!kannMachen(site, id)) return site.type === 'spieler' ? `Dafür muss ${itemWerk(id) === 'pferde' ? 'der Stall' : 'die Schmiede'} auf Stufe ${ITEMS[id].tier}` : `Das kann der ${WERK_NAME[itemWerk(id)][werkStufe(site, itemWerk(id))]} hier nicht`;
  const need = ITEM_NEEDS[id];
  if (!need) return null;
  const have = needStock(site), miss = Object.entries(need).filter(([g, n]) => have(g) < n).map(([g]) => GOODS[g].name);
  if (!miss.length) return null;
  return site.type === 'spieler' ? `Deinem Schmied fehlt ${miss.join(' und ')} (Lager oder Ladung)` : `Hier fehlt ${miss.join(' und ')}`;
}
function useNeeds(site, id) {
  const need = ITEM_NEEDS[id];
  if (!need) return;
  for (const [g, n] of Object.entries(need)) {
    if (site.type !== 'spieler') { G.s.towns[site.id].stock[g] -= n; if (G.onStock) G.onStock(site.id, g, -n); continue; }
    let k = n;
    const st = G.s.castle.storage, fromStore = Math.min(k, st[g] || 0);
    st[g] = (st[g] || 0) - fromStore; k -= fromStore;
    if (k > 0) { G.s.cargo[g] -= k; if (G.s.cargo[g] <= 0) delete G.s.cargo[g]; }
  }
}

export function itemBuyPrice(site, id) {
  const base = ITEMS[id].price;
  if (site.type === 'spieler') return Math.round(base * (ITEMS[id].slot === 'pferd' ? 0.9 : 0.85));
  return Math.round(base * (isAlly(site.faction) ? 0.9 : 1));
}

export function itemSellPrice(id) { return Math.max(1, Math.round(ITEMS[id].price * 0.4)); }

export function buyItem(site, id) {
  const p = itemBuyPrice(site, id);
  if (G.s.gold < p) { log('Nicht genug Gold.', 'bad'); return false; }
  const why = itemBlock(site, id);
  if (why) { log(`${ITEMS[id].name}: ${why}.`, 'bad'); return false; }
  useNeeds(site, id);
  G.s.gold -= p;
  const d = orderDays(site, id);
  if (d > 0) {
    const ready = orderReady(site, id), vor = ordersAt(site).filter((o) => itemWerk(o.item) === itemWerk(id)).length;
    bestellListe().push({ id: (G.s.orderSeq = (G.s.orderSeq || 0) + 1), item: id, site: site.id, ready, paid: p });
    const wer = WERK_NAME[itemWerk(id)][werkStufe(site, itemWerk(id))];
    log(`Bestellt: ${ITEMS[id].name} für ${p} Gold. Der ${wer} ${itemWerk(id) === 'pferde' ? 'holt es von der Weide und reitet es ein' : 'macht es dir'}${vor ? ` (vorher noch ${vor} ${vor > 1 ? 'Aufträge' : 'Auftrag'})` : ''}; fertig in etwa ${fmtWarte(ready - tagJetzt())}. Abholen hier im Laden.`, 'good');
    return true;
  }
  G.s.inventory.push(id);
  log(`Gekauft: ${ITEMS[id].name} für ${p} Gold. Anlegen kannst du es unter „Gefolge“.`, 'good');
  return true;
}

export function sellItem(index) {
  const id = G.s.inventory[index];
  if (!id) return;
  const p = itemSellPrice(id);
  G.s.inventory.splice(index, 1);
  G.s.gold += p;
  log(`Verkauft: ${ITEMS[id].name} für ${p} Gold.`);
}

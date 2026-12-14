// Märkte, Preise, Ladung, Ausrüstungshandel.

import { spKomma } from './sprache.js';
import { G, log } from './state.js';
import { GOODS, GOOD_IDS, ITEMS, SHOPS, NORTH_PORTS, DAYS_PER_SEASON, ALLY_TRADE, DAY_LEN } from './data.js';
import { clamp } from './rng.js';
import { isAlly } from './politics.js';
import { cargoCap, bLevel } from './castle.js';
import { ecoTarget, siteEco, dailyWirtschaft, dailyFairs, fairPriceF, siteMakes } from './wirtschaft.js';
import { GEWERKE, GEWERK_IDS, GEWERK_STUFE, GEWERK_GRUPPE, ITEM_GEWERK, ITEM_HELFER, HELFER_WAS, gewerkeAt } from './gewerke.js';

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
// Ausrüstung nach Handwerk (0.8.52, gewerke.js): Schwerter macht der Schwertfeger, Kettenhemden der Sarwürker (mit dem
// Helm vom Helmschmied), Bögen der Bogner (gute nur mit Pfeilen vom Pfeilschnitzer), Schilde der Schilter. Jedes Stück
// braucht sein Gewerk auf seiner Stufe; schlichte Stücke (bis Stufe 1) macht auch der Dorfschmied, Zimmermann oder
// Schneider. Pferde gibt es nach Zucht: Klepper überall, Zelter beim Pferdehändler, Schlachtrösser aus einem Marstall,
// ein Reitpferd ab dem Zelter mit Sattel vom Sattler. In der eigenen Burg zählen Schmiede und Stall.
export const PFERDE_NAME = ['keine Pferde', 'Bauernpferde', 'Pferdehändler', 'Marstall'];
const PFERDE_ART = { dorf: 1, halle: 1, abtei: 2, markt: 2, stadt: 2, burg: 3 };
const HAUS_ART = { dorf: 1, halle: 1, lager: 1, markt: 1 };   // selbst gemacht: Knüppel, Schleuder, gesteppter Rock
const STAHL_GW = { schwertfeger: 1, messerschmied: 1, waffenschmied: 1 };
export function pferdeStufe(site) { return site.type === 'spieler' ? bLevel('stall') : PFERDE_ART[site.type] || 0; }
// Stufe eines Handwerks am Ort (0: gibt es nicht)
export function gwStufe(site, g) {
  if (g === 'pferde') return pferdeStufe(site);
  if (site.type === 'spieler') {
    if (g === 'haus') return 0;
    return g === 'sattler' ? Math.max(bLevel('stall'), bLevel('schmiede')) : bLevel('schmiede');
  }
  if (g === 'haus') return HAUS_ART[site.type] || 0;
  const n = gewerkeAt(site)[g] || 0;
  // Wo ein Hammerwerk Stahl macht, schmieden die Klingen- und Waffenschmiede besser
  if (n && n < 3 && STAHL_GW[g] && (site.type === 'stadt' || site.type === 'markt') && siteEco(site).works.includes('stahl')) return n + 1;
  return n;
}
const HELFER_SATZ = { helmschmied: 'den Helm treibt der Helmschmied', pfeilschnitzer: 'Pfeile und Bolzen schnitzt der Pfeilschnitzer', sattler: 'Sattel und Zaumzeug macht der Sattler' };
function gwName(g) { return g === 'pferde' ? 'Pferdehändler' : g === 'haus' ? 'Bauer' : GEWERKE[g].name; }
// Wer das Stück hier macht: { g, stufe } oder null. Das eigene Gewerk ab Stufe max(1, tier); die anderen nur Schlichtes.
export function itemMacher(site, id) {
  const it = ITEMS[id];
  if (it.slot === 'pferd') { const n = pferdeStufe(site); return n >= it.tier ? { g: 'pferde', stufe: n } : null; }
  const L = ITEM_GEWERK[id] || ['grobschmied'];
  for (let i = 0; i < L.length; i++) {
    if (i > 0 && it.tier > 1) break;
    const n = gwStufe(site, L[i]);
    if (n >= Math.max(1, it.tier)) return { g: L[i], stufe: n };
  }
  return null;
}
// Fehlt der Helfer (Helm, Pfeile, Sattel)? Er muss eine Stufe unter dem Stück arbeiten.
function helferFehlt(site, id) {
  const h = ITEM_HELFER[id], t = ITEMS[id].tier;
  if (!h || t < 2) return null;
  return gwStufe(site, h) >= t - 1 ? null : h;
}
function kannMachen(site, id) { return !!itemMacher(site, id) && !helferFehlt(site, id); }
const SLOT_ORD = { waffe: 0, ruestung: 1, schild: 2, pferd: 3 };
const ITEM_ORD = Object.keys(ITEMS).sort((a, b) => SLOT_ORD[ITEMS[a].slot] - SLOT_ORD[ITEMS[b].slot] || ITEMS[a].tier - ITEMS[b].tier || ITEMS[a].price - ITEMS[b].price);
// Was hier überhaupt ein Handwerker (oder Pferdehändler) anbieten könnte
function shopSortiment(site) {
  if (site.type === 'spieler') return ITEM_ORD.filter((id) => ITEMS[id].tier > 0);
  const pferde = SHOPS[site.type] || [];
  return ITEM_ORD.filter((id) => {
    if (ITEMS[id].slot === 'pferd') return pferde.includes(id);
    if (ITEMS[id].bauer) return false;   // Bauerngerät des Aufgebots verkauft kein Schmied
    if (site.type === 'abtei' && ITEMS[id].slot === 'waffe') return false;   // Mönche verkaufen keine Waffen
    const L = ITEM_GEWERK[id] || ['grobschmied'];
    return gwStufe(site, L[0]) > 0 || (ITEMS[id].tier <= 1 && L.some((g) => gwStufe(site, g) > 0));
  });
}
export function shopItems(site) { return shopSortiment(site).filter((id) => kannMachen(site, id)); }
// Was es hier gäbe, wenn die Handwerker besser wären: [{ g, stufe, helfer, ids }]
export function shopBeyond(site) {
  const out = {};
  for (const id of shopSortiment(site)) {
    if (kannMachen(site, id)) continue;
    const t = ITEMS[id].tier, eigen = site.type === 'spieler';
    let g, stufe, helfer = false;
    if (itemMacher(site, id)) { g = helferFehlt(site, id); stufe = t - 1; helfer = gwStufe(site, g) ? 'besser' : true; }
    else { g = ITEMS[id].slot === 'pferd' ? 'pferde' : (ITEM_GEWERK[id] || ['grobschmied'])[0]; stufe = Math.max(1, t); }
    if (eigen) { g = g === 'pferde' ? 'stall' : g === 'sattler' && helfer ? 'stall' : 'schmiede'; stufe = Math.max(1, t); helfer = false; }
    const k = `${g}:${stufe}:${helfer}`;
    (out[k] || (out[k] = { g, stufe, helfer, ids: [] })).ids.push(id);
  }
  return Object.values(out).sort((a, b) => a.stufe - b.stufe);
}
// Zeile für „Nicht zu haben“: wer es machen könnte
export function beyondText(b) {
  if (b.g === 'schmiede' || b.g === 'stall') return `${b.g === 'stall' ? 'Stall' : 'Schmiede'} auf Stufe ${b.stufe}`;
  if (b.helfer) return `Mit einem ${b.helfer === 'besser' ? 'besseren ' : ''}${gwName(b.g)} (für ${HELFER_WAS[b.g]})`;
  if (b.g === 'pferde') return `Bei einem ${PFERDE_NAME[b.stufe]}`;
  return `Bei einem ${gwName(b.g)}, ${GEWERK_STUFE[b.stufe]}`;
}
// Die Handwerker am Ort, nach Gruppen: [{ gruppe, liste: [{ g, name, stufe, text }] }]
export function handwerkerAt(site) {
  if (site.type === 'spieler') return [];
  const gw = gewerkeAt(site), by = {};
  for (const g of GEWERK_IDS) {
    const n = gwStufe(site, g);
    if (n && gw[g]) (by[GEWERKE[g].gruppe] || (by[GEWERKE[g].gruppe] = [])).push({ g, name: GEWERKE[g].name, stufe: n, text: GEWERKE[g].text });
  }
  return Object.keys(GEWERK_GRUPPE).filter((k) => by[k]).map((k) => ({ gruppe: GEWERK_GRUPPE[k], liste: by[k] }));
}

// ---------------------------------------------------------------- Bestellungen
// Einfaches liegt fertig im Laden; Besseres wird auf Bestellung gemacht: bezahlen, warten, abholen. Der Handwerker
// arbeitet ein Stück nach dem anderen. Arbeitszeit in Tagen nach Stufe (Pferde: von der Weide holen und einreiten).
const PFERDE_TAGE = [0, 0, 0.5, 1];
function tagJetzt() { return G.s.day + G.s.time / DAY_LEN; }
function bestellListe() { return G.s.orders || (G.s.orders = []); }
export function ordersAt(site) { return bestellListe().filter((o) => o.site === site.id); }
// Wer am Stück arbeitet (Gewerk), und wie lange
function orderG(site, id) { const m = itemMacher(site, id); return m ? m.g : (ITEM_GEWERK[id] || ['pferde'])[0]; }
export function orderDays(site, id) {
  const g = orderG(site, id), t = ITEMS[id].tier;
  let d = g === 'pferde' ? PFERDE_TAGE[t] || 0 : t >= 1 && GEWERKE[g] && GEWERKE[g].tage ? GEWERKE[g].tage[t - 1] || 0 : 0;
  // In der eigenen Burg arbeitet ein Handwerker in einer voll ausgebauten Werkstatt schneller; eine berühmte
  // Werkstatt mit vielen Gesellen ist ebenfalls flinker
  if (d && gwStufe(site, g) >= 3) d *= 0.75;
  return d;
}
function orderGOf(o, site) { return o.g || orderG(site, o.item); }
export function orderReady(site, id) {
  const g = orderG(site, id), now = tagJetzt();
  const frei = ordersAt(site).filter((o) => orderGOf(o, site) === g).reduce((a, o) => Math.max(a, o.ready), now);
  return frei + orderDays(site, id);
}
export function fmtWarte(d) {
  const h = Math.max(1, Math.round(d * 24));
  return h < 20 ? `${h} Stunden` : d < 1.25 ? 'einen Tag' : `${spKomma(Math.round(d * 2) / 2)} Tage`;
}
function orderLabel(o, site) { return `${ITEMS[o.item].name} beim ${gwName(orderGOf(o, site))} ${site.type === 'spieler' ? 'deiner Burg' : `in ${site.name}`}`; }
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
  if (!kannMachen(site, id)) {
    const t = ITEMS[id].tier, h = itemMacher(site, id) ? helferFehlt(site, id) : null;
    if (site.type === 'spieler') return `Dafür muss ${ITEMS[id].slot === 'pferd' || h === 'sattler' ? 'der Stall' : 'die Schmiede'} auf Stufe ${t}`;
    if (h) return gwStufe(site, h) ? `Der ${gwName(h)} hier ist dafür nicht gut genug (${HELFER_WAS[h]})` : `Hier fehlt ein ${gwName(h)} für ${HELFER_WAS[h]}`;
    const g = ITEMS[id].slot === 'pferd' ? 'pferde' : (ITEM_GEWERK[id] || ['grobschmied'])[0], n = gwStufe(site, g);
    if (g === 'pferde') return n ? `Das hat der ${PFERDE_NAME[n]} hier nicht` : 'Hier gibt es keine Pferde';
    return n ? `Das kann der ${gwName(g)} hier nicht (${GEWERK_STUFE[n]})` : `Hier arbeitet kein ${gwName(g)}`;
  }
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

// Handel abgeschlossen: ein eigener Klang statt des Münzklimperns; ein neues Pferd wiehert
function handelKlang(pferd) {
  if (!G.sfx) return;
  G.goldStill = true;
  G.sfx('UI-016', 0.7);
  if (pferd) G.sfx('PFD-002', 0.6);
}

export function buyItem(site, id) {
  const p = itemBuyPrice(site, id);
  if (G.s.gold < p) { log('Nicht genug Gold.', 'bad'); return false; }
  const why = itemBlock(site, id);
  if (why) { log(`${ITEMS[id].name}: ${why}.`, 'bad'); return false; }
  useNeeds(site, id);
  G.s.gold -= p;
  const d = orderDays(site, id);
  if (d > 0) {
    const g = orderG(site, id), ready = orderReady(site, id), vor = ordersAt(site).filter((o) => orderGOf(o, site) === g).length;
    handelKlang(false);
    bestellListe().push({ id: (G.s.orderSeq = (G.s.orderSeq || 0) + 1), item: id, site: site.id, ready, paid: p, g });
    const h = ITEM_HELFER[id] && ITEMS[id].tier >= 2 ? ITEM_HELFER[id] : null;
    const was = `${g === 'pferde' ? `Der ${PFERDE_NAME[gwStufe(site, g)]} holt es von der Weide und reitet es ein` : `Der ${gwName(g)} macht es dir`}${h && site.type !== 'spieler' ? `, ${HELFER_SATZ[h]}` : ''}`;
    log(`Bestellt: ${ITEMS[id].name} für ${p} Gold. ${was}${vor ? ` (vorher noch ${vor} ${vor > 1 ? 'Aufträge' : 'Auftrag'})` : ''}; fertig in etwa ${fmtWarte(ready - tagJetzt())}. Abholen hier im Laden.`, 'good');
    return true;
  }
  G.s.inventory.push(id);
  handelKlang(ITEMS[id].slot === 'pferd');
  log(`Gekauft: ${ITEMS[id].name} für ${p} Gold. Anlegen kannst du es unter „Gefolge“.`, 'good');
  return true;
}

export function sellItem(index) {
  const id = G.s.inventory[index];
  if (!id) return;
  const p = itemSellPrice(id);
  G.s.inventory.splice(index, 1);
  G.s.gold += p;
  handelKlang(false);
  log(`Verkauft: ${ITEMS[id].name} für ${p} Gold.`);
}

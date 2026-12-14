// Bannerzubehör, Reliquien, Aberglaube und Verpflegung.
// Jedes Banner hat drei Plätze für Leute und Dinge, die es besser machen: einen Wundarzt (mehr Verwundete statt Tote),
// einen Hornbläser (Befehle kommen auch an, wenn das Banner fällt), ein Prachtbanner aus Seide (Mut) oder eine Reliquie
// (viel Mut, sammelt Wankende; geht sie verloren, ist das ein Unglück). Dazu ein Feldkaplan für das ganze Heer. Wird
// ein Banner aufgerieben, ist auch sein Zubehör meist verloren.
// Aberglaube: Vorzeichen (Komet, Sonnenfinsternis, Blutregen) drücken auf den Mut, Unglückstage im Kalender ebenso; der
// Gottesfriede verbietet von Donnerstag bis Sonntag die Fehde.
// Verpflegung: Truppen essen jeden Tag aus der Ladung (in der Burg aus dem Lager). Fehlt es, kaufen sie, wo ein Markt
// ist; sonst hungern sie und laufen davon.

import { G, log } from './state.js';
import { GOODS, FOOD_GOODS, FOOD_PRICE } from './data.js';
import { pick } from './rng.js';
import { changeRep, addRenown } from './politics.js';
import { castleSite, homeBesieged, bLevel } from './castle.js';
import { SHIRES } from './shires.js';
import { troopGone, bannerName } from './banner.js';
import { rebuildUnits } from './units.js';

// ---------------------------------------------------------------- Zubehör
export const EXTRAS = {
  wundarzt: { name: 'Wundarzt', cost: 150, wage: 3, where: ['stadt', 'abtei'], cap: { stadt: 1, abtei: 1 }, text: 'Bindet Wunden noch im Getümmel: Ein Fünftel mehr Gefallene sind nur verwundet und kommen schneller wieder auf die Beine.' },
  hornblaeser: { name: 'Hornbläser', cost: 90, wage: 2, where: ['burg', 'stadt'], cap: { burg: 1, stadt: 1 }, text: 'Das Horn hört man auch, wenn das Banner fällt: Der Mutverlust ist halb so groß, die Männer +3 Mut.' },
  prachtbanner: { name: 'Prachtbanner aus Seide', cost: 160, wage: 0, where: ['stadt'], cap: { stadt: 1 }, ding: true, goods: { seide: 1, tuch: 2 }, text: 'Golden bestickt, weithin zu sehen: +6 Mut für das Banner, und die Feinde sehen es ungern (−2).' },
  reliquie: { name: 'Reliquie', wage: 0, text: 'Getragen in einem Schrein: viel Mut, und einmal in der Schlacht sammelt sie Wankende. Geht sie verloren, ist das ein Unglück.' },
  kaplan: { name: 'Feldkaplan', cost: 200, wage: 3, where: ['abtei'], cap: { abtei: 1 }, fest: true, army: true, text: 'Liest vor der Schlacht die Messe für das ganze Heer (+4 Mut für alle Banner) und deutet böse Vorzeichen zum Guten.' },
};
// Reliquien: Kraft (Mut), wie oft es sie gibt
export const RELICS = [
  { kind: 'kreuz', name: 'Splitter vom Heiligen Kreuz', power: 14, w: 1 },
  { kind: 'lanze', name: 'Eisensplitter der Heiligen Lanze', power: 16, w: 0.4 },
  { kind: 'martin', name: 'Stück vom Mantel des heiligen Martin', power: 11, w: 1.2 },
  { kind: 'oswald', name: 'Armknochen des heiligen Oswald', power: 10, w: 1.4 },
  { kind: 'georg', name: 'Fingerglied des heiligen Georg', power: 12, w: 1 },
  { kind: 'thomas', name: 'Blutstropfen des heiligen Thomas Becket', power: 12, w: 0.8 },
  { kind: 'maertyrer', name: 'Gebeine eines Märtyrers', power: 7, w: 2 },
];
function newUid() { G.s.extraUid = (G.s.extraUid || 0) + 1; return G.s.extraUid; }
export function extrasPool() { return G.s.extras || (G.s.extras = []); }
export function extraById(uid) { return extrasPool().find((e) => e.uid === uid) || null; }
export function extraName(e) { return e.kind === 'reliquie' ? `${e.name}${e.known && e.fake ? ' (gefälscht)' : ''}` : EXTRAS[e.kind].name; }
function slotsOf(sb) { if (!sb.slots) sb.slots = [null, null, null]; return sb.slots; }
export function bannerExtras(sb) { return sb ? slotsOf(sb).map((u) => (u ? extraById(u) : null)).filter(Boolean) : []; }
function hasKind(sb, k) { return bannerExtras(sb).some((e) => e.kind === k); }
// Wo steckt ein Stück gerade? (Banner, Heer, Kapelle oder frei)
export function extraPlace(e) {
  if (G.s.kaplan === e.uid) return 'heer';
  if (G.s.chapelRelic === e.uid) return 'kapelle';
  for (const b of G.s.banners || []) if ((b.slots || []).includes(e.uid)) return b.id;
  return null;
}
export function freeExtras() { return extrasPool().filter((e) => extraPlace(e) === null); }
export function assignExtra(bid, slot, uid) {
  const b = (G.s.banners || []).find((x) => x.id === Number(bid)), e = extraById(Number(uid));
  if (!b || !e || slot < 0 || slot > 2) return false;
  if (e.kind === 'kaplan') { G.s.kaplan = e.uid; return true; }
  // Aus seinem alten Platz nehmen
  for (const o of G.s.banners || []) if (o.slots) o.slots = o.slots.map((u) => (u === e.uid ? null : u));
  if (G.s.chapelRelic === e.uid) G.s.chapelRelic = null;
  slotsOf(b)[slot] = e.uid;
  return true;
}
export function clearSlot(bid, slot) { const b = (G.s.banners || []).find((x) => x.id === Number(bid)); if (b && b.slots) b.slots[slot] = null; }
export function setChapelRelic(uid) {
  const e = extraById(Number(uid));
  if (!e || e.kind !== 'reliquie') return false;
  for (const o of G.s.banners || []) if (o.slots) o.slots = o.slots.map((u) => (u === e.uid ? null : u));
  G.s.chapelRelic = e.uid;
  log(`Die Reliquie (${e.name}) steht jetzt in deiner Burgkapelle. Pilger werden kommen.`, 'good');
  return true;
}
export function dismissExtra(uid) {
  const e = extraById(Number(uid));
  if (!e) return;
  for (const o of G.s.banners || []) if (o.slots) o.slots = o.slots.map((u) => (u === e.uid ? null : u));
  if (G.s.kaplan === e.uid) G.s.kaplan = null;
  if (G.s.chapelRelic === e.uid) G.s.chapelRelic = null;
  G.s.extras = extrasPool().filter((x) => x !== e);
}
// Sold der Leute (Wundärzte, Hornbläser, Kaplan)
export function extrasWages() { return extrasPool().reduce((a, e) => a + (EXTRAS[e.kind].wage || 0), 0); }

// ---------------------------------------------------------------- Anwerben und kaufen
// Je Ort: wer sich anbietet, und in Abteien eine Reliquie (je Jahr eine andere)
function siteHash(s) { let h = 7; for (const c of s.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }
function yearIdx() { return Math.floor((G.s.day - 1) / 24); }
export function relicOffer(s) {
  if (!s || s.type !== 'abtei') return null;
  const done = (G.s.relicBought || {})[s.id];
  if (done === yearIdx()) return null;
  const h = (siteHash(s) + yearIdx() * 977) >>> 0;
  const tot = RELICS.reduce((a, r) => a + r.w, 0);
  let x = (h % 1000) / 1000 * tot, r = RELICS[0];
  for (const q of RELICS) { x -= q.w; if (x <= 0) { r = q; break; } }
  const church = (G.s.rep && G.s.rep.kirche) || 0;
  return { ...r, price: Math.round((240 + r.power * 45) * (church >= 20 ? 0.8 : 1) / 10) * 10, gift: church >= 40 };
}
// Sonderleute gibt es je Ort nur begrenzt (W4). `cap` je Ortsart; Grafensitze, große Städte und die eigene Burg haben
// einen mehr (außer `fest`). Für jeden Gekauften findet sich erst nach EXTRA_NACH Tagen ein neuer. Gemerkt wird je Ort
// und Art der Kauftag in `G.s.extraKauf`.
export const EXTRA_NACH = 6;
export function extraCap(s, kind) {
  const d = EXTRAS[kind];
  if (!s || !d || !d.cap || !d.cap[s.type]) return 0;
  const gross = !d.fest && ((s.cityR || 0) >= 15 || !!SHIRES[s.id] || s === castleSite());
  return d.cap[s.type] + (gross ? 1 : 0);
}
function extraKaeufe(s, kind) {
  const all = G.s.extraKauf && G.s.extraKauf[s.id], day = G.s.day || 1;
  return ((all && all[kind]) || []).filter((t) => day - t < EXTRA_NACH);
}
// Wie viele sind hier noch zu haben, und in wie vielen Tagen kommt der nächste?
export function extraVorrat(s, kind) {
  const cap = extraCap(s, kind), k = extraKaeufe(s, kind), day = G.s.day || 1;
  return { cap, frei: Math.max(0, cap - k.length), bald: k.length ? Math.max(1, Math.min(...k) + EXTRA_NACH - day) : 0 };
}
function extraGekauft(s, kind) {
  const all = G.s.extraKauf || (G.s.extraKauf = {}), o = all[s.id] || (all[s.id] = {});
  o[kind] = extraKaeufe(s, kind).concat(G.s.day || 1);
}
export function extraOffers(s) {
  const out = [];
  if (!s) return out;
  for (const [k, d] of Object.entries(EXTRAS)) {
    if (!d.where || !d.where.includes(s.type)) continue;
    const v = extraVorrat(s, k);
    if (!v.cap) continue;
    let why = null;
    if (k === 'kaplan' && extrasPool().some((e) => e.kind === 'kaplan')) why = 'Einen Feldkaplan hast du schon.';
    if (!why && !v.frei) why = `${d.ding ? 'Hier ist gerade keins mehr zu haben' : 'Hier ist gerade keiner mehr zu haben'}; ${d.ding ? 'ein neues ist' : 'ein neuer ist'} in ${v.bald === 1 ? 'einem Tag' : `${v.bald} Tagen`} da.`;
    if (d.goods) { const st = G.s.towns[s.id] && G.s.towns[s.id].stock; const miss = Object.entries(d.goods).filter(([g, n]) => !st || (st[g] || 0) < n).map(([g]) => GOODS[g].name); if (miss.length) why = `Hier fehlt ${miss.join(' und ')}.`; }
    if (G.s.gold < d.cost) why = why || 'Nicht genug Gold.';
    out.push({ kind: k, name: d.name, cost: d.cost, wage: d.wage, text: d.text, goods: d.goods, why, cap: v.cap, frei: v.frei, bald: v.bald });
  }
  return out;
}
export function buyExtra(s, kind) {
  const d = EXTRAS[kind], o = extraOffers(s).find((x) => x.kind === kind);
  if (!d || !o) return false;
  if (o.why) { log(o.why, 'bad'); return false; }
  G.s.gold -= d.cost;
  if (d.goods) for (const [g, n] of Object.entries(d.goods)) { G.s.towns[s.id].stock[g] -= n; if (G.onStock) G.onStock(s.id, g, -n); }
  extraGekauft(s, kind);
  const e = { uid: newUid(), kind };
  extrasPool().push(e);
  if (kind === 'kaplan') G.s.kaplan = e.uid;
  // Gleich in einen freien Platz eines Banners (zuerst dein eigenes, dann die anderen; eins ohne dasselbe Zubehör zuerst)
  const where = kind === 'kaplan' ? null : autoPlace(e);
  const n = extrasPool().filter((x) => x.kind === kind).length;
  log(`Gekauft: ${d.name}${d.wage ? ` (${d.wage} Gold Sold am Tag)` : ''}${n > 1 ? `, jetzt ${n} im Heer` : ''}. ${kind === 'kaplan' ? 'Er liest vor jeder Schlacht die Messe für das ganze Heer.' : where ? `Er hat seinen Platz bekommen: ${where}.` : 'Kein Banner hat einen freien Platz: Einsetzen unter Gefolge, Reiter „Banner & Truppen“.'}`, 'good');
  return true;
}
function autoPlace(e) {
  const list = (G.s.banners || []).filter((b) => !b.probe);
  list.sort((a, b) => (hasKind(a, e.kind) ? 1 : 0) - (hasKind(b, e.kind) ? 1 : 0) || (a.lead === 'held' ? -1 : 0) - (b.lead === 'held' ? -1 : 0));
  for (const b of list) {
    const sl = slotsOf(b), i = sl.findIndex((u) => !u || !extraById(u));
    if (i < 0) continue;
    sl[i] = e.uid;
    return bannerName(b);
  }
  return null;
}
// Reliquie erwerben: Mancher Schrein ist gefälscht; beim frommen Herrn seltener. Hohes Ansehen bei der Kirche: geschenkt.
export function buyRelic(s, gift = false) {
  const r = relicOffer(s);
  if (!r) return false;
  if (!gift && G.s.gold < r.price) { log('Nicht genug Gold.', 'bad'); return false; }
  if (gift && !r.gift) return false;
  if (!gift) G.s.gold -= r.price;
  const church = (G.s.rep && G.s.rep.kirche) || 0;
  const fake = !gift && Math.random() < (church >= 20 ? 0.1 : 0.25);
  const e = { uid: newUid(), kind: 'reliquie', relic: r.kind, name: r.name, power: r.power, fake, known: false };
  extrasPool().push(e);
  (G.s.relicBought || (G.s.relicBought = {}))[s.id] = yearIdx();
  log(gift ? `Der Abt von ${s.name} legt dir einen Schrein in die Hände: ${r.name}. „Möge er dich schützen.“` : `Du erwirbst in ${s.name} eine Reliquie: ${r.name}. Ob sie echt ist, weiß nur Gott.`, 'gold');
  return true;
}

// ---------------------------------------------------------------- In der Schlacht (banner.js)
// Mut zu Beginn: Zubehör, Feldkaplan, Vorzeichen und Unglückstage
export function extrasMorale(sb, own) {
  let m = 0;
  for (const e of bannerExtras(sb)) {
    if (e.kind === 'reliquie') m += e.fake ? (e.known ? 0 : 2) : e.power;
    else if (e.kind === 'prachtbanner') m += 6;
    else if (e.kind === 'hornblaeser') m += 3;
  }
  if (own && G.s.kaplan && extraById(G.s.kaplan)) m += 4;
  if (own) m += omenMorale() - Math.min(15, (G.s.troopHunger || 0) * 6);
  return m;
}
// Mut, der den Feinden fehlt: Prachtbanner und Reliquien deines Heeres
export function enemyDread() {
  let n = 0;
  for (const b of G.s.banners || []) for (const e of bannerExtras(b)) if (e.kind === 'prachtbanner' || (e.kind === 'reliquie' && !e.fake)) n++;
  return Math.min(8, n * 2);
}
export function woundBonus(bid) { const b = (G.s.banners || []).find((x) => x.id === bid); return b && hasKind(b, 'wundarzt') ? 0.2 : 0; }
export function woundDaysCut(bid) { const b = (G.s.banners || []).find((x) => x.id === bid); return b && hasKind(b, 'wundarzt') ? 2 : 0; }
export function flagLossMul(sb) { return sb && hasKind(sb, 'hornblaeser') ? 0.5 : 1; }
// Einmal in der Schlacht: Die Reliquie wird hochgehalten, und die Wankenden fassen wieder Mut
export function canRally(sb) { return !!sb && bannerExtras(sb).some((e) => e.kind === 'reliquie' && !(e.fake && e.known)); }
// Nach der Schlacht: Aufgeriebene Banner verlieren ihr Zubehör; Fälschungen fliegen auf; Beute beim Heerführer
export function afterBattle(results, win, beatCommander) {
  for (const { sb, gone, fled } of results) {
    if (!sb) continue;
    for (const e of bannerExtras(sb)) {
      const lost = gone ? Math.random() < 0.7 : fled && win === 1 ? Math.random() < 0.35 : false;
      if (lost) {
        dismissExtra(e.uid);
        if (e.kind === 'reliquie') {
          changeRep('kirche', -8);
          G.s.renown = Math.max(0, (G.s.renown || 0) - 5); log('Ruhm −5', 'bad');
          log(`Ein Unglück: Die Reliquie (${e.name}) ist in Feindeshand! Die Kirche wird dir das vorhalten, und im Land spricht man von einem bösen Zeichen.`, 'bad');
        } else log(`${extraName(e)} ist mit dem Banner verloren.`, 'bad');
        continue;
      }
      if (e.kind === 'reliquie' && e.fake && !e.known && Math.random() < 0.5) {
        e.known = true;
        log(`Die Männer murren: Kein Segen lag auf dem Schrein. Die Reliquie (${e.name}) war gefälscht.`, 'bad');
      }
    }
  }
  if (win === 0 && beatCommander && Math.random() < 0.25) {
    const tot = RELICS.reduce((a, r) => a + r.w, 0);
    let x = Math.random() * tot, r = RELICS[0];
    for (const q of RELICS) { x -= q.w; if (x <= 0) { r = q; break; } }
    extrasPool().push({ uid: newUid(), kind: 'reliquie', relic: r.kind, name: r.name, power: r.power, fake: false, known: true });
    log(`Im Tross des geschlagenen Heerführers findet ihr einen Schrein: ${r.name}. Er gehört jetzt dir.`, 'gold');
  }
}

// ---------------------------------------------------------------- Aberglaube
const OMENS = [
  { kind: 'komet', name: 'Ein Komet mit feurigem Schweif steht am Himmel', mor: -6, days: 5 },
  { kind: 'finsternis', name: 'Die Sonne verfinstert sich mitten am Tag', mor: -8, days: 3 },
  { kind: 'blutregen', name: 'Roter Regen fällt, die Leute sprechen von Blut', mor: -5, days: 4 },
  { kind: 'storch', name: 'Störche kehren früh zurück, ein gutes Zeichen', mor: 4, days: 4 },
  { kind: 'regenbogen', name: 'Ein doppelter Regenbogen steht über dem Land', mor: 5, days: 3 },
];
// Unglückstage (die „ägyptischen Tage“ der Kalender): je Jahr drei
const UNLUCKY = [3, 11, 19];
export function isUnluckyDay(day = G.s.day) { return UNLUCKY.includes((day - 1) % 24 + 1); }
// Wochentag (Tag 1 ist ein Montag); Gottesfriede von Donnerstag bis Sonntag
export const WEEKDAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export function weekday(day = G.s.day) { return (day - 1) % 7; }
export function isTruceDay(day = G.s.day) { return weekday(day) >= 3; }
export function omenMorale() {
  let m = 0;
  const o = G.s.omen;
  if (o && o.until >= G.s.day) m += o.mor < 0 && G.s.kaplan && extraById(G.s.kaplan) ? Math.round(o.mor / 2) : o.mor;
  if (isUnluckyDay()) m -= 5;
  return m;
}
// Im Mehrspieler würfelt der Gastgeber die Vorzeichen (G.s.omen gehört zur gemeinsamen Welt, mp.js); die Gäste melden sie
export function dailyOmens() {
  const guest = !!(G.mp && G.mp.role === 'guest');
  if (!guest && G.s.omen && G.s.omen.until < G.s.day) G.s.omen = null;
  if (!guest && !G.s.omen && Math.random() < 0.05) {
    const o = pick(OMENS);
    G.s.omen = { kind: o.kind, name: o.name, mor: o.mor, until: G.s.day + o.days, from: G.s.day };
  }
  const o = G.s.omen && G.s.omen.until >= G.s.day ? G.s.omen : null;
  if (o && G.s.omenSeen !== `${o.kind}${o.from}`) {
    G.s.omenSeen = `${o.kind}${o.from}`;
    const kap = G.s.kaplan && extraById(G.s.kaplan);
    log(`${o.name}. ${o.mor < 0 ? (kap ? 'Dein Feldkaplan predigt, es sei ein Zeichen gegen deine Feinde; die Männer fassen halb so viel Furcht.' : 'Deine Männer fürchten ein Unglück: Bis das vergessen ist, kämpfen sie mit weniger Mut.') : 'Deine Männer nehmen es als gutes Zeichen.'}`, o.mor < 0 ? 'bad' : 'good');
  }
  if (isUnluckyDay() && (G.s.troops || []).length) log('Heute ist ein Unglückstag, sagen die Kalender. Wer heute kämpft, kämpft mit weniger Mut.', 'info');
}
// Gottesfriede: Wer von Donnerstag bis Sonntag eine Fehde anfängt, verliert Ansehen bei der Kirche (Räuber ausgenommen)
export function truceBreach(outlaw) {
  if (!isTruceDay() || outlaw || G.s.truceDay === G.s.day) return;
  G.s.truceDay = G.s.day;
  changeRep('kirche', -3);
  log(`Heute ist ${WEEKDAYS[weekday()]}: Du brichst den Gottesfrieden. Ansehen bei der Kirche −3.`, 'bad');
}

// ---------------------------------------------------------------- Verpflegung
// Wer im Feld ist, isst: je acht Mann eine Ration am Tag (Brot, Salzhering, Stockfisch oder Fleisch aus der Ladung)
export const MEN_PER_RATION = 8;
export function rationsNeeded(n) { return Math.ceil(n / MEN_PER_RATION); }
export function rationsInCargo() { return FOOD_GOODS.reduce((a, g) => a + (G.s.cargo[g] || 0), 0); }
export function takeRations(n, store = null) {
  let need = n;
  for (const src of store ? [store, G.s.cargo] : [G.s.cargo]) {
    for (const g of FOOD_GOODS) {
      const k = Math.min(need, src[g] || 0);
      if (k > 0) { src[g] -= k; need -= k; if (src === G.s.cargo && src[g] <= 0) delete src[g]; }
      if (!need) return n;
    }
  }
  return n - need;
}

// Jeden Tag (castle.js): Garnison und wer daheim steht, isst aus dem Burglager (fehlt es, wird zugekauft); wer im Feld
// steht, aus der Ladung. Ist sie leer, kaufen die Leute am nächsten Markt; gibt es keinen oder kein Geld, hungern sie,
// kämpfen mit weniger Mut, und vom zweiten Tag an laufen welche davon. Belagert: Das Belagerungsbuch rechnet die Burg.
const MARKET_TYPES = ['stadt', 'markt', 'dorf', 'abtei', 'hafen'];
export function supplyState() {
  const home = castleSite(), garr = new Set((G.s.banners || []).filter((b) => b.garnison || b.quartier).map((b) => b.id));
  let atHome = 0, field = 0;
  for (const u of G.s.troops || []) {
    if (u.probe || (u.dead && !u.wounded)) continue;
    if (garr.has(u.banner) || (home && Math.hypot(u.x - home.x, u.y - home.y) < 40)) atHome++; else field++;
  }
  return { atHome, field, need: rationsNeeded(field), needHome: rationsNeeded(atHome), cargo: rationsInCargo() };
}
function nearMarket() {
  const p = G.s.player;
  return (G.world.sites || []).find((s) => MARKET_TYPES.includes(s.type) && !s.sacked && Math.hypot(s.x - p.x, s.y - p.y) < 40) || null;
}
export function dailySupply() {
  const st = supplyState();
  if (!st.atHome && !st.field) { G.s.troopHunger = 0; return; }
  let short = 0;
  if (st.atHome && !homeBesieged()) {
    let need = st.needHome;
    const store = G.s.castle.storage;
    for (const g of FOOD_GOODS) { const k = Math.min(need, store[g] || 0); store[g] = (store[g] || 0) - k; need -= k; }
    if (need > 0) { const cost = need * FOOD_PRICE; if (G.s.gold >= cost) G.s.gold -= cost; else short += need; }
  }
  if (st.field) {
    let need = st.need - takeRations(st.need);
    if (need > 0) {
      const m = nearMarket(), cost = need * (FOOD_PRICE + 1);
      if (m && G.s.gold >= cost) { G.s.gold -= cost; log(`Die Ladung reicht nicht: Deine Truppen kaufen in ${m.name} ${need === 1 ? '1 Ration' : `${need} Rationen`} für ${cost} Gold.`, 'info'); need = 0; }
    }
    if (need > 0) short += need;
    else if (st.cargo >= st.need && st.cargo - st.need < st.need * 2) {
      const left = Math.floor((st.cargo - st.need) / Math.max(1, st.need));
      log(left ? `Die Rationen in der Ladung reichen nur noch ${left === 1 ? 'einen Tag' : `${left} Tage`}. Kauf Brot, Fleisch oder Fisch nach.` : 'Die letzten Rationen aus der Ladung sind gegessen. Kauf Brot, Fleisch oder Fisch nach, sonst hungern deine Truppen morgen.', 'info');
    }
  }
  if (!short) { G.s.troopHunger = 0; return; }
  G.s.troopHunger = (G.s.troopHunger || 0) + 1;
  if (G.s.troopHunger < 2) { log(`Deine Truppen hungern: ${short === 1 ? 'Es fehlt 1 Ration' : `Es fehlen ${short} Rationen`} (Brot, Fleisch oder Fisch in der Ladung). Hungrige kämpfen mit weniger Mut, und bald laufen die ersten davon.`, 'bad'); return; }
  const L = (G.s.troops || []).filter((u) => !u.probe && !u.dead);
  const n = Math.max(1, Math.ceil(L.length / 8));
  for (let k = 0; k < n && L.length; k++) troopGone(L.splice(Math.floor(Math.random() * L.length), 1)[0]);
  log(`Hunger im Heer: ${n} Mann laufen davon, um nicht zu verhungern.`, 'bad');
  rebuildUnits();
}
// Die Reliquie in der Burgkapelle zieht Pilger an: Opfergeld, und dann und wann Ruhm
export function chapelPilgrims() {
  const e = G.s.chapelRelic && extraById(G.s.chapelRelic);
  if (!e || !bLevel('kapelle')) return 0;
  return e.fake && e.known ? 0 : Math.round(e.power * (1 + bLevel('kapelle')) / 3);
}
export function dailyRelics() {
  dailyOmens();
  const e = G.s.chapelRelic && extraById(G.s.chapelRelic);
  if (e && bLevel('kapelle') && !(e.fake && e.known) && G.s.day % 4 === 0) addRenown(1);
}

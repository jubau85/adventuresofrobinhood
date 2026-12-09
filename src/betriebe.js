// Betriebe in Städten (0.8.49): In einer Stadt oder auf einem Markt setzt du einen Meister ein und gibst Werkstatt und
// Geld (wie ein Verleger). Er macht, was die Werkstätten des Ortes machen (wirtschaft.js RECIPES): Brot aus Getreide,
// Leder aus Häuten, Tuch aus Wolle und Färberwaid … Die Rohstoffe kauft er auf dem Markt, oder du lieferst sie an: aus
// deiner Ladung oder aus dem Burglager, also von deinem eigenen Land (die Fuhrleute brauchen dafür einige Tage). Die
// fertige Ware verkauft er auf dem Markt, solange sie dort noch etwas gilt; den Rest holst du ab und bringst ihn dorthin,
// wo er teurer ist. Jeden Sonntag schickt dir jeder Meister seine Rechnung (Chronik).
import { G, log } from './state.js';
import { GOODS, T } from './data.js';
import { RECIPES, siteEco, ecoTarget } from './wirtschaft.js';
import { buyPrice, sellPrice, cargoFree, addCargo, siteById } from './economy.js';
import { castleSite } from './castle.js';
import { shireOfSite, shireOwner } from './shires.js';
import { tileAt, inObstacle } from './world.js';

export const BETRIEB_MAX = 6, BETRIEB_ORT_MAX = 2;
export const BETR_STUFE = ['', 'Werkstatt', 'Werkstatt mit Gesellen', 'Großer Betrieb'];
export const BETR_LAEUFE = [0, 2, 4, 7];       // Arbeitsgänge am Tag
export const BETR_LOHN = [0, 2, 5, 9];         // Meister und Gesellen, Gold am Tag
const BETR_LAGER = [0, 60, 120, 240];          // was das Lager des Betriebs fasst (Rohstoffe und Ware)
const BETR_BONUS = [0, 1, 1.25, 1.5];          // mehr Hände, Arbeitsteilung: mehr Ware aus denselben Rohstoffen

function betrListe() { return G.s.betriebe || (G.s.betriebe = []); }
export function betriebeAlle() { return betrListe(); }
export function betriebeAt(site) { return betrListe().filter((b) => b.site === site.id); }
// Neue Betriebe nur in deinen eigenen Grafschaften: Dort bist du Herr, gibst das Marktrecht und schützt den Meister.
// Was du vorher anderswo eingerichtet hast, läuft weiter.
export function betriebEigenLand(site) { const sh = site && shireOfSite(site); return !!sh && shireOwner(sh) === 'spieler'; }
export function betriebOrt(site) { return !!site && (site.type === 'stadt' || site.type === 'markt') && !!(G.s.towns && G.s.towns[site.id]); }
// Was hier betrieben werden kann: die Werkstätten des Ortes
export function betriebArten(site) { return betriebOrt(site) ? siteEco(site).works.filter((id) => RECIPES[id] && GOODS[id]) : []; }
function betrWareWert(art) { return GOODS[art].base * RECIPES[art].out; }
export function betriebPreis(art) { return Math.round(200 + betrWareWert(art) * 12); }
export function betriebLohn() { return betrListe().reduce((a, b) => a + BETR_LOHN[b.stufe], 0); }
// Was ein Arbeitsgang hier gerade einbringt: Ware zum Marktpreis weniger Rohstoffe zum Marktpreis
export function betriebGewinn(site, art, stufe = 1) {
  const r = RECIPES[art];
  const roh = Object.entries(r.in).reduce((a, [g, q]) => a + buyPrice(site, g) * q, 0);
  return Math.round(sellPrice(site, art) * r.out * BETR_BONUS[stufe] - roh);
}
function betrPlatz(b) { return BETR_LAGER[b.stufe] - Object.values(b.lager).reduce((a, n) => a + n, 0); }
export function betriebNah(site) {
  const p = G.s && G.s.player;
  return !!site && !!p && Math.hypot(p.x - site.x, p.y - site.y) < (site.cityR || 6) + 14;
}
// Das Haus des Betriebs: ein festes Wohnhaus des Ortes, möglichst nah am Markt (gemerkt als Nummer des Hauses in der
// Welt). render.js hängt dort ein Zunftschild in deiner Farbe mit dem Bild der Ware auf.
// Seit 0.8.59 (W8) wird das Haus zum Werkhaus seines Handwerks (tools/haus_baukasten.py werk_<art>): ein Haus der Gegend
// mit offenem Vordach am Giebel, darunter Backofen, Braukessel, Lohgruben, Färbebottiche, Webstuhl, Hobelbank,
// Brennofen oder Salztrog; Schmiedewaren kommen aus der Schmiede, Kleider, Schuhe, Sättel, Schmuck, Kerzen und Bücher aus
// einem Laden der Gegend. Das Vordach braucht Platz neben dem Haus: gewählt wird ein Haus, an dessen Giebel kein anderes
// Haus, keine Mauer und kein Wasser liegt (h.werkFlip: Vordach zur Seite +y, das Bild gespiegelt).
export const BETRIEB_BAU = {
  brot: 'backhaus', bier: 'brauhaus', met: 'brauhaus', leder: 'gerberei', pergament: 'gerberei', tuch: 'faerberei',
  leinen: 'bleiche', hering: 'salzerei', glas: 'toepferei', toepferware: 'toepferei',
  stahl: 'schmiede', werkzeug: 'schmiede', naegel: 'schmiede', waffen: 'schmiede',
  balken: 'zimmerei', truhen: 'zimmerei', faesser: 'zimmerei', holzgeschirr: 'zimmerei', raeder: 'zimmerei',
  kleider: 'laden', schuhe: 'laden', saettel: 'laden', schmuck: 'laden', kerzen: 'laden', buecher: 'laden',
};
// Wie viele Prüfpunkte neben dem Giebel belegt sind (Haus, Mauer, Wasser); flip: an der Seite +y statt +x
// Marktstände, Brunnen und Kleinzeug des Ortes sind keine Hindernisse, verdecken aber ein Vordach dahinter
const WERK_KRAM = new Set(['stall', 'well', 'prop', 'fence', 'deko', 'fire']);
let werkKramCache = { W: null, m: new Map() };
function werkKram(W, site) {
  if (werkKramCache.W !== W) werkKramCache = { W, m: new Map() };
  let l = werkKramCache.m.get(site);
  if (!l) { l = W.buildings.filter((o) => o.site === site && WERK_KRAM.has(o.kind)); werkKramCache.m.set(site, l); }
  return l;
}
function werkPlatzBelegt(W, h, flip) {
  let n = 0;
  const kram = werkKram(W, h.site);
  for (const t of [0.25, 0.5, 0.8]) for (const u of [-0.38, 0, 0.38]) {
    const x = flip ? h.x + u * h.wx : h.x + h.wx / 2 + t, y = flip ? h.y + h.wy / 2 + t : h.y + u * h.wy;
    const o = inObstacle(W, x, y);
    if (tileAt(W, x, y) === T.WATER || (o && o.b !== h)) { n++; continue; }
    for (const k of kram) if (Math.abs(k.x - x) < (k.wx || 0.4) / 2 + 0.2 && Math.abs(k.y - y) < (k.wy || 0.4) / 2 + 0.2) { n++; break; }
  }
  return n;
}
function werkSeite(W, h) {
  const natur = (h.wy || 1) / (h.wx || 1) >= 1.2, a = werkPlatzBelegt(W, h, natur), b = werkPlatzBelegt(W, h, !natur);
  return b < a ? { flip: !natur, belegt: b } : { flip: natur, belegt: a };
}
function werkSetzen(b, h) {
  const W = G.world;
  if (h.werkVon !== b.id || h.werk !== BETRIEB_BAU[b.art]) {
    h.werk = BETRIEB_BAU[b.art] || 'laden'; h.werkVon = b.id; h.werkFlip = werkSeite(W, h).flip;
  }
  return h;
}
const betrOhneHaus = new Set();
export function betriebHaus(b) {
  const W = G.world;
  if (!W || betrOhneHaus.has(b.id)) return null;
  const alt = b.haus != null ? W.buildings[b.haus] : null;
  // b.hv: Haus nach der Wahl mit Platz für das Werk-Vordach (ältere Spielstände wählen einmal neu)
  if (alt && alt.site === b.site && alt.kind === 'house' && b.hv === 3) return werkSetzen(b, alt);
  if (alt && alt.werkVon === b.id) { alt.werk = null; alt.werkVon = null; }
  const s = siteById(b.site);
  const belegt = new Set(betrListe().filter((o) => o !== b && o.site === b.site && o.haus != null).map((o) => o.haus));
  let best = null, bd = Infinity;
  if (s) for (const h of W.buildings) {
    if (h.site !== b.site || h.kind !== 'house' || h.tavern || h.smithy || h.kloster || h.speicher || h.bootshaus || belegt.has(h.idx) || h.cons < 1) continue;
    const d = Math.hypot(h.x - s.x, h.y - s.y);
    if (d >= bd) continue;
    // Häuser mit freiem Platz am Giebel zuerst, dann das nächste am Markt
    const sc = d + werkSeite(W, h).belegt * 40;
    if (sc < bd) { bd = sc; best = h; }
  }
  if (!best) { betrOhneHaus.add(b.id); return null; }
  b.haus = best.idx; b.hv = 3;
  return werkSetzen(b, best);
}
// Gibt der Spieler den Betrieb auf, wird das Werkhaus wieder ein Wohnhaus
function werkLoesen(b) {
  const W = G.world, h = W && b.haus != null ? W.buildings[b.haus] : null;
  if (h && h.werkVon === b.id) { h.werk = null; h.werkVon = null; h.werkFlip = undefined; }
}
// Die Schilder: Wandpunkt an der rechten Vorderseite des Hauses, Höhe etwas unter der Traufe
export function betriebSchilder() {
  if (!G.s || !G.world || !G.s.betriebe || !G.s.betriebe.length) return [];
  const out = [];
  for (const b of G.s.betriebe) {
    const h = betriebHaus(b);
    if (!h) continue;
    out.push({ x: h.x + (h.wx || 1) / 2, y: h.y + (h.wy || 1) * 0.12, z: Math.max(11, (h.h || 20) * 0.62), art: b.art, ware: b.art, stufe: b.stufe,
      label: `Dein Betrieb: ${RECIPES[b.art].name} · ${BETR_STUFE[b.stufe]}` });
  }
  return out;
}
function betrName(b) { const s = siteById(b.site); return `${RECIPES[b.art].name} in ${s ? s.name : b.site}`; }

// ---------------------------------------------------------------- Gründen, ausbauen, aufgeben
export function kaufeBetrieb(site, art) {
  if (!betriebArten(site).includes(art) || !betriebNah(site)) return false;
  if (!betriebEigenLand(site)) { log(`Einen Betrieb richtest du nur in deinen eigenen Grafschaften ein. ${site.name} gehört nicht zu deinem Land.`, 'bad'); return false; }
  if (betrListe().length >= BETRIEB_MAX) { log(`Mehr als ${BETRIEB_MAX} Betriebe kannst du nicht im Blick behalten.`, 'bad'); return false; }
  if (betriebeAt(site).length >= BETRIEB_ORT_MAX) { log(`Mehr als ${BETRIEB_ORT_MAX} Betriebe in einem Ort lassen die Zünfte nicht zu.`, 'bad'); return false; }
  if (betriebeAt(site).some((b) => b.art === art)) { log('Diesen Betrieb hast du hier schon.', 'bad'); return false; }
  const p = betriebPreis(art);
  if (G.s.gold < p) { log('Nicht genug Gold.', 'bad'); return false; }
  G.s.gold -= p;
  G.s.betrSeq = (G.s.betrSeq || 0) + 1;
  betrListe().push({ id: G.s.betrSeq, site: site.id, art, stufe: 1, lager: {}, einkauf: true, verkauf: true, wert: p, seit: G.s.day, woche: { kauf: 0, verkauf: 0, stueck: 0, lohn: 0 } });
  betriebHaus(betrListe()[betrListe().length - 1]);
  log(`Du setzt in ${site.name} einen ${RECIPES[art].name} ein und stellst Werkstatt und Geld (${p} Gold). Er kauft die Rohstoffe auf dem Markt und verkauft, was er macht; am Tag will er ${BETR_LOHN[1]} Gold Lohn.`, 'good');
  return true;
}
export function betriebAusbau(id) {
  const b = betrListe().find((x) => x.id === id), site = b && siteById(b.site);
  if (!b || b.stufe >= 3 || !betriebNah(site)) return false;
  const p = betriebPreis(b.art) * b.stufe;
  if (G.s.gold < p) { log('Nicht genug Gold.', 'bad'); return false; }
  G.s.gold -= p; b.wert += p; b.stufe++;
  log(`${betrName(b)}: jetzt ${BETR_STUFE[b.stufe]} (${BETR_LAEUFE[b.stufe]} Arbeitsgänge am Tag, Lohn ${BETR_LOHN[b.stufe]} Gold).`, 'good');
  return true;
}
// Aufgeben: Werkzeug und Haus bringen gut ein Drittel, was im Lager liegt, geht zum Marktpreis weg
export function betriebAufgeben(id) {
  const L = betrListe(), i = L.findIndex((x) => x.id === id), b = L[i], site = b && siteById(b.site);
  if (!b || !betriebNah(site)) return false;
  let erl = Math.round(b.wert * 0.35);
  for (const [g, n] of Object.entries(b.lager)) erl += betrMarktAb(site, g, n, 0).erl;
  werkLoesen(b);
  L.splice(i, 1);
  G.s.gold += erl;
  log(`${betrName(b)} aufgegeben: ${erl} Gold für Haus, Werkzeug und Lager.`);
  return true;
}
export function betriebSchalter(id, was) {
  const b = betrListe().find((x) => x.id === id);
  if (!b || (was !== 'einkauf' && was !== 'verkauf')) return false;
  b[was] = !b[was];
  return true;
}

// ---------------------------------------------------------------- Rohstoffe und Ware bewegen
// Aus der Ladung anliefern (du stehst in der Stadt)
export function betriebAnliefern(id) {
  const b = betrListe().find((x) => x.id === id), site = b && siteById(b.site);
  if (!b || !betriebNah(site)) return 0;
  let n = 0;
  for (const g of Object.keys(RECIPES[b.art].in)) {
    const k = Math.min(G.s.cargo[g] || 0, betrPlatz(b));
    if (k <= 0) continue;
    G.s.cargo[g] -= k; if (!G.s.cargo[g]) delete G.s.cargo[g];
    b.lager[g] = (b.lager[g] || 0) + k; n += k;
  }
  if (n) { b.stockt = false; log(`${betrName(b)}: ${n} Rohstoffe aus deiner Ladung angeliefert.`); }
  else log('Du hast nichts dabei, was dieser Betrieb braucht, oder sein Lager ist voll.', 'bad');
  return n;
}
// Aus dem Burglager schicken lassen: Fuhrleute brauchen je etwa 150 Felder (30 km) einen Tag
export function betrFuhreInfo(b) {
  const h = castleSite(), site = siteById(b.site);
  if (!h || !site) return null;
  const d = Math.hypot(h.x - site.x, h.y - site.y), tage = Math.max(1, Math.ceil(d / 150));
  const st = G.s.castle.storage, platz = betrPlatz(b) - (b.fuhre || []).reduce((a, f) => a + f.n, 0);
  const menge = {};
  let summe = 0;
  for (const [g, q] of Object.entries(RECIPES[b.art].in)) {
    const k = Math.max(0, Math.min(st[g] || 0, q * BETR_LAEUFE[b.stufe] * 7, platz - summe));
    if (k > 0) { menge[g] = k; summe += k; }
  }
  return { tage, menge, summe, lohn: summe ? Math.max(2, Math.ceil(summe / 5) * tage) : 0 };
}
export function betriebFuhre(id) {
  const b = betrListe().find((x) => x.id === id), f = b && betrFuhreInfo(b);
  if (!f || !f.summe) { log('Im Burglager liegt nichts, was dieser Betrieb braucht.', 'bad'); return false; }
  if (G.s.gold < f.lohn) { log('Nicht genug Gold für den Fuhrlohn.', 'bad'); return false; }
  G.s.gold -= f.lohn;
  const st = G.s.castle.storage;
  b.fuhre = b.fuhre || [];
  for (const [g, n] of Object.entries(f.menge)) { st[g] -= n; b.fuhre.push({ g, n, tag: G.s.day + f.tage }); }
  log(`${betrName(b)}: ${Object.entries(f.menge).map(([g, n]) => `${n} ${GOODS[g].name}`).join(', ')} aus dem Burglager unterwegs (${f.tage} ${f.tage > 1 ? 'Tage' : 'Tag'}, Fuhrlohn ${f.lohn} Gold).`);
  return true;
}
// Fertige Ware mitnehmen, um sie anderswo zu verkaufen
export function betriebMitnehmen(id) {
  const b = betrListe().find((x) => x.id === id), site = b && siteById(b.site);
  if (!b || !betriebNah(site)) return 0;
  const k = Math.min(b.lager[b.art] || 0, cargoFree());
  if (k <= 0) { log((b.lager[b.art] || 0) ? 'Kein Platz mehr für Ladung.' : 'Im Lager liegt keine fertige Ware.', 'bad'); return 0; }
  b.lager[b.art] -= k; if (!b.lager[b.art]) delete b.lager[b.art];
  addCargo(b.art, k);
  log(`${betrName(b)}: ${k} ${GOODS[b.art].name} aufgeladen.`);
  return k;
}
// Auf den Markt des Ortes geben, solange der Preis nicht unter die Schwelle fällt (schwelle 0: alles)
function betrMarktAb(site, g, n, schwelle) {
  const town = G.s.towns[site.id];
  let k = 0, erl = 0;
  while (k < n && town) {
    const p = sellPrice(site, g);
    if (p < schwelle) break;
    erl += p; town.stock[g] = (town.stock[g] || 0) + 1; k++;
  }
  if (k && G.onStock) G.onStock(site.id, g, k);
  return { k, erl };
}
export function betriebVerkaufen(id) {
  const b = betrListe().find((x) => x.id === id), site = b && siteById(b.site);
  if (!b || !betriebNah(site) || !(b.lager[b.art] > 0)) return 0;
  const r = betrMarktAb(site, b.art, b.lager[b.art], 0);
  b.lager[b.art] -= r.k; if (!b.lager[b.art]) delete b.lager[b.art];
  G.s.gold += r.erl; b.woche.verkauf += r.erl;
  log(`${betrName(b)}: ${r.k} ${GOODS[b.art].name} auf dem Markt verkauft für ${r.erl} Gold.`, 'gold');
  return r.erl;
}

// ---------------------------------------------------------------- Ein Tag
export function dailyBetriebe() {
  const L = G.s ? G.s.betriebe : null;
  if (!L || !L.length) return;
  for (const b of L) {
    const site = siteById(b.site), town = site && G.s.towns[site.id];
    if (!town) continue;
    const r = RECIPES[b.art], lag = b.lager, w = b.woche;
    // Fuhren aus dem Burglager, die heute ankommen
    if (b.fuhre) {
      for (const f of b.fuhre) if (f.tag <= G.s.day) lag[f.g] = (lag[f.g] || 0) + f.n;
      b.fuhre = b.fuhre.filter((f) => f.tag > G.s.day);
      if (!b.fuhre.length) delete b.fuhre;
    }
    const laeufe = BETR_LAEUFE[b.stufe];
    // Einkauf: was für heute fehlt; ein Rest bleibt für den Markt liegen (wie bei den Werkstätten des Ortes)
    if (b.einkauf) {
      for (const [g, q] of Object.entries(r.in)) {
        const rest = Math.round(ecoTarget(site, g) * 0.35);
        let fehlt = q * laeufe - (lag[g] || 0), k = 0;
        while (fehlt > 0 && (town.stock[g] || 0) > rest && betrPlatz(b) > 0) {
          const p = buyPrice(site, g);
          if (G.s.gold < p) break;
          G.s.gold -= p; w.kauf += p; town.stock[g]--; lag[g] = (lag[g] || 0) + 1; fehlt--; k++;
        }
        if (k && G.onStock) G.onStock(site.id, g, -k);
      }
    }
    // Arbeit
    let gemacht = 0;
    for (let i = 0; i < laeufe; i++) {
      if (!Object.entries(r.in).every(([g, q]) => (lag[g] || 0) >= q)) break;
      if (betrPlatz(b) < r.out) break;
      for (const [g, q] of Object.entries(r.in)) { lag[g] -= q; if (!lag[g]) delete lag[g]; }
      b.rest = (b.rest || 0) + r.out * BETR_BONUS[b.stufe];
      const n = Math.floor(b.rest + 1e-9);
      b.rest -= n; lag[b.art] = (lag[b.art] || 0) + n; gemacht += n;
    }
    w.stueck += gemacht; w.lohn += BETR_LOHN[b.stufe];
    // Verkauf auf dem Markt, solange die Ware dort noch gut sechs Zehntel ihres Werts bringt
    if (b.verkauf && lag[b.art] > 0) {
      const v = betrMarktAb(site, b.art, lag[b.art], Math.ceil(GOODS[b.art].base * 0.6));
      lag[b.art] -= v.k; if (!lag[b.art]) delete lag[b.art];
      G.s.gold += v.erl; w.verkauf += v.erl;
    }
    // Stillstand einmal melden
    const still = !gemacht && laeufe > 0;
    if (still && !b.stockt) {
      const voll = betrPlatz(b) < r.out;
      log(`${betrName(b)} steht still: ${voll ? 'Das Lager ist voll. Hol die Ware ab oder lass verkaufen.' : `Es fehlt an ${Object.keys(r.in).map((g) => GOODS[g].name).join(' und ')}.`}`, 'bad');
    }
    b.stockt = still;
  }
  // Sonntags die Rechnung der Meister
  if (G.s.day % 7 === 0) {
    const zeilen = L.map((b) => {
      const w = b.woche, netto = w.verkauf - w.kauf - w.lohn;
      const z = `${betrName(b)}: ${w.stueck} ${GOODS[b.art].name}, verkauft für ${w.verkauf}, Einkauf ${w.kauf}, Lohn ${w.lohn} (${netto >= 0 ? '+' : ''}${netto} Gold)`;
      b.woche = { kauf: 0, verkauf: 0, stueck: 0, lohn: 0 };
      return z;
    });
    log(`Die Rechnung deiner Betriebe für diese Woche. ${zeilen.join('. ')}.`, 'gold');
  }
}

// Straßen in den eigenen Grafschaften ausbauen (0.8.49)
// Drei Stufen je Grafschaft: ausgebesserte Wege, Kieswege mit Gräben, Steinstraßen mit Brücken. Der Bau kostet Gold und
// Holz und Stein aus dem Burglager und dauert einige Tage. Danach kommen deine Leute auf den Straßen der Grafschaft
// schneller voran, Reisende zahlen Wegegeld, und Wegelagerer finden weniger Gelegenheit (bei den Fahrten deiner Gefährten
// und am Weg). Der Unterhalt geht täglich ab; bleibt er lange aus oder geht die Grafschaft verloren, verfallen die Straßen.
// Kies und Stein sieht man auf der Karte (render.js roadTex über G.wegLook), Schlamm bleibt dann im Herbst aus.
// Im Mehrspieler baut jeder in seinen Grafschaften selbst (G.s.wege); was ein anderer gebaut hat, sieht man nicht.
import { G, log } from './state.js';
import { SHIRES, shireAt, shireState, shireSites } from './shires.js';

export const WEG_STUFE = ['unbefestigte Wege', 'ausgebesserte Wege', 'Kieswege mit Gräben', 'Steinstraßen mit Brücken'];
export const WEG_KOSTEN = [null, { gold: 200, holz: 20, stein: 0 }, { gold: 500, holz: 30, stein: 40 }, { gold: 1200, holz: 40, stein: 120 }];
export const WEG_TAGE = [0, 3, 6, 10];
export const WEG_UNTERHALT = [0, 1, 3, 6];
export const WEG_TEMPO = [1, 1.1, 1.2, 1.35];
// Faktor auf die Gefahr, überfallen zu werden
export const WEG_SCHUTZ = [1, 0.8, 0.6, 0.4];
const WEG_ZOLL = [0, 4, 10, 18];
// Ohne Unterhalt so viele Tage, dann verfällt eine Stufe (in einer verlorenen Grafschaft langsamer, aber sicher)
const WEG_VERFALL = 14, WEG_VERFALL_FREMD = 30;

function wegeAlle() { return G.s.wege || (G.s.wege = {}); }
export function wegEintrag(id) { return wegeAlle()[id] || null; }
export function wegStufe(id) { const e = wegEintrag(id); return e ? e.stufe || 0 : 0; }
const wegEigen = (id) => (shireState()[id] || {}).owner === 'spieler';

// Schneller Blick für jede Bewegung und jedes Wegstück: welche Grafschaft wie weit ausgebaut ist. Alle zwei Sekunden
// (oder bei einem anderen Spielstand) neu, damit ein Besitzwechsel bald greift.
let wegCache = null;
function stufen() {
  const now = G.time || 0;
  if (wegCache && wegCache.s === G.s && wegCache.w === G.s.wege && now - wegCache.t < 2 && now >= wegCache.t) return wegCache;
  const sicht = new Map(), bonus = new Map();
  for (const [id, e] of Object.entries(G.s.wege || {})) {
    if (!(e.stufe > 0)) continue;
    sicht.set(id, e.stufe);
    if (wegEigen(id)) bonus.set(id, e.stufe);
  }
  wegCache = { s: G.s, w: G.s.wege, t: now, sicht, bonus };
  return wegCache;
}
function wegHier(x, y, welche) {
  if (!G.s || !G.world) return 0;
  const m = stufen()[welche];
  if (!m.size) return 0;
  const id = shireAt(x, y);
  return id ? m.get(id) || 0 : 0;
}
// Ausbaustufe an einer Stelle: sichtbar (auch in einer verlorenen Grafschaft, bis sie verfällt) und wirksam (nur eigene)
export function wegSichtAt(x, y) { return wegHier(x, y, 'sicht'); }
export function wegStufeAt(x, y) { return wegHier(x, y, 'bonus'); }
export function wegSchutzAt(x, y) { return WEG_SCHUTZ[wegStufeAt(x, y)]; }
// units.js: Tempo eigener Leute auf Straße und Brücke; render.js: Belag der Straße
G.wegTempo = (x, y) => WEG_TEMPO[wegStufeAt(x, y)];
G.wegLook = (i, j) => wegSichtAt(i + 0.5, j + 0.5);

// Wegegeld: je mehr Städte und Märkte in der Grafschaft, desto mehr Verkehr
function handelsOrte(id) { return shireSites(id).filter((s) => s.type === 'stadt' || s.type === 'markt').length; }
export function wegZoll(id, stufe = wegStufe(id)) {
  if (!stufe) return 0;
  return Math.round(WEG_ZOLL[stufe] * (0.75 + 0.25 * Math.min(4, handelsOrte(id))));
}
// Für die Tagesbilanz (castle.js): Einnahmen und Unterhalt aller eigenen ausgebauten Grafschaften
export function wegeBilanz() {
  let zoll = 0, unterhalt = 0;
  for (const [id, e] of Object.entries(G.s.wege || {})) {
    if (!(e.stufe > 0) || !wegEigen(id)) continue;
    zoll += wegZoll(id, e.stufe);
    unterhalt += WEG_UNTERHALT[e.stufe];
  }
  return { zoll, unterhalt };
}

// Was der nächste Ausbau kostet und ob er geht
export function wegBauInfo(id) {
  const e = wegEintrag(id), stufe = e ? e.stufe || 0 : 0;
  const out = { id, stufe, ziel: stufe + 1, bau: e && e.bau ? e.bau : null, ok: false, why: null };
  if (!SHIRES[id]) { out.why = 'Keine Grafschaft.'; return out; }
  if (!wegEigen(id)) { out.why = 'Nur in deinen eigenen Grafschaften.'; return out; }
  if (out.bau) { out.why = `Es wird gebaut, fertig in ${Math.max(1, out.bau.fertig - G.s.day)} Tag${out.bau.fertig - G.s.day === 1 ? '' : 'en'}.`; return out; }
  if (stufe >= 3) { out.why = 'Besser geht es nicht.'; return out; }
  const k = WEG_KOSTEN[out.ziel], st = G.s.castle.storage;
  out.kosten = k; out.tage = WEG_TAGE[out.ziel];
  const fehlt = [];
  if (G.s.gold < k.gold) fehlt.push(`${k.gold - G.s.gold} Gold`);
  if ((st.holz || 0) < k.holz) fehlt.push(`${k.holz - (st.holz || 0)} Holz`);
  if ((st.stein || 0) < k.stein) fehlt.push(`${k.stein - (st.stein || 0)} Stein`);
  if (fehlt.length) { out.why = `Es fehlen ${fehlt.join(', ')} (Holz und Stein aus dem Burglager).`; return out; }
  out.ok = true;
  return out;
}
export function wegAusbauen(id) {
  const info = wegBauInfo(id);
  if (!info.ok) { log(info.why, 'bad'); return false; }
  const k = info.kosten, st = G.s.castle.storage;
  G.s.gold -= k.gold;
  st.holz = (st.holz || 0) - k.holz;
  if (k.stein) st.stein = (st.stein || 0) - k.stein;
  const W = wegeAlle(), e = W[id] || (W[id] = { stufe: 0 });
  e.bau = { ziel: info.ziel, fertig: G.s.day + info.tage };
  e.offen = 0;
  log(`In ${SHIRES[id].name} beginnen Fronbauern und Steinsetzer mit dem Bau: ${WEG_STUFE[info.ziel]} (${info.tage} Tage, ${k.gold} Gold, ${k.holz} Holz${k.stein ? `, ${k.stein} Stein` : ''}).`, 'gold');
  return true;
}

function neuGezeichnet() { wegCache = null; if (G.onWegeChanged) G.onWegeChanged(); }
// Jeden Tag (castle.js dailyCastle, nachdem der Unterhalt abgerechnet ist): Bauten fertig, Verfall ohne Unterhalt
export function dailyWege(pleite = false) {
  const W = G.s.wege;
  if (!W) return;
  let anders = false;
  for (const [id, e] of Object.entries(W)) {
    const name = SHIRES[id] ? SHIRES[id].name : id;
    if (e.bau && G.s.day >= e.bau.fertig) {
      if (wegEigen(id)) {
        e.stufe = e.bau.ziel;
        log(`Die Straßen in ${name} sind fertig: ${WEG_STUFE[e.stufe]}. Deine Leute kommen dort schneller voran, Reisende zahlen Wegegeld.`, 'good');
      } else log(`Der Straßenbau in ${name} ist liegen geblieben: Die Grafschaft ist nicht mehr in deiner Hand.`, 'bad');
      e.bau = null; anders = true;
    }
    if (!(e.stufe > 0)) continue;
    if (wegEigen(id)) {
      e.fremd = 0;
      e.offen = pleite ? (e.offen || 0) + 1 : 0;
      if (e.offen >= WEG_VERFALL) {
        e.stufe--; e.offen = 0; anders = true;
        log(`Ohne Geld für den Unterhalt verfallen die Straßen in ${name}: nur noch ${WEG_STUFE[e.stufe]}.`, 'bad');
      }
    } else if ((e.fremd = (e.fremd || 0) + 1) >= WEG_VERFALL_FREMD) { e.stufe--; e.fremd = 0; anders = true; }
  }
  for (const [id, e] of Object.entries(W)) if (!(e.stufe > 0) && !e.bau) delete W[id];
  if (anders) neuGezeichnet();
}

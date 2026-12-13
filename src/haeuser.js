// Häuser der Herren (seit 0.8.43, Lehnswesen Stufe D): die Politik der Herren untereinander.
// Seit 0.8.45 entscheiden die Grafen im Rat der Herren (herrsinn.js), wann sie Fehden ansagen, gegen welchen Ort sie
// ziehen, mit wem sie sich verbünden, wessen Schutz sie suchen und wann sie Frieden schließen. Hier bleiben die
// Ausführung (Heerzug, Eroberung, Unterwerfung, Übergabe), Heirat, Erbe, Lossagen und Aufstand.
// - Fehde mit Truppen: Liegen zwei Herren in Fehde (fehden.js), zieht einer mit einem Teil seiner Hausmacht gegen eine
//   Burg, eine Stadt oder ein Dorf des anderen. Verpflegung und Söldner kosten (lehen.js heerzugPlan), unterwegs gehen
//   Leute verloren. Verwandte, Verbündete und Vasallen ziehen mit. Kluge Herren (Schwierigkeit) ziehen nur, wenn sie
//   das Ziel auch nehmen können. Wer siegt, nimmt den Ort samt Burgbezirk; fällt der Sitz, beugt der andere das Knie.
// - Afterlehen: Ein Herr kann einem anderen Herrn untertan sein, durch Unterwerfung, durch Erbe oder weil ein kleiner
//   Herr Schutz bei einem großen Nachbarn sucht. Er zahlt ihm statt dem König Zins und zieht mit ihm. Wer stärker wird
//   oder seinem Lehnsherrn grollt, sagt sich los.
// - Heirat: Häuser verbinden sich durch Ehen (Blau heiratet nach Macht, Gelb nach Neigung). Verschwägerte stehen
//   einander bei und erben voneinander.
// - Tod und Erbe: Herren sterben auch an Alter und Krankheit. Meist folgt ein Kind; sonst fällt das Land an ein
//   verschwägertes Haus oder den Lehnsherrn (ein jüngerer Spross hält den Sitz dann als dessen Vasall), oder es fällt
//   heim an die Krone, die es neu vergibt.
// - Bündnisse: Wer in Fehde liegt, sucht Verbündete gegen seinen Feind (herrsinn.js); hier laufen sie aus.
// - Aufstand: Wer seinem Herrscher oft die Heerfolge verweigert hat, rot oder berechnend ist, erhebt sich, besonders,
//   wenn die Kronkasse leer ist. Der Herrscher ruft den Heerbann gegen ihn (heerfolge.js). Siegt die Krone, zahlt der
//   Rebell Buße und verliert Land; behauptet er sich, huldigt er dem Gegenkönig, und sein Land wechselt die Seite.
// - Du: Stirbt dein Schwiegervater ohne Erben, erbst du sein Land. Dein Herrscher belehnt dich für treue Heerfolge mit
//   einem heimgefallenen Lehen. Wer einen Rebellen gegen deinen Herrscher bezwingt, dem dankt der König.
// Stand (G.s.lehen, gemeinsame Welt): oben { Herr: Lehnsherr }, ehe { 'a|b': { day, ga, gb } },
// bund { 'a|b': { day, bis } }, erbe { Herr: { gen, art, an, orte, partei } }, lage [ { day, t, r, h } ];
// je Herr in lehen.h: zug { gegen, ziel, men, merc, hilfe, days, arrive }, zugTag, aufstand { seit, host, alt, neu, mit, an },
// zinsfrei. Im Mehrspieler rechnet der Gastgeber.
import { G, log } from './state.js';
import { FACTIONS, DAYS_PER_SEASON } from './data.js';
import { rand, pick } from './rng.js';
import { herren, herrById, herrState, herrDisplayName } from './herren.js';
import { herrRel, fehdeZwischen, herrenRelAendern, herrEhreAendern, herrenFehdeAnsagen, herrenFehdeEnde, hoertDavon } from './fehden.js';
import { abgabeWert, lehen, herrKasse, herrWesen, herrPartei, halterPartei, halterOrte, setOrtHalter, ortHalter, difficulty, heerzugPlan, marschVerlust, herrHost, kroneKasse, lehnsherr, herrscherVon, herrOben, ORT_ABGABE, ortAbgabe } from './lehen.js';
import { wesenAnteil } from './wesen.js';
import { herrStufe, herrMenschVasall, herrGefangen, herrPol } from './herrpolitik.js';
import { SHIRES, claimShire, shireName, shireOwner, shireSites } from './shires.js';
import { erbeHolding } from './holdings.js';
import { family } from './familie.js';
import { HOSTS, commanders, reinforceHost, cmdGroup } from './heerfuehrer.js';
import { ALLEGIANCE, allegiance, oathNom, oathDat, warLog, THEATERS, sideStrength, warEnded, theaterSeats, sideOfSeat, war, takeSeat } from './war.js';
import { addRenown, changeRep } from './politics.js';
import { heerbannAufstand } from './heerfolge.js';

export const HS_NAH = 900;                  // Nachbarn: so weit (Felder, etwa 180 km) reichen Heerzüge, Heiraten, Bündnisse
const HS_ZUG_PAUSE = 10;             // Tage zwischen zwei Heerzügen eines Herrn
const HS_LAGE_MAX = 100;
const HS_ERBE_KIND = 0.72;           // so oft folgt ein Kind
const HS_TOD = 1 / 1200;             // natürlicher Tod je Tag
const HS_AUFSTAND = 0.00012;         // Grundwahrscheinlichkeit eines Aufstands je Tag und Herr
// Mauern verdoppeln die Verteidiger; nicht am Sitz steht nur ein Teil der Hausmacht
const HS_WALL = { burg: 2.2, stadt: 1.8, halle: 1.4, abtei: 1.1, markt: 1, dorf: 0.8 };
const HS_GARN = { burg: 0.6, stadt: 0.5, halle: 0.5, abtei: 0.3, markt: 0.3, dorf: 0.25 };

const hsGast = () => !!(G.mp && G.mp.role === 'guest');
// Du als Halter: 'spieler', im Mehrspieler 'p:<Sitz>' (so steht es im gemeinsamen Stand G.s.lehen)
const hsIch = () => (G.mp && G.mp.seat ? `p:${G.mp.seat}` : 'spieler');
export const hsKey = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
export const hsCap = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1) : t);
export const hsName = (id) => { const l = herrById(id); return l ? herrDisplayName(l) : 'ein Herr'; };
export const hsNameGross = (id) => hsCap(hsName(id));
export const hsEr = (id, m, f) => (herrById(id) && herrById(id).female ? f : m);
export const hsWeltlich = (l) => !!l && l.kind === 'graf';            // Sheriffs sind Amtleute des Königs, keine Häuser
const hsDa = (id) => { const l = herrById(id); return !!l && !herrState(l).dead; };
export const hsDist = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : Infinity);
export const hsSumme = (o) => Object.values(o || {}).reduce((a, n) => a + n, 0);
let hsSiteW = null, hsSiteM = null;
export function hsSite(id) {
  if (hsSiteW !== G.world) { hsSiteW = G.world; hsSiteM = new Map(G.world.sites.map((s) => [s.id, s])); }
  return hsSiteM.get(id) || null;
}

export function hsStand() {
  const L = lehen();
  if (!L.oben) L.oben = {};
  if (!L.ehe) L.ehe = {};
  if (!L.bund) L.bund = {};
  if (!L.erbe) L.erbe = {};
  if (!L.lage) L.lage = [];
  return L;
}
// Was im Land geschieht: für die Tafel gemerkt; gemeldet, wenn du davon hörst
// Im Mehrspieler hört jeder Gast davon nach seinem eigenen Ort (mpherren.js); darum stehen die Herren im Eintrag (ids)
// klein (herrsinn.js: rüsten, Mauern, Feste, Stiftungen): steht in der Lage im Land nur bei Herren, die du kennst oder
// die nahe sitzen, nicht im ganzen Reich
export function hsLage(text, ids, kind = 'info', still = false, klein = false) {
  const L = hsStand(), first = ids.map((id) => herrById(id)).find(Boolean), s = first && hsSite(first.seat);
  const h = hoertDavon(...ids);
  const e = { day: G.s.day, t: text, r: s ? s.realm : null, h, ids: ids.filter((id) => typeof id === 'string' && !id.startsWith('p:')).slice(0, 4) };
  if (klein) e.k = 1;
  L.lage.push(e);
  if (L.lage.length > HS_LAGE_MAX) L.lage.splice(0, L.lage.length - HS_LAGE_MAX);
  if (h && !still) log(text, kind);
  if (!still && G.mpHerrKunde) G.mpHerrKunde(text, ids, kind === 'bad' ? 'info' : kind);
}
// Was nur den Menschen angeht, dessen Vasall betroffen ist (key 'p:<Sitz>' oder 'spieler'): Er hört es so, alle anderen
// hören die allgemeine Nachricht (sonst), wenn eine gegeben ist
function hsAnMensch(key, text, ids, kind = 'info', sonst = null) {
  const ich = !G.mp || key === `p:${G.mp.seat}` || key === 'spieler';
  if (ich) { hsLage(text, ids, kind, true); log(text, kind); }
  else if (G.mpKundeAn) G.mpKundeAn(key, text, kind);
  if (sonst) { hsLage(sonst, ids, 'info', true); if (G.mpHerrKunde) G.mpHerrKunde(sonst, ids, 'info', ich ? null : key.slice(2)); if (!ich && hoertDavon(...ids)) log(sonst, 'info'); }
}
// Ist er Vasall eines Menschen (dein oder eines Mitspielers, herrpolitik.js)?
export const hsVasMensch = (id) => herrMenschVasall(id);
// Die Mitspieler, die gerade da sind, mit ihrem Stand gegenüber den Herren (mp.js, herrPolBericht)
const hsMenschen = () => Object.entries((G.s.lehen && G.s.lehen.mensch) || {})
  .filter(([seat, m]) => m && G.mp && seat !== G.mp.seat && (!G.mpSeatDa || G.mpSeatDa(seat)));
const hsIstIch = (key) => !key || key === hsIch() || key === 'spieler';
// Was einem Menschen zufällt (Erbe, Lehen, Dank): dir gleich, einem Mitspieler über den Gastgeber (mpherren.js)
function hsGnadeAn(key, d) { if (hsIstIch(key)) hsGnadeEmpfangen(d); else if (G.mpHerrGnade) G.mpHerrGnade(key.slice(2), d); }
// Die jüngsten Ereignisse für die Tafel: was du gehört hast oder was in deinem Land geschah
export function lageImLand(realm = null, n = 10) {
  return hsStand().lage.filter((e) => (e.ids && e.ids.length ? hoertDavon(...e.ids) : e.h) || (realm && e.r === realm && !e.k)).slice(-n).reverse();
}

// ---------------------------------------------------------------- Bindungen
// Verschwägert: Die Ehe gilt, solange beide Häuser vom selben Herrn geführt werden, mit dem sie geschlossen wurde
function hsEheGilt(e, a, b) {
  const la = herrById(a), lb = herrById(b);
  if (!la || !lb) return false;
  const [x] = a < b ? [a, b] : [b, a];
  const ga = herrState(x === a ? la : lb).gen || 0, gb = herrState(x === a ? lb : la).gen || 0;
  return (e.ga || 0) === ga && (e.gb || 0) === gb;
}
export function herrEhen(id) {
  const E = hsStand().ehe, out = [];
  for (const [k, e] of Object.entries(E)) {
    const [a, b] = k.split('|');
    if (a !== id && b !== id) continue;
    const o = a === id ? b : a;
    if (hsDa(o) && hsEheGilt(e, a, b)) out.push(o);
  }
  return out;
}
export function herrBuende(id) {
  const B = hsStand().bund, out = [];
  for (const [k, b] of Object.entries(B)) {
    const [x, y] = k.split('|');
    if ((x === id || y === id) && b.bis >= G.s.day) { const o = x === id ? y : x; if (hsDa(o)) out.push(o); }
  }
  return out;
}
export function herrUnter(id) { const O = hsStand().oben; return Object.keys(O).filter((x) => O[x] === id && hsDa(x)); }
// Alle, die einem Herrn beistehen: Verwandte, Verbündete, Vasallen, sein Lehnsherr
export function hsFreunde(id) {
  const o = herrOben(herrById(id));
  return [...new Set([...herrEhen(id), ...herrBuende(id), ...herrUnter(id), ...(o ? [o.id] : [])])];
}
// Ein Satz für die Tafel und die Audienz: Lehnsherr, Ehen, Bündnisse, Vasallen, Zug, Aufstand
export function hausText(l) {
  if (!l) return '';
  const id = l.id, t = [], k = herrKasse(l);
  const oben = herrOben(l);
  if (oben) t.push(`${hsEr(id, 'Vasall', 'Vasallin')} von ${hsName(oben.id)}`);
  const u = herrUnter(id);
  if (u.length) t.push(`${u.length} eigene ${u.length === 1 ? 'Vasall' : 'Vasallen'}`);
  const e = herrEhen(id);
  if (e.length) t.push(`verschwägert mit ${e.map(hsName).join(' und ')}`);
  const b = herrBuende(id);
  if (b.length) t.push(`verbündet mit ${b.map(hsName).join(', ')}`);
  if (k.zug) { const z = hsSite(k.zug.ziel); t.push(`zieht gegen ${z ? z.name : hsName(k.zug.gegen)}`); }
  if (k.aufstand) t.push(k.aufstand.an ? `im Aufstand mit ${hsName(k.aufstand.an)}` : 'im Aufstand gegen seinen Herrscher');
  // Was er vorhat (herrsinn.js), und wie weit er seine Mauern hat verstärken lassen
  const pl = G.herrPlanText ? G.herrPlanText(l) : '';
  if (pl) t.push(pl);
  if (k.mauer) t.push(`Mauern ${k.mauer === 1 ? 'verstärkt' : k.mauer === 2 ? 'stark verstärkt' : 'zur Festung ausgebaut'}`);
  return t.join(' · ');
}
export function herrAufstand(l) { const k = l && lehen().h[l.id]; return !!(k && k.aufstand); }
export function herrZug(l) { const k = l && lehen().h[l.id]; return (k && k.zug) || null; }

// ---------------------------------------------------------------- Orte übergeben
// Eine Burg mit Burgbezirk geht mitsamt den Orten ihres Bezirks über, alle anderen Orte einzeln
export function hsUebergabe(s, to) {
  if (!s) return;
  if (SHIRES[s.id] && s.type === 'burg' && to !== 'spieler') claimShire(s.id, halterPartei(to) || s.faction, true, to);
  else setOrtHalter(s, to);
}
// Männer daheim (ohne die, die auf einem Zug sind; die in der Heerfolge zählt lehen.js schon nicht mehr)
export function hsDaheim(l) { const k = herrKasse(l); return Math.max(0, k.men - (k.zug ? k.zug.men : 0)); }

// ---------------------------------------------------------------- Heerzüge in der Fehde
// Wer mitzieht: Vasallen mit 40 %, Verbündete mit 30 %, Verwandte mit 25 % ihrer Leute; gegen einen eigenen Freund niemand
export function hsHelfer(id, gegen, s) {
  const out = {}, feindesFreunde = new Set(hsFreunde(gegen));
  const add = (fid, q) => {
    if (out[fid] || fid === gegen || fid === id || feindesFreunde.has(fid)) return;
    const f = herrById(fid);
    if (!hsWeltlich(f) || herrState(f).dead || herrGefangen(fid) || fehdeZwischen(fid, id)) return;
    const k = herrKasse(f);
    if (k.zug || k.aufstand || (k.dienst && k.dienst.until >= G.s.day)) return;
    if (hsDist(hsSite(f.seat), s) > HS_NAH) return;
    const n = Math.floor(k.men * q);
    if (n >= 2) out[fid] = n;
  };
  for (const u of herrUnter(id)) add(u, 0.4);
  for (const b of herrBuende(id)) add(b, 0.3);
  for (const e of herrEhen(id)) add(e, 0.25);
  return out;
}
// Verteidiger eines Ortes: ein Teil der Hausmacht hinter Mauern, dazu Freunde aus der Nähe und die Bürger
// Am Sitz verstärken die Mauern, die er hat ausbauen lassen (herrsinn.js k.mauer), je Stufe um 15 %
export function hsVerteidigung(lg, t, gegen, zufall = true) {
  const sitz = t.id === lg.seat, garn = hsDaheim(lg) * (sitz ? 1 : HS_GARN[t.type] || 0.3);
  // Am Sitz: Bergfried als letzte Zuflucht (×1.4), verstärkte Mauern (herrsinn.js), dazu Burgmannen und Bürger
  const wall = (HS_WALL[t.type] || 1) * (t.type === 'burg' && (t.castleLevel || 2) >= 3 ? 1.2 : 1) * (sitz ? 1.4 + 0.15 * (herrKasse(lg).mauer || 0) : 1);
  let hilfe = 0;
  for (const fid of hsFreunde(lg.id)) {
    if (fid === gegen) continue;
    const f = herrById(fid);
    if (!f || herrKasse(f).zug || hsDist(hsSite(f.seat), t) > HS_NAH * 0.7) continue;
    hilfe += hsDaheim(f) * 0.2;
  }
  return (garn * wall + hilfe + (sitz ? 4 + 2 * herrStufe(lg) : 3)) * (zufall ? rand(0.85, 1.15) : 1);
}
// Mögliche Ziele eines Zuges gegen ihn: seine Orte in Reichweite, die Mauern haben (herrsinn.js wägt sie ab)
export function hsZiele(l, gegen) { const s = hsSite(l.seat); return s ? halterOrte(gegen).filter((t) => HS_WALL[t.type] && !t.klein && hsDist(t, s) <= HS_NAH) : []; }
export function hsZugTage(l, t) { return Math.max(1, Math.min(8, Math.round(hsDist(hsSite(l.seat), t) / 150))); }
// opt (herrsinn.js): { ziel, anteil } – das abgewogene Ziel und wie viel seines Schatzes er für Söldner ausgibt
export function hsZugPlanen(l, gegen, D, opt = null) {
  const k = herrKasse(l), s = hsSite(l.seat), lg = herrById(gegen);
  if (!s || !lg) return false;
  const ziele = hsZiele(l, gegen);
  if (!ziele.length) return false;
  const eigen = Math.floor(hsDaheim(l) * 0.75);
  const kraft = eigen + hsSumme(hsHelfer(l.id, gegen, s));
  const wahl = ziele.map((t) => ({ t, d: hsVerteidigung(lg, t, l.id, false), wert: (abgabeWert(t) || 2) * (t.id === lg.seat ? 3 : 1) }));
  let t = opt && opt.ziel ? ziele.find((x) => x.id === opt.ziel) || null : null;
  // Kluge Herren wählen das lohnendste Ziel, das sie nehmen können, und warten sonst; die anderen ziehen auf gut Glück
  if (!t && Math.random() < D.smart) {
    const ok = wahl.filter((x) => x.d * 1.15 < kraft).sort((a, b) => b.wert / b.d - a.wert / a.d);
    if (!ok.length) { k.zugTag = G.s.day; return false; }
    t = ok[0].t;
  } else if (!t) t = pick(wahl).t;
  const days = hsZugTage(l, t);
  const plan = heerzugPlan(l, eigen, days, opt && opt.anteil != null ? opt.anteil : null);
  k.zugTag = G.s.day;
  if (plan.men + plan.merc < 5) return false;
  k.gold = Math.max(0, k.gold - plan.cost);
  const hilfe = hsHelfer(l.id, gegen, s);
  for (const [fid, n] of Object.entries(hilfe)) herrKasse(herrById(fid)).men -= n;
  k.zug = { gegen, ziel: t.id, men: plan.men, merc: plan.merc, hilfe, days, arrive: G.s.day + days };
  const hn = hsSumme(hilfe);
  hsLage(`${hsNameGross(l.id)} zieht mit ${plan.men + plan.merc + hn} Mann${hn ? ` (${hn} von Verwandten, Verbündeten und Vasallen)` : ''}${plan.merc ? `, darunter ${plan.merc} Söldner,` : ''} gegen ${t.id === lg.seat ? `${t.name}, den Sitz von ${hsName(gegen)}` : `${t.name}, das ${hsName(gegen)} hält`}.`, [l.id, gegen]);
  return true;
}
// Bilanz einer Fehde (herrsinn.js wägt danach Frieden ab): genommene Orte, abgeschlagene Züge
function hsFehdePunkt(wer, gegen, n) { const f = fehdeZwischen(wer, gegen); if (!f) return; f.gew = f.gew || {}; f.gew[wer] = Math.round(((f.gew[wer] || 0) + n) * 10) / 10; }
function hsZugAnkunft(l, k) {
  const z = k.zug;
  k.zug = null; k.zugTag = G.s.day;
  const heim = (q) => { for (const [fid, n] of Object.entries(z.hilfe || {})) { const f = herrById(fid); if (f) herrKasse(f).men += Math.round(n * q); } };
  const t = hsSite(z.ziel), lg = herrById(z.gegen);
  // Fehde vorbei oder der Ort gehört ihm nicht mehr: umkehren
  if (!t || !lg || herrState(lg).dead || !fehdeZwischen(l.id, z.gegen) || ortHalter(t) !== z.gegen) { heim(1); return; }
  const weg = marschVerlust(z.men, z.days), merc = Math.max(0, z.merc - marschVerlust(z.merc, z.days));
  k.men = Math.max(0, k.men - weg);
  const eigen = Math.max(0, z.men - weg), hn = hsSumme(z.hilfe);
  const A = (eigen + merc + hn) * rand(0.8, 1.2) * (1 + 0.05 * herrStufe(l));
  const kg = herrKasse(lg), sitz = t.id === lg.seat, garn = hsDaheim(lg) * (sitz ? 1 : HS_GARN[t.type] || 0.3);
  const Dv = hsVerteidigung(lg, t, l.id);
  if (A > Dv) {
    const q = rand(0.08, 0.18);
    k.men = Math.max(0, k.men - Math.round(eigen * q)); heim(1 - q);
    kg.men = Math.max(0, kg.men - Math.round(garn * rand(0.3, 0.5)));
    herrEhreAendern(l.id, 2); herrEhreAendern(lg.id, -2);
    hsFehdePunkt(l.id, lg.id, sitz ? 2 : 1);
    if (sitz) hsUnterwerfung(l, lg, t);
    else hsNimmt(l, lg, t);
    return;
  }
  const q = rand(0.25, 0.45);
  k.men = Math.max(0, k.men - Math.round(eigen * q)); heim(1 - q);
  kg.men = Math.max(0, kg.men - Math.round(garn * rand(0.05, 0.15)));
  herrEhreAendern(lg.id, 2); herrEhreAendern(l.id, -1);
  hsFehdePunkt(lg.id, l.id, 0.5);
  if (Math.random() < 0.08) {
    const lg2 = Math.max(0, Math.min(Math.floor(k.gold * 0.6), 80 + herrStufe(l) * 80));
    k.gold -= lg2; kg.gold += lg2;
    herrenRelAendern(l.id, lg.id, -10);
    hsLage(`${hsNameGross(l.id)} ist vor ${t.name} geschlagen worden und in die Gefangenschaft von ${hsName(lg.id)} geraten. ${hsEr(l.id, 'Er', 'Sie')} kauft sich für ${lg2} Gold frei.`, [l.id, lg.id]);
  } else {
    hsLage(`${hsNameGross(l.id)} ist vor ${t.name} gescheitert und zieht mit schweren Verlusten heim.`, [l.id, lg.id]);
  }
}
// Er nimmt einen Ort (mit Burgbezirk); der andere bietet vielleicht Frieden an
function hsNimmt(l, lg, t) {
  const bez = SHIRES[t.id] && t.type === 'burg';
  hsUebergabe(t, l.id);
  hsLage(`${hsNameGross(l.id)} hat ${t.name} genommen${bez ? ` und mit der Burg den Bezirk ${shireName(t.id)}` : ''}. ${t.name} gehörte ${hsName(lg.id)}.`, [l.id, lg.id]);
  const w = herrWesen(lg);
  if (Math.random() < 0.2 + 0.3 * wesenAnteil(w, 'gruen') + 0.15 * wesenAnteil(w, 'blau')) {
    const tx = `${hsNameGross(lg.id)} gibt ${t.name} verloren und schließt Frieden mit ${hsName(l.id)}.`;
    herrenFehdeEnde(l.id, lg.id, tx);
    hsLage(tx, [lg.id, l.id], 'info', true);
  }
}
// Der Sitz ist gefallen: Lösegeld, und er hält sein Land fortan von dem, der ihn bezwang
function hsUnterwerfung(l, lg, t) {
  const O = hsStand().oben, kg = herrKasse(lg), k = herrKasse(l);
  const ransom = Math.max(0, Math.min(Math.floor(kg.gold * 0.5), 100 + herrStufe(lg) * 100));
  kg.gold -= ransom; k.gold += ransom;
  herrenFehdeEnde(l.id, lg.id, null);
  herrenRelAendern(l.id, lg.id, 15);
  // Der Vasall eines Menschen bleibt seiner; er zahlt nur
  const vk = hsVasMensch(lg.id);
  if (vk) {
    hsAnMensch(vk, `${hsNameGross(l.id)} hat ${t.name} gestürmt, den Sitz deines ${hsEr(lg.id, 'Vasallen', 'Vasallin')} ${hsName(lg.id)}, und ${ransom} Gold Lösegeld erpresst.`, [l.id, lg.id], 'bad',
      `${hsNameGross(l.id)} hat ${t.name} gestürmt, den Sitz von ${hsName(lg.id)}, und ${ransom} Gold Lösegeld erpresst.`);
    return;
  }
  // Ein Lehnsherr, den sein Vasall bezwingt, verliert ihn; Ringe in der Lehnskette werden aufgelöst
  if (O[l.id] === lg.id) delete O[l.id];
  O[lg.id] = l.id;
  for (let x = l.id, i = 0; O[x] && i < 12; x = O[x], i++) if (O[x] === lg.id) { delete O[x]; break; }
  hsLage(`${t.name} ist gefallen! ${hsNameGross(lg.id)} zahlt ${hsName(l.id)} ${ransom} Gold Lösegeld und hält ${hsEr(lg.id, 'sein', 'ihr')} Land fortan als ${hsEr(lg.id, 'dessen Vasall', 'dessen Vasallin')}.`, [l.id, lg.id]);
}

// ---------------------------------------------------------------- Tod und Erbe
function hsErbfall(l, o) {
  const E = hsStand().erbe, gen = o.gen || 0;
  if (E[l.id] && E[l.id].gen === gen) return;
  const e = E[l.id] = { gen, day: G.s.day, art: 'kind' };
  // Wer mit ihm im Feld stand, geht heim
  const kz = herrKasse(l);
  if (kz.zug) { for (const [fid, n] of Object.entries(kz.zug.hilfe || {})) { const f = herrById(fid); if (f) herrKasse(f).men += n; } kz.zug = null; }
  // Bündnisse enden mit dem, der sie geschlossen hat
  const B = hsStand().bund;
  for (const key of Object.keys(B)) if (key.split('|').includes(l.id)) delete B[key];
  if (!hsWeltlich(l) || Math.random() < HS_ERBE_KIND) return;
  const orte = halterOrte(l.id), k = herrKasse(l), seat = hsSite(l.seat);
  // 1. Ein Mensch (du oder ein Mitspieler): über seine Ehe oder ein verlobtes Kind
  const me = hsMenschErbe(l.id);
  if (me) { hsHeldErbt(l, o, orte, k, me.ehe, me.key); e.art = 'held'; e.an = me.key; return; }
  // 2. ein verschwägertes Haus, sonst sein Lehnsherr; ein jüngerer Spross hält den Sitz später als dessen Vasall
  const schwager = herrEhen(l.id).map((x) => herrById(x)).filter((x) => hsWeltlich(x)).sort((a, b) => herrStufe(b) - herrStufe(a))[0];
  const erbe = schwager || herrOben(l);
  if (erbe) {
    for (const s of orte) hsUebergabe(s, erbe.id);
    const g = Math.floor(k.gold * 0.8);
    k.gold -= g; herrKasse(erbe).gold += g;
    Object.assign(e, { art: schwager ? 'schwager' : 'oben', an: erbe.id, orte: [l.seat] });
    o.vakant = G.s.day + 45;
    hsLage(`${hsCap(herrDisplayName(l, o))} ist ohne Erben gestorben. ${hsEr(l.id, 'Sein', 'Ihr')} Land fällt an ${schwager ? 'das verschwägerte Haus von' : hsEr(l.id, 'seinen Lehnsherrn', 'ihren Lehnsherrn')} ${hsName(erbe.id)}.`, [l.id, erbe.id]);
    return;
  }
  // 3. Heimfall an die Krone, die das Lehen neu vergibt (vielleicht an dich)
  const partei = herrPartei(l) || (seat && seat.faction), h = herrHost(l), kh = lehnsherr(l);
  for (const s of orte) setOrtHalter(s, partei);
  if (h) { const g = Math.floor(k.gold * 0.7); k.gold -= g; kroneKasse(h).gold += g; }
  Object.assign(e, { art: 'krone', orte: orte.map((s) => s.id), partei });
  o.vakant = G.s.day + 40 + Math.floor(rand(0, 30));
  hsLage(`${hsCap(herrDisplayName(l, o))} ist ohne Erben gestorben. Das Lehen fällt heim an ${kh ? oathNom(kh) : 'die Krone'}, ${kh ? 'der' : 'die'} es neu vergeben wird.`, [l.id]);
  hsBelehnung(l, o, e, kh);
}
// Wer ihn beerbt: ein Mensch, dessen Ehe oder verlobtes Kind sein Haus mit ihm verbindet (du zuerst)
function hsMenschErbe(id) {
  const f = family();
  if (f.spouse && f.spouse.from === id) return { key: hsIch(), ehe: true };
  if (f.children.some((c) => c.at === id && c.state === 'verlobt')) return { key: hsIch(), ehe: false };
  const M = hsMenschen();
  for (const [seat, m] of M) if (m.ehe === id) return { key: `p:${seat}`, ehe: true };
  for (const [seat, m] of M) if (Array.isArray(m.verlobt) && m.verlobt.includes(id)) return { key: `p:${seat}`, ehe: false };
  return null;
}
// Ein Schwiegervater stirbt ohne Sohn: Sein Land fällt dem Menschen zu (key), die Burgen mit Burgbezirk nimmt der selbst
// in Besitz (hsGnadeEmpfangen), die übrigen Orte hält er fortan als Lehen
function hsHeldErbt(l, o, orte, k, ehe, key = hsIch()) {
  const burgen = [];
  for (const s of orte) {
    if (ortHalter(s) !== l.id) continue;
    if (s.type === 'burg' && SHIRES[s.id]) burgen.push(s.id);
    else setOrtHalter(s, key);
  }
  const gold = Math.max(0, Math.floor(k.gold * 0.6));
  k.gold -= gold;
  o.aus = true;
  hsGnadeAn(key, { art: 'erbe', id: l.id, burgen, n: orte.length, gold, ehe: !!ehe, vas: hsVasallenFrei(l), kh: lehnsherr(l) || null });
}
// Heimgefallenes Lehen: Dein Herrscher belehnt dich, wenn du ihm treu gedient hast (der Sitz und die übrigen Orte,
// die noch bei der Krone liegen; eine Burg mit Burgbezirk wird deine Burg)
// Im Mehrspieler kommt jeder Mensch in Frage, der diesem Herrscher geschworen hat; der treueste zuerst.
function hsBelehnung(l, o, e, kh) {
  if (!kh) return false;
  const seat = hsSite(l.seat);
  if (!seat) return false;
  const ich = { key: hsIch(), eid: allegiance(), d: [G.s.lehnsDienste || 0, G.s.lehnsVersaeumt || 0, G.s.lehnsGnade ?? -999] };
  const wer = [ich, ...hsMenschen().map(([st, m]) => ({ key: `p:${st}`, eid: m.eid, d: Array.isArray(m.dienst) ? m.dienst : [0, 0, -999] }))]
    .filter((c) => c.eid === kh && c.d[0] >= 1 && c.d[1] < 2 && G.s.day - c.d[2] >= 150).sort((a, b) => b.d[0] - a.d[0]);
  const c = wer[0];
  if (!c || Math.random() > Math.min(0.6, 0.2 + 0.1 * c.d[0])) return false;
  const orte = (e.orte || []).map((id) => hsSite(id)).filter((s) => s && ortHalter(s) === e.partei);
  if (!orte.length) return false;
  const burgen = [];
  for (const s of orte) {
    if (s.type === 'burg' && SHIRES[s.id]) burgen.push(s.id);
    else setOrtHalter(s, c.key);
  }
  o.aus = true;
  e.art = 'gnade'; e.an = c.key;
  hsGnadeAn(c.key, { art: 'gnade', id: l.id, burgen, n: orte.length, kh, vas: hsVasallenFrei(l) });
  return true;
}
// Die Vasallen eines Herrn, dessen Land einem Menschen zufällt, werden dessen Vasallen (er nimmt sie in hsGnadeEmpfangen)
function hsVasallenFrei(l) {
  const O = hsStand().oben, U = [...herrUnter(l.id)];
  for (const u of U) delete O[u];
  return U;
}
// Was dir zufällt: Erbe über deine Ehe, Belehnung durch deinen Herrscher, sein Dank für einen bezwungenen Rebellen.
// Beim Gast kommt es vom Gastgeber (mpherren.js herrGnade); die Burgen nimmst du selbst in Besitz.
export function hsGnadeEmpfangen(d) {
  if (!G.s || !G.world || !d) return;
  const l = herrById(d.id), o = l ? herrState(l) : null, kh = d.kh && ALLEGIANCE[d.kh] ? d.kh : null;
  let burgen = 0, bez = null;
  for (const sid of d.burgen || []) { const s = hsSite(sid); if (s && erbeHolding(s, null)) { burgen++; bez = s; } }
  for (const u of d.vas || []) if (herrById(u)) herrPol(u).vasall = true;
  if (d.art === 'erbe' && l) {
    const gold = Math.max(0, d.gold | 0), fremd = kh && allegiance() !== kh;
    G.s.gold += gold;
    addRenown(15);
    if (fremd) for (const [fid, v] of Object.entries(ALLEGIANCE[kh].rep || {})) if (v > 0) changeRep(fid, -10);
    log(`Erbe! ${hsCap(herrDisplayName(l, o))} ist ohne Erben gestorben. Über ${d.ehe ? 'deine Ehe' : 'die Verlobung deines Kindes'} fällt dir ${hsEr(l.id, 'sein', 'ihr')} Land zu: ${d.n | 0} Orte${burgen ? `, darunter ${burgen} ${burgen === 1 ? 'Burg' : 'Burgen'} mit Burgbezirk` : ''}, und ${gold} Gold aus dem Schatz. Ruhm +15.${fremd ? ` ${hsCap(oathNom(kh))} sieht das Erbe ungern, denn du hast ${oathNom(kh).startsWith('die ') ? 'ihr' : 'ihm'} keinen Treueid geschworen.` : ''}`, 'gold');
  } else if (d.art === 'gnade' && l && kh) {
    const seat = hsSite(l.seat), n = d.n | 0;
    G.s.lehnsGnade = G.s.day;
    addRenown(10);
    log(`${hsCap(oathNom(kh))} belehnt dich für deine treue Heerfolge mit dem Lehen von ${herrDisplayName(l, o)}, ${hsEr(l.id, 'der', 'die')} ohne Erben starb: ${seat ? seat.name : 'sein Sitz'}${n > 1 ? ` und ${n - 1} weitere ${n === 2 ? 'Ort' : 'Orte'}` : ''}${bez ? `, dazu der Burgbezirk ${shireName(bez.id)}` : ''}. Ihre Abgaben gehen nun an dich. Ruhm +10.`, 'gold');
  } else if (d.art === 'dank' && kh) {
    const dank = Math.max(0, d.gold | 0);
    G.s.gold += dank;
    for (const [f, v] of Object.entries(ALLEGIANCE[kh].rep || {})) if (v > 0) changeRep(f, 8);
    G.s.lehnsDienste = (G.s.lehnsDienste || 0) + 1;
    addRenown(8);
    log(`${hsCap(oathNom(kh))} dankt dir, dass du den Rebellen ${l ? hsName(l.id) : 'den Rebellen'} bezwungen hast${dank ? `, und schickt dir ${dank} Gold` : ''}. Ruhm +8.`, 'gold');
  }
  if (G.onHerrPol) G.onHerrPol();
}
G.hsGnadeEmpfangen = hsGnadeEmpfangen;
// Abgaben der Orte, die du als Lehen hältst, ohne dass ihre Burg mit Burgbezirk dir gehört (castle.js dailyBalance);
// die Orte deiner Burgbezirke zahlen schon über deren Abgaben
G.lehenEinkommen = () => {
  if (!G.s || !G.world) return 0;
  const ich = hsIch(), drin = new Set();
  for (const id of Object.keys(SHIRES)) { const o = shireOwner(id); if (o !== 'spieler' && o !== ich) continue; drin.add(id); for (const s of shireSites(id)) drin.add(s.id); }
  let g = 0;
  for (const s of halterOrte(ich)) if (!drin.has(s.id)) g += ortAbgabe(s);
  return Math.round(g);
};
// Ein Nachfolger tritt an (herren.js): Er bekommt, was ihm zusteht
G.herrNachfolge = (l, o) => {
  if (hsGast() || !G.s || !G.world) return;
  const e = hsStand().erbe[l.id];
  if (!e || e.gen !== (o.gen || 0) - 1) return;
  const seat = hsSite(l.seat), k = herrKasse(l);
  k.trotz = 0; k.aufstand = null; k.zug = null;
  if ((e.art === 'schwager' || e.art === 'oben') && hsDa(e.an)) {
    if (seat && ortHalter(seat) === e.an) hsUebergabe(seat, l.id);
    hsStand().oben[l.id] = e.an;
    hsLage(`Ein jüngerer Spross übernimmt ${seat ? seat.name : 'den Sitz'}: ${herrDisplayName(l, o)} hält ihn als Lehen von ${hsName(e.an)}.`, [l.id, e.an]);
  } else if (e.art === 'krone') {
    let n = 0;
    for (const id of e.orte || []) { const s = hsSite(id); if (s && ortHalter(s) === e.partei) { setOrtHalter(s, l.id); n++; } }
    const kh = lehnsherr(l);
    hsLage(`${kh ? hsCap(oathNom(kh)) : 'Die Krone'} hat ${seat ? seat.name : 'das Lehen'} neu vergeben: ${herrDisplayName(l, o)} empfängt ${n} Orte als Lehen.`, [l.id]);
  }
};

// ---------------------------------------------------------------- Heiraten, Bündnisse, Afterlehen
// Eine Ehe zwischen zwei Häusern (auch als Friedensheirat, herrsinn.js)
export function hsEheSchliessen(a, b) {
  const E = hsStand().ehe, [x, y] = a.id < b.id ? [a, b] : [b, a];
  E[hsKey(a.id, b.id)] = { day: G.s.day, ga: herrState(x).gen || 0, gb: herrState(y).gen || 0 };
  herrenRelAendern(a.id, b.id, 30);
}
function hsHeiraten(D) {
  const L = herren().filter((l) => hsWeltlich(l) && !herrState(l).dead), E = hsStand().ehe;
  if (L.length < 2) return;
  for (let i = 0; i < 3; i++) {
    const a = pick(L), sa = hsSite(a.seat);
    if (!sa || herrEhen(a.id).length >= 2) continue;
    const cand = L.filter((b) => b !== a && !E[hsKey(a.id, b.id)] && !fehdeZwischen(a.id, b.id) && herrRel(a.id, b.id) >= -5
      && herrEhen(b.id).length < 2 && hsDist(sa, hsSite(b.seat)) < HS_NAH * 1.3);
    if (!cand.length) continue;
    // Blau heiratet nach Macht, Gelb und die anderen nach Neigung
    const w = herrWesen(a), klug = Math.random() < D.smart * (0.5 + wesenAnteil(w, 'blau'));
    const wert = (b) => herrStufe(b) * 10 + herrRel(a.id, b.id) / 5 + (herrPartei(a) === herrPartei(b) ? 4 : 0);
    const b = klug ? cand.sort((x, y) => wert(y) - wert(x))[0] : pick(cand);
    const ja = 0.35 + herrRel(a.id, b.id) / 150 + (herrPartei(a) === herrPartei(b) ? 0.15 : -0.1) - Math.max(0, herrStufe(b) - herrStufe(a)) * 0.12;
    if (Math.random() > ja) continue;
    hsEheSchliessen(a, b);
    hsLage(`Hochzeit: Die Häuser von ${hsName(a.id)} und ${hsName(b.id)} verbinden sich durch eine Ehe. Sie stehen einander bei; stirbt ein Haus aus, erbt das andere.`, [a.id, b.id]);
  }
  // Ehen, deren Herren nicht mehr leben, sind nur noch Geschichte
  for (const [k, e] of Object.entries(E)) { const [a, b] = k.split('|'); if (!herrById(a) || !herrById(b) || (!hsEheGilt(e, a, b) && G.s.day - e.day > 60)) delete E[k]; }
}
// Bündnisse enden mit der Zeit, mit Streit oder dem Tod; neue schließt der Rat der Herren (herrsinn.js)
function hsBuendeAufraeumen() {
  const B = hsStand().bund;
  for (const [k, b] of Object.entries(B)) {
    const [x, y] = k.split('|');
    if (!hsDa(x) || !hsDa(y) || b.bis < G.s.day || herrRel(x, y) < 0 || fehdeZwischen(x, y)) delete B[k];
  }
}
// Vasallen, die stärker sind oder grollen, sagen sich los (Schutz suchen die Kleinen im Rat der Herren, herrsinn.js)
// Huldigung beim Erbfall: Stirbt der Vasall oder sein Lehnsherr, muss der Erbe neu huldigen (Mann- und Herrenfall).
// Wer stärker ist, grollt oder von Natur eigenwillig, verweigert sie und hält sein Land fortan frei. Ohne das blieben
// einmal geknüpfte Lehnsbande ewig; im Langzeitlauf band nach 30 Jahren fast jeder zweite Graf einen Nachbarn.
// Stand: L.huld { Vasall: 'Lehnsherr|Generation Vasall|Generation Lehnsherr' } beim letzten Treueid
function hsHuldigung(x, y, lx, ly, kx, ky, r) {
  const H = hsStand().huld || (hsStand().huld = {});
  const g = `${y}|${herrState(lx).gen || 0}|${herrState(ly).gen || 0}`;
  if (H[x] === g) return false;
  const neu = H[x] !== undefined && H[x].split('|')[0] === y;
  H[x] = g;
  if (!neu) return false;      // gerade erst geschworen (oder ein alter Spielstand)
  const w = herrWesen(lx);
  let p = 0.12 + 0.3 * wesenAnteil(w, 'rot') + 0.15 * wesenAnteil(w, 'blau') - 0.08 * wesenAnteil(w, 'gruen');
  if (kx.men > ky.men) p += 0.2;
  if (r < 0) p += 0.15; else if (r > 30) p -= 0.15;
  if (Math.random() > p) return false;
  delete hsStand().oben[x]; delete H[x];
  herrenRelAendern(x, y, -10);
  hsLage(`${hsNameGross(x)} verweigert ${hsName(y)} nach dem Erbfall die Huldigung und hält ${hsEr(x, 'sein', 'ihr')} Land fortan frei.`, [x, y]);
  return true;
}
function hsLossagen() {
  const O = hsStand().oben;
  for (const [x, y] of Object.entries(O)) {
    const lx = herrById(x), ly = herrById(y);
    // Dein Vasall oder ein erloschenes Haus: Die Bindung ist hin; ein toter Lehnsherr wartet auf seinen Erben
    if (!lx || !ly || herrState(ly).aus || herrState(lx).aus || hsVasMensch(x)) { delete O[x]; continue; }
    if (herrState(ly).dead || herrState(lx).dead) continue;
    const kx = herrKasse(lx), ky = herrKasse(ly), r = herrRel(x, y);
    if (hsHuldigung(x, y, lx, ly, kx, ky, r)) continue;
    const trotz = r < -20 || (kx.men > ky.men * 1.3 && wesenAnteil(herrWesen(lx), 'rot') > 0.3);
    if (!trotz || Math.random() > 0.015) continue;
    delete O[x];
    herrenRelAendern(x, y, -20);
    herrEhreAendern(x, -3);
    hsLage(`${hsNameGross(x)} sagt sich von ${hsEr(x, 'seinem', 'ihrem')} Lehnsherrn ${hsName(y)} los und zahlt keinen Zins mehr.`, [x, y]);
    if (Math.random() < 0.5 && !fehdeZwischen(x, y)) herrenFehdeAnsagen(y, x, 'Treubruch eines Vasallen');
  }
}

// ---------------------------------------------------------------- Vertriebene Grafen
// Nimmt ein Parteiheer (heerfuehrer.js) den Sitz eines Grafen, steht er ohne Land da. Früher blieb er es für immer: im
// Langzeitlauf nach 50 Jahren 5 bis 14 Grafen ohne einen Ort. Zwei Wege zurück:
// - Holt das Heer seiner eigenen Partei die Burg zurück, setzt ihn der Herrscher wieder ein (shires.js, G.herrRueckgabe).
// - Hält die Gegenseite sie lange, unterwirft er sich mit der Zeit den neuen Herren und empfängt den Sitz als Lehen
//   zurück. Seitenwechsel waren um 1190 alltäglich; Blau und Gelb finden sich eher damit ab als Rot.
const HS_VERTRIEBEN_TAGE = 48;      // so lange (2 Jahre) wartet er, ob seine Partei die Burg zurückholt
G.herrRueckgabe = (seat, partei) => {
  if (hsGast() || !seat || !FACTIONS[partei]) return null;
  const l = herren().find((x) => hsWeltlich(x) && x.seat === seat.id && !herrState(x).dead && !herrState(x).aus);
  if (!l || hsVasMensch(l.id) || herrPartei(l) !== partei) return null;
  delete herrKasse(l).vertrieben;
  hsLage(`${hsNameGross(l.id)} erhält ${seat.name} zurück: Das Heer ${hsEr(l.id, 'seines', 'ihres')} Herrschers hat die Burg wiedergenommen.`, [l.id], 'info', true);
  return l.id;
};
function hsVertriebene() {
  const day = G.s.day;
  for (const l of herren()) {
    if (!hsWeltlich(l) || herrState(l).dead || herrState(l).aus || hsVasMensch(l.id)) continue;
    const seat = hsSite(l.seat), k = herrKasse(l);
    if (!seat || halterOrte(l.id).length) { if (k.vertrieben !== undefined) delete k.vertrieben; continue; }
    if (k.vertrieben === undefined) { k.vertrieben = day; continue; }
    const h = ortHalter(seat);
    if (!FACTIONS[h] || h === herrPartei(l) || day - k.vertrieben < HS_VERTRIEBEN_TAGE) continue;
    const w = herrWesen(l);
    if (Math.random() > 0.06 * (0.4 + wesenAnteil(w, 'blau') + wesenAnteil(w, 'gelb') + 0.6 * wesenAnteil(w, 'gruen'))) continue;
    const kNeu = herrscherVon(h, seat), wem = kNeu ? oathDat(kNeu) : `den ${FACTIONS[h].short}`;
    k.partei = h;
    let n = 0;
    for (const s of [seat, ...(SHIRES[seat.id] ? shireSites(seat.id) : [])]) if (ortHalter(s) === h) { setOrtHalter(s, l.id); n++; }
    delete k.vertrieben;
    hsLage(`${hsNameGross(l.id)} unterwirft sich ${wem} und empfängt ${seat.name} als Lehen zurück${n > 1 ? ` (${n} Orte)` : ''}.`, [l.id], kNeu && allegiance() === kNeu ? 'good' : 'info');
  }
}

// ---------------------------------------------------------------- Aufstand gegen den Herrscher
function hsKronMacht(h) {
  const K = kroneKasse(h), rec = lehen().aufgebot && lehen().aufgebot[h];
  const men = commanders().filter((c) => c.host === h && c.st !== 'gefangen').reduce((a, c) => a + (c.men || 0), 0);
  const bann = rec && rec.until >= G.s.day && rec.why === 'aufstand' ? rec.men : 0;
  return men * (K.pleite ? 0.25 : 0.45) + bann;
}
export function hsMacht(l) { return hsDaheim(l) + herrUnter(l.id).reduce((a, u) => a + hsDaheim(herrById(u)) * 0.4, 0); }
function hsAufstandPruefen(l, k, D) {
  if (k.aufstand || herrOben(l) || hsVasMensch(l.id) || herrGefangen(l.id)) return;
  const h = herrHost(l), seat = hsSite(l.seat);
  if (!h || !seat) return;
  const K = kroneKasse(h), w = herrWesen(l);
  let p = HS_AUFSTAND * (1 + (k.trotz || 0)) * (K.pleite ? 3 : 1) * (0.5 + 1.2 * wesenAnteil(w, 'rot') + 0.6 * wesenAnteil(w, 'blau'));
  if (G.lfAt && G.lfAt(seat)) p *= 0.5;
  if (Math.random() > p) return;
  // Kluge Herren warten auf eine bessere Stunde
  if (Math.random() < D.smart && hsMacht(l) * 1.6 < hsKronMacht(h) * 0.5) return;
  const alt = herrPartei(l), kAlt = lehnsherr(l);
  const neu = ((FACTIONS[alt] || {}).rivals || []).find((r) => herrscherVon(r, seat) && Object.values(HOSTS).some((H) => H.faction === r && H.home.includes(seat.realm))) || null;
  k.aufstand = { seit: G.s.day, host: h, alt, neu, mit: [] };
  for (const fid of hsFreunde(l.id)) {
    const f = herrById(fid), kf = f && herrKasse(f);
    if (!f || !hsWeltlich(f) || kf.aufstand || herrHost(f) !== h || hsVasMensch(fid)) continue;
    if (((kf.trotz || 0) >= 1 || herrUnter(l.id).includes(fid)) && Math.random() < 0.5) {
      kf.aufstand = { seit: G.s.day, host: h, alt: herrPartei(f), neu, mit: [], an: l.id };
      k.aufstand.mit.push(fid);
    }
  }
  const nNeu = neu ? herrscherVon(neu, seat) : null, mit = k.aufstand.mit.length;
  const text = `Aufstand! ${hsNameGross(l.id)} verweigert ${kAlt ? oathDat(kAlt) : 'dem Herrscher'} Zins und Heerfolge${nNeu ? ` und verhandelt mit ${oathDat(nNeu)}` : ''}${mit ? `; ${mit} ${mit === 1 ? 'weiterer Herr schließt' : 'weitere Herren schließen'} sich an` : ''}.`;
  if (kAlt && allegiance() === kAlt) { hsLage(text, [l.id], 'bad'); warLog(`Dein Herrscher ruft gegen ${hsName(l.id)} zu den Waffen.`, 'info', false); }
  else hsLage(text, [l.id]);
  heerbannAufstand(h, l.id);
}
function hsAufstandEnde(l, k) {
  for (const x of [l.id, ...(k.aufstand.mit || [])]) { const f = herrById(x); if (f) { const kf = herrKasse(f); kf.aufstand = null; kf.trotz = 0; } }
}
function hsAufstandLauf(l, k) {
  const A = k.aufstand;
  if (A.an) { const lead = herrById(A.an); if (!lead || herrState(lead).dead || !herrKasse(lead).aufstand) k.aufstand = null; return; }
  if (G.s.day - A.seit < 12 || Math.random() > 0.07) return;
  const seat = hsSite(l.seat), kAlt = herrscherVon(A.alt, seat), kn = kAlt ? hsCap(oathNom(kAlt)) : 'Der Herrscher';
  const R = hsMacht(l) * 1.6 + (A.mit || []).reduce((a, id) => a + (herrById(id) ? hsDaheim(herrById(id)) : 0), 0) + 10;
  const C = hsKronMacht(A.host);
  if (Math.random() < C / (C + R)) {
    // Die Krone siegt: Buße, ein Ort an die Krone, die Leute sind geschlagen
    const busse = Math.max(0, Math.floor(k.gold * 0.5));
    k.gold -= busse; kroneKasse(A.host).gold += busse;
    k.men = Math.round(k.men * 0.6);
    const nimm = halterOrte(l.id).filter((s) => s.id !== l.seat).sort((a, b) => abgabeWert(b) - abgabeWert(a))[0];
    if (nimm) setOrtHalter(nimm, HOSTS[A.host].faction);
    hsAufstandEnde(l, k);
    hsLage(`${kn} hat den Aufstand von ${hsName(l.id)} niedergeworfen. ${hsNameGross(l.id)} zahlt ${busse} Gold Buße${nimm ? ` und verliert ${nimm.name} an die Krone` : ''}.`, [l.id]);
  } else if (A.neu && herrscherVon(A.neu, seat)) {
    // Er behauptet sich und huldigt dem Gegenkönig: Sein Land wechselt die Seite
    const kNeu = herrscherVon(A.neu, seat);
    let n = 0;
    for (const x of [l.id, ...(A.mit || [])]) {
      const f = herrById(x);
      if (!f) continue;
      herrKasse(f).partei = A.neu;
      for (const s of halterOrte(x)) { n++; if (SHIRES[s.id] && s.type === 'burg') claimShire(s.id, A.neu, true, x); }
    }
    hsAufstandEnde(l, k);
    hsLage(`${hsNameGross(l.id)} hat sich gegen ${kn.replace(/^Der /, 'den ').replace(/^Die /, 'die ')} behauptet und huldigt nun ${oathDat(kNeu)}. ${n} Orte wechseln die Seite.`, [l.id], allegiance() === kAlt ? 'bad' : 'info');
  } else {
    // Kein Gegenkönig: Der Herrscher gibt nach, und er beugt wieder das Knie
    k.zinsfrei = G.s.day + 4 * 4 * DAYS_PER_SEASON;
    hsAufstandEnde(l, k);
    hsLage(`${kn} einigt sich mit ${hsName(l.id)}: vier Jahre ohne Zins, dafür beugt ${hsEr(l.id, 'er', 'sie')} wieder das Knie.`, [l.id]);
  }
}
// Du hast die Burg eines Rebellen genommen (herrpolitik.js herrErobert): Dein Herrscher dankt es dir. Ein Gast meldet es
// dem Gastgeber (fehden.js herrWelt), der den Aufstand beendet und ihm den Dank schickt (key 'p:<Sitz>').
G.aufstandBezwungen = (id, key = null) => {
  if (hsGast()) { if (G.herrWeltOp) G.herrWeltOp({ k: 'aufstand', id }); return; }
  const l = herrById(id), k = l && lehen().h[id];
  if (!k || !k.aufstand) return;
  key = key || hsIch();
  const A = k.aufstand.an ? herrKasse(herrById(k.aufstand.an)).aufstand : k.aufstand;
  const lead = k.aufstand.an ? herrById(k.aufstand.an) : l;
  const kAlt = A && herrscherVon(A.alt, hsSite(lead.seat));
  if (A) hsAufstandEnde(lead, herrKasse(lead));
  k.aufstand = null;
  const M = !hsIstIch(key) && G.s.lehen && G.s.lehen.mensch && G.s.lehen.mensch[key.slice(2)];
  const eid = hsIstIch(key) ? allegiance() : M ? M.eid : null;
  if (!kAlt || eid !== kAlt) return;
  const K = kroneKasse(A.host), dank = Math.max(0, Math.min(300, Math.floor(K.gold * 0.3)));
  K.gold -= dank;
  hsGnadeAn(key, { art: 'dank', id, kh: kAlt, gold: dank });
};

// ---------------------------------------------------------------- Tageslauf (sim.js)
// ---------------------------------------------------------------- Der rechtmäßige König (W42)
// England 1194: König Richard ist frei und zurück im Land. Nach und nach huldigen ihm Barone, die bisher zu Prinz Johann
// hielten: zuerst kleine Herren und solche, deren Nachbarn schon zu Richard stehen, später auch große. Je besser der Krieg
// für Richard steht und je länger er im Land ist, desto öfter. Wer überläuft, nimmt sein Land und seine Afterlehnsleute
// mit (seine Grafschaftsburgen wechseln die Seite), ein Teil seiner Leute stößt zu Richards Heerführern und fehlt Johann.
// Nicht über laufen: Sheriffs (Amtleute, keine Häuser), Rebellen, Gefangene, Vasallen eines Menschen und wer einem anderen
// Herrn untertan ist (er geht mit ihm). In der kleinen Kampagne erst, wenn der König aus der Gefangenschaft zurück ist.
const HS_UEBERLAUF = 0.16;           // Grundwahrscheinlichkeit je zweitem Tag, dass ein Baron Johanns zu Richard übergeht
const HS_UEBERLAUF_NAH = 260;        // Felder: Grafschaftsburgen Richards in diesem Umkreis ziehen einen Nachbarn mit
function hsZuRichard(test = false) {
  const T = THEATERS.england;
  if (!T || warEnded('england') || (G.kampagneSchutz && G.kampagneSchutz())) return null;
  const alt = T.sides.john, neu = T.sides.richard;
  const sR = sideStrength('england', 'richard'), sJ = sideStrength('england', 'john');
  const lage = sR / Math.max(1, sR + sJ);
  const zeit = Math.min(1, 0.35 + G.s.day / 90);
  if (!test && Math.random() > HS_UEBERLAUF * (0.3 + 1.4 * lage) * zeit) return null;
  const kr = theaterSeats('england').filter((s) => sideOfSeat('england', s) === 'richard');
  const cand = [];
  let sum = 0;
  for (const l of herren()) {
    if (!hsWeltlich(l) || l.herrscher || herrState(l).dead || herrState(l).aus || herrPartei(l) !== alt) continue;
    const seat = hsSite(l.seat);
    if (!seat || !T.realms.includes(seat.realm) || herrOben(l) || hsVasMensch(l.id) || herrGefangen(l.id) || herrAufstand(l) || !halterOrte(l.id).length) continue;
    const nah = kr.filter((s) => hsDist(s, seat) < HS_UEBERLAUF_NAH).length;
    const w = herrWesen(l);
    const gew = ((1 + 1.2 * Math.min(3, nah)) / (1 + hsMacht(l) / 60)) * (0.6 + wesenAnteil(w, 'gelb') + 0.6 * wesenAnteil(w, 'gruen'));
    cand.push({ l, gew });
    sum += gew;
  }
  if (!cand.length) return null;
  let r = Math.random() * sum, l = cand[cand.length - 1].l;
  for (const c of cand) { r -= c.gew; if (r <= 0) { l = c.l; break; } }
  const mit = [l.id, ...herrUnter(l.id).filter((u) => { const f = herrById(u); return f && herrPartei(f) === alt && !hsVasMensch(u) && !herrGefangen(u); })];
  let n = 0, men = 0;
  for (const x of mit) {
    const f = herrById(x), kf = herrKasse(f);
    kf.partei = neu; kf.trotz = 0;
    men += hsDaheim(f);
    for (const s of halterOrte(x)) { n++; if (SHIRES[s.id] && s.type === 'burg') claimShire(s.id, neu, true, x); }
  }
  // Ein Teil seiner Leute stößt zu Richards Heerführern; Johann fehlen sie
  const zu = Math.round(Math.min(60, men * 0.35));
  if (zu > 0) reinforceHost('richard', zu);
  hsHostSchwaechen('john', Math.round(zu * 0.6));
  const w = war();
  w.morale.richard = (w.morale.richard || 0) + 4;
  w.morale.john = (w.morale.john || 0) - 3;
  const a = allegiance(), m = mit.length - 1;
  const text = `${hsNameGross(l.id)} sagt sich von ${oathDat('john')} los und huldigt ${oathDat('richard')} als dem rechtmäßigen König. ${n} ${n === 1 ? 'Ort wechselt' : 'Orte wechseln'} die Seite${m ? `, ${m} ${m === 1 ? 'Vasall geht' : 'Vasallen gehen'} mit` : ''}.`;
  const kind = a === 'richard' ? 'good' : a === 'john' ? 'bad' : 'info';
  // Wer im Thronstreit die Seite wechselt, davon spricht ganz England: die Meldung kommt immer an (Mitspieler: mpHerrKunde)
  hsLage(text, mit, kind, true);
  log(text, kind);
  if (G.mpHerrKunde) G.mpHerrKunde(text, mit, kind === 'bad' ? 'info' : kind);
  return l.id;
}
// Hält die Mehrheit der Grafen zu Richard, halten auch Johanns Burgvögte nicht mehr lange: Hin und wieder öffnet eine
// Grafschaftsburg Johanns dem König die Tore (je mehr Grafen bei Richard, desto öfter). Die letzten zwei nicht: um die wird
// gekämpft. Nicht die Burg, vor der gerade ein Lager steht, und keine, in der ein Heerführer Johanns mit vielen Leuten liegt.
// Kleine Kampagne: erst im letzten Kapitel (G.kampagneToreZu), Nottingham und Pontefract bleiben Sache des Helden.
const HS_TORE = 0.12;                // Wahrscheinlichkeit am Tag, wenn alle Grafen bei Richard sind (ab der Hälfte steigt sie)
function hsToreAuf(test = false) {
  const T = THEATERS.england;
  if (!T || warEnded('england') || (G.kampagneToreZu && G.kampagneToreZu())) return null;
  const alt = T.sides.john, neu = T.sides.richard;
  let gJ = 0, gR = 0;
  for (const l of herren()) {
    if (!hsWeltlich(l) || l.herrscher || herrState(l).dead) continue;
    const seat = hsSite(l.seat);
    if (!seat || !T.realms.includes(seat.realm)) continue;
    const p = herrPartei(l);
    if (p === alt) gJ++;
    else if (p === neu) gR++;
  }
  const q = gR / Math.max(1, gJ + gR);
  if (!test && (q < 0.5 || Math.random() > HS_TORE * (q - 0.4) / 0.6)) return null;
  const alle = theaterSeats('england').filter((s) => !T.goal || T.goal.includes(s.id));
  const jo = alle.filter((s) => sideOfSeat('england', s) === 'john');
  if (jo.length <= 2) return null;
  const kr = alle.filter((s) => sideOfSeat('england', s) === 'richard');
  const stark = new Set(commanders().filter((c) => c.host === 'john' && c.st !== 'gefangen' && c.men >= 60).map((c) => c.at));
  const cand = jo.filter((s) => !s.mpHome && !(G.siege && G.siege.site === s) && !stark.has(s.id));
  if (!cand.length) return null;
  // Am ehesten, wo schon Nachbarburgen zum König halten
  const gew = cand.map((s) => 1 + 2 * kr.filter((k) => hsDist(k, s) < HS_UEBERLAUF_NAH).length);
  let r = Math.random() * gew.reduce((x, y) => x + y, 0), s = cand[cand.length - 1];
  for (let i = 0; i < cand.length; i++) { r -= gew[i]; if (r <= 0) { s = cand[i]; break; } }
  const w = war();
  w.morale.richard = (w.morale.richard || 0) + 3;
  w.morale.john = (w.morale.john || 0) - 3;
  takeSeat(s, neu, `Die Burgleute von ${s.name} öffnen ${oathDat('richard')} die Tore`);
  return s.id;
}
// Johanns Heerführern laufen die Leute davon (nur Heere, die gerade nicht leibhaftig vor jemandem stehen)
function hsHostSchwaechen(h, men) {
  let rest = men;
  for (const c of commanders().filter((x) => x.host === h && x.st !== 'gefangen' && !cmdGroup(x.id)).sort((a, b) => b.men - a.men)) {
    if (rest <= 0) break;
    const ab = Math.min(rest, Math.max(0, c.men - 30));
    c.men -= ab; rest -= ab;
  }
}

export function dailyHaeuser() {
  if (!G.s || !G.world || hsGast() || G.s.testfeld) return;
  const D = difficulty(), day = G.s.day;
  hsStand();
  for (const l of herren()) {
    const o = herrState(l);
    if (o.dead) { if (!o.aus) hsErbfall(l, o); continue; }
    if (l.kind === 'sheriff') continue;
    // Alter und Krankheit (nicht, wenn er gerade leibhaftig vor dir steht)
    if (hsWeltlich(l) && !o.g && Math.random() < HS_TOD) {
      o.dead = day;
      hsLage(`${hsCap(herrDisplayName(l, o))} ist gestorben.`, [l.id]);
      hsErbfall(l, o);
      continue;
    }
    if (!hsWeltlich(l)) continue;
    const k = herrKasse(l);
    if (k.zug && day >= k.zug.arrive) hsZugAnkunft(l, k);
    if (k.aufstand) hsAufstandLauf(l, k);
    else hsAufstandPruefen(l, k, D);
  }
  // Heerzüge, Fehden, Bündnisse, Schutz, Rüsten, Feste: Das wägt jeder Graf im Rat der Herren ab (herrsinn.js)
  if (day % 7 === 0) { hsHeiraten(D); hsBuendeAufraeumen(); }
  if (day % 5 === 0) hsLossagen();
  if (day % 6 === 3) hsVertriebene();
  if (day % 2 === 1) hsZuRichard();
  hsToreAuf();
  if (G.herrSinnTag) G.herrSinnTag(D);
}

if (typeof window !== 'undefined') window.__haeuser = { dailyHaeuser, hsZuRichard, hsToreAuf, herrEhen, herrBuende, herrUnter, hausText, lageImLand, hsZugPlanen, hsZugAnkunft, hsErbfall, hsAufstandPruefen, hsAufstandLauf, hsHeiraten, hsLossagen };

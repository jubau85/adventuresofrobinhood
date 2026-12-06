// Rat der Herren (seit 0.8.45, DESIGN.md „Rat der Herren“): Jeder Graf überlegt alle vier Tage, wie es um ihn steht,
// und tut, was ihm nach seiner Lage und seiner Farbe (wesen.js) am meisten nützt.
// - Lagebild: eigene Macht (Hausmacht, Vasallen), Beistand (Verwandte, Verbündete, Lehnsherr), Bedrohung durch
//   feindliche Nachbarn, Schatz.
// - Krieg: In der Fehde zieht er gegen das Ziel, das sich am meisten lohnt und das er nehmen kann (Söldner aus dem
//   Schatz eingerechnet); sonst rüstet er und sucht Verbündete. Neue Fehden sagt er an, wo Gewinn und Aussicht die
//   Gefahr überwiegen; kluge Herren rüsten erst und sagen dann an. Wird ein Freund angegriffen, steht man ihm bei.
// - Frieden: nach Bilanz, Kräften, Dauer und Farbe. Der Unterlegene zahlt Sühne oder tritt einen Ort ab, Gelbe besiegeln
//   den Frieden mit einer Heirat. Lange Fehden unter Vasallen desselben Herrschers beendet der König.
// - Bündnis und Schutz: Wer bedroht ist, sucht Verbündete, die ihn lieber mögen als seinen Feind; kleine Herren stellen
//   sich unter den Schutz eines großen Nachbarn.
// - Gold statt Horten: rüsten (k.ruest, lehen.js), die Mauern des Sitzes verstärken (k.mauer, haeuser.js), Feste und
//   Geschenke (Gelb, Grün), Orte verpfänden und wieder auslösen (Blau kauft gern); wer sehr reich ist, stiftet.
// - Dich einbeziehen: Ein Graf in Not, der dir wohlgesinnt ist und in deiner Nähe sitzt, bittet dich um Beistand und
//   bietet Gold, wenn du seinem Feind die Fehde ansagst (Reiter Herren und Lehen).
// Stand je Herr in G.s.lehen.h: ruest, mauer, fest (Tag), plan { art, gegen, bis }; G.s.lehen.pfand { Ort: { von, an,
// preis, day } }. Im Mehrspieler rechnet der Gastgeber; der Stand gehört zur gemeinsamen Welt. Die Bitten an dich
// (G.s.hPol[Herr].bitte { gegen, gold, until }, bitteTag) rechnet jeder Mensch selbst; das Gold geht über herrWelt.
import { G, log } from './state.js';
import { FACTIONS } from './data.js';
import { herren, herrById, herrState } from './herren.js';
import { herrRel, fehdeZwischen, herrenRelAendern, herrEhreAendern, herrenFehdeAnsagen, herrenFehdeEnde, herrHeldRel, changeHerrRel, herrWelt } from './fehden.js';
import { abgabeWert, lehen, herrKasse, herrWesen, herrPartei, halterOrte, ortHalter, difficulty, hausmachtZiel, herrEinkommen, herrOben, lehnsherr, herrHost, kroneKasse, ORT_ABGABE, LH_SOLD, LH_FELD, LH_SOELDNER, lhWinter } from './lehen.js';
import { wesenAnteil, wesenWert } from './wesen.js';
import { herrStufe, herrGefangen, herrPol, herrBund, herrVasallVonDir, herrInFehde, herrMenschVasall, fehdeBlock, herrFehdeAnsagen } from './herrpolitik.js';
import { castleSite } from './castle.js';
import { SHIRES, shireSites } from './shires.js';
import { oathNom, allegiance } from './war.js';
import { HS_NAH, hsStand, hsLage, hsSite, hsDist, hsSumme, hsKey, hsCap, hsName, hsNameGross, hsEr, hsWeltlich, hsVasMensch, hsFreunde, hsDaheim, hsMacht, hsHelfer, hsVerteidigung, hsZiele, hsZugTage, hsZugPlanen, hsUebergabe, hsEheSchliessen, herrEhen, herrBuende, herrUnter } from './haeuser.js';

const SN_TAKT = 4;                 // so oft (Tage) hält jeder Graf Rat
const SN_EHRGEIZ = 0.04;           // Grundneigung, eine neue Fehde zu suchen (mal Kriegslust der Farbe)
const SN_TAGWERT = 60;             // so viele Tage Abgaben ist ein Ort beim Abwägen wert
const SN_MANNWERT = 12;            // was ein verlorener Mann kostet (Werben, Ausrüsten)

const snGast = () => !!(G.mp && G.mp.role === 'guest');
const snDa = (l) => !!l && !herrState(l).dead;
const snW = (l, f) => wesenAnteil(herrWesen(l), f);
const snWert = (l, k) => wesenWert(herrWesen(l), k);
function snHash(id) { let h = 7; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0; return Math.abs(h); }
// Aussicht, einen Ort zu nehmen, aus dem Kräfteverhältnis (Angriff ±20 %, Verteidigung ±15 % Zufall, haeuser.js)
const snP = (q) => Math.max(0, Math.min(1, (q - 0.7) / 0.71));

// ---------------------------------------------------------------- Nachbarn und Lagebild
// Nachbarn eines Grafen: andere Grafen in Reichweite der Heerzüge, nach Entfernung (die Sitze bleiben, wo sie sind)
let snNbW = null, snNb = null;
function snNachbarn(l) {
  if (snNbW !== G.world) { snNbW = G.world; snNb = new Map(); }
  let n = snNb.get(l.id);
  if (!n) {
    const s = hsSite(l.seat);
    n = [];
    if (s) for (const b of herren()) { if (b === l || !hsWeltlich(b)) continue; const d = hsDist(s, hsSite(b.seat)); if (d <= HS_NAH) n.push({ id: b.id, d }); }
    n.sort((a, b) => a.d - b.d);
    snNb.set(l.id, n);
  }
  return n;
}
// Wie es um ihn steht (je Tag gemerkt; nach einer Änderung neu)
let snBildTag = -1, snBildM = new Map();
function snBild(l, neu = false) {
  if (snBildTag !== G.s.day) { snBildTag = G.s.day; snBildM = new Map(); }
  let b = !neu && snBildM.get(l.id);
  if (b) return b;
  const id = l.id, k = herrKasse(l), macht = hsMacht(l);
  let beistand = 0;
  for (const f of hsFreunde(id)) { const lf = herrById(f); if (snDa(lf) && !herrKasse(lf).zug) beistand += hsDaheim(lf) * 0.3; }
  let droh = 0, feind = null, feindM = 0;
  const fehden = [];
  for (const f of G.s.hFehden || []) {
    const o = f.a === id ? f.b : f.b === id ? f.a : null;
    if (o && o !== 'held' && snDa(herrById(o))) fehden.push(o);
  }
  for (const n of snNachbarn(l)) {
    const lb = herrById(n.id);
    if (!snDa(lb)) continue;
    const r = herrRel(id, n.id), inF = fehden.includes(n.id);
    const w = inF ? 1 : r < -30 ? 0.45 : r < -10 ? 0.15 : 0;
    if (!w) continue;
    const m = hsMacht(lb) * w * (1 - (0.5 * n.d) / HS_NAH);
    droh += m;
    if (m > feindM) { feindM = m; feind = n.id; }
  }
  b = { macht, beistand, staerke: macht + beistand, droh, feind, fehden, gold: k.gold };
  snBildM.set(id, b);
  return b;
}

// ---------------------------------------------------------------- Heerzüge abwägen
// Was ein Ort ihm einbrächte: seine Abgaben, bei einer Burg mit Bezirk auch die der Orte, die der Gegner dort hält
function snOrtWert(t, gegen) {
  let v = abgabeWert(t) || 2;
  if (SHIRES[t.id] && t.type === 'burg') for (const s of shireSites(t.id)) if (s.id !== t.id && ortHalter(s) === gegen) v += abgabeWert(s);
  return v * SN_TAGWERT;
}
// Fällt der Sitz, zahlt der Besiegte Lösegeld und wird sein Vasall (haeuser.js hsUnterwerfung)
function snSitzWert(lg) {
  const kg = herrKasse(lg);
  return Math.min(Math.floor(kg.gold * 0.5), 100 + herrStufe(lg) * 100) + herrEinkommen(lg) * 0.15 * SN_TAGWERT;
}
// Wie viel seines Schatzes er für Söldner ausgibt: Rot viel, Grün wenig
function snAnteil(l) { return 0.6 * snW(l, 'rot') + 0.45 * snW(l, 'gelb') + 0.3 * snW(l, 'gruen') + 0.42 * snW(l, 'blau'); }
// Ab welcher Aussicht er zieht (wesen.js „angriff“: Rot auch unterlegen, Grün nur mit klarer Übermacht)
function snPmin(l) { return Math.min(0.9, Math.max(0.12, snP(snWert(l, 'angriff')))); }
// Das beste Ziel eines Zuges gegen ihn: Aussicht P, Gewinn, Kosten, erwarteter Nutzen (ev); ruest: Stärke nach dem Rüsten.
// Er rechnet mit verschieden vielen Söldnern (ganzer Anteil seines Schatzes, die Hälfte, ein Fünftel, keine) und nimmt,
// was sich am meisten lohnt, mit einer Aussicht ab pmin. Früher rechnete er stets mit allen Söldnern, die der Schatz
// hergab: Wer reich war, dem schien jeder Zug zu teuer (Langzeitlauf: nach 20 Jahren lohnte sich fast nichts mehr).
// anteil im Ergebnis: so viel seines Schatzes gibt er für Söldner aus (hsZugPlanen)
const SN_SOELDNERWAHL = [1, 0.5, 0.2, 0];
function snZugWahl(l, g, anteil, ruest = 1, pmin = 0) {
  const lg = herrById(g), s = hsSite(l.seat);
  if (!lg || !s) return null;
  const k = herrKasse(l), eigen = Math.floor(hsDaheim(l) * 0.75 * ruest);
  const hilfe = hsSumme(hsHelfer(l.id, g, s)), stufe = 1 + 0.05 * herrStufe(l);
  let best = null, sicher = null;
  for (const t of hsZiele(l, g)) {
    const days = hsZugTage(l, t);
    const feld = eigen * days * 2 * LH_FELD;
    const je = LH_SOELDNER + days * 2 * (LH_SOLD * 2 + LH_FELD);
    const D = hsVerteidigung(lg, t, l.id, false), sitz = t.id === lg.seat;
    const wert = snOrtWert(t, g) + (sitz ? snSitzWert(lg) * 0.7 : 0);
    for (const f of SN_SOELDNERWAHL) {
      const a = anteil * f;
      const merc = Math.max(0, Math.min(Math.round(eigen * 1.5) + 6, Math.floor((Math.max(0, k.gold - feld) * a) / je)));
      const A = (eigen + hilfe + merc) * stufe * (1 - (lhWinter() ? 0.05 : 0.025) * days);
      const q = A / Math.max(1, D), P = snP(q);
      // Den Sitz eines Grafen greift er nur mit guter Aussicht an: Scheitern kostet dort mehr, und Krone und Nachbarn
      // sehen es ungern, wenn ein Haus unterworfen wird
      if (sitz && P < 0.5) continue;
      const kosten = feld + merc * je + ((1 - P) * 0.35 + P * 0.13) * eigen * SN_MANNWERT;
      const ev = P * wert - kosten, z = { t, q, P, ev, wert, kosten, merc, sitz, days, anteil: a };
      if (P >= pmin && (!best || ev > best.ev)) best = z;
      if (!sicher || P > sicher.P) sicher = z;
    }
  }
  return best || sicher;
}
// Im Winter ziehen Vorsichtige nur, wenn es sicher ist
function snWinterScheu(l, P) { return lhWinter() && snW(l, 'blau') + snW(l, 'gruen') > 0.5 && P < 0.9; }
// In der Fehde: ziehen, wenn ein Ziel lohnt und zu nehmen ist; sonst rüsten
function snFeldzug(l, k, B, D) {
  const day = G.s.day;
  if (!B.fehden.length || k.zug || k.aufstand || (k.dienst && k.dienst.until >= day) || hsDaheim(l) < 4 || day - (k.zugTag ?? -99) < 10) return false;
  const anteil = snAnteil(l), pmin = snPmin(l), klug = Math.random() < D.smart;
  const wahl = [];
  for (const g of B.fehden) {
    const lg = herrById(g);
    if (!snDa(lg) || herrGefangen(g)) continue;
    const z = snZugWahl(l, g, anteil + (lg.seat ? 0.1 : 0), 1, klug ? pmin : pmin * 0.6);
    if (!z || snWinterScheu(l, z.P)) continue;
    // Kluge Herren rechnen genau; die anderen ziehen auch mit schlechterer Aussicht los
    if (z.P >= (klug ? pmin : pmin * 0.6) && (!klug || z.ev > 0)) wahl.push({ g, z });
  }
  if (!wahl.length) {
    const g = B.fehden[0];
    if (!k.plan || k.plan.art !== 'fehde') k.plan = { art: 'ruesten', gegen: g, bis: day + 12 };
    return false;
  }
  const w = klug ? wahl.sort((a, b) => b.z.ev - a.z.ev)[0] : wahl[Math.floor(Math.random() * wahl.length)];
  if (!hsZugPlanen(l, w.g, D, { ziel: w.z.t.id, anteil: w.z.anteil })) return false;
  k.plan = null;
  snBeistand(l, w.g);
  return true;
}
// Wer angegriffen wird, dem stehen Verwandte, Verbündete und sein Lehnsherr bei: einer sagt dem Angreifer die Fehde an
function snBeistand(angreifer, opfer) {
  const af = new Set(hsFreunde(angreifer.id)), lo = herrOben(herrById(opfer));
  for (const fid of hsFreunde(opfer)) {
    const c = herrById(fid);
    if (!snDa(c) || !hsWeltlich(c) || fid === angreifer.id || af.has(fid) || fehdeZwischen(fid, angreifer.id) || hsVasMensch(fid) || herrGefangen(fid) || herrKasse(c).aufstand) continue;
    const herr = lo && lo.id === fid;
    const p = 0.3 * snWert(c, 'treue') * (herr ? 1.6 : 1) * (hsMacht(c) > hsDaheim(angreifer) * 0.5 ? 1 : 0.5);
    if (Math.random() > p) continue;
    snBeitritt(c, angreifer.id, opfer, herr ? `für ${hsEr(c.id, 'seinen', 'ihren')} Vasallen ${hsName(opfer)}` : null);
    return;
  }
}
// Er tritt der Fehde eines Freundes bei
function snBeitritt(c, gegen, fuer, grund = null) {
  herrenFehdeAnsagen(c.id, gegen, grund || `Beistand für ${hsName(fuer)}`);
  if (fehdeZwischen(c.id, gegen)) hsLage(`${hsNameGross(c.id)} steht ${hsName(fuer)} bei und sagt ${hsName(gegen)} die Fehde an.`, [c.id, gegen, fuer], 'info', true);
}

// ---------------------------------------------------------------- Neue Fehden
// Ehrgeiz: Er sucht einen Nachbarn, dem er mit Aussicht Land nehmen kann und dessen Freunde ihn nicht schrecken.
// Lieber gegen die Gegenpartei oder einen, dem er grollt; ungern gegen einen Vasallen desselben Königs, im Landfrieden
// kaum (dort droht die Acht). Kluge Herren rüsten erst ein paar Tage und sagen dann an.
function snEhrgeiz(l, k, B, D) {
  if (k.aufstand || k.zug || hsVasMensch(l.id) || hsDaheim(l) < 5 || (k.plan && k.plan.art === 'fehde')) return false;
  if (B.fehden.length && Math.random() > 0.25 * snW(l, 'rot')) return false;
  if (B.droh > B.staerke * 0.8) return false;
  const gier = snWert(l, 'krieg');
  if (Math.random() > SN_EHRGEIZ * gier) return false;
  const ziel = snOpfer(l, B, true);
  if (!ziel) return false;
  const klug = Math.random() < D.smart;
  if (klug && ziel.z.P < 0.85) {
    k.plan = { art: 'fehde', gegen: ziel.b.id, bis: G.s.day + 6 + Math.floor(Math.random() * 6) };
    return true;
  }
  return snAnsagen(l, ziel.b, D);
}
// zg (nur Messläufe, herrsinnGruende): zählt je Nachbar das erste Hindernis
const SN_EHE_TAGE = 192;            // so lange (8 Jahre) schützt eine Ehe vor jeder Fehde der Schwäger
const SN_SIPPE = 160;               // danach: so viel wiegt die Rücksicht auf die verschwägerte Sippe
// Nur verschwägert (kein Bündnis, kein Lehnsband) und die Ehe schon alt
function snAlteEhe(l, b) {
  if (!herrEhen(l.id).includes(b.id) || herrBuende(l.id).includes(b.id)) return false;
  const o = herrOben(l), ob = herrOben(b);
  if ((o && o.id === b.id) || (ob && ob.id === l.id)) return false;
  const e = (lehen().ehe || {})[hsKey(l.id, b.id)];
  return !!e && G.s.day - (e.day || 0) >= SN_EHE_TAGE;
}
function snOpfer(l, B, vorbereitet, zg = null) {
  const sa = hsSite(l.seat), freunde = new Set(hsFreunde(l.id)), riv = (FACTIONS[herrPartei(l)] || {}).rivals || [];
  const kh = lehnsherr(l), lf = G.lfAt && G.lfAt(sa), oben = herrOben(l), anteil = snAnteil(l), pmin = snPmin(l);
  const gier = snWert(l, 'krieg');
  const zz = (k) => { if (zg) zg[k] = (zg[k] || 0) + 1; };
  let best = null;
  for (const n of snNachbarn(l)) {
    if (n.d > HS_NAH * 0.8) break;
    const b = herrById(n.id);
    if (!snDa(b) || hsVasMensch(b.id) || herrGefangen(b.id)) { zz('fort'); continue; }
    // Verschwägert: In den ersten Jahren der Ehe denkt keiner an Fehde; danach wiegt sie nur noch schwer (Erbstreit unter
    // Verwandten war häufig). Bündnis und Lehnsband bleiben eine Sperre. Im Langzeitlauf band die Ehe als feste Sperre
    // nach 15 Jahren ein Zehntel aller Nachbarn, und die Fehden schliefen ein.
    const alteEhe = freunde.has(b.id) && snAlteEhe(l, b);
    if (freunde.has(b.id) && !alteEhe) { zz(herrEhen(l.id).includes(b.id) ? 'ehe' : herrBuende(l.id).includes(b.id) ? 'bund' : 'lehnsband'); continue; }
    if (fehdeZwischen(l.id, b.id)) { zz('schonFehde'); continue; }
    if (herrRel(l.id, b.id) >= 25) { zz('gutFreund'); continue; }
    if ((oben && oben.id === b.id) || (herrOben(b) && herrOben(b).id === l.id)) { zz('lehnsband'); continue; }
    const z = snZugWahl(l, b.id, anteil, vorbereitet ? 1.35 : 1, pmin);
    if (!z) { zz('keinZiel'); continue; }
    if (z.P < pmin) { zz('zuStark'); continue; }
    const rache = hsFreunde(b.id).reduce((a, f) => { const c = herrById(f); return a + (snDa(c) && f !== l.id ? hsDaheim(c) * 0.3 : 0); }, 0);
    let u = z.ev * (0.5 + 0.5 * gier) - rache * SN_MANNWERT * 2 - herrRel(l.id, b.id) * 4 + (riv.includes(herrPartei(b)) ? 150 : 0);
    const koenig = kh && lehnsherr(b) === kh ? 100 * (1 - 0.5 * snW(l, 'rot')) : 0, frieden = lf ? 300 * (1 - snW(l, 'rot')) : 0;
    const sippe = alteEhe ? SN_SIPPE * (1 - 0.6 * snW(l, 'rot')) : 0;
    u -= koenig + frieden + sippe;
    if (zg) zz(u > 0 ? (alteEhe ? 'moeglichSchwager' : 'moeglich') : z.ev <= 0 ? 'lohntNicht' : u + rache * SN_MANNWERT * 2 > 0 ? 'rache' : u + sippe > 0 ? 'ehe' : u + sippe + frieden > 0 ? 'landfrieden' : u + koenig + frieden + sippe > 0 ? 'gleicherKoenig' : 'lohntNicht');
    if (u > 0 && (!best || u > best.u)) best = { b, z, u };
  }
  return best;
}
// Für Messläufe (welt_lauf.cjs): warum die Grafen gerade keine neue Fehde suchen. tor: was ihn als Ganzes abhält,
// nachbar: je Nachbar das erste Hindernis, rel: Verhältnis zu den Nachbarn (Mittel, Anteil Freund/Feind)
export function herrsinnGruende() {
  const c = { grafen: 0, tor: {}, nachbar: {}, rel: { n: 0, summe: 0, freund: 0, feind: 0 } };
  const plus = (o, k) => { o[k] = (o[k] || 0) + 1; };
  for (const l of herren()) {
    if (!hsWeltlich(l) || !snDa(l)) continue;
    c.grafen++;
    for (const n of snNachbarn(l)) {
      if (n.d > HS_NAH * 0.8) break;
      if (!snDa(herrById(n.id))) continue;
      const r = herrRel(l.id, n.id);
      c.rel.n++; c.rel.summe += r; if (r >= 25) c.rel.freund++; if (r <= -10) c.rel.feind++;
    }
    const k = herrKasse(l), B = snBild(l);
    if (k.aufstand || k.zug || hsVasMensch(l.id) || herrGefangen(l.id)) { plus(c.tor, 'beschaeftigt'); continue; }
    if (hsDaheim(l) < 5) { plus(c.tor, 'zuWenigLeute'); continue; }
    if (B.fehden.length) { plus(c.tor, 'inFehde'); continue; }
    if (B.droh > B.staerke * 0.8) { plus(c.tor, 'bedroht'); continue; }
    plus(c.tor, snOpfer(l, B, true, c.nachbar) ? 'zielDa' : 'keinZiel');
  }
  c.rel.mittel = c.rel.n ? +(c.rel.summe / c.rel.n).toFixed(1) : 0;
  return c;
}
function snGrund(l, b) {
  const riv = (FACTIONS[herrPartei(l)] || {}).rivals || [];
  if (herrEhen(l.id).includes(b.id)) return 'um ein Erbe, das er beansprucht';
  if (riv.includes(herrPartei(b))) return 'um Land und für seine Partei';
  if (herrRel(l.id, b.id) < -20) return 'aus altem Groll';
  return Math.random() < 0.5 ? 'aus Landgier' : 'um strittige Grenzen';
}
function snAnsagen(l, b, D) {
  const grund = snGrund(l, b);
  herrenFehdeAnsagen(l.id, b.id, grund);
  if (!fehdeZwischen(l.id, b.id)) return false;
  hsLage(`${hsNameGross(l.id)} sagt ${hsName(b.id)} die Fehde an (${grund}).`, [l.id, b.id], 'info', true);
  // Die Nachbarn des Angegriffenen sehen den Friedensbrecher ungern
  const af = new Set(hsFreunde(l.id));
  for (const n of snNachbarn(b)) { if (n.d > HS_NAH * 0.5) break; if (n.id !== l.id && !af.has(n.id)) herrenRelAendern(n.id, l.id, -6); }
  const k = herrKasse(l);
  k.plan = null;
  snBildM.delete(l.id);
  snFeldzug(l, k, snBild(l, true), D);
  return true;
}
// Eine vorbereitete Fehde: Lohnt es noch, sagt er an; sonst lässt er es
function snVorbereitet(l, k, D) {
  const p = k.plan;
  if (!p || p.art !== 'fehde' || p.bis > G.s.day) return false;
  k.plan = null;
  const b = herrById(p.gegen);
  if (!snDa(b) || fehdeZwischen(l.id, b.id) || (hsFreunde(l.id).includes(b.id) && !snAlteEhe(l, b))) return false;
  const z = snZugWahl(l, b.id, snAnteil(l), 1, snPmin(l));
  if (!z || z.P < snPmin(l) || z.ev <= 0) return false;
  return snAnsagen(l, b, D);
}

// ---------------------------------------------------------------- Frieden
// Stand der Fehde aus seiner Sicht: Bilanz (genommene Orte, abgeschlagene Züge) und Kräfte, etwa −2 … +2
function snKriegsLage(l, g, f) {
  const me = (f.gew && f.gew[l.id]) || 0, er = (f.gew && f.gew[g]) || 0;
  const q = snBild(l).staerke / Math.max(1, snBild(herrById(g)).staerke);
  return me - er + Math.max(-1, Math.min(1, (q - 1) * 0.8));
}
// Wie sehr er Frieden will (0 … 1): Grün und Gelb gern, Rot erst nach einer Niederlage; lange Fehden machen müde
function snFriedenWille(l, g, f) {
  const B = snBild(l), lage = snKriegsLage(l, g, f), dauer = G.s.day - f.seit;
  const me = (f.gew && f.gew[l.id]) || 0;
  let u = 0.5 * snW(l, 'gruen') + 0.3 * snW(l, 'gelb') + 0.25 * snW(l, 'blau') + 0.05 * snW(l, 'rot');
  u += Math.min(0.4, dauer / 80);
  if (lage <= -1) u += 0.3 + 0.1 * Math.min(3, -lage);
  else if (me >= 1) u += 0.15;                      // er hat, was er wollte
  else if (lage > 1) u -= 0.2;                      // er ist im Vorteil und will mehr
  if (B.fehden.length > 1) u += 0.15;
  if (herrKasse(l).gold < 20) u += 0.15;
  if (herrRel(l.id, g) < -60) u -= 0.15;
  if (snW(l, 'rot') >= 0.5 && lage > -1) u -= 0.2;
  return Math.max(0, Math.min(1, u));
}
function snFrieden(l, k, g) {
  const f = fehdeZwischen(l.id, g), lg = herrById(g), day = G.s.day;
  if (!f || !snDa(lg) || day - f.seit < 6) return false;
  if (Math.random() > snFriedenWille(l, g, f) * 0.45) return false;
  // Wer schlechter steht, zahlt
  const lage = snKriegsLage(l, g, f);
  const zahler = lage < -0.4 ? l : lage > 0.4 ? lg : null, empf = zahler === l ? lg : zahler === lg ? l : null;
  const ja = snFriedenWille(lg, l.id, f) + (zahler === l ? 0.25 : zahler === lg ? -0.15 : 0);
  if (Math.random() > ja) { k.plan = { art: 'frieden', gegen: g, bis: day + 8 }; return false; }
  let text = `${hsNameGross(l.id)} und ${hsName(g)} schließen Frieden`;
  if (zahler) {
    const kz = herrKasse(zahler), verlust = Math.abs(lage);
    const ort = verlust >= 2 && snW(empf, 'rot') + snW(empf, 'blau') >= 0.6 ? snAbtretung(zahler, empf) : null;
    if (ort) {
      hsUebergabe(ort, empf.id);
      text += `: ${hsName(zahler.id)} tritt ${ort.name} an ${hsName(empf.id)} ab`;
    } else {
      const s = Math.max(0, Math.min(Math.floor(kz.gold * 0.4), Math.round(40 + 50 * Math.max(1, verlust) * herrStufe(empf))));
      if (s >= 10) { kz.gold -= s; herrKasse(empf).gold += s; text += `: ${hsName(zahler.id)} zahlt ${hsName(empf.id)} ${s} Gold Sühne`; }
    }
  }
  const E = hsStand().ehe;
  if (snW(l, 'gelb') + snW(lg, 'gelb') >= 0.6 && herrEhen(l.id).length < 2 && herrEhen(g).length < 2 && !E[hsKey(l.id, g)] && Math.random() < 0.4) {
    hsEheSchliessen(l, lg);
    text += `${zahler ? '; ' : ', und '}eine Heirat ihrer Häuser besiegelt den Frieden`;
  }
  herrenFehdeEnde(l.id, g, `${text}.`);
  hsLage(`${text}.`, [l.id, g], 'info', true);
  if (k.plan && k.plan.gegen === g) k.plan = null;
  snBildM.delete(l.id); snBildM.delete(g);
  return true;
}
// Was ein Besiegter abtritt: einen Ort (nicht seinen Sitz), am liebsten nahe beim Sieger
function snAbtretung(zahler, empf) {
  const orte = halterOrte(zahler.id).filter((s) => s.id !== zahler.seat);
  if (!orte.length) return null;
  const se = hsSite(empf.seat);
  return orte.sort((a, b) => hsDist(a, se) - hsDist(b, se))[0];
}
// Lange Fehden unter Vasallen desselben Herrschers: Der König gebietet Frieden, wenn seine Kasse ihm Gewicht gibt
function snKoenigsfrieden() {
  for (const f of (G.s.hFehden || []).slice()) {
    if (f.b === 'held' || G.s.day - f.seit < 25) continue;
    const a = herrById(f.a), b = herrById(f.b);
    if (!snDa(a) || !snDa(b)) continue;
    const kh = lehnsherr(a);
    if (!kh || lehnsherr(b) !== kh) continue;
    const h = herrHost(a), K = h ? kroneKasse(h) : null;
    if (!K || K.pleite || Math.random() > 0.025) continue;
    const t = `${hsCap(oathNom(kh))} gebietet ${hsName(f.a)} und ${hsName(f.b)} Frieden; beide schwören Urfehde.`;
    herrenFehdeEnde(f.a, f.b, t);
    hsLage(t, [f.a, f.b], 'info', true);
  }
}

// ---------------------------------------------------------------- Bündnis und Schutz
// Bedroht oder in Fehde: einen Verbündeten suchen, der ihn lieber mag als seinen Feind (am liebsten einen, der denselben
// Feind fürchtet). Ein solcher tritt der Fehde oft gleich bei.
function snBuendnis(l, k, B) {
  if (hsVasMensch(l.id) || k.aufstand || herrBuende(l.id).length >= 2) return false;
  const gegen = B.fehden.length ? B.fehden.slice().sort((a, b) => hsMacht(herrById(b)) - hsMacht(herrById(a)))[0] : B.droh > B.staerke * 0.6 ? B.feind : null;
  if (!gegen) return false;
  if (Math.random() > 0.35 * (0.6 + snW(l, 'gelb') + 0.5 * snW(l, 'blau'))) return false;
  const feindF = new Set(hsFreunde(gegen)), BU = hsStand().bund;
  let best = null;
  for (const n of snNachbarn(l)) {
    const c = herrById(n.id);
    if (!snDa(c) || c.id === gegen || feindF.has(c.id) || BU[hsKey(l.id, c.id)] || fehdeZwischen(l.id, c.id) || hsVasMensch(c.id) || herrGefangen(c.id) || herrBuende(c.id).length >= 3) continue;
    const r = herrRel(l.id, c.id), rg = herrRel(c.id, gegen), geteilt = !!fehdeZwischen(c.id, gegen) || rg < -10;
    if (r < 0 || (!geteilt && r - rg < 5)) continue;
    const wert = hsDaheim(c) * (geteilt ? 2 : 1) + r / 5 - n.d / 100;
    if (!best || wert > best.wert) best = { c, wert, geteilt, r };
  }
  if (!best) { if (!k.plan) k.plan = { art: 'bund', gegen, bis: G.s.day + 8 }; return false; }
  const c = best.c;
  const ja = 0.2 + best.r / 120 + (best.geteilt ? 0.3 : 0) + 0.2 * snW(c, 'gelb') + 0.1 * snW(c, 'rot') - 0.15 * snW(c, 'gruen') + (herrState(l).ehre || 0) / 100;
  if (Math.random() > ja) return false;
  BU[hsKey(l.id, c.id)] = { day: G.s.day, bis: G.s.day + 180 };
  herrenRelAendern(l.id, c.id, 10); herrenRelAendern(c.id, gegen, -8);
  hsLage(`${hsNameGross(l.id)} und ${hsName(c.id)} schließen ein Bündnis gegen ${hsName(gegen)}.`, [l.id, c.id, gegen]);
  if (k.plan && k.plan.art === 'bund') k.plan = null;
  if (B.fehden.includes(gegen) && !fehdeZwischen(c.id, gegen) && Math.random() < 0.45 * snWert(c, 'treue') * (best.geteilt ? 1.4 : 0.7)) snBeitritt(c, gegen, l.id);
  snBildM.delete(l.id);
  return true;
}
// Ein kleiner oder bedrohter Herr stellt sich unter den Schutz eines großen Nachbarn seiner Partei
function snSchutz(l, k, B) {
  const O = hsStand().oben;
  if (O[l.id] || hsVasMensch(l.id) || herrStufe(l) > 2 || k.aufstand || herrUnter(l.id).length) return false;
  const bedroht = B.droh > B.staerke * 1.1;
  const klein = herrStufe(l) === 1 && Math.random() < 0.04 * (snW(l, 'gruen') + snW(l, 'gelb'));
  if (!bedroht && !klein) return false;
  if (Math.random() > 0.2 + 0.5 * snW(l, 'gruen') + 0.3 * snW(l, 'gelb') - 0.5 * snW(l, 'rot')) return false;
  const feind = bedroht ? B.feind : null, feindF = feind ? new Set(hsFreunde(feind)) : new Set();
  const pa = herrPartei(l), m = hsMacht(l), fm = feind ? hsMacht(herrById(feind)) : 0;
  let best = null;
  for (const n of snNachbarn(l)) {
    if (n.d > HS_NAH * 0.7) break;
    const b = herrById(n.id);
    if (!snDa(b) || b.id === feind || feindF.has(b.id) || O[b.id] || herrPartei(b) !== pa || herrKasse(b).aufstand || fehdeZwischen(l.id, b.id) || hsVasMensch(b.id) || herrGefangen(b.id)) continue;
    const mb = hsMacht(b), r = herrRel(l.id, b.id);
    if (mb < Math.max(m * 2, fm * 0.8, 8) || r < -5) continue;
    const wert = mb + r;
    if (!best || wert > best.wert) best = { b, wert };
  }
  if (!best) return false;
  const b = best.b;
  O[l.id] = b.id;
  herrenRelAendern(l.id, b.id, 10);
  hsLage(`${hsNameGross(l.id)} sucht Schutz${feind ? ` vor ${hsName(feind)}` : ''} und wird ${hsEr(l.id, 'Vasall', 'Vasallin')} von ${hsName(b.id)}: ${hsEr(l.id, 'Er', 'Sie')} zahlt ${hsEr(b.id, 'ihm', 'ihr')} Zins und zieht mit ${hsEr(b.id, 'ihm', 'ihr')} in die Fehde.`, [l.id, b.id]);
  // Der neue Lehnsherr steht ihm bei: Der Feind lässt ab, oder er bekommt es mit ihm zu tun
  if (feind && fehdeZwischen(l.id, feind)) {
    const lf = herrById(feind);
    if (hsMacht(b) > hsMacht(lf) * 1.2 && Math.random() < 0.5) herrenFehdeEnde(l.id, feind, `${hsNameGross(feind)} lässt von ${hsName(l.id)} ab, seit ${hsEr(l.id, 'er', 'sie')} unter dem Schutz von ${hsName(b.id)} steht.`);
    else if (!fehdeZwischen(b.id, feind) && Math.random() < 0.5 * snWert(b, 'treue')) snBeitritt(b, feind, l.id, `für ${hsEr(b.id, 'seinen', 'ihren')} neuen Vasallen ${hsName(l.id)}`);
  }
  snBildM.delete(l.id);
  return true;
}

// ---------------------------------------------------------------- Gold: rüsten, bauen, Feste, Geschenke, Pfand
// Wie viele Männer er über das Übliche hinaus hält (lehen.js): bedroht, in Fehde oder vor einer Fehde mehr; Blau spart im
// Frieden. Der Mehrsold für 40 Tage muss im Schatz liegen.
function snRuesten(l, k, B) {
  let r = 1;
  if (B.droh > 0) r += Math.min(0.8, Math.max(0, B.droh / Math.max(5, B.staerke) - 0.4) * 0.6);
  if (B.fehden.length) r += 0.25;
  if (k.plan && k.plan.art === 'fehde') r += 0.35;
  if (k.aufstand) r += 0.4;
  r += 0.15 * snW(l, 'rot') - (B.fehden.length || B.droh ? 0 : 0.2 * snW(l, 'blau'));
  const basis = hausmachtZiel(l), mehr = Math.max(0, r - 1) * basis * LH_SOLD * 40;
  if (mehr > 0 && k.gold < mehr) r = 1 + (r - 1) * Math.max(0, k.gold / mehr);
  r = Math.max(0.8, Math.min(2, Math.round(r * 20) / 20));
  const vor = k.ruest || 1;
  if (Math.abs(r - 1) < 0.05) delete k.ruest; else k.ruest = r;
  if (r >= 1.3 && vor < 1.2) {
    const gegen = B.fehden[0] || B.feind || (k.plan && k.plan.gegen) || null;
    if (!k.plan) k.plan = { art: 'ruesten', gegen, bis: G.s.day + 12 };
    // In der Lage im Land nur, wenn es gegen jemanden geht und nicht jeden Monat
    if (!gegen || G.s.day - (k.ruestTag ?? -99) < 30) return;
    k.ruestTag = G.s.day;
    hsLage(`${hsNameGross(l.id)} rüstet${gegen ? ` gegen ${hsName(gegen)}` : ''}: ${hsEr(l.id, 'Seine', 'Ihre')} Leute werben Knechte und Ritter.`, [l.id], 'info', true, true);
  }
}
// Die Mauern des Sitzes verstärken: wer bedroht ist, oder Grün und Blau mit vollem Schatz
function snBauen(l, k, B) {
  const m = k.mauer || 0, seat = hsSite(l.seat);
  if (m >= 3 || !seat || k.zug) return false;
  const kosten = Math.round(150 * (m + 1) * (1 + 0.5 * (herrStufe(l) - 1)));
  const not = B.droh > B.staerke * 0.3 || B.fehden.length > 0, lust = snWert(l, 'bauen');
  if (k.gold < kosten * (not ? 1.4 : 3.5 / lust)) return false;
  if (Math.random() > 0.25 * lust * (not ? 2 : 1)) return false;
  k.gold -= kosten; k.mauer = m + 1;
  hsLage(`${hsNameGross(l.id)} lässt die Mauern von ${seat.name} verstärken.`, [l.id], 'info', true, true);
  return true;
}
// Wer sehr reich ist, stiftet: eine Kapelle, ein Spital, Land an ein Kloster. Das bringt Ehre, und kein Schatz liegt ewig
const SN_STIFTUNG = ['eine Kapelle', 'einen Altar', 'ein Spital', 'Glocken für die Kirche', 'Land an ein Kloster', 'eine Brücke'];
function snStiften(l, k) {
  const grenze = 900 + 500 * herrStufe(l), s = hsSite(l.seat);
  if (k.gold < grenze || !s || Math.random() > 0.3 + 0.2 * snW(l, 'gruen')) return false;
  const gabe = Math.round((k.gold - grenze * 0.6) * 0.4);
  k.gold -= gabe;
  herrEhreAendern(l.id, 2);
  // Liegen in seinen Orten Häuser in Trümmern oder sind beschädigt, geht das Gold an Zimmerleute und Dachdecker
  // (dynamics.js); sonst an Kirche, Spital oder Brücke
  const bau = G.stiftungBau ? G.stiftungBau(halterOrte(l.id)) : null;
  if (bau) hsLage(`${hsNameGross(l.id)} stiftet ${gabe} Gold für den Wiederaufbau von ${bau.name}: Zimmerleute und Dachdecker machen sich ans Werk.`, [l.id], 'info', true, true);
  else hsLage(`${hsNameGross(l.id)} stiftet ${SN_STIFTUNG[Math.floor(Math.random() * SN_STIFTUNG.length)]} in ${s.name} (${gabe} Gold).`, [l.id], 'info', true, true);
  return true;
}
// Ein Fest: Gelb gern, und wer Nachbarn für sich gewinnen muss. Geladen sind die, auf die es ankommt.
function snFest(l, k, B) {
  if (G.s.day - (k.fest ?? -99) < 30 || k.zug || k.aufstand) return false;
  const seat = hsSite(l.seat), gelb = snW(l, 'gelb'), kosten = Math.round(60 + 40 * herrStufe(l));
  if (!seat || k.gold < kosten * 2.5) return false;
  if (Math.random() > 0.06 + 0.45 * gelb + (B.droh > B.staerke * 0.5 ? 0.15 : 0)) return false;
  const oben = herrOben(l), wert = (b) => hsMacht(b) + (herrRel(l.id, b.id) < 0 ? 15 : 0) + (oben && oben.id === b.id ? 30 : 0);
  const gaeste = snNachbarn(l).filter((n) => n.d < HS_NAH * 0.6).map((n) => herrById(n.id))
    .filter((b) => snDa(b) && !fehdeZwischen(l.id, b.id) && !herrGefangen(b.id) && !herrKasse(b).zug).sort((a, b) => wert(b) - wert(a)).slice(0, 3);
  if (!gaeste.length) return false;
  k.gold -= kosten; k.fest = G.s.day;
  for (const b of gaeste) herrenRelAendern(l.id, b.id, Math.round((6 + 6 * gelb) * snWert(b, 'fest')));
  herrEhreAendern(l.id, 1);
  const namen = gaeste.map((b) => hsName(b.id));
  hsLage(`${hsNameGross(l.id)} gibt auf ${seat.name} ein Fest; zu Gast ${namen.length === 1 ? 'ist' : 'sind'} ${namen.length > 1 ? `${namen.slice(0, -1).join(', ')} und ${namen[namen.length - 1]}` : namen[0]}.`, [l.id, ...gaeste.map((b) => b.id)], 'info', true, true);
  return true;
}
// Ein Geschenk an einen bedrohlichen Nachbarn, der ihm grollt: Grün und Gelb besänftigen lieber, als zu kämpfen
function snGeschenk(l, k, B) {
  const f = B.feind && herrById(B.feind);
  if (!f || fehdeZwischen(l.id, f.id) || herrRel(l.id, f.id) >= -15 || k.zug) return false;
  if (snW(l, 'gruen') + snW(l, 'gelb') < 0.5 && B.droh < B.staerke) return false;
  const gabe = Math.round(50 + 30 * herrStufe(f));
  if (k.gold < gabe * 2 || Math.random() > 0.5) return false;
  k.gold -= gabe; herrKasse(f).gold += gabe;
  herrenRelAendern(l.id, f.id, Math.round(10 * Math.max(snWert(f, 'geschenk'), snWert(f, 'gold') * 0.8)));
  hsLage(`${hsNameGross(l.id)} schickt ${hsName(f.id)} Geschenke im Wert von ${gabe} Gold, um ${hsEr(f.id, 'ihn', 'sie')} zu besänftigen.`, [l.id, f.id], 'info', true, true);
  snBildM.delete(l.id);
  return true;
}
// Pfand: Wer kein Gold mehr hat und es braucht, verpfändet einen Ort (nicht den Sitz) an einen reichen Nachbarn; mit
// vollem Schatz löst er ihn wieder aus. Blau kauft am liebsten.
function snPfandStand() { const L = lehen(); return L.pfand || (L.pfand = {}); }
const snPfandPreis = (s) => Math.round((abgabeWert(s) || 3) * 45 * difficulty().inc);
function snVerpfaenden(l, k, B) {
  const not = B.fehden.length || (k.ruest || 1) > 1.2 || k.plan;
  if (k.gold >= 25 || !not || hsVasMensch(l.id)) return false;
  const orte = halterOrte(l.id).filter((s) => s.id !== l.seat && !(SHIRES[s.id] && s.type === 'burg'));
  if (!orte.length || halterOrte(l.id).length < 2) return false;
  const s = orte.sort((a, b) => abgabeWert(a) - abgabeWert(b))[0], preis = snPfandPreis(s);
  const feinde = new Set(B.fehden.flatMap((g) => [g, ...hsFreunde(g)]));
  let best = null;
  for (const n of snNachbarn(l)) {
    const c = herrById(n.id);
    if (!snDa(c) || feinde.has(c.id) || fehdeZwischen(l.id, c.id) || hsVasMensch(c.id) || herrRel(l.id, c.id) < 0) continue;
    const kc = herrKasse(c);
    if (kc.gold < preis * 1.5) continue;
    const wert = kc.gold * (1 + snW(c, 'blau'));
    if (!best || wert > best.wert) best = { c, wert };
  }
  if (!best) return false;
  const c = best.c;
  herrKasse(c).gold -= preis; k.gold += preis;
  hsUebergabe(s, c.id);
  snPfandStand()[s.id] = { von: l.id, an: c.id, preis, day: G.s.day };
  hsLage(`${hsNameGross(l.id)} braucht Gold und verpfändet ${s.name} für ${preis} Gold an ${hsName(c.id)}.`, [l.id, c.id]);
  return true;
}
function snAusloesen(l, k) {
  const P = snPfandStand();
  for (const [sid, p] of Object.entries(P)) {
    const s = hsSite(sid);
    if (!s || ortHalter(s) !== p.an) { delete P[sid]; continue; }
    if (p.von !== l.id || k.gold < p.preis * 2.5 || fehdeZwischen(l.id, p.an) || G.s.day - p.day < 24) continue;
    const c = herrById(p.an);
    if (!snDa(c)) { delete P[sid]; continue; }
    const preis = Math.round(p.preis * 1.1);
    k.gold -= preis; herrKasse(c).gold += preis;
    hsUebergabe(s, l.id);
    delete P[sid];
    hsLage(`${hsNameGross(l.id)} löst ${s.name} für ${preis} Gold von ${hsName(c.id)} aus.`, [l.id, c.id], 'info', true);
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- Rat halten
function snDenken(l, D) {
  const k = herrKasse(l), day = G.s.day;
  if (herrGefangen(l.id)) return;
  if (k.plan && k.plan.bis < day && k.plan.art !== 'fehde') k.plan = null;
  let B = snBild(l);
  // Frieden, wo er ihn will und der andere zustimmt
  for (const g of B.fehden.slice()) snFrieden(l, k, g);
  B = snBild(l, true);
  // Eine vorbereitete Fehde ansagen, in der Fehde ziehen
  let tat = snVorbereitet(l, k, D);
  if (!tat) tat = snFeldzug(l, k, B, D);
  B = snBild(l, true);
  // Verbündete oder Schutz suchen, sonst vielleicht eine neue Fehde
  if (!tat) tat = snSchutz(l, k, B) || snBuendnis(l, k, B);
  if (!tat) snEhrgeiz(l, k, B, D);
  B = snBild(l, true);
  snRuesten(l, k, B);
  // Gold: verpfänden, wenn es fehlt; sonst auslösen, bauen, feiern, schenken
  snVerpfaenden(l, k, B) || snAusloesen(l, k) || snBauen(l, k, B) || snGeschenk(l, k, B) || snFest(l, k, B) || snStiften(l, k);
}
export function dailyHerrsinn(D = difficulty()) {
  if (!G.s || !G.world || snGast() || G.s.testfeld) return;
  const day = G.s.day;
  for (const l of herren()) {
    if (!hsWeltlich(l) || herrState(l).dead || (day + snHash(l.id)) % SN_TAKT) continue;
    snDenken(l, D);
  }
  snKoenigsfrieden();
}
G.herrSinnTag = dailyHerrsinn;

// ---------------------------------------------------------------- Dich einbeziehen (je Mensch)
const SN_BITTE_TAGE = 8;
const snIch = () => (G.mp && G.mp.seat ? `p:${G.mp.seat}` : 'spieler');
const snKin = (id) => !!(G.familyKin && G.familyKin(id));
// Wo du zu Hause bist: deine Burg, sonst wo du gerade stehst
function snHeim() { return castleSite() || (G.s.player ? { x: G.s.player.x, y: G.s.player.y } : null); }
// Seine offene Bitte an dich (oder null)
export function herrBitte(id) {
  const p = G.s.hPol && G.s.hPol[id], b = p && p.bitte;
  return b && b.until >= G.s.day && fehdeZwischen(id, b.gegen) ? b : null;
}
export function bitteBlock(id) {
  const b = herrBitte(id);
  if (!b) return 'Diese Bitte gilt nicht mehr.';
  if (herrInFehde(id)) return 'Du liegst selbst mit ihm in Fehde.';
  return fehdeBlock(b.gegen);
}
// Zusagen: Du sagst seinem Feind die Fehde an, er zahlt (beim Gast über den Gastgeber)
export function herrBitteAnnehmen(id) {
  if (bitteBlock(id)) return false;
  const p = herrPol(id), b = p.bitte;
  if (!herrFehdeAnsagen(b.gegen)) return false;
  const gold = Math.max(0, Math.min(b.gold, Math.floor(herrKasse(herrById(id)).gold)));
  if (gold) { G.s.gold += gold; herrWelt({ k: 'kasse', id, gold: -gold, men: 0 }); }
  p.bitte = null;
  changeHerrRel(id, 15, `Du stehst ${hsName(id)} gegen ${hsName(b.gegen)} bei`);
  hsLage(`Du stehst ${hsName(id)} bei und sagst ${hsName(b.gegen)} die Fehde an${gold ? `; ${hsEr(id, 'er', 'sie')} zahlt dir ${gold} Gold` : ''}.`, [id, b.gegen]);
  return true;
}
// Ablehnen: Rot nimmt es übel, Blau rechnet ohnehin nicht mit dir
export function herrBitteAblehnen(id) {
  const p = herrPol(id);
  if (!p.bitte) return false;
  p.bitte = null; p.bitteNein = G.s.day;
  const l = herrById(id);
  changeHerrRel(id, -Math.round(2 + 6 * snW(l, 'rot') + 3 * snW(l, 'gelb')), `Du schlägst ${hsName(id)} den Beistand ab`);
  return true;
}
// Wer bittet: ein Graf in deiner Nähe, der dir wohlgesinnt (oder verbündet, verschwägert, dein Vasall) ist und in einer
// Fehde unterliegt oder schwächer ist. Sein Feind darf nicht dein Verbündeter, Vasall oder Verwandter sein.
function snBitteSuchen(heim, day) {
  const ich = snIch(), eid = allegiance(), riv = eid && FACTIONS[eid] ? FACTIONS[eid].rivals || [] : null;
  let best = null;
  for (const f of G.s.hFehden || []) {
    if (f.b === 'held') continue;
    for (const [a, g] of [[f.a, f.b], [f.b, f.a]]) {
      const l = herrById(a), lg = herrById(g);
      if (!snDa(l) || !snDa(lg) || !hsWeltlich(l) || herrGefangen(a) || herrInFehde(a) || herrInFehde(g)) continue;
      if (herrBund(g) || herrVasallVonDir(g) || snKin(g)) continue;
      const mv = herrMenschVasall(a);
      if (mv && mv !== ich) continue;
      const s = hsSite(l.seat);
      if (!s || hsDist(s, heim) > HS_NAH * 1.2) continue;
      const p = G.s.hPol && G.s.hPol[a];
      if (p && (p.bitte || day - (p.bitteTag ?? -99) < 24 || day - (p.bitteNein ?? -99) < 30)) continue;
      const nah = herrBund(a) || herrVasallVonDir(a) || snKin(a), rel = herrHeldRel(a);
      if (!nah && (rel < 0 || (riv && riv.includes(herrPartei(l))))) continue;
      const lage = snKriegsLage(l, g, f);
      if (lage > 0.3) continue;
      const wert = rel + (nah ? 40 : 0) - lage * 20 - hsDist(s, heim) / 50;
      if (!best || wert > best.wert) best = { l, g, wert };
    }
  }
  return best;
}
export function dailyHerrsinnHeld() {
  if (!G.s || !G.world || G.s.testfeld) return;
  const day = G.s.day, P = G.s.hPol || {};
  for (const [id, p] of Object.entries(P)) {
    if (!p.bitte) continue;
    if (herrBitte(id) && !herrInFehde(id)) continue;
    // Verstrichen, ohne dass du geantwortet hast: Das merkt er sich ein wenig
    if (p.bitte.until < day && fehdeZwischen(id, p.bitte.gegen)) changeHerrRel(id, -3, `Du hast auf die Bitte von ${hsName(id)} nicht geantwortet`);
    p.bitte = null;
  }
  if (day % 3 || Object.values(P).filter((p) => p.bitte).length >= 2) return;
  const heim = snHeim();
  if (!heim) return;
  const w = snBitteSuchen(heim, day);
  if (!w) return;
  const { l, g } = w;
  const rel = herrHeldRel(l.id), nah = herrBund(l.id) || herrVasallVonDir(l.id) || snKin(l.id);
  if (Math.random() > (0.3 + 0.4 * snW(l, 'gelb') + 0.2 * snW(l, 'gruen') - 0.15 * snW(l, 'rot')) * (nah ? 1 : Math.min(1, 0.4 + rel / 40))) return;
  const k = herrKasse(l), lg = herrById(g);
  const gold = Math.max(0, Math.min(Math.floor(k.gold * 0.4), Math.round((40 + 40 * herrStufe(lg)) * (0.7 + 0.6 * snW(l, 'blau') + 0.3 * snW(l, 'gelb')))));
  const p = herrPol(l.id);
  p.bitte = { gegen: g, gold, until: day + SN_BITTE_TAGE };
  p.bitteTag = day;
  const er = hsEr(l.id, 'er', 'sie');
  log(`Ein Bote von ${hsName(l.id)}: ${hsEr(l.id, 'Er', 'Sie')} liegt mit ${hsName(g)} in Fehde und bittet dich um Beistand. Sagst du ${hsName(g)} die Fehde an, ${gold >= 10 ? `zahlt ${er} dir ${gold} Gold` : `wird ${er} es dir nicht vergessen`}. Antworte bis Tag ${p.bitte.until} (Reiter Herren und Lehen).`, 'gold');
}

// ---------------------------------------------------------------- Anzeige (haeuser.js hausText)
const SN_PLAN = {
  ruesten: (p) => (p.gegen ? `rüstet gegen ${hsName(p.gegen)}` : 'rüstet'),
  fehde: (p) => `rüstet und sucht Streit mit ${hsName(p.gegen)}`,
  bund: (p) => `sucht Verbündete gegen ${hsName(p.gegen)}`,
  frieden: (p) => `sucht Frieden mit ${hsName(p.gegen)}`,
};
G.herrPlanText = (l) => {
  const k = l && lehen().h[l.id], p = k && k.plan;
  if (!p || !SN_PLAN[p.art] || (p.bis < G.s.day && p.art !== 'fehde')) return '';
  return SN_PLAN[p.art](p);
};

if (typeof window !== 'undefined') window.__herrsinn = { dailyHerrsinn, snDenken, snBild, snNachbarn, snZugWahl, snFeldzug, snBeistand, snEhrgeiz, snOpfer, snFrieden, snFriedenWille, snBuendnis, snSchutz, snRuesten, snBauen, snFest, snGeschenk, snVerpfaenden, snAusloesen, snStiften, snKoenigsfrieden, snBitteSuchen, dailyHerrsinnHeld, herrBitte, herrBitteAnnehmen, herrBitteAblehnen };

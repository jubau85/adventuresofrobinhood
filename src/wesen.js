// Wesensart der KI aus vier Farben (DESIGN.md, „KI-Grundmodelle nach vier Farbenergien“): extrovertiert (Rot, Gelb)
// gegen introvertiert (Grün, Blau), analytisch (Rot, Blau) gegen gefühlsmäßig (Gelb, Grün). Jede Figur hat eine
// Hauptfarbe (60 bis 80 %), eine Nebenfarbe und selten eine dritte. Jeder Wert ist die nach diesen Anteilen gewichtete
// Summe der Farbwerte, dazu ein kleiner fester Zufall je Person. Die Mischung folgt fest aus der Kennung und einer
// Neigung (Herr, Heerführer, Klasse): Gastgeber und Gäste rechnen dasselbe, und der Spielstand muss sie nur für
// Gefährten und Hauptleute tragen (damit alte Stände ihren Charakter behalten).
//
// Was du davon siehst: erst nur einen Eindruck („wirkt hitzig“), nach einigen Begegnungen, gemeinsamen Schlachten oder
// einem Kundschafter die Farbe als Punkt neben dem Namen, mit den Neigungen in Worten (G.s.kennt).

import { G, log } from './state.js';
import { clamp } from './rng.js';
import { isUnluckyDay } from './reliquien.js';

export const FARB_IDS = ['rot', 'gelb', 'gruen', 'blau'];
export const FARBE_INFO = {
  rot: {
    name: 'Rot', art: 'der Draufgänger', color: '#c8372d', eindruck: 'wirkt hitzig und spricht gern von Schlachten',
    neigung: 'greift auch unterlegen an, hält bis zuletzt und verrät nie; sagt Fehden schnell an und schließt Frieden erst nach einer Niederlage',
    gewinnt: 'Stärke: Ruhm, Siege, ein gewonnener Zweikampf',
  },
  gelb: {
    name: 'Gelb', art: 'der Diplomat', color: '#d6a52a', eindruck: 'redet gern und liebt große Gesten',
    neigung: 'greift bei gutem Omen an und gibt viel auf Zeichen; schließt viele Bündnisse und verrät nur aus Kränkung',
    gewinnt: 'Ehre: Lob, Geschenke, Einladungen, Feste',
  },
  gruen: {
    name: 'Grün', art: 'der Friedfertige', color: '#4a9446', eindruck: 'wirkt sanft und meidet Streit',
    neigung: 'meidet die Schlacht, weicht früh und bietet Frieden an; gibt Forderungen nach und wankt, wenn man ihn bedrängt',
    gewinnt: 'Sicherheit: Schutz, Freundlichkeit, Geduld',
  },
  blau: {
    name: 'Blau', art: 'der Rechner', color: '#3263ad', eindruck: 'wägt jedes Wort',
    neigung: 'kämpft nur mit klarer Übermacht, schont seine Leute und hungert lieber aus; hält Verträge, solange sie sich rechnen',
    gewinnt: 'Vorteil: Gold, Handelsrechte, Land',
  },
};
// Werte je Farbe in der Reihenfolge Rot, Gelb, Grün, Blau
export const WESEN_WERTE = {
  angriff: [0.8, 1.0, 2.0, 1.5],      // greift an ab diesem Kräfteverhältnis
  weicht: [10, 18, 28, 30],           // weicht bei einer Moral unter diesem Wert
  omen: [0.3, 1.0, 0.6, 0.1],         // Gewicht von Omen, Reliquien und Festtagen
  treue: [0.95, 0.75, 0.6, 0.45],     // Bündnistreue
  nachgiebig: [0.1, 0.5, 0.9, 0.2],   // kann nicht Nein sagen
  handel: [0.3, 0.5, 0.5, 1.0],       // Geschick im Handel
  // Bannerführer (banner.js): Ruhmsucht, Kühnheit, Gehorsam
  ruhm: [0.85, 0.68, 0.18, 0.25],
  mut: [0.88, 0.58, 0.22, 0.5],
  zucht: [0.3, 0.32, 0.62, 0.9],
  // Herren (herrpolitik.js, lehen.js): Gewicht der Vorhaben
  krieg: [1.7, 0.9, 0.45, 1.0],
  werben: [1.6, 1.0, 0.8, 0.9],
  bauen: [0.8, 1.0, 1.4, 1.3],
  auftrag: [0.8, 1.4, 1.0, 1.0],
  // Was ihn für dich gewinnt (Faktor auf den Zuwachs im Verhältnis)
  geschenk: [0.6, 1.4, 0.9, 1.0],
  fest: [0.5, 2.0, 0.9, 0.5],
  zweikampf: [2.0, 0.9, 0.3, 0.5],
  schutz: [0.4, 0.7, 2.0, 0.7],
  gold: [0.5, 0.7, 0.8, 1.7],
};
const WERT_IDX = Object.fromEntries(Object.keys(WESEN_WERTE).map((k, i) => [k, i]));

// ---------------------------------------------------------------- Zufall aus der Kennung
function wHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function wRoll(seed, n) {
  let x = (seed + Math.imul(n + 1, 0x9e3779b9)) >>> 0;
  x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b) >>> 0; x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35) >>> 0; x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}
const r2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- Mischung
// basis: [Hauptfarbe, Nebenfarbe] fest, oder Gewichte je Farbe ({ rot: 2, gelb: 1 }), aus denen gewählt wird
export function wesenNeu(key, basis = null) {
  const seed = wHash(String(key));
  const fixed = Array.isArray(basis) ? basis : null, weights = fixed ? null : basis;
  const wf = (f) => (weights ? weights[f] || 0.05 : 1);
  const choose = (excl, n) => {
    const ids = FARB_IDS.filter((f) => !excl.includes(f));
    let r = wRoll(seed, n) * ids.reduce((a, f) => a + wf(f), 0);
    for (const f of ids) { r -= wf(f); if (r <= 0) return f; }
    return ids[ids.length - 1];
  };
  const haupt = fixed ? fixed[0] : choose([], 1);
  const neben = fixed && fixed[1] ? fixed[1] : choose([haupt], 2);
  const dritte = wRoll(seed, 3) < 0.15 ? choose([haupt, neben], 4) : null;
  const h = r2(0.6 + wRoll(seed, 5) * 0.2), d = dritte ? r2(0.05 + wRoll(seed, 6) * 0.07) : 0;
  const w = { rot: 0, gelb: 0, gruen: 0, blau: 0, seed };
  w[haupt] = h; if (dritte) w[dritte] = d; w[neben] = r2(1 - h - d);
  return w;
}
const W_CACHE = new Map();
// Fest aus der Kennung (Herren, Heerführer, Burgvögte): einmal gerechnet, dann gemerkt
export function wesenAus(key, basis = null) {
  let w = W_CACHE.get(key);
  if (!w) { w = wesenNeu(key, basis); W_CACHE.set(key, w); }
  return w;
}
export function wesenAnteil(w, f) { return w ? w[f] || 0 : 0.25; }
export function wesenHaupt(w) { return FARB_IDS.reduce((a, f) => (wesenAnteil(w, f) > wesenAnteil(w, a) ? f : a), 'rot'); }
export function wesenNeben(w) { const h = wesenHaupt(w); return FARB_IDS.filter((f) => f !== h).reduce((a, f) => (wesenAnteil(w, f) > wesenAnteil(w, a) ? f : a), FARB_IDS.find((f) => f !== h)); }
// Ein Wert der Tabelle, nach den Anteilen gewichtet, mit einem kleinen festen Zufall je Person (±5 %)
export function wesenWert(w, k) {
  const t = WESEN_WERTE[k];
  if (!t) return 0;
  if (!w) return (t[0] + t[1] + t[2] + t[3]) / 4;
  const v = w.rot * t[0] + w.gelb * t[1] + w.gruen * t[2] + w.blau * t[3];
  return v * (1 + (wRoll(w.seed || 0, 20 + WERT_IDX[k]) - 0.5) * 0.1);
}
// Extrovertiert (Rot + Gelb) und analytisch (Rot + Blau), je 0 bis 1
export function wesenAussen(w) { return wesenAnteil(w, 'rot') + wesenAnteil(w, 'gelb'); }
export function wesenKopf(w) { return wesenAnteil(w, 'rot') + wesenAnteil(w, 'blau'); }

// ---------------------------------------------------------------- Bannerführer: Züge aus der Farbe und zurück
export function persAusWesen(w) {
  const j = (n) => (wRoll(w.seed || 0, 40 + n) - 0.5) * 0.12;
  return { ruhm: r2(clamp(wesenWert(w, 'ruhm') + j(1), 0, 1)), mut: r2(clamp(wesenWert(w, 'mut') + j(2), 0, 1)), zucht: r2(clamp(wesenWert(w, 'zucht') + j(3), 0, 1)) };
}
// Alte Spielstände: Wer schon Züge hat, bekommt die Farben, die am besten dazu passen
export function wesenAusPers(p, key) {
  const T = WESEN_WERTE, d = FARB_IDS.map((f, i) => [f, Math.hypot(p.ruhm - T.ruhm[i], p.mut - T.mut[i], p.zucht - T.zucht[i])]).sort((a, b) => a[1] - b[1]);
  const h = r2(0.6 + 0.2 * clamp((d[1][1] - d[0][1]) / (d[1][1] + 0.001), 0, 1));
  const w = { rot: 0, gelb: 0, gruen: 0, blau: 0, seed: wHash(String(key)) };
  w[d[0][0]] = h; w[d[1][0]] = r2(1 - h);
  return w;
}
// Neigung nach Herkunft (Klasse): Waldleute eher Rot und Gelb, Bauernsöhne eher Grün, Armbruster aus den Städten eher Blau
const KLASSEN_NEIGUNG = {
  waldlaeufer: { rot: 3, gelb: 3, gruen: 0.6, blau: 0.4 },
  bauer: { rot: 0.5, gelb: 1, gruen: 4, blau: 0.8 },
  armbruster: { rot: 0.8, gelb: 0.6, gruen: 0.6, blau: 3 },
  ritter: { rot: 2.4, gelb: 2, gruen: 0.6, blau: 1.4 },
  reisiger: { rot: 1.6, gelb: 1.2, gruen: 0.8, blau: 1.4 },
  bandit: { rot: 3, gelb: 1.6, gruen: 0.3, blau: 1 },
};
// Gefährten, Hauptleute, Veteranen: am Menschen gemerkt (und gespeichert)
export function unitWesen(u) {
  if (!u) return null;
  if (u.wesen && u.wesen.seed != null) return u.wesen;
  if (u.pers && u.pers.ruhm >= 0 && u.pers.mut >= 0 && u.pers.zucht >= 0) u.wesen = wesenAusPers(u.pers, `u:${u.id}`);
  else u.wesen = wesenNeu(`u:${u.id}:${u.name || ''}`, u.title === 'Söldner' || u.title === 'Werber' ? { rot: 0.8, gelb: 0.8, gruen: 0.6, blau: 3 } : KLASSEN_NEIGUNG[u.cls] || null);
  return u.wesen;
}

// ---------------------------------------------------------------- Omen, Festtage
// Kirchenfeste im Jahr aus 24 Tagen (Frühling 1–6, Sommer 7–12, Herbst 13–18, Winter 19–24); Unglückstage sind 3, 11, 19
const FESTE = { 4: 'Ostern', 7: 'Pfingsten', 9: 'Johannistag', 14: 'Michaelis', 17: 'Martinstag', 22: 'Weihnachten' };
export function festtagName(day = G.s ? G.s.day : 1) { return FESTE[((day - 1) % 24) + 1] || null; }
// Wie die Zeichen heute stehen: −1 (Unglück) bis +1 (Segen)
export function omenLage() {
  if (!G.s) return 0;
  let v = 0;
  const o = G.s.omen;
  if (o && o.until >= G.s.day) v += o.mor / 7;
  if (isUnluckyDay()) v -= 0.6;
  if (festtagName()) v += 0.5;
  return clamp(v, -1, 1);
}
// So viel, wie die Art den Zeichen beimisst
export function omenFuer(w) { return omenLage() * wesenWert(w, 'omen'); }

// ---------------------------------------------------------------- Kennen und Anzeige
const KENNT_VOLL = 3;
export function wesenKennt(key) { return Math.min(KENNT_VOLL, ((G.s && G.s.kennt) || {})[key] || 0); }
export function wesenBekannt(key) { return wesenKennt(key) >= KENNT_VOLL; }
export function wesenName(w) {
  const h = wesenHaupt(w), n = wesenNeben(w), dr = FARB_IDS.find((f) => f !== h && f !== n && wesenAnteil(w, f) > 0);
  return `${FARBE_INFO[h].name} mit ${wesenAnteil(w, n) >= 0.25 ? '' : 'etwas '}${FARBE_INFO[n].name}${dr ? ` und einem Hauch ${FARBE_INFO[dr].name}` : ''}`;
}
// Begegnung, gemeinsame Schlacht, Gespräch: Wer oft genug mit dir zu tun hatte, den durchschaust du
export function wesenLerne(key, n, wer = null, w = null) {
  if (!G.s || !key || !n) return false;
  const k = G.s.kennt || (G.s.kennt = {});
  const before = k[key] || 0;
  if (before >= KENNT_VOLL) return false;
  k[key] = Math.round(Math.min(KENNT_VOLL, before + n) * 100) / 100;
  if (k[key] >= KENNT_VOLL && wer && w) log(`Du durchschaust ${wer}: ${wesenName(w)}, ${FARBE_INFO[wesenHaupt(w)].art}. Für dich gewinnst du ${wer} am ehesten mit ${FARBE_INFO[wesenHaupt(w)].gewinnt.replace(/:.*/, '')}.`, 'info');
  return k[key] >= KENNT_VOLL;
}
// Eine Begegnung zählt höchstens einmal am Tag (Audienz, Gespräch)
export function wesenBegegnung(key, n, wer = null, w = null) {
  if (!G.s) return false;
  const t = G.s.kenntTag || (G.s.kenntTag = {});
  if (t[key] === G.s.day) return false;
  t[key] = G.s.day;
  return wesenLerne(key, n, wer, w);
}
// Nur der erste Eindruck (Anwerben)
export function wesenEindruck(w) { return w ? FARBE_INFO[wesenHaupt(w)].eindruck.replace(/^./, (c) => c.toUpperCase()) : ''; }
export const KUNDSCHAFTER_PREIS = 60;
export function kundschafterBlock(key) {
  if (wesenBekannt(key)) return 'Du kennst ihn schon gut genug.';
  if (!G.s || G.s.gold < KUNDSCHAFTER_PREIS) return `Ein Kundschafter will ${KUNDSCHAFTER_PREIS} Gold.`;
  return null;
}
// Ein Kundschafter hört sich an seinem Hof und in seinem Lager um
export function sendKundschafter(key, wer, w) {
  if (kundschafterBlock(key)) return false;
  G.s.gold -= KUNDSCHAFTER_PREIS;
  wesenLerne(key, KENNT_VOLL, wer, w);
  return true;
}
// Punkt in den Farben (Haupt- und Nebenfarbe), nur wenn du ihn kennst
export function wesenPunkt(w, key, force = false) {
  if (!w || !(force || wesenBekannt(key))) return '';
  const h = wesenHaupt(w), n = wesenNeben(w);
  return `<span class="wdot" style="--a:${FARBE_INFO[h].color};--b:${FARBE_INFO[n].color};--p:${Math.round(wesenAnteil(w, h) * 100)}%" title="${wesenName(w)} · ${FARBE_INFO[h].art}"></span>`;
}
// In Worten: bekannt die Farbe und die Neigungen, sonst nur ein Eindruck
export function wesenText(w, key, opt = {}) {
  if (!w) return '';
  const h = FARBE_INFO[wesenHaupt(w)], n = FARBE_INFO[wesenNeben(w)], er = opt.sie ? 'sie' : 'er';
  if (!(opt.force || wesenBekannt(key))) {
    const k = wesenKennt(key);
    return `${h.eindruck.replace(/^./, (c) => c.toUpperCase())}${k >= 2 ? `, manchmal auch: ${n.eindruck}` : ''}. Mehr erfährst du nach weiteren Begegnungen, gemeinsamen Schlachten oder durch einen Kundschafter.`;
  }
  const [was, wie] = h.gewinnt.split(': ');
  return `${wesenName(w)}, ${h.art}: ${h.neigung}${wesenAnteil(w, wesenNeben(w)) >= 0.3 ? `; vom ${n.name}en hat ${er}: ${n.neigung.split(';')[0]}` : ''}. Gewinnen lässt ${er} sich mit ${was} (${wie}).`;
}

// ---------------------------------------------------------------- Tag für Tag
// Wer dir dient, den lernst du kennen (gut zwei Wochen); an Festtagen läuten die Glocken
export function dailyWesen() {
  if (!G.s) return;
  for (const c of G.s.companions || []) {
    if (c.status === 'anwaerter' || c.status === 'gefangen') continue;
    wesenLerne(`u:${c.id}`, 0.2, c.name, unitWesen(c));
  }
  const fest = festtagName();
  if (fest) log(`Heute ist ${fest}. Die Glocken läuten; wer heute kämpft, glaubt Gott auf seiner Seite. Wer viel auf Zeichen gibt, wagt heute mehr.`, 'info');
}

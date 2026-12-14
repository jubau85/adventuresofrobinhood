// Sprache des Spiels (W41, W43): Deutsch, Polnisch oder Englisch. Gespielt, gerechnet und gespeichert wird immer auf Deutsch; übersetzt
// wird erst dort, wo Text auf den Bildschirm kommt: Textknoten und Tooltips der Seite (ein MutationObserver fängt jede
// neue oder geänderte Zeile), Text auf den Zeichenflächen (fillText/measureText), Rückfragen (confirm/alert/prompt) und
// der Fenstertitel. So bleiben Spielstände und Mehrspieler-Meldungen sprachneutral, und die Sprache lässt sich jederzeit
// umschalten.
//
// Die Tabellen (sprache_pl.js, sprache_en.js) sind nach dem deutschen Text geschlüsselt, mit {} für eingesetzte Werte:
//   'Du gewinnst das Turnier von {}! …': 'Wygrywasz turniej w {1}! …'
// In der Übersetzung stehen {1}, {2} … für den ersten, zweiten … Wert (die Reihenfolge darf sich ändern); ein bloßes {}
// nimmt die Werte der Reihe nach. Eingesetzte Werte werden ihrerseits übersetzt, wenn sie als ganzer Eintrag in der
// Tabelle stehen (Warennamen, Ortsarten …). Was fehlt, bleibt deutsch.
//
// Welche Sprache: die im Menü gewählte (Optionen → Sprache), sonst die beim Setup gewählte (desktop: sprache.txt im
// Programmordner, siehe desktop/installer/setup.nsi), sonst die Sprache von Windows bzw. des Browsers. Englisch gilt
// von selbst nur in der Desktop-App, wenn Windows weder deutsch noch polnisch eingestellt ist; im Browser bleibt es dann
// Deutsch (so laufen auch die Proben, deren Browser englisch eingestellt ist, weiter auf Deutsch).

import { opts, setOpt } from './optionen.js';
import { PL_TEXTE } from './sprache_pl.js';
import { EN_TEXTE } from './sprache_en.js';

export const SPRACHEN = [
  ['auto', 'Auto', 'wie beim Setup gewählt, sonst die Sprache von Windows'],
  ['de', 'Deutsch', 'Deutsch'],
  ['pl', 'Polski', 'Polski'],
  ['en', 'English', 'English'],
];
const SP_TABELLEN = { pl: PL_TEXTE, en: EN_TEXTE };
const SP_CODES = ['de', 'pl', 'en'];
// Name der Sprache in ihrer eigenen Sprache (Anzeige „Auto (…)“)
export function spracheName(l = sprache()) { return (SPRACHEN.find(([v]) => v === l) || SPRACHEN[1])[1]; }

let spAktiv = 'de', spIndex = null, spCache = new Map(), spBeobachter = null, spAn = false;
const spOrig = new WeakMap(), spGesetzt = new WeakMap(), spKnoten = new Set();

// Beim Setup gewählte Sprache (Desktop-App) und die Sprache des Systems
function spSetup() {
  try {
    const i = typeof window !== 'undefined' && window.ritterDesktop && window.ritterDesktop.info ? window.ritterDesktop.info() : null;
    if (i && SP_CODES.includes(i.sprache)) return i.sprache;
  } catch (e) { /* ohne Desktop */ }
  return null;
}
function spSystem() {
  let l = typeof navigator !== 'undefined' ? [...(navigator.languages || []), navigator.language || ''] : [], desk = false;
  try {
    const i = typeof window !== 'undefined' && window.ritterDesktop && window.ritterDesktop.info ? window.ritterDesktop.info() : null;
    if (i && Array.isArray(i.systemSprachen) && i.systemSprachen.length) { l = i.systemSprachen.map(String); desk = true; }
  } catch (e) { /* ohne Desktop */ }
  const deVorn = l.slice(0, 1).some((x) => /^de\b/i.test(String(x)));
  if (l.some((x) => /^pl\b/i.test(String(x))) && !deVorn) return 'pl';
  // W43: Ein Windows in einer anderen Sprache (Englisch, Französisch …) bekommt die englische Fassung
  return desk && !deVorn && !l.some((x) => /^de\b/i.test(String(x))) ? 'en' : 'de';
}
// Die eingestellte Sprache: 'de', 'pl' oder 'en'
export function spracheWahl() { const v = opts().sprache; return SP_CODES.includes(v) ? v : 'auto'; }
export function sprache() {
  const v = spracheWahl();
  if (v !== 'auto') return v;
  return spSetup() || spSystem();
}
export function spracheIstDeutsch() { return spAktiv === 'de'; }
// Zahlen in der Schreibweise der Sprache (W43): Englisch 1,200 und 1.5, sonst wie bisher 1.200 und 1,5
export function spLocale() { return spAktiv === 'en' ? 'en-GB' : 'de-DE'; }
export function spTausend(n) { return Math.round(n).toLocaleString(spLocale()); }
export function spKomma(x) { const t = String(x); return spAktiv === 'en' ? t : t.replace('.', ','); }

// ---------------------------------------------------------------- Tabelle
// Einträge ohne {} werden direkt nachgeschlagen; Einträge mit {} werden zu Mustern, sortiert nach ihrem ersten festen
// Wortanfang (damit nicht jedes Muster für jede Zeile geprüft wird)
const spNorm = (s) => s.replace(/\s+/g, ' ').trim();
function spBauen(tab) {
  const exakt = new Map(), nachKopf = new Map(), offen = [];
  for (const [k0, v] of Object.entries(tab || {})) {
    if (typeof v !== 'string' || !v) continue;
    const k = spNorm(k0).replace(/\{[a-zA-Z_]\w*\}/g, '{}');
    if (!k.includes('{}')) { exakt.set(k, v); continue; }
    neuMuster(k, v);
  }
  function neuMuster(k, v, zusatz = false) {
    const teile = k.split('{}');
    if (teile.every((t) => !t.trim())) return;
    const esc = teile.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const re = new RegExp(`^${esc.join('(.*?)')}$`, 's');
    // „{} {} von dir ab.“ (Gruppe + Verb), „{} {} {} an!“: Werte nur durch Leerzeichen getrennt, da gibt es mehrere Schnitte.
    // Solche Läufe fängt ein grobes Muster als ein Stück; spMuster probiert die Schnitte an den Leerzeichen durch.
    // Auch Werte ganz ohne Trenner („Der {}{} beginnt.“: „Frühling“ + „ des Jahres 1195“) bilden einen Lauf.
    const laeufe = [], trenn = [];
    for (let i = 1, k = 1, tr = []; i < teile.length; i++) {
      if (i < teile.length - 1 && /^\s*$/.test(teile[i])) { k++; tr.push(teile[i]); } else { laeufe.push(k); trenn.push(tr); k = 1; tr = []; }
    }
    let grob = null;
    if (laeufe.some((k) => k > 1)) {
      let src = esc[0], j = 1;
      for (const k of laeufe) { src += `(.*?)${esc[j + k - 1]}`; j += k; }
      grob = new RegExp(`^${src}$`, 's');
    }
    const lang = teile.reduce((a, t) => (t.length > a.length ? t : a), '');
    // Ein kurzes Bruchstück ohne Satzzeichen („Der Steuereintreiber der {}“) nimmt keinen ganzen Satz als Wert
    const frag = teile.join('').length <= 40 && !/[.!?:;„“]/.test(teile.join(''));
    const m = { re, grob, laeufe, trenn, frag, v, lang, n: teile.length - 1, festLen: teile.join('').length, zusatz };
    const kopf = teile[0].slice(0, 3);
    if (kopf.length === 3) { if (!nachKopf.has(kopf)) nachKopf.set(kopf, []); nachKopf.get(kopf).push(m); } else offen.push(m);
  }
  // Gespräche (Kampagne, Zwischenszenen) zeigt das Spiel Zeile für Zeile, Sprecher und Rede getrennt; die Tabelle hat
  // sie als ganzen Absatz. Darum werden solche Einträge an den Anführungszeichen in Stücke zerlegt (spZerlegen).
  // Stücke mit Werten („Der Schulze von {} kommt …“) werden selbst Muster (W43)
  const zMuster = [];
  for (const [k0, v] of Object.entries(tab || {})) if (typeof v === 'string' && k0.includes('„')) spZerlegen(spNorm(k0).replace(/\{[a-zA-Z_]\w*\}/g, '{}'), v, exakt, zMuster);
  for (const [k, v] of zMuster) neuMuster(k, v);
  // „{}Die Kopfleiste“ / „Text.{}“: davor oder dahinter steht im Spiel eine eigene Marke (Symbol, Zusatz), der Textknoten
  // selbst hat den Wert nicht. Der Kern gilt darum auch allein.
  for (const [k0, v] of Object.entries(tab || {})) {
    if (typeof v !== 'string') continue;
    const k = spNorm(k0).replace(/\{[a-zA-Z_]\w*\}/g, '{}');
    if ((k.match(/\{\}/g) || []).length !== 1) continue;
    let kern = null, w = null;
    if (k.startsWith('{}') && /^\{1\}/.test(v)) { kern = k.slice(2).trim(); w = v.slice(3).trim(); } else if (k.endsWith('{}') && /\{1\}$/.test(v)) { kern = k.slice(0, -2).trim(); w = v.slice(0, -3).trim(); }
    if (kern && w && kern.length > 3 && /[A-Za-zÄÖÜäöüß]{3}/.test(kern) && !exakt.has(kern)) exakt.set(kern, w);
  }
  // „Brunnenschacht in der Kreuzmauer, mit Bleirohr bis in die Geschosse“, „Edwin, Knappe ab 12“: Der Code hängt einen
  // Zusatz mit Komma, Semikolon, Doppelpunkt oder „·“ an einen Wert, die Tabelle hat den Zusatz allein („, Knappe ab {}“).
  // Daraus wird ein Muster „{}, Knappe ab {}“; es gilt nur, wenn auch der Wert davor übersetzt ist (zusatz, spMuster) (F22)
  const schon = new Set(Object.keys(tab || {}).map((k0) => spNorm(k0).replace(/\{[a-zA-Z_]\w*\}/g, '{}')));
  for (const [k0, v] of Object.entries(tab || {})) {
    if (typeof v !== 'string' || !v) continue;
    const k = spNorm(k0).replace(/\{[a-zA-Z_]\w*\}/g, '{}'), m = k.match(/^([,;:·–])\s(.+)$/s);
    if (!m || m[2].replace(/\{\}/g, '').replace(/[^A-Za-zÄÖÜäöüß]/g, '').length < 8) continue;
    const eng = m[1] !== '·' && m[1] !== '–', neu = `{}${eng ? '' : ' '}${k}`;
    if (schon.has(neu)) continue;
    let w = spNorm(v), i = 0;
    if (/\{\}/.test(w)) w = w.replace(/\{\}/g, () => `{${++i}}`);
    w = w.replace(/\{(-?)(\d+)\}/g, (all, neg, d) => `{${neg}${Number(d) + 1}}`);
    if (!/^[,;:·–]/.test(w)) w = `${m[1]} ${w}`;
    neuMuster(neu, `{1}${/^[,;:]/.test(w) ? '' : ' '}${w}`, true);
  }
  // Längere feste Teile zuerst: das genaueste Muster gewinnt
  for (const l of nachKopf.values()) l.sort((a, b) => b.festLen - a.festLen);
  offen.sort((a, b) => b.festLen - a.festLen);
  return { exakt, nachKopf, offen };
}
// „Erzählung. Sprecher: „Rede“ Sprecher 2: „Rede““ → Paare für Erzählung, Sprecher und jede Rede. Nur wenn deutscher und
// übersetzter Absatz gleich gebaut sind (gleich viele Reden, Längen passen), sonst bleibt der Eintrag ungeteilt.
// Übersetzt: polnisch „…”, englisch “…” (W43)
const spRede = (r) => (spAktiv === 'en' ? `“${r}”` : `„${r}”`);
const SP_REDE_DE = /„([^“”„]*)[“”]/, SP_REDE_X = /[„“]([^“”„"]*)[”“"]/;
function spSpalten(text, re, marken) {
  const teile = [];
  let rest = text;
  for (let m = re.exec(rest); m; m = re.exec(rest)) {
    teile.push(rest.slice(0, m.index), m[1]);
    if (marken) marken.push([m[0].charAt(0), m[0].slice(-1)]);
    rest = rest.slice(m.index + m[0].length);
  }
  teile.push(rest);
  return teile;
}
// Ein Stück zwischen zwei Reden: Erzählung, dann der Kopf vor dem Doppelpunkt („Godric“, „Robert lacht“)
function spKopf(t) {
  const s = t.trim();
  let m = s.match(/^(.*[.!?…])\s+([^.!?…:]{1,60}):$/s);
  if (m) return { erz: m[1].trim(), kopf: m[2].trim() };
  m = s.match(/^([^.!?…:]{1,60}):$/);
  if (m) return { erz: '', kopf: m[1].trim() };
  return { erz: s, kopf: '' };
}
// Mit Werten (W43): ein Stück mit {} wird ein Muster (muster), die Nummern seiner Werte zählen ab dem Stück. Dazu die
// ganze Zeile „Kopf: „Rede““, wenn der Kopf für die Gesprächszeile zu lang ist („Der Schulze von {} kommt …, die Mütze
// in der Hand: „Herr, …““)
function spZerlegen(de, x, exakt, muster) {
  const zahl = (t) => (t.match(/\{\}/g) || []).length;
  if (de.includes('{}')) {
    if (!muster || (/\{-?\d+\}/.test(x) && x.includes('{}'))) return;
    let n = 0;
    x = x.replace(/\{\}/g, () => `{${++n}}`);
  } else if (/\{-?\d*\}/.test(x)) return;
  const ma = [], mb = [];
  const a = spSpalten(de, SP_REDE_DE, ma), b = spSpalten(spNorm(x), SP_REDE_X, mb);
  if (a.length < 3 || a.length !== b.length) return;
  const paare = [];
  const passt = (p, q) => { const l1 = p.length, l2 = q.length; return !l1 === !l2 && (!l1 || (l2 / l1 > 0.35 && l2 / l1 < 2.8) || Math.abs(l2 - l1) < 12); };
  let vor = 0;
  for (let i = 0; i < a.length; i++) {
    if (i % 2) {
      const p = a[i].trim(), q = b[i].trim();
      if (!passt(p, q)) return;
      if (p) paare.push([p, q, vor]);
      const kp = a[i - 1].trim(), kq = b[i - 1].trim(), r = (i - 1) / 2;
      if (p && kp.length > 40 && kp.endsWith(':') && kq.endsWith(':')) paare.push([`${kp} ${ma[r][0]}${p}${ma[r][1]}`, `${kq} ${mb[r][0]}${q}${mb[r][1]}`, vor - zahl(a[i - 1])]);
      vor += zahl(a[i]);
      continue;
    }
    let p = spKopf(a[i]), q = spKopf(b[i]);
    // Ein Kopf nur auf einer Seite (der deutsche ist über 60 Zeichen lang): beide als Erzählung nehmen
    if (!!p.kopf !== !!q.kopf) { p = { erz: a[i].trim(), kopf: '' }; q = { erz: b[i].trim(), kopf: '' }; }
    if (!passt(p.erz, q.erz)) return;
    if (p.erz && /[A-Za-zÄÖÜäöüß]/.test(p.erz)) paare.push([p.erz.replace(/^[,;]\s*/, ''), q.erz.replace(/^[,;]\s*/, ''), vor]);
    if (p.kopf) {
      const vk = vor + zahl(p.erz);
      paare.push([p.kopf, q.kopf, vk]);
      // „Godric, dein alter Vogt“: die Zwischenszene zeigt den Zusatz hinter dem Komma für sich
      const kz = p.kopf.indexOf(', '), qz = q.kopf.indexOf(', ');
      if (kz > 0 && qz > 0) paare.push([p.kopf.slice(kz + 2), q.kopf.slice(qz + 2), vk + zahl(p.kopf.slice(0, kz))]);
    }
    vor += zahl(a[i]);
  }
  for (const [p, q, ab] of paare) {
    if (!p || !q) continue;
    if (!p.includes('{}')) { if (!/\{-?\d*\}/.test(q) && !exakt.has(p)) exakt.set(p, q); continue; }
    // ein Muster braucht genug festen Text („{}!“ allein passte auf jede Zeile)
    if (p.replace(/\{\}/g, '').replace(/[^A-Za-zÄÖÜäöüß]/g, '').length < 10) continue;
    const k = zahl(p);
    let ok = true;
    const q2 = q.replace(/\{(-?)(\d+)\}/g, (all, neg, d) => { const j = Number(d) - ab; if (j < 1 || j > k) ok = false; return `{${neg}${j}}`; });
    if (ok) muster.push([p, q2]);
  }
}
// {-n} in der Übersetzung: Wert n wird verbraucht, aber nicht gezeigt (ein deutsches Füllwort wie „dem“/„der“ vor einem Fluss)
function spEinsetzen(v, werte) {
  let i = 0;
  // Ein Wert, mit dem ein neuer Satz beginnt („… pada! {2} płaci …“), fängt groß an („Książę John“)
  return v.replace(/\{-\d+\}/g, '').replace(/\{(\d*)\}/g, (all, n, off, str) => {
    const w = n ? werte[Number(n) - 1] : werte[i++];
    if (w === undefined) return all;
    const vor = str.slice(0, off);
    if (/[.!?]$/.test(vor) && /^\s+\S/.test(w)) return w.replace(/^(\s+)(.*)$/su, (x, ws, rest) => ws + spGross(rest));
    return /[.!?]\s+$/.test(vor) ? spGross(w) : w;
  });
}
// Die möglichen Wertefolgen eines Musters für s: eine (gewöhnlich), oder bei Läufen „{} {}“ jeder Schnitt an Leerzeichen
function spSchnitte(m, s) {
  if (!m.grob) { const r = m.re.exec(s); return r ? [r.slice(1)] : []; }
  const r = m.grob.exec(s);
  if (!r) return [];
  let folgen = [[]];
  for (let li = 0; li < m.laeufe.length; li++) {
    const k = m.laeufe[li], txt = r[li + 1], sep = m.trenn[li];
    if (k === 1) { folgen = folgen.map((f) => [...f, txt]); continue; }
    const teil = [];
    // k Stücke: bei einem Leerzeichen als Trenner nicht leer und am Leerzeichen geschnitten; ohne Trenner vor einem
    // Leerzeichen oder Satzzeichen, auch leer (ein weggelassener Zusatz). Der erste Schnitt ist der alte (alles hinten).
    const gehe = (ab, idx, acc) => {
      if (teil.length + folgen.length > 120) return;
      if (idx === k - 1) { if (ab < txt.length || !sep[idx - 1]) teil.push([...acc, txt.slice(ab)]); return; }
      const leer = !sep[idx];
      for (let c = ab; c <= txt.length; c++) {
        if (leer) { if (c === ab || c === txt.length || /[\s,(;:]/.test(txt[c])) gehe(c, idx + 1, [...acc, txt.slice(ab, c)]); }
        else if (c > ab && txt[c] === ' ') gehe(c + 1, idx + 1, [...acc, txt.slice(ab, c)]);
      }
    };
    gehe(0, 0, []);
    if (!teil.length) { const r2 = m.re.exec(s); return r2 ? [r2.slice(1)] : []; }
    folgen = folgen.flatMap((f) => teil.map((t) => [...f, ...t]));
    if (folgen.length > 120) folgen = folgen.slice(0, 120);
  }
  return folgen;
}
// Woran man deutschen Text erkennt: Umlaute oder häufige kleine Wörter (nicht in Englisch oder Polnisch)
const SP_DEUTSCH = /[äöüßÄÖÜ]|(?<!\p{L})(und|der|die|das|den|dem|des|ein|eine|einen|einem|einer|ist|sind|wird|werden|wurde|nicht|mit|von|vor|zu|auf|aus|bei|nach|sich|sein|seine|seinen|ihr|ihre|hat|haben|im|am|zum|zur|als|noch|schon|auch|nur|er|sie|ihn|ihm|kein|keine|dich|dir|euch|wenn|dass|oder|aber|doch|hier|dort)(?!\p{L})/u;
// Ob das zuletzt getroffene Muster mit einem Wert beginnt („{1} jest rycerzem!“): dann kann die Zeile klein anfangen
let spMusterVorn = false;
// Wie viel deutscher Text die letzte Übersetzung wirklich abgedeckt hat (Einträge, feste Teile der Muster, Titel und
// Namen; nicht: Werte, die nur durchgereicht werden). spMuster wählt damit unter mehreren Schnitten.
let spDeckung = 0, spMusterDeck = 0;
function spMuster(s, ix, tiefe, streng = false) {
  // Das erste passende Muster, das alle Werte übersetzt (oder Namen und Zahlen durchreicht), gilt. Lässt es einen Wert
  // deutsch, darf ein späteres die Zeile ganz übersetzen („Prinz John: Henry dient an seinem Hof als Page (Verhältnis
  // +15)“: „{}: {} (Verhältnis {}{})“ statt „{} dient an seinem Hof als {}“ über alles); gibt es keins, bleibt das erste
  let erst = null;
  const probe = (list) => {
    for (const m of list) {
      if (m.lang && !s.includes(m.lang)) continue;
      if (streng && m.festLen * 2 < s.length) continue;
      let best = null;
      for (const roh of spSchnitte(m, s)) {
        // … und keine Aufzählung („+20 Gold, 5 Abgaben …, 2“ in „{} Rationen gegessen{}“, „Mauer … · Bergfried für 16“ in „{} Mann“)
        // Ein Zusatz, der mit dem Komma beginnt („(seit Tag {}{})“ mit „3“ und „, von dir angesagt“), ist keine Aufzählung
        if (m.frag && roh.some((w) => /\p{Ll}[.!?]$|[!?](\s|$)|\.\s+\p{Lu}|,\s| [·|] /u.test(w.replace(/^[,;]\s/, '')))) continue;
        // Werte zwei Ebenen tief übersetzen: „Die Krone in Winchester: … {} England …“ setzt einen ganzen Satz ein, der
        // selbst wieder ein Eintrag ist; „… gehalten! … {} Die Schranken …“ setzt „Es reiten {}.“ mit einer Namensliste ein
        let deck = 0;
        // Ein Muster mit nur einem Wert („Kriegsnachricht: {}“, „{} zu Hilfe und stellt“) rahmt nur ein: keine neue Ebene
        const tz = m.n === 1 ? Math.max(tiefe, 1) : tiefe + 1;
        const werte = roh.map((w) => { if (tz > 2) return w; const x = spZeile(w, tz); deck += spDeckung; return x; });
        // Ein Muster mit wenig festem Text („Ein {}“, „{} Gold, {} Holz{}“) gilt nicht, wenn es nur deutsche Satzteile
        // einrahmen würde, die selbst unübersetzt bleiben (zwei ganze kleingeschriebene Wörter: „wird vor“, nicht „Philip fitz“).
        // Nur bei deutschem Text: eine Wappenbeschreibung kommt schon übersetzt („W polu czerwonym lew złoty“, wappen.js)
        if (m.festLen * 2 < s.length && roh.some((w, i) => w === werte[i] && w.length > 24 && /(?<!\p{L})[a-zäöüß]{3,} [a-zäöüß]{3,}/u.test(w) && SP_DEUTSCH.test(w))) continue;
        // der Schnitt, bei dem am meisten Text übersetzt wird
        if (!best || deck > best.n) best = { werte, n: deck, roh };
      }
      if (!best) continue;
      const k = { m, best };
      if (best.roh.every((w, i) => best.werte[i] !== w || !/\p{L}{2}/u.test(w) || spNamensartig(w.trim()))) return k;
      if (!erst && !m.zusatz) erst = k;
    }
    return null;
  };
  const k = probe(ix.nachKopf.get(s.slice(0, 3)) || []) ?? probe(ix.offen) ?? erst;
  if (!k) return null;
  spMusterVorn = /^\{\d*\}/.test(k.m.v.replace(/\{-\d+\}/g, ''));
  spMusterDeck = k.m.festLen + k.best.n;
  return spEinsetzen(k.m.v, k.best.werte).replace(/(\S) {2,}(?=\S)/g, '$1 ');
}
const spGross = (t) => (/^\p{Ll}/u.test(t) ? t.charAt(0).toLocaleUpperCase() + t.slice(1) : t);
// „Sheriff Robert Besant“, „Bischof Hugh of Lincoln“: der Titel wird übersetzt (klein, wie mitten im Satz), der Name
// bleibt. Nur wenn der Rest wie ein Name aussieht (große Anfänge, Namenswörtchen, Ordnungszahl), nie bei einem Satz.
const SP_TITEL = /^(Graf|Gräfin|Herzog|Herzogin|Markgraf|Pfalzgraf|Landgraf|Vizegraf|Burggraf|Fürst|Fürstin|Herr|Herrin|Ban|König|Königin|Kaiser|Kaiserin|Prinz|Prinzessin|Jarl|Dauphin|Richter|Erzbischof|Bischof|Abt|Äbtissin|Fürstabt|Fürstäbtissin|Prior|Priorin|Meister|Kalif|Emir|Wali|Sayyid|Sheriff|Patriarch|Papst|Ritter|Kastellan|Vogt) (\p{Lu}.*)$/u;
const SP_NAMENSWORT = /^(?:\p{Lu}[\p{L}’'.-]*|de|del|della|di|da|du|des|le|la|of|fitz|von|van|der|den|ten|af|al|el|ibn|bin|ben|ab|ap|d’\p{L}+|[IVX]+\.?)$/u;
const spNamensartig = (x) => x.split(' ').every((w) => SP_NAMENSWORT.test(w));
function spTitelName(x) {
  const m = x.match(SP_TITEL);
  if (!m || !spNamensartig(m[2])) return null;
  const t = spIndex.exakt.get(`Titel ${m[1]}`) ?? spIndex.exakt.get(m[1]);
  // Ein Beiname mit Artikel („Kazimierz der Gerechte“) hat seine eigene Übersetzung („Kazimierz Sprawiedliwy“)
  const n = / (der|die|das) /.test(m[2]) ? spIndex.exakt.get(m[2]) ?? m[2] : m[2];
  // Polnisch klein („król Ryszard“), Englisch groß („King Richard“)
  return t ? `${spAktiv === 'en' ? t.charAt(0).toLocaleUpperCase() : t.charAt(0).toLocaleLowerCase()}${t.slice(1)} ${n}` : null;
}
// „Edric aus Preston“ (Verurteilte, justice.js vuName): Vorname und Herkunftsort bleiben, nur „aus“ wird übersetzt
// („of“, „z“). Nur wenn beides wie ein Name aussieht und der Vorname kein Wort des Wörterbuchs ist („Brot aus Getreide“)
function spHerkunft(x, ix) {
  const m = x.match(/^(\p{Lu}[\p{Ll}’'-]+) aus (\p{Lu}.*)$/u), aus = ix.exakt.get('aus (Herkunft)');
  if (!m || !aus || !spNamensartig(m[2]) || ix.exakt.has(m[1]) || ix.exakt.has(m[2])) return null;
  return `${m[1]} ${aus} ${m[2]}`;
}
// Artikel vor einem übersetzten Wort: englisch „the“/„a(n)“, polnisch keiner. Klein, wie mitten im Satz, wenn die
// Übersetzung ein Begriff ist („Rammbock“: „the battering ram“, „taran“); Völker und Parteien („die Normannen“: „the
// Normans“, „Normanowie“) und Namen bleiben groß
const SP_VOLK = /^(Sachsen|Normannen|Kirche|Gilde|Waldleute|Franzosen|Schotten|Iren|Kaiserliche|Welfen|Dänen|Krakauer|Großpolen|Balten|Holländer|Brabanter|Schweden|Birkebeiner|Babenberger|Ungarn|Zähringer|Savoyer|Lombarden|Venezianer|Sizilianer|Kastilier|Leonesen|Aragonesen|Navarresen|Portugiesen|Almohaden|Engländer|Waliser|Normannische|Krone|König|Königin|Kaiser|Papst|Prinz|Herzog|Graf)\b/u;
function spArtikel(art, de, r) {
  const begriff = !SP_VOLK.test(de) && /^\p{Lu}\p{Ll}*(?: \p{Ll}|$)/u.test(r) && !/ \p{Lu}/u.test(r);
  let w = begriff ? r.charAt(0).toLocaleLowerCase() + r.slice(1) : r;
  if (spAktiv === 'en' && !/^(the|a|an) /i.test(w)) w = `${/^[Ee]in/.test(art) ? (/^[aeiouAEIOU]/.test(w) ? 'an' : 'a') : 'the'} ${w}`;
  return /^\p{Lu}/u.test(art) ? spGross(w) : w;
}
// Namenslisten „Graf A, Graf B und Sheriff C“: jedes Stück für sich, „und“ in der Zielsprache. Nur wenn jedes Stück
// übersetzt ist oder ein bloßer Name, damit kein deutscher Satzteil stehen bleibt (null sonst)
function spListe(x) {
  const m = x.match(/^(.+) und ([^,]+)$/), und = spIndex.exakt.get('und');
  if (!m || !und) return null;
  const teile = [...m[1].split(', '), m[2]];
  if (teile.length > 12 || teile.some((p) => !p || p.length > 60 || /[.!?:;„“]/.test(p) || p.split('(').length !== p.split(')').length)) return null;
  const neu = teile.map((p) => spZeile(p, 3));
  if (neu.some((p, i) => p === teile[i] && !spNamensartig(p.trim()))) return null;
  return `${neu.slice(0, -1).map((p) => p.trim()).join(', ')} ${und} ${neu[neu.length - 1].trim()}`;
}
// „Marktgeld +0“, „Sold −4“, „Angriff 4“: Name übersetzen, Zahl bleibt (null, wenn der Name keine Übersetzung hat)
function spMitZahl(x) {
  const m = x.match(/^(.*?[^\d\s+−:-])(:?\s*[+−-]?\d[\d.,/]*\s*%?)$/);
  if (!m || /[·;]/.test(m[1])) return null;
  const h = spZeile(m[1], 1);
  return h !== m[1] ? h + m[2] : null;
}
// Aufzählungen „Waffe · Angriff 4 · Reichweite 6“, „Pacht +20; Sold −4“ und „Dänen, Lombarden, Sizilianer“: jedes Stück für
// sich (null, wenn kein Stück eine Übersetzung hat)
function spAufzaehlung(kern) {
  // „ | “ trennt die Banner eines fremden Heeres im Tooltip der Schlachtleiste (F19)
  for (const sep of [' | ', ' · ', '; ', ', ']) {
    if (!kern.includes(sep)) continue;
    const teile = kern.split(sep);
    // Stücke mit Satzgrenzen sind keine Aufzählung (dafür ist der Satz-Rückfall da)
    if (teile.some((x) => /[.!?]\s/.test(x))) continue;
    if (sep === ', ' && (teile.length > 16 || teile.some((x) => (x.length > 40 && !/^[^()]+ \([^()]*→[^()]*\)$/.test(x)) || /[.!?:;„“]/.test(x)))) continue;
    const stueck = (x) => {
      const r = spZeile(x, 1);
      if (r !== x) return r;
      const z = spMitZahl(x);
      if (z != null) return z;
      if (sep === ', ') return x;
      return spTitelStueck(x) ?? spAufzaehlung(x) ?? x;
    };
    const neu = teile.map(stueck);
    if (neu.some((x, i) => x !== teile[i])) return neu.map((x) => x.trim()).join(sep);
  }
  return null;
}
// Ein Stück „Kopf: Wert“ ohne eigenen Eintrag („Banner von Hauptmann Odo: kühn, gehorsam“, „Das fremde Heer: Fußvolk 1:
// 11, Linie, stellt sich auf“): Kopf und Wert je für sich, der Wert auch selbst wieder als „Kopf: Wert“. Nur wenn der
// Kopf übersetzt ist oder ein Name und der Wert übersetzt ist oder nur eine Zahl (null sonst) (F19)
function spTitelStueck(x) {
  const m = x.match(/^([^:„“]{1,60}):\s+([^„“]+)$/);
  if (!m) return null;
  let k = spZeile(m[1], 1);
  if (k === m[1]) k = spMitZahl(m[1]) ?? k;
  if (k === m[1] && !spNamensartig(m[1].trim())) return null;
  let w = spZeile(m[2], 1);
  if (w === m[2]) w = spMitZahl(m[2]) ?? spTitelStueck(m[2]) ?? w;
  return w !== m[2] || /^[\d\s.,%/:+−-]+$/.test(m[2]) ? `${k.trim()}: ${w.trim()}` : null;
}
// Eine Zeile (ohne Zeilenumbruch) übersetzen; Leerraum davor und danach bleibt. streng: nur ganze Treffer (Tabelle,
// Muster, Gesprächszeile), keine Teilübersetzung über Aufzählungen und Sätze (für zusammengesetzte Absätze, spGruppe)
function spZeile(s, tiefe = 0, streng = false) {
  const kern = spNorm(s);
  if (!kern || !/[A-Za-zÄÖÜäöüß]/.test(kern)) { spDeckung = 0; return s; }
  const ix = spIndex;
  let t = ix.exakt.get(kern), vorn = false, deck = kern.length;
  // „Ein Komet mit feurigem Schweif steht am Himmel.“: der Eintrag steht ohne Punkt (die Vorlage setzt ihn dahinter)
  if (t === undefined && /[^.][.!]$/.test(kern)) { const o = ix.exakt.get(kern.slice(0, -1)); if (o !== undefined && !/[.!?]$/.test(o)) t = o + kern.slice(-1); }
  // „Wirkt sanft und meidet Streit“ (der Code macht den Anfang groß): der Eintrag steht klein („wirkt sanft …“) (F19)
  if (t === undefined && /^\p{Lu}\p{Ll}/u.test(kern)) {
    const o = ix.exakt.get(kern.charAt(0).toLocaleLowerCase() + kern.slice(1));
    if (o !== undefined && / /.test(kern)) t = spGross(o);
  }
  // Ein eingesetzter Wert als Namensliste („verschwägert mit Herr Simon und Dafydd ab Owain“): die Liste zuerst, sonst
  // nähme ein Muster wie „Herr {}“ alles bis zum Ende und das „und“ bliebe deutsch
  if (t === undefined && !streng && tiefe >= 1 && tiefe <= 2 && kern.includes(' und ')) { const l = spListe(kern); if (l != null) { t = l; vorn = true; } }
  // Eingesetzte Titel in Anführungszeichen, auch mehrere mit Komma („Ein Bote ist auf … eingetroffen: „Wegelagerer
  // vertreiben“, „Kopfgeld: Walter der Lange““, boten.js): jeder für sich, in den Anführungszeichen der Zielsprache
  if (t === undefined && !streng && tiefe >= 1 && tiefe <= 2 && /^„[^„“”]+[“”](?:, „[^„“”]+[“”])*$/.test(kern)) {
    const teile = kern.match(/„[^„“”]+[“”]/g).map((q) => q.slice(1, -1));
    const neu = teile.map((p) => spZeile(p, tiefe).trim());
    if (neu.some((p, i) => p !== teile[i])) t = neu.map(spRede).join(', ');
  }
  if (t === undefined) { t = spMuster(kern, ix, tiefe, streng); vorn = t != null && spMusterVorn; deck = spMusterDeck; }
  if (t == null) { t = spTitelName(kern); vorn = t != null; deck = kern.length; }
  if (t == null) { t = spHerkunft(kern, ix); vorn = t != null; deck = kern.length; }
  if (t == null && !streng && tiefe <= 2 && kern.includes(' und ')) { t = spListe(kern); vorn = t != null; }
  // Ein eingesetzter Wert mit deutschem Artikel („fallen an die Normannen“, war.js; „mit dem Rammbock“, siege.js): der
  // Rest für sich, englisch mit „the“/„a“, polnisch ohne Artikel. Nicht „des“/„eines“ (der Genitiv bräuchte „of“)
  if (t == null && !streng && tiefe >= 1 && tiefe <= 3) {
    const m = kern.match(/^([Dd](?:er|ie|as|en|em)|[Ee]in(?:e|en|em|er)?) (\p{Lu}[^.!?:;„“]*)$/u);
    const r = m && spZeile(m[2], tiefe).trim();
    if (r && r !== m[2]) { t = spArtikel(m[1], m[2], r); deck = spDeckung + m[1].length + 1; }
  }
  // Ein Wert in Klammern („ (um Land und für seine Partei)“, „(Beistand für Prinz John)“): innen übersetzen
  if (t == null && tiefe <= 2 && /^\([^()]+\)$/.test(kern)) {
    const innen = kern.slice(1, -1), r = spZeile(innen, Math.max(tiefe, 1), streng);
    if (r !== innen) { t = `(${r.trim()})`; vorn = false; deck = spDeckung + 2; }
  }
  // Rezeptketten „Getreide → Brot“, „Wolle + Färberwaid und Krapp → Feines Tuch“: jedes Stück für sich (F19)
  if (t == null && !streng && tiefe <= 2 && / (→|\+) /.test(kern) && kern.length < 160) {
    const teile = kern.split(/( → | \+ )/);
    // nur, wenn die Kette nicht in einer Klammer steckt („Weber (Wolle + Krapp → Tuch)“ macht die Klammer-Regel unten)
    if (teile.every((p) => p.split('(').length === p.split(')').length)) {
      const neu = teile.map((p, i) => (i % 2 ? p : spZeile(p, Math.max(tiefe, 1)).trim()));
      if (neu.some((p, i) => i % 2 === 0 && p !== teile[i])) { t = neu.join(''); deck = Math.floor(kern.length / 2); }
    }
  }
  // Menge und Ware „2 Stahl“, „1 Feines Tuch“: die Ware übersetzen, ohne sie zu beugen („2× Stal“). Steht die
  // Übersetzung klein da, ist sie schon die Mehrzahl nach einer Zahl („64 Meilen“ → „64 mil“, „3 Baustellen“ →
  // „3 place budowy“), dann ohne „ד; nur das auch als ganzer Text (F19)
  // Mit Vorzeichen (Tagesbericht „+4 Fleisch“) steht die Zahl hinter der Ware („mięso +4“), mit „ד bleibt es („2 × Pola“)
  if (t == null && !streng && tiefe <= 3) {
    const m = kern.match(/^([+−-]?)(\d[\d.,]*)(\s*×)?\s+(\p{Lu}[\p{L} -]{1,28})$/u);
    const w = m && ix.exakt.get(m[4]);
    if (w && m[1]) { t = `${/^\p{Lu}\p{Ll}/u.test(w) ? w.charAt(0).toLocaleLowerCase() + w.slice(1) : w} ${m[1]}${m[2]}`; deck = kern.length; }
    else if (w && m[3]) { t = `${m[2]} × ${w}`; deck = kern.length; }
    else if (w && /^\p{Ll}/u.test(w)) { t = `${m[2]} ${w}`; deck = kern.length; }
    else if (w && tiefe >= 1) { t = `${m[2]}× ${w}`; deck = kern.length; }
  }
  // „Bäcker (Getreide → Brot)“, „Aylesbury (Dorf)“: vorn und in der Klammer je für sich (F19)
  if (t == null && !streng && tiefe <= 2) {
    const m = kern.match(/^([^()]+?) \(([^()]+)\)$/);
    if (m) {
      const a = spZeile(m[1], Math.max(tiefe, 1)), b = spZeile(m[2], Math.max(tiefe, 1));
      if ((a !== m[1] || spNamensartig(m[1].trim())) && (b !== m[2] || /^[\d\s.,%+−-]+$/.test(m[2]))) { t = `${a.trim()} (${b.trim()})`; vorn = true; deck = Math.floor(kern.length / 2); }
    }
  }
  // Eine Gesprächszeile „Sprecher: „Rede““: Kopf und Rede je für sich
  if (t == null && tiefe < 1) {
    const m = kern.match(/^([^:„“]{1,60}):\s*„([\s\S]*)[“”]$/);
    if (m) { const k = spZeile(m[1], 1), r = spZeile(m[2], 1); if (r !== m[2]) t = `${k.trim()}: ${spRede(r.trim())}`; }
    // Die Sprechblase zeigt die Rede allein: „Herr! …“
    const q = t == null && kern.match(/^„([^„]*)[“”]$/);
    if (q) { const r = spZeile(q[1], 1); if (r !== q[1]) t = spRede(r.trim()); }
  }
  // Ein eingesetzter Wert als Aufzählung („+20 Gold, 5 Abgaben angeschrieben (offen 5), −4 Sold, 2 Rationen gegessen“)
  if (t == null && tiefe === 1 && !streng) { t = spAufzaehlung(kern) ?? spTitelStueck(kern); deck = t != null ? Math.floor(kern.length / 2) : deck; }
  if (t == null && tiefe < 1 && !streng) {
    // „Titel: Absatz“ (die Chronik setzt die Überschrift einer Nachricht vor ihren Text)
    const n = t == null && kern.match(/^([^:„“]{1,60}):\s+([\s\S]+)$/);
    if (n) { const r = spZeile(n[2], 1); if (r !== n[2]) t = `${spZeile(n[1], 1).trim()}: ${r.trim()}`; }
    if (t == null) t = spAufzaehlung(kern);
    if (t == null) t = spMitZahl(kern);
    // Mehrere Sätze in einem Textknoten (zusammengesetzt aus einzelnen Vorlagen): von links die längste Satzfolge, die
    // es als Ganzes gibt (auch mit dem „. “ davor, mit dem eine Vorlage an die vorige anschließt)
    if (t == null && /[.!?;]\s/.test(kern)) {
      const saetze = kern.split(/(?<=[.!?;])\s+/);
      if (saetze.length > 1 && saetze.length <= 10) {
        const aus = [];
        let i = 0, treffer = false;
        while (i < saetze.length) {
          let j = saetze.length, r = null;
          for (; j > i && r == null; j--) {
            const stueck = saetze.slice(i, j).join(' ');
            if (j - i === saetze.length) continue;
            const a = spZeile(stueck, 1);
            if (a !== stueck) { r = a; break; }
            if (i > 0) { const b = spZeile(`. ${stueck}`, 1); if (b !== `. ${stueck}`) { r = b.replace(/^[.\s]+/, ''); break; } }
          }
          if (r == null) {
            // ein Satz aus Aufzählungsstücken („Pacht der Bauern +20, Marktgeld +0; Sold −4.“)
            const satz = saetze[i], ende = /[.!?;]$/.test(satz) ? satz.slice(-1) : '';
            const roh = ende ? satz.slice(0, -1) : satz, a = spAufzaehlung(roh) ?? spMitZahl(roh);
            if (a != null) { aus.push(a.trim() + ende); treffer = true; } else aus.push(satz);
            i++;
          } else {
            // ein neuer Satz beginnt groß („szeryf X atakuje.“ nach einem Punkt)
            const neu = i === 0 || /[.!?]$/.test(saetze[i - 1]);
            aus.push(neu && /^\p{Lu}/u.test(saetze[i]) ? spGross(r.trim()) : r.trim()); treffer = true; i = j;
          }
        }
        if (treffer) t = aus.join(' ');
      }
    }
  }
  // Ein Textstück zwischen zwei Auszeichnungen („. Abgaben für den Herrn: 58 Gold am Tag.“, „Dorf ·“, „Bauen ›“, „ (frei)“):
  // Satzzeichen am Rand abnehmen und den Kern übersetzen (F19)
  if (t == null && !streng && tiefe <= 2) {
    const m = kern.match(/^([.,;:·)]+\s*)?([\s\S]*?)(\s*(?:[·›:,(–]|\.\s*\(?))?$/u);
    if (m && (m[1] || m[3]) && m[2] && /\p{L}/u.test(m[2])) {
      // („ · Seuche 3 %“ nach einer Auszeichnung: auch Name mit Zahl)
      let r = spZeile(m[2], Math.max(tiefe, 1), streng);
      if (r === m[2]) r = spMitZahl(m[2]) ?? r;
      if (r !== m[2]) { t = (m[1] || '') + r.trim() + (m[3] || ''); deck = spDeckung; }
    }
  }
  if (t == null) { spDeckung = 0; return s; }
  spDeckung = deck;
  // Eine ganze Zeile, die mit einem eingesetzten Titel anfängt, beginnt groß („szeryf X atakuje“ → „Szeryf X atakuje“).
  // Nur dann: Einträge der Tabelle bleiben, wie sie stehen („chorągwie“ steht oft mitten im Satz)
  if (tiefe === 0 && vorn && /^\p{Lu}/u.test(kern)) t = spGross(t);
  const vor = /^\s/.test(s) ? ' ' : '', nach = /\s$/.test(s) ? ' ' : '';
  return vor + t + nach;
}
// Englisch: Das Deutsche schreibt „1 Mann“, „1 Banner“ ohne eigene Einzahl; die Tabelle setzt dort die Mehrzahl.
// „1 men“ → „1 man“ (nicht in 11, 2,1 oder 0.1)
const SP_EINZAHL = { men: 'man', knights: 'knight', banners: 'banner', prisoners: 'prisoner', days: 'day', years: 'year',
  castles: 'castle', squires: 'squire', ships: 'ship', horses: 'horse', carts: 'cart', soldiers: 'soldier',
  archers: 'archer', villages: 'village', weeks: 'week', hostages: 'hostage', riders: 'rider', crossbowmen: 'crossbowman',
  spearmen: 'spearman', bowmen: 'bowman', footmen: 'footman', coins: 'coin', towns: 'town', guards: 'guard',
  lances: 'lance', pages: 'page', sergeants: 'sergeant', warriors: 'warrior' };
const SP_EINZAHL_RE = new RegExp(`(?<![\\d.,])\\b1 (${Object.keys(SP_EINZAHL).join('|')})\\b`, 'g');
function spEinzahl(t) { return t.replace(SP_EINZAHL_RE, (_, w) => `1 ${SP_EINZAHL[w]}`); }
// Übersetzt einen Text in die eingestellte Sprache (Deutsch: unverändert)
export function tr(s) {
  if (spAktiv === 'de' || typeof s !== 'string' || !s) return s;
  let t = spCache.get(s);
  if (t !== undefined) return t;
  t = s.includes('\n') ? s.split('\n').map((z) => spZeile(z)).join('\n') : spZeile(s);
  if (spAktiv === 'en' && t.includes('1 ')) t = spEinzahl(t);
  if (spCache.size > 30000) spCache = new Map();
  spCache.set(s, t);
  return t;
}

// ---------------------------------------------------------------- Seite
// Nicht übersetzt: Eingabefelder, Skripte, und was ausdrücklich so markiert ist (Namen, Chat)
const SP_ATTR = ['title', 'placeholder', 'aria-label'];
function spFrei(el, attr = false) {
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
    const n = e.nodeName;
    if (n === 'SCRIPT' || n === 'STYLE' || e.isContentEditable) return false;
    // Was jemand eintippt, bleibt; Beschriftungen des Feldes selbst (placeholder, aria-label) werden übersetzt
    if ((n === 'TEXTAREA' || n === 'INPUT') && !(attr && e === el)) return false;
    if (e.hasAttribute('data-noi18n')) return false;
  }
  return true;
}
function spText(node) {
  const v = node.nodeValue;
  if (!v || v === spGesetzt.get(node)) return;
  if (!spFrei(node.parentElement)) return;
  spOrig.set(node, v);
  const t = tr(v);
  if (t !== v) { spGesetzt.set(node, t); node.nodeValue = t; spKnoten.add(node); if (spKnoten.size > 20000) spAufraeumen(); }
}
function spAttr(el, a) {
  const v = el.getAttribute(a);
  if (!v) return;
  const key = `a:${a}`, ges = spGesetzt.get(el);
  if (ges && ges[key] === v) return;
  if (!spFrei(el, true)) return;
  const t = tr(v);
  if (t === v) return;
  const o = spOrig.get(el) || {};
  o[key] = v; spOrig.set(el, o);
  const g = ges || {};
  g[key] = t; spGesetzt.set(el, g);
  el.setAttribute(a, t); spKnoten.add(el);
}
// Ein Satz, den Marken zerteilen („etwas <span>Gold</span>, ein wenig <span>Holz</span> …“), steht in der Tabelle als
// Ganzes. Hat ein Element nur Text und schlichte Inline-Marken, wird erst der ganze Text gesucht; gibt es ihn, steht die
// Übersetzung im längsten Textknoten, die übrigen werden leer (die Marken bleiben, ihre Tooltips auch).
const SP_INLINE = new Set(['B', 'I', 'EM', 'STRONG', 'SPAN', 'A', 'U', 'SMALL', 'ABBR', 'MARK', 'Q', 'CITE']);
function spGruppe(el) {
  if (!el || el.nodeType !== 1 || !el.firstElementChild || el.childElementCount > 40) return false;
  const texte = [];
  const geh = (e) => {
    for (const c of e.childNodes) {
      if (c.nodeType === 3) { texte.push(c); continue; }
      if (c.nodeType !== 1) continue;
      if (!SP_INLINE.has(c.nodeName) || c.hasAttribute('data-noi18n')) return false;
      if (!geh(c)) return false;
    }
    return true;
  };
  if (!geh(el)) return false;
  const voll = texte.filter((n) => n.nodeValue.trim());
  if (voll.length < 2) return false;
  // schon übersetzt (oder gerade gesetzt): nicht noch einmal
  if (texte.some((n) => spGesetzt.has(n) && n.nodeValue === spGesetzt.get(n))) return false;
  // Beschriftung und Wert ohne Leerzeichen aneinander („<b>Verpflegung</b><span>34 Rationen …</span>“, das CSS trennt
  // sie): kein Satz, jedes Stück für sich (sonst schluckt ein Muster „{} …“ die Beschriftung) (F19)
  for (let i = 1; i < voll.length; i++) if (/[\p{L}\d]$/u.test(voll[i - 1].nodeValue) && /^[\p{L}\d]/u.test(voll[i].nodeValue)) return false;
  const ganz = texte.map((n) => n.nodeValue).join('');
  if (ganz.length > 3000 || !spFrei(el)) return false;
  if (ganz.includes('\n')) return false;
  const t = spZeile(ganz, 0, true);
  if (t === ganz) return false;
  let ziel = voll[0];
  for (const n of voll) if (n.nodeValue.length > ziel.nodeValue.length) ziel = n;
  for (const n of texte) {
    const neu = n === ziel ? t : '';
    spOrig.set(n, n.nodeValue); spGesetzt.set(n, neu); n.nodeValue = neu; spKnoten.add(n);
  }
  return true;
}
function spBaum(root) {
  if (!root) return;
  if (root.nodeType === 3) { if (!spGruppe(root.parentElement)) spText(root); return; }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
  if (root.nodeType === 1) { for (const a of SP_ATTR) if (root.hasAttribute(a)) spAttr(root, a); spGruppe(root); }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 3) spText(n);
    else { for (const a of SP_ATTR) if (n.hasAttribute(a)) spAttr(n, a); spGruppe(n); }
  }
}
function spAufraeumen() { for (const n of spKnoten) if (!n.isConnected) spKnoten.delete(n); }
// Zurück ins Deutsche: die übersetzten Knoten bekommen ihren alten Text
function spZurueck() {
  for (const n of spKnoten) {
    const o = spOrig.get(n);
    if (n.nodeType === 3) { if (typeof o === 'string' && n.nodeValue === spGesetzt.get(n)) n.nodeValue = o; } else if (o) {
      const g = spGesetzt.get(n) || {};
      for (const a of SP_ATTR) if (o[`a:${a}`] !== undefined && n.getAttribute(a) === g[`a:${a}`]) n.setAttribute(a, o[`a:${a}`]);
    }
    spGesetzt.delete(n);
  }
  spKnoten.clear();
}
function spBeobachten() {
  if (spBeobachter || typeof MutationObserver === 'undefined') return;
  spBeobachter = new MutationObserver((list) => {
    if (spAktiv === 'de') return;
    for (const m of list) {
      if (m.type === 'characterData') { if (!spGruppe(m.target.parentElement)) spText(m.target); }
      else if (m.type === 'attributes') spAttr(m.target, m.attributeName);
      else { spGruppe(m.target); for (const n of m.addedNodes) spBaum(n); }
    }
  });
  spBeobachter.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: SP_ATTR });
}

// ---------------------------------------------------------------- Zeichenflächen und Rückfragen
function spHaken() {
  const haken = (proto) => {
    if (!proto || proto.__spHaken) return;
    proto.__spHaken = true;
    for (const f of ['fillText', 'strokeText', 'measureText']) {
      const alt = proto[f];
      if (typeof alt !== 'function') continue;
      proto[f] = function (text, ...rest) { return alt.call(this, spAktiv !== 'de' && typeof text === 'string' ? tr(text) : text, ...rest); };
    }
  };
  if (typeof CanvasRenderingContext2D !== 'undefined') haken(CanvasRenderingContext2D.prototype);
  if (typeof OffscreenCanvasRenderingContext2D !== 'undefined') haken(OffscreenCanvasRenderingContext2D.prototype);
  if (typeof window !== 'undefined' && !window.__spDialog) {
    window.__spDialog = true;
    for (const f of ['alert', 'confirm', 'prompt']) {
      const alt = window[f];
      if (typeof alt !== 'function') continue;
      window[f] = function (msg, ...rest) { return alt.call(window, typeof msg === 'string' ? tr(msg) : msg, ...rest); };
    }
  }
}

// Sprache anwenden (beim Start und nach jedem Umschalten)
function spAnwenden() {
  const neu = sprache();
  const tab = SP_TABELLEN[neu];
  const war = spAktiv;
  spAktiv = tab ? neu : 'de';
  spIndex = tab ? spBauen(tab) : null;
  spCache = new Map();
  if (typeof document === 'undefined') return;
  document.documentElement.lang = spAktiv;
  if (war !== 'de') spZurueck();
  if (spAktiv !== 'de') { spBeobachten(); spBaum(document.body); }
}
export function spracheStart() {
  if (spAn) return;
  spAn = true;
  spHaken();
  spAnwenden();
}
export function setSprache(v) {
  setOpt('sprache', SP_CODES.includes(v) ? v : 'auto');
  spAnwenden();
}
// Wie viele Einträge die Tabelle der Sprache hat (Optionen zeigen es an)
export function spracheUmfang(l = sprache()) { const t = SP_TABELLEN[l]; return t ? Object.keys(t).length : 0; }
if (typeof window !== 'undefined') window.__ritterSprache = { tr, sprache, setSprache, spracheUmfang };

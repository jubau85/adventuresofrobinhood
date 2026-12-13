// Sprache des Spiels (W41): Deutsch oder Polnisch. Gespielt, gerechnet und gespeichert wird immer auf Deutsch; übersetzt
// wird erst dort, wo Text auf den Bildschirm kommt: Textknoten und Tooltips der Seite (ein MutationObserver fängt jede
// neue oder geänderte Zeile), Text auf den Zeichenflächen (fillText/measureText), Rückfragen (confirm/alert/prompt) und
// der Fenstertitel. So bleiben Spielstände und Mehrspieler-Meldungen sprachneutral, und die Sprache lässt sich jederzeit
// umschalten.
//
// Die Tabelle (sprache_pl.js) ist nach dem deutschen Text geschlüsselt, mit {} für eingesetzte Werte:
//   'Du gewinnst das Turnier von {}! …': 'Wygrywasz turniej w {1}! …'
// In der Übersetzung stehen {1}, {2} … für den ersten, zweiten … Wert (die Reihenfolge darf sich ändern); ein bloßes {}
// nimmt die Werte der Reihe nach. Eingesetzte Werte werden ihrerseits übersetzt, wenn sie als ganzer Eintrag in der
// Tabelle stehen (Warennamen, Ortsarten …). Was fehlt, bleibt deutsch.
//
// Welche Sprache: die im Menü gewählte (Optionen → Sprache), sonst die beim Setup gewählte (desktop: sprache.txt im
// Programmordner, siehe desktop/installer/setup.nsi), sonst die Sprache von Windows bzw. des Browsers.

import { opts, setOpt } from './optionen.js';
import { PL_TEXTE } from './sprache_pl.js';

export const SPRACHEN = [
  ['auto', 'Auto', 'wie beim Setup gewählt, sonst die Sprache von Windows'],
  ['de', 'Deutsch', 'Deutsch'],
  ['pl', 'Polski', 'Polski'],
];
const SP_TABELLEN = { pl: PL_TEXTE };

let spAktiv = 'de', spIndex = null, spCache = new Map(), spBeobachter = null, spAn = false;
const spOrig = new WeakMap(), spGesetzt = new WeakMap(), spKnoten = new Set();

// Beim Setup gewählte Sprache (Desktop-App) und die Sprache des Systems
function spSetup() {
  try {
    const i = typeof window !== 'undefined' && window.ritterDesktop && window.ritterDesktop.info ? window.ritterDesktop.info() : null;
    if (i && (i.sprache === 'pl' || i.sprache === 'de')) return i.sprache;
  } catch (e) { /* ohne Desktop */ }
  return null;
}
function spSystem() {
  let l = typeof navigator !== 'undefined' ? [...(navigator.languages || []), navigator.language || ''] : [];
  try {
    const i = typeof window !== 'undefined' && window.ritterDesktop && window.ritterDesktop.info ? window.ritterDesktop.info() : null;
    if (i && Array.isArray(i.systemSprachen) && i.systemSprachen.length) l = i.systemSprachen.map(String);
  } catch (e) { /* ohne Desktop */ }
  return l.some((x) => /^pl\b/i.test(String(x))) && !l.slice(0, 1).some((x) => /^de\b/i.test(String(x))) ? 'pl' : 'de';
}
// Die eingestellte Sprache: 'de' oder 'pl'
export function spracheWahl() { const v = opts().sprache; return v === 'de' || v === 'pl' ? v : 'auto'; }
export function sprache() {
  const v = spracheWahl();
  if (v !== 'auto') return v;
  return spSetup() || spSystem();
}
export function spracheIstDeutsch() { return spAktiv === 'de'; }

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
    const teile = k.split('{}');
    if (teile.every((t) => !t.trim())) continue;
    const re = new RegExp(`^${teile.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.*?)')}$`, 's');
    const lang = teile.reduce((a, t) => (t.length > a.length ? t : a), '');
    const m = { re, v, lang, n: teile.length - 1, festLen: teile.join('').length };
    const kopf = teile[0].slice(0, 3);
    if (kopf.length === 3) { if (!nachKopf.has(kopf)) nachKopf.set(kopf, []); nachKopf.get(kopf).push(m); } else offen.push(m);
  }
  // Gespräche (Kampagne, Zwischenszenen) zeigt das Spiel Zeile für Zeile, Sprecher und Rede getrennt; die Tabelle hat
  // sie als ganzen Absatz. Darum werden solche Einträge an den Anführungszeichen in Stücke zerlegt (spZerlegen).
  for (const [k0, v] of Object.entries(tab || {})) if (typeof v === 'string' && k0.includes('„')) spZerlegen(spNorm(k0), v, exakt);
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
  // Längere feste Teile zuerst: das genaueste Muster gewinnt
  for (const l of nachKopf.values()) l.sort((a, b) => b.festLen - a.festLen);
  offen.sort((a, b) => b.festLen - a.festLen);
  return { exakt, nachKopf, offen };
}
// „Erzählung. Sprecher: „Rede“ Sprecher 2: „Rede““ → Paare für Erzählung, Sprecher und jede Rede. Nur wenn deutscher und
// übersetzter Absatz gleich gebaut sind (gleich viele Reden, Längen passen), sonst bleibt der Eintrag ungeteilt.
const SP_REDE_DE = /„([^“”„]*)[“”]/, SP_REDE_X = /„([^“”„"]*)[”“"]/;
function spSpalten(text, re) {
  const teile = [];
  let rest = text;
  for (let m = re.exec(rest); m; m = re.exec(rest)) { teile.push(rest.slice(0, m.index), m[1]); rest = rest.slice(m.index + m[0].length); }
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
function spZerlegen(de, x, exakt) {
  if (de.includes('{}') || /\{\d*\}/.test(x)) return;
  const a = spSpalten(de, SP_REDE_DE), b = spSpalten(spNorm(x), SP_REDE_X);
  if (a.length < 3 || a.length !== b.length) return;
  const paare = [];
  const passt = (p, q) => { const l1 = p.length, l2 = q.length; return !l1 === !l2 && (!l1 || (l2 / l1 > 0.35 && l2 / l1 < 2.8) || Math.abs(l2 - l1) < 12); };
  for (let i = 0; i < a.length; i++) {
    if (i % 2) { const p = a[i].trim(), q = b[i].trim(); if (!passt(p, q)) return; if (p) paare.push([p, q]); continue; }
    const p = spKopf(a[i]), q = spKopf(b[i]);
    if (!passt(p.erz, q.erz) || !!p.kopf !== !!q.kopf) return;
    if (p.erz && /[A-Za-zÄÖÜäöüß]/.test(p.erz)) paare.push([p.erz.replace(/^[,;]\s*/, ''), q.erz.replace(/^[,;]\s*/, '')]);
    if (p.kopf) {
      paare.push([p.kopf, q.kopf]);
      // „Godric, dein alter Vogt“: die Zwischenszene zeigt den Zusatz hinter dem Komma für sich
      const kz = p.kopf.indexOf(', '), qz = q.kopf.indexOf(', ');
      if (kz > 0 && qz > 0) paare.push([p.kopf.slice(kz + 2), q.kopf.slice(qz + 2)]);
    }
  }
  for (const [p, q] of paare) if (p && q && !exakt.has(p)) exakt.set(p, q);
}
// {-n} in der Übersetzung: Wert n wird verbraucht, aber nicht gezeigt (ein deutsches Füllwort wie „dem“/„der“ vor einem Fluss)
function spEinsetzen(v, werte) {
  let i = 0;
  return v.replace(/\{-\d+\}/g, '').replace(/\{(\d*)\}/g, (all, n) => { const w = n ? werte[Number(n) - 1] : werte[i++]; return w === undefined ? all : w; });
}
function spMuster(s, ix, tiefe, streng = false) {
  const probe = (list) => {
    for (const m of list) {
      if (m.lang && !s.includes(m.lang)) continue;
      if (streng && m.festLen * 2 < s.length) continue;
      const r = m.re.exec(s);
      if (!r) continue;
      const roh = r.slice(1), werte = roh.map((w) => (tiefe < 1 ? spZeile(w, tiefe + 1) : w));
      // Ein Muster mit wenig festem Text („Ein {}“, „{} Gold, {} Holz{}“) gilt nicht, wenn es nur deutsche Satzteile
      // einrahmen würde, die selbst unübersetzt bleiben
      if (m.festLen * 2 < s.length && roh.some((w, i) => w === werte[i] && w.length > 24 && /[a-zäöüß]{3,} [a-zäöüß]{3,}/.test(w))) continue;
      return spEinsetzen(m.v, werte);
    }
    return null;
  };
  return probe(ix.nachKopf.get(s.slice(0, 3)) || []) ?? probe(ix.offen);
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
  for (const sep of [' · ', '; ', ', ']) {
    if (!kern.includes(sep)) continue;
    const teile = kern.split(sep);
    // Stücke mit Satzgrenzen sind keine Aufzählung (dafür ist der Satz-Rückfall da)
    if (teile.some((x) => /[.!?]\s/.test(x))) continue;
    if (sep === ', ' && (teile.length > 8 || teile.some((x) => x.length > 40 || /[.!?:;„“]/.test(x)))) continue;
    const stueck = (x) => {
      const r = spZeile(x, 1);
      if (r !== x) return r;
      const z = spMitZahl(x);
      if (z != null) return z;
      return sep !== ', ' ? spAufzaehlung(x) ?? x : x;
    };
    const neu = teile.map(stueck);
    if (neu.some((x, i) => x !== teile[i])) return neu.map((x) => x.trim()).join(sep);
  }
  return null;
}
// Eine Zeile (ohne Zeilenumbruch) übersetzen; Leerraum davor und danach bleibt. streng: nur ganze Treffer (Tabelle,
// Muster, Gesprächszeile), keine Teilübersetzung über Aufzählungen und Sätze (für zusammengesetzte Absätze, spGruppe)
function spZeile(s, tiefe = 0, streng = false) {
  const kern = spNorm(s);
  if (!kern || !/[A-Za-zÄÖÜäöüß]/.test(kern)) return s;
  const ix = spIndex;
  let t = ix.exakt.get(kern);
  if (t === undefined) t = spMuster(kern, ix, tiefe, streng);
  // Eine Gesprächszeile „Sprecher: „Rede““: Kopf und Rede je für sich
  if (t == null && tiefe < 1) {
    const m = kern.match(/^([^:„“]{1,60}):\s*„([\s\S]*)[“”]$/);
    if (m) { const k = spZeile(m[1], 1), r = spZeile(m[2], 1); if (r !== m[2]) t = `${k.trim()}: „${r.trim()}”`; }
    // Die Sprechblase zeigt die Rede allein: „Herr! …“
    const q = t == null && kern.match(/^„([^„]*)[“”]$/);
    if (q) { const r = spZeile(q[1], 1); if (r !== q[1]) t = `„${r.trim()}”`; }
  }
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
          } else { aus.push(r.trim()); treffer = true; i = j; }
        }
        if (treffer) t = aus.join(' ');
      }
    }
  }
  if (t == null) return s;
  const vor = /^\s/.test(s) ? ' ' : '', nach = /\s$/.test(s) ? ' ' : '';
  return vor + t + nach;
}
// Übersetzt einen Text in die eingestellte Sprache (Deutsch: unverändert)
export function tr(s) {
  if (spAktiv === 'de' || typeof s !== 'string' || !s) return s;
  let t = spCache.get(s);
  if (t !== undefined) return t;
  t = s.includes('\n') ? s.split('\n').map((z) => spZeile(z)).join('\n') : spZeile(s);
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
  setOpt('sprache', v === 'de' || v === 'pl' ? v : 'auto');
  spAnwenden();
}
// Wie viele Einträge die Tabelle der Sprache hat (Optionen zeigen es an)
export function spracheUmfang(l = sprache()) { const t = SP_TABELLEN[l]; return t ? Object.keys(t).length : 0; }
if (typeof window !== 'undefined') window.__ritterSprache = { tr, sprache, setSprache, spracheUmfang };

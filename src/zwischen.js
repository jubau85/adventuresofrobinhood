// Sprechblasen und Zwischensequenzen
//
// Gespräche der Geschichte (kampagne.js, eine Zeile je Sprecher: „Robert, leise: „…““) laufen als kleine Zwischensequenz:
// Oben und unten schieben sich breite schwarze Balken ins Bild, die Leisten des Spiels treten zurück, die Welt steht
// still, und die Kamera schwenkt zu dem, der gerade spricht. Über seinem Kopf steht eine Sprechblase mit Namen. Wer nicht
// im Bild ist (Godric, ein Bote), spricht unten im Balken wie ein Untertitel, ebenso der Erzähler. Jede Zeile bleibt so
// lange stehen, wie man zum Lesen braucht; Leertaste, Eingabe oder ein Klick blättern weiter, Escape überspringt den Rest.
// Ein Gespräch, das nicht als Szene läuft (Mehrspieler, Option aus, keine Sprecher), zeigt ui.js wie bisher im Kasten.
//
// Dazu kurze Sprechblasen mitten im Spiel (sprechblase): Oswin hält dich an der Grenze der Lehrzeit fest, Robert flüstert
// auf der Jagd, Godric ruft von der Palisade. Die Welt läuft dabei weiter.
//
// Die Blasen sind HTML über dem Spielbild (index.html #blasen, style.css .blase); main.js ruft zwischenTick in jedem Bild,
// auch wenn die Welt steht, damit die Blasen mit der Kamera mitwandern.

import { G } from './state.js';
import { worldToScreen } from './iso.js';
import { zAt } from './render.js';
import { opts } from './optionen.js';

// Wer spricht: die Namen am Zeilenanfang und wem sie in der Welt gehören. Längere Namen zuerst.
const ZW_SPRECHER = ['König Richard', 'Robert Locksley', 'Der Fremde', 'Der Junge', 'Der Reiter', 'Prinz Johann', 'Johann', 'Robert', 'Oswin', 'Godric', 'Wat', 'Hob', 'Du'];
const ZW_FIGUR = { 'Der Fremde': 'Robert Locksley', Robert: 'Robert Locksley', Johann: 'Prinz Johann', Oswin: 'Oswin' };
// Lesezeit je Zeile in Sekunden (wirkliche Zeit, auch wenn das Spiel steht)
const zwDauer = (text) => Math.max(2.6, Math.min(9, 1.6 + text.length * 0.055));

// Eine Gesprächszeile zerlegen: „Name[, Zusatz| Zusatz]: „Text““ oder Erzählung
function zwZeile(z) {
  const s = z.trim();
  if (!s) return null;
  const m = s.match(/^([^:„“]{1,60}):\s*„([\s\S]*)“\s*$/);
  if (m) {
    const kopf = m[1].trim();
    const wer = ZW_SPRECHER.find((n) => kopf === n || kopf.startsWith(`${n},`) || kopf.startsWith(`${n} `));
    if (wer) {
      const zusatz = kopf.slice(wer.length).replace(/^,\s*/, '').trim();
      return { wer, zusatz, text: m[2].trim() };
    }
  }
  return { wer: null, zusatz: '', text: s };
}
export function zwischenZeilen(text) { return String(text || '').split('\n').map(zwZeile).filter(Boolean); }

// Figur zu einem Sprecher in der Nähe (Held, Gefährten, Mitglieder von Gruppen); sonst null
function zwFigur(wer) {
  const s = G.s;
  if (!s || !s.player) return null;
  if (wer === 'Du') return s.player;
  const name = ZW_FIGUR[wer] || wer, p = s.player;
  const passt = (u) => u && !u.dead && !u.hidden && u.name && (u.name === name || u.name.startsWith(`${name} `)) && Number.isFinite(u.x);
  const nah = (u) => Math.hypot(u.x - p.x, u.y - p.y) < 45;
  let best = null, bd = Infinity;
  const pruefe = (u) => { if (!passt(u) || !nah(u)) return; const d = Math.hypot(u.x - p.x, u.y - p.y); if (d < bd) { bd = d; best = u; } };
  // Gefährten nur im Gefolge (zu Hause oder auf Reisen stehen sie nicht in der Welt)
  for (const c of s.companions || []) if (c.status === 'party') pruefe(c);
  if (!best) for (const g of G.groups || []) for (const m of g.members || []) pruefe(m);
  return best;
}

// Bildschirmpunkt über dem Kopf einer Figur (CSS-Pixel im Fenster) oder null
function zwKopf(u) {
  if (!u || !G.cam || !G.view || !G.view.w) return null;
  const z = G.cam.zoom, p = worldToScreen(u.x, u.y, G.cam, G.view.w, G.view.h);
  // Kopfhöhe der Figuren (render.js: gut 18 Einheiten zu Fuß, 29 zu Pferd, mal Zoom) und ein wenig Luft
  const y = p.y - zAt(u.x, u.y) * z - (u.mounted ? 29 : 20) * z - 4;
  return { x: p.x, y };
}

// ---------------------------------------------------------------- Blasen (HTML)
let zwEbene = null;
function zwLayer() {
  if (zwEbene && zwEbene.isConnected) return zwEbene;
  if (typeof document === 'undefined') return null;
  zwEbene = document.getElementById('blasen');
  return zwEbene;
}
function zwBlaseNeu(wer, zusatz, text, klasse) {
  const L = zwLayer();
  if (!L) return null;
  const d = document.createElement('div');
  d.className = `blase ${klasse || ''}`;
  if (wer) { const b = document.createElement('b'); b.textContent = wer === 'Du' ? 'Du' : wer; if (zusatz) { const i = document.createElement('i'); i.textContent = ` ${zusatz}`; b.appendChild(i); } d.appendChild(b); }
  const t = document.createElement('span'); t.textContent = text; d.appendChild(t);
  L.appendChild(d);
  return d;
}
// Blase über den Kopf setzen; am Rand bleibt sie im Bild, der Zipfel zeigt dann nicht mehr auf die Figur
function zwSetze(d, k, oben) {
  if (!d) return;
  if (!k) { d.style.visibility = 'hidden'; return; }
  const W = window.innerWidth, H = window.innerHeight, w = d.offsetWidth, h = d.offsetHeight;
  let x = k.x - w / 2, y = k.y - h - 10;
  const rand = 10, top = oben || 8;
  const xs = Math.max(rand, Math.min(W - w - rand, x)), ys = Math.max(top, Math.min(H - h - rand, y));
  d.classList.toggle('ohne-zipfel', Math.abs(xs - x) > w / 2 - 14 || ys !== y);
  d.style.setProperty('--zipfel', `${Math.max(14, Math.min(w - 14, k.x - xs))}px`);
  d.style.transform = `translate(${Math.round(xs)}px, ${Math.round(ys)}px)`;
  d.style.visibility = '';
}

// ---------------------------------------------------------------- Kurze Sprechblasen mitten im Spiel
const zwKurz = [];
// wer: Figur oder Sprechername („Oswin“, „Robert“ …); ohne Figur in der Nähe geht der Satz nur in die Chronik (Aufrufer)
export function sprechblase(wer, text, sek = 0) {
  if (G.mp || !text) return false;
  const u = typeof wer === 'string' ? zwFigur(wer) : wer;
  if (!u || zw) return false;
  const alt = zwKurz.findIndex((b) => b.u === u);
  if (alt >= 0) { zwKurz[alt].el.remove(); zwKurz.splice(alt, 1); }
  const name = typeof wer === 'string' ? wer : null;
  const el = zwBlaseNeu(name && name !== 'Du' ? name : null, '', text, 'kurz');
  if (!el) return false;
  zwKurz.push({ u, el, bis: performance.now() + (sek || zwDauer(text)) * 1000 });
  while (zwKurz.length > 4) zwKurz.shift().el.remove();
  return true;
}
// Zeile „Name: „Text““ als kurze Blase; true, wenn sie gezeigt wird
export function sprechZeile(zeile, sek = 0) {
  const z = zwZeile(zeile);
  return !!(z && z.wer && sprechblase(z.wer, z.text, sek));
}

// ---------------------------------------------------------------- Zwischensequenz
let zw = null;
export function zwischenLaeuft() { return !!zw; }
// Startet das Gespräch als Szene; false, wenn es nicht als Szene laufen soll (dann zeigt der Aufrufer den Kasten)
export function zwischenStart(titel, text) {
  if (G.mp || !G.started || typeof document === 'undefined' || opts().zwischen === false) return false;
  const zeilen = zwischenZeilen(text);
  if (!zeilen.some((z) => z.wer)) return false;
  if (zw) { zw.zeilen.push({ wer: null, zusatz: '', text: '', titel }, ...zeilen); return true; }
  for (const b of zwKurz.splice(0)) b.el.remove();
  zw = { titel, zeilen, i: -1, t: 0, dauer: 0, el: null, ziel: null, warte: true };
  return true;
}
export function zwischenAus() {
  if (!zw) return;
  if (zw.el) zw.el.remove();
  zw = null;
  if (typeof document !== 'undefined') {
    document.body.classList.remove('zwischen');
    const u = document.getElementById('untertitel'); if (u) u.hidden = true;
    const t = document.getElementById('szenentitel'); if (t) t.hidden = true;
  }
}
export function zwischenWeiter() {
  if (!zw || zw.warte) return;
  zwZeigeZeile(zw.i + 1);
}
function zwZeigeZeile(i) {
  if (zw.el) { zw.el.remove(); zw.el = null; }
  // Leere Trennzeile (zweites Gespräch hinten angehängt): neuer Titel
  while (i < zw.zeilen.length && !zw.zeilen[i].text) { if (zw.zeilen[i].titel) zwTitel(zw.zeilen[i].titel); i++; }
  if (i >= zw.zeilen.length) { zwischenAus(); return; }
  const z = zw.zeilen[i];
  zw.i = i; zw.t = 0; zw.dauer = zwDauer(z.text);
  const u = z.wer ? zwFigur(z.wer) : null, sub = document.getElementById('untertitel');
  if (u) {
    zw.el = zwBlaseNeu(z.wer, z.zusatz, z.text, 'szene');
    zw.ziel = u;
    if (sub) sub.hidden = true;
  } else if (sub) {
    // Erzähler oder ein Sprecher ohne Figur im Bild: unten im Balken
    sub.innerHTML = '';
    if (z.wer) { const b = document.createElement('b'); b.textContent = z.wer + (z.zusatz ? `, ${z.zusatz}` : ''); sub.appendChild(b); }
    const t = document.createElement('span'); t.textContent = z.wer ? `„${z.text}“` : z.text; sub.appendChild(t);
    sub.classList.toggle('erzaehler', !z.wer);
    sub.hidden = false;
  }
}
function zwTitel(titel) {
  const t = document.getElementById('szenentitel');
  if (!t) return;
  t.textContent = titel || '';
  t.hidden = !titel;
  t.classList.remove('neu'); void t.offsetWidth; t.classList.add('neu');
}
// Läuft gerade ein Fenster (Tafel, Frage)? Dann wartet die Szene, bis es zu ist.
// Tafeln, die der Spieler für sich öffnet (Menü, Optionen, Hilfe, Chronik, Fehlerbericht): Darauf wartet die Szene.
// Spieltafeln wie das Baumenü schließt sie (W33).
const ZW_EIGENE_TAFELN = ['menu', 'optionen', 'help', 'chronik', 'bericht', 'victory'];
function zwBesetzt(ohneTafel) {
  const tafel = G.ui && G.ui.panel;
  if (tafel && (!ohneTafel || ZW_EIGENE_TAFELN.includes(tafel))) return true;
  for (const id of ['dialog', 'intro', 'loading']) { const e = document.getElementById(id); if (e && !e.hidden) return true; }
  return false;
}
// In jedem Bild (main.js), auch wenn die Welt steht. dt: wirklich vergangene Zeit
export function zwischenTick(dt) {
  if (typeof document === 'undefined') return;
  const jetzt = performance.now();
  if (!G.started) { zwischenAus(); for (const b of zwKurz.splice(0)) b.el.remove(); return; }
  // Kurze Blasen
  for (let k = zwKurz.length - 1; k >= 0; k--) {
    const b = zwKurz[k];
    if (jetzt > b.bis || !b.u || b.u.dead || zw) { b.el.remove(); zwKurz.splice(k, 1); continue; }
    zwSetze(b.el, zwKopf(b.u), 8);
  }
  if (!zw) return;
  if (zw.warte) {
    // W33: Eine offene Spieltafel (etwa das Baumenü) geht zu, wenn die Szene beginnt; Menü, Fragen und Ladebild wartet sie ab
    if (zwBesetzt(true)) return;
    if (G.ui && G.ui.panel && G.zwTafelZu) G.zwTafelZu();
    if (zwBesetzt()) return;
    zw.warte = false;
    // W32: Der Zeitraffer endet, wenn eine Szene beginnt
    if (G.fast && !G.mp) G.fast = false;
    document.body.classList.add('zwischen');
    zwTitel(zw.titel);
    zwZeigeZeile(0);
    if (!zw) return;
  }
  zw.t += Math.min(dt, 0.25);
  if (zw.t >= zw.dauer) { zwZeigeZeile(zw.i + 1); if (!zw) return; }
  if (zw.el) zwSetze(zw.el, zwKopf(zw.ziel), Math.round(window.innerHeight * 0.12) + 6);
}
// Die Welt steht, solange die Szene läuft (main.js frameBody)
G.zwischenPause = () => !!zw && !zw.warte;
// Kamera auf den Sprecher (main.js updateCamera)
G.zwischenKamera = () => (zw && !zw.warte && zw.ziel && !zw.ziel.dead ? { x: zw.ziel.x, y: zw.ziel.y } : null);
G.zwischenAus = zwischenAus;
// Für Proben und die Chronik: Titel der laufenden Szene
G.zwischenTitel = () => (zw ? zw.titel : null);
// Der ganze Text der laufenden Szene, Zeile für Zeile (für Proben und den Fehlerbericht)
G.zwischenText = () => (zw ? zw.zeilen.filter((z) => z.text).map((z) => (z.wer ? `${z.wer}${z.zusatz ? `, ${z.zusatz}` : ''}: „${z.text}“` : z.text)).join('\n') : null);

// Tasten und Klicks während der Szene: weiter oder überspringen, sonst nichts ans Spiel durchlassen
function zwTaste(e) {
  if (!zw || zw.warte) return;
  if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.key)) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.repeat) return;
  if (e.key === 'Escape') zwischenAus();
  else if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') zwischenWeiter();
}
function zwKlick(e) {
  if (!zw || zw.warte) return;
  const ziel = e.target && e.target.closest ? e.target : null;
  if (ziel && ziel.closest('#fault')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.type !== 'pointerdown' || (e.button && e.button > 0)) return;
  if (ziel && ziel.closest('.zw-ueber')) zwischenAus(); else zwischenWeiter();
}
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', zwTaste, true);
  window.addEventListener('pointerdown', zwKlick, true);
  window.addEventListener('mousedown', zwKlick, true);
  window.addEventListener('click', zwKlick, true);
  window.addEventListener('pointerup', zwKlick, true);
  window.addEventListener('mouseup', zwKlick, true);
  window.addEventListener('contextmenu', zwKlick, true);
}

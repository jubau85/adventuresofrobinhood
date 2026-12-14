// Protokoll zur Fehlersuche: läuft immer mit und schreibt in der Desktop-App eine Datei je Start
// (<Benutzerordner>/protokolle/protokoll-<Datum>_<Uhrzeit>.txt, die letzten 20 bleiben; desktop/main.js). Im Browser
// bleiben die letzten Zeilen im Speicher und lassen sich im Spielmenü herunterladen.
// Was hineinkommt:
// - Fehler mit Stapel (auch abgefangene, über console.error) und Warnungen
// - Meldungen des Spiels (Chronik), mit echter Uhrzeit und Spielzeit
// - Laden: wann die Welt steht, wie lange Bilder nachladen, Hänger über eine Sekunde
// - alle 30 Sekunden: Bildrate, langsamstes Bild, Rechen- und Zeichenzeit, Figuren, Speicher
// - Mehrspieler: Rolle, Mitspieler kommen und gehen, Zeitraffer, Uhr-Sprünge beim Gast, Nachrichten je Art (Anzahl und
//   Größe, ein- und ausgehend), Rückstau der Verbindung, wie weit gespiegelte Figuren beim Gast springen
// Jede Zeile: Uhrzeit [Art] Spielzeit Rolle Text {Daten}
import { G } from './state.js';
import { DAY_LEN } from './data.js';

const PL_D = typeof window !== 'undefined' && window.ritterDesktop && window.ritterDesktop.protokoll;
const PL_RING = [], PL_RING_MAX = 5000;
let plPuffer = [];
const plZ2 = (n, k = 2) => String(n).padStart(k, '0');

function plUhr() {
  const d = new Date();
  return `${plZ2(d.getHours())}:${plZ2(d.getMinutes())}:${plZ2(d.getSeconds())}.${plZ2(d.getMilliseconds(), 3)}`;
}
function plSpielzeit() {
  const s = G.s;
  if (!s || !Number.isFinite(s.time)) return '-';
  const hh = (6 + (s.time / DAY_LEN) * 24) % 24, h = Math.floor(hh), m = Math.floor((hh - h) * 60);
  return `T${s.day} ${plZ2(h)}:${plZ2(m)}`;
}
function plRolle() {
  const mp = G.mp;
  return mp ? `${mp.role}${mp.seat ? ':' + mp.seat : ''}` : 'allein';
}

// Eine Zeile ins Protokoll. art: kurzes Wort (fehler, warnung, meldung, mp, laden, leistung, zeit …)
export function plog(art, text, daten) {
  let z = `${plUhr()} [${art}] ${plSpielzeit()} ${plRolle()} ${text}`;
  if (daten !== undefined) {
    try { z += ' ' + JSON.stringify(daten).slice(0, 3000); } catch (e) { z += ' (Daten nicht lesbar)'; }
  }
  PL_RING.push(z);
  if (PL_RING.length > PL_RING_MAX) PL_RING.splice(0, PL_RING.length - PL_RING_MAX);
  plPuffer.push(z);
}
G.plog = plog;

function plFlush() {
  if (!plPuffer.length) return;
  const text = plPuffer.join('\n') + '\n';
  plPuffer = [];
  if (PL_D) try { PL_D.schreib(text); } catch (e) { /* App schon zu */ }
}
export function protokollText() { return PL_RING.join('\n') + '\n'; }
export function protokollPfad() { try { return PL_D ? PL_D.pfad() : null; } catch (e) { return null; } }
// Desktop: den Ordner mit der Datei zeigen; Browser: die letzten Zeilen als Datei herunterladen
export function protokollZeigen() {
  plFlush();
  if (PL_D) { try { PL_D.zeigen(); } catch (e) { /* ohne Dateimanager */ } return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([protokollText()], { type: 'text/plain' }));
  a.download = `occidens-protokoll-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.txt`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------------------------------------------------------------- Fehlerbericht
// Ein Bericht an den Entwickler: Beschreibung, Fassung und das ganze Protokoll dieses Starts als Datei. Danach öffnet
// sich das Mailprogramm mit Empfänger, Betreff und Beschreibung, und der Ordner mit der Datei, damit man sie anhängt
// (ein Mail-Link kann selbst keine Datei mitnehmen). Ohne Server: Es geht nichts ohne dein Zutun hinaus.
export const BERICHT_AN = 'micpitbull@gmail.com';
// ueb: Übersetzung (tr aus sprache.js), damit Betreff und Hinweis in der Mail in der Sprache des Spielers stehen
export function fehlerBericht(text, version, ueb) {
  const t = typeof ueb === 'function' ? ueb : (x) => x;
  plog('bericht', 'Fehlerbericht erstellt', { zeichen: String(text || '').length });
  plFlush();
  const jetzt = new Date(), stempel = jetzt.toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const kopf = [`Occidens – Europe 1194 · Fehlerbericht`, `Fassung: ${version}`, `Erstellt: ${jetzt.toLocaleString('de-DE')}`,
    `Spielzeit: ${plSpielzeit()} · Rolle: ${plRolle()}`, `Fenster: ${typeof window !== 'undefined' ? `${window.innerWidth}×${window.innerHeight}` : '-'}`,
    '', 'Was ist passiert:', String(text || '(keine Beschreibung)'), '', '---------------- Protokoll dieses Starts ----------------'].join('\n');
  const datei = `${kopf}\n${protokollText()}`;
  let pfad = null, name = `occidens-fehlerbericht-${stempel}.txt`;
  const B = typeof window !== 'undefined' && window.ritterDesktop && window.ritterDesktop.bericht;
  if (B) { try { pfad = B.schreib(datei); if (pfad) name = String(pfad).split(/[\\/]/).pop(); } catch (e) { pfad = null; } }
  if (!pfad && typeof document !== 'undefined') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([datei], { type: 'text/plain' })); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const betreff = t(`Occidens ${version}: Fehlerbericht`);
  const kurz = String(text || '').slice(0, 1200);
  const hinweis = t(`Das Protokoll liegt in der Datei ${name}${pfad ? ' (der Ordner ist geöffnet)' : ' (im Download-Ordner)'}. Bitte hänge sie an diese Mail an.`);
  const rumpf = `${t('Was ist passiert:')}\n${kurz}\n\n${t('Fassung:')} ${t(version)} · ${plSpielzeit()} · ${t(plRolle())}\n\n${hinweis}`;
  if (B) { try { B.mail(betreff, rumpf); if (pfad) B.zeigen(pfad); } catch (e) { /* ohne Mailprogramm */ } }
  else if (typeof window !== 'undefined') window.open(`mailto:${BERICHT_AN}?subject=${encodeURIComponent(betreff)}&body=${encodeURIComponent(rumpf)}`, '_blank');
  return { pfad, name };
}

// ---------------------------------------------------------------- Fehler und Warnungen
function plStapel(e) { return String((e && e.stack) || e || '').split('\n').slice(0, 8).map((l) => l.trim()).join(' | '); }
export function plogFehler(e, wo) { plog('fehler', `${wo ? wo + ': ' : ''}${e && e.message ? e.message : String(e)}`, { stapel: plStapel(e) }); plFlush(); }
if (typeof window !== 'undefined') {
  window.addEventListener('error', (ev) => plog('fehler', ev.message || 'Fehler', { ort: `${ev.filename || ''}:${ev.lineno || 0}`, stapel: plStapel(ev.error) }));
  window.addEventListener('unhandledrejection', (ev) => plog('fehler', `Versprechen abgelehnt: ${ev.reason && ev.reason.message ? ev.reason.message : String(ev.reason)}`, { stapel: plStapel(ev.reason) }));
  // Abgefangene Fehler und Warnungen landen sonst nur in der Konsole; höchstens 40 je Minute
  let n = 0, t0 = 0;
  for (const [k, art] of [['error', 'fehler'], ['warn', 'warnung']]) {
    const orig = console[k].bind(console);
    console[k] = (...a) => {
      orig(...a);
      const now = performance.now();
      if (now - t0 > 60000) { t0 = now; n = 0; }
      if (++n > 40) return;
      const e = a.find((x) => x instanceof Error);
      plog(art, a.map((x) => (x instanceof Error ? x.message : typeof x === 'string' ? x : (() => { try { return JSON.stringify(x); } catch (err) { return String(x); } })())).join(' ').slice(0, 600), e ? { stapel: plStapel(e) } : undefined);
    };
  }
  window.addEventListener('pagehide', () => { plog('app', 'Seite wird geschlossen'); plFlush(); });
  setInterval(plFlush, 1500);
}

// ---------------------------------------------------------------- Mehrspieler: Zähler, die mp.js, net.js und mpwelt.js füllen
// netz[art] = [aus Anzahl, aus Bytes, ein Anzahl, ein Bytes]; spruenge: wie weit gespiegelte Figuren beim Gast springen
const plNetz = {};
const plSpr = { n: 0, gross: 0, max: 0, weg: 0 };
export function plogNetz(art, aus, bytes) {
  const e = plNetz[art] || (plNetz[art] = [0, 0, 0, 0]);
  if (aus) { e[0]++; e[1] += bytes; } else { e[2]++; e[3] += bytes; }
}
export function plogSprung(d) { plSpr.n++; if (d > 2) plSpr.gross++; if (d > 6) plSpr.weg++; if (d > plSpr.max) plSpr.max = d; }
G.plogNetz = plogNetz;
G.plogSprung = plogSprung;

// ---------------------------------------------------------------- Laufend: Zustände beobachten, Hänger, Messwerte
let plVor = null, plLetzt = 0, plStartT = 0, plLadeT = 0, plMess = 0, plBilder = 0;
function plZustand() {
  const mp = G.mp;
  return { started: !!G.started, fast: !!G.fast, laden: !!G.loadingArt, mp: mp ? `${mp.role}/${mp.phase || ''}` : '', seat: mp ? mp.seat || '' : '', peers: mp && mp.peers ? mp.peers.size : 0 };
}
function plBeobachten() {
  requestAnimationFrame(plBeobachten);
  // Echte Uhr statt Bildzeitstempel: Der Zeitstempel eines Bildes stammt von seinem Beginn, ein Hänger darin fiele sonst
  // erst ins nächste Bild
  const now = performance.now();
  plBilder++;
  // Beim Erschaffen der Welt rechnet das Spiel absichtlich in langen Stücken; erst ab 5 Sekunden ist das ein Hänger
  if (plLetzt && now - plLetzt > (G.started ? 1000 : 5000)) plog('leistung', `Hänger ${Math.round(now - plLetzt)} ms`, { laden: !!G.loadingArt, schlacht: !!G.bb, belagerung: !!G.siege, sichtbar: document.visibilityState, gestartet: !!G.started });
  plLetzt = now;
  const z = plZustand();
  if (plVor) {
    if (z.started !== plVor.started && z.started) plog('laden', `Welt steht nach ${((now - plStartT) / 1000).toFixed(1)} s`);
    if (z.fast !== plVor.fast) plog('zeit', `Zeitraffer ${z.fast ? 'an' : 'aus'}`);
    if (z.laden !== plVor.laden) {
      if (z.laden) plLadeT = now; else plog('laden', `Bilder nachgeladen in ${((now - plLadeT) / 1000).toFixed(1)} s`);
    }
    if (z.mp !== plVor.mp || z.seat !== plVor.seat) plog('mp', `Mehrspieler: ${z.mp || 'aus'}${z.seat ? ' Sitz ' + z.seat : ''}`);
    if (z.peers !== plVor.peers) plog('mp', `Mitspieler verbunden: ${z.peers}`, G.mp && G.mp.peers ? [...G.mp.peers.values()].map((p) => p.name || p.id) : undefined);
  }
  plVor = z;
  if (now - plMess > 30000) { plMess = now; plMesswerte(); }
}
function plMesswerte() {
  const P = G.perf || {}, mem = performance.memory;
  const w = { fps: Math.round(P.fps || G.fpsAvg || 0), bilder30s: plBilder, langsamstes: Math.round(P.worst || 0), rechnen: +(P.sim || 0).toFixed(1), zeichnen: +(P.draw || 0).toFixed(1),
    figuren: P.units || (G.units ? G.units.length : 0), gruppen: G.groups ? G.groups.length : 0, heapMB: mem ? Math.round(mem.usedJSHeapSize / 1048576) : null, zoom: G.cam ? +G.cam.zoom.toFixed(2) : null, grafik: G.grafik || null };
  plBilder = 0;
  if (G.started) plog('leistung', 'Messwerte', w);
  const mp = G.mp;
  if (mp) {
    const arten = Object.entries(plNetz).sort((a, b) => (b[1][1] + b[1][3]) - (a[1][1] + a[1][3]));
    const kb = (b) => Math.round(b / 102.4) / 10;
    const summe = arten.reduce((a, [, e]) => [a[0] + e[1], a[1] + e[3]], [0, 0]);
    plog('mp', `Netz 30 s: aus ${kb(summe[0])} KB, ein ${kb(summe[1])} KB`, {
      arten: Object.fromEntries(arten.slice(0, 12).map(([k, e]) => [k, `${e[0]}/${kb(e[1])}KB aus, ${e[2]}/${kb(e[3])}KB ein`])),
      rueckstauKB: mp.tr && mp.tr.rueckstau ? kb(mp.tr.rueckstau()) : 0,
      mitspieler: mp.peers ? [...mp.peers.values()].map((p) => ({ name: p.name, sitz: p.seat || '', stilleS: +(performance.now() / 1000 - p.last).toFixed(1) })) : [],
      gastgeberStilleS: mp.role === 'guest' && mp.lastHost ? +(performance.now() / 1000 - mp.lastHost).toFixed(1) : null,
    });
    if (plSpr.n) plog('mp', `Spiegel-Sprünge 30 s: ${plSpr.n} Korrekturen, ${plSpr.gross} über 2 Felder, ${plSpr.weg} über 6 (Sprung), größter ${plSpr.max.toFixed(1)}`);
    for (const k of Object.keys(plNetz)) delete plNetz[k];
    plSpr.n = plSpr.gross = plSpr.weg = plSpr.max = 0;
  }
}
if (typeof window !== 'undefined' && typeof requestAnimationFrame === 'function') {
  plStartT = performance.now();
  const info = PL_D && window.ritterDesktop.info ? (() => { try { return window.ritterDesktop.info(); } catch (e) { return null; } })() : null;
  plog('app', `Spiel geladen ${window.__aktVersion || ''} ${window.__aktBuild || ''}`.trim(), { geraet: info, bildschirm: `${screen.width}×${screen.height}@${window.devicePixelRatio}`, kerne: navigator.hardwareConcurrency, speicherGB: navigator.deviceMemory || null });
  requestAnimationFrame(plBeobachten);
}

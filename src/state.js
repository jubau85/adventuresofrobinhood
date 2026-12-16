// Gemeinsamer Zustand. G.s ist der Spielstand (wird gespeichert), der Rest ist Laufzeit.

export const G = {
  world: null,        // statische Welt (aus dem Seed erzeugt)
  s: null,            // Spielstand
  units: [],          // alle Einheiten, die gerade in der Welt sind
  groups: [],         // KI-Gruppen auf der Karte
  peasants: [],       // Dorfbewohner (nur Atmosphäre)
  animals: [],        // Tiere (nur Atmosphäre)
  gfx: 'klar',        // Grafik: klar, pixel oder retro
  projectiles: [],
  fx: [],
  cam: { x: 0, y: 0, zoom: 1 },
  view: { w: 800, h: 600, dpr: 1 },
  input: { dx: 0, dy: 0 },
  ui: { panel: null, arg: null, tab: null, sel: null },
  paused: false,
  fast: false,
  started: false,
  pendingSite: null,  // Siedlung, die beim Ankommen geöffnet wird
  nearSite: null,
  hover: null,
  clickMarker: null,
  pathBudget: 0,
  castleDirty: true,
  nextId: 1,
  time: 0,            // Echtzeit seit Start (für Animationen)
  messages: [],
  onLog: null,
};

export function uid() { return G.nextId++; }

// chatter: Geplauder (etwa „Banner wankt!“ in der Schlacht), das bei „nur wichtige Meldungen“ nicht eingeblendet wird
// Haken, an die sich mehrere Module hängen (G.onTravelerClick, G.onGroupArrive, G.onGroupDestroyed): Jeder Teil kommt
// in eine Liste, gleich in welcher Reihenfolge die Module geladen werden. Gibt ein Teil true zurück, ist das Ereignis
// erledigt, und die übrigen werden nicht mehr gefragt.
const G_HOOKS = {};
export function addHook(name, fn) {
  const list = G_HOOKS[name] || (G_HOOKS[name] = []);
  list.push(fn);
  G[name] = (...a) => { for (const f of list) if (f(...a) === true) return true; return false; };
}
export function log(text, kind = 'info', chatter = false) {
  G.messages.push({ text, kind, t: performance.now(), chatter });
  // Geht nicht: zu wenig Geld oder Waren
  if (kind === 'bad' && G.sfx && /^(Nicht genug|Zu wenig)/.test(text)) G.sfx('UI-019', 0.6);
  if (G.plog && !chatter) G.plog('meldung', `${kind === 'info' ? '' : kind + ': '}${text}`);
  if (G.messages.length > 60) G.messages.shift();
  // Chronik: alles zum Nachlesen, mit Tag und Uhrzeit (wird mit dem Spielstand gesichert)
  if (G.s) {
    const c = G.s.chronik || (G.s.chronik = []);
    c.push({ text, kind, day: G.s.day, time: Math.round(G.s.time) });
    if (c.length > 500) c.splice(0, c.length - 500);
  }
  if (G.onLog) G.onLog();
}

// Name und Farben des Spielers (im Startmenü gewählt)
// Versionsnummer (tools/build.mjs schreibt sie in die gebaute Seite; aus den Quellen gestartet: Entwicklungsstand)
export function gameVersion() { return (typeof window !== 'undefined' && window.__aktVersion) || null; }
// Ausgabe des Spiels: 'voll' (ganz Europa, Mehrspieler, Testfeld und Testmodus) oder 'england' (nur die kleine Kampagne:
// ohne Große Kampagne, Mehrspieler, Testfeld und Cheats). Der Build setzt sie (tools/build.mjs --ausgabe england, Setup
// mit desktop/build-setup.mjs --england); aus den Quellen zum Ausprobieren mit index.html?ausgabe=england
export const AUSGABE = (() => {
  if (typeof window === 'undefined') return 'voll';
  if (window.__aktAusgabe === 'england') return 'england';
  try { return new URLSearchParams(window.location.search).get('ausgabe') === 'england' ? 'england' : 'voll'; } catch (e) { return 'voll'; }
})();
export const NUR_ENGLAND = AUSGABE === 'england';
// Steam-Shopseite des Hauptspiels (https://store.steampowered.com/app/<AppID>/), für „Auf die Steam-Wunschliste“ im
// Hauptmenü und im Ausblick (ui.js steamWunsch). Leer, solange es die Seite noch nicht gibt: Dann sagt der Knopf das
export const STEAM_SEITE = '';
export function versionText() {
  const v = gameVersion(), b = typeof window !== 'undefined' && window.__aktBuild, a = NUR_ENGLAND ? ' · Ausgabe England' : '';
  return v ? `Version ${v}${a}${b ? ` · Build ${b.slice(0, 7)}` : ''}` : `Entwicklungsstand (aus den Quellen)${a}`;
}
// Stärke von Gegnern, die mit der Spielzeit wächst (Räuber, Gegenangriffe, Belagerer): in den ersten Jahren rasch, dann
// gegen die Obergrenze a + b. Früher wuchsen sie ohne Ende mit dem Tag; im Langzeitlauf (50 Jahre) griffen nach 40
// Jahren Räuber mit 1400 an, eine voll ausgebaute Burg hält etwa 300.
export function tagStaerke(a, b, tau = 100) { return a + b * (1 - Math.exp(-((G.s && G.s.day) || 0) / tau)); }
// F5: Liegt ein Feind vor dem Ort? Echte Belagerung (siege.js) oder ein Heerführer davor (heerfuehrer.js meldet über G.cmdBelagert).
// Ein belagerter Ort ist abgeschottet: keine Turniere, Feste, Messen, keine Händler, die ihn ansteuern.
export function ortBelagert(s) {
  const id = s && (typeof s === 'string' ? s : s.id);
  if (!id || !G.s) return false;
  const sg = G.siege;
  if (sg && sg.site && (sg.site === id || sg.site.id === id)) return true;
  return !!(G.cmdBelagert && G.cmdBelagert(id));
}
export function homeName() { return (G.s && G.s.castleName) || 'Ashcombe'; }
export function playerColor() { return (G.s && G.s.color) || '#2c4f86'; }

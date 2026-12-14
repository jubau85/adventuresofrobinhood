// Speichern und Laden: im Browser über localStorage, in der Desktop-App (desktop/) als Datei im Benutzerordner über die
// Brücke window.ritterDesktop (dort später auch für die Steam Cloud). Die Welt wird aus dem Seed neu erzeugt.

import { SHIRES } from './shires.js';
import { prepareSeatLayouts } from './castle.js';
import { spLocale } from './sprache.js';
import { G, NUR_ENGLAND } from './state.js';
import { SAVE_KEY, SAVE_VERSION, FACTION_IDS } from './data.js';
import { generateWorld } from './world.js';
import { wegeNachLaden } from './strassen.js';
import { makeUnit, spawnGroup, rebuildUnits, spawnPeasants } from './units.js';
import { ensureTownStock, townsKompakt, townsVoll } from './economy.js';
import { troopSaveData, bannerSaveData, restoreTroops } from './banner.js';
import { siegeSnapshot } from './siege.js';

function unitData(u) {
  return {
    id: u.id, kind: u.kind, name: u.name, cls: u.cls, level: u.level, xp: u.xp, eq: { ...u.eq },
    hp: Math.round(u.hp), x: u.x, y: u.y, mounted: u.mounted, status: u.status, woundedDays: u.woundedDays, captive: u.captive || null,
    wage: u.wage, cost: u.cost, look: u.look, npcType: u.npcType, female: u.female, tunic: u.tunic, hair: u.hair, seat: u.seat,
    // Charakter eines Gefährten (banner.js): wächst mit seinen Schlachten
    pers: u.pers || null,
    // Wesensart (wesen.js): die Farben bleiben, auch wenn die Züge wachsen
    wesen: u.wesen || null,
    // Lebenslauf (units.js laufPlus): Schlachten, Belagerungen, Aufträge …
    lauf: u.lauf || null,
    // Einquartiert (banner.js quartier): liegt auf der Burg, bis du ihn abholst
    quartier: !!u.quartier,
  };
}

export function serialize() { return JSON.stringify(saveData()); }
export function saveData() {
  // Eine laufende Belagerung steht im Belagerungsbuch (G.s.belag): Mannstärken auf den Stand bringen
  siegeSnapshot();
  const s = G.s;
  const data = {
    v: SAVE_VERSION,
    savedAt: Date.now(),
    nextId: G.nextId,
    s: {
      ...s,
      player: unitData(s.player),
      companions: s.companions.map(unitData),
      // Truppen und Banner (banner.js), ohne die Leihtruppen einer Probeschlacht
      troops: troopSaveData(unitData),
      banners: bannerSaveData(),
      castle: { ...s.castle, recruits: s.castle.recruits.map(unitData) },
      // Märkte ohne leere Lager (economy.js townsKompakt)
      towns: townsKompakt(s.towns),
    },
    groups: G.groups.filter((g) => !g.army && !g.defender && !g.mirror).map((g) => ({ id: g.id, type: g.type, x: g.x, y: g.y, home: g.home, provoked: g.provoked, questId: g.questId, members: g.members.map(unitData),
      // Reisende in der Nähe, ein Zug unter deinem Geleit (verkehr.js)
      local: g.local || undefined, escort: g.escort || undefined, escortTo: g.escortTo, escortLen: g.escortLen, ambushAt: g.ambushAt, started: g.started || undefined, forced: g.escort ? g.forced : undefined })),
  };
  return data;
}

export function deserialize(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (!data || data.v !== SAVE_VERSION) throw new Error('Der Spielstand passt nicht zu dieser Version.');
  const s = data.s;
  townsVoll(s.towns);
  // Kleine Kampagne (s.england): wieder nur England und Wales
  G.world = generateWorld(s.seed, { mp: !!s.mpWorld, seats: Object.keys(SHIRES), england: !!s.england && !s.mpWorld });
  prepareSeatLayouts();
  G.nextId = 1;
  const pLauf = s.player.lauf;
  s.player = makeUnit(s.player);
  // Ältere Spielstände: die erfüllten Aufträge des Hauses als Anfang des Lebenslaufs
  s.player.lauf = pLauf || { auftraege: (s.stats && s.stats.quests) || 0 };
  s.companions = s.companions.map((c) => { const u = makeUnit(c); if (c.pers) u.pers = c.pers; if (c.wesen) u.wesen = c.wesen; if (c.lauf) u.lauf = c.lauf; if (c.quartier) u.quartier = true; return u; });
  s.castle.recruits = (s.castle.recruits || []).map((c) => makeUnit(c));
  s.troops = restoreTroops(s.troops);
  for (const f of FACTION_IDS) if (s.rep[f] == null) s.rep[f] = 0;
  G.s = s;
  G.groups = []; G.units = []; G.projectiles = []; G.fx = []; G.extras = []; G.feldscher = null; G.tour = null; G.exec = null; G.siege = null; G.bb = null;
  for (const gd of data.groups) {
    const g = spawnGroup(gd.type, { pos: { x: gd.x, y: gd.y }, questId: gd.questId, members: gd.members });
    if (g) {
      g.id = gd.id; g.home = gd.home; g.provoked = gd.provoked;
      if (gd.local) g.local = true;
      if (gd.escort) Object.assign(g, { escort: gd.escort, escortTo: gd.escortTo, escortLen: gd.escortLen, ambushAt: gd.ambushAt || [], started: !!gd.started, forced: gd.forced || null });
    }
  }
  G.nextId = Math.max(G.nextId, data.nextId);
  pruneRemovedSites();
  // F32: Gespeichert während der Siegerehrung: Das Turnier ist entschieden (Preis bezahlt), die Ehrung selbst steht nicht
  // im Spielstand. Sonst würfelte der Tageswechsel es ohne dich noch einmal aus („nicht erschienen“).
  if (G.s.tourney && G.s.tourney.gekroent) G.s.tourney.done = true;
  ensureTownStock();
  spawnPeasants();
  rebuildUnits();
  // Neue Straßen (strassen.js) wieder in die frisch erzeugte Welt legen
  wegeNachLaden();
}

// Mehrspieler-Gast: der eigene Stand (Held, Gefolge, Truppen, Burg, Gold, Aufträge …) kommt vom Gastgeber zurück
// (mpsave.js), die gemeinsame Welt w ebenfalls von ihm. extra: was der Platz vorgibt (Grafschaft, Burgname).
export function restoreStand(st, w, extra) {
  const s = { ...st.s };
  G.nextId = 1;
  s.player = makeUnit(s.player);
  s.companions = (s.companions || []).map((c) => { const u = makeUnit(c); if (c.pers) u.pers = c.pers; if (c.wesen) u.wesen = c.wesen; if (c.quartier) u.quartier = true; return u; });
  s.castle = { ...(s.castle || {}), recruits: ((s.castle || {}).recruits || []).map((c) => makeUnit(c)) };
  for (const f of FACTION_IDS) if (!s.rep || s.rep[f] == null) (s.rep || (s.rep = {}))[f] = 0;
  G.s = { ...s, ...w, ...extra };
  // Truppen erst jetzt: Sie tragen die Farbe des Herrn (G.s.color)
  G.s.troops = restoreTroops(s.troops);
  G.nextId = Math.max(G.nextId, st.nextId || 1);
  wegeNachLaden();
}

// Orte, die es in dieser Fassung nicht mehr gibt: Aufträge, Turnier und Urteil dort verfallen
function pruneRemovedSites() {
  const ids = new Set(G.world.sites.map((s) => s.id));
  const s = G.s;
  s.quests = (s.quests || []).filter((q) => ids.has(q.from) && (!q.target || ids.has(q.target)));
  for (const id of Object.keys(s.towns || {})) if (!ids.has(id)) delete s.towns[id];
  if (s.tourney && !ids.has(s.tourney.site)) s.tourney = null;
  if (s.hanging && !ids.has(s.hanging.site)) s.hanging = null;
}

const desktopStore = () => (typeof window !== 'undefined' && window.ritterDesktop && window.ritterDesktop.saves) || null;
function storeWrite(key, text) {
  const d = desktopStore();
  if (d) return d.write(key, text);
  localStorage.setItem(key, text);
  return true;
}
function storeRead(key) {
  const d = desktopStore();
  if (d) return d.read(key);
  return localStorage.getItem(key);
}

// Die England-Ausgabe (state.js NUR_ENGLAND) speichert unter eigenem Schlüssel: Im Browser teilen sich beide Ausgaben den
// Speicher, und ein Spielstand der großen Karte ließe sich dort nicht spielen
const STAND_KEY = NUR_ENGLAND ? `${SAVE_KEY}-england` : SAVE_KEY;

export function saveGame() {
  try {
    return storeWrite(STAND_KEY, serialize()) !== false;
  } catch (e) {
    return false;
  }
}

export function readSave() {
  try {
    const raw = storeRead(STAND_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data.v !== SAVE_VERSION) return null;
    if (NUR_ENGLAND && !(data.s && data.s.england)) return null;
    return data;
  } catch (e) {
    return null;
  }
}

// Mehrspieler: die Partie des Gastgebers mit den Ständen aller Mitspieler (mpsave.js), getrennt vom Einzelspiel
export const MP_SAVE_KEY = 'a-knights-tale-mp';
// Im Browser teilen sich Einzelspiel und Partie einen kleinen Speicher (localStorage, etwa 5 MB): Reicht er nicht,
// bleiben von den Gruppen der Welt nur die der Aufträge; die übrigen (Händler, Banden, Pilger) füllt die Welt neu auf.
export function writeMpSave(data) {
  try { if (storeWrite(MP_SAVE_KEY, JSON.stringify(data)) !== false) return true; } catch (e) { /* zu groß */ }
  try { return storeWrite(MP_SAVE_KEY, JSON.stringify({ ...data, groups: (data.groups || []).filter((g) => g.questId) })) !== false; } catch (e) { return false; }
}
export function readMpSave() {
  try {
    const raw = storeRead(MP_SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && data.v === SAVE_VERSION && data.s && data.s.mpWorld && data.mp ? data : null;
  } catch (e) {
    return null;
  }
}
export function mpSaveSummary(data = readMpSave()) {
  if (!data) return null;
  const d = new Date(data.savedAt), stands = Object.values(data.mp.stands || {}).filter((e) => e && e.name).map((e) => e.name);
  return { room: data.mp.room || 'burg', day: data.s.day, host: data.s.player.name, players: [data.s.player.name, ...stands],
    when: `${d.toLocaleDateString(spLocale())} ${d.toLocaleTimeString(spLocale(), { hour: '2-digit', minute: '2-digit' })}` };
}

export function saveSummary(data = readSave()) {
  if (!data) return null;
  const d = new Date(data.savedAt);
  return `${data.s.player.name}, Tag ${data.s.day} (${d.toLocaleDateString(spLocale())} ${d.toLocaleTimeString(spLocale(), { hour: '2-digit', minute: '2-digit' })})`;
}

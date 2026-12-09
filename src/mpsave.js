// Mehrspieler-Partie speichern: Der Gastgeber sichert die gemeinsame Welt mit seinem eigenen Stand (wie im
// Einzelspiel, aber unter eigenem Schlüssel, save.js MP_SAVE_KEY) und dazu den Stand jedes Mitspielers: Held, Gefolge,
// Truppen und Banner, Burg, Gold, Waren, Aufträge, Ansehen. Die Gäste schicken ihn, wenn der Gastgeber speichert
// (jeden Morgen und auf Wunsch), und wenn sie gehen. Geladen wird in der Lobby (mp.js mpLobbyHost mit dem Spielstand):
// Wer unter seinem alten Namen beitritt, bekommt Grafschaft und Stand zurück. Das gilt auch in einer laufenden
// Partie: Wer geht und wiederkommt, macht weiter, wo er war.

import { G } from './state.js';
import { mpOn, mpOnTick, mpSendTo, mpBroadcast, mpSeatOf, SHARED_KEYS } from './mp.js';
import { HERREN_WELT_KEYS } from './mpherren.js';
import { saveData, writeMpSave } from './save.js';
import { SAVE_VERSION } from './data.js';
import { SHIRES } from './shires.js';

// Nach einer Antwort eines Gastes kurz warten, ob noch mehr kommen, dann einmal schreiben (nach der echten Uhr: Bei wenigen
// Bildern je Sekunde ist dt gedeckelt, main.js, und die Partie würde sonst viel später geschrieben)
const STAND_WAIT = 2.5, STAND_MAX = 4e6;

// Was dem Spieler allein gehört: alles außer der gemeinsamen Welt, den Märkten, dem Belagerungsbuch (die
// Belagerungen rechnet der Gastgeber) und der Welt der Herren (mpherren.js)
export function ownStand() {
  const d = saveData();
  for (const k of [...SHARED_KEYS, 'towns', 'belag', ...HERREN_WELT_KEYS]) delete d.s[k];
  delete d.groups;
  return d;
}
function standEntry(d) {
  const s = d.s, p = s.player;
  return { name: String(p.name || '').slice(0, 24), color: s.color, arms: s.arms, female: !!p.female, at: Date.now(), data: d };
}
function validStand(d) {
  if (!d || typeof d !== 'object' || d.v !== SAVE_VERSION || !d.s || typeof d.s !== 'object' || !d.s.player || typeof d.s.player.name !== 'string') return false;
  try { return JSON.stringify(d).length < STAND_MAX; } catch (e) { return false; }
}

// Gastgeber: Partie schreiben; ask: vorher die Gäste um ihren Stand bitten (ihre Antworten schreiben gleich noch einmal)
export function mpSaveNow(ask) {
  const mp = G.mp;
  if (!mp || mp.role !== 'host' || !G.s) return false;
  const data = saveData();
  data.mp = { room: mp.room, known: mp.known || {}, stands: {} };
  for (const [seat, e] of Object.entries(mp.stands || {})) if (SHIRES[seat] && seat !== mp.seat && e && e.name) data.mp.stands[seat] = e;
  const ok = writeMpSave(data);
  if (ask && mp.peers.size) mpBroadcast('standBitte', {});
  return ok;
}

// Gast: eigenen Stand an den Gastgeber
export function mpSendStand() {
  const mp = G.mp;
  if (!mp || mp.role !== 'guest' || !mp.welcomed || !mp.hostId || !G.started) return false;
  mpSendTo(mp.hostId, 'stand', ownStand());
  return true;
}

// Gast: „Speichern“ im Menü sichert die ganze Partie beim Gastgeber (höchstens alle zehn Sekunden)
export function mpAskSave() {
  const mp = G.mp;
  if (!mpSendStand()) return false;
  mpSendTo(mp.hostId, 'sichern', {});
  return true;
}
mpOn('sichern', (mp) => {
  const now = performance.now() / 1000;
  if (mp.role !== 'host' || now - (mp.askedSave || -99) < 10) return;
  mp.askedSave = now;
  mpSaveNow(true);
});
mpOn('standBitte', (mp, from) => { if (mp.role === 'guest' && from === mp.hostId) mpSendStand(); });
mpOn('stand', (mp, from, d) => {
  if (mp.role !== 'host') return;
  const seat = mpSeatOf(from);
  if (!seat || !SHIRES[seat] || seat === mp.seat || !validStand(d)) return;
  (mp.stands || (mp.stands = {}))[seat] = standEntry(d);
  mp.saveAt = performance.now() / 1000 + STAND_WAIT;
});
// Der Gastgeber geht: Wer nach ihm Gastgeber wird, braucht die Stände (auch den seinen), um sie weiter zu sichern
mpOn('staende', (mp, from, d) => {
  if (mp.role !== 'guest' || from !== mp.hostId || !d || typeof d.stands !== 'object') return;
  const out = {};
  for (const [seat, e] of Object.entries(d.stands)) if (SHIRES[seat] && e && validStand(e.data)) out[seat] = standEntry(e.data);
  mp.stands = out;
});
mpOnTick((mp) => {
  if (mp.role !== 'host' || !(mp.saveAt > 0) || performance.now() / 1000 < mp.saveAt) return;
  mp.saveAt = 0;
  mpSaveNow(false);
});

G.mpBeforeLeave = (mp) => {
  if (!G.started || !G.s) return;
  if (mp.role === 'guest') mpSendStand();
  else if (mp.role === 'host' && mp.peers.size) {
    const stands = { ...(mp.stands || {}) };
    if (mp.seat) stands[mp.seat] = standEntry(ownStand());
    mpBroadcast('staende', { stands });
  }
};
G.mpSaveNow = mpSaveNow;
G.mpSendStand = mpSendStand;
G.mpAskSave = mpAskSave;
// Für Tests
if (typeof window !== 'undefined') window.__ritterSave = { ownStand, mpSaveNow, mpSendStand };

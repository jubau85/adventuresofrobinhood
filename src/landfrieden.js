// Landfrieden: Ein König ruft für sein Land den Landfrieden aus (für 40 bis 80 Tage). Solange er gilt, ist jede Fehde
// verboten: Wer dort Truppen, Reisende oder Steuereintreiber einer Partei angreift, eine Burg belagert, einem Baron die
// Fehde ansagt oder einen Kerker stürmt, bricht ihn. Jeder Bruch kostet Ansehen beim König; nach drei Brüchen erklärt
// er dem Friedensbrecher den Krieg (seine Leute sind ihm dann feind). Die Barone halten sich daran, nur Rebellen nicht,
// und die zahlen Buße. Die Kriege der Könige selbst gehen weiter.
// Wo ein Krieg um das Land noch nicht entschieden ist (England, die Normandie mit Frankreich), ruft niemand Landfrieden
// aus. Stand: G.s.landfrieden (gemeinsam, der Gastgeber würfelt) = { reich: { since, until } }; deine Brüche
// G.s.lfBreach = { reich: 2 }, Kriegserklärungen G.s.lfWar = { reich: Tag }.

import { G, log } from './state.js';
import { FACTIONS } from './data.js';
import { randInt } from './rng.js';
import { changeRep } from './politics.js';
import { THEATERS, THEATER_IDS, warEnded, warLog } from './war.js';
import { landAt } from './world.js';

export const KINGDOMS = {
  england: { name: 'England', in: 'in England', realms: ['en', 'wa'], faction: 'normannen', king: 'Prinz Johann', theater: 'england' },
  frankreich: { name: 'Frankreich', in: 'in Frankreich', realms: ['fr', 'ok', 'fl'], faction: 'franken', king: 'König Philipp', theater: 'normandie' },
  reich: { name: 'das Reich', in: 'im Reich', realms: ['de', 'rh'], faction: 'kaiser', king: 'Kaiser Heinrich' },
  daenemark: { name: 'Dänemark', in: 'in Dänemark', realms: ['dk'], faction: 'daenen', king: 'König Knut' },
  schottland: { name: 'Schottland', in: 'in Schottland', realms: ['sc'], faction: 'schotten', king: 'König Wilhelm' },
  polen: { name: 'Polen', in: 'in Polen', realms: ['pl'], faction: 'kleinpolen', king: 'der Herzog von Krakau' },
};
const POINTS = { angriff: 1, pvp: 1, belagerung: 2, fehde: 2, kerker: 2 };
const WAR_AT = 3;

export function kingdomOfRealm(realm) { return Object.keys(KINGDOMS).find((k) => KINGDOMS[k].realms.includes(realm)) || null; }
// Ist England entschieden, ruft der Sieger aus (Richard über seine Getreuen)
export function kingOf(k) {
  const K = KINGDOMS[k];
  if (k === 'england' && warEnded('england') === 'richard') return { name: 'König Richard', faction: 'sachsen' };
  return { name: K.king, faction: K.faction };
}
function realmAt(x, y) {
  const W = G.world, land = landAt(W, x, y);
  let best = null, bd = Infinity;
  for (const s of W.sites) { if (s.land !== land) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  return best ? best.realm : null;
}
export function landfrieden() { return (G.s && G.s.landfrieden) || {}; }
export function activeAt(k) { const L = landfrieden()[k]; return L && L.until >= G.s.day ? L : null; }
// Gilt hier gerade Landfrieden? (für die Barone und die Anzeige)
export function lfAt(site) { const k = site && kingdomOfRealm(site.realm); return k && activeAt(k) ? k : null; }
G.lfAt = lfAt;

// ---------------------------------------------------------------- Tageslauf
G.dailyLandfrieden = (world) => {
  const L = G.s.landfrieden || (G.s.landfrieden = {});
  if (world) {
    for (const k of Object.keys(KINGDOMS)) {
      const K = KINGDOMS[k], cur = L[k];
      if (cur && cur.until < G.s.day) {
        delete L[k];
        warLog(`Der Landfrieden ${K.in} ist abgelaufen. Fehden sind wieder erlaubt.`, 'info');
        continue;
      }
      if (cur) continue;
      // Wo der Krieg um das Land noch tobt, ruft niemand Landfrieden aus
      if (K.theater && !warEnded(K.theater)) continue;
      if (Math.random() < 0.012) {
        L[k] = { since: G.s.day, until: G.s.day + randInt(40, 80) };
        warLog(`${capLf(kingOf(k).name)} ruft ${K.in} den Landfrieden aus: Bis Tag ${L[k].until} ist jede Fehde verboten. Wer ihn bricht, bekommt es mit ihm zu tun.`, 'gold');
      }
    }
  }
  // Deine Brüche verfallen mit dem Landfrieden
  const B = G.s.lfBreach || {};
  for (const k of Object.keys(B)) if (!activeAt(k)) delete B[k];
};
const capLf = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// ---------------------------------------------------------------- Bruch
// where: ein Ort oder eine Gruppe (x, y); kind: angriff, belagerung, fehde, kerker, pvp
G.onBreach = (where, kind) => {
  if (!G.s || !where) return;
  const realm = where.realm || realmAt(where.x, where.y);
  const k = realm && kingdomOfRealm(realm);
  if (!k || !activeAt(k)) return;
  const K = KINGDOMS[k], king = kingOf(k), pts = POINTS[kind] || 1;
  const B = G.s.lfBreach || (G.s.lfBreach = {});
  B[k] = (B[k] || 0) + pts;
  changeRep(king.faction, -8 * pts);
  if (B[k] >= WAR_AT && !(G.s.lfWar && G.s.lfWar[k] && G.s.lfWar[k] >= activeAt(k).since)) {
    (G.s.lfWar || (G.s.lfWar = {}))[k] = G.s.day;
    const r = G.s.rep[king.faction] || 0;
    if (r > -70) changeRep(king.faction, -70 - r);
    warLog(`Du hast den Landfrieden ${K.in} immer wieder gebrochen. ${capLf(king.name)} erklärt dir den Krieg! Seine Leute (${FACTIONS[king.faction].name}) sind jetzt deine Feinde.`, 'bad');
  } else {
    log(`Du brichst den Landfrieden ${K.in}! ${capLf(king.name)} wird das nicht dulden (Ansehen ${FACTIONS[king.faction].name} −${8 * pts}, Bruch ${B[k]} von ${WAR_AT}).`, 'bad');
  }
};

// Für die Politik-Tafel
export function landfriedenList() {
  return Object.keys(KINGDOMS).map((k) => {
    const L = activeAt(k), K = KINGDOMS[k];
    return { k, name: K.name, in: K.in, king: kingOf(k).name, faction: kingOf(k).faction, until: L ? L.until : null, active: !!L,
      blocked: !!(K.theater && !warEnded(K.theater)), breaches: (G.s.lfBreach || {})[k] || 0, war: (G.s.lfWar || {})[k] || null };
  });
}
export const LF_WAR_AT = WAR_AT;
if (typeof window !== 'undefined') window.__ritterLandfrieden = { landfriedenList, activeAt, kingdomOfRealm };

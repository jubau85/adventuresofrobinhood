// Greifvögel: Habicht am Tag, Waldkauz in der Nacht. Gerendert in Blender (tools/greifvoegel.py) als Bildbogen mit acht
// Flugrichtungen und acht Haltungen, gepackt mit tools/greifvoegel_packen.py; gezeichnet in render.js (drawGreif).
// Sie leben nur in der Nähe des Helden und werden nicht gespeichert:
// - Habicht: kommt bei Tag über Wald und Waldrand, kreist und ruft, stößt auf einen Hasen oder ein Dorfhuhn herab,
//   rupft die Beute am Boden und lässt Federn liegen (Rupfung). Kommt jemand zu nahe, streicht er mit der Beute ab.
// - Waldkauz: sitzt nachts in einem Baum nahe beim Helden und ruft, gleitet lautlos zu Boden, wenn er eine Maus hört,
//   und fliegt danach in einen anderen Baum. Wer unter seinen Baum tritt, scheucht ihn auf.
// Beim Mehrspieler-Gast fliegen sie nur (die Tiere rechnet der Gastgeber).
import { G, log } from './state.js';
import { T } from './data.js';
import { chunkObjs, isWalkable, tileAt } from './world.js';
import { darkness } from './sim.js';
import { sfxAt } from './audio.js';

// <bogen> Zellen, Fußpunkt und Maßstab der Bögen (von tools/greifvoegel_packen.py geschrieben, nicht von Hand ändern)
export const GREIF_BOGEN = {
  habicht: { zelle: [106, 105, 53.0, 83.8], k: 0.1983, flug: 8.53, unter: 1.84 },
  eule: { zelle: [98, 91, 49.0, 78.4], k: 0.1984, flug: 8.53, unter: 1.09 },
};
// </bogen>
// Spalten der Bögen
export const GREIF_POSE = { gleiten: 0, schlag_oben: 1, schlag_mitte: 2, schlag_unten: 3, stoss: 4, tragen: 5, sitzen: 6, sitzen_blick: 7 };
const GREIF_ART = {
  habicht: { name: 'Habicht', v: 1.3, stossV: 3.4, hoch: 74, ruf: 'WLD-049' },
  eule: { name: 'Waldkauz', v: 1.1, stossV: 1.8, hoch: 0, ruf: 'WLD-018' },
};
const greifGast = () => !!(G.mp && G.mp.role === 'guest');
let greifListe = [], greifPruefT = 4, greifNr = 0;
// Höhe eines Sitzplatzes im Baum in Weltbildpunkten (render.js meldet sie aus dem Baumbild an)
let greifAstHoehe = () => 40;
export function greifSetzeAst(fn) { greifAstHoehe = fn; }
export function greifvoegel() { return greifListe; }
// Für Proben: einen Vogel sofort holen (art: habicht oder eule), Zustand ansehen
export function greifHolen(art) { greifPruefT = 0; return greifNeu(art, true); }

function greifFern(b, p) { return Math.abs(b.x - p.x) + Math.abs(b.y - p.y); }
function greifWaldNah(W, x, y, r) {
  let n = 0;
  for (let dy = -r; dy <= r; dy += 2) for (let dx = -r; dx <= r; dx += 2) if (tileAt(W, x + dx, y + dy) === T.FOREST) n++;
  return n;
}
// Bäume (Laub und Nadel) um einen Punkt im Abstand r0..r1
function greifBaeume(W, x, y, r0, r1) {
  const CN = W.CN, CH = W.N / CN, out = [];
  for (let cy = Math.max(0, Math.floor((y - r1) / CH)); cy <= Math.min(CN - 1, Math.floor((y + r1) / CH)); cy++) {
    for (let cx = Math.max(0, Math.floor((x - r1) / CH)); cx <= Math.min(CN - 1, Math.floor((x + r1) / CH)); cx++) {
      for (const o of chunkObjs(W, cy * CN + cx)) {
        if (o.kind !== 'laub' && o.kind !== 'nadel') continue;
        const d = Math.hypot(o.x - x, o.y - y);
        if (d >= r0 && d <= r1) out.push(o);
      }
    }
  }
  return out;
}
function greifRichtung(b, dx, dy) { const l = Math.hypot(dx, dy); if (l > 1e-4) { b.rx = dx / l; b.ry = dy / l; } }

function greifNeu(art, sofort) {
  const W = G.world, p = G.s.player;
  if (!W || !p) return null;
  if (art === 'habicht') {
    // aus der Ferne über den Wald heran; kreisen über einem Punkt am Waldrand nahe beim Helden
    if (!sofort && greifWaldNah(W, p.x, p.y, 10) < 6) return null;
    const a = Math.random() * Math.PI * 2;
    const cx = p.x + Math.cos(a + 2) * (3 + Math.random() * 3), cy = p.y + Math.sin(a + 2) * (3 + Math.random() * 3);
    const b = { id: ++greifNr, art, x: p.x + Math.cos(a) * 16, y: p.y + Math.sin(a) * 16, h: 90, zustand: 'anflug', t: 0,
      cx, cy, r: 2.6 + Math.random() * 1.6, w: (Math.random() < 0.5 ? 1 : -1) * 0.42, wink: 0, rufT: 3 + Math.random() * 6,
      schlagT: 0, rx: 1, ry: 0, beute: null, runden: 0 };
    greifListe.push(b);
    return b;
  }
  const baeume = greifBaeume(W, p.x, p.y, 4, 11);
  if (!baeume.length) return null;
  const o = baeume[Math.floor(Math.random() * baeume.length)];
  const b = { id: ++greifNr, art, x: o.x, y: o.y, h: greifAstHoehe(o), baum: o, zustand: 'sitzt', t: 0, rufT: 2 + Math.random() * 6,
    jagdT: 25 + Math.random() * 30, blickT: 3, blick: false, rx: Math.random() < 0.5 ? 1 : -1, ry: 0.4 };
  greifListe.push(b);
  return b;
}

// Beute für den Habicht: Hasen und Hühner unter seinem Kreis
function greifBeuteSuchen(b) {
  let best = null, bd = 9;
  for (const a of G.animals) {
    if (a.dead || a.mirror || (a.kind !== 'hase' && a.kind !== 'huhn')) continue;
    const d = Math.hypot(a.x - b.cx, a.y - b.cy);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

// Ein Stück auf ein Ziel zu; gibt den Restabstand zurück
function greifZiehe(b, tx, ty, v, dt) {
  const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
  if (d < 1e-4) return 0;
  const s = Math.min(d, v * dt);
  b.x += (dx / d) * s; b.y += (dy / d) * s;
  greifRichtung(b, dx, dy);
  return d - s;
}

function greifHabicht(b, dt, p) {
  const A = GREIF_ART.habicht;
  b.t += dt;
  if (b.schlagT > 0) b.schlagT -= dt;
  switch (b.zustand) {
    case 'anflug': {
      const ax = b.cx + b.r, ay = b.cy;
      if (greifZiehe(b, ax, ay, A.v * 1.4, dt) < 0.3) { b.zustand = 'kreisen'; b.t = 0; b.wink = 0; b.kreisT = 14 + Math.random() * 20; }
      b.h += (A.hoch - b.h) * Math.min(1, dt * 0.8);
      if (Math.random() < dt / 3) b.schlagT = 1.2;
      break;
    }
    case 'kreisen': {
      b.wink += b.w * dt;
      const nx = b.cx + Math.cos(b.wink) * b.r, ny = b.cy + Math.sin(b.wink) * b.r * 0.9;
      greifRichtung(b, nx - b.x, ny - b.y);
      b.x = nx; b.y = ny;
      b.h += (A.hoch - b.h) * Math.min(1, dt * 0.8);
      if (Math.random() < dt / 7) b.schlagT = 1 + Math.random();
      b.rufT -= dt;
      if (b.rufT <= 0) { b.rufT = 10 + Math.random() * 18; sfxAt(A.ruf, b.x, b.y, 0.7, 40); }
      if (b.t > (b.kreisT || 20)) {
        b.t = 0; b.runden++;
        const beute = greifGast() ? null : greifBeuteSuchen(b);
        if (beute) {
          b.zustand = 'stoss'; b.beute = beute; b.d0 = Math.max(1, Math.hypot(beute.x - b.x, beute.y - b.y)); b.h0 = b.h;
          sfxAt('JAG-007', b.x, b.y, 0.8, 30);
        } else if (b.runden >= 3) b.zustand = 'abflug';
        else { b.cx += (Math.random() - 0.5) * 8; b.cy += (Math.random() - 0.5) * 8; b.zustand = 'anflug'; }
      }
      break;
    }
    case 'stoss': {
      const a = b.beute;
      if (!a || a.dead || !G.animals.includes(a) || b.t > 6) { b.beute = null; b.zustand = 'abflug'; break; }
      const rest = greifZiehe(b, a.x, a.y, A.stossV, dt);
      b.h = b.h0 * Math.min(1, rest / b.d0);
      if (rest < 0.25) {
        // Der Hase schlägt manchmal einen Haken; Hühner sind leichter zu greifen
        if (Math.random() < (a.kind === 'hase' ? 0.45 : 0.3)) {
          a.flee = 3; a.wait = 0; a.goal = { x: a.x + b.rx * 3, y: a.y + b.ry * 3 };
          b.beute = null; b.zustand = 'abflug'; b.t = 0; b.schlagT = 2;
          break;
        }
        G.animals = G.animals.filter((q) => q !== a);
        if (G.s.player.huntTarget === a) G.s.player.huntTarget = null;
        sfxAt(a.kind === 'hase' ? 'WLD-038' : 'HOF-027', a.x, a.y, 0.8, 24);
        b.beute = { kind: a.kind }; b.h = 0; b.x = a.x; b.y = a.y; b.zustand = 'rupfen'; b.t = 0; b.dauer = 7 + Math.random() * 6;
        // Die Rupfung: Federn oder Haarbüschel bleiben eine Weile am Boden liegen
        G.fx.push({ kind: 'rupfung', x: a.x, y: a.y, t: 0, dur: 240, huhn: a.kind === 'huhn', seed: b.id * 7 + 3 });
        if (a.kind === 'huhn' && a.site != null && greifFern(b, p) < 30) {
          const s = G.world.sites.find((q) => q.id === a.site);
          log(`Ein Habicht schlägt ein Huhn${s ? ` in ${s.name}` : ''}.`);
        }
      }
      break;
    }
    case 'rupfen': {
      b.rufT -= dt;
      if (b.rufT <= 0) { b.rufT = 1.5 + Math.random() * 2; sfxAt('WLD-050', b.x, b.y, 0.5, 14); }
      // Wer näher kommt als drei Felder, scheucht ihn auf: Er nimmt die Beute mit
      const nah = Math.hypot(b.x - p.x, b.y - p.y) < 3 || (G.units || []).some((u) => !u.dead && !u.hidden && Math.abs(u.x - b.x) < 2 && Math.abs(u.y - b.y) < 2);
      if (nah || b.t > b.dauer) {
        if (!nah) b.beute = null;
        b.zustand = 'abflug'; b.t = 0; b.schlagT = 3;
        greifRichtung(b, b.x - p.x || 1, b.y - p.y);
      }
      break;
    }
    default: {   // abflug: vom Helden fort, steigend
      if (!b.weg) { const dx = b.x - p.x, dy = b.y - p.y, l = Math.hypot(dx, dy) || 1; b.weg = [dx / l + (Math.random() - 0.5) * 0.6, dy / l + (Math.random() - 0.5) * 0.6]; }
      greifZiehe(b, b.x + b.weg[0] * 5, b.y + b.weg[1] * 5, A.v * 1.5, dt);
      b.h += (A.hoch + 20 - b.h) * Math.min(1, dt * 0.6);
      if (b.t < 3) b.schlagT = Math.max(b.schlagT, 0.2);
      if (greifFern(b, p) > 34) b.fort = true;
    }
  }
}

function greifEule(b, dt, p) {
  const A = GREIF_ART.eule, W = G.world;
  b.t += dt;
  switch (b.zustand) {
    case 'sitzt': {
      b.h = greifAstHoehe(b.baum);
      b.rufT -= dt;
      if (b.rufT <= 0) { b.rufT = 8 + Math.random() * 16; sfxAt(A.ruf, b.x, b.y, 0.8, 35); }
      b.blickT -= dt;
      if (b.blickT <= 0) { b.blickT = 2 + Math.random() * 4; b.blick = !b.blick; }
      const nah = Math.hypot(b.x - p.x, b.y - p.y) < 2.5;
      b.jagdT -= dt;
      if (nah || b.jagdT <= 0) {
        if (nah) { b.ziel = null; b.zustand = 'umsetzen'; b.t = 0; break; }
        // Eine Maus im Gras: ein Punkt drei bis sieben Felder weiter, der begehbar ist
        for (let k = 0; k < 12; k++) {
          const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 4, x = b.x + Math.cos(a) * r, y = b.y + Math.sin(a) * r;
          if (isWalkable(W, x, y, true)) { b.ziel = { x, y }; b.d0 = r; b.h0 = b.h; break; }
        }
        b.zustand = b.ziel ? 'jagd' : 'umsetzen'; b.t = 0;
      }
      break;
    }
    case 'jagd': {
      const rest = greifZiehe(b, b.ziel.x, b.ziel.y, A.stossV, dt);
      b.h = b.h0 * Math.min(1, rest / b.d0);
      if (rest < 0.05 || b.t > 8) { b.h = 0; b.zustand = 'boden'; b.t = 0; }
      break;
    }
    case 'boden': {
      if (b.t > 2.5 || Math.hypot(b.x - p.x, b.y - p.y) < 2.5) { b.ziel = null; b.zustand = 'umsetzen'; b.t = 0; }
      break;
    }
    case 'umsetzen': {
      // in einen anderen Baum, fort vom Helden
      if (!b.ziel) {
        const l = greifBaeume(W, b.x, b.y, 3, 9).filter((o) => o !== b.baum && Math.hypot(o.x - p.x, o.y - p.y) > 3.5);
        const o = l.length ? l[Math.floor(Math.random() * l.length)] : null;
        if (!o) { b.zustand = 'abflug'; break; }
        b.ziel = o; b.d0 = Math.max(0.5, Math.hypot(o.x - b.x, o.y - b.y)); b.h0 = b.h;
      }
      const o = b.ziel, rest = greifZiehe(b, o.x, o.y, A.v * 1.4, dt), ziel = greifAstHoehe(o);
      // flach gleitend, kurz vor dem Baum aufsteigen
      const k = 1 - Math.min(1, rest / b.d0);
      b.h = b.h0 + (ziel - b.h0) * k * k;
      if (rest < 0.05) { b.baum = o; b.x = o.x; b.y = o.y; b.h = ziel; b.zustand = 'sitzt'; b.t = 0; b.ziel = null; b.jagdT = 20 + Math.random() * 30; }
      break;
    }
    default: {   // abflug: am Morgen oder ohne Bäume fort
      if (!b.weg) { const a = Math.random() * Math.PI * 2; b.weg = [Math.cos(a), Math.sin(a)]; }
      greifZiehe(b, b.x + b.weg[0] * 5, b.y + b.weg[1] * 5, A.v * 1.4, dt);
      b.h += (60 - b.h) * Math.min(1, dt * 0.5);
      if (greifFern(b, p) > 30 || b.t > 25) b.fort = true;
    }
  }
}

export function updateGreifvoegel(dt) {
  const p = G.s && G.s.player;
  if (!p || !G.world) return;
  const dunkel = darkness();
  greifPruefT -= dt;
  if (greifPruefT <= 0) {
    greifPruefT = 18 + Math.random() * 20;
    const tag = dunkel < 0.3, nacht = dunkel > 0.55;
    if (!p.hidden && tag && !greifListe.some((b) => b.art === 'habicht') && Math.random() < 0.4) greifNeu('habicht');
    if (!p.hidden && nacht && !greifListe.some((b) => b.art === 'eule') && Math.random() < 0.5) greifNeu('eule');
  }
  for (const b of greifListe) {
    if (b.fest) continue;   // für Bildproben stillgestellt
    if (b.art === 'habicht') {
      if (dunkel > 0.45 && b.zustand !== 'abflug' && b.zustand !== 'rupfen') { b.zustand = 'abflug'; b.t = 0; }
      greifHabicht(b, dt, p);
    } else {
      if (dunkel < 0.3 && b.zustand === 'sitzt') { b.zustand = 'abflug'; b.t = 0; }
      greifEule(b, dt, p);
    }
    if (greifFern(b, p) > 60) b.fort = true;
  }
  if (greifListe.some((b) => b.fort)) greifListe = greifListe.filter((b) => !b.fort);
}

// Haltung (Spalte im Bogen) zum Zeichnen
export function greifPose(b, zeit) {
  if (b.art === 'eule') {
    if (b.zustand === 'sitzt' || b.zustand === 'boden') return b.blick ? GREIF_POSE.sitzen_blick : GREIF_POSE.sitzen;
    if (b.zustand === 'jagd') return Math.max(0, 1 - b.h / Math.max(1, b.h0)) > 0.6 ? GREIF_POSE.stoss : GREIF_POSE.gleiten;
    // lautlos: kurze Flügelschläge, lange Gleitstrecken
    const q = (zeit * 2.6 + b.id) % 3;
    return q < 1 ? [GREIF_POSE.schlag_oben, GREIF_POSE.schlag_mitte, GREIF_POSE.schlag_unten, GREIF_POSE.schlag_mitte][Math.floor(q * 4)] : GREIF_POSE.gleiten;
  }
  if (b.zustand === 'rupfen') return Math.sin(zeit * 1.7 + b.id) > 0.3 ? GREIF_POSE.sitzen_blick : GREIF_POSE.sitzen;
  if (b.zustand === 'stoss') return GREIF_POSE.stoss;
  if (b.beute) return GREIF_POSE.tragen;
  if (b.schlagT > 0) return [GREIF_POSE.schlag_oben, GREIF_POSE.schlag_mitte, GREIF_POSE.schlag_unten, GREIF_POSE.schlag_mitte][Math.floor(zeit * 9 + b.id) % 4];
  return GREIF_POSE.gleiten;
}
// Zeile im Bogen (Flugrichtung): Zeile 0 fliegt nach +y, die Zeilen drehen im Uhrzeigersinn (von oben)
export function greifZeile(b) {
  const w = Math.atan2(-b.ry, b.rx) * 180 / Math.PI;
  return ((Math.round((-90 - w) / 45) % 8) + 8) % 8;
}

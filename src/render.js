// Isometrischer Renderer: Gelände mit Höhenrelief in Chunks, Objekte tiefensortiert,
// Schatten, Tiere, Vögel, Tag/Nacht, Retro-Modus (Amiga-Stil) und Minikarte.

import { G, homeName, playerColor, ortBelagert } from './state.js';
import { symBildPfad } from './symbole.js';
import { updateSeaCogs, seaCogs, ownKoggeSpot } from './nordsee.js';
import { updateRiverBarges, riverBarges } from './fluss.js';
import { flotteBilder } from './flotte.js';
import { TW, TH, CHUNK, HMAX, T, ITEMS, ROSS, FACTIONS, CASTLE_LAYOUT, BUILDINGS, FERRIES, REGIONS, geoToTile, CASTLE_TOWERS, CASTLE_PLOT, POIS, KM_PER_TILE, DAY_LEN, WAREN_BILD } from './data.js';
import { isoX, isoY, HW, HH, screenToWorld } from './iso.js';
import { hash2, mulberry32, makeNoise, rand, fbm } from './rng.js';
import { groundZ, tileAt, PAL_GATE, chunkObjs, isWalkable, ringCrossings, cityInside, castleShape, castlePlanOf, keepOffset, CATHEDRAL_K, sitesNear, iceAt } from './world.js';
import { tollStations, zollBelegt } from './wirtschaft.js';
import { conBild, conSchritte, peerConBild, peerConSchritte, villageSpots, castlePlots, castleLayout, pastureOf, castleSite, peerCastle, peerLayout, eigenBase, eigenPlatz, eigenStellen, harborCog } from './castle.js';
import { ringR, outerR, RING2, CASTLE_TYPES } from './plots.js';
import { castlePasture } from './animals.js';
import { greifvoegel, GREIF_BOGEN, greifPose, greifZeile, greifSetzeAst } from './greifvoegel.js';
import { ART, onArt, wantArt, wantArtPrefix, artKnown, artPending, ART_PENDING_MS, sheetOf, loadedSheets, releaseSheet } from './assets.js';
import { HORSE3D } from './pferde.js';
import { BURGSTIL_P5 } from './burgstile.js';
import { HERO3D, FIG3D } from './figuren.js';
import { nah3dAlle, nah3dAn, nah3dFigur, nah3dNeuesBild, nah3dTier } from './nah3d.js';
import { NAH3D_TIER } from './nah3d_tiere.js';
import { GRIFFE } from './griffe_daten.js';
import { trachtOf, trachtAt } from './trachten.js';
import { bodenZone, bodenAnteile, warmAt, schneefreiAt, schneeGrenze } from './boden.js';
import { showLifeBars, showHitNumbers, houseStyle, helleBlitze, grafikkarteAn } from './optionen.js';
import { gpuKontext, gpuWeg } from './gpu2d.js';
import { graveSlot, graveCount, funeralProps, smithState, smithCycle } from './life.js';
import { seasonIndex, darkness, warmth } from './sim.js';
import { unitLook, heraldLook } from './units.js';
import { questTarget } from './politics.js';
import { tourneyLayout, pavilionSpot, tourneyCore, tourneyArt } from './tournament.js';
import { RS_ZIEL, rsStecken } from './reiterspiele.js';
import { gallowsFor, vuOffenesGrab } from './justice.js';
import { snowLevel, lookSeason, treeSeason, objSeason, snowHier, weatherKind, precip, blitzLage, windNow, windName, windStufe } from './weather.js';
import { abandonedId } from './dynamics.js';
import { homeGateClosed, homeSite } from './siege.js';
import { herrById } from './herren.js';
import { herrFarbe } from './lehen.js';
import { drawCharge, drawKnightPlate, chargeFit, drawTeilRect, armsKey, chargeSpots } from './heraldry.js';
import { drawShires } from './shires.js';
import { drawHerrschaften, drawHerrschaftNamen } from './herrschaften.js';
import { siteColor } from './holdings.js';
import { tripPos } from './travels.js';
import { fuhrZug } from './fuhrpark.js';
import { campaignArrows } from './war.js';
import { commanderMarks, commanders, cmdName } from './heerfuehrer.js';
import { bannerFlags } from './banner.js';
import { bautruppen } from './strassen.js';
import { betriebSchilder, betriebeAlle, betriebHaus } from './betriebe.js';

// Heerführer (heerfuehrer.js): ein Fähnchen in der Farbe der Partei, auf der großen Karte mit Namen und Mannstärke
// und einer gestrichelten Linie zum Ziel (Burg, Stadt oder feindlicher Heerführer)
function drawCommanders(c, v, w, h, big, lod = 3) {
  const marks = commanderMarks();
  if (big && lod >= 3) {
    c.save(); c.setLineDash([5, 4]); c.lineWidth = 1.6;
    for (const m of marks) {
      if (!m.to) continue;
      const a = miniPos(m.x, m.y, v), b = miniPos(m.to.x, m.to.y, v);
      c.strokeStyle = 'rgba(250,240,220,0.7)'; c.lineWidth = 3.2; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      c.strokeStyle = m.color; c.lineWidth = 1.6; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
    c.restore();
  }
  for (const m of marks) {
    const q = miniPos(m.x, m.y, v);
    if (q.x < -30 || q.y < -30 || q.x > w + 30 || q.y > h + 30) continue;
    const u = big ? 1 : 0.75, poleH = 15 * u;
    // Stange
    c.strokeStyle = '#1d140c'; c.lineWidth = 2 * u;
    c.beginPath(); c.moveTo(q.x, q.y + 2 * u); c.lineTo(q.x, q.y - poleH); c.stroke();
    // Wimpel mit Schwalbenschwanz
    c.fillStyle = m.color; c.strokeStyle = '#1d140c'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(q.x + 1, q.y - poleH); c.lineTo(q.x + 13 * u, q.y - poleH + 1.5 * u); c.lineTo(q.x + 9 * u, q.y - poleH + 4.5 * u);
    c.lineTo(q.x + 13 * u, q.y - poleH + 8 * u); c.lineTo(q.x + 1, q.y - poleH + 8.5 * u); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#f3ead2'; c.beginPath(); c.arc(q.x, q.y + 2 * u, 2.2 * u, 0, Math.PI * 2); c.fill();
    if (!big || lod < 3) continue;
    const label = `${m.name} · ${m.men}`;
    c.font = '700 11px "Alegreya Sans", sans-serif'; c.textAlign = 'left';
    c.lineWidth = 3; c.strokeStyle = 'rgba(20,12,6,0.9)'; c.strokeText(label, q.x + 15, q.y - poleH + 8);
    c.fillStyle = '#f3ead2'; c.fillText(label, q.x + 15, q.y - poleH + 8);
  }
  c.textAlign = 'center';
}

// Heere im Krieg (war.js): Pfeil von der Ausgangsburg zum Ziel in der Farbe der Partei, der Punkt zeigt, wie weit sie sind
function drawCampaigns(c, v) {
  for (const a of campaignArrows()) {
    const p0 = miniPos(a.from.x, a.from.y, v), p1 = miniPos(a.to.x, a.to.y, v);
    const dx = p1.x - p0.x, dy = p1.y - p0.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
    const end = { x: p1.x - ux * 9, y: p1.y - uy * 9 };
    c.save();
    c.lineCap = 'round';
    c.strokeStyle = 'rgba(250,240,220,0.85)'; c.lineWidth = 5.5;
    c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(end.x, end.y); c.stroke();
    c.strokeStyle = a.color; c.lineWidth = 3;
    c.beginPath(); c.moveTo(p0.x, p0.y); c.lineTo(end.x, end.y); c.stroke();
    // Spitze
    c.fillStyle = a.color; c.strokeStyle = 'rgba(250,240,220,0.9)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(p1.x - ux * 2, p1.y - uy * 2); c.lineTo(end.x - uy * 6, end.y + ux * 6); c.lineTo(end.x + uy * 6, end.y - ux * 6); c.closePath(); c.fill(); c.stroke();
    const q = { x: p0.x + (end.x - p0.x) * a.k, y: p0.y + (end.y - p0.y) * a.k };
    c.fillStyle = '#1d140c'; c.beginPath(); c.arc(q.x, q.y, 4.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = a.color; c.beginPath(); c.arc(q.x, q.y, 3, 0, Math.PI * 2); c.fill();
    c.restore();
  }
}

// Farbe eines Heeres: dein Aufgebot in deinen Farben, sonst die der Partei
// Das Heer eines Herrn in seiner Farbe (herrpolitik.js)
function armyColor(g) { const hl = g.herrHeer && herrById(g.herrHeer); return hl ? herrFarbe(hl) : g.own || !g.faction ? playerColor() : FACTIONS[g.faction].color; }

let canvas = null, ctx = null;
let lowCv = null, lowCtx = null;
let chunksVisible = 24;
// Für die Bildraten-Anzeige (main.js): gezeigte Figuren, gezeichnete Dinge, neu gemalte Figurenbilder je Bild
export const renderStats = { figs: 0, objs: 0, cells: 0, horses: 0, lods: 0, chunks: 0 };
const chunkCache = new Map();
let cacheSeason = -1;
let partLook = '';                 // Aussehen (Schnee ja/nein, Bäume), mit dem Burgen und Häuser zuletzt gebaut wurden
let sprites = null, spriteSeason = -1;
let staticParts = [];
// Raster über die festen Teile (Felder zu je SG_N × SG_N): Das Bild sucht nur die Fächer im Ausschnitt ab, statt bei
// jedem Bild alle Teile der Welt (über 50000) dreimal durchzugehen
const SG_N = 16;
let staticGrid = new Map();
function indexStatic() {
  const m = new Map();
  for (const part of staticParts) {
    const k = (Math.floor(part.x / SG_N) + 2) * 8192 + Math.floor(part.y / SG_N) + 2;
    const l = m.get(k);
    if (l) l.push(part); else m.set(k, [part]);
  }
  staticGrid = m;
}
// Fächer, die das Rechteck (mit Rand r Felder) berühren
function staticIn(x0, x1, y0, y1, r = 0) {
  const out = [];
  const gx0 = Math.floor((x0 - r) / SG_N) + 2, gx1 = Math.floor((x1 + r) / SG_N) + 2, gy0 = Math.floor((y0 - r) / SG_N) + 2, gy1 = Math.floor((y1 + r) / SG_N) + 2;
  for (let gx = gx0; gx <= gx1; gx++) for (let gy = gy0; gy <= gy1; gy++) { const l = staticGrid.get(gx * 8192 + gy); if (l) out.push(l); }
  return out;
}
let castleParts = [];
let lights = [];
let smoke = [];
let snow = [];
let minimapBase = null, minimapSeason = -1, miniGen = 0, nahKarte = null;
let patchNoise = null;
let baseZ = 0;            // Geländehöhe unter dem gerade gezeichneten Objekt
const PAD_TOP = HMAX + 22;
// Höchste Ecke eines Chunks (Hochalpen, world.js markHighAlps): Dort braucht die Bodenkachel oben mehr Platz als PAD_TOP.
// Je Chunk einmal ausgerechnet und in einem Byte gemerkt (0 = noch nicht berechnet, sonst halbe Bildpunkte + 1).
let chunkTopOf = null, chunkTopMemo = null;
function chunkPad(W, cx, cy) {
  if (!W.hTop || W.hTop <= HMAX + 16) return PAD_TOP;
  if (chunkTopOf !== W.vh) { chunkTopOf = W.vh; chunkTopMemo = new Uint8Array(W.CN * W.CN); }
  const key = cy * W.CN + cx;
  let q = chunkTopMemo[key];
  if (!q) {
    const M = W.M, vh = W.vh;
    let top = 0;
    for (let j = cy * CHUNK; j <= cy * CHUNK + CHUNK; j++) for (let i = cx * CHUNK; i <= cx * CHUNK + CHUNK; i++) top = Math.max(top, vh[j * M + i]);
    q = chunkTopMemo[key] = Math.min(255, Math.ceil(top / 2) + 1);
  }
  return Math.max(PAD_TOP, (q - 1) * 2 + 22);
}
const SLAB = 96;          // Dicke der Erdscholle am Kartenrand
const OUTLINE = 'rgba(28,18,10,0.55)';

// ---------------------------------------------------------------- Farben
const shadeCache = new Map();
export function shade(hex, f) {
  const key = hex + f.toFixed(3);
  let v = shadeCache.get(key);
  if (v) return v;
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  v = `rgb(${r},${g},${b})`;
  if (shadeCache.size > 6000) shadeCache.clear();
  shadeCache.set(key, v);
  return v;
}

function mix(hex, hex2, t) {
  const a = parseInt(hex.slice(1), 16), b = parseInt(hex2.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t);
  const g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
  const bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
  return '#' + ((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0');
}

const PAL = [
  { grass: '#73a046', grass2: '#7eab4e', forest: '#557f36', hills: '#8a9a58', field: '#82ab4c', fieldRow: '#5e8a34', crop: '#9cc45c', road: '#b09468', sand: '#d4c491', water: '#3f7a9c', water2: '#356a89', foam: 'rgba(235,245,245,0.55)', flowers: ['#f4e9a8', '#ffffff', '#d65a4e', '#b98ad6'] },
  { grass: '#7fa140', grass2: '#8bab48', forest: '#4f7832', hills: '#98985a', field: '#d6b850', fieldRow: '#b39436', crop: '#e8cf6a', road: '#b5976a', sand: '#dacb98', water: '#3c7697', water2: '#336684', foam: 'rgba(235,245,245,0.55)', flowers: ['#f4e9a8', '#ffffff', '#d65a4e'] },
  { grass: '#939446', grass2: '#a09d4c', forest: '#736433', hills: '#958a5a', field: '#a3803e', fieldRow: '#7b5e2d', crop: '#b08c48', road: '#a6895f', sand: '#cbb686', water: '#3b6a87', water2: '#335c76', foam: 'rgba(235,245,245,0.45)', flowers: [] },
  { grass: '#e3e9e9', grass2: '#eef2f2', forest: '#d1dad9', hills: '#d8dedb', field: '#e6ebea', fieldRow: '#c6cdcc', crop: '#d0d6d5', road: '#bcb5a9', sand: '#dde0da', water: '#a9c4d1', water2: '#9cb9c7', foam: 'rgba(255,255,255,0.7)', flowers: [] },
  { grass: '#7f8a50', grass2: '#879052', forest: '#5c5a36', hills: '#8a8660', field: '#8a6e48', fieldRow: '#6a5234', crop: '#8a7a50', road: '#9e8662', sand: '#c4b48a', water: '#3a6680', water2: '#325a72', foam: 'rgba(235,245,245,0.45)', flowers: [] },
];

// Landschaft zwischen den Jahreszeiten: Grundfarben der Jahreszeit, je nach Schneedecke ins Weiße
let palKey = '', palCache = null;
function lookPal() {
  const lv = snowLevel(), se = seasonIndex(), key = `${se}|${lv}`;
  if (key === palKey) return palCache;
  const base = PAL[se === 3 ? 4 : se], k = lv >= 1 ? 1 : lv * 0.8;
  const o = {};
  for (const [name, col] of Object.entries(base)) {
    if (typeof col === 'string' && col[0] === '#') o[name] = k ? mix(col, PAL[3][name], k) : col;
    else o[name] = lv >= 0.5 ? PAL[3][name] : col;
  }
  palKey = key; palCache = o;
  return o;
}
function lookKey() { return `${seasonIndex()}|${snowLevel()}|${G.s ? fieldStage() : ''}|${G.world && G.world.frozen ? 1 : 0}`; }

// ---------------------------------------------------------------- Grundformen
function poly(c, pts, fill) {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
function P(x, y, z = 0) { return [isoX(x, y), isoY(x, y) - z - baseZ]; }
function lerp2(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

// Größe der Figuren und Tiere im Verhältnis zu den Häusern: Die Traufe einer Kate liegt knapp zwei
// Menschenhöhen über dem Boden, mit Dach ist sie gut dreimal so hoch wie eine Figur
const FIG = 0.72;
// Höhe einer 1,8 m großen 3D-Figur in Figureneinheiten (vor FIG); sie sind schlanker als die gezeichneten, daher etwas größer
const FIG3D_H = 26;

function winterize(col) { const lv = snowHier(); return lv > 0 ? mix(col, '#f0f4f4', 0.68 * lv) : col; }

function addLight(x, y, z, r = 26, strength = 1) { lights.push({ x, y, z: z + baseZ, r, s: strength }); }

// Konvexe Hülle (für Schatten)
function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

// Schlagschatten nach rechts (Licht kommt von links oben)
function drawShadow(c, cx, cy, wx, wy, h, alpha = 0.2) {
  const d = Math.min(2.2, h / 30);
  const x0 = cx - wx / 2, x1 = cx + wx / 2, y0 = cy - wy / 2, y1 = cy + wy / 2;
  const pts = [];
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { pts.push(P(x, y)); pts.push(P(x + d * 0.7, y - d * 0.7)); }
  poly(c, hull(pts), `rgba(25,35,15,${alpha})`);
}

export function drawBox(c, cx, cy, wx, wy, h, col, z = 0, tex = null) {
  const x0 = cx - wx / 2, x1 = cx + wx / 2, y0 = cy - wy / 2, y1 = cy + wy / 2;
  const L0 = P(x0, y1, z), C0 = P(x1, y1, z), R0 = P(x1, y0, z);
  poly(c, [L0, C0, [C0[0], C0[1] - h], [L0[0], L0[1] - h]], shade(col, 0.95));
  poly(c, [C0, R0, [R0[0], R0[1] - h], [C0[0], C0[1] - h]], shade(col, 0.74));
  poly(c, [P(x0, y0, z + h), P(x1, y0, z + h), P(x1, y1, z + h), P(x0, y1, z + h)], shade(col, 1.12));
  if (tex && h > 5) faceTexture(c, [[L0, C0], [C0, R0]], h, tex);
  c.strokeStyle = 'rgba(30,20,12,0.28)'; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(C0[0], C0[1]); c.lineTo(C0[0], C0[1] - h); c.stroke();
}

function faceTexture(c, faces, h, tex) {
  c.beginPath();
  if (tex === 'stone') {
    c.strokeStyle = 'rgba(45,35,25,0.22)'; c.lineWidth = 0.8;
    const rowH = 6.5;
    for (const [A, B] of faces) {
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const n = Math.max(2, Math.round(len / 11));
      for (let r = 0; r * rowH < h; r++) {
        const yb = r * rowH;
        if (yb > 0) { c.moveTo(A[0], A[1] - yb); c.lineTo(B[0], B[1] - yb); }
        const off = (r % 2) * 0.5, top = Math.min(rowH, h - yb);
        for (let q = 1; q <= n; q++) {
          const f = (q - off) / n;
          if (f <= 0.02 || f >= 0.98) continue;
          const x = A[0] + (B[0] - A[0]) * f, y = A[1] + (B[1] - A[1]) * f - yb;
          c.moveTo(x, y); c.lineTo(x, y - top);
        }
      }
    }
  } else if (tex === 'plank') {
    c.strokeStyle = 'rgba(40,25,12,0.28)'; c.lineWidth = 0.8;
    for (const [A, B] of faces) {
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
      const n = Math.max(2, Math.round(len / 6));
      for (let q = 1; q < n; q++) {
        const x = A[0] + (B[0] - A[0]) * (q / n), y = A[1] + (B[1] - A[1]) * (q / n);
        c.moveTo(x, y); c.lineTo(x, y - h);
      }
    }
  }
  c.stroke();
}

function drawGableRoof(c, cx, cy, wx, wy, h, rh, col, gableCol, alongX, rows = true) {
  const o = 0.1;
  const x0 = cx - wx / 2 - o, x1 = cx + wx / 2 + o, y0 = cy - wy / 2 - o, y1 = cy + wy / 2 + o;
  col = winterize(col);
  const line = shade(col, 0.72);
  const slopes = [];
  if (alongX) {
    const R0 = P(x0, cy, h + rh), R1 = P(x1, cy, h + rh);
    const back = [P(x0, y0, h), P(x1, y0, h), R1, R0], front = [P(x0, y1, h), P(x1, y1, h), R1, R0];
    poly(c, back, shade(col, 0.78));
    poly(c, [P(cx + wx / 2, cy - wy / 2, h), P(cx + wx / 2, cy + wy / 2, h), P(cx + wx / 2, cy, h + rh)], shade(gableCol, 0.74));
    poly(c, front, shade(col, 1.0));
    slopes.push(front);
  } else {
    const R0 = P(cx, y0, h + rh), R1 = P(cx, y1, h + rh);
    const back = [P(x0, y0, h), P(x0, y1, h), R1, R0], front = [P(x1, y0, h), P(x1, y1, h), R1, R0];
    poly(c, back, shade(col, 1.05));
    poly(c, [P(cx - wx / 2, cy + wy / 2, h), P(cx + wx / 2, cy + wy / 2, h), P(cx, cy + wy / 2, h + rh)], shade(gableCol, 0.95));
    poly(c, front, shade(col, 0.78));
    slopes.push(back, front);
  }
  if (rows) {
    c.strokeStyle = line; c.lineWidth = 0.9;
    c.beginPath();
    for (const s of slopes) {
      for (const f of [0.28, 0.55, 0.8]) {
        const a = lerp2(s[0], s[3], f), b = lerp2(s[1], s[2], f);
        c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
      }
    }
    c.stroke();
    const s = slopes[slopes.length - 1];
    c.strokeStyle = shade(col, 1.25); c.lineWidth = 1.4;
    c.beginPath(); c.moveTo(s[3][0], s[3][1]); c.lineTo(s[2][0], s[2][1]); c.stroke();
  }
}

function drawPyramid(c, cx, cy, wx, wy, h, rh, col) {
  col = winterize(col);
  const o = 0.08;
  const x0 = cx - wx / 2 - o, x1 = cx + wx / 2 + o, y0 = cy - wy / 2 - o, y1 = cy + wy / 2 + o;
  const A = P(cx, cy, h + rh);
  poly(c, [P(x0, y1, h), P(x1, y1, h), A], shade(col, 1.0));
  poly(c, [P(x1, y1, h), P(x1, y0, h), A], shade(col, 0.76));
  c.strokeStyle = shade(col, 0.6); c.lineWidth = 0.8;
  c.beginPath();
  for (const f of [0.35, 0.65]) {
    const a = lerp2(P(x0, y1, h), A, f), b = lerp2(P(x1, y1, h), A, f), d = lerp2(P(x1, y0, h), A, f);
    c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]);
  }
  c.stroke();
}

function drawMerlons(c, cx, cy, wx, wy, h, col, size = 0.2) {
  const x0 = cx - wx / 2, x1 = cx + wx / 2, y0 = cy - wy / 2, y1 = cy + wy / 2;
  const pts = [];
  const nx = Math.max(2, Math.round(wx / 0.45)), ny = Math.max(2, Math.round(wy / 0.45));
  for (let i = 0; i <= nx; i += 2) { pts.push([x0 + (i / nx) * wx, y0 + size / 2]); pts.push([x0 + (i / nx) * wx, y1 - size / 2]); }
  for (let j = 2; j < ny; j += 2) { pts.push([x0 + size / 2, y0 + (j / ny) * wy]); pts.push([x1 - size / 2, y0 + (j / ny) * wy]); }
  pts.sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  for (const [x, y] of pts) drawBox(c, Math.min(Math.max(x, x0 + size / 2), x1 - size / 2), y, size, size, 6, col, h);
}

function banner(c, x, y, z, col) {
  const [bx, by] = P(x, y, z);
  c.strokeStyle = '#3a2a1c'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, by - 22); c.stroke();
  const w = Math.sin(G.time * 3 + x) * 2;
  c.beginPath();
  c.moveTo(bx, by - 22);
  c.quadraticCurveTo(bx + 7, by - 22 + w, bx + 14, by - 20 + w);
  c.lineTo(bx + 14, by - 13 + w);
  c.quadraticCurveTo(bx + 7, by - 15 + w, bx, by - 15);
  c.closePath();
  c.fillStyle = col; c.fill();
  c.strokeStyle = OUTLINE; c.lineWidth = 0.7; c.stroke();
  // Dein Banner trägt dein Wappenbild
  if (G.s && G.s.arms && col === playerColor()) drawCharge(c, G.s.arms, bx + 7, by - 17.6 + w * 0.6, 6.4);
}

// ---------------------------------------------------------------- Gebäude
const WALLS = { plaster: '#dccfb2', timber: '#d8c8a4', stone: '#a7a093', wood: '#93704a' };
const ROOFS = { thatch: '#b8964f', tile: '#a0533c', wood: '#735538', slate: '#5f6873' };
const SHUTTERS = ['#4f7a3a', '#9a3a2c', '#3d6a9a', '#7a5a2a'];

function faceQuad(c, x, y, wx, wy, face, u0, u1, z0, z1, col) {
  const x0 = x - wx / 2, x1 = x + wx / 2, y0 = y - wy / 2, y1 = y + wy / 2;
  if (face === 'L') poly(c, [P(x0 + u0 * wx, y1, z0), P(x0 + u1 * wx, y1, z0), P(x0 + u1 * wx, y1, z1), P(x0 + u0 * wx, y1, z1)], col);
  else poly(c, [P(x1, y1 - u0 * wy, z0), P(x1, y1 - u1 * wy, z0), P(x1, y1 - u1 * wy, z1), P(x1, y1 - u0 * wy, z1)], col);
}

function facePoint(x, y, wx, wy, face, u, z) {
  return face === 'L' ? P(x - wx / 2 + u * wx, y + wy / 2, z) : P(x + wx / 2, y + wy / 2 - u * wy, z);
}

function faceLine(c, x, y, wx, wy, face, u0, z0, u1, z1) {
  const a = facePoint(x, y, wx, wy, face, u0, z0), b = facePoint(x, y, wx, wy, face, u1, z1);
  c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]);
}

function windowOn(c, b, face, u0, u1, z0, z1, lit) {
  const night = darkness() > 0.2;
  faceQuad(c, b.x, b.y, b.wx, b.wy, face, u0 - 0.03, u1 + 0.03, z0 - 1.5, z1 + 1.5, '#5a4030');
  faceQuad(c, b.x, b.y, b.wx, b.wy, face, u0, u1, z0, z1, night && lit ? '#ffd27a' : '#2c2622');
  if (b.shutter != null) {
    const sc = SHUTTERS[b.shutter % SHUTTERS.length];
    const w = (u1 - u0) * 0.45;
    faceQuad(c, b.x, b.y, b.wx, b.wy, face, u0 - w - 0.03, u0 - 0.03, z0, z1, face === 'L' ? sc : shade(sc, 0.78));
    faceQuad(c, b.x, b.y, b.wx, b.wy, face, u1 + 0.03, u1 + w + 0.03, z0, z1, face === 'L' ? sc : shade(sc, 0.78));
  }
  if (night && lit) addLight(face === 'R' ? b.x + b.wx / 2 : b.x, face === 'R' ? b.y : b.y + b.wy / 2, (z0 + z1) / 2, 22, 0.8);
}

// part: 'ruhe' ohne Flammen (für das Zwischenbild), sonst alles
function drawHouse(c, b, part) {
  if (hafenWait(b)) return;
  const hs = houseSprite(b);
  if (hs && hs.pending) return;
  if (hs && drawHouseSprite(c, b, hs)) { if (b.dmg > 0 || b.fire > G.time) drawPaintedDamage(c, b, hs, part); return; }
  const wall = WALLS[b.wall] || WALLS.plaster;
  const v = b.v ?? hash2(Math.round(b.x * 10), Math.round(b.y * 10), 3);
  if (b.shutter === undefined) b.shutter = v < 0.6 ? Math.floor(v * 10) : null;
  if (b.flowers === undefined) b.flowers = (b.wall === 'plaster' || b.wall === 'timber') && v > 0.45;
  drawShadow(c, b.x, b.y, b.wx, b.wy, b.h + b.rh * 0.7);
  drawBox(c, b.x, b.y, b.wx + 0.08, b.wy + 0.08, 5, '#80796d', -4);
  drawBox(c, b.x, b.y, b.wx, b.wy, b.h, wall, 0, b.wall === 'stone' ? 'stone' : b.wall === 'wood' ? 'plank' : null);
  if (b.wall === 'timber') {
    c.strokeStyle = '#5a4030'; c.lineWidth = 1.6;
    c.beginPath();
    for (const u of [0.02, 0.5, 0.98]) faceLine(c, b.x, b.y, b.wx, b.wy, 'L', u, 0, u, b.h);
    faceLine(c, b.x, b.y, b.wx, b.wy, 'L', 0.02, b.h * 0.58, 0.98, b.h * 0.58);
    faceLine(c, b.x, b.y, b.wx, b.wy, 'L', 0.04, b.h * 0.05, 0.46, b.h * 0.55);
    faceLine(c, b.x, b.y, b.wx, b.wy, 'L', 0.96, b.h * 0.05, 0.54, b.h * 0.55);
    c.stroke();
    c.strokeStyle = '#46321f';
    c.beginPath();
    for (const u of [0.02, 0.98]) faceLine(c, b.x, b.y, b.wx, b.wy, 'R', u, 0, u, b.h);
    faceLine(c, b.x, b.y, b.wx, b.wy, 'R', 0.02, b.h * 0.58, 0.98, b.h * 0.58);
    c.stroke();
  }
  // Tür mit Rahmen
  const dh = Math.min(16, b.h * 0.6);
  faceQuad(c, b.x, b.y, b.wx, b.wy, 'L', 0.36, 0.64, 0, dh + 1.5, '#6a4c34');
  faceQuad(c, b.x, b.y, b.wx, b.wy, 'L', 0.4, 0.6, 0, dh, '#3d2b1f');
  // Kein Licht in verlassenen, brennenden oder schwer beschädigten Häusern
  const empty = abandonedId(b.site), lit = b.lit && !empty && !(b.fire > G.time) && !((b.dmg || 0) >= 0.45);
  windowOn(c, b, 'R', 0.38, 0.62, b.h * 0.42, b.h * 0.74, lit);
  if (b.wx >= 1.15) windowOn(c, b, 'L', 0.1, 0.26, b.h * 0.42, b.h * 0.72, lit);
  if (b.flowers && seasonIndex() < 2) {
    faceQuad(c, b.x, b.y, b.wx, b.wy, 'R', 0.34, 0.66, b.h * 0.36, b.h * 0.42, '#6b4a2e');
    const cols = ['#e05a4e', '#f2d65a', '#e8e8f0', '#c27ad6'];
    for (let k = 0; k < 4; k++) {
      const p = facePoint(b.x, b.y, b.wx, b.wy, 'R', 0.37 + k * 0.08, b.h * 0.44);
      c.fillStyle = cols[(k + (b.shutter || 0)) % 4]; c.fillRect(p[0] - 1, p[1] - 2, 2, 2);
    }
  }
  const roof = ROOFS[b.roof] || ROOFS.thatch;
  drawGableRoof(c, b.x, b.y, b.wx, b.wy, b.h, b.rh, roof, wall, b.wx >= b.wy);
  if (b.chimney) {
    drawBox(c, b.x + b.wx * 0.2, b.y - b.wy * 0.15, 0.16, 0.16, b.rh * 0.8 + 6, '#857b6e', b.h, 'stone');
    b.smoke = empty ? null : P(b.x + b.wx * 0.2, b.y - b.wy * 0.15, b.h + b.rh * 0.8 + 6);
  }
  if (b.tavern) drawTavernFront(c, b);
  if (b.dmg > 0 || b.fire > G.time) drawDamage(c, b, part);
}

// ---------------------------------------------------------------- Bild-Zwischenspeicher
// Ruhende Bauten werden einmal in ein Bild gezeichnet und dann nur noch kopiert. Ganz nah
// (oder bei Brand und Gerüst) wird direkt gezeichnet, damit alles scharf und lebendig bleibt.
const partCache = new Map();
let cacheScale = 1, cacheOn = true, cacheUsed = 0, cacheMax = 400;
function cachedDraw(c, o, bounds, fn, extra = '') {
  if (!cacheOn) { fn(c); return; }
  cacheUsed++;
  const key = `${lookKey()}|${darkness() > 0.2 ? 1 : 0}|${cacheScale}|${extra}`;
  let e = partCache.get(o);
  const ax = isoX(o.x, o.y), ay = isoY(o.x, o.y);
  if (!e || e.key !== key) {
    const [xmin, xmax, ymin, ymax] = bounds;
    const sc = cacheScale;
    const cv = makeCanvas(Math.max(1, Math.ceil((xmax - xmin) * sc)), Math.max(1, Math.ceil((ymax - ymin) * sc)));
    const g = cv.getContext('2d');
    // Weit draußen kleiner vorgehalten: beim Zeichnen dann fast 1 : 1 statt jedes Bild stark verkleinert
    if (sc < 1) g.imageSmoothingQuality = 'high';
    g.setTransform(sc, 0, 0, sc, (-ax - xmin) * sc, (-ay - ymin) * sc);
    const bz = baseZ; baseZ = 0;
    const l0 = lights.length;
    fn(g);
    const ls = lights.splice(l0);
    baseZ = bz;
    e = { cv, key, xmin, ymin, sc, lights: ls, smoke: o.smoke ? [o.smoke[0], o.smoke[1]] : null };
    if (o.smoke) o.smoke = null;
  } else partCache.delete(o);
  partCache.set(o, e);
  while (partCache.size > cacheMax) partCache.delete(partCache.keys().next().value);
  c.drawImage(e.cv, ax + e.xmin, ay - baseZ + e.ymin, e.cv.width / e.sc, e.cv.height / e.sc);
  for (const l of e.lights) lights.push({ ...l, z: l.z + baseZ });
  if (e.smoke) o.smoke = [e.smoke[0], e.smoke[1] - baseZ];
}

function houseBounds(b) {
  const half = (b.wx + b.wy) * 16, r = [-half - 6, half + 44, -(b.h + b.rh * 1.1 + 24), half / 2 + 10];
  // gemaltes Haus: so groß wie sein Bild (Dach, Schornstein, Rauch, Bänke)
  const hs = houseSprite(b), sb = hs && spriteBounds(hs.base, hs.sc, hs.flip);
  if (sb) { r[0] = Math.min(r[0], sb[0]); r[1] = Math.max(r[1], sb[1]); r[2] = Math.min(r[2], sb[2] - 30); r[3] = Math.max(r[3], sb[3]); }
  return r;
}
function drawHouseFast(c, b) {
  if (b.cons < 1) { drawHouseStage(c, b); return; }
  if (b.tavern || abandonedId(b.site)) { drawHouse(c, b); return; }
  if (hafenWait(b)) return;
  { const hs = houseSprite(b); if (hs && hs.pending) return; }
  // Schäden (Ruß, Löcher, Gerüst, Baustoffe) kommen mit ins Zwischenbild, die Stufe steht im Schlüssel; nur die Flammen
  // werden jedes Bild neu gemalt. Vorher zeichnete jedes beschädigte Haus alles in jedem Bild (in großen Städten ein
  // Drittel der Zeichenzeit).
  const burning = b.fire > G.time, d = b.dmg > 0 ? Math.ceil(b.dmg * 20) : 0;
  let bounds = houseBounds(b), extra = '';
  if (d || burning) {
    extra = `${d}|${burning ? 1 : 0}|${!burning && belagertBau(b) ? 'B' : ''}|${eigenLoose('steinquader_2') ? 1 : 0}${eigenLoose('bauholz_1') ? 1 : 0}${eigenLoose('geruest_x_n') && eigenLoose('geruest_x_h') ? 1 : 0}`;
    bounds = [bounds[0] - 30, bounds[1] + 12, bounds[2], bounds[3] + 20];
  }
  // Werkhaus eines deiner Betriebe (W8): eigenes Zwischenbild, solange es eines ist
  if (b.werk) extra += `|w${b.werk}${b.werkFlip ? 1 : 0}`;
  cachedDraw(c, b, bounds, (g) => drawHouse(g, b, 'ruhe'), extra);
  if (burning) {
    const hs = houseSprite(b);
    if (hs && P5[hs.id] && ART[hs.id]) drawPaintedDamage(c, b, hs, 'feuer'); else drawDamage(c, b, 'feuer');
  }
}
function drawChurchFast(c, b) {
  if (abandonedId(b.site)) { drawChurch(c, b); return; }
  const half = (b.wx + b.wy) * 16, r = [-half - 30, half + 90, -(b.abbey ? 160 : 140), half / 2 + 16];
  const cs = churchSprite(b);
  if (cs && cs.pending) return;
  const sb = cs && spriteBounds(cs.base, cs.sc, cs.flip);
  if (sb) { r[0] = Math.min(r[0], sb[0]); r[1] = Math.max(r[1], sb[1]); r[2] = Math.min(r[2], sb[2]); r[3] = Math.max(r[3], sb[3]); }
  cachedDraw(c, b, r, (g) => drawChurch(g, b));
}
// Kirche als gemaltes Bild: Dorf- und Stadtkirchen mit Westturm, Abteien als Kloster mit Kreuzgang
function churchSprite(b) {
  // Dorfkirchen und Weilerkapellen (world.js placeVillageChurch, seit 0.8.47) nach Landesart, in al-Andalus die kleine
  // Moschee; solange das Bild lädt, lieber nichts als kurz die gemalte Kirche
  if (b.dorf && !flemish(b)) {
    const art = DORFKIRCHE_ART[kitRegion(b)];
    const key = art === 'masjid' ? 'masjid' : art ? `${b.kapelle ? 'kapelle' : 'dorfkirche'}_${art}` : null;
    if (key && KIT[key]) {
      if (houseStyle() === 'neu' && kitWait(key)) return { pending: true };
      const kb = kitBau(b, key, 1.25, 0.6);
      if (kb) return kb;
    }
  }
  // Große Kirche am Markt nach Landesart (tools/kirchen_baukasten.py), in al-Andalus Moscheen statt Kirchen; die
  // Pfarrkirchen der Stadtviertel als kleine Saalkirchen mit Westturm nach Landesart (seit 0.8.34)
  if (!flemish(b) && !b.abbey) {
    const st = KIRCHE_STIL[kitRegion(b)];
    if (b._town === undefined) { const s = siteOf(b); b._town = !!(s && s.type === 'stadt'); }
    const pf = !b.big && b._town && KIT[`pfarr_${st}`] ? `pfarr_${st}` : null;
    const key = st && (st === 'moschee' ? (b.big ? 'moschee' : 'masjid') : b.big ? `kirche_${st}` : pf);
    if (key && key === pf && houseStyle() === 'neu' && kitWait(key)) return { pending: true };
    const kb = key && kitBau(b, key, 1.3, 0.6);
    if (kb) return kb;
  }
  // Abteikirche einer Klosteranlage (world.js, seit 0.8.39): die große Basilika nach Landesart
  if (b.basilika && !flemish(b)) {
    const st = KIRCHE_STIL[kitRegion(b)], key = st && st !== 'moschee' && KIT[`kirche_${st}`] ? `kirche_${st}` : null;
    if (key && houseStyle() === 'neu' && kitWait(key)) return { pending: true };
    const kb = key && kitBau(b, key, 1.3, 0.6);
    if (kb) return kb;
  }
  // Baukasten-Häuser (Optionen: Häuser): Kirche nach Gegend und Kloster aus Meshy; Flandern behält seine gemalte Kirche
  if (!flemish(b)) { const mb = meshyBau(b, b.abbey ? 'kloster' : MESHY_KIRCHE[kitRegion(b)] || 'kirche_dorf', 1.3, 0.6); if (mb) return mb; }
  if (!b.abbey && ART.fl_kirche && flemish(b)) { const f = flFit('kirche', b.wx, b.wy, 1.1, 0.42); return { id: flId('kirche'), base: 'fl_kirche', flip: f.flip, sc: f.sc }; }
  const name = b.abbey ? 'kloster' : 'kirche_dorf';
  if (!ART[`york_${name}`]) return null;
  const f = yorkFit(name, b.wx, b.wy, 1.6, 0.6);
  return { id: yorkId(name), base: `york_${name}`, flip: f.flip, sc: f.sc };
}

// Stadtmauer aus dem Baukasten (tools/stadtmauer.py): je Feld des 4-verbundenen Rings ein Teil nach seinen Nachbarn
// im Ring (gerade längs x oder y, Ecke mit Pfeiler), auf Wegfeldern ein Torturm mit Durchfahrt quer zur Mauer, in
// Abständen runde Mauertürme (mit Zinnen oder Kegeldach). Wimpel in der Farbe des Herrn; Schäden der Belagerung in zwei
// Stufen, danach ein Gerüst. Fehlen die Bilder, die gezeichnete Mauer wie bisher.
const SM_PIECE = { 'nw+so': 'stadtmauer_x', 'no+sw': 'stadtmauer_y', 'nw+no': 'stadtmauer_ecke_nw_no', 'so+sw': 'stadtmauer_ecke_so_sw', 'nw+sw': 'stadtmauer_ecke_nw_sw', 'so+no': 'stadtmauer_ecke_so_no' };
function cityWallParts(s) {
  const W = G.world, N = W.N, ring = s.cityWall, set = new Set(ring.map(([x, y]) => y * N + x)), stil = burgStil(s);
  const tileAt = (x, y) => W.tiles[y * N + x];
  const isRoad = (x, y) => tileAt(x, y) === T.ROAD, isOpen = (x, y) => { const t = tileAt(x, y); return t === T.ROAD || t === T.BRIDGE || t === T.WATER; };
  const parts = [], gateK = new Set();
  // Türme an den Außenecken und dazwischen in Abständen (world.js genCity); ältere Ringe: jedes achte Feld
  const towers = s.cityTowers ? new Set(s.cityTowers) : null;
  ring.forEach(([x, y], k) => { if (isRoad(x, y)) gateK.add(k); });
  ring.forEach(([x, y], k) => {
    if (tileAt(x, y) === T.BRIDGE) return;
    const has = (dx, dy) => set.has((y + dy) * N + x + dx);
    const nb = [has(-1, 0) && 'nw', has(1, 0) && 'so', has(0, -1) && 'no', has(0, 1) && 'sw'].filter(Boolean);
    let piece = SM_PIECE[nb.join('+')] || SM_PIECE[[nb[1], nb[0]].join('+')];
    // Mauerende am Wasser: gerade in Richtung des einen Nachbarn
    if (!piece) piece = nb[0] === 'no' || nb[0] === 'sw' ? 'stadtmauer_y' : 'stadtmauer_x';
    const road = isRoad(x, y);
    let gate = null;
    if (road) {
      // Torturm: auf x-Mauer Durchfahrt längs j, auf y-Mauer längs i; auf einer Ecke nach dem Weg
      if (piece === 'stadtmauer_x' || piece === 'stadtmauer_y') gate = piece === 'stadtmauer_x' ? 'x' : 'y';
      else gate = isRoad(x, y - 1) || isRoad(x, y + 1) ? 'x' : 'y';
    }
    const nearGate = gateK.has((k + 1) % ring.length) || gateK.has((k - 1 + ring.length) % ring.length);
    const tower = !road && (towers ? towers.has(y * N + x) : !nearGate && k % 8 === 4);
    const roof = tower && hash2(x, y, 913) < 0.45;
    const name = gate ? `stadttor_${gate}` : tower ? (roof ? 'stadtturm_dach' : 'stadtturm') : piece;
    const o = { x: x + 0.5, y: y + 0.5, tower: tower || !!gate, gate: !!gate, color: s.faction ? FACTIONS[s.faction].color : '#a33b32' };
    const hw = gate ? 0.6 : tower ? 0.56 : 0.5;
    parts.push({ x: o.x, y: o.y, d: o.x + o.y, z: groundZ(W, o.x, o.y), f: (c) => {
      const hit = wallHit(s, o.x, o.y);
      const stage = !hit ? 0 : hit.gone || hit.dmg >= 0.55 ? 2 : hit.dmg >= 0.12 ? 1 : 0;
      const zu = gate && !stage && cityGateClosed(s, x, y), zid = zu && smPick(`${name}_zu`, stil);
      const id = zid || (stage && smPick(`${name}_schaden_${stage}`, stil)) || smPick(name, stil);
      if (id) {
        p5(c, id, o.x, o.y, 1, false, siteColor(s));
        if (gate && cityGateClosed(s, x, y) && !zid) drawCityGateDoors(c, x, y, gate);
        if (hit && hit.repair && stage) drawScaffold(c, o.x, o.y, 1.05, 1.05, gate || tower ? 28 : 18);
        return;
      }
      if (artPending(bsBase('sm', stil, name))) return;
      if (road) return;
      if (hit && !o.tower) drawWallRuined(c, o.x, o.y, 1.0, 1.0, 20, '#b9b1a1', hit);
      else cachedDraw(c, o, [-44, 64, o.gate ? -80 : -60, 26], (g) => drawCityWallPiece(g, o));
    }, box: [o.x - hw, o.x + hw, o.y - hw, o.y + hw], big: true });
  });
  return parts;
}
function cityGateClosed(s, x, y) {
  const sg = G.siege;
  return !!(sg && sg.site === s && sg.gatesClosed && sg.walls && sg.walls.gates.some(([gx, gy]) => gx === x && gy === y));
}
// Geschlossene Torflügel im Bogen des gemalten Torturms (x: Bogen auf der Südwestseite, y: auf der Südostseite)
function drawCityGateDoors(c, x, y, gate) {
  const pt = gate === 'x' ? (u, z) => P(x + u, y + 1.02, z) : (u, z) => P(x + 1.02, y + 1 - u, z);
  const [u0, u1] = gate === 'x' ? [0.24, 0.86] : [0.3, 0.84], um = (u0 + u1) / 2, zs = 17, zt = 27;
  c.fillStyle = '#6b4b2e'; c.beginPath();
  const a = pt(u0, 0); c.moveTo(a[0], a[1]);
  for (const [u, z] of [[u0, zs], [u0 + (um - u0) * 0.35, zt - 3], [um, zt], [u1 - (u1 - um) * 0.35, zt - 3], [u1, zs], [u1, 0]]) { const q = pt(u, z); c.lineTo(q[0], q[1]); }
  c.closePath(); c.fill();
  c.strokeStyle = '#3a2818'; c.lineWidth = 1;
  c.beginPath();
  for (let k = 1; k < 6; k++) { const u = u0 + (u1 - u0) * (k / 6), q0 = pt(u, 0), q1 = pt(u, k === 3 ? zt : zs + 4); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); }
  c.stroke();
  c.strokeStyle = '#2c2622'; c.lineWidth = 1.6; c.beginPath();
  for (const z of [5, 13]) { const q0 = pt(u0, z), q1 = pt(u1, z); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); }
  const m0 = pt(um, 0), m1 = pt(um, zt); c.moveTo(m0[0], m0[1]); c.lineTo(m1[0], m1[1]);
  c.stroke();
}
// Stadtmauer: ein Mauerstück je Feld, Türme in Abständen und an den Toren (seit 0.8.34 halb so hoch wie vorher)
function drawCityWallPiece(c, o) {
  const col = '#b9b1a1';
  if (o.tower) {
    const th = o.gate ? 34 : 30;
    drawShadow(c, o.x, o.y, 1.3, 1.3, th + 4, 0.18);
    drawBox(c, o.x, o.y, 1.25, 1.25, th, col, 0, 'stone');
    drawMerlons(c, o.x, o.y, 1.25, 1.25, th, col);
    if (o.gate) banner(c, o.x, o.y, th, o.color);
    return;
  }
  drawBox(c, o.x, o.y, 1.0, 1.0, 20, col, 0, 'stone');
  drawMerlons(c, o.x, o.y, 1.0, 1.0, 20, col, 0.16);
}

// ---------------------------------------------------------------- Mauerschäden, Bresche, Tore (siege.js)
// Schaden eines Mauerstücks an (x, y): Nahe der Bresche wächst er mit jedem Treffer. Ist die Bresche offen,
// liegt dort nur noch Schutt. Nach der Belagerung wird vermauert, solange steht ein Gerüst.
function wallHit(site, x, y) {
  const W0 = G.s && G.s.walls;
  if (!W0) return null;
  // Deine Burg mit äußerem Ring: dessen Bresche steht unter „ort/a“ (siege.js)
  const a = W0[site.id], o = W0[`${site.id}/a`];
  const st = a && o ? (Math.hypot(x - a.bx, y - a.by) < Math.hypot(x - o.bx, y - o.by) ? a : o) : a || o;
  if (!st) return null;
  const d = Math.hypot(x - st.bx, y - st.by);
  if (d > 2.4) return null;
  if (st.open && d < 1.55) return { gone: true };
  const dmg = (st.open ? 1 : st.dmg || 0) * Math.max(0, 1 - Math.max(0, d - 0.6) / 1.8);
  if (dmg < 0.08) return null;
  return { gone: false, dmg, repair: !st.open && !(G.siege && G.siege.site === site) };
}

function drawWallRuined(c, x, y, wx, wy, h, col, hit) {
  const along = wx >= wy;
  if (hit.gone) {
    // Schutt: ein flacher Haufen und ein paar Mauerstümpfe
    const g = P(x, y);
    c.fillStyle = 'rgba(60,52,44,0.35)';
    c.beginPath(); c.ellipse(g[0], g[1], 26, 12, 0, 0, Math.PI * 2); c.fill();
    drawBox(c, x, y, wx * 0.95, wy * 0.95, 4, mix(col, '#6f685e', 0.35), 0, 'stone');
    const stub = (Math.abs(Math.floor(x * 7 + y * 13)) % 3) * 4 + 3;
    drawBox(c, along ? x - wx * 0.3 : x, along ? y : y - wy * 0.3, along ? wx * 0.35 : wx, along ? wy : wy * 0.35, stub, mix(col, '#7a7266', 0.3), 0, 'stone');
    drawStones(c, x + 0.25, y + 0.25, 7);
    return;
  }
  // Beschädigt: oben ausgebrochen in Stufen, Risse und Löcher, Steine am Fuß
  const d = hit.dmg;
  const dark = mix(col, '#6a6258', 0.35 * d);
  const cuts = [0.15, 0.6, 0.35];
  for (let k = 0; k < 3; k++) {
    const hh = h * (1 - cuts[k] * d * 1.1);
    const sx = along ? x - wx / 3 + (k * wx) / 3 : x, sy = along ? y : y - wy / 3 + (k * wy) / 3;
    drawBox(c, sx, sy, along ? wx / 3 + 0.01 : wx, along ? wy : wy / 3 + 0.01, hh, dark, 0, 'stone');
    if (d < 0.3) drawMerlons(c, sx, sy, along ? wx / 3 : wx, along ? wy : wy / 3, hh, col, 0.16);
  }
  const hh = h * (1 - 0.45 * d);
  c.strokeStyle = 'rgba(35,30,26,0.9)'; c.lineWidth = 1.3;
  for (const face of ['L', 'R']) {
    const n = 1 + Math.round(d * 3);
    for (let k = 0; k < n; k++) {
      const u = 0.15 + ((k * 0.29) % 0.68);
      c.beginPath();
      let pt = facePoint(x, y, wx, wy, face, u, hh);
      c.moveTo(pt[0], pt[1]);
      for (let j = 1; j <= 4; j++) { pt = facePoint(x, y, wx, wy, face, u + (j % 2 ? 0.07 : -0.05), hh * (1 - j * 0.17 * (0.6 + d))); c.lineTo(pt[0], pt[1]); }
      c.stroke();
    }
    if (d > 0.35) faceQuad(c, x, y, wx, wy, face, 0.28, 0.28 + 0.4 * d, hh * (0.62 - 0.3 * d), hh * 0.84, 'rgba(28,24,20,0.85)');
  }
  if (d > 0.2) drawStones(c, x + 0.45, y + 0.45, Math.round(2 + d * 5));
  if (hit.repair) drawScaffold(c, x, y, wx + 0.3, wy + 0.3, hh + 8);
}

// Geschlossenes Tor: Bohlen mit Eisenbändern
function drawClosedGate(c, x, y, wx, wy, h) {
  drawBox(c, x, y, wx, wy, h, '#6b4b2e', 0, 'plank');
  for (const face of ['L', 'R']) {
    for (const z of [h * 0.22, h * 0.6]) faceQuad(c, x, y, wx, wy, face, 0.02, 0.98, z, z + 2.2, '#2c2622');
    faceQuad(c, x, y, wx, wy, face, 0.485, 0.515, 0, h, '#2c2622');
  }
}

// Tore der laufenden Belagerung als Objekte für die Tiefensortierung
function siegeGateParts() {
  const sg = G.siege;
  // Burgen (auch deine) zeigen ihr Tor selbst offen oder geschlossen (castlePieces: Baukasten mit Bildern …_zu bzw.
  // gemalte Tore); ein zusätzlicher gezeichneter Torkasten hier ließ das Tor doppelt erscheinen. Hier nur noch Stadttore.
  if (!sg || !sg.walls || !sg.gatesClosed || sg.walls.square) return [];
  return siegeGatePartsFor(sg);
}

function siegeGatePartsFor(sg) {
  const s = sg.site, W = G.world, out = [];
  if (sg.walls.square) {
    const lvl = s.type === 'spieler' ? G.s.castle.level : s.castleLevel || 0;
    const x = s.x, y = s.y + 4, h = lvl >= 2 ? (lvl >= 3 ? 36 : 26) : 22;
    out.push({ x, y, d: x + y, z: groundZ(W, x, y), f: (c) => drawClosedGate(c, x, y, 1.7, 0.42, h), box: [x - 0.85, x + 0.85, y - 0.21, y + 0.21], big: true });
    return out;
  }
  const h = s.cityWall ? 22 : 18;
  // Gemalte Stadttore schließen ihre Flügel selbst (cityWallParts)
  if (s.cityWall && SM_P5.sm_stadttor_x && (ART.sm_stadttor_x || ART.sm_stadttor_x_winter || artPending('sm_stadttor_x'))) return out;
  for (const [tx, ty] of sg.walls.gates) {
    const x = tx + 0.5, y = ty + 0.5;
    // Torflügel quer zur Straße: liegt das Tor im Osten oder Westen, verläuft die Mauer von Nord nach Süd
    const ew = Math.abs(x - s.x) > Math.abs(y - s.y);
    const wx = ew ? 0.42 : 1.0, wy = ew ? 1.0 : 0.42;
    out.push({ x, y, d: x + y, z: groundZ(W, x, y), f: (c) => {
      drawClosedGate(c, x, y, wx, wy, h);
      if (s.cityWall) { drawBox(c, x, y, ew ? 0.9 : 1.0, ew ? 1.0 : 0.9, 8, '#b9b1a1', h, 'stone'); drawMerlons(c, x, y, ew ? 0.9 : 1.0, ew ? 1.0 : 0.9, h + 8, '#b9b1a1', 0.16); }
    }, box: [x - wx / 2, x + wx / 2, y - wy / 2, y + wy / 2], big: true });
  }
  return out;
}

// Wirtshaus: Ausleger mit Schild, Bänke und Tisch vor der Tür
function drawTavernFront(c, b) {
  const [ax, ay] = P(b.x + b.wx / 2, b.y + b.wy / 2, b.h * 0.85);
  c.strokeStyle = '#4a3322'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + 11, ay + 5); c.stroke();
  const sw = Math.sin(G.time * 1.6 + b.x) * 0.12;
  c.save(); c.translate(ax + 9, ay + 5); c.rotate(sw);
  c.fillStyle = '#d1ae6e'; c.fillRect(-5, 2, 10, 9); c.strokeStyle = '#4a3322'; c.lineWidth = 1; c.strokeRect(-5, 2, 10, 9);
  c.beginPath(); c.moveTo(-3, 0); c.lineTo(-3, 2); c.moveTo(3, 0); c.lineTo(3, 2); c.stroke();
  c.fillStyle = '#5a3a22';
  if (b.sign === 'krug') { c.fillRect(-2, 4, 4, 5); c.strokeStyle = '#5a3a22'; c.beginPath(); c.arc(2.6, 6.5, 1.5, -1.4, 1.4); c.stroke(); }
  else if (b.sign === 'krone') { c.beginPath(); c.moveTo(-3.5, 9); c.lineTo(-3.5, 5); c.lineTo(-1.5, 7); c.lineTo(0, 4); c.lineTo(1.5, 7); c.lineTo(3.5, 5); c.lineTo(3.5, 9); c.closePath(); c.fill(); }
  else { c.beginPath(); c.ellipse(0, 6.5, 3.5, 2.2, 0, 0, Math.PI * 2); c.fill(); }
  c.restore();
  // Bank und Tisch
  drawBox(c, b.x + 0.1, b.y + b.wy / 2 + 0.55, 0.9, 0.16, 4, '#7a5636', 0, 'plank');
  drawBox(c, b.x + 0.1, b.y + b.wy / 2 + 0.85, 0.7, 0.3, 7, '#8a6440', 0, 'plank');
  if (abandonedId(b.site)) return;
  const mug = P(b.x + 0.2, b.y + b.wy / 2 + 0.85, 7); c.fillStyle = '#c9b48a'; c.fillRect(mug[0] - 1, mug[1] - 3, 2, 3);
  if (darkness() > 0.15) addLight(b.x, b.y + b.wy / 2, 10, 44, 1.1);
}

// Bauplatz, Rohbau oder Ruine (siehe dynamics.js)
function drawHouseStage(c, b) {
  const k = b.cons;
  const x0 = b.x - b.wx / 2, x1 = b.x + b.wx / 2, y0 = b.y - b.wy / 2, y1 = b.y + b.wy / 2;
  if (k === -2) { drawPlot(c, b.x, b.y, b.wx, b.wy); return; }
  if (k === -1) {
    // Brandruine: Aschefleck, Mauerreste, verkohlte Balken
    const g = P(b.x, b.y);
    c.fillStyle = 'rgba(40,34,30,0.45)'; c.beginPath(); c.ellipse(g[0], g[1], (b.wx + b.wy) * 17, (b.wx + b.wy) * 8.5, 0, 0, Math.PI * 2); c.fill();
    drawBox(c, b.x, b.y, b.wx + 0.08, b.wy + 0.08, 4, '#6f685e', -3);
    const wall = mix(WALLS[b.wall] || WALLS.plaster, '#2a2420', 0.55);
    drawBox(c, x0 + 0.12, b.y, 0.18, b.wy * 0.9, b.h * 0.45, wall, 0, b.wall === 'stone' ? 'stone' : null);
    drawBox(c, b.x + 0.1, y0 + 0.12, b.wx * 0.7, 0.18, b.h * 0.3, wall, 0, b.wall === 'stone' ? 'stone' : null);
    c.strokeStyle = '#2a201a'; c.lineWidth = 2.2;
    const a = P(x0 + 0.2, y1 - 0.1, 0), e = P(b.x + 0.2, y0 + 0.2, b.h * 0.55), f = P(x1 - 0.1, y1 - 0.2, 0), h2 = P(b.x - 0.1, b.y, b.h * 0.4);
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(e[0], e[1]); c.moveTo(f[0], f[1]); c.lineTo(h2[0], h2[1]); c.stroke();
    drawStones(c, x1 + 0.2, y1 - 0.1, 4);
    if (Math.random() < 0.02) smokeEmit(g[0], g[1] - 6, 0.3);
    return;
  }
  // Baustelle: Fundament, Fachwerk, Wände, Sparren, zuletzt das Dach
  const wall = WALLS[b.wall] || WALLS.plaster;
  drawPlot(c, b.x, b.y, b.wx + 0.3, b.wy + 0.3);
  drawBox(c, b.x, b.y, b.wx + 0.08, b.wy + 0.08, 5, '#80796d', -4);
  drawLogs(c, x0 - 0.5, b.y + 0.25, 3);
  if (k >= 0.86) { drawHouse(c, { ...b, cons: undefined, dmg: 0, fire: 0, lit: false, chimney: false, tavern: false }); drawScaffold(c, b.x, b.y, b.wx + 0.25, b.wy + 0.25, b.h + 6); return; }
  const postH = b.h * Math.min(1, Math.max(0, (k - 0.15) / 0.3));
  const wallH = b.h * Math.min(1, Math.max(0, (k - 0.42) / 0.3));
  if (wallH > 2) drawBox(c, b.x, b.y, b.wx, b.wy, wallH, b.wall === 'timber' ? WALLS.plaster : wall, 0, b.wall === 'stone' ? 'stone' : b.wall === 'wood' ? 'plank' : null);
  if (postH > 2) {
    c.strokeStyle = '#6b4a2e'; c.lineWidth = 2;
    c.beginPath();
    for (const [px, py] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { const q0 = P(px, py, 0), q1 = P(px, py, postH); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); }
    if (postH >= b.h * 0.99) {
      const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]].map(([px, py]) => P(px, py, b.h));
      c.moveTo(q[0][0], q[0][1]); for (const p2 of q.slice(1)) c.lineTo(p2[0], p2[1]);
      // Streben
      const s1 = P(x0, y1, 0), s2 = P(b.x, y1, b.h * 0.6), s3 = P(x1, y1, 0), s4 = P(x1, b.y, b.h * 0.6);
      c.moveTo(s1[0], s1[1]); c.lineTo(s2[0], s2[1]); c.moveTo(s3[0], s3[1]); c.lineTo(s4[0], s4[1]);
    }
    c.stroke();
  }
  if (k >= 0.66) {
    // Sparren des Dachstuhls
    const alongX = b.wx >= b.wy, top = b.h + b.rh;
    c.strokeStyle = '#7a5636'; c.lineWidth = 1.6;
    c.beginPath();
    for (const u of [0, 0.34, 0.67, 1]) {
      const a = alongX ? [P(x0 + u * b.wx, y0, b.h), P(x0 + u * b.wx, b.y, top), P(x0 + u * b.wx, y1, b.h)] : [P(x0, y0 + u * b.wy, b.h), P(b.x, y0 + u * b.wy, top), P(x1, y0 + u * b.wy, b.h)];
      c.moveTo(a[0][0], a[0][1]); c.lineTo(a[1][0], a[1][1]); c.lineTo(a[2][0], a[2][1]);
    }
    const r1 = alongX ? P(x0, b.y, top) : P(b.x, y0, top), r2 = alongX ? P(x1, b.y, top) : P(b.x, y1, top);
    c.moveTo(r1[0], r1[1]); c.lineTo(r2[0], r2[1]);
    c.stroke();
  }
  if (k >= 0.2) drawScaffold(c, b.x, b.y, b.wx + 0.25, b.wy + 0.25, Math.max(postH, 12) + 6);
}

// ---------------------------------------------------------------- Turnierplatz
// Schranke mit Tuchbehang, Tribüne mit Baldachin und Publikum, Zelte der Ritter, Banner
// Zunftschild am Haus eines eigenen Betriebs (betriebe.js): ein Ausleger aus der Hauswand, daran an zwei Ketten ein
// Brett in deiner Farbe mit dem Bild der Ware, darunter goldene Punkte für die Stufe der Werkstatt
const BETR_BILDER = {};
function betrBild(g) {
  if (!WAREN_BILD[g]) return null;
  if (!BETR_BILDER[g]) { const im = new Image(); im.src = WAREN_BILD[g]; BETR_BILDER[g] = im; }
  return BETR_BILDER[g];
}
function drawBetriebSchild(c, s) {
  const x = s.x, y = s.y, z = s.z;
  const W0 = P(x, y, z), W1 = P(x + 0.62, y, z), S0 = P(x, y, z - 7);
  // Ausleger mit Strebe
  c.strokeStyle = '#2b1d12'; c.lineCap = 'round';
  c.lineWidth = 1.7; c.beginPath(); c.moveTo(W0[0], W0[1]); c.lineTo(W1[0], W1[1]); c.stroke();
  c.lineWidth = 1.1; c.beginPath(); c.moveTo(S0[0], S0[1]); c.lineTo((W0[0] + W1[0]) / 2, (W0[1] + W1[1]) / 2); c.stroke();
  // leicht im Wind schwingend
  const sw = Math.sin(G.time * 1.3 + x * 0.7) * 0.6;
  const k1 = P(x + 0.14, y, z), k2 = P(x + 0.56, y, z);
  const top = 3, hoch = 15;
  const A = P(x + 0.1, y, z - top), B = P(x + 0.6, y, z - top);
  const B2 = [B[0] + sw, B[1] + hoch], A2 = [A[0] + sw, A[1] + hoch];
  c.strokeStyle = '#3a3a3a'; c.lineWidth = 0.7;
  c.beginPath(); c.moveTo(k1[0], k1[1]); c.lineTo(A[0], A[1]); c.moveTo(k2[0], k2[1]); c.lineTo(B[0], B[1]); c.stroke();
  // Brett
  c.fillStyle = playerColor();
  c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.lineTo(B2[0], B2[1]); c.lineTo(A2[0], A2[1]); c.closePath(); c.fill();
  c.strokeStyle = '#24170d'; c.lineWidth = 1; c.stroke();
  // Pergamentfeld mit dem Warenbild
  const mx = (A[0] + B[0] + A2[0] + B2[0]) / 4, my = (A[1] + B[1] + A2[1] + B2[1]) / 4;
  c.fillStyle = '#ecdfb8'; c.fillRect(mx - 6.4, my - 6.2, 12.8, 12.4);
  const im = betrBild(s.ware);
  if (im) c.drawImage(im, mx - 5.8, my - 5.8, 11.6, 11.6);
  // Stufe
  c.fillStyle = '#e2b443';
  for (let k = 0; k < s.stufe; k++) { c.beginPath(); c.arc(mx - (s.stufe - 1) * 1.6 + k * 3.2, Math.max(A2[1], B2[1]) + 2.2, 0.95, 0, Math.PI * 2); c.fill(); }
}

function tourneyParts() {
  const L = tourneyLayout();
  if (!L) return [];
  const W = G.world, parts = [], { lx, ly } = L;
  const host = L.host && L.host.faction ? FACTIONS[L.host.faction].color : '#a33b32';
  const z = groundZ(W, lx, ly);
  const add = (x, y, f, dd = 0) => parts.push({ x, y, d: x + y + dd, z, f });
  if (tourneyPartsPainted(L, add, host)) return parts;
  if (L.art === 'reiter') { const zx = lx + RS_ZIEL.dx, zy = ly + RS_ZIEL.dy; add(zx, zy, (c) => drawZielpfahl(c, zx, zy)); }
  else for (let i = -6; i < 6; i++) {
    const x0 = lx + i, x1 = x0 + 1;
    add(x0 + 0.5, ly, (c) => drawTiltPiece(c, x0, x1, ly, i % 2 ? host : '#e8dcc0', i === -6, i === 5));
  }
  add(lx, ly - 3, (c) => drawStand(c, lx, ly - 3, host, !L.building));
  for (const side of [-1, 1]) add(lx + side * 6.4, ly - 0.2, (c) => { const [bx, by] = P(lx + side * 6.4, ly - 0.2, 0); c.strokeStyle = '#4a3322'; c.lineWidth = 2; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx, by - 18); c.stroke(); banner(c, lx + side * 6.4, ly - 0.2, 18, host); });
  L.knights.forEach((k, i) => {
    const { x, y } = pavilionSpot(lx, ly, i);
    add(x, y, (c) => drawPavilion(c, x, y, k.col));
  });
  return parts;
}

// ---------------------------------------------------------------- Paket Turnierplatz und Hafen (tools/turnier_hafen.py)
// Ritterzelte, Tribüne, Schranke (ein Feld je Stück), Fahne und Kleinkram des Turniers; Koggen, Boote, Steg (ein Feld)
// und Kai-Kleinkram. Magenta wird zur Farbe des Ritters oder Gastgebers. Fußpunkt in der Mitte der Grundfläche (Schiffe:
// Mitte der Wasserlinie), bei Schranke und Steg in der Feldmitte. (P5 entsteht weiter unten, darum erst beim Wählen eingetragen)
const TH_P5 = {"th_schranke_y":[34.0,33.4,0.3333],"th_schranke_y_winter":[34.0,33.4,0.3333],"th_tribuene_x":[89.5,83.12,0.3333],"th_tribuene_x_winter":[89.38,83.06,0.3333],"th_tribuene_y":[90.0,83.12,0.3333],"th_tribuene_y_winter":[90.0,83.0,0.3333],"th_zelt_eckig":[39.75,72.0,0.3333],"th_zelt_eckig_winter":[39.62,72.31,0.3333],"th_zelt_koenig":[48.25,79.75,0.3333],"th_zelt_koenig_winter":[48.12,79.44,0.3333],"th_zelt_lang":[52.25,49.38,0.3333],"th_zelt_lang_winter":[52.25,49.5,0.3333],"th_zelt_rund":[40.0,78.5,0.3333],"th_zelt_rund_winter":[39.88,78.94,0.3333],"th_aufsteigeblock":[14.12,20.44,0.3333],"th_aufsteigeblock_winter":[14.0,20.12,0.3333],"th_faesser":[21.38,23.81,0.3333],"th_faesser_winter":[21.5,23.5,0.3333],"th_fahne":[34.25,87.0,0.3333],"th_fahne_winter":[33.38,87.31,0.3333],"th_herold":[30.88,36.19,0.3333],"th_herold_winter":[30.75,36.25,0.3333],"th_lanzenbock":[23.25,24.5,0.3333],"th_lanzenbock_winter":[23.5,24.5,0.3333],"th_lanzenstaender":[21.0,49.75,0.3333],"th_lanzenstaender_winter":[20.88,49.31,0.3333],"th_preistisch":[17.0,19.25,0.3333],"th_preistisch_winter":[16.88,18.94,0.3333],"th_ruestungsstaender":[8.88,36.31,0.3333],"th_ruestungsstaender_winter":[8.88,36.69,0.3333],"th_schildbaum":[21.5,44.5,0.3333],"th_schildbaum_winter":[21.5,44.5,0.3333],"th_schranke_x":[34.0,33.4,0.3333],"th_schranke_x_winter":[34.0,33.4,0.3333],"th_anker":[16.5,28.38,0.3333],"th_anker_winter":[16.5,28.38,0.3333],"th_boot_x":[34.62,45.06,0.3333],"th_boot_x_winter":[34.25,45.0,0.3333],"th_boot_y":[33.75,55.62,0.3333],"th_boot_y_winter":[33.88,55.56,0.3333],"th_kogge_x":[76.88,133.69,0.3333],"th_kogge_x_2":[84.62,143.56,0.3333],"th_kogge_x_2_winter":[84.62,143.19,0.3333],"th_kogge_x_winter":[83.38,130.44,0.3333],"th_kogge_y":[88.75,139.62,0.3333],"th_kogge_y_2":[83.75,153.12,0.3333],"th_kogge_y_2_winter":[83.75,153.12,0.3333],"th_kogge_y_winter":[84.38,144.44,0.3333],"th_kran":[64.88,77.19,0.3333],"th_kran_winter":[64.88,77.19,0.3333],"th_ladung":[21.25,30.88,0.3333],"th_ladung_winter":[21.25,30.88,0.3333],"th_poller":[12.25,21.75,0.3333],"th_poller_winter":[12.12,21.69,0.3333],"th_ruderboot":[31.38,36.81,0.3333],"th_ruderboot_winter":[31.5,36.88,0.3333],"th_steg_x":[34.0,48.6,0.3333],"th_steg_x_winter":[34.0,48.6,0.3333],"th_steg_y":[34.0,48.6,0.3333],"th_steg_y_winter":[34.0,48.6,0.3333]};
// Paket Orte (tools/orte.py): Anker in Weltpixeln, Mitte der Grundfläche
const ORTE_P5 = {"ort_baumstumpf_axt":[17.39,31.8,0.3333],"ort_baumstumpf_axt_winter":[17.39,31.8,0.3333],"ort_erzhaufen":[25.27,46.55,0.3333],"ort_erzhaufen_winter":[25.27,46.55,0.3333],"ort_feuerstelle":[25.99,32.3,0.3333],"ort_feuerstelle_winter":[25.99,32.3,0.3333],"ort_steinkreuz":[11.85,34.48,0.3333],"ort_steinkreuz_winter":[11.85,34.48,0.3333],"ort_votivbaum":[47.08,76.35,0.3333],"ort_votivbaum_winter":[47.08,76.35,0.3333],"ort_wegschrein":[10.99,36.2,0.3333],"ort_wegschrein_winter":[10.99,36.2,0.3333]};
function ortPick(n) { const w = `ort_${n}_winter`, id = objSeason() === 3 && artKnown(w) ? w : `ort_${n}`; if (!P5[id] && ORTE_P5[id]) P5[id] = ORTE_P5[id]; return ORTE_P5[id] && wantArt(id) ? id : null; }
// Stadtmauer-Baukasten (tools/stadtmauer.py): Anker auf der Feldmitte, Weltpixel
const SM_P5 = {"sm_stadtmauer_ecke_nw_no":[37.0,60.25,0.3333],"sm_stadtmauer_ecke_nw_no_schaden_1":[37.0,60.25,0.3333],"sm_stadtmauer_ecke_nw_no_schaden_1_winter":[36.0,60.25,0.3333],"sm_stadtmauer_ecke_nw_no_schaden_2":[36.5,52.25,0.3333],"sm_stadtmauer_ecke_nw_no_schaden_2_winter":[36.0,52.25,0.3333],"sm_stadtmauer_ecke_nw_no_winter":[36.0,60.25,0.3333],"sm_stadtmauer_ecke_nw_sw":[37.75,61.0,0.3333],"sm_stadtmauer_ecke_nw_sw_schaden_1":[37.75,61.0,0.3333],"sm_stadtmauer_ecke_nw_sw_schaden_1_winter":[37.5,60.0,0.3333],"sm_stadtmauer_ecke_nw_sw_schaden_2":[41.0,52.25,0.3333],"sm_stadtmauer_ecke_nw_sw_schaden_2_winter":[41.25,52.25,0.3333],"sm_stadtmauer_ecke_nw_sw_winter":[37.5,60.0,0.3333],"sm_stadtmauer_ecke_so_no":[30.25,60.25,0.3333],"sm_stadtmauer_ecke_so_no_schaden_1":[30.25,60.25,0.3333],"sm_stadtmauer_ecke_so_no_schaden_1_winter":[29.0,60.25,0.3333],"sm_stadtmauer_ecke_so_no_schaden_2":[29.75,52.25,0.3333],"sm_stadtmauer_ecke_so_no_schaden_2_winter":[29.25,52.25,0.3333],"sm_stadtmauer_ecke_so_no_winter":[29.0,60.25,0.3333],"sm_stadtmauer_ecke_so_sw":[35.5,54.75,0.3333],"sm_stadtmauer_ecke_so_sw_schaden_1":[35.5,49.5,0.3333],"sm_stadtmauer_ecke_so_sw_schaden_1_winter":[35.5,49.5,0.3333],"sm_stadtmauer_ecke_so_sw_schaden_2":[37.0,38.0,0.3333],"sm_stadtmauer_ecke_so_sw_schaden_2_winter":[36.75,38.0,0.3333],"sm_stadtmauer_ecke_so_sw_winter":[35.5,54.75,0.3333],"sm_stadtmauer_x":[35.5,60.0,0.3333],"sm_stadtmauer_x_schaden_1":[35.5,60.0,0.3333],"sm_stadtmauer_x_schaden_1_winter":[35.5,60.0,0.3333],"sm_stadtmauer_x_schaden_2":[35.5,52.25,0.3333],"sm_stadtmauer_x_schaden_2_winter":[35.5,52.25,0.3333],"sm_stadtmauer_x_winter":[35.5,60.0,0.3333],"sm_stadtmauer_y":[35.5,61.5,0.3333],"sm_stadtmauer_y_schaden_1":[35.5,54.75,0.3333],"sm_stadtmauer_y_schaden_1_winter":[35.5,54.75,0.3333],"sm_stadtmauer_y_schaden_2":[37.0,52.25,0.3333],"sm_stadtmauer_y_schaden_2_winter":[37.0,52.25,0.3333],"sm_stadtmauer_y_winter":[35.5,60.25,0.3333],"sm_stadttor_x":[49.75,89.12,0.3333],"sm_stadttor_x_schaden_1":[49.75,89.12,0.3333],"sm_stadttor_x_schaden_1_winter":[49.25,89.12,0.3333],"sm_stadttor_x_schaden_2":[49.75,89.12,0.3333],"sm_stadttor_x_schaden_2_winter":[49.25,89.12,0.3333],"sm_stadttor_x_winter":[49.25,89.12,0.3333],"sm_stadttor_x_zu":[51.25,89.12,0.3333],"sm_stadttor_x_zu_winter":[50.75,91.88,0.3333],"sm_stadttor_y":[46.0,89.12,0.3333],"sm_stadttor_y_schaden_1":[46.25,89.12,0.3333],"sm_stadttor_y_schaden_1_winter":[46.25,90.38,0.3333],"sm_stadttor_y_schaden_2":[46.25,89.12,0.3333],"sm_stadttor_y_schaden_2_winter":[46.25,89.12,0.3333],"sm_stadttor_y_winter":[46.0,90.38,0.3333],"sm_stadttor_y_zu":[45.5,89.12,0.3333],"sm_stadttor_y_zu_winter":[44.75,89.12,0.3333],"sm_stadtturm":[43.75,81.62,0.3333],"sm_stadtturm_dach":[41.75,106.62,0.3333],"sm_stadtturm_dach_schaden_1":[41.75,106.62,0.3333],"sm_stadtturm_dach_schaden_1_winter":[41.75,106.62,0.3333],"sm_stadtturm_dach_schaden_2":[43.0,82.62,0.3333],"sm_stadtturm_dach_schaden_2_winter":[43.0,82.62,0.3333],"sm_stadtturm_dach_winter":[41.75,106.62,0.3333],"sm_stadtturm_schaden_1":[43.75,81.62,0.3333],"sm_stadtturm_schaden_1_winter":[43.0,81.62,0.3333],"sm_stadtturm_schaden_2":[40.5,80.88,0.3333],"sm_stadtturm_schaden_2_winter":[40.75,80.88,0.3333],"sm_stadtturm_winter":[43.0,81.62,0.3333]};
// Holzburg-Baukasten (tools/holzburg.py): Anker auf der Mitte des (unteren) Feldes, Weltpixel
const HB_P5 = {"hb_motte_treppe_so":[106.75,222.45,0.3333],"hb_motte_treppe_so_schaden_1":[106.75,222.45,0.3333],"hb_motte_treppe_so_schaden_1_winter":[92.5,222.45,0.3333],"hb_motte_treppe_so_schaden_2":[106.75,206.45,0.3333],"hb_motte_treppe_so_schaden_2_winter":[92.5,206.45,0.3333],"hb_motte_treppe_so_winter":[92.5,222.45,0.3333],"hb_motte_treppe_sw":[106.75,222.45,0.3333],"hb_motte_treppe_sw_schaden_1":[106.75,222.45,0.3333],"hb_motte_treppe_sw_schaden_1_winter":[92.5,222.45,0.3333],"hb_motte_treppe_sw_schaden_2":[106.75,207.7,0.3333],"hb_motte_treppe_sw_schaden_2_winter":[92.5,207.7,0.3333],"hb_motte_treppe_sw_winter":[92.5,222.45,0.3333],"hb_palisade_ecke_nw_no_aussen_aussen":[32.75,59.75,0.3333],"hb_palisade_ecke_nw_no_aussen_aussen_schaden_1":[32.75,59.5,0.3333],"hb_palisade_ecke_nw_no_aussen_aussen_schaden_1_winter":[33.0,59.5,0.3333],"hb_palisade_ecke_nw_no_aussen_aussen_schaden_2":[39.0,60.25,0.3333],"hb_palisade_ecke_nw_no_aussen_aussen_schaden_2_winter":[39.0,60.25,0.3333],"hb_palisade_ecke_nw_no_aussen_aussen_winter":[32.5,59.75,0.3333],"hb_palisade_ecke_nw_no_innen_innen":[44.25,60.0,0.3333],"hb_palisade_ecke_nw_no_innen_innen_schaden_1":[43.75,59.75,0.3333],"hb_palisade_ecke_nw_no_innen_innen_schaden_1_winter":[43.75,59.75,0.3333],"hb_palisade_ecke_nw_no_innen_innen_schaden_2":[42.5,59.5,0.3333],"hb_palisade_ecke_nw_no_innen_innen_schaden_2_winter":[41.75,59.5,0.3333],"hb_palisade_ecke_nw_no_innen_innen_winter":[43.75,60.0,0.3333],"hb_palisade_ecke_nw_sw_aussen_innen":[38.0,59.25,0.3333],"hb_palisade_ecke_nw_sw_aussen_innen_schaden_1":[39.5,59.75,0.3333],"hb_palisade_ecke_nw_sw_aussen_innen_schaden_1_winter":[40.5,59.75,0.3333],"hb_palisade_ecke_nw_sw_aussen_innen_schaden_2":[36.5,59.25,0.3333],"hb_palisade_ecke_nw_sw_aussen_innen_schaden_2_winter":[36.75,59.25,0.3333],"hb_palisade_ecke_nw_sw_aussen_innen_winter":[39.0,59.25,0.3333],"hb_palisade_ecke_nw_sw_innen_aussen":[47.75,59.25,0.3333],"hb_palisade_ecke_nw_sw_innen_aussen_schaden_1":[48.0,59.75,0.3333],"hb_palisade_ecke_nw_sw_innen_aussen_schaden_1_winter":[48.0,59.75,0.3333],"hb_palisade_ecke_nw_sw_innen_aussen_schaden_2":[46.0,59.25,0.3333],"hb_palisade_ecke_nw_sw_innen_aussen_schaden_2_winter":[46.0,59.25,0.3333],"hb_palisade_ecke_nw_sw_innen_aussen_winter":[47.75,59.25,0.3333],"hb_palisade_ecke_so_no_aussen_innen":[17.0,59.5,0.3333],"hb_palisade_ecke_so_no_aussen_innen_schaden_1":[17.25,59.5,0.3333],"hb_palisade_ecke_so_no_aussen_innen_schaden_1_winter":[17.25,59.5,0.3333],"hb_palisade_ecke_so_no_aussen_innen_schaden_2":[18.0,58.75,0.3333],"hb_palisade_ecke_so_no_aussen_innen_schaden_2_winter":[17.75,58.75,0.3333],"hb_palisade_ecke_so_no_aussen_innen_winter":[17.0,59.5,0.3333],"hb_palisade_ecke_so_no_innen_aussen":[32.0,59.5,0.3333],"hb_palisade_ecke_so_no_innen_aussen_schaden_1":[32.0,59.5,0.3333],"hb_palisade_ecke_so_no_innen_aussen_schaden_1_winter":[32.0,59.5,0.3333],"hb_palisade_ecke_so_no_innen_aussen_schaden_2":[21.0,58.75,0.3333],"hb_palisade_ecke_so_no_innen_aussen_schaden_2_winter":[21.0,58.75,0.3333],"hb_palisade_ecke_so_no_innen_aussen_winter":[32.0,59.5,0.3333],"hb_palisade_ecke_so_sw_aussen_aussen":[44.5,53.0,0.3333],"hb_palisade_ecke_so_sw_aussen_aussen_schaden_1":[44.5,52.75,0.3333],"hb_palisade_ecke_so_sw_aussen_aussen_schaden_1_winter":[44.5,52.75,0.3333],"hb_palisade_ecke_so_sw_aussen_aussen_schaden_2":[41.25,47.75,0.3333],"hb_palisade_ecke_so_sw_aussen_aussen_schaden_2_winter":[41.25,47.75,0.3333],"hb_palisade_ecke_so_sw_aussen_aussen_winter":[44.5,53.0,0.3333],"hb_palisade_ecke_so_sw_innen_innen":[31.5,52.5,0.3333],"hb_palisade_ecke_so_sw_innen_innen_schaden_1":[31.5,52.5,0.3333],"hb_palisade_ecke_so_sw_innen_innen_schaden_1_winter":[31.5,52.5,0.3333],"hb_palisade_ecke_so_sw_innen_innen_schaden_2":[31.5,48.25,0.3333],"hb_palisade_ecke_so_sw_innen_innen_schaden_2_winter":[31.75,48.25,0.3333],"hb_palisade_ecke_so_sw_innen_innen_winter":[31.5,52.5,0.3333],"hb_palisade_x_aussen":[34.5,59.0,0.3333],"hb_palisade_x_aussen_schaden_1":[35.0,59.25,0.3333],"hb_palisade_x_aussen_schaden_1_winter":[34.5,59.25,0.3333],"hb_palisade_x_aussen_schaden_2":[32.75,59.75,0.3333],"hb_palisade_x_aussen_schaden_2_winter":[32.5,59.75,0.3333],"hb_palisade_x_aussen_winter":[34.5,59.0,0.3333],"hb_palisade_x_innen":[46.0,59.0,0.3333],"hb_palisade_x_innen_schaden_1":[46.0,59.5,0.3333],"hb_palisade_x_innen_schaden_1_winter":[46.0,59.5,0.3333],"hb_palisade_x_innen_schaden_2":[43.0,59.0,0.3333],"hb_palisade_x_innen_schaden_2_winter":[43.0,59.0,0.3333],"hb_palisade_x_innen_winter":[46.0,59.0,0.3333],"hb_palisade_y_aussen":[46.0,59.0,0.3333],"hb_palisade_y_aussen_schaden_1":[46.0,58.75,0.3333],"hb_palisade_y_aussen_schaden_1_winter":[46.0,58.75,0.3333],"hb_palisade_y_aussen_schaden_2":[43.0,59.75,0.3333],"hb_palisade_y_aussen_schaden_2_winter":[43.0,59.75,0.3333],"hb_palisade_y_aussen_winter":[46.0,59.0,0.3333],"hb_palisade_y_innen":[32.75,59.0,0.3333],"hb_palisade_y_innen_schaden_1":[34.5,59.75,0.3333],"hb_palisade_y_innen_schaden_1_winter":[34.5,59.75,0.3333],"hb_palisade_y_innen_schaden_2":[31.75,60.0,0.3333],"hb_palisade_y_innen_schaden_2_winter":[31.75,60.0,0.3333],"hb_palisade_y_innen_winter":[32.75,59.0,0.3333],"hb_palisadentor_x":[62.25,107.88,0.3333],"hb_palisadentor_x_schaden_1":[62.25,107.88,0.3333],"hb_palisadentor_x_schaden_1_winter":[61.75,107.88,0.3333],"hb_palisadentor_x_schaden_2":[61.0,91.88,0.3333],"hb_palisadentor_x_schaden_2_winter":[61.0,91.88,0.3333],"hb_palisadentor_x_winter":[61.75,107.88,0.3333],"hb_palisadentor_x_zu":[62.5,107.88,0.3333],"hb_palisadentor_x_zu_winter":[61.75,107.88,0.3333],"hb_palisadentor_y":[62.5,107.88,0.3333],"hb_palisadentor_y_schaden_1":[62.5,107.88,0.3333],"hb_palisadentor_y_schaden_1_winter":[61.5,107.88,0.3333],"hb_palisadentor_y_schaden_2":[62.0,91.88,0.3333],"hb_palisadentor_y_schaden_2_winter":[61.0,91.88,0.3333],"hb_palisadentor_y_winter":[61.5,107.88,0.3333],"hb_palisadentor_y_zu":[62.5,107.88,0.3333],"hb_palisadentor_y_zu_winter":[61.5,107.88,0.3333],"hb_palisadenturm":[62.25,107.88,0.3333],"hb_palisadenturm_schaden_1":[62.25,107.88,0.3333],"hb_palisadenturm_schaden_1_winter":[61.0,107.88,0.3333],"hb_palisadenturm_schaden_2":[61.0,91.88,0.3333],"hb_palisadenturm_schaden_2_winter":[61.0,91.88,0.3333],"hb_palisadenturm_winter":[61.0,107.88,0.3333]};
function hbPick(n) { const w = `hb_${n}_winter`, id = objSeason() === 3 && artKnown(w) ? w : `hb_${n}`; if (!P5[id] && HB_P5[id]) P5[id] = HB_P5[id]; return HB_P5[id] && wantArt(id) ? id : null; }
// Steinburg-Baukasten (tools/steinburg.py): Anker auf der Mitte des (unteren) Feldes, Weltpixel
const SB_P5 = {"sb_burgmauer_x_aussen":[38.0,83.38,0.3333],"sb_burgmauer_x_aussen_schaden_1":[38.0,83.38,0.3333],"sb_burgmauer_x_aussen_schaden_1_winter":[37.25,83.38,0.3333],"sb_burgmauer_x_aussen_schaden_2":[36.75,75.38,0.3333],"sb_burgmauer_x_aussen_schaden_2_winter":[36.5,75.38,0.3333],"sb_burgmauer_x_aussen_winter":[37.25,83.38,0.3333],"sb_burgmauer_x_innen":[38.0,88.38,0.3333],"sb_burgmauer_x_innen_schaden_1":[38.0,88.38,0.3333],"sb_burgmauer_x_innen_schaden_1_winter":[37.0,88.38,0.3333],"sb_burgmauer_x_innen_schaden_2":[41.0,80.62,0.3333],"sb_burgmauer_x_innen_schaden_2_winter":[41.0,80.62,0.3333],"sb_burgmauer_x_innen_winter":[37.0,88.38,0.3333],"sb_burgmauer_y_aussen":[35.0,83.12,0.3333],"sb_burgmauer_y_aussen_schaden_1":[35.0,83.12,0.3333],"sb_burgmauer_y_aussen_schaden_1_winter":[35.0,83.12,0.3333],"sb_burgmauer_y_aussen_schaden_2":[36.25,75.38,0.3333],"sb_burgmauer_y_aussen_schaden_2_winter":[36.25,75.38,0.3333],"sb_burgmauer_y_aussen_winter":[35.0,83.12,0.3333],"sb_burgmauer_y_innen":[36.0,88.38,0.3333],"sb_burgmauer_y_innen_schaden_1":[36.0,88.38,0.3333],"sb_burgmauer_y_innen_schaden_1_winter":[35.75,88.38,0.3333],"sb_burgmauer_y_innen_schaden_2":[37.75,80.62,0.3333],"sb_burgmauer_y_innen_schaden_2_winter":[35.0,80.62,0.3333],"sb_burgmauer_y_innen_winter":[35.75,88.38,0.3333],"sb_burgtor_x":[48.75,134.38,0.3333],"sb_burgtor_x_schaden_1":[48.75,134.38,0.3333],"sb_burgtor_x_schaden_1_winter":[48.75,134.38,0.3333],"sb_burgtor_x_schaden_2":[49.0,134.38,0.3333],"sb_burgtor_x_schaden_2_winter":[49.0,134.38,0.3333],"sb_burgtor_x_winter":[48.75,134.38,0.3333],"sb_burgtor_x_zu":[49.0,134.38,0.3333],"sb_burgtor_x_zu_winter":[48.75,134.38,0.3333],"sb_burgtor_y":[46.0,135.38,0.3333],"sb_burgtor_y_schaden_1":[46.0,135.38,0.3333],"sb_burgtor_y_schaden_1_winter":[46.0,135.38,0.3333],"sb_burgtor_y_schaden_2":[46.0,135.38,0.3333],"sb_burgtor_y_schaden_2_winter":[46.0,135.38,0.3333],"sb_burgtor_y_winter":[44.75,135.38,0.3333],"sb_burgtor_y_zu":[44.5,134.38,0.3333],"sb_burgtor_y_zu_winter":[44.5,134.38,0.3333],"sb_burgturm":[46.25,132.0,0.3333],"sb_burgturm_schaden_1":[46.5,132.0,0.3333],"sb_burgturm_schaden_1_winter":[46.25,132.0,0.3333],"sb_burgturm_schaden_2":[48.75,133.25,0.3333],"sb_burgturm_schaden_2_winter":[46.25,132.0,0.3333],"sb_burgturm_winter":[46.25,132.0,0.3333],"sb_donjon":[131.0,298.0,0.3333],"sb_donjon_schaden_1":[131.0,298.0,0.3333],"sb_donjon_schaden_1_winter":[128.75,298.0,0.3333],"sb_donjon_schaden_2":[131.0,298.0,0.3333],"sb_donjon_schaden_2_winter":[128.75,298.0,0.3333],"sb_donjon_winter":[128.75,298.0,0.3333],"sb_festungsturm":[39.5,150.38,0.3333],"sb_festungsturm_schaden_1":[39.5,150.38,0.3333],"sb_festungsturm_schaden_1_winter":[40.5,150.38,0.3333],"sb_festungsturm_schaden_2":[42.75,150.38,0.3333],"sb_festungsturm_schaden_2_winter":[42.0,150.38,0.3333],"sb_festungsturm_winter":[40.5,150.38,0.3333]};
function sbPick(n, stil) {
  if (stil) { const r = bsPick(stil, n); if (r !== undefined) return r; }
  const w = `sb_${n}_winter`, id = objSeason() === 3 && artKnown(w) ? w : `sb_${n}`; if (!P5[id] && SB_P5[id]) P5[id] = SB_P5[id]; return SB_P5[id] && wantArt(id) ? id : null;
}
function smPick(n, stil) {
  if (stil) { const r = bsPick(stil, n); if (r !== undefined) return r; }
  const w = `sm_${n}_winter`, id = objSeason() === 3 && artKnown(w) ? w : `sm_${n}`; if (!P5[id] && SM_P5[id]) P5[id] = SM_P5[id]; return SM_P5[id] && wantArt(id) ? id : null;
}
// Bauweise der Steinburgen und Stadtmauern nach dem Reich des Ortes (tools/burg_baukasten.py --stil, src/burgstile.js).
// England, Wales, Schottland, Irland, Normandie, Aquitanien und Flandern behalten den normannischen Baukasten; die
// Stadtmauer Frankreichs ist schon die Philipp Augusts (runde Türme mit Kegeldach).
const BURG_REICH = {
  fr: 'frankreich', ok: 'frankreich', de: 'reich', rh: 'reich', at: 'reich', ch: 'reich', hu: 'reich',
  it: 'italien', ko: 'italien', ka: 'sued', le: 'sued', ar: 'sued', na: 'sued', pt: 'sued', si: 'sued', an: 'andalus',
  dk: 'nord', nl: 'nord', pl: 'nord', pr: 'nord', se: 'skandinavien', no: 'skandinavien',
};
export function burgStil(site) {
  if (!site) return null;
  if (site._burgStil === undefined) site._burgStil = BURG_REICH[site.realm || (kitNearSite(site.x, site.y) || {}).realm] || null;
  return site._burgStil;
}
// Regionales Bild eines Teils: undefined, wenn die Bauweise dieses Teil nicht hat (dann gilt das englische), null,
// solange es noch lädt, sonst die Bildnummer (im Schnee die Winterfassung)
function bsPick(stil, n) {
  const b = `bs_${stil}_${n}`;
  if (!BURGSTIL_P5[b] || !artKnown(b)) return undefined;
  const w = `${b}_winter`, id = objSeason() === 3 && artKnown(w) ? w : b;
  if (!P5[id]) P5[id] = BURGSTIL_P5[id];
  return wantArt(id) ? id : null;
}
// Grundbild eines Teils für artPending: das regionale, wenn es das gibt
function bsBase(pre, stil, n) { const b = `bs_${stil}_${n}`; return stil && BURGSTIL_P5[b] && artKnown(b) ? b : `${pre}_${n}`; }
function thPick(n) { const w = `th_${n}_winter`, id = objSeason() === 3 && artKnown(w) ? w : `th_${n}`; if (!P5[id] && TH_P5[id]) P5[id] = TH_P5[id]; return wantArt(id) ? id : null; }
// Tribüne: das Bild längs x, Zuschauer auf drei Bankreihen
function drawTribune(c, x, y, col, crowd) {
  const id = thPick('tribuene_x');
  if (!id || !p5(c, id, x, y, 1, false, col)) return false;
  if (!crowd) return true;
  const t = G.tour, cheer = t && t.cheer > 0;
  const cols = ['#9a3b32', '#3d6fa3', '#d6ad4c', '#5b8a3c', '#e8e0cc', '#6f5a8a', '#8a5a4a', '#4a6a5a'];
  // Zuschauer als 3D-Figuren: Bauern, Bürger, Frauen und Kinder sitzen auf den Bänken und schauen zur Schranke
  // (links unten); beim Tjost springen viele auf und jubeln. Hinterste Reihe zuerst.
  const KEYS = ['buerger', 'frau', 'bauer', 'buerger', 'frau', 'kind', 'bauer', 'frau'];
  for (const [ty, h] of [[y - 0.32, 17], [y, 12], [y + 0.32, 7]]) {
    for (let k = 0; k < 8; k++) {
      const px = x - 1.45 + k * 0.4 + (ty - y) * 0.3;
      const [sx, sy] = P(px, ty, h);
      const n = k * 3 + Math.round(ty * 7), seed = (n * 7919) >>> 0;
      const key = KEYS[(n + 64) % KEYS.length], color = cols[(n + 64) % cols.length];
      const up = cheer && (seed % 3) !== 0;
      const anim = up ? 'jubeln' : key === 'kind' ? 'stehen' : 'sitzen';
      if (modelReady(key) && modelHas(key, anim)) {
        const M = FIG3D[key], mv = M.bewegungen[anim];
        const frame = up ? Math.floor(G.time * mv.bilder / mv.dauer + seed) % mv.bilder : Math.floor(G.time * 0.6 + seed) % mv.bilder;
        const kk = heroK(M) * 0.92, cell = modelCell(key, anim, 0, frame, color, 0, 0, cellLevel(screenScale(c) * kk));
        if (cell) {
          const CW = M.breite || M.zelle, CH = M.hoehe || M.zelle;
          // Sitzende sitzen auf der Bank, Stehende stehen davor auf der Stufe
          const fy = sy - (anim === 'sitzen' ? 1 : 3);
          c.drawImage(cell, sx - M.fusspunkt[0] * kk, fy - M.fusspunkt[1] * kk, CW * kk, CH * kk);
          continue;
        }
      }
      const bob = cheer ? Math.abs(Math.sin(G.time * 8 + k * 1.3 + ty * 3)) * 2.5 : 0;
      c.fillStyle = color;
      c.fillRect(sx - 2.4, sy - 8 - bob, 4.8, 6);
      c.fillStyle = '#e4ba94'; c.beginPath(); c.arc(sx, sy - 10.5 - bob, 2, 0, Math.PI * 2); c.fill();
    }
  }
  return true;
}
// Gemalter Turnierplatz: Schranke, zwei Tribünen, Fahnen an den Enden, Ritterzelte und Kleinkram
const ZELTE = ['zelt_rund', 'zelt_eckig', 'zelt_lang'];
const TOURNEY_DEKO = [['herold', 0, -1.7], ['preistisch', -1.3, -1.7], ['aufsteigeblock', -6.9, -1.4], ['aufsteigeblock', 6.9, -1.4],
  ['lanzenstaender', -7.6, -2.5], ['lanzenstaender', 7.6, -2.5], ['schildbaum', -7.6, -3.5], ['schildbaum', 7.6, -3.5],
  ['lanzenbock', -7.5, 2.6], ['lanzenbock', 7.5, 2.6], ['ruestungsstaender', -7.0, 2.1], ['ruestungsstaender', 7.0, 2.1],
  ['faesser', -4.4, -3.7], ['faesser', 4.4, -3.7]];
const REITER_DEKO = [['herold', 1.6, -1.8], ['preistisch', -1.6, -1.8], ['aufsteigeblock', -6.9, -1.4], ['aufsteigeblock', 6.9, -1.4], ['faesser', -4.4, -3.7], ['faesser', 4.4, -3.7]];
// Zielscheibe der Reiterspiele: Pfahl mit runder bemalter Scheibe, darin die Rohre, die heute schon getroffen haben
function drawZielpfahl(c, x, y) {
  drawShadow(c, x, y, 0.5, 0.3, 26, 0.18);
  const [bx, by] = P(x, y, 0), [tx, ty] = P(x, y, 30);
  c.strokeStyle = '#5a3d26'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.stroke();
  c.lineWidth = 1.4; c.beginPath(); c.moveTo(bx - 4, by + 1); c.lineTo(bx, by - 4); c.lineTo(bx + 4, by + 1); c.stroke();
  const [sx, sy] = P(x, y + 0.05, 24);
  for (const [r, col] of [[7.4, '#e8dcc0'], [5.6, '#9a2f2a'], [3.8, '#e8dcc0'], [1.9, '#2b2a2e']]) { c.fillStyle = col; c.beginPath(); c.ellipse(sx, sy, r, r * 1.08, 0, 0, Math.PI * 2); c.fill(); }
  c.strokeStyle = 'rgba(40,28,18,0.7)'; c.lineWidth = 0.9; c.beginPath(); c.ellipse(sx, sy, 7.4, 8, 0, 0, Math.PI * 2); c.stroke();
  const st = rsStecken();
  if (st) for (const r of st) {
    const px = sx + r.dx * 22, py = sy + r.dy * 22, ex = px + Math.cos(r.a) * 13, ey = py - 3 + Math.sin(r.a) * 4;
    c.strokeStyle = '#c2a86e'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(px, py); c.lineTo(ex, ey); c.stroke();
  }
}
function tourneyPartsPainted(L, add, host) {
  if (!thPick('schranke_x') || !thPick('tribuene_x') || !thPick('zelt_rund')) return false;
  const { lx, ly } = L, reiter = L.art === 'reiter';
  // Reiterspiele in al-Andalus (reiterspiele.js): keine Schranke, sondern der Pfahl mit der Zielscheibe; kein Rüstzeug der Ritter
  if (reiter) { const zx = lx + RS_ZIEL.dx, zy = ly + RS_ZIEL.dy; add(zx, zy, (c) => drawZielpfahl(c, zx, zy)); }
  else for (let i = -6; i < 6; i++) { const x = lx + i + 0.5; add(x, ly, (c) => p5(c, thPick('schranke_x') || 'th_schranke_x', x, ly, 1, false, host)); }
  for (const dx of [-1.9, 1.9]) add(lx + dx, ly - 3, (c) => drawTribune(c, lx + dx, ly - 3, host, !L.building));
  for (const side of [-1, 1]) add(lx + side * 6.4, ly - 0.2, (c) => p5(c, thPick('fahne') || 'th_fahne', lx + side * 6.4, ly - 0.2, 0.7, side > 0, host));
  L.knights.forEach((k, i) => { const { x, y } = pavilionSpot(lx, ly, i), n = ZELTE[i % ZELTE.length]; add(x, y, (c) => p5(c, thPick(n) || `th_${n}`, x, y, 0.85, i % 2 === 1, k.col)); });
  for (const [n, dx, dy] of reiter ? REITER_DEKO : TOURNEY_DEKO) add(lx + dx, ly + dy, (c) => p5(c, thPick(n) || `th_${n}`, lx + dx, ly + dy, 1, dx > 0, host));
  return true;
}

function drawTiltPiece(c, x0, x1, y, col, first, last) {
  const a = P(x0, y, 2), b = P(x1, y, 2), a2 = P(x0, y, 7), b2 = P(x1, y, 7);
  poly(c, [a, b, b2, a2], col);
  c.strokeStyle = 'rgba(60,40,20,0.35)'; c.lineWidth = 0.8;
  c.beginPath(); for (const f of [0.33, 0.66]) { const p1 = lerp2(a, b, f), p2 = lerp2(a2, b2, f); c.moveTo(p1[0], p1[1] + 1); c.lineTo(p2[0], p2[1]); } c.stroke();
  c.strokeStyle = '#6b4a2e'; c.lineWidth = 2.2;
  c.beginPath(); c.moveTo(a2[0], a2[1] - 1); c.lineTo(b2[0], b2[1] - 1); c.stroke();
  c.lineWidth = 1.8;
  const p0 = P(x0, y, 0), p1 = P(x0, y, 8);
  c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke();
  if (last) { const q0 = P(x1, y, 0), q1 = P(x1, y, 8); c.beginPath(); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); c.stroke(); }
}

function drawStand(c, x, y, col, crowd) {
  drawShadow(c, x, y, 7.4, 1.6, 30, 0.16);
  const tiers = [[y + 0.45, 6], [y, 12], [y - 0.45, 18]];
  const t = G.tour, cheer = t && t.cheer > 0;
  const cols = ['#9a3b32', '#3d6fa3', '#d6ad4c', '#5b8a3c', '#e8e0cc', '#6f5a8a', '#8a5a4a', '#4a6a5a'];
  for (const [ty, h] of tiers.slice().reverse()) {
    drawBox(c, x, ty, 7.2, 0.5, h, '#8a6440', 0, 'plank');
    if (!crowd) continue;
    for (let k = 0; k < 14; k++) {
      const px = x - 3.3 + k * 0.5 + (ty - y) * 0.3;
      const [sx, sy] = P(px, ty, h);
      const bob = cheer ? Math.abs(Math.sin(G.time * 8 + k * 1.3 + ty * 3)) * 2.5 : 0;
      c.fillStyle = cols[(k * 3 + Math.round(ty * 7)) % cols.length];
      c.fillRect(sx - 2.4, sy - 8 - bob, 4.8, 6);
      c.fillStyle = '#e4ba94'; c.beginPath(); c.arc(sx, sy - 10.5 - bob, 2, 0, Math.PI * 2); c.fill();
      if (cheer && k % 3 === 0) { c.strokeStyle = '#e4ba94'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(sx - 2, sy - 8 - bob); c.lineTo(sx - 4, sy - 14 - bob); c.moveTo(sx + 2, sy - 8 - bob); c.lineTo(sx + 4, sy - 14 - bob); c.stroke(); }
    }
  }
  // Baldachin über der Mitte mit gestreiftem Tuch
  const top = 36;
  c.strokeStyle = '#5a3d26'; c.lineWidth = 1.8;
  for (const [px, py] of [[x - 1.6, y + 0.6], [x + 1.6, y + 0.6], [x + 1.6, y - 0.7]]) { const a = P(px, py, 0), b = P(px, py, top); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
  const r = [P(x - 1.7, y + 0.7, top), P(x + 1.7, y + 0.7, top), P(x + 1.7, y - 0.8, top), P(x - 1.7, y - 0.8, top)];
  const peak = P(x, y, top + 10);
  poly(c, [r[0], r[1], peak], col);
  poly(c, [r[1], r[2], peak], shade(col, 0.8));
  c.strokeStyle = '#e8dcc0'; c.lineWidth = 2;
  c.beginPath(); for (const f of [0.25, 0.5, 0.75]) { const q = lerp2(r[0], r[1], f); c.moveTo(q[0], q[1]); c.lineTo(peak[0], peak[1]); } c.stroke();
  for (let k = 0; k < 6; k++) { const q = lerp2(r[0], r[1], (k + 0.5) / 6); c.fillStyle = k % 2 ? col : '#e8dcc0'; c.beginPath(); c.arc(q[0], q[1], 2.6, 0, Math.PI); c.fill(); }
  banner(c, x, y, top + 10, col);
}

function drawPavilion(c, x, y, col) {
  drawShadow(c, x, y, 1.0, 1.0, 24, 0.16);
  drawBox(c, x, y, 0.9, 0.9, 13, '#ece2c8');
  for (const f of [0.15, 0.5, 0.85]) faceQuad(c, x, y, 0.9, 0.9, 'L', f - 0.08, f + 0.08, 0, 13, col);
  faceQuad(c, x, y, 0.9, 0.9, 'R', 0.3, 0.7, 0, 13, shade(col, 0.85));
  drawPyramid(c, x, y, 1.05, 1.05, 13, 13, col);
  const [px, py] = P(x, y, 26);
  c.strokeStyle = '#4a3322'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 8); c.stroke();
  const w = Math.sin(G.time * 3 + x) * 1.2;
  c.fillStyle = col; c.beginPath(); c.moveTo(px, py - 8); c.lineTo(px + 7, py - 6.5 + w); c.lineTo(px, py - 5); c.fill();
}

// Galgen: Podest mit Stufe, zwei Pfosten, Querbalken, Strick
function drawGallows(c, g, hanged) {
  // Gemalter Galgen: leer oder mit dem Gehenkten, im Schnee mit Winterbild
  if (p5(c, bauId(hanged ? 'galgen_besetzt' : 'galgen'), g.x, g.y)) return;
  const wood = '#6b4a2e';
  drawShadow(c, g.x, g.y, 1.2, 0.9, 34, 0.14);
  drawBox(c, g.x, g.y + 0.1, 1.2, 0.9, 5, '#7a5a3a', 0, 'plank');
  drawBox(c, g.x, g.y + 0.7, 0.5, 0.3, 2.5, '#6b4a2e', 0, 'plank');
  for (const dx of [-0.45, 0.45]) drawBox(c, g.x + dx, g.y, 0.1, 0.1, 29, wood, 5);
  drawBox(c, g.x, g.y, 1.05, 0.11, 3, '#5a3d26', 34);
  const [ax, ay] = P(g.x - 0.45, g.y, 26), [bx, by] = P(g.x - 0.18, g.y, 34);
  c.strokeStyle = wood; c.lineWidth = 1.6; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
  const [rx, ry] = P(g.x + 0.12, g.y, 34);
  c.strokeStyle = '#b8a070'; c.lineWidth = 0.9;
  if (!hanged) {
    c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx, ry + 8); c.stroke();
    c.beginPath(); c.ellipse(rx, ry + 10, 1.6, 2.1, 0, 0, Math.PI * 2); c.stroke();
    return;
  }
  // Eine stille dunkle Gestalt, leicht im Wind
  c.save(); c.translate(rx, ry); c.scale(0.62, 0.62); c.rotate(Math.sin(G.time * 1.1) * 0.05);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 14); c.stroke();
  c.fillStyle = 'rgba(58,52,48,0.92)';
  c.beginPath(); c.arc(0, 17, 3, 0, Math.PI * 2); c.fill();
  c.beginPath(); c.moveTo(-4, 20); c.lineTo(4, 20); c.lineTo(3.4, 32); c.lineTo(-3.4, 32); c.closePath(); c.fill();
  c.fillRect(-2.6, 32, 2, 8); c.fillRect(0.6, 32, 2, 8);
  c.restore();
}

// ---------------------------------------------------------------- Stätten aus dem Blender-Baukasten
// tools/staetten_baukasten.py, gepackt mit tools/staetten_packen.py: Erzgruben, Klausen, heilige Orte, Wahrzeichen.
// Fußpunkt (Mitte der Grundfläche) und Maßstab je Bild, im Schnee das Winterbild. Bis das Bild geladen ist, wird wie
// bisher gezeichnet (onArt baut die Teile dann neu).
const STAETTEN_P5 = {"abtei_brand":[161.33,173.1,0.3333],"abtei_brand_winter":[160.33,173.1,0.3333],"balkenstapel":[31.33,20.33,0.3333],"balkenstapel_winter":[30.67,20.33,0.3333],"belagerungsturm":[66.33,155.47,0.3333],"belagerungsturm_bruecke":[66.0,135.8,0.3333],"belagerungsturm_bruecke_winter":[65.67,135.8,0.3333],"belagerungsturm_winter":[66.33,155.47,0.3333],"bockwindmuehle_f0":[93.33,141.8,0.3333],"bockwindmuehle_f0_winter":[93.33,141.8,0.3333],"bockwindmuehle_f1":[89.33,139.47,0.3333],"bockwindmuehle_f1_winter":[87.67,139.47,0.3333],"bockwindmuehle_f2":[93.0,132.8,0.3333],"bockwindmuehle_f2_winter":[92.33,132.8,0.3333],"bockwindmuehle_f3":[97.67,131.47,0.3333],"bockwindmuehle_f3_winter":[97.67,131.47,0.3333],"bockwindmuehle_f4":[98.67,140.13,0.3333],"bockwindmuehle_f4_winter":[98.67,140.13,0.3333],"bockwindmuehle_f5":[97.0,143.47,0.3333],"bockwindmuehle_f5_winter":[97.0,143.47,0.3333],"brueckturm":[113.67,180.83,0.3333],"brueckturm_winter":[113.67,180.83,0.3333],"cashel":[65.0,186.6,0.3333],"cashel_winter":[63.33,186.6,0.3333],"eibe":[67.33,77.47,0.3333],"eibe_winter":[67.0,77.47,0.3333],"felsenburg":[101.0,148.8,0.3333],"felsenburg_winter":[92.33,148.8,0.3333],"fischerboot_d0":[21.67,14.8,0.3333],"fischerboot_d0_winter":[21.67,14.8,0.3333],"fischerboot_d1":[20.0,16.47,0.3333],"fischerboot_d1_winter":[20.0,16.47,0.3333],"fischerboot_d2":[23.67,15.13,0.3333],"fischerboot_d2_winter":[23.67,15.13,0.3333],"fischerboot_d3":[27.0,14.47,0.3333],"fischerboot_d3_winter":[26.67,14.47,0.3333],"fischerboot_d4":[24.0,13.8,0.3333],"fischerboot_d4_winter":[23.33,13.8,0.3333],"fischerboot_d5":[20.33,16.47,0.3333],"fischerboot_d5_winter":[20.33,16.47,0.3333],"fischerboot_d6":[23.0,14.13,0.3333],"fischerboot_d6_winter":[23.0,14.13,0.3333],"fischerboot_d7":[25.0,14.47,0.3333],"fischerboot_d7_winter":[25.0,14.47,0.3333],"grab":[50.33,27.83,0.3333],"grab_winter":[50.33,27.83,0.3333],"hafenturm":[82.0,189.83,0.3333],"hafenturm_winter":[82.0,189.83,0.3333],"halde":[49.0,29.1,0.3333],"halde_eisen":[49.0,29.1,0.3333],"halde_eisen_winter":[49.33,29.1,0.3333],"halde_salz":[48.67,29.1,0.3333],"halde_salz_winter":[49.33,29.1,0.3333],"halde_winter":[49.33,29.1,0.3333],"hoehle":[64.0,67.17,0.3333],"hoehle_winter":[57.0,67.17,0.3333],"klause":[46.0,44.17,0.3333],"klause_winter":[44.67,44.17,0.3333],"leiter_steil":[16.33,59.27,0.3333],"leiter_steil_winter":[16.33,59.27,0.3333],"leitern":[34.33,24.73,0.3333],"leitern_winter":[34.0,24.73,0.3333],"louvre_bau":[105.67,112.5,0.3333],"louvre_bau_winter":[105.67,112.5,0.3333],"messehalle":[117.0,143.63,0.3333],"messehalle_winter":[117.0,143.63,0.3333],"mineneingang_1":[42.0,33.7,0.3333],"mineneingang_1_winter":[41.0,33.7,0.3333],"mineneingang_2":[42.0,33.7,0.3333],"mineneingang_2_winter":[40.0,33.7,0.3333],"pfaehle_d0":[25.67,23.37,0.3333],"pfaehle_d0_winter":[25.33,23.37,0.3333],"pfaehle_d1":[23.0,18.03,0.3333],"pfaehle_d1_winter":[23.0,18.03,0.3333],"pfaehle_d2":[15.67,23.37,0.3333],"pfaehle_d2_winter":[15.0,23.37,0.3333],"pfaehle_d3":[8.33,30.03,0.3333],"pfaehle_d3_winter":[5.67,30.03,0.3333],"pfaehle_d4":[16.0,33.37,0.3333],"pfaehle_d4_winter":[13.67,33.37,0.3333],"pfaehle_d5":[22.67,33.7,0.3333],"pfaehle_d5_winter":[23.0,33.7,0.3333],"pfaehle_d6":[25.67,33.37,0.3333],"pfaehle_d6_winter":[24.67,33.37,0.3333],"pfaehle_d7":[24.67,30.37,0.3333],"pfaehle_d7_winter":[22.33,30.37,0.3333],"pferchzaun":[58.0,37.4,0.3333],"pferchzaun_winter":[57.67,37.4,0.3333],"quelle":[42.0,26.83,0.3333],"quelle_winter":[42.0,26.83,0.3333],"ramme_d0":[54.0,47.43,0.3333],"ramme_d0_winter":[54.0,47.43,0.3333],"ramme_d1":[41.67,52.77,0.3333],"ramme_d1_winter":[41.33,52.77,0.3333],"ramme_d2":[54.0,47.77,0.3333],"ramme_d2_winter":[54.0,47.77,0.3333],"ramme_d3":[56.33,43.1,0.3333],"ramme_d3_winter":[56.0,43.1,0.3333],"ramme_d4":[54.0,47.43,0.3333],"ramme_d4_winter":[54.0,47.43,0.3333],"ramme_d5":[41.67,52.77,0.3333],"ramme_d5_winter":[41.33,52.77,0.3333],"ramme_d6":[54.0,47.77,0.3333],"ramme_d6_winter":[54.0,47.77,0.3333],"ramme_d7":[60.0,43.1,0.3333],"ramme_d7_winter":[58.67,43.1,0.3333],"reginald":[72.67,180.5,0.3333],"reginald_winter":[72.67,180.5,0.3333],"rundturm_ir":[56.67,170.37,0.3333],"rundturm_ir_winter":[56.67,170.37,0.3333],"schranke":[66.67,18.63,0.3333],"schranke_offen":[55.0,101.97,0.3333],"schranke_offen_winter":[55.0,101.97,0.3333],"schranke_winter":[66.67,18.63,0.3333],"steine":[54.33,44.5,0.3333],"steine_winter":[53.0,44.5,0.3333],"stollen":[69.33,61.57,0.3333],"stollen_eisen":[70.33,61.57,0.3333],"stollen_eisen_winter":[62.33,61.57,0.3333],"stollen_salz":[65.67,61.57,0.3333],"stollen_salz_winter":[62.67,61.57,0.3333],"stollen_winter":[62.67,61.57,0.3333],"stonehenge":[104.33,69.5,0.3333],"stonehenge_winter":[104.33,69.5,0.3333],"tor_huegel":[134.33,136.87,0.3333],"tor_huegel_winter":[133.67,136.87,0.3333],"wassermuehle_f0":[64.67,86.07,0.3333],"wassermuehle_f0_winter":[62.67,86.07,0.3333],"wassermuehle_f1":[65.0,86.07,0.3333],"wassermuehle_f1_winter":[62.67,86.07,0.3333],"wassermuehle_f2":[65.0,86.07,0.3333],"wassermuehle_f2_winter":[62.67,86.07,0.3333],"wassermuehle_f3":[65.0,86.07,0.3333],"wassermuehle_f3_winter":[62.67,86.07,0.3333],"wassermuehle_sued_f0":[69.0,69.4,0.3333],"wassermuehle_sued_f0_winter":[64.33,69.4,0.3333],"wassermuehle_sued_f1":[69.0,69.4,0.3333],"wassermuehle_sued_f1_winter":[64.33,69.4,0.3333],"wassermuehle_sued_f2":[69.0,69.4,0.3333],"wassermuehle_sued_f2_winter":[64.33,69.4,0.3333],"wassermuehle_sued_f3":[69.0,69.4,0.3333],"wassermuehle_sued_f3_winter":[64.33,69.4,0.3333],"white_tower":[93.0,185.47,0.3333],"white_tower_winter":[93.67,185.47,0.3333],"zollhaus":[47.0,43.23,0.3333],"zollhaus_winter":[47.0,43.23,0.3333]};
function staettePick(n) {
  const w = `${n}_winter`, nm = objSeason() === 3 && STAETTEN_P5[w] ? w : n, id = `staette_${nm}`;
  if (!STAETTEN_P5[nm]) return null;
  if (!P5[id]) P5[id] = STAETTEN_P5[nm];
  return wantArt(id) ? id : null;
}
function drawStaette(c, n, x, y, sc = 1, flip = false) { const id = staettePick(n); return !!id && p5(c, id, x, y, sc, flip); }
const erzArt = (ore) => (ore === 'eisen' ? '_eisen' : ore === 'salz' ? '_salz' : '');

// ---------------------------------------------------------------- Erzgrube
// Stollen: Felsrippe im Hang mit hölzernem Mundloch, Schienen aus Bohlen
function drawStollen(c, b) {
  if (drawStaette(c, 'stollen' + erzArt(b.ore), b.x, b.y)) { if (darkness() > 0.2) addLight(b.x - 0.1, b.y + b.wy / 2, 6, 20, 0.6); return; }
  const rock = '#857b6c';
  drawShadow(c, b.x, b.y, b.wx, b.wy, 30, 0.18);
  drawBox(c, b.x, b.y, b.wx, b.wy, 20, rock, 0, 'stone');
  drawBox(c, b.x + 0.3, b.y - 0.25, b.wx * 0.6, b.wy * 0.55, 10, '#918779', 20, 'stone');
  if (objSeason() !== 3) { const [gx, gy] = P(b.x, b.y, 30); c.fillStyle = 'rgba(95,140,60,0.75)'; c.beginPath(); c.ellipse(gx + 4, gy + 2, 16, 5, 0, 0, Math.PI * 2); c.fill(); }
  // Mundloch an der Vorderseite
  const L = (u, z) => facePoint(b.x, b.y, b.wx, b.wy, 'L', u, z);
  const q = [L(0.32, 0), L(0.62, 0), L(0.62, 13), L(0.32, 13)];
  poly(c, q, '#1a1512');
  c.strokeStyle = '#6b4a2e'; c.lineWidth = 2.2;
  c.beginPath(); c.moveTo(q[0][0], q[0][1]); c.lineTo(q[3][0], q[3][1] - 1); c.moveTo(q[1][0], q[1][1]); c.lineTo(q[2][0], q[2][1] - 1);
  const l0 = L(0.28, 14), l1 = L(0.66, 14); c.moveTo(l0[0], l0[1]); c.lineTo(l1[0], l1[1]); c.stroke();
  // Bohlenweg hinaus
  const a0 = P(b.x - 0.1, b.y + b.wy / 2, 0), a1 = P(b.x - 0.25, b.y + b.wy / 2 + 1.2, 0);
  c.strokeStyle = '#7a5636'; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(a0[0] - 3, a0[1]); c.lineTo(a1[0] - 3, a1[1]); c.moveTo(a0[0] + 3, a0[1]); c.lineTo(a1[0] + 3, a1[1]); c.stroke();
  if (darkness() > 0.2) addLight(b.x - 0.1, b.y + b.wy / 2, 6, 20, 0.6);
}

// Abraumhalde aus Gestein und Schlacke
function drawHalde(c, b) {
  if (drawStaette(c, 'halde' + erzArt(b.ore), b.x, b.y)) return;
  const [x, y] = P(b.x, b.y, 0);
  const base = b.ore === 'eisen' ? '#6e5a4c' : '#787470';
  c.fillStyle = 'rgba(25,35,15,0.22)'; c.beginPath(); c.ellipse(x + 4, y + 2, 34, 15, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = shade(base, 0.8); c.beginPath(); c.ellipse(x, y, 32, 14, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = base; c.beginPath(); c.ellipse(x - 2, y - 6, 24, 11, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = shade(base, 1.15); c.beginPath(); c.ellipse(x - 5, y - 11, 13, 6, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = shade(base, 0.6);
  for (let k = 0; k < 18; k++) { const ox = ((k * 29) % 44) - 22, oy = ((k * 17) % 16) - 9; c.fillRect(x + ox, y + oy - 2, 2.2, 1.6); }
  if (objSeason() === 3) { c.fillStyle = 'rgba(240,244,244,0.85)'; c.beginPath(); c.ellipse(x - 5, y - 13, 11, 4.5, 0, 0, Math.PI * 2); c.fill(); }
}

// ---------------------------------------------------------------- Einsiedelei
// Klause: runde Steinhütte mit Strohkegel
function drawKlause(c, b) {
  if (drawStaette(c, 'klause', b.x, b.y)) {
    const top = P(b.x, b.y, 44);
    if (Math.random() < 0.05) smokeEmit(top[0], top[1] - 2, 0.4);
    if (darkness() > 0.2) addLight(b.x, b.y + b.wy / 2, 8, 26, 0.8);
    return;
  }
  const stone = '#9a9384';
  drawShadow(c, b.x, b.y, b.wx, b.wy, b.h + 18, 0.18);
  drawBox(c, b.x, b.y, b.wx, b.wy, b.h, stone, 0, 'stone');
  faceQuad(c, b.x, b.y, b.wx, b.wy, 'L', 0.38, 0.62, 0, Math.min(14, b.h * 0.8), '#3a2a1c');
  windowOn(c, b, 'R', 0.42, 0.58, b.h * 0.5, b.h * 0.72, true);
  drawPyramid(c, b.x, b.y, b.wx + 0.15, b.wy + 0.15, b.h, 16, winterize(ROOFS.thatch));
  const top = P(b.x, b.y, b.h + 16);
  if (Math.random() < 0.05) smokeEmit(top[0], top[1] - 2, 0.4);
  if (darkness() > 0.2) addLight(b.x, b.y + b.wy / 2, 8, 26, 0.8);
}

// Der heilige Ort: Quelle, Steinkreis, Hügelgrab, Höhle oder alte Eibe
function drawMystic(c, b) {
  const f = b.feature, t = G.time, r = mulberry32((b.idx || 7) + 99);
  if (drawStaette(c, f, b.x, b.y)) return;
  if (f === 'quelle') {
    const [x, y] = P(b.x, b.y, 0);
    c.fillStyle = '#8f897c'; c.beginPath(); c.ellipse(x, y, 20, 10, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6f695e'; c.beginPath(); c.ellipse(x, y - 1, 15, 7.5, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4f86a8'; c.beginPath(); c.ellipse(x, y - 1, 12.5, 6, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(220,240,250,0.7)'; c.lineWidth = 0.8;
    const k = (t * 0.6) % 1; c.beginPath(); c.ellipse(x, y - 1, 4 + k * 8, 2 + k * 4, 0, 0, Math.PI * 2); c.stroke();
    // kleines Holzkreuz
    c.strokeStyle = '#5a3d26'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(x + 16, y - 2); c.lineTo(x + 16, y - 20); c.moveTo(x + 11, y - 15); c.lineTo(x + 21, y - 15); c.stroke();
  } else if (f === 'steine') {
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2, sx = b.x + Math.cos(a) * 1.15, sy = b.y + Math.sin(a) * 0.95;
      const h = 13 + r() * 9;
      drawBox(c, sx, sy, 0.22, 0.16, h, k % 2 ? '#8e8a80' : '#9c978b', 0, 'stone');
      if (objSeason() !== 3) { const [mx, my] = P(sx, sy, h * 0.4); c.fillStyle = 'rgba(100,130,70,0.6)'; c.fillRect(mx - 3, my, 3, 3); }
    }
    drawBox(c, b.x, b.y, 0.5, 0.3, 4, '#8a857a', 0, 'stone');
  } else if (f === 'grab') {
    // Langes Hügelgrab mit Steinportal
    const [x, y] = P(b.x, b.y, 0);
    const g = objSeason() === 3 ? '#e3e9e9' : '#5f8a3a';
    c.fillStyle = shade(g, 0.8); c.beginPath(); c.ellipse(x - 4, y - 2, 34, 13, -0.46, 0, Math.PI * 2); c.fill();
    c.fillStyle = g; c.beginPath(); c.ellipse(x - 6, y - 6, 28, 10, -0.46, 0, Math.PI * 2); c.fill();
    for (const [dx, dy, h] of [[0.7, 0.75, 16], [1.05, 0.45, 18], [0.35, 1.0, 14]]) drawBox(c, b.x + dx, b.y + dy, 0.24, 0.2, h, '#9a958a', 0, 'stone');
    drawBox(c, b.x + 0.8, b.y + 0.65, 0.7, 0.35, 3, '#8a857a', 15, 'stone');
    const [dx, dy] = P(b.x + 0.75, b.y + 0.62, 0); c.fillStyle = '#1e1a16'; c.fillRect(dx - 3, dy - 11, 5, 10);
  } else if (f === 'hoehle') {
    // Felswand mit Höhle und eingehauenem Kreuz
    drawBox(c, b.x + 0.2, b.y - 0.3, 1.8, 1.2, 26, '#8a7f70', 0, 'stone');
    drawBox(c, b.x - 0.3, b.y - 0.1, 1.0, 0.9, 16, '#968b7b', 0, 'stone');
    const q = [0.25, 0.55].map((u) => facePoint(b.x + 0.2, b.y - 0.3, 1.8, 1.2, 'L', u, 0));
    const tq = [0.3, 0.5].map((u) => facePoint(b.x + 0.2, b.y - 0.3, 1.8, 1.2, 'L', u, 14));
    poly(c, [q[0], q[1], tq[1], tq[0]], '#16120f');
    const cr = facePoint(b.x + 0.2, b.y - 0.3, 1.8, 1.2, 'L', 0.78, 18);
    c.strokeStyle = '#5a5248'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(cr[0], cr[1] - 6); c.lineTo(cr[0], cr[1] + 4); c.moveTo(cr[0] - 3, cr[1] - 2); c.lineTo(cr[0] + 3, cr[1] - 2); c.stroke();
    if (darkness() > 0.2) addLight(b.x, b.y + 0.4, 6, 24, 0.7);
  } else {
    // Alte Eibe mit bunten Bändern und kleinem Schrein
    const [x, y] = P(b.x, b.y, 0);
    c.fillStyle = '#4a3428'; c.fillRect(x - 5, y - 28, 10, 28);
    c.fillStyle = '#1f3a24'; c.beginPath(); c.ellipse(x, y - 42, 30, 22, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2a4a2e'; c.beginPath(); c.ellipse(x - 6, y - 48, 20, 14, 0, 0, Math.PI * 2); c.fill();
    const cols = ['#c9302a', '#e8e0cc', '#3d6fa3', '#d6ad4c'];
    for (let k = 0; k < 6; k++) { const bx = x - 18 + k * 7, by = y - 26 - (k % 2) * 6, sw = Math.sin(t * 2 + k) * 2; c.strokeStyle = cols[k % 4]; c.lineWidth = 1.4; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + sw, by + 9); c.stroke(); }
    drawBox(c, b.x + 0.7, b.y + 0.5, 0.3, 0.3, 9, '#8a857a', 0, 'stone');
  }
}

// Glühwürmchen und Nebel an mystischen Orten in der Dämmerung, ein Funkeln am Tag
function drawMysticGlow(c, s) {
  const dk = darkness(), t = G.time;
  const n = dk > 0.15 ? 12 : 3;
  for (let k = 0; k < n; k++) {
    const a = t * (0.3 + (k % 3) * 0.12) + k * 2.1;
    const x = s.x + 1.3 + Math.cos(a) * (1.2 + (k % 4) * 0.35), y = s.y + 0.3 + Math.sin(a * 1.3) * (0.9 + (k % 3) * 0.3);
    const [px, py] = P(x, y, 8 + Math.sin(a * 2.2) * 6 + (k % 5) * 3);
    const al = dk > 0.15 ? 0.55 + 0.45 * Math.sin(t * 4 + k) : 0.4 * Math.max(0, Math.sin(t * 2 + k * 1.7));
    c.fillStyle = dk > 0.15 ? `rgba(220,255,150,${al})` : `rgba(255,250,220,${al})`;
    c.beginPath(); c.arc(px, py, dk > 0.15 ? 1.6 : 1.1, 0, Math.PI * 2); c.fill();
  }
  if (dk > 0.15) {
    const [mx, my] = P(s.x + 1, s.y + 0.5, 2);
    const g = c.createRadialGradient(mx, my, 4, mx, my, 70);
    g.addColorStop(0, `rgba(210,230,235,${0.16 * dk})`); g.addColorStop(1, 'rgba(210,230,235,0)');
    c.fillStyle = g; c.fillRect(mx - 70, my - 70, 140, 140);
    addLight(s.x + 1.3, s.y + 0.3, 10, 34, 0.5);
  }
}

function drawLooseHorse(c, f) {
  const x = f.x + f.vx * f.t, y = f.y + f.vy * f.t;
  const [px, py] = P(x, y, 0);
  const fc = (f.vx - f.vy) >= 0 ? 1 : -1;
  const kind = f.look ? 'ross' : 'pferd';
  c.save(); c.translate(px, py); c.globalAlpha = Math.min(1, (f.dur - f.t) * 2);
  if (horseReady(kind)) {
    // Ohne Reiter davongaloppierend
    c.scale(1.14 * FIG, 1.14 * FIG);
    drawHorseSprite(c, kind, 'galopp', dirIndex(f.vx, f.vy), f.t * 1.7, f.look ? f.look.tunic : f.col);
  } else { c.scale(fc * 1.14 * FIG, 1.14 * FIG); drawHorse(c, f.col, G.time, true, f.look); }
  c.restore();
}

// Treffer (units.js, spawnHitFx): Funken als kurze helle Striche, Späne als kleine drehende Keile, Blut als dunkle Tropfen,
// die zu Boden fallen und dort kurz liegen bleiben; Staub als flache Wolke am Boden. Weit herausgezoomt nicht mehr.
function drawHitFx(c, f) {
  if (screenScale(c) < 0.28) return;
  const k = f.t, fade = Math.max(0, 1 - k / f.dur), art = f.art;
  if (art === 'staub') {
    c.fillStyle = `rgba(138,122,96,${0.32 * fade})`;
    for (const p of f.parts) { const [px, py] = P(f.x + p.vx * k, f.y + p.vy * k, 1 + p.vz * k); c.beginPath(); c.ellipse(px, py, 2.5 + 6 * k * p.s, 1.2 + 2.5 * k * p.s, 0, 0, Math.PI * 2); c.fill(); }
    return;
  }
  const g = art === 'funken' ? 170 : 130;
  if (art === 'funken') {
    c.globalCompositeOperation = 'lighter'; c.lineWidth = 1.1; c.lineCap = 'round';
    for (const p of f.parts) {
      const k0 = Math.max(0, k - 0.035), z1 = f.z + p.vz * k - g * k * k, z0 = f.z + p.vz * k0 - g * k0 * k0;
      if (z1 < 0) continue;
      const [x1, y1] = P(f.x + p.vx * k, f.y + p.vy * k, z1), [x0, y0] = P(f.x + p.vx * k0, f.y + p.vy * k0, z0);
      c.strokeStyle = `rgba(255,${(200 + 50 * fade) | 0},${(110 + 120 * fade) | 0},${fade})`;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
    }
    // kurzes Aufblitzen am Treffpunkt
    if (k < 0.08) { const [px, py] = P(f.x, f.y, f.z); c.fillStyle = `rgba(255,240,190,${0.8 * (1 - k / 0.08)})`; c.beginPath(); c.arc(px, py, 2.2, 0, Math.PI * 2); c.fill(); }
    c.globalCompositeOperation = 'source-over'; c.lineCap = 'butt';
    return;
  }
  for (const p of f.parts) {
    // Flug bis zum Boden, dann liegen (Blut als flacher Fleck, Späne bleiben)
    const tl = (p.vz + Math.sqrt(p.vz * p.vz + 4 * g * f.z)) / (2 * g), kk = Math.min(k, tl), z = Math.max(0, f.z + p.vz * kk - g * kk * kk);
    const [px, py] = P(f.x + p.vx * kk, f.y + p.vy * kk, z);
    if (art === 'blut') {
      c.fillStyle = `rgba(${k < tl ? 140 : 96},${k < tl ? 14 : 10},${k < tl ? 10 : 8},${0.9 * fade})`;
      c.beginPath();
      if (k < tl) c.arc(px, py, 0.95 * p.s, 0, Math.PI * 2); else c.ellipse(px, py, 1.5 * p.s, 0.7 * p.s, 0, 0, Math.PI * 2);
      c.fill();
    } else {
      const a = p.r + kk * 14, l = 1.4 * p.s, cs = Math.cos(a) * l, sn = Math.sin(a) * l;
      c.fillStyle = `rgba(196,168,120,${fade})`;
      c.beginPath(); c.moveTo(px - cs, py - sn); c.lineTo(px + cs - sn * 0.3, py + sn + cs * 0.3); c.lineTo(px + cs + sn * 0.3, py + sn - cs * 0.3); c.closePath(); c.fill();
    }
  }
}

function drawSplinter(c, f) {
  const k = f.t;
  // Flugbahn: hoch, dann in den Sand; am Boden bleibt es liegen
  const tl = f.land || 0.8, kk = Math.min(k, tl), z = Math.max(0, f.z0 + (f.vz ?? 30) * kk - 50 * kk * kk);
  const [px, py] = P(f.x + f.vx * kk, f.y + f.vy * kk, z);
  c.globalAlpha = Math.max(0, Math.min(1, (f.dur - k) / 0.8));
  if (f.stueck) {
    // Vorderteil der Turnierlanze (dasselbe Bild wie in der Hand, ab der Bruchstelle), dreht sich im Flug
    const g = GEG3[f.stueck], spr = g && ART[`g3_${f.stueck}`] && figSprite(`g3_${f.stueck}`, '#808080');
    if (spr) {
      const s = UPM / g[3] * FIG * 1.14, tip = (spr.w - g[0]) * s, bx = tip * LANCE_BRUCH, mid = (bx + tip) / 2;
      const ang = f.rot + (k < tl ? f.spin * k : f.spin * tl);
      c.save(); c.translate(px, py); c.rotate(ang); c.scale(1, k < tl ? 1 : 0.8);
      c.beginPath(); c.rect(bx - mid, -g[1] * s - 2, tip - bx + 2, spr.h * s + 4); c.clip();
      c.drawImage(lodOf(spr.mips[0], c, s), -g[0] * s - mid, -g[1] * s, spr.w * s, spr.h * s);
      c.restore();
      if (k >= tl && k < tl + 0.5) { c.fillStyle = `rgba(200,180,140,${0.4 * (1 - (k - tl) / 0.5)})`; c.beginPath(); c.ellipse(px, py, 10 + 14 * (k - tl), 3 + 4 * (k - tl), 0, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
      return;
    }
  }
  // Holzspan: ein schmaler Keil, der sich dreht
  const a = f.rot + f.spin * kk, l = f.len || 3, cs = Math.cos(a) * l, sn = Math.sin(a) * l;
  c.fillStyle = f.col || '#d8c8a0';
  c.beginPath(); c.moveTo(px - cs, py - sn); c.lineTo(px + cs - sn * 0.25, py + sn + cs * 0.25); c.lineTo(px + cs + sn * 0.25, py + sn - cs * 0.25); c.closePath(); c.fill();
  c.globalAlpha = 1;
}

// Zielleiste beim Tjost (Bildschirmkoordinaten)
function drawAimBar(c, w, h, aim) {
  const bw = Math.min(440, w - 60), bx = (w - bw) / 2, by = h - (w < 720 ? 190 : 150);
  c.fillStyle = 'rgba(28,20,14,0.86)'; c.fillRect(bx - 16, by - 34, bw + 32, 62);
  c.strokeStyle = '#d6ad4c'; c.lineWidth = 1.2; c.strokeRect(bx - 16, by - 34, bw + 32, 62);
  c.font = '600 14px "Alegreya Sans", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#f3ead2';
  c.fillText(aim.pressed === null ? (w < 720 ? 'Tippen, wenn die Marke im Gold ist!' : aim.label || 'Lanze senken: Leertaste oder Klick im goldenen Feld') : aim.nach || 'Die Lanze ist gesenkt …', w / 2, by - 14);
  c.fillStyle = '#4a3a2a'; c.fillRect(bx, by, bw, 12);
  const z0 = bx + (aim.c - aim.w / 2) * bw, zw = aim.w * bw;
  const g = c.createLinearGradient(z0, 0, z0 + zw, 0);
  g.addColorStop(0, 'rgba(214,173,76,0.35)'); g.addColorStop(0.5, 'rgba(255,224,120,1)'); g.addColorStop(1, 'rgba(214,173,76,0.35)');
  c.fillStyle = g; c.fillRect(z0, by, zw, 12);
  const mk = (v, col) => { const x = bx + v * bw; c.fillStyle = col; c.beginPath(); c.moveTo(x, by - 3); c.lineTo(x - 5, by - 10); c.lineTo(x + 5, by - 10); c.closePath(); c.fill(); c.fillRect(x - 1, by - 3, 2, 18); };
  mk(aim.m, '#ffffff');
  if (aim.pressed !== null) mk(aim.pressed, '#ff7a5a');
}

// Brand- und Belagerungsschäden: Ruß, Löcher im Dach, eingestürzte Sparren, danach ein Gerüst
// part: 'ruhe' nur Ruß, Löcher und Gerüst; 'feuer' nur die Flammen; sonst beides
function drawDamage(c, b, part) {
  const d = b.dmg || 0, burning = b.fire > G.time;
  const x0 = b.x - b.wx / 2, x1 = b.x + b.wx / 2, y0 = b.y - b.wy / 2, y1 = b.y + b.wy / 2;
  if (part === 'feuer') { if (burning) drawHouseFlames(c, b); return; }
  c.save();
  c.globalAlpha = Math.min(0.8, 0.25 + d * 0.6);
  poly(c, [P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, b.h * (0.4 + d * 0.5)), P(x0, y1, b.h * 0.3)], '#2a2220');
  poly(c, [P(x1, y1, 0), P(x1, y0, 0), P(x1, y0, b.h * 0.3), P(x1, y1, b.h * (0.3 + d * 0.5))], '#1f1a18');
  c.restore();
  if (d >= 0.35) {
    // Löcher im Dach mit verkohlten Sparren
    const r = mulberry32(b.idx || 1);
    for (let k = 0; k < (d >= 0.7 ? 4 : 2); k++) {
      const u = 0.2 + r() * 0.6, v = 0.2 + r() * 0.6;
      const p = P(x0 + u * b.wx, y0 + v * b.wy, b.h + b.rh * 0.5);
      c.fillStyle = '#1e1816'; c.beginPath(); c.ellipse(p[0], p[1], 6 + d * 6, 3 + d * 3, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#3a2a20'; c.lineWidth = 1.4;
      for (let j = -1; j <= 1; j++) { c.beginPath(); c.moveTo(p[0] + j * 4 - 3, p[1] - 4); c.lineTo(p[0] + j * 4 + 3, p[1] + 4); c.stroke(); }
    }
  }
  if (!burning) { if (belagertBau(b)) brandStelle(c, b, d); else drawScaffold(c, b.x, b.y, b.wx + 0.25, b.wy + 0.25, b.h + 6); }
  else if (part !== 'ruhe') drawHouseFlames(c, b);
}
// F8: Häuser eines belagerten Orts (auch der eigenen Burgsiedlung) bekommen kein Gerüst: Ausgebessert wird erst nach der Belagerung
function belagertBau(b) {
  if (!G.siege && !G.cmdBelagert) return false;
  const id = b.site != null ? b.site : typeof b.idx === 'string' && G.siege && G.siege.site && G.siege.site.type === 'spieler' ? G.siege.site.id : null;
  return id != null && ortBelagert(id);
}
// Kalte Brandstelle: verkohlte Balken quer vor dem Haus, Schutt, dünner Rauch
function brandStelle(c, b, d) {
  const r = mulberry32((typeof b.idx === 'number' ? b.idx : 7) * 13 + 5);
  const x0 = b.x - b.wx / 2, y1 = b.y + b.wy / 2;
  c.strokeStyle = '#231a15'; c.lineWidth = 2.6; c.lineCap = 'round';
  for (let k = 0; k < 2 + Math.round(d * 3); k++) {
    const u = 0.1 + r() * 0.8, a = P(x0 + u * b.wx, y1 + 0.25 + r() * 0.3, 0), e = P(x0 + u * b.wx + (r() - 0.5) * 0.8, y1 - 0.1, b.h * (0.25 + r() * 0.5));
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(e[0], e[1]); c.stroke();
  }
  c.lineCap = 'butt';
  drawStones(c, b.x + b.wx / 2 + 0.15, y1 + 0.05, 3 + Math.round(d * 3));
  if (Math.random() < 0.03) { const g = P(b.x, b.y, b.h * 0.8); smokeEmit(g[0], g[1], 0.35); }
}
function drawHouseFlames(c, b) {
  const top = P(b.x, b.y, b.h + b.rh * 0.6), d = Math.min(1, b.dmg || 0), herde = [];
  for (let k = 0; k < 5; k++) herde.push([top[0] + (k - 2) * 6, top[1] + 2]);
  feuerMalen(c, b, herde, d, 8 * (0.85 + d * 0.5), 110);
  loeschWasser(c, b, top[0], top[1] + b.h * 0.4, 30);
  addLight(b.x, b.y, b.h + 10, 50, 1.2);
}

// Friedhof: hintere Hälfte mit Gräbern, vordere Zaunhälfte getrennt
// Gemalter Friedhof (tools/friedhof.py): Gräber, Friedhofskreuz, Zaunstücke und Tor, je mit Winterbild; dazu die Gefallenen.
// Fußpunkte in Weltpixeln (Gefallene in Figureneinheiten), Maßstab 1/3.
const fhId = (name) => { const w = `fh_${name}_winter`; return objSeason() === 3 && ART[w] ? w : `fh_${name}`; };
const ZAUN_LEN = 0.51, TOR_LEN = 0.58;
// Zaun von (ax, ay) nach (bx, by), längs x oder y: Stücke gleicher Länge, von hinten nach vorn gezeichnet.
// Das Bild läuft vom linken Pfosten nach rechts oben (längs −y); gespiegelt läuft es nach links oben (längs −x).
function paintFence(c, ax, ay, bx, by) {
  const alongY = Math.abs(bx - ax) < 1e-6, len = Math.hypot(bx - ax, by - ay);
  if (len < 0.05) return true;
  const n = Math.max(1, Math.round(len / ZAUN_LEN)), seg = len / n, sc = seg / ZAUN_LEN;
  // Ausgangspunkt jedes Stücks ist das vordere Ende (größeres y bzw. größeres x)
  for (let i = n - 1; i >= 0; i--) {
    const px = alongY ? ax : Math.max(ax, bx) - i * seg, py = alongY ? Math.max(ay, by) - i * seg : ay;
    if (!p5(c, fhId('friedhof_zaun'), px, py, sc, !alongY)) return false;
  }
  return true;
}
function drawCemeteryArt(c, s, front) {
  const cm = s.cemetery;
  if (!ART.fh_friedhof_zaun) return false;
  const x0 = cm.x - cm.wx / 2, x1 = cm.x + cm.wx / 2, y0 = cm.y - cm.wy / 2, y1 = cm.y + cm.wy / 2;
  if (front) {
    // vorne: rechte Seite (längs y) und die Vorderseite mit dem Tor in der Mitte
    paintFence(c, x1, y0, x1, y1);
    const xm = cm.x;
    paintFence(c, x0, y1, xm - TOR_LEN / 2, y1);
    p5(c, fhId('friedhof_tor'), xm, y1);
    paintFence(c, xm + TOR_LEN / 2, y1, x1, y1);
    return true;
  }
  paintFence(c, x0, y0, x1, y0);
  paintFence(c, x0, y0, x0, y1);
  // Gräber: frische mit Holzkreuz, alte verwittert, mit Steinkreuz oder (selten) als Steingrab
  const n = graveCount(s), slots = [];
  for (let k = 0; k < Math.min(n, 15); k++) slots.push({ ...graveSlot(s, k), fresh: k >= cm.old, k });
  slots.sort((a, b) => a.x + a.y - (b.x + b.y));
  const rich = s.type === 'stadt' || s.type === 'burg' || s.type === 'abtei';
  for (const g of slots) {
    const h = hash2(Math.round(g.x * 7), Math.round(g.y * 7), 61);
    const name = g.fresh ? 'grab_frisch' : h < (rich ? 0.14 : 0.05) ? 'grab_stein' : h < (rich ? 0.6 : 0.35) ? 'grab_steinkreuz' : 'grab_alt';
    p5(c, fhId(name), g.x, g.y, 0.95);
  }
  // Hohes Friedhofskreuz in der vorderen linken Ecke
  p5(c, fhId('friedhofskreuz'), x0 + 0.3, y1 - 0.3, 1.1);
  return true;
}

function drawCemetery(c, s, front) {
  if (drawCemeteryArt(c, s, front)) return;
  const cm = s.cemetery;
  if (front) { drawFenceHalf(c, cm.x, cm.y, cm.wx, cm.wy, true); return; }
  drawFenceHalf(c, cm.x, cm.y, cm.wx, cm.wy, false);
  const n = graveCount(s);
  const slots = [];
  for (let k = 0; k < Math.min(n, 15); k++) slots.push({ ...graveSlot(s, k), fresh: k >= cm.old, k });
  slots.sort((a, b) => a.x + a.y - (b.x + b.y));
  for (const g of slots) {
    const [px, py] = P(g.x, g.y);
    if (g.fresh) {
      c.fillStyle = '#6b4a2e'; c.beginPath(); c.ellipse(px + 4, py + 2, 7, 3, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#5a4030'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(px, py + 1); c.lineTo(px, py - 10); c.moveTo(px - 3, py - 7); c.lineTo(px + 3, py - 7); c.stroke();
    } else {
      c.fillStyle = '#8f897c'; c.fillRect(px - 1.2, py - 9, 2.4, 9); c.fillRect(px - 3.5, py - 7, 7, 1.8);
    }
  }
  // Großes Steinkreuz
  const cx = cm.x - cm.wx / 2 + 0.3, cy = cm.y + cm.wy / 2 - 0.3;
  drawBox(c, cx, cy, 0.3, 0.3, 4, '#9a958a', 0, 'stone');
  const [qx, qy] = P(cx, cy, 4);
  c.fillStyle = '#a8a296'; c.fillRect(qx - 1.5, qy - 18, 3, 18); c.fillRect(qx - 5, qy - 14, 10, 3);
}

// Werkzeuge im Bild melden ihren Takt; das Tonmodul spielt jeden Schlag im Moment des Treffers
let workSounds = [];
export function workEmitters() { return workSounds; }
function emitWork(x, y, kind, speed, phase) { if (workSounds.length < 40) workSounds.push({ x, y, kind, speed, phase }); }
// Welches Geräusch ein Werkzeug macht: am Amboss klingt der Hammer hell, im Steinbruch und im Stollen schlägt die
// Hacke auf Fels, die Säge zieht durchs Holz
function workKind(u, tool) {
  if (u.workSound) return u.workSound;
  if (tool === 'hammer' && u.task && u.task.anvil) return 'amboss';
  if (tool === 'hacke' && u.home && (u.home.type === 'mine' || u.home.camp === 'steinbruch')) return 'stein';
  return tool;
}
const WORK_SOUND = { hammer: 1, axt: 1, hacke: 1, saege: 1 };
// Abschrecken beim Schmied: einmal je Arbeitsgang zischt es, solange steigt Dampf auf
const quenched = new Map();
function smithQuench(key, x, y, seed) {
  const cyc = smithCycle(seed);
  if (quenched.get(key) !== cyc) { quenched.set(key, cyc); if (workSounds.length < 40) workSounds.push({ x, y, kind: 'zischen', once: true, vol: 0.85 }); if (quenched.size > 200) quenched.delete(quenched.keys().next().value); }
  const sp = P(x, y, 5); smokeEmit(sp[0], sp[1], 0.45);
}

// Trebuchet der Belagerer: Gestell, Schwenkarm, Gegengewicht. Gemalt (Meshy-Modell, tools/wagen.py) zielt sie auf den
// Ort: Bild 0 gespannt, 1–4 Wurf (eine halbe Sekunde), 5–11 Ausschwingen und Zurückwinden
function drawTrebuchet(c, tr, site) {
  if (WAGEN_SP.blide) {
    const since = G.time - tr.fired, n = WAGEN_SP.blide.bilder;
    const f = since < 0 || since >= 3 ? 0 : since < 0.5 ? 1 + Math.min(3, Math.floor((since / 0.5) * 4)) : Math.min(n - 1, 5 + Math.floor(((since - 0.5) / 2.5) * (n - 5)));
    const dir = site ? dirIndex(site.x - tr.x, site.y - tr.y) : 0;
    if (drawWagenSprite(c, 'blide', dir, f, tr.x, tr.y, zAt(tr.x, tr.y))) return;
  }
  const [bx, by] = P(tr.x, tr.y);
  c.strokeStyle = '#5a3e26'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(bx - 14, by); c.lineTo(bx - 2, by - 36); c.lineTo(bx + 10, by); c.moveTo(bx - 6, by + 4); c.lineTo(bx - 2, by - 36); c.lineTo(bx + 4, by + 4); c.stroke();
  c.lineWidth = 2.5; c.beginPath(); c.moveTo(bx - 18, by + 2); c.lineTo(bx + 16, by - 2); c.stroke();
  const since = G.time - tr.fired;
  const ang = since < 0.5 ? -0.9 + (since / 0.5) * 2.6 : since < 3 ? 1.7 - ((since - 0.5) / 2.5) * 2.6 : -0.9;
  const pv = [bx - 2, by - 36];
  const L1 = 30, L2 = 10;
  const tip = [pv[0] + Math.cos(-Math.PI / 2 + ang) * L1, pv[1] + Math.sin(-Math.PI / 2 + ang) * L1];
  const cw = [pv[0] - Math.cos(-Math.PI / 2 + ang) * L2, pv[1] - Math.sin(-Math.PI / 2 + ang) * L2];
  c.strokeStyle = '#6b4a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(cw[0], cw[1]); c.lineTo(tip[0], tip[1]); c.stroke();
  c.fillStyle = '#4a3a2a'; c.fillRect(cw[0] - 5, cw[1], 10, 9);
  c.strokeStyle = '#c9b48a'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(tip[0], tip[1]); c.lineTo(tip[0] + 3, tip[1] + 8); c.stroke();
}

// ---------------------------------------------------------------- Zollstellen (wirtschaft.js)
// Ein Zollhäuschen neben der Straße, eine rot-weiße Schranke und zwei Wachen mit Spießen in den Farben der Herren
function tollParts(t) {
  const out = [], hx = t.x + 1.1, hy = t.y - 0.9, s = G.world.sites.find((x) => x.id === t.site);
  const col = s ? siteColor(s) : '#8a2a24';
  const z = (x, y) => zAt(x, y);
  out.push({ x: hx, y: hy, d: hx + hy, z: z(hx, hy), f: (c) => { if (drawStaette(c, 'zollhaus', hx, hy)) return; drawShadow(c, hx, hy, 1, 1, 22, 0.2); drawBox(c, hx, hy, 0.9, 0.9, 16, '#8a6a46', 0, 'plank'); const [a, b] = P(hx - 0.5, hy + 0.5, 16), [d, e] = P(hx + 0.5, hy + 0.5, 16), [f, g] = P(hx + 0.5, hy - 0.5, 16), [m, n] = P(hx, hy, 28); c.fillStyle = '#6e4e30'; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.lineTo(m, n); c.closePath(); c.fill(); c.fillStyle = '#5a3e26'; c.beginPath(); c.moveTo(d, e); c.lineTo(f, g); c.lineTo(m, n); c.closePath(); c.fill(); } });
  out.push({ x: t.x, y: t.y, d: t.x + t.y + 0.2, z: z(t.x, t.y), f: (c) => drawTollBar(c, t) });
  // W5: Steht ein Wagen an der Schranke (wirtschaft.js), geht der erste Zöllner hin, sieht nach und kommt zurück
  const h = zollBelegt(t) ? t.halt : null;
  for (const [k, dx, dy] of [[0, 0.7, 0.4], [1, -0.6, -0.5]]) {
    const x = t.x + dx, y = t.y + dy;
    if (k === 0 && h) {
      const u = zollWache(t, col), w = h.wagen && !h.wagen.dead ? h.wagen : (h.g && h.g.members[0]) || { x, y };
      const ex = x - w.x, ey = y - w.y, ed = Math.hypot(ex, ey) || 1, zx = w.x + (ex / ed) * 0.9, zy = w.y + (ey / ed) * 0.9;
      const weg = Math.hypot(zx - x, zy - y), gehen = Math.min(2.4, weg / 1.3), el = G.time - h.t0, rest = h.bis - G.time;
      const f = gehen <= 0.05 ? 1 : Math.max(0, Math.min(1, el / gehen, rest / gehen));
      const nx = x + (zx - x) * f, ny = y + (zy - y) * f;
      const mv = Math.hypot(nx - u.x, ny - u.y);
      u.moving = f > 0 && f < 1 && mv > 0.0005;
      if (u.moving) { u.dirX = (nx - u.x) / mv; u.dirY = (ny - u.y) / mv; u.anim = (u.anim || 0) + mv; }
      else if (f >= 1) { const lx = w.x - nx, ly = w.y - ny, ld = Math.hypot(lx, ly) || 1; u.dirX = lx / ld; u.dirY = ly / ld; }
      u.facing = u.dirX - u.dirY >= 0 ? 1 : -1;
      u.x = nx; u.y = ny;
      out.push({ x: nx, y: ny, d: nx + ny, z: z(nx, ny), f: (c) => { if (modelFor(u, false)) { const [px, py] = P(u.x, u.y, 0); drawFigure(c, u, px, py); } else drawWorker(c, u.x, u.y, null, t.x, { role: 'wache', col }); } });
      continue;
    }
    out.push({ x, y, d: x + y, z: z(x, y), f: (c) => drawWorker(c, x, y, null, k * 2.1 + t.x, { role: 'wache', col, flip: k === 1 }) });
  }
  return out;
}
// Der Zöllner, der zum Wagen geht: eine eigene Figur je Zollstelle (wie drawWorker eine Wache, aber beweglich)
function zollWache(t, col) {
  if (t.wacheU) { t.wacheU.tunic = col; return t.wacheU; }
  const x = t.x + 0.7, y = t.y + 0.4;
  t.wacheU = { kind: 'npc', cls: 'soldat', look: 'soldat', eq: { waffe: 'speer', ruestung: 'gambeson', schild: null }, x, y, id: 7000 + Math.round(t.x * 37) % 997, hp: 1, st: { maxHp: 1 },
    facing: 1, dirX: 1, dirY: 0.35, tunic: col, act: null, task: null, moving: false, worker: true, anim: 0 };
  return t.wacheU;
}
function drawTollBar(c, t) {
  // Offen (W5): für den Helden, für Fußvolk und nach der Kontrolle eines Wagens hochgeklappt
  const offen = (t.offenBis || 0) > G.time && !zollBelegt(t);
  if (offen && drawStaette(c, 'schranke_offen', t.x, t.y)) return;
  if (!offen && drawStaette(c, 'schranke', t.x, t.y)) return;
  if (offen) {
    const [a, b] = P(t.x - 0.7, t.y + 0.7, 0), [d, e] = P(t.x - 0.7, t.y + 0.7, 13), [f, g] = P(t.x - 0.45, t.y + 0.45, 58);
    c.strokeStyle = '#4b3420'; c.lineWidth = 3; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke();
    c.strokeStyle = '#a8332a'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(d, e); c.lineTo(f, g); c.stroke();
    return;
  }
  const [a, b] = P(t.x - 0.7, t.y + 0.7, 0), [d, e] = P(t.x - 0.7, t.y + 0.7, 13), [f, g] = P(t.x + 0.9, t.y - 0.9, 11);
  c.strokeStyle = '#4b3420'; c.lineWidth = 3; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke();
  const n = 6;
  for (let i = 0; i < n; i++) { c.strokeStyle = i % 2 ? '#f0ead8' : '#a8332a'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(d + (f - d) * (i / n), e + (g - e) * (i / n)); c.lineTo(d + (f - d) * ((i + 1) / n), e + (g - e) * ((i + 1) / n)); c.stroke(); }
}

// ---------------------------------------------------------------- Belagerungswerke (belagerung.js)
// Wo die Werke im Lager stehen: zur Burg hin, links und rechts der Bliden
function siegeSpot(sg, id) {
  const a = Math.atan2(sg.site.y - sg.camp.y, sg.site.x - sg.camp.x), cx = sg.camp.x, cy = sg.camp.y;
  const at = (d, l) => ({ x: cx + Math.cos(a) * d + Math.cos(a + Math.PI / 2) * l, y: cy + Math.sin(a) * d + Math.sin(a + Math.PI / 2) * l });
  if (id === 'ramme') return at(1.0, 5.2);
  if (id === 'turm') return at(0.2, -5.4);
  if (id === 'leitern') return at(-0.8, 4.2);
  if (id === 'stollen') { const dd = Math.hypot(sg.site.x - cx, sg.site.y - cy); return at(Math.max(2, dd - wallRadius(sg) - 2.2), 1.5); }
  if (id === 'blide') { const n = Math.min(2, sg.L.works.blide || 0), t = (sg.tres || [sg.tre])[n] || sg.tre; return { x: t.x, y: t.y }; }
  return at(0, 0);
}
function wallRadius(sg) {
  const L = sg.L, r = L && L.rings && L.rings[L.ring];
  if (r && r.R) return r.R;
  return sg.site.ringR || (sg.site.clear ? sg.site.clear - 1.5 : 5);
}
function siegeWorkParts(sg) {
  const L = sg.L, out = [], s = sg.site;
  const add = (x, y, f, dd = 0) => out.push({ x, y, d: x + y + dd, z: zAt(x, y), f });
  const st = sg.stage === 'sturm', ps = sg.passage;
  // Belagerungsring: angespitzte Pfähle rundum (im Bau: so weit, wie die Zimmerleute sind)
  const ringB = L.build.find((b) => b.id === 'ring');
  const ringK = L.works.ring ? 1 : ringB ? werkAnteil(ringB) : 0;
  if (ringK > 0) {
    const R = wallRadius(sg) + 4.5, n = Math.round(R * 4.2), a0 = Math.atan2(sg.camp.y - s.y, sg.camp.x - s.x);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      if (t > ringK) break;
      const a = a0 + Math.PI * 0.18 + t * Math.PI * 1.64;
      const x = s.x + Math.cos(a) * R, y = s.y + Math.sin(a) * R;
      if (!isWalkable(G.world, x, y)) continue;
      add(x, y, (c) => drawStakes(c, x, y, a));
    }
  }
  // Graben und Wall um das Lager (flach, unter allem)
  const grabB = L.build.find((b) => b.id === 'graben');
  if (L.works.graben || grabB) {
    const k = L.works.graben ? 1 : werkAnteil(grabB);
    out.push({ x: sg.camp.x, y: sg.camp.y, d: -1e6, z: zAt(sg.camp.x, sg.camp.y), f: (c) => drawCampDitch(c, sg, k) });
  }
  // Rammbock: im Lager, im Sturm vor dem Tor
  if (L.works.ramme) {
    const w = sg.walls, at = st && sg.entry === 'ramme' && w && w.gateOut ? w.gateOut : siegeSpot(sg, 'ramme');
    add(at.x, at.y, (c) => drawRam(c, at.x, at.y, sg, st && sg.entry === 'ramme'));
  }
  // Belagerungsturm: im Lager, im Sturm an der Mauer
  if (L.works.turm) {
    const at = st && sg.entry === 'turm' && ps ? { x: ps.x + (sg.camp.x - ps.x) * 0.06, y: ps.y + (sg.camp.y - ps.y) * 0.06 } : siegeSpot(sg, 'turm');
    add(at.x, at.y, (c) => drawSiegeTower(c, at.x, at.y, st && sg.entry === 'turm'), 0.6);
  }
  // Leitern: im Sturm an der Mauer, sonst gestapelt im Lager
  if (st && sg.entry === 'leitern' && ps) for (let k = -1; k <= 1; k++) { const x = ps.x + k * 0.5, y = ps.y - k * 0.5; add(x, y, (c) => drawLadder(c, x, y, true), 0.3); }
  else if (L.works.leitern) { const at = siegeSpot(sg, 'leitern'); add(at.x, at.y, (c) => drawLadder(c, at.x, at.y, false)); }
  // Werke im Bau: Gerüst, Balken und Zimmerleute; der Stollen mit Aushub und Stützbalken
  for (const b of L.build) {
    if (b.id === 'ring' || b.id === 'graben') continue;
    const at = siegeSpot(sg, b.id), k = werkAnteil(b);
    if (b.id === 'stollen') add(at.x, at.y, (c) => drawMineEntry(c, at.x, at.y, k));
    else add(at.x, at.y, (c) => { drawScaffoldPoles(c, at.x, at.y, b.id === 'turm' ? 1.6 : 1.2, b.id === 'turm' ? 1.6 : 1.2, b.id === 'turm' ? 20 + 50 * k : 14 + 16 * k); drawTimberPile(c, at.x + 0.9, at.y + 0.5); });
  }
  return out;
}
const WORKS_DAYS = { blide: 2, ring: 3, graben: 2, leitern: 1, ramme: 2, turm: 5, stollen: 7 };
const WERK_NAME = { blide: 'Blide', ring: 'Belagerungsring', graben: 'Lagergraben', leitern: 'Sturmleitern', ramme: 'Rammbock', turm: 'Belagerungsturm', stollen: 'Stollen' };
// Baufortschritt eines Werks im Bau (0…1): fließend über den Tag, nicht nur einmal am Morgen (belagerung.js werkeTag
// zählt b.left an jedem neuen Tag herunter)
function werkAnteil(b) {
  const n = WORKS_DAYS[b.id] || 2;
  return Math.max(0, Math.min(1, 1 - (b.left - G.s.time / DAY_LEN) / n));
}
// Beschriftung beim Darüberfahren: welches Werk und wie lange noch
function werkAnker() {
  const sg = G.siege, L = sg && sg.L;
  if (!L || !L.build || !L.build.length || !sg.camp) return [];
  return L.build.map((b) => {
    const at = b.id === 'ring' || b.id === 'graben' ? sg.camp : siegeSpot(sg, b.id), rest = Math.max(0, b.left - G.s.time / DAY_LEN);
    const t = rest < 0.5 ? 'fertig bis morgen früh' : rest < 1.5 ? 'noch etwa ein Tag' : `noch etwa ${Math.round(rest)} Tage`;
    return { x: at.x, y: at.y, h: b.id === 'turm' ? 60 : 30, label: `${WERK_NAME[b.id] || b.id} im Bau: ${Math.round(werkAnteil(b) * 100)} %, ${t}` };
  });
}
function drawStakes(c, x, y, a) {
  if (drawStaette(c, `pfaehle_d${dirIndex(Math.cos(a), Math.sin(a))}`, x, y)) return;
  const tx = Math.cos(a + Math.PI / 2) * 0.32, ty = Math.sin(a + Math.PI / 2) * 0.32;
  c.strokeStyle = '#5e4128'; c.lineWidth = 2;
  c.beginPath();
  for (let k = -1; k <= 1; k++) { const [px, py] = P(x + tx * k, y + ty * k, 0); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * 2, py - 11 - (k === 0 ? 2 : 0)); }
  const [a0, b0] = P(x - tx * 1.3, y - ty * 1.3, 5), [a1, b1] = P(x + tx * 1.3, y + ty * 1.3, 5);
  c.moveTo(a0, b0); c.lineTo(a1, b1);
  c.stroke();
}
function drawCampDitch(c, sg, k) {
  const a0 = Math.atan2(sg.site.y - sg.camp.y, sg.site.x - sg.camp.x) + Math.PI;
  c.strokeStyle = 'rgba(58,44,30,0.55)'; c.lineWidth = 5;
  c.beginPath();
  const n = 40;
  for (let i = 0; i <= n * k; i++) {
    const a = a0 - Math.PI * 0.85 + (i / n) * Math.PI * 1.7, x = sg.camp.x + Math.cos(a) * 6.5, y = sg.camp.y + Math.sin(a) * 6.5;
    const [px, py] = P(x, y, 0);
    if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
  }
  c.stroke();
  c.strokeStyle = 'rgba(120,96,64,0.6)'; c.lineWidth = 2; c.stroke();
}
// Widder unter einem Schutzdach aus Brettern und Häuten; im Sturm schwingt er
function drawRam(c, x, y, sg, busy) {
  drawShadow(c, x, y, 1.4, 0.8, 18, 0.2);
  const sw = busy ? Math.sin(G.time * 6) * 0.18 : 0;
  const a = Math.atan2(sg.site.y - y, sg.site.x - y * 0 - x);
  if (drawStaette(c, `ramme_d${dirIndex(Math.cos(a), Math.sin(a))}`, x + Math.cos(a) * sw * 0.6, y + Math.sin(a) * sw * 0.6)) return;
  const hx = Math.cos(a) * (0.9 + sw), hy = Math.sin(a) * (0.9 + sw);
  const [r0, r1] = P(x - hx, y - hy, 7), [r2, r3] = P(x + hx, y + hy, 7);
  c.strokeStyle = '#4b3420'; c.lineWidth = 4; c.beginPath(); c.moveTo(r0, r1); c.lineTo(r2, r3); c.stroke();
  c.fillStyle = '#3a3a3a'; c.beginPath(); c.arc(r2, r3, 3, 0, Math.PI * 2); c.fill();
  drawBox(c, x, y, 1.2, 0.8, 12, '#6e5034', 6);
  const [px, py] = P(x, y, 20);
  c.fillStyle = '#8a7a60'; c.beginPath(); c.moveTo(px - 16, py + 6); c.lineTo(px, py - 4); c.lineTo(px + 16, py + 6); c.closePath(); c.fill();
}
// Belagerungsturm: drei Geschosse aus Balken, mit nassen Häuten behängt, Fallbrücke oben
function drawSiegeTower(c, x, y, atWall) {
  if (drawStaette(c, atWall ? 'belagerungsturm_bruecke' : 'belagerungsturm', x, y)) return;
  drawShadow(c, x, y, 1.5, 1.5, 70, 0.22);
  drawBox(c, x, y, 1.3, 1.3, 64, '#7a5a38', 0, 'wood');
  c.strokeStyle = '#4a3420'; c.lineWidth = 1.2;
  for (const z of [20, 42]) { const [a0, b0] = P(x - 0.65, y + 0.65, z), [a1, b1] = P(x + 0.65, y + 0.65, z), [a2, b2] = P(x + 0.65, y - 0.65, z); c.beginPath(); c.moveTo(a0, b0); c.lineTo(a1, b1); c.lineTo(a2, b2); c.stroke(); }
  c.fillStyle = 'rgba(120,92,60,0.85)';
  const [h0, h1] = P(x - 0.65, y + 0.65, 50), [h2, h3] = P(x + 0.65, y + 0.65, 50), [h4, h5] = P(x + 0.65, y + 0.65, 30), [h6, h7] = P(x - 0.65, y + 0.65, 30);
  c.beginPath(); c.moveTo(h0, h1); c.lineTo(h2, h3); c.lineTo(h4, h5); c.lineTo(h6, h7); c.closePath(); c.fill();
  for (const [wx, wy] of [[-0.55, 0.55], [0.55, 0.55], [0.55, -0.55]]) { const [a, b] = P(x + wx, y + wy, 0); c.fillStyle = '#3a2a1a'; c.beginPath(); c.arc(a, b - 3, 3.5, 0, Math.PI * 2); c.fill(); }
  if (atWall) { const [a, b] = P(x, y - 0.65, 64), [d, e] = P(x, y - 1.4, 58); c.strokeStyle = '#6e5034'; c.lineWidth = 5; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.stroke(); }
}
function drawLadder(c, x, y, up) {
  if (drawStaette(c, up ? 'leiter_steil' : 'leitern', x, y)) return;
  const [a, b] = P(x, y, 0), h = up ? 44 : 4;
  c.strokeStyle = '#7a5a36'; c.lineWidth = 1.6;
  if (!up) { for (let k = 0; k < 3; k++) { const [p0, p1] = P(x - 0.8, y + k * 0.12, k * 2), [q0, q1] = P(x + 0.8, y + k * 0.12, k * 2); c.beginPath(); c.moveTo(p0, p1); c.lineTo(q0, q1); c.stroke(); } return; }
  c.beginPath(); c.moveTo(a - 4, b); c.lineTo(a - 2, b - h); c.moveTo(a + 4, b); c.lineTo(a + 6, b - h);
  for (let k = 1; k < 7; k++) { const z = (k / 7) * h; c.moveTo(a - 4 + (z / h) * 2, b - z); c.lineTo(a + 4 + (z / h) * 2, b - z); }
  c.stroke();
}
// Stolleneingang: Aushub, Stützbalken, ein Schutzdach
function drawMineEntry(c, x, y, k) {
  if (drawStaette(c, k < 0.5 ? 'mineneingang_1' : 'mineneingang_2', x, y)) return;
  const [px, py] = P(x, y, 0);
  c.fillStyle = '#6a5640'; c.beginPath(); c.ellipse(px + 10, py + 2, 12 + k * 8, 5 + k * 3, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#1e1810'; c.beginPath(); c.ellipse(px - 4, py, 6, 3, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#5a3e26'; c.lineWidth = 2.2;
  c.beginPath(); c.moveTo(px - 10, py); c.lineTo(px - 8, py - 12); c.moveTo(px + 2, py); c.lineTo(px, py - 12); c.moveTo(px - 11, py - 12); c.lineTo(px + 3, py - 12); c.stroke();
}
function drawTimberPile(c, x, y) {
  if (drawStaette(c, 'balkenstapel', x, y)) return;
  c.strokeStyle = '#7a5a36'; c.lineWidth = 2.4;
  for (let k = 0; k < 3; k++) { const [a0, b0] = P(x - 0.5, y + k * 0.1, k * 2.2), [a1, b1] = P(x + 0.5, y + k * 0.1, k * 2.2); c.beginPath(); c.moveTo(a0, b0); c.lineTo(a1, b1); c.stroke(); }
}

function drawSiegeShot(c, sh) {
  if (sh.t < 0) return;
  const k = Math.min(1, sh.t / sh.dur);
  const x = sh.x0 + (sh.x1 - sh.x0) * k, y = sh.y0 + (sh.y1 - sh.y0) * k;
  const p = P(x, y, 30 + Math.sin(k * Math.PI) * 140);
  c.fillStyle = '#5a5248'; c.beginPath(); c.arc(p[0], p[1], 3.2, 0, Math.PI * 2); c.fill();
}

function drawOpenGrave(c, g) {
  if (p5(c, fhId('grab_offen'), g.x + 0.05, g.y + 0.05, 0.95)) return;
  poly(c, [P(g.x - 0.18, g.y - 0.1), P(g.x + 0.18, g.y - 0.1), P(g.x + 0.18, g.y + 0.3), P(g.x - 0.18, g.y + 0.3)], '#2a1e14');
  const [px, py] = P(g.x + 0.35, g.y + 0.1);
  c.fillStyle = '#6b4a2e'; c.beginPath(); c.ellipse(px, py, 6, 3.5, 0, Math.PI, Math.PI * 2); c.fill();
}

function drawChurch(c, b) {
  const cs = churchSprite(b);
  if (cs && cs.pending) return;
  if (cs) {
    if (!cs.kit) drawShadow(c, b.x, b.y, b.wx, b.wy, 60);
    if (p5(c, cs.id, b.x, b.y, cs.sc, cs.flip)) {
      if (darkness() > 0.2 && !abandonedId(b.site)) addLight(b.x, b.y + b.wy / 2, 10, 40, 0.9);
      return;
    }
  }
  const stone = '#b5ae9f';
  const dark = abandonedId(b.site);
  const tx = b.x + b.wx / 2 - 0.45, ty = b.y;
  const th = b.abbey ? 88 : 74;
  drawShadow(c, b.x, b.y, b.wx, b.wy, th * 0.8);
  drawBox(c, b.x - 0.25, b.y, b.wx - 0.5, b.wy, b.h, stone, 0, 'stone');
  const nb = { x: b.x - 0.25, y: b.y, wx: b.wx - 0.5, wy: b.wy };
  for (const u of [0.15, 0.45, 0.75]) {
    faceQuad(c, nb.x, nb.y, nb.wx, nb.wy, 'L', u - 0.02, u + 0.1, b.h * 0.32, b.h * 0.84, '#6f685c');
    faceQuad(c, nb.x, nb.y, nb.wx, nb.wy, 'L', u, u + 0.08, b.h * 0.35, b.h * 0.8, darkness() > 0.2 && !dark ? '#ffd27a' : '#41506a');
  }
  drawGableRoof(c, b.x - 0.25, b.y, b.wx - 0.5, b.wy, b.h, 20, ROOFS.tile, stone, true);
  drawBox(c, tx, ty, 1.0, 1.0, th, stone, 0, 'stone');
  faceQuad(c, tx, ty, 1, 1, 'L', 0.32, 0.68, 0, 14, '#5a4030');
  faceQuad(c, tx, ty, 1, 1, 'L', 0.38, 0.62, 0, 12, '#2f241b');
  faceQuad(c, tx, ty, 1, 1, 'L', 0.4, 0.6, th * 0.7, th * 0.85, '#2f2a28');
  faceQuad(c, tx, ty, 1, 1, 'R', 0.4, 0.6, th * 0.7, th * 0.85, '#2f2a28');
  drawPyramid(c, tx, ty, 1.0, 1.0, th, 24, ROOFS.slate);
  const [ax, ay] = P(tx, ty, th + 24);
  c.strokeStyle = '#d6ad4c'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax, ay - 9); c.moveTo(ax - 3, ay - 6); c.lineTo(ax + 3, ay - 6); c.stroke();
  if (darkness() > 0.2 && !dark) addLight(b.x, b.y + b.wy / 2, b.h * 0.6, 34, 0.7);
}

// ---------------------------------------------------------------- Wahrzeichen
const GLASS = () => (darkness() > 0.2 ? '#ffd27a' : '#3e4a5e');

// Romanische Kathedrale: Langhaus, Querhaus, Apsis, Vierungs- und Westtürme. Optional Gerüst, Brandruine, Felsen.
// Kathedrale nach Landesart (tools/kirchen_baukasten.py): dom_<stil>, auf der Baustelle dom_<stil>_bau mit Gerüst und
// Tretradkran; so lang wie die Kathedrale im Spiel, die Westfassade bei +x. In al-Andalus die große Moschee.
function domSprite(b) {
  const st = b.stil || KIRCHE_STIL[kitRegion(b) || (flemish(b) ? 'rheinland' : 'england')];
  if (!st) return null;
  const key = st === 'moschee' ? 'moschee' : `dom_${st}${b.scaffold || b.unfinished ? '_bau' : ''}`;
  if (!KIT[key]) return null;
  if (kitWait(key)) return { pending: true };
  if (!ART[`haus_${key}`]) return null;
  const L = (b.len || 4) * CATHEDRAL_K;
  return { id: kitId(key), sc: Math.max(0.6, Math.min(1.4, L / KIT[key][0])) };
}
// Felsen unter der Kathedrale (Mont-Saint-Michel, Le Puy) mit Häusern am Hang; gibt die Höhe zurück, um die sie steht
function cathedralRock(c, b, L) {
  const r = mulberry32(Math.round(b.x * 13)), d = Math.max(3.2, L * 0.66);
  drawBox(c, b.x, b.y, L + 1.4, d, 12, '#8d8577', 0, 'stone');
  drawBox(c, b.x, b.y, L + 0.8, d - 0.5, 10, '#978f80', 12, 'stone');
  drawBox(c, b.x - 0.1, b.y, L + 0.2, d - 0.9, 8, '#a19a8b', 22, 'stone');
  for (let k = 0; k < 5; k++) drawHouse(c, { x: b.x - L / 2 + 0.2 + k * L / 5.6, y: b.y + d / 2 - 0.15, wx: 0.5, wy: 0.4, h: 7, rh: 6, wall: 'stone', roof: 'slate', lit: true, v: r() });
  return 30;
}
function drawCathedral(c, b) {
  // Glastonbury nach dem Brand von 1184: Marienkapelle, Ruine und Neubau mit Gerüsten (Blender-Baukasten)
  if (b.burned && b.scaffold && drawStaette(c, 'abtei_brand', b.x, b.y)) return;
  const L = (b.len || 4) * CATHEDRAL_K;
  const ds = !b.burned && domSprite(b);
  if (ds && ds.pending) return;   // Bild ist unterwegs: lieber kurz nichts als ein Platzhalter
  if (ds) {
    const lift = b.rock ? cathedralRock(c, b, L) : 0;
    baseZ += lift;
    drawShadow(c, b.x, b.y, L, L * 0.5, 90);
    const ok = p5(c, ds.id, b.x, b.y, ds.sc, false);
    baseZ -= lift;
    if (ok) { if (darkness() > 0.2) addLight(b.x, b.y + L * 0.3, 14, 70, 1); return; }
  }
  const stone = b.color || '#cbc3af';
  const dark = shade(stone, 0.55);
  const w = 1.5, h = b.burned ? 32 : 40;
  const roof = b.burned ? null : ROOFS.slate;
  const x0 = b.x - L / 2, x1 = b.x + L / 2, y = b.y, xc = b.x + L * 0.12;
  let lift = 0;
  if (b.rock) { lift = cathedralRock(c, b, L); baseZ += lift; }
  drawShadow(c, b.x, y, L, 2.4, h + 30, 0.22);
  const towerH = h + 38, tw = 0.86;
  const westTower = (ty) => {
    const th = b.unfinished ? h + 12 : towerH;
    drawBox(c, x0 + tw / 2, ty, tw, tw, th, stone, 0, 'stone');
    for (const f of ['L', 'R']) { faceQuad(c, x0 + tw / 2, ty, tw, tw, f, 0.36, 0.64, th * 0.62, th * 0.82, GLASS()); faceQuad(c, x0 + tw / 2, ty, tw, tw, f, 0.4, 0.6, th * 0.3, th * 0.44, GLASS()); }
    if (b.unfinished) drawScaffold(c, x0 + tw / 2, ty, tw + 0.15, tw + 0.15, th + 16);
    else drawPyramid(c, x0 + tw / 2, ty, tw, tw, th, b.central === 'spitze' ? 44 : 18, ROOFS.slate);
  };
  if (b.westTowers === 2) { westTower(y - 0.55); westTower(y + 0.55); }
  else if (b.westTowers === 1) westTower(y);
  // Querhaus, hinterer Arm
  const ta = w / 2 + 0.52;
  drawBox(c, xc, y - ta, 1.2, 1.05, h, stone, 0, 'stone');
  if (roof) drawGableRoof(c, xc, y - ta, 1.2, 1.05, h, 19, roof, stone, false);
  // Langhaus mit Strebepfeilern und Rundbogenfenstern
  const nx0 = b.westTowers ? x0 + 0.86 : x0 + 0.1, nx1 = x1 - 0.75, nx = (nx0 + nx1) / 2, nl = nx1 - nx0;
  drawBox(c, nx, y, nl, w, h, stone, 0, 'stone');
  const n = Math.max(4, Math.round(nl / 0.42));
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n;
    faceQuad(c, nx, y, nl, w, 'L', u - 0.012, u + 0.012, 0, h, shade(stone, 0.82));
    faceQuad(c, nx, y, nl, w, 'L', u + 0.03, u + 0.07, h * 0.4, h * 0.82, GLASS());
  }
  if (roof) drawGableRoof(c, nx, y, nl, w, h, 22, roof, stone, true);
  else {
    // Ausgebrannt: verkohlte Mauerkrone, ein paar Balken, Rauch
    c.strokeStyle = '#2a2420'; c.lineWidth = 2;
    for (let k = 0; k < 6; k++) { const a = P(nx0 + (k + 0.3) * nl / 6, y - w / 2, h), d = P(nx0 + (k + 0.5) * nl / 6, y + w / 2, h + 6); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(d[0], d[1]); c.stroke(); }
    faceQuad(c, nx, y, nl, w, 'L', 0, 1, h - 4, h, '#3a3430');
    if (Math.random() < 0.06) { const p = P(nx, y, h); smokeEmit(p[0], p[1], 1); }
  }
  // Vierungsturm: steht auf der Vierung, sichtbar erst über dem Dach, hinter dem vorderen Querhaus
  if (b.central === 'reiter') {
    drawBox(c, xc, y, 0.36, 0.36, 18, '#8a6a40', h + 18);
    drawPyramid(c, xc, y, 0.36, 0.36, h + 36, 32, ROOFS.slate);
  } else if (b.central) {
    const ch = h + (b.central === 'stumpf' ? 14 : 42), cw = 1.3;
    drawBox(c, xc, y, cw, cw, ch - h, stone, h, 'stone');
    for (const f of ['L', 'R']) { faceQuad(c, xc, y, cw, cw, f, 0.16, 0.36, ch * 0.72, ch * 0.92, dark); faceQuad(c, xc, y, cw, cw, f, 0.64, 0.84, ch * 0.72, ch * 0.92, dark); }
    if (b.central === 'spitze') drawPyramid(c, xc, y, cw, cw, ch, 66, ROOFS.slate);
    else if (b.spire) drawPyramid(c, xc, y, cw, cw, ch, 84, ROOFS.slate);
    else { drawMerlons(c, xc, y, cw, cw, ch, stone); drawPyramid(c, xc, y, cw * 0.7, cw * 0.7, ch, 12, ROOFS.slate); }
    const [ax, ay] = P(xc, y, ch + (b.central === 'spitze' ? 66 : b.spire ? 84 : 12));
    c.strokeStyle = '#d6ad4c'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax, ay - 9); c.moveTo(ax - 3, ay - 6); c.lineTo(ax + 3, ay - 6); c.stroke();
  } else if (b.spire) {
    drawBox(c, xc, y, 1.1, 1.1, 30, stone, h, 'stone');
    drawPyramid(c, xc, y, 1.1, 1.1, h + 30, 90, ROOFS.slate);
  }
  // Querhaus, vorderer Arm
  drawBox(c, xc, y + ta, 1.2, 1.05, h, stone, 0, 'stone');
  faceQuad(c, xc, y + ta, 1.2, 1.05, 'L', 0.32, 0.68, h * 0.45, h * 0.88, GLASS());
  if (roof) drawGableRoof(c, xc, y + ta, 1.2, 1.05, h, 19, roof, stone, false);
  // Apsis im Osten
  drawBox(c, x1 - 0.38, y, 0.76, w * 0.8, h * 0.82, stone, 0, 'stone');
  faceQuad(c, x1 - 0.38, y, 0.76, w * 0.8, 'R', 0.35, 0.65, h * 0.35, h * 0.7, GLASS());
  if (roof) drawPyramid(c, x1 - 0.38, y, 0.76, w * 0.8, h * 0.82, 12, roof);
  // Baustelle: Gerüst und Kran
  if (b.scaffold) {
    drawScaffold(c, b.unfinished ? x0 + 0.4 : x1 - 0.4, y, 1.0, 1.4, h + 26);
    drawCrane(c, x1 + 0.3, y + 1.3, b.x);
  }
  if (lift) baseZ -= lift;
  if (darkness() > 0.2) addLight(b.x, y + w / 2, h * 0.5, 40, 0.8);
}

// Großer Bergfried mit Ecktürmen: der Tower von London (weiß gekalkt) oder grau wie der Gravensteen
function drawGreatKeep(c, b) {
  const col = b.grey ? '#a6a092' : '#e9e4d6';
  const wx = 2.0, wy = 1.7, h = 64, tw = 0.44, th = h + 16;
  const x0 = b.x - wx / 2, x1 = b.x + wx / 2, y0 = b.y - wy / 2, y1 = b.y + wy / 2;
  // Ringmauer mit Tor im Süden
  drawShadow(c, b.x, b.y, wx + 1.6, wy + 1.6, h, 0.2);
  const turret = (x, y) => { drawBox(c, x, y, tw, tw, th, col, 0, 'stone'); drawMerlons(c, x, y, tw, tw, th, col, 0.12); };
  turret(x0 + tw / 2, y0 + tw / 2);
  drawBox(c, b.x, b.y, wx, wy, h, col, 0, 'stone');
  for (const f of ['L', 'R']) {
    for (const u of [0.33, 0.66]) faceQuad(c, b.x, b.y, wx, wy, f, u - 0.02, u + 0.02, 0, h, shade(col, 0.86));
    for (const z of [0.3, 0.55, 0.78]) for (const u of [0.16, 0.5, 0.83]) faceQuad(c, b.x, b.y, wx, wy, f, u - 0.03, u + 0.03, h * z, h * z + 7, GLASS());
  }
  drawMerlons(c, b.x, b.y, wx, wy, h, col);
  turret(x1 - tw / 2, y0 + tw / 2);
  turret(x0 + tw / 2, y1 - tw / 2);
  turret(x1 - tw / 2, y1 - tw / 2);
  // Holztreppe zum Eingang im ersten Stock
  drawBox(c, b.x - 0.3, y1 + 0.25, 0.7, 0.4, 16, '#7a5636', 0, 'plank');
  faceQuad(c, b.x, b.y, wx, wy, 'L', 0.36, 0.46, 16, 28, '#3a2a1c');
  banner(c, x1 - tw / 2, y0 + tw / 2, th, b.grey ? '#2c2c2c' : '#a33b32');
  if (darkness() > 0.2) addLight(b.x, y1, 30, 40, 0.7);
}

// Burghügel (Motte) mit Holzturm oder steinernem Ringturm
function drawMotte(c, b) {
  // Gemalter Burghügel mit Palisade und Holzturm (York): Durchmesser wie der gezeichnete Hügel
  if (ART.york_burghuegel && p5(c, yorkId('burghuegel'), b.x, b.y, 2.9 / YORK.burghuegel[0])) return;
  const mh = 26, R = 1.45;
  const g = P(b.x, b.y, 0), t = P(b.x, b.y, mh);
  const RX = R * 45, RY = R * 22.6, rx = R * 0.5 * 45, ry = R * 0.5 * 22.6;
  const grass = objSeason() === 3 ? '#dfe5e4' : objSeason() >= 2 ? '#8f8a48' : '#6f9b45';
  c.fillStyle = 'rgba(40,50,30,0.25)'; c.beginPath(); c.ellipse(g[0] + 6, g[1] + 2, RX + 8, RY + 4, 0, 0, Math.PI * 2); c.fill();
  const grad = c.createLinearGradient(g[0] - RX, 0, g[0] + RX, 0);
  grad.addColorStop(0, shade(grass, 1.12)); grad.addColorStop(1, shade(grass, 0.72));
  c.fillStyle = grad;
  c.beginPath(); c.moveTo(g[0] - RX, g[1]); c.lineTo(t[0] - rx, t[1]); c.ellipse(t[0], t[1], rx, ry, 0, Math.PI, 0, false); c.lineTo(g[0] + RX, g[1]); c.ellipse(g[0], g[1], RX, RY, 0, 0, Math.PI, false); c.closePath(); c.fill();
  c.fillStyle = shade(grass, 1.05); c.beginPath(); c.ellipse(t[0], t[1], rx, ry, 0, 0, Math.PI * 2); c.fill();
  // Treppe den Hang hinauf
  c.strokeStyle = '#7a5636'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(g[0] - RX * 0.2, g[1] + RY * 0.9); c.lineTo(t[0] - rx * 0.1, t[1] + ry * 0.8); c.stroke();
  baseZ += mh;
  if (b.wooden) {
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; const p = P(b.x + Math.cos(a) * 0.62, b.y + Math.sin(a) * 0.62); if (Math.sin(a) < 0) { c.strokeStyle = '#6e5236'; c.lineWidth = 2; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0], p[1] - 9); c.stroke(); } }
    drawBox(c, b.x, b.y, 0.75, 0.75, 24, WALLS.wood, 0, 'plank');
    drawPyramid(c, b.x, b.y, 0.85, 0.85, 24, 12, ROOFS.wood);
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; const p = P(b.x + Math.cos(a) * 0.62, b.y + Math.sin(a) * 0.62); if (Math.sin(a) >= 0) { c.strokeStyle = '#6e5236'; c.lineWidth = 2; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0], p[1] - 9); c.stroke(); } }
  } else {
    drawBox(c, b.x, b.y, 1.0, 1.0, 20, '#aaa395', 0, 'stone');
    drawMerlons(c, b.x, b.y, 1.0, 1.0, 20, '#aaa395');
  }
  banner(c, b.x + 0.25, b.y - 0.25, b.wooden ? 36 : 22, '#a33b32');
  baseZ -= mh;
}

// Runder Donjon im Bau (der neue Louvre König Philipps)
function drawRoundKeep(c, b) {
  const g = P(b.x, b.y, 0), R = 0.75, RX = R * 45, RY = R * 22.6;
  const H = b.scaffold ? 44 : 64;
  // niedrige, halb fertige Ringmauer
  for (const [dx, dy, wx, wy] of [[0, -1.15, 2.3, 0.3], [-1.15, 0, 0.3, 2.3]]) drawBox(c, b.x + dx, b.y + dy, wx, wy, 10, '#b4ad9e', 0, 'stone');
  c.fillStyle = 'rgba(30,40,20,0.25)'; c.beginPath(); c.ellipse(g[0] + 8, g[1] + 2, RX + 10, RY + 4, 0, 0, Math.PI * 2); c.fill();
  const grad = c.createLinearGradient(g[0] - RX, 0, g[0] + RX, 0);
  grad.addColorStop(0, '#d8d1c0'); grad.addColorStop(0.55, '#bdb5a3'); grad.addColorStop(1, '#8f887a');
  c.fillStyle = grad;
  c.beginPath(); c.moveTo(g[0] - RX, g[1]); c.lineTo(g[0] - RX, g[1] - H); c.ellipse(g[0], g[1] - H, RX, RY, 0, Math.PI, 0, false); c.lineTo(g[0] + RX, g[1]); c.ellipse(g[0], g[1], RX, RY, 0, 0, Math.PI, false); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(60,50,40,0.35)'; c.lineWidth = 1;
  for (let z = 8; z < H; z += 8) { c.beginPath(); c.ellipse(g[0], g[1] - z, RX, RY, 0, 0, Math.PI, false); c.stroke(); }
  c.fillStyle = '#9a9384'; c.beginPath(); c.ellipse(g[0], g[1] - H, RX, RY, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#6e685e'; c.beginPath(); c.ellipse(g[0], g[1] - H, RX * 0.7, RY * 0.7, 0, 0, Math.PI * 2); c.fill();
  for (const z of [0.35, 0.65]) { c.fillStyle = GLASS(); c.fillRect(g[0] - RX * 0.45, g[1] - H * z - 4, 3, 7); c.fillRect(g[0] + RX * 0.3, g[1] - H * z - 4, 3, 7); }
  if (b.scaffold) {
    drawScaffold(c, b.x, b.y, 1.7, 1.7, H + 12);
    drawCrane(c, b.x + 1.1, b.y + 0.9, 2);
    drawStones(c, b.x - 1.0, b.y + 1.2, 7);
  }
}

// Irischer Rundturm neben einer kleinen Steinkirche: schlank, mit steinerner Kegelhaube und der Tür hoch über dem Boden
function drawIrishRoundTower(c, b) {
  const kx = b.x - 0.45, ky = b.y + 0.15;
  drawShadow(c, kx, ky, 1.3, 0.75, 16);
  drawBox(c, kx, ky, 1.3, 0.72, 13, '#bdb6a5', 0, 'stone');
  drawGableRoof(c, kx, ky, 1.3, 0.72, 13, 9, ROOFS.slate, '#bdb6a5', true);
  const tx = b.x + 0.7, ty = b.y - 0.25, g = P(tx, ty, 0), RX = 12, RY = 6.1, H = 104;
  c.fillStyle = 'rgba(30,40,20,0.25)'; c.beginPath(); c.ellipse(g[0] + 10, g[1] + 3, RX + 8, RY + 3, 0, 0, Math.PI * 2); c.fill();
  const grad = c.createLinearGradient(g[0] - RX, 0, g[0] + RX, 0);
  grad.addColorStop(0, '#dcd5c4'); grad.addColorStop(0.5, '#c2baa7'); grad.addColorStop(1, '#8c8577');
  c.fillStyle = grad;
  c.beginPath(); c.moveTo(g[0] - RX, g[1]); c.lineTo(g[0] - RX * 0.86, g[1] - H); c.lineTo(g[0] + RX * 0.86, g[1] - H); c.lineTo(g[0] + RX, g[1]);
  c.ellipse(g[0], g[1], RX, RY, 0, 0, Math.PI, false); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(60,50,40,0.3)'; c.lineWidth = 1;
  for (let z = 9; z < H; z += 9) { const f = 1 - (z / H) * 0.14; c.beginPath(); c.ellipse(g[0], g[1] - z, RX * f, RY * f, 0, 0.15, Math.PI - 0.15, false); c.stroke(); }
  // Tür hoch oben, Schlitzfenster und vier Fenster unter der Haube
  c.fillStyle = '#3a332c'; c.beginPath(); c.moveTo(g[0] - 3, g[1] - 30); c.lineTo(g[0] - 3, g[1] - 39); c.arc(g[0], g[1] - 39, 3, Math.PI, 0); c.lineTo(g[0] + 3, g[1] - 30); c.fill();
  c.fillStyle = GLASS(); c.fillRect(g[0] + 3, g[1] - 62, 2, 6);
  for (const dx of [-6, 0, 6]) c.fillRect(g[0] + dx - 1, g[1] - H + 6, 2.5, 6);
  // Kegelhaube aus Stein
  const cg = c.createLinearGradient(g[0] - RX, 0, g[0] + RX, 0);
  cg.addColorStop(0, '#a49d8e'); cg.addColorStop(1, '#6c665c');
  c.fillStyle = cg; c.beginPath(); c.moveTo(g[0] - RX * 0.95, g[1] - H); c.lineTo(g[0], g[1] - H - 28); c.lineTo(g[0] + RX * 0.95, g[1] - H);
  c.ellipse(g[0], g[1] - H, RX * 0.95, RY * 0.9, 0, 0, Math.PI, false); c.closePath(); c.fill();
}

// Tuch- und Messehalle mit Arkaden, in Brügge mit Belfried
function drawClothHall(c, b) {
  const col = '#cdbfa2', wx = 3.2, wy = 1.3, h = 22;
  drawShadow(c, b.x, b.y, wx, wy, h + 16);
  if (b.belfry) {
    const bx = b.x - wx / 2 + 0.45;
    drawBox(c, bx, b.y, 0.85, 0.85, 64, col, 0, 'stone');
    drawBox(c, bx, b.y, 0.6, 0.6, 18, '#d6c9ad', 64, 'stone');
    faceQuad(c, bx, b.y, 0.6, 0.6, 'L', 0.3, 0.7, 68, 78, '#3a3430');
    drawPyramid(c, bx, b.y, 0.6, 0.6, 82, 22, ROOFS.slate);
  }
  drawBox(c, b.x, b.y, wx, wy, h, col, 0, 'stone');
  const n = 7;
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n;
    faceQuad(c, b.x, b.y, wx, wy, 'L', u - 0.04, u + 0.04, 0, h * 0.42, '#3f362e');
    faceQuad(c, b.x, b.y, wx, wy, 'L', u - 0.02, u + 0.02, h * 0.58, h * 0.82, GLASS());
  }
  faceQuad(c, b.x, b.y, wx, wy, 'R', 0.3, 0.7, 0, h * 0.42, '#3f362e');
  drawGableRoof(c, b.x, b.y, wx, wy, h, 18, ROOFS.tile, col, true);
  for (let k = 0; k < 3; k++) drawStall(c, { x: b.x - 1 + k, y: b.y + wy / 2 + 0.55, color: ['#a33b32', '#3d6fa3', '#d6ad4c'][k] });
}

// Glastonbury Tor: kegelförmiger Hügel mit Terrassen und Kapelle
function drawTor(c, b) {
  if (drawStaette(c, 'tor_huegel', b.x, b.y)) return;
  const mh = 70, R = 2.5;
  const g = P(b.x, b.y, 0), t = P(b.x, b.y, mh);
  const RX = R * 45, RY = R * 22.6;
  const grass = objSeason() === 3 ? '#dfe5e4' : objSeason() >= 2 ? '#8f8a48' : '#6f9b45';
  const grad = c.createLinearGradient(g[0] - RX, 0, g[0] + RX, 0);
  grad.addColorStop(0, shade(grass, 1.15)); grad.addColorStop(1, shade(grass, 0.68));
  c.fillStyle = grad;
  c.beginPath(); c.moveTo(g[0] - RX, g[1]); c.quadraticCurveTo(g[0] - RX * 0.3, t[1] + 6, t[0] - 8, t[1]); c.lineTo(t[0] + 8, t[1]); c.quadraticCurveTo(g[0] + RX * 0.3, t[1] + 6, g[0] + RX, g[1]); c.ellipse(g[0], g[1], RX, RY, 0, 0, Math.PI, false); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(70,90,40,0.45)'; c.lineWidth = 1.5;
  for (let k = 1; k < 5; k++) { const f = k / 5; c.beginPath(); c.ellipse(g[0], g[1] - mh * f * 0.95, RX * (1 - f * 0.88), RY * (1 - f * 0.88), 0, 0.1, Math.PI - 0.1, false); c.stroke(); }
  baseZ += mh;
  drawBox(c, b.x, b.y, 0.5, 0.35, 10, '#a8a090', 0, 'stone');
  drawGableRoof(c, b.x, b.y, 0.5, 0.35, 10, 6, ROOFS.slate, '#a8a090', true);
  drawBox(c, b.x - 0.3, b.y, 0.3, 0.3, 22, '#a8a090', 0, 'stone');
  drawPyramid(c, b.x - 0.3, b.y, 0.3, 0.3, 22, 7, ROOFS.slate);
  baseZ -= mh;
}

// Wahrzeichen aus dem Blender-Baukasten je Ort (sonst nach der Art); Fahnen in der Farbe des Herrn
const STAETTE_LM = { london: 'white_tower', edinburgh: 'felsenburg', larochelle: 'hafenturm', regensburg: 'brueckturm', paris: 'louvre_bau', waterford: 'reginald', cashel: 'cashel' };
function landmarkStaette(b) {
  if (b.lm === 'tower' && b.grey && flemish(b)) return null;
  if (b.lm === 'tuchhalle' && flemish(b)) return null;
  const n = STAETTE_LM[b.site];
  if (n && (b.lm === 'tower' || b.lm === 'rundturm' || b.lm === 'rundturm_ir')) return n;
  return { tower: b.grey ? 'felsenburg' : 'white_tower', rundturm: b.scaffold ? 'louvre_bau' : 'reginald', rundturm_ir: 'rundturm_ir', tuchhalle: 'messehalle' }[b.lm] || null;
}
function drawLandmark(c, b) {
  const st = landmarkStaette(b), sv = siteOf(b);
  if (st) { const id = staettePick(st); if (id && p5(c, id, b.x, b.y, 1, false, (sv && siteColor(sv)) || '#a33b32')) { if (b.lm === 'tuchhalle') for (let k = 0; k < 3; k++) drawStall(c, { x: b.x - 1 + k, y: b.y + 1.5, color: ['#a33b32', '#3d6fa3', '#d6ad4c'][k] }); return null; } }
  switch (b.lm) {
    case 'kathedrale': return drawCathedral(c, b);
    case 'tower': if (b.grey && flemish(b) && drawGravensteen(c, b)) return null; return drawGreatKeep(c, b);
    case 'motte': return drawMotte(c, b);
    case 'rundturm': return drawRoundKeep(c, b);
    case 'rundturm_ir': return drawIrishRoundTower(c, b);
    case 'tuchhalle': if (flemish(b) && drawFlemishClothHall(c, b)) return null; return drawClothHall(c, b);
    case 'tor': return drawTor(c, b);
    default: return null;
  }
}

// Stonehenge: Ring aus Sarsensteinen mit Decksteinen, innen das Hufeisen der Trilithen
function drawStonehenge(c, b) {
  if (drawStaette(c, 'stonehenge', b.x, b.y)) return;
  const col = '#9d988c', items = [];
  const ring = 26, R = 1.25;
  for (let k = 0; k < ring; k++) {
    if (k === 7 || k === 19) continue;
    const a = (k / ring) * Math.PI * 2;
    items.push({ x: b.x + Math.cos(a) * R, y: b.y + Math.sin(a) * R * 1.0, h: 16, a, kind: 'stein', k });
  }
  for (let k = 0; k < 5; k++) {
    const a = Math.PI * 0.25 + (k - 2) * 0.62;
    items.push({ x: b.x + Math.cos(a) * 0.55, y: b.y + Math.sin(a) * 0.55, h: 21 + (k === 2 ? 4 : 0), a, kind: 'tri' });
  }
  items.push({ x: b.x - 0.9, y: b.y + 1.9, h: 4, kind: 'liegend' }, { x: b.x + 1.7, y: b.y + 0.6, h: 4, kind: 'liegend' });
  items.sort((p, q) => p.x + p.y - (q.x + q.y));
  drawShadow(c, b.x, b.y, 2.7, 2.7, 10, 0.12);
  for (const it of items) {
    if (it.kind === 'liegend') { drawBox(c, it.x, it.y, 0.55, 0.22, it.h, '#958f84', 0, 'stone'); continue; }
    drawBox(c, it.x, it.y, 0.17, 0.17, it.h, col, 0, 'stone');
    if (it.kind === 'tri') drawBox(c, it.x, it.y, 0.26, 0.26, 4, '#a7a296', it.h);
    else if (it.k % 2 === 0 && it.k < ring - 1) {
      const a2 = ((it.k + 1) / ring) * Math.PI * 2;
      const p = P(it.x, it.y, it.h + 2), q = P(b.x + Math.cos(a2) * R, b.y + Math.sin(a2) * R, it.h + 2);
      c.strokeStyle = shade(col, 1.05); c.lineWidth = 4; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke();
      c.strokeStyle = shade(col, 0.7); c.lineWidth = 1; c.beginPath(); c.moveTo(p[0], p[1] + 2); c.lineTo(q[0], q[1] + 2); c.stroke();
    }
  }
}

// Ein Stück verfallener Römermauer
function drawWallRuin(c, o) {
  const along = Math.abs(Math.cos(o.dir)) >= Math.abs(Math.sin(o.dir));
  // Gemalte Reste: Mauerstümpfe mit Efeu oder mit zerbrochenem Bogen, ab und zu ein Turmstumpf
  if (o.tower ? p5(c, 'burg_ruine_turm', o.x, o.y, 0.85) : p5(c, `burg_ruine_mauer_${(Math.floor(o.x * 3 + o.y * 7) & 1) + 1}${along ? '' : '_y'}`, o.x, o.y, 0.95)) return;
  const col = '#9e978a';
  if (o.tower) drawBox(c, o.x, o.y, 0.62, 0.62, o.h + 8, '#969083', 0, 'stone');
  drawBox(c, o.x, o.y, along ? 0.95 : 0.34, along ? 0.34 : 0.95, o.h, col, 0, 'stone');
  const [px, py] = P(o.x, o.y, o.h);
  c.fillStyle = shade(col, 0.8);
  c.fillRect(px - 3, py - 2, 3, 2); c.fillRect(px + 4, py - 1, 2, 1);
  if (objSeason() !== 3) { c.fillStyle = 'rgba(90,120,50,0.6)'; c.fillRect(px - 6, py + 1, 5, 2); }
}

function drawLonghall(c, b) {
  drawShadow(c, b.x, b.y, b.wx, b.wy, b.h + 18);
  // Gemaltes sächsisches Langhaus: Rotherwood mit seinem Schild über der Tür, die anderen Hallen in der Gegenansicht
  // (gespiegelt, damit der First längs liegt); sonst die Holzhalle aus Paket 5
  const rw = b.site === 'rotherwood', lh = rw ? 'langhaus_rotherwood' : 'langhaus';
  const yf = !rw && ART.york_langhalle ? yorkFit('langhalle', b.wx, b.wy, 1.2, 0.6) : null;
  if ((yf && p5(c, yorkId('langhalle'), b.x, b.y, yf.sc, yf.flip)) || p5(c, bauId(lh), b.x, b.y, b.wx / 3.3, !rw) || p5(c, 'burg_holzhalle', b.x, b.y, Math.min(b.wx / 2.3, b.wy / 1.05))) {
    if (darkness() > 0.2) addLight(b.x, b.y + b.wy / 2, 6, 40, 1);
    return;
  }
  drawBox(c, b.x, b.y, b.wx, b.wy, b.h, WALLS.wood, 0, 'plank');
  faceQuad(c, b.x, b.y, b.wx, b.wy, 'L', 0.42, 0.58, 0, 14, '#6a4c34');
  faceQuad(c, b.x, b.y, b.wx, b.wy, 'L', 0.45, 0.55, 0, 13, '#2e2016');
  c.fillStyle = '#c9a050';
  for (const u of [0.15, 0.3, 0.7, 0.85]) { const p = facePoint(b.x, b.y, b.wx, b.wy, 'L', u, b.h * 0.6); c.beginPath(); c.arc(p[0], p[1], 1.6, 0, Math.PI * 2); c.fill(); }
  drawGableRoof(c, b.x, b.y, b.wx, b.wy, b.h, 22, ROOFS.thatch, WALLS.wood, true);
  const [ex, ey] = P(b.x + b.wx / 2 + 0.1, b.y, b.h + 22);
  c.strokeStyle = '#4a3322'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(ex - 5, ey - 7); c.lineTo(ex, ey); c.lineTo(ex + 5, ey - 7); c.stroke();
  if (darkness() > 0.2) addLight(b.x, b.y + b.wy / 2, 6, 40, 1);
}

const CAMP_TENT = { '#6d6a4a': 1, '#7a6a4a': 1, '#8a7a5a': 1, '#6a5a3a': 1, '#5c6640': 1, '#d8ccb0': 1 };
// Zelte: an Lagerfeuern, bei den Waldleuten und in der Burgruine das Flickzelt, auf dem Markt und vor belagerten Städten das runde
// Prunkzelt in der Farbe des Zelts
// Lagerplatz (W3): Steinkreis für das Lagerfeuer, daneben ein Pflock mit einem Wimpel in deiner Farbe
function drawLagerMarke(c, m) {
  const t = performance.now() / 1000, col = playerColor();
  const [cx, cy] = P(m.x, m.y, 0);
  c.fillStyle = 'rgba(60,40,20,0.22)';
  c.beginPath(); c.ellipse(cx, cy, 9, 4.5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8d877c'; c.strokeStyle = '#4e4a43'; c.lineWidth = 0.6;
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2, sx = cx + Math.cos(a) * 7, sy = cy + Math.sin(a) * 3.5;
    c.beginPath(); c.ellipse(sx, sy, 1.7, 1.1, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  const [bx, by] = P(m.x + 0.9, m.y - 0.3, 0), [tx, ty] = P(m.x + 0.9, m.y - 0.3, 30);
  c.strokeStyle = '#5a3d22'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(bx, by); c.lineTo(tx, ty); c.stroke();
  const w = Math.sin(t * 3.1) * 1.6, w2 = Math.sin(t * 3.1 + 1.2) * 2.2;
  c.fillStyle = col; c.strokeStyle = shade(col, 0.6); c.lineWidth = 0.7;
  c.beginPath(); c.moveTo(tx, ty + 1);
  c.quadraticCurveTo(tx + 7, ty + 1 + w, tx + 15, ty + 4 + w2);
  c.quadraticCurveTo(tx + 7, ty + 7 + w, tx, ty + 9);
  c.closePath(); c.fill(); c.stroke();
}

function drawTent(c, b) {
  const camp = CAMP_TENT[b.color] || (b.site && String(b.site).startsWith('feuer'));
  const tn = camp ? 'zelt_lager' : 'zelt_markt';
  if (ART[`york_${tn}`]) {
    const f = yorkFit(tn, b.wx, b.wy, 1.25, 0.8);
    drawShadow(c, b.x, b.y, b.wx, b.wy, 16, 0.16);
    if (p5(c, yorkId(tn), b.x, b.y, f.sc, f.flip, camp ? null : b.color)) return;
  }
  const col = b.color || '#d8ccb0';
  drawShadow(c, b.x, b.y, b.wx, b.wy, 16, 0.16);
  drawGableRoof(c, b.x, b.y, b.wx, b.wy * 0.9, 0, 20, col, col, true, false);
  const s = [P(b.x - b.wx / 2 - 0.1, b.y + b.wy * 0.45 + 0.1, 0), P(b.x + b.wx / 2 + 0.1, b.y + b.wy * 0.45 + 0.1, 0), P(b.x + b.wx / 2 + 0.1, b.y, 20), P(b.x - b.wx / 2 - 0.1, b.y, 20)];
  c.strokeStyle = shade(col, 0.7); c.lineWidth = 1;
  c.beginPath();
  for (const f of [0.33, 0.66]) { const a = lerp2(s[0], s[1], f), d = lerp2(s[3], s[2], f); c.moveTo(a[0], a[1]); c.lineTo(d[0], d[1]); }
  c.stroke();
  const [px, py] = P(b.x + b.wx / 2 + 0.1, b.y, 20);
  c.strokeStyle = '#4a3322'; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 7); c.stroke();
  c.fillStyle = col === '#d8ccb0' ? '#9a3326' : shade(col, 1.2);
  c.beginPath(); c.moveTo(px, py - 7); c.lineTo(px + 6, py - 5.5); c.lineTo(px, py - 4); c.fill();
}

// ---------------------------------------------------------------- Schiffe aus dem Blender-Baukasten
// tools/schiffe_baukasten.py, gepackt mit tools/schiffe_packen.py: je Seegegend ein Handelsschiff, ein Kriegsschiff und
// ein Fischerboot in acht Richtungen (dirIndex des Bugs). Fußpunkt = Schiffsmitte auf der Wasserlinie. Magenta im Bild
// (Streifen im Segel, Wimpel, Schilde) trägt die Farbe des Herrn.
const SCHIFFE_P5 = {"andalus_fischer_d0":[27.33,49.4,0.3333],"andalus_fischer_d1":[13.33,51.77,0.3333],"andalus_fischer_d2":[28.33,50.63,0.3333],"andalus_fischer_d3":[36.33,47.33,0.3333],"andalus_fischer_d4":[27.33,43.13,0.3333],"andalus_fischer_d5":[13.0,45.07,0.3333],"andalus_fischer_d6":[29.0,42.67,0.3333],"andalus_fischer_d7":[38.0,45.33,0.3333],"andalus_handel_d0":[56.67,126.17,0.3333],"andalus_handel_d1":[23.0,131.4,0.3333],"andalus_handel_d2":[58.33,127.83,0.3333],"andalus_handel_d3":[78.33,118.47,0.3333],"andalus_handel_d4":[57.33,108.07,0.3333],"andalus_handel_d5":[25.33,110.33,0.3333],"andalus_handel_d6":[58.33,106.03,0.3333],"andalus_handel_d7":[79.0,115.8,0.3333],"andalus_krieg_d0":[64.67,108.37,0.3333],"andalus_krieg_d1":[30.67,115.4,0.3333],"andalus_krieg_d2":[64.33,109.83,0.3333],"andalus_krieg_d3":[84.0,94.87,0.3333],"andalus_krieg_d4":[63.33,80.17,0.3333],"andalus_krieg_d5":[31.0,85.13,0.3333],"andalus_krieg_d6":[65.0,79.83,0.3333],"andalus_krieg_d7":[90.67,92.77,0.3333],"atlantik_fischer_d0":[28.33,37.0,0.3333],"atlantik_fischer_d1":[15.33,36.27,0.3333],"atlantik_fischer_d2":[28.33,37.87,0.3333],"atlantik_fischer_d3":[36.0,41.73,0.3333],"atlantik_fischer_d4":[29.0,42.6,0.3333],"atlantik_fischer_d5":[18.67,43.73,0.3333],"atlantik_fischer_d6":[27.0,44.83,0.3333],"atlantik_fischer_d7":[35.0,41.13,0.3333],"atlantik_handel_d0":[53.0,81.67,0.3333],"atlantik_handel_d1":[34.67,81.4,0.3333],"atlantik_handel_d2":[52.67,84.93,0.3333],"atlantik_handel_d3":[69.67,86.47,0.3333],"atlantik_handel_d4":[56.0,80.67,0.3333],"atlantik_handel_d5":[37.67,80.47,0.3333],"atlantik_handel_d6":[54.0,87.23,0.3333],"atlantik_handel_d7":[69.67,85.83,0.3333],"atlantik_krieg_d0":[63.0,70.3,0.3333],"atlantik_krieg_d1":[34.0,69.17,0.3333],"atlantik_krieg_d2":[62.0,73.73,0.3333],"atlantik_krieg_d3":[83.33,76.27,0.3333],"atlantik_krieg_d4":[63.67,71.47,0.3333],"atlantik_krieg_d5":[36.33,71.87,0.3333],"atlantik_krieg_d6":[61.33,78.07,0.3333],"atlantik_krieg_d7":[83.0,75.77,0.3333],"keltisch_fischer_d0":[31.67,21.33,0.3333],"keltisch_fischer_d1":[17.67,26.0,0.3333],"keltisch_fischer_d2":[31.67,21.33,0.3333],"keltisch_fischer_d3":[38.67,11.0,0.3333],"keltisch_fischer_d4":[31.33,22.73,0.3333],"keltisch_fischer_d5":[17.67,27.83,0.3333],"keltisch_fischer_d6":[32.0,22.73,0.3333],"keltisch_fischer_d7":[39.0,11.0,0.3333],"keltisch_krieg_d0":[51.67,60.83,0.3333],"keltisch_krieg_d1":[29.67,60.93,0.3333],"keltisch_krieg_d2":[53.33,64.33,0.3333],"keltisch_krieg_d3":[71.67,66.83,0.3333],"keltisch_krieg_d4":[53.33,63.27,0.3333],"keltisch_krieg_d5":[32.33,63.6,0.3333],"keltisch_krieg_d6":[51.33,69.1,0.3333],"keltisch_krieg_d7":[71.33,66.63,0.3333],"mittelmeer_fischer_d0":[28.33,46.57,0.3333],"mittelmeer_fischer_d1":[14.33,48.63,0.3333],"mittelmeer_fischer_d2":[28.0,47.8,0.3333],"mittelmeer_fischer_d3":[34.67,44.7,0.3333],"mittelmeer_fischer_d4":[28.0,41.13,0.3333],"mittelmeer_fischer_d5":[14.0,43.47,0.3333],"mittelmeer_fischer_d6":[28.0,41.13,0.3333],"mittelmeer_fischer_d7":[36.67,43.03,0.3333],"mittelmeer_handel_d0":[62.0,135.57,0.3333],"mittelmeer_handel_d1":[27.67,140.1,0.3333],"mittelmeer_handel_d2":[63.0,137.57,0.3333],"mittelmeer_handel_d3":[80.33,129.5,0.3333],"mittelmeer_handel_d4":[62.0,121.23,0.3333],"mittelmeer_handel_d5":[27.0,124.97,0.3333],"mittelmeer_handel_d6":[63.0,119.93,0.3333],"mittelmeer_handel_d7":[85.67,126.9,0.3333],"mittelmeer_krieg_d0":[67.33,105.83,0.3333],"mittelmeer_krieg_d1":[29.33,113.3,0.3333],"mittelmeer_krieg_d2":[63.67,107.57,0.3333],"mittelmeer_krieg_d3":[85.0,91.9,0.3333],"mittelmeer_krieg_d4":[62.67,76.47,0.3333],"mittelmeer_krieg_d5":[29.67,81.73,0.3333],"mittelmeer_krieg_d6":[67.67,76.13,0.3333],"mittelmeer_krieg_d7":[94.33,89.83,0.3333],"nord_fischer_d0":[35.33,42.03,0.3333],"nord_fischer_d1":[22.0,41.67,0.3333],"nord_fischer_d2":[34.67,43.33,0.3333],"nord_fischer_d3":[41.67,47.4,0.3333],"nord_fischer_d4":[34.33,48.03,0.3333],"nord_fischer_d5":[21.33,49.37,0.3333],"nord_fischer_d6":[35.33,50.93,0.3333],"nord_fischer_d7":[41.67,46.87,0.3333],"nord_handel_d0":[64.0,99.17,0.3333],"nord_handel_d1":[41.67,100.2,0.3333],"nord_handel_d2":[63.67,101.67,0.3333],"nord_handel_d3":[79.33,103.37,0.3333],"nord_handel_d4":[66.33,98.07,0.3333],"nord_handel_d5":[43.33,98.07,0.3333],"nord_handel_d6":[62.33,104.6,0.3333],"nord_handel_d7":[80.67,103.17,0.3333],"nord_krieg_d0":[64.0,99.17,0.3333],"nord_krieg_d1":[42.33,100.2,0.3333],"nord_krieg_d2":[63.67,101.67,0.3333],"nord_krieg_d3":[80.0,103.37,0.3333],"nord_krieg_d4":[67.0,98.07,0.3333],"nord_krieg_d5":[43.67,98.07,0.3333],"nord_krieg_d6":[63.67,104.6,0.3333],"nord_krieg_d7":[80.67,103.17,0.3333],"skandinavien_fischer_d0":[27.0,26.2,0.3333],"skandinavien_fischer_d1":[17.0,30.97,0.3333],"skandinavien_fischer_d2":[27.33,26.2,0.3333],"skandinavien_fischer_d3":[35.33,15.6,0.3333],"skandinavien_fischer_d4":[27.0,27.53,0.3333],"skandinavien_fischer_d5":[17.33,32.33,0.3333],"skandinavien_fischer_d6":[27.67,27.2,0.3333],"skandinavien_fischer_d7":[35.33,15.6,0.3333],"skandinavien_handel_d0":[58.0,82.1,0.3333],"skandinavien_handel_d1":[36.67,81.87,0.3333],"skandinavien_handel_d2":[56.0,85.83,0.3333],"skandinavien_handel_d3":[72.0,87.33,0.3333],"skandinavien_handel_d4":[60.33,80.5,0.3333],"skandinavien_handel_d5":[39.33,80.27,0.3333],"skandinavien_handel_d6":[58.67,87.87,0.3333],"skandinavien_handel_d7":[71.67,86.87,0.3333],"skandinavien_krieg_d0":[65.0,70.3,0.3333],"skandinavien_krieg_d1":[37.33,69.5,0.3333],"skandinavien_krieg_d2":[63.67,75.5,0.3333],"skandinavien_krieg_d3":[88.0,77.03,0.3333],"skandinavien_krieg_d4":[65.33,69.93,0.3333],"skandinavien_krieg_d5":[39.33,71.3,0.3333],"skandinavien_krieg_d6":[65.0,78.0,0.3333],"skandinavien_krieg_d7":[91.0,76.57,0.3333]};
// Seegegend nach Reich: Kogge und Holk an Nord- und Ostsee (Vorgabe), Nef an der Atlantikküste, Langschiff und Knorr
// in Skandinavien, Birlinn und Currach in Schottland und Irland, Galeere und Lateinersegler im Mittelmeer, Qarib und
// Schini in al-Andalus und Portugal
const SEE_REICH = {
  en: 'atlantik', wa: 'atlantik', fr: 'atlantik', nd: 'atlantik', aq: 'atlantik', ka: 'atlantik', le: 'atlantik', na: 'atlantik',
  sc: 'keltisch', ir: 'keltisch', dk: 'skandinavien', se: 'skandinavien', no: 'skandinavien',
  it: 'mittelmeer', si: 'mittelmeer', ok: 'mittelmeer', ar: 'mittelmeer', ko: 'mittelmeer', an: 'andalus', pt: 'andalus',
};
const seeCache = new WeakMap(), seeBei = new Map();
function seeGegend(s) {
  if (!s) return 'nord';
  let g = seeCache.get(s);
  if (!g) { g = SEE_REICH[s.realm] || 'nord'; seeCache.set(s, g); }
  return g;
}
// Ohne eigenen Ort (Flusskähne, die eigene Kogge, der Burghafen): nach dem nächsten Ort, je 8 × 8 Felder gemerkt
function seeGegendBei(x, y) {
  const k = `${Math.floor(x / 8)},${Math.floor(y / 8)}`;
  let g = seeBei.get(k);
  if (!g) { g = seeGegend(kitNearSite(x, y)); seeBei.set(k, g); }
  return g;
}
// Bildname eines Schiffs (ohne „schiff_“); Irland und Schottland haben kein eigenes Handelsschiff, dort fährt die Nef
function schiffName(g, art, d) {
  if (g === 'keltisch' && art === 'handel') g = 'atlantik';
  const n = `${g}_${art}_d${d}`;
  return SCHIFFE_P5[n] ? n : null;
}
// Zeichnet das Schiff mit Bugwelle, wenn das Bild da ist (true). 'wait': Bild unterwegs, lieber nichts als den Ersatz.
function drawSchiff(c, n, x, y, ux, uy, sc, color, bob) {
  const id = `schiff_${n}`;
  if (!P5[id]) P5[id] = SCHIFFE_P5[n];
  if (!wantArt(id)) return artPending(id) ? 'wait' : false;
  const im = ART[id], a = P5[id], [wx, wy] = P(x, y, 0), [ex, ey] = P(x + ux, y + uy, 0);
  const len = Math.min(im.width, im.height * 2.2) * a[2] * sc * 0.36;
  c.fillStyle = 'rgba(235,245,250,0.28)';
  c.beginPath(); c.ellipse(wx, wy + 1, len, Math.max(3, len * 0.24), Math.atan2(ey - wy, ex - wx), 0, Math.PI * 2); c.fill();
  return p5(c, id, x, y, sc, false, color, bob);
}
// Art eines Schiffs am Liegeplatz nach dem Ort: in Burgen und Städten liegen auch Kriegsschiffe, in Dörfern meist
// Fischer, sonst Handelsschiffe (fest nach dem Liegeplatz)
function shipArt(b, s) {
  if (b.art) return b.art;
  const v = hash2(Math.round(b.x * 10), Math.round(b.y * 10), 23), t = s && s.type;
  if (t === 'burg') return v < 0.4 ? 'krieg' : 'handel';
  if (t === 'stadt') return v < 0.25 ? 'krieg' : 'handel';
  if (t === 'dorf') return v < 0.7 ? 'fischer' : 'handel';
  return v < 0.15 ? 'fischer' : 'handel';
}

// Deine eigene Kogge: ein langer Wimpel in deiner Farbe über dem Mast der gemalten Kogge
function shipFlag(c, kid, b, bob) {
  const a = P5[kid], im = ART[kid];
  if (!a || !im) return;
  const sc = 0.62, [px, py] = P(b.x, b.y, bob);
  const x = px - a[0] * sc + im.width * a[2] * sc * 0.5, y = py - a[1] * sc + 2, t = G.time * 3 + b.x;
  c.strokeStyle = '#3a2618'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(x, y + 8); c.lineTo(x, y - 12); c.stroke();
  c.fillStyle = b.color;
  c.beginPath(); c.moveTo(x, y - 12); c.quadraticCurveTo(x + 12, y - 12 + Math.sin(t) * 2.5, x + 24, y - 8 + Math.sin(t + 1) * 2); c.lineTo(x, y - 3); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(30,20,10,0.5)'; c.lineWidth = 0.8; c.stroke();
}

// Kogge am Liegeplatz: Rumpf längs zur Küste, Rahsegel mit Streifen, Wimpel im Wind
function drawShip(c, b) {
  const th = (b.dir || 0) + Math.PI / 2;
  const ux = Math.cos(th), uy = Math.sin(th), vx = -uy, vy = ux;
  const bob = Math.sin(G.time * 1.3 + b.x) * 1.2;
  // Schiff der Seegegend in der Farbe des Herrn
  const s = siteOf(b), g = b.gg || (s ? seeGegend(s) : seeGegendBei(b.x, b.y)), n = schiffName(g, shipArt(b, s), dirIndex(ux, uy));
  if (n) {
    const r = drawSchiff(c, n, b.x, b.y, ux, uy, b.sc || 1, b.color || (s && siteColor(s)) || '#a8382c', bob);
    if (r) return;
  }
  // Gemalte Kogge, je nach Richtung des Bugs (längs x nach rechts unten oder links oben, längs y nach links unten oder
  // rechts oben); Wellen an der Wasserlinie
  const kn = Math.abs(ux) >= Math.abs(uy) ? (ux > 0 ? 'kogge_x' : 'kogge_x_2') : (uy > 0 ? 'kogge_y' : 'kogge_y_2'), kid = thPick(kn);
  if (kid) {
    const [wx, wy] = P(b.x, b.y, 0);
    const k = b.sc || 1;
    c.fillStyle = 'rgba(235,245,250,0.3)'; c.beginPath(); c.ellipse(wx, wy + 2, 34 * k, 9 * k, 0, 0, Math.PI * 2); c.fill();
    if (p5(c, kid, b.x, b.y, 0.62 * k, false, '#a8382c', bob)) { if (b.color) shipFlag(c, kid, b, bob); return; }
  }
  const at = (a, w, z) => P(b.x + ux * a + vx * w, b.y + uy * a + vy * w, z + bob);
  // Wellen am Rumpf
  c.fillStyle = 'rgba(235,245,250,0.35)';
  c.beginPath(); const fw = at(1.1, 0, -1); c.ellipse(fw[0], fw[1], 9, 3, 0, 0, Math.PI * 2); c.fill();
  const outline = (z, k) => [at(1.15 * k, 0, z), at(0.7 * k, 0.36 * k, z), at(-0.75 * k, 0.36 * k, z), at(-1.0 * k, 0.2 * k, z), at(-1.0 * k, -0.2 * k, z), at(-0.75 * k, -0.36 * k, z), at(0.7 * k, -0.36 * k, z)];
  const low = outline(0, 0.82), deck = outline(9, 1);
  // Bordwand: zwischen Wasserlinie und Deck
  const side = [];
  for (const p of low) side.push(p);
  for (const p of deck) side.push(p);
  poly(c, hull(side), '#4e3423');
  c.strokeStyle = 'rgba(30,18,10,0.5)'; c.lineWidth = 1;
  c.beginPath(); for (let k = 0; k < low.length; k++) { const m = lerp2(low[k], deck[k], 0.5); if (k) c.lineTo(m[0], m[1]); else c.moveTo(m[0], m[1]); } c.closePath(); c.stroke();
  poly(c, deck, '#8a6440');
  // Achter- und Vorderkastell
  const castle = (a) => { const q = [at(a - 0.22, -0.3, 9), at(a + 0.22, -0.3, 9), at(a + 0.22, 0.3, 9), at(a - 0.22, 0.3, 9)]; const top = q.map((p) => [p[0], p[1] - 6]); poly(c, hull(q.concat(top)), '#6b4a2e'); poly(c, top, '#9a7350'); };
  castle(-0.72); castle(0.8);
  // Mast, Rah und Segel
  const foot = at(0.05, 0, 9), head = at(0.05, 0, 46);
  c.strokeStyle = '#3a2618'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(foot[0], foot[1]); c.lineTo(head[0], head[1]); c.stroke();
  const bl = Math.sin(G.time * 0.9 + b.y) * 1.5;
  const top = head[1] + 7, bot = head[1] + 30, half = 15;
  c.beginPath();
  c.moveTo(head[0] - half, top);
  c.lineTo(head[0] + half, top);
  c.quadraticCurveTo(head[0] + half + 3 + bl, (top + bot) / 2, head[0] + half - 1, bot);
  c.quadraticCurveTo(head[0], bot + 4 + bl, head[0] - half + 1, bot);
  c.quadraticCurveTo(head[0] - half - 3 + bl, (top + bot) / 2, head[0] - half, top);
  c.closePath();
  c.fillStyle = '#ece2c8'; c.fill();
  c.save(); c.clip();
  c.fillStyle = '#a8382c';
  for (let k = -half + 4; k < half; k += 10) c.fillRect(head[0] + k, top, 5, bot - top + 6);
  c.restore();
  c.strokeStyle = 'rgba(60,40,25,0.55)'; c.lineWidth = 1; c.stroke();
  c.strokeStyle = '#3a2618'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(head[0] - half - 2, top); c.lineTo(head[0] + half + 2, top); c.stroke();
  // Wimpel
  const t = G.time * 3 + b.x;
  c.fillStyle = '#d8b54a';
  c.beginPath(); c.moveTo(head[0], head[1]); c.lineTo(head[0] + 11, head[1] + 2 + Math.sin(t) * 1.5); c.lineTo(head[0], head[1] + 4); c.fill();
}

function drawStall(c, b) {
  // Flandern: Tuchstand mit Ballen und Bahnen, das Sonnendach in der Farbe des Stands
  if (ART.fl_tuchstand && flemish(b)) {
    const f = flFit('tuchstand', b.wx || 0.8, b.wy || 0.6, 1.1, 0.8);
    if (p5(c, flId('tuchstand'), b.x, b.y, f.sc, hash2(Math.round(b.x * 10), Math.round(b.y * 10), 13) < 0.5, b.color)) return;
  }
  // Gemalter Marktstand (Obst und Brot oder Tuch und Töpfe), das Sonnendach in der Farbe des Stands
  const sn = hash2(Math.round(b.x * 10), Math.round(b.y * 10), 11) < 0.5 ? 'marktstand_1' : 'marktstand_2';
  if (ART[`york_${sn}`]) {
    const f = yorkFit(sn, b.wx || 0.8, b.wy || 0.6, 1.2, 0.8);
    if (p5(c, yorkId(sn), b.x, b.y, f.sc, f.flip, b.color)) return;
  }
  const x0 = b.x - 0.4, x1 = b.x + 0.4, y0 = b.y - 0.3, y1 = b.y + 0.3;
  c.strokeStyle = '#5a4030'; c.lineWidth = 1.5;
  for (const [x, y] of [[x0, y1], [x1, y1], [x1, y0]]) { const [a, bb] = P(x, y, 0); c.beginPath(); c.moveTo(a, bb); c.lineTo(a, bb - 16); c.stroke(); }
  drawBox(c, b.x, b.y, 0.8, 0.5, 7, '#8a6a45', 0, 'plank');
  const goods = ['#d9b04a', '#c9483a', '#6f9b45', '#e8e0cc'];
  if (!abandonedId(b.site)) for (let k = 0; k < 4; k++) { const p = P(b.x - 0.28 + k * 0.18, b.y + 0.05, 7); c.fillStyle = goods[k]; c.beginPath(); c.arc(p[0], p[1] - 1.5, 1.8, 0, Math.PI * 2); c.fill(); }
  const col = winterize(b.color);
  poly(c, [P(x0, y0, 20), P(x1, y0, 20), P(x1, y1 + 0.1, 14), P(x0, y1 + 0.1, 14)], col);
  for (let k = 0; k < 4; k += 2) poly(c, [P(x0 + (k / 4) * 0.8, y0, 20), P(x0 + ((k + 1) / 4) * 0.8, y0, 20), P(x0 + ((k + 1) / 4) * 0.8, y1 + 0.1, 14), P(x0 + (k / 4) * 0.8, y1 + 0.1, 14)], 'rgba(255,255,255,0.35)');
  poly(c, [P(x0, y1 + 0.1, 14), P(x1, y1 + 0.1, 14), P(x1, y1 + 0.1, 11), P(x0, y1 + 0.1, 11)], shade(b.color, 0.8));
}

function drawWell(c, b) {
  // Ein Ziehbrunnen ist gut zwei Meter breit: rund ein Drittel Feld, ein Viertel so breit wie ein Haus
  if (ART.york_brunnen && p5(c, yorkId('brunnen'), b.x, b.y, 0.32 / YORK.brunnen[0] * 1.15)) return;
  drawBox(c, b.x, b.y, 0.6, 0.6, 7, '#8f897c', 0, 'stone');
  poly(c, [P(b.x - 0.22, b.y - 0.22, 7), P(b.x + 0.22, b.y - 0.22, 7), P(b.x + 0.22, b.y + 0.22, 7), P(b.x - 0.22, b.y + 0.22, 7)], '#2f4a5a');
  c.strokeStyle = '#5a4030'; c.lineWidth = 1.5;
  const [a1, b1] = P(b.x - 0.25, b.y + 0.25, 7), [a2, b2] = P(b.x + 0.25, b.y - 0.25, 7);
  c.beginPath(); c.moveTo(a1, b1); c.lineTo(a1, b1 - 13); c.moveTo(a2, b2); c.lineTo(a2, b2 - 13); c.stroke();
  drawGableRoof(c, b.x, b.y, 0.7, 0.7, 19, 5, ROOFS.wood, '#6e5236', true, false);
}

function drawFire(c, b) {
  const [x, y] = P(b.x, b.y, 0);
  // Steinring mit verkohlten Scheiten (gemalt), die Flammen zeichnet das Spiel darüber
  if (!(ART.york_feuerstelle && p5(c, yorkId('feuerstelle'), b.x, b.y, 0.95))) {
    c.fillStyle = '#6d665c';
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; c.beginPath(); c.ellipse(x + Math.cos(a) * 8, y + Math.sin(a) * 4, 2.2, 1.6, 0, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#4a3322';
    c.fillRect(x - 7, y - 2, 14, 3);
  }
  // Glut unter den Flammen, darüber Teilchenflammen wie beim Hausbrand, nur kleiner
  const gl = 0.75 + Math.sin(uhr() * 7 + b.x) * 0.12;
  c.fillStyle = `rgba(255,120,40,${0.55 * gl})`; c.beginPath(); c.ellipse(x, y - 0.5, 5.5, 2.2, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = `rgba(255,214,110,${0.7 * gl})`; c.beginPath(); c.ellipse(x, y - 0.8, 2.8, 1.1, 0, 0, Math.PI * 2); c.fill();
  feuerMalen(c, b, [[x - 2, y - 1], [x + 2, y - 1], [x, y - 1.5]], 0.25, 4.6, 34, 'hell');
  if (b.camp) addLight(b.x, b.y, 6, 34, 0.85); else addLight(b.x, b.y, 6, 60, 1.3);
  b.smoke = [x, y - 14];
}

function drawFence(c, b) {
  if (drawStaette(c, 'pferchzaun', b.x, b.y)) return;
  c.strokeStyle = '#6e5236'; c.lineWidth = 1.6;
  const n = Math.round((b.x2 - b.x1) / 0.5);
  for (let k = 0; k <= n; k++) {
    const [x, y] = P(b.x1 + k * 0.5, b.y, 0);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 9); c.stroke();
  }
  const [a, bb] = P(b.x1, b.y, 7), [d, e] = P(b.x2, b.y, 7);
  c.beginPath(); c.moveTo(a, bb); c.lineTo(d, e); c.moveTo(a, bb + 4); c.lineTo(d, e + 4); c.stroke();
}

// Rundholz-Stapel: unten drei Stämme, darüber zwei, ganz oben einer (mehr als sechs: ein zweiter Stapel daneben).
// Jeder Stamm ist etwas anders lang, dick und versetzt, hat Rinde mit Licht oben und Schatten unten, ein paar
// Risse und Astlöcher und an der sichtbaren Stirnseite helles Hirnholz mit Jahresringen und dunklem Rindenrand.
const LOG_ROWS = [[0, 0.2, 0.4], [0.1, 0.3], [0.2]];
function drawLogs(c, x, y, n) {
  let k = 0;
  for (let st = 0; k < n; st++) {
    const sy = y + st * 0.62;
    for (let row = 0; row < LOG_ROWS.length && k < n; row++) {
      for (const oy of LOG_ROWS[row]) { if (k >= n) break; drawStamm(c, x, sy + oy, row, Math.round(x * 37 + y * 91) + k * 13); k++; }
    }
  }
}
function drawStamm(c, x, y, row, seed) {
  const h1 = hash2(seed, 1, 71), h2 = hash2(seed, 2, 71), h3 = hash2(seed, 3, 71);
  const r = 2.1 + h1 * 0.8;                                  // Halbmesser in Bildpunkten
  const rw = r / HW;                                         // derselbe Halbmesser quer in Feldern
  const len = 0.9 + h2 * 0.2, off = (h3 - 0.5) * 0.14;
  const x0 = x - len / 2 + off, x1 = x + len / 2 + off;
  const zc = r + row * r * 1.75;                             // liegt auf der Reihe darunter
  const A = P(x0, y, zc), B = P(x1, y, zc);
  const bark = winterize('#5b432d');
  // Körper: dunkle Unterseite, Rinde, helle Oberkante (wo das Licht von oben fällt)
  c.lineCap = 'butt';
  c.strokeStyle = shade('#5b432d', 0.62); c.lineWidth = r * 2.5;
  c.beginPath(); c.moveTo(A[0], A[1] + 0.4); c.lineTo(B[0], B[1] + 0.4); c.stroke();
  c.strokeStyle = bark; c.lineWidth = r * 2.0;
  c.beginPath(); c.moveTo(A[0], A[1] - 0.3); c.lineTo(B[0], B[1] - 0.3); c.stroke();
  c.strokeStyle = winterize('#86684a'); c.lineWidth = r * 0.8;
  c.beginPath(); c.moveTo(A[0], A[1] - r * 0.85); c.lineTo(B[0], B[1] - r * 0.85); c.stroke();
  // Rindenrisse längs und zwei Astlöcher
  c.strokeStyle = 'rgba(35,24,14,0.55)'; c.lineWidth = 0.5;
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    const t0 = hash2(seed, 10 + i, 33) * 0.7, t1 = t0 + 0.12 + hash2(seed, 20 + i, 33) * 0.18, dv = (hash2(seed, 30 + i, 33) - 0.5) * r * 1.4;
    c.moveTo(A[0] + (B[0] - A[0]) * t0, A[1] + (B[1] - A[1]) * t0 + dv); c.lineTo(A[0] + (B[0] - A[0]) * t1, A[1] + (B[1] - A[1]) * t1 + dv);
  }
  c.stroke();
  c.fillStyle = 'rgba(40,27,16,0.7)';
  for (let i = 0; i < 2; i++) {
    const t = 0.2 + hash2(seed, 40 + i, 33) * 0.55, dv = (hash2(seed, 50 + i, 33) - 0.6) * r;
    c.beginPath(); c.ellipse(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t + dv, 0.9, 0.6, 0, 0, Math.PI * 2); c.fill();
  }
  // Stirnseite am vorderen Ende: Querschnitt in der y-z-Ebene, also schräg gestellt
  const ring = (f) => { c.beginPath(); for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2, q = P(x1, y + rw * f * Math.cos(a), zc + r * f * Math.sin(a)); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath(); };
  ring(1.12); c.fillStyle = shade('#5b432d', 0.8); c.fill();
  ring(0.92); c.fillStyle = winterize('#d4b07e'); c.fill();
  c.strokeStyle = 'rgba(150,110,62,0.85)'; c.lineWidth = 0.45;
  ring(0.62); c.stroke(); ring(0.33); c.stroke();
  // Trockenriss vom Kern nach außen
  const m = P(x1, y, zc), e = P(x1, y + rw * 0.8 * Math.cos(h1 * 6), zc + r * 0.8 * Math.sin(h1 * 6));
  c.strokeStyle = 'rgba(90,60,30,0.7)'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(m[0], m[1]); c.lineTo(e[0], e[1]); c.stroke();
}

function drawStones(c, x, y, n) {
  for (let k = 0; k < n; k++) {
    const ox = (k % 3) * 0.3 - 0.3, oy = (Math.floor(k / 3) % 2) * 0.3 - 0.15, z = Math.floor(k / 6) * 6;
    drawBox(c, x + ox, y + oy, 0.26, 0.26, 6, '#a29d90', z);
  }
}

// Straßenbautrupp (strassen.js bautruppen): tagsüber hacken Fronbauern den Weg auf, Steinsetzer klopfen Kies oder
// Pflaster fest, ein Vorarbeiter mit Messstab schaut zu; dahinter Karren und Baustoff, vorn bei einer neuen Straße die
// Pflöcke der Absteckung. Nachts lagert der Trupp mit Zelt und Feuer am Weg.
const TRUPP_KITTEL = ['#8a6e4b', '#7d6a55', '#9a8461', '#6f7a55', '#94704a', '#a8946a'];
function drawPflock(c, x, y, nx, ny) {
  const [px, py] = P(x, y, 0), [qx, qy] = P(x, y, 9);
  c.strokeStyle = '#5a4128'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(px, py); c.lineTo(qx, qy); c.stroke();
  c.fillStyle = '#d8d0bc'; c.fillRect(qx - 1, qy, 2.4, 2.2);
  // Schnur zum nächsten Pflock
  if (nx != null) { const [rx, ry] = P(nx, ny, 7); c.strokeStyle = 'rgba(232,224,200,0.75)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(qx, qy + 2); c.lineTo(rx, ry); c.stroke(); }
}
function drawKieshaufen(c, x, y) {
  const [px, py] = P(x, y, 0);
  c.fillStyle = 'rgba(25,35,15,0.2)'; c.beginPath(); c.ellipse(px + 2, py + 1, 13, 5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8d8676'; c.beginPath(); c.moveTo(px - 12, py); c.quadraticCurveTo(px - 2, py - 13, px + 12, py); c.closePath(); c.fill();
  c.fillStyle = '#aaa393'; c.beginPath(); c.moveTo(px - 7, py - 3); c.quadraticCurveTo(px - 2, py - 11, px + 4, py - 5); c.closePath(); c.fill();
  c.fillStyle = '#6e685c';
  for (let k = 0; k < 9; k++) { const a = hash2(Math.round(x * 10), k, 51), b2 = hash2(Math.round(y * 10), k, 77); c.fillRect(px - 9 + a * 18, py - 1 - b2 * 8 * (1 - Math.abs(a - 0.5) * 1.6), 1.2, 1.2); }
}
// Ein trockener Platz nahe (x, y) für Lager, Karren und Baustoff des Bautrupps: nicht im Fluss, nicht in der Furt und
// nicht auf der Brücke, mit etwas Abstand zum Ufer (der Uferrand ist schon halb Wasser). Arbeiter dürfen auf die fertigen
// Brückenfelder (brueckeOk), aber nicht in die Furt. Ringweise gesucht; nichts gefunden → null (dann weglassen).
function trockenBei(x, y, brueckeOk = false, r = 3) {
  const W = G.world;
  if (!W) return [x, y];
  const N = W.N, rand = brueckeOk ? 0 : 0.45;
  const nassAt = (px, py) => {
    const i = Math.floor(py) * N + Math.floor(px), t = W.tiles[i];
    return t === T.WATER || (t === T.BRIDGE && (!brueckeOk || !!(W.ford && W.ford[i])));
  };
  const nass = (px, py) => nassAt(px, py) || (rand > 0 && (nassAt(px + rand, py) || nassAt(px - rand, py) || nassAt(px, py + rand) || nassAt(px, py - rand)));
  if (!nass(x, y)) return [x, y];
  for (let rr = 0.5; rr <= r; rr += 0.5) {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4, px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (!nass(px, py)) return [px, py];
    }
  }
  return null;
}
function bautruppParts(b) {
  const out = [], add = (x, y, f, dd = 0) => out.push({ x, y, d: x + y + dd, z: zAt(x, y), f });
  const sx = -b.dy, sy = b.dx, at = (along, side) => [b.x + b.dx * along + sx * side, b.y + b.dy * along + sy * side];
  // Karren und Baustoff stehen hinter dem Trupp am Wegrand, an der Furt oder Brücke auf dem trockenen Ufer
  const hk = trockenBei(b.hinten.x + sx * 0.75, b.hinten.y + sy * 0.75);
  if (hk) { const [hx, hy] = hk; add(hx, hy, (c) => drawProp(c, { prop: 'karren', x: hx, y: hy, v: b.seed % 2 ? 0.9 : 0.1 })); }
  const mk = trockenBei(b.hinten.x - sx * 0.8 + b.dx * 0.4, b.hinten.y - sy * 0.8 + b.dy * 0.4);
  if (mk) {
    const [mx, my] = mk;
    if (b.stufe >= 3) add(mx, my, (c) => drawStones(c, mx, my, 8));
    else if (b.stufe === 2) add(mx, my, (c) => drawKieshaufen(c, mx, my));
    else add(mx, my, (c) => drawLogs(c, mx, my, 4));
  }
  // Absteckung vor einer neuen Straße (im Fluss und in der Furt steckt keiner Pflöcke)
  const W = G.world, imWasser = (x, y) => { if (!W) return false; const i = Math.floor(y) * W.N + Math.floor(x); return W.tiles[i] === T.WATER || (W.tiles[i] === T.BRIDGE && !!(W.ford && W.ford[i])); };
  for (let k = 0; k < b.vorn.length; k++) {
    const p = b.vorn[k], q = b.vorn[k + 1];
    for (const sd of [-0.5, 0.5]) {
      const x = p.x + sx * sd, y = p.y + sy * sd, n = q && !imWasser(q.x + sx * sd, q.y + sy * sd) ? [q.x + sx * sd, q.y + sy * sd] : [null, null];
      if (imWasser(x, y)) continue;
      add(x, y, (c) => drawPflock(c, x, y, n[0], n[1]));
    }
  }
  if (b.nacht) {
    // Nachtlager: Zelt und Feuer neben dem Weg, immer an Land
    const tk = trockenBei(...at(-0.3, 1.25)), fk = trockenBei(...at(0.5, 0.95));
    if (tk) { const [tx, ty] = tk; add(tx, ty, (c) => drawTent(c, { x: tx, y: ty, wx: 0.85, wy: 0.85, site: 'feuer_trupp' })); }
    if (fk) {
      const [fx, fy] = fk;
      add(fx, fy, (c) => drawFire(c, { x: fx, y: fy, camp: true }));
      const wk = trockenBei(fx + sx * 0.6 - b.dx * 0.3, fy + sy * 0.6 - b.dy * 0.3);
      if (wk) { const [wx, wy] = wk; add(wx, wy, (c) => drawWorker(c, wx, wy, null, b.seed, { col: TRUPP_KITTEL[b.seed % 6], speed: 0.6, role: 'bauer', dir: [fx - wx, fy - wy] })); }
    }
    return out;
  }
  // Arbeiter: beim Pflaster mehr Steinsetzer mit Hämmern, beim Kies und neuen Wegen mehr Hacken
  const tools = b.stufe >= 3 ? ['hammer', 'hacke', 'hammer', 'hammer', 'hacke'] : b.stufe === 2 ? ['hacke', 'hammer', 'hacke', 'hacke'] : b.neu ? ['hacke', 'axt', 'hacke', 'hammer'] : ['hacke', 'hacke', 'hammer'];
  tools.forEach((t, k) => {
    const along = 0.45 - k * 0.38, side = (k % 2 ? 1 : -1) * (0.22 + (k % 3) * 0.08), pk = trockenBei(...at(along, side), true, 1.5);
    if (!pk) return;
    const [x, y] = pk;
    const snd = t === 'hammer' ? (b.stufe >= 2 ? 'meissel' : undefined) : t === 'hacke' ? 'stein' : undefined;
    add(x, y, (c) => drawWorker(c, x, y, t, b.seed * 0.7 + k * 1.9, { col: TRUPP_KITTEL[(b.seed + k) % 6], speed: 2.6 + (k % 3) * 0.5, dir: [b.dx, b.dy], sound: snd }));
  });
  // Vorarbeiter mit Messstab am Rand
  const vk = trockenBei(...at(0.1, 1.0));
  if (!vk) return out;
  const [vx, vy] = vk;
  add(vx, vy, (c) => drawWorker(c, vx, vy, null, b.seed + 0.4, { col: '#5d4a3a', hat: '#4a3a2a', speed: 0.8, role: 'hirte', staff: true, dir: [-sx, -sy] }));
  return out;
}

// Kleinkram aus York: Fässer, Heuhaufen, Karren, Kisten, Sitzstamm, Kohlenmeiler; gespiegelt nach Zufall des Ortes
const PROP_YORK = { fass: ['fass', 1], heu: ['heu', 1], karren: ['karren', 1], kisten: ['kisten', 1], sitzstamm: ['sitzstamm', 1], meiler: ['kohlenmeiler', 1] };
// Bild, Maßstab, Schattengröße, ohne Ersatzzeichnung (nur gemalt)
const PROP_ORT = { erzhaufen: ['erzhaufen', 0.7, 1, false], baumstumpf_axt: ['baumstumpf_axt', 0.9, 0.8, true], wegschrein: ['wegschrein', 1, 0.7, true], steinkreuz: ['steinkreuz', 1, 0.7, true], votivbaum: ['votivbaum', 1, 2.2, true] };
function drawProp(c, b) {
  const fp = ART.fl_wollballen && flProp(b);
  if (fp) {
    const [px, pyy] = P(b.x, b.y, 0);
    c.fillStyle = 'rgba(25,35,15,0.18)'; c.beginPath(); c.ellipse(px + 2, pyy, 11, 4.2, 0, 0, Math.PI * 2); c.fill();
    if (p5(c, flId(fp[0]), b.x, b.y, fp[1], (b.v || 0) > 0.5)) return;
  }
  const py = PROP_YORK[b.prop];
  if (py && ART[`york_${py[0]}`]) {
    const [px, pyy] = P(b.x, b.y, 0);
    c.fillStyle = 'rgba(25,35,15,0.18)'; c.beginPath(); c.ellipse(px + 2, pyy, 9, 3.6, 0, 0, Math.PI * 2); c.fill();
    if (p5(c, yorkId(py[0]), b.x, b.y, py[1], (b.v || 0) > 0.5)) {
      if (b.prop === 'meiler' && Math.random() < 0.08) smokeEmit(px + 2, pyy - 20, 0.6);
      return;
    }
  }
  // Gemalte Einzelstücke aus dem Paket Orte: Erzhaufen, Baumstumpf mit Axt, Wegschrein, Steinkreuz, Votivbaum
  const po = PROP_ORT[b.prop];
  if (po) {
    const id = ortPick(po[0]);
    if (id) {
      const [px, pyy] = P(b.x, b.y, 0);
      c.fillStyle = 'rgba(25,35,15,0.18)'; c.beginPath(); c.ellipse(px + 2, pyy, 10 * po[2], 4 * po[2], 0, 0, Math.PI * 2); c.fill();
      p5(c, id, b.x, b.y, po[1], (b.v || 0) > 0.5);
      if (b.prop === 'erzhaufen' && b.ore === 'silber' && Math.sin(G.time * 3 + b.x) > 0.9) { c.fillStyle = '#ffffff'; c.fillRect(px - 2, pyy - 12, 2, 2); }
      return;
    }
    if (po[3]) return;
  }
  const [x, y] = P(b.x, b.y, 0);
  const winter = objSeason() === 3;
  c.fillStyle = 'rgba(25,35,15,0.2)';
  c.beginPath(); c.ellipse(x + 3, y, 8, 3.5, 0, 0, Math.PI * 2); c.fill();
  switch (b.prop) {
    case 'sitzstamm': {
      drawBox(c, b.x, b.y, 0.75, 0.2, 3.5, '#6e5034');
      const [ex, ey] = P(b.x + 0.37, b.y, 1.8);
      c.fillStyle = '#c9a274'; c.beginPath(); c.ellipse(ex, ey, 1.6, 2, 0, 0, Math.PI * 2); c.fill();
      if (winter) { const [sx, sy] = P(b.x, b.y, 3.6); c.fillStyle = '#eef2f2'; c.fillRect(sx - 8, sy - 1, 14, 1.5); }
      break;
    }
    case 'meiler': {
      // Kohlenmeiler: mit Erde bedeckter Holzhaufen, der leise qualmt
      const [mx, my] = P(b.x, b.y, 0);
      c.fillStyle = '#4a3a2a'; c.beginPath(); c.ellipse(mx, my - 4, 18, 9, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#5e4a34'; c.beginPath(); c.ellipse(mx, my - 4, 18, 13, 0, Math.PI, 0); c.fill();
      c.fillStyle = '#3a2e22'; for (let k = 0; k < 5; k++) c.fillRect(mx - 12 + k * 5, my - 9 - (k % 2) * 4, 3, 2);
      if (Math.random() < 0.08) smokeEmit(mx + 2, my - 16, 0.6);
      break;
    }
    case 'wildbret': {
      // Erlegter Hirsch am Dreibein
      c.strokeStyle = '#5a3d26'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(x - 6, y); c.lineTo(x, y - 18); c.lineTo(x + 6, y); c.moveTo(x, y - 18); c.lineTo(x + 2, y + 2); c.stroke();
      c.fillStyle = '#8a5a34'; c.beginPath(); c.ellipse(x, y - 10, 3, 6.5, 0, 0, Math.PI * 2); c.fill();
      break;
    }
    case 'erzhaufen': {
      const col = { eisen: '#8a4a32', blei: '#6f7580', zinn: '#9aa0a6', silber: '#b4b8c0' }[b.ore] || '#8a4a32';
      for (let k = 0; k < 14; k++) {
        const ox = ((k * 37) % 17) - 8, oy = ((k * 13) % 7) - 3, h = 3 + (k % 4);
        c.fillStyle = k % 3 ? col : shade(col, 0.75);
        c.beginPath(); c.ellipse(x + ox, y + oy - h * (k < 5 ? 1.4 : 0.6), 3, 2.2, 0, 0, Math.PI * 2); c.fill();
      }
      if (b.ore === 'silber' && Math.sin(G.time * 3 + b.x) > 0.9) { c.fillStyle = '#ffffff'; c.fillRect(x - 2, y - 9, 2, 2); }
      break;
    }
    case 'fass': {
      for (let k = 0; k < (b.v > 0.5 ? 2 : 1); k++) {
        const bx = x - k * 7, by = y - k * 2;
        c.fillStyle = '#7a5232'; c.fillRect(bx - 3.5, by - 9, 7, 9);
        c.fillStyle = '#5a3d26'; c.fillRect(bx - 3.5, by - 7, 7, 1); c.fillRect(bx - 3.5, by - 3, 7, 1);
        c.fillStyle = winter ? '#eef2f2' : '#9a7048'; c.beginPath(); c.ellipse(bx, by - 9, 3.5, 1.4, 0, 0, Math.PI * 2); c.fill();
        c.strokeStyle = OUTLINE; c.lineWidth = 0.7; c.strokeRect(bx - 3.5, by - 9, 7, 9);
      }
      break;
    }
    case 'heu': {
      c.fillStyle = winter ? '#e9ece6' : '#d8b452';
      c.beginPath(); c.ellipse(x, y - 5, 8, 7, 0, Math.PI, 0); c.lineTo(x + 8, y); c.lineTo(x - 8, y); c.fill();
      c.strokeStyle = winter ? '#c8ccc6' : '#a8852e'; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(x - 6, y - 4); c.lineTo(x - 2, y - 10); c.moveTo(x, y - 2); c.lineTo(x + 3, y - 10); c.moveTo(x + 5, y - 2); c.lineTo(x + 6, y - 7); c.stroke();
      break;
    }
    case 'holzstapel': {
      const im = ART.holzstapel;
      if (im) { const k = TREE_K * (0.8 + b.v * 0.3); c.drawImage(im, x - im.width * k / 2, y - im.height * k * 0.86, im.width * k, im.height * k); }
      else drawLogs(c, b.x, b.y - 0.2, 3 + Math.floor(b.v * 3));
      break;
    }
    case 'karren': {
      drawBox(c, b.x, b.y, 0.6, 0.34, 5, '#8a6440', 4, 'plank');
      const w1 = P(b.x - 0.05, b.y + 0.2, 4), w2 = P(b.x + 0.32, b.y - 0.05, 4);
      c.fillStyle = '#4a3322';
      c.beginPath(); c.ellipse(w1[0], w1[1], 3, 4, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(w2[0], w2[1], 2.5, 3.6, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#6a4c34'; c.lineWidth = 1.4;
      const a = P(b.x - 0.3, b.y + 0.05, 6), d = P(b.x - 0.75, b.y + 0.25, 3);
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(d[0], d[1]); c.stroke();
      if (!winter) { const l = P(b.x, b.y, 11); c.fillStyle = '#d8b452'; c.beginPath(); c.ellipse(l[0], l[1], 6, 3, 0, 0, Math.PI * 2); c.fill(); }
      break;
    }
    case 'amboss': {
      drawAnvil(c, b.x, b.y, true);
      drawBox(c, b.x - 0.35, b.y - 0.2, 0.3, 0.3, 9, '#5a4a3a', 0, 'stone');
      break;
    }
    case 'beet': {
      // Gemalte Beete (Gemüse oder Blumen) von Frühling bis Herbst, im Winter das kahle gezeichnete Beet
      const im = seasonIndex() < 3 ? ART[['beet', 'beet_2', 'beet_blumen', 'beet_blumen_2'][Math.floor(b.v * 4) % 4]] : null;
      if (im) {
        // Fußpunkt ist die Mitte der Grundfläche des Hochbeets (55 % der Bildhöhe, bisher 70 %: das Beet schwebte), darunter
        // ein weicher Schatten nach hinten links, damit es auf dem Boden steht
        const k = TREE_K * 0.95;
        c.fillStyle = 'rgba(30,24,12,0.22)';
        poly(c, [P(b.x - 0.4, b.y - 0.14), P(b.x + 0.46, b.y - 0.14), P(b.x + 0.46, b.y + 0.22), P(b.x - 0.4, b.y + 0.22)], c.fillStyle);
        c.drawImage(im, x - im.width * k / 2, y - im.height * k * 0.55, im.width * k, im.height * k);
        break;
      }
      poly(c, [P(b.x - 0.3, b.y - 0.25), P(b.x + 0.3, b.y - 0.25), P(b.x + 0.3, b.y + 0.25), P(b.x - 0.3, b.y + 0.25)], winter ? '#e2e6e4' : '#6b4a2e');
      if (seasonIndex() < 3) {
        const cols = seasonIndex() === 2 ? ['#c97a2a', '#7a8a3a'] : ['#5f9a3a', '#e05a4e', '#f2d65a', '#5f9a3a'];
        for (let k = 0; k < 8; k++) { const p = P(b.x - 0.22 + (k % 4) * 0.15, b.y - 0.12 + Math.floor(k / 4) * 0.24); c.fillStyle = cols[k % cols.length]; c.fillRect(p[0] - 1.2, p[1] - 3, 2.4, 2.6); }
      }
      break;
    }
    default: break;
  }
}

// Stangengerüst aus Blender (tools/baustelle_baukasten.py): Gerüstfelder je ein halbes Feld vor den beiden sichtbaren
// Wänden (vor der +y-Seite längs x, vor der +x-Seite längs y), am Ende ein einzelner Standbaum; die Felder stehen
// GERUEST_T vor der Wand. art: n (zwei Lagen) oder h (drei Lagen); sehr hohe Gerüste zweimal übereinander.
const GERUEST_B = 0.5, GERUEST_T = 0.85 / 3.3;
// Lage der Teile für das Rechteck x0..x1, y0..y1 (Wände); seiten: 'xy', nur 'x' (vor der +y-Wand) oder nur 'y'.
// Je Teil: Art (x, y, pfosten), Ursprung des Bilds, Mitte (für die Tiefe)
function geruestLage(x0, y0, x1, y1, seiten = 'xy') {
  const t = GERUEST_T, b = GERUEST_B, xc = x1 + t, yc = y1 + t, out = [];
  if (seiten.includes('x')) {
    const xe = seiten === 'x' ? x1 : xc, n = Math.max(1, Math.ceil((xe - x0) / b - 0.05));
    for (let k = 0; k < n; k++) { const x = xe - (k + 1) * b; out.push({ k: 'x', x, y: y1, mx: x + b / 2, my: y1 + t / 2 }); }
    if (seiten === 'x') out.push({ k: 'pfosten', x: xe, y: y1, mx: xe, my: y1 + t });
  }
  if (seiten.includes('y')) {
    const ys = seiten === 'y' ? y1 : yc, m = Math.max(1, Math.ceil((ys - y0) / b - 0.05));
    for (let k = 0; k < m; k++) { const y = ys - k * b; out.push({ k: 'y', x: x1, y, mx: x1 + t / 2, my: y - b / 2 }); }
    const ye = ys - m * b; out.push({ k: 'pfosten', x: x1 + t, y: ye - t, mx: x1 + t, my: ye });
  }
  return out.sort((a, q) => a.mx + a.my - q.mx - q.my);
}
const geruestArt = (h) => (h > 48 ? 'h' : 'n');
const geruestLagen = (h) => (h > 84 ? [0, 57] : [0]);
// Ganzes Gerüst in einem Zug (an einem Gebäude, das selbst schon in einem Stück gezeichnet wird); false, solange die
// Bilder fehlen
function drawGeruest(c, x0, y0, x1, y1, h, seiten = 'xy') {
  const art = geruestArt(h), ids = {};
  for (const k of ['x', 'y', 'pfosten']) if (seiten.includes(k) || k === 'pfosten') { ids[k] = eigenLoose(`geruest_${k}_${art}`); if (!ids[k]) return false; }
  const teile = geruestLage(x0, y0, x1, y1, seiten);
  for (const z of geruestLagen(h)) for (const q of teile) p5(c, ids[q.k], q.x, q.y, 1, false, null, z);
  return true;
}
// Gerüst als einzelne Teile in die Tiefensortierung (Burg: Arbeiter stehen davor und dahinter)
function addGeruest(add, x0, y0, x1, y1, h, seiten = 'xy') {
  const art = geruestArt(h), lagen = geruestLagen(h);
  for (const q of geruestLage(x0, y0, x1, y1, seiten)) add(q.mx, q.my, (c) => { const id = eigenLoose(`geruest_${q.k}_${art}`); if (id) for (const z of lagen) p5(c, id, q.x, q.y, 1, false, null, z); });
}
function drawScaffold(c, x, y, wx, wy, h) {
  drawScaffoldPoles(c, x, y, wx, wy, h);
  // gemalte Steinquader aus Paket 6, sonst gezeichnete Blöcke
  const st = eigenLoose(hash2(Math.round(x * 4), Math.round(y * 4), 5) < 0.5 ? 'steinquader_1' : 'steinquader_2');
  if (st) p5(c, st, x - wx / 2 - 0.35, y + 0.25, 0.85);
  else drawStones(c, x - wx / 2 - 0.4, y + 0.2, 4);
}
function drawScaffoldPoles(c, x, y, wx, wy, h) {
  // Die Aufrufer geben die Wand mit etwas Rand; das Blender-Gerüst steht selbst schon vor der Wand
  const ix = Math.min(0.12, wx * 0.2), iy = Math.min(0.12, wy * 0.2);
  if (drawGeruest(c, x - wx / 2 + ix, y - wy / 2 + iy, x + wx / 2 - ix, y + wy / 2 - iy, h)) return;
  c.strokeStyle = '#8a6a40'; c.lineWidth = 1.4;
  const corners = [[x - wx / 2, y + wy / 2], [x + wx / 2, y + wy / 2], [x + wx / 2, y - wy / 2]];
  for (const [cx, cy] of corners) { const [a, b] = P(cx, cy, 0); c.beginPath(); c.moveTo(a, b); c.lineTo(a, b - h); c.stroke(); }
  for (const z of [h * 0.4, h * 0.8]) {
    const [a, b] = P(corners[0][0], corners[0][1], z), [d, e] = P(corners[1][0], corners[1][1], z), [f, g] = P(corners[2][0], corners[2][1], z);
    c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.lineTo(f, g); c.stroke();
  }
  // Laufbretter auf halber und voller Höhe
  c.strokeStyle = '#6e5236'; c.lineWidth = 2.2;
  for (const z of [h * 0.4, h * 0.8]) {
    const [a, b] = P(corners[0][0], corners[0][1], z), [d, e] = P(corners[1][0], corners[1][1], z), [f, g] = P(corners[2][0], corners[2][1], z);
    c.beginPath(); c.moveTo(a, b + 1.5); c.lineTo(d, e + 1.5); c.lineTo(f, g + 1.5); c.stroke();
  }
}

// ---------------------------------------------------------------- Burgen
// ---------------------------------------------------------------- Gemalte Burgteile (Paket 5)
// Je Bild der Fußpunkt (x, y in 1×-Bildpunkten) und die Größe eines Bildpunkts in Weltpunkten. Mauern und Palisaden
// sind genau ein Feld lang (x: links oben nach rechts unten, y: rechts oben nach links unten), der Fußpunkt liegt auf
// der Mauerlinie in der Mitte. Türme stehen auf der Mitte ihres Sockels, Bergfried und Hallen auf ihrer Grundfläche.
const P5 = {'burg_palisade_x':[33.88,54.0,0.25],'burg_palisade_x_schaden_1':[33.88,54.0,0.25],'burg_palisade_x_schaden_2':[33.88,54.0,0.25],'burg_palisade_x_schaden_3':[33.88,54.0,0.25],'burg_palisade_x_schaden_4':[33.88,54.0,0.25],'burg_palisade_y':[33.88,54.5,0.25],'burg_palisade_y_schaden_1':[33.88,54.5,0.25],'burg_palisade_y_schaden_2':[33.88,54.5,0.25],'burg_palisade_y_schaden_3':[33.88,54.5,0.25],'burg_palisade_y_schaden_4':[33.88,54.5,0.25],'burg_stein_mauer_x':[33.88,70.5,0.25],'burg_stein_mauer_x_schaden_1':[33.88,70.5,0.25],'burg_stein_mauer_x_schaden_2':[33.88,70.5,0.25],'burg_stein_mauer_x_schaden_3':[33.88,70.5,0.25],'burg_stein_mauer_x_schaden_4':[33.88,70.5,0.25],'burg_stein_mauer_y':[33.88,68.5,0.25],'burg_stein_mauer_y_schaden_1':[33.88,68.5,0.25],'burg_stein_mauer_y_schaden_2':[33.88,68.5,0.25],'burg_stein_mauer_y_schaden_3':[33.88,68.5,0.25],'burg_stein_mauer_y_schaden_4':[33.88,68.5,0.25],'burg_bergfried':[69.88,167.0,0.25],'burg_bergfried_gross':[84.88,197.25,0.25],'burg_holzhalle':[70.5,80.25,0.25],'burg_holztor':[35.5,84.0,0.25],'burg_holztor_schaden_1':[35.5,84.0,0.25],'burg_holztor_schaden_2':[35.5,84.0,0.25],'burg_holztor_schaden_3':[35.5,84.0,0.25],'burg_holztor_schaden_4':[35.5,84.0,0.25],'burg_holztor_zu':[35.5,84.0,0.25],'burg_holzturm':[32.0,97.75,0.25],'burg_holzturm_schaden_1':[32.0,97.75,0.25],'burg_holzturm_schaden_2':[32.0,97.75,0.25],'burg_holzturm_schaden_3':[32.0,97.75,0.25],'burg_holzturm_schaden_4':[32.0,97.75,0.25],'burg_palas':[78.0,99.25,0.25],'burg_stein_tor':[39.38,88.75,0.25],'burg_stein_tor_schaden_1':[39.38,88.75,0.25],'burg_stein_tor_schaden_2':[39.38,88.75,0.25],'burg_stein_tor_schaden_3':[39.38,88.75,0.25],'burg_stein_tor_schaden_4':[39.38,88.75,0.25],'burg_stein_tor_zu':[39.38,88.75,0.25],'burg_stein_turm':[35.75,104.88,0.25],'burg_stein_turm_schaden_1':[35.75,104.88,0.25],'burg_stein_turm_schaden_2':[35.75,104.88,0.25],'burg_stein_turm_schaden_3':[35.75,104.88,0.25],'burg_stein_turm_schaden_4':[35.75,104.88,0.25],'burg_ruine_mauer_1':[33.88,34.25,0.25],'burg_ruine_mauer_1_y':[33.88,33.75,0.25],'burg_ruine_mauer_2':[33.75,21.75,0.25],'burg_ruine_mauer_2_y':[34.0,24.0,0.25],'burg_ruine_turm':[37.5,66.88,0.25],'burg_schutt':[27.88,22.75,0.25],'feld_brach_x':[34.0,35.75,0.25],'feld_hoch_x':[34.0,35.75,0.25],'feld_jung_x':[34.0,35.75,0.25],'feld_jung_y':[34.0,35.75,0.25],'feld_reif_x':[34.0,35.75,0.25],'feld_reif_y':[34.0,35.75,0.25],'feld_winter_x':[34.0,35.75,0.25],'feld_winter_y':[34.0,35.75,0.25],'garben_1':[9.88,21.5,0.25],'garben_2':[9.88,22.0,0.25],'schneefleck_1':[31.75,15.75,0.5],'schneefleck_2':[28.75,15.88,0.5],'schneefleck_3':[28.38,15.12,0.5],'schneefleck_4':[23.25,11.75,0.5],'schneefleck_5':[22.75,12.38,0.5],'schneefleck_6':[18.88,10.12,0.5],'schneefleck_7':[18.38,10.5,0.5],'schneefleck_8':[15.25,9.5,0.5]};
// Gemalte Pfähle und Palisadentor (tools/palisade.py)
Object.assign(P5, {pal_pfahl_1:[1.68,27.53,0.3333],pal_pfahl_2:[1.94,28.94,0.3333],pal_pfahl_3:[1.59,26.65,0.3333],pal_pfahl_4:[1.76,29.29,0.3333],pal_pfahl_5:[1.94,29.12,0.3333],pal_pfahl_6:[1.76,27.88,0.3333],pal_pfahl_7:[1.94,28.76,0.3333],pal_pfahl_8:[2.91,28.24,0.3333],pal_pfahl_9:[1.85,28.41,0.3333],pal_pfahl_10:[1.76,29.29,0.3333],pal_pfahl_11:[1.76,27.0,0.3333],pal_pfahl_12:[1.94,28.41,0.3333],pal_pfahl_13:[1.85,30.18,0.3333],pal_pfahl_14:[1.5,28.06,0.3333],pal_pfahl_15:[1.85,29.12,0.3333],pal_pfahl_16:[1.85,27.71,0.3333],pal_pfahl_17:[1.94,28.76,0.3333],pal_pfahl_18:[1.76,27.88,0.3333],pal_pfahl_19:[2.03,29.12,0.3333],pal_pfahl_20:[1.76,29.12,0.3333],pal_pfahl_21:[1.59,26.47,0.3333],pal_pfahl_22:[2.03,28.94,0.3333],pal_pfahl_23:[1.76,27.53,0.3333],pal_pfahl_24:[1.85,29.65,0.3333],pal_palisade_tor:[20.47,34.94,0.3333],pal_pfahl_1_winter:[1.06,27.35,0.3333],pal_pfahl_2_winter:[1.41,28.76,0.3333],pal_pfahl_3_winter:[1.06,26.65,0.3333],pal_pfahl_4_winter:[1.41,29.29,0.3333],pal_pfahl_5_winter:[1.24,29.12,0.3333],pal_pfahl_6_winter:[1.24,27.71,0.3333],pal_pfahl_7_winter:[1.41,29.12,0.3333],pal_pfahl_8_winter:[1.32,28.41,0.3333],pal_pfahl_9_winter:[1.06,26.47,0.3333],pal_pfahl_10_winter:[1.5,28.24,0.3333],pal_pfahl_11_winter:[1.24,29.29,0.3333],pal_pfahl_12_winter:[1.5,27.0,0.3333],pal_pfahl_13_winter:[1.06,28.41,0.3333],pal_pfahl_14_winter:[1.24,30.35,0.3333],pal_pfahl_15_winter:[1.15,27.88,0.3333],pal_pfahl_16_winter:[1.32,29.12,0.3333],pal_pfahl_17_winter:[1.5,27.35,0.3333],pal_pfahl_18_winter:[1.32,28.59,0.3333],pal_pfahl_19_winter:[1.24,27.88,0.3333],pal_pfahl_20_winter:[1.15,29.12,0.3333],pal_pfahl_21_winter:[1.24,28.94,0.3333],pal_pfahl_22_winter:[1.59,28.94,0.3333],pal_pfahl_23_winter:[1.24,27.35,0.3333],pal_pfahl_24_winter:[1.06,29.47,0.3333],pal_palisade_tor_winter:[20.47,34.76,0.3333]});
const PAL_N = [24, 24];
// Friedhof und Gefallene (tools/friedhof.py), siehe drawCemeteryArt
Object.assign(P5, {fh_grab_offen:[10.2,16.12,0.3333],fh_grab_offen_winter:[10.33,16.2,0.3333],fh_grab_frisch:[11.56,17.47,0.3333],fh_grab_frisch_winter:[11.02,17.58,0.3333],fh_grab_steinkreuz:[11.44,16.27,0.3333],fh_grab_steinkreuz_winter:[11.48,16.38,0.3333],fh_grab_stein:[9.4,16.28,0.3333],fh_grab_stein_winter:[11.35,16.64,0.3333],fh_grab_alt:[11.16,15.37,0.3333],fh_grab_alt_winter:[10.88,15.88,0.3333],fh_friedhofskreuz:[8.68,26.21,0.3333],fh_friedhofskreuz_winter:[8.89,25.42,0.3333],fh_friedhof_zaun:[1.4,16.3,0.3333],fh_friedhof_zaun_winter:[0.85,16.5,0.3333],fh_friedhof_tor:[10.3,21.15,0.3333],fh_friedhof_tor_winter:[10.4,26.0,0.3333],fh_toter_rot_1:[12.22,6.72,0.3333],fh_toter_rot_2:[10.18,6.91,0.3333],fh_toter_rot_3:[9.55,6.05,0.3333],fh_toter_rot_4:[10.69,7.8,0.3333],fh_toter_gruen_1:[10.58,6.25,0.3333],fh_toter_gruen_2:[13.84,6.98,0.3333],fh_toter_gruen_3:[9.58,4.73,0.3333],fh_toter_gruen_4:[11.98,7.04,0.3333],fh_toter_braun_1:[12.27,6.92,0.3333],fh_toter_braun_2:[12.72,6.62,0.3333],fh_toter_braun_3:[10.94,6.37,0.3333],fh_toter_braun_4:[10.93,6.0,0.3333]});
// Zeichnen mit Fußpunkt auf (x, y): sc vergrößert, flip spiegelt (vertauscht x und y der Schrägansicht),
// color färbt Magenta (Banner) in diese Farbe; beim Herauszoomen nimmt es die passende verkleinerte Stufe
function p5(c, id, x, y, sc = 1, flip = false, color = null, z = 0) {
  const a = P5[id];
  if (!a || !ART[id]) return false;
  const spr = figSprite(id, color || '#808080');
  if (!spr) return false;
  const t = c.getTransform(), on = Math.hypot(t.a, t.b) * a[2] * sc;
  const lv = Math.max(0, Math.min(spr.mips.length - 1, Math.floor(Math.log2(1 / Math.max(on, 1e-3)))));
  const im = spr.mips[lv];
  const [px, py] = P(x, y, z);
  c.save(); c.translate(px, py); if (flip) c.scale(-1, 1);
  c.drawImage(im, -a[0] * sc, -a[1] * sc, spr.w * a[2] * sc, spr.h * a[2] * sc);
  c.restore();
  return true;
}
// Gemalte Bauten aus Rasterbögen (tools/bauten.py): Langhaus (Rotherwood mit Schild), Katen, Wirtshaus, Galgen,
// je mit Winterbild. Fußpunkt in Weltpixeln, Maßstab; BAU_FLAECHE: Grundfläche (Kacheln) beim Maßstab 1.
Object.assign(P5, {bau_langhaus_rotherwood:[85.12,98.7,0.3333],bau_langhaus_rotherwood_winter:[89.16,93.79,0.3333],bau_langhaus:[85.12,114.16,0.3333],bau_langhaus_winter:[84.83,111.85,0.3333],bau_kate_a:[33.79,48.53,0.3333],bau_kate_a_winter:[36.11,48.95,0.3333],bau_kate_b:[34.32,49.26,0.3333],bau_kate_b_winter:[36.63,49.89,0.3333],bau_taverne:[45.26,53.05,0.3333],bau_taverne_winter:[45.26,59.79,0.3333],bau_galgen:[34.95,47.07,0.3333],bau_galgen_besetzt:[33.69,47.07,0.3333],bau_galgen_winter:[34.65,50.71,0.3333],bau_galgen_besetzt_winter:[34.6,50.61,0.3333]});
const BAU_FLAECHE = {langhaus_rotherwood:[3.3,1.6],langhaus:[1.6,3.3],kate_a:[0.95,0.95],kate_b:[0.95,0.95],taverne:[1.3,0.94],galgen:[1.2,0.9],galgen_besetzt:[1.2,0.9]};
// Im Schnee das Winterbild, wenn es geladen ist
function bauId(name) { const w = `bau_${name}_winter`; return objSeason() === 3 && ART[w] ? w : `bau_${name}`; }
// ---------------------------------------------------------------- Paket York (tools/york.py)
// Häuser, Kirchen, Kloster, Langhalle, Burghügel, Brücken, Marktstände, Zelte, Brunnen und Kleinkram, je mit
// Winterbild. YORK: Grundfläche beim Maßstab 1 (Kacheln entlang x und y) und die Seite mit der Tür (L heißt vorn
// links wie im Spiel; R wird gespiegelt).
Object.assign(P5, {"york_holz_1":[38.0,66.5,0.3333],"york_holz_1_winter":[38.0,66.5,0.3333],"york_holz_2":[37.0,64.38,0.3333],"york_holz_2_winter":[37.0,64.38,0.3333],"york_stein_1":[40.0,73.12,0.3333],"york_stein_1_winter":[40.0,73.12,0.3333],"york_stein_2":[44.12,68.38,0.3333],"york_stein_2_winter":[44.12,68.38,0.3333],"york_stein_3":[42.12,81.5,0.3333],"york_stein_3_winter":[42.12,81.5,0.3333],"york_stroh_2":[40.25,71.62,0.3333],"york_stroh_2_winter":[40.25,71.62,0.3333],"york_stroh_3":[48.75,63.75,0.3333],"york_stroh_3_winter":[48.75,63.75,0.3333],"york_stroh_4":[36.0,62.0,0.3333],"york_stroh_4_winter":[36.0,62.0,0.3333],"york_ziegel_1":[41.25,85.25,0.3333],"york_ziegel_1_winter":[41.25,85.25,0.3333],"york_ziegel_2":[40.62,85.88,0.3333],"york_ziegel_2_winter":[40.62,85.88,0.3333],"york_ziegel_3":[40.25,83.12,0.3333],"york_ziegel_3_winter":[40.25,83.12,0.3333],"york_ziegel_4":[42.25,92.5,0.3333],"york_ziegel_4_winter":[42.25,92.5,0.3333],"york_kathedrale":[99.62,168.75,0.3333],"york_kathedrale_winter":[99.62,168.75,0.3333],"york_kirche_dorf":[64.88,100.0,0.3333],"york_kirche_dorf_winter":[64.88,100.0,0.3333],"york_kloster":[61.12,80.25,0.3333],"york_kloster_winter":[61.12,80.25,0.3333],"york_langhalle":[92.5,94.38,0.3333],"york_langhalle_winter":[92.5,94.38,0.3333],"york_brunnen":[21.88,40.44,0.3333],"york_brunnen_winter":[22.0,40.38,0.3333],"york_marktstand_1":[28.25,46.0,0.3333],"york_marktstand_1_winter":[28.25,46.0,0.3333],"york_marktstand_2":[28.5,47.5,0.3333],"york_marktstand_2_winter":[28.5,47.5,0.3333],"york_zelt_markt":[30.75,48.62,0.3333],"york_zelt_markt_winter":[30.75,48.62,0.3333],"york_zelt_lager":[29.12,35.88,0.3333],"york_zelt_lager_winter":[29.12,35.88,0.3333],"york_kohlenmeiler":[30.12,27.94,0.3333],"york_kohlenmeiler_winter":[29.75,28.25,0.3333],"york_fass":[9.88,18.06,0.3333],"york_fass_winter":[9.88,18.06,0.3333],"york_heu":[15.62,17.19,0.3333],"york_heu_winter":[15.88,17.06,0.3333],"york_karren":[19.75,19.38,0.3333],"york_karren_winter":[19.88,19.06,0.3333],"york_kisten":[13.88,18.06,0.3333],"york_kisten_winter":[13.88,18.06,0.3333],"york_feuerstelle":[17.88,14.56,0.3333],"york_feuerstelle_winter":[17.88,14.56,0.3333],"york_sitzstamm":[21.88,12.69,0.3333],"york_sitzstamm_winter":[21.88,12.69,0.3333],"york_bruecke_x":[34.0,28.0,0.3333],"york_bruecke_x_winter":[34.0,28.0,0.3333],"york_bruecke_y":[34.0,28.0,0.3333],"york_bruecke_y_winter":[34.0,28.0,0.3333],"york_bruecke_ecke_nw_no":[34.0,28.0,0.3333],"york_bruecke_ecke_nw_no_winter":[34.0,28.0,0.3333],"york_bruecke_ecke_nw_sw":[34.0,28.0,0.3333],"york_bruecke_ecke_nw_sw_winter":[34.0,28.0,0.3333],"york_bruecke_ecke_so_no":[34.0,28.0,0.3333],"york_bruecke_ecke_so_no_winter":[34.0,28.0,0.3333],"york_bruecke_ecke_so_sw":[34.0,28.0,0.3333],"york_bruecke_ecke_so_sw_winter":[34.0,28.0,0.3333],"york_burghuegel":[100.0,138.75,0.3333],"york_burghuegel_winter":[100.0,138.75,0.3333]});
const YORK = {"holz_1":[0.77,0.95,"L"],"holz_2":[0.95,0.77,"R"],"stein_1":[1.31,0.72,"L"],"stein_2":[1.45,0.92,"R"],"stein_3":[0.9,0.72,"L"],"stroh_2":[0.74,0.99,"R"],"stroh_3":[0.76,1.74,"R"],"stroh_4":[1.15,1.15,"L"],"ziegel_1":[0.77,1.0,"L"],"ziegel_2":[0.74,1.09,"R"],"ziegel_3":[0.69,0.7,"L"],"ziegel_4":[0.66,0.73,"L"],"kathedrale":[1.25,4.27,"L"],"kirche_dorf":[1.41,2.16,"L"],"kloster":[1.71,1.56,"L"],"langhalle":[1.02,4.14,"R"],"brunnen":[0.54,0.54,"L"],"marktstand_1":[1.0,0.36,"L"],"marktstand_2":[0.93,0.46,"L"],"zelt_markt":[0.92,0.92,"L"],"zelt_lager":[0.76,0.61,"L"],"kohlenmeiler":[0.82,0.82,"L"],"fass":[0.28,0.28,"L"],"heu":[0.43,0.43,"L"],"karren":[0.55,0.55,"L"],"kisten":[0.39,0.39,"L"],"feuerstelle":[0.5,0.5,"L"],"sitzstamm":[0.61,0.61,"L"],"bruecke_x":[0.76,0.76,"L"],"bruecke_y":[0.76,0.76,"L"],"bruecke_ecke_nw_no":[0.76,0.76,"L"],"bruecke_ecke_nw_sw":[0.64,0.64,"L"],"bruecke_ecke_so_no":[0.64,0.64,"L"],"bruecke_ecke_so_sw":[0.77,0.77,"L"],"burghuegel":[3.65,3.65,"R"]};
// Schornsteine im Bild (Weltpixel): dort steigt Rauch auf
const YORK_RAUCH = { stein_1: [58.75, 7], stein_3: [55.5, 5.5], stroh_2: [24.25, 5.5], stroh_3: [43, 18.75], ziegel_1: [26.25, 12], ziegel_2: [57, 7.5], ziegel_3: [49.5, 5.5], ziegel_4: [54.5, 6.25] };
function yorkId(name) { const w = `york_${name}_winter`; return objSeason() === 3 && ART[w] ? w : `york_${name}`; }
// Ein gemalter Bau auf der Grundfläche wx × wy: gespiegelt, damit die Tür vorn links liegt, oder wenn sonst die lange
// Seite quer stünde. Maßstab nach der Fläche, ohne weit über die Grundfläche hinauszuragen; die Bilder haben Türen in
// Menschengröße, darum höchstens maxSc größer
function yorkFit(name, wx, wy, maxSc = 1.3, minSc = 0.8) { return fitTo(YORK, name, wx, wy, maxSc, minSc); }
// force: Spiegelung vorgeben (Häuserzeilen: Tür und Laden zur Straße), sonst nach der Form
function fitTo(tab, name, wx, wy, maxSc = 1.3, minSc = 0.8, force) {
  const [fw0, fh0, door] = tab[name];
  let flip = door === 'R', fw = flip ? fh0 : fw0, fh = flip ? fw0 : fh0;
  const along = (a, b) => (a / b >= 1.2 ? 1 : b / a >= 1.2 ? -1 : 0);
  const ho = along(wx, wy), so = along(fw, fh);
  if (force !== undefined) { if (force !== flip) { flip = force; [fw, fh] = [fh, fw]; } }
  else if (ho && so && ho !== so) { flip = !flip; [fw, fh] = [fh, fw]; }
  const sc = Math.max(minSc, Math.min(maxSc, Math.sqrt((wx * wy) / (fw * fh)), 1.12 * Math.min(wx / fw, wy / fh)));
  return { flip, sc, fw, fh };
}
// Ausdehnung eines Bildes um seinen Fußpunkt (für den Bildspeicher): [links, rechts, oben, unten]
function spriteBounds(id, sc, flip) {
  const a = P5[id], im = ART[id];
  if (!a || !im) return null;
  const w = im.width * a[2] * sc, h = im.height * a[2] * sc, l = flip ? -(w - a[0] * sc) : -a[0] * sc;
  return [l - 4, l + w + 4, -a[1] * sc - 4, h - a[1] * sc + 4];
}
// Hausbilder nach Dach und Wand. „bau:“ sind die Katen aus dem sächsischen Dorf, die übrigen kommen aus York.
const HAUS_BILDER = {
  'thatch|wood': ['bau:kate_a', 'holz_1', 'holz_2'],
  'thatch|plaster': ['bau:kate_b', 'stroh_2', 'stroh_4'],
  'thatch|timber': ['stroh_2', 'stroh_3', 'bau:kate_b'],
  'thatch|stone': ['stroh_2', 'stroh_3'],
  'tile|timber': ['ziegel_1', 'ziegel_2', 'ziegel_4'],
  'tile|plaster': ['ziegel_3', 'ziegel_1'],
  'tile|stone': ['stein_3', 'stein_1'],
  'slate|stone': ['stein_1', 'stein_2'],
  'slate|timber': ['ziegel_4', 'ziegel_1', 'stein_1'],
  'slate|plaster': ['stein_1', 'ziegel_3'],
  'wood|wood': ['holz_1', 'holz_2'],
};
// Haus als gemaltes Bild: Wirtshaus, sonst nach Dach und Wand ein passendes Bild, dessen Grundriss zur Form des
// Hauses passt (lang oder fast quadratisch). Welches, entscheidet der Ort des Hauses, also immer dasselbe.
function houseSprite(b) {
  if (b.kind !== 'house' || b.cons < 1) return null;
  // Werkhaus eines deiner Betriebe (betriebe.js, W8): Backhaus, Brauhaus, Gerberei … der Gegend
  if (b.werk) { const wb = werkBau(b); if (wb) return wb; }
  if (b.tavern) {
    // Baukasten-Häuser (Optionen: Häuser): das Wirtshaus der Gegend (tools/haus_baukasten.py, seit 0.8.39), sonst die
    // Taverne aus Meshy, mit Spielkamera gerendert (tools/bau_rendern.py)
    const kb = regionalBau(b, 'taverne', 1.25, 0.7); if (kb) return kb;
    const mb = meshyBau(b, 'taverne', 1.2, 0.75); if (mb) return mb;
    if (!ART.bau_taverne) return null;
    const [fw, fh] = BAU_FLAECHE.taverne;
    return { id: bauId('taverne'), base: 'bau_taverne', flip: b.wy > b.wx, sc: Math.sqrt((b.wx * b.wy) / (fw * fh)) };
  }
  // Speicher im Hafenviertel: der gemalte Backsteinspeicher aus dem Paket Flandern an Nordsee, Ostsee und Atlantik; im
  // Süden ein Haus der Gegend (die Kaufleute lagern dort im Erdgeschoss ihrer Häuser)
  // Hafenbauten der Seegegend (tools/hafen_baukasten.py): Speicher hinter dem Kai (in Flandern der gemalte), Bootshaus am Ufer
  if (b.speicher || b.bootshaus) { const hb = hafenBau(b); if (hb) return hb; }
  // Der Konvent einer Klosteranlage: Klausur mit Kreuzgang nach Landesart (tools/kirchen_baukasten.py kloster_<stil>),
  // in al-Andalus und Flandern das Kloster aus Meshy
  if (b.kloster) {
    const st = KIRCHE_STIL[kitRegion(b)], key = st && KIT[`kloster_${st}`] ? `kloster_${st}` : null;
    if (key && houseStyle() === 'neu' && kitWait(key)) return { pending: true };
    const kb = key && kitBau(b, key, 1.3, 0.6) || meshyBau(b, 'kloster', 1.35, 0.6);
    if (kb) return kb;
  }
  if (b.speicher && ART.fl_speicher && (flemish(b) || SPEICHER_NORD[kitRegion(b)])) { const f = flFit('speicher', b.wx, b.wy, 1.25, 0.6); return { id: flId('speicher'), base: 'fl_speicher', name: 'speicher', fl: true, flip: f.flip, sc: f.sc }; }
  if (ART.fl_giebel_1 && flemish(b)) { const fs = flHouse(b); if (fs) return fs; }
  // Die Schmiede der Gegend mit offener Esse unter dem Vordach (seit 0.8.39), sonst die aus Meshy
  if (b.smithy) { const kb = regionalBau(b, 'schmiede', 1.25, 0.7); if (kb) return kb; const mb = meshyBau(b, 'schmiede', 1.25, 0.75); if (mb) return mb; }
  // Häuser aus dem Baukasten nach Gegend (Optionen: Häuser), im Testfeld „Bauweisen“ fest vorgegeben
  if (houseStyle() === 'neu') { const ks = kitHouse(b); if (ks) return ks; }
  const list = HAUS_BILDER[`${b.roof || 'thatch'}|${b.wall || 'plaster'}`];
  if (!list) return null;
  const A = Math.max(b.wx, b.wy) / Math.min(b.wx, b.wy), big = Math.max(b.wx, b.wy);
  const part = (n) => (n.startsWith('bau:') ? ['bau', n.slice(4)] : ['york', n]);
  const misfit = (n) => {
    const [kind, name] = part(n);
    const [fw, fh] = kind === 'bau' ? BAU_FLAECHE[name] : YORK[name];
    const a = Math.max(fw, fh) / Math.min(fw, fh);
    return Math.max(a / A, A / a);
  };
  const have = list.filter((n) => { const [kind, name] = part(n); return ART[`${kind}_${name}`] && !(name === 'stroh_4' && (A > 1.25 || big > 1.25)) && !(kind === 'bau' && big > 1.8); });
  let ok = have.filter((n) => misfit(n) <= 1.5);
  // Passt keines gut, das am wenigsten unpassende (die Form weicht dann etwas ab)
  if (!ok.length && have.length) ok = [have.reduce((a, n) => (misfit(n) < misfit(a) ? n : a))];
  if (!ok.length) return null;
  const v = hash2(Math.round(b.x * 10), Math.round(b.y * 10), 7);
  const [kind, name] = part(ok[Math.min(ok.length - 1, Math.floor(v * ok.length))]);
  if (kind === 'bau') { const [fw, fh] = BAU_FLAECHE[name]; return { id: bauId(name), base: `bau_${name}`, flip: false, sc: Math.sqrt((b.wx * b.wy) / (fw * fh)) }; }
  const f = yorkFit(name, b.wx, b.wy);
  return { id: yorkId(name), base: `york_${name}`, name, flip: f.flip, sc: f.sc };
}
// Schäden am gemalten Haus: Das Bild bleibt, darüber Ruß (dunkler je nach Schaden), beim Brand Flammen aus dem Dach,
// Rauch und Feuerschein; danach steht bis zur Ausbesserung ein Gerüst davor, daneben liegen Steine und Bauholz.
const sootCache = new Map();
function sootSprite(id) {
  let cv = sootCache.get(id);
  if (cv) return cv;
  const im = ART[id];
  if (!im) return null;
  cv = makeCanvas(im.width, im.height);
  const g = cv.getContext('2d');
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  // fleckiger Ruß: dunkle Grundschicht, darüber ein paar schwärzere Flecken
  g.fillStyle = 'rgba(28,20,16,0.62)'; g.fillRect(0, 0, cv.width, cv.height);
  const r = mulberry32(strHashR(id));
  for (let k = 0; k < 9; k++) {
    const x = r() * cv.width, y = r() * cv.height * 0.7, rr = (0.12 + r() * 0.18) * cv.width;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, 'rgba(10,8,6,0.55)'); gr.addColorStop(1, 'rgba(10,8,6,0)');
    g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  sootCache.set(id, cv);
  if (sootCache.size > 60) sootCache.delete(sootCache.keys().next().value);
  return cv;
}
function strHashR(t) { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
// ---------------------------------------------------------------- Feuer als Teilchen (0.8.52)
// Jede Brandstelle führt ihre Teilchen selbst (b._feuer) und malt sie in ihrem eigenen Zeichenschritt: Figuren vor dem
// Haus stehen so auch vor dessen Flammen. Flammen steigen wiegend auf, werden kleiner und kühlen dabei von Weißgelb über
// Orange nach Dunkelrot ab; Funken fliegen höher und treiben mit dem Wind; oben quillt dunkler Rauch ab. Wird gelöscht
// (der Brand wird kürzer), zischt eine weiße Dampfwolke auf und die Flammen ducken sich eine Weile. Die Uhr ist die des
// Bildschirms, nicht die Spielzeit: im Zeitraffer flackert das Feuer nicht schneller.
const FLAMME_FARBEN = [[255, 247, 218], [255, 214, 104], [250, 148, 46], [212, 74, 24], [128, 36, 20]];
const flammeBilder = [];
function flammeBild(i) {
  // Tropfen: unten rund, oben spitz ausgezogen; heißer Kern im unteren Drittel, Ränder weich
  let cv = flammeBilder[i];
  if (cv) return cv;
  const S = 32, H = S * 2;
  cv = makeCanvas(S, H);
  const g = cv.getContext('2d'), [r, gg, bl] = FLAMME_FARBEN[i];
  g.filter = 'blur(1.6px)';
  const gr = g.createRadialGradient(S / 2, H * 0.7, 0, S / 2, H * 0.62, H * 0.42);
  gr.addColorStop(0, `rgba(${r},${gg},${bl},1)`); gr.addColorStop(0.5, `rgba(${r},${gg},${bl},0.75)`); gr.addColorStop(1, `rgba(${r},${gg},${bl},0)`);
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(S / 2, H * 0.04);
  g.bezierCurveTo(S * 0.62, H * 0.3, S * 0.92, H * 0.5, S * 0.9, H * 0.72);
  g.bezierCurveTo(S * 0.88, H * 0.92, S * 0.12, H * 0.92, S * 0.1, H * 0.72);
  g.bezierCurveTo(S * 0.08, H * 0.5, S * 0.38, H * 0.3, S / 2, H * 0.04);
  g.fill();
  flammeBilder[i] = cv;
  return cv;
}
// Rauchballen: mehrere weiche Kleckse übereinander, drei Formen, damit keine runden Scheiben entstehen; dunkel (Ruß) und
// hell (verwehter Rauch), getönt wird über die Deckkraft
const rauchBilder = {};
function rauchBild(dunkel, v = 0) {
  const k = (dunkel === 'dampf' ? 's' : dunkel ? 'd' : 'h') + v;
  if (rauchBilder[k]) return rauchBilder[k];
  const S = 64, cv = makeCanvas(S, S), g = cv.getContext('2d'), r = mulberry32(17 + v * 101);
  const col = dunkel === 'dampf' ? '238,241,244' : dunkel ? '40,36,33' : '150,146,140';
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2, d = r() * S * 0.14, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 0.8, rr = S * (0.16 + r() * 0.14);
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, `rgba(${col},0.55)`); gr.addColorStop(0.6, `rgba(${col},0.3)`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
  rauchBilder[k] = cv;
  return cv;
}
const uhr = () => performance.now() / 1000;
// Herde: Punkte im Bild, aus denen es brennt; staerke 0..1; gross: Breite einer Flamme in Bildpunkten
function feuerMalen(c, b, herde, staerke, gross, rate = 70, rauch = true) {
  const now = uhr();
  let f = b._feuer;
  if (!f) f = b._feuer = { t: now, p: [], dim: 0, last: b.fire, acc: 0, dampf: 0 };
  const dt = Math.min(0.1, Math.max(0, now - f.t));
  f.t = now;
  if (b.fire !== undefined) { if (b.fire < f.last - 2) { f.dim = 1; f.dampf += 12; } f.last = b.fire; }
  f.dim = Math.max(0, f.dim - dt * 0.6);
  const ws = windScreen(), wx = ws.x * (4 + 30 * ws.str), P_ = f.p;
  const herd = () => herde[(Math.random() * herde.length) | 0];
  // neue Flammen, Funken und Dampf
  f.acc += rate * (0.45 + staerke) * (1 - 0.7 * f.dim) * dt;
  while (f.acc >= 1 && P_.length < 280) {
    f.acc -= 1;
    const h = herd();
    P_.push({ k: 0, x: h[0] + (Math.random() - 0.5) * gross, y: h[1] + (Math.random() - 0.3) * gross * 0.35, vx: (Math.random() - 0.5) * gross * 0.6,
      vy: -(1.6 + Math.random() * 1.4) * gross, age: 0, max: 0.45 + Math.random() * 0.5, s: gross * (0.7 + Math.random() * 0.6), ph: Math.random() * 6.3 });
  }
  if (f.acc > 1) f.acc = 1;
  if (Math.random() < dt * (3 + 7 * staerke)) {
    const h = herd();
    P_.push({ k: 1, x: h[0] + (Math.random() - 0.5) * gross, y: h[1] - gross, vx: (Math.random() - 0.5) * 14, vy: -(34 + Math.random() * 36), age: 0, max: 1 + Math.random() * 1.2, s: 0.7 + Math.random() * 0.6, ph: Math.random() * 6.3 });
  }
  // Rauchsäule: aus den Flammenspitzen quillt stetig Rauch, um so mehr, je stärker es brennt
  f.rauch = (f.rauch || 0) + dt * (5 + 9 * staerke) * (rauch === 'hell' ? 2 : gross / 9);
  for (; f.rauch >= 1; f.rauch--) {
    const h = herd();
    smokeEmit(h[0] + (Math.random() - 0.5) * gross, h[1] - gross * (2 + Math.random()), 1, f.dim > 0.3 ? 'hell' : rauch, gross / 9);
  }
  for (; f.dampf > 0; f.dampf--) {
    const h = herd();
    P_.push({ k: 2, x: h[0] + (Math.random() - 0.5) * gross * 1.6, y: h[1] + Math.random() * gross * 0.5, vx: (Math.random() - 0.5) * 10, vy: -(22 + Math.random() * 18), age: 0, max: 0.9 + Math.random() * 0.9, s: gross * (1.2 + Math.random() * 0.9), ph: (Math.random() * 3) | 0 });
  }
  // Bewegen
  for (let i = P_.length - 1; i >= 0; i--) {
    const q = P_[i];
    q.age += dt;
    if (q.age >= q.max) {
      // Oben an der Flammenspitze quillt der Rauch ab
      P_.splice(i, 1); continue;
    }
    q.x += (q.vx + wx * (q.k === 1 ? 1.6 : q.k === 2 ? 1.2 : 0.8) + Math.sin(now * 9 + q.ph) * gross * (q.k === 1 ? 2 : 0.9)) * dt;
    q.y += q.vy * dt;
    if (q.k === 1) q.vy *= 1 - 0.6 * dt;
  }
  // Malen: Flammenkörper deckend, glühende Kerne und Funken leuchtend darüber, Dampf zuletzt
  const a0 = c.globalAlpha;
  for (const q of P_) {
    if (q.k !== 0) continue;
    const u = q.age / q.max, sz = q.s * (u < 0.2 ? 0.65 + 1.75 * u : 1 - (u - 0.2) * 0.85);
    const ci = u < 0.12 ? 1 : u < 0.38 ? 2 : u < 0.7 ? 3 : 4;
    c.globalAlpha = 0.9 * Math.sqrt(1 - u);
    c.drawImage(flammeBild(ci), q.x - sz / 2, q.y - sz * 1.45, sz, sz * 2);
  }
  const op = c.globalCompositeOperation;
  c.globalCompositeOperation = 'lighter';
  for (const q of P_) {
    const u = q.age / q.max;
    if (q.k === 0 && u < 0.45) {
      const sz = q.s * 0.62 * (1 - u * 0.8);
      c.globalAlpha = 0.6 * (1 - u / 0.45);
      c.drawImage(flammeBild(0), q.x - sz / 2, q.y - sz * 1.45, sz, sz * 2);
    } else if (q.k === 1) {
      // Funke als kurzer Glühstrich in Flugrichtung
      c.globalAlpha = 1 - u; c.strokeStyle = u < 0.5 ? '#ffe08a' : '#ff8a30'; c.lineWidth = q.s * 0.55;
      c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(q.x - q.vx * 0.03, q.y - q.vy * 0.03); c.stroke();
    }
  }
  c.globalCompositeOperation = op;
  for (const q of P_) {
    if (q.k !== 2) continue;
    // Dampf blendet weich ein und steigt als hoher, lockerer Schleier auf (keine runden Bällchen)
    const u = q.age / q.max, sz = q.s * (1.1 + u * 1.7);
    c.globalAlpha = 0.5 * Math.min(1, u / 0.25) * (1 - u) ** 1.3;
    c.drawImage(rauchBild('dampf', q.ph), q.x - sz / 2, q.y - sz * 0.7, sz, sz * 1.35);
  }
  c.globalAlpha = a0;
}
// Löschwasser als Eimerwurf: zum Wurf verlässt ein Schwall den Eimer, jedes Teilchen auf seiner eigenen Wurfbahn (aus den
// Startwerten gerechnet, nach Spielzeit, damit der Schwall genau dann ankommt, wenn douse() das Feuer kürzt und in
// feuerMalen der Dampf aufzischt). Der Kern sind weiche, ineinanderfließende Wassertropfen mit Glanzlicht, die sich im Flug
// in die Länge ziehen; feine Spritzer lösen sich ab; an der Wand spritzt es auf, ein Hauch Nebel steigt, Wasser rinnt herab.
let loeschAt = -1, loescher = [], wasserCv = null;
const eimerGeworfen = new WeakSet(), WASSER_G = 300;
function wasserBild() {
  if (wasserCv) return wasserCv;
  const S = 32, cv = makeCanvas(S, S), g = cv.getContext('2d');
  const gr = g.createRadialGradient(S * 0.45, S * 0.42, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(238,244,248,0.95)'); gr.addColorStop(0.35, 'rgba(186,204,218,0.8)');
  gr.addColorStop(0.75, 'rgba(132,154,172,0.45)'); gr.addColorStop(1, 'rgba(120,145,165,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  wasserCv = cv;
  return cv;
}
// ein Wassertropfen, entlang der Flugrichtung gestreckt; m ist die Grundmatrix der Zeichenfläche
function wasserTropfen(c, m, x, y, vx, vy, s, al) {
  const v = Math.hypot(vx, vy), len = s * (1 + Math.min(1.6, v / 140)), im = wasserBild();
  c.globalAlpha = al;
  if (v < 1) { c.drawImage(im, x - s / 2, y - s / 2, s, s); return; }
  c.transform(vx / v, vy / v, -vy / v, vx / v, x, y);
  c.drawImage(im, -len * 0.7, -s / 2, len, s);
  c.setTransform(m);
}
function loeschWasser(c, b, zx, zy, breite = 24) {
  if (loeschAt !== G.time) { loeschAt = G.time; loescher = (G.peasants || []).filter((v) => v.act === 'loeschen' && v.task && v.task.douse && !v.hidden); }
  const jetzt = G.time;
  for (const v of loescher) {
    const t = v.task;
    if (t.douse !== b || eimerGeworfen.has(t)) continue;
    const [hx, hy] = P(v.x, v.y, 13), ax = hx + Math.sign(zx - hx) * 3, ay = hy;
    const bx = zx + (ax - zx) * 0.08, by = zy;
    const T = Math.min(0.75, Math.max(0.4, 0.3 + Math.hypot(bx - ax, by - ay) / 260));
    if ((t.dur || 1) - t.t > T + 0.05) continue;
    eimerGeworfen.add(t);
    const w = b._wasser || (b._wasser = []), R = Math.random;
    for (let i = 0; i < 40; i++) {
      // 0..21 Kern (vorn dicht und groß, hinten kleiner), 22..39 feine Spritzer mit mehr Streuung
      const kern = i < 22, f = kern ? i / 22 : R(), vorn = i < 8;
      const st = kern ? (vorn ? 0.45 : 0.9) : 1.15;
      const tx = bx + (R() - 0.5) * breite * st, ty = by + (R() - 0.5) * breite * 0.4 * st + (kern && !vorn ? R() * 6 : 0);
      const Ti = T * (kern ? 0.95 + R() * 0.12 : 0.85 + R() * 0.35), x0 = ax + (R() - 0.5) * 2.5, y0 = ay + (R() - 0.5) * 2;
      const vx = (tx - x0) / Ti, vy = (ty - y0) / Ti - 0.5 * WASSER_G * Ti, zur = -Math.sign(vx) * 0.45;
      w.push({
        x0, y0, vx, vy, t0: jetzt + f * 0.16, T: Ti, hx: tx, hy: ty, kern, vorn,
        s: kern ? (vorn ? 4.2 + R() * 2.2 : 2.4 + R() * 1.8) : 1 + R() * 0.9,
        sa: [-Math.PI / 2 + zur + (R() - 0.5) * 2.4, -Math.PI / 2 + zur + (R() - 0.5) * 2.4], ss: [26 + R() * 34, 22 + R() * 28],
        rinnt: kern && R() < 0.4, nebel: i === 0 || i === 5, nv: (R() * 3) | 0,
      });
    }
  }
  const w = b._wasser;
  if (!w || !w.length) return;
  c.save();
  const m = c.getTransform();
  let n = 0;
  for (const q of w) {
    const a = jetzt - q.t0;
    if (a > q.T + 0.6 || a < -2) continue;
    w[n++] = q;
    if (a < 0) continue;
    if (a < q.T) {
      const x = q.x0 + q.vx * a, y = q.y0 + q.vy * a + 0.5 * WASSER_G * a * a, vy = q.vy + WASSER_G * a;
      // eben aus dem Eimer noch ein dichter Schwall, dann zieht er sich auseinander
      const auf = Math.min(1, a / 0.12), s = q.s * (q.kern ? 1.25 - 0.35 * auf : 1);
      wasserTropfen(c, m, x, y, q.vx, vy, s, q.kern ? 0.78 : 0.9);
      if (q.vorn && s > 3) { c.globalAlpha = 0.75; c.fillStyle = '#f4faff'; c.fillRect(x - s * 0.22, y - s * 0.3, s * 0.22, s * 0.16); }
      continue;
    }
    // Aufprall an der Wand
    const u = a - q.T;
    if (q.nebel && u < 0.45) {
      const r = 5 + u * 30;
      c.globalAlpha = 0.34 * (1 - u / 0.45); c.drawImage(rauchBild('dampf', q.nv), q.hx - r, q.hy - r * 0.8, r * 2, r * 1.6);
    }
    if (u < 0.3) {
      const al = 0.9 * (1 - u / 0.3);
      for (let j = 0; j < (q.kern ? 2 : 1); j++) {
        const sp = q.ss[j], dx = Math.cos(q.sa[j]) * sp * u, dy = Math.sin(q.sa[j]) * sp * u + 0.8 * WASSER_G * u * u;
        wasserTropfen(c, m, q.hx + dx, q.hy + dy, Math.cos(q.sa[j]) * sp, Math.sin(q.sa[j]) * sp + 1.6 * WASSER_G * u, j ? 1.3 : 1.8, al);
      }
    }
    if (q.rinnt && u < 0.6) {
      const y = q.hy + 12 * u + 24 * u * u;
      wasserTropfen(c, m, q.hx, y, 0, 40 + 50 * u, 1.5, 0.6 * (1 - u / 0.6));
    }
  }
  w.length = n;
  c.restore();
}
// part: 'ruhe' nur Ruß und Gerüst (für das Zwischenbild); 'feuer' nur Flammen, Schein und Rauch; sonst alles
function drawPaintedDamage(c, b, hs, part) {
  const d = Math.min(1, b.dmg || 0), burning = b.fire > G.time, a = P5[hs.id], im = ART[hs.id];
  if (!a || !im) return;
  const [px, py] = P(b.x, b.y, 0), sc = hs.sc, w = im.width * a[2] * sc, h = im.height * a[2] * sc;
  const left = hs.flip ? -(w - a[0] * sc) : -a[0] * sc, top = -a[1] * sc;
  // Ruß
  const so = part !== 'feuer' && sootSprite(hs.id), alpha = Math.min(0.92, 0.25 + d * 0.85);
  if (so && alpha > 0.02) {
    c.save(); c.globalAlpha = alpha; c.translate(px, py); if (hs.flip) c.scale(-1, 1);
    c.drawImage(so, -a[0] * sc, top, w, h);
    c.restore();
  }
  if (burning) {
    if (part === 'ruhe') return;
    // Flammen aus dem Dach: mehrere Zungen über die obere Hälfte des Bildes verteilt, flackernd
    const r = mulberry32((b.idx || 1) * 31 + 7), n = 4 + Math.round(d * 4), t = G.time;
    // Feuerschein über dem Dach
    const gx = px + left + w / 2, gy = py + top + h * 0.3, gr = Math.max(w, h) * 0.55;
    const glow = c.createRadialGradient(gx, gy, 0, gx, gy, gr);
    glow.addColorStop(0, `rgba(255,150,50,${0.32 + Math.sin(t * 13) * 0.05})`); glow.addColorStop(1, 'rgba(255,120,40,0)');
    c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = glow; c.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); c.restore();
    // Brandherde über die obere Hälfte des Bildes verteilt (je Haus fest), aus ihnen steigen die Flammen
    const herde = [];
    for (let k = 0; k < n; k++) herde.push([px + left + (0.2 + r() * 0.6) * w, py + top + (0.1 + r() * 0.32) * h + 12]);
    const gross = Math.max(7, Math.min(15, w * 0.075)) * (0.85 + d * 0.5);
    feuerMalen(c, b, herde, d, gross, 26 * n);
    loeschWasser(c, b, px + left + w / 2, py + top + h * 0.45, Math.min(46, w * 0.3));
    addLight(b.x, b.y, b.h + 10, 50, 1.2);
    return;
  }
  if (part === 'feuer') return;
  // F8: Belagert: kein Gerüst, die Brandstelle bleibt (Ruß kräftiger, verkohlte Balken, Schutt)
  if (belagertBau(b)) {
    if (so) { c.save(); c.globalAlpha = Math.min(0.9, 0.35 + d * 0.6); c.translate(px, py); if (hs.flip) c.scale(-1, 1); c.drawImage(so, -a[0] * sc, top, w, h); c.restore(); }
    brandStelle(c, b, Math.max(d, 0.4));
    return;
  }
  // Ausbesserung: Gerüst vor dem Haus, Steine und Bauholz daneben
  const sh = Math.max(b.h + 6, -top * 0.62);
  drawScaffoldPoles(c, b.x, b.y, b.wx + 0.3, b.wy + 0.3, sh);
  const st = eigenLoose('steinquader_2'), bh = eigenLoose('bauholz_1');
  if (st) p5(c, st, b.x - b.wx / 2 - 0.45, b.y + b.wy / 2 + 0.15, 0.9); else if (!artPending('eigen_steinquader_2') && !artPending('eigen_steinquader_2_winter')) drawStones(c, b.x - b.wx / 2 - 0.4, b.y + 0.2, 4);
  if (bh) p5(c, bh, b.x + b.wx / 2 + 0.2, b.y + b.wy / 2 + 0.45, 0.85);
}
// Schadensbilder und Baustoffe der Reparaturstellen im Hintergrund vorladen, sobald das Spiel läuft (und beim Wechsel in
// den Winter die Winterbilder): Sonst zeigt eine beschädigte Mauer erst das heile Stück und springt dann auf das
// Schadensbild, und neben dem Gerüst liegen erst gezeichnete Steine.
let repairPre = -1;
function preloadRepairArt() {
  if (G.loadingArt || (G.time || 0) < 6) return;
  const se = objSeason() === 3 ? 3 : 0;
  if (repairPre === se) return;
  repairPre = se;
  const w = se === 3 ? '_winter' : '';
  for (const id of [`eigen_steinquader_2${w}`, `eigen_bauholz_1${w}`, `sm_stadtmauer_ecke_nw_no_schaden_1${w}`, `hb_motte_treppe_so_schaden_1${w}`]) if (artKnown(id)) wantArt(id);
}
// Lose Baustoffe aus Paket 6 (Steinquader, Bauholz), bei Bedarf geladen
function eigenLoose(name) { const w = `eigen_${name}_winter`, id = objSeason() === 3 && artKnown(w) ? w : `eigen_${name}`; return P5[id] && wantArt(id) ? id : null; }
function drawHouseSprite(c, b, hs) {
  // Baukasten-Häuser bringen ihren Schatten im Bild mit
  if (!hs.kit) drawShadow(c, b.x, b.y, b.wx, b.wy, b.h + b.rh * 0.7);
  if (!p5(c, hs.id, b.x, b.y, hs.sc, hs.flip)) return false;
  const empty = abandonedId(b.site), hurt = b.fire > G.time || (b.dmg || 0) >= 0.45, lit = b.lit && !empty && !hurt;
  if (lit && darkness() > 0.2) { addLight(b.x, b.y + b.wy / 2, b.h * 0.5, 22, 0.8); addLight(b.x + b.wx / 2, b.y, b.h * 0.5, 22, 0.7); }
  // Rauch aus dem gemalten Schornstein
  const r = hs.name && (hs.kit ? KIT_RAUCH : hs.fl ? FL_RAUCH : YORK_RAUCH)[hs.name], a = P5[hs.base];
  if (r && a && !empty && !hurt) { const [px, py] = P(b.x, b.y, 0); b.smoke = [px + (r[0] - a[0]) * hs.sc * (hs.flip ? -1 : 1), py + (r[1] - a[1]) * hs.sc]; }
  return true;
}

// ---------------------------------------------------------------- Paket Flandern (tools/flandern.py)
// Backsteinhäuser mit Treppengiebeln, Höfe und Katen mit Strohdach, Kirche, Belfried, Tuchhalle, Gravensteen,
// Windmühle, Tretkran, Lastkahn, Marktstand und Kleinkram, Kaimauern und Steinbrücken, je mit Winterbild. Sie gelten in
// den Orten Flanderns (realm 'fl') und auf dem Land ringsum. FLAND: Grundfläche beim Maßstab 1 und Türseite wie YORK.
Object.assign(P5, {"fl_backhaus":[49.38,86.75,0.3333],"fl_backhaus_winter":[49.38,86.75,0.3333],"fl_fachwerk":[45.12,103.12,0.3333],"fl_fachwerk_winter":[45.12,103.12,0.3333],"fl_giebel_1":[39.62,115.12,0.3333],"fl_giebel_1_winter":[39.62,115.12,0.3333],"fl_giebel_2":[40.25,118.62,0.3333],"fl_giebel_2_winter":[40.25,118.62,0.3333],"fl_giebel_3":[38.0,110.5,0.3333],"fl_giebel_3_winter":[38.0,110.5,0.3333],"fl_gildehaus":[61.0,106.25,0.3333],"fl_gildehaus_winter":[61.0,106.25,0.3333],"fl_godshuis":[78.5,84.5,0.3333],"fl_godshuis_winter":[78.5,84.5,0.3333],"fl_hof":[72.5,80.38,0.3333],"fl_hof_winter":[72.5,80.38,0.3333],"fl_kate":[42.38,74.25,0.3333],"fl_kate_winter":[42.38,74.25,0.3333],"fl_scheune":[62.0,89.75,0.3333],"fl_scheune_winter":[62.0,89.75,0.3333],"fl_speicher":[40.62,128.88,0.3333],"fl_speicher_winter":[40.62,128.88,0.3333],"fl_weberhaus":[48.38,69.25,0.3333],"fl_weberhaus_winter":[48.38,69.25,0.3333],"fl_belfried":[24.62,211.12,0.3333],"fl_belfried_winter":[24.62,211.12,0.3333],"fl_tuchhalle":[106.0,142.25,0.3333],"fl_tuchhalle_winter":[106.0,142.25,0.3333],"fl_kirche":[105.62,215.75,0.3333],"fl_kirche_winter":[105.62,215.75,0.3333],"fl_tretkran":[40.0,93.0,0.3333],"fl_tretkran_winter":[40.0,93.0,0.3333],"fl_gravensteen":[111.5,183.19,0.3333],"fl_gravensteen_winter":[111.5,183.19,0.3333],"fl_windmuehle":[67.5,139.12,0.3333],"fl_windmuehle_winter":[67.5,139.12,0.3333],"fl_tuchstand":[29.38,36.06,0.3333],"fl_tuchstand_winter":[29.5,36.12,0.3333],"fl_tuchrahmen":[50.25,41.62,0.3333],"fl_tuchrahmen_winter":[50.38,41.69,0.3333],"fl_bierfaesser":[20.5,26.12,0.3333],"fl_bierfaesser_winter":[20.38,26.19,0.3333],"fl_faerbebottiche":[24.88,23.81,0.3333],"fl_faerbebottiche_winter":[24.88,23.81,0.3333],"fl_flachs":[18.5,25.0,0.3333],"fl_flachs_winter":[18.38,24.94,0.3333],"fl_netzgestell":[29.5,28.62,0.3333],"fl_netzgestell_winter":[29.62,28.56,0.3333],"fl_wollballen":[22.5,26.88,0.3333],"fl_wollballen_winter":[22.5,26.88,0.3333],"fl_lastkahn":[50.38,28.44,0.3333],"fl_lastkahn_winter":[50.5,28.5,0.3333],"fl_kaimauer_x":[44.0,37.0,0.3333],"fl_kaimauer_x_winter":[44.0,37.0,0.3333],"fl_kaimauer_y":[44.0,37.0,0.3333],"fl_kaimauer_y_winter":[44.0,37.0,0.3333],"fl_kaimauer_ecke":[44.0,37.0,0.3333],"fl_kaimauer_ecke_winter":[44.0,37.0,0.3333],"fl_kaimauer_x_rand":[44.0,37.0,0.3333],"fl_kaimauer_x_rand_winter":[44.0,37.0,0.3333],"fl_kaimauer_y_rand":[44.0,37.0,0.3333],"fl_kaimauer_y_rand_winter":[44.0,37.0,0.3333],"fl_steinbruecke_x":[44.0,37.0,0.3333],"fl_steinbruecke_x_winter":[44.0,37.0,0.3333],"fl_steinbruecke_y":[44.0,37.0,0.3333],"fl_steinbruecke_y_winter":[44.0,37.0,0.3333],"fl_steinbruecke_ecke_nw_no":[44.0,37.0,0.3333],"fl_steinbruecke_ecke_nw_no_winter":[44.0,37.0,0.3333],"fl_steinbruecke_ecke_nw_sw":[44.0,37.0,0.3333],"fl_steinbruecke_ecke_nw_sw_winter":[44.0,37.0,0.3333],"fl_steinbruecke_ecke_so_no":[44.0,37.0,0.3333],"fl_steinbruecke_ecke_so_no_winter":[44.0,37.0,0.3333],"fl_steinbruecke_ecke_so_sw":[44.0,37.0,0.3333],"fl_steinbruecke_ecke_so_sw_winter":[44.0,37.0,0.3333]});
const FLAND = {"backhaus":[1.3,1.38,"L"],"fachwerk":[1.21,0.62,"R"],"giebel_1":[1.3,0.83,"L"],"giebel_2":[1.44,0.73,"L"],"giebel_3":[1.27,0.74,"L"],"gildehaus":[2.62,0.74,"L"],"godshuis":[3.44,0.84,"L"],"hof":[3.02,0.85,"L"],"kate":[1.38,0.75,"L"],"scheune":[2.07,1.15,"L"],"speicher":[1.53,0.63,"L"],"weberhaus":[1.67,0.76,"L"],"belfried":[0.66,0.66,"L"],"tuchhalle":[4.7,1.17,"L"],"kirche":[1.26,4.64,"L"],"tretkran":[0.9,0.96,"L"],"gravensteen":[4.4,4.4,"L"],"windmuehle":[0.83,0.83,"L"],"tuchstand":[0.81,0.81,"L"],"tuchrahmen":[1.4,1.4,"L"],"bierfaesser":[0.55,0.55,"L"],"faerbebottiche":[0.68,0.68,"L"],"flachs":[0.48,0.48,"L"],"netzgestell":[0.8,0.8,"L"],"wollballen":[0.62,0.62,"L"],"lastkahn":[1.39,1.39,"L"],"kaimauer_x":[1.0,1.0,"L"],"kaimauer_y":[1.0,1.0,"L"],"kaimauer_ecke":[1.0,1.0,"L"],"kaimauer_x_rand":[1.0,1.0,"L"],"kaimauer_y_rand":[1.0,1.0,"L"],"steinbruecke_x":[1.0,1.0,"L"],"steinbruecke_y":[1.0,1.0,"L"],"steinbruecke_ecke_nw_no":[1.0,1.0,"L"],"steinbruecke_ecke_nw_sw":[1.0,1.0,"L"],"steinbruecke_ecke_so_no":[1.0,1.0,"L"],"steinbruecke_ecke_so_sw":[1.0,1.0,"L"]};
function flId(name) { const w = `fl_${name}_winter`; return objSeason() === 3 && ART[w] ? w : `fl_${name}`; }
const flFit = (name, wx, wy, maxSc, minSc) => fitTo(FLAND, name, wx, wy, maxSc, minSc);
// Schornsteine im Bild (Weltpixel)
const FL_RAUCH = { backhaus: [58, 8], fachwerk: [58.25, 8], giebel_1: [28, 10], giebel_2: [32.5, 13], giebel_3: [50, 10.5], gildehaus: [52.5, 8.75], godshuis: [56.75, 18], hof: [55, 10.5], kate: [53.75, 6.75], weberhaus: [61.75, 6.25], speicher: [34.5, 13] };
// Liegt ein Punkt in Flandern? Im Umkreis eines flämischen Ortes und auf dem Land ringsum (bis 30 Felder)
let flSites = null;
function flSiteList() {
  const W = G.world;
  if (!flSites || flSites.W !== W) flSites = { W, list: W.sites.filter((s) => s.realm === 'fl') };
  return flSites.list;
}
function inFlandersXY(x, y) { return flSiteList().some((s) => Math.abs(s.x - x) < s.clear + 30 && Math.abs(s.y - y) < s.clear + 30 && Math.hypot(s.x - x, s.y - y) < s.clear + 30); }
// In einer flämischen Stadt oder einem Markt (für Kaimauern)
function inFlemishTown(x, y) { return flSiteList().some((s) => (s.type === 'stadt' || s.type === 'markt') && Math.hypot(s.x - x, s.y - y) < s.clear); }
function flemish(b) { if (b._fl === undefined) b._fl = inFlandersXY(b.x, b.y); return b._fl; }
function siteOf(b) { if (b._site === undefined) b._site = (b.site && G.world.sites.find((s) => s.id === b.site)) || null; return b._site; }
// Häuser: in Städten und Märkten Backstein mit Treppengiebel, Speicher und Fachwerk; auf dem Land Höfe, Katen und
// Weberhäuser mit Strohdach; Schuppen als Scheune, die Schmiede als Backhaus mit Ofen. Unter den passenden das, dessen Grundriss der Form am nächsten kommt.
const FL_STADT = ['giebel_1', 'giebel_2', 'giebel_3', 'gildehaus', 'speicher', 'fachwerk', 'weberhaus'];
const FL_LAND = ['kate', 'hof', 'weberhaus', 'kate'];
function flHouse(b) {
  const s = siteOf(b), town = s && (s.type === 'stadt' || s.type === 'markt');
  const list = b.wall === 'wood' && !b.lit ? ['scheune'] : b.smithy ? ['backhaus', 'scheune'] : town ? FL_STADT : FL_LAND;
  const A = Math.max(b.wx, b.wy) / Math.min(b.wx, b.wy);
  const misfit = (n) => { const [fw, fh] = FLAND[n], a = Math.max(fw, fh) / Math.min(fw, fh); return Math.max(a / A, A / a); };
  const have = list.filter((n) => ART[`fl_${n}`]);
  let ok = have.filter((n) => misfit(n) <= (town ? 1.8 : 1.9));
  if (!ok.length && have.length) ok = [have.reduce((a, n) => (misfit(n) < misfit(a) ? n : a))];
  if (!ok.length) return null;
  const name = ok[Math.min(ok.length - 1, Math.floor(hash2(Math.round(b.x * 10), Math.round(b.y * 10), 7) * ok.length))];
  const f = flFit(name, b.wx, b.wy, 1.15, 0.6);
  return { id: flId(name), base: `fl_${name}`, name, fl: true, flip: f.flip, sc: f.sc };
}
// ---------------------------------------------------------------- Häuser aus dem Blender-Baukasten (tools/haus_baukasten.py)
// Je Gegend Häuser des 12. Jahrhunderts in Spielgröße, gerendert mit derselben Kamera und Sonne wie die Figuren; der
// Schatten liegt schon im Bild. Sie gelten in allen Reichen der Karte (20 Bauweisen, Zuordnung in KIT_REICH), wenn in
// den Optionen „Häuser: Baukasten“ gewählt ist (Standard). KIT: Grundfläche
// in Kacheln beim Maßstab 1 und Türseite; KIT_RAUCH: Rauchpunkt im Bild (Weltpixel, wie YORK_RAUCH).
// KIT-ANFANG (erzeugt von tools/haus_packen.py)
Object.assign(P5, {"haus_alpen_blockhaus":[63.55,63.08,0.33448],"haus_alpen_blockhaus_winter":[58.53,61.08,0.33448],"haus_alpen_laden":[61.54,76.8,0.33448],"haus_alpen_laden_winter":[58.87,74.45,0.33448],"haus_alpen_schmiede":[61.88,62.08,0.33448],"haus_alpen_schmiede_winter":[56.19,60.07,0.33448],"haus_alpen_staenderhaus":[54.85,72.45,0.33448],"haus_alpen_staenderhaus_winter":[50.17,69.77,0.33448],"haus_alpen_steinhaus":[54.19,70.44,0.33448],"haus_alpen_steinhaus_winter":[51.18,68.1,0.33448],"haus_alpen_taverne":[62.88,75.79,0.33448],"haus_alpen_taverne_winter":[61.54,73.45,0.33448],"haus_alpen_werk_backhaus":[55.86,72.45,0.33448],"haus_alpen_werk_backhaus_winter":[52.51,69.77,0.33448],"haus_alpen_werk_bleiche":[55.52,72.45,0.33448],"haus_alpen_werk_bleiche_winter":[50.51,69.77,0.33448],"haus_alpen_werk_brauhaus":[54.52,72.45,0.33448],"haus_alpen_werk_brauhaus_winter":[49.84,69.77,0.33448],"haus_alpen_werk_faerberei":[54.85,72.45,0.33448],"haus_alpen_werk_faerberei_winter":[49.84,69.77,0.33448],"haus_alpen_werk_gerberei":[54.85,72.45,0.33448],"haus_alpen_werk_gerberei_winter":[49.84,69.77,0.33448],"haus_alpen_werk_toepferei":[55.86,72.45,0.33448],"haus_alpen_werk_toepferei_winter":[50.51,69.77,0.33448],"haus_alpen_werk_zimmerei":[55.86,72.45,0.33448],"haus_alpen_werk_zimmerei_winter":[50.17,69.77,0.33448],"haus_andalus_hofhaus":[53.18,71.11,0.33448],"haus_andalus_hofhaus_winter":[53.18,71.11,0.33448],"haus_andalus_laden":[54.52,59.07,0.33448],"haus_andalus_laden_winter":[52.51,59.07,0.33448],"haus_andalus_lehmhaus":[48.5,62.08,0.33448],"haus_andalus_lehmhaus_winter":[48.5,62.08,0.33448],"haus_andalus_schmiede":[48.5,62.08,0.33448],"haus_andalus_schmiede_winter":[48.5,62.08,0.33448],"haus_andalus_taverne":[57.86,64.42,0.33448],"haus_andalus_taverne_winter":[56.53,64.42,0.33448],"haus_andalus_werk_backhaus":[49.84,61.08,0.33448],"haus_andalus_werk_backhaus_winter":[48.5,61.08,0.33448],"haus_andalus_werk_gerberei":[48.83,61.08,0.33448],"haus_andalus_werk_gerberei_winter":[48.16,61.08,0.33448],"haus_andalus_werk_toepferei":[48.83,61.08,0.33448],"haus_andalus_werk_toepferei_winter":[48.16,61.08,0.33448],"haus_andalus_werk_zimmerei":[49.5,61.08,0.33448],"haus_andalus_werk_zimmerei_winter":[48.5,61.08,0.33448],"haus_andalus_ziegelhaus":[49.17,61.08,0.33448],"haus_andalus_ziegelhaus_winter":[48.5,61.08,0.33448],"haus_aquitanien_bauernhaus":[52.85,56.39,0.33448],"haus_aquitanien_bauernhaus_winter":[49.84,56.39,0.33448],"haus_aquitanien_hof":[61.54,63.42,0.33448],"haus_aquitanien_hof_winter":[56.19,63.08,0.33448],"haus_aquitanien_laden":[52.85,100.88,0.33448],"haus_aquitanien_laden_winter":[51.51,98.54,0.33448],"haus_aquitanien_schmiede":[54.52,56.73,0.33448],"haus_aquitanien_schmiede_winter":[49.84,56.39,0.33448],"haus_aquitanien_stadthaus":[51.51,103.22,0.33448],"haus_aquitanien_stadthaus_winter":[51.18,100.88,0.33448],"haus_aquitanien_taverne":[60.54,104.89,0.33448],"haus_aquitanien_taverne_winter":[59.87,104.22,0.33448],"haus_aquitanien_tuffhaus":[51.18,84.82,0.33448],"haus_aquitanien_tuffhaus_winter":[49.17,82.48,0.33448],"haus_aquitanien_werk_backhaus":[52.18,103.22,0.33448],"haus_aquitanien_werk_backhaus_winter":[51.18,100.88,0.33448],"haus_aquitanien_werk_gerberei":[51.18,103.22,0.33448],"haus_aquitanien_werk_gerberei_winter":[50.84,100.88,0.33448],"haus_aquitanien_werk_toepferei":[51.51,103.22,0.33448],"haus_aquitanien_werk_toepferei_winter":[51.18,100.88,0.33448],"haus_aquitanien_werk_zimmerei":[51.84,103.22,0.33448],"haus_aquitanien_werk_zimmerei_winter":[51.18,100.88,0.33448],"haus_aragon_laden":[60.21,80.14,0.33448],"haus_aragon_laden_winter":[54.85,79.14,0.33448],"haus_aragon_pyrenaeenhaus":[52.51,84.49,0.33448],"haus_aragon_pyrenaeenhaus_winter":[51.18,82.15,0.33448],"haus_aragon_schmiede":[51.84,84.15,0.33448],"haus_aragon_schmiede_winter":[50.51,81.81,0.33448],"haus_aragon_steinhaus":[51.18,67.1,0.33448],"haus_aragon_steinhaus_winter":[49.5,66.09,0.33448],"haus_aragon_taverne":[60.87,70.44,0.33448],"haus_aragon_taverne_winter":[58.2,69.44,0.33448],"haus_aragon_turmhaus":[45.15,89.51,0.33448],"haus_aragon_turmhaus_winter":[44.82,87.5,0.33448],"haus_aragon_werk_backhaus":[51.51,67.1,0.33448],"haus_aragon_werk_backhaus_winter":[49.5,66.09,0.33448],"haus_aragon_werk_gerberei":[49.84,67.1,0.33448],"haus_aragon_werk_gerberei_winter":[49.5,66.09,0.33448],"haus_aragon_werk_toepferei":[50.17,67.1,0.33448],"haus_aragon_werk_toepferei_winter":[49.5,66.43,0.33448],"haus_aragon_werk_zimmerei":[50.51,67.1,0.33448],"haus_aragon_werk_zimmerei_winter":[49.84,66.09,0.33448],"haus_bruecke_holz_ecke_nw_no":[31.0,31.67,0.33333],"haus_bruecke_holz_ecke_nw_no_winter":[31.0,31.67,0.33333],"haus_bruecke_holz_ecke_nw_sw":[31.0,31.33,0.33333],"haus_bruecke_holz_ecke_nw_sw_winter":[31.0,31.33,0.33333],"haus_bruecke_holz_ecke_so_no":[27.67,31.67,0.33333],"haus_bruecke_holz_ecke_so_no_winter":[27.67,31.67,0.33333],"haus_bruecke_holz_ecke_so_sw":[31.0,29.67,0.33333],"haus_bruecke_holz_ecke_so_sw_winter":[31.0,29.67,0.33333],"haus_bruecke_holz_x":[31.0,31.33,0.33333],"haus_bruecke_holz_x_winter":[31.0,31.33,0.33333],"haus_bruecke_holz_y":[31.0,31.67,0.33333],"haus_bruecke_holz_y_winter":[31.0,31.67,0.33333],"haus_bruecke_stein_ecke_nw_no":[34.67,29.67,0.33333],"haus_bruecke_stein_ecke_nw_no_winter":[34.67,29.67,0.33333],"haus_bruecke_stein_ecke_nw_sw":[34.67,29.33,0.33333],"haus_bruecke_stein_ecke_nw_sw_winter":[34.67,29.33,0.33333],"haus_bruecke_stein_ecke_so_no":[32.67,29.67,0.33333],"haus_bruecke_stein_ecke_so_no_winter":[32.67,29.67,0.33333],"haus_bruecke_stein_ecke_so_sw":[34.67,28.0,0.33333],"haus_bruecke_stein_ecke_so_sw_winter":[34.67,28.0,0.33333],"haus_bruecke_stein_x":[38.67,29.67,0.33333],"haus_bruecke_stein_x_winter":[38.67,29.67,0.33333],"haus_bruecke_stein_y":[38.67,29.33,0.33333],"haus_bruecke_stein_y_winter":[38.67,29.33,0.33333],"haus_dom_aquitanisch":[180.33,288.63,0.33333],"haus_dom_aquitanisch_bau":[179.0,217.97,0.33333],"haus_dom_aquitanisch_bau_winter":[178.67,217.97,0.33333],"haus_dom_aquitanisch_winter":[180.0,288.63,0.33333],"haus_dom_backstein":[195.33,354.83,0.33333],"haus_dom_backstein_bau":[191.0,354.8,0.33333],"haus_dom_backstein_bau_winter":[190.33,354.8,0.33333],"haus_dom_backstein_winter":[190.33,354.83,0.33333],"haus_dom_franzoesisch":[172.67,311.93,0.33333],"haus_dom_franzoesisch_bau":[174.0,312.13,0.33333],"haus_dom_franzoesisch_bau_winter":[170.33,312.13,0.33333],"haus_dom_franzoesisch_winter":[170.67,311.93,0.33333],"haus_dom_iberisch":[164.33,245.0,0.33333],"haus_dom_iberisch_bau":[166.33,244.87,0.33333],"haus_dom_iberisch_bau_winter":[165.33,244.87,0.33333],"haus_dom_iberisch_winter":[164.0,245.0,0.33333],"haus_dom_italienisch":[179.0,375.77,0.33333],"haus_dom_italienisch_bau":[167.67,375.77,0.33333],"haus_dom_italienisch_bau_winter":[167.33,375.77,0.33333],"haus_dom_italienisch_winter":[179.0,375.77,0.33333],"haus_dom_normannisch":[169.0,281.97,0.33333],"haus_dom_normannisch_bau":[169.67,281.8,0.33333],"haus_dom_normannisch_bau_winter":[167.0,281.8,0.33333],"haus_dom_normannisch_winter":[168.0,281.97,0.33333],"haus_dom_pisanisch":[232.0,232.2,0.33333],"haus_dom_pisanisch_bau":[232.0,232.2,0.33333],"haus_dom_pisanisch_bau_winter":[231.67,232.2,0.33333],"haus_dom_pisanisch_winter":[231.33,232.2,0.33333],"haus_dom_polnisch":[171.0,290.83,0.33333],"haus_dom_polnisch_bau":[168.33,233.47,0.33333],"haus_dom_polnisch_bau_winter":[167.0,233.47,0.33333],"haus_dom_polnisch_winter":[165.67,290.83,0.33333],"haus_dom_rheinisch":[206.0,299.87,0.33333],"haus_dom_rheinisch_bau":[194.0,284.67,0.33333],"haus_dom_rheinisch_bau_winter":[194.0,284.67,0.33333],"haus_dom_rheinisch_winter":[198.67,299.87,0.33333],"haus_dom_sizilianisch":[166.33,283.93,0.33333],"haus_dom_sizilianisch_bau":[167.0,211.47,0.33333],"haus_dom_sizilianisch_bau_winter":[166.33,211.8,0.33333],"haus_dom_sizilianisch_winter":[165.67,283.93,0.33333],"haus_dom_skandinavisch":[176.0,285.27,0.33333],"haus_dom_skandinavisch_bau":[173.67,285.17,0.33333],"haus_dom_skandinavisch_bau_winter":[173.33,285.17,0.33333],"haus_dom_skandinavisch_winter":[175.33,285.27,0.33333],"haus_dom_tolosanisch":[161.0,313.43,0.33333],"haus_dom_tolosanisch_bau":[162.0,313.43,0.33333],"haus_dom_tolosanisch_bau_winter":[160.0,313.43,0.33333],"haus_dom_tolosanisch_winter":[159.67,313.43,0.33333],"haus_dorfkirche_angel":[90.67,96.87,0.33333],"haus_dorfkirche_angel_winter":[89.0,96.87,0.33333],"haus_dorfkirche_frz":[83.0,137.6,0.33333],"haus_dorfkirche_frz_winter":[82.0,137.6,0.33333],"haus_dorfkirche_kelt":[86.33,108.8,0.33333],"haus_dorfkirche_kelt_winter":[85.67,108.8,0.33333],"haus_dorfkirche_nord":[97.33,104.23,0.33333],"haus_dorfkirche_nord_winter":[95.67,104.23,0.33333],"haus_dorfkirche_osten":[97.67,106.2,0.33333],"haus_dorfkirche_osten_winter":[96.0,106.2,0.33333],"haus_dorfkirche_reich":[100.67,190.17,0.33333],"haus_dorfkirche_reich_winter":[97.0,190.17,0.33333],"haus_dorfkirche_skand":[95.33,140.37,0.33333],"haus_dorfkirche_skand_winter":[92.67,140.37,0.33333],"haus_dorfkirche_sued":[73.67,88.9,0.33333],"haus_dorfkirche_sued_winter":[73.67,88.9,0.33333],"haus_dorfkirche_ungarn":[58.0,104.4,0.33333],"haus_dorfkirche_ungarn_winter":[57.67,104.4,0.33333],"haus_england_fachwerkhaus":[56.19,67.43,0.33448],"haus_england_fachwerkhaus_winter":[51.51,65.09,0.33448],"haus_england_kate":[50.51,55.72,0.33448],"haus_england_kate_winter":[46.49,52.71,0.33448],"haus_england_laden":[62.88,99.21,0.33448],"haus_england_laden_winter":[61.54,96.53,0.33448],"haus_england_langhaus":[53.85,65.09,0.33448],"haus_england_langhaus_winter":[50.51,61.41,0.33448],"haus_england_schmiede":[50.17,62.75,0.33448],"haus_england_schmiede_winter":[45.82,59.07,0.33448],"haus_england_stadthaus":[61.54,101.55,0.33448],"haus_england_stadthaus_winter":[60.21,99.21,0.33448],"haus_england_steinhaus":[49.17,83.49,0.33448],"haus_england_steinhaus_winter":[48.83,81.14,0.33448],"haus_england_taverne":[63.55,71.11,0.33448],"haus_england_taverne_winter":[61.54,68.43,0.33448],"haus_england_werk_backhaus":[58.2,67.43,0.33448],"haus_england_werk_backhaus_winter":[53.52,65.09,0.33448],"haus_england_werk_brauhaus":[58.2,67.43,0.33448],"haus_england_werk_brauhaus_winter":[52.51,65.09,0.33448],"haus_england_werk_faerberei":[56.53,67.43,0.33448],"haus_england_werk_faerberei_winter":[52.18,65.09,0.33448],"haus_england_werk_gerberei":[55.86,67.43,0.33448],"haus_england_werk_gerberei_winter":[52.18,65.09,0.33448],"haus_england_werk_toepferei":[57.86,67.43,0.33448],"haus_england_werk_toepferei_winter":[52.18,65.09,0.33448],"haus_england_werk_zimmerei":[57.86,67.43,0.33448],"haus_england_werk_zimmerei_winter":[52.51,65.09,0.33448],"haus_frankreich_fachwerkhaus":[55.52,68.1,0.33448],"haus_frankreich_fachwerkhaus_winter":[49.84,64.42,0.33448],"haus_frankreich_laden":[61.88,102.55,0.33448],"haus_frankreich_laden_winter":[61.54,99.88,0.33448],"haus_frankreich_schmiede":[54.52,67.1,0.33448],"haus_frankreich_schmiede_winter":[49.17,63.42,0.33448],"haus_frankreich_stadthaus":[51.51,97.2,0.33448],"haus_frankreich_stadthaus_winter":[49.84,94.86,0.33448],"haus_frankreich_steinhaus":[49.84,93.85,0.33448],"haus_frankreich_steinhaus_winter":[49.17,91.18,0.33448],"haus_frankreich_taverne":[61.54,100.54,0.33448],"haus_frankreich_taverne_winter":[61.54,98.2,0.33448],"haus_frankreich_werk_backhaus":[53.85,97.2,0.33448],"haus_frankreich_werk_backhaus_winter":[52.18,94.86,0.33448],"haus_frankreich_werk_bleiche":[51.84,97.2,0.33448],"haus_frankreich_werk_bleiche_winter":[49.84,94.86,0.33448],"haus_frankreich_werk_brauhaus":[52.85,97.2,0.33448],"haus_frankreich_werk_brauhaus_winter":[50.51,94.86,0.33448],"haus_frankreich_werk_faerberei":[52.51,97.2,0.33448],"haus_frankreich_werk_faerberei_winter":[49.84,94.86,0.33448],"haus_frankreich_werk_gerberei":[51.51,97.2,0.33448],"haus_frankreich_werk_gerberei_winter":[49.17,94.86,0.33448],"haus_frankreich_werk_toepferei":[52.18,97.2,0.33448],"haus_frankreich_werk_toepferei_winter":[50.51,94.86,0.33448],"haus_frankreich_werk_zimmerei":[52.18,97.2,0.33448],"haus_frankreich_werk_zimmerei_winter":[50.17,94.86,0.33448],"haus_hafen_andalus_bootshaus":[73.0,73.03,0.33333],"haus_hafen_andalus_bootshaus_winter":[72.67,73.03,0.33333],"haus_hafen_andalus_speicher":[66.0,87.1,0.33333],"haus_hafen_andalus_speicher_winter":[66.0,87.1,0.33333],"haus_hafen_atlantik_bootshaus":[68.67,64.63,0.33333],"haus_hafen_atlantik_bootshaus_winter":[68.67,64.63,0.33333],"haus_hafen_atlantik_speicher":[67.33,106.4,0.33333],"haus_hafen_atlantik_speicher_winter":[67.0,106.4,0.33333],"haus_hafen_keltisch_bootshaus":[59.0,53.3,0.33333],"haus_hafen_keltisch_bootshaus_winter":[58.0,53.3,0.33333],"haus_hafen_keltisch_speicher":[62.33,62.63,0.33333],"haus_hafen_keltisch_speicher_winter":[61.0,62.63,0.33333],"haus_hafen_mittelmeer_bootshaus":[81.33,76.77,0.33333],"haus_hafen_mittelmeer_bootshaus_winter":[80.67,76.77,0.33333],"haus_hafen_mittelmeer_speicher":[81.0,95.67,0.33333],"haus_hafen_mittelmeer_speicher_winter":[80.33,95.33,0.33333],"haus_hafen_nord_bootshaus":[56.0,62.67,0.33333],"haus_hafen_nord_bootshaus_winter":[55.33,62.67,0.33333],"haus_hafen_nord_speicher":[69.67,117.5,0.33333],"haus_hafen_nord_speicher_winter":[67.67,117.5,0.33333],"haus_hafen_skandinavien_bootshaus":[60.33,49.97,0.33333],"haus_hafen_skandinavien_bootshaus_winter":[60.33,49.97,0.33333],"haus_hafen_skandinavien_speicher":[84.67,93.53,0.33333],"haus_hafen_skandinavien_speicher_winter":[84.0,93.53,0.33333],"haus_irland_kate":[49.17,54.05,0.33448],"haus_irland_kate_winter":[45.49,50.71,0.33448],"haus_irland_laden":[57.86,57.06,0.33448],"haus_irland_laden_winter":[52.51,53.38,0.33448],"haus_irland_oratorium":[39.47,57.4,0.33448],"haus_irland_oratorium_winter":[35.45,54.72,0.33448],"haus_irland_rundhaus":[45.15,46.69,0.33448],"haus_irland_rundhaus_winter":[36.46,46.69,0.33448],"haus_irland_schmiede":[49.84,54.05,0.33448],"haus_irland_schmiede_winter":[45.49,50.04,0.33448],"haus_irland_taverne":[60.54,57.4,0.33448],"haus_irland_taverne_winter":[57.2,53.38,0.33448],"haus_irland_werk_backhaus":[50.51,54.05,0.33448],"haus_irland_werk_backhaus_winter":[46.83,50.04,0.33448],"haus_irland_werk_brauhaus":[50.51,54.05,0.33448],"haus_irland_werk_brauhaus_winter":[45.82,50.04,0.33448],"haus_irland_werk_gerberei":[49.17,54.05,0.33448],"haus_irland_werk_gerberei_winter":[45.82,50.04,0.33448],"haus_irland_werk_toepferei":[49.84,54.05,0.33448],"haus_irland_werk_toepferei_winter":[45.49,50.04,0.33448],"haus_irland_werk_zimmerei":[49.5,54.05,0.33448],"haus_irland_werk_zimmerei_winter":[45.49,50.04,0.33448],"haus_italien_backsteinhaus":[61.54,81.81,0.33448],"haus_italien_backsteinhaus_winter":[55.19,80.14,0.33448],"haus_italien_casa":[56.53,69.77,0.33448],"haus_italien_casa_putz":[48.5,63.08,0.33448],"haus_italien_casa_putz_winter":[47.83,63.08,0.33448],"haus_italien_casa_winter":[51.18,68.77,0.33448],"haus_italien_laden":[53.52,90.18,0.33448],"haus_italien_laden_winter":[51.84,89.17,0.33448],"haus_italien_schmiede":[50.84,69.44,0.33448],"haus_italien_schmiede_winter":[50.17,68.43,0.33448],"haus_italien_stadthaus":[59.2,94.19,0.33448],"haus_italien_stadthaus_winter":[51.51,93.52,0.33448],"haus_italien_taverne":[61.54,73.12,0.33448],"haus_italien_taverne_winter":[61.54,72.11,0.33448],"haus_italien_turm":[43.15,171.95,0.33448],"haus_italien_turm_winter":[42.81,171.95,0.33448],"haus_italien_werk_backhaus":[54.52,69.77,0.33448],"haus_italien_werk_backhaus_winter":[52.51,68.77,0.33448],"haus_italien_werk_faerberei":[53.18,69.77,0.33448],"haus_italien_werk_faerberei_winter":[51.84,68.77,0.33448],"haus_italien_werk_gerberei":[52.85,69.77,0.33448],"haus_italien_werk_gerberei_winter":[51.18,68.77,0.33448],"haus_italien_werk_toepferei":[53.18,69.77,0.33448],"haus_italien_werk_toepferei_winter":[51.84,68.77,0.33448],"haus_italien_werk_zimmerei":[53.52,69.77,0.33448],"haus_italien_werk_zimmerei_winter":[51.51,68.77,0.33448],"haus_kai_andalus_ecke":[33.0,6.67,0.33333],"haus_kai_andalus_ecke_winter":[33.0,6.67,0.33333],"haus_kai_andalus_steg_x":[28.67,15.07,0.33333],"haus_kai_andalus_steg_x_winter":[28.67,15.07,0.33333],"haus_kai_andalus_steg_y":[28.67,14.73,0.33333],"haus_kai_andalus_steg_y_winter":[28.67,14.73,0.33333],"haus_kai_andalus_x":[33.0,6.67,0.33333],"haus_kai_andalus_x_2":[33.0,8.0,0.33333],"haus_kai_andalus_x_2_winter":[33.0,8.0,0.33333],"haus_kai_andalus_x_3":[33.0,6.67,0.33333],"haus_kai_andalus_x_3_winter":[33.0,6.67,0.33333],"haus_kai_andalus_x_rand":[12.67,17.0,0.33333],"haus_kai_andalus_x_rand_winter":[12.67,17.0,0.33333],"haus_kai_andalus_x_winter":[33.0,6.67,0.33333],"haus_kai_andalus_y":[12.67,6.67,0.33333],"haus_kai_andalus_y_2":[12.67,6.67,0.33333],"haus_kai_andalus_y_2_winter":[12.67,6.67,0.33333],"haus_kai_andalus_y_3":[12.67,7.33,0.33333],"haus_kai_andalus_y_3_winter":[12.67,7.33,0.33333],"haus_kai_andalus_y_rand":[33.0,17.0,0.33333],"haus_kai_andalus_y_rand_winter":[33.0,17.0,0.33333],"haus_kai_andalus_y_winter":[12.67,6.67,0.33333],"haus_kai_atlantik_ecke":[35.0,7.0,0.33333],"haus_kai_atlantik_ecke_winter":[35.0,7.33,0.33333],"haus_kai_atlantik_steg_x":[28.33,15.4,0.33333],"haus_kai_atlantik_steg_x_winter":[28.33,15.4,0.33333],"haus_kai_atlantik_steg_y":[28.33,15.4,0.33333],"haus_kai_atlantik_steg_y_winter":[28.33,15.4,0.33333],"haus_kai_atlantik_x":[35.0,5.67,0.33333],"haus_kai_atlantik_x_2":[35.0,5.67,0.33333],"haus_kai_atlantik_x_2_winter":[35.0,5.67,0.33333],"haus_kai_atlantik_x_3":[35.0,5.67,0.33333],"haus_kai_atlantik_x_3_winter":[35.0,5.67,0.33333],"haus_kai_atlantik_x_rand":[11.0,17.67,0.33333],"haus_kai_atlantik_x_rand_winter":[11.0,17.67,0.33333],"haus_kai_atlantik_x_winter":[35.0,5.67,0.33333],"haus_kai_atlantik_y":[11.0,5.67,0.33333],"haus_kai_atlantik_y_2":[11.0,5.67,0.33333],"haus_kai_atlantik_y_2_winter":[11.0,5.67,0.33333],"haus_kai_atlantik_y_3":[11.0,7.0,0.33333],"haus_kai_atlantik_y_3_winter":[11.0,7.0,0.33333],"haus_kai_atlantik_y_rand":[33.0,18.0,0.33333],"haus_kai_atlantik_y_rand_winter":[33.0,18.0,0.33333],"haus_kai_atlantik_y_winter":[11.0,5.67,0.33333],"haus_kai_keltisch_ecke":[33.33,4.67,0.33333],"haus_kai_keltisch_ecke_winter":[33.33,4.67,0.33333],"haus_kai_keltisch_steg_x":[27.33,14.07,0.33333],"haus_kai_keltisch_steg_x_winter":[27.33,14.07,0.33333],"haus_kai_keltisch_steg_y":[27.0,14.4,0.33333],"haus_kai_keltisch_steg_y_winter":[27.0,14.4,0.33333],"haus_kai_keltisch_x":[33.33,5.0,0.33333],"haus_kai_keltisch_x_2":[33.67,4.67,0.33333],"haus_kai_keltisch_x_2_winter":[33.67,4.67,0.33333],"haus_kai_keltisch_x_3":[33.33,5.67,0.33333],"haus_kai_keltisch_x_3_winter":[33.33,6.0,0.33333],"haus_kai_keltisch_x_rand":[8.0,17.0,0.33333],"haus_kai_keltisch_x_rand_winter":[8.0,17.0,0.33333],"haus_kai_keltisch_x_winter":[33.33,4.67,0.33333],"haus_kai_keltisch_y":[8.0,4.67,0.33333],"haus_kai_keltisch_y_2":[8.0,4.67,0.33333],"haus_kai_keltisch_y_2_winter":[8.0,4.67,0.33333],"haus_kai_keltisch_y_3":[8.0,9.33,0.33333],"haus_kai_keltisch_y_3_winter":[8.0,9.33,0.33333],"haus_kai_keltisch_y_rand":[32.67,17.0,0.33333],"haus_kai_keltisch_y_rand_winter":[32.67,17.0,0.33333],"haus_kai_keltisch_y_winter":[8.0,4.67,0.33333],"haus_kai_mittelmeer_ecke":[33.33,9.33,0.33333],"haus_kai_mittelmeer_ecke_winter":[33.33,9.33,0.33333],"haus_kai_mittelmeer_steg_x":[28.67,14.73,0.33333],"haus_kai_mittelmeer_steg_x_winter":[28.67,14.73,0.33333],"haus_kai_mittelmeer_steg_y":[28.67,14.73,0.33333],"haus_kai_mittelmeer_steg_y_winter":[28.67,14.73,0.33333],"haus_kai_mittelmeer_x":[33.33,8.67,0.33333],"haus_kai_mittelmeer_x_2":[33.33,7.33,0.33333],"haus_kai_mittelmeer_x_2_winter":[33.33,7.33,0.33333],"haus_kai_mittelmeer_x_3":[33.33,7.33,0.33333],"haus_kai_mittelmeer_x_3_winter":[33.33,7.33,0.33333],"haus_kai_mittelmeer_x_rand":[14.0,17.33,0.33333],"haus_kai_mittelmeer_x_rand_winter":[14.0,17.33,0.33333],"haus_kai_mittelmeer_x_winter":[33.33,8.33,0.33333],"haus_kai_mittelmeer_y":[14.0,7.0,0.33333],"haus_kai_mittelmeer_y_2":[14.0,7.0,0.33333],"haus_kai_mittelmeer_y_2_winter":[14.0,7.0,0.33333],"haus_kai_mittelmeer_y_3":[14.0,7.33,0.33333],"haus_kai_mittelmeer_y_3_winter":[14.0,7.33,0.33333],"haus_kai_mittelmeer_y_rand":[33.33,17.33,0.33333],"haus_kai_mittelmeer_y_rand_winter":[33.33,17.33,0.33333],"haus_kai_mittelmeer_y_winter":[14.0,7.0,0.33333],"haus_kai_nord_ecke":[37.0,8.67,0.33333],"haus_kai_nord_ecke_winter":[37.0,9.33,0.33333],"haus_kai_nord_steg_x":[26.67,13.73,0.33333],"haus_kai_nord_steg_x_winter":[26.67,13.73,0.33333],"haus_kai_nord_steg_y":[27.33,14.07,0.33333],"haus_kai_nord_steg_y_winter":[27.33,14.07,0.33333],"haus_kai_nord_x":[37.0,8.0,0.33333],"haus_kai_nord_x_2":[37.0,7.67,0.33333],"haus_kai_nord_x_2_winter":[37.0,7.67,0.33333],"haus_kai_nord_x_3":[37.0,8.0,0.33333],"haus_kai_nord_x_3_winter":[37.0,8.0,0.33333],"haus_kai_nord_x_rand":[15.33,17.67,0.33333],"haus_kai_nord_x_rand_winter":[15.33,17.67,0.33333],"haus_kai_nord_x_winter":[37.0,8.0,0.33333],"haus_kai_nord_y":[13.33,7.67,0.33333],"haus_kai_nord_y_2":[14.33,8.0,0.33333],"haus_kai_nord_y_2_winter":[14.33,8.0,0.33333],"haus_kai_nord_y_3":[15.0,8.33,0.33333],"haus_kai_nord_y_3_winter":[15.0,8.33,0.33333],"haus_kai_nord_y_rand":[32.67,17.33,0.33333],"haus_kai_nord_y_rand_winter":[32.67,17.33,0.33333],"haus_kai_nord_y_winter":[13.33,7.67,0.33333],"haus_kai_skandinavien_ecke":[36.0,6.33,0.33333],"haus_kai_skandinavien_ecke_winter":[36.0,6.33,0.33333],"haus_kai_skandinavien_steg_x":[26.67,13.73,0.33333],"haus_kai_skandinavien_steg_x_winter":[26.67,13.73,0.33333],"haus_kai_skandinavien_steg_y":[27.0,14.4,0.33333],"haus_kai_skandinavien_steg_y_winter":[27.0,14.4,0.33333],"haus_kai_skandinavien_x":[36.0,6.67,0.33333],"haus_kai_skandinavien_x_2":[36.0,7.67,0.33333],"haus_kai_skandinavien_x_2_winter":[36.0,7.33,0.33333],"haus_kai_skandinavien_x_3":[36.0,8.33,0.33333],"haus_kai_skandinavien_x_3_winter":[36.0,9.0,0.33333],"haus_kai_skandinavien_x_rand":[13.0,18.0,0.33333],"haus_kai_skandinavien_x_rand_winter":[13.0,18.0,0.33333],"haus_kai_skandinavien_x_winter":[36.0,6.67,0.33333],"haus_kai_skandinavien_y":[11.67,7.33,0.33333],"haus_kai_skandinavien_y_2":[12.67,7.0,0.33333],"haus_kai_skandinavien_y_2_winter":[12.67,7.0,0.33333],"haus_kai_skandinavien_y_3":[13.0,7.67,0.33333],"haus_kai_skandinavien_y_3_winter":[12.67,7.67,0.33333],"haus_kai_skandinavien_y_rand":[35.67,18.33,0.33333],"haus_kai_skandinavien_y_rand_winter":[35.67,18.33,0.33333],"haus_kai_skandinavien_y_winter":[11.67,7.33,0.33333],"haus_kapelle_angel":[61.67,84.93,0.33333],"haus_kapelle_angel_winter":[61.67,84.93,0.33333],"haus_kapelle_frz":[57.33,86.93,0.33333],"haus_kapelle_frz_winter":[56.33,86.93,0.33333],"haus_kapelle_kelt":[54.33,95.53,0.33333],"haus_kapelle_kelt_winter":[54.0,95.53,0.33333],"haus_kapelle_nord":[61.33,77.57,0.33333],"haus_kapelle_nord_winter":[61.33,77.57,0.33333],"haus_kapelle_osten":[63.67,96.63,0.33333],"haus_kapelle_osten_winter":[63.33,96.63,0.33333],"haus_kapelle_reich":[60.67,95.8,0.33333],"haus_kapelle_reich_winter":[60.67,95.8,0.33333],"haus_kapelle_skand":[65.33,124.43,0.33333],"haus_kapelle_skand_winter":[64.67,124.43,0.33333],"haus_kapelle_sued":[52.67,71.5,0.33333],"haus_kapelle_sued_winter":[52.67,71.5,0.33333],"haus_kapelle_ungarn":[48.33,82.57,0.33333],"haus_kapelle_ungarn_winter":[48.0,82.57,0.33333],"haus_kastilien_laden":[63.89,78.13,0.33448],"haus_kastilien_laden_winter":[62.55,77.13,0.33448],"haus_kastilien_lehmhaus":[57.2,56.73,0.33448],"haus_kastilien_lehmhaus_winter":[52.51,55.72,0.33448],"haus_kastilien_lehmziegelhaus":[51.51,56.39,0.33448],"haus_kastilien_lehmziegelhaus_winter":[49.17,56.39,0.33448],"haus_kastilien_schmiede":[53.18,56.06,0.33448],"haus_kastilien_schmiede_winter":[50.17,54.72,0.33448],"haus_kastilien_stadthaus":[59.87,82.82,0.33448],"haus_kastilien_stadthaus_winter":[54.19,81.81,0.33448],"haus_kastilien_steinhaus":[53.85,67.43,0.33448],"haus_kastilien_steinhaus_winter":[51.18,66.43,0.33448],"haus_kastilien_taverne":[63.55,86.5,0.33448],"haus_kastilien_taverne_winter":[61.54,85.49,0.33448],"haus_kastilien_werk_backhaus":[61.21,82.82,0.33448],"haus_kastilien_werk_backhaus_winter":[56.86,81.81,0.33448],"haus_kastilien_werk_gerberei":[60.21,82.82,0.33448],"haus_kastilien_werk_gerberei_winter":[55.19,81.81,0.33448],"haus_kastilien_werk_toepferei":[60.21,82.82,0.33448],"haus_kastilien_werk_toepferei_winter":[54.85,82.15,0.33448],"haus_kastilien_werk_zimmerei":[61.21,82.82,0.33448],"haus_kastilien_werk_zimmerei_winter":[53.85,81.81,0.33448],"haus_kirche_aquitanisch":[136.33,241.53,0.33333],"haus_kirche_aquitanisch_winter":[136.0,241.53,0.33333],"haus_kirche_backstein":[156.67,259.4,0.33333],"haus_kirche_backstein_winter":[155.0,259.4,0.33333],"haus_kirche_franzoesisch":[140.33,233.17,0.33333],"haus_kirche_franzoesisch_winter":[137.0,233.17,0.33333],"haus_kirche_iberisch":[129.0,204.9,0.33333],"haus_kirche_iberisch_winter":[128.67,204.9,0.33333],"haus_kirche_italienisch":[130.33,314.8,0.33333],"haus_kirche_italienisch_winter":[129.0,314.8,0.33333],"haus_kirche_normannisch":[129.33,228.2,0.33333],"haus_kirche_normannisch_winter":[128.33,228.2,0.33333],"haus_kirche_pisanisch":[120.0,159.43,0.33333],"haus_kirche_pisanisch_winter":[119.67,159.43,0.33333],"haus_kirche_polnisch":[129.67,238.73,0.33333],"haus_kirche_polnisch_winter":[123.67,238.73,0.33333],"haus_kirche_rheinisch":[166.33,247.77,0.33333],"haus_kirche_rheinisch_winter":[165.33,247.77,0.33333],"haus_kirche_sizilianisch":[133.0,164.1,0.33333],"haus_kirche_sizilianisch_winter":[133.0,164.1,0.33333],"haus_kirche_skandinavisch":[128.33,183.07,0.33333],"haus_kirche_skandinavisch_winter":[127.67,183.07,0.33333],"haus_kirche_tolosanisch":[126.0,273.93,0.33333],"haus_kirche_tolosanisch_winter":[125.33,273.93,0.33333],"haus_kloster_aquitanisch":[128.67,138.2,0.33333],"haus_kloster_aquitanisch_winter":[128.33,139.87,0.33333],"haus_kloster_backstein":[137.67,149.2,0.33333],"haus_kloster_backstein_winter":[137.33,149.2,0.33333],"haus_kloster_franzoesisch":[130.0,153.67,0.33333],"haus_kloster_franzoesisch_winter":[126.67,153.67,0.33333],"haus_kloster_iberisch":[126.67,134.83,0.33333],"haus_kloster_iberisch_winter":[126.33,134.83,0.33333],"haus_kloster_italienisch":[127.0,134.8,0.33333],"haus_kloster_italienisch_winter":[126.67,134.8,0.33333],"haus_kloster_normannisch":[129.33,147.23,0.33333],"haus_kloster_normannisch_winter":[127.33,147.23,0.33333],"haus_kloster_pisanisch":[127.67,139.8,0.33333],"haus_kloster_pisanisch_winter":[127.33,139.8,0.33333],"haus_kloster_polnisch":[130.0,147.8,0.33333],"haus_kloster_polnisch_winter":[130.0,147.8,0.33333],"haus_kloster_rheinisch":[141.67,147.63,0.33333],"haus_kloster_rheinisch_winter":[140.67,147.63,0.33333],"haus_kloster_sizilianisch":[127.67,134.8,0.33333],"haus_kloster_sizilianisch_winter":[127.33,134.8,0.33333],"haus_kloster_skandinavisch":[130.33,147.8,0.33333],"haus_kloster_skandinavisch_winter":[130.33,147.8,0.33333],"haus_kloster_tolosanisch":[127.0,134.83,0.33333],"haus_kloster_tolosanisch_winter":[127.0,134.83,0.33333],"haus_korsika_granithaus":[47.16,80.81,0.33448],"haus_korsika_granithaus_winter":[47.16,78.47,0.33448],"haus_korsika_kate":[45.82,54.05,0.33448],"haus_korsika_kate_winter":[44.82,51.71,0.33448],"haus_korsika_laden":[53.18,80.14,0.33448],"haus_korsika_laden_winter":[51.18,77.8,0.33448],"haus_korsika_schmiede":[46.16,54.05,0.33448],"haus_korsika_schmiede_winter":[45.15,51.71,0.33448],"haus_korsika_taverne":[59.54,84.49,0.33448],"haus_korsika_taverne_winter":[58.2,82.15,0.33448],"haus_korsika_werk_backhaus":[50.17,80.81,0.33448],"haus_korsika_werk_backhaus_winter":[49.5,78.47,0.33448],"haus_korsika_werk_gerberei":[47.5,80.81,0.33448],"haus_korsika_werk_gerberei_winter":[47.16,78.47,0.33448],"haus_korsika_werk_toepferei":[47.5,80.81,0.33448],"haus_korsika_werk_toepferei_winter":[47.16,78.47,0.33448],"haus_korsika_werk_zimmerei":[47.5,80.81,0.33448],"haus_korsika_werk_zimmerei_winter":[46.83,78.47,0.33448],"haus_masjid":[71.67,136.5,0.33333],"haus_masjid_winter":[71.33,136.5,0.33333],"haus_meshy_kirche_dorf":[75.59,98.67,0.33448],"haus_meshy_kirche_dorf_winter":[75.26,98.67,0.33448],"haus_meshy_kirche_rhein":[66.9,83.95,0.33448],"haus_meshy_kirche_rhein_winter":[64.89,83.95,0.33448],"haus_meshy_kirche_sued":[82.28,94.66,0.33448],"haus_meshy_kirche_sued_winter":[81.95,94.66,0.33448],"haus_meshy_kloster":[68.57,98.34,0.33448],"haus_meshy_kloster_winter":[68.23,98.34,0.33448],"haus_meshy_schmiede":[53.85,52.71,0.33448],"haus_meshy_schmiede_winter":[52.85,52.71,0.33448],"haus_meshy_stabkirche":[88.3,88.97,0.33448],"haus_meshy_stabkirche_winter":[83.62,88.97,0.33448],"haus_meshy_taverne":[61.21,71.44,0.33448],"haus_meshy_taverne_winter":[60.54,71.44,0.33448],"haus_moschee":[143.67,248.27,0.33333],"haus_moschee_winter":[143.33,248.27,0.33333],"haus_nord_backsteinhaus":[58.2,93.52,0.33448],"haus_nord_backsteinhaus_winter":[52.18,90.18,0.33448],"haus_nord_hallenhaus":[61.54,69.44,0.33448],"haus_nord_hallenhaus_winter":[57.2,65.76,0.33448],"haus_nord_kate":[52.18,62.41,0.33448],"haus_nord_kate_winter":[45.49,58.4,0.33448],"haus_nord_laden":[64.22,102.22,0.33448],"haus_nord_laden_winter":[63.55,99.88,0.33448],"haus_nord_schmiede":[52.51,62.41,0.33448],"haus_nord_schmiede_winter":[45.49,58.4,0.33448],"haus_nord_speicher":[44.15,52.71,0.33448],"haus_nord_speicher_winter":[37.13,48.7,0.33448],"haus_nord_stadthaus":[62.88,103.22,0.33448],"haus_nord_stadthaus_winter":[61.21,99.88,0.33448],"haus_nord_taverne":[64.55,97.2,0.33448],"haus_nord_taverne_winter":[63.55,93.52,0.33448],"haus_nord_werk_backhaus":[59.2,93.52,0.33448],"haus_nord_werk_backhaus_winter":[54.19,90.18,0.33448],"haus_nord_werk_bleiche":[58.53,93.52,0.33448],"haus_nord_werk_bleiche_winter":[52.18,90.18,0.33448],"haus_nord_werk_brauhaus":[59.2,93.52,0.33448],"haus_nord_werk_brauhaus_winter":[52.51,90.18,0.33448],"haus_nord_werk_faerberei":[58.87,93.52,0.33448],"haus_nord_werk_faerberei_winter":[52.51,90.18,0.33448],"haus_nord_werk_gerberei":[58.2,93.52,0.33448],"haus_nord_werk_gerberei_winter":[51.84,90.18,0.33448],"haus_nord_werk_salzerei":[59.87,93.52,0.33448],"haus_nord_werk_salzerei_winter":[52.51,90.18,0.33448],"haus_nord_werk_toepferei":[58.53,93.52,0.33448],"haus_nord_werk_toepferei_winter":[52.51,90.18,0.33448],"haus_nord_werk_zimmerei":[58.87,93.52,0.33448],"haus_nord_werk_zimmerei_winter":[52.18,90.18,0.33448],"haus_okzitanien_backsteinhaus":[52.51,77.13,0.33448],"haus_okzitanien_backsteinhaus_winter":[51.84,77.13,0.33448],"haus_okzitanien_dorfhaus":[51.18,70.11,0.33448],"haus_okzitanien_dorfhaus_winter":[47.83,69.77,0.33448],"haus_okzitanien_kalksteinhaus":[50.51,81.81,0.33448],"haus_okzitanien_kalksteinhaus_winter":[49.84,81.81,0.33448],"haus_okzitanien_laden":[56.19,84.15,0.33448],"haus_okzitanien_laden_winter":[52.51,84.15,0.33448],"haus_okzitanien_schmiede":[52.18,70.11,0.33448],"haus_okzitanien_schmiede_winter":[48.5,69.77,0.33448],"haus_okzitanien_stadthaus":[51.51,88.84,0.33448],"haus_okzitanien_stadthaus_winter":[51.18,88.84,0.33448],"haus_okzitanien_taverne":[60.87,92.52,0.33448],"haus_okzitanien_taverne_winter":[59.2,92.18,0.33448],"haus_okzitanien_werk_backhaus":[51.84,88.84,0.33448],"haus_okzitanien_werk_backhaus_winter":[51.51,88.84,0.33448],"haus_okzitanien_werk_gerberei":[51.84,88.84,0.33448],"haus_okzitanien_werk_gerberei_winter":[51.51,88.84,0.33448],"haus_okzitanien_werk_toepferei":[51.51,88.84,0.33448],"haus_okzitanien_werk_toepferei_winter":[50.84,89.84,0.33448],"haus_okzitanien_werk_zimmerei":[51.51,88.84,0.33448],"haus_okzitanien_werk_zimmerei_winter":[51.18,88.84,0.33448],"haus_osten_blockhaus":[56.53,58.4,0.33448],"haus_osten_blockhaus_schindel":[55.86,65.09,0.33448],"haus_osten_blockhaus_schindel_winter":[50.51,62.75,0.33448],"haus_osten_blockhaus_winter":[49.84,54.72,0.33448],"haus_osten_kate":[49.17,54.39,0.33448],"haus_osten_kate_winter":[43.82,50.71,0.33448],"haus_osten_laden":[61.54,70.44,0.33448],"haus_osten_laden_winter":[57.86,68.1,0.33448],"haus_osten_schmiede":[55.86,58.07,0.33448],"haus_osten_schmiede_winter":[48.83,54.05,0.33448],"haus_osten_taverne":[61.54,68.43,0.33448],"haus_osten_taverne_winter":[60.87,66.09,0.33448],"haus_osten_werk_backhaus":[56.53,65.09,0.33448],"haus_osten_werk_backhaus_winter":[51.51,62.75,0.33448],"haus_osten_werk_brauhaus":[56.86,65.09,0.33448],"haus_osten_werk_brauhaus_winter":[50.84,62.75,0.33448],"haus_osten_werk_gerberei":[56.19,65.09,0.33448],"haus_osten_werk_gerberei_winter":[50.84,62.75,0.33448],"haus_osten_werk_toepferei":[56.19,65.09,0.33448],"haus_osten_werk_toepferei_winter":[50.84,62.75,0.33448],"haus_osten_werk_zimmerei":[56.53,65.09,0.33448],"haus_osten_werk_zimmerei_winter":[50.84,62.75,0.33448],"haus_pfarr_aquitanisch":[109.0,204.73,0.33333],"haus_pfarr_aquitanisch_winter":[108.33,204.73,0.33333],"haus_pfarr_backstein":[117.0,218.4,0.33333],"haus_pfarr_backstein_winter":[113.67,218.4,0.33333],"haus_pfarr_franzoesisch":[100.0,156.77,0.33333],"haus_pfarr_franzoesisch_winter":[98.33,156.77,0.33333],"haus_pfarr_iberisch":[96.0,132.87,0.33333],"haus_pfarr_iberisch_winter":[95.67,132.87,0.33333],"haus_pfarr_italienisch":[80.33,189.93,0.33333],"haus_pfarr_italienisch_winter":[80.0,189.93,0.33333],"haus_pfarr_normannisch":[98.33,152.23,0.33333],"haus_pfarr_normannisch_winter":[97.67,152.23,0.33333],"haus_pfarr_pisanisch":[77.67,189.93,0.33333],"haus_pfarr_pisanisch_winter":[77.67,189.93,0.33333],"haus_pfarr_polnisch":[99.0,217.53,0.33333],"haus_pfarr_polnisch_winter":[98.33,217.53,0.33333],"haus_pfarr_rheinisch":[112.0,209.33,0.33333],"haus_pfarr_rheinisch_winter":[108.67,209.33,0.33333],"haus_pfarr_skandinavisch":[98.33,148.03,0.33333],"haus_pfarr_skandinavisch_winter":[98.33,148.03,0.33333],"haus_pfarr_tolosanisch":[95.67,152.23,0.33333],"haus_pfarr_tolosanisch_winter":[95.33,152.23,0.33333],"haus_portugal_granithaus":[52.51,64.09,0.33448],"haus_portugal_granithaus_winter":[51.18,62.08,0.33448],"haus_portugal_kalkhaus":[48.5,56.39,0.33448],"haus_portugal_kalkhaus_winter":[47.5,56.39,0.33448],"haus_portugal_laden":[52.18,62.08,0.33448],"haus_portugal_laden_winter":[51.18,62.08,0.33448],"haus_portugal_schmiede":[50.51,63.75,0.33448],"haus_portugal_schmiede_winter":[49.84,61.74,0.33448],"haus_portugal_taverne":[61.54,67.43,0.33448],"haus_portugal_taverne_winter":[59.87,65.76,0.33448],"haus_portugal_werk_backhaus":[54.85,64.09,0.33448],"haus_portugal_werk_backhaus_winter":[51.51,62.08,0.33448],"haus_portugal_werk_gerberei":[52.51,64.09,0.33448],"haus_portugal_werk_gerberei_winter":[51.18,62.75,0.33448],"haus_portugal_werk_toepferei":[52.51,64.09,0.33448],"haus_portugal_werk_toepferei_winter":[51.18,62.08,0.33448],"haus_portugal_werk_zimmerei":[52.51,64.09,0.33448],"haus_portugal_werk_zimmerei_winter":[51.18,62.08,0.33448],"haus_rheinland_fachwerkhaus":[59.87,88.17,0.33448],"haus_rheinland_fachwerkhaus_winter":[55.86,85.83,0.33448],"haus_rheinland_laden":[62.88,103.89,0.33448],"haus_rheinland_laden_winter":[61.54,101.55,0.33448],"haus_rheinland_schmiede":[48.16,74.12,0.33448],"haus_rheinland_schmiede_winter":[45.82,71.78,0.33448],"haus_rheinland_stadthaus":[60.87,104.89,0.33448],"haus_rheinland_stadthaus_winter":[58.2,104.89,0.33448],"haus_rheinland_steinhaus":[59.54,96.2,0.33448],"haus_rheinland_steinhaus_winter":[55.86,93.85,0.33448],"haus_rheinland_taverne":[63.22,91.51,0.33448],"haus_rheinland_taverne_winter":[61.54,89.17,0.33448],"haus_rheinland_werk_backhaus":[59.87,88.17,0.33448],"haus_rheinland_werk_backhaus_winter":[57.2,85.83,0.33448],"haus_rheinland_werk_bleiche":[55.86,88.17,0.33448],"haus_rheinland_werk_bleiche_winter":[52.18,85.83,0.33448],"haus_rheinland_werk_brauhaus":[57.53,88.17,0.33448],"haus_rheinland_werk_brauhaus_winter":[52.18,85.83,0.33448],"haus_rheinland_werk_faerberei":[57.86,88.17,0.33448],"haus_rheinland_werk_faerberei_winter":[53.52,85.83,0.33448],"haus_rheinland_werk_gerberei":[57.2,88.17,0.33448],"haus_rheinland_werk_gerberei_winter":[54.19,85.83,0.33448],"haus_rheinland_werk_toepferei":[56.86,88.17,0.33448],"haus_rheinland_werk_toepferei_winter":[53.85,85.83,0.33448],"haus_rheinland_werk_zimmerei":[57.2,88.17,0.33448],"haus_rheinland_werk_zimmerei_winter":[54.19,85.83,0.33448],"haus_rheinland_winzerhaus":[47.5,74.12,0.33448],"haus_rheinland_winzerhaus_winter":[45.15,71.78,0.33448],"haus_schottland_blackhouse":[55.52,53.38,0.33448],"haus_schottland_blackhouse_winter":[52.51,50.04,0.33448],"haus_schottland_kate":[49.17,60.41,0.33448],"haus_schottland_kate_winter":[44.82,56.39,0.33448],"haus_schottland_laden":[55.52,65.09,0.33448],"haus_schottland_laden_winter":[51.84,61.41,0.33448],"haus_schottland_schmiede":[49.17,59.74,0.33448],"haus_schottland_schmiede_winter":[45.15,56.39,0.33448],"haus_schottland_steinhaus":[50.51,84.15,0.33448],"haus_schottland_steinhaus_winter":[49.5,81.81,0.33448],"haus_schottland_taverne":[61.54,87.5,0.33448],"haus_schottland_taverne_winter":[61.54,85.16,0.33448],"haus_schottland_werk_backhaus":[52.85,84.15,0.33448],"haus_schottland_werk_backhaus_winter":[50.51,81.81,0.33448],"haus_schottland_werk_brauhaus":[52.85,84.15,0.33448],"haus_schottland_werk_brauhaus_winter":[49.84,81.81,0.33448],"haus_schottland_werk_gerberei":[50.51,84.15,0.33448],"haus_schottland_werk_gerberei_winter":[49.5,81.81,0.33448],"haus_schottland_werk_toepferei":[50.17,84.15,0.33448],"haus_schottland_werk_toepferei_winter":[49.5,81.81,0.33448],"haus_schottland_werk_zimmerei":[50.51,84.49,0.33448],"haus_schottland_werk_zimmerei_winter":[49.84,81.81,0.33448],"haus_sizilien_hofhaus":[56.53,79.47,0.33448],"haus_sizilien_hofhaus_winter":[55.19,79.47,0.33448],"haus_sizilien_kalkhaus":[48.83,65.42,0.33448],"haus_sizilien_kalkhaus_winter":[48.83,65.42,0.33448],"haus_sizilien_laden":[54.85,65.42,0.33448],"haus_sizilien_laden_winter":[54.85,65.42,0.33448],"haus_sizilien_schmiede":[50.84,66.09,0.33448],"haus_sizilien_schmiede_winter":[49.84,66.09,0.33448],"haus_sizilien_stadthaus":[52.51,90.18,0.33448],"haus_sizilien_stadthaus_winter":[52.51,90.18,0.33448],"haus_sizilien_steinhaus":[52.51,66.09,0.33448],"haus_sizilien_steinhaus_winter":[49.84,66.09,0.33448],"haus_sizilien_taverne":[57.53,68.77,0.33448],"haus_sizilien_taverne_winter":[57.53,68.77,0.33448],"haus_sizilien_werk_backhaus":[48.83,65.42,0.33448],"haus_sizilien_werk_backhaus_winter":[48.83,65.42,0.33448],"haus_sizilien_werk_gerberei":[48.5,65.42,0.33448],"haus_sizilien_werk_gerberei_winter":[48.5,65.42,0.33448],"haus_sizilien_werk_toepferei":[49.17,65.42,0.33448],"haus_sizilien_werk_toepferei_winter":[48.83,65.42,0.33448],"haus_sizilien_werk_zimmerei":[49.17,65.42,0.33448],"haus_sizilien_werk_zimmerei_winter":[48.83,65.42,0.33448],"haus_skandinavien_blockhaus":[60.54,58.4,0.33448],"haus_skandinavien_blockhaus_winter":[53.52,55.06,0.33448],"haus_skandinavien_laden":[62.21,64.42,0.33448],"haus_skandinavien_laden_winter":[57.53,61.08,0.33448],"haus_skandinavien_langhaus":[61.21,57.06,0.33448],"haus_skandinavien_langhaus_winter":[54.52,53.72,0.33448],"haus_skandinavien_schmiede":[58.53,57.4,0.33448],"haus_skandinavien_schmiede_winter":[50.84,54.05,0.33448],"haus_skandinavien_stabbur":[48.5,57.73,0.33448],"haus_skandinavien_stabbur_winter":[40.47,54.39,0.33448],"haus_skandinavien_stadthaus":[63.55,87.83,0.33448],"haus_skandinavien_stadthaus_winter":[61.21,84.15,0.33448],"haus_skandinavien_taverne":[64.22,61.74,0.33448],"haus_skandinavien_taverne_winter":[61.21,58.4,0.33448],"haus_skandinavien_werk_backhaus":[59.54,58.07,0.33448],"haus_skandinavien_werk_backhaus_winter":[52.18,54.72,0.33448],"haus_skandinavien_werk_brauhaus":[59.54,58.07,0.33448],"haus_skandinavien_werk_brauhaus_winter":[52.18,54.72,0.33448],"haus_skandinavien_werk_gerberei":[59.87,58.07,0.33448],"haus_skandinavien_werk_gerberei_winter":[52.18,54.72,0.33448],"haus_skandinavien_werk_salzerei":[59.2,58.07,0.33448],"haus_skandinavien_werk_salzerei_winter":[52.18,54.72,0.33448],"haus_skandinavien_werk_toepferei":[59.2,58.07,0.33448],"haus_skandinavien_werk_toepferei_winter":[52.18,54.72,0.33448],"haus_skandinavien_werk_zimmerei":[59.2,58.07,0.33448],"haus_skandinavien_werk_zimmerei_winter":[52.18,54.72,0.33448],"haus_ungarn_grubenhaus":[43.15,50.04,0.33448],"haus_ungarn_grubenhaus_winter":[40.47,46.69,0.33448],"haus_ungarn_laden":[57.2,72.78,0.33448],"haus_ungarn_laden_winter":[55.52,70.44,0.33448],"haus_ungarn_lehmhaus":[51.84,57.06,0.33448],"haus_ungarn_lehmhaus_winter":[49.17,53.05,0.33448],"haus_ungarn_schmiede":[52.51,56.06,0.33448],"haus_ungarn_schmiede_winter":[47.83,52.04,0.33448],"haus_ungarn_steinhaus":[47.83,71.11,0.33448],"haus_ungarn_steinhaus_winter":[46.49,68.77,0.33448],"haus_ungarn_taverne":[60.87,74.45,0.33448],"haus_ungarn_taverne_winter":[59.54,72.11,0.33448],"haus_ungarn_werk_backhaus":[51.51,71.11,0.33448],"haus_ungarn_werk_backhaus_winter":[48.5,68.77,0.33448],"haus_ungarn_werk_gerberei":[48.16,71.11,0.33448],"haus_ungarn_werk_gerberei_winter":[46.49,68.77,0.33448],"haus_ungarn_werk_toepferei":[49.17,71.11,0.33448],"haus_ungarn_werk_toepferei_winter":[46.83,68.77,0.33448],"haus_ungarn_werk_zimmerei":[49.17,71.11,0.33448],"haus_ungarn_werk_zimmerei_winter":[46.49,68.77,0.33448],"haus_wales_huette":[45.49,52.71,0.33448],"haus_wales_huette_winter":[40.81,48.7,0.33448],"haus_wales_kate":[49.17,53.38,0.33448],"haus_wales_kate_winter":[45.15,51.38,0.33448],"haus_wales_laden":[55.86,59.4,0.33448],"haus_wales_laden_winter":[51.51,55.72,0.33448],"haus_wales_langhaus":[53.52,59.07,0.33448],"haus_wales_langhaus_winter":[49.84,55.39,0.33448],"haus_wales_schmiede":[49.17,53.38,0.33448],"haus_wales_schmiede_winter":[44.82,49.7,0.33448],"haus_wales_taverne":[61.54,62.41,0.33448],"haus_wales_taverne_winter":[58.53,59.07,0.33448],"haus_wales_werk_backhaus":[52.51,57.06,0.33448],"haus_wales_werk_backhaus_winter":[47.83,53.38,0.33448],"haus_wales_werk_brauhaus":[52.18,57.06,0.33448],"haus_wales_werk_brauhaus_winter":[46.16,53.38,0.33448],"haus_wales_werk_gerberei":[51.51,57.06,0.33448],"haus_wales_werk_gerberei_winter":[46.16,53.38,0.33448],"haus_wales_werk_toepferei":[51.84,57.06,0.33448],"haus_wales_werk_toepferei_winter":[46.16,53.38,0.33448],"haus_wales_werk_zimmerei":[51.51,57.06,0.33448],"haus_wales_werk_zimmerei_winter":[46.16,53.38,0.33448]});
const KIT = {"alpen_blockhaus":[1.45,1.21,"L"],"alpen_laden":[1.39,1.15,"L"],"alpen_schmiede":[1.33,1.21,"L"],"alpen_staenderhaus":[1.39,1.09,"L"],"alpen_steinhaus":[1.27,1.09,"L"],"alpen_taverne":[1.82,1.09,"L"],"alpen_werk_backhaus":[1.39,1.09,"L"],"alpen_werk_bleiche":[1.39,1.09,"L"],"alpen_werk_brauhaus":[1.39,1.09,"L"],"alpen_werk_faerberei":[1.39,1.09,"L"],"alpen_werk_gerberei":[1.39,1.09,"L"],"alpen_werk_toepferei":[1.39,1.09,"L"],"alpen_werk_zimmerei":[1.39,1.09,"L"],"andalus_hofhaus":[1.58,1.21,"L"],"andalus_laden":[1.45,0.97,"L"],"andalus_lehmhaus":[1.33,1.09,"L"],"andalus_schmiede":[1.33,1.09,"L"],"andalus_taverne":[1.76,1.03,"L"],"andalus_werk_backhaus":[1.33,1.03,"L"],"andalus_werk_gerberei":[1.33,1.03,"L"],"andalus_werk_toepferei":[1.33,1.03,"L"],"andalus_werk_zimmerei":[1.33,1.03,"L"],"andalus_ziegelhaus":[1.33,1.03,"L"],"aquitanien_bauernhaus":[1.33,1.03,"L"],"aquitanien_hof":[1.64,1.15,"L"],"aquitanien_laden":[1.39,1.15,"L"],"aquitanien_schmiede":[1.33,1.03,"L"],"aquitanien_stadthaus":[1.39,1.15,"L"],"aquitanien_taverne":[1.82,1.15,"L"],"aquitanien_tuffhaus":[1.39,1.09,"L"],"aquitanien_werk_backhaus":[1.39,1.15,"L"],"aquitanien_werk_gerberei":[1.39,1.15,"L"],"aquitanien_werk_toepferei":[1.39,1.15,"L"],"aquitanien_werk_zimmerei":[1.39,1.15,"L"],"aragon_laden":[1.39,1.15,"L"],"aragon_pyrenaeenhaus":[1.39,1.15,"L"],"aragon_schmiede":[1.33,1.15,"L"],"aragon_steinhaus":[1.33,1.03,"L"],"aragon_taverne":[1.76,1.03,"L"],"aragon_turmhaus":[1.09,1.03,"L"],"aragon_werk_backhaus":[1.33,1.03,"L"],"aragon_werk_gerberei":[1.33,1.03,"L"],"aragon_werk_toepferei":[1.33,1.03,"L"],"aragon_werk_zimmerei":[1.33,1.03,"L"],"bruecke_holz_ecke_nw_no":[1.0,1.0,"L"],"bruecke_holz_ecke_nw_sw":[1.0,1.0,"L"],"bruecke_holz_ecke_so_no":[1.0,1.0,"L"],"bruecke_holz_ecke_so_sw":[1.0,1.0,"L"],"bruecke_holz_x":[1.0,1.0,"L"],"bruecke_holz_y":[1.0,1.0,"L"],"bruecke_stein_ecke_nw_no":[1.0,1.0,"L"],"bruecke_stein_ecke_nw_sw":[1.0,1.0,"L"],"bruecke_stein_ecke_so_no":[1.0,1.0,"L"],"bruecke_stein_ecke_so_sw":[1.0,1.0,"L"],"bruecke_stein_x":[1.0,1.0,"L"],"bruecke_stein_y":[1.0,1.0,"L"],"dom_aquitanisch":[8.44,3.39,"L"],"dom_aquitanisch_bau":[8.44,3.39,"L"],"dom_backstein":[7.12,4.3,"L"],"dom_backstein_bau":[7.12,4.3,"L"],"dom_franzoesisch":[7.12,4.3,"L"],"dom_franzoesisch_bau":[7.12,4.3,"L"],"dom_iberisch":[7.12,4.3,"L"],"dom_iberisch_bau":[7.12,4.3,"L"],"dom_italienisch":[6.93,4.3,"L"],"dom_italienisch_bau":[6.93,4.3,"L"],"dom_normannisch":[7.12,4.3,"L"],"dom_normannisch_bau":[7.12,4.3,"L"],"dom_pisanisch":[7.21,5.76,"L"],"dom_pisanisch_bau":[7.21,5.76,"L"],"dom_polnisch":[7.12,4.3,"L"],"dom_polnisch_bau":[7.12,4.3,"L"],"dom_rheinisch":[7.12,4.3,"L"],"dom_rheinisch_bau":[7.12,4.3,"L"],"dom_sizilianisch":[7.12,4.3,"L"],"dom_sizilianisch_bau":[7.12,4.3,"L"],"dom_skandinavisch":[7.12,4.3,"L"],"dom_skandinavisch_bau":[7.12,4.3,"L"],"dom_tolosanisch":[6.93,4.3,"L"],"dom_tolosanisch_bau":[6.93,4.3,"L"],"dorfkirche_angel":[3.45,1.58,"L"],"dorfkirche_frz":[3.64,1.64,"L"],"dorfkirche_kelt":[3.19,1.58,"L"],"dorfkirche_nord":[3.64,1.64,"L"],"dorfkirche_osten":[3.33,1.7,"L"],"dorfkirche_reich":[3.48,1.7,"L"],"dorfkirche_skand":[3.21,1.45,"L"],"dorfkirche_sued":[3.0,1.76,"L"],"dorfkirche_ungarn":[2.15,1.82,"L"],"england_fachwerkhaus":[1.39,1.09,"L"],"england_kate":[1.33,1.0,"L"],"england_laden":[1.39,1.15,"L"],"england_langhaus":[1.64,0.94,"L"],"england_schmiede":[1.33,0.94,"L"],"england_stadthaus":[1.39,1.15,"L"],"england_steinhaus":[1.33,1.03,"L"],"england_taverne":[1.82,1.09,"L"],"england_werk_backhaus":[1.39,1.09,"L"],"england_werk_brauhaus":[1.39,1.09,"L"],"england_werk_faerberei":[1.39,1.09,"L"],"england_werk_gerberei":[1.39,1.09,"L"],"england_werk_toepferei":[1.39,1.09,"L"],"england_werk_zimmerei":[1.39,1.09,"L"],"frankreich_fachwerkhaus":[1.45,1.09,"L"],"frankreich_laden":[1.39,1.09,"L"],"frankreich_schmiede":[1.33,1.09,"L"],"frankreich_stadthaus":[1.27,1.03,"L"],"frankreich_steinhaus":[1.33,1.09,"L"],"frankreich_taverne":[1.7,1.03,"L"],"frankreich_werk_backhaus":[1.27,1.03,"L"],"frankreich_werk_bleiche":[1.27,1.03,"L"],"frankreich_werk_brauhaus":[1.27,1.03,"L"],"frankreich_werk_faerberei":[1.27,1.03,"L"],"frankreich_werk_gerberei":[1.27,1.03,"L"],"frankreich_werk_toepferei":[1.27,1.03,"L"],"frankreich_werk_zimmerei":[1.27,1.03,"L"],"hafen_andalus_bootshaus":[2.09,1.52,"L"],"hafen_andalus_speicher":[2.06,1.27,"L"],"hafen_atlantik_bootshaus":[1.64,1.03,"L"],"hafen_atlantik_speicher":[2.0,1.27,"L"],"hafen_keltisch_bootshaus":[2.06,0.91,"L"],"hafen_keltisch_speicher":[1.88,1.15,"L"],"hafen_mittelmeer_bootshaus":[2.18,1.33,"L"],"hafen_mittelmeer_speicher":[2.06,1.27,"L"],"hafen_nord_bootshaus":[1.58,0.97,"L"],"hafen_nord_speicher":[1.94,1.21,"L"],"hafen_skandinavien_bootshaus":[1.88,1.03,"L"],"hafen_skandinavien_speicher":[1.94,1.39,"L"],"irland_kate":[1.33,0.97,"L"],"irland_laden":[1.33,1.03,"L"],"irland_oratorium":[1.09,0.85,"L"],"irland_rundhaus":[1.15,1.15,"L"],"irland_schmiede":[1.33,0.97,"L"],"irland_taverne":[1.76,0.97,"L"],"irland_werk_backhaus":[1.33,0.97,"L"],"irland_werk_brauhaus":[1.33,0.97,"L"],"irland_werk_gerberei":[1.33,0.97,"L"],"irland_werk_toepferei":[1.33,0.97,"L"],"irland_werk_zimmerei":[1.33,0.97,"L"],"italien_backsteinhaus":[1.52,1.09,"L"],"italien_casa":[1.39,1.03,"L"],"italien_casa_putz":[1.27,1.03,"L"],"italien_laden":[1.39,1.15,"L"],"italien_schmiede":[1.33,1.03,"L"],"italien_stadthaus":[1.33,1.15,"L"],"italien_taverne":[1.82,1.03,"L"],"italien_turm":[0.91,0.91,"L"],"italien_werk_backhaus":[1.39,1.03,"L"],"italien_werk_faerberei":[1.39,1.03,"L"],"italien_werk_gerberei":[1.39,1.03,"L"],"italien_werk_toepferei":[1.39,1.03,"L"],"italien_werk_zimmerei":[1.39,1.03,"L"],"kai_andalus_ecke":[1.0,1.0,"L"],"kai_andalus_steg_x":[1.0,1.0,"L"],"kai_andalus_steg_y":[1.0,1.0,"L"],"kai_andalus_x":[1.0,1.0,"L"],"kai_andalus_x_2":[1.0,1.0,"L"],"kai_andalus_x_3":[1.0,1.0,"L"],"kai_andalus_x_rand":[1.0,1.0,"L"],"kai_andalus_y":[1.0,1.0,"L"],"kai_andalus_y_2":[1.0,1.0,"L"],"kai_andalus_y_3":[1.0,1.0,"L"],"kai_andalus_y_rand":[1.0,1.0,"L"],"kai_atlantik_ecke":[1.0,1.0,"L"],"kai_atlantik_steg_x":[1.0,1.0,"L"],"kai_atlantik_steg_y":[1.0,1.0,"L"],"kai_atlantik_x":[1.0,1.0,"L"],"kai_atlantik_x_2":[1.0,1.0,"L"],"kai_atlantik_x_3":[1.0,1.0,"L"],"kai_atlantik_x_rand":[1.0,1.0,"L"],"kai_atlantik_y":[1.0,1.0,"L"],"kai_atlantik_y_2":[1.0,1.0,"L"],"kai_atlantik_y_3":[1.0,1.0,"L"],"kai_atlantik_y_rand":[1.0,1.0,"L"],"kai_keltisch_ecke":[1.0,1.0,"L"],"kai_keltisch_steg_x":[1.0,1.0,"L"],"kai_keltisch_steg_y":[1.0,1.0,"L"],"kai_keltisch_x":[1.0,1.0,"L"],"kai_keltisch_x_2":[1.0,1.0,"L"],"kai_keltisch_x_3":[1.0,1.0,"L"],"kai_keltisch_x_rand":[1.0,1.0,"L"],"kai_keltisch_y":[1.0,1.0,"L"],"kai_keltisch_y_2":[1.0,1.0,"L"],"kai_keltisch_y_3":[1.0,1.0,"L"],"kai_keltisch_y_rand":[1.0,1.0,"L"],"kai_mittelmeer_ecke":[1.0,1.0,"L"],"kai_mittelmeer_steg_x":[1.0,1.0,"L"],"kai_mittelmeer_steg_y":[1.0,1.0,"L"],"kai_mittelmeer_x":[1.0,1.0,"L"],"kai_mittelmeer_x_2":[1.0,1.0,"L"],"kai_mittelmeer_x_3":[1.0,1.0,"L"],"kai_mittelmeer_x_rand":[1.0,1.0,"L"],"kai_mittelmeer_y":[1.0,1.0,"L"],"kai_mittelmeer_y_2":[1.0,1.0,"L"],"kai_mittelmeer_y_3":[1.0,1.0,"L"],"kai_mittelmeer_y_rand":[1.0,1.0,"L"],"kai_nord_ecke":[1.0,1.0,"L"],"kai_nord_steg_x":[1.0,1.0,"L"],"kai_nord_steg_y":[1.0,1.0,"L"],"kai_nord_x":[1.0,1.0,"L"],"kai_nord_x_2":[1.0,1.0,"L"],"kai_nord_x_3":[1.0,1.0,"L"],"kai_nord_x_rand":[1.0,1.0,"L"],"kai_nord_y":[1.0,1.0,"L"],"kai_nord_y_2":[1.0,1.0,"L"],"kai_nord_y_3":[1.0,1.0,"L"],"kai_nord_y_rand":[1.0,1.0,"L"],"kai_skandinavien_ecke":[1.0,1.0,"L"],"kai_skandinavien_steg_x":[1.0,1.0,"L"],"kai_skandinavien_steg_y":[1.0,1.0,"L"],"kai_skandinavien_x":[1.0,1.0,"L"],"kai_skandinavien_x_2":[1.0,1.0,"L"],"kai_skandinavien_x_3":[1.0,1.0,"L"],"kai_skandinavien_x_rand":[1.0,1.0,"L"],"kai_skandinavien_y":[1.0,1.0,"L"],"kai_skandinavien_y_2":[1.0,1.0,"L"],"kai_skandinavien_y_3":[1.0,1.0,"L"],"kai_skandinavien_y_rand":[1.0,1.0,"L"],"kapelle_angel":[1.64,1.21,"L"],"kapelle_frz":[2.06,1.27,"L"],"kapelle_kelt":[1.5,1.15,"L"],"kapelle_nord":[1.52,1.21,"L"],"kapelle_osten":[1.52,1.21,"L"],"kapelle_reich":[1.58,1.21,"L"],"kapelle_skand":[1.52,1.21,"L"],"kapelle_sued":[2.03,1.27,"L"],"kapelle_ungarn":[1.63,1.39,"L"],"kastilien_laden":[1.39,1.15,"L"],"kastilien_lehmhaus":[1.45,1.09,"L"],"kastilien_lehmziegelhaus":[1.33,1.03,"L"],"kastilien_schmiede":[1.33,1.09,"L"],"kastilien_stadthaus":[1.39,1.15,"L"],"kastilien_steinhaus":[1.33,1.09,"L"],"kastilien_taverne":[1.82,1.15,"L"],"kastilien_werk_backhaus":[1.39,1.15,"L"],"kastilien_werk_gerberei":[1.39,1.15,"L"],"kastilien_werk_toepferei":[1.39,1.15,"L"],"kastilien_werk_zimmerei":[1.39,1.15,"L"],"kirche_aquitanisch":[6.16,1.94,"L"],"kirche_backstein":[5.45,3.33,"L"],"kirche_franzoesisch":[5.45,3.33,"L"],"kirche_iberisch":[5.45,3.33,"L"],"kirche_italienisch":[5.27,2.85,"L"],"kirche_normannisch":[5.27,2.85,"L"],"kirche_pisanisch":[5.27,2.85,"L"],"kirche_polnisch":[5.45,3.33,"L"],"kirche_rheinisch":[5.45,3.33,"L"],"kirche_sizilianisch":[5.48,2.67,"L"],"kirche_skandinavisch":[5.71,1.94,"L"],"kirche_tolosanisch":[5.27,2.85,"L"],"kloster_aquitanisch":[3.64,3.03,"L"],"kloster_backstein":[3.64,3.03,"L"],"kloster_franzoesisch":[3.64,3.03,"L"],"kloster_iberisch":[3.64,3.03,"L"],"kloster_italienisch":[3.64,3.03,"L"],"kloster_normannisch":[3.64,3.03,"L"],"kloster_pisanisch":[3.64,3.03,"L"],"kloster_polnisch":[3.64,3.03,"L"],"kloster_rheinisch":[3.64,3.03,"L"],"kloster_sizilianisch":[3.64,3.03,"L"],"kloster_skandinavisch":[3.64,3.03,"L"],"kloster_tolosanisch":[3.64,3.03,"L"],"korsika_granithaus":[1.21,1.03,"L"],"korsika_kate":[1.27,0.97,"L"],"korsika_laden":[1.33,1.09,"L"],"korsika_schmiede":[1.27,0.97,"L"],"korsika_taverne":[1.64,1.03,"L"],"korsika_werk_backhaus":[1.21,1.03,"L"],"korsika_werk_gerberei":[1.21,1.03,"L"],"korsika_werk_toepferei":[1.21,1.03,"L"],"korsika_werk_zimmerei":[1.21,1.03,"L"],"masjid":[2.35,1.33,"L"],"meshy_kirche_dorf":[2.73,1.78,"L"],"meshy_kirche_rhein":[2.73,1.65,"L"],"meshy_kirche_sued":[2.73,2.38,"L"],"meshy_kloster":[3.03,2.53,"L"],"meshy_schmiede":[1.76,1.21,"L"],"meshy_stabkirche":[2.57,1.85,"L"],"meshy_taverne":[1.97,1.35,"L"],"moschee":[5.15,3.03,"L"],"nord_backsteinhaus":[1.39,1.09,"L"],"nord_hallenhaus":[1.7,1.27,"L"],"nord_kate":[1.27,1.0,"L"],"nord_laden":[1.27,1.45,"L"],"nord_schmiede":[1.27,1.0,"L"],"nord_speicher":[0.91,0.85,"L"],"nord_stadthaus":[1.27,1.45,"L"],"nord_taverne":[1.82,1.09,"L"],"nord_werk_backhaus":[1.39,1.09,"L"],"nord_werk_bleiche":[1.39,1.09,"L"],"nord_werk_brauhaus":[1.39,1.09,"L"],"nord_werk_faerberei":[1.39,1.09,"L"],"nord_werk_gerberei":[1.39,1.09,"L"],"nord_werk_salzerei":[1.39,1.09,"L"],"nord_werk_toepferei":[1.39,1.09,"L"],"nord_werk_zimmerei":[1.39,1.09,"L"],"okzitanien_backsteinhaus":[1.45,1.09,"L"],"okzitanien_dorfhaus":[1.21,1.03,"L"],"okzitanien_kalksteinhaus":[1.33,1.03,"L"],"okzitanien_laden":[1.39,1.15,"L"],"okzitanien_schmiede":[1.21,1.03,"L"],"okzitanien_stadthaus":[1.39,1.15,"L"],"okzitanien_taverne":[1.82,1.15,"L"],"okzitanien_werk_backhaus":[1.39,1.15,"L"],"okzitanien_werk_gerberei":[1.39,1.15,"L"],"okzitanien_werk_toepferei":[1.39,1.15,"L"],"okzitanien_werk_zimmerei":[1.39,1.15,"L"],"osten_blockhaus":[1.39,1.09,"L"],"osten_blockhaus_schindel":[1.33,1.03,"L"],"osten_kate":[1.21,0.97,"L"],"osten_laden":[1.39,1.09,"L"],"osten_schmiede":[1.33,1.09,"L"],"osten_taverne":[1.76,1.03,"L"],"osten_werk_backhaus":[1.33,1.03,"L"],"osten_werk_brauhaus":[1.33,1.03,"L"],"osten_werk_gerberei":[1.33,1.03,"L"],"osten_werk_toepferei":[1.33,1.03,"L"],"osten_werk_zimmerei":[1.33,1.03,"L"],"pfarr_aquitanisch":[4.39,1.39,"L"],"pfarr_backstein":[4.39,1.39,"L"],"pfarr_franzoesisch":[4.39,1.39,"L"],"pfarr_iberisch":[4.39,1.39,"L"],"pfarr_italienisch":[3.08,1.39,"L"],"pfarr_normannisch":[4.39,1.39,"L"],"pfarr_pisanisch":[3.08,1.39,"L"],"pfarr_polnisch":[4.39,1.39,"L"],"pfarr_rheinisch":[4.39,1.39,"L"],"pfarr_skandinavisch":[4.39,1.39,"L"],"pfarr_tolosanisch":[4.39,1.39,"L"],"portugal_granithaus":[1.39,1.09,"L"],"portugal_kalkhaus":[1.33,1.03,"L"],"portugal_laden":[1.39,1.09,"L"],"portugal_schmiede":[1.33,1.09,"L"],"portugal_taverne":[1.82,1.09,"L"],"portugal_werk_backhaus":[1.39,1.09,"L"],"portugal_werk_gerberei":[1.39,1.09,"L"],"portugal_werk_toepferei":[1.39,1.09,"L"],"portugal_werk_zimmerei":[1.39,1.09,"L"],"rheinland_fachwerkhaus":[1.39,1.09,"L"],"rheinland_laden":[1.39,1.15,"L"],"rheinland_schmiede":[1.27,1.03,"L"],"rheinland_stadthaus":[1.39,1.15,"L"],"rheinland_steinhaus":[1.33,1.09,"L"],"rheinland_taverne":[1.82,1.09,"L"],"rheinland_werk_backhaus":[1.39,1.09,"L"],"rheinland_werk_bleiche":[1.39,1.09,"L"],"rheinland_werk_brauhaus":[1.39,1.09,"L"],"rheinland_werk_faerberei":[1.39,1.09,"L"],"rheinland_werk_gerberei":[1.39,1.09,"L"],"rheinland_werk_toepferei":[1.39,1.09,"L"],"rheinland_werk_zimmerei":[1.39,1.09,"L"],"rheinland_winzerhaus":[1.27,1.03,"L"],"schottland_blackhouse":[1.7,1.03,"L"],"schottland_kate":[1.27,0.97,"L"],"schottland_laden":[1.33,1.03,"L"],"schottland_schmiede":[1.27,0.97,"L"],"schottland_steinhaus":[1.33,1.03,"L"],"schottland_taverne":[1.76,1.03,"L"],"schottland_werk_backhaus":[1.33,1.03,"L"],"schottland_werk_brauhaus":[1.33,1.03,"L"],"schottland_werk_gerberei":[1.33,1.03,"L"],"schottland_werk_toepferei":[1.33,1.03,"L"],"schottland_werk_zimmerei":[1.33,1.03,"L"],"sizilien_hofhaus":[1.58,1.15,"L"],"sizilien_kalkhaus":[1.39,1.09,"L"],"sizilien_laden":[1.39,1.09,"L"],"sizilien_schmiede":[1.33,1.03,"L"],"sizilien_stadthaus":[1.39,1.15,"L"],"sizilien_steinhaus":[1.33,1.03,"L"],"sizilien_taverne":[1.82,1.09,"L"],"sizilien_werk_backhaus":[1.39,1.09,"L"],"sizilien_werk_gerberei":[1.39,1.09,"L"],"sizilien_werk_toepferei":[1.39,1.09,"L"],"sizilien_werk_zimmerei":[1.39,1.09,"L"],"skandinavien_blockhaus":[1.45,1.15,"L"],"skandinavien_laden":[1.21,1.39,"L"],"skandinavien_langhaus":[1.7,1.09,"L"],"skandinavien_schmiede":[1.33,1.15,"L"],"skandinavien_stabbur":[0.91,0.85,"L"],"skandinavien_stadthaus":[1.27,1.52,"L"],"skandinavien_taverne":[1.88,1.15,"L"],"skandinavien_werk_backhaus":[1.39,1.15,"L"],"skandinavien_werk_brauhaus":[1.39,1.15,"L"],"skandinavien_werk_gerberei":[1.39,1.15,"L"],"skandinavien_werk_salzerei":[1.39,1.15,"L"],"skandinavien_werk_toepferei":[1.39,1.15,"L"],"skandinavien_werk_zimmerei":[1.39,1.15,"L"],"ungarn_grubenhaus":[1.21,1.03,"L"],"ungarn_laden":[1.39,1.09,"L"],"ungarn_lehmhaus":[1.45,1.03,"L"],"ungarn_schmiede":[1.33,1.03,"L"],"ungarn_steinhaus":[1.33,1.03,"L"],"ungarn_taverne":[1.76,1.03,"L"],"ungarn_werk_backhaus":[1.33,1.03,"L"],"ungarn_werk_gerberei":[1.33,1.03,"L"],"ungarn_werk_toepferei":[1.33,1.03,"L"],"ungarn_werk_zimmerei":[1.33,1.03,"L"],"wales_huette":[1.09,0.91,"L"],"wales_kate":[1.27,0.97,"L"],"wales_laden":[1.33,1.03,"L"],"wales_langhaus":[1.64,0.91,"L"],"wales_schmiede":[1.27,0.97,"L"],"wales_taverne":[2.06,0.91,"L"],"wales_werk_backhaus":[1.39,0.91,"L"],"wales_werk_brauhaus":[1.39,0.91,"L"],"wales_werk_gerberei":[1.39,0.91,"L"],"wales_werk_toepferei":[1.39,0.91,"L"],"wales_werk_zimmerei":[1.39,0.91,"L"]};
const KIT_RAUCH = {"alpen_werk_backhaus":[84.46,63.52],"alpen_werk_brauhaus":[79.74,53.05],"alpen_werk_faerberei":[80.07,71.34],"alpen_werk_toepferei":[74.76,73.72],"andalus_werk_backhaus":[78.44,51.18],"andalus_werk_toepferei":[67.73,61.38],"aquitanien_werk_backhaus":[79.81,94.79],"aquitanien_werk_toepferei":[69.44,104.99],"aragon_pyrenaeenhaus":[66.09,16.89],"aragon_werk_backhaus":[80.11,57.2],"aragon_werk_toepferei":[69.07,67.4],"england_fachwerkhaus":[65.89,15.29],"england_kate":[55.36,4.31],"england_langhaus":[38.33,5.52],"england_werk_backhaus":[86.8,58.5],"england_werk_brauhaus":[83.42,48.03],"england_werk_faerberei":[81.75,66.33],"england_werk_toepferei":[76.76,68.7],"frankreich_fachwerkhaus":[67.16,7.76],"frankreich_werk_backhaus":[81.48,86.83],"frankreich_werk_brauhaus":[77.1,76.33],"frankreich_werk_faerberei":[76.76,94.62],"frankreich_werk_toepferei":[70.11,97.03],"irland_kate":[54.02,4.48],"irland_werk_backhaus":[80.07,43.68],"irland_werk_brauhaus":[76.7,33.18],"irland_werk_toepferei":[69.71,53.88],"italien_werk_backhaus":[84.09,60.37],"italien_werk_faerberei":[79.37,68.17],"italien_werk_toepferei":[73.05,70.57],"kastilien_werk_backhaus":[88.84,74.39],"kastilien_werk_toepferei":[78.13,84.59],"korsika_werk_backhaus":[76.83,69.94],"korsika_werk_toepferei":[64.45,80.14],"meshy_schmiede":[50.84,0.13],"meshy_taverne":[78.87,11.07],"nord_werk_backhaus":[87.8,84.59],"nord_werk_brauhaus":[84.42,74.12],"nord_werk_faerberei":[84.09,92.42],"nord_werk_toepferei":[77.43,94.79],"okzitanien_werk_backhaus":[79.47,80.41],"okzitanien_werk_toepferei":[69.44,90.61],"osten_werk_backhaus":[85.12,55.19],"osten_werk_brauhaus":[82.08,44.72],"osten_werk_toepferei":[75.09,65.39],"portugal_werk_backhaus":[83.45,55.16],"portugal_werk_toepferei":[71.41,65.36],"rheinland_stadthaus":[73.48,11.07],"rheinland_werk_backhaus":[88.47,79.24],"rheinland_werk_brauhaus":[82.75,68.77],"rheinland_werk_faerberei":[83.08,87.06],"rheinland_werk_toepferei":[75.76,89.44],"schottland_kate":[64.69,18.3],"schottland_werk_backhaus":[81.45,74.25],"schottland_werk_brauhaus":[78.07,63.78],"schottland_werk_toepferei":[69.07,84.46],"sizilien_werk_backhaus":[77.43,56.49],"sizilien_werk_toepferei":[68.07,66.69],"skandinavien_werk_backhaus":[87.16,49.64],"skandinavien_werk_brauhaus":[83.79,39.13],"skandinavien_werk_toepferei":[77.13,59.84],"ungarn_werk_backhaus":[80.11,61.21],"ungarn_werk_toepferei":[68.07,71.41],"wales_kate":[53.05,3.34],"wales_werk_backhaus":[84.02,46.69],"wales_werk_brauhaus":[80.31,36.19],"wales_werk_toepferei":[73.65,56.89]};
// KIT-ENDE
const KIT_LISTEN = {
  england: { stadt: ['steinhaus', 'fachwerkhaus', 'stadthaus', 'fachwerkhaus', 'stadthaus'], land: ['kate', 'langhaus', 'kate', 'fachwerkhaus'], scheune: ['langhaus'] },
  nord: { stadt: ['backsteinhaus', 'stadthaus', 'hallenhaus', 'backsteinhaus', 'stadthaus'], land: ['hallenhaus', 'kate', 'hallenhaus', 'speicher'], scheune: ['speicher'] },
  italien: { stadt: ['casa', 'stadthaus', 'casa_putz', 'backsteinhaus', 'stadthaus'], land: ['casa', 'casa_putz'], scheune: ['casa'], selten: 'turm', p: 0.07, nurStadt: true },
  wales: { stadt: ['langhaus', 'kate', 'kate'], land: ['kate', 'huette', 'langhaus'], scheune: ['huette'] },
  schottland: { stadt: ['steinhaus', 'blackhouse', 'steinhaus', 'kate'], land: ['blackhouse', 'kate'], scheune: ['blackhouse'] },
  irland: { stadt: ['kate', 'rundhaus', 'kate'], land: ['rundhaus', 'kate', 'rundhaus'], scheune: ['rundhaus'], selten: 'oratorium', p: 0.05 },
  frankreich: { stadt: ['stadthaus', 'steinhaus', 'stadthaus', 'fachwerkhaus'], land: ['fachwerkhaus', 'fachwerkhaus', 'steinhaus'], scheune: ['fachwerkhaus'] },
  aquitanien: { stadt: ['tuffhaus', 'stadthaus', 'tuffhaus', 'stadthaus'], land: ['bauernhaus', 'hof', 'bauernhaus'], scheune: ['hof'] },
  okzitanien: { stadt: ['backsteinhaus', 'stadthaus', 'kalksteinhaus', 'stadthaus'], land: ['dorfhaus', 'kalksteinhaus'], scheune: ['dorfhaus'] },
  rheinland: { stadt: ['fachwerkhaus', 'stadthaus', 'steinhaus', 'fachwerkhaus', 'stadthaus'], land: ['winzerhaus', 'fachwerkhaus', 'winzerhaus'], scheune: ['winzerhaus'] },
  alpen: { stadt: ['steinhaus', 'staenderhaus', 'steinhaus'], land: ['blockhaus', 'staenderhaus', 'blockhaus'], scheune: ['blockhaus'] },
  osten: { stadt: ['blockhaus_schindel', 'blockhaus', 'blockhaus_schindel'], land: ['blockhaus', 'kate', 'blockhaus'], scheune: ['kate'] },
  skandinavien: { stadt: ['blockhaus', 'stadthaus', 'langhaus', 'stadthaus'], land: ['langhaus', 'blockhaus'], scheune: ['stabbur'] },
  ungarn: { stadt: ['steinhaus', 'lehmhaus', 'steinhaus'], land: ['lehmhaus', 'grubenhaus', 'lehmhaus'], scheune: ['grubenhaus'] },
  sizilien: { stadt: ['kalkhaus', 'stadthaus', 'hofhaus', 'steinhaus', 'stadthaus'], land: ['steinhaus', 'kalkhaus'], scheune: ['steinhaus'] },
  kastilien: { stadt: ['steinhaus', 'stadthaus', 'lehmziegelhaus', 'stadthaus'], land: ['lehmhaus', 'lehmziegelhaus'], scheune: ['lehmhaus'] },
  aragon: { stadt: ['steinhaus', 'turmhaus', 'steinhaus'], land: ['pyrenaeenhaus', 'steinhaus'], scheune: ['pyrenaeenhaus'] },
  portugal: { stadt: ['granithaus', 'kalkhaus'], land: ['kalkhaus', 'granithaus'], scheune: ['granithaus'] },
  andalus: { stadt: ['hofhaus', 'ziegelhaus', 'hofhaus', 'lehmhaus'], land: ['lehmhaus', 'ziegelhaus'], scheune: ['lehmhaus'] },
  korsika: { stadt: ['granithaus', 'granithaus', 'kate'], land: ['kate', 'granithaus'], scheune: ['kate'] },
};
// Steinhaus je Gegend (für die Wirtschaftsgebäude der Klöster); wo es keins gibt, bleibt es beim üblichen Haus
const KIT_STEIN = {
  england: 'steinhaus', schottland: 'steinhaus', frankreich: 'steinhaus', rheinland: 'steinhaus', alpen: 'steinhaus', ungarn: 'steinhaus',
  sizilien: 'steinhaus', kastilien: 'steinhaus', aragon: 'steinhaus', nord: 'backsteinhaus', italien: 'casa', aquitanien: 'tuffhaus',
  okzitanien: 'kalksteinhaus', portugal: 'granithaus', korsika: 'granithaus', andalus: 'ziegelhaus',
};
// Reich eines Ortes → Bauweise. Deutschland nach der Breite: Norden (Backstein, Reet), Mitte (Fachwerk, Schiefer), Süden
// (Alpen). Flandern hat sein eigenes gemaltes Paket (flHouse) und bleibt hier außen vor.
const KIT_REICH = {
  en: 'england', wa: 'wales', sc: 'schottland', ir: 'irland', dk: 'nord', nl: 'nord', it: 'italien',
  fr: 'frankreich', nd: 'frankreich', aq: 'aquitanien', ok: 'okzitanien', rh: 'rheinland', at: 'alpen', ch: 'alpen',
  pl: 'osten', pr: 'osten', se: 'skandinavien', no: 'skandinavien', hu: 'ungarn', si: 'sizilien', ka: 'kastilien',
  le: 'kastilien', ar: 'aragon', na: 'aragon', pt: 'portugal', an: 'andalus', ko: 'korsika',
};
// Gegend eines Hauses nach seinem Ort; Höfe ohne Ort nach dem nächsten Ort (bis 60 Felder)
function kitNearSite(x, y) {
  let best = null, bd = 60;
  for (const s of G.world.sites) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  return best;
}
function kitRegion(b) {
  if (b._kitR !== undefined) return b._kitR;
  const s = siteOf(b) || kitNearSite(b.x, b.y), rl = s && s.realm;
  let r = null;
  if (b.kitR) r = b.kitR;
  else if (flemish(b)) r = null;
  else if (rl === 'de') r = (s.lat || 0) >= 51.3 ? 'nord' : (s.lat || 0) < 49.0 ? 'alpen' : 'rheinland';
  else if (rl) r = KIT_REICH[rl] || null;
  return (b._kitR = r);
}
// Grundfläche eines Baukasten-Hauses in Kacheln (Testfeld „Bauweisen“)
export function kitFootprint(key) { const k = KIT[key]; return k ? [k[0], k[1]] : null; }
// Alle Baukasten-Häuser einer Gegend (Testfeld „Bauweisen“)
export function kitHousesOf(r) { return Object.keys(KIT).filter((k) => k.startsWith(`${r}_`)).map((k) => k.slice(r.length + 1)); }
// Im Schnee das Winterbild, sobald es geladen ist; Bilder, die erst bei Bedarf kommen (Kathedralen, Pfarrkirchen), werden
// dabei angefordert
function kitId(key) {
  const w = `haus_${key}_winter`;
  if (objSeason() !== 3) return `haus_${key}`;
  if (ART[w]) return w;
  if (artKnown(w)) wantArt(w);
  return `haus_${key}`;
}
// Kathedralen und Pfarrkirchen laden erst bei Bedarf (in der Webfassung ein Paket je Baustil): solange das Bild der
// Jahreszeit unterwegs ist, lieber nichts zeichnen als kurz die Ersatzkirche
function kitWait(key) {
  const w = `haus_${key}_winter`, id = objSeason() === 3 && artKnown(w) ? w : `haus_${key}`;
  if (ART[id] && ART[`haus_${key}`]) return false;
  wantArt(`haus_${key}`); wantArt(id);
  return artPending(id) || artPending(`haus_${key}`);
}
// Ein Haus der Gegend, dessen Grundriss zur Form des Hauses passt; welches, entscheidet der Ort des Hauses (immer dasselbe).
// Scheunen und Schuppen (Holz, ohne Licht) als Speicher; in oberitalienischen Städten hier und da ein Geschlechterturm.
function kitHouse(b) {
  let key = b.kit || null;
  if (!key) {
    const r = kitRegion(b);
    if (!r) return null;
    const s = siteOf(b), town = s && (s.type === 'stadt' || s.type === 'markt'), L = KIT_LISTEN[r];
    const v = hash2(Math.round(b.x * 10), Math.round(b.y * 10), 11), A = Math.max(b.wx, b.wy) / Math.min(b.wx, b.wy);
    let list = b.wall === 'wood' && !b.lit ? L.scheune : town ? L.stadt : L.land;
    // Steinbauten einer Klosteranlage (Zehntscheune, Gästehaus): das Steinhaus der Gegend
    if (b.stein && KIT_STEIN[r] && KIT[`${r}_${KIT_STEIN[r]}`]) list = [KIT_STEIN[r]];
    // Laden im Erdgeschoss (world.js genCity: Häuser an Markt und Hauptstraßen, deren Straße vorn liegt)
    if (b.shop && KIT[`${r}_laden`]) { if (ART[`haus_${r}_laden`]) list = ['laden']; else wantArt(`haus_${r}_laden`); }
    // Hier und da ein besonderes Haus: Geschlechterturm in oberitalienischen Städten, Oratorium aus Stein in Irland
    if (L.selten && (town || !L.nurStadt) && v < L.p && list !== L.scheune) {
      const k = KIT[`${r}_${L.selten}`], a = k ? Math.max(k[0], k[1]) / Math.min(k[0], k[1]) : 9;
      if (Math.max(a / A, A / a) < 1.3) list = [L.selten];
    }
    const misfit = (n) => { const k = KIT[`${r}_${n}`]; if (!k) return 99; const a = Math.max(k[0], k[1]) / Math.min(k[0], k[1]); return Math.max(a / A, A / a); };
    const have = list.filter((n) => ART[`haus_${r}_${n}`]);
    if (!have.length) { for (const n of list) wantArt(`haus_${r}_${n}`); return null; }
    let ok = have.filter((n) => misfit(n) <= 1.6);
    if (!ok.length) ok = [have.reduce((a, n) => (misfit(n) < misfit(a) ? n : a))];
    key = `${r}_${ok[Math.min(ok.length - 1, Math.floor(v * ok.length))]}`;
  }
  if (!KIT[key] || !ART[`haus_${key}`]) { wantArt(`haus_${key}`); return null; }
  // Häuserzeilen: Tür und Laden (die linke Bildseite) zur Straße, liegt die Straße bei +x, gespiegelt
  const f = fitTo(KIT, key, b.wx, b.wy, 1.2, 0.75, b.face ? b.face === 'x' : undefined);
  return { id: kitId(key), base: `haus_${key}`, name: key, kit: true, flip: f.flip, sc: f.sc };
}
// Sondergebäude aus Meshy (tools/meshy_bauten.py, gerendert mit tools/bau_rendern.py wie die Baukasten-Häuser, in KIT
// unter meshy_<bau>): Taverne, Schmiede, Kirchen, Kloster; nur mit Baukasten-Häusern (Optionen), auf die
// Grundfläche des Gebäudes eingepasst
const MESHY_KIRCHE = {
  england: 'kirche_dorf', wales: 'kirche_dorf', schottland: 'kirche_dorf', irland: 'kirche_dorf', frankreich: 'kirche_dorf',
  nord: 'kirche_rhein', rheinland: 'kirche_rhein', alpen: 'kirche_rhein', osten: 'kirche_rhein', ungarn: 'kirche_rhein',
  skandinavien: 'stabkirche', aquitanien: 'kirche_sued', okzitanien: 'kirche_sued', italien: 'kirche_sued', sizilien: 'kirche_sued',
  kastilien: 'kirche_sued', aragon: 'kirche_sued', portugal: 'kirche_sued', andalus: 'kirche_sued', korsika: 'kirche_sued',
};
function meshyBau(b, name, maxSc = 1.2, minSc = 0.75) { return kitBau(b, `meshy_${name}`, maxSc, minSc); }
// Sonderhaus der Gegend aus dem Baukasten (<gegend>_taverne, <gegend>_schmiede); solange das Bild lädt: { pending }
function regionalBau(b, typ, maxSc, minSc) {
  if (houseStyle() !== 'neu' || flemish(b)) return null;
  const r = kitRegion(b), key = r && KIT[`${r}_${typ}`] ? `${r}_${typ}` : null;
  if (!key) return null;
  if (kitWait(key)) return { pending: true };
  return kitBau(b, key, maxSc, minSc);
}
// Werkhaus deines Betriebs (W8, tools/haus_baukasten.py werk_<art>): das Werk der Gegend, sonst ihre Schmiede oder ihr
// Laden; in Flandern das der Nordseeküste. Gibt es das Werk in der Gegend nicht (Tuch in Kastilien), steht dort ein Laden.
// Das Vordach liegt an der Seite, die betriebe.js frei gefunden hat (b.werkFlip: Bild gespiegelt, Vordach zur Seite +y).
function werkKey(b) {
  const r = kitRegion(b) || 'nord', typ = b.werk === 'schmiede' || b.werk === 'laden' ? b.werk : `werk_${b.werk}`;
  return KIT[`${r}_${typ}`] ? `${r}_${typ}` : KIT[`${r}_laden`] ? `${r}_laden` : null;
}
function werkBau(b) {
  if (houseStyle() !== 'neu') return null;
  const key = werkKey(b);
  if (!key) return null;
  if (kitWait(key)) return { pending: true };
  return kitBau(b, key, 1.25, 0.7, key.endsWith('_laden') ? undefined : !!b.werkFlip);
}
// Meister, Geselle und Lehrling bei der Arbeit, je nach Stufe des Betriebs einer, zwei oder drei. Je Werk: Stelle in
// Metern vom Hausmittelpunkt (x1 rechter Giebel, y0 Vorderseite, y1 Rückseite), Werkzeug, Tätigkeit, Blickrichtung.
const WERK_LEUTE = {
  backhaus: (x1, y0, y1) => [[x1 + 0.95, y0 - 0.35, null, 'abladen', [0, 1]], [-1.5, y0 - 0.15, null, 'verkaufen', [0, -1]], [x1 + 1.45, y1 - 0.9, null, 'sammeln', [1, 0]]],
  brauhaus: (x1, y0) => [[x1 + 0.75, y0 + 0.2, null, 'schoepfen', [0, 1]], [x1 + 1.6, y0 - 0.2, null, 'schoepfen', [0, 1]], [x1 - 1.2, y0 - 0.85, null, 'abladen', [0, 1]]],
  gerberei: (x1, y0) => [[x1 + 0.9, y0 - 0.65, null, 'jaeten', [0, 1]], [x1 + 2.05, y0 - 0.3, null, 'schoepfen', [0, 1]], [x1 - 0.6, y0 - 1.25, null, 'schoepfen', [0, 1]]],
  faerberei: (x1, y0) => [[x1 + 1.15, y0 + 0.55, null, 'schoepfen', [-1, 0]], [x1 + 1.2, y0 + 1.5, null, 'schoepfen', [-1, 0]], [x1 + 2.3, y0 + 0.3, null, 'abladen', [1, 0]]],
  bleiche: (x1, y0) => [[x1 + 1.35, 0.2, null, 'sitzen', [-1, 0]], [x1 + 1.95, y0 + 0.3, null, 'abladen', [1, 0]], [x1 - 1.0, y0 - 1.3, null, 'schoepfen', [0, 1]]],
  zimmerei: (x1, y0, y1) => [[x1 + 1.7, y0 - 0.25, 'saege', null, [0, 1]], [x1 + 0.35, y0 + 0.75, 'hammer', null, [1, 0]], [x1 + 2.25, y1 - 1.5, 'axt', null, [1, 0]]],
  toepferei: (x1, y0, y1) => [[x1 + 0.7, 0.3, null, 'sitzen', [0, 1]], [x1 + 0.95, y0 - 0.6, null, 'abladen', [0, 1]], [x1 + 0.3, y1 - 0.95, null, 'sammeln', [0, 1]]],
  salzerei: (x1, y0) => [[x1 + 1.3, y0 + 0.8, null, 'jaeten', [-1, 0]], [x1 + 1.75, y0 - 0.15, null, 'abladen', [0, 1]], [x1 + 0.3, y0 - 0.45, null, 'schoepfen', [0, 1]]],
  schmiede: (x1, y0, y1) => [[x1 + 1.25, y0 + 0.2, 'hammer', null, [0, 1], true], [x1 + 1.0, 0.35, null, 'abladen', [-1, 0]], [x1 + 1.7, y1 - 0.55, null, 'eimer', [0, 1]]],
  laden: (x1, y0) => [[0.5, y0 - 0.5, null, 'verkaufen', [0, -1]], [-0.9, y0 - 0.45, null, 'reden', [1, -0.4]], [x1 - 0.4, y0 - 0.6, null, 'sammeln', [0, 1]]],
};
const WERK_KITTEL = ['#7a6a55', '#6a5a45', '#8a7a5a'];
let werkLeuteCache = { key: '', list: [] };
function werkLeute() {
  const L = betriebeAlle();
  if (!L.length || houseStyle() !== 'neu' || darkness() > 0.35) return [];
  const W = G.world, parts = [];
  let key = '';
  for (const b of L) {
    const h = betriebHaus(b), hs = h && houseSprite(h);
    if (!hs || hs.pending || !hs.kit || abandonedId(h.site) || h.fire > G.time || (h.dmg || 0) >= 0.45) continue;
    key += `${b.id}:${h.idx}:${b.stufe}:${hs.name}:${hs.sc.toFixed(3)}:${hs.flip ? 1 : 0}|`;
    parts.push([b, h, hs]);
  }
  if (key === werkLeuteCache.key) return werkLeuteCache.list;
  const list = [];
  for (const [b, h, hs] of parts) {
    const typ = hs.name.endsWith('_laden') ? 'laden' : hs.name.endsWith('_schmiede') ? 'schmiede' : h.werk, f = WERK_LEUTE[typ], dim = KIT[hs.name];
    if (!f || !dim) continue;
    const Lm = dim[0] * 3.3, Dm = dim[1] * 3.3, k = hs.sc / 3.3;
    f(Lm / 2, -Dm / 2, Dm / 2).slice(0, b.stufe || 1).forEach(([mx, my, tool, act, dir, apron], i) => {
      const x = h.x + (hs.flip ? my : mx) * k, y = h.y + (hs.flip ? mx : my) * k;
      const d = hs.flip ? [dir[1], dir[0]] : dir;
      list.push({ x, y, tool, ph: (b.id % 97) * 1.7 + i * 2.3, o: { role: 'handwerker', act, apron: !!apron, col: WERK_KITTEL[i], speed: tool ? 3.5 : 1.2, dir: d } });
    });
  }
  werkLeuteCache = { key, list };
  return list;
}
// Gegenden mit Backsteinspeichern am Hafen
const SPEICHER_NORD = { england: 1, wales: 1, schottland: 1, irland: 1, frankreich: 1, rheinland: 1, nord: 1, osten: 1, skandinavien: 1 };
// Große Kirchen je Gegend (tools/kirchen_baukasten.py, in KIT unter kirche_<stil>, moschee, masjid)
const KIRCHE_STIL = {
  england: 'normannisch', wales: 'normannisch', schottland: 'normannisch', irland: 'normannisch', frankreich: 'franzoesisch',
  aquitanien: 'aquitanisch', okzitanien: 'tolosanisch', rheinland: 'rheinisch', alpen: 'rheinisch', ungarn: 'rheinisch',
  nord: 'backstein', osten: 'polnisch', skandinavien: 'skandinavisch', italien: 'italienisch', korsika: 'pisanisch',
  kastilien: 'iberisch', aragon: 'iberisch', portugal: 'iberisch', sizilien: 'sizilianisch', andalus: 'moschee',
};
// Dorfkirchen und Weilerkapellen je Gegend (tools/kirchen_baukasten.py, in KIT unter dorfkirche_<art> und kapelle_<art>)
const DORFKIRCHE_ART = {
  england: 'angel', wales: 'kelt', schottland: 'kelt', irland: 'kelt', frankreich: 'frz', aquitanien: 'sued', okzitanien: 'sued',
  rheinland: 'reich', alpen: 'reich', ungarn: 'ungarn', nord: 'nord', osten: 'osten', skandinavien: 'skand', italien: 'sued',
  korsika: 'sued', kastilien: 'sued', aragon: 'sued', portugal: 'sued', sizilien: 'sued', andalus: 'masjid',
};
function kitBau(b, key, maxSc = 1.2, minSc = 0.75, force) {
  if (houseStyle() !== 'neu') return null;
  if (!KIT[key]) return null;
  if (!ART[`haus_${key}`]) { wantArt(`haus_${key}`); return null; }
  const f = fitTo(KIT, key, b.wx || 1, b.wy || 1, maxSc, minSc, force);
  return { id: kitId(key), base: `haus_${key}`, name: key, kit: true, flip: f.flip, sc: f.sc };
}
// Hafenbauten nach Seegegend: Speicher (Luken und Winde vorn) und Bootshaus. Das Tor des Bootshauses liegt bei Kogge,
// Nef und Naust im Giebel (rechte Bildseite), bei Currach-Hütte, Arsenal und Atarazana vorn; das Bild wird so gespiegelt,
// dass es zum Wasser zeigt (wd: Richtung vom Kai zum Liegeplatz), soweit das Wasser vorn oder rechts liegt.
const HAFEN_TOR_GIEBEL = { nord: 1, atlantik: 1, skandinavien: 1 };
function hafenKey(b) {
  if (!b.bootshaus && !(b.speicher && !flemish(b))) return null;
  if (b._hafen === undefined) b._hafen = `hafen_${seeGegend(siteOf(b) || kitNearSite(b.x, b.y))}_${b.speicher ? 'speicher' : 'bootshaus'}`;
  return b._hafen;
}
function hafenBau(b) {
  const key = hafenKey(b);
  if (!key) return null;
  if (!b.bootshaus || b.wd === undefined) return kitBau(b, key, 1.25, 0.6);
  const wx = Math.cos(b.wd), wy = Math.sin(b.wd);
  return kitBau(b, key, 1.25, 0.6, HAFEN_TOR_GIEBEL[key.split('_')[1]] ? wy > wx : wx > wy);
}
// Die Bilder der Hafenbauten laden erst bei Bedarf: solange sie unterwegs sind, lieber nichts als kurz ein anderes Haus
function hafenWait(b) {
  if (!b.speicher && !b.bootshaus) return false;
  const key = hafenKey(b);
  return !!key && houseStyle() === 'neu' && !!KIT[key] && kitWait(key);
}
// Bodenanschluss: festgetretene Erde um jedes Haus und ein Fleck vor der Tür, damit es im Gelände steht statt auf dem
// Gras (vor allen Dingen gezeichnet, unter Figuren und Häusern)
let earthSpr = null;
function earthSprite() {
  if (earthSpr) return earthSpr;
  const S = 64, cv = makeCanvas(S, S), g = cv.getContext('2d');
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, 'rgba(86,68,44,0.62)'); gr.addColorStop(0.6, 'rgba(94,75,48,0.42)'); gr.addColorStop(0.85, 'rgba(96,77,50,0.16)'); gr.addColorStop(1, 'rgba(96,77,50,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  return (earthSpr = cv);
}
function drawHouseGround(c, b) {
  const hs = houseSprite(b);
  if (!hs) return;
  const sp = earthSprite(), [px, py] = P(b.x, b.y, 0), rx = b.wx / 2 + 0.5, ry = b.wy / 2 + 0.5;
  const door = hs.flip ? [1, 0] : [0, 1];
  c.save();
  if (objSeason() === 3) c.globalAlpha = 0.7;
  // Einheitskreis in der Ebene: x längs (32, 16), y längs (−32, 16) Weltpixel je Kachel
  c.transform(32 * rx, 16 * rx, -32 * ry, 16 * ry, px, py);
  c.drawImage(sp, -1, -1, 2, 2);
  c.drawImage(sp, door[0] * 1.0 - 0.55, door[1] * 1.0 - 0.55, 1.1, 1.1);
  c.restore();
}
// Gravensteen in Gent: die Fahne in der Farbe des Herrn
function drawGravensteen(c, b) {
  if (!ART.fl_gravensteen) return false;
  const sc = Math.min(b.wx, b.wy) / FLAND.gravensteen[0] * 1.08, s = siteOf(b);
  drawShadow(c, b.x, b.y, b.wx * 0.9, b.wy * 0.9, 60, 0.18);
  return p5(c, flId('gravensteen'), b.x, b.y, sc, false, s ? siteColor(s) : '#c8a030');
}
// Tuchhalle mit Arkaden; in Brügge steht der Belfried vor der Mitte der Halle
function drawFlemishClothHall(c, b) {
  if (!ART.fl_tuchhalle) return false;
  const f = flFit('tuchhalle', b.wx, b.wy * (b.belfry ? 0.62 : 1), 1.0, 0.5), back = b.belfry ? -0.32 : 0;
  drawShadow(c, b.x, b.y + back, f.fw * f.sc, f.fh * f.sc, 40);
  if (!p5(c, flId('tuchhalle'), b.x, b.y + back, f.sc, f.flip)) return false;
  if (b.belfry && ART.fl_belfried) {
    const by = b.y + back + (f.fh * f.sc) / 2 + 0.36;
    drawShadow(c, b.x, by, 0.7, 0.7, 120, 0.16);
    p5(c, flId('belfried'), b.x, by, 0.92);
  }
  return true;
}
// Mühlen (world.js placeMills, Bilder aus tools/staetten_baukasten.py): das Rad in vier Stellungen bis zur nächsten
// Schaufel, die Flügel in sechs bis zum nächsten Flügel. Das Rad steht still, wenn der Fluss davor zugefroren ist; die
// Flügel gehen erst ab einer Brise und schneller bei starkem Wind (wie der Klang, klangbett.js kbStaetten).
const MUEHLE_BILDER = { wassermuehle: 4, wassermuehle_sued: 4, bockwindmuehle: 6 };
function muehleBild(b) {
  const n = MUEHLE_BILDER[b.name];
  if (b.muehle === 'wind') {
    const w = windNow().str;
    return w < 0.25 ? 0 : Math.floor((G.time + b.x * 0.37) * (2.5 + w * 5)) % n;
  }
  if (G.world && iceAt(G.world, b.x + (b.flip ? 0 : 1), b.y + (b.flip ? 1 : 0))) return 0;
  return Math.floor((G.time + b.y * 0.29) * 6) % n;
}
// Bockwindmühle als Bild (auch auf dem Burgacker, Stufe 3); solange es lädt, die gezeichnete
function drawBockmuehle(c, x, y, sc = 1) {
  if (!drawStaette(c, `bockwindmuehle_f${muehleBild({ name: 'bockwindmuehle', muehle: 'wind', x, y })}`, x, y, sc)) drawWindmill(c, x, y);
}
// Windmühle, Tretkran, Lastkahn (World: kind 'deko'); ohne Bild die gezeichnete Bockwindmühle
const DEKO_SC = { windmuehle: 0.85, tretkran: 0.8, lastkahn: 0.62 };
function drawDeko(c, b) {
  if (b.muehle) {
    if (b.muehle === 'wind') drawBockmuehle(c, b.x, b.y);
    else drawStaette(c, `${b.name}_f${muehleBild(b)}`, b.x, b.y, 1, !!b.flip);
    return;
  }
  const sc = DEKO_SC[b.name] || 1;
  if (ART[`fl_${b.name}`]) {
    if (b.name !== 'lastkahn') drawShadow(c, b.x, b.y, (b.wx || 0.8) * 0.9, (b.wy || 0.8) * 0.9, b.name === 'windmuehle' ? 60 : 40, 0.16);
    if (p5(c, flId(b.name), b.x, b.y, sc, !!b.flip)) return;
  }
  if (b.name === 'windmuehle') drawWindmill(c, b.x, b.y);
}
// Kleinkram in Flandern: Bierfässer, Wollballen, Flachsgarben, Färbebottiche; Netze an den Häfen
const PROP_FL = { fass: ['bierfaesser', 0.8], kisten: ['wollballen', 0.72], heu: ['flachs', 0.85], karren: ['faerbebottiche', 0.75] };
function flProp(b) {
  if (!flemish(b)) return null;
  const s = siteOf(b);
  if (b.prop === 'holzstapel' && s && s.port) return ['netzgestell', 0.8];
  const m = PROP_FL[b.prop];
  if (!m || (b.prop === 'karren' && (b.v || 0) < 0.5)) return null;
  return m;
}
// Kaimauern an Grachten und Flüssen in Flanderns Städten: An einem Landfeld mit Wasser vorn links oder vorn rechts hängt
// die Mauer über das Wasser hinab, mit Wasser hinten liegt nur die Deckplatte auf der Kante. Gezeichnet werden auch die
// Felder im Kranz um den Chunk, beschnitten auf die eigenen Felder (wie bei den Wegen).
// Hafenkais: Um jeden Liegeplatz (alle Häfen) mauert ein Stück Ufer als Kai, auch am offenen Meer, in der Bauweise der
// Seegegend (tools/kai_baukasten.py): Bohlwerk an Nord- und Ostsee, Stammkästen in Skandinavien, Pfosten und Flechtwerk
// in Irland und Schottland, Bruchstein mit Eichenholm am Atlantik, Quader mit Treppen am Mittelmeer und in al-Andalus
let harbourZones = null;
function quayZones(W) {
  if (!harbourZones || harbourZones.W !== W) {
    harbourZones = { W, list: [] };
    for (const s of W.sites) for (const bt of s.berths || []) harbourZones.list.push({ x: bt.quay.x, y: bt.quay.y, r: s.type === 'stadt' ? 4.5 : 3.2, g: seeGegend(s) });
  }
  return harbourZones.list;
}
// Ein Kaiteil der Gegend im Bild der Jahreszeit: undefined, wenn es das Teil nicht gibt; null, solange das Bild unterwegs
// ist (dann wird es angefordert, und beim Eintreffen werden die Bodenstücke neu gezeichnet)
function kaiPick(g, teil) {
  const key = `kai_${g}_${teil}`;
  if (!P5[`haus_${key}`]) return undefined;
  const id = kitId(key);
  if (ART[id]) return id;
  wantArt(id);
  return null;
}
// Kaimauern mit Leiter oder Treppe (_2) und mit Poller (_3) hier und da, fest nach dem Feld
function kaiVariante(i, j) { const k = (((i * 73856093) ^ (j * 19349663)) >>> 0) % 7; return k === 5 ? '_2' : k === 6 ? '_3' : ''; }
function drawQuays(c, W, x0, y0, ox, oy) {
  const inChunk = (x, y, r) => x + r > x0 - 1 && x - r < x0 + CHUNK + 1 && y + r > y0 - 1 && y - r < y0 + CHUNK + 1;
  const towns = ART.fl_kaimauer_x ? flSiteList().filter((s) => (s.type === 'stadt' || s.type === 'markt') && inChunk(s.x, s.y, s.clear)) : [];
  const zones = quayZones(W).filter((z) => inChunk(z.x, z.y, z.r));
  if (!towns.length && !zones.length) return;
  const N = W.N, M = W.M, vh = W.vh;
  const zoneAt = (i, j) => zones.find((z) => Math.hypot(z.x - i - 0.5, z.y - j - 0.5) < z.r) || null;
  // In Flanderns Städten an Grachten und Flüssen (flämische Kaimauer), an den Kais auch am Meer
  const wet = (i, j, zone) => i >= 0 && j >= 0 && i < N && j < N && W.tiles[j * N + i] === T.WATER && (zone || !W.sea[j * N + i]);
  const dry = (i, j) => { const t = W.tiles[j * N + i]; return t !== T.WATER && t !== T.BRIDGE; };
  const list = [];
  for (let j = Math.max(1, y0 - 1); j <= Math.min(N - 2, y0 + CHUNK); j++) for (let i = Math.max(1, x0 - 1); i <= Math.min(N - 2, x0 + CHUNK); i++) {
    if (!dry(i, j)) continue;
    const z = zoneAt(i, j), town = towns.some((s) => Math.hypot(s.x - i - 0.5, s.y - j - 0.5) < s.clear);
    if (!z && !town) continue;
    const zone = !!z;
    const sw = wet(i, j + 1, zone), so = wet(i + 1, j, zone), no = wet(i, j - 1, zone), nw = wet(i - 1, j, zone);
    if (sw || so || no || nw) list.push({ i, j, sw, so, no, nw, g: town || !z ? null : z.g });
  }
  if (!list.length) return;
  c.save();
  c.beginPath();
  for (let j = y0; j < y0 + CHUNK; j++) for (let i = x0; i < x0 + CHUNK; i++) {
    const sx = isoX(i, j) + ox, sy = isoY(i, j) + oy, h = vh[j * M + i];
    c.moveTo(sx, sy - h - 0.6); c.lineTo(sx + HW + 0.6, sy + HH - vh[j * M + i + 1]); c.lineTo(sx, sy + 2 * HH - vh[(j + 1) * M + i + 1] + 0.6); c.lineTo(sx - HW - 0.6, sy + HH - vh[(j + 1) * M + i]); c.closePath();
  }
  c.clip();
  const put = (teil, q) => {
    let id = null;
    if (q.g) {
      id = kaiPick(q.g, teil === 'x' || teil === 'y' ? teil + kaiVariante(q.i, q.j) : teil);
      if (id === null) return;
    }
    if (!id) id = ART.fl_kaimauer_x ? flId(`kaimauer_${teil}`) : null;
    const a = id && P5[id], im = id && ART[id];
    if (!a || !im) return;
    const sx = isoX(q.i + 0.5, q.j + 0.5) + ox, sy = isoY(q.i + 0.5, q.j + 0.5) + oy - (vh[q.j * M + q.i] + vh[(q.j + 1) * M + q.i + 1]) / 2;
    c.drawImage(im, sx - a[0], sy - a[1], im.width * a[2], im.height * a[2]);
  };
  for (const q of list) { if (q.no) put('x_rand', q); if (q.nw) put('y_rand', q); }
  for (const q of list) {
    if (q.sw && q.so) put('ecke', q);
    else if (q.sw) put('x', q);
    else if (q.so) put('y', q);
  }
  c.restore();
}

// Schadensstufe eines Mauerstücks: 1–3 nach dem Schaden, 4 wenn die Bresche offen ist
function dmgStage(hit) { if (!hit) return 0; if (hit.gone) return 4; return Math.min(3, 1 + Math.floor(hit.dmg * 3)); }
const p5dmg = (base, st) => (st ? `${base}_schaden_${st}` : base);
// Steinmauer mit den Zinnen immer außen. Geliefert sind die x-Mauer von außen (Zinnen vorn) und die y-Mauer von innen
// (Zinnen hinten). Gespiegelt wird aus der einen die andere Achse (Spiegeln vertauscht x und y der Schrägansicht):
// die y-Mauer von außen (Ostseite) und die x-Mauer von innen (Nordseite). Das Licht kommt von links, darum wird die
// gespiegelte Ansicht an die Helligkeit ihrer neuen Seite angeglichen.
const WALL_MIRROR = { x: ['y_aussen', 0.76], y: ['x_innen', 1.3] };
function mirrorWall(id) {
  const m = /^burg_stein_mauer_(x|y)((?:_schaden_\d)?)$/.exec(id);
  const im = m && ART[id], a = m && P5[id];
  if (!im || !a) return;
  const [view, f] = WALL_MIRROR[m[1]];
  const cv = makeCanvas(im.width, im.height), g = cv.getContext('2d');
  g.translate(im.width, 0); g.scale(-1, 1); g.drawImage(im, 0, 0);
  try {
    const d = g.getImageData(0, 0, cv.width, cv.height), px = d.data;
    for (let i = 0; i < px.length; i += 4) { px[i] = Math.min(255, px[i] * f); px[i + 1] = Math.min(255, px[i + 1] * f); px[i + 2] = Math.min(255, px[i + 2] * f); }
    g.putImageData(d, 0, 0);
  } catch (e) { /* ohne Pixelzugriff bleibt die Helligkeit */ }
  const nid = `burg_stein_mauer_${view}${m[2]}`;
  P5[nid] = [im.width * a[2] - a[0], a[1], a[2]];
  ART[nid] = cv;
}
// Ansicht je Seite: Süden und Osten zeigen die Außenseite, Norden und Westen die Innenseite (Zinnen hinten = außen)
const wallView = (s) => (s.along === 'x' ? (s.front ? 'x' : 'x_innen') : s.front ? 'y_aussen' : 'y');
// Die Bilder stehen mit ihrer sichtbaren Vorderkante auf dem Fußpunkt; um halbe Mauerstärke zum Betrachter gerückt,
// läuft die Mauermitte genau durch die Mitte der Ecktürme
const WALL_HALF = 0.14;
// Tor einer Burg geschlossen? Bei Belagerung oder wenn du das Tor deiner Burg geschlossen hast
function castleGateClosed(site) {
  const sg = G.siege;
  if (sg && sg.site === site && sg.gatesClosed && sg.walls && sg.walls.square) return true;
  return site === homeSite() && homeGateClosed();
}

// Holzburg aus dem Baukasten (tools/holzburg.py): je Feld des Rings ein Teil nach seinen Nachbarn im Ring und danach,
// ob man von innen oder außen draufschaut (hinten sieht man den Wehrgang, vorn die Spitzen; Regel aus der Anleitung des
// Baukastens: ein Prüf-Feld neben dem Teil liegt im Hof oder nicht), Holztürme auf den Ecken, Tortürme auf den
// Wegfeldern des Rings (ohne Weg vorn in der Mitte), die Motte im freien 4 × 4-Block des Hofs (Felder −3 … 0).
// Wimpel und Banner in der Farbe des Herrn, Schaden der Belagerung in zwei Stufen, im Schnee die Winterbilder.
const HB_AUSWAHL = {
  'nw+so': [[0, 1], 'palisade_x_innen', 'palisade_x_aussen'], 'no+sw': [[1, 0], 'palisade_y_innen', 'palisade_y_aussen'],
  'nw+no': [[-1, -1], 'palisade_ecke_nw_no_aussen_aussen', 'palisade_ecke_nw_no_innen_innen'], 'so+sw': [[1, 1], 'palisade_ecke_so_sw_innen_innen', 'palisade_ecke_so_sw_aussen_aussen'],
  'nw+sw': [[-1, 1], 'palisade_ecke_nw_sw_innen_aussen', 'palisade_ecke_nw_sw_aussen_innen'], 'so+no': [[1, -1], 'palisade_ecke_so_no_aussen_innen', 'palisade_ecke_so_no_innen_aussen'],
};
// Steinburg (tools/steinburg.py): dieselbe Auswahlregel mit den Teilen der Ringmauer
const SB_AUSWAHL = {
  'nw+so': [[0, 1], 'burgmauer_x_innen', 'burgmauer_x_aussen'], 'no+sw': [[1, 0], 'burgmauer_y_innen', 'burgmauer_y_aussen'],
  'nw+no': [[-1, -1], 'burgmauer_ecke_nw_no_aussen_aussen', 'burgmauer_ecke_nw_no_innen_innen'], 'so+sw': [[1, 1], 'burgmauer_ecke_so_sw_innen_innen', 'burgmauer_ecke_so_sw_aussen_aussen'],
  'nw+sw': [[-1, 1], 'burgmauer_ecke_nw_sw_innen_aussen', 'burgmauer_ecke_nw_sw_aussen_innen'], 'so+no': [[1, -1], 'burgmauer_ecke_so_no_aussen_innen', 'burgmauer_ecke_so_no_innen_aussen'],
};
const HOLZ_KIT = { sel: HB_AUSWAHL, tower: 'palisadenturm', gx: 'palisadentor_x', gy: 'palisadentor_y', def: 'palisade_x_aussen' };
const STEIN_KIT = { sel: SB_AUSWAHL, tower: 'burgturm', gx: 'burgtor_x', gy: 'burgtor_y', def: 'burgmauer_x_aussen' };
// Festung (Burgstufe 3): dieselbe Ringmauer und dasselbe Torhaus, an den Ecken runde Türme (Château Gaillard, 1196),
// dazwischen eckige Flankentürme alle drei Felder (Dover, 1180er), nicht neben einem Tor
const FESTUNG_KIT = { ...STEIN_KIT, tower: 'festungsturm', flank: 3, flankTower: 'burgturm' };
function holzRing(site, R, kit = HOLZ_KIT) {
  const W = G.world, N = W.N, tx = Math.floor(site.x), ty = Math.floor(site.y);
  // Burgen mit eigenem Grundriss (world.js castleShape): Türme an den Außenecken, einspringende Ecken als Mauerecke
  const sh = castleShape(site, R);
  if (sh) return planRing(site, R, kit, sh);
  const ring = [];
  for (let k = -R; k <= R; k++) ring.push([tx + k, ty - R], [tx + k, ty + R]);
  for (let k = -R + 1; k < R; k++) ring.push([tx - R, ty + k], [tx + R, ty + k]);
  const set = new Set(ring.map(([x, y]) => y * N + x)), tileAt = (x, y) => W.tiles[y * N + x];
  const inside = (x, y) => Math.abs(x - tx) < R && Math.abs(y - ty) < R;
  const corner = (x, y) => Math.abs(x - tx) === R && Math.abs(y - ty) === R;
  // Tore nur, wo die Straße den Ring kreuzt, höchstens zwei je Ring (world.js); dieselben Felder bleiben begehbar
  let gates = ringCrossings(W, site, R);
  if (!gates.length) gates = [[tx, ty + R]];
  const gk = new Set(gates.map(([x, y]) => y * N + x));
  return ring.filter(([x, y]) => tileAt(x, y) !== T.WATER).map(([x, y]) => {
    const has = (dx, dy) => set.has((y + dy) * N + x + dx);
    const nb = [has(-1, 0) && 'nw', has(1, 0) && 'so', has(0, -1) && 'no', has(0, 1) && 'sw'].filter(Boolean).join('+');
    const sel = kit.sel[nb], tower = corner(x, y), gate = !tower && gk.has(y * N + x);
    const base = sel ? (inside(x + sel[0][0], y + sel[0][1]) ? sel[1] : sel[2]) : kit.def;
    // Flankenturm: auf der Seite alle kit.flank Felder von der Mitte aus, nicht neben der Ecke und nicht am Tor
    const k = Math.abs(y - ty) === R ? x - tx : y - ty;
    const flank = !!kit.flank && !tower && !gate && Math.abs(k) < R - 1 && Math.abs(k) % kit.flank === 0
      && ![-1, 1].some((d) => gk.has((Math.abs(y - ty) === R ? y : y + d) * N + (Math.abs(y - ty) === R ? x + d : x)));
    const name = tower ? kit.tower : gate ? (nb === 'no+sw' ? kit.gy : kit.gx) : flank ? kit.flankTower : base;
    return { x: x + 0.5, y: y + 0.5, name, base, gate, tower: tower || flank, along: nb === 'no+sw' ? 'y' : 'x' };
  }).sort((a, b) => Math.atan2(a.y - site.y, a.x - site.x) - Math.atan2(b.y - site.y, b.x - site.x));   // einmal rundherum (für den Bau)
}
// Mauerring nach dem Grundriss einer Burg: dieselbe Auswahl der Teile nach den Nachbarn im Ring und dem Blick von innen
// oder außen, Türme an allen Außenecken, an langen geraden Stücken (ab neun Feldern) einer in der Mitte, die Festung
// dazu Flankentürme alle kit.flank Felder; nie direkt neben einem Tor
function planRing(site, R, kit, sh) {
  const W = G.world, N = W.N, tx = Math.floor(site.x), ty = Math.floor(site.y);
  const set = new Set(sh.ring.map(([x, y]) => y * N + x)), tileAt = (x, y) => W.tiles[y * N + x];
  let gates = ringCrossings(W, site, R);
  if (!gates.length) gates = [[tx, ty + sh.P.ay]];
  const gk = new Set(gates.map(([x, y]) => y * N + x));
  const nearGate = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => gk.has((y + b) * N + x + a));
  // Länge des geraden Stücks bis zur nächsten Ecke nach beiden Seiten
  const run = (x, y, ax, ay) => { let n = 0; while (sh.normal(x + ax * (n + 1), y + ay * (n + 1))) n++; return n; };
  return sh.ring.filter(([x, y]) => tileAt(x, y) !== T.WATER).map(([x, y]) => {
    const has = (dx, dy) => set.has((y + dy) * N + x + dx);
    const nb = [has(-1, 0) && 'nw', has(1, 0) && 'so', has(0, -1) && 'no', has(0, 1) && 'sw'].filter(Boolean).join('+');
    const sel = kit.sel[nb], tower = sh.corner(x, y) === 1, gate = !tower && gk.has(y * N + x);
    const base = sel ? (sh.yard(x + sel[0][0], y + sel[0][1]) ? sel[1] : sel[2]) : kit.def;
    let flank = false;
    const n = sh.normal(x, y);
    if (n && !gate && !tower && !nearGate(x, y)) {
      const [ax, ay] = n[0] ? [0, 1] : [1, 0], a = run(x, y, -ax, -ay), b = run(x, y, ax, ay);
      if (kit.flank) flank = a >= 2 && b >= 2 && (((a - b) % (kit.flank * 2)) + kit.flank * 2) % (kit.flank * 2) <= 1;
      else flank = a + b + 1 >= 9 && (a - b === 0 || a - b === 1);
    }
    const name = tower ? kit.tower : gate ? (nb === 'no+sw' ? kit.gy : kit.gx) : flank ? kit.flankTower || kit.tower : base;
    return { x: x + 0.5, y: y + 0.5, name, base, gate, tower: tower || flank, along: nb === 'no+sw' ? 'y' : 'x' };
  }).sort((a, b) => Math.atan2(a.y - site.y, a.x - site.x) - Math.atan2(b.y - site.y, b.x - site.x));
}
// Schadensstufe im Baukasten: 1 leicht, 2 schwer (die Bresche)
const hbStage = (hit) => (!hit ? 0 : hit.gone || hit.dmg >= 0.55 ? 2 : hit.dmg >= 0.12 ? 1 : 0);
// W2: Posten auf Mauer und Türmen. Höhen aus dem Blender-Baukasten (tools/burg_baukasten.py): Wehrgang der Palisade
// 2,62 m auf der Hofseite (0,77 m hinter den Stämmen), der Steinmauer 5,26 m oben auf der Mauer, Plattform der Türme
// ohne Dach 8,6 m (Festungsturm 10,2 m). Die Kamera blickt 30° von oben: 64 px je Felddiagonale (3,3 m) mal cos 30°
// gibt 11,9 px je Meter Höhe. Türme mit Dach (Holztürme, Bauweisen mit Turmdach) und Tore bleiben frei.
const MAUER_PX_M = (64 / (3.3 * Math.SQRT2)) * Math.cos(Math.PI / 6);
const MAUER_GANG = { holz: { z: 2.62, ein: 0.23 }, stein: { z: 5.26, ein: 0.08 } };
const TURM_FLACH = { burgturm: [null, 'england', 'italien', 'sued', 'andalus'], festungsturm: [null, 'england', 'frankreich', 'italien', 'sued', 'andalus'] };
const TURM_Z = { burgturm: 8.6, festungsturm: 10.2 };
const mauerCache = new Map();
// Posten eines Rings: {x, y (Standpunkt), fx, fy (Fuß im Hof, begehbar), ix, iy (zum Hof), lift (px), d (Tiefe des
// Mauerteils), vorn (Außenseite zur Kamera: die Zinnen verdecken die Beine), turm, tx, ty (Feld)}
export function mauerPosten(site, level, R) {
  if (!site || !(level >= 1) || !G.world) return [];
  const key = `${site.id}|${level}|${R}|${G.world.N}`;
  const hit = mauerCache.get(key);
  if (hit) return hit;
  const holz = level === 1, kit = holz ? HOLZ_KIT : level >= 3 && artKnown('sb_festungsturm') ? FESTUNG_KIT : STEIN_KIT;
  const stil = holz ? null : burgStil(site), gang = MAUER_GANG[holz ? 'holz' : 'stein'];
  const tx = Math.floor(site.x), ty = Math.floor(site.y), out = [], sh = castleShape(site, R);
  // Im Hof? Nach dem Grundriss der Burg, sonst näher an der Mitte
  const hof = (x, y, x0, y0) => (sh ? sh.yard(x, y) : Math.hypot(x - tx, y - ty) < Math.hypot(x0 - tx, y0 - ty));
  for (const p of holzRing(site, R, kit)) {
    if (p.gate || (!p.tower && /ecke/.test(p.base))) continue;
    const fx0 = Math.floor(p.x), fy0 = Math.floor(p.y);
    // Richtung zum Hof: bei einem geraden Stück quer zur Mauer, an Türmen (Ecken) schräg zur Mitte hin
    let ix = 0, iy = 0;
    if (!p.tower && p.along === 'x') iy = hof(fx0, fy0 + 1, fx0, fy0 - 1) ? 1 : -1;
    else if (!p.tower && p.along === 'y') ix = hof(fx0 + 1, fy0, fx0 - 1, fy0) ? 1 : -1;
    else { ix = Math.sign(tx - fx0); iy = Math.sign(ty - fy0); }
    if (!ix && !iy) continue;
    let lift, ein;
    if (p.tower) {
      if (holz || !TURM_FLACH[p.name] || !TURM_FLACH[p.name].includes(stil)) continue;
      lift = TURM_Z[p.name] * MAUER_PX_M; ein = 0;
    } else { lift = gang.z * MAUER_PX_M; ein = gang.ein; }
    // Fuß: das Feld im Hof vor der Mauer (an Ecken schräg); ohne begehbaren Fuß kein Posten
    const fx = fx0 + ix + 0.5, fy = fy0 + iy + 0.5;
    if (!isWalkable(G.world, fx, fy)) continue;
    const l = Math.hypot(ix, iy);
    out.push({ x: p.x + (ix / l) * ein, y: p.y + (iy / l) * ein, fx, fy, ix: ix / l, iy: iy / l, lift, d: p.x + p.y + (p.tower ? 0.4 : 0),
      vorn: !p.tower && -(ix + iy) > 0, turm: !!p.tower, tx: fx0, ty: fy0 });
  }
  mauerCache.set(key, out);
  return out;
}
// Die Türme aus dem Blender-Baukasten (tools/burg_baukasten.py) füllen ihr Feld und sind schon niedriger als die Motte;
// sie stehen in voller Größe, ohne Palisadenstück darunter (das bräuchten nur verkleinerte Türme).
const HB_TURM = 1, HB_TOR = 1;
const hbScale = (p) => (p.tower ? HB_TURM : p.gate ? HB_TOR : 1);
function hbDraw(c, name, x, y, stage, col, sc = 1) {
  const id = (stage && hbPick(`${name}_schaden_${stage}`)) || hbPick(name);
  return id ? p5(c, id, x, y, sc, false, col) : false;
}
// Ein Teil des Rings: Türme und Tore verkleinert auf ihrem Palisadenstück
function hbPiece(c, p, stage, col) {
  const sc = hbScale(p);
  if (sc !== 1 && !hbDraw(c, p.base, p.x, p.y, stage, col)) return false;
  return hbDraw(c, p.name, p.x, p.y, stage, col, sc);
}
// Ein Teil der Steinburg; Schaden zeigt das Schadensbild, solange es noch nicht geliefert ist, die alten Mauerreste
function sbPiece(c, p, stage, col, stil) {
  const id = (stage && sbPick(`${p.name}_schaden_${stage}`, stil)) || sbPick(p.name, stil);
  return id ? p5(c, id, p.x, p.y, 1, false, col) : false;
}
// Geschlossene Torflügel im gemalten Torturm der Holzburg (x: Durchfahrt nach links unten, y: nach rechts unten)
function drawHolzGateDoors(c, x, y, gate, sc = 1) {
  // u läuft auf der Torseite von links (x) bzw. von der vorderen Ecke (y); die Öffnung liegt zur vorderen Ecke hin.
  // sc: Maßstab des Torturms (um die Feldmitte)
  const pt = gate === 'x' ? (u, z) => P(x + (u - 0.5) * sc, y + 0.36 * sc, z * sc) : (u, z) => P(x + 0.36 * sc, y + (0.5 - u) * sc, z * sc);
  const [u0, u1] = gate === 'x' ? [0.18, 0.76] : [0.24, 0.82], h = 28;
  c.fillStyle = '#6e4e30'; c.strokeStyle = '#3a2818'; c.lineWidth = 1;
  c.beginPath();
  for (const [u, z] of [[u0, 0], [u0, h], [u1, h], [u1, 0]]) { const q = pt(u, z); c.lineTo(q[0], q[1]); }
  c.closePath(); c.fill(); c.stroke();
  c.beginPath();
  for (let k = 1; k < 5; k++) { const u = u0 + (u1 - u0) * (k / 5), q0 = pt(u, 0), q1 = pt(u, h); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); }
  c.stroke();
  c.strokeStyle = '#2c2622'; c.lineWidth = 1.6; c.beginPath();
  for (const z of [6, 19]) { const q0 = pt(u0, z), q1 = pt(u1, z); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); }
  const m0 = pt((u0 + u1) / 2, 0), m1 = pt((u0 + u1) / 2, h); c.moveTo(m0[0], m0[1]); c.lineTo(m1[0], m1[1]);
  c.stroke();
}
// opts.ringOnly: nur der Mauerring mit Türmen und Tor, ohne Bergfried und Halle (äußerer Ring deiner Burg)
function castlePieces(site, level, bannerCol, R = 4, opts = {}) {
  const parts = [];
  const ringOnly = !!opts.ringOnly;
  const cx = site.x, cy = site.y;
  const z0 = groundZ(G.world, cx, cy);
  const add = (x, y, f, bias = 0) => parts.push({ x, y, d: x + y + bias, z: z0, f });
  const stone = '#a5a092', wood = '#8a6440';
  // Burgen mit eigenem Grundriss (world.js castlePlan): Mauerstücke und Ecken nach der Form, der Bergfried hinten im Hof
  // (kx, ky: sein unteres Feld, sonst die Mitte), Halle, Kapelle, Stall oder Schmiede und Brunnen davor
  const sh = ringOnly ? null : castleShape(site, R), [kox, koy] = sh ? keepOffset(site) : [0, 0], kx = cx + kox, ky = cy + koy;
  const sides = [];
  let corners;
  if (sh) {
    const W = G.world, gk = new Set(ringCrossings(W, site, R).map(([x, y]) => `${x},${y}`));
    for (const [x, y] of sh.ring) {
      const n = sh.normal(x, y);
      if (n) sides.push({ x: x + 0.5, y: y + 0.5, along: n[0] ? 'y' : 'x', front: n[0] + n[1] > 0, gate: gk.has(`${x},${y}`) });
    }
    corners = sh.ring.filter(([x, y]) => sh.corner(x, y) === 1).map(([x, y]) => [x + 0.5, y + 0.5]);
  } else {
    for (let k = -R; k < R; k++) {
      sides.push({ x: cx + k + 0.5, y: cy - R, along: 'x' });
      sides.push({ x: cx + k + 0.5, y: cy + R, along: 'x', front: true, gate: k === -1 || k === 0 });
      sides.push({ x: cx - R, y: cy + k + 0.5, along: 'y' });
      sides.push({ x: cx + R, y: cy + k + 0.5, along: 'y', front: true });
    }
    corners = [[cx - R, cy - R], [cx + R, cy - R], [cx - R, cy + R], [cx + R, cy + R]];
  }
  if (sh && level >= 1) castleYardParts(site, sh.P, level, bannerCol, add);
  // Tor der gemalten Burgteile (ohne Baukasten): das erste Tor des Rings, sonst vorn in der Mitte
  const g0 = sh && ringCrossings(G.world, site, R)[0], gx0 = g0 ? g0[0] + 0.5 : cx, gy0 = g0 ? g0[1] + 0.5 : cy + R;

  if (level === 0) {
    // Ruine: Mauerreste mit Efeu, Turmstümpfe, Schutt
    const r = mulberry32(site.tx * 31 + site.ty);
    for (const s of sides) {
      if (s.gate || r() < 0.45) continue;
      const h = 4 + r() * 14, v = r() < 0.5 ? 1 : 2;
      add(s.x, s.y, (c) => { if (!p5(c, `burg_ruine_mauer_${v}${s.along === 'y' ? '_y' : ''}`, s.x, s.y)) drawBox(c, s.x, s.y, s.along === 'x' ? 1 : 0.45, s.along === 'x' ? 0.45 : 1, h, '#938e83', 0, 'stone'); });
    }
    for (const [x, y] of corners) {
      const h = 10 + r() * 18;
      add(x, y, (c) => { drawShadow(c, x, y, 1.1, 1.1, h); if (!p5(c, 'burg_ruine_turm', x, y, 1.15)) { drawBox(c, x, y, 1.1, 1.1, h, '#8e897e', 0, 'stone'); drawBox(c, x - 0.25, y - 0.2, 0.5, 0.6, 7, '#8e897e', h, 'stone'); } });
    }
    add(kx - 1.2, ky - 1.2, (c) => {
      drawShadow(c, kx - 1.2, ky - 1.2, 2.1, 2.1, 30);
      if (p5(c, 'burg_ruine_turm', kx - 1.2, ky - 1.2, 1.7)) return;
      drawBox(c, kx - 1.2, ky - 1.2, 2.1, 2.1, 24, '#8e897e', 0, 'stone'); drawBox(c, kx - 1.6, ky - 1.0, 0.8, 1.0, 12, '#8e897e', 24, 'stone');
    });
    if (sh) {
      // Schutt, wo Halle und Kapelle standen, am Brunnen ein Zelt und ein Feuer
      for (const b of sh.P.inner) { const x = site.tx + b.x0 + 1, y = site.ty + b.y0 + 1; add(x, y, (c) => { if (!p5(c, 'burg_schutt', x, y, 1.1)) drawStones(c, x, y, 5); }); }
      if (sh.P.well) { const x = site.tx + sh.P.well[0] + 0.5, y = site.ty + sh.P.well[1] + 0.5; add(x, y, (c) => drawFire(c, { x, y })); }
      return parts;
    }
    add(cx - 0.2, cy + 0.1, (c) => p5(c, 'burg_schutt', cx - 0.2, cy + 0.1, 1.1));
    add(cx + 1.4, cy + 1.2, (c) => drawTent(c, { x: cx + 1.4, y: cy + 1.2, wx: 1.1, wy: 1.0, color: '#d8ccb0' }));
    add(cx + 2.4, cy + 2.4, (c) => drawFire(c, { x: cx + 2.4, y: cy + 2.4 }));
    add(cx - 2.2, cy + 2.4, (c) => { if (!p5(c, 'burg_schutt', cx - 2.2, cy + 2.4)) drawStones(c, cx - 2.2, cy + 2.4, 5); });
    return parts;
  }

  if (level === 1 && artKnown('hb_palisade_x_aussen')) {
    // Die Motte steht im Norden des Hofs (Felder −3 … 0) und im Bild genau vor der Nordecke: Dort kein Eckturm (er stand
    // sonst wie ein zweiter Turm hinter dem der Motte), sondern das Eckstück der Palisade. Die Motte ist der Hauptturm.
    const behind = (p) => (sh ? p.x < kx && p.y < ky && kx - p.x + (ky - p.y) <= 9 : p.x < cx && p.y < cy);
    const ring = holzRing(site, R).map((p) => (!ringOnly && p.tower && behind(p) ? { ...p, tower: false, name: p.base } : p));
    for (const p of ring) {
      add(p.x, p.y, (c) => {
        const hit = wallHit(site, p.x, p.y), st = hbStage(hit);
        // Geschlossenes Tor: eigenes Bild mit Torflügeln, sonst die gezeichneten Flügel im offenen Tor
        const zu = p.gate && !st && castleGateClosed(site);
        if (zu && hbDraw(c, `${p.name}_zu`, p.x, p.y, 0, bannerCol)) return;
        if (hbPiece(c, p, st, bannerCol)) {
          if (zu) drawHolzGateDoors(c, p.x, p.y, p.name === 'palisadentor_y' ? 'y' : 'x', HB_TOR);
          if (hit && hit.repair && st) drawScaffold(c, p.x, p.y, 1.05, 1.05, p.gate || p.tower ? 38 : 30);
          return;
        }
        if (artPending(`hb_${p.name}`)) return;
        if (p.tower) { p5(c, p5dmg('burg_holzturm', dmgStage(hit)), p.x, p.y, 1.25); return; }
        if (p.gate) return;
        for (let k = -1; k <= 1; k++) {
          const px = p.along === 'x' ? p.x + k * 0.33 : p.x, py = p.along === 'y' ? p.y + k * 0.33 : p.y;
          drawBox(c, px, py, 0.24, 0.24, 24, wood); drawPyramid(c, px, py, 0.24, 0.24, 24, 6, wood);
        }
      }, p.tower ? 0.4 : p.gate ? 0.3 : 0);
    }
    // Motte: Holzturm auf dem Erdhügel, Treppe zum Tor hin; sie steht im freien Block des Hofs, gezeichnet nach ihrem
    // unteren Feld (Mitte der Burg)
    if (!ringOnly) add(kx, ky, (c) => {
      const id = hbPick('motte_treppe_sw');
      if (id && p5(c, id, kx, ky, 1, false, bannerCol)) { if (darkness() > 0.2) addLight(kx - 1.5, ky - 1.5, 62, 30, 0.75); return; }
      if (artPending('hb_motte_treppe_sw')) return;
      if (p5(c, 'burg_holzhalle', kx - 1.2, ky - 1.2, 0.85)) banner(c, kx - 1.2, ky - 1.2, 58, bannerCol);
    }, 0.2);
    return parts;
  }

  if ((level === 2 || (level >= 3 && artKnown('sb_festungsturm'))) && artKnown('sb_burgmauer_x_aussen')) {
    // Steinburg nach Rochester: Ringmauer aus dem Baukasten, eckige Türme an den Ecken, Torhaus auf dem Weg, der
    // Donjon im Hof (3 × 3 Felder, gezeichnet nach seinem unteren Feld, der Mitte der Burg). Die Festung baut sie aus:
    // runde Ecktürme und Flankentürme in den Mauerseiten (FESTUNG_KIT).
    const stil = burgStil(site);
    for (const p of holzRing(site, R, level >= 3 ? FESTUNG_KIT : STEIN_KIT)) {
      add(p.x, p.y, (c) => {
        const hit = wallHit(site, p.x, p.y), st = hbStage(hit);
        // Bresche ohne gemaltes Schadensbild: die alten Mauerreste
        if (st === 2 && !sbPick(`${p.name}_schaden_2`, stil) && !p.tower && !p.gate) { drawWallRuined(c, p.x, p.y, p.along === 'x' ? 1.02 : 0.5, p.along === 'y' ? 1.02 : 0.5, 30, stone, hit); return; }
        const zu = p.gate && !st && castleGateClosed(site), zid = zu && sbPick(`${p.name}_zu`, stil);
        if (zid && p5(c, zid, p.x, p.y, 1, false, bannerCol)) return;
        if (sbPiece(c, p, st, bannerCol, stil)) {
          if (zu) drawHolzGateDoors(c, p.x, p.y, p.name === 'burgtor_y' ? 'y' : 'x', 1.05);
          if (hit && hit.repair && st) drawScaffold(c, p.x, p.y, 1.05, 1.05, p.gate || p.tower ? 52 : 44);
          return;
        }
        if (artPending(bsBase('sb', stil, p.name))) return;
        drawBox(c, p.x, p.y, p.along === 'x' ? 1.02 : 0.5, p.along === 'y' ? 1.02 : 0.5, p.tower || p.gate ? 46 : 30, stone, 0, 'stone');
      }, p.tower ? 0.4 : p.gate ? 0.3 : 0);
    }
    if (!ringOnly) add(kx, ky, (c) => {
      const id = sbPick('donjon', stil);
      if (id && p5(c, id, kx, ky, 1, false, bannerCol)) { if (darkness() > 0.2) addLight(kx - 1, ky - 1, 70, 44, 0.85); return; }
      if (artPending(bsBase('sb', stil, 'donjon'))) return;
      p5(c, 'burg_bergfried', kx - 1.1, ky - 1.1, 1.1, false, bannerCol);
    }, 0.2);
    return parts;
  }

  if (level === 1) {
    for (const s of sides) {
      if (s.gate) continue;
      add(s.x, s.y, (c) => {
        const hit = wallHit(site, s.x, s.y);
        if (p5(c, p5dmg(`burg_palisade_${s.along}`, dmgStage(hit)), s.x, s.y)) { if (hit && hit.repair) drawScaffold(c, s.x, s.y, 1.1, 0.6, 30); return; }
        for (let k = -1; k <= 1; k++) {
          const px = s.along === 'x' ? s.x + k * 0.33 : s.x, py = s.along === 'y' ? s.y + k * 0.33 : s.y;
          const sh = !hit ? 24 : hit.gone ? (k === 0 ? 0 : 5) : 24 * (1 - 0.55 * hit.dmg * ((k + 2) % 3 === 0 ? 1 : 0.5));
          if (sh <= 0) continue;
          drawBox(c, px, py, 0.24, 0.24, sh, hit ? '#7a5a3a' : wood);
          if (sh > 12) drawPyramid(c, px, py, 0.24, 0.24, sh, 6, wood);
        }
        if (hit && hit.gone) drawLogs(c, s.x + 0.3, s.y + 0.3, 3);
        if (hit && hit.repair) drawScaffold(c, s.x, s.y, 1.1, 0.6, 30);
      });
    }
    // Holztürme an den Ecken, Tor mit Wehrgang (offen, geschlossen oder beschädigt)
    for (const [x, y] of corners) add(x, y, (c) => p5(c, p5dmg('burg_holzturm', dmgStage(wallHit(site, x, y))), x, y, 1.25), 0.4);
    if (ART.burg_holztor) {
      add(gx0, gy0, (c) => { const st = dmgStage(wallHit(site, gx0, gy0)); p5(c, st ? p5dmg('burg_holztor', st) : castleGateClosed(site) ? 'burg_holztor_zu' : 'burg_holztor', gx0, gy0, 1.4); }, 0.3);
    } else {
      for (const gx of [-1.15, 1.15]) add(gx0 + gx, gy0, (c) => { drawBox(c, gx0 + gx, gy0, 0.5, 0.5, 34, wood, 0, 'plank'); drawPyramid(c, gx0 + gx, gy0, 0.5, 0.5, 34, 8, ROOFS.wood); });
    }
    if (!ringOnly) add(kx - 1.2, ky - 1.2, (c) => {
      drawShadow(c, kx - 1.2, ky - 1.2, 1.6, 1.6, 70);
      // Holzhalle mit Schindeldach als Haupthaus der Holzburg
      if (p5(c, 'burg_holzhalle', kx - 1.2, ky - 1.2, 0.85)) {
        banner(c, kx - 1.2, ky - 1.2, 58, bannerCol);
        if (darkness() > 0.2) addLight(kx - 0.8, ky - 1.0, 14, 30, 0.8);
        return;
      }
      drawBox(c, kx - 1.2, ky - 1.2, 1.6, 1.6, 56, wood, 0, 'plank');
      faceQuad(c, kx - 1.2, ky - 1.2, 1.6, 1.6, 'L', 0.4, 0.6, 0, 12, '#3a2a1c');
      faceQuad(c, kx - 1.2, ky - 1.2, 1.6, 1.6, 'R', 0.4, 0.55, 34, 42, darkness() > 0.2 ? '#ffcf6a' : '#2a2018');
      drawBox(c, kx - 1.2, ky - 1.2, 1.9, 1.9, 4, '#7c5a3a', 50);
      drawPyramid(c, kx - 1.2, ky - 1.2, 1.6, 1.6, 56, 22, ROOFS.wood);
      banner(c, kx - 1.2, ky - 1.2, 78, bannerCol);
      if (darkness() > 0.2) addLight(kx - 0.4, ky - 1.2, 38, 26, 0.8);
    });
    return parts;
  }

  const wh = level >= 3 ? 40 : 30;
  for (const s of sides) {
    if (s.gate) continue;
    add(s.x, s.y, (c) => {
      const wx = s.along === 'x' ? 1.02 : 0.5, wy = s.along === 'y' ? 1.02 : 0.5;
      const hit = wallHit(site, s.x, s.y);
      const ax = s.x + (s.along === 'y' ? WALL_HALF : 0), ay = s.y + (s.along === 'x' ? WALL_HALF : 0);
      if (p5(c, p5dmg(`burg_stein_mauer_${wallView(s)}`, dmgStage(hit)), ax, ay, level >= 3 ? 1.1 : 1)) { if (hit && hit.repair) drawScaffold(c, s.x, s.y, wx + 0.3, wy + 0.3, wh + 18); return; }
      if (hit) { drawWallRuined(c, s.x, s.y, wx, wy, wh, stone, hit); return; }
      drawBox(c, s.x, s.y, wx, wy, wh, stone, 0, 'stone');
      for (const k of [-0.25, 0.25]) {
        const mx = s.along === 'x' ? s.x + k : s.x, my = s.along === 'y' ? s.y + k : s.y;
        drawBox(c, mx, my, s.along === 'x' ? 0.24 : 0.5, s.along === 'y' ? 0.24 : 0.5, 6, stone, wh);
      }
    });
  }
  const th = level >= 3 ? 66 : 50;
  for (const [x, y] of corners) {
    add(x, y, (c) => {
      drawShadow(c, x, y, 1.4, 1.4, th);
      if (p5(c, p5dmg('burg_stein_turm', dmgStage(wallHit(site, x, y))), x, y, level >= 3 ? 1.42 : 1.3)) return;
      drawBox(c, x, y, 1.4, 1.4, th, stone, 0, 'stone');
      faceQuad(c, x, y, 1.4, 1.4, 'L', 0.42, 0.58, th * 0.6, th * 0.72, '#2c2622');
      faceQuad(c, x, y, 1.4, 1.4, 'R', 0.42, 0.58, th * 0.6, th * 0.72, '#2c2622');
      if (level >= 3) { drawPyramid(c, x, y, 1.4, 1.4, th, 30, ROOFS.slate); banner(c, x, y, th + 30, bannerCol); }
      else drawMerlons(c, x, y, 1.4, 1.4, th, stone);
    }, 0.4);
  }
  // Torhaus mit zwei Rundtürmen: offen, geschlossen oder beschädigt, die Banner in der Farbe des Herrn
  if (ART.burg_stein_tor) add(gx0, gy0, (c) => { const st = dmgStage(wallHit(site, gx0, gy0)); p5(c, st ? p5dmg('burg_stein_tor', st) : castleGateClosed(site) ? 'burg_stein_tor_zu' : 'burg_stein_tor', gx0, gy0, level >= 3 ? 1.25 : 1.15, false, bannerCol); }, 0.3);
  else for (const gx of [-1.3, 1.3]) {
    add(gx0 + gx, gy0, (c) => {
      drawBox(c, gx0 + gx, gy0, 1.0, 1.0, wh + 16, stone, 0, 'stone');
      drawMerlons(c, gx0 + gx, gy0, 1.0, 1.0, wh + 16, stone);
    }, 0.3);
  }
  if (!ART.burg_stein_tor) add(gx0, gy0 - 0.05, (c) => {
    drawBox(c, gx0, gy0, 1.6, 0.8, 10, stone, wh - 4, 'stone');
    faceQuad(c, gx0, gy0, 1.6, 0.8, 'L', 0.05, 0.95, wh - 4, wh - 3, '#3a2a1c');
    c.strokeStyle = '#3a3632'; c.lineWidth = 1;
    c.beginPath();
    for (let k = 1; k < 6; k++) { const a = facePoint(gx0, gy0, 1.6, 0.8, 'L', k / 6, wh - 4), d = facePoint(gx0, gy0, 1.6, 0.8, 'L', k / 6, wh - 14); c.moveTo(a[0], a[1]); c.lineTo(d[0], d[1]); }
    c.stroke();
  }, 0.2);
  if (ringOnly) return parts;
  if (level >= 3) {
    for (const [x, y] of sh ? [] : [[cx, cy - R], [cx - R, cy]]) add(x, y, (c) => { if (p5(c, p5dmg('burg_stein_turm', dmgStage(wallHit(site, x, y))), x, y, 1.15)) return; drawBox(c, x, y, 1.1, 1.1, 56, stone, 0, 'stone'); drawPyramid(c, x, y, 1.1, 1.1, 56, 24, ROOFS.slate); }, 0.3);
  }
  const kw = level >= 3 ? 2.8 : 2.2, kh = level >= 3 ? 100 : 76;
  add(kx - 1.1, ky - 1.1, (c) => {
    drawShadow(c, kx - 1.1, ky - 1.1, kw, kw, kh);
    // Bergfried: normannischer Wohnturm, in der Festung der große mit Ecktürmchen; Banner in der Farbe des Herrn
    if (p5(c, level >= 3 ? 'burg_bergfried_gross' : 'burg_bergfried', kx - 1.1, ky - 1.1, level >= 3 ? 1.12 : 1.1, false, bannerCol)) {
      if (darkness() > 0.2) addLight(kx - 1.1, ky - 1.1 + kw / 2, kh * 0.5, 40, 0.8);
      return;
    }
    drawBox(c, kx - 1.1, ky - 1.1, kw, kw, kh, '#ada798', 0, 'stone');
    faceQuad(c, kx - 1.1, ky - 1.1, kw, kw, 'L', 0.38, 0.62, 0, 18, '#5a4030');
    faceQuad(c, kx - 1.1, ky - 1.1, kw, kw, 'L', 0.42, 0.58, 0, 16, '#2c2420');
    for (const z of [0.45, 0.72]) {
      const lit = darkness() > 0.2;
      faceQuad(c, kx - 1.1, ky - 1.1, kw, kw, 'L', 0.2, 0.3, kh * z, kh * z + 9, lit ? '#ffd27a' : '#2c2622');
      faceQuad(c, kx - 1.1, ky - 1.1, kw, kw, 'R', 0.6, 0.7, kh * z, kh * z + 9, lit ? '#ffd27a' : '#2c2622');
    }
    drawMerlons(c, kx - 1.1, ky - 1.1, kw, kw, kh, '#ada798', 0.24);
    banner(c, kx - 1.1, ky - 1.1, kh + 6, bannerCol);
    if (darkness() > 0.2) addLight(kx - 1.1, ky - 1.1 + kw / 2, kh * 0.5, 40, 0.8);
  });
  return parts;
}

// Runder Pfahl mit Spitze und Bastband: Licht von links, Schatten rechts
function drawStake(c, x, y, h, k) {
  const [px, py0] = P(x, y, 0), py = py0 + 1;
  const w = 4.6 + (k % 3) * 0.3, tip = h > 12 ? 6 + (k % 2) : 0;
  c.fillStyle = '#7d5634'; c.fillRect(px - w, py - h, 2 * w, h);
  c.fillStyle = '#9c7249'; c.fillRect(px - w, py - h, w * 0.85, h);
  c.fillStyle = '#5a3c24'; c.fillRect(px + w * 0.4, py - h, w * 0.6, h);
  c.beginPath(); c.ellipse(px, py, w, w * 0.45, 0, 0, Math.PI); c.fill();
  if (tip) {
    c.fillStyle = '#b48858'; c.beginPath(); c.moveTo(px - w, py - h); c.lineTo(px, py - h - tip); c.lineTo(px, py - h + 1); c.closePath(); c.fill();
    c.fillStyle = '#7a5230'; c.beginPath(); c.moveTo(px + w, py - h); c.lineTo(px, py - h - tip); c.lineTo(px, py - h + 1); c.closePath(); c.fill();
  } else { c.fillStyle = '#c8a070'; c.beginPath(); c.ellipse(px, py - h, w, w * 0.45, 0, 0, Math.PI * 2); c.fill(); }
  c.strokeStyle = 'rgba(214,190,130,0.8)'; c.lineWidth = 1.1;
  for (const f of [0.3, 0.75]) if (h * f < h - 2) { c.beginPath(); c.ellipse(px, py - h * f, w, w * 0.45, 0, 0.15, Math.PI - 0.15); c.stroke(); }
}

// Gemalter Pfahl (Sommer oder Winter), etwas breiter als gemalt, damit die Palisade dicht wirkt; f: Anteil der Höhe
// (Schaden: oben abgebrochen)
function drawStakeArt(c, x, y, k, f = 1) {
  const win = objSeason() === 3 && ART.pal_pfahl_1_winter, n = PAL_N[win ? 1 : 0];
  const id = `pal_pfahl_${1 + (k % n)}${win ? '_winter' : ''}`, a = P5[id];
  if (!a || !ART[id]) return false;
  const [px, py] = P(x, y);
  c.save();
  if (f < 1) { c.beginPath(); c.rect(px - 12, py - 30 * f, 24, 30 * f + 8); c.clip(); }
  const wd = win ? 1.75 : 1.3;   // die Winterpfähle sind schmaler gemalt
  c.translate(px, py); c.scale(k % 3 === 1 ? -wd : wd, 1); c.translate(-px, -py);
  const ok = p5(c, id, x, y);
  c.restore();
  return ok;
}
// Palisadentor schräg in die Richtung der Mauer gelegt (die Lücke liegt im Süden, die Mauer läuft dort längs x)
function drawPalisadeGate(c, x, y) {
  const id = objSeason() === 3 && ART.pal_palisade_tor_winter ? 'pal_palisade_tor_winter' : 'pal_palisade_tor', a = P5[id];
  const spr = a && ART[id] ? figSprite(id, '#808080') : null;
  if (!spr) return;
  const [px, py] = P(x, y);
  c.save(); c.translate(px, py); c.transform(1, 0.5, 0, 1, 0, 0);
  c.drawImage(lodOf(spr.mips[0], c, a[2]), -a[0], -a[1], spr.w * a[2], spr.h * a[2]);
  c.restore();
}
function palisadeRing(site, r) {
  const parts = [];
  const wood = '#8a6440';
  const z0 = groundZ(G.world, site.x, site.y);
  const W = G.world, N = W.N;
  if (ART.pal_pfahl_1) {
    // Gemalte Pfähle dicht an dicht: der Schritt richtet sich nach der Breite auf dem Bildschirm (vorn und hinten enger)
    const open = (x, y) => { const t = W.tiles[Math.floor(y) * N + Math.floor(x)]; return t === T.ROAD || t === T.BRIDGE || t === T.WATER; };
    const stakes = [];
    for (let a = Math.PI / 2 + PAL_GATE, k = 0; a < Math.PI / 2 + Math.PI * 2 - PAL_GATE; k++) {
      const x = site.x + Math.cos(a) * r, y = site.y + Math.sin(a) * r;
      if (!open(x, y)) stakes.push({ x, y, k: Math.floor(hash2(k, site.tx, 71) * 97) });
      const hs = 32 * r * Math.abs(Math.sin(a) + Math.cos(a));
      a += Math.max(0.012, Math.min(0.06, 3.6 / Math.max(hs, 1)));
    }
    // je gut eine Viertelkachel ein Stück für die Tiefensortierung
    for (let i = 0; i < stakes.length;) {
      const grp = [stakes[i]];
      while (++i < stakes.length && Math.hypot(stakes[i].x - grp[0].x, stakes[i].y - grp[0].y) < 0.28) grp.push(stakes[i]);
      grp.sort((p, q) => p.x + p.y - (q.x + q.y));
      const m = grp[grp.length >> 1];
      parts.push({ x: m.x, y: m.y, d: m.x + m.y, z: z0, f: (c) => {
        for (const st of grp) {
          const hit = wallHit(site, st.x, st.y);
          if (!hit) drawStakeArt(c, st.x, st.y, st.k);
          else if (hit.gone) { if (st.k % 2) drawStakeArt(c, st.x, st.y, st.k, 0.18); }
          else drawStakeArt(c, st.x, st.y, st.k, 1 - 0.6 * hit.dmg * (st.k % 2 ? 1 : 0.4));
        }
        const h0 = wallHit(site, m.x, m.y);
        if (h0 && h0.repair) drawScaffold(c, m.x, m.y, 0.5, 0.5, 30);
      } });
    }
    const gx = site.x, gy = site.y + r;
    parts.push({ x: gx, y: gy, d: gx + gy, z: z0, f: (c) => drawPalisadeGate(c, gx, gy) });
    return parts;
  }
  const n = Math.round(Math.PI * 2 * r / 0.27);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    if (Math.abs(a - Math.PI * 0.5) < 0.28) continue;
    const x = site.x + Math.cos(a) * r, y = site.y + Math.sin(a) * r;
    const h0 = 22 + hash2(k, site.tx, 71) * 4;
    parts.push({ x, y, d: x + y, z: z0, f: (c) => {
      const hit = wallHit(site, x, y);
      if (!hit) { drawStake(c, x, y, h0, k); return; }
      if (hit.gone) { if (k % 2) drawStake(c, x, y, 4, k); return; }
      drawStake(c, x, y, h0 * (1 - 0.6 * hit.dmg * (k % 2 ? 1 : 0.4)), k);
      if (hit.repair && k % 3 === 0) drawScaffold(c, x, y, 0.5, 0.5, 24);
    } });
  }
  return parts;
}

const BOXED_KINDS = { house: 1, church: 1, longhall: 1, landmark: 1, klause: 1, stollen: 1, halde: 1, mystic: 1, tent: 1, stall: 1, well: 1, deko: 1 };

// Tiefensortierung: erst grob nach x + y, dann für Gebäude genau. Was vollständig hinter einem
// Gebäude steht (westlich oder nördlich davon), wird vorher gezeichnet, was davor steht, danach.
// Lange Bauten wie Kathedralen verdecken so keine Häuser mehr, die eigentlich vor ihnen stehen.
const SORT_CELL = 4;
function sortObjects(objs) {
  objs.sort((a, b) => a.d - b.d);
  const grid = new Map();
  let bigs = 0;
  for (let i = 0; i < objs.length; i++) {
    const o = objs[i];
    if (!o.box) continue;
    o.pre = null; o.mark = 0; o.ord = i;
    const k = Math.floor((o.box[0] + o.box[1]) / 2 / SORT_CELL) * 32768 + Math.floor((o.box[2] + o.box[3]) / 2 / SORT_CELL);
    let l = grid.get(k);
    if (!l) grid.set(k, l = []);
    l.push(o);
    if (o.big) bigs++;
  }
  if (!bigs) return objs;
  const E = 0.02;
  const behind = (a, b) => (a.box[1] <= b.box[0] + E && a.box[2] < b.box[3] - E) || (a.box[3] <= b.box[2] + E && a.box[0] < b.box[1] - E);
  for (const a of objs) {
    if (!a.big || !a.box) continue;
    const cx = Math.floor((a.box[0] + a.box[1]) / 2 / SORT_CELL), cy = Math.floor((a.box[2] + a.box[3]) / 2 / SORT_CELL);
    const reach = 1 + Math.floor(Math.max(a.box[1] - a.box[0], a.box[3] - a.box[2]) / SORT_CELL);
    for (let gx = cx - reach; gx <= cx + reach; gx++) for (let gy = cy - reach; gy <= cy + reach; gy++) {
      const l = grid.get(gx * 32768 + gy);
      if (!l) continue;
      for (const b of l) {
        if (b === a || (b.big && b.ord < a.ord)) continue;
        if (behind(b, a)) (a.pre || (a.pre = [])).push(b);
        else if (behind(a, b)) (b.pre || (b.pre = [])).push(a);
      }
    }
  }
  const out = [];
  const visit = (o) => {
    if (o.mark) return;
    o.mark = 1;
    if (o.pre) for (const p of o.pre) visit(p);
    o.mark = 2;
    out.push(o);
  };
  for (const o of objs) { if (o.box) visit(o); else out.push(o); }
  return out;
}

function buildStaticParts() {
  const W = G.world;
  const parts = [];
  // Am gemalten Wirtshaus stehen Bänke und Fässer schon im Bild: die gezeichneten Dinge davor weglassen
  // Wirtshäuser in einem groben Raster (4 × 4 Felder): Mit den kleinen Dörfern gibt es über 3000 Wirtshäuser und
  // fast 50000 Kleinteile, der Vergleich jedes Teils mit jedem Wirtshaus kostete bei jedem Neuaufbau über eine Sekunde
  const tavs = new Map(), tk = (gx, gy) => gx * 65536 + gy;
  if (ART.bau_taverne) for (const b of W.buildings) if (b.tavern) { const k = tk(Math.floor(b.x / 4), Math.floor(b.y / 4)); const l = tavs.get(k); if (l) l.push(b); else tavs.set(k, [b]); }
  const nearTavern = (b) => {
    const gx = Math.floor(b.x / 4), gy = Math.floor(b.y / 4);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const l = tavs.get(tk(gx + ox, gy + oy));
      if (l && l.some((t) => Math.abs(t.x - b.x) < 1.6 && Math.abs(t.y - b.y) < 1.5)) return true;
    }
    return false;
  };
  for (const b of W.buildings) {
    if (b.kind === 'prop' && tavs.size && nearTavern(b)) continue;
    const f = {
      house: drawHouseFast, church: drawChurchFast, longhall: drawLonghall, tent: drawTent, stall: drawStall,
      well: drawWell, fire: drawFire, fence: drawFence, prop: drawProp, ship: drawShip,
      landmark: drawLandmark, stonehenge: drawStonehenge,
      stollen: drawStollen, halde: drawHalde, klause: drawKlause, mystic: drawMystic, deko: drawDeko,
    }[b.kind];
    if (b.kind === 'friedhof') continue;
    if (!f) continue;
    // Grundfläche für die Zeichenreihenfolge: Gebäude als Rechteck, Kleinkram als Punkt
    const big = b.wx >= 0.5 && BOXED_KINDS[b.kind];
    const r = 0.2, box = big ? [b.x - b.wx / 2, b.x + b.wx / 2, b.y - b.wy / 2, b.y + b.wy / 2] : [b.x - r, b.x + r, b.y - r, b.y + r];
    parts.push({ x: b.x, y: b.y, d: b.x + b.y, z: groundZ(W, b.x, b.y), f: (c) => f(c, b), b, box, big });
  }
  // Häfen: An jedem Liegeplatz Ladung, Poller und Anker am Kai, Fischer- und Ruderboote neben dem Schiff; in Städten
  // und Märkten ein Tretkran, dazu Waren aus dem Paket Flandern: Bierfässer, Wollballen und Netzgestelle
  for (const s of W.sites) {
    if (!s.quay || !s.dock) continue;
    const N = W.N, land = (x, y) => { const t = W.tiles[Math.floor(y) * N + Math.floor(x)]; return t !== T.WATER && t !== T.BRIDGE && t !== T.ROAD; }, wet = (x, y) => W.tiles[Math.floor(y) * N + Math.floor(x)] === T.WATER;
    const berths = s.berths || [{ dock: s.dock, quay: s.quay }];
    berths.forEach((bt, k) => {
      const qx = bt.quay.x, qy = bt.quay.y, ddx = Math.sign(Math.round(bt.dock.x - qx)), ddy = Math.sign(Math.round(bt.dock.y - qy));
      const px = -ddy, py = ddx;
      const items = [['ladung', qx + px * 0.75, qy + py * 0.75, land], ['poller', qx - px * 0.45 + ddx * 0.3, qy - py * 0.45 + ddy * 0.3, land], ['anker', qx - px * 0.9, qy - py * 0.9, land],
        [Math.abs(px) > 0.5 ? 'boot_x' : 'boot_y', bt.dock.x + px * 2.6, bt.dock.y + py * 2.6, wet], ['ruderboot', bt.dock.x - px * 2.2 - ddx * 0.6, bt.dock.y - py * 2.2 - ddy * 0.6, wet]];
      if (k === 0 && (s.type === 'stadt' || s.type === 'markt') && !s.gracht) items.push(['kran', qx + px * 1.6 - ddx * 0.6, qy + py * 1.6 - ddy * 0.6, land]);
      // Waren am Kai: je Liegeplatz zwei andere (Fässer, Wollballen, Netze), etwas landeinwärts
      const ware = [['fl:bierfaesser', -1.4, -0.9], ['fl:wollballen', 1.5, -1.0], ['fl:netzgestell', -2.0, -0.2], ['fl:bierfaesser', 2.1, -0.3]];
      for (let w = 0; w < 2; w++) { const [n, o, i] = ware[(k + w) % ware.length]; items.push([n, qx + px * o + ddx * i, qy + py * o + ddy * i, land]); }
      for (const [n, x, y, ok] of items) {
        if (!ok(x, y)) continue;
        const wave = n.startsWith('boot') || n === 'ruderboot';
        if (n.startsWith('fl:')) {
          const name = n.slice(3);
          parts.push({ x, y, d: x + y, z: groundZ(W, x, y), f: (c) => { const id = flId(name); if (ART[id]) p5(c, id, x, y, 0.9); } });
          continue;
        }
        if (n.startsWith('boot')) {
          const fd = k % 2 ? [-px, -py] : [px, py], g = seeGegend(s), col = siteColor(s);
          parts.push({ x, y, d: x + y, z: groundZ(W, x, y), f: (c) => { const fn = schiffName(g, 'fischer', dirIndex(fd[0], fd[1])); if (fn && drawSchiff(c, fn, x, y, fd[0], fd[1], 0.85, col, Math.sin(G.time * 1.4 + x) * 0.8)) return; const id = thPick(n); if (!id) return; const [wx, wy] = P(x, y, 0); c.fillStyle = 'rgba(235,245,250,0.25)'; c.beginPath(); c.ellipse(wx, wy + 1, 16, 4.5, 0, 0, Math.PI * 2); c.fill(); p5(c, id, x, y, 0.8, false, '#a8382c', Math.sin(G.time * 1.4 + x) * 0.8); } });
          continue;
        }
        parts.push({ x, y, d: x + y, z: groundZ(W, x, y), f: (c) => { const id = thPick(n); if (!id) return; if (wave) { const [wx, wy] = P(x, y, 0); c.fillStyle = 'rgba(235,245,250,0.25)'; c.beginPath(); c.ellipse(wx, wy + 1, 16, 4.5, 0, 0, Math.PI * 2); c.fill(); } p5(c, id, x, y, n === 'kran' ? 0.85 : 0.8, false, '#a8382c', wave ? Math.sin(G.time * 1.4 + x) * 0.8 : 0); } });
      }
    });
  }
  for (const s of W.sites) {
    if (s.cityWall) parts.push(...cityWallParts(s));
    if (s.type === 'burg') {
      // Im Ausbau (deine Grafschaftsburg oder die eines Mitspielers): alter und neuer Ring gemischt nach dem Baufortschritt
      const R = s.ringR || 4, oc = s.mpHome === 'ich' && G.s.castle && G.s.castle.construction, pb = s.mpHome === 'peer' && peerCastle(s), pc = pb && pb.c;
      if (oc && oc.id === 'burg') parts.push(...burgTeile(s, s.castleLevel, oc.level, siteColor(s), R, conBild()));
      else if (pc && pc[0] === 'burg') parts.push(...burgTeile(s, s.castleLevel, pc[2], siteColor(s), R, peerConBild(pc)));
      else parts.push(...castlePieces(s, s.castleLevel, siteColor(s), R));
    }
    if (s.mpHome === 'peer') parts.push(...peerCastleParts(s));
    if (s.palisade) parts.push(...palisadeRing(s, s.palisade));
    if (s.cemetery) {
      const cm = s.cemetery;
      parts.push({ x: cm.x, y: cm.y, d: cm.x + cm.y - (cm.wx + cm.wy) / 2, z: groundZ(W, cm.x, cm.y), f: (c) => drawCemetery(c, s, false) });
      parts.push({ x: cm.x, y: cm.y, d: cm.x + cm.y + (cm.wx + cm.wy) / 2, z: groundZ(W, cm.x, cm.y), f: (c) => drawCemetery(c, s, true) });
    }
  }
  return parts;
}

// ---------------------------------------------------------------- Eigene Burg: sichtbarer Ausbau
const BUILD_ICON = { halle: 'krone', kaserne: 'schwerter', schmiede: 'amboss', stall: 'hufeisen', holzfaeller: 'axt', steinbruch: 'hacke', markt: 'muenze', kapelle: 'kreuz', wehr: 'turm', hospiz: 'kraut', schafzucht: 'schaf', felder: 'aehre', hafen: 'anker' };
const PLOT = CASTLE_PLOT;
const TOWER_SPOTS = CASTLE_TOWERS;
const STONE_BUILDINGS = { halle: 1, kapelle: 1, schmiede: 1, steinbruch: 1, wehr: 1, hospiz: 1 };
let castleAnchors = [];
let sparkles = [];

function drawIcon(c, icon, x, y, col) {
  c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 1.2;
  c.beginPath();
  switch (icon) {
    case 'krone': c.moveTo(x - 5, y + 3); c.lineTo(x - 5, y - 2); c.lineTo(x - 2.5, y + 0.5); c.lineTo(x, y - 3); c.lineTo(x + 2.5, y + 0.5); c.lineTo(x + 5, y - 2); c.lineTo(x + 5, y + 3); c.closePath(); c.fill(); break;
    case 'schwerter': c.moveTo(x - 4, y + 3.5); c.lineTo(x + 4, y - 3.5); c.moveTo(x + 4, y + 3.5); c.lineTo(x - 4, y - 3.5); c.stroke(); c.fillRect(x - 4.8, y + 1.6, 2.6, 1.2); c.fillRect(x + 2.2, y + 1.6, 2.6, 1.2); break;
    case 'amboss': c.moveTo(x - 5, y - 2); c.lineTo(x + 5, y - 2); c.lineTo(x + 3, y); c.lineTo(x + 1.5, y); c.lineTo(x + 2.5, y + 3); c.lineTo(x - 2.5, y + 3); c.lineTo(x - 1.5, y); c.lineTo(x - 3, y); c.closePath(); c.fill(); break;
    case 'hufeisen': c.lineWidth = 1.8; c.moveTo(x - 3.2, y + 3.5); c.lineTo(x - 3.2, y + 0.3); c.arc(x, y + 0.3, 3.2, Math.PI, 0); c.lineTo(x + 3.2, y + 3.5); c.stroke(); break;
    case 'axt': c.moveTo(x - 3, y + 4); c.lineTo(x + 2, y - 3); c.stroke(); c.beginPath(); c.moveTo(x + 0.5, y - 4); c.lineTo(x + 4.5, y - 2.5); c.lineTo(x + 2.5, y + 0.5); c.closePath(); c.fill(); break;
    case 'hacke': c.moveTo(x - 2, y + 4); c.lineTo(x + 1, y - 3); c.stroke(); c.beginPath(); c.moveTo(x - 4.5, y - 1.5); c.quadraticCurveTo(x + 0.5, y - 5.5, x + 5, y - 1); c.stroke(); break;
    case 'muenze': c.arc(x, y, 3.3, 0, Math.PI * 2); c.fill(); c.fillStyle = '#c9a66b'; c.fillRect(x - 0.6, y - 2, 1.2, 4); break;
    case 'kreuz': c.fillRect(x - 0.8, y - 4, 1.6, 8); c.fillRect(x - 3, y - 2, 6, 1.6); break;
    case 'turm': c.fillRect(x - 2.5, y - 2, 5, 6); c.fillRect(x - 3.5, y - 4, 1.6, 2); c.fillRect(x - 0.8, y - 4, 1.6, 2); c.fillRect(x + 1.9, y - 4, 1.6, 2); break;
    case 'kraut': c.moveTo(x, y + 4); c.lineTo(x, y - 1); c.stroke(); c.beginPath(); c.ellipse(x - 2.2, y - 1.5, 2.4, 1.3, -0.5, 0, Math.PI * 2); c.ellipse(x + 2.2, y - 1.5, 2.4, 1.3, 0.5, 0, Math.PI * 2); c.ellipse(x, y - 3.6, 1.3, 2.2, 0, 0, Math.PI * 2); c.fill(); break;
    case 'anker': c.moveTo(x, y - 3.5); c.lineTo(x, y + 3); c.moveTo(x - 2.2, y - 1.8); c.lineTo(x + 2.2, y - 1.8); c.moveTo(x - 4, y + 0.5); c.quadraticCurveTo(x - 3, y + 3.5, x, y + 3); c.quadraticCurveTo(x + 3, y + 3.5, x + 4, y + 0.5); c.stroke(); c.beginPath(); c.arc(x, y - 4, 1, 0, Math.PI * 2); c.stroke(); break;
    case 'schaf': c.ellipse(x - 0.5, y, 4, 2.6, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(x + 3.6, y - 1.2, 1.6, 0, Math.PI * 2); c.fill(); c.fillRect(x - 3, y + 1.5, 1, 2.5); c.fillRect(x + 1, y + 1.5, 1, 2.5); break;
    case 'aehre': c.moveTo(x, y + 4.5); c.lineTo(x, y - 4); c.stroke(); for (let k = 0; k < 3; k++) { c.beginPath(); c.ellipse(x - 1.5, y - 2.6 + k * 2, 1.5, 0.9, -0.6, 0, Math.PI * 2); c.ellipse(x + 1.5, y - 2.6 + k * 2, 1.5, 0.9, 0.6, 0, Math.PI * 2); c.fill(); } break;
    default: break;
  }
}

// Gemalte Zeichen auf dem Bauschild (Buchmalerei-Symbole aus assets/symbole): freier Platz = Hammer, sonst das Bild des
// Gebäudes. Bis ein Bild geladen ist, gilt das gezeichnete Zeichen (drawIcon).
const SCHILD_BILD = { frei: 'hammer', halle: 'krone', kaserne: 'truppen', schmiede: 'amboss', stall: 'pferd', holzfaeller: 'holz', steinbruch: 'stein', markt: 'markt', kapelle: 'kirche', wehr: 'turm', hospiz: 'heilung', schafzucht: 'schaf', felder: 'getreide', hafen: 'schiff' };
const SCHILD_IMG = {}, SCHILD_CACHE = new Map();
// Bild in passender Größe (px Bildpunkte), halbierend verkleinert, damit das kleine Zeichen scharf bleibt
function schildBild(name, px) {
  const key = `${name}:${px}`;
  const fertig = SCHILD_CACHE.get(key);
  if (fertig) return fertig;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  let im = SCHILD_IMG[name];
  if (im === undefined) {
    const src = symBildPfad(name);
    im = SCHILD_IMG[name] = src ? Object.assign(new Image(), { decoding: 'async', src }) : null;
  }
  if (!im || !im.complete || !im.naturalWidth) return null;
  let src = im, w = im.naturalWidth;
  while (w / 2 >= px) {
    w = Math.round(w / 2);
    const cv = document.createElement('canvas'); cv.width = cv.height = w;
    const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, w); src = cv;
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, px, px);
  if (SCHILD_CACHE.size > 64) SCHILD_CACHE.clear();
  SCHILD_CACHE.set(key, cv);
  return cv;
}
// Zeichen auf dem Brett: gemalt, sonst gezeichnet. k: Seitenlänge in Spielbildpunkten
function signMark(c, bid, ix, iy, k, dim, col) {
  const name = SCHILD_BILD[bid];
  const scale = c.getTransform ? Math.max(1, Math.abs(c.getTransform().a)) : 1;
  const im = name && schildBild(name, Math.max(8, Math.round(k * scale)));
  if (im) {
    const a = c.globalAlpha;
    c.globalAlpha = a * (dim ? 0.82 : 1);
    c.imageSmoothingEnabled = true;
    c.drawImage(im, ix - k / 2, iy - k / 2, k, k);
    c.globalAlpha = a;
    return;
  }
  drawIcon(c, BUILD_ICON[bid] || 'hacke', ix, iy, col);
}

// Bauschild: Pfosten mit dunklem Brett aus Blender (eigen_schild), darauf das gemalte Zeichen; ohne Bild gemalt.
// bid: Gebäude (BUILDINGS) oder 'frei' für einen leeren Bauplatz
function drawSign(c, x, y, bid, dim) {
  const id = eigenLoose('schild'), st = id && eigenStellen('schild'), hz = st && st.s.brett && st.s.brett[0] ? st.s.brett[0][2] : 0;
  if (id && hz) {
    c.globalAlpha = dim ? 0.85 : 1;
    p5(c, id, x, y);
    const [ix, iy] = P(x, y, hz);
    signMark(c, bid, ix, iy, 9.5, dim, dim ? '#bfae8c' : '#efe2bf');
    c.globalAlpha = 1;
    return;
  }
  const [px, py] = P(x, y);
  c.strokeStyle = '#5a4030'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 15); c.stroke();
  c.globalAlpha = dim ? 0.75 : 1;
  c.fillStyle = dim ? '#b8a07a' : '#d1ae6e';
  c.fillRect(px - 8, py - 24, 16, 11);
  c.strokeStyle = '#5a4030'; c.lineWidth = 1; c.strokeRect(px - 8, py - 24, 16, 11);
  signMark(c, bid, px, py - 18.5, 10, dim, dim ? '#6b5a42' : '#2a1e14');
  c.globalAlpha = 1;
}

function drawPlot(c, x, y, wx, wy) {
  const pts = [[x - wx / 2, y - wy / 2], [x + wx / 2, y - wy / 2], [x + wx / 2, y + wy / 2], [x - wx / 2, y + wy / 2]].map(([a, b]) => P(a, b));
  poly(c, pts, 'rgba(110,80,45,0.22)');
  c.strokeStyle = 'rgba(245,232,200,0.9)'; c.lineWidth = 1; c.setLineDash([3, 2]);
  c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p[0], p[1] - 4) : c.moveTo(p[0], p[1] - 4))); c.closePath(); c.stroke();
  c.setLineDash([]);
  c.strokeStyle = '#6b4a2e'; c.lineWidth = 1.8;
  for (const p of pts) { c.beginPath(); c.moveTo(p[0], p[1] + 1); c.lineTo(p[0], p[1] - 6); c.stroke(); }
}

// Kleine Arbeiterfigur mit Werkzeug (hämmert, hackt, schlägt)
// Arbeiter an Bauplätzen und in der Burg als 3D-Figur: Handwerker hämmern und hacken mit dem gemalten Werkzeug,
// Bauern hacken auf dem Feld, Soldaten üben Hiebe, Mönche segnen, Wachen stehen auf dem Turm. Je Stelle eine feste Figur.
const workerUnits = new Map();
const WORKER_ROLE = { hammer: 'handwerker', axt: 'handwerker', hacke: 'bauer', schwert: 'soldat', saege: 'handwerker' };
function workerUnit(x, y, tool, phase, o) {
  const key = `${x.toFixed(2)}|${y.toFixed(2)}|${tool}|${o.role || ''}`;
  let u = workerUnits.get(key);
  if (!u) {
    const role = o.role || WORKER_ROLE[tool] || 'bauer', soldier = role === 'soldat' || role === 'wache';
    const f = o.dir ? (o.dir[0] - o.dir[1] >= 0 ? 1 : -1) : o.flip ? -1 : 1;
    const bow = tool === 'armbrust' || tool === 'kurzbogen';
    u = soldier
      ? { kind: 'npc', cls: 'soldat', look: 'soldat', eq: { waffe: tool === 'schwert' ? 'kurzschwert' : bow ? tool : 'speer', ruestung: 'gambeson', schild: tool === 'schwert' ? 'rundschild' : null } }
      : { kind: 'peasant', role, eq: {}, staff: !!o.staff };
    Object.assign(u, { x, y, id: 7000 + Math.round(phase * 37) % 997, hp: 1, st: { maxHp: 1 }, facing: f, dirX: o.dir ? o.dir[0] : f > 0 ? 1 : -0.35, dirY: o.dir ? o.dir[1] : f > 0 ? 0.35 : 1,
      tunic: o.col, act: o.act || (tool && tool !== 'schwert' ? tool : null), task: o.apron ? { anvil: true } : null, moving: false, worker: true, workSound: o.sound || null });
    workerUnits.set(key, u);
    if (workerUnits.size > 300) workerUnits.delete(workerUnits.keys().next().value);
  }
  // Der Schmied wechselt zwischen Abschrecken und Pause
  if (o.smith) u.act = o.act || null;
  return u;
}
function drawWorker(c, x, y, tool, phase, o = {}) {
  // Schmied: hämmert, schreckt das Eisen im Trog ab, macht Pause (life.js)
  if (o.apron && tool === 'hammer') {
    const seed = phase * 3.1 + x, st = smithState(seed);
    if (st !== 'hammer') {
      if (st === 'quench') smithQuench(`w${x.toFixed(2)}|${y.toFixed(2)}`, x, y, seed);
      drawWorker(c, x, y, null, phase, { ...o, apron: false, smith: true, role: 'handwerker', act: st === 'quench' ? 'eimer' : (phase > 1 ? 'trinken' : null) });
      return -1;
    }
  }
  const u = workerUnit(x, y, tool, phase, o);
  if (modelFor(u, false)) {
    const t = G.time * (o.speed || 5) + phase;
    // Übungshiebe: kurz ausholen und zuschlagen, dann Pause
    if (tool === 'schwert') { const p = ((G.time * (o.speed || 5) / 7 + phase / 6.28) % 1 + 1) % 1; u.swing = p < 0.3 ? 0.3 * (1 - p / 0.3) : 0; }
    // Wache mit Bogen oder Armbrust: steht, legt ab und zu an und späht übers Land
    if (tool === 'armbrust' || tool === 'kurzbogen') { const p = ((G.time / 11 + phase * 0.37) % 1 + 1) % 1; u.swingT = 1; u.swing = p < 0.2 ? 0.45 : 0; }
    const [px, py] = P(x, y, o.z || 0);
    drawFigure(c, u, px, py);
    return Math.sin(t);
  }
  if (WORK_SOUND[tool]) emitWork(x, y, o.sound || (tool === 'hammer' && o.apron ? 'amboss' : tool), o.speed || 5, phase);
  const [px, py] = P(x, y, o.z || 0);
  const t = G.time * (o.speed || 5) + phase;
  const s = Math.sin(t);
  const lift = s > 0 ? s : 0;
  c.save();
  c.translate(px, py);
  c.fillStyle = 'rgba(20,30,10,0.28)'; c.beginPath(); c.ellipse(2, 0, 6, 2.6, 0, 0, Math.PI * 2); c.fill();
  c.scale((o.flip ? -1 : 1) * 1.1 * FIG, 1.1 * FIG);
  c.strokeStyle = '#3b2e24'; c.lineWidth = 2.1;
  c.beginPath(); c.moveTo(-1.5, -7); c.lineTo(-2, 0); c.moveTo(1.5, -7); c.lineTo(2, 0); c.stroke();
  const tunic = o.col || '#8a6e4b';
  c.strokeStyle = OUTLINE; c.lineWidth = 0.9;
  c.fillStyle = tunic;
  c.beginPath(); c.moveTo(-4.2, -6.5); c.lineTo(4.2, -6.5); c.lineTo(3.4, -15.5); c.lineTo(-3.4, -15.5); c.closePath(); c.fill(); c.stroke();
  if (o.apron) { c.fillStyle = '#4a3526'; c.fillRect(-2.6, -13, 5.2, 6.4); }
  c.save();
  c.translate(2.5, -13);
  c.rotate(-2.3 + lift * 2.0);
  c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.8;
  if (tool === 'schwert') { c.strokeStyle = '#dfe3e6'; c.beginPath(); c.moveTo(0, 0); c.lineTo(10, 0); c.stroke(); }
  else if (tool) {
    c.beginPath(); c.moveTo(0, 0); c.lineTo(9, 0); c.stroke();
    c.fillStyle = '#9aa0a6';
    if (tool === 'hammer') c.fillRect(7.5, -2.5, 3, 5);
    if (tool === 'axt') { c.beginPath(); c.moveTo(8, -0.5); c.lineTo(11, -4); c.lineTo(11, 2.5); c.closePath(); c.fill(); }
    if (tool === 'hacke') { c.strokeStyle = '#9aa0a6'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(9, -4); c.quadraticCurveTo(11, 0, 9, 4); c.stroke(); }
  }
  c.restore();
  c.fillStyle = '#e4ba94'; c.strokeStyle = OUTLINE;
  c.beginPath(); c.arc(0, -18.5, 3, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = o.hat || '#6b4a2e';
  c.beginPath(); c.arc(0, -19, 3.2, Math.PI * 1.05, Math.PI * 1.95); c.fill();
  c.restore();
  return s;
}

function drawAnvil(c, x, y, hot) {
  drawBox(c, x, y, 0.16, 0.16, 4, '#5a4a3a');
  drawBox(c, x, y, 0.34, 0.16, 3, '#3c3a38', 4);
  if (hot) { const p = P(x, y, 7); c.fillStyle = '#ff9a3a'; c.fillRect(p[0] - 2, p[1] - 1, 4, 1.4); }
}

function drawSparks(c, x, y, z, s) {
  if (s < 0.75) return;
  const p = P(x, y, z);
  c.fillStyle = '#ffd25a';
  for (let k = 0; k < 6; k++) { const a = Math.random() * Math.PI, r = 3 + Math.random() * 9; c.fillRect(p[0] + Math.cos(a) * r, p[1] - Math.sin(a) * r * 0.8, 1.6, 1.6); }
  addLight(x, y, z, 18, 0.9);
}

function drawDummy(c, x, y) {
  const [px, py] = P(x, y);
  c.strokeStyle = '#5a4030'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 20); c.moveTo(px - 6, py - 15); c.lineTo(px + 6, py - 15); c.stroke();
  c.fillStyle = '#c9a85a'; c.strokeStyle = OUTLINE; c.lineWidth = 0.8;
  c.beginPath(); c.ellipse(px, py - 12, 4, 6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.arc(px, py - 21, 2.8, 0, Math.PI * 2); c.fill(); c.stroke();
}

function drawTarget(c, x, y) {
  const [px, py] = P(x, y);
  c.strokeStyle = '#5a4030'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(px - 4, py); c.lineTo(px, py - 16); c.lineTo(px + 4, py); c.stroke();
  const ring = (r, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(px, py - 13, r * 0.75, r, 0, 0, Math.PI * 2); c.fill(); };
  ring(7, '#e8e0cc'); ring(5, '#a33b32'); ring(3, '#e8e0cc'); ring(1.4, '#a33b32');
}

function drawRack(c, x, y) {
  const a = P(x - 0.3, y + 0.1), b = P(x + 0.3, y - 0.1);
  c.strokeStyle = '#5a4030'; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[0], a[1] - 12); c.moveTo(b[0], b[1]); c.lineTo(b[0], b[1] - 12); c.moveTo(a[0], a[1] - 10); c.lineTo(b[0], b[1] - 10); c.stroke();
  c.strokeStyle = '#7a5a3a'; c.lineWidth = 1.2;
  for (let k = 0; k < 4; k++) {
    const p = lerp2(a, b, 0.15 + k * 0.23);
    c.beginPath(); c.moveTo(p[0] - 1, p[1]); c.lineTo(p[0] + 1, p[1] - 20); c.stroke();
    c.fillStyle = '#c8cdd2'; c.fillRect(p[0], p[1] - 23, 1.6, 3);
  }
}

function drawFenceRect(c, x, y, wx, wy) {
  const x0 = x - wx / 2, x1 = x + wx / 2, y0 = y - wy / 2, y1 = y + wy / 2;
  c.strokeStyle = '#7a5a3a'; c.lineWidth = 1.4;
  const post = (px, py) => { const p = P(px, py); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0], p[1] - 8); c.stroke(); };
  const rail = (ax, ay, bx, by) => { for (const z of [4, 7]) { const a = P(ax, ay, z), b = P(bx, by, z); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } };
  rail(x0, y0, x1, y0); rail(x0, y0, x0, y1);
  for (let k = 0; k <= Math.round(wx / 0.5); k++) post(x0 + (k / Math.round(wx / 0.5)) * wx, y0);
  for (let k = 1; k <= Math.round(wy / 0.5); k++) post(x0, y0 + (k / Math.round(wy / 0.5)) * wy);
  rail(x1, y0, x1, y1); rail(x0, y1, x1, y1);
  for (let k = 1; k <= Math.round(wy / 0.5); k++) post(x1, y0 + (k / Math.round(wy / 0.5)) * wy);
  for (let k = 0; k < Math.round(wx / 0.5); k++) post(x0 + (k / Math.round(wx / 0.5)) * wx, y1);
}

function drawCrane(c, x, y, phase) {
  const a = P(x - 0.25, y + 0.25), b = P(x + 0.25, y - 0.25), top = P(x, y, 34);
  c.strokeStyle = '#7a5636'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(top[0], top[1]); c.lineTo(b[0], b[1]); c.stroke();
  const tip = [top[0] + 22, top[1] + 4];
  c.beginPath(); c.moveTo(top[0] - 6, top[1] + 2); c.lineTo(tip[0], tip[1]); c.stroke();
  const drop = 14 + Math.sin(G.time * 0.8 + phase) * 9;
  c.strokeStyle = '#d8ccb0'; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(tip[0], tip[1]); c.lineTo(tip[0], tip[1] + drop); c.stroke();
  c.fillStyle = '#a29d90'; c.strokeStyle = OUTLINE;
  c.fillRect(tip[0] - 3.5, tip[1] + drop, 7, 5); c.strokeRect(tip[0] - 3.5, tip[1] + drop, 7, 5);
  c.fillStyle = '#7a5636'; c.beginPath(); c.arc(a[0] + (b[0] - a[0]) / 2, a[1] - 6, 6, 0, Math.PI * 2); c.lineWidth = 1.4; c.strokeStyle = '#7a5636'; c.stroke();
}

function drawGrave(c, x, y) {
  const [px, py] = P(x, y);
  c.fillStyle = '#8f897c'; c.fillRect(px - 1, py - 8, 2, 8); c.fillRect(px - 3, py - 6, 6, 1.6);
}

function drawBrazier(c, x, y, z) {
  const [px, py] = P(x, y, z);
  c.fillStyle = '#3a3632'; c.fillRect(px - 3, py - 3, 6, 3);
  const f = 1 + Math.sin(G.time * 12 + x) * 0.2;
  c.fillStyle = '#e8762a'; c.beginPath(); c.moveTo(px - 3, py - 3); c.quadraticCurveTo(px, py - 11 * f, px + 3, py - 3); c.fill();
  c.fillStyle = '#ffd25a'; c.beginPath(); c.moveTo(px - 1.5, py - 3); c.quadraticCurveTo(px, py - 7 * f, px + 1.5, py - 3); c.fill();
  if (darkness() > 0.1) addLight(x, y, z + 4, 30, 1);
}

function drawStoneOutcrop(c, x, y, n) {
  const r = mulberry32(Math.round(x * 100 + y));
  for (let k = 0; k < n; k++) {
    const ox = (r() - 0.5) * 1.2, oy = (r() - 0.5) * 0.9;
    drawBox(c, x + ox, y + oy, 0.4 + r() * 0.4, 0.4 + r() * 0.3, 8 + r() * 14, '#9a958a', 0, 'stone');
  }
}

// Pferde in einer Koppel (Mitte pad, Größe pw × ph)
function addPaddockHorses(add, pad, pw, ph, n, at = null) {
  const cols = ['#8a5a36', '#6b4a32', '#a89c8a', '#3a302a'];
  for (let k = 0; k < n; k++) {
    (at || add)(pad.x, pad.y + (k - n / 2) * 0.3, (c) => {
      // Koppelpferde: eine Weile im Schritt die Runde, dann grasen sie (jedes zu seiner Zeit)
      const cyc = 26, walk = 9, tt = G.time + k * 7.3, cyc0 = Math.floor(tt / cyc), inC = tt - cyc0 * cyc;
      const moving = inC < walk;
      const t = (cyc0 * walk + Math.min(inC, walk)) * 0.22 + k * 2.1;
      // Die Pferde malen über dem Bild: zum vorderen Zaun (+x, +y) halten sie einen halben Schritt mehr Abstand, sonst
      // steht der Leib eines Pferdes, das längs am Zaun geht, im Bild über den vorderen Latten (wie „im Gatter“)
      const ax = Math.max(0.08, (pw - 0.75) / 2), ay = Math.max(0.08, (ph - 0.75) / 2);
      const hx2 = pad.x - 0.125 + Math.sin(t) * ax, hy = pad.y - 0.125 + Math.cos(t * 0.8 + k) * ay;
      const dx = Math.cos(t) * ax, dy = -Math.sin(t * 0.8 + k) * 0.8 * ay;
      const [px, py] = P(hx2, hy);
      c.save(); c.translate(px, py);
      if (horseReady('pferd')) {
        c.scale(1.14 * FIG, 1.14 * FIG);
        c.fillStyle = 'rgba(25,35,15,0.22)'; c.beginPath(); c.ellipse(0, 0, 16, 6, 0, 0, Math.PI * 2); c.fill();
        drawHorseSprite(c, 'pferd', moving ? 'schritt' : 'grasen', dirIndex(dx, dy), moving ? tt * 0.9 : tt / 3, cols[k % cols.length]);
      } else {
        c.scale(dx - dy >= 0 ? 1 : -1, 1);
        c.fillStyle = 'rgba(25,35,15,0.22)'; c.beginPath(); c.ellipse(3, 0, 13, 4.5, 0, 0, Math.PI * 2); c.fill();
        drawHorse(c, cols[k % cols.length], G.time * 0.6, true, null);
      }
      c.restore();
    });
  }
}

// Ein Gebäude auf seinem Bauplatz p ({ x, y, size }). Innen (2 × 2) steht es enger und ohne Nebenanlagen;
// die festen Teile entsprechen plotRects in castle.js.
function addCastleBuilding(add, id, L, p, s) {
  const cpt = p.size < 3;
  switch (id) {
    case 'halle': {
      const wy = cpt ? 1.8 : [0, 2.2, 2.4, 2.6][L], h = [0, 20, 24, 28][L];
      add(p.x, p.y, (c) => {
        // Gemalt: Holzhalle, ab Stufe 2 der steinerne Palas; das Bild liegt längs zu x, gespiegelt längs zu y
        if (p5(c, L === 1 ? 'burg_holzhalle' : 'burg_palas', p.x, p.y, wy / 2, true)) { if (darkness() > 0.2) addLight(p.x, p.y + 0.3, 14, 30, 0.8); return; }
        drawHouse(c, { x: p.x, y: p.y, wx: 1.2 + L * 0.1, wy, h, rh: 13 + L * 2, wall: L === 1 ? 'timber' : 'stone', roof: L === 1 ? 'thatch' : L === 2 ? 'tile' : 'slate', lit: true, chimney: true, v: 0.75 });
        if (L >= 2) banner(c, p.x + 0.45, p.y + wy / 2 - 0.15, h + 2, playerColor());
      });
      break;
    }
    case 'kaserne': {
      const wx = cpt ? 1.8 : [0, 2.0, 2.4, 2.6][L], hy = cpt ? p.y : p.y - 0.7;
      add(p.x, hy, (c) => drawHouse(c, { x: p.x, y: hy, wx, wy: L === 3 && !cpt ? 1.2 : 1.0, h: [0, 15, 18, 27][L], rh: 10, wall: L === 1 ? 'wood' : 'stone', roof: L === 3 ? 'tile' : 'wood', lit: true, v: 0.2 }));
      if (cpt) break;
      // Übungsplatz vor der Unterkunft
      const t = { x: p.x - 0.1, y: p.y + 0.75 };
      add(t.x, t.y - 0.55, (c) => drawFenceRect(c, t.x, t.y, 2.0, 1.1));
      add(t.x - 0.5, t.y - 0.1, (c) => drawDummy(c, t.x - 0.5, t.y - 0.1));
      if (L >= 2) { add(t.x + 0.1, t.y - 0.2, (c) => drawDummy(c, t.x + 0.1, t.y - 0.2)); add(t.x + 0.65, t.y + 0.25, (c) => drawTarget(c, t.x + 0.65, t.y + 0.25)); }
      if (L === 3) {
        add(t.x - 0.4, t.y + 0.3, (c) => drawWorker(c, t.x - 0.4, t.y + 0.3, 'schwert', 0, { col: '#4d74ad', hat: '#9aa1a6', speed: 6, role: 'soldat' }));
        add(t.x + 0.1, t.y + 0.35, (c) => drawWorker(c, t.x + 0.1, t.y + 0.35, 'schwert', 2.5, { col: '#4d74ad', hat: '#9aa1a6', speed: 6, flip: true, role: 'soldat' }));
      }
      break;
    }
    case 'schmiede': {
      const anvil = { x: p.x + 0.4, y: p.y + (cpt ? 0.8 : 0.95) };
      if (L === 1) {
        add(p.x, p.y, (c) => {
          drawHouse(c, { x: p.x, y: p.y, wx: 1.1, wy: 1.0, h: 13, rh: 9, wall: 'wood', roof: 'thatch', lit: true, v: 0.1 });
          drawBox(c, p.x + 0.75, p.y - 0.1, 0.4, 0.4, 7, '#7d766b', 0, 'stone');
          const g = P(p.x + 0.75, p.y - 0.1, 7); c.fillStyle = '#ff8a2a'; c.fillRect(g[0] - 3, g[1] - 2, 6, 2);
          addLight(p.x + 0.75, p.y - 0.1, 8, 22, 0.9);
        });
      } else {
        const wx = cpt || L === 2 ? 1.4 : 1.7, wy = L === 2 ? 1.2 : 1.4;
        add(p.x, p.y, (c) => {
          drawHouse(c, { x: p.x, y: p.y, wx, wy, h: L === 2 ? 16 : 20, rh: 11, wall: 'stone', roof: 'tile', lit: true, v: 0.1 });
          for (let k = 0; k < L - 1; k++) {
            const cx = p.x + 0.3 - k * 0.6, cy = p.y - wy / 2 + 0.2;
            drawBox(c, cx, cy, 0.3, 0.3, 34, '#6d665c', 0, 'stone');
            const sp = P(cx, cy, 34); smokeEmit(sp[0], sp[1], 0.15);
          }
          if (darkness() > 0.1) addLight(p.x + wx / 2, p.y, 8, 30, 1);
        });
        if (!cpt) add(p.x + 1.15, p.y - 0.3, (c) => drawRack(c, p.x + 1.15, p.y - 0.3));
      }
      add(anvil.x, anvil.y, (c) => drawAnvil(c, anvil.x, anvil.y, true));
      add(anvil.x + 0.35, anvil.y + 0.15, (c) => { const s2 = drawWorker(c, anvil.x + 0.35, anvil.y + 0.15, 'hammer', 0, { apron: true, col: '#7a6a55', flip: true, speed: 4 }); drawSparks(c, anvil.x, anvil.y, 8, s2); });
      if (L === 3 && !cpt) {
        const a2 = { x: p.x - 0.5, y: p.y + 1.05 };
        add(a2.x, a2.y, (c) => drawAnvil(c, a2.x, a2.y, true));
        add(a2.x - 0.35, a2.y + 0.1, (c) => { const s2 = drawWorker(c, a2.x - 0.35, a2.y + 0.1, 'hammer', 1.7, { apron: true, col: '#6a5a45', speed: 4.5 }); drawSparks(c, a2.x, a2.y, 8, s2); });
      }
      break;
    }
    case 'stall': {
      const wy = cpt ? 1.8 : [0, 2.0, 2.6, 2.8][L], hx = cpt ? p.x : p.x - 0.6;
      add(hx, p.y, (c) => {
        drawHouse(c, { x: hx, y: p.y, wx: 1.1 + L * 0.05, wy, h: 14 + L, rh: 10, wall: L === 3 ? 'stone' : 'wood', roof: 'thatch', lit: false, v: 0.3 });
      });
      if (cpt) break;
      // Koppel neben dem Stall
      const pad = { x: p.x + 0.75, y: p.y + 0.1 }, pw = 1.3, ph = 2.6;
      add(pad.x, pad.y - ph / 2, (c) => drawFenceRect(c, pad.x, pad.y, pw, ph));
      addPaddockHorses(add, pad, pw, ph, [0, 1, 2, 3][L]);
      if (L >= 2) add(hx - 0.2, p.y + wy / 2 + 0.25, (c) => drawProp(c, { prop: 'heu', x: hx - 0.2, y: p.y + wy / 2 + 0.25, v: 0.3 }));
      break;
    }
    case 'holzfaeller': {
      const h = { x: p.x - 0.4, y: p.y - 0.4 };
      add(h.x, h.y, (c) => drawHouse(c, { x: h.x, y: h.y, wx: 1.0, wy: 0.9, h: 12, rh: 8, wall: 'wood', roof: 'wood', lit: true, v: 0.9, chimney: true }));
      if (L === 3) add(p.x + 0.7, p.y - 0.95, (c) => drawHouse(c, { x: p.x + 0.7, y: p.y - 0.95, wx: 0.9, wy: 0.9, h: 11, rh: 8, wall: 'wood', roof: 'thatch', lit: true, v: 0.4 }));
      add(p.x + 0.7, p.y + 0.42, (c) => drawLogs(c, p.x + 0.7, p.y + 0.32, [0, 4, 8, 12][L]));
      add(p.x - 0.1, p.y + 0.8, (c) => { drawBox(c, p.x - 0.1, p.y + 0.8, 0.25, 0.25, 5, '#7a5636'); });
      add(p.x + 0.15, p.y + 0.95, (c) => drawWorker(c, p.x + 0.15, p.y + 0.95, 'axt', 0.7, { col: '#5f7a3a', flip: true, speed: 3.5 }));
      // Am Sägebock wird das Holz zersägt
      add(p.x - 0.6, p.y + 1.0, (c) => drawWorker(c, p.x - 0.6, p.y + 1.0, 'saege', 1.9, { col: '#6a5a3a', speed: 2.6 }));
      if (L >= 2) add(p.x + 1.05, p.y + 1.1, (c) => drawWorker(c, p.x + 1.05, p.y + 1.1, 'axt', 2.2, { col: '#7a5a3a', speed: 3 }));
      if (L >= 2) add(p.x - 1.0, p.y + 0.75, (c) => drawProp(c, { prop: 'karren', x: p.x - 1.0, y: p.y + 0.75, v: 0.1 }));
      break;
    }
    case 'steinbruch': {
      const r = { x: p.x, y: p.y - 0.3 };
      add(r.x, r.y, (c) => {
        if (L === 1) drawStoneOutcrop(c, r.x, r.y, 4);
        else {
          drawBox(c, r.x, r.y, 2.0, 1.6, 6, '#8f897c', 0, 'stone');
          drawBox(c, r.x - 0.3, r.y - 0.3, 1.4, 1.0, 10, '#9a958a', 6, 'stone');
          if (L === 3) drawBox(c, r.x - 0.5, r.y - 0.45, 0.9, 0.6, 9, '#a39e92', 16, 'stone');
        }
      });
      add(p.x + 0.95, p.y + 0.85, (c) => drawStones(c, p.x + 0.95, p.y + 0.85, [0, 4, 8, 12][L]));
      add(p.x + 0.3, p.y + 0.95, (c) => drawWorker(c, p.x + 0.3, p.y + 0.95, 'hacke', 0.3, { col: '#8a7a64', speed: 3.6, sound: 'stein' }));
      if (L >= 2) add(p.x + 1.15, p.y - 0.95, (c) => drawCrane(c, p.x + 1.15, p.y - 0.95, 0));
      if (L >= 2) add(p.x - 0.7, p.y + 0.95, (c) => drawWorker(c, p.x - 0.7, p.y + 0.95, 'hammer', 1.4, { col: '#6e6458', flip: true, speed: 4, sound: 'meissel' }));
      if (L === 3) add(p.x - 1.15, p.y - 0.9, (c) => drawCrane(c, p.x - 1.15, p.y - 0.9, 2));
      break;
    }
    case 'markt': {
      const cols = ['#a33b32', '#3d6fa3', '#d6ad4c', '#5b8a3c', '#e8e0cc', '#7d2a52'];
      const n = cpt ? [0, 2, 2, 3][L] : [0, 2, 4, 6][L];
      for (let k = 0; k < n; k++) {
        const x = cpt ? p.x - 0.5 + (k % 2) * 1.0 : p.x - 0.95 + (k % 3) * 0.95, y = cpt ? p.y - 0.4 + Math.floor(k / 2) * 1.0 : p.y - 0.75 + Math.floor(k / 3) * 1.25;
        add(x, y, (c) => drawStall(c, { x, y, color: cols[k % cols.length] }));
        if (L >= 2 && k % 2 === 0) add(x + 0.1, y + 0.5, (c) => drawWorker(c, x + 0.1, y + 0.5, null, k, { col: cols[(k + 2) % cols.length], speed: 1, role: 'buerger', act: 'verkaufen' }));
      }
      if (!cpt && L >= 2) add(p.x + 1.05, p.y + 1.05, (c) => drawWell(c, { x: p.x + 1.05, y: p.y + 1.05 }));
      break;
    }
    case 'kapelle': {
      const wx = [0, 1.6, 2.0, 2.6][L], fit = cpt ? Math.min(1.8, wx) : wx;
      if (L === 1) {
        add(p.x, p.y, (c) => {
          drawHouse(c, { x: p.x, y: p.y, wx: fit, wy: 1.0, h: 15, rh: 12, wall: 'wood', roof: 'thatch', lit: true, v: 0.05 });
          const t = P(p.x + fit / 2, p.y, 28); c.fillStyle = '#d6ad4c'; c.fillRect(t[0] - 0.8, t[1] - 8, 1.6, 8); c.fillRect(t[0] - 3, t[1] - 6, 6, 1.5);
        });
      } else {
        add(p.x, p.y, (c) => drawChurch(c, { x: p.x, y: p.y, wx: fit, wy: L === 2 ? 1.0 : 1.2, h: L === 2 ? 22 : 28, abbey: L === 3 }));
      }
      if (L === 3 && !cpt) for (let k = 0; k < 6; k++) { const gx = p.x - 1.0 + (k % 3) * 0.45, gy = p.y + 0.95 + Math.floor(k / 3) * 0.35; add(gx, gy, (c) => drawGrave(c, gx, gy)); }
      if (L >= 2 && !cpt) add(p.x + 1.0, p.y + 1.0, (c) => drawProp(c, { prop: 'beet', x: p.x + 1.0, y: p.y + 1.0, v: 0.2 }));
      break;
    }
    case 'wehr': addTowerAt(add, p.x, p.y, L, p.i || 0); break;
    default: break;
  }
}

// Acker als flache Fläche: Furchen und Feldfrucht je nach Jahreszeit
// Gemalte Saat in Reihen je Jahreszeit: Furchen, junge Saat, halbhohes und reifes Korn, Winterfurchen;
// nach der Ernte im Herbst Garben. Fehlt die y-Fassung, nimmt es das gespiegelte x-Bild.
function fieldSprite(ori, o) {
  // Im warmen Süden liegt im Winter kein Schnee auf dem Acker: Er liegt brach
  const st0 = fieldStage(), st = st0 === 'acker_winter' && o && schneefreiAt(G.world, o.x, o.y) ? 'acker_brach' : st0, se = lookSeason();
  const base = st === 'acker_winter' ? 'feld_winter' : st === 'acker_reif' ? 'feld_reif' : st === 'acker_jung' ? (se === 1 ? 'feld_hoch' : 'feld_jung') : 'feld_brach';
  return ART[`${base}_${ori}`] ? [`${base}_${ori}`, false] : [`${base}_x`, ori === 'y'];
}
const harvestTime = () => lookSeason() === 2 && fieldStage() === 'acker_brach';
function drawFieldObj(c, o) {
  const [id, flip] = fieldSprite(o.ori, o);
  p5(c, id, o.x, o.y, 1, flip);
  if (harvestTime() && o.v < 0.32) p5(c, o.v < 0.16 ? 'garben_1' : 'garben_2', o.x + (o.v - 0.16) * 2, o.y + 0.1, 1);
}

function drawCropField(c, f) {
  const se = seasonIndex();
  const x0 = f.x - f.wx / 2, x1 = f.x + f.wx / 2, y0 = f.y - f.wy / 2, y1 = f.y + f.wy / 2;
  poly(c, [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)], se === 3 && !schneefreiAt(G.world, f.x, f.y) ? '#e4e9e8' : '#7a5a38');
  // Gemalt: die Fläche in Zellen von etwa einem Feld, je Zelle ein Saatbild
  if (ART.feld_brach_x) {
    const nx = Math.max(1, Math.round(f.wx)), ny = Math.max(1, Math.round(f.wy)), cw = f.wx / nx, ch = f.wy / ny;
    const ori = f.wx >= f.wy ? 'x' : 'y', [id, flip] = fieldSprite(ori, f);
    for (let b = 0; b < ny; b++) for (let a = 0; a < nx; a++) p5(c, id, x0 + (a + 0.5) * cw, y0 + (b + 0.5) * ch, Math.min(cw, ch), flip);
    if (harvestTime()) { const r = mulberry32(Math.round(f.x * 31 + f.y * 17)); for (let k = 0; k < 3; k++) p5(c, k % 2 ? 'garben_1' : 'garben_2', x0 + 0.3 + r() * (f.wx - 0.6), y0 + 0.3 + r() * (f.wy - 0.6)); }
    return;
  }
  const crop = [['#8fc256', 2.0], ['#c8b648', 2.8], ['#dcae3e', 3.2], ['#b9c0bf', 1.2]][se];
  c.strokeStyle = crop[0]; c.lineWidth = crop[1];
  const along = f.wx >= f.wy;
  const n = Math.round((along ? f.wy : f.wx) / 0.22);
  c.beginPath();
  for (let k = 0; k <= n; k++) {
    const t = (k + 0.5) / (n + 1);
    const a = along ? P(x0 + 0.06, y0 + t * f.wy) : P(x0 + t * f.wx, y0 + 0.06);
    const b = along ? P(x1 - 0.06, y0 + t * f.wy) : P(x0 + t * f.wx, y1 - 0.06);
    c.moveTo(a[0], a[1] - (se === 2 ? 1.5 : 0.5)); c.lineTo(b[0], b[1] - (se === 2 ? 1.5 : 0.5));
  }
  c.stroke();
  // Im Herbst stehen Garben auf dem Feld
  if (se === 2) {
    const r = mulberry32(Math.round(f.x * 31 + f.y * 17));
    for (let k = 0; k < 3; k++) {
      const p = P(x0 + 0.3 + r() * (f.wx - 0.6), y0 + 0.3 + r() * (f.wy - 0.6));
      c.fillStyle = '#e8c15a'; c.strokeStyle = '#9a7a2a'; c.lineWidth = 0.8;
      c.beginPath(); c.moveTo(p[0] - 3.5, p[1]); c.lineTo(p[0], p[1] - 9); c.lineTo(p[0] + 3.5, p[1]); c.closePath(); c.fill(); c.stroke();
    }
  }
}

function drawScarecrow(c, x, y) {
  const [px, py] = P(x, y);
  c.strokeStyle = '#5a4030'; c.lineWidth = 1.6;
  c.beginPath(); c.moveTo(px, py); c.lineTo(px, py - 20); c.moveTo(px - 7, py - 14); c.lineTo(px + 7, py - 14); c.stroke();
  c.fillStyle = '#8a5a3a'; c.fillRect(px - 3.5, py - 15, 7, 7);
  c.fillStyle = '#d8c48a'; c.beginPath(); c.arc(px, py - 19, 2.8, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#5a4a2a'; c.beginPath(); c.moveTo(px - 5, py - 20); c.lineTo(px + 5, py - 20); c.lineTo(px, py - 25); c.closePath(); c.fill();
}

// Bockwindmühle mit drehenden Flügeln
function drawWindmill(c, x, y) {
  drawShadow(c, x, y, 0.8, 0.8, 50);
  drawBox(c, x, y, 0.22, 0.22, 12, '#5a4030');
  drawBox(c, x, y, 0.75, 0.62, 22, '#a07a50', 12, 'plank');
  drawGableRoof(c, x, y, 0.75, 0.62, 34, 10, ROOFS.wood, '#8a6440', true);
  const hub = P(x + 0.4, y + 0.05, 26);
  const a0 = G.time * 0.9;
  for (let k = 0; k < 4; k++) {
    const a = a0 + k * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
    const px = -sa, py = ca;
    const q = (r, w) => [hub[0] + ca * r + px * w, hub[1] + sa * r * 0.9 + py * w];
    poly(c, [q(5, 0), q(24, 0), q(24, 5), q(5, 5)], 'rgba(236,226,200,0.92)');
    c.strokeStyle = '#4a3322'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(hub[0], hub[1]); const e = q(25, 0); c.lineTo(e[0], e[1]); c.stroke();
  }
  c.fillStyle = '#3a2a1a'; c.beginPath(); c.arc(hub[0], hub[1], 2, 0, Math.PI * 2); c.fill();
}

// Zaun als hintere und vordere Hälfte, damit Tiere dazwischen stehen können
function drawFenceHalf(c, x, y, wx, wy, front) {
  const x0 = x - wx / 2, x1 = x + wx / 2, y0 = y - wy / 2, y1 = y + wy / 2;
  c.strokeStyle = '#7a5a3a'; c.lineWidth = 1.4;
  const post = (px, py) => { const p = P(px, py); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0], p[1] - 8); c.stroke(); };
  const side = (ax, ay, bx, by) => {
    for (const z of [3.5, 6.5]) { const a = P(ax, ay, z), b = P(bx, by, z); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 0.5));
    for (let k = 0; k <= n; k++) post(ax + (bx - ax) * k / n, ay + (by - ay) * k / n);
  };
  if (front) { side(x1, y0, x1, y1); side(x0, y1, x1, y1); }
  else { side(x0, y0, x1, y0); side(x0, y0, x0, y1); }
}

function drawWoolBales(c, x, y, n) {
  for (let k = 0; k < n; k++) {
    const p = P(x + (k % 2) * 0.28, y + Math.floor(k / 2) * 0.22, Math.floor(k / 4) * 6);
    c.fillStyle = '#efe8d6'; c.strokeStyle = 'rgba(90,70,50,0.6)'; c.lineWidth = 0.8;
    c.beginPath(); c.ellipse(p[0], p[1] - 3.5, 6, 4, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = '#a08860'; c.beginPath(); c.moveTo(p[0] - 1, p[1] - 7.5); c.lineTo(p[0] - 1, p[1] + 0.5); c.stroke();
  }
}

// Feste Lage der Äcker um die Burg: nicht auf Straßen, Wasser, Häusern oder Bauplätzen
export function fieldSpots(s) {
  if (s.fieldSpots) return s.fieldSpots;
  const W = G.world;
  const r = mulberry32(W.seed + 4711);
  const fp = { x: s.x + CASTLE_LAYOUT.felder.dx, y: s.y + CASTLE_LAYOUT.felder.dy };
  const avoid = Object.entries(CASTLE_LAYOUT).filter(([id]) => id !== 'felder').map(([id, o]) => ({ x: s.x + o.dx, y: s.y + o.dy, r: Math.max(...PLOT[id]) / 2 + 1.4 }));
  avoid.push({ x: fp.x, y: fp.y, r: 1.6 });
  for (const b of villageSpots(s)) avoid.push({ x: b.x, y: b.y, r: 1.5 });
  for (const [dx, dy] of TOWER_SPOTS) avoid.push({ x: s.x + dx, y: s.y + dy, r: 1.6 });
  // Übungsplatz der Unterkunft und Pferdekoppel des Stalls (größte Ausbaustufe)
  avoid.push({ x: s.x - 2.7, y: s.y + 6.5, r: 1.3 });
  avoid.push({ x: s.x + CASTLE_LAYOUT.stall.dx + 1.85, y: s.y + CASTLE_LAYOUT.stall.dy + 0.2, r: 1.5 });
  const cand = [];
  for (let k = 0; k < 900; k++) {
    const a = r() * Math.PI * 2, d = 6.5 + r() * 5;
    const wide = r() < 0.5;
    const f = { x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d, wx: wide ? 2.1 : 1.4, wy: wide ? 1.4 : 2.1 };
    if (Math.hypot(f.x - s.x, f.y - s.y) < 6) continue;
    let ok = true;
    for (let ty = Math.floor(f.y - f.wy / 2); ty <= Math.floor(f.y + f.wy / 2) && ok; ty++) for (let tx = Math.floor(f.x - f.wx / 2); tx <= Math.floor(f.x + f.wx / 2); tx++) {
      const t = tileAt(W, tx + 0.5, ty + 0.5);
      if (t === T.WATER || t === T.ROAD || t === T.BRIDGE || t === T.FOREST || t === T.FIELD) { ok = false; break; }
    }
    if (!ok) continue;
    if (avoid.some((o) => Math.abs(o.x - f.x) < o.r + f.wx / 2 && Math.abs(o.y - f.y) < o.r + f.wy / 2)) continue;
    cand.push(f);
  }
  cand.sort((p, q) => Math.hypot(p.x - fp.x, p.y - fp.y) - Math.hypot(q.x - fp.x, q.y - fp.y));
  const spots = [];
  for (const f of cand) {
    if (spots.some((o) => Math.abs(o.x - f.x) < (o.wx + f.wx) / 2 + 0.35 && Math.abs(o.y - f.y) < (o.wy + f.wy) / 2 + 0.35)) continue;
    spots.push(f);
    if (spots.length >= 6) break;
  }
  s.fieldSpots = spots;
  return spots;
}

function addNewCastleBuilding(add, addFlat, id, L, p, s) {
  const cpt = p.size < 3;
  switch (id) {
    case 'hospiz': {
      const base = [null,
        { dx: 0.2, dy: -0.3, wx: 1.3, wy: 1.1, h: 13, rh: 10, wall: 'timber', roof: 'thatch', lit: true, chimney: true, v: 0.35 },
        { dx: 0.3, dy: -0.2, wx: 1.2, wy: 2.0, h: 16, rh: 12, wall: 'plaster', roof: 'tile', lit: true, chimney: true, v: 0.15 },
        { dx: 0.3, dy: -0.2, wx: 1.4, wy: 2.3, h: 22, rh: 13, wall: 'stone', roof: 'slate', lit: true, chimney: true, v: 0.2 }][L];
      const house = { ...base, x: p.x + (cpt ? 0 : base.dx), y: p.y + (cpt ? 0 : base.dy), wy: cpt ? Math.min(1.8, base.wy) : base.wy };
      add(house.x, house.y, (c) => {
        drawHouse(c, house);
        if (L === 3) { const tx = house.x, ty = house.y - house.wy / 2 + 0.25; drawBox(c, tx, ty, 0.36, 0.36, 12, '#b2ab9c', house.h + 8, 'stone'); drawPyramid(c, tx, ty, 0.36, 0.36, house.h + 20, 9, ROOFS.slate); }
      });
      if (!cpt) {
        const beds = [0, 2, 3, 4][L];
        for (let k = 0; k < beds; k++) {
          const bx = p.x - 0.75 + (k % 2) * 0.7, by = p.y + 0.55 + Math.floor(k / 2) * 0.5;
          add(bx, by, (c) => drawProp(c, { prop: 'beet', x: bx, y: by, v: 0.2 + k * 0.2 }));
        }
        if (L >= 2) add(p.x - 1.0, p.y - 1.05, (c) => drawWell(c, { x: p.x - 1.0, y: p.y - 1.05 }));
      }
      add(p.x - 0.4, p.y + (cpt ? 0.8 : 1.15), (c) => drawWorker(c, p.x - 0.4, p.y + (cpt ? 0.8 : 1.15), null, 0.8, { col: '#6a5240', hat: '#e8e0cc', speed: 1.2, role: 'moench', act: 'segnen' }));
      break;
    }
    case 'schafzucht': {
      const pa = pastureOf(L, p);
      addFlat(pa.x - pa.w / 2, pa.y - pa.h / 2, (c) => drawFenceHalf(c, pa.x, pa.y, pa.w, pa.h, false));
      add(pa.x + pa.w / 2, pa.y + pa.h / 2, (c) => drawFenceHalf(c, pa.x, pa.y, pa.w, pa.h, true));
      // Hütte und Scherschuppen hinter dem Weidezaun (nicht darin)
      const hut = L === 3
        ? { x: p.x - 0.95, y: p.y - 1.0, wx: 1.0, wy: 0.9, h: 12, rh: 9, wall: 'stone', roof: 'slate', lit: true, v: 0.6 }
        : { x: p.x - 0.95, y: p.y - 1.0, wx: 0.85, wy: 0.75, h: 10, rh: 9, wall: 'wood', roof: 'thatch', lit: true, v: 0.6 };
      add(hut.x, hut.y, (c) => drawHouse(c, hut));
      const sh = { x: p.x + 0.85, y: p.y - 1.05 };
      if (L >= 2) add(sh.x, sh.y, (c) => {
        // Scherschuppen: offenes Dach auf Pfosten
        for (const [dx, dy] of [[-0.35, -0.3], [0.35, -0.3], [-0.35, 0.3], [0.35, 0.3]]) drawBox(c, sh.x + dx, sh.y + dy, 0.08, 0.08, 12, '#6b4a2e');
        drawGableRoof(c, sh.x, sh.y, 0.9, 0.8, 12, 7, ROOFS.thatch, '#8a6a40', true);
      });
      if (L >= 2) add(p.x - 1.15, p.y + 0.15, (c) => drawWoolBales(c, p.x - 1.15, p.y + 0.15, L === 3 ? 6 : 3));
      add(p.x - 1.2, p.y + 1.0, (c) => drawWorker(c, p.x - 1.2, p.y + 1.0, null, 1.7, { col: '#7d6a55', hat: '#5a4a35', speed: 0.8, role: 'hirte', staff: true }));
      break;
    }
    case 'felder': {
      // Äcker auf dem Platz: eins, ab Stufe 2 zwei nebeneinander, dazu Hütte oder Scheune, auf Stufe 3 eine Windmühle
      const fields = L === 1 ? [{ x: p.x + 0.3, y: p.y + 0.35, wx: 2.2, wy: 1.5 }]
        : [{ x: p.x - 0.6, y: p.y + 0.45, wx: 1.5, wy: 1.9 }, { x: p.x + 0.85, y: p.y + 0.45, wx: 1.1, wy: 1.9 }];
      fields.forEach((f, k) => {
        addFlat(f.x - f.wx / 2, f.y - f.wy / 2, (c) => drawCropField(c, f));
        if (k === 0 && seasonIndex() < 3) add(f.x + 0.2, f.y + 0.2, (c) => drawWorker(c, f.x + 0.2, f.y + 0.2, 'hacke', p.x * 1.3, { col: '#8a7a55', hat: '#c9b06a', speed: 2.2 }));
      });
      add(fields[0].x - 0.35, fields[0].y - 0.3, (c) => drawScarecrow(c, fields[0].x - 0.35, fields[0].y - 0.3));
      if (L === 1) add(p.x - 1.0, p.y - 1.0, (c) => drawHouse(c, { x: p.x - 1.0, y: p.y - 1.0, wx: 0.8, wy: 0.7, h: 9, rh: 8, wall: 'wood', roof: 'thatch', lit: false, v: 0.4 }));
      else add(p.x - 0.95, p.y - 1.0, (c) => drawHouse(c, { x: p.x - 0.95, y: p.y - 1.0, wx: 0.95, wy: 0.8, h: 12, rh: 11, wall: 'wood', roof: 'thatch', lit: false, v: 0.7 }));
      if (L >= 2) add(p.x + 0.1, p.y - 1.05, (c) => drawProp(c, { prop: 'heu', x: p.x + 0.1, y: p.y - 1.05, v: 0.4 }));
      if (L === 3) add(p.x + 1.05, p.y - 1.05, (c) => drawBockmuehle(c, p.x + 1.05, p.y - 1.05, 0.75));
      break;
    }
    default: break;
  }
}

// Wachturm auf einem Bauplatz (Holz bis Stufe 1, dann Stein, mit Wache oben)
function addTowerAt(add, x, y, L, k) {
  const stone = L >= 2;
  const h = stone ? 52 : 44;
  add(x, y, (c) => {
    drawShadow(c, x, y, 0.9, 0.9, h + 10);
    drawBox(c, x, y, 0.9, 0.9, h, stone ? '#a5a092' : '#8a6440', 0, stone ? 'stone' : 'plank');
    faceQuad(c, x, y, 0.9, 0.9, 'L', 0.4, 0.6, h * 0.55, h * 0.7, '#2c2622');
    if (stone) drawMerlons(c, x, y, 0.9, 0.9, h, '#a5a092');
    else { drawBox(c, x, y, 1.1, 1.1, 3, '#6e5236', h); }
    drawWorker(c, x + 0.1, y + 0.1, null, k, { z: h + (stone ? 0 : 3), col: '#4d74ad', hat: '#9aa1a6', speed: 0.5, role: 'wache' });
    if (L >= 3 || stone) drawBrazier(c, x - 0.25, y - 0.25, h + 2);
  });
}

// Abgebrannt: Ruß, verkohlte Balken, ein wenig Rauch
function addBurnt(add, p) {
  add(p.x + 0.3, p.y + 0.3, (c) => {
    const r = p.size / 2 - 0.2;
    for (let k = 0; k < 5; k++) {
      const a = k * 1.9 + p.x, d = (k % 3) * 0.3 * r;
      const q = P(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 0);
      c.fillStyle = 'rgba(30,22,16,0.55)'; c.beginPath(); c.ellipse(q[0], q[1], 14 + k * 2, 6 + k, 0, 0, Math.PI * 2); c.fill();
    }
    drawLogs(c, p.x + 0.35, p.y + 0.2, 3);
    const sp = P(p.x, p.y, 10); smokeEmit(sp[0], sp[1], 0.25);
  });
}

// ---------------------------------------------------------------- Paket 6: Gebäude der eigenen Burg (tools/eigen.py)
// Je Bauplatz ein gemaltes Bild mit Hof, Zäunen und Zubehör: <name>_<stufe> vor der Mauer (3 × 3 Felder),
// <name>_hof_<stufe> im Hof (2 × 2), beschädigt _schaden_1 (wird ausgebessert) oder _schaden_2 (abgebrannt), im Schnee
// _winter, die Felder im Frühling und Herbst eigens. Magenta (Banner, Markisen, Wimpel) wird zur Wappenfarbe. Fußpunkt
// in der Platzmitte: der untere Eckpunkt des Platzes liegt mittig 32 px (vierfach) über der Unterkante. Bewegtes
// (Arbeiter, Pferde, Funken, Licht) zeichnet addCastleActors darüber. Den Wachturm malt das Spiel noch selbst.
// Bildgröße (vierfach) je Gebäude und Platz; alle Stufen und Zustände eines Gebäudes haben dasselbe Format
const EIGEN_SIZE = {
  rittersaal: [896, 752], unterkunft: [896, 688], schmiede: [896, 656], stall: [896, 608], holzfaeller: [896, 624], steinbruch: [896, 720],
  markt: [896, 608], kapelle: [896, 848], hospiz: [896, 656], schafzucht: [896, 656], felder: [896, 640], absteckung: [896, 656], baustelle: [896, 656],
  rittersaal_hof: [640, 624], unterkunft_hof: [640, 560], schmiede_hof: [640, 528], stall_hof: [640, 464], markt_hof: [640, 464], kapelle_hof: [640, 704],
  hospiz_hof: [640, 512], absteckung_hof: [640, 528], baustelle_hof: [640, 528],
};
// Loses Baumaterial (Fußpunkt unten in der Mitte) und die Feuerstellen auf den Dächern (Weltpixel vom Fußpunkt)
Object.assign(P5, {"eigen_bauholz_1":[22.33,13.67,0.3333],"eigen_bauholz_1_winter":[22.33,13.67,0.3333],"eigen_bauholz_2":[28.67,17.67,0.3333],"eigen_bauholz_2_winter":[28.67,17.67,0.3333],"eigen_bauholz_3":[35.67,23.33,0.3333],"eigen_bauholz_3_winter":[35.33,23.33,0.3333],"eigen_geruest_pfosten_h":[13.33,65.67,0.3333],"eigen_geruest_pfosten_h_winter":[13.33,65.67,0.3333],"eigen_geruest_pfosten_n":[13.0,38.0,0.3333],"eigen_geruest_pfosten_n_winter":[13.0,38.0,0.3333],"eigen_geruest_x_h":[18.67,65.67,0.3333],"eigen_geruest_x_h_winter":[18.33,65.67,0.3333],"eigen_geruest_x_n":[18.67,38.0,0.3333],"eigen_geruest_x_n_winter":[18.67,38.0,0.3333],"eigen_geruest_y_h":[11.0,66.67,0.3333],"eigen_geruest_y_h_winter":[11.0,66.67,0.3333],"eigen_geruest_y_n":[10.0,43.0,0.3333],"eigen_geruest_y_n_winter":[9.67,43.0,0.3333],"eigen_hebezeug":[22.33,46.67,0.3333],"eigen_hebezeug_winter":[22.33,46.67,0.3333],"eigen_materialhaufen":[15.33,12.0,0.3333],"eigen_materialhaufen_winter":[14.0,12.0,0.3333],"eigen_schild":[12.0,25.0,0.3333],"eigen_schild_winter":[12.0,25.0,0.3333],"eigen_steinquader_1":[9.0,9.33,0.3333],"eigen_steinquader_1_winter":[9.0,9.33,0.3333],"eigen_steinquader_2":[17.67,16.67,0.3333],"eigen_steinquader_2_winter":[17.33,16.67,0.3333],"eigen_steinquader_3":[23.0,23.33,0.3333],"eigen_steinquader_3_winter":[22.33,23.33,0.3333]});
// Fußpunkt je Bild der Blender-Plätze (tools/eigen_packen.py): Weltpixel im zugeschnittenen Bild, Maßstab
const EIGEN_P5 = {"felder_1":[62.0,92.67,0.3333],"felder_1_fruehling":[62.0,92.67,0.3333],"felder_1_herbst":[63.33,92.67,0.3333],"felder_1_schaden_1":[63.33,92.67,0.3333],"felder_1_schaden_1_winter":[61.67,92.67,0.3333],"felder_1_schaden_2":[52.67,57.33,0.3333],"felder_1_schaden_2_winter":[52.67,57.33,0.3333],"felder_1_winter":[60.67,92.67,0.3333],"felder_2":[97.0,101.33,0.3333],"felder_2_fruehling":[92.33,101.33,0.3333],"felder_2_herbst":[91.0,101.33,0.3333],"felder_2_schaden_1":[97.0,101.33,0.3333],"felder_2_schaden_1_winter":[91.0,101.33,0.3333],"felder_2_schaden_2":[91.0,63.0,0.3333],"felder_2_schaden_2_winter":[91.0,63.0,0.3333],"felder_2_winter":[91.0,101.33,0.3333],"felder_3":[93.33,101.33,0.3333],"felder_3_fruehling":[91.67,101.33,0.3333],"felder_3_herbst":[94.33,101.33,0.3333],"felder_3_schaden_1":[94.33,101.33,0.3333],"felder_3_schaden_1_winter":[89.67,101.33,0.3333],"felder_3_schaden_2":[89.67,60.33,0.3333],"felder_3_schaden_2_winter":[89.33,60.33,0.3333],"felder_3_winter":[89.67,101.33,0.3333],"hafen_1_xm":[145.33,70.13,0.3333],"hafen_1_xm_schaden_1":[145.0,70.13,0.3333],"hafen_1_xm_schaden_2":[145.67,70.13,0.3333],"hafen_1_xm_winter":[145.0,70.13,0.3333],"hafen_1_xp":[97.67,53.47,0.3333],"hafen_1_xp_schaden_1":[97.67,53.47,0.3333],"hafen_1_xp_schaden_2":[84.67,50.8,0.3333],"hafen_1_xp_winter":[96.67,53.47,0.3333],"hafen_1_ym":[73.33,78.47,0.3333],"hafen_1_ym_schaden_1":[73.0,78.47,0.3333],"hafen_1_ym_schaden_2":[73.33,78.47,0.3333],"hafen_1_ym_winter":[73.0,78.47,0.3333],"hafen_1_yp":[129.0,77.8,0.3333],"hafen_1_yp_schaden_1":[129.67,77.8,0.3333],"hafen_1_yp_schaden_2":[130.0,51.8,0.3333],"hafen_1_yp_winter":[128.67,77.8,0.3333],"hafen_2_xm":[155.33,82.13,0.3333],"hafen_2_xm_schaden_1":[156.0,82.13,0.3333],"hafen_2_xm_schaden_2":[155.67,82.13,0.3333],"hafen_2_xm_winter":[155.33,82.13,0.3333],"hafen_2_xp":[107.67,83.47,0.3333],"hafen_2_xp_schaden_1":[107.67,83.47,0.3333],"hafen_2_xp_schaden_2":[93.67,68.8,0.3333],"hafen_2_xp_winter":[107.67,83.47,0.3333],"hafen_2_ym":[110.67,96.8,0.3333],"hafen_2_ym_schaden_1":[110.67,96.8,0.3333],"hafen_2_ym_schaden_2":[98.67,96.8,0.3333],"hafen_2_ym_winter":[110.67,96.8,0.3333],"hafen_2_yp":[151.67,88.47,0.3333],"hafen_2_yp_schaden_1":[152.33,88.47,0.3333],"hafen_2_yp_schaden_2":[152.33,56.8,0.3333],"hafen_2_yp_winter":[150.67,88.47,0.3333],"hafen_3_xm":[157.33,86.47,0.3333],"hafen_3_xm_schaden_1":[157.0,86.47,0.3333],"hafen_3_xm_schaden_2":[164.33,86.47,0.3333],"hafen_3_xm_winter":[156.67,86.47,0.3333],"hafen_3_xp":[107.67,85.13,0.3333],"hafen_3_xp_schaden_1":[107.67,85.13,0.3333],"hafen_3_xp_schaden_2":[106.0,71.8,0.3333],"hafen_3_xp_winter":[107.67,85.13,0.3333],"hafen_3_ym":[80.0,104.8,0.3333],"hafen_3_ym_schaden_1":[80.0,104.8,0.3333],"hafen_3_ym_schaden_2":[77.67,104.8,0.3333],"hafen_3_ym_winter":[80.0,104.8,0.3333],"hafen_3_yp":[157.0,99.47,0.3333],"hafen_3_yp_schaden_1":[157.33,99.47,0.3333],"hafen_3_yp_schaden_2":[161.33,88.8,0.3333],"hafen_3_yp_winter":[156.33,99.47,0.3333],"holzfaeller_1":[74.33,83.33,0.3333],"holzfaeller_1_schaden_1":[74.0,83.33,0.3333],"holzfaeller_1_schaden_1_winter":[73.33,83.33,0.3333],"holzfaeller_1_schaden_2":[73.33,53.33,0.3333],"holzfaeller_1_schaden_2_winter":[73.33,53.33,0.3333],"holzfaeller_1_winter":[73.33,83.33,0.3333],"holzfaeller_2":[73.33,83.33,0.3333],"holzfaeller_2_schaden_1":[73.67,83.33,0.3333],"holzfaeller_2_schaden_1_winter":[73.33,83.33,0.3333],"holzfaeller_2_schaden_2":[73.33,59.33,0.3333],"holzfaeller_2_schaden_2_winter":[73.33,59.33,0.3333],"holzfaeller_2_winter":[73.33,83.33,0.3333],"holzfaeller_3":[93.33,89.0,0.3333],"holzfaeller_3_schaden_1":[93.67,89.0,0.3333],"holzfaeller_3_schaden_1_winter":[89.67,89.0,0.3333],"holzfaeller_3_schaden_2":[92.67,55.0,0.3333],"holzfaeller_3_schaden_2_winter":[91.33,55.0,0.3333],"holzfaeller_3_winter":[89.67,89.0,0.3333],"hospiz_1":[64.67,97.67,0.3333],"hospiz_1_schaden_1":[64.67,97.67,0.3333],"hospiz_1_schaden_1_winter":[64.33,97.67,0.3333],"hospiz_1_schaden_2":[52.33,53.0,0.3333],"hospiz_1_schaden_2_winter":[52.33,53.0,0.3333],"hospiz_1_winter":[63.67,97.67,0.3333],"hospiz_2":[92.33,105.67,0.3333],"hospiz_2_schaden_1":[93.67,105.67,0.3333],"hospiz_2_schaden_1_winter":[89.33,105.67,0.3333],"hospiz_2_schaden_2":[90.0,60.67,0.3333],"hospiz_2_schaden_2_winter":[90.0,59.67,0.3333],"hospiz_2_winter":[89.33,105.67,0.3333],"hospiz_3":[94.67,112.67,0.3333],"hospiz_3_schaden_1":[95.67,112.67,0.3333],"hospiz_3_schaden_1_winter":[92.67,112.67,0.3333],"hospiz_3_schaden_2":[96.0,97.67,0.3333],"hospiz_3_schaden_2_winter":[94.33,97.67,0.3333],"hospiz_3_winter":[92.67,112.67,0.3333],"hospiz_hof_1":[60.67,81.0,0.3333],"hospiz_hof_1_schaden_1":[60.67,81.0,0.3333],"hospiz_hof_1_schaden_1_winter":[60.33,81.0,0.3333],"hospiz_hof_1_schaden_2":[48.0,39.33,0.3333],"hospiz_hof_1_schaden_2_winter":[48.0,39.33,0.3333],"hospiz_hof_1_winter":[60.0,81.0,0.3333],"hospiz_hof_2":[76.33,89.0,0.3333],"hospiz_hof_2_schaden_1":[76.33,89.0,0.3333],"hospiz_hof_2_schaden_1_winter":[76.0,89.0,0.3333],"hospiz_hof_2_schaden_2":[69.33,40.67,0.3333],"hospiz_hof_2_schaden_2_winter":[68.67,40.67,0.3333],"hospiz_hof_2_winter":[76.0,89.0,0.3333],"hospiz_hof_3":[77.33,93.33,0.3333],"hospiz_hof_3_schaden_1":[77.33,93.33,0.3333],"hospiz_hof_3_schaden_1_winter":[77.0,93.33,0.3333],"hospiz_hof_3_schaden_2":[76.33,78.67,0.3333],"hospiz_hof_3_schaden_2_winter":[76.33,78.67,0.3333],"hospiz_hof_3_winter":[76.33,93.33,0.3333],"kapelle_1":[82.0,90.0,0.3333],"kapelle_1_schaden_1":[83.0,90.0,0.3333],"kapelle_1_schaden_1_winter":[76.67,90.0,0.3333],"kapelle_1_schaden_2":[77.33,58.0,0.3333],"kapelle_1_schaden_2_winter":[76.67,58.0,0.3333],"kapelle_1_winter":[76.67,90.0,0.3333],"kapelle_2":[79.0,100.67,0.3333],"kapelle_2_schaden_1":[81.67,100.67,0.3333],"kapelle_2_schaden_1_winter":[76.67,100.67,0.3333],"kapelle_2_schaden_2":[88.33,88.0,0.3333],"kapelle_2_schaden_2_winter":[88.33,88.0,0.3333],"kapelle_2_winter":[76.67,100.67,0.3333],"kapelle_3":[77.67,128.0,0.3333],"kapelle_3_schaden_1":[80.67,128.0,0.3333],"kapelle_3_schaden_1_winter":[76.67,128.0,0.3333],"kapelle_3_schaden_2":[84.33,85.33,0.3333],"kapelle_3_schaden_2_winter":[82.0,85.33,0.3333],"kapelle_3_winter":[76.67,128.0,0.3333],"kapelle_hof_1":[55.67,77.33,0.3333],"kapelle_hof_1_schaden_1":[60.33,77.33,0.3333],"kapelle_hof_1_schaden_1_winter":[60.33,77.33,0.3333],"kapelle_hof_1_schaden_2":[43.33,32.67,0.3333],"kapelle_hof_1_schaden_2_winter":[43.33,32.67,0.3333],"kapelle_hof_1_winter":[55.0,77.33,0.3333],"kapelle_hof_2":[58.33,82.67,0.3333],"kapelle_hof_2_schaden_1":[60.33,82.67,0.3333],"kapelle_hof_2_schaden_1_winter":[58.33,82.67,0.3333],"kapelle_hof_2_schaden_2":[61.67,68.67,0.3333],"kapelle_hof_2_schaden_2_winter":[61.67,68.67,0.3333],"kapelle_hof_2_winter":[55.0,82.67,0.3333],"kapelle_hof_3":[52.67,106.33,0.3333],"kapelle_hof_3_schaden_1":[62.67,106.33,0.3333],"kapelle_hof_3_schaden_1_winter":[62.67,106.33,0.3333],"kapelle_hof_3_schaden_2":[54.0,67.33,0.3333],"kapelle_hof_3_schaden_2_winter":[54.0,67.33,0.3333],"kapelle_hof_3_winter":[52.33,106.33,0.3333],"markt_1":[67.67,41.0,0.3333],"markt_1_schaden_1":[67.67,41.0,0.3333],"markt_1_schaden_1_winter":[67.67,41.0,0.3333],"markt_1_schaden_2":[67.67,37.67,0.3333],"markt_1_schaden_2_winter":[67.67,37.67,0.3333],"markt_1_winter":[67.67,41.0,0.3333],"markt_2":[72.67,55.67,0.3333],"markt_2_schaden_1":[72.67,55.67,0.3333],"markt_2_schaden_1_winter":[69.67,55.67,0.3333],"markt_2_schaden_2":[68.0,45.33,0.3333],"markt_2_schaden_2_winter":[68.0,45.33,0.3333],"markt_2_winter":[70.67,55.67,0.3333],"markt_3":[80.67,84.67,0.3333],"markt_3_schaden_1":[80.67,84.67,0.3333],"markt_3_schaden_1_winter":[79.0,84.67,0.3333],"markt_3_schaden_2":[77.67,54.33,0.3333],"markt_3_schaden_2_winter":[77.0,54.33,0.3333],"markt_3_winter":[78.0,84.67,0.3333],"markt_hof_1":[43.67,45.67,0.3333],"markt_hof_1_schaden_1":[43.67,45.67,0.3333],"markt_hof_1_schaden_1_winter":[43.67,45.67,0.3333],"markt_hof_1_schaden_2":[43.67,30.67,0.3333],"markt_hof_1_schaden_2_winter":[43.67,30.33,0.3333],"markt_hof_1_winter":[43.67,45.67,0.3333],"markt_hof_2":[60.0,50.67,0.3333],"markt_hof_2_schaden_1":[64.0,50.67,0.3333],"markt_hof_2_schaden_1_winter":[61.0,50.67,0.3333],"markt_hof_2_schaden_2":[59.67,39.33,0.3333],"markt_hof_2_schaden_2_winter":[58.67,39.33,0.3333],"markt_hof_2_winter":[60.0,50.67,0.3333],"markt_hof_3":[51.33,67.67,0.3333],"markt_hof_3_schaden_1":[51.33,67.67,0.3333],"markt_hof_3_schaden_1_winter":[51.33,67.67,0.3333],"markt_hof_3_schaden_2":[43.67,43.0,0.3333],"markt_hof_3_schaden_2_winter":[43.67,43.0,0.3333],"markt_hof_3_winter":[51.0,67.67,0.3333],"rittersaal_1":[74.67,104.0,0.3333],"rittersaal_1_schaden_1":[74.67,104.0,0.3333],"rittersaal_1_schaden_1_winter":[74.0,104.0,0.3333],"rittersaal_1_schaden_2":[70.33,57.33,0.3333],"rittersaal_1_schaden_2_winter":[70.0,57.33,0.3333],"rittersaal_1_winter":[74.0,104.0,0.3333],"rittersaal_2":[89.67,116.33,0.3333],"rittersaal_2_schaden_1":[89.67,116.33,0.3333],"rittersaal_2_schaden_1_winter":[84.33,116.33,0.3333],"rittersaal_2_schaden_2":[78.0,57.67,0.3333],"rittersaal_2_schaden_2_winter":[76.67,57.67,0.3333],"rittersaal_2_winter":[84.33,116.33,0.3333],"rittersaal_3":[77.0,139.0,0.3333],"rittersaal_3_schaden_1":[77.67,139.0,0.3333],"rittersaal_3_schaden_1_winter":[76.67,139.0,0.3333],"rittersaal_3_schaden_2":[82.0,120.0,0.3333],"rittersaal_3_schaden_2_winter":[80.0,120.0,0.3333],"rittersaal_3_winter":[76.67,139.0,0.3333],"rittersaal_hof_1":[67.67,86.67,0.3333],"rittersaal_hof_1_schaden_1":[67.67,86.67,0.3333],"rittersaal_hof_1_schaden_1_winter":[67.33,86.67,0.3333],"rittersaal_hof_1_schaden_2":[55.33,44.0,0.3333],"rittersaal_hof_1_schaden_2_winter":[55.33,44.0,0.3333],"rittersaal_hof_1_winter":[66.67,86.67,0.3333],"rittersaal_hof_2":[71.0,97.0,0.3333],"rittersaal_hof_2_schaden_1":[72.0,97.0,0.3333],"rittersaal_hof_2_schaden_1_winter":[70.33,97.0,0.3333],"rittersaal_hof_2_schaden_2":[57.67,41.67,0.3333],"rittersaal_hof_2_schaden_2_winter":[57.67,41.67,0.3333],"rittersaal_hof_2_winter":[70.0,97.0,0.3333],"rittersaal_hof_3":[69.0,118.67,0.3333],"rittersaal_hof_3_schaden_1":[69.0,118.67,0.3333],"rittersaal_hof_3_schaden_1_winter":[69.0,118.67,0.3333],"rittersaal_hof_3_schaden_2":[75.0,96.0,0.3333],"rittersaal_hof_3_schaden_2_winter":[75.0,96.0,0.3333],"rittersaal_hof_3_winter":[69.0,118.67,0.3333],"schafzucht_1":[59.0,91.67,0.3333],"schafzucht_1_schaden_1":[58.33,91.67,0.3333],"schafzucht_1_schaden_1_winter":[57.67,91.67,0.3333],"schafzucht_1_schaden_2":[54.67,58.0,0.3333],"schafzucht_1_schaden_2_winter":[53.67,58.0,0.3333],"schafzucht_1_winter":[57.67,91.67,0.3333],"schafzucht_2":[102.0,97.33,0.3333],"schafzucht_2_schaden_1":[101.33,97.33,0.3333],"schafzucht_2_schaden_1_winter":[100.0,97.33,0.3333],"schafzucht_2_schaden_2":[103.33,59.0,0.3333],"schafzucht_2_schaden_2_winter":[103.33,59.0,0.3333],"schafzucht_2_winter":[99.67,97.33,0.3333],"schafzucht_3":[101.33,100.33,0.3333],"schafzucht_3_schaden_1":[101.67,100.33,0.3333],"schafzucht_3_schaden_1_winter":[99.67,100.33,0.3333],"schafzucht_3_schaden_2":[103.33,83.0,0.3333],"schafzucht_3_schaden_2_winter":[103.33,83.0,0.3333],"schafzucht_3_winter":[100.0,100.33,0.3333],"schmiede_1":[71.33,83.67,0.3333],"schmiede_1_schaden_1":[71.33,83.67,0.3333],"schmiede_1_schaden_1_winter":[65.67,83.67,0.3333],"schmiede_1_schaden_2":[67.33,56.33,0.3333],"schmiede_1_schaden_2_winter":[65.33,56.33,0.3333],"schmiede_1_winter":[66.0,83.67,0.3333],"schmiede_2":[73.0,96.67,0.3333],"schmiede_2_schaden_1":[72.67,96.67,0.3333],"schmiede_2_schaden_1_winter":[71.33,96.67,0.3333],"schmiede_2_schaden_2":[68.67,55.67,0.3333],"schmiede_2_schaden_2_winter":[66.0,55.67,0.3333],"schmiede_2_winter":[71.33,96.67,0.3333],"schmiede_3":[71.33,114.0,0.3333],"schmiede_3_schaden_1":[72.33,114.0,0.3333],"schmiede_3_schaden_1_winter":[71.33,114.0,0.3333],"schmiede_3_schaden_2":[73.33,84.33,0.3333],"schmiede_3_schaden_2_winter":[71.33,84.33,0.3333],"schmiede_3_winter":[71.33,114.0,0.3333],"schmiede_hof_1":[51.0,68.33,0.3333],"schmiede_hof_1_schaden_1":[51.0,68.33,0.3333],"schmiede_hof_1_schaden_1_winter":[50.33,68.33,0.3333],"schmiede_hof_1_schaden_2":[42.67,41.33,0.3333],"schmiede_hof_1_schaden_2_winter":[42.67,41.67,0.3333],"schmiede_hof_1_winter":[50.67,68.33,0.3333],"schmiede_hof_2":[58.67,81.33,0.3333],"schmiede_hof_2_schaden_1":[59.33,81.33,0.3333],"schmiede_hof_2_schaden_1_winter":[59.33,81.33,0.3333],"schmiede_hof_2_schaden_2":[47.33,36.67,0.3333],"schmiede_hof_2_schaden_2_winter":[47.33,36.67,0.3333],"schmiede_hof_2_winter":[58.67,81.33,0.3333],"schmiede_hof_3":[56.33,97.0,0.3333],"schmiede_hof_3_schaden_1":[57.33,97.0,0.3333],"schmiede_hof_3_schaden_1_winter":[57.33,97.0,0.3333],"schmiede_hof_3_schaden_2":[56.33,71.0,0.3333],"schmiede_hof_3_schaden_2_winter":[56.33,71.0,0.3333],"schmiede_hof_3_winter":[55.67,97.0,0.3333],"stall_1":[72.0,86.0,0.3333],"stall_1_schaden_1":[73.33,86.0,0.3333],"stall_1_schaden_1_winter":[71.0,86.0,0.3333],"stall_1_schaden_2":[79.0,55.67,0.3333],"stall_1_schaden_2_winter":[76.67,55.67,0.3333],"stall_1_winter":[71.0,86.0,0.3333],"stall_2":[80.0,99.67,0.3333],"stall_2_schaden_1":[80.0,99.67,0.3333],"stall_2_schaden_1_winter":[79.0,99.67,0.3333],"stall_2_schaden_2":[79.0,58.33,0.3333],"stall_2_schaden_2_winter":[76.67,58.33,0.3333],"stall_2_winter":[79.33,99.67,0.3333],"stall_3":[94.67,95.67,0.3333],"stall_3_schaden_1":[94.67,95.67,0.3333],"stall_3_schaden_1_winter":[94.67,95.67,0.3333],"stall_3_schaden_2":[94.67,80.67,0.3333],"stall_3_schaden_2_winter":[94.67,80.67,0.3333],"stall_3_winter":[94.67,95.67,0.3333],"stall_hof_1":[47.67,66.33,0.3333],"stall_hof_1_schaden_1":[47.67,66.33,0.3333],"stall_hof_1_schaden_1_winter":[47.67,66.33,0.3333],"stall_hof_1_schaden_2":[38.67,46.33,0.3333],"stall_hof_1_schaden_2_winter":[39.33,46.33,0.3333],"stall_hof_1_winter":[47.67,66.33,0.3333],"stall_hof_2":[57.0,78.0,0.3333],"stall_hof_2_schaden_1":[56.67,78.0,0.3333],"stall_hof_2_schaden_1_winter":[56.67,78.0,0.3333],"stall_hof_2_schaden_2":[43.67,39.67,0.3333],"stall_hof_2_schaden_2_winter":[43.67,39.67,0.3333],"stall_hof_2_winter":[56.0,78.0,0.3333],"stall_hof_3":[56.67,80.0,0.3333],"stall_hof_3_schaden_1":[56.67,80.0,0.3333],"stall_hof_3_schaden_1_winter":[56.67,80.0,0.3333],"stall_hof_3_schaden_2":[53.67,65.67,0.3333],"stall_hof_3_schaden_2_winter":[53.0,65.67,0.3333],"stall_hof_3_winter":[56.67,80.0,0.3333],"steinbruch_1":[56.67,66.67,0.3333],"steinbruch_1_schaden_1":[61.0,66.67,0.3333],"steinbruch_1_schaden_1_winter":[61.33,66.67,0.3333],"steinbruch_1_schaden_2":[56.67,66.67,0.3333],"steinbruch_1_schaden_2_winter":[56.67,66.67,0.3333],"steinbruch_1_winter":[56.67,66.67,0.3333],"steinbruch_2":[58.33,81.33,0.3333],"steinbruch_2_schaden_1":[61.33,81.67,0.3333],"steinbruch_2_schaden_1_winter":[61.33,81.33,0.3333],"steinbruch_2_schaden_2":[58.33,80.67,0.3333],"steinbruch_2_schaden_2_winter":[58.67,80.67,0.3333],"steinbruch_2_winter":[58.67,81.33,0.3333],"steinbruch_3":[73.67,96.33,0.3333],"steinbruch_3_schaden_1":[73.67,96.33,0.3333],"steinbruch_3_schaden_1_winter":[73.67,96.33,0.3333],"steinbruch_3_schaden_2":[73.67,96.33,0.3333],"steinbruch_3_schaden_2_winter":[73.67,96.33,0.3333],"steinbruch_3_winter":[73.67,96.33,0.3333],"unterkunft_1":[64.33,62.0,0.3333],"unterkunft_1_schaden_1":[64.33,62.0,0.3333],"unterkunft_1_schaden_1_winter":[64.0,62.0,0.3333],"unterkunft_1_schaden_2":[64.33,47.33,0.3333],"unterkunft_1_schaden_2_winter":[64.0,47.33,0.3333],"unterkunft_1_winter":[64.0,62.0,0.3333],"unterkunft_2":[72.0,103.0,0.3333],"unterkunft_2_schaden_1":[72.67,103.0,0.3333],"unterkunft_2_schaden_1_winter":[71.33,103.0,0.3333],"unterkunft_2_schaden_2":[67.67,54.67,0.3333],"unterkunft_2_schaden_2_winter":[67.33,54.67,0.3333],"unterkunft_2_winter":[71.67,103.0,0.3333],"unterkunft_3":[91.0,131.33,0.3333],"unterkunft_3_schaden_1":[90.33,131.33,0.3333],"unterkunft_3_schaden_1_winter":[89.33,131.33,0.3333],"unterkunft_3_schaden_2":[92.0,112.0,0.3333],"unterkunft_3_schaden_2_winter":[89.33,112.0,0.3333],"unterkunft_3_winter":[89.0,131.33,0.3333],"unterkunft_hof_1":[35.0,46.0,0.3333],"unterkunft_hof_1_schaden_1":[35.0,46.0,0.3333],"unterkunft_hof_1_schaden_1_winter":[35.0,46.0,0.3333],"unterkunft_hof_1_schaden_2":[35.67,33.0,0.3333],"unterkunft_hof_1_schaden_2_winter":[35.33,32.67,0.3333],"unterkunft_hof_1_winter":[35.0,46.0,0.3333],"unterkunft_hof_2":[62.0,84.33,0.3333],"unterkunft_hof_2_schaden_1":[63.0,84.33,0.3333],"unterkunft_hof_2_schaden_1_winter":[61.67,84.33,0.3333],"unterkunft_hof_2_schaden_2":[50.33,41.33,0.3333],"unterkunft_hof_2_schaden_2_winter":[50.33,41.33,0.3333],"unterkunft_hof_2_winter":[61.67,84.33,0.3333],"unterkunft_hof_3":[61.0,110.33,0.3333],"unterkunft_hof_3_schaden_1":[61.0,110.33,0.3333],"unterkunft_hof_3_schaden_1_winter":[61.0,110.33,0.3333],"unterkunft_hof_3_schaden_2":[60.67,92.0,0.3333],"unterkunft_hof_3_schaden_2_winter":[59.67,92.0,0.3333],"unterkunft_hof_3_winter":[61.0,110.33,0.3333],"wachturm_1":[54.67,106.0,0.3333],"wachturm_1_vorn":[29.0,77.33,0.3333],"wachturm_1_schaden_1":[57.33,106.0,0.3333],"wachturm_1_schaden_1_vorn":[29.0,77.33,0.3333],"wachturm_1_schaden_1_winter":[57.0,106.0,0.3333],"wachturm_1_schaden_1_winter_vorn":[29.0,77.33,0.3333],"wachturm_1_schaden_2":[48.33,47.67,0.3333],"wachturm_1_schaden_2_vorn":[22.0,6.67,0.3333],"wachturm_1_schaden_2_winter":[48.33,47.67,0.3333],"wachturm_1_schaden_2_winter_vorn":[22.0,6.67,0.3333],"wachturm_1_winter":[53.33,106.0,0.3333],"wachturm_1_winter_vorn":[29.0,77.33,0.3333],"wachturm_2":[87.33,114.67,0.3333],"wachturm_2_vorn":[32.0,84.33,0.3333],"wachturm_2_schaden_1":[86.67,114.67,0.3333],"wachturm_2_schaden_1_vorn":[32.0,84.33,0.3333],"wachturm_2_schaden_1_winter":[86.67,114.67,0.3333],"wachturm_2_schaden_1_winter_vorn":[32.0,84.33,0.3333],"wachturm_2_schaden_2":[76.33,49.0,0.3333],"wachturm_2_schaden_2_vorn":[25.67,7.0,0.3333],"wachturm_2_schaden_2_winter":[76.33,49.0,0.3333],"wachturm_2_schaden_2_winter_vorn":[25.67,7.0,0.3333],"wachturm_2_winter":[87.0,114.67,0.3333],"wachturm_2_winter_vorn":[32.0,84.33,0.3333],"wachturm_3":[76.33,131.33,0.3333],"wachturm_3_vorn":[28.0,117.0,0.3333],"wachturm_3_schaden_1":[77.67,131.33,0.3333],"wachturm_3_schaden_1_vorn":[28.0,117.0,0.3333],"wachturm_3_schaden_1_winter":[76.33,131.33,0.3333],"wachturm_3_schaden_1_winter_vorn":[28.0,117.0,0.3333],"wachturm_3_schaden_2":[85.0,118.33,0.3333],"wachturm_3_schaden_2_vorn":[28.0,100.0,0.3333],"wachturm_3_schaden_2_winter":[85.0,118.33,0.3333],"wachturm_3_schaden_2_winter_vorn":[28.0,100.0,0.3333],"wachturm_3_winter":[76.33,131.33,0.3333],"wachturm_3_winter_vorn":[28.0,117.0,0.3333],"wachturm_hof_1":[57.67,100.33,0.3333],"wachturm_hof_1_vorn":[30.67,71.67,0.3333],"wachturm_hof_1_schaden_1":[57.67,100.33,0.3333],"wachturm_hof_1_schaden_1_vorn":[30.67,71.67,0.3333],"wachturm_hof_1_schaden_1_winter":[57.67,100.33,0.3333],"wachturm_hof_1_schaden_1_winter_vorn":[30.67,71.67,0.3333],"wachturm_hof_1_schaden_2":[44.33,44.0,0.3333],"wachturm_hof_1_schaden_2_vorn":[23.67,1.0,0.3333],"wachturm_hof_1_schaden_2_winter":[44.0,44.0,0.3333],"wachturm_hof_1_schaden_2_winter_vorn":[23.67,1.0,0.3333],"wachturm_hof_1_winter":[57.67,100.33,0.3333],"wachturm_hof_1_winter_vorn":[30.67,71.67,0.3333],"wachturm_hof_2":[60.33,109.0,0.3333],"wachturm_hof_2_vorn":[33.67,78.67,0.3333],"wachturm_hof_2_schaden_1":[60.33,109.0,0.3333],"wachturm_hof_2_schaden_1_vorn":[33.67,78.67,0.3333],"wachturm_hof_2_schaden_1_winter":[60.33,109.0,0.3333],"wachturm_hof_2_schaden_1_winter_vorn":[33.67,78.67,0.3333],"wachturm_hof_2_schaden_2":[49.33,43.33,0.3333],"wachturm_hof_2_schaden_2_vorn":[25.0,0.67,0.3333],"wachturm_hof_2_schaden_2_winter":[48.0,43.33,0.3333],"wachturm_hof_2_schaden_2_winter_vorn":[25.0,0.67,0.3333],"wachturm_hof_2_winter":[60.33,109.0,0.3333],"wachturm_hof_2_winter_vorn":[33.67,78.67,0.3333],"wachturm_hof_3":[51.33,126.0,0.3333],"wachturm_hof_3_vorn":[29.67,111.33,0.3333],"wachturm_hof_3_schaden_1":[47.67,126.0,0.3333],"wachturm_hof_3_schaden_1_vorn":[29.67,111.33,0.3333],"wachturm_hof_3_schaden_1_winter":[47.67,126.0,0.3333],"wachturm_hof_3_schaden_1_winter_vorn":[29.67,111.33,0.3333],"wachturm_hof_3_schaden_2":[56.33,111.0,0.3333],"wachturm_hof_3_schaden_2_vorn":[29.33,93.0,0.3333],"wachturm_hof_3_schaden_2_winter":[56.33,111.0,0.3333],"wachturm_hof_3_schaden_2_winter_vorn":[29.33,93.0,0.3333],"wachturm_hof_3_winter":[47.67,126.0,0.3333],"wachturm_hof_3_winter_vorn":[29.67,111.33,0.3333],"baustelle_1":[64.0,55.0,0.3333],"baustelle_1_winter":[63.0,55.0,0.3333],"baustelle_2":[76.0,83.0,0.3333],"baustelle_2_winter":[76.0,83.0,0.3333],"baustelle_3":[74.67,102.33,0.3333],"baustelle_3_winter":[74.67,102.33,0.3333],"baustelle_hof_1":[53.67,40.0,0.3333],"baustelle_hof_1_winter":[53.0,40.0,0.3333],"baustelle_hof_2":[65.67,68.0,0.3333],"baustelle_hof_2_winter":[65.67,68.0,0.3333],"baustelle_hof_3":[63.0,83.67,0.3333],"baustelle_hof_3_winter":[63.0,83.67,0.3333],"turmbau_1":[72.67,61.67,0.3333],"turmbau_1_winter":[72.33,61.67,0.3333],"turmbau_2":[77.33,93.0,0.3333],"turmbau_2_winter":[77.33,93.0,0.3333],"turmbau_3":[78.0,111.33,0.3333],"turmbau_3_winter":[78.0,111.33,0.3333]};
const EIGEN_FEUER = {"felder_1":[[-8.9,-81.4],[1.6,-76.2],[12.1,-70.9]],"felder_1_fruehling":[[-8.9,-81.4],[1.6,-76.2],[12.1,-70.9]],"felder_1_herbst":[[-8.9,-81.4],[1.6,-76.2],[12.1,-70.9]],"felder_1_schaden_1":[[-8.9,-81.4],[1.6,-76.2],[12.1,-70.9]],"felder_1_schaden_1_winter":[[-8.9,-81.4],[1.6,-76.2],[12.1,-70.9]],"felder_1_schaden_2":[[-8.7,-43.9],[2.1,-38.5],[12.9,-33.1]],"felder_1_schaden_2_winter":[[-8.7,-43.9],[2.1,-38.5],[12.9,-33.1]],"felder_1_winter":[[-8.9,-81.4],[1.6,-76.2],[12.1,-70.9]],"felder_2":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9]],"felder_2_fruehling":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9]],"felder_2_herbst":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9]],"felder_2_schaden_1":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9]],"felder_2_schaden_1_winter":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9]],"felder_2_schaden_2":[[-4.7,-42.2],[10.1,-34.8],[25.0,-27.3]],"felder_2_schaden_2_winter":[[-4.7,-42.2],[10.1,-34.8],[25.0,-27.3]],"felder_2_winter":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9]],"felder_3":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9],[-36.8,-49.9]],"felder_3_fruehling":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9],[-36.8,-49.9]],"felder_3_herbst":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9],[-36.8,-49.9]],"felder_3_schaden_1":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9],[-36.8,-49.9]],"felder_3_schaden_1_winter":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9],[-36.8,-49.9]],"felder_3_schaden_2":[[-4.7,-43.5],[10.1,-36.1],[25.0,-28.7],[-41.6,-36.1],[-32.8,-31.7],[-24.0,-27.3]],"felder_3_schaden_2_winter":[[-4.7,-43.5],[10.1,-36.1],[25.0,-28.7],[-41.6,-36.1],[-32.8,-31.7],[-24.0,-27.3]],"felder_3_winter":[[-4.9,-88.5],[9.6,-81.2],[24.1,-73.9],[-36.8,-49.9]],"hafen_1_xm":[[54.1,-46.0],[44.8,-41.4],[35.5,-36.7]],"hafen_1_xm_schaden_1":[[54.1,-46.0],[44.8,-41.4],[35.5,-36.7]],"hafen_1_xm_schaden_2":[[33.6,-14.8],[42.5,-10.3],[51.5,-5.9]],"hafen_1_xm_winter":[[54.1,-46.0],[44.8,-41.4],[35.5,-36.7]],"hafen_1_xp":[[-54.1,-33.5],[-44.8,-38.2],[-35.5,-42.8]],"hafen_1_xp_schaden_1":[[-54.1,-33.5],[-44.8,-38.2],[-35.5,-42.8]],"hafen_1_xp_schaden_2":[[-51.5,-10.1],[-42.5,-5.6],[-33.6,-1.1]],"hafen_1_xp_winter":[[-54.1,-33.5],[-44.8,-38.2],[-35.5,-42.8]],"hafen_1_ym":[[12.5,-12.7],[3.2,-17.4],[-6.1,-22.0]],"hafen_1_ym_schaden_1":[[12.5,-12.7],[3.2,-17.4],[-6.1,-22.0]],"hafen_1_ym_schaden_2":[[-3.8,8.9],[5.5,13.6],[14.8,18.2]],"hafen_1_ym_winter":[[12.5,-12.7],[3.2,-17.4],[-6.1,-22.0]],"hafen_1_yp":[[-12.5,-66.8],[-3.2,-62.2],[6.1,-57.5]],"hafen_1_yp_schaden_1":[[-12.5,-66.8],[-3.2,-62.2],[6.1,-57.5]],"hafen_1_yp_schaden_2":[[-14.8,-33.8],[-5.5,-29.2],[3.8,-24.5]],"hafen_1_yp_winter":[[-12.5,-66.8],[-3.2,-62.2],[6.1,-57.5]],"hafen_2_xm":[[55.6,-53.4],[41.6,-46.4],[27.6,-39.4],[-9.2,-11.0],[-1.6,-7.2],[6.0,-3.4]],"hafen_2_xm_schaden_1":[[55.6,-53.4],[41.6,-46.4],[27.6,-39.4],[-9.2,-11.0],[-1.6,-7.2],[6.0,-3.4]],"hafen_2_xm_schaden_2":[[31.4,-10.8],[41.0,-5.9],[50.7,-1.1],[-11.4,21.8],[-3.9,25.6],[3.7,29.4]],"hafen_2_xm_winter":[[55.6,-53.4],[41.6,-46.4],[27.6,-39.4],[-9.2,-11.0],[-1.6,-7.2],[6.0,-3.4]],"hafen_2_xp":[[-55.6,-45.8],[-41.6,-52.8],[-27.6,-59.8],[9.2,-65.8],[1.6,-69.6],[-6.0,-73.4]],"hafen_2_xp_schaden_1":[[-55.6,-45.8],[-41.6,-52.8],[-27.6,-59.8],[9.2,-65.8],[1.6,-69.6],[-6.0,-73.4]],"hafen_2_xp_schaden_2":[[-50.7,-17.2],[-41.0,-12.4],[-31.4,-7.5],[-3.7,-44.7],[3.9,-40.9],[11.4,-37.1]],"hafen_2_xp_winter":[[-55.6,-45.8],[-41.6,-52.8],[-27.6,-59.8],[9.2,-65.8],[1.6,-69.6],[-6.0,-73.4]],"hafen_2_ym":[[7.6,-21.8],[-6.4,-28.8],[-20.4,-35.8],[-54.8,-43.0],[-62.4,-39.2],[-70.0,-35.4]],"hafen_2_ym_schaden_1":[[7.6,-21.8],[-6.4,-28.8],[-20.4,-35.8],[-54.8,-43.0],[-62.4,-39.2],[-70.0,-35.4]],"hafen_2_ym_schaden_2":[[-19.8,4.9],[-5.8,11.9],[8.1,18.9],[-73.0,-12.4],[-64.7,-8.2],[-56.3,-4.1]],"hafen_2_ym_winter":[[7.6,-21.8],[-6.4,-28.8],[-20.4,-35.8],[-54.8,-43.0],[-62.4,-39.2],[-70.0,-35.4]],"hafen_2_yp":[[-7.6,-77.4],[6.4,-70.4],[20.4,-63.4],[54.8,-33.8],[62.4,-37.6],[70.0,-41.4]],"hafen_2_yp_schaden_1":[[-7.6,-77.4],[6.4,-70.4],[20.4,-63.4],[54.8,-33.8],[62.4,-37.6],[70.0,-41.4]],"hafen_2_yp_schaden_2":[[-8.1,-38.3],[5.8,-31.3],[19.8,-24.4],[56.3,-9.7],[64.7,-5.5],[73.0,-1.3]],"hafen_2_yp_winter":[[-7.6,-77.4],[6.4,-70.4],[20.4,-63.4],[54.8,-33.8],[62.4,-37.6],[70.0,-41.4]],"hafen_3_xm":[[56.9,-62.2],[40.0,-53.8],[23.1,-45.4]],"hafen_3_xm_schaden_1":[[56.9,-62.2],[40.0,-53.8],[23.1,-45.4]],"hafen_3_xm_schaden_2":[[27.9,-22.0],[38.7,-16.6],[49.6,-11.2]],"hafen_3_xm_winter":[[56.9,-62.2],[40.0,-53.8],[23.1,-45.4]],"hafen_3_xp":[[-56.9,-56.6],[-40.0,-65.0],[-23.1,-73.4]],"hafen_3_xp_schaden_1":[[-56.9,-56.6],[-40.0,-65.0],[-23.1,-73.4]],"hafen_3_xp_schaden_2":[[-49.6,-32.2],[-38.7,-26.8],[-27.9,-21.4]],"hafen_3_xp_winter":[[-56.9,-56.6],[-40.0,-65.0],[-23.1,-73.4]],"hafen_3_ym":[[5.7,-31.0],[-11.2,-39.4],[-28.1,-47.8]],"hafen_3_ym_schaden_1":[[5.7,-31.0],[-11.2,-39.4],[-28.1,-47.8]],"hafen_3_ym_schaden_2":[[-28.6,-11.7],[-11.3,-3.1],[6.0,5.6]],"hafen_3_ym_winter":[[5.7,-31.0],[-11.2,-39.4],[-28.1,-47.8]],"hafen_3_yp":[[-5.7,-87.8],[11.2,-79.4],[28.1,-71.0]],"hafen_3_yp_schaden_1":[[-5.7,-87.8],[11.2,-79.4],[28.1,-71.0]],"hafen_3_yp_schaden_2":[[-6.0,-51.1],[11.3,-42.5],[28.6,-33.8]],"hafen_3_yp_winter":[[-5.7,-87.8],[11.2,-79.4],[28.1,-71.0]],"holzfaeller_1":[[-10.6,-72.2],[1.6,-66.1],[13.8,-60.0]],"holzfaeller_1_schaden_1":[[-10.6,-72.2],[1.6,-66.1],[13.8,-60.0]],"holzfaeller_1_schaden_1_winter":[[-10.6,-72.2],[1.6,-66.1],[13.8,-60.0]],"holzfaeller_1_schaden_2":[[-12.6,-39.6],[0.0,-33.2],[12.6,-26.9]],"holzfaeller_1_schaden_2_winter":[[-12.6,-39.6],[0.0,-33.2],[12.6,-26.9]],"holzfaeller_1_winter":[[-10.6,-72.2],[1.6,-66.1],[13.8,-60.0]],"holzfaeller_2":[[-10.6,-72.2],[1.6,-66.1],[13.8,-60.0]],"holzfaeller_2_schaden_1":[[-10.6,-72.2],[1.6,-66.1],[13.8,-60.0]],"holzfaeller_2_schaden_1_winter":[[-10.6,-72.2],[1.6,-66.1],[13.8,-60.0]],"holzfaeller_2_schaden_2":[[-12.6,-38.5],[0.0,-32.2],[12.6,-25.9]],"holzfaeller_2_schaden_2_winter":[[-12.6,-38.5],[0.0,-32.2],[12.6,-25.9]],"holzfaeller_2_winter":[[-10.6,-72.2],[1.6,-66.1],[13.8,-60.0]],"holzfaeller_3":[[-7.7,-76.7],[8.0,-68.9],[23.7,-61.0],[54.4,-24.9]],"holzfaeller_3_schaden_1":[[-7.7,-76.7],[8.0,-68.9],[23.7,-61.0],[54.4,-24.9]],"holzfaeller_3_schaden_1_winter":[[-7.7,-76.7],[8.0,-68.9],[23.7,-61.0],[54.4,-24.9]],"holzfaeller_3_schaden_2":[[-9.7,-40.1],[6.4,-32.0],[22.5,-24.0],[47.0,-15.5],[54.4,-11.8],[61.8,-8.1]],"holzfaeller_3_schaden_2_winter":[[-9.7,-40.1],[6.4,-32.0],[22.5,-24.0],[47.0,-15.5],[54.4,-11.8],[61.8,-8.1]],"holzfaeller_3_winter":[[-7.7,-76.7],[8.0,-68.9],[23.7,-61.0],[54.4,-24.9]],"hospiz_1":[[-10.3,-84.6],[4.8,-77.0],[19.9,-69.4]],"hospiz_1_schaden_1":[[-10.3,-84.6],[4.8,-77.0],[19.9,-69.4]],"hospiz_1_schaden_1_winter":[[-10.3,-84.6],[4.8,-77.0],[19.9,-69.4]],"hospiz_1_schaden_2":[[-12.6,-37.2],[3.2,-29.3],[19.0,-21.4]],"hospiz_1_schaden_2_winter":[[-12.6,-37.2],[3.2,-29.3],[19.0,-21.4]],"hospiz_1_winter":[[-10.3,-84.6],[4.8,-77.0],[19.9,-69.4]],"hospiz_2":[[-4.4,-92.4],[16.0,-82.2],[36.4,-72.0]],"hospiz_2_schaden_1":[[-4.4,-92.4],[16.0,-82.2],[36.4,-72.0]],"hospiz_2_schaden_1_winter":[[-4.4,-92.4],[16.0,-82.2],[36.4,-72.0]],"hospiz_2_schaden_2":[[-6.7,-41.3],[14.4,-30.7],[35.5,-20.2]],"hospiz_2_schaden_2_winter":[[-6.7,-41.3],[14.4,-30.7],[35.5,-20.2]],"hospiz_2_winter":[[-4.4,-92.4],[16.0,-82.2],[36.4,-72.0]],"hospiz_3":[[-6.1,-99.4],[16.0,-88.3],[38.1,-77.3]],"hospiz_3_schaden_1":[[-6.1,-99.4],[16.0,-88.3],[38.1,-77.3]],"hospiz_3_schaden_1_winter":[[-6.1,-99.4],[16.0,-88.3],[38.1,-77.3]],"hospiz_3_schaden_2":[[-12.5,-50.3],[10.0,-39.1],[32.5,-27.8]],"hospiz_3_schaden_2_winter":[[-12.5,-50.3],[10.0,-39.1],[32.5,-27.8]],"hospiz_3_winter":[[-6.1,-99.4],[16.0,-88.3],[38.1,-77.3]],"hospiz_hof_1":[[-9.6,-68.6],[3.2,-62.2],[16.0,-55.8]],"hospiz_hof_1_schaden_1":[[-9.6,-68.6],[3.2,-62.2],[16.0,-55.8]],"hospiz_hof_1_schaden_1_winter":[[-9.6,-68.6],[3.2,-62.2],[16.0,-55.8]],"hospiz_hof_1_schaden_2":[[-11.9,-24.5],[1.6,-17.7],[15.1,-11.0]],"hospiz_hof_1_schaden_2_winter":[[-11.9,-24.5],[1.6,-17.7],[15.1,-11.0]],"hospiz_hof_1_winter":[[-9.6,-68.6],[3.2,-62.2],[16.0,-55.8]],"hospiz_hof_2":[[-8.9,-76.8],[7.4,-68.6],[23.7,-60.5]],"hospiz_hof_2_schaden_1":[[-8.9,-76.8],[7.4,-68.6],[23.7,-60.5]],"hospiz_hof_2_schaden_1_winter":[[-8.9,-76.8],[7.4,-68.6],[23.7,-60.5]],"hospiz_hof_2_schaden_2":[[-11.3,-25.1],[5.8,-16.6],[22.8,-8.0]],"hospiz_hof_2_schaden_2_winter":[[-11.3,-25.1],[5.8,-16.6],[22.8,-8.0]],"hospiz_hof_2_winter":[[-8.9,-76.8],[7.4,-68.6],[23.7,-60.5]],"hospiz_hof_3":[[-8.9,-81.6],[8.0,-73.2],[24.9,-64.7]],"hospiz_hof_3_schaden_1":[[-8.9,-81.6],[8.0,-73.2],[24.9,-64.7]],"hospiz_hof_3_schaden_1_winter":[[-8.9,-81.6],[8.0,-73.2],[24.9,-64.7]],"hospiz_hof_3_schaden_2":[[-15.5,-36.3],[1.6,-27.8],[18.6,-19.3]],"hospiz_hof_3_schaden_2_winter":[[-15.5,-36.3],[1.6,-27.8],[18.6,-19.3]],"hospiz_hof_3_winter":[[-8.9,-81.6],[8.0,-73.2],[24.9,-64.7]],"kapelle_1":[[-8.6,-75.9],[4.8,-69.2],[18.2,-62.6]],"kapelle_1_schaden_1":[[-8.6,-75.9],[4.8,-69.2],[18.2,-62.6]],"kapelle_1_schaden_1_winter":[[-8.6,-75.9],[4.8,-69.2],[18.2,-62.6]],"kapelle_1_schaden_2":[[-9.0,-30.1],[4.7,-23.2],[18.4,-16.4]],"kapelle_1_schaden_2_winter":[[-9.0,-30.1],[4.7,-23.2],[18.4,-16.4]],"kapelle_1_winter":[[-8.6,-75.9],[4.8,-69.2],[18.2,-62.6]],"kapelle_2":[[-14.7,-89.0],[1.6,-80.9],[17.9,-72.7]],"kapelle_2_schaden_1":[[-14.7,-89.0],[1.6,-80.9],[17.9,-72.7]],"kapelle_2_schaden_1_winter":[[-14.7,-89.0],[1.6,-80.9],[17.9,-72.7]],"kapelle_2_schaden_2":[[-27.1,-53.2],[-5.7,-42.5],[15.6,-31.8]],"kapelle_2_schaden_2_winter":[[-27.1,-53.2],[-5.7,-42.5],[15.6,-31.8]],"kapelle_2_winter":[[-14.7,-89.0],[1.6,-80.9],[17.9,-72.7]],"kapelle_3":[[-6.3,-91.0],[7.0,-84.3],[20.4,-77.6],[42.9,-90.3]],"kapelle_3_schaden_1":[[-6.3,-91.0],[7.0,-84.3],[20.4,-77.6],[42.9,-90.3]],"kapelle_3_schaden_1_winter":[[-6.3,-91.0],[7.0,-84.3],[20.4,-77.6],[42.9,-90.3]],"kapelle_3_schaden_2":[[-11.9,-47.1],[13.9,-34.2],[39.6,-21.3]],"kapelle_3_schaden_2_winter":[[-11.9,-47.1],[13.9,-34.2],[39.6,-21.3]],"kapelle_3_winter":[[-6.3,-91.0],[7.0,-84.3],[20.4,-77.6],[42.9,-90.3]],"kapelle_hof_1":[[-10.0,-63.7],[1.6,-57.8],[13.2,-52.0]],"kapelle_hof_1_schaden_1":[[-10.0,-63.7],[1.6,-57.8],[13.2,-52.0]],"kapelle_hof_1_schaden_1_winter":[[-10.0,-63.7],[1.6,-57.8],[13.2,-52.0]],"kapelle_hof_1_schaden_2":[[-10.5,-19.0],[1.5,-13.0],[13.4,-7.1]],"kapelle_hof_1_schaden_2_winter":[[-10.5,-19.0],[1.5,-13.0],[13.4,-7.1]],"kapelle_hof_1_winter":[[-10.0,-63.7],[1.6,-57.8],[13.2,-52.0]],"kapelle_hof_2":[[-11.8,-72.0],[1.6,-65.3],[15.0,-58.6]],"kapelle_hof_2_schaden_1":[[-11.8,-72.0],[1.6,-65.3],[15.0,-58.6]],"kapelle_hof_2_schaden_1_winter":[[-11.8,-72.0],[1.6,-65.3],[15.0,-58.6]],"kapelle_hof_2_schaden_2":[[-23.6,-40.0],[-5.7,-31.0],[12.2,-22.1]],"kapelle_hof_2_schaden_2_winter":[[-23.6,-40.0],[-5.7,-31.0],[12.2,-22.1]],"kapelle_hof_2_winter":[[-11.8,-72.0],[1.6,-65.3],[15.0,-58.6]],"kapelle_hof_3":[[-9.9,-73.4],[0.0,-68.5],[9.9,-63.5],[28.1,-73.1]],"kapelle_hof_3_schaden_1":[[-9.9,-73.4],[0.0,-68.5],[9.9,-63.5],[28.1,-73.1]],"kapelle_hof_3_schaden_1_winter":[[-9.9,-73.4],[0.0,-68.5],[9.9,-63.5],[28.1,-73.1]],"kapelle_hof_3_schaden_2":[[-13.9,-34.6],[6.3,-24.5],[26.6,-14.3]],"kapelle_hof_3_schaden_2_winter":[[-13.9,-34.6],[6.3,-24.5],[26.6,-14.3]],"kapelle_hof_3_winter":[[-9.9,-73.4],[0.0,-68.5],[9.9,-63.5],[28.1,-73.1]],"markt_1_schaden_2":[[-30.4,-22.4],[-23.5,-18.9],[-16.5,-15.4],[21.8,-14.0],[26.1,-11.8],[30.4,-9.7]],"markt_1_schaden_2_winter":[[-30.4,-22.4],[-23.5,-18.9],[-16.5,-15.4],[21.8,-14.0],[26.1,-11.8],[30.4,-9.7]],"markt_2_schaden_2":[[-23.0,-33.4],[-18.7,-31.3],[-14.4,-29.1],[32.0,-25.6],[38.9,-22.1],[45.9,-18.7],[-49.6,-9.9],[-42.7,-6.4],[-35.7,-2.9],[20.2,6.4],[24.5,8.6],[28.8,10.8]],"markt_2_schaden_2_winter":[[-23.0,-33.4],[-18.7,-31.3],[-14.4,-29.1],[32.0,-25.6],[38.9,-22.1],[45.9,-18.7],[-49.6,-9.9],[-42.7,-6.4],[-35.7,-2.9],[20.2,6.4],[24.5,8.6],[28.8,10.8]],"markt_3":[[11.2,-50.0]],"markt_3_schaden_1":[[11.2,-50.0]],"markt_3_schaden_1_winter":[[11.2,-50.0]],"markt_3_schaden_2":[[-5.6,-38.7],[11.2,-30.4],[28.0,-22.0],[25.0,3.1],[29.3,5.3],[33.6,7.5],[-57.6,-12.4],[-50.7,-8.9],[-43.7,-5.4]],"markt_3_schaden_2_winter":[[-5.6,-38.7],[11.2,-30.4],[28.0,-22.0],[25.0,3.1],[29.3,5.3],[33.6,7.5],[-57.6,-12.4],[-50.7,-8.9],[-43.7,-5.4]],"markt_3_winter":[[11.2,-50.0]],"markt_hof_1_schaden_2":[[-8.0,-24.5],[-1.1,-21.0],[5.9,-17.5],[18.6,-12.7],[22.9,-10.5],[27.2,-8.3]],"markt_hof_1_schaden_2_winter":[[-8.0,-24.5],[-1.1,-21.0],[5.9,-17.5],[18.6,-12.7],[22.9,-10.5],[27.2,-8.3]],"markt_hof_2_schaden_2":[[-4.8,-32.0],[2.1,-28.5],[9.1,-25.0],[23.4,-12.0],[27.7,-9.8],[32.0,-7.6],[-42.2,-14.1],[-37.9,-11.9],[-33.6,-9.8]],"markt_hof_2_schaden_2_winter":[[-4.8,-32.0],[2.1,-28.5],[9.1,-25.0],[23.4,-12.0],[27.7,-9.8],[32.0,-7.6],[-42.2,-14.1],[-37.9,-11.9],[-33.6,-9.8]],"markt_hof_3":[[8.0,-41.9]],"markt_hof_3_schaden_1":[[8.0,-41.9]],"markt_hof_3_schaden_1_winter":[[8.0,-41.9]],"markt_hof_3_schaden_2":[[-4.7,-29.3],[8.0,-23.0],[20.7,-16.6],[2.6,5.2],[6.9,7.4],[11.2,9.5]],"markt_hof_3_schaden_2_winter":[[-4.7,-29.3],[8.0,-23.0],[20.7,-16.6],[2.6,5.2],[6.9,7.4],[11.2,9.5]],"markt_hof_3_winter":[[8.0,-41.9]],"rittersaal_1":[[-11.9,-89.0],[9.6,-78.2],[31.1,-67.5]],"rittersaal_1_schaden_1":[[-11.9,-89.0],[9.6,-78.2],[31.1,-67.5]],"rittersaal_1_schaden_1_winter":[[-11.9,-89.0],[9.6,-78.2],[31.1,-67.5]],"rittersaal_1_schaden_2":[[-14.2,-36.0],[8.0,-24.8],[30.2,-13.7]],"rittersaal_1_schaden_2_winter":[[-14.2,-36.0],[8.0,-24.8],[30.2,-13.7]],"rittersaal_1_winter":[[-11.9,-89.0],[9.6,-78.2],[31.1,-67.5]],"rittersaal_2":[[-12.1,-101.7],[11.2,-90.0],[34.5,-78.4],[-0.8,-7.2],[7.4,-11.3],[15.5,-15.3]],"rittersaal_2_schaden_1":[[-12.1,-101.7],[11.2,-90.0],[34.5,-78.4],[-0.8,-7.2],[7.4,-11.3],[15.5,-15.3]],"rittersaal_2_schaden_1_winter":[[-12.1,-101.7],[11.2,-90.0],[34.5,-78.4],[-0.8,-7.2],[7.4,-11.3],[15.5,-15.3]],"rittersaal_2_schaden_2":[[-14.5,-37.3],[9.6,-25.3],[33.7,-13.2],[0.7,18.7],[9.6,23.2],[18.6,27.6]],"rittersaal_2_schaden_2_winter":[[-14.5,-37.3],[9.6,-25.3],[33.7,-13.2],[0.7,18.7],[9.6,23.2],[18.6,27.6]],"rittersaal_2_winter":[[-12.1,-101.7],[11.2,-90.0],[34.5,-78.4],[-0.8,-7.2],[7.4,-11.3],[15.5,-15.3]],"rittersaal_3":[[-10.6,-124.3],[14.4,-111.7],[39.4,-99.2]],"rittersaal_3_schaden_1":[[-10.6,-124.3],[14.4,-111.7],[39.4,-99.2]],"rittersaal_3_schaden_1_winter":[[-10.6,-124.3],[14.4,-111.7],[39.4,-99.2]],"rittersaal_3_schaden_2":[[-15.4,-60.7],[10.0,-48.0],[35.4,-35.3]],"rittersaal_3_schaden_2_winter":[[-15.4,-60.7],[10.0,-48.0],[35.4,-35.3]],"rittersaal_3_winter":[[-10.6,-124.3],[14.4,-111.7],[39.4,-99.2]],"rittersaal_hof_1":[[-11.1,-73.2],[5.8,-64.7],[22.6,-56.3]],"rittersaal_hof_1_schaden_1":[[-11.1,-73.2],[5.8,-64.7],[22.6,-56.3]],"rittersaal_hof_1_schaden_1_winter":[[-11.1,-73.2],[5.8,-64.7],[22.6,-56.3]],"rittersaal_hof_1_schaden_2":[[-13.4,-22.9],[4.2,-14.1],[21.7,-5.3]],"rittersaal_hof_1_schaden_2_winter":[[-13.4,-22.9],[4.2,-14.1],[21.7,-5.3]],"rittersaal_hof_1_winter":[[-11.1,-73.2],[5.8,-64.7],[22.6,-56.3]],"rittersaal_hof_2":[[-11.6,-84.2],[6.4,-75.1],[24.4,-66.1]],"rittersaal_hof_2_schaden_1":[[-11.6,-84.2],[6.4,-75.1],[24.4,-66.1]],"rittersaal_hof_2_schaden_1_winter":[[-11.6,-84.2],[6.4,-75.1],[24.4,-66.1]],"rittersaal_hof_2_schaden_2":[[-14.0,-24.8],[4.8,-15.4],[23.6,-6.0]],"rittersaal_hof_2_schaden_2_winter":[[-14.0,-24.8],[4.8,-15.4],[23.6,-6.0]],"rittersaal_hof_2_winter":[[-11.6,-84.2],[6.4,-75.1],[24.4,-66.1]],"rittersaal_hof_3":[[-12.2,-103.8],[6.4,-94.5],[25.0,-85.2]],"rittersaal_hof_3_schaden_1":[[-12.2,-103.8],[6.4,-94.5],[25.0,-85.2]],"rittersaal_hof_3_schaden_1_winter":[[-12.2,-103.8],[6.4,-94.5],[25.0,-85.2]],"rittersaal_hof_3_schaden_2":[[-17.0,-43.7],[2.0,-34.2],[21.0,-24.7]],"rittersaal_hof_3_schaden_2_winter":[[-17.0,-43.7],[2.0,-34.2],[21.0,-24.7]],"rittersaal_hof_3_winter":[[-12.2,-103.8],[6.4,-94.5],[25.0,-85.2]],"schafzucht_1":[[-12.2,-79.7],[0.0,-73.6],[12.2,-67.5]],"schafzucht_1_schaden_1":[[-12.2,-79.7],[0.0,-73.6],[12.2,-67.5]],"schafzucht_1_schaden_1_winter":[[-12.2,-79.7],[0.0,-73.6],[12.2,-67.5]],"schafzucht_1_schaden_2":[[-14.2,-39.3],[-1.6,-33.0],[11.0,-26.7]],"schafzucht_1_schaden_2_winter":[[-14.2,-39.3],[-1.6,-33.0],[11.0,-26.7]],"schafzucht_1_winter":[[-12.2,-79.7],[0.0,-73.6],[12.2,-67.5]],"schafzucht_2":[[-10.9,-84.3],[4.8,-76.4],[20.5,-68.5]],"schafzucht_2_schaden_1":[[-10.9,-84.3],[4.8,-76.4],[20.5,-68.5]],"schafzucht_2_schaden_1_winter":[[-10.9,-84.3],[4.8,-76.4],[20.5,-68.5]],"schafzucht_2_schaden_2":[[-13.2,-41.3],[3.2,-33.1],[19.6,-24.9]],"schafzucht_2_schaden_2_winter":[[-13.2,-41.3],[3.2,-33.1],[19.6,-24.9]],"schafzucht_2_winter":[[-10.9,-84.3],[4.8,-76.4],[20.5,-68.5]],"schafzucht_3":[[-2.1,-85.9],[18.2,-75.7],[38.6,-65.5]],"schafzucht_3_schaden_1":[[-2.1,-85.9],[18.2,-75.7],[38.6,-65.5]],"schafzucht_3_schaden_1_winter":[[-2.1,-85.9],[18.2,-75.7],[38.6,-65.5]],"schafzucht_3_schaden_2":[[-4.3,-45.5],[16.2,-35.2],[36.8,-25.0]],"schafzucht_3_schaden_2_winter":[[-4.3,-45.5],[16.2,-35.2],[36.8,-25.0]],"schafzucht_3_winter":[[-2.1,-85.9],[18.2,-75.7],[38.6,-65.5]],"schmiede_1":[[3.2,-52.4]],"schmiede_1_schaden_1":[[3.2,-52.4]],"schmiede_1_schaden_1_winter":[[3.2,-52.4]],"schmiede_1_schaden_2":[[-8.9,-39.8],[3.2,-33.8],[15.3,-27.7]],"schmiede_1_schaden_2_winter":[[-8.9,-39.8],[3.2,-33.8],[15.3,-27.7]],"schmiede_1_winter":[[3.2,-52.4]],"schmiede_2":[[-9.7,-85.3],[4.8,-78.0],[19.3,-70.7]],"schmiede_2_schaden_1":[[-9.7,-85.3],[4.8,-78.0],[19.3,-70.7]],"schmiede_2_schaden_1_winter":[[-9.7,-85.3],[4.8,-78.0],[19.3,-70.7]],"schmiede_2_schaden_2":[[-10.6,-36.0],[7.0,-27.2],[24.6,-18.4]],"schmiede_2_schaden_2_winter":[[-10.6,-36.0],[7.0,-27.2],[24.6,-18.4]],"schmiede_2_winter":[[-9.7,-85.3],[4.8,-78.0],[19.3,-70.7]],"schmiede_3":[[-9.5,-86.5],[8.0,-77.8],[25.5,-69.1]],"schmiede_3_schaden_1":[[-9.5,-86.5],[8.0,-77.8],[25.5,-69.1]],"schmiede_3_schaden_1_winter":[[-9.5,-86.5],[8.0,-77.8],[25.5,-69.1]],"schmiede_3_schaden_2":[[-11.5,-45.3],[6.4,-36.4],[24.3,-27.4]],"schmiede_3_schaden_2_winter":[[-11.5,-45.3],[6.4,-36.4],[24.3,-27.4]],"schmiede_3_winter":[[-9.5,-86.5],[8.0,-77.8],[25.5,-69.1]],"schmiede_hof_1":[[3.2,-41.2]],"schmiede_hof_1_schaden_1":[[3.2,-41.2]],"schmiede_hof_1_schaden_1_winter":[[3.2,-41.2]],"schmiede_hof_1_schaden_2":[[-7.2,-26.3],[3.2,-21.2],[13.6,-16.0]],"schmiede_hof_1_schaden_2_winter":[[-7.2,-26.3],[3.2,-21.2],[13.6,-16.0]],"schmiede_hof_1_winter":[[3.2,-41.2]],"schmiede_hof_2":[[-8.0,-70.4],[4.8,-64.0],[17.6,-57.6]],"schmiede_hof_2_schaden_1":[[-8.0,-70.4],[4.8,-64.0],[17.6,-57.6]],"schmiede_hof_2_schaden_1_winter":[[-8.0,-70.4],[4.8,-64.0],[17.6,-57.6]],"schmiede_hof_2_schaden_2":[[-8.9,-22.0],[7.0,-14.1],[22.8,-6.2]],"schmiede_hof_2_schaden_2_winter":[[-8.9,-22.0],[7.0,-14.1],[22.8,-6.2]],"schmiede_hof_2_winter":[[-8.0,-70.4],[4.8,-64.0],[17.6,-57.6]],"schmiede_hof_3":[[-7.6,-70.8],[6.4,-63.8],[20.4,-56.8]],"schmiede_hof_3_schaden_1":[[-7.6,-70.8],[6.4,-63.8],[20.4,-56.8]],"schmiede_hof_3_schaden_1_winter":[[-7.6,-70.8],[6.4,-63.8],[20.4,-56.8]],"schmiede_hof_3_schaden_2":[[-9.6,-35.0],[4.8,-27.8],[19.2,-20.6]],"schmiede_hof_3_schaden_2_winter":[[-9.6,-35.0],[4.8,-27.8],[19.2,-20.6]],"schmiede_hof_3_winter":[[-7.6,-70.8],[6.4,-63.8],[20.4,-56.8]],"stall_1":[[1.6,-53.1]],"stall_1_schaden_1":[[1.6,-53.1]],"stall_1_schaden_1_winter":[[1.6,-53.1]],"stall_1_schaden_2":[[-11.7,-41.7],[1.6,-35.1],[14.9,-28.4]],"stall_1_schaden_2_winter":[[-11.7,-41.7],[1.6,-35.1],[14.9,-28.4]],"stall_1_winter":[[1.6,-53.1]],"stall_2":[[-10.3,-87.7],[5.4,-79.9],[21.1,-72.0]],"stall_2_schaden_1":[[-10.3,-87.7],[5.4,-79.9],[21.1,-72.0]],"stall_2_schaden_1_winter":[[-10.3,-87.7],[5.4,-79.9],[21.1,-72.0]],"stall_2_schaden_2":[[-10.3,-40.7],[6.3,-32.4],[23.0,-24.1]],"stall_2_schaden_2_winter":[[-10.3,-40.7],[6.3,-32.4],[23.0,-24.1]],"stall_2_winter":[[-10.3,-87.7],[5.4,-79.9],[21.1,-72.0]],"stall_3":[[-37.8,-64.2],[-19.2,-73.5],[-0.6,-82.8]],"stall_3_schaden_1":[[-37.8,-64.2],[-19.2,-73.5],[-0.6,-82.8]],"stall_3_schaden_1_winter":[[-37.8,-64.2],[-19.2,-73.5],[-0.6,-82.8]],"stall_3_schaden_2":[[-28.5,-41.9],[-17.1,-36.2],[-5.7,-30.5]],"stall_3_schaden_2_winter":[[-28.5,-41.9],[-17.1,-36.2],[-5.7,-30.5]],"stall_3_winter":[[-37.8,-64.2],[-19.2,-73.5],[-0.6,-82.8]],"stall_hof_1":[[6.4,-37.9]],"stall_hof_1_schaden_1":[[6.4,-37.9]],"stall_hof_1_schaden_1_winter":[[6.4,-37.9]],"stall_hof_1_schaden_2":[[-4.5,-29.7],[6.4,-24.3],[17.3,-18.8]],"stall_hof_1_schaden_2_winter":[[-4.5,-29.7],[6.4,-24.3],[17.3,-18.8]],"stall_hof_1_winter":[[6.4,-37.9]],"stall_hof_2":[[-6.4,-67.0],[6.4,-60.6],[19.2,-54.2]],"stall_hof_2_schaden_1":[[-6.4,-67.0],[6.4,-60.6],[19.2,-54.2]],"stall_hof_2_schaden_1_winter":[[-6.4,-67.0],[6.4,-60.6],[19.2,-54.2]],"stall_hof_2_schaden_2":[[-6.4,-23.2],[7.3,-16.4],[21.0,-9.6]],"stall_hof_2_schaden_2_winter":[[-6.4,-23.2],[7.3,-16.4],[21.0,-9.6]],"stall_hof_2_winter":[[-6.4,-67.0],[6.4,-60.6],[19.2,-54.2]],"stall_hof_3":[[-6.0,-68.8],[8.0,-61.8],[22.0,-54.8]],"stall_hof_3_schaden_1":[[-6.0,-68.8],[8.0,-61.8],[22.0,-54.8]],"stall_hof_3_schaden_1_winter":[[-6.0,-68.8],[8.0,-61.8],[22.0,-54.8]],"stall_hof_3_schaden_2":[[-5.9,-31.6],[8.9,-24.2],[23.8,-16.8]],"stall_hof_3_schaden_2_winter":[[-5.9,-31.6],[8.9,-24.2],[23.8,-16.8]],"stall_hof_3_winter":[[-6.0,-68.8],[8.0,-61.8],[22.0,-54.8]],"steinbruch_1":[[9.6,-40.8]],"steinbruch_1_schaden_1":[[9.6,-40.8]],"steinbruch_1_schaden_1_winter":[[9.6,-40.8]],"steinbruch_1_schaden_2":[[-0.4,-51.3],[17.0,-42.6],[34.4,-34.0]],"steinbruch_1_schaden_2_winter":[[-0.4,-51.3],[17.0,-42.6],[34.4,-34.0]],"steinbruch_1_winter":[[9.6,-40.8]],"steinbruch_2":[[14.4,-46.7]],"steinbruch_2_schaden_1":[[14.4,-46.7]],"steinbruch_2_schaden_1_winter":[[14.4,-46.7]],"steinbruch_2_schaden_2":[[3.7,-55.9],[24.5,-45.5],[45.4,-35.1]],"steinbruch_2_schaden_2_winter":[[3.7,-55.9],[24.5,-45.5],[45.4,-35.1]],"steinbruch_2_winter":[[14.4,-46.7]],"steinbruch_3":[[14.4,-55.0]],"steinbruch_3_schaden_1":[[14.4,-55.0]],"steinbruch_3_schaden_1_winter":[[14.4,-55.0]],"steinbruch_3_schaden_2":[[3.0,-66.2],[27.3,-54.1],[51.7,-41.9]],"steinbruch_3_schaden_2_winter":[[3.0,-66.2],[27.3,-54.1],[51.7,-41.9]],"steinbruch_3_winter":[[14.4,-55.0]],"unterkunft_1":[[-3.2,-44.6],[32.0,-31.8],[52.8,-18.4]],"unterkunft_1_schaden_1":[[-3.2,-44.6],[32.0,-31.8],[52.8,-18.4]],"unterkunft_1_schaden_1_winter":[[-3.2,-44.6],[32.0,-31.8],[52.8,-18.4]],"unterkunft_1_schaden_2":[[-11.8,-39.3],[-3.2,-35.0],[5.4,-30.7],[23.4,-28.1],[32.0,-23.8],[40.6,-19.5],[44.2,-9.4],[52.8,-5.1],[61.4,-0.9]],"unterkunft_1_schaden_2_winter":[[-11.8,-39.3],[-3.2,-35.0],[5.4,-30.7],[23.4,-28.1],[32.0,-23.8],[40.6,-19.5],[44.2,-9.4],[52.8,-5.1],[61.4,-0.9]],"unterkunft_1_winter":[[-3.2,-44.6],[32.0,-31.8],[52.8,-18.4]],"unterkunft_2":[[-6.3,-87.1],[17.6,-75.2],[41.5,-63.3]],"unterkunft_2_schaden_1":[[-6.3,-87.1],[17.6,-75.2],[41.5,-63.3]],"unterkunft_2_schaden_1_winter":[[-6.3,-87.1],[17.6,-75.2],[41.5,-63.3]],"unterkunft_2_schaden_2":[[-8.6,-39.0],[16.0,-26.8],[40.6,-14.5]],"unterkunft_2_schaden_2_winter":[[-8.6,-39.0],[16.0,-26.8],[40.6,-14.5]],"unterkunft_2_winter":[[-6.3,-87.1],[17.6,-75.2],[41.5,-63.3]],"unterkunft_3":[[-3.6,-115.7],[20.8,-103.5],[45.2,-91.3]],"unterkunft_3_schaden_1":[[-3.6,-115.7],[20.8,-103.5],[45.2,-91.3]],"unterkunft_3_schaden_1_winter":[[-3.6,-115.7],[20.8,-103.5],[45.2,-91.3]],"unterkunft_3_schaden_2":[[-5.6,-59.9],[19.2,-47.5],[44.0,-35.1]],"unterkunft_3_schaden_2_winter":[[-5.6,-59.9],[19.2,-47.5],[44.0,-35.1]],"unterkunft_3_winter":[[-3.6,-115.7],[20.8,-103.5],[45.2,-91.3]],"unterkunft_hof_1":[[0.0,-30.2],[30.4,-21.6]],"unterkunft_hof_1_schaden_1":[[0.0,-30.2],[30.4,-21.6]],"unterkunft_hof_1_schaden_1_winter":[[0.0,-30.2],[30.4,-21.6]],"unterkunft_hof_1_schaden_2":[[-8.1,-24.8],[0.0,-20.8],[8.1,-16.7],[23.0,-14.6],[30.4,-10.9],[37.8,-7.2]],"unterkunft_hof_1_schaden_2_winter":[[-8.1,-24.8],[0.0,-20.8],[8.1,-16.7],[23.0,-14.6],[30.4,-10.9],[37.8,-7.2]],"unterkunft_hof_1_winter":[[0.0,-30.2],[30.4,-21.6]],"unterkunft_hof_2":[[-7.9,-70.7],[9.6,-62.0],[27.1,-53.3]],"unterkunft_hof_2_schaden_1":[[-7.9,-70.7],[9.6,-62.0],[27.1,-53.3]],"unterkunft_hof_2_schaden_1_winter":[[-7.9,-70.7],[9.6,-62.0],[27.1,-53.3]],"unterkunft_hof_2_schaden_2":[[-10.2,-25.6],[8.0,-16.5],[26.2,-7.5]],"unterkunft_hof_2_schaden_2_winter":[[-10.2,-25.6],[8.0,-16.5],[26.2,-7.5]],"unterkunft_hof_2_winter":[[-7.9,-70.7],[9.6,-62.0],[27.1,-53.3]],"unterkunft_hof_3":[[-6.9,-94.8],[10.6,-86.0],[28.0,-77.3]],"unterkunft_hof_3_schaden_1":[[-6.9,-94.8],[10.6,-86.0],[28.0,-77.3]],"unterkunft_hof_3_schaden_1_winter":[[-6.9,-94.8],[10.6,-86.0],[28.0,-77.3]],"unterkunft_hof_3_schaden_2":[[-8.9,-46.2],[9.0,-37.3],[26.8,-28.4]],"unterkunft_hof_3_schaden_2_winter":[[-8.9,-46.2],[9.0,-37.3],[26.8,-28.4]],"unterkunft_hof_3_winter":[[-6.9,-94.8],[10.6,-86.0],[28.0,-77.3]],"wachturm_1":[[1.6,-45.4]],"wachturm_1_schaden_1":[[1.6,-45.4]],"wachturm_1_schaden_1_winter":[[1.6,-45.4]],"wachturm_1_schaden_2":[[-19.3,-31.4],[-7.2,-25.4],[4.9,-19.3]],"wachturm_1_schaden_2_winter":[[-19.3,-31.4],[-7.2,-25.4],[4.9,-19.3]],"wachturm_1_winter":[[1.6,-45.4]],"wachturm_2":[[1.6,-50.4]],"wachturm_2_schaden_1":[[1.6,-50.4]],"wachturm_2_schaden_1_winter":[[1.6,-50.4]],"wachturm_2_schaden_2":[[-16.5,-33.6],[-3.5,-27.1],[9.5,-20.6]],"wachturm_2_schaden_2_winter":[[-16.5,-33.6],[-3.5,-27.1],[9.5,-20.6]],"wachturm_2_winter":[[1.6,-50.4]],"wachturm_3":[[1.6,-68.7]],"wachturm_3_schaden_1":[[1.6,-68.7]],"wachturm_3_schaden_1_winter":[[1.6,-68.7]],"wachturm_3_schaden_2":[[-9.2,-63.2],[1.6,-57.8],[12.4,-52.4]],"wachturm_3_schaden_2_winter":[[-9.2,-63.2],[1.6,-57.8],[12.4,-52.4]],"wachturm_3_winter":[[1.6,-68.7]],"wachturm_hof_1":[[0.0,-39.8]],"wachturm_hof_1_schaden_1":[[0.0,-39.8]],"wachturm_hof_1_schaden_1_winter":[[0.0,-39.8]],"wachturm_hof_1_schaden_2":[[-20.9,-27.2],[-8.8,-21.2],[3.3,-15.1]],"wachturm_hof_1_schaden_2_winter":[[-20.9,-27.2],[-8.8,-21.2],[3.3,-15.1]],"wachturm_hof_1_winter":[[0.0,-39.8]],"wachturm_hof_2":[[0.0,-44.8]],"wachturm_hof_2_schaden_1":[[0.0,-44.8]],"wachturm_hof_2_schaden_1_winter":[[0.0,-44.8]],"wachturm_hof_2_schaden_2":[[-18.1,-27.9],[-5.1,-21.4],[7.9,-14.9]],"wachturm_hof_2_schaden_2_winter":[[-18.1,-27.9],[-5.1,-21.4],[7.9,-14.9]],"wachturm_hof_2_winter":[[0.0,-44.8]],"wachturm_hof_3":[[0.0,-63.1]],"wachturm_hof_3_schaden_1":[[0.0,-63.1]],"wachturm_hof_3_schaden_1_winter":[[0.0,-63.1]],"wachturm_hof_3_schaden_2":[[-10.8,-56.6],[0.0,-51.2],[10.8,-45.9]],"wachturm_hof_3_schaden_2_winter":[[-10.8,-56.6],[0.0,-51.2],[10.8,-45.9]],"wachturm_hof_3_winter":[[0.0,-63.1]]};
const eigenGroup = (n) => n.replace(/_(schaden_\d|winter|fruehling|herbst)/g, '').replace(/_\d$/, '');
// Bild eines Platzes wählen und anfordern: Schnee, Jahreszeit der Felder, Schaden. Noch nicht geladen: null (der Platz
// wird gezeichnet wie bisher, bis das Bild da ist; dann baut onArt die Burg neu)
function eigenCands(base, dmg = 0) {
  const se = objSeason(), d = dmg ? `_schaden_${dmg}` : '', cands = [];
  if (se === 3) cands.push(`${base}${d}_winter`);
  if (!dmg && base.startsWith('felder')) { if (se === 0) cands.push(`${base}_fruehling`); if (se === 2 || se === 4) cands.push(`${base}_herbst`); }
  cands.push(`${base}${d}`);
  return cands;
}
// request = false: nur nachsehen, ob das Bild schon da ist, ohne es anzufordern (Burgen weit weg)
function eigenPick(base, dmg = 0, request = true) {
  const n = eigenCands(base, dmg).find((x) => artKnown(`eigen_${x}`));
  if (!n) return null;
  const id = `eigen_${n}`, q = EIGEN_P5[n], sz = EIGEN_SIZE[eigenGroup(n)];
  if (!q && !sz) return null;
  if (!P5[id]) { if (q) P5[id] = q; else { const size = sz[0] === 640 ? 2 : 3; P5[id] = [sz[0] / 8, (sz[1] - 32) / 4 - size * 16, 1 / 3]; } }
  return (request ? wantArt(id) : ART[id]) ? id : null;
}
// Lädt das gemalte Bild noch? Dann bleibt der Platz kurz leer, statt erst den Platzhalter und dann das Bild zu zeigen.
function eigenWaiting(base, dmg = 0) {
  const n = base && eigenCands(base, dmg).find((x) => artKnown(`eigen_${x}`));
  return !!n && artPending(`eigen_${n}`);
}
// Kommt das Bild nicht rechtzeitig, die Teile noch einmal aufbauen (dann mit Platzhalter)
let rebuildTimer = null;
function rebuildLater() {
  if (rebuildTimer) return;
  rebuildTimer = setTimeout(() => { rebuildTimer = null; G.castleDirty = true; G.staticDirty = true; }, ART_PENDING_MS + 300);
}
// Ein Platzbild malen; Abgebranntes raucht noch an den Feuerstellen, nachts brennt Licht in bewohnten Gebäuden
const EIGEN_LIT = { halle: 1, kaserne: 1, schmiede: 1, hospiz: 1, kapelle: 0.6, markt: 0.5 };
function drawEigen(c, sid, p, id, dmg, col = playerColor()) {
  if (!p5(c, sid, p.x, p.y, 1, false, col)) return;
  if (dmg === 2) {
    const fp = EIGEN_FEUER[sid.replace(/^eigen_/, '').replace(/_winter$/, '')];
    if (fp && Math.random() < 0.05) { const q = fp[Math.floor(Math.random() * fp.length)], g = P(p.x, p.y, 0); smokeEmit(g[0] + q[0], g[1] + q[1], 0.3); }
  } else if (!dmg && EIGEN_LIT[id] && darkness() > 0.2) addLight(p.x, p.y + 0.3, 12, 28, EIGEN_LIT[id]);
}
// Bewegtes auf einem Blender-Platz, an den Stellen, die tools/eigen_baukasten.py mitliefert (castle.js, EIGEN_PLATZ):
// Schmied am Amboss, Soldaten an den Übungspfählen, Pferde in der Koppel, Priester an der Kirchentür, Mönch im
// Kräutergarten, Händler an den Ständen, Holzfäller am Hackklotz und an der Säge, Steinbrecher an der Wand, Steinmetz an
// der Bank, Bauer im Acker, Hirte bei den Pferchen, Schütze oben auf dem Wachturm (dahinter die Brüstung als eigenes
// Bild, sid + '_vorn'). Gezeichnet knapp nach dem Platzbild, die Stellen liegen frei; die Werkleute stehen seitlich am
// Werkstück und schauen darauf (dir), damit Hammer, Axt und Schwert dort treffen.
function addCastleActors(add, id, L, p, dmg, sid = null, col = playerColor()) {
  if (dmg) return;
  const pl = eigenPlatz(id, L, p);
  if (!pl) return;
  const S = (k) => (pl.s[k] || []).map(([x, y, z]) => ({ x: p.x + x, y: p.y + y, z }));
  const d0 = p.x + p.y + 0.02;
  let n = 0;
  // Zeichnen mit eigener Tiefe (mindestens knapp hinter der Platzmitte), an beliebiger Stelle
  const at = (x, y, f, dd = 0) => { const d = Math.max(x + y, d0 + (n++) * 0.002 + dd); add(d - y, y, f); };
  const wk = (x, y, tool, ph, o) => at(x, y, (c) => drawWorker(c, x, y, tool, ph, o));
  switch (id) {
    case 'schmiede':
      S('amboss').forEach((a, k) => {
        const x = a.x + 0.13, y = a.y - 0.13;
        at(x, y, (c) => { const s2 = drawWorker(c, x, y, 'hammer', k * 1.7, { apron: true, col: k ? '#6a5a45' : '#7a6a55', speed: 4 + k * 0.5, dir: [-1, 1] }); drawSparks(c, a.x, a.y, 9, s2); });
        at(a.x, a.y, () => { if (darkness() > 0.1) addLight(a.x, a.y, 8, 30, 1); });
      });
      break;
    case 'kaserne':
      S('pfahl').forEach((q, k) => wk(q.x + 0.13, q.y - 0.13, 'schwert', k * 2.5, { col: '#4d74ad', hat: '#9aa1a6', speed: 6, role: 'soldat', dir: [-1, 1] }));
      break;
    case 'stall':
      for (const [dx, dy, w, h] of pl.p) addPaddockHorses(add, { x: p.x + dx, y: p.y + dy }, w, h, Math.min(3, L), at);
      break;
    case 'kapelle':
      S('tuer').forEach((q) => wk(q.x, q.y, null, 0.8, { col: '#2e2a26', hat: '#2e2a26', speed: 1.1, role: 'priester', act: 'segnen' }));
      break;
    case 'hospiz':
      S('moench').forEach((q) => wk(q.x, q.y, null, 0.8, { col: '#6a5240', hat: '#e8e0cc', speed: 1.2, role: 'moench', act: 'segnen' }));
      break;
    case 'markt':
      S('haendler').forEach((q, k) => wk(q.x, q.y, null, k, { col: ['#a33b32', '#3d6fa3', '#5f7a3a'][k % 3], speed: 1, role: 'buerger', act: 'verkaufen' }));
      break;
    case 'holzfaeller':
      S('hackklotz').forEach((q) => wk(q.x + 0.13, q.y - 0.13, 'axt', 0.7, { col: '#5f7a3a', speed: 3.5, dir: [-1, 1] }));
      S('saege').forEach((q) => wk(q.x + 0.05, q.y + 0.27, 'saege', 1.9, { col: '#6a5a3a', speed: 2.6, dir: [0, -1] }));
      S('grube').forEach((q) => wk(q.x + 0.2, q.y + 0.27, 'saege', 1.3, { col: '#7a5a3a', speed: 2.6, dir: [0, -1] }));
      break;
    case 'steinbruch':
      S('wand').forEach((q) => wk(q.x, q.y, 'hacke', 0.3, { col: '#8a7a64', speed: 3.6, sound: 'stein', dir: [-1, -1] }));
      S('bank').forEach((q) => wk(q.x, q.y, 'hammer', 1.4, { col: '#6e6458', speed: 4, sound: 'meissel', dir: [0.45, -1] }));
      break;
    case 'felder':
      if (seasonIndex() < 3) S('bauer').forEach((q) => wk(q.x, q.y, 'hacke', p.x * 1.3, { col: '#8a7a55', hat: '#c9b06a', speed: 2.2 }));
      break;
    case 'schafzucht':
      S('hirte').forEach((q) => wk(q.x, q.y, null, 1.7, { col: '#7d6a55', hat: '#5a4a35', speed: 0.8, role: 'hirte', staff: true }));
      break;
    case 'hafen': {
      // Fischerboote rudern vor dem Steg hin und her; ab Stufe 2 liegt ab und zu eine Handelskogge am Kai (castle.js)
      const [wx, wy] = { xp: [1, 0], xm: [-1, 0], yp: [0, 1], ym: [0, -1] }[p.water] || [0, 1];
      S('boot').forEach((q, k) => {
        const ph = k * 2.1 + p.x;
        at(q.x, q.y, (c) => {
          // Auf und ab vor dem Steg, quer zur Ausfahrt, mit Pausen beim Netz
          const t = G.time * 0.12 + ph, s1 = Math.sin(t), off = s1 * 0.9, out = 0.4 + 0.35 * Math.sin(t * 0.7 + k);
          const bx = q.x + wx * out - wy * off, by = q.y + wy * out + wx * off;
          if (tileAt(G.world, bx, by) !== T.WATER) return;
          drawFishingBoat(c, bx, by, Math.cos(t) >= 0 ? [-wy, wx] : [wy, -wx], ph, seeGegendBei(p.x, p.y), col);
        }, 0.4);
      });
      const cog = L >= 2 && harborCog(), [kq] = S('kogge');
      if (cog && kq) at(kq.x, kq.y, (c) => drawShip(c, { x: kq.x, y: kq.y, dir: Math.atan2(wy, wx) - Math.PI / 2, sc: 0.85, art: 'handel', gg: seeGegendBei(p.x, p.y), color: col }), 0.45);
      break;
    }
    case 'wehr': {
      // Der Schütze steht auf der Plattform hinter der Brüstung (vorderes Bild darüber), nachts brennt der Feuerkorb
      const [o] = S('oben'), [f] = S('feuer');
      if (o) at(o.x, o.y, (c) => drawWorker(c, o.x, o.y, L >= 2 ? 'armbrust' : 'kurzbogen', p.x, { z: o.z, col: '#4d74ad', hat: '#9aa1a6', speed: 0.5, role: 'wache', dir: [1, 0.35] }), 0.01);
      const vid = sid && `${sid}_vorn`;
      if (vid && !P5[vid] && EIGEN_P5[vid.slice(6)]) P5[vid] = EIGEN_P5[vid.slice(6)];
      if (vid && P5[vid] && artKnown(vid)) at(p.x, p.y, (c) => p5(c, vid, p.x, p.y, 1, false, col), 0.02);
      if (f) at(f.x, f.y, (c) => { if (darkness() > 0.15) drawFlame(c, f.x, f.y, f.z); }, 0.03);
      break;
    }
    default: break;
  }
}
// Fischerboot: kleiner Rumpf, ein Fischer am Ruder, das Netz hängt über Bord. d: Fahrtrichtung (Spiel)
function drawFishingBoat(c, x, y, d, ph, g = null, col = null) {
  const [ux, uy] = d, vx = -uy, vy = ux, bob = Math.sin(G.time * 1.6 + ph) * 0.8;
  // Fischerboot der Seegegend (Schiffe aus dem Blender-Baukasten)
  const fn = g && schiffName(g, 'fischer', dirIndex(ux, uy));
  if (fn && drawSchiff(c, fn, x, y, ux, uy, 0.8, col || '#a8382c', bob)) return;
  const sid = staettePick(`fischerboot_d${dirIndex(ux, uy)}`);
  if (sid) { const w0 = P(x, y, 0); c.fillStyle = 'rgba(235,245,250,0.28)'; c.beginPath(); c.ellipse(w0[0], w0[1] + 1, 15, 4.5, 0, 0, Math.PI * 2); c.fill(); if (p5(c, sid, x, y, 1, false, null, bob)) return; }
  const at = (a, w, z) => P(x + ux * a + vx * w, y + uy * a + vy * w, z + bob);
  const w0 = P(x, y, 0);
  c.fillStyle = 'rgba(235,245,250,0.28)'; c.beginPath(); c.ellipse(w0[0], w0[1] + 1, 15, 4.5, 0, 0, Math.PI * 2); c.fill();
  const low = [at(0.42, 0, 0), at(0.2, 0.13, 0), at(-0.3, 0.13, 0), at(-0.4, 0, 0), at(-0.3, -0.13, 0), at(0.2, -0.13, 0)];
  const top = [at(0.5, 0, 4.5), at(0.22, 0.17, 3.2), at(-0.32, 0.17, 3.2), at(-0.48, 0, 4.2), at(-0.32, -0.17, 3.2), at(0.22, -0.17, 3.2)];
  poly(c, hull(low.concat(top)), '#5a3d26');
  poly(c, top, '#8a6440');
  c.strokeStyle = 'rgba(40,25,12,0.6)'; c.lineWidth = 0.8; c.beginPath(); top.forEach((q, k) => (k ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); c.stroke();
  // Fischer (sitzend) und Ruder
  const f = at(-0.1, 0, 3.5);
  c.fillStyle = '#6b5a44'; c.fillRect(f[0] - 2.2, f[1] - 7, 4.4, 7);
  c.fillStyle = '#e0b48c'; c.beginPath(); c.arc(f[0], f[1] - 8.8, 2, 0, Math.PI * 2); c.fill();
  const r = Math.sin(G.time * 2.2 + ph) * 0.12, oa = at(-0.1 + r, 0.42, 0.5), ob = at(-0.1 + r, -0.42, 0.5);
  c.strokeStyle = '#4a3322'; c.lineWidth = 1.1; c.beginPath(); c.moveTo(oa[0], oa[1]); c.lineTo(f[0], f[1] - 4); c.lineTo(ob[0], ob[1]); c.stroke();
  // Netz achtern im Wasser
  const n = at(-0.52, 0, 0.2); c.strokeStyle = 'rgba(210,200,170,0.7)'; c.lineWidth = 0.6;
  c.beginPath(); for (let k = 0; k < 4; k++) { c.moveTo(n[0] - 4 + k * 2.5, n[1] - 1); c.lineTo(n[0] - 3 + k * 2.5, n[1] + 2); } c.stroke();
}
// Flamme im Feuerkorb (der Korb ist Teil des Bildes)
function drawFlame(c, x, y, z) {
  const [px, py] = P(x, y, z);
  const f = 1 + Math.sin(G.time * 12 + x) * 0.2;
  c.fillStyle = '#e8762a'; c.beginPath(); c.moveTo(px - 3, py); c.quadraticCurveTo(px, py - 11 * f, px + 3, py); c.fill();
  c.fillStyle = '#ffd25a'; c.beginPath(); c.moveTo(px - 1.5, py); c.quadraticCurveTo(px, py - 7 * f, px + 1.5, py); c.fill();
  addLight(x, y, z + 4, 34, 1);
}

// Hof einer Burg mit eigenem Grundriss (world.js planCastle): Rittersaal, Kapelle und Stall, Schmiede oder Unterkunft auf
// 2×2-Plätzen vor dem Bergfried, als Hof-Bilder des Burgbaus (eigen_*_hof_<stufe>), dazu der Brunnen
const CP_ID = { rittersaal: 'halle', kapelle: 'kapelle', stall: 'stall', schmiede: 'schmiede', unterkunft: 'kaserne' };
function castleYardParts(site, P, level, col, add) {
  const tx = Math.floor(site.x), ty = Math.floor(site.y), L = Math.min(3, Math.max(1, level));
  const near = Math.hypot(site.x - G.s.player.x, site.y - G.s.player.y) < NEAR_BOGEN;
  for (const b of P.inner) {
    const id = CP_ID[b.n], p = { x: tx + b.x0 + 1, y: ty + b.y0 + 1, size: 2 };
    // Außerhalb der britischen Inseln Hofgebäude nach Landesart statt der englischen Burgbauten (Stroh, Holz)
    const yh = id && yardHouse(site, id, p);
    if (yh) { if (yh.pending) rebuildLater(); else add(p.x, p.y, (c) => drawHouse(c, yh)); continue; }
    const base = id && eigenBase(id, L, p), sid = base && eigenPick(base, 0, near);
    if (sid) { add(p.x, p.y, (c) => drawEigen(c, sid, p, id, 0, col)); addCastleActors(add, id, L, p, 0, sid, col); }
    else if (base && eigenWaiting(base)) rebuildLater();
    else if (id) addCastleBuilding(add, id, L, p, site);
  }
  if (P.well) { const w = { x: tx + P.well[0] + 0.5, y: ty + P.well[1] + 0.5 }; add(w.x, w.y, (c) => drawWell(c, w)); }
}
// Hofgebäude einer Burg nach Landesart (seit 0.8.39): Rittersaal als Steinhaus, Unterkunft als Stadthaus, Stall als
// Scheune, Schmiede mit Esse; die Kapelle bleibt der Burgbau. In England, Wales, Schottland und Irland bleiben die
// Burgbauten (sie sind dort zu Hause), ebenso mit den alten Häusern (Optionen).
const YARD_BRIT = new Set(['england', 'wales', 'schottland', 'irland']);
function yardHouse(site, id, p) {
  if (id === 'kapelle' || houseStyle() !== 'neu') return null;
  site._yard = site._yard || {};
  const k = `${id}|${p.x}|${p.y}`;
  if (site._yard[k] === undefined) {
    const r = kitRegion({ x: p.x, y: p.y, site: site.id });
    let key = null;
    if (r && !YARD_BRIT.has(r) && KIT_LISTEN[r]) {
      const Lr = KIT_LISTEN[r];
      const typ = id === 'halle' ? KIT_STEIN[r] || Lr.stadt[0] : id === 'kaserne' ? Lr.stadt[0] : id === 'stall' ? Lr.scheune[0] : id === 'schmiede' ? 'schmiede' : null;
      if (typ && KIT[`${r}_${typ}`]) key = `${r}_${typ}`;
    }
    const big = id === 'halle';
    site._yard[k] = key && { kind: 'house', x: p.x, y: p.y, wx: big ? 1.8 : 1.5, wy: big ? 1.45 : 1.2, h: 20, rh: 12, wall: 'stone', roof: 'tile', lit: id !== 'stall', site: site.id, kit: key, yard: true };
  }
  const b = site._yard[k];
  if (!b) return null;
  return kitWait(b.kit) ? { pending: true } : b;
}
function castleYardBases(site, level) {
  const P = castlePlanOf(site), tx = Math.floor(site.x), ty = Math.floor(site.y), L = Math.min(3, Math.max(1, level || 1));
  return P ? P.inner.map((b) => CP_ID[b.n] && eigenBase(CP_ID[b.n], L, { x: tx + b.x0 + 1, y: ty + b.y0 + 1, size: 2 })).filter(Boolean) : [];
}

// Mehrspieler: Burg eines Mitspielers (castle.js, peerCastle), mit seinen Gebäuden auf seinen Bauplätzen, in seiner
// Farbe, dazu seine Baustelle. Mauern und Bergfried zeichnet castlePieces nach seiner Burgstufe und Burgart.
function peerCastleParts(s) {
  const b = peerCastle(s);
  if (!b) return [];
  const parts = [], z0 = groundZ(G.world, s.x, s.y), col = siteColor(s) || '#8a8070';
  const add = (x, y, f) => parts.push({ x, y, d: x + y, z: z0, f });
  const addFlat = (x, y, f) => parts.push({ x, y, d: x + y - 0.5, z: z0, f });
  const lay = peerLayout(s, b), con = b.c;
  const near = Math.hypot(s.x - G.s.player.x, s.y - G.s.player.y) < NEAR_BOGEN;
  lay.forEach((p, i) => {
    const q = (b.p || [])[i], building = con && con[0] !== 'burg' && con[1] === i;
    if (!q && !building) return;
    const bid = q ? q[0] : con[0], L = q ? q[1] : 0, dmg = q && q[2] ? 2 : 0;
    if (!BUILDINGS[bid]) return;
    const base = eigenBase(bid, L, p), sid = base && eigenPick(base, dmg, near);
    if (L && sid) { add(p.x, p.y, (c) => drawEigen(c, sid, p, bid, dmg, col)); addCastleActors(add, bid, L, p, dmg, sid, col); }
    else if (L && eigenWaiting(base, dmg)) rebuildLater();
    else if (L) { addCastleBuilding(add, bid, L, p, s); addNewCastleBuilding(add, addFlat, bid, L, p, s); }
    if (dmg && !sid) addBurnt(add, p);
    if (building) {
      const hof = p.size < 3 ? '_hof' : '', bs = !L && bid !== 'wehr' ? [1, 2, 3].map((k) => eigenPick(`baustelle${hof}_${k}`, 0, near)) : [];
      const prog = () => Math.max(0, Math.min(1, (G.s.day - (con[3] - con[4]) + G.s.time / DAY_LEN) / con[4]));
      const pl = L && eigenPlatz(bid, L, p), r = pl && pl.r && pl.r[0];
      if (bs.length && bs.every(Boolean)) add(p.x, p.y, (c) => { const pr = prog(); p5(c, bs[pr < 1 / 3 ? 0 : pr < 2 / 3 ? 1 : 2], p.x, p.y, 1, false, col); });
      else if (r) addGeruest(add, p.x + r[0] - r[2] / 2, p.y + r[1] - r[3] / 2, p.x + r[0] + r[2] / 2, p.y + r[1] + r[3] / 2, 50);
      else add(p.x, p.y, (c) => drawScaffold(c, p.x, p.y, p.size * 0.7, p.size * 0.7, 30));
      add(p.x + p.size * 0.4 + 0.4, p.y + p.size * 0.4, (c) => drawWorker(c, p.x + p.size * 0.4 + 0.4, p.y + p.size * 0.4, 'hammer', 0.5, { col: '#8a6e4b', flip: true, speed: 4.5 }));
    }
  });
  if (con && con[0] === 'burg') {
    addAusbauGerueste(add, s, s.ringR || 4, con[2], peerConBild(con), 1 / peerConSchritte(con));
    add(s.x + 1.2, s.y + 1.4, (c) => { const id = eigenLoose('steinquader_3'); if (id) p5(c, id, s.x + 1.2, s.y + 1.4); else drawStones(c, s.x + 1.2, s.y + 1.4, 6); });
  }
  return parts;
}

// ---------------------------------------------------------------- Bildbögen vorausladen und freigeben
// Die Bögen aus Paket 6 brauchen entpackt viel Speicher (alle zusammen rund 500 MB). Geladen werden die der eigenen
// Burg (auch das Gebäude, das gerade gebaut wird) und die der Mitspieler in deiner Nähe, bevor du ankommst.
// Burgen weit weg geben ihre Bögen wieder frei; kommst du zurück, werden sie neu geladen.
const NEAR_BOGEN = 90, FAR_BOGEN = 170;
let prefetchT = 0;
export function prefetchArt(dt) {
  prefetchT -= dt;
  if (prefetchT > 0 || !G.world || !G.s) return;
  prefetchT = 1.5;
  // Immer behalten: Baustellen, Turmbau, Gerüstfelder und die losen Baustoffe (Steinquader, Bauholz an jeder Reparaturstelle). Gibt
  // man den kleinen Bogen frei, wird er beim nächsten Gerüst neu geladen, und bis dahin liegen dort Platzhalter-Steine.
  const W = G.world, pl = G.s.player, keep = new Set(['eigenbogen_baustelle_1', 'eigenbogen_baustelle_2', 'eigenbogen_baustelle_3', 'eigenbogen_baustelle_hof_1', 'eigenbogen_baustelle_hof_2', 'eigenbogen_baustelle_hof_3', 'eigenbogen_lose', 'eigenbogen_turmbau']);
  preloadRepairArt();
  const take = (base, dmg, request) => {
    if (!base) return;
    const n = eigenCands(base, dmg).find((x) => artKnown(`eigen_${x}`));
    if (!n) return;
    const id = `eigen_${n}`, sh = sheetOf(id);
    if (sh) keep.add(sh);
    if (request) eigenPick(base, dmg, true);
  };
  // Eigene Burg: alles, was steht, und das Gebäude, das gerade entsteht
  const plots = castlePlots(), lay = castleLayout(), con = G.s.castle.construction;
  plots.forEach((b, i) => { if (b && lay[i]) take(eigenBase(b.id, b.lv, lay[i]), b.dmg ? 2 : 0, true); });
  if (con && con.plot !== undefined && lay[con.plot] && BUILDINGS[con.id]) take(eigenBase(con.id, con.level, lay[con.plot]), 0, true);
  // Burgen der Mitspieler
  for (const s of W.sites) {
    const b = s.mpHome === 'peer' && peerCastle(s);
    if (!b) continue;
    const d = Math.hypot(s.x - pl.x, s.y - pl.y);
    if (d > FAR_BOGEN) continue;
    const lay = peerLayout(s, b);
    (b.p || []).forEach((q, i) => { if (q && lay[i] && BUILDINGS[q[0]]) take(eigenBase(q[0], q[1], lay[i]), q[2] ? 2 : 0, d < NEAR_BOGEN); });
  }
  // Burgen mit eigenem Grundriss: die Gebäude im Hof
  for (const s of W.sites) {
    if (s.type !== 'burg' || !(s.castleLevel >= 1) || !castlePlanOf(s)) continue;
    const d = Math.hypot(s.x - pl.x, s.y - pl.y);
    if (d <= FAR_BOGEN) for (const base of castleYardBases(s, s.castleLevel)) take(base, 0, d < NEAR_BOGEN);
  }
  let freed = false;
  for (const sh of loadedSheets('eigenbogen_')) {
    if (keep.has(sh)) continue;
    for (const id of releaseSheet(sh)) for (const k of [...spriteCache.keys()]) if (k.startsWith(`${id}|`)) spriteCache.delete(k);
    freed = true;
  }
  // Regionale Burgen und Stadtmauern: die Bögen einer Bauweise nur behalten, solange eine Burg oder Stadtmauer dieser
  // Bauweise in mittlerer Entfernung steht (wer quer durch Europa reitet, hätte sonst alle Bögen entpackt im Speicher)
  const stile = new Set();
  for (const s of W.sites) {
    if (!(s.type === 'burg' || s.cityWall || s.type === 'spieler' || s.mpHome) || Math.hypot(s.x - pl.x, s.y - pl.y) > FAR_BOGEN) continue;
    const st = burgStil(s);
    if (st) stile.add(st);
  }
  for (const sh of loadedSheets('bsbogen_')) {
    if (stile.has(sh.slice(8).split('_')[0])) continue;
    for (const id of releaseSheet(sh)) for (const k of [...spriteCache.keys()]) if (k.startsWith(`${id}|`)) spriteCache.delete(k);
    freed = true;
  }
  if (freed) G.staticDirty = true;
}

// Reihenfolge beim Burgausbau, 0 … 1: vom Tor (vorn) aus rundherum; Hof und Bergfried kommen im letzten Schritt (0,9)
function ausbauFolge(s, R, p) {
  const dx = p.x - s.x, dy = p.y - s.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < R - 1.3) return 0.9;
  const a = Math.atan2(dy, dx) - (Math.PI / 2 - 0.2), T2 = Math.PI * 2;
  return (((a % T2) + T2) % T2) / T2;
}
// Teile einer Burg im Ausbau: was schon gebaut ist (Folge < pr), aus der neuen Stufe, der Rest noch aus der alten
function burgTeile(s, alt, neu, col, R, pr) {
  if (pr >= 1 || alt === neu) return castlePieces(s, neu, col, R);
  return [...castlePieces(s, alt, col, R).filter((p) => ausbauFolge(s, R, p) >= pr), ...castlePieces(s, neu, col, R).filter((p) => ausbauFolge(s, R, p) < pr)];
}
// Gerüste am Stück des laufenden Bauschritts (Breite w), zwei Bauleute davor; ab der Steinburg ein Gerüst am Bergfried,
// das mit dem Bau höher wird
function addAusbauGerueste(add, s, R, level, pr, w) {
  const ring = holzRing(s, R), h = level <= 1 ? 30 : 50;
  const akt = ring.filter((p) => { const f = ausbauFolge(s, R, p); return f < pr && f >= pr - w - 1e-6; });
  for (const p of akt) add(p.x, p.y, (c) => {
    if (!p.tower && !p.gate && (p.along === 'x' ? drawGeruest(c, p.x - 0.5, p.y - 0.12, p.x + 0.5, p.y + 0.12, h, 'x') : drawGeruest(c, p.x - 0.12, p.y - 0.5, p.x + 0.12, p.y + 0.5, h, 'y'))) return;
    drawScaffold(c, p.x, p.y, 1.05, 1.05, h + (p.tower ? 12 : 0));
  }, p.tower ? 0.4 : p.gate ? 0.3 : 0);
  const m = akt[Math.floor(akt.length / 2)];
  if (m) {
    const d = Math.hypot(m.x - s.x, m.y - s.y) || 1, ux = (m.x - s.x) / d, uy = (m.y - s.y) / d;
    for (let k = 0; k < 2; k++) {
      const wx = m.x + ux * (1.0 + 0.5 * k) - uy * (k ? 0.7 : -0.3), wy = m.y + uy * (1.0 + 0.5 * k) + ux * (k ? 0.7 : -0.3);
      add(wx, wy, (c) => drawWorker(c, wx, wy, k ? 'axt' : 'hammer', k * 1.3, { col: k ? '#6f7a55' : '#8a6e4b', flip: ux < 0, speed: 4.5 }));
    }
    const qx = m.x + ux * 1.9, qy = m.y + uy * 1.9;
    add(qx, qy, (c) => { const id = eigenLoose(level <= 1 ? 'bauholz_2' : 'steinquader_2'); if (id) p5(c, id, qx, qy); else if (level <= 1) drawLogs(c, qx, qy, 4); else drawStones(c, qx, qy, 5); });
  }
  if (level >= 2) {
    const kh = Math.round(60 + 40 * pr);
    if (eigenLoose('geruest_x_h')) addGeruest(add, s.x - 2.6, s.y - 2.6, s.x + 0.4, s.y + 0.4, kh);
    else add(s.x - 1.1, s.y - 1.1, (c) => drawScaffold(c, s.x - 1.1, s.y - 1.1, 3.0, 3.0, kh));
  }
}

function buildPlayerCastle() {
  const s = castleSite();
  if (!s) return [];
  const C = G.s.castle;
  // Die Grafschaftsburg (Mehrspieler) steht mit Mauern und Bergfried schon in der Welt (castlePieces bei den festen
  // Teilen, nach ihrer Stufe und ihrem Mauerring); hier kommen Bauplätze, Gebäude und Baustellen dazu
  const seat = s.type !== 'spieler';
  const parts = seat ? [] : C.construction && C.construction.id === 'burg' ? burgTeile(s, C.level, C.construction.level, playerColor(), ringR(), conBild()) : castlePieces(s, C.level, playerColor(), ringR());
  // Äußerer Ring (Vorburg): Palisade oder Festungsring aus denselben Bausteinen, ohne Bergfried
  if (!seat && C.outer) parts.push(...castlePieces(s, C.outer >= 2 ? 2 : 1, playerColor(), outerR(), { ringOnly: true }));
  const z0 = groundZ(G.world, s.x, s.y);
  const add = (x, y, f) => parts.push({ x, y, d: x + y, z: z0, f });
  // Flache Dinge (Äcker, hintere Zäune) liegen unter allem, was auf ihnen steht
  const addFlat = (x, y, f) => parts.push({ x, y, d: x + y - 0.5, z: z0, f });
  const con = C.construction;
  const R = ringR();
  castleAnchors = [{ id: 'burg', castle: true, x: s.x - 1, y: s.y - 1, h: 90, label: `Burg ${homeName()} · ${BUILDINGS.burg.levels[C.level].name}${con && con.id === 'burg' ? ' (Ausbau läuft)' : con && con.id === 'umbau' ? ` (Umbau zur ${CASTLE_TYPES[con.type].name})` : ''}` }];
  // Bauplätze: belegt, frei oder im Bau; abgebrannte Gebäude mit Ruß und Rauch
  const plots = castlePlots(), lay = castleLayout();
  lay.forEach((p, i) => {
    const b = plots[i], building = con && con.plot === i;
    const where = p.inner ? 'im Hof' : 'vor der Mauer';
    const signAt = { x: p.x - p.size / 2 + 0.1, y: p.y + p.size / 2 - 0.1 };
    if (!b && !building) {
      // Freier Platz: nur das Bauschild in der Mitte (ohne Pflöcke und Schnur)
      add(p.x, p.y, (c) => drawSign(c, p.x, p.y, 'frei', true));
      castleAnchors.push({ id: 'plot', plot: i, castle: true, x: p.x, y: p.y, h: 18, label: `Freier Bauplatz ${where}` });
      return;
    }
    const id = b ? b.id : con.id, L = b ? b.lv : 0;
    // Gemalt (Paket 6): Stufe, Schaden (wird ausgebessert: halb, sonst abgebrannt), Winter, Jahreszeit der Felder
    const dmg = b && b.dmg ? (building && con.repair ? 1 : 2) : 0, base = eigenBase(id, L, p), sid = base && eigenPick(base, dmg);
    if (L && sid) { add(p.x, p.y, (c) => drawEigen(c, sid, p, id, dmg)); addCastleActors(add, id, L, p, dmg, sid); }
    else if (L && eigenWaiting(base, dmg)) rebuildLater();
    else if (L) { addCastleBuilding(add, id, L, p, s); addNewCastleBuilding(add, addFlat, id, L, p, s); }
    if (b && b.dmg && !sid) addBurnt(add, p);
    if (building) addConstruction(add, id, p, L);
    const sp = building && !L && eigenStellen(`baustelle${p.size < 3 ? '_hof' : ''}_1`), sq = sp && sp.s.schild && sp.s.schild[0];
    if (sq) { signAt.x = p.x + sq[0]; signAt.y = p.y + sq[1]; }
    if (id !== 'wehr') add(signAt.x, signAt.y, (c) => drawSign(c, signAt.x, signAt.y, id, false));
    const state = building ? (con.repair ? ' (wird ausgebessert)' : ` (Ausbau auf Stufe ${con.level} läuft)`) : b && b.dmg ? ' (abgebrannt)' : '';
    castleAnchors.push({ id: 'plot', plot: i, bid: id, castle: true, x: p.x, y: p.y, h: id === 'wehr' ? 60 : 40, label: `${BUILDINGS[id].name}${L ? ` · Stufe ${L}` : ''}${state}` });
  });

  // Burgsiedlung (nur Ashcombe: Die Grafschaftsburg hat ihre Häuser schon)
  const spots = seat ? [] : villageSpots(s);
  const n = [0, 2, 5, 9][C.level];
  for (let k = 0; k < Math.min(n, spots.length); k++) {
    const b = spots[k];
    parts.push({ x: b.x, y: b.y, d: b.x + b.y, z: groundZ(G.world, b.x, b.y), f: (c) => drawHouse(c, b) });
    if (b.prop) parts.push({ x: b.prop.x, y: b.prop.y, d: b.prop.x + b.prop.y, z: groundZ(G.world, b.prop.x, b.prop.y), f: (c) => drawProp(c, b.prop) });
  }

  // Äußerer Ring im Bau: Gerüste wachsen rundherum (an Mauerstücken ein Lauf längs der Mauer, an Türmen und Toren
  // ringsum vorn)
  if (con && con.id === 'aussenring') {
    const ring = holzRing(s, ringR() + RING2);
    ring.forEach((p, i) => add(p.x, p.y, (c) => {
      const pr = conBild(), k = i / ring.length;
      if (k > pr) return;
      const h = 18 + 26 * Math.min(1, (pr - k) * 5);
      if (!p.tower && !p.gate && (p.along === 'x' ? drawGeruest(c, p.x - 0.5, p.y - 0.12, p.x + 0.5, p.y + 0.12, h, 'x') : drawGeruest(c, p.x - 0.12, p.y - 0.5, p.x + 0.12, p.y + 0.5, h, 'y'))) return;
      drawScaffold(c, p.x, p.y, 1.05, 1.05, h);
    }));
    // Baustoffe außen neben dem Gerüst, an jedem fünften Stück abwechselnd Quader und Bauholz
    ring.forEach((p, i) => {
      if (i % 5 !== 2) return;
      const d = Math.hypot(p.x - s.x, p.y - s.y) || 1, qx = p.x + (p.x - s.x) / d * 0.75, qy = p.y + (p.y - s.y) / d * 0.75;
      add(qx, qy, (c) => { if (i / ring.length > conBild() + 0.1) return; const id = eigenLoose(i % 10 === 2 ? 'steinquader_2' : 'bauholz_2'); if (id) p5(c, id, qx, qy); });
    });
  }
  // Burg im Ausbau: Der neue Ring ersetzt den alten Stück für Stück (burgTeile), vom Tor aus rundherum, alle halben Tage
  // ein Stück weiter; Gerüste und Bauleute am Stück des laufenden Schritts, am Bergfried ein Gerüst, das mitwächst
  if (con && con.id === 'burg') {
    addAusbauGerueste(add, s, R, con.level, conBild(), 1 / conSchritte());
    if (con.level >= 2) add(s.x + 3.0, s.y + 5.6, (c) => { const id = eigenLoose('hebezeug'); if (id) p5(c, id, s.x + 3.0, s.y + 5.6); });
    // Baustoffe vor dem Tor: Bauholz, Quader und Bruchstein, Sand und Kalk
    add(s.x + 1.6, s.y + 5.4, (c) => { const id = eigenLoose('bauholz_3'); if (id) p5(c, id, s.x + 1.6, s.y + 5.3); else drawLogs(c, s.x + 1.6, s.y + 5.2, 6); });
    add(s.x - 1.8, s.y + 5.4, (c) => { const id = eigenLoose('steinquader_3'); if (id) p5(c, id, s.x - 1.8, s.y + 5.4); else drawStones(c, s.x - 1.8, s.y + 5.4, 9); });
    add(s.x - 0.1, s.y + 6.2, (c) => { const id = eigenLoose('materialhaufen'); if (id) p5(c, id, s.x - 0.1, s.y + 6.2); });
    for (let k = 0; k < 3; k++) {
      const wx = s.x + [-3.3, 3.3, 3.6][k], wy = s.y + [4.7, 4.7, -3.2][k];
      add(wx, wy, (c) => drawWorker(c, wx, wy, 'hammer', k * 1.3, { col: '#8a6e4b', flip: k === 1, speed: 4.5 }));
    }
  }
  return parts;
}

// Baustufe 1 … 3 nach dem Fortschritt (Absteckung und Grube, Mauern im Gerüst, Dachstuhl)
const conStufe = () => { const pr = conBild(); return pr < 1 / 3 ? 1 : pr < 2 / 3 ? 2 : 3; };
const BAU_WERKZEUG = [null, ['hacke', 'hammer'], ['axt', 'hammer'], ['hammer', 'saege']];
// Arbeiter an den Stellen der Blender-Szene (je Stufe andere Stellen und Werkzeuge); nur die der laufenden Stufe
function addBauArbeiter(add, p, name, st) {
  const pl = eigenStellen(name);
  ((pl && pl.s.werk) || []).forEach(([dx, dy], k) => {
    const wx = p.x + dx, wy = p.y + dy, tool = BAU_WERKZEUG[st][k % 2];
    add(wx, wy, (c) => {
      if (conStufe() !== st) return;
      const s2 = drawWorker(c, wx, wy, tool, k * 1.7 + st, { col: k ? '#6f7a55' : '#8a6e4b', flip: dx > 0, speed: tool === 'saege' ? 3 : 4.5 });
      // Steinstaub nur beim Sockel (Stufe 1, 2), nicht beim Zimmern
      if (tool === 'hammer' && st < 3 && s2 > 0.95) { const d = P(wx - 0.25, wy - 0.1, 4); smokeEmit(d[0], d[1], 0.4); }
    });
  });
}
const AUSBAU_HOCH = new Set(['halle', 'kaserne', 'kapelle', 'hospiz', 'stall']);
function addConstruction(add, id, p, L) {
  const pw = id === 'wehr' ? 1.0 : (p.size || 2) * 0.8, ph = pw;
  // Neubau aus Blender: drei Stufen, je Stufe Arbeiter an ihren Stellen
  const hof = (p.size || 2) < 3 ? '_hof' : '';
  const bs = !L && id !== 'wehr' ? [1, 2, 3].map((k) => eigenPick(`baustelle${hof}_${k}`)) : [];
  if (bs.length && bs.every(Boolean)) {
    add(p.x, p.y, (c) => p5(c, bs[conStufe() - 1], p.x, p.y, 1, false, playerColor()));
    for (const st of [1, 2, 3]) addBauArbeiter(add, p, `baustelle${hof}_${st}`, st);
    return;
  }
  if (bs.length && [1, 2, 3].some((k) => eigenWaiting(`baustelle${hof}_${k}`))) { rebuildLater(); return; }
  // Wehrturm: Steinturm im Gerüst wie beim Burgausbau
  if (!L && id === 'wehr' && eigenLoose('turmbau_1')) {
    add(p.x, p.y, (c) => { const tb = eigenLoose(`turmbau_${conStufe()}`); if (tb) p5(c, tb, p.x, p.y, 0.75); });
    add(p.x + 0.9, p.y + 0.5, (c) => drawWorker(c, p.x + 0.9, p.y + 0.5, 'hammer', 0.5, { col: '#8a6e4b', flip: true, speed: 4.5 }));
    return;
  }
  // Ausbau eines stehenden Gebäudes: Gerüst vor den beiden sichtbaren Wänden, Baustoffe und Arbeiter davor
  const pl = L && eigenPlatz(id, L, p), r = pl && pl.r && pl.r[0];
  if (r && eigenLoose('geruest_x_n') && eigenLoose('geruest_x_h')) {
    const [cx, cy, w, d] = r, x0 = p.x + cx - w / 2, y0 = p.y + cy - d / 2, x1 = p.x + cx + w / 2, y1 = p.y + cy + d / 2;
    addGeruest(add, x0, y0, x1, y1, AUSBAU_HOCH.has(id) ? 60 : 44);
    const ax = x0 - 0.15, ay = y1 + 0.55, bx = x1 + 0.6, by = y0 + 0.1;
    add(ax, ay, (c) => { const id2 = eigenLoose('steinquader_2'); if (id2) p5(c, id2, ax, ay); });
    add(bx, by, (c) => { const id2 = eigenLoose('bauholz_2'); if (id2) p5(c, id2, bx, by); });
    const w1 = { x: x0 + w * 0.55, y: y1 + 0.55 }, w2 = { x: x1 + 0.55, y: y0 + d * 0.6 };
    add(w1.x, w1.y, (c) => { const s2 = drawWorker(c, w1.x, w1.y, 'hammer', 0.5, { col: '#8a6e4b', flip: true, speed: 4.5 }); if (s2 > 0.95) { const q = P(w1.x - 0.2, w1.y - 0.3, 4); smokeEmit(q[0], q[1], 0.4); } });
    add(w2.x, w2.y, (c) => drawWorker(c, w2.x, w2.y, 'axt', 2.1, { col: '#6f7a55', speed: 4 }));
    return;
  }
  // Gerüstbilder oder Turmbau noch unterwegs: lieber kurz warten als Striche zeigen
  if ((r || id === 'wehr') && ['geruest_x_n', 'geruest_x_h', 'turmbau_1'].some((n) => artPending(`eigen_${n}`))) { rebuildLater(); return; }
  const full = id === 'wehr' ? 46 : 24;
  const tex = STONE_BUILDINGS[id] ? 'stone' : 'plank';
  add(p.x, p.y, (c) => {
    const prog = conBild();
    if (!L) {
      drawPlot(c, p.x, p.y, pw, ph);
      drawBox(c, p.x, p.y, pw * 0.8, ph * 0.8, 4, '#8f897c', 0, 'stone');
      const hh = full * Math.min(1, prog * 1.1);
      if (hh > 3) drawBox(c, p.x, p.y, pw * 0.72, ph * 0.72, hh, STONE_BUILDINGS[id] ? '#a5a092' : '#93704a', 4, tex);
    }
    drawScaffold(c, p.x, p.y, pw * 0.85, ph * 0.85, (L ? 30 : full) + 6);
  });
  add(p.x - pw / 2 - 0.5, p.y + 0.3, (c) => drawLogs(c, p.x - pw / 2 - 0.5, p.y + 0.1, 3));
  add(p.x + pw / 2 + 0.5, p.y + ph / 2 + 0.2, (c) => { const s2 = drawWorker(c, p.x + pw / 2 + 0.5, p.y + ph / 2 + 0.2, 'hammer', 0.5, { col: '#8a6e4b', flip: true, speed: 4.5 }); if (s2 > 0.95) { const d = P(p.x + pw / 2 + 0.2, p.y + ph / 2, 4); smokeEmit(d[0], d[1], 0.5); } });
  add(p.x - 0.2, p.y + ph / 2 + 0.45, (c) => drawWorker(c, p.x - 0.2, p.y + ph / 2 + 0.45, 'hammer', 2.1, { col: '#6f7a55', speed: 4 }));
}

// Feste Bauplätze für die Häuser der Burgsiedlung
// Name eines Burggebäudes unter dem Mauszeiger
let landmarkAnchors = null, landmarkWorld = null;
export function buildingAtScreen(px, py) {
  if (!G.world || !G.s) return null;
  if (landmarkWorld !== G.world) {
    landmarkWorld = G.world;
    landmarkAnchors = G.world.buildings.filter((b) => b.label).map((b) => ({ x: b.x, y: b.y, h: b.lm === 'tor' ? 90 : b.lm === 'kathedrale' ? 80 : b.kind === 'stonehenge' ? 24 : 70, label: b.label }));
  }
  let best = null, bd = Infinity;
  const schilder = betriebSchilder().map((sc) => ({ x: sc.x + 0.35, y: sc.y, h: sc.z * 2.2, label: sc.label }));
  for (const a of castleAnchors.concat(landmarkAnchors, schilder, werkAnker())) {
    const sp = toScreen(a.x, a.y);
    const dx = Math.abs(px - sp.x), dy = sp.y - py;
    if (dx > 38 * G.cam.zoom || dy < -12 * G.cam.zoom || dy > (a.h + 14) * G.cam.zoom) continue;
    const d = dx + Math.abs(dy - a.h * 0.4 * G.cam.zoom) * 0.5;
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

function drawCelebration(c, dt) {
  const ce = G.celebrate;
  if (ce && G.time - ce.t0 < 45 && G.world) {
    const s = castleSite() || G.s.player;
    let px = s.x - 1, py = s.y - 1;
    if (ce.x !== undefined) { px = ce.x; py = ce.y; }
    else if (ce.plot !== undefined && castleLayout()[ce.plot]) { const q = castleLayout()[ce.plot]; px = q.x; py = q.y; }
    const sp = toScreen(px, py);
    const z = G.cam.zoom;
    if (sparkles.length < 140) for (let k = 0; k < 3; k++) sparkles.push({ x: sp.x + (Math.random() - 0.5) * 90 * z, y: sp.y - Math.random() * 40 * z, vy: -20 - Math.random() * 30, life: 0, max: 1.2 + Math.random() * 1.2 });
    const label = ce.label || `Fertig: ${ce.id === 'burg' ? BUILDINGS.burg.levels[ce.level].name : ce.id === 'umbau' ? CASTLE_TYPES[ce.type].name : `${BUILDINGS[ce.id].name} Stufe ${ce.level}`}`;
    c.font = `600 ${Math.round(15 + z * 2)}px "IM Fell English SC", Georgia, serif`;
    c.textAlign = 'center';
    const tw = c.measureText(label).width;
    const yy = sp.y - (ce.id === 'burg' ? 150 : 80) * z - Math.sin(G.time * 2) * 3;
    const fade = Math.min(1, (45 - (G.time - ce.t0)) / 3);
    c.globalAlpha = fade;
    c.fillStyle = 'rgba(28,20,14,0.85)'; c.fillRect(sp.x - tw / 2 - 12, yy - 17, tw + 24, 24);
    c.strokeStyle = '#d6ad4c'; c.lineWidth = 1.5; c.strokeRect(sp.x - tw / 2 - 12, yy - 17, tw + 24, 24);
    c.fillStyle = '#ffe9a8'; c.fillText(label, sp.x, yy);
    c.globalAlpha = 1;
  }
  for (let i = sparkles.length - 1; i >= 0; i--) {
    const p = sparkles[i];
    p.life += dt; p.y += p.vy * dt;
    if (p.life > p.max) { sparkles.splice(i, 1); continue; }
    c.fillStyle = `rgba(255,${200 + Math.floor(Math.random() * 55)},90,${1 - p.life / p.max})`;
    c.fillRect(p.x, p.y, 2.4, 2.4);
  }
}

function drawHorseStanding(c, x, y, col) {
  const [px, py] = P(x, y, 0);
  c.save(); c.translate(px, py); c.scale(1.1 * FIG, 1.1 * FIG);
  c.fillStyle = 'rgba(25,35,15,0.22)'; c.beginPath(); c.ellipse(3, 0, 13, 4.5, 0, 0, Math.PI * 2); c.fill();
  drawHorse(c, col, 0, false, null);
  c.restore();
}

// ---------------------------------------------------------------- Bäume, Büsche, Felsen
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

function makeDeciduous(season, v) {
  const w = 64, h = 84;
  const cv = makeCanvas(w * SPR, h * SPR), g = cv.getContext('2d'); g.scale(SPR, SPR);
  const r = mulberry32(1000 + v * 17);
  g.fillStyle = '#5a4030';
  g.fillRect(w / 2 - 3, h - 30, 6, 28);
  g.fillStyle = '#6e5038'; g.fillRect(w / 2 - 3, h - 30, 2, 28);
  if (season >= 3) {
    g.strokeStyle = '#4d3a2c'; g.lineCap = 'round';
    const branch = (x, y, a, len, wd) => {
      if (len < 4) return;
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      branch(x2, y2, a - 0.45 - r() * 0.3, len * 0.7, wd * 0.7);
      branch(x2, y2, a + 0.45 + r() * 0.3, len * 0.7, wd * 0.7);
    };
    branch(w / 2, h - 28, -Math.PI / 2, 16, 4);
    g.fillStyle = 'rgba(250,252,252,0.9)';
    if (season === 3) for (let k = 0; k < 12; k++) g.fillRect(w / 2 - 16 + r() * 32, 14 + r() * 30, 3, 1.5);
    return { cvs: cv, ax: w / 2, ay: h - 3, k: 1 / SPR };
  }
  const sets = [
    ['#4f8a34', '#6aa344', '#94c862', '#35612a'],
    ['#3f7a2c', '#53923a', '#79b452', '#2c5520'],
    v === 1 ? ['#9c3f22', '#c25a2c', '#eb9a50', '#6e2a18'] : v === 2 ? ['#a8761f', '#d09a2e', '#f2cc66', '#7a5418'] : ['#7a6a26', '#a88a2e', '#d6b850', '#5a4c1c'],
  ][season];
  const cx = w / 2, cy = 32;
  const blobs = [];
  for (let k = 0; k < 10; k++) {
    const a = r() * Math.PI * 2, d = r() * 11;
    blobs.push([cx + Math.cos(a) * d * 1.25, cy + Math.sin(a) * d * 0.85, 9 + r() * 6]);
  }
  g.fillStyle = 'rgba(28,30,12,0.65)';
  for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x + 1, y + 2, rr + 1.3, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = sets[3];
  for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x + 1.5, y + 2.5, rr, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = sets[0];
  for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x, y, rr * 0.92, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = sets[1];
  for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x - 1.5, y - 2, rr * 0.7, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = sets[2];
  for (const [x, y, rr] of blobs.slice(0, 6)) { g.beginPath(); g.arc(x - 3.5, y - 4.5, rr * 0.36, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(20,40,10,0.18)';
  for (let k = 0; k < 40; k++) g.fillRect(cx - 18 + r() * 36, cy - 14 + r() * 28, 1.5, 1.5);
  if (season === 0 && v === 0) { g.fillStyle = '#f6e6f0'; for (let k = 0; k < 14; k++) g.fillRect(cx - 14 + r() * 28, cy - 12 + r() * 22, 2, 2); }
  if (season === 1 && v === 2) { g.fillStyle = '#c9302a'; for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(cx - 12 + r() * 24, cy - 8 + r() * 20, 1.6, 0, Math.PI * 2); g.fill(); } }
  return { cvs: cv, ax: w / 2, ay: h - 3, k: 1 / SPR };
}

function makeConifer(season, v) {
  const w = 44, h = 92;
  const cv = makeCanvas(w * SPR, h * SPR), g = cv.getContext('2d'); g.scale(SPR, SPR);
  const r = mulberry32(2000 + v * 13);
  g.fillStyle = '#4a3428';
  g.fillRect(w / 2 - 2.5, h - 16, 5, 14);
  const tiers = 4;
  for (let k = 0; k < tiers; k++) {
    const t = k / tiers;
    const by = h - 14 - t * 60, half = 19 - t * 11 + r() * 2, top = by - 26;
    g.fillStyle = 'rgba(15,30,15,0.6)';
    g.beginPath(); g.moveTo(w / 2 - half - 1.2, by + 1.2); g.lineTo(w / 2, top - 1.5); g.lineTo(w / 2 + half + 1.2, by + 1.2); g.closePath(); g.fill();
    g.fillStyle = season === 3 ? '#2d4b34' : '#2f5a36';
    g.beginPath(); g.moveTo(w / 2 - half, by); g.lineTo(w / 2, top); g.lineTo(w / 2 + half, by); g.closePath(); g.fill();
    g.fillStyle = season === 3 ? '#3a5e42' : '#407348';
    g.beginPath(); g.moveTo(w / 2 - half, by); g.lineTo(w / 2, top); g.lineTo(w / 2 - 1, by); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(15,35,15,0.35)'; g.lineWidth = 1;
    g.beginPath(); for (let q = 0; q < 4; q++) { const xx = w / 2 - half * 0.7 + q * half * 0.45; g.moveTo(xx, by - 1); g.lineTo(xx + 2, by - 5); } g.stroke();
    if (season === 3) {
      g.fillStyle = 'rgba(248,250,250,0.95)';
      g.beginPath(); g.moveTo(w / 2 - half * 0.75, by - 5); g.lineTo(w / 2, top + 1); g.lineTo(w / 2 + half * 0.6, by - 6); g.lineTo(w / 2, top + 8); g.closePath(); g.fill();
    }
  }
  return { cvs: cv, ax: w / 2, ay: h - 3, k: 1 / SPR };
}

function makeBush(season, v) {
  const w = 34, h = 26;
  const cv = makeCanvas(w * SPR, h * SPR), g = cv.getContext('2d'); g.scale(SPR, SPR);
  const r = mulberry32(4000 + v * 11);
  const cols = [['#4c8232', '#68a043', '#8cc25c'], ['#3f7a2c', '#55923a', '#77b04e'], ['#8a6a2a', '#b08a34', '#d0aa4a'], ['#5a6650', '#6e7a62', '#eef2f2'], ['#5e5a3c', '#6e6846', '#847c56']][season];
  const blobs = [];
  for (let k = 0; k < 6; k++) blobs.push([w / 2 + (r() - 0.5) * 16, 15 + (r() - 0.5) * 5, 5 + r() * 4]);
  g.fillStyle = 'rgba(28,30,12,0.6)';
  for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x + 0.8, y + 1.2, rr + 1.1, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = cols[0];
  for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = cols[1];
  for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x - 1, y - 1.5, rr * 0.65, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = cols[2];
  for (const [x, y, rr] of blobs.slice(0, 3)) { g.beginPath(); g.arc(x - 2, y - 3, rr * 0.3, 0, Math.PI * 2); g.fill(); }
  if (season < 2 && v === 1) { g.fillStyle = '#c9302a'; for (let k = 0; k < 6; k++) g.fillRect(w / 2 - 9 + r() * 18, 10 + r() * 8, 2, 2); }
  if (season === 0 && v === 2) { g.fillStyle = '#f8f0d8'; for (let k = 0; k < 7; k++) g.fillRect(w / 2 - 9 + r() * 18, 9 + r() * 9, 2, 2); }
  return { cvs: cv, ax: w / 2, ay: h - 4, k: 1 / SPR };
}

function makeRock(season, v) {
  const w = 40, h = 30;
  const cv = makeCanvas(w * SPR, h * SPR), g = cv.getContext('2d'); g.scale(SPR, SPR);
  const r = mulberry32(3000 + v * 7);
  const pts = [];
  for (let k = 0; k < 7; k++) { const a = Math.PI + (k / 6) * Math.PI; pts.push([20 + Math.cos(a) * (12 + r() * 6), 24 + Math.sin(a) * (10 + r() * 8)]); }
  g.fillStyle = '#5f5b54';
  g.beginPath(); g.moveTo(pts[0][0] - 1, pts[0][1] + 1); for (const p of pts) g.lineTo(p[0], p[1] - 1); g.lineTo(pts[6][0] + 1, pts[6][1] + 1); g.closePath(); g.fill();
  g.fillStyle = '#857f75';
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
  g.fillStyle = '#a39d91';
  g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(0, 4)) g.lineTo(p[0], p[1]); g.lineTo(20, 22); g.closePath(); g.fill();
  g.fillStyle = season === 3 ? 'rgba(250,252,252,0.95)' : 'rgba(110,140,70,0.55)';
  g.beginPath(); g.ellipse(17, 13, 8, 3.5, 0, 0, Math.PI * 2); g.fill();
  return { cvs: cv, ax: 20, ay: 25, k: 1 / SPR };
}

// Gemalte Bäume. Laubbäume: 1 Eiche, 2 Buche, 3 Birke, 4 Apfelbaum, je Herbst und Winter (der Winter auch für den
// kahlen Winter ohne Schnee); im Frühling und Sommer gibt es bisher nur die Eiche, in drei Farbspielarten.
// Nadelbäume: 1 Kiefer, 2 Fichte, 3 junge Tanne, im Schnee die verschneite Fassung.
// Alle Bilder im selben Maßstab gemalt (vierfach), im Spiel 0,275 Einheiten je Bildpunkt.
const TREE_K = 0.275;
const treeAnchorCache = new Map();
function treeAnchor(id, im) {
  // Stammfuß: unterste deckende Zeile in der Bildmitte
  if (treeAnchorCache.has(id)) return treeAnchorCache.get(id);
  const cv = makeCanvas(im.width, im.height), g = cv.getContext('2d');
  g.drawImage(im, 0, 0);
  const d = g.getImageData(Math.floor(im.width * 0.35), 0, Math.ceil(im.width * 0.3), im.height).data, w = Math.ceil(im.width * 0.3);
  let foot = im.height * 0.9;
  for (let y = im.height - 1; y > im.height * 0.5; y--) {
    let n = 0;
    for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 140) n++;
    if (n >= 3) { foot = y - 2; break; }
  }
  treeAnchorCache.set(id, foot);
  return foot;
}
function artSprite(id, filter = '', k = TREE_K) {
  const im = ART[id];
  if (!im) return null;
  const cv = makeCanvas(im.width, im.height), g = cv.getContext('2d');
  if (filter) g.filter = filter;
  g.drawImage(im, 0, 0);
  return { cvs: cv, ax: (im.width / 2) * k, ay: treeAnchor(id, im) * k, k };
}
const OAK_TINT = ['saturate(1.35) hue-rotate(16deg) brightness(1.06)', 'saturate(1.3) hue-rotate(26deg) brightness(0.96)', 'saturate(1.3) hue-rotate(9deg) brightness(1.1)'];
function artLaub(look) {
  if (look === 2 || look === 3 || look === 4) {
    const suf = look === 2 ? 'herbst' : 'winter';
    const set = [1, 2, 3, 4].map((n) => artSprite(`laub_${n}_${suf}`));
    return set.every(Boolean) ? set : null;
  }
  const id = look === 0 && ART.laub_1_fruehling ? 'laub_1_fruehling' : 'laub_1_sommer';
  const set = [0, 1, 2].map((v) => artSprite(id, OAK_TINT[v]));
  return set.every(Boolean) ? set : null;
}
function artNadel(look) {
  const set = [1, 2, 3].map((n) => artSprite(look === 3 && ART[`nadel_${n}_winter`] ? `nadel_${n}_winter` : `nadel_${n}`));
  return set.every(Boolean) ? set : null;
}

// Büsche: Sommerbild auch im Frühling, Winterbild (kahl, etwas Schnee) im ganzen Winter. Felsen tragen im Schnee eine Haube.
// Felsen und Büsche kleiner als im gemalten Maßstab: neben den Figuren wirkten sie sonst wie Hügel und Hecken
const FELS_K = TREE_K * 0.6, BUSCH_K = TREE_K * 0.72;
function artSet(ids, k = TREE_K) { const set = ids.map((id) => artSprite(id, '', k)); return set.every(Boolean) ? set : null; }
function artBusch(look) { const suf = look === 2 ? 'herbst' : look >= 3 ? 'winter' : 'sommer'; return artSet([1, 2, 3].map((n) => `busch_${n}_${suf}`), BUSCH_K); }
function artFels(look) { return artSet([1, 2, 3].map((n) => (look === 3 ? `fels_${n}_winter` : `fels_${n}`)), FELS_K); }

const SPR = 3;
function ensureSprites() {
  const s = treeSeason();
  if (sprites && spriteSeason === s) return;
  spriteSeason = s;
  spritesBare = null;
  sprites = makeSpriteSet(s);
}
// Bäume im warmen Süden tragen keinen Schnee: dort im verschneiten Winter die kahlen Winterbilder
let spritesBare = null;
function bareSprites() { return spritesBare || (spritesBare = makeSpriteSet(4)); }
function makeSpriteSet(s) {
  return {
    laub: artLaub(s) || [0, 1, 2].map((v) => makeDeciduous(s, v)),
    nadel: artNadel(s) || [0, 1, 2].map((v) => makeConifer(s, v)),
    fels: artFels(s) || [0, 1, 2].map((v) => makeRock(s, v)),
    busch: artBusch(s) || [0, 1, 2].map((v) => makeBush(s, v)),
    // nur gemalt: ohne Bild bleiben sie weg
    schilf: artSet(['schilf']),
    blumen: s <= 1 ? artSet(['wildblumen_1', 'wildblumen_2']) : null,
    stumpf: artSet(['baumstumpf']),
    stamm: artSet(['baum_umgestuerzt_1', 'baum_umgestuerzt_2']),
  };
}

// Welche Art an diesem Platz wächst: fest je Baum, damit eine Birke auch im Winter eine Birke ist.
// Eichen und Buchen am häufigsten, Birken seltener, Apfelbäume nur vereinzelt.
const LAUB_MIX = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3];
function treeIndex(o, n) {
  const h = hash2(Math.floor(o.x * 7), Math.floor(o.y * 7), 313);
  if (o.obst && n === 4) return 3;   // Obstgarten der Abteien: Apfelbäume
  if (o.kind === 'laub' && n === 4) return LAUB_MIX[Math.floor(h * LAUB_MIX.length)];
  return n === 3 && o.kind !== 'laub' ? Math.floor(h * 3) : o.v % n;
}

// Schatten unter Bäumen: einmal als Bild vorgezeichnet (eine Ellipse je Baum und Bild kostete viel)
const treeShadowCache = {};
function treeShadow(kind) {
  let cv = treeShadowCache[kind];
  if (!cv) {
    const rx = kind === 'big' ? 16 : kind === 'long' ? 22 : 10, ry = kind === 'big' ? 5.5 : kind === 'long' ? 6 : 3.5;
    cv = makeCanvas(Math.ceil(rx * 4) + 2, Math.ceil(ry * 4) + 2);
    const g = cv.getContext('2d');
    g.fillStyle = 'rgba(20,35,12,0.2)'; g.beginPath(); g.ellipse(cv.width / 2, cv.height / 2, rx * 2, ry * 2, 0, 0, Math.PI * 2); g.fill();
    treeShadowCache[kind] = cv;
  }
  return cv;
}
// Durchblick im Wald: Rund um den Helden (zu Fuß oder zu Pferd) werden die Bäume durchsichtig, so sieht man ihn und den
// Boden, Wege und Leute ringsum auch im dichten Wald. Wie stark, hängt vom Abstand der Baumkrone zur Mitte der
// Heldenfigur im Bild ab: innen am stärksten, nach außen weich auslaufend, darum blendet es beim Gehen ohne Sprung.
// Bäume vor dem Helden werden stärker durchsichtig als solche hinter ihm.
let seeThru = null;
const SEE_VORN = 0.26, SEE_HINTEN = 0.5, SEE_R = 30, SEE_RAND = 36;
function setSeeThru(W) {
  const p = G.s && G.s.player;
  if (!p || p.hidden) { seeThru = null; return; }
  const z = groundZ(W, p.x, p.y), H = p.mounted ? 46 : 30;
  seeThru = { d: p.x + p.y, x: isoX(p.x, p.y), y: isoY(p.x, p.y) - z - H / 2, h: H / 2 };
}
function treeSeeAlpha(o, left, top, w, h) {
  const s = seeThru;
  if (!s) return 1;
  // Bildrechteck des Baums ohne den durchsichtigen Rand der Bilder (seitlich je ein Sechstel)
  const l = left + w / 6, r = left + w - w / 6;
  const dx = Math.max(l - s.x, 0, s.x - r), dy = Math.max(top - (s.y + s.h), 0, (s.y - s.h) - (top + h));
  const dist = Math.hypot(dx, dy);
  if (dist >= SEE_R + SEE_RAND) return 1;
  // vorn (bis knapp hinter dem Helden) stärker, weiter hinten schwächer, dazwischen fließend
  const dd = o.x + o.y - s.d, k = Math.max(0, Math.min(1, (dd + 1.2) / 1.2));
  const lo = SEE_HINTEN + (SEE_VORN - SEE_HINTEN) * k;
  if (dist <= SEE_R) return lo;
  const u = (dist - SEE_R) / SEE_RAND;
  return lo + (1 - lo) * u * u * (3 - 2 * u);
}
function drawTreeObj(c, o) {
  const S = spriteSeason === 3 && schneefreiAt(G.world, o.x, o.y) ? bareSprites() : sprites;
  const set = o.kind in S ? S[o.kind] : S.laub;
  if (!set) return;
  const sp = set[treeIndex(o, set.length)];
  const z = groundZ(G.world, o.x, o.y);
  const x = isoX(o.x, o.y), y = isoY(o.x, o.y) - z;
  const w = sp.cvs.width * o.s * (sp.k || 1), h = sp.cvs.height * o.s * (sp.k || 1);
  const big = o.kind === 'laub' || o.kind === 'nadel', long = o.kind === 'stamm';
  const f = big || long ? 1 : (sp.k || TREE_K) / TREE_K;
  if (o.kind !== 'schilf' && o.kind !== 'blumen') {
    const sh = treeShadow(big ? 'big' : long ? 'long' : 'small'), k = o.s * f * 0.5, sw = sh.width * k, shh = sh.height * k;
    c.drawImage(sh, x + (big ? 10 : long ? 0 : 4) * o.s * f - sw / 2, y - 1 - shh / 2, sw, shh);
  }
  // Weit herausgezoomt eine verkleinerte Stufe (lodAt), sonst die volle Leinwand
  const a = big ? treeSeeAlpha(o, x - sp.ax * o.s, y - sp.ay * o.s, w, h) : 1;
  if (a < 1) c.globalAlpha = a;
  c.drawImage(worldSS ? lodAt(sp.cvs, worldSS * o.s * (sp.k || 1)) : sp.cvs, x - sp.ax * o.s, y - sp.ay * o.s, w, h);
  if (a < 1) c.globalAlpha = 1;
}
// Bildschirmmaßstab der Weltebene in diesem Bild (render), für Bäume und Bodenkacheln
let worldSS = 0, worldE = 0, worldF = 0;   // Kamera: Maßstab und Verschiebung der Welt auf dem Schirm

// ---------------------------------------------------------------- Gelände
function getPatchNoise() {
  if (!patchNoise || patchNoise.seed !== G.world.seed) {
    const n = makeNoise(G.world.seed * 5 + 77);
    patchNoise = { seed: G.world.seed, f: (x, y) => n(x / 6, y / 6) * 0.6 + n(x / 2.5 + 40, y / 2.5) * 0.4 };
  }
  return patchNoise.f;
}

function isRoadish(W, i, j) {
  if (i < 0 || j < 0 || i >= W.N || j >= W.N) return false;
  const t = W.tiles[j * W.N + i];
  return t === T.ROAD || (t === T.BRIDGE && !(W.ford && W.ford[j * W.N + i]));
}

function tileColor(t, pal, hv) {
  switch (t) {
    case T.WATER: return pal.water;
    case T.BRIDGE: return pal.water;
    case T.FOREST: return pal.forest;
    case T.HILLS: return pal.hills;
    case T.FIELD: return pal.field;
    case T.SAND: return pal.sand;
    default: return hv < 0.5 ? pal.grass : pal.grass2;
  }
}

// Helligkeit eines Hangs: Licht kommt von links oben
function slopeLight(dhdx, dhdy) { return 1 + Math.max(-0.32, Math.min(0.2, (dhdx - dhdy) / 34)); }
// Licht an jeder Kachelecke aus den Höhen ringsum (geglättetes Gefälle wie ein Sobel-Filter). Zwischen den Ecken
// verläuft das Licht, so wirken Hügel rund statt kantig.
// Erst beim Zeichnen je Ecke berechnet und in einem Byte je Ecke gemerkt (0 = noch nicht berechnet): Auf der großen
// Karte wäre ein Feld für alle Ecken 150 MB groß.
let vlightOf = null, vlight = null;
function vertexLight(W) {
  if (vlightOf !== W.vh) { vlightOf = W.vh; vlight = new Uint8Array(W.M * W.M); }
  return vlight;
}
function vertexLightAt(W, L, k) {
  let q = L[k];
  if (!q) {
    const M = W.M, vh = W.vh, x = k % M, y = (k / M) | 0;
    const h = (xx, yy) => vh[Math.max(0, Math.min(M - 1, yy)) * M + Math.max(0, Math.min(M - 1, xx))];
    let dx = 0, dy = 0;
    for (let kk = -1; kk <= 1; kk++) {
      const w = kk ? 1 : 2;
      dx += w * (h(x + 1, y + kk) - h(x - 1, y + kk));
      dy += w * (h(x + kk, y + 1) - h(x + kk, y - 1));
    }
    // Hochgebirge (über der höchsten gewöhnlichen Höhe): steilere Hänge, kräftigeres Licht und tiefere Schatten
    const l = vh[k] > HMAX + 8 ? 1 + Math.max(-0.4, Math.min(0.23, (dx - dy) / 8 / 20)) : slopeLight(dx / 8, dy / 8);
    q = L[k] = Math.max(1, Math.min(255, Math.round((l - 0.6) * 400) + 1));
  }
  return (q - 1) / 400 + 0.6;
}
// Verlauf über ein Dreieck, dessen Wert an den drei Ecken v0..v2 liegt: ein Wert, der im Dreieck linear verläuft,
// ist genau ein linearer Verlauf der Leinwand. stops(lo, hi) liefert die Farbhalte von lo (0) bis hi (1).
function triFill(c, p0, p1, p2, v0, v1, v2, colorOf, strokeToo = false) {
  const lo = Math.min(v0, v1, v2), hi = Math.max(v0, v1, v2);
  let style;
  if (hi - lo < 0.004) style = colorOf((lo + hi) / 2);
  else {
    const x1 = p1[0] - p0[0], y1 = p1[1] - p0[1], x2 = p2[0] - p0[0], y2 = p2[1] - p0[1];
    const det = x1 * y2 - x2 * y1;
    if (Math.abs(det) < 1e-6) style = colorOf((lo + hi) / 2);
    else {
      const d1 = v1 - v0, d2 = v2 - v0;
      const a = (d1 * y2 - d2 * y1) / det, b = (x1 * d2 - x2 * d1) / det, g2 = a * a + b * b;
      const s0 = (lo - v0) / g2, s1 = (hi - v0) / g2;
      style = c.createLinearGradient(p0[0] + a * s0, p0[1] + b * s0, p0[0] + a * s1, p0[1] + b * s1);
      gradStops(style, lo, hi, colorOf);
    }
  }
  c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.lineTo(p2[0], p2[1]); c.closePath();
  c.fillStyle = style; c.fill();
  if (strokeToo) { c.strokeStyle = style; c.stroke(); }
}
// Farbhalte für den Verlauf von lo bis hi; Knicke der Farbfunktion (colorOf.knots) bekommen eigene Halte
function gradStops(g, lo, hi, colorOf) {
  const span = hi - lo;
  g.addColorStop(0, colorOf(lo, 1));
  for (const k of colorOf.knots || []) if (k > lo && k < hi) { const o = (k - lo) / span; g.addColorStop(o, colorOf(k, -1)); g.addColorStop(o, colorOf(k, 1)); }
  g.addColorStop(1, colorOf(hi, -1));
}
// Hangschatten über dem gemalten Boden: Lichtseite warm aufgehellt, Schattenseite dunkler (höchstens max),
// im Schnee mit kühlem, bläulichem Schatten statt grünlichem
function makeSlopeTint(lite, dark, max) {
  // Farben in 1/400-Schritten vorrätig halten, statt bei jeder Kachel neue Texte zu bauen
  const L = [], D = [];
  for (let k = 0; k <= 400; k++) { const a = Math.min(max, k / 400).toFixed(4); L.push(`rgba(${lite},${a})`); D.push(`rgba(${dark},${a})`); }
  const f = (v, side = 0) => {
    const d = v - 1, k = Math.min(400, Math.round(Math.abs(d) * 1.1 * 400));
    return d > 0 || (d === 0 && side > 0) ? L[k] : D[k];
  };
  f.knots = [1, 1 + max / 1.1, 1 - max / 1.1];
  return f;
}
const slopeTint = makeSlopeTint('255,246,216', '28,36,16', 0.3);
const slopeTintSnow = makeSlopeTint('255,252,240', '58,74,110', 0.26);
// Fels und Firn der Hochalpen: kühle, tiefe Schatten, damit Grate und Flanken hervortreten
const slopeTintFels = makeSlopeTint('255,250,236', '30,34,52', 0.52);
const slopeTintFirn = makeSlopeTint('255,255,255', '62,80,124', 0.5);

// Gemalte Böden als Muster: ein Bild deckt 4 × 4 Kacheln, schräg wie der Boden
const GRASS_TILES = 4;
function texPattern(c, id, ox, oy) {
  const im = ART[id];
  if (!im) return null;
  const cache = c.__tex || (c.__tex = {});
  if (!cache[id]) cache[id] = c.createPattern(im, 'repeat');
  const k = im.width / GRASS_TILES;
  cache[id].setTransform(new DOMMatrix([HW / k, HH / k, -HW / k, HH / k, ox, oy]));
  return cache[id];
}
// Welcher gemalte Boden zu Gelände und Jahreszeit passt (look: 0 Frühling, 1 Sommer, 2 Herbst, 3 Schnee,
// 4 kahler Winter). Unter tiefem Schnee liegt überall Schnee, nur Wege und Äcker zeichnen sich ab.
const TEX = {
  0: { [T.GRASS]: 'wiese_fruehling', [T.ROAD]: 'wiese_fruehling', [T.HILLS]: 'heide_sommer', [T.FOREST]: 'waldboden_sommer' },
  1: { [T.GRASS]: 'wiese_sommer', [T.ROAD]: 'wiese_sommer', [T.HILLS]: 'heide_sommer', [T.FOREST]: 'waldboden_sommer' },
  2: { [T.GRASS]: 'wiese_herbst', [T.ROAD]: 'wiese_herbst', [T.HILLS]: 'heide_herbst', [T.FOREST]: 'waldboden_herbst' },
  3: { [T.GRASS]: 'wiese_winter', [T.ROAD]: 'wiese_winter', [T.HILLS]: 'heide_winter', [T.FOREST]: 'waldboden_winter' },
};
TEX[4] = TEX[2];
// Äcker im Jahreslauf: im Frühjahr gepflügt, dann junge Saat; im Sommer grün, dann reif; im Herbst nach der Ernte brach
export function fieldStage() {
  const look = lookSeason();
  if (look === 3) return 'acker_winter';
  if (look === 4) return 'acker_brach';
  const d = G.s ? (G.s.day - 1) % 6 : 0;
  return look === 0 ? (d < 3 ? 'acker_brach' : 'acker_jung') : look === 1 ? (d < 3 ? 'acker_jung' : 'acker_reif') : (d < 2 ? 'acker_reif' : 'acker_brach');
}
// Kreideküsten: Kent, Sussex und das Pays de Caux in der Normandie
let chalkBoxes = null;
function chalkAt(x, y) {
  if (!chalkBoxes) chalkBoxes = [[0.9, 50.9, 1.6, 51.4], [-0.3, 50.65, 0.45, 50.9], [-0.05, 49.4, 1.6, 50.1]].map(([a, b, c2, d]) => { const p = geoToTile(a, b), q = geoToTile(c2, d); return [Math.min(p.x, q.x), Math.min(p.y, q.y), Math.max(p.x, q.x), Math.max(p.y, q.y)]; });
  return chalkBoxes.some(([x0, y0, x1, y1]) => x >= x0 - 3 && x <= x1 + 3 && y >= y0 - 3 && y <= y1 + 3);
}
let campMud = null, campMudWorld = null;
function nearCamp(W, i, j) {
  if (campMudWorld !== W) { campMudWorld = W; campMud = new Set(); for (const c of W.camps || []) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) campMud.add((c.ty + dy) * W.N + c.tx + dx); }
  return campMud.has(j * W.N + i);
}
// Regionale Böden je Klimazone (src/boden.js) und Aussehen der Jahreszeit (look 0 … 4); null: wie im Grünland.
// Im warmen Süden bleibt kein Schnee liegen: dort ist der Winter die grüne Regenzeit.
const ZTEX = {
  trocken: ['trocken_fruehling', 'trocken_sommer', 'trocken_herbst', 'trocken_winter', 'trocken_winter'],
  karg: ['karg', 'karg', 'karg', 'karg', 'karg'],
  steppe: ['steppe_fruehling', 'steppe_sommer', 'steppe_herbst', null, 'steppe_herbst'],
  moor: ['moorgras_sommer', 'moorgras_sommer', 'moorgras_herbst', null, 'moorgras_herbst'],
  heide: ['heide_sommer', 'heide_sommer', 'heide_herbst', 'heide_winter', 'heide_herbst'],
  weide: ['weide_fruehling', 'weide_sommer', 'weide_herbst', null, 'weide_herbst'],
};
// Im Ortskern (Dorf, Stadt, Burg, Hof) ist der Rasen zertreten: Erde mit Grasresten, im Herbst und kahlen Winter Matsch
const ORTSBODEN = ['ortsboden_fruehling', 'ortsboden_sommer', 'ortsboden_herbst', null, 'ortsboden_herbst'];
// Wo der Rasen zertreten ist: rings um jedes Haus (nach außen auslaufend), auf dem Platz in der Ortsmitte, um Höfe und
// Lager und in ummauerten Städten überall. Der Rand wird mit Rauschen ausgefranst, so bleiben weder Kreise noch
// Rechtecke stehen. Je Chunk einmal berechnet und gemerkt (neu, sobald Gebäude dazukommen).
let ortsW = null, ortsLen = -1, ortsBld = null, ortsChunks = null, ortsNoise = null;
function ortsTritt(W, i, j) {
  if (ortsW !== W || ortsLen !== W.buildings.length) {
    ortsW = W; ortsLen = W.buildings.length; ortsChunks = new Map(); ortsBld = new Map();
    ortsNoise = ortsNoise || makeNoise(5153);
    for (const b of W.buildings) {
      if (b.kind === 'ship' || b.prop === 'obstgarten') continue;   // im Obstgarten bleibt Gras
      const k = Math.floor(b.y / CHUNK) * W.CN + Math.floor(b.x / CHUNK);
      let a = ortsBld.get(k);
      if (!a) ortsBld.set(k, (a = []));
      a.push(b);
    }
  }
  const ci = Math.floor(i / CHUNK), cj = Math.floor(j / CHUNK), key = cj * W.CN + ci;
  let m = ortsChunks.get(key);
  if (!m) { if (ortsChunks.size > 20000) ortsChunks.clear(); ortsChunks.set(key, (m = ortsMaske(W, ci, cj))); }
  return m[(j - cj * CHUNK) * CHUNK + i - ci * CHUNK] === 1;
}
function ortsMaske(W, ci, cj) {
  const x0 = ci * CHUNK, y0 = cj * CHUNK, v = new Float32Array(CHUNK * CHUNK);
  const platz = (cx, cy, r) => {
    if (Math.abs(cx - x0 - CHUNK / 2) > r + CHUNK || Math.abs(cy - y0 - CHUNK / 2) > r + CHUNK) return;
    for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
      const w = 1 - Math.hypot(x0 + x + 0.5 - cx, y0 + y + 0.5 - cy) / r;
      if (w > v[y * CHUNK + x]) v[y * CHUNK + x] = w;
    }
  };
  for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
    const a = ortsBld.get((cj + dj) * W.CN + ci + di);
    if (a) for (const b of a) {
      const hx = b.wx ? b.wx / 2 : 0.25, hy = b.wy ? b.wy / 2 : 0.25, r = b.kind === 'prop' ? 0.9 : 1.8;
      for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
        const dx = Math.max(0, Math.abs(x0 + x + 0.5 - b.x) - hx), dy = Math.max(0, Math.abs(y0 + y + 0.5 - b.y) - hy);
        const w = 1 - Math.hypot(dx, dy) / r;
        if (w > v[y * CHUNK + x]) v[y * CHUNK + x] = w;
      }
    }
  }
  for (const s of W.sites) {
    if (s.cityWall && Math.abs(s.x - x0 - CHUNK / 2) < s.clear + 2 + CHUNK && Math.abs(s.y - y0 - CHUNK / 2) < s.clear + 2 + CHUNK) {
      for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) if (cityInside(s, x0 + x + 0.5, y0 + y + 0.5, 0)) v[y * CHUNK + x] = Math.max(v[y * CHUNK + x], 0.8);
    }
    platz(s.x, s.y, s.type === 'lager' ? 2.8 : Math.min(3.2, (s.clear || 2) * 0.5 + 0.8));
  }
  for (const f of W.farms) platz(f.x, f.y, 2.6);
  const m = new Uint8Array(CHUNK * CHUNK);
  for (let y = 0; y < CHUNK; y++) for (let x = 0; x < CHUNK; x++) {
    if (v[y * CHUNK + x] < 0.15) continue;
    const n = fbm(ortsNoise, (x0 + x) / 3.2, (y0 + y) / 3.2, 2);
    if (v[y * CHUNK + x] + 0.5 * (n - 0.5) > 0.4) m[y * CHUNK + x] = 1;
  }
  return m;
}
function groundTex(W, t, look, i, j) {
  const N = W.N, k = j * N + i;
  const land = t === T.GRASS || t === T.ROAD || t === T.FOREST || t === T.HILLS || t === T.FIELD;
  const z = land ? bodenZone(W, i, j) : 'gruen', warm = (z === 'trocken' || z === 'karg') && W.elev[k] <= schneeGrenze(j);
  // Zugefrorene Flüsse und Seen: geschlossenes Eis (das Meer friert nicht zu)
  if ((t === T.WATER || t === T.BRIDGE) && W.frozen && !W.sea[k] && ART.eis) return 'eis';
  if (t === T.WATER || t === T.BRIDGE) return W.sea[k] ? 'wasser_meer' : look >= 3 && !warmAt(W, i + 0.5, j + 0.5) ? 'wasser_winter' : 'wasser_fluss';
  if (t === T.FIELD) { const f = fieldStage(); return warm && f === 'acker_winter' ? 'acker_brach' : f; }
  if (look === 3 && tileSnow >= 1 && t !== T.SAND && !warm) return ART.schnee ? 'schnee' : TEX[3][t];
  if (t === T.SAND) {
    // Küste: Sand, Kies oder Klippen (hoch über dem Meer, an Kreideküsten weiß)
    const coast = W.sea[k - 1] || W.sea[k + 1] || W.sea[k - N] || W.sea[k + N];
    if (coast && W.elev[k] > 50) return chalkAt(i, j) ? 'klippe_kreide' : 'klippe';
    return hash2(i >> 2, j >> 2, 611) < 0.3 ? 'kies' : 'sand';
  }
  // Firn auf den Gipfeln der Hochalpen, das ganze Jahr
  if (t === T.HILLS && W.elev[k] > FIRN_E8 && ART.schnee) return 'schnee';
  if (t === T.HILLS && W.elev[k] > 78) return look === 3 ? 'fels_winter' : 'fels';
  if ((t === T.GRASS || t === T.FOREST) && nearCamp(W, i, j)) return look === 3 && !warm ? TEX[3][t] : 'schlamm';
  if ((t === T.GRASS || t === T.ROAD) && !warm && ortsTritt(W, i, j)) { const id = ORTSBODEN[look]; if (id && ART[id]) return id; }
  if (warm) return t === T.FOREST ? 'waldboden_trocken' : t === T.HILLS ? 'garrigue' : ZTEX[z][look] || ZTEX[z][1];
  if (z !== 'gruen' && (t === T.GRASS || t === T.ROAD)) { const id = ZTEX[z][look]; if (id && ART[id]) return id; }
  return (TEX[look] || TEX[1])[t] || null;
}
// Farbe der Jahreszeit über dem gemalten Boden, nach den Anteilen der Klimazonen gemischt: Die Anteile ändern sich
// stetig, so bleiben an den Grenzen keine Rautenkanten (je look 0 … 4; null: Farbe des Grünlands)
const ZONE_TINT = {
  trocken: ['#93964e', '#b49b5a', '#a08650', '#8e9258', '#8e9258'],
  steppe: ['#8ea24e', '#bfae6a', '#a08c5c', null, '#97895e'],
  moor: ['#7c7e4a', '#7e7c48', '#87663e', null, '#7a6c4a'],
};
const rgbOfHex = (hx) => { const n = parseInt(hx.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
function landTint(W, base, i, j, look) {
  const s = bodenAnteile(W, i + 0.5, j + 0.5);
  if (s.trocken + s.steppe + s.moor < 0.004) return base;
  let c = rgbOfHex(base);
  for (const z of ['steppe', 'moor', 'trocken']) {
    const w = Math.min(1, s[z]), hx = ZONE_TINT[z][look];
    if (w < 0.004 || !hx) continue;
    const q = rgbOfHex(hx);
    c = [c[0] + (q[0] - c[0]) * w, c[1] + (q[1] - c[1]) * w, c[2] + (q[2] - c[2]) * w];
  }
  return '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}
// Gemalter Weg: trocken, im Herbst und kahlen Winter Matsch, im Schnee Winterweg, in ummauerten Städten Pflaster
let cityStreet = null, cityStreetWorld = null;
function roadTex(W, i, j, look) {
  if (cityStreetWorld !== W) {
    cityStreetWorld = W; cityStreet = new Set();
    for (const s of W.sites) if (s.cityWall) { const R = s.clear + 2; for (let y = Math.floor(s.y - R); y <= s.y + R; y++) for (let x = Math.floor(s.x - R); x <= s.x + R; x++) if (cityInside(s, x + 0.5, y + 0.5, -1)) cityStreet.add(y * W.N + x); }
  }
  if (look === 3) return schneefreiAt(W, i + 0.5, j + 0.5) ? 'weg' : 'weg_winter';
  if (cityStreet.has(j * W.N + i)) return 'pflaster';
  // Ausgebaute Straßen (strassen.js): Kies, Steinpflaster; ausgebessert bleibt der Weg im Herbst ohne Schlamm
  const aus = G.wegLook ? G.wegLook(i, j) : 0;
  if (aus >= 3) return 'steinweg';
  if (aus === 2) return 'kies';
  return (look === 2 || look === 4) && !aus ? 'weg_matsch' : 'weg';
}

let tileSnow = 0;
let texBatch = null;
// Boden in zwei Durchgängen: erst Grundfarbe und gemalter Boden aller Kacheln (phase 1), dann Licht, Jahreszeit und
// Kleinkram darüber (phase 2) – so überdecken die Kanten der Nachbarkachel keinen Schatten mehr und es bleiben keine Fugen
function drawTile(c, W, i, j, ox, oy, pal, season, noise, phase = 1) {
  const M = W.M, vh = W.vh, N = W.N;
  const t = W.tiles[j * N + i];
  // Im warmen Süden liegt kein Schnee: dort zählt der verschneite Winter als kahler (grüner) Winter
  const warmHere = season === 3 && schneefreiAt(W, i + 0.5, j + 0.5);
  const hT = vh[j * M + i], hR = vh[j * M + i + 1], hB = vh[(j + 1) * M + i + 1], hL = vh[(j + 1) * M + i];
  const sx = isoX(i, j) + ox, sy = isoY(i, j) + oy;
  const tp = (u, v) => {
    const h = hT + (hR - hT) * u + (hL - hT) * v + (hT - hR - hL + hB) * u * v;
    return [sx + (u - v) * HW, sy + (u + v) * HH - h];
  };
  const Tp = [sx, sy - hT], Rp = [sx + HW, sy + HH - hR], Bp = [sx, sy + TH - hB], Lp = [sx - HW, sy + HH - hL];
  const h1 = hash2(i, j, 77), h2 = hash2(i, j, 991);
  const pn = noise(i, j);
  const isWater = t === T.WATER || t === T.BRIDGE;
  const base = tileColor(t === T.ROAD ? T.GRASS : t, pal, pn);
  const varF = isWater ? 0.97 + pn * 0.06 : 0.9 + pn * 0.16 + (h1 - 0.5) * 0.04;
  // Licht an den vier Ecken; dazwischen verläuft es weich (Wasser bleibt flach)
  const VL = isWater ? null : vertexLight(W);
  const lT = VL ? vertexLightAt(W, VL, j * M + i) : 1, lR = VL ? vertexLightAt(W, VL, j * M + i + 1) : 1, lB = VL ? vertexLightAt(W, VL, (j + 1) * M + i + 1) : 1, lL = VL ? vertexLightAt(W, VL, (j + 1) * M + i) : 1;
  const baseOf = (f) => shade(base, varF * f);
  // Gemalter Boden: Textur auf die Raute legen, Hangschatten und Jahreszeit leicht darüber
  const texId = groundTex(W, t, season, i, j);
  const grassArt = texId ? texPattern(c, texId, ox, oy) : null;
  if (phase === 1) {
    c.lineWidth = 0.9;
    if (grassArt && !isWater && texBatch) {
      // Unter deckendem gemaltem Boden reicht eine glatte Grundfarbe; den Boden selbst füllt renderChunk für alle
      // Kacheln mit demselben Bild in einem Zug (ein einziger Pfad hat keine Fugen zwischen den Kacheln)
      c.beginPath(); c.moveTo(Tp[0], Tp[1]); c.lineTo(Rp[0], Rp[1]); c.lineTo(Bp[0], Bp[1]); c.lineTo(Lp[0], Lp[1]); c.closePath();
      c.fillStyle = c.strokeStyle = baseOf(1); c.fill(); c.stroke();
      let q = texBatch.get(texId);
      if (!q) texBatch.set(texId, (q = []));
      q.push(Tp, Rp, Bp, Lp);
      return;
    }
    triFill(c, Tp, Bp, Lp, lT, lB, lL, baseOf, true);
    triFill(c, Tp, Rp, Bp, lT, lR, lB, baseOf, true);
    if (grassArt) {
      c.save();
      c.beginPath(); c.moveTo(Tp[0], Tp[1]); c.lineTo(Rp[0], Rp[1]); c.lineTo(Bp[0], Bp[1]); c.lineTo(Lp[0], Lp[1]); c.closePath();
      if (isWater) c.globalAlpha = 0.85;
      c.fillStyle = grassArt; c.fill();
      c.restore();
    }
    return;
  }
  if (grassArt) {
    c.save();
    // Farbe der Jahreszeit darüber: Sommerwiese im Herbst und Winter stärker, eigene Herbst- und Winterbilder nur leicht;
    // kahler Winter nimmt die Herbstbilder, matter und kälter
    const own = texId !== 'wiese_sommer' || season === 1;
    c.globalAlpha = isWater ? 0 : own ? (season === 4 ? 0.42 : season === 3 ? 0.08 : 0.14) : season === 2 ? 0.5 : season === 4 ? 0.66 : 0.26;
    // (den Hang zeichnet der Lichtverlauf darunter, die Farbe der Jahreszeit liegt eben darüber)
    // (eine Farbe für alles Land, sonst zeichnen sich an der Grenze zweier Bodenarten wieder die Rauten ab)
    if (warmHere && !isWater) c.globalAlpha = 0.14;
    if (c.globalAlpha > 0) { c.beginPath(); c.moveTo(Tp[0], Tp[1]); c.lineTo(Rp[0], Rp[1]); c.lineTo(Bp[0], Bp[1]); c.lineTo(Lp[0], Lp[1]); c.closePath(); c.fillStyle = isWater ? baseOf(1) : shade(landTint(W, tileColor(T.GRASS, pal, pn), i, j, warmHere ? 4 : season), varF); c.fill(); }
    // Hänge auch auf der gemalten Wiese sichtbar machen: Lichtseite heller, Schattenseite dunkler, weich verlaufend
    if (!isWater && Math.max(Math.abs(lT - 1), Math.abs(lR - 1), Math.abs(lB - 1), Math.abs(lL - 1)) > 0.01) {
      c.globalAlpha = 1;
      const tint = t === T.HILLS && felsTile(W, j * N + i) ? (texId === 'schnee' ? slopeTintFirn : slopeTintFels) : season === 3 && !warmHere ? slopeTintSnow : slopeTint;
      triFill(c, Tp, Bp, Lp, lT, lB, lL, tint);
      triFill(c, Tp, Rp, Bp, lT, lR, lB, tint);
    }
    c.restore();
  }

  // Liegengebliebener Schnee in Flecken, je mehr, desto dichter die Decke (die gemalten Winterböden haben ihn schon)
  if (tileSnow > 0 && tileSnow < 1 && !isWater && !(grassArt && season === 3) && !schneefreiAt(W, i + 0.5, j + 0.5)) {
    const n = Math.floor(hash2(i, j, 41) * 4 * tileSnow + tileSnow * 3.2);
    c.fillStyle = 'rgba(242,246,246,0.92)';
    for (let k = 0; k < n; k++) {
      const p = tp(0.2 + hash2(i + k * 5, j, 42) * 0.6, 0.2 + hash2(i, j + k * 5, 43) * 0.6);
      const rr = (4 + hash2(i + k, j + k, 44) * 7) * (0.7 + tileSnow);
      // Gemalte Schneeflecken mit Grashalmen, sonst ein heller Fleck
      const id = `schneefleck_${1 + Math.floor(hash2(i + k * 3, j - k, 45) * 8)}`, im = ART[id], a = P5[id];
      if (im && a) { const w = rr * 2.6, sc = w / (im.width * a[2]); c.drawImage(im, p[0] - a[0] * sc, p[1] - a[1] * sc, w, im.height * a[2] * sc); continue; }
      c.beginPath(); c.ellipse(p[0], p[1], rr, rr * 0.5, 0, 0, Math.PI * 2); c.fill();
    }
  }

  if (isWater) {
    const land = (a, b) => a >= 0 && b >= 0 && a < N && b < N && W.tiles[b * N + a] !== T.WATER && W.tiles[b * N + a] !== T.BRIDGE;
    const nU = land(i, j - 1), nR = land(i + 1, j), nD = land(i, j + 1), nL = land(i - 1, j);
    if (!nU && !nR && !nD && !nL && season !== 3 && !grassArt) {
      const deep = shade(pal.water2, 0.97 + pn * 0.06);
      c.beginPath(); c.moveTo(Tp[0], Tp[1]); c.lineTo(Rp[0], Rp[1]); c.lineTo(Bp[0], Bp[1]); c.lineTo(Lp[0], Lp[1]); c.closePath();
      c.fillStyle = deep; c.fill(); c.strokeStyle = deep; c.lineWidth = 0.9; c.stroke();
    }
    c.strokeStyle = grassArt ? 'rgba(0,0,0,0)' : pal.foam; c.lineWidth = 1.6;
    c.beginPath();
    if (nU) { c.moveTo(Tp[0] + 1, Tp[1] + 1.5); c.lineTo(Rp[0] - 2, Rp[1] + 0.5); }
    if (nR) { c.moveTo(Rp[0] - 2, Rp[1] + 0.5); c.lineTo(Bp[0] + 1, Bp[1] - 1.5); }
    if (nD) { c.moveTo(Bp[0] - 1, Bp[1] - 1.5); c.lineTo(Lp[0] + 2, Lp[1] + 0.5); }
    if (nL) { c.moveTo(Lp[0] + 2, Lp[1] + 0.5); c.lineTo(Tp[0] - 1, Tp[1] + 1.5); }
    c.stroke();
    if (season === 3 && h1 < 0.3 && !grassArt) {
      c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1;
      const a = tp(0.2, 0.5), b = tp(0.6, 0.4);
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
    }
  }

  if (!grassArt && (t === T.GRASS || t === T.FOREST || t === T.HILLS || t === T.SAND)) {
    c.strokeStyle = shade(base, 0.74); c.lineWidth = 1;
    c.beginPath();
    const n = t === T.FOREST ? 4 : t === T.SAND ? 1 : 3;
    for (let k = 0; k < n; k++) {
      const p = tp(0.15 + hash2(i * 3 + k, j, 5) * 0.7, 0.15 + hash2(i, j * 3 + k, 6) * 0.7);
      c.moveTo(p[0], p[1]); c.lineTo(p[0] - 1.2, p[1] - 3.5);
      c.moveTo(p[0] + 1.5, p[1]); c.lineTo(p[0] + 1.8, p[1] - 4);
      c.moveTo(p[0] + 3, p[1]); c.lineTo(p[0] + 4, p[1] - 2.6);
    }
    c.stroke();
    if (t === T.GRASS && pal.flowers.length && h2 < 0.16) {
      const fc = pal.flowers[Math.floor(h1 * pal.flowers.length)];
      for (let k = 0; k < 4; k++) {
        const p = tp(0.2 + hash2(i + k, j, 21) * 0.6, 0.2 + hash2(i, j + k, 22) * 0.6);
        c.fillStyle = fc; c.fillRect(p[0] - 1, p[1] - 2, 2, 2);
      }
    }
    if (t === T.FOREST) {
      c.fillStyle = season === 2 ? '#c9742a' : season === 3 ? '#b9c4c2' : season === 4 ? '#6a5a3a' : '#3d5e2a';
      for (let k = 0; k < 5; k++) { const p = tp(0.1 + hash2(i + k * 7, j, 31) * 0.8, 0.1 + hash2(i, j + k * 7, 32) * 0.8); c.fillRect(p[0], p[1], 2, 1.4); }
    }
    if ((t === T.HILLS || t === T.SAND) && h2 < 0.4) {
      c.fillStyle = shade(base, 0.68);
      const p = tp(0.3 + h1 * 0.4, 0.3 + h2);
      c.beginPath(); c.ellipse(p[0], p[1], 2.4, 1.4, 0, 0, Math.PI * 2); c.fill();
    }
  }
  if (t === T.FIELD && !grassArt) {
    for (let k = 1; k <= 4; k++) {
      const f = k / 5;
      const a = tp(0.04, f), b = tp(0.96, f);
      c.strokeStyle = pal.fieldRow; c.lineWidth = 2;
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
      if (season < 3) {
        c.strokeStyle = pal.crop; c.lineWidth = 1;
        c.beginPath();
        for (let q = 0; q < 5; q++) { const p = tp(0.1 + q * 0.2, f); c.moveTo(p[0], p[1]); c.lineTo(p[0] + 0.5, p[1] - (season === 1 ? 5 : 3)); }
        c.stroke();
      }
    }
  }
}

// Wege und Brücken eines Chunks in gemeinsamen Durchgängen über allen Böden: erst der Rand, dann die Wegdecke. So laufen
// die Stücke benachbarter Kacheln ohne Ringe oder Nähte ineinander. Ein Kranz von einer Kachel um den Chunk schließt die
// Wege an den Chunkgrenzen an; gezeichnet wird nur auf den eigenen Kacheln (minimal größer, damit keine Haarlinie bleibt).
// Straßennetz als Linienzüge: Wegkacheln mit genau zwei Nachbarn bilden Ketten zwischen Kreuzungen, Enden und Brücken.
// Jede Kette wird geglättet (Kreuzungen und Brückenköpfe bleiben fest, kein Punkt weicht mehr als ROAD_DEV Kacheln von
// seiner Kachel ab). So werden aus den Treppen der Wegsuche Bögen und schräge Geraden; die Kacheln selbst bleiben.
const ROAD_DEV = 0.62;
let roadNetW = null, roadNetCache = null;
// Werkzeuge zum Ablaufen der Ketten; inChain merkt sich alle freien Kacheln, die schon in einer Kette liegen
function roadNetTools(W, inChain) {
  const N = W.N, tl = W.tiles;
  const ford = W.ford || new Uint8Array(0);
  const road = (i, j) => i >= 0 && j >= 0 && i < N && j < N && (tl[j * N + i] === T.ROAD || (tl[j * N + i] === T.BRIDGE && !ford[j * N + i]));
  const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  const nbs = (i, j) => D4.filter(([dx, dy]) => road(i + dx, j + dy)).map(([dx, dy]) => [i + dx, j + dy]);
  const free = (i, j) => road(i, j) && tl[j * N + i] === T.ROAD && nbs(i, j).length === 2;
  const walk = (a, b) => {
    // a: Anfang (Kreuzung, Ende oder Brücke), b: erste freie Kachel
    const pts = [[a[0] + 0.5, a[1] + 0.5]], tiles = [a], pin = [true];
    let prev = a, cur = b;
    while (free(cur[0], cur[1]) && !inChain.has(cur[1] * N + cur[0])) {
      inChain.add(cur[1] * N + cur[0]);
      pts.push([cur[0] + 0.5, cur[1] + 0.5]); tiles.push(cur); pin.push(false);
      const nx = nbs(cur[0], cur[1]).find((q) => q[0] !== prev[0] || q[1] !== prev[1]);
      prev = cur; cur = nx;
    }
    if (!free(cur[0], cur[1])) { pts.push([cur[0] + 0.5, cur[1] + 0.5]); tiles.push(cur); pin.push(true); }
    // Brückenköpfe: Ende auf der Kante zur Brücke, damit der Weg nicht ins Wasser ragt
    const brg = (q) => tl[q[1] * N + q[0]] === T.BRIDGE;
    if (brg(tiles[0]) && tiles.length > 1) { pts[0] = [(tiles[0][0] + tiles[1][0]) / 2 + 0.5, (tiles[0][1] + tiles[1][1]) / 2 + 0.5]; }
    const L = tiles.length - 1;
    if (brg(tiles[L]) && L > 0) { pts[L] = [(tiles[L][0] + tiles[L - 1][0]) / 2 + 0.5, (tiles[L][1] + tiles[L - 1][1]) / 2 + 0.5]; }
    return { pts, tiles, pin };
  };
  // Von einer Kreuzung, einem Ende oder einer Brücke aus in jede freie Richtung
  const vonEnde = (i, j, out) => {
    if (!road(i, j) || free(i, j)) return;
    for (const q of nbs(i, j)) if (free(q[0], q[1]) && !inChain.has(q[1] * N + q[0])) out.push(walk([i, j], q));
  };
  // Geschlossene Ringe ohne Kreuzung: an einer Stelle festhalten
  const ring = (i, j, out) => {
    if (!free(i, j) || inChain.has(j * N + i)) return;
    const ch = walk([i, j], nbs(i, j)[0]);
    inChain.add(j * N + i);
    ch.pts.push([i + 0.5, j + 0.5]); ch.tiles.push([i, j]); ch.pin.push(true);
    out.push(ch);
  };
  return { vonEnde, ring };
}
// Glätten: wiederholtes [1 2 1]-Mittel, danach die Abweichung von der eigenen Kachel begrenzen
function roadSmooth(chains) {
  for (const ch of chains) {
    const P = ch.pts, n = P.length, o = P.map((p) => [p[0], p[1]]);
    if (n < 3) continue;
    for (let it = 0; it < 14; it++) {
      const Q = P.map((p) => [p[0], p[1]]);
      for (let k = 1; k < n - 1; k++) if (!ch.pin[k]) { P[k][0] = (Q[k - 1][0] + 2 * Q[k][0] + Q[k + 1][0]) / 4; P[k][1] = (Q[k - 1][1] + 2 * Q[k][1] + Q[k + 1][1]) / 4; }
    }
    for (let k = 0; k < n; k++) {
      const dx = P[k][0] - o[k][0], dy = P[k][1] - o[k][1], d = Math.hypot(dx, dy);
      if (d > ROAD_DEV) { P[k][0] = o[k][0] + (dx / d) * ROAD_DEV; P[k][1] = o[k][1] + (dy / d) * ROAD_DEV; }
    }
    // Zwischenpunkte für runde Bögen (Mitte zwischen zwei Punkten, leicht zur Kurve hin)
    const S = [P[0]];
    for (let k = 1; k < n; k++) {
      const a = P[k - 1], b = P[k], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (k > 1 && k < n - 1) { const a0 = P[k - 2], b1 = P[k + 1]; m[0] += (a[0] + b[0] - a0[0] - b1[0]) / 16; m[1] += (a[1] + b[1] - a0[1] - b1[1]) / 16; }
      S.push(m, b);
    }
    ch.smooth = S;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of S) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    ch.box = [x0, y0, x1, y1];
  }
  for (const ch of chains) if (!ch.smooth) { ch.smooth = ch.pts; const xs = ch.pts.map((p) => p[0]), ys = ch.pts.map((p) => p[1]); ch.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
}
// Ketten nach Chunks (hinzufügen oder entfernen)
function roadChunkKeys(ch) {
  const [bx0, by0, bx1, by1] = ch.box, out = [];
  for (let cy = Math.floor((by0 - 2) / CHUNK); cy <= Math.floor((by1 + 2) / CHUNK); cy++) for (let cx = Math.floor((bx0 - 2) / CHUNK); cx <= Math.floor((bx1 + 2) / CHUNK); cx++) out.push(cy * 100000 + cx);
  return out;
}
function roadNet(W) {
  if (roadNetW === W) return roadNetCache;
  const N = W.N, inChain = new Set(), chains = [], { vonEnde, ring } = roadNetTools(W, inChain);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) vonEnde(i, j, chains);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) ring(i, j, chains);
  roadSmooth(chains);
  const byChunk = new Map();
  for (const ch of chains) for (const k of roadChunkKeys(ch)) { if (!byChunk.has(k)) byChunk.set(k, []); byChunk.get(k).push(ch); }
  roadNetW = W; roadNetCache = { chains, inChain, byChunk };
  return roadNetCache;
}
// Neue oder geänderte Wegkacheln zur Laufzeit (strassen.js, Bautrupps): nur die Ketten in der Nähe neu ablaufen, statt das
// ganze Netz der Karte. Gibt das Rechteck zurück, in dem sich die Linienzüge geändert haben können (oder null).
function roadNetPatch(W, tiles) {
  if (roadNetW !== W || !tiles.length) return null;
  const net = roadNetCache, N = W.N;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const i of tiles) { const x = i % N, y = Math.floor(i / N); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  x0 -= 2; y0 -= 2; x1 += 2; y1 += 2;
  const inR = (t) => t[0] >= x0 && t[0] <= x1 && t[1] >= y0 && t[1] <= y1;
  const weg = new Set();
  for (let cy = Math.floor(y0 / CHUNK); cy <= Math.floor(y1 / CHUNK); cy++) for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) {
    for (const ch of net.byChunk.get(cy * 100000 + cx) || []) if (!weg.has(ch) && ch.tiles.some(inR)) weg.add(ch);
  }
  const cand = [];
  for (const ch of weg) {
    for (const t of ch.tiles) { net.inChain.delete(t[1] * N + t[0]); cand.push(t); }
    for (const k of roadChunkKeys(ch)) { const l = net.byChunk.get(k); if (l) { const r = l.filter((q) => q !== ch); if (r.length) net.byChunk.set(k, r); else net.byChunk.delete(k); } }
  }
  if (weg.size) net.chains = net.chains.filter((ch) => !weg.has(ch));
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) cand.push([i, j]);
  const neu = [], { vonEnde, ring } = roadNetTools(W, net.inChain);
  for (const [i, j] of cand) vonEnde(i, j, neu);
  for (const [i, j] of cand) ring(i, j, neu);
  roadSmooth(neu);
  for (const ch of neu) { net.chains.push(ch); for (const k of roadChunkKeys(ch)) { if (!net.byChunk.has(k)) net.byChunk.set(k, []); net.byChunk.get(k).push(ch); } }
  return [x0, y0, x1, y1];
}

// Landstraßen: so viel breiter als das Pflaster der Städte (Wegdecke gut 22 Bildpunkte, mit Rand 30)
const ROAD_K = 1.75;
// Die Wegtextur etwas dunkler, für den Rand (eine Fläche aus Rand und Ausbuchtungen, ohne doppelt dunkle Stellen)
const darkTexCache = new Map();
function texPatternDark(c, id, ox, oy) {
  const im = ART[id];
  if (!im) return null;
  let cv = darkTexCache.get(id);
  if (!cv || cv.src !== im) {
    cv = makeCanvas(im.width, im.height); cv.src = im;
    const g = cv.getContext('2d');
    g.drawImage(im, 0, 0); g.fillStyle = 'rgba(38,26,12,0.32)'; g.fillRect(0, 0, im.width, im.height);
    darkTexCache.set(id, cv);
  }
  const cache = c.__texD || (c.__texD = {});
  if (!cache[id] || cache[id].cv !== cv) { cache[id] = c.createPattern(cv, 'repeat'); cache[id].cv = cv; }
  const k = im.width / GRASS_TILES;
  cache[id].setTransform(new DOMMatrix([HW / k, HH / k, -HW / k, HH / k, ox, oy]));
  return cache[id];
}
// Stichproben alle knapp 0,2 Kacheln entlang der Wegstücke eines Chunks: Bildpunkt, Richtung und Querrichtung im Bild,
// dazu feste Zufallswerte aus der Lage (gleich in jedem Chunk, der die Stelle zeichnet)
function roadSamples(W, grp, x0, y0, at) {
  const out = [], N = W.N;
  const add = (a, b) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    if (len < 1e-3) return;
    const n = Math.max(1, Math.round(len / 0.19));
    for (let m = 0; m < n; m++) {
      const t = (m + 0.5) / n, x = a[0] + dx * t, y = a[1] + dy * t;
      if (x < x0 - 1.5 || y < y0 - 1.5 || x > x0 + CHUNK + 1.5 || y > y0 + CHUNK + 1.5) continue;
      const i = Math.floor(x), j = Math.floor(y);
      if (i < 0 || j < 0 || i >= N || j >= N || W.tiles[j * N + i] !== T.ROAD) continue;
      const p = at(x, y), p2 = at(x + (dx / len) * 0.1, y + (dy / len) * 0.1);
      let tx = p2[0] - p[0], ty = p2[1] - p[1];
      const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const hx = Math.round(x * 24), hy = Math.round(y * 24);
      const h = []; for (let q = 0; q < 10; q++) h.push(hash2(hx, hy, 4101 + q * 37));
      out.push({ x: p[0], y: p[1], tx, ty, nx: -ty, ny: tx, h, cut: m === 0 });
    }
  };
  for (const g of grp.segs) for (const q of g.tarms) add([g.i + 0.5, g.j + 0.5], q);
  for (const pc of grp.pcs) { for (let k = 1; k < pc.tp.length; k++) add(pc.tp[k - 1], pc.tp[k]); }
  return out;
}
// Eine Ellipse längs des Weges, um off Bildpunkte quer versetzt
function blob(c, q, off, r, ka, kb) {
  const cx = q.x + q.nx * off, cy = q.y + q.ny * off, a = Math.atan2(q.ty, q.tx);
  c.moveTo(cx + Math.cos(a) * r * ka, cy + Math.sin(a) * r * ka);
  c.ellipse(cx, cy, r * ka, r * kb, a, 0, Math.PI * 2);
}
// Abnutzung eines Fuhrwegs: zwei Karrenspuren, Matschflecken, Pfützen (im Frühjahr, Herbst und kahlen Winter mehr,
// im Sommer kaum, unter Schnee keine), ein Grasstreifen in der Mitte im Frühjahr und Sommer, Steine am Rand
function roadWear(c, sm, K, look) {
  if (!sm.length) return;
  const snow = look === 3, rut = 3.2 * K;
  // Matschflecken auf der Decke
  c.beginPath();
  for (const q of sm) if (q.h[6] < 0.3) blob(c, q, (q.h[7] - 0.5) * 9 * K, 4 + q.h[8] * 5, 1.5, 0.55);
  c.fillStyle = snow ? 'rgba(80,72,64,0.12)' : 'rgba(52,36,18,0.17)'; c.fill();
  // Karrenspuren: leicht schlingernd, unterbrochen, wo eine Stichprobenkette neu ansetzt
  for (const side of [-1, 1]) {
    c.beginPath();
    let open = false;
    for (const q of sm) {
      const off = side * (rut + (q.h[9] - 0.5) * 1.4), x = q.x + q.nx * off, y = q.y + q.ny * off;
      if (q.cut || !open) { c.moveTo(x, y); open = true; } else c.lineTo(x, y);
    }
    c.strokeStyle = snow ? 'rgba(70,58,46,0.3)' : 'rgba(44,29,13,0.34)'; c.lineWidth = 2.3; c.stroke();
    c.save(); c.translate(0, 1); c.strokeStyle = snow ? 'rgba(255,255,255,0.18)' : 'rgba(232,212,170,0.13)'; c.lineWidth = 1; c.stroke(); c.restore();
  }
  // Grasstreifen zwischen den Spuren
  if (look === 0 || look === 1) {
    c.beginPath();
    for (const q of sm) if (q.h[2] > 0.4) blob(c, q, (q.h[5] - 0.5) * 1.5, 1.6 + q.h[0] * 1.2, 1.7, 0.55);
    c.fillStyle = look === 0 ? 'rgba(92,118,46,0.34)' : 'rgba(104,112,48,0.26)'; c.fill();
  }
  // Pfützen in den Spuren, mit dem Himmel darin
  const pw = snow ? 0 : look === 1 ? 0.018 : look === 0 ? 0.07 : 0.09;
  if (pw) {
    const pud = sm.filter((q) => q.h[4] < pw);
    if (pud.length) {
      const offOf = (q) => (q.h[1] < 0.5 ? -1 : 1) * rut;
      // zwei ineinander laufende Lachen, nasser dunkler Rand, darin trüb der Himmel
      const along = (q, d) => ({ ...q, x: q.x + q.tx * d, y: q.y + q.ty * d });
      const lache = (dy, k) => { c.beginPath(); for (const q of pud) { const r = 3 + q.h[3] * 3.5; blob(c, along({ ...q, y: q.y + dy }, -r * 0.55), offOf(q), r * k, 1.5, 0.55); blob(c, along({ ...q, y: q.y + dy }, r * 0.6), offOf(q) + (q.h[7] - 0.5) * 2, r * k * (0.6 + q.h[8] * 0.4), 1.5, 0.5); } };
      lache(0.3, 1.15); c.fillStyle = 'rgba(40,28,14,0.45)'; c.fill();
      lache(0, 0.95); c.fillStyle = 'rgba(62,54,40,0.85)'; c.fill();
      lache(-0.3, 0.7); c.fillStyle = look === 4 ? 'rgba(112,120,124,0.55)' : 'rgba(104,118,124,0.5)'; c.fill();
      c.beginPath(); for (const q of pud) blob(c, along({ ...q, y: q.y - 0.8 }, q.h[5] * 2 - 1), offOf(q) + 0.5, 0.9 + q.h[3] * 0.8, 2, 0.3); c.fillStyle = 'rgba(220,228,232,0.32)'; c.fill();
    }
  }
  // Steine und Kiesel am Wegrand
  c.beginPath();
  for (const q of sm) if (q.h[8] < 0.13) blob(c, q, (q.h[9] < 0.5 ? -1 : 1) * (6.2 * K + q.h[0] * 3), 1 + q.h[1] * 1.1, 1.2, 0.75);
  c.fillStyle = snow ? 'rgba(110,104,98,0.7)' : 'rgba(118,110,96,0.85)'; c.fill();
}

function drawRoads(c, W, x0, y0, ox, oy, pal, season) {
  const N = W.N, M = W.M, vh = W.vh;
  const corner = (i, j) => {
    const hT = vh[j * M + i], hR = vh[j * M + i + 1], hB = vh[(j + 1) * M + i + 1], hL = vh[(j + 1) * M + i];
    const sx = isoX(i, j) + ox, sy = isoY(i, j) + oy;
    return (u, v) => [sx + (u - v) * HW, sy + (u + v) * HH - (hT + (hR - hT) * u + (hL - hT) * v + (hT - hR - hL + hB) * u * v)];
  };
  // Bildpunkt zu einer Stelle in Kachelkoordinaten (mit Geländehöhe)
  const at = (x, y) => { const i = Math.min(N - 1, Math.max(0, Math.floor(x))), j = Math.min(N - 1, Math.max(0, Math.floor(y))); return corner(i, j)(x - i, y - j); };
  const net = roadNet(W);
  const segs = [];
  for (let j = y0 - 1; j <= y0 + CHUNK; j++) for (let i = x0 - 1; i <= x0 + CHUNK; i++) {
    if (!isRoadish(W, i, j)) continue;
    const bridge = W.tiles[j * N + i] === T.BRIDGE, lift = bridge ? 4 : 0, tp = corner(i, j);
    const ctr = tp(0.5, 0.5); ctr[1] -= lift;
    // Kettenkacheln zeichnet der geglättete Linienzug; Kreuzungen verbinden sich hier nur untereinander und mit Brücken
    const chained = net.inChain.has(j * N + i);
    const arms = [], tarms = [];
    const link = (a, b2) => isRoadish(W, a, b2) && (bridge || !net.inChain.has(b2 * N + a)) && !chained;
    if (link(i, j - 1)) { arms.push(tp(0.5, 0)); tarms.push([i + 0.5, j]); }
    if (link(i + 1, j)) { arms.push(tp(1, 0.5)); tarms.push([i + 1, j + 0.5]); }
    if (link(i, j + 1)) { arms.push(tp(0.5, 1)); tarms.push([i + 0.5, j + 1]); }
    if (link(i - 1, j)) { arms.push(tp(0, 0.5)); tarms.push([i, j + 0.5]); }
    for (const q of arms) q[1] -= lift;
    segs.push({ i, j, bridge, chained, ctr, arms, tarms, tex: bridge ? null : roadTex(W, i, j, season) });
  }
  if (!segs.length) return;
  // Stücke der geglätteten Ketten in diesem Chunk, nach Wegtextur getrennt
  const pieces = [];
  const inBox = (p) => p[0] >= x0 - 2 && p[0] <= x0 + CHUNK + 2 && p[1] >= y0 - 2 && p[1] <= y0 + CHUNK + 2;
  for (const ch of net.byChunk.get(Math.floor(y0 / CHUNK) * 100000 + Math.floor(x0 / CHUNK)) || []) {
    const S = ch.smooth;
    let cur = null;
    for (let k = 0; k < S.length; k++) {
      const p = S[k], q = S[Math.min(S.length - 1, k + 1)];
      if (!inBox(p) && !inBox(q) && !(k > 0 && inBox(S[k - 1]))) { cur = null; continue; }
      const t = ch.tiles[Math.min(ch.tiles.length - 1, Math.round(k / 2))];
      const bt = W.tiles[t[1] * N + t[0]] === T.BRIDGE;
      const tex = roadTex(W, t[0], t[1], season);
      if (!cur || cur.tex !== tex) {
        if (cur) { cur.pts.push(at(p[0], p[1])); cur.tp.push(p); }
        cur = { tex, pts: [], tp: [] }; pieces.push(cur);
      }
      const sp = at(p[0], p[1]);
      if (bt) sp[1] -= 4;
      cur.pts.push(sp); cur.tp.push(p);
    }
  }
  // nur Kacheln mit Weg in der Nähe gehören in die Schablone
  const near = new Set();
  for (const g of segs) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) near.add((g.j + dj) * N + g.i + di);
  c.save();
  c.beginPath();
  for (let j = y0; j < y0 + CHUNK; j++) for (let i = x0; i < x0 + CHUNK; i++) {
    if (!near.has(j * N + i)) continue;
    const tp = corner(i, j), e = 0.03;
    const q = [tp(-e, -e), tp(1 + e, -e), tp(1 + e, 1 + e), tp(-e, 1 + e)];
    c.moveTo(q[0][0], q[0][1]); c.lineTo(q[1][0], q[1][1]); c.lineTo(q[2][0], q[2][1]); c.lineTo(q[3][0], q[3][1]); c.closePath();
  }
  c.clip();
  c.lineCap = 'round'; c.lineJoin = 'round';
  // Pfad aller Stücke einer Gruppe; Sackgassen als kleiner Fleck; dazu die geglätteten Kettenstücke als Bögen
  const trace = (list, dot, pcs) => {
    c.beginPath();
    for (const g of list) {
      if (g.chained) continue;
      if (!g.arms.length) { c.moveTo(g.ctr[0] + dot, g.ctr[1]); c.ellipse(g.ctr[0], g.ctr[1], dot, dot / 2, 0, 0, Math.PI * 2); continue; }
      for (const q of g.arms) { c.moveTo(g.ctr[0], g.ctr[1]); c.lineTo(q[0], q[1]); }
    }
    for (const pc of pcs || []) {
      const P = pc.pts;
      if (P.length < 2) continue;
      c.moveTo(P[0][0], P[0][1]);
      for (let k = 1; k < P.length - 1; k++) c.quadraticCurveTo(P[k][0], P[k][1], (P[k][0] + P[k + 1][0]) / 2, (P[k][1] + P[k + 1][1]) / 2);
      c.lineTo(P[P.length - 1][0], P[P.length - 1][1]);
    }
  };
  const ground = segs.filter((g) => !g.bridge), bridges = segs.filter((g) => g.bridge);
  const byTex = new Map();
  for (const g of ground) { const k = g.tex || ''; if (!byTex.has(k)) byTex.set(k, { segs: [], pcs: [] }); byTex.get(k).segs.push(g); }
  for (const pc of pieces) { const k = pc.tex || ''; if (!byTex.has(k)) byTex.set(k, { segs: [], pcs: [] }); byTex.get(k).pcs.push(pc); }
  // Steinstraßen über Land: das Pflaster der Städte, aber so breit wie ein Fuhrweg
  const texId = (k) => (k === 'steinweg' ? 'pflaster' : k);
  const art = (k) => (k ? texPattern(c, texId(k), ox, oy) : null);
  const rc = pal.road;
  // Landstraßen sind breiter als das Pflaster der Städte: ein Fuhrweg, auf dem zwei Karren knapp aneinander vorbeikommen
  const K = (k) => (k === 'pflaster' ? 1 : ROAD_K);
  if (ground.length || pieces.length) {
    // Saum ins Gras: festgetretene, nasse Erde neben dem Weg
    for (const [k, grp] of byTex) { trace(grp.segs, 9 * K(k), grp.pcs); c.strokeStyle = 'rgba(40,28,14,0.16)'; c.lineWidth = 19.5 * K(k) + (k === 'pflaster' ? 0 : 5); c.stroke(); }
    // Stichproben entlang der Wege (in Kachelkoordinaten, damit benachbarte Chunks dieselben Flecken zeichnen)
    const samp = new Map();
    for (const [k, grp] of byTex) if (k && k !== 'pflaster' && k !== 'steinweg') samp.set(k, roadSamples(W, grp, x0, y0, at));
    // Rand: dieselbe Wegtextur, dunkler, mit unebenen Ausbuchtungen
    for (const [k, grp] of byTex) {
      const dpat = k ? texPatternDark(c, texId(k), ox, oy) : null;
      trace(grp.segs, 8.5 * K(k), grp.pcs); c.strokeStyle = dpat || shade(rc, 0.62); c.lineWidth = 17 * K(k); c.stroke();
      if (!dpat) { trace(grp.segs, 8.5); c.fillStyle = shade(rc, 0.62); c.fill(); }
      const sm = samp.get(k);
      if (sm && dpat) { c.beginPath(); for (const q of sm) if (q.h[0] < 0.6) blob(c, q, (q.h[1] < 0.5 ? -1 : 1) * (8.5 * K(k) - 1), 3 + q.h[2] * 5, 1.5, 0.8); c.fillStyle = dpat; c.fill(); }
    }
    // Wegdecke, ebenfalls mit welligem Rand
    for (const [k, grp] of byTex) {
      const pat = art(k);
      trace(grp.segs, 6.5 * K(k), grp.pcs); c.strokeStyle = pat || rc; c.lineWidth = 12.5 * K(k); c.stroke();
      trace(grp.segs, 6.5 * K(k)); c.fillStyle = pat || rc; c.fill();
      const sm = samp.get(k);
      if (sm && pat) { c.beginPath(); for (const q of sm) if (q.h[3] < 0.5) blob(c, q, (q.h[4] < 0.5 ? -1 : 1) * (6.2 * K(k) - 1.5), 2.5 + q.h[5] * 4, 1.6, 0.75); c.fillStyle = pat; c.fill(); }
    }
    // Fuhrweg: Spuren der Karren, Matsch, Pfützen, Gras in der Mitte, Steine am Rand
    for (const [k, sm] of samp) roadWear(c, sm, K(k), season);
    // Ohne gemalte Textur: Fahrspuren und Steinchen wie bisher
    for (const g of byTex.get('')?.segs || []) {
      c.strokeStyle = shade(rc, 0.88); c.lineWidth = 1.2;
      for (const q of g.arms) {
        c.beginPath(); c.moveTo(g.ctr[0] - 2.5, g.ctr[1]); c.lineTo(q[0] - 2.5, q[1]); c.moveTo(g.ctr[0] + 2.5, g.ctr[1]); c.lineTo(q[0] + 2.5, q[1]); c.stroke();
      }
      const h1 = hash2(g.i, g.j, 77), h2 = hash2(g.i, g.j, 991);
      if (h1 < 0.55) { c.fillStyle = shade(rc, 0.7); c.fillRect(g.ctr[0] - 4 + h1 * 8, g.ctr[1] - 1 + h2 * 3, 2, 1.5); c.fillRect(g.ctr[0] + 2 - h2 * 6, g.ctr[1] + 1, 1.5, 1.2); }
    }
  }
  // Brücken: gemalte Holzbrücken aus York, je nach den Anschlüssen gerade (x, y) oder als Ecke; sonst dunkler Rahmen
  // mit Bohlen darüber
  const painted = bridges.length && ART.york_bruecke_x ? bridges.filter((g) => drawBridgeSprite(c, W, g)) : [];
  if (painted.length) bridges.splice(0, bridges.length, ...bridges.filter((g) => !painted.includes(g)));
  if (bridges.length) {
    trace(bridges, 8.5); c.strokeStyle = '#5a4128'; c.lineWidth = 17; c.stroke();
    trace(bridges, 6.5); c.strokeStyle = '#8f6e44'; c.lineWidth = 13; c.stroke();
    c.strokeStyle = 'rgba(50,32,16,0.55)'; c.lineWidth = 1; c.lineCap = 'butt';
    c.beginPath();
    for (const g of bridges) for (const q of g.arms) {
      const nx = -(q[1] - g.ctr[1]), ny = q[0] - g.ctr[0], nl = Math.hypot(nx, ny) || 1;
      for (let k = 1; k < 5; k++) {
        const px = g.ctr[0] + (q[0] - g.ctr[0]) * (k / 5), py = g.ctr[1] + (q[1] - g.ctr[1]) * (k / 5);
        c.moveTo(px + (nx / nl) * 6, py + (ny / nl) * 6); c.lineTo(px - (nx / nl) * 6, py - (ny / nl) * 6);
      }
    }
    c.stroke();
  }
  c.restore();
}

// Ein Brückenstück: Anschlüsse nach Himmelsrichtung im Bild (NW = −x, NO = −y, SO = +x, SW = +y)
// Stege der Häfen: das Brückenfeld zwischen Kai und Liegeplatz; Richtung 'x' oder 'y' und die Seegegend des Hafens
let pierMap = null;
function pierAt(W, i, j) {
  if (!pierMap || pierMap.W !== W) {
    pierMap = { W, m: new Map() };
    // Jeder Liegeplatz hat seinen Steg (große Städte bis zu vier), nicht nur der erste
    for (const s of W.sites) {
      if (!s.quay || !s.dock) continue;
      for (const bt of s.berths || [{ quay: s.quay }]) {
        const qx = Math.floor(bt.quay.x), qy = Math.floor(bt.quay.y);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (W.tiles[(qy + dy) * W.N + qx + dx] === T.BRIDGE && !(W.ford && W.ford[(qy + dy) * W.N + qx + dx])) pierMap.m.set((qy + dy) * W.N + qx + dx, { d: dx ? 'x' : 'y', g: seeGegend(s) });
      }
    }
  }
  return pierMap.m.get(j * W.N + i) || null;
}
function drawBridgeSprite(c, W, g) {
  const { i, j } = g, N = W.N;
  const road = (a, b2) => isRoadish(W, a, b2);
  const nw = road(i - 1, j), so = road(i + 1, j), no = road(i, j - 1), sw = road(i, j + 1);
  let name;
  if ((nw || so) && !(no || sw)) name = 'bruecke_x';
  else if ((no || sw) && !(nw || so)) name = 'bruecke_y';
  else if (nw && no && !so && !sw) name = 'bruecke_ecke_nw_no';
  else if (nw && sw && !so && !no) name = 'bruecke_ecke_nw_sw';
  else if (so && no && !nw && !sw) name = 'bruecke_ecke_so_no';
  else if (so && sw && !nw && !no) name = 'bruecke_ecke_so_sw';
  else {
    // Kreuzung oder Ende: nach dem Wasser quer dazu
    const wet = (a, b2) => W.tiles[b2 * N + a] === T.WATER;
    name = wet(i, j - 1) || wet(i, j + 1) ? 'bruecke_x' : 'bruecke_y';
  }
  // Steg vom Kai zum Liegeplatz der Schiffe, längs x oder y: in der Bauweise der Seegegend (Holzsteg im Norden, Mole im
  // Süden); solange das Bild unterwegs ist, lieber nichts als die Brücke; ohne eigenes Bild der gemalte Steg
  const pier = pierAt(W, i, j);
  if (pier) {
    const kid = kaiPick(pier.g, `steg_${pier.d}`);
    if (kid === null) return true;
    const sid = kid || thPick(`steg_${pier.d}`), a = sid && P5[sid], im = sid && ART[sid];
    if (a && im) { const [x, y] = g.ctr; c.drawImage(im, x - a[0], y - a[1] + (kid ? 0 : 4), im.width * a[2], im.height * a[2]); return true; }
  }
  // Breite Brücken aus dem Blender-Baukasten (tools/bruecken_baukasten.py), so breit wie die Landstraße, damit ein
  // Karren darüber passt: ein Steinbogen an gepflasterten Straßen, in und vor den Städten und in Flandern, sonst eine
  // Jochbrücke aus Holz. Die Fahrbahn liegt so hoch wie der Weg auf der Brücke. Solange das Bild lädt, die alte gemalte.
  const nid = kitPick(`bruecke_${brueckeArt(W, i, j)}_${name.replace('bruecke_', '')}`);
  if (nid) {
    const a = P5[nid], im = ART[nid], [x, y] = g.ctr;
    c.drawImage(im, x - a[0], y + 4 - a[1], im.width * a[2], im.height * a[2]);
    return true;
  }
  // In Flandern Steinbrücken mit Bögen
  const fl = ART.fl_steinbruecke_x && inFlandersXY(i + 0.5, j + 0.5);
  const id = fl ? flId(`stein${name}`) : yorkId(name), a = P5[id], im = ART[id];
  if (!a || !im) return false;
  const [x, y] = g.ctr;
  c.drawImage(im, x - a[0], y - a[1] + 2, im.width * a[2], im.height * a[2]);
  return true;
}
// Bild eines Baukastenteils (P5 'haus_<key>'), Winterbild im Winter; null, solange es lädt (dann angefordert)
function kitPick(key) {
  if (!P5[`haus_${key}`]) return null;
  const id = kitId(key);
  if (ART[id]) return id;
  wantArt(id);
  return null;
}
// Holz oder Stein, für die ganze Brücke gleich: alle zusammenhängenden Brückenfelder bekommen dieselbe Bauart. Stein,
// wenn die Straße an einem ihrer Enden gepflastert ist (Stadtgassen, ausgebaute Steinstraße), wenn sie in oder vor
// einer Stadt liegt oder in Flandern, wo die Städte früh steinerne Brücken bauten.
let brueckeCache = null;
function brueckeArt(W, i, j) {
  if (!brueckeCache || brueckeCache.W !== W) brueckeCache = { W, m: new Map() };
  const N = W.N, k0 = j * N + i, m = brueckeCache.m;
  if (m.has(k0)) return m.get(k0);
  const brueck = (k) => W.tiles[k] === T.BRIDGE && !(W.ford && W.ford[k]);
  const kette = [k0], seen = new Set([k0]);
  for (let q = 0; q < kette.length && kette.length < 400; q++) {
    const k = kette[q], x = k % N, y = (k - x) / N;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = (y + dy) * N + x + dx;
      if (!seen.has(n) && x + dx >= 0 && x + dx < N && y + dy >= 0 && y + dy < N && brueck(n)) { seen.add(n); kette.push(n); }
    }
  }
  let stein = false;
  for (const k of kette) {
    const x = k % N, y = (k - x) / N;
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tx = roadTex(W, x + dx, y + dy, 1);
      if (tx === 'pflaster' || tx === 'steinweg') { stein = true; break; }
    }
    if (stein) break;
  }
  if (!stein) {
    const k = kette[Math.floor(kette.length / 2)], x = (k % N) + 0.5, y = Math.floor(k / N) + 0.5;
    stein = sitesNear(W, x, y, 24).some((s) => (s.cityWall || s.type === 'stadt') && Math.hypot(s.x - x, s.y - y) < (s.clear || 8) + 6) ||
      inFlandersXY(x, y);
  }
  const art = stein ? 'stein' : 'holz';
  for (const k of kette) m.set(k, art);
  return art;
}

// ---------------------------------------------------------------- Weiche Bodenübergänge
// Jede Bodenart wird über eine Maske gezeichnet, deren Rand dort, wo eine andere Bodenart oder Wasser angrenzt, mit einem
// durchgehenden Rauschen (in Weltkoordinaten, also ohne Nähte zwischen den Chunks) nach außen gewellt und leicht weich
// gezeichnet ist. Die Bodenarten liegen in fester Reihenfolge übereinander (Wiese unten, Schnee oben). So gehen Wald,
// Wiese, Heide, Sand und Fels in Bögen ineinander über, und Ufer verlaufen geschwungen statt in Rautentreppen.
const LAYER_ORDER = [/^wiese/, /^weide/, /^steppe/, /^moorgras/, /^trocken/, /^karg/, /^acker|^feld/, /^heide/, /^garrigue/, /^waldboden/, /^ortsboden/, /^schlamm/, /^kies/, /^sand/, /^fels/, /^klippe/, /^schnee/];
const layerRank = (id) => { const k = LAYER_ORDER.findIndex((r) => r.test(id)); return k < 0 ? LAYER_ORDER.length : k; };
let groundNoise = null;
function softGround(c, cvs, W, x0, y0, ox, oy, cs, look) {
  const N = W.N, M = W.M, vh = W.vh, R = 2;
  groundNoise = groundNoise || makeNoise(7717);
  // Gemalter Boden der Kacheln im Chunk und im Rand (Wasser zählt nicht)
  const tex = new Map(), ids = new Set();
  for (let j = y0 - R; j < y0 + CHUNK + R; j++) for (let i = x0 - R; i < x0 + CHUNK + R; i++) {
    if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const t = W.tiles[j * N + i];
    if (t === T.WATER || t === T.BRIDGE) continue;
    const id = groundTex(W, t, look, i, j);
    if (!id || !ART[id]) continue;
    tex.set(j * N + i, id); ids.add(id);
  }
  if (!ids.size) return true;
  const inChunk = (i, j) => i >= x0 && j >= y0 && i < x0 + CHUNK && j < y0 + CHUNK;
  const tileQuad = (g, i, j, e = 0) => {
    const sx = isoX(i, j) + ox, sy = isoY(i, j) + oy;
    g.moveTo(sx, sy - vh[j * M + i] - e); g.lineTo(sx + HW + e, sy + HH - vh[j * M + i + 1]); g.lineTo(sx, sy + TH - vh[(j + 1) * M + i + 1] + e); g.lineTo(sx - HW - e, sy + HH - vh[(j + 1) * M + i]); g.closePath();
  };
  // Umriss aller Kacheln des Chunks (ein Hauch größer gegen Haarlinien an den Chunkgrenzen): Schablone für den Saum
  const vx = (i, j) => isoX(i, j) + ox, vy = (i, j) => isoY(i, j) + oy - vh[j * M + i], E = 0.6;
  const outline = (g) => {
    g.beginPath();
    g.moveTo(vx(x0, y0), vy(x0, y0) - E);
    for (let i = x0 + 1; i <= x0 + CHUNK; i++) g.lineTo(vx(i, y0) + E * 0.9, vy(i, y0) - E * 0.45);
    for (let j = y0 + 1; j <= y0 + CHUNK; j++) g.lineTo(vx(x0 + CHUNK, j) + E * 0.9, vy(x0 + CHUNK, j) + E * 0.45);
    for (let i = x0 + CHUNK - 1; i >= x0; i--) g.lineTo(vx(i, y0 + CHUNK) - E * 0.9, vy(i, y0 + CHUNK) + E * 0.45);
    for (let j = y0 + CHUNK - 1; j >= y0; j--) g.lineTo(vx(x0, j) - E * 0.9, vy(x0, j) - E * 0.45);
    g.closePath();
  };
  const order = [...ids].sort((a, b) => layerRank(a) - layerRank(b) || (a < b ? -1 : 1));
  // Unter Land am Wasser liegt auch Wasser: Zieht sich das Ufer zurück, sieht man dort Wasser statt der Grundfarbe.
  // Wasser- und Uferkacheln in einem Pfad je Wasserart, so bleiben zwischen ihnen keine Haarlinien.
  const wet = (i, j) => { const t = i >= 0 && j >= 0 && i < N && j < N ? W.tiles[j * N + i] : T.WATER; return t === T.WATER || t === T.BRIDGE; };
  const wgroups = new Map();
  for (let j = y0; j < y0 + CHUNK; j++) for (let i = x0; i < x0 + CHUNK; i++) {
    let wi = -1;
    if (wet(i, j)) wi = j * N + i;
    else for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]]) if (wet(i + dx, j + dy) && i + dx >= 0 && j + dy >= 0 && i + dx < N && j + dy < N) { wi = (j + dy) * N + i + dx; break; }
    if (wi < 0) continue;
    const wid = groundTex(W, T.WATER, look, wi % N, Math.floor(wi / N));
    if (!wid || !ART[wid]) continue;
    if (!wgroups.has(wid)) wgroups.set(wid, []);
    wgroups.get(wid).push(i, j);
  }
  for (const [wid, list] of wgroups) {
    const wpat = texPattern(c, wid, ox, oy);
    if (!wpat) continue;
    c.beginPath();
    for (let k = 0; k < list.length; k += 2) tileQuad(c, list[k], list[k + 1], 0.5);
    c.fillStyle = wpat; c.fill();
  }
  // Zugehörigkeit einer Kachel zur Ebene: Land dieser oder einer höheren Bodenart (die höhere liegt ohnehin darüber)
  const rankAt = new Map();
  for (const [k, id] of tex) rankAt.set(k, layerRank(id));
  const member = (i, j, rank) => { const r = rankAt.get(j * N + i); return r !== undefined && r >= rank ? 1 : 0; };
  // Je Bodenart: Die Form folgt einem Feld, das an jeder Kachelecke den Anteil der vier Kacheln dort angibt, bilinear
  // in Teilfelder verteilt und mit Rauschen in Weltkoordinaten gewellt (darum ohne Nähte an den Chunkgrenzen). Volle
  // Kacheln und die Teilfelder darüber werden direkt mit dem Muster gefüllt; zwei halb durchsichtige Konturstriche um die
  // Teilfelder geben den weichen Saum nach außen (innen deckt das gleiche Muster sie zu).
  const S = 7;
  for (const id of order) {
    const rank = layerRank(id), field = /^acker|^feld/.test(id), amp = field ? 0.12 : 0.5;
    const pat = texPattern(c, id, ox, oy);
    if (!pat) continue;
    const fill = new Path2D(), edge = new Path2D();
    let edges = 0;
    // Wert des Feldes an einem Teilfeld (in Teilfeld-Koordinaten der ganzen Welt), zwischengespeichert: gehört es zur Ebene?
    const cornerMemo = new Map(), inMemo = new Map();
    const corner = (vi, vj) => { const k = vj * (N + 1) + vi; let v = cornerMemo.get(k); if (v === undefined) { v = (member(vi - 1, vj - 1, rank) + member(vi, vj - 1, rank) + member(vi - 1, vj, rank) + member(vi, vj, rank)) / 4; cornerMemo.set(k, v); } return v; };
    const inside = (gx, gy) => {
      const k = gy * 1e6 + gx; let v = inMemo.get(k);
      if (v !== undefined) return v;
      const i = Math.floor(gx / S), j = Math.floor(gy / S), u = (gx - i * S + 0.5) / S, w = (gy - j * S + 0.5) / S;
      const f = corner(i, j) * (1 - u) * (1 - w) + corner(i + 1, j) * u * (1 - w) + corner(i + 1, j + 1) * u * w + corner(i, j + 1) * (1 - u) * w;
      v = f + (fbm(groundNoise, (i + u) * 0.9, (j + w) * 0.9, 2) - 0.5) * amp > 0.5;
      inMemo.set(k, v); return v;
    };
    for (let j = y0 - 1; j < y0 + CHUNK + 1; j++) for (let i = x0 - 1; i < x0 + CHUNK + 1; i++) {
      if (i < 0 || j < 0 || i >= N || j >= N) continue;
      const own = inChunk(i, j);
      const m = (a, b) => member(i + a, j + b, rank);
      const cT = (m(-1, -1) + m(0, -1) + m(-1, 0) + m(0, 0)) / 4, cR = (m(0, -1) + m(1, -1) + m(0, 0) + m(1, 0)) / 4;
      const cB = (m(0, 0) + m(1, 0) + m(0, 1) + m(1, 1)) / 4, cL = (m(-1, 0) + m(0, 0) + m(-1, 1) + m(0, 1)) / 4;
      const lo = Math.min(cT, cR, cB, cL), hi = Math.max(cT, cR, cB, cL);
      if (hi + amp / 2 <= 0.5) continue;
      if (lo - amp / 2 > 0.5) { if (own) tileQuad(fill, i, j, 0.5); continue; }
      const hT = vh[j * M + i], hR = vh[j * M + i + 1], hB = vh[(j + 1) * M + i + 1], hL = vh[(j + 1) * M + i];
      const sx = isoX(i, j) + ox, sy = isoY(i, j) + oy;
      const tp = (u, v) => [sx + (u - v) * HW, sy + (u + v) * HH - (hT + (hR - hT) * u + (hL - hT) * v + (hT - hR - hL + hB) * u * v)];
      const quad = (g, u0, v0, u1, v1) => { const a = tp(u0, v0), b = tp(u1, v0), d = tp(u1, v1), e = tp(u0, v1); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(d[0], d[1]); g.lineTo(e[0], e[1]); g.closePath(); };
      const e = 0.02;
      for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) {
        const gx = i * S + a, gy = j * S + b;
        if (!inside(gx, gy)) continue;
        if (own) quad(fill, a / S - e, b / S - e, (a + 1) / S + e, (b + 1) / S + e);
        // Saum nur an Teilfeldern am Rand der Form
        if (inside(gx - 1, gy) && inside(gx + 1, gy) && inside(gx, gy - 1) && inside(gx, gy + 1)) continue;
        quad(edge, a / S, b / S, (a + 1) / S, (b + 1) / S);
        edges++;
      }
    }
    c.fillStyle = pat; c.fill(fill);
    if (!edges) continue;
    // Saum: durch den Umriss des Chunks, damit er an den Chunkgrenzen nahtlos in den des Nachbarn übergeht
    c.save(); outline(c); c.clip();
    c.strokeStyle = pat; c.lineJoin = 'round';
    const soft = field ? 0.5 : 1;
    c.globalAlpha = 0.22; c.lineWidth = 14 * soft; c.stroke(edge);
    c.globalAlpha = 0.3; c.lineWidth = 8 * soft; c.stroke(edge);
    c.globalAlpha = 0.4; c.lineWidth = 3.5 * soft; c.stroke(edge);
    c.restore();
  }
  return true;
}

// ---------------------------------------------------------------- Kleinkram am Boden
// tools/bodenkram.py, gepackt mit tools/bodenkram_packen.py: Äste, Zweige, Laub, Nadelstreu, Steine, Felsbrocken,
// Grasbüschel, Wildblumen, Farn, Pilze, Disteln und Maulwurfshügel. Fest je Feld (hash2) nach Bodenart, Klimazone und
// Jahreszeit gewählt und in die Bodenstücke gemalt: Das kostet nur beim Bau eines Stücks etwas. Nicht in und um Orte,
// nicht auf Äckern, Wegen, Sand und Wasser; an Gebäuden nur Gras und Kiesel. Fehlt ein Bild für die Jahreszeit (im
// Schnee haben nur Äste, Steine, Felsen und dürre Halme eines), bleibt die Stelle frei.
const BODENKRAM_P5 = {"ast_1":[10.33,6.27,0.5],"ast_1_kahl":[10.0,6.27,0.5],"ast_1_winter":[10.33,6.27,0.5],"ast_2":[8.0,5.27,0.5],"ast_2_kahl":[7.67,5.27,0.5],"ast_2_winter":[8.0,5.27,0.5],"ast_3":[6.33,4.27,0.5],"ast_3_kahl":[6.0,4.27,0.5],"ast_3_winter":[6.33,4.27,0.5],"blumen_blau":[6.67,8.27,0.5],"blumen_gelb":[5.67,8.93,0.5],"blumen_rot":[5.0,7.93,0.5],"blumen_weiss":[6.67,8.27,0.5],"distel":[4.67,11.6,0.5],"farn":[10.67,8.27,0.5],"farn_herbst":[10.67,8.27,0.5],"fels_1":[9.67,8.6,0.5],"fels_1_herbst":[9.67,8.6,0.5],"fels_1_winter":[9.67,8.6,0.5],"fels_2":[9.67,8.6,0.5],"fels_2_herbst":[9.67,8.6,0.5],"fels_2_winter":[9.67,8.6,0.5],"fels_moos":[10.33,8.93,0.5],"fels_moos_herbst":[10.33,8.93,0.5],"fels_moos_winter":[10.33,8.93,0.5],"fliegenpilz":[6.67,6.93,0.5],"gras_1":[6.33,9.27,0.5],"gras_1_herbst":[6.33,9.27,0.5],"gras_1_kahl":[6.33,9.27,0.5],"gras_1_winter":[6.33,9.27,0.5],"gras_2":[8.33,9.6,0.5],"gras_2_herbst":[8.33,9.6,0.5],"gras_2_kahl":[8.33,9.6,0.5],"gras_2_winter":[8.33,9.6,0.5],"gras_trocken":[7.33,9.93,0.5],"laub_1":[11.67,5.6,0.5],"laub_1_herbst":[11.67,5.6,0.5],"laub_1_kahl":[11.67,5.6,0.5],"laub_2":[7.67,4.6,0.5],"laub_2_herbst":[7.67,4.6,0.5],"laub_2_kahl":[7.67,4.6,0.5],"maulwurf":[7.0,4.27,0.5],"nadelstreu":[6.33,4.93,0.5],"pilze":[6.67,6.6,0.5],"steine_1":[4.33,6.6,0.5],"steine_1_winter":[4.0,6.6,0.5],"steine_2":[7.67,4.93,0.5],"steine_2_winter":[7.67,4.93,0.5],"steine_3":[8.33,3.27,0.5],"steine_3_winter":[8.33,3.27,0.5],"zweige_1":[8.0,7.93,0.5],"zweige_1_kahl":[8.0,7.93,0.5],"zweige_2":[11.0,5.6,0.5],"zweige_2_kahl":[11.0,5.6,0.5]};
const BK = {
  wald: [['ast_1', 3], ['ast_2', 3], ['ast_3', 2], ['zweige_1', 3], ['zweige_2', 2], ['laub_1', 4], ['laub_2', 3], ['farn', 3], ['pilze', 1], ['fliegenpilz', 0.4], ['steine_1', 0.8], ['fels_moos', 0.8], ['gras_1', 1]],
  nadel: [['nadelstreu', 4], ['zweige_1', 2], ['ast_2', 2], ['ast_3', 1], ['farn', 1], ['pilze', 1], ['fliegenpilz', 0.5], ['fels_moos', 1], ['steine_2', 0.6]],
  wiese: [['gras_1', 4], ['gras_2', 3], ['blumen_weiss', 1.6], ['blumen_gelb', 1.6], ['blumen_blau', 0.7], ['blumen_rot', 0.6], ['steine_1', 1], ['steine_3', 0.8], ['maulwurf', 0.9], ['zweige_2', 0.4], ['fels_1', 0.3]],
  huegel: [['steine_1', 2], ['steine_2', 2], ['steine_3', 1.5], ['fels_1', 1.5], ['fels_2', 1.2], ['gras_2', 2], ['gras_1', 1]],
  trocken: [['gras_trocken', 4], ['distel', 2], ['steine_1', 2], ['steine_2', 1.5], ['fels_2', 1], ['zweige_2', 0.8]],
  fels: [['steine_1', 2], ['steine_2', 2], ['steine_3', 1], ['fels_1', 1], ['fels_2', 1]],
  haus: [['gras_1', 2], ['gras_2', 1], ['steine_3', 1]],
};
// Gewicht je Jahreszeit (look: 0 Frühling, 1 Sommer, 2 Herbst, 3 Schnee, 4 kahler Winter)
function bkGewicht(name, w, look) {
  if (name.startsWith('blumen')) return look === 0 ? w * 1.6 : look === 1 ? w : 0;
  if (name.startsWith('pilze') || name === 'fliegenpilz') return look === 2 ? w * 2.2 : look === 1 ? w * 0.6 : 0;
  if (name.startsWith('laub')) return look === 2 ? w * 2 : look === 4 ? w * 1.3 : w * 0.7;
  return w;
}
function bkBild(name, look, schnee) {
  const da = (n) => (BODENKRAM_P5[n] && ART['bk_' + n] ? n : null);
  if (schnee) return da(name + '_winter');
  if (look === 2) return da(name + '_herbst') || da(name);
  if (look >= 3) return da(name + '_kahl') || da(name + '_herbst') || da(name);
  return da(name);
}
function bkWahl(liste, h, look) {
  let sum = 0;
  for (const [n, w] of liste) sum += bkGewicht(n, w, look);
  let x = h * sum;
  for (const [n, w] of liste) { x -= bkGewicht(n, w, look); if (x < 0) return n; }
  return null;
}
function drawBodenkram(c, W, x0, y0, ox, oy, season) {
  if (!ART.bk_steine_1) return;   // Bogen noch nicht geladen (onArt baut die Bodenstücke dann neu)
  const N = W.N, M = W.M, vh = W.vh, keep = W.treeKeep;
  for (let j = y0; j < y0 + CHUNK; j++) for (let i = x0; i < x0 + CHUNK; i++) {
    const k = j * N + i, t = W.tiles[k];
    if (t !== T.GRASS && t !== T.FOREST && t !== T.HILLS) continue;
    const kp = keep ? keep[k] : 0;
    if (kp === 2) continue;
    const h0 = hash2(i, j, 4711);
    const warm = schneefreiAt(W, i + 0.5, j + 0.5);
    const look = season === 3 && warm ? 4 : season;
    const schnee = season === 3 && !warm && tileSnow > 0.5;
    const tex = groundTex(W, t, season, i, j);
    if (tex === 'schlamm' || (tex && tex.startsWith('klippe'))) continue;
    let liste, n;
    if (kp === 1) { if (t !== T.GRASS || h0 > 0.22) continue; liste = BK.haus; n = 1; }
    else if (tex === 'fels' || tex === 'fels_winter') { liste = BK.fels; n = h0 < 0.5 ? 1 : 0; }
    else if (tex === 'schnee') { liste = BK.fels; n = h0 < 0.18 ? 1 : 0; }
    else if (t === T.FOREST) { liste = W.elev[k] > 56 || hash2(i >> 1, j >> 1, 4713) < 0.25 ? BK.nadel : BK.wald; n = h0 < 0.6 ? 1 : 2; }
    else if (warm || bodenZone(W, i, j) === 'karg') { liste = BK.trocken; n = h0 < 0.32 ? 1 : 0; }
    else if (t === T.HILLS) { liste = BK.huegel; n = h0 < 0.5 ? 1 : 0; }
    else { liste = BK.wiese; n = h0 < 0.44 ? 1 : h0 < 0.52 ? 2 : 0; }
    if (!n) continue;
    const hT = vh[j * M + i], hR = vh[j * M + i + 1], hB = vh[(j + 1) * M + i + 1], hL = vh[(j + 1) * M + i];
    const sx = isoX(i, j) + ox, sy = isoY(i, j) + oy;
    for (let q = 0; q < n; q++) {
      const name = bkWahl(liste, hash2(i + q * 7, j - q * 3, 4717), look);
      const id = name && bkBild(name, look, schnee);
      if (!id) continue;
      const a = BODENKRAM_P5[id], im = ART['bk_' + id];
      const u = 0.22 + hash2(i, j + q * 11, 4719) * 0.56, v = 0.22 + hash2(i + q * 13, j, 4721) * 0.56;
      const hh = hT + (hR - hT) * u + (hL - hT) * v + (hT - hR - hL + hB) * u * v;
      const px = sx + (u - v) * HW, py = sy + (u + v) * HH - hh;
      c.drawImage(im, px - a[0], py - a[1], im.width * a[2], im.height * a[2]);
    }
  }
}

function renderChunk(cx, cy, cs = 1) {
  renderStats.chunks++;
  const W = G.world;
  const season = lookSeason();
  const pal = lookPal();
  tileSnow = snowLevel();
  const pad = chunkPad(W, cx, cy);
  const cvs = makeCanvas(Math.ceil(CHUNK * TW * cs), Math.ceil((CHUNK * TH + pad + 4) * cs));
  const c = cvs.getContext('2d');
  c.scale(cs, cs);
  const x0 = cx * CHUNK, y0 = cy * CHUNK;
  const ox = -isoX(x0, y0 + CHUNK), oy = -isoY(x0, y0) + pad;
  const noise = getPatchNoise();
  texBatch = new Map();
  for (let j = y0; j < y0 + CHUNK; j++) for (let i = x0; i < x0 + CHUNK; i++) drawTile(c, W, i, j, ox, oy, pal, season, noise, 1);
  if (!softGround(c, cvs, W, x0, y0, ox, oy, cs, season)) {
    for (const [id, q] of texBatch) {
      c.beginPath();
      for (let k = 0; k < q.length; k += 4) { c.moveTo(q[k][0], q[k][1]); c.lineTo(q[k + 1][0], q[k + 1][1]); c.lineTo(q[k + 2][0], q[k + 2][1]); c.lineTo(q[k + 3][0], q[k + 3][1]); c.closePath(); }
      c.fillStyle = texPattern(c, id, ox, oy); c.fill();
    }
  }
  texBatch = null;
  for (let j = y0; j < y0 + CHUNK; j++) for (let i = x0; i < x0 + CHUNK; i++) drawTile(c, W, i, j, ox, oy, pal, season, noise, 2);
  // Kleinkram nur, wo man ihn erkennen kann (die fernen Stufen sind ein Viertel so groß oder kleiner)
  if (cs >= 0.5) drawBodenkram(c, W, x0, y0, ox, oy, season);
  drawRoads(c, W, x0, y0, ox, oy, pal, season);
  drawFords(c, W, x0, y0, ox, oy, season);
  drawQuays(c, W, x0, y0, ox, oy);
  return { cvs, x: -ox, y: -oy, s: cs, w: CHUNK * TW, h: CHUNK * TH + pad + 4 };
}

// Furten (world.js, placeFords): flaches, helles Wasser über einer Kiesbank, zwei Reihen Trittsteine von Ufer zu Ufer und
// ein paar Wellen, wo das Wasser über die Steine läuft. Im Winter liegt Eis am Rand.
function drawFords(c, W, x0, y0, ox, oy, season) {
  if (!W.fords || !W.fords.length) return;
  const list = W.fords.filter((f) => f.x > x0 - 8 && f.x < x0 + CHUNK + 8 && f.y > y0 - 8 && f.y < y0 + CHUNK + 8);
  if (!list.length) return;
  const N = W.N, M = W.M, vh = W.vh;
  c.save();
  // Nur die Furtfelder dieses Chunks: Die Nachbarn malen ihren Teil selbst, und aufs Ufer kommt nichts
  c.beginPath();
  let any = false;
  for (let j = y0; j < y0 + CHUNK; j++) for (let i = x0; i < x0 + CHUNK; i++) {
    if (!W.ford[j * N + i]) continue;
    any = true;
    const sx = isoX(i, j) + ox, sy = isoY(i, j) + oy, h = vh[j * M + i];
    c.moveTo(sx, sy - h - 0.6); c.lineTo(sx + HW + 0.6, sy + HH - vh[j * M + i + 1]); c.lineTo(sx, sy + 2 * HH - vh[(j + 1) * M + i + 1] + 0.6); c.lineTo(sx - HW - 0.6, sy + HH - vh[(j + 1) * M + i]); c.closePath();
  }
  if (!any) { c.restore(); return; }
  c.clip();
  const P0 = (x, y) => [isoX(x, y) + ox, isoY(x, y) + oy];
  for (const f of list) {
    const L = Math.hypot(f.ax - f.bx, f.ay - f.by), dx = (f.ax - f.bx) / L, dy = (f.ay - f.by) / L;
    // Kiesbank: ein heller Streifen quer durch den Fluss
    const band = (w, col) => {
      const q = [P0(f.bx + f.ux * w, f.by + f.uy * w), P0(f.ax + f.ux * w, f.ay + f.uy * w), P0(f.ax - f.ux * w, f.ay - f.uy * w), P0(f.bx - f.ux * w, f.by - f.uy * w)];
      c.fillStyle = col; c.beginPath(); c.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) c.lineTo(q[k][0], q[k][1]); c.closePath(); c.fill();
    };
    band(1.05, season === 3 ? 'rgba(214,226,232,0.22)' : 'rgba(176,160,112,0.16)');
    band(0.62, season === 3 ? 'rgba(232,240,244,0.3)' : 'rgba(196,178,128,0.26)');
    const r = mulberry32(Math.floor(f.x * 131 + f.y * 17));
    for (let s = 0.35; s < L - 0.3; s += 0.4) {
      for (const side of [-0.3, 0.3]) {
        const o = side + (r() - 0.5) * 0.14, t = s + (r() - 0.5) * 0.12;
        const [sx, sy] = P0(f.bx + dx * t + f.ux * o, f.by + dy * t + f.uy * o);
        const rr = 2 + r() * 1.5;
        c.fillStyle = 'rgba(40,52,58,0.35)'; c.beginPath(); c.ellipse(sx + 0.6, sy + 1, rr * 1.35, rr * 0.7, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = season === 3 ? '#c9cdd0' : '#86827a'; c.beginPath(); c.ellipse(sx, sy, rr * 1.3, rr * 0.72, 0, 0, Math.PI * 2); c.fill();
        c.fillStyle = season === 3 ? '#eef2f4' : '#aba79c'; c.beginPath(); c.ellipse(sx - 0.5, sy - 0.6, rr * 0.75, rr * 0.4, 0, 0, Math.PI * 2); c.fill();
      }
      // Wellen flussab hinter den Steinen (nicht auf dem Eis)
      if (r() < 0.6 && !W.frozen) {
        const [wx, wy] = P0(f.bx + dx * s + f.ux * 0.75, f.by + dy * s + f.uy * 0.75);
        c.strokeStyle = 'rgba(240,248,252,0.55)'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(wx - 3, wy); c.quadraticCurveTo(wx, wy - 1.5, wx + 3, wy); c.stroke();
      }
    }
  }
  c.restore();
}

// Weit herausgezoomt: die Bodenkachel halb (lv 1) oder ein Viertel so groß (lv 2), gleich in dieser Größe gemalt. Sonst
// würden Dutzende großer Kacheln je Bild stark verkleinert gezeichnet (teuer, und es flimmert). Bis 0.8.34 wurde dafür
// erst die volle Kachel gemalt und dann verkleinert; volle und kleine Kacheln zusammen passten nicht in den Speicher,
// und ganz draußen wurde jede Sekunde der halbe Boden neu gemalt.
function getChunkLod(cx, cy, lv) {
  const key = (cy * G.world.CN + cx) * 8 + 4 + lv;
  let ch = chunkCache.get(key);
  if (ch) { chunkCache.delete(key); chunkCache.set(key, ch); return ch; }
  ch = renderChunk(cx, cy, 1 / (1 << lv));
  chunkCache.set(key, ch);
  trimChunks(ch.cvs.width * ch.cvs.height);
  return ch;
}
// Speicher für Bodenkacheln begrenzen (rund 40 Millionen Bildpunkte), aber nie weniger als gerade sichtbar
function trimChunks(px) {
  const max = Math.max(chunksVisible * 2 + 6, Math.floor(40e6 / px));
  while (chunkCache.size > max) chunkCache.delete(chunkCache.keys().next().value);
}
// Je näher die Kamera, desto feiner werden die Kacheln gerendert (Speicher bleibt begrenzt)
function getChunk(cx, cy, cs = 1) {
  const key = (cy * G.world.CN + cx) * 8 + cs;
  let ch = chunkCache.get(key);
  if (ch) { chunkCache.delete(key); chunkCache.set(key, ch); return ch; }
  ch = renderChunk(cx, cy, cs);
  chunkCache.set(key, ch);
  trimChunks(ch.cvs.width * ch.cvs.height);
  return ch;
}

// Erdscholle an den vorderen Kartenrändern (Diorama)
function drawSlab(c, minX, maxX, minY, maxY) {
  const W = G.world, N = W.N, M = W.M;
  const season = lookSeason();
  const face = (a, b, hA, hB, t, side) => {
    const aB = [a[0], a[1] + hA + SLAB], bB = [b[0], b[1] + hB + SLAB];
    const f = side === 'L' ? 1 : 0.8;
    poly(c, [a, b, bB, aB], shade('#6b4a30', f));
    const mid = (p, q, k) => [p[0], p[1] + (q[1] - p[1]) * k];
    poly(c, [mid(a, aB, 0.55), mid(b, bB, 0.55), bB, aB], shade('#5d5750', f));
    poly(c, [mid(a, aB, 0.8), mid(b, bB, 0.8), bB, aB], shade('#4a453f', f));
    const water = t === T.WATER || t === T.BRIDGE;
    poly(c, [a, b, [b[0], b[1] + 5], [a[0], a[1] + 5]], water ? shade('#3f7a9c', f) : season === 3 ? shade('#e8eded', f) : shade(season === 4 ? '#7f8a50' : '#5f8f3a', f));
    const p = lerp2(a, b, 0.4);
    c.fillStyle = 'rgba(30,20,10,0.25)'; c.fillRect(p[0], p[1] + 22, 3, 2);
  };
  if (maxY >= N - 4) {
    for (let i = Math.max(0, Math.floor(minX) - 2); i < Math.min(N, Math.ceil(maxX) + 2); i++) {
      const hA = W.vh[N * M + i], hB = W.vh[N * M + i + 1];
      face([isoX(i, N), isoY(i, N) - hA], [isoX(i + 1, N), isoY(i + 1, N) - hB], hA, hB, W.tiles[(N - 1) * N + i], 'L');
    }
  }
  if (maxX >= N - 4) {
    for (let j = Math.max(0, Math.floor(minY) - 2); j < Math.min(N, Math.ceil(maxY) + 2); j++) {
      const hA = W.vh[j * M + N], hB = W.vh[(j + 1) * M + N];
      face([isoX(N, j), isoY(N, j) - hA], [isoX(N, j + 1), isoY(N, j + 1) - hB], hA, hB, W.tiles[j * N + N - 1], 'R');
    }
  }
}

function drawWaterShimmer(c, minX, maxX, minY, maxY) {
  if (lookSeason() === 3) return;
  const W = G.world, N = W.N;
  const i0 = Math.max(0, Math.floor(minX)), i1 = Math.min(N - 1, Math.ceil(maxX));
  const j0 = Math.max(0, Math.floor(minY)), j1 = Math.min(N - 1, Math.ceil(maxY));
  const t = G.time;
  c.lineWidth = 1.3;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (W.tiles[j * N + i] !== T.WATER) continue;
    const h = hash2(i, j, 31);
    if (h > 0.3) continue;
    const a = Math.sin(t * 1.7 + h * 60);
    if (a < 0.1) continue;
    const x = isoX(i + 0.5, j + 0.5) + Math.sin(t * 0.6 + h * 9) * 5, y = isoY(i + 0.5, j + 0.5) + (h - 0.15) * 40;
    c.strokeStyle = `rgba(255,255,255,${0.32 * a})`;
    c.beginPath(); c.moveTo(x - 5, y); c.lineTo(x + 4, y); c.stroke();
  }
}

// ---------------------------------------------------------------- Figuren
const HORSES = { klepper: '#7a5232', saumpferd: '#6b5a44', maultier: '#5a4637', zelter: '#b8b0a2', renner: '#8c4a22', schlachtross: '#2e2925', kastilier: '#d6d0c4' };

function drawHorse(c, col, t, moving, look) {
  const s = moving ? Math.sin(t * 9) * 3 : 0;
  c.strokeStyle = shade(col, 0.7); c.lineWidth = 2.4; c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-7, -7); c.lineTo(-7 + s, 0);
  c.moveTo(-4, -7); c.lineTo(-4 - s, 0);
  c.moveTo(5, -7); c.lineTo(5 - s, 0);
  c.moveTo(8, -7); c.lineTo(8 + s, 0);
  c.stroke();
  c.fillStyle = '#2a2018';
  for (const x of [-7 + s, -4 - s, 5 - s, 8 + s]) c.fillRect(x - 1.2, -1, 2.4, 1.5);
  c.fillStyle = col;
  c.strokeStyle = OUTLINE; c.lineWidth = 0.9;
  c.beginPath(); c.ellipse(0, -10, 10.5, 4.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(6, -13); c.lineTo(11, -20); c.lineTo(14, -18); c.lineTo(9, -10); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(13.5, -19, 3.8, 2.1, 0.4, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = shade(col, 1.18); c.beginPath(); c.ellipse(-2, -12, 6, 1.6, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = shade(col, 0.5); c.lineWidth = 2;
  c.beginPath(); c.moveTo(-10, -11); c.quadraticCurveTo(-14, -9, -13, -4); c.stroke();
  c.beginPath(); c.moveTo(9, -17); c.lineTo(7, -13); c.stroke();
  if (look) {
    c.fillStyle = look.tunic;
    c.globalAlpha = 0.9;
    c.beginPath(); c.moveTo(-8, -13); c.lineTo(6, -13); c.lineTo(7, -6); c.lineTo(-9, -6); c.closePath(); c.fill();
    c.globalAlpha = 1;
    c.fillStyle = look.trim; c.fillRect(-8, -7.5, 15, 1.3);
  }
  c.lineCap = 'butt';
}

// Kriegslanze aus dem Meshy-Modell (tools/meshy_lanze.py, gerendert wie die Handdinge) mit flatterndem Wimpel in der
// Wappenfarbe (tools/wimpel.py: sechs Bilder einer Welle, Magenta wird umgefärbt). Aufrecht im Schritt pendelt sie leicht,
// beim Ansturm liegt sie waagerecht in Reitrichtung und wird dabei so verkürzt, wie es der Blick von schräg oben zeigt.
// Beim Tjost dieselbe Haltung mit der bemalten Turnierlanze (Meshy) ohne Wimpel.
const WIMPEL = { bilder: 6, anker: [2.1, 22.3], laenge: 0.9, ppm: 128 };   // aus tools/wimpel_nach.py
// Gebrochene Lanze: nur das Stück bis zur Bruchstelle (Anteil der Länge vor dem Griff), dort zersplittert
const LANCE_BRUCH = 0.34;
function drawLance3d(c, u, col) {
  // Beim Tjost (u.lance) die bemalte Turnierlanze ohne Wimpel, sonst die Kriegslanze
  const tjost = !!u.lance || !!u.lanceBroken, dir = u._dir ?? dirIndex(u.dirX ?? 0, u.dirY ?? 1);
  const id = `${tjost ? 'turnierlanze' : 'kriegslanze'}_${LONG_VIEW[dir]}`, g = GEG3[id];
  if (!g || !wantArt(`g3_${id}`)) return false;
  const spr = figSprite(`g3_${id}`, '#808080');
  if (!spr) return false;
  const s = UPM / g[3], down = !!u.lanceDown, mv = u.moving ? (u.run ? 1 : 0.5) : 0;
  // Richtung des Schafts im Bild (Figur gespiegelt: vorn ist immer +x) und Verkürzung der Länge
  let ang, fac = 1;
  if (down) {
    const dx = u.dirX ?? 0, dy = u.dirY ?? 1, sx = Math.abs(dx - dy), sy = (dx + dy) * 0.5, l = Math.hypot(sx, sy) || 1;
    ang = Math.atan2(sy, sx) - 0.04; fac = Math.max(0.5, l / Math.hypot(dx, dy || 1e-6) / Math.SQRT2);
  } else ang = -Math.PI / 2 + 0.1 + Math.sin(G.time * (u.run ? 9 : 5) + (u.id || 0)) * 0.035 * mv;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const T = c.getTransform();
  c.transform(ca * fac, sa * fac, -sa, ca, 0, 0);
  const im = figSS != null ? lodAt(spr.mips[0], figSS * s) : lodOf(spr.mips[0], c, s);
  if (u.lanceBroken) {
    // Schaft bis zur Bruchstelle, dort helle Splitter (frisches Holz) in alle Richtungen
    const bx = (spr.w - g[0]) * s * LANCE_BRUCH;
    c.save(); c.beginPath(); c.rect(-g[0] * s - 2, -g[1] * s - 2, g[0] * s + bx + 2, spr.h * s + 4); c.clip();
    c.drawImage(im, -g[0] * s, -g[1] * s, spr.w * s, spr.h * s);
    c.restore();
    c.lineCap = 'round';
    const sp = [[3.6, -1.1, '#d9c69a'], [4.4, 0.2, '#c9b083'], [3.0, 1.1, '#e3d3a8'], [2.2, -1.7, '#a8875a']];
    for (const [l, w, cl] of sp) { c.strokeStyle = cl; c.lineWidth = 0.7; c.beginPath(); c.moveTo(bx - 0.8, w * 0.3); c.lineTo(bx + l * 0.8, w); c.stroke(); }
    c.setTransform(T);
    return true;
  }
  c.drawImage(im, -g[0] * s, -g[1] * s, spr.w * s, spr.h * s);
  // Wimpel kurz unter der Spitze: aufrecht weht er nach hinten weg, eingelegt liegt er schmal am Schaft entlang
  const tip = (spr.w - g[0]) * s, at = tip - 0.42 * UPM;
  const f = Math.floor(G.time * (6 + 8 * mv) + (u.id || 0) * 1.7) % WIMPEL.bilder;
  const ws = !tjost && wantArt(`wimpel_${f}`) && figSprite(`wimpel_${f}`, col);
  if (ws && (figSS == null || figSS > 0.3)) {
    const k = UPM / WIMPEL.ppm, wim = figSS != null ? lodAt(ws.mips[0], figSS * k) : lodOf(ws.mips[0], c, k);
    c.setTransform(T);
    const px = ca * at * fac, py = sa * at * fac;
    if (down) {
      // nach hinten längs des Schafts, schmal (das Tuch dreht sich im Fahrtwind)
      c.transform(-ca * fac, -sa * fac, -sa * 0.5, ca * 0.5, px, py);
    } else {
      // vom Schaft nach hinten, im Stehen etwas kürzer und hängend
      const len = 0.75 + 0.25 * mv, droop = (1 - mv) * 0.35;
      c.transform(-len, droop * len, 0, 1, px, py);
    }
    c.drawImage(wim, -WIMPEL.anker[0] * k, -WIMPEL.anker[1] * k, ws.w * k, ws.h * k);
  }
  c.setTransform(T);
  return true;
}
function drawLance(c, u, by) {
  const col = (u.lookObj && u.lookObj.tunic) || (u.kind === 'player' ? playerColor() : '#9a2f2a');
  c.translate(3, by - 12);
  if (drawLance3d(c, u, col)) { c.translate(-3, 12 - by); return; }
  c.save();
  c.lineCap = 'round';
  if (u.lanceBroken) {
    c.strokeStyle = '#e2d4b0'; c.lineWidth = 2.4;
    c.beginPath(); c.moveTo(-6, 2); c.lineTo(9, -1); c.stroke();
    c.strokeStyle = '#b89a6a'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(9, -1); c.lineTo(12, -3); c.moveTo(9, -1); c.lineTo(11.5, 1); c.stroke();
  } else if (u.lanceDown) {
    c.strokeStyle = '#e8dcc0'; c.lineWidth = 2.6;
    c.beginPath(); c.moveTo(-9, 2); c.lineTo(36, -4); c.stroke();
    c.strokeStyle = col; c.lineWidth = 2.6;
    c.beginPath(); for (const a of [0.15, 0.45, 0.75]) { c.moveTo(-9 + 45 * a, 2 - 6 * a); c.lineTo(-9 + 45 * (a + 0.12), 2 - 6 * (a + 0.12)); } c.stroke();
    c.fillStyle = '#c8cdd2'; c.beginPath(); c.moveTo(1, -3.5); c.lineTo(5, -0.5); c.lineTo(1, 3); c.closePath(); c.fill();
  } else {
    c.strokeStyle = '#e8dcc0'; c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(0, 6); c.lineTo(3, -34); c.stroke();
    const w = Math.sin(G.time * 4 + u.id) * 1.5;
    c.fillStyle = col; c.beginPath(); c.moveTo(3, -33); c.lineTo(13, -30 + w); c.lineTo(3, -27); c.closePath(); c.fill();
  }
  c.restore();
  c.translate(-3, 12 - by);
}

// ---------------------------------------------------------------- Gegenstände (tools/gegenstaende.py)
// Waffen, Schilde und Werkzeuge aus den gemalten Bögen. Je Bild: Griffpunkt (x, y in Bildpunkten), Länge (lange Dinge) oder
// Höhe (Schilde, Gefäße) in Metern, Bildpunkte je Meter und bei langen Dingen der Winkel, in dem sie gemalt waren.
// Lange Dinge liegen waagerecht (Griffende links, Kopf rechts, Klinge unten) und werden um den Griff in die Hand gedreht.
const GEG = {knueppel:[13.5,10.8,0.8,128,142.6],langschwert:[12.3,14.6,0.95,128,-44.6],kriegshammer:[13.6,21.3,0.8,128,143.1],speer:[103.9,11.7,2.1,128,-43.4],streitaxt:[14.6,23.8,0.85,128,-40.7],kurzbogen:[78.3,5.1,1.2,128,-44.3],armbrust:[34.4,53.3,0.85,128,-30.4],axt:[12.7,17.7,0.75,128,-145.6],hammer:[27.8,36.8,0.4,256,138.0],hacke:[27.0,57.5,1.1,128,-131.6],sichel:[7.5,20.1,0.5,128,-131.9],heugabel:[83.9,21.5,1.6,128,138.9],besen:[77.6,25.6,1.3,128,135.6],angelrute:[23.6,26.9,3.0,128,-39.7],wanderstab:[133.5,27.5,1.7,128,-132.5],kruecke:[152.3,31.6,1.3,128,-52.8],holzschild:[32.3,38.4,0.6,128],holzschild_innen:[32.6,38.4,0.6,128],rundschild:[45.0,51.2,0.8,128],rundschild_innen:[45.5,51.2,0.8,128],langschild:[35.2,70.4,1.1,128],langschild_innen:[34.8,70.4,1.1,128],wappenschild:[34.9,51.2,0.8,128],wappenschild_innen:[34.9,51.2,0.8,128],bettelschale:[17.9,12.8,0.1,256],krug:[25.9,35.8,0.28,256],becher:[11.9,15.4,0.12,256]};
const UPM = FIG3D_H / 1.8;   // Figureneinheiten je Meter
// Gegenstand an der aktuellen Stelle zeichnen: um den Griff gedreht (ang), vergrößert (sc), Magenta umgefärbt (color)
function drawGeg(c, name, ang = 0, sc = 1, color = null, dir = null, arms = null) {
  // Gibt es das Ding als Meshy-Modell, den Blick passend zur Richtung der Figur nehmen
  const n3 = geg3Name(name, dir);
  const g = n3 && wantArt(`g3_${n3}`) ? GEG3[n3] : GEG[name], id = g === GEG3[n3] ? `g3_${n3}` : `geg_${name}`;
  if (!g || !ART[id]) return false;
  const spr = arms && n3 ? armsSprite(id, arms, color || '#808080') : figSprite(id, color || '#808080');
  if (!spr) return false;
  const s = (UPM / g[3]) * sc;
  // Gedreht und wieder zurück statt save/restore (bei 1000 Figuren spürbar); beim Malen einer Figur ist ihr Maßstab bekannt
  if (ang) c.rotate(ang);
  const im = figSS != null ? lodAt(spr.mips[0], figSS * s) : lodOf(spr.mips[0], c, s);
  c.drawImage(im, -g[0] * s, -g[1] * s, spr.w * s, spr.h * s);
  if (ang) c.rotate(-ang);
  return true;
}
// Bildschirmmaßstab der Figur, die gerade gemalt wird (drawModel3d), sonst null
let figSS = null;
// Waffe -> Bild und Größe (Kurzschwert, Ritterschwert und die langen Bögen nach dem Vorbild der gemalten)
const WEAPON_GEG = {
  knueppel: ['knueppel', 1], kurzschwert: ['langschwert', 0.74], langschwert: ['langschwert', 1], ritterschwert: ['langschwert', 1.12],
  speer: ['speer', 1], streitaxt: ['streitaxt', 1], kriegshammer: ['kriegshammer', 1], kurzbogen: ['kurzbogen', 1],
  langbogen: ['kurzbogen', 1.45], eibenbogen: ['kurzbogen', 1.5], armbrust: ['armbrust', 1],
  // Weitere Waffen (tools/waffen_neu.py): nur als 3D-Blicke, gedreht nach der Richtung der Figur
  dolch: ['dolch', 1], beil: ['beil', 1], falchion: ['falchion', 1], streitkolben: ['streitkolben', 1], daenenaxt: ['daenenaxt', 1],
  wurfspeer: ['wurfspeer', 1], schleuder: ['schleuder', 1],
  // Pilgerstab (W39): nur als 3D-Blicke, mannshoch, die Hand am Lederband
  pilgerstab: ['pilgerstab', 1],
  // Bauerngerät des Aufgebots: die gemalte Heugabel, Sense und Hacke aus den Meshy-Handdingen der Dorfleute
  mistgabel: ['heugabel', 1], sense: ['sense', 1], feldhacke: ['hacke', 1],
};
const SHIELD_GEG = { holzschild: 'holzschild', rundschild: 'rundschild', drachenschild: 'langschild', wappenschild: 'wappenschild' };
const TOOL_GEG = { hacke: 'hacke', sichel: 'sichel', axt: 'axt', hammer: 'hammer', gabel: 'heugabel', besen: 'besen' };
// Handdinge aus Meshy-Modellen (tools/gegenstaende_render.py, _nach.py): je Ding mehrere Blicke, damit es sich mit der Figur
// dreht. Schilde um die Hochachse (0° Schauseite … 180° Rückseite), lange Dinge um ihre Längsachse (0° flach … 80° hochkant).
// GEG3: Blick -> [Griff x, Griff y, Länge oder Höhe in Metern, Bildpunkte je Meter]
// GEG3-ANFANG (erzeugt aus assets/gegenstaende3d/gegenstaende.json)
const GEG3 = {"axt_0":[13.8,5.0,0.9,128],"axt_45":[13.8,5.0,0.9,128],"axt_80":[13.8,5.0,0.9,128],"beil_0":[12.4,3.0,0.6,128],"beil_45":[12.4,3.0,0.6,128],"beil_80":[12.4,3.0,0.6,128],"daenenaxt_0":[62.1,3.0,1.62,128],"daenenaxt_45":[62.1,4.0,1.62,128],"daenenaxt_80":[62.1,4.0,1.62,128],"dolch_0":[12.6,9.0,0.38,256],"dolch_45":[12.6,8.0,0.38,256],"dolch_80":[12.7,6.0,0.38,256],"drachenschild_0":[30.0,71.0,1.1,128],"drachenschild_135":[22.0,71.0,1.1,128],"drachenschild_180":[30.0,71.0,1.1,128],"drachenschild_45":[22.5,71.0,1.1,128],"drachenschild_75":[13.0,71.0,1.1,128],"fackel_0":[20.0,5.0,0.6,128],"fackel_45":[20.0,5.0,0.6,128],"fackel_80":[20.0,4.0,0.6,128],"falchion_0":[11.5,7.5,0.9,128],"falchion_45":[11.5,5.5,0.9,128],"falchion_80":[11.5,3.5,0.9,128],"hacke_0":[16.6,20.5,1.3,128],"hacke_45":[16.6,13.0,1.3,128],"hacke_80":[16.6,4.5,1.3,128],"hammer_0":[15.3,19.0,0.4,256],"hammer_45":[15.3,16.0,0.4,256],"hammer_80":[15.3,7.5,0.4,256],"holzschild_0":[23.0,45.0,0.7,128],"holzschild_135":[17.5,45.0,0.7,128],"holzschild_180":[23.0,45.0,0.7,128],"holzschild_45":[17.5,45.0,0.7,128],"holzschild_75":[9.5,45.0,0.7,128],"kriegslanze_0":[46.4,12.5,3.4,128],"kriegslanze_45":[46.4,27.5,3.4,128],"kriegslanze_80":[46.4,37.5,3.4,128],"pilgerstab_0":[127.7,6.0,1.75,128],"pilgerstab_45":[127.7,4.5,1.75,128],"pilgerstab_80":[127.7,4.5,1.75,128],"rundschild_0":[52.0,51.5,0.8,128],"rundschild_135":[37.5,51.5,0.8,128],"rundschild_180":[52.0,51.5,0.8,128],"rundschild_45":[37.5,51.5,0.8,128],"rundschild_75":[15.5,51.5,0.8,128],"saege_0":[14.3,18.0,0.7,128],"saege_45":[14.3,14.5,0.7,128],"saege_80":[14.3,5.5,0.7,128],"schaufel_0":[12.3,17.0,1.2,128],"schaufel_45":[12.3,13.0,1.2,128],"schaufel_80":[12.3,5.0,1.2,128],"schleuder_0":[101.2,5.5,0.9,128],"schleuder_45":[101.2,5.5,0.9,128],"schleuder_80":[101.2,5.5,0.9,128],"sense_0":[66.1,27.5,1.7,128],"sense_45":[66.1,19.5,1.7,128],"sense_80":[66.1,6.5,1.7,128],"sichel_0":[7.6,17.5,0.5,128],"sichel_45":[7.6,12.5,0.5,128],"sichel_80":[7.6,4.5,0.5,128],"spitzhacke_0":[13.8,31.5,0.9,128],"spitzhacke_45":[13.8,22.5,0.9,128],"spitzhacke_80":[13.8,5.0,0.9,128],"streitkolben_0":[12.8,7.5,0.665,128],"streitkolben_45":[12.8,6.5,0.665,128],"streitkolben_80":[12.8,6.5,0.665,128],"turnierlanze_0":[89.6,22.0,3.5,128],"turnierlanze_45":[89.6,22.5,3.5,128],"turnierlanze_80":[89.6,22.5,3.5,128],"wappenschild_0":[30.0,49.0,0.75,128],"wappenschild_135":[22.0,49.0,0.75,128],"wappenschild_180":[30.0,49.0,0.75,128],"wappenschild_45":[22.0,49.0,0.75,128],"wappenschild_75":[9.0,49.0,0.75,128],"wurfspeer_0":[76.2,2.0,1.48,128],"wurfspeer_45":[76.6,2.0,1.48,128],"wurfspeer_80":[76.6,2.0,1.48,128],"zange_0":[7.6,4.5,0.5,128],"zange_45":[7.6,4.5,0.5,128],"zange_80":[7.6,2.5,0.5,128]};
// GEG3-ENDE
const GEG3_OF = { axt: 'axt', hammer: 'hammer', hacke: 'hacke', sichel: 'sichel', holzschild: 'holzschild', rundschild: 'rundschild', langschild: 'drachenschild', wappenschild: 'wappenschild', zange: 'zange', schaufel: 'schaufel', fackel: 'fackel', spitzhacke: 'spitzhacke', sense: 'sense', saege: 'saege',
  dolch: 'dolch', beil: 'beil', falchion: 'falchion', streitkolben: 'streitkolben', daenenaxt: 'daenenaxt', wurfspeer: 'wurfspeer', schleuder: 'schleuder', pilgerstab: 'pilgerstab' };
// Blick je Richtung der Figur (dirIndex 0 … 7: 1 zum Betrachter, 3 und 7 zur Seite, 5 vom Betrachter weg)
const SHIELD_VIEW = [45, 0, 45, 75, 135, 180, 135, 75];
const LONG_VIEW = [45, 80, 45, 0, 45, 80, 45, 0];
function geg3Name(name, dir) {
  const base = GEG3_OF[name.replace(/_innen$/, '')];
  // Ohne Richtung (Vorschau, Gepäck): Dinge, die es nur als 3D-Blicke gibt, schräg von der Seite
  if (dir == null) { if (!base || GEG[name]) return null; dir = 0; }
  if (!base) return null;
  const id = `${base}_${(/schild/.test(base) ? SHIELD_VIEW : LONG_VIEW)[dir]}`;
  return GEG3[id] && artKnown(`g3_${id}`) ? id : null;
}

// Bewegung der Figur, deren Waffe gerade gemalt wird (drawModel3d), sonst null
let gearAnim = null, gearDir = null, gearFrame = null;
const REST_ANIMS = new Set(['stehen', 'gehen', 'laufen', 'reiten', 'reiten_nah', 'getroffen']);
// Hieb vom Pferd (tools/sprites.py, REITKAMPF): Klinge je Bild in Richtung des Unterarms, ausholen über die Schulter,
// vorn herunter, durchziehen und zurück in die Ruhe
const REIT_HIEB = [-2.4, -1.75, -0.45, 0.65, 1.35, 0.62];
// Hacken zu Fuß (Axt, Hammer, Kolben): über den Kopf ausholen, herunterschlagen, unten bleiben, zurück in die Ruhe
const FUSS_HACKEN = [0.7, -2.1, -0.2, 0.95, 0.8, 0.62];
// Winkel der Waffe in der Hand (Figur nach vorn = +x): Bogen senkrecht, Armbrust waagerecht, Speer schräg vor; Hiebwaffen
// in Ruhe und im Gehen mit der Klinge schräg nach vorn unten, in Kampfhaltung schräg hoch, beim Hieb ausholen und zuschlagen
function weaponAngle(it, sw, anim) {
  if (it.kind === 'bogen') return -Math.PI / 2;
  if (it.kind === 'armbrust') return -0.12;
  if (it.kind === 'speer') return sw > 0 ? -0.16 : -0.9;
  // Wurfspeer: schräg hoch getragen, beim Wurf über die Schulter nach vorn; die Schleuder hängt und kreist beim Schuss
  if (it.kind === 'wurfspeer') return sw > 0 ? -0.35 - sw * 0.9 : -0.9;
  if (it.kind === 'schleuder') return -Math.PI / 2 - sw * Math.PI * 4;
  // Pilgerstab: fast senkrecht neben sich, die Spitze am Boden; im Kampf von oben herab geschlagen
  if (it.kind === 'stab') return sw > 0 ? -1.75 + sw * 1.45 : -1.42;
  // Lange Hiebwaffe für beide Hände (Dänenaxt): in Ruhe aufrecht vor der Schulter statt mit dem Blatt am Boden
  if (anim === 'reiten_schlag' && gearFrame !== null) return REIT_HIEB[Math.min(REIT_HIEB.length - 1, gearFrame)];
  if (anim === 'hacken' && gearFrame !== null && sw > 0) return FUSS_HACKEN[Math.min(FUSS_HACKEN.length - 1, gearFrame)];
  if (it.twoHanded && !(sw > 0) && anim && REST_ANIMS.has(anim)) return -1.05;
  if (!(sw > 0) && anim && REST_ANIMS.has(anim)) return 0.62;
  return -1.2 + sw * 2.0;
}
function drawWeapon(c, u, by) {
  if (u.lance) { drawLance(c, u, by); return; }
  const it = ITEMS[u.eq.waffe];
  if (!it) return;
  // Lanze im Feld: aufrecht mit Wimpel, eingelegt beim Ansturm (zu Pferd im Galopp oder im Stoß)
  if (it.lance) {
    const was = u.lanceDown;
    u.lanceDown = !!(u.mounted && (u.run || u.swing > 0));
    drawLance(c, u, by);
    u.lanceDown = was;
    return;
  }
  const sw = u.swing > 0 ? (u.swing / (u.swingT || 0.3)) : 0;
  const wg = WEAPON_GEG[u.eq.waffe];
  if (wg) {
    // Bogen senkrecht (Bauch nach vorn), Armbrust waagerecht, Speer schräg vor, Hiebwaffen holen aus und schlagen zu
    const ang = weaponAngle(it, sw, gearAnim);
    c.translate(4, by - 12);
    const ok = drawGeg(c, wg[0], ang, wg[1], null, gearDir);
    c.translate(-4, 12 - by);
    if (ok) return;
  }
  c.save();
  c.translate(4, by - 12);
  switch (it.kind) {
    case 'bogen':
      c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.7;
      c.beginPath(); c.arc(1, 0, 8, -Math.PI / 2.4, Math.PI / 2.4); c.stroke();
      c.strokeStyle = 'rgba(240,230,200,0.85)'; c.lineWidth = 0.7;
      c.beginPath(); c.moveTo(1 + 8 * Math.cos(-Math.PI / 2.4), 8 * Math.sin(-Math.PI / 2.4)); c.lineTo(1 - sw * 3, 0); c.lineTo(1 + 8 * Math.cos(Math.PI / 2.4), 8 * Math.sin(Math.PI / 2.4)); c.stroke();
      break;
    case 'armbrust':
      c.strokeStyle = '#5a3d26'; c.lineWidth = 2.4;
      c.beginPath(); c.moveTo(-2, 0); c.lineTo(9, -1); c.stroke();
      c.strokeStyle = '#3a3a3a'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(8, -5); c.quadraticCurveTo(10, -1, 8, 3); c.stroke();
      break;
    case 'stab':
      c.rotate(sw > 0 ? -1.75 + sw * 1.45 : -1.42);
      c.strokeStyle = '#7a5a3a'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-12, 0); c.lineTo(10, 0); c.stroke();
      c.fillStyle = '#7a5a3a'; c.beginPath(); c.arc(10, 0, 1.6, 0, Math.PI * 2); c.fill();
      break;
    case 'wurfspeer':
    case 'speer': {
      c.rotate(-0.9 + sw * 0.9);
      c.strokeStyle = '#7a5a3a'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(-6, 0); c.lineTo(16, 0); c.stroke();
      c.fillStyle = '#d0d5da'; c.beginPath(); c.moveTo(16, -2); c.lineTo(21, 0); c.lineTo(16, 2); c.fill();
      break;
    }
    default: {
      c.rotate(-1.2 + sw * 2.0);
      if (it.kind === 'axt' || it.kind === 'hammer' || it.kind === 'keule') {
        c.strokeStyle = '#6b4a2a'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(11, 0); c.stroke();
        c.fillStyle = it.kind === 'keule' ? '#6b4a2a' : '#a2a8ae';
        if (it.kind === 'axt') { c.beginPath(); c.moveTo(9, -1); c.lineTo(13, -5); c.lineTo(13, 3); c.closePath(); c.fill(); }
        else c.fillRect(9, -3, 4, 6);
      } else {
        c.strokeStyle = '#e2e6e9'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(2, 0); c.lineTo(it.atk >= 7 ? 15 : 11, 0); c.stroke();
        c.strokeStyle = '#8a6a2a'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(2, -3); c.lineTo(2, 3); c.stroke();
      }
    }
  }
  c.restore();
}

// ---------------------------------------------------------------- Wagen (Platzhalter, bis es gemalte Bilder gibt)
// Kutsche des Steuereintreibers, Postkutsche, Planwagen der Gaukler: ein Pferd vorn (3D, wie beim Reiter), dahinter der
// Wagenkasten auf vier Rädern, längs der Fahrtrichtung. Wer im Wagen sitzt, ist die Figur selbst (Treffer, Auswahl).
const WAGONS = {
  kutsche: { body: '#5e2620', top: '#2a1a14', trim: '#c9a54a', len: 1.0, w: 0.56, h: 13, chest: true },
  post: { body: '#24442f', top: '#1d1d1b', trim: '#d8b84a', len: 1.0, w: 0.56, h: 14, horn: true },
  gaukler: { body: '#7a522c', top: null, stripes: ['#c8402e', '#ecd9a0'], len: 1.1, w: 0.6, h: 10 },
  // Bauernkarren: offener Kasten mit Säcken und Fässern (verkehr.js)
  karren: { body: '#7a5a36', top: null, open: true, load: ['#c9b27a', '#a88c5a', '#6b4a2a'], len: 0.85, w: 0.5, h: 5 },
  // Handelskarren der Händler: höhere Bordwände, Kisten, Tuchballen und Fässer, hinten eine Plane über der Ware
  handel: { body: '#6a4a2c', top: null, trade: true, load: ['#8a6a44', '#d8ccb0', '#5a3a22', '#7a3b2a', '#a8915e', '#3f5a7a'], cover: '#bfb08a', len: 1.05, w: 0.58, h: 6 },
};
// Gemalte Wagen und die Blide aus den Meshy-Modellen (tools/wagen.py): Zelle, Fußpunkt (Bildpixel) und Maßstab
// (Spielpixel je Bildpixel) je Bogen; Zeilen = Richtung (dirIndex), Spalten = Bild
const WAGEN_SP = /*WAGEN_SP*/{"kutsche":{"b":172,"h":177,"k":0.33333,"fuss":[86.0,139.7],"bilder":4},"post":{"b":194,"h":189,"k":0.33333,"fuss":[97.0,146.7],"bilder":4},"gaukler":{"b":180,"h":177,"k":0.33333,"fuss":[90.0,140.7],"bilder":4},"karren":{"b":218,"h":172,"k":0.33333,"fuss":[109.0,134.7],"bilder":4},"handel":{"b":197,"h":215,"k":0.33333,"fuss":[98.0,169.7],"bilder":4},"blide":{"b":285,"h":279,"k":0.66667,"fuss":[142.5,226.6],"bilder":12}}/*WAGEN_SP_ENDE*/;
const wagenCells = new Map();
function wagenCell(name, dir, f) {
  const M = WAGEN_SP[name], im = M && wantArt(`wagen_${name}`);
  if (!im) return null;
  const key = `${name}|${dir}|${f}`;
  let cv = wagenCells.get(key);
  if (!cv) { cv = makeCanvas(M.b, M.h); cv.getContext('2d').drawImage(im, f * M.b, dir * M.h, M.b, M.h, 0, 0, M.b, M.h); wagenCells.set(key, cv); }
  return cv;
}
// Die Bögen sind in Figureneinheiten gerendert (1,8 m = FIG3D_H); Wagen im Maßstab ihrer Pferde (FIG · 1,14), die Blide wie die Figuren
const WAGEN_MASS = (name) => (name === 'blide' ? FIG : FIG * 1.14);
function drawWagenSprite(c, name, dir, f, x, y, z) {
  const M = WAGEN_SP[name], cv = M && wagenCell(name, dir, f);
  if (!cv) return false;
  const [px, py] = P(x, y, z), s = M.k * WAGEN_MASS(name);
  c.drawImage(lodOf(cv, c, s), px - M.fuss[0] * s, py - M.fuss[1] * s, M.b * s, M.h * s);
  return true;
}
// Räder drehen sich mit dem Weg: Radius 0,5 m, im Maßstab der Pferde gut 3,8 m je Kachel; ein Bogen zeigt eine
// Zwölftelumdrehung (0,26 m Weg) in vier Bildern
const RAD_SCHRITT = 0.069;
function wagenFrame(u, n) {
  const d = u._wx === undefined ? 0 : Math.min(1, Math.hypot(u.x - u._wx, u.y - u._wy));
  u._wx = u.x; u._wy = u.y;
  u._wd = ((u._wd || 0) + d) % 69;
  return Math.floor((u._wd % RAD_SCHRITT) / RAD_SCHRITT * n) % n;
}
function drawWagon(c, u, x, y) {
  const Wg = WAGONS[u.wagon] || WAGONS.kutsche, z = zAt(u.x, u.y);
  const dx = u.dirX ?? 0, dy = u.dirY ?? 1, n = Math.hypot(dx, dy) || 1, fx = dx / n, fy = dy / n;
  const alongX = Math.abs(fx) >= Math.abs(fy);
  // Wagenkasten hinter dem Pferd; beim gemalten Wagen reicht die Deichsel bis an die Schultern des Pferdes
  const sprite = WAGEN_SP[u.wagon] && wantArt(`wagen_${u.wagon}`) ? u.wagon : null, wf = sprite ? wagenFrame(u, WAGEN_SP[sprite].bilder) : 0;
  const back = sprite ? 0.42 : 0.5, cx = u.x - fx * back, cy = u.y - fy * back;
  const wx = alongX ? Wg.len : Wg.w, wy = alongX ? Wg.w : Wg.len, z0 = z + 4;
  const coach = () => {
    drawShadow(c, cx, cy, wx, wy, 10, 0.18);
    // Gemaltes Modell, sobald der Bogen geladen ist; bis dahin der gezeichnete Wagen
    if (sprite && drawWagenSprite(c, sprite, dirIndex(fx, fy), wf, cx, cy, z)) return;
    // Deichsel: zwei Stangen vom Kasten nach vorn zum Pferd
    c.strokeStyle = '#4a3422'; c.lineWidth = 1.2; c.beginPath();
    for (const s of [-0.16, 0.16]) {
      const sx = alongX ? 0 : s, sy = alongX ? s : 0;
      const [a0, a1] = P(cx + fx * Wg.len * 0.5 + sx, cy + fy * Wg.len * 0.5 + sy, z + 6), [b0, b1] = P(u.x + fx * 0.3 + sx, u.y + fy * 0.3 + sy, z + 9);
      c.moveTo(a0, a1); c.lineTo(b0, b1);
    }
    c.stroke();
    // Räder an den Längsseiten, vorn und hinten
    c.fillStyle = '#3a2a1c'; c.strokeStyle = '#1d140c'; c.lineWidth = 0.8;
    for (const a of [-0.36, 0.36]) for (const b of [-0.5, 0.5]) {
      const ux = alongX ? cx + a * Wg.len : cx + b * Wg.w * 1.02, uy = alongX ? cy + b * Wg.w * 1.02 : cy + a * Wg.len;
      const [px, py] = P(ux, uy, z + 3.5);
      c.beginPath(); c.ellipse(px, py, alongX ? 3.4 : 2.0, 3.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    }
    drawBox(c, cx, cy, wx, wy, 2, '#4a3422', z0 - 1);         // Fahrgestell
    if (Wg.trade) {
      // Handelskarren: Kasten mit Bordwänden, vorn Kisten und Ballen in zwei Reihen, hinten unter der Plane
      drawBox(c, cx, cy, wx, wy, Wg.h, Wg.body, z0, 'plank');
      const L = Wg.load, seed = (u.id || 1) * 7;
      for (let i = 0; i < 4; i++) {
        const a = (i % 2 ? 0.2 : -0.2), b = i < 2 ? -0.2 : 0.2;      // längs, quer
        const sx = alongX ? cx + a * wx : cx + b * wx, sy = alongX ? cy + b * wy : cy + a * wy;
        const hh = 3.5 + ((seed + i * 3) % 3) * 1.2;
        drawBox(c, sx, sy, alongX ? wx * 0.34 : wx * 0.4, alongX ? wy * 0.4 : wy * 0.34, hh, L[(seed + i) % L.length], z0 + Wg.h, i === 0 || i === 3 ? 'plank' : undefined);
      }
      // Plane über dem hinteren Drittel (gegen die Fahrtrichtung)
      const rx = cx - (alongX ? fx * wx * 0.32 : 0), ry = cy - (alongX ? 0 : fy * wy * 0.32);
      drawBox(c, rx, ry, alongX ? wx * 0.36 : wx * 1.02, alongX ? wy * 1.02 : wy * 0.36, 5.5, Wg.cover, z0 + Wg.h);
    } else if (Wg.open) {
      // Offener Karren: niedrige Bordwände, darauf Säcke und ein Fass
      drawBox(c, cx, cy, wx, wy, Wg.h, Wg.body, z0, 'plank');
      const L = Wg.load;
      for (let i = 0; i < 3; i++) {
        const t = (i - 1) * 0.28, sx = alongX ? cx + t * wx : cx, sy = alongX ? cy : cy + t * wy;
        drawBox(c, sx, sy, alongX ? wx * 0.26 : wx * 0.7, alongX ? wy * 0.7 : wy * 0.26, 4 + (i % 2) * 1.5, L[i % L.length], z0 + Wg.h);
      }
    } else if (Wg.stripes) {
      // Planwagen: niedriger Kasten, darüber die gestreifte Plane
      drawBox(c, cx, cy, wx, wy, Wg.h * 0.45, Wg.body, z0, 'plank');
      const k = 5;
      for (let i = 0; i < k; i++) {
        const t0 = -0.5 + i / k, t1 = t0 + 1 / k, col = Wg.stripes[i % 2];
        const sx = alongX ? cx + (t0 + t1) / 2 * wx : cx, sy = alongX ? cy : cy + (t0 + t1) / 2 * wy;
        drawBox(c, sx, sy, alongX ? wx / k : wx * 0.96, alongX ? wy * 0.96 : wy / k, Wg.h * 0.75, col, z0 + Wg.h * 0.45);
      }
    } else {
      drawBox(c, cx, cy, wx, wy, Wg.h, Wg.body, z0, 'plank');
      drawBox(c, cx, cy, wx + 0.06, wy + 0.06, 1.6, Wg.top, z0 + Wg.h);   // Dach
      // Fenster und Zierleiste
      const [a0, a1] = P(cx - wx / 2, cy + wy / 2, z0 + Wg.h * 0.55), [b0, b1] = P(cx + wx / 2, cy + wy / 2, z0 + Wg.h * 0.55);
      c.strokeStyle = Wg.trim; c.lineWidth = 1; c.beginPath(); c.moveTo(a0, a1); c.lineTo(b0, b1); c.stroke();
      if (Wg.chest) drawBox(c, cx, cy, wx * 0.45, wy * 0.6, 3.2, '#6b4a2a', z0 + Wg.h + 1.6);    // Geldtruhe auf dem Dach
      if (Wg.horn) { const [hx, hy] = P(cx, cy, z0 + Wg.h + 3); c.fillStyle = Wg.trim; c.beginPath(); c.arc(hx, hy, 1.8, 0, Math.PI * 2); c.fill(); }
    }
  };
  const horse = () => {
    const hx = u.x + fx * 0.35, hy = u.y + fy * 0.35;
    const H = u.eq && u.eq.pferd ? horse3dFor(u, unitLook(u)) : null;
    c.save();
    c.translate(isoX(hx, hy), isoY(hx, hy) - zAt(hx, hy));
    c.scale(FIG * 1.14 * (u.facing || 1), FIG * 1.14);
    if (H) H.paint(c);
    else { c.fillStyle = '#6b4a2a'; c.beginPath(); c.ellipse(0, -10, 8, 4, 0, 0, Math.PI * 2); c.fill(); }
    c.restore();
  };
  // Was weiter hinten liegt (kleineres x + y), zuerst
  if (u.x + fx * 0.35 + u.y + fy * 0.35 < cx + cy) { horse(); coach(); } else { coach(); horse(); }
  if ((u.combatT > 0 || u.hp < u.st.maxHp * 0.999)) {
    const [px, py] = P(cx, cy, z0 + Wg.h + 10), w = 18;
    c.fillStyle = 'rgba(20,12,8,0.75)'; c.fillRect(px - w / 2 - 1, py - 1, w + 2, 4);
    c.fillStyle = u.friendly ? '#7bc15a' : '#d9533f'; c.fillRect(px - w / 2, py, w * Math.max(0, u.hp / u.st.maxHp), 2);
  }
}
// Aus dem Sattel geworfen (Turnier): die Figur kippt nach hinten und liegt auf der Seite im Sand
let drawingDown = false;
// Schatten und Ring unter einer Figur als Bildchen (je Art und Farbe eines): Pfade füllen und umranden kostet bei
// 1000 Figuren viel mehr als ein Bild
const RING_W = 40, RING_H = 16, RING_R = 6, ringCache = new Map();
function ringSprite(m, ring) {
  const k = `${m ? 1 : 0}|${ring}`;
  let cv = ringCache.get(k);
  if (cv) return cv;
  cv = makeCanvas(RING_W * RING_R, RING_H * RING_R);
  const g = cv.getContext('2d');
  g.scale(RING_R, RING_R); g.translate(RING_W / 2, RING_H / 2);
  g.fillStyle = 'rgba(20,30,10,0.3)';
  g.beginPath(); g.ellipse(m ? 0 : 3, 0, m ? 16 : 8, m ? 6 : 3.4, 0, 0, Math.PI * 2); g.fill();
  if (ring === 'held' || ring === 'gefaehrte') {
    g.strokeStyle = ring === 'held' ? 'rgba(255,214,90,0.9)' : 'rgba(150,190,255,0.7)'; g.lineWidth = 1.4;
    g.beginPath(); g.ellipse(0, 0, m ? 16 : 10, m ? 6 : 4.4, 0, 0, Math.PI * 2); g.stroke();
  } else if (ring[0] === 'm') {
    g.strokeStyle = ring.slice(1); g.lineWidth = 1.8;
    g.beginPath(); g.ellipse(0, 0, m ? 16 : 10, m ? 6 : 4.4, 0, 0, Math.PI * 2); g.stroke();
  } else if (ring[0] === 'l') {
    g.strokeStyle = ring.slice(1); g.globalAlpha = 0.85; g.lineWidth = 1.6;
    g.beginPath(); g.ellipse(0, 0, m ? 15 : 9, m ? 5.6 : 4, 0, 0, Math.PI * 2); g.stroke();
  }
  ringCache.set(k, cv);
  return cv;
}
// Schneller Weg für kleine Figuren zu Fuß (Stufe 2 und 3) in der Welt: Ring und Figur direkt in Weltkoordinaten, ohne
// Verschieben und Skalieren; Waffe und Schild (Stufe 2) mit je einem fertig ausgerechneten setTransform statt sechs
// einzelnen Schritten, am Ende einmal zurück auf die Kamera. Das zuletzt benutzte Figurenbild merkt sich die Figur, solange
// Bewegung, Bild, Richtung und Farbe gleich bleiben (spart Schlüssel und Suche im Bildspeicher).
function smallGearPrep(o, name, color, dir, arms = null) {
  const n3 = dir != null ? geg3Name(name, dir) : null;
  const g = n3 && wantArt(`g3_${n3}`) ? GEG3[n3] : GEG[name], id = g === GEG3[n3] ? `g3_${n3}` : `geg_${name}`;
  if (!g || !ART[id]) return false;
  const sp = arms && n3 ? armsSprite(id, arms, color || '#808080') : figSprite(id, color || '#808080');
  if (!sp) return false;
  o.sp = sp; o.g = g; return true;
}
const SG_W = { sp: null, g: null }, SG_S = { sp: null, g: null };
// lx, fl: Verkürzung entlang der Klinge und Spiegelung quer dazu (Waffe in der Faust, gripPose)
function drawSmallGear(c, o, K, px, py, sgn, ang, sc, lx = 1, fl = 1) {
  const ca = Math.cos(ang) * K, sa = Math.sin(ang) * K, s = (UPM / o.g[3]) * sc;
  c.setTransform(sgn * ca * lx, sa * lx, -sgn * sa * fl, ca * fl, worldSS * px + worldE, worldSS * py + worldF);
  c.drawImage(lodAt(o.sp.mips[0], K * s), -o.g[0] * s, -o.g[1] * s, o.sp.w * s, o.sp.h * s);
}
function drawFigureSmall(c, u, L, key, x, y, ring) {
  const { M } = model3d(key), k = heroK(M), S = FIG * 1.14, lv = cellLevel(worldSS * S * k);
  if (lv < 2 || u.kind === 'peasant' || u.bow || u.carry) return false;
  const it = u.eq && ITEMS[u.eq.waffe];
  if (u.lance || (it && it.lance)) return false;
  const { anim, frame } = modelAnim(u, key, false);
  const dir = dirIndex(u.dirX ?? 0, u.dirY ?? 1), color = u.tunic || L.tunic || '#8a6e4b', hurt = hurtLevel(u);
  // Waffe und Schild vorbereiten (Stufe 2); fehlt ein Bild noch, malt der volle Weg (auch die gezeichneten Ersatzformen)
  let wpn = false, shd = false, ang = 0, wsc = 1, gp = null, gpose = null;
  if (lv === 2) {
    if (u.eq && u.eq.waffe) {
      const wg = WEAPON_GEG[u.eq.waffe];
      if (!wg || !it || !smallGearPrep(SG_W, wg[0], null, dir)) return false;
      gp = !GRIP_FREE.has(it.kind) ? gripOf(key, M, anim, dir, frame) : null;
      if (gp) { gpose = gripPose(gp); ang = gpose.ang; }
      else {
        const sw = u.swing > 0 ? u.swing / (u.swingT || 0.3) : 0;
        gearFrame = frame; ang = weaponAngle(it, sw, anim); gearFrame = null;
      }
      wsc = wg[1]; wpn = true;
    }
    if (u.eq && u.eq.schild) {
      const sg = SHIELD_GEG[u.eq.schild], back = dir >= 4 && dir <= 6;
      if (!sg || !smallGearPrep(SG_S, back ? `${sg}_innen` : sg, u.tunic || (L && L.tunic) || playerColor(), dir, SHIELD_ARMS.has(sg) && !back ? riderArms(u) : null)) return false;
      shd = true;
    }
  }
  let cv;
  const mc = u._mc;
  if (mc && mc.cv && !mc.cv._gone && mc.key === key && mc.anim === anim && mc.dir === dir && mc.frame === frame && mc.color === color && mc.hurt === hurt && mc.lv === lv) { cv = mc.cv; cv._t = pcTick; }
  else {
    cv = modelCell(key, anim, dir, frame, color, hurt, (u.id || 0) % 3, lv);
    if (!cv) return false;
    const o = u._mc || (u._mc = {}); o.key = key; o.anim = anim; o.dir = dir; o.frame = frame; o.color = color; o.hurt = hurt; o.lv = lv; o.cv = cv;
  }
  c.drawImage(ringSprite(false, ring), x - (RING_W / 2) * FIG, y - (RING_H / 2) * FIG, RING_W * FIG, RING_H * FIG);
  const CW = M.breite || M.zelle, CH = M.hoehe || M.zelle;
  const body = () => c.drawImage(cv, x - M.fusspunkt[0] * k * S, y - M.fusspunkt[1] * k * S, CW * k * S, CH * k * S);
  if (!wpn && !shd) { body(); return true; }
  // Wie gear() in drawModel3d: Handpunkte des Bildes, Spiegelung nach Blickrichtung, von hinten gesehen vor dem Körper
  const sgn = (u.dirX ?? 0) - (u.dirY ?? 1) >= 0 ? 1 : -1, back = dir >= 4 && dir <= 6, K = worldSS * S;
  const rh = modelPoint(key, anim, dir, frame, 'RightHand'), lh = modelPoint(key, anim, dir, frame, 'LeftHand');
  const shB = back || dir === 3, wpB = back || dir === 7;
  const gear = (behind) => {
    let moved = false;
    if (shd && lh && shB === behind) { drawSmallGear(c, SG_S, K, x + S * (lh.x + 1.5 * sgn), y + S * lh.y, sgn, 0, 0.85); moved = true; }
    if (wpn && rh && gp && gripBehind(gp) === behind) { drawSmallGear(c, SG_W, K, x + S * (rh.x + gp.dx), y + S * (rh.y + gp.dy), 1, ang, wsc, gpose.l, gpose.fl); moved = true; }
    else if (wpn && rh && !gp && wpB === behind) { drawSmallGear(c, SG_W, K, x + S * rh.x, y + S * rh.y, sgn, ang, wsc); moved = true; }
    if (moved) c.setTransform(worldSS, 0, 0, worldSS, worldE, worldF);
  };
  gear(true); body(); gear(false);
  return true;
}
function drawFigureFull(c, u, L, m, key, x, y, ring) {
  // Ganze Figur: Lage merken (3D-Figuren ohne save/restore, bei 1000 Figuren spürbar) und am Ende wieder setzen
  const T0 = key ? c.getTransform() : null;
  if (!key) c.save();
  c.translate(x, y);
  c.scale(FIG, FIG);
  const rs = ringSprite(!!m, ring);
  c.drawImage(rs, -RING_W / 2, -RING_H / 2, RING_W, RING_H);
  const sc = u.small && !key ? 0.8 : 1.14;
  c.scale((u.facing || 1) * sc, sc);
  // Handgemalte Figur, wo es eine gibt (bisher dein Ritter zu Fuß), sonst gezeichnet
  // Der Held als 3D-Figur nach seiner Rüstung (Frauen und Gefolge folgen), sonst das gemalte oder gezeichnete Bild
  const spr = !key && !m && u.kind === 'player' && !u.female ? figSprite('fig_ritter', playerColor()) : null;
  // (Kein heller Fleck mehr bei Treffern: Zusammenzucken, Abwehr und die Teilchen in drawHitFx zeigen sie)
  if ((key ? drawModel3d(c, u, L, m, key) : null) === null) { if (spr) drawSpriteFigure(c, u, spr); else drawFigureBody(c, u, L, m); }
  if (T0) c.setTransform(T0); else c.restore();
}
function drawFigure(c, u, x, y, fast = false) {
  if (u.wagon && !u.dead) { drawWagon(c, u, x, y); return; }
  if (u.quench) smithQuench(`v${u.id}`, u.x, u.y, u.id);
  if (u.downT > 0 && !drawingDown && !u.dead) {
    // 3D-Figur: die Sturzbewegung (rücklings), liegen bleiben, dann rückwärts wieder auf die Beine
    const key0 = modelFor(u, false);
    if (key0 && modelHas(key0, 'fallen_rueck')) {
      const n = model3d(key0).M.bewegungen.fallen_rueck.bilder, tot = u.downTotal || 1.3;
      const fallT = Math.min(1.0, tot * 0.4), upT = Math.min(1.5, tot * 0.5), el = G.time - (u.fallT ?? G.time);
      let fr;
      if (u.downT < upT) { const q = 1 - u.downT / upT, e = q * q * (3 - 2 * q); fr = Math.round((n - 1) * (1 - e)); }
      else fr = Math.min(n - 1, Math.floor((el / fallT) * n));
      const pose = u._pose, mt = u.mounted;
      u._pose = { anim: 'fallen_rueck', frame: Math.max(0, Math.min(n - 1, fr)) }; u.mounted = false;
      drawingDown = true;
      try { drawFigure(c, u, x, y); } finally { u._pose = pose; u.mounted = mt; drawingDown = false; }
      return;
    }
    const k = Math.min(1, (G.time - (u.fallT ?? G.time)) / 0.35), up = Math.max(0, 1 - u.downT / 0.6);
    const ang = (u.downDir || -1) * 1.42 * k * (1 - up);
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(x + (u.downDir || -1) * 9 * k * (1 - up), y, 15, 4.5, 0, 0, Math.PI * 2); c.fill();
    drawingDown = true;
    c.save(); c.translate(x, y + 2 * k * (1 - up)); c.rotate(ang); c.translate(-x, -y);
    try { drawFigure(c, u, x, y); } finally { c.restore(); drawingDown = false; }
    return;
  }
  const L = unitLook(u);
  const m = u.mounted && u.st.horse;
  const key = modelFor(u, m);
  // Ausfallschritt: Wer zuschlägt, legt sich mit dem Hieb ein Stück nach vorn und nimmt sich danach zurück; wer einen
  // harten Treffer abbekommt, wird ein wenig nach hinten geworfen (die Stelle selbst rechnet units.js, knockBack)
  if (u.swing > 0 && u.swingT && !drawingDown && u.st && !u.st.ranged && u.dirX !== undefined) {
    const q = 1 - u.swing / u.swingT, l = Math.sin(Math.min(1, q * 1.3) * Math.PI) * (m ? 0.05 : 0.13);
    x += isoX(u.dirX, u.dirY) * l; y += isoY(u.dirX, u.dirY) * l;
  }
  // Schatten und Ring (Held gold, Gefährten hellblau, Mitspieler in seiner Farbe, sonst in der Farbe der Partei: im
  // Getümmel sieht man sofort, wer zu wem gehört), als fertiges Bildchen
  const ring = u.kind === 'player' ? 'held' : u.kind === 'companion' ? 'gefaehrte' : u.kind === 'remote' ? `m${u.tunic || '#d8c080'}` : u.livery && !u.dead ? `l${u.livery}` : '';
  if (!(fast && !G.noFastFig && key && !m && !drawingDown && !nah3dAlle() && !(u.flash > 0) && !wantsCape(u) && drawFigureSmall(c, u, L, key, x, y, ring))) drawFigureFull(c, u, L, m, key, x, y, ring);
  // Lebensbalken nur, wenn in den Optionen eingeschaltet; sonst zeigen Blut und Dreck die Wunden (modelCell)
  if (showLifeBars() && (u.combatT > 0 || u.hp < u.st.maxHp * 0.999) && u.kind !== 'peasant') {
    const w = 18, top = y + (m ? -44 : -32) * FIG;
    c.fillStyle = 'rgba(20,12,8,0.75)'; c.fillRect(x - w / 2 - 1, top - 1, w + 2, 4);
    c.fillStyle = u.team === 'player' || u.friendly ? '#7bc15a' : '#d9533f';
    c.fillRect(x - w / 2, top, w * Math.max(0, u.hp / u.st.maxHp), 2);
  }
  // Name über dem Helden eines Mitspielers
  if (u.kind === 'remote' && u.name) {
    const top = y + (m ? -50 : -38) * FIG;
    c.font = '600 11px Alegreya, Georgia, serif'; c.textAlign = 'center';
    c.lineWidth = 3; c.strokeStyle = 'rgba(20,12,8,0.8)'; c.strokeText(u.name, x, top);
    c.fillStyle = '#f4e7c8'; c.fillText(u.name, x, top);
    c.textAlign = 'start';
  }
}

function drawFigureBody(c, u, L, m) {
  let by = 0;
  const low = u.kind === 'peasant' && (u.act === 'jaeten' || u.act === 'sitzen' || u.act === 'sammeln' || u.act === 'pirschen' || u.act === 'betteln');
  let late = null;
  if (m) {
    const hs = horse3dFor(u, L);
    if (hs) {
      hs.paint(c);
      if (hs.front) late = hs;
      // Reiter im Sattel: Hüfte auf dem Sattelpunkt, ein Bein hängt an der Flanke herab
      c.translate(hs.x, 0);
      by = hs.y + 6.2;
      c.strokeStyle = '#3b2e24'; c.lineWidth = 2.3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(0.4, by - 7); c.lineTo(2.6, by - 3.4); c.lineTo(2, by + 2.2); c.stroke();
      c.lineCap = 'butt';
      c.fillStyle = '#2a2018'; c.fillRect(1.2, by + 1.6, 2.6, 1.5);
    } else { drawHorse(c, HORSES[u.eq.pferd] || '#7a5232', u.anim, u.moving, ROSS[u.eq.pferd] ? L : null); by = -12; }
  }
  else if (low) {
    by = 5;
    c.strokeStyle = '#3b2e24'; c.lineWidth = 2.3;
    c.beginPath(); c.moveTo(-1.5, -2); c.lineTo(-4, 0); c.moveTo(1.5, -2); c.lineTo(3.5, 0); c.stroke();
  } else {
    const s = u.moving ? Math.sin(u.anim * 7) * 2.4 : 0;
    c.strokeStyle = '#3b2e24'; c.lineWidth = 2.3;
    c.beginPath(); c.moveTo(-1.5, -7); c.lineTo(-1.5 + s, 0); c.moveTo(1.5, -7); c.lineTo(1.5 - s, 0); c.stroke();
    c.fillStyle = '#2a2018'; c.fillRect(-2.6 + s, -1, 2.4, 1.4); c.fillRect(0.4 - s, -1, 2.4, 1.4);
  }
  const bob = u.moving && !m ? Math.abs(Math.sin(u.anim * 7)) * 1.1 : 0;
  const yb = by - bob;
  const tunic = u.tunic || L.tunic;
  c.strokeStyle = OUTLINE; c.lineWidth = 0.9;
  if (u.eq.schild && !m) {
    c.fillStyle = shade(tunic, 0.75);
    c.beginPath(); c.ellipse(-4.5, yb - 11, 2.6, 4.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  c.fillStyle = tunic;
  c.beginPath(); c.moveTo(-4.6, yb - 6.5); c.lineTo(4.6, yb - 6.5); c.lineTo(3.6, yb - 16); c.lineTo(-3.6, yb - 16); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = shade(tunic, 1.2); c.fillRect(-3, yb - 15.5, 2, 8);
  if (u.st.armorDef >= 6) { c.fillStyle = '#8d949a'; c.fillRect(-3.6, yb - 16, 7.2, 4); c.fillStyle = '#b5bcc2'; c.fillRect(-3.6, yb - 16, 7.2, 1); }
  c.fillStyle = L.trim; c.fillRect(-4.1, yb - 9.6, 8.2, 1.4);
  drawWeapon(c, u, yb);
  c.strokeStyle = OUTLINE; c.lineWidth = 0.9;
  if (u.eq.schild) {
    const sc = u.kind === 'player' || u.kind === 'companion' || u.kind === 'soldat' ? '#d8b54a' : L.trim;
    c.fillStyle = shade(tunic, 1.1);
    c.beginPath(); c.moveTo(1.5, yb - 15); c.lineTo(7, yb - 15); c.lineTo(7, yb - 9); c.lineTo(4.2, yb - 5.5); c.lineTo(1.5, yb - 9); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = sc; c.fillRect(3.8, yb - 14.5, 1.2, 8); c.fillRect(1.8, yb - 12, 5, 1.1);
  }
  c.fillStyle = '#e4ba94';
  c.beginPath(); c.arc(0, yb - 19, 3.2, 0, Math.PI * 2); c.fill(); c.stroke();
  c.fillStyle = '#2a1c14'; c.fillRect(1.4, yb - 19.6, 1, 1);
  if (L.hood) {
    c.fillStyle = L.hood;
    c.beginPath(); c.arc(0, yb - 19.4, 3.8, Math.PI * 0.95, Math.PI * 2.05); c.lineTo(3, yb - 15.5); c.lineTo(-3, yb - 15.5); c.closePath(); c.fill(); c.stroke();
  } else if (u.st.armorDef >= 6) {
    c.fillStyle = u.st.armorDef >= 12 ? '#aab0b5' : '#9aa1a6';
    if (u.st.armorDef >= 12) { c.fillRect(-3.6, yb - 23, 7.2, 6.5); c.strokeRect(-3.6, yb - 23, 7.2, 6.5); c.fillStyle = '#2a2a2a'; c.fillRect(-0.5, yb - 21, 4, 1); }
    else { c.beginPath(); c.arc(0, yb - 19.8, 3.6, Math.PI, Math.PI * 2); c.fill(); c.stroke(); c.fillRect(0.6, yb - 20, 1, 3); }
    if (u.female) { c.fillStyle = u.hair || '#5a3d26'; c.fillRect(-4.6, yb - 18.5, 1.8, 7); c.fillRect(-5, yb - 12, 2.4, 1.6); }
  } else {
    c.fillStyle = u.hair || '#3b2a1e';
    c.beginPath(); c.arc(0, yb - 19.6, 3.4, Math.PI * 1.05, Math.PI * 1.95); c.fill();
    if (u.female) c.fillRect(-3.4, yb - 19.5, 1.6, 5);
  }
  if (u.kind === 'peasant') drawVillagerGear(c, u, yb);
  if (late) { c.translate(-late.x, 0); late.head(c); c.translate(late.x, 0); }
  return yb;
}

// ---------------------------------------------------------------- 3D-Figuren (Meshy + Blender: tools/sprites.py, tools/sprite_pack.py)
// Bögen: Zeilen = 8 Richtungen, Spalten = Bilder. Richtung 0 schaut nach links unten (+y in Feldern), jede weitere
// dreht sich um 45° gegen den Uhrzeigersinn (von oben gesehen): Richtung d schaut nach (sin d·45°, cos d·45°).
// Die Hauptkleidung ist grau gemalt; die Maske sagt, wo sie ist, und das Spiel färbt sie je Figur ein.
// Modelle: der Held (HERO3D, Bilder held_<stufe>_…) und alle übrigen Figuren (FIG3D, Bilder fig3d_<modell>_…).
// Bildspeicher nach Bildpunkten (das am längsten nicht gebrauchte Bild fliegt zuerst raus). Figuren und Pferde haben je
// einen eigenen, damit viele Reiter nicht die Bilder des Fußvolks verdrängen.
// Zuletzt benutzt wird nur als Bildnummer am Eintrag vermerkt (billiger als die Map bei jedem Zugriff umzusortieren);
// erst wenn das Budget voll ist, fliegen die am längsten unbenutzten bis auf 85 % hinaus
let pcTick = 0;
function pxCache(budget) { return { m: new Map(), px: 0, budget }; }
function pcGet(pc, k) { const v = pc.m.get(k); if (v) v._t = pcTick; return v; }
function pcSet(pc, k, cv) {
  const old = pc.m.get(k);
  if (old) { pc.px -= old.width * old.height; old._gone = true; }
  cv._t = pcTick; pc.m.set(k, cv); pc.px += cv.width * cv.height;
  if (pc.px <= pc.budget || pc.m.size < 2) return;
  const all = [...pc.m].sort((a, b) => a[1]._t - b[1]._t);
  for (const [ok, ov] of all) {
    if (pc.px <= pc.budget * 0.85 || ov === cv) break;
    pc.m.delete(ok); pc.px -= ov.width * ov.height; ov._gone = true;
  }
}
// Stufe eines Figurenbildes nach seiner Größe auf dem Schirm: 0 voll, 1 halb, 2 ein Viertel, 3 ein Achtel. Das Bild wird
// gleich in dieser Größe gemalt (nicht erst voll und dann verkleinert): Es flimmert nicht, braucht ein Viertel bis ein
// Vierundsechzigstel des Speichers, und so passen auch bei 1000 Figuren alle nötigen Bilder hinein.
function screenScale(c) { const t = c.getTransform(); return Math.hypot(t.a, t.b); }
function cellLevel(sc) { return sc >= 0.62 ? 0 : sc >= 0.31 ? 1 : sc >= 0.16 ? 2 : 3; }
const figCache = pxCache(40e6), horseCache = pxCache(24e6);
let fig3dTmp = null;
function model3d(key) {
  if (key.startsWith('held_')) return { M: HERO3D[key.slice(5)], art: key };
  return { M: FIG3D[key], art: `fig3d_${key}` };
}
// Kampf und Sterben (zweite Runde Meshy-Bewegungen) lädt ein Modell erst, wenn eine seiner Figuren kämpft oder in
// Gefahr ist: dann alle zusammen. So belegen Wachen und Dorfleute im Frieden keinen Speicher dafür.
const LAZY3D = new Set(['kampfhaltung', 'abwehr', 'parade', 'schildstoss', 'wuchthieb', 'fallen_vor', 'fallen_rueck', 'sterben']);
const lazyAsked = new Set();
function modelHas(key, anim) {
  const md = model3d(key);
  if (!md.M || !md.M.bewegungen[anim]) return false;
  if (ART[`${md.art}_${anim}`]) return true;
  if (LAZY3D.has(anim) && !lazyAsked.has(key)) {
    lazyAsked.add(key);
    for (const a in md.M.bewegungen) if (LAZY3D.has(a)) { wantArt(`${md.art}_${a}`); wantArt(`${md.art}_${a}_maske`); }
  }
  return false;
}
// Bögen eines Modells beim ersten Bedarf laden (alle Bewegungen samt Masken, außer Kampf und Sterben)
const modelAsked = new Set();
function modelReady(key) {
  if (!modelAsked.has(key)) {
    modelAsked.add(key);
    const md = model3d(key);
    if (md.M) for (const a in md.M.bewegungen) if (!LAZY3D.has(a)) { wantArt(`${md.art}_${a}`); wantArt(`${md.art}_${a}_maske`); }
  }
  return modelHas(key, 'stehen') && modelHas(key, 'gehen');
}
// lv: Stufe (cellLevel); verkleinert sieht man das Muster der Wunden nicht mehr (dann gibt es nur eines), ganz klein
// auch nicht mehr, wie schwer einer verwundet ist (weniger verschiedene Bilder, weniger neu zu malen)
function modelCell(key, anim, dir, frame, color, hurt = 0, hv = 0, lv = 0) {
  if (lv >= 1) hv = 0;
  if (lv >= 3 && hurt) hurt = 1;
  const ck = `${key}|${anim}|${dir}|${frame}|${color}|${hurt}|${hv}|${lv}`;
  let cv = pcGet(figCache, ck);
  if (cv) return cv;
  const { M, art } = model3d(key);
  const base = ART[`${art}_${anim}`], mask = ART[`${art}_${anim}_maske`];
  if (!base) return null;
  renderStats.cells++;
  const CW = M.breite || M.zelle, CH = M.hoehe || M.zelle, sx = frame * CW, sy = dir * CH;
  const d = 1 << lv, w = Math.max(1, Math.ceil(CW / d)), h = Math.max(1, Math.ceil(CH / d));
  cv = makeCanvas(w, h);
  const g = cv.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(base, sx, sy, CW, CH, 0, 0, w, h);
  if (mask) {
    if (!fig3dTmp || fig3dTmp.width !== w || fig3dTmp.height !== h) fig3dTmp = makeCanvas(w, h);
    const tg = fig3dTmp.getContext('2d');
    tg.imageSmoothingQuality = 'high';
    tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, w, h);
    tg.drawImage(mask, sx, sy, CW, CH, 0, 0, w, h);
    tg.globalCompositeOperation = 'multiply'; tg.fillStyle = color; tg.fillRect(0, 0, w, h);
    tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, sx, sy, CW, CH, 0, 0, w, h);
    tg.globalCompositeOperation = 'source-over';
    g.drawImage(fig3dTmp, 0, 0);
  }
  if (hurt) { g.save(); g.scale(w / CW, h / CH); paintWounds(g, M, anim, dir, frame, hurt, hv); g.restore(); }
  pcSet(figCache, ck, cv);
  return cv;
}

// Wunden: Wer die Hälfte seines Lebens verloren hat, ist blutig und verdreckt (hurt 1), wer kaum noch steht, noch mehr
// (hurt 2). Flecken an festen Stellen relativ zur Hüfte (sie gehen mit dem Körper mit), nur auf der Figur selbst
// (source-atop); drei Muster (hv), damit nicht jeder gleich aussieht.
const WOUND_SPOTS = [0, 1, 2].map((v) => {
  let h = 2166136261 ^ (v * 7919);
  const r = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const out = [];
  // Blut am Leib und an den Armen, Dreck an Beinen und Saum
  for (let k = 0; k < 14; k++) {
    const blood = k % 3 !== 2;
    out.push({ blood, x: (r() - 0.5) * (blood ? 16 : 18), y: blood ? -26 + r() * 30 : 6 + r() * 30, rx: 1.6 + r() * (blood ? 3 : 4.5), ry: 1.2 + r() * (blood ? 4.5 : 2.5), a: r() * 3.1, lvl: k < 7 ? 1 : 2 });
  }
  return out;
});
function paintWounds(g, M, anim, dir, frame, hurt, hv) {
  const A = M.bewegungen[anim], arr = M.punkte && M.punkte[`${anim}|Hips`], i = (dir * A.bilder + frame) * 2;
  const hx = M.fusspunkt[0] + (arr && arr[i] !== undefined ? arr[i] : 0), hy = M.fusspunkt[1] + (arr && arr[i + 1] !== undefined ? arr[i + 1] : -M.figur_px * 0.5);
  const s = M.figur_px / 90;
  g.save();
  g.globalCompositeOperation = 'source-atop';
  if (hurt > 1) { g.fillStyle = 'rgba(40,24,12,0.2)'; g.fillRect(0, 0, M.breite || M.zelle, M.hoehe || M.zelle); }
  for (const p of WOUND_SPOTS[hv % 3]) {
    if (p.lvl > hurt) continue;
    g.fillStyle = p.blood ? `rgba(${hurt > 1 ? 110 : 125},12,10,${hurt > 1 ? 0.72 : 0.6})` : `rgba(66,48,28,${hurt > 1 ? 0.55 : 0.42})`;
    g.beginPath(); g.ellipse(hx + p.x * s, hy + p.y * s, p.rx * s, p.ry * s, p.a, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}
function hurtLevel(u) {
  if (!u.st || !u.st.maxHp || u.kind === 'preview') return 0;
  const f = u.hp / u.st.maxHp;
  return f <= 0.25 ? 2 : f <= 0.5 ? 1 : 0;
}

// Welches Modell eine Figur trägt: Held nach Rüstung, Ritterin für Frauen in Waffen, Fußsoldat nach Rüstung,
// Ritter mit Topfhelm, Wegelagerer und Waldläufer als Jäger mit Kapuze, Dorf- und Stadtvolk nach Beruf
const HERO_VARIANT = { gambeson: 'gambeson', lederwams: 'leder', kettenhemd: 'kette', schuppenpanzer: 'schuppe', kettenruestung: 'ritter' };
function heroVariant(u) { return HERO_VARIANT[u.eq.ruestung] || 'edel'; }
const RITTERIN = { gambeson: 'ritterin_gambeson', lederwams: 'ritterin_leder', kettenhemd: 'ritterin_kette', schuppenpanzer: 'ritterin_schuppe', kettenruestung: 'ritterin_ritter' };
const SOLDAT = { gambeson: 'soldat', lederwams: 'soldat_leder', kettenhemd: 'soldat_kette', schuppenpanzer: 'soldat_schuppe' };
const ROLLE3D = {
  bauer: 'bauer', fischer: 'bauer', hirte: 'bauer', sauhirt: 'bauer', ziegenhirt: 'bauer', knecht: 'bauer', baeuerin: 'frau', magd: 'frau', gaensemagd: 'frau', kind: 'kind',
  buerger: 'buerger', haendler: 'buerger', reisender: 'buerger', vogt: 'buerger', wirt: 'handwerker', handwerker: 'handwerker',
  bergmann: 'handwerker', schmied: 'handwerker', moench: 'geistlicher', priester: 'geistlicher', einsiedler: 'geistlicher',
  wache: 'soldat', bettler: 'bettler', jaeger: 'jaeger',
};
function modelFor(u, m) {
  if (u.hidden) return null;
  const r = u.eq && u.eq.ruestung;
  let key;
  if (u.kind === 'player' || u.kind === 'preview' || u.kind === 'remote') key = u.female ? RITTERIN[r] || 'ritterin' : `held_${heroVariant(u)}`;
  else if (u.kind === 'peasant') key = u.small || u.role === 'kind' ? 'kind' : u.female ? 'frau' : ROLLE3D[u.role] || 'bauer';
  else if (u.female) key = RITTERIN[r] || 'ritterin';
  // leichte Reiter im Lederwams (Ungarn, Pruzzen, Berber) sind keine Ritter in Kette und Topfhelm
  // Andalusische Panzerreiter und Statthalter (Almohaden) reiten im Kettenhemd mit Turbanhelm, nicht als Ritter
  // Ritter der Herren: aus der Grundfigur gebackene Bögen (FIG3D.ritter), nah die Grundfigur held_ritter (drawModel3d)
  else if (r === 'kettenruestung' || (u.cls === 'ritter' && r !== 'lederwams' && soldRegion(u) !== 'sarazen')) key = FIG3D.ritter ? 'ritter' : 'held_ritter';
  else if (u.cls === 'bandit' || u.cls === 'waldlaeufer' || u.look === 'bandit' || u.look === 'wald') key = r === 'kettenhemd' || r === 'schuppenpanzer' ? SOLDAT[r] : 'jaeger';
  else if (u.look === 'bauer') key = 'bauer';
  else if (u.look === 'pilger' || u.look === 'bischof' || u.look === 'kleriker') key = modelReady('geistlicher') ? 'geistlicher' : 'bauer';
  else if (u.cls === 'zivil' || u.look === 'haendler' || u.look === 'vogt') key = 'buerger';
  else if (SOLDAT[r]) key = SOLDAT[r];
  else key = u.cls === 'soldat' || u.look === 'soldat' || u.look === 'wache' || u.look === 'franken' || u.look === 'sachsen' ? 'soldat' : 'bauer';
  // Irische Kerne und gälische Krieger ohne Panzer kämpfen im Leinenhemd mit Mantel (bauer_gael); Bogner bleiben Jäger
  // Die Männer aus Galloway (W7) ebenso
  if ((key === 'soldat' || key === 'soldat_leder') && (r === 'lederwams' || !r) && (u.tt === 'galloway' || (u.group && (u.group.faction === 'iren' || u.group.faction === 'schotten') && trachtFor(u) === 'gael'))) {
    if (FIG3D.bauer_gael && modelReady('bauer_gael')) key = 'bauer_gael';
  }
  // Fußsoldaten nach Gegend: Spangenhelm im Norden und Osten, Spitzhelm in Ungarn, Turbanhelm bei Almohaden und Sarazenen
  // (tools/helme.py); fehlt das Bild noch, der normannische Helm. Im Lederwams nur in Ungarn und bei den Sarazenen (die
  // Sachsen im Norden behalten ihr Lederwams)
  if (key === 'soldat' || key === 'soldat_kette' || key === 'soldat_leder') {
    const reg = soldRegion(u);
    const k2 = reg && (key === 'soldat' ? `soldat_${reg}` : key === 'soldat_kette' ? `soldat_kette_${reg}` : reg !== 'nord' ? `soldat_${reg}` : null);
    if (k2 && FIG3D[k2] && modelReady(k2)) key = k2;
  }
  // Regionale Tracht der Dorfleute, der Bauern auf den Wegen und im Aufgebot (src/trachten.js, tools/tracht_rendern.py):
  // bauer_gael, frau_polen …, sobald das Bild geladen ist
  if (key === 'bauer' || key === 'frau' || key === 'buerger') {
    const tr = trachtFor(u), k2 = tr && `${key}_${tr}`;
    if (k2 && FIG3D[k2] && modelReady(k2)) key = k2;
  }
  if (!modelReady(key) || (m && !modelHas(key, 'reiten'))) return null;
  return key;
}
// Tracht einer Figur: die ihres Heimatorts, sonst die der Gegend, in der sie zuerst gezeichnet wird (Reisende,
// angeworbene Bauern); bleibt dann bei ihr
function trachtFor(u) {
  // 'ost' (Polen und Ungarn gemeinsam) gibt es seit 0.8.52 nicht mehr: aus alten Spielständen neu bestimmen
  if (u.tracht === undefined || u.tracht === 'ost') u.tracht = u.home && u.home.realm ? trachtOf(u.home) : trachtAt(u.x, u.y);
  return u.tracht;
}
const SOLD_REGION = [[/^(daene|schwede|birke|hirdmann|pruzze|woj|polen_|huskarl|freisasse|sachs_|thane)/, 'nord'], [/^ungar_/, 'ungarn'], [/^(almohade|sarazene|berber)/, 'sarazen']];
// Angeworbene Truppen nach ihrer Art (u.tt): die Axtkämpfer aus dem Norden tragen den Spangenhelm, die Székler den
// ungarischen Spitzhelm, die sizilischen Bogenschützen Turban und Kaftan (W7)
const TROOP_REGION = { axtkaempfer: 'nord', almohade_speer: 'sarazen', andalus_bogen: 'sarazen', berber_reiter: 'sarazen', andalus_reiter: 'sarazen', kalifengarde: 'sarazen',
  ministeriale: 'nord', hirdmann: 'nord', birkebeiner: 'nord', druzyna: 'nord', pruzzenreiter: 'nord', szekler: 'ungarn', sizil_bogen: 'sarazen' };
// Alle übrigen Truppen tragen den Helm der Gegend, in der sie geworben wurden (u.herkunft): Spangenhelm im Reich, im
// Norden und in Polen, Spitzhelm in Ungarn, Turbanhelm in al-Andalus; sonst den normannischen Nasalhelm
const REALM_SOLD_REGION = { de: 'nord', at: 'nord', ch: 'nord', dk: 'nord', se: 'nord', no: 'nord', pl: 'nord', pr: 'nord', hu: 'ungarn', an: 'sarazen' };
function soldRegion(u) {
  if (u.tt && TROOP_REGION[u.tt]) return TROOP_REGION[u.tt];
  if (u.tt) {
    if (u._sreg === undefined) {
      const s = u.herkunft ? G.world.sites.find((x) => x.id === u.herkunft) : null;
      u._sreg = (s && REALM_SOLD_REGION[s.realm]) || null;
    }
    return u._sreg;
  }
  const t = u.npcType;
  if (!t) return null;
  for (const [re, r] of SOLD_REGION) if (re.test(t)) return r;
  return null;
}

// Tätigkeit -> Bewegung (die erste, die das Modell hat); Sitzen und Knien sind feste Haltungen
const ACT3D = {
  axt: ['hacken', 'haemmern'], hammer: ['haemmern', 'hacken'], saege: ['haemmern', 'hacken'], hacke: ['haemmern', 'hacken', 'aufheben'], gabel: ['haemmern', 'aufheben'],
  sichel: ['aufheben'], saeen: ['aufheben'], sammeln: ['aufheben'], jaeten: ['jaeten', 'aufheben'], abladen: ['aufheben'],
  schoepfen: ['aufheben'], loeschen: ['aufheben'], eimer: ['aufheben'], verkaufen: ['reden'], reden: ['reden'], kaufen: ['reden'],
  trinken: ['trinken'], sitzen: ['sitzen'], betteln: ['sitzen'], jubeln: ['jubeln', 'springen'], spielen: ['springen', 'jubeln'],
  beten: ['knien'], kreuz: ['knien'], segnen: ['segnen', 'reden'],
};
const HOLD3D = { sitzen: 1, knien: 1 };
// Tätigkeit -> eigene Bewegung der Grundfigur (tools/grund_bewegungen.py), wo die alten Körper nur eine ähnliche haben
const G3_ACT = { beten: 'beten', kreuz: 'beten', segnen: 'segnen', saege: 'saegen', hacke: 'hacken_feld', gabel: 'graben' };
function g3Act(u) {
  const t = u.act === 'hacke' || u.act === 'hammer' ? handTool(u) : null;
  return t === 'schaufel' ? 'graben' : t === 'saege' ? 'saegen' : G3_ACT[u.act] || null;
}
// Weg (in Feldern) je Bewegungszyklus: daran hängt die Bildfolge beim Gehen und Laufen
const STRIDE3D = { gehen: 0.8, laufen: 1.15, eimer: 0.7, schleichen: 0.55, huepfen: 0.9 };
function modelAnim(u, key, m) {
  const M = model3d(key).M.bewegungen, has = (a) => modelHas(key, a);
  // q: stufenloser Anteil der Bewegung (0…1) für die 3D-Nahansicht (nah3d.js), frame: Bild des Bogens
  const pick = (a, p) => { const A = M[a]; return { anim: a, frame: Math.min(A.bilder - 1, Math.max(0, Math.floor(p * A.bilder))), q: Math.max(0, Math.min(1, p)) }; };
  // z: Zyklen fortlaufend (die Grundfigur in nah3d.js hat andere Zykluslängen als die Bögen und rechnet daraus selbst);
  // takt: die aus der Grundfigur gebackenen Gangarten zeigen je Bogen einen Doppelschritt, der takt-mal je Zyklus kommt
  const loop = (a, t) => {
    const A = M[a]; if (HOLD3D[a]) return { anim: a, frame: A.bilder - 1, q: 1 };
    const tb = t * (A.takt || 1);
    return { anim: a, frame: ((Math.floor(tb * A.bilder) % A.bilder) + A.bilder) % A.bilder, q: t - Math.floor(t), z: t };
  };
  // g3: dieselbe Lage für die Bögen, die Grundfigur (nah3d.js) zeigt ihre eigene Bewegung name zum Anteil q oder zur Uhr s
  const g3 = (r, name, q, s) => { r.g3 = { name, q, s }; return r; };
  const it = ITEMS[u.eq && u.eq.waffe];
  if (m) {
    // Vom Pferd: Hieb (Schwert, Axt, Kolben) oder Stich (Speer, Lanze), wo das Modell die Bewegung hat (tools/sprites.py,
    // --reitkampf); das abgewandte Bein liegt wie beim Reiten in einer eigenen Lage (_nah). Die Grundfigur (nah3d.js)
    // hat beides immer, dazu das Reiten mit Zügeln oder mit erhobener Waffe; sie federt zweimal je Pferdeschritt.
    if (u.swing > 0 && it && !it.ranged) {
      const want = it.kind === 'speer' || it.kind === 'lanze' ? 'reiten_stich' : 'reiten_schlag', p = 1 - u.swing / (u.swingT || 0.3);
      return g3(has(want) && has(`${want}_nah`) ? pick(want, p) : { anim: 'reiten', frame: 0 }, want, p);
    }
    const ph = (((u._hp || 0) * 2) % 1 + 1) % 1;
    return g3({ anim: 'reiten', frame: 0 }, u.lance || (u.eq && u.eq.waffe) ? 'reiten_waffe' : 'reiten', ph);
  }
  // In Gefahr: Kampf- und Sterbebewegungen dieses Modells schon laden (modelHas)
  if (u.combatT > 0 || u.flash > 0 || u.flee > 0) { has('kampfhaltung'); has('sterben'); }
  if (u.swing > 0) {
    // Meshy-Bewegung nach Waffe: Bogen spannen, mit der Armbrust kurz anlegen, Speer und Lanze stoßen, Axt, Hammer und
    // Keule hauen, das Schwert schlägt (wer die Bewegung nicht hat, schlägt wie mit dem Schwert)
    const p = 1 - u.swing / (u.swingT || 0.3);
    if (it && it.ranged) {
      // Wurfspeer und Schleuder: mit dem rechten Arm über die Schulter geworfen wie ein Hieb
      if ((it.kind === 'wurfspeer' || it.kind === 'schleuder') && has('schlag')) return pick('schlag', p);
      // Armbrust der Grundfigur: der Bolzen fliegt zu Beginn (units.js, attack), also vom Anlegen an abdrücken und absetzen
      if (has('bogen')) return it.kind === 'armbrust' ? g3(pick('bogen', 0.55 + p * 0.3), 'armbrust_schuss', 0.55 + p * 0.45) : pick('bogen', p);
    } else {
      // Ein harter Treffer zeigt den Wuchthieb, ab und zu stößt einer mit dem Schild (units.js, attack)
      if (u.swingKind && has(u.swingKind)) return pick(u.swingKind, p);
      const k = it && it.kind, want = k === 'speer' || k === 'lanze' ? 'stich' : k === 'axt' || k === 'hammer' || k === 'keule' ? 'hacken' : 'schlag';
      if (has(want)) return want === 'stich' ? g3(pick(want, p), 'speer_stoss', p) : pick(want, p);
      if (has('schlag')) return pick('schlag', p);
    }
  }
  // Die Armbrust wird nach dem Schuss gespannt und neu geladen, solange die Abklingzeit läuft
  // Die Grundfigur tritt in den Bügel, zieht die Sehne mit beiden Händen zurück und legt einen Bolzen aus dem Köcher auf;
  // danach legt sie an und hält, bis der nächste Schuss fällt
  if (it && it.kind === 'armbrust' && u.cd > 0.05 && u.combatT > 0 && !u.moving && has('nachladen')) {
    const cd = (u.st && u.st.cd) || 2, p = 1 - u.cd / cd, p0 = Math.min(0.6, (u.swingT || 0) / cd);
    return g3(pick('nachladen', p), 'armbrust_spannen', Math.max(0, (p - p0) / (1 - p0)));
  }
  // Abgefangen (units.js, applyHit): Schild hoch oder pariert statt zusammenzucken
  const ga = G.time - (u.guardAt ?? -9);
  if (ga >= 0 && ga < 0.45 && has(u.guardK)) return pick(u.guardK, ga / 0.45);
  if (u.flash > 0.04 && has('getroffen')) return pick('getroffen', 1 - u.flash / 0.18);
  const dt = Math.max(0, Math.min(0.25, G.time - (u._ht ?? G.time)));
  const mvx = u._hx === undefined ? 0 : u.x - u._hx, mvy = u._hx === undefined ? 0 : u.y - u._hy, d = Math.hypot(mvx, mvy);
  if (dt > 0) u._hv = (u._hv || 0) * 0.8 + Math.min(d / dt, 8) * 0.2;
  u._hx = u.x; u._hy = u.y; u._ht = G.time;
  if (u.moving) {
    // Gangart steht fest (gehen oder bei Gefahr laufen), kein Umschalten nach dem geschätzten Tempo;
    // die Bilder folgen dem zurückgelegten Weg, damit die Füße nicht rutschen. Im Zweikampf (units.js, duelStep) wird
    // gegangen, und wer zurückweicht, geht rückwärts.
    const duel = G.time - (u.duelAt ?? -9) < 0.12;
    let a = u.run && !duel && has('laufen') ? 'laufen' : 'gehen';
    if (duel && d > 1e-5 && mvx * (u.dirX ?? 0) + mvy * (u.dirY ?? 1) < -0.3 * d) {
      u._wp = (u._wp || 0) - Math.min(d, 0.5) / (STRIDE3D[a] || 0.85);
      return loop(a, u._wp);
    }
    if (a === 'gehen' && u.carry === 'eimer' && has('eimer')) a = 'eimer';
    if (u.act === 'pirschen' && has('schleichen')) a = 'schleichen';
    if (u.act === 'spielen' && has('huepfen')) a = 'huepfen';
    u._wp = (u._wp || 0) + Math.min(d, 0.5) / (STRIDE3D[a] || 0.85);
    return loop(a, u._wp);
  }
  const ph = ((u.id || 0) % 13) * 0.37;
  const ts = G.time * Math.min(1.6, Math.max(0.7, (ACT_SPEED[u.act] || 2.5) / 2.5)) + ph, gn = u.act ? g3Act(u) : null;
  for (const a of ACT3D[u.act] || []) if (has(a)) return gn ? g3(loop(a, ts / M[a].dauer), gn, null, ts) : loop(a, ts / M[a].dauer);
  // Im Gefecht und in der Bannerschlacht: Kampfhaltung statt gemütlich herumstehen; die Grundfigur legt die gespannte
  // Armbrust an
  if ((u.combatT > 0 || (G.bb && u.bnr)) && u.kind !== 'peasant' && has('kampfhaltung')) {
    const r = loop('kampfhaltung', (G.time + ph) / M.kampfhaltung.dauer);
    return it && it.kind === 'armbrust' && u.combatT > 0 ? g3(r, 'armbrust_schuss', 0.42) : r;
  }
  const r = loop('stehen', (G.time + ph) / M.stehen.dauer);
  return gn ? g3(r, gn, null, ts) : r;
}
function modelPoint(key, anim, dir, frame, which) {
  const M = model3d(key).M, A = M.bewegungen[anim], arr = M.punkte && M.punkte[`${anim}|${which}`];
  if (!A || !arr) return null;
  const i = (dir * A.bilder + frame) * 2, k = heroK(M);
  if (arr[i] === undefined) return null;
  return { x: arr[i] * k, y: arr[i + 1] * k };
}

// ---------------------------------------------------------------- 3D-Pferde (tools/pferd.py)
// Gleiche Bögen wie bei den 3D-Figuren. Beim Reitpferd ist das Fell einfärbbar (Klepper braun, Zelter Schimmel),
// beim Schlachtross die Schabracke (Wappenfarbe des Reiters). Der Sattelpunkt je Bild trägt den Reiter.
// Verkleinerte Stufen beim Herauszoomen: Zellen in voller Auflösung flimmern sonst, wenn sie stark verkleinert gemalt werden.
// scale: Bildschirm-Pixel je Zellen-Pixel (aus der Zeichenmatrix und dem Maßstab k der Figur)
const lodMap = new WeakMap();
function lodOf(cv, c, k) { return lodAt(cv, screenScale(c) * k); }
function lodAt(cv, sc) {
  if (sc >= 0.62) return cv;
  const want = sc < 0.16 ? 3 : sc < 0.31 ? 2 : 1;
  let l = lodMap.get(cv);
  if (!l) lodMap.set(cv, (l = []));
  let src = cv;
  for (let i = 0; i < want; i++) {
    if (!l[i]) {
      renderStats.lods++;
      const w = Math.max(1, Math.round(src.width / 2)), h = Math.max(1, Math.round(src.height / 2));
      const d = makeCanvas(w, h), g = d.getContext('2d');
      g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); l[i] = d;
    }
    src = l[i];
  }
  return src;
}
function horseReady(kind) { wantArtPrefix(`pferd3d_${kind}_`); return !!(ART[`pferd3d_${kind}_stehen`] && ART[`pferd3d_${kind}_schritt`] && ART[`pferd3d_${kind}_galopp_maske`]); }

// ---------------------------------------------------------------- Wappen-Schabracke der Schlachtrösser
// tools/sprites.py --lage schreibt zu jedem Bild des Rosses ein Lagebild: Für jeden sichtbaren Punkt der Schabracke steht
// darin, wo er am unverformten Pferd liegt (R von vorn nach hinten, G Höhe, B Seite, je 0 … 1 im Kasten ROSS_LAGE in
// Metern). Aus dem Wappen des Reiters malt das Spiel einmal ein flaches Tuch in diesem Kasten (Feld in der Wappenfarbe,
// Wappenbild auf Hinterhand und Schulter, Saum in der Metallfarbe) und legt es Punkt für Punkt auf; Licht und Falten
// kommen aus der Maske (Grauwert), so folgt das Wappen jeder Falte, Richtung und Gangart.
const ROSS_LAGE = [[-0.402, -1.236, 0], [0.402, 1.098, 1.999]];
// Stellen auf dem Tuch in Metern (y von vorn nach hinten, z Höhe): Wappenbild auf der Hinterhand und vorn an der
// Schulter, darunter der Saum
const ROSS_TUCH = { bilder: [[0.5, 1.15, 0.42], [-0.48, 1.15, 0.34]], saum: [0.6, 0.67] };
const tuchCache = new Map();
function wappenTuch(arms) {
  const key = armsKey(arms);
  let t = tuchCache.get(key);
  if (t) return t;
  const [lo, hi] = ROSS_LAGE, K = 160;
  const W = Math.round((hi[1] - lo[1]) * K), H = Math.round((hi[2] - lo[2]) * K);
  const cv = makeCanvas(W, H), g = cv.getContext('2d');
  const X = (y) => (y - lo[1]) * K, Y = (z) => (hi[2] - z) * K;
  g.fillStyle = /^#[0-9a-f]{6}$/i.test(arms.field || '') ? arms.field : '#7a2a22'; g.fillRect(0, 0, W, H);
  // Heroldsbild der zeitgenössischen Wappen (Balken, Schach …) über das ganze Tuch
  drawTeilRect(g, arms, 0, 0, W, H);
  g.fillStyle = arms.metal === 'silber' ? '#e2e0d8' : '#d6b040';
  g.fillRect(0, Y(ROSS_TUCH.saum[1]), W, Y(ROSS_TUCH.saum[0]) - Y(ROSS_TUCH.saum[1]));
  for (const [y, z, sz] of ROSS_TUCH.bilder) drawCharge(g, arms, X(y), Y(z), sz * K);
  t = { W, H, d: g.getImageData(0, 0, W, H).data, ready: chargeFit(arms).art };
  // Solange das gemalte Wappenbild noch lädt, nicht dauerhaft merken
  if (t.ready) tuchCache.set(key, t);
  return t;
}
// Ross mit Wappen-Schabracke: Maske und Lagebild Punkt für Punkt
function wappenSchabracke(tg, mask, lage, sx, sy, CW, CH, arms) {
  const T = wappenTuch(arms);
  tg.drawImage(mask, sx, sy, CW, CH, 0, 0, CW, CH);
  const md = tg.getImageData(0, 0, CW, CH), m = md.data;
  const lc = makeCanvas(CW, CH), lg = lc.getContext('2d');
  lg.drawImage(lage, sx, sy, CW, CH, 0, 0, CW, CH);
  const l = lg.getImageData(0, 0, CW, CH).data, t = T.d;
  const f = /^#[0-9a-f]{6}$/i.test(arms.field || '') ? arms.field : '#7a2a22';
  const fr = parseInt(f.slice(1, 3), 16), fg = parseInt(f.slice(3, 5), 16), fb = parseInt(f.slice(5, 7), 16);
  for (let i = 0; i < m.length; i += 4) {
    if (!m[i + 3]) continue;
    const sh = m[i] / 255;
    let r = fr, g = fg, b = fb;
    if (l[i + 3] > 127) {
      const tx = Math.min(T.W - 1, (l[i] / 255 * T.W) | 0), ty = Math.min(T.H - 1, ((1 - l[i + 1] / 255) * T.H) | 0), k = (ty * T.W + tx) * 4;
      r = t[k]; g = t[k + 1]; b = t[k + 2];
    }
    m[i] = r * sh; m[i + 1] = g * sh; m[i + 2] = b * sh;
  }
  tg.putImageData(md, 0, 0);
  return T.ready;
}
// Wappen des Reiters: du und dein Gefolge, die Mitspieler und ihre Leute, die Herren und ihre Heere
function riderArms(u) {
  if (u.arms) return u.arms;
  if (u.kind === 'player' || u.kind === 'companion' || u.kind === 'soldat' || u.kind === 'preview') return (G.s && G.s.arms) || null;
  const pe = u.peer != null && G.mp && G.mp.peers && G.mp.peers.get(u.peer);
  if (pe && pe.arms) return pe.arms;
  const hl = u.group && u.group.herrHeer && herrById(u.group.herrHeer);
  return (hl && G.herrWappen && G.herrWappen(hl)) || null;
}

function horseCell(kind, anim, dir, frame, color, arms = null, lv = 0) {
  const lage = kind === 'ross' && arms && arms.charge ? ART[`pferd3d_ross_${anim}_lage`] : null;
  if (kind === 'ross' && arms && arms.charge && !lage) wantArt(`pferd3d_ross_${anim}_lage`);
  const base0 = `${kind}|${anim}|${dir}|${frame}|${color}${lage ? `|${armsKey(arms)}` : ''}`, key = `${base0}|${lv}`;
  let cv = pcGet(horseCache, key);
  if (cv) return cv;
  // Verkleinert: aus dem vollen Bild (das gemerkt bleibt), so wird die Schabracke nicht für jede Stufe neu gemalt
  if (lv > 0) {
    const full = horseCell(kind, anim, dir, frame, color, arms, 0);
    if (!full) return null;
    const d = 1 << lv, w = Math.max(1, Math.ceil(full.width / d)), h = Math.max(1, Math.ceil(full.height / d));
    cv = makeCanvas(w, h);
    const g = cv.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(full, 0, 0, w, h);
    if (horseCache.m.has(`${base0}|0`)) pcSet(horseCache, key, cv);
    return cv;
  }
  const base = ART[`pferd3d_${kind}_${anim}`], mask = ART[`pferd3d_${kind}_${anim}_maske`];
  if (!base || !mask) return null;
  const M = HORSE3D[kind], CW = M.breite || M.zelle, CH = M.hoehe || M.zelle, sx = frame * CW, sy = dir * CH;
  renderStats.horses++;
  const tmp = makeCanvas(CW, CH), tg = tmp.getContext('2d');
  let keep = true;
  if (lage) {
    try { keep = wappenSchabracke(tg, mask, lage, sx, sy, CW, CH, arms); } catch (e) { tg.clearRect(0, 0, CW, CH); keep = false; }
    tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, sx, sy, CW, CH, 0, 0, CW, CH);
  } else {
    tg.drawImage(mask, sx, sy, CW, CH, 0, 0, CW, CH);
    tg.globalCompositeOperation = 'multiply'; tg.fillStyle = color; tg.fillRect(0, 0, CW, CH);
    tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, sx, sy, CW, CH, 0, 0, CW, CH);
  }
  cv = makeCanvas(CW, CH);
  const g = cv.getContext('2d');
  g.drawImage(base, sx, sy, CW, CH, 0, 0, CW, CH);
  g.drawImage(tmp, 0, 0);
  if (keep) pcSet(horseCache, key, cv);
  return cv;
}
const dirIndex = (dx, dy) => ((Math.round(Math.atan2(dx, dy) / (Math.PI / 4)) % 8) + 8) % 8;
// Bild und Sattelpunkt eines Pferdes (Ursprung am Boden unter dem Rumpf)
// ss: Bildschirmmaßstab der Zeichenfläche (screenScale); ohne ihn das volle Bild, verkleinert beim Zeichnen (lodOf)
function horseFrame(kind, anim, dir, phase, color, arms = null, ss = null) {
  const M = HORSE3D[kind];
  if (!M.bewegungen[anim] || !ART[`pferd3d_${kind}_${anim}`]) anim = 'stehen';
  const A = M.bewegungen[anim];
  const frame = ((Math.floor(phase * A.bilder) % A.bilder) + A.bilder) % A.bilder;
  const k = FIG3D_H / M.figur_px, lv = ss == null ? null : cellLevel(ss * k);
  const cell = horseCell(kind, anim, dir, frame, color, arms, lv || 0);
  if (!cell) return null;
  const pts = M.sattel[anim], hd = M.kopf && M.kopf[anim], i = (dir * A.bilder + frame) * 2;
  return {
    cell, k, lv, x0: -M.fusspunkt[0] * k, y0: -M.fusspunkt[1] * k, w: (M.breite || M.zelle) * k, h: (M.hoehe || M.zelle) * k, dir,
    sx: pts[i] * k, sy: pts[i + 1] * k, hx: hd ? hd[i] * k : null, hy: hd ? hd[i + 1] * k : null,
  };
}
// Zügel vom Gebiss (Kopfmitte des Pferdes, etwas zum Maul hin) in leichtem Durchhang zu den Händen des Reiters
function drawReins(c, h, hands) {
  if (h.hx === null) return;
  const m = FIG3D_H / 1.8, bx = h.hx + (h.hx - h.sx) * 0.06, by = h.hy + 0.06 * m;
  c.strokeStyle = '#2b1d12'; c.lineWidth = 0.32; c.lineCap = 'round';
  c.beginPath();
  for (const p of hands) {
    const sag = Math.min(0.14 * m, Math.hypot(p.x - bx, p.y - by) * 0.18);
    c.moveTo(p.x, p.y); c.quadraticCurveTo((p.x + bx) / 2, Math.max(p.y, by) + sag, bx, by);
  }
  c.stroke();
  c.lineCap = 'butt';
}
function paintHorse(c, h) { c.drawImage(h.lv == null ? lodOf(h.cell, c, h.k) : h.cell, h.x0, h.y0, h.w, h.h); }
// Von vorn und schräg vorn (Richtung 0 bis 2) stehen Kopf und Hals vor dem Reiter: nach ihm noch einmal malen,
// beschnitten auf eine Kapsel vom Kopf ein Stück zum Sattel hin
function paintHorseHead(c, h) {
  if (h.dir > 2 || h.hx === null) return;
  const m = FIG3D_H / 1.8, ex = h.hx + (h.sx - h.hx) * 0.62, ey = h.hy + (h.sy - h.hy) * 0.62;
  const dx = ex - h.hx, dy = ey - h.hy, d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, rn = 0.2 * m;
  c.save();
  c.beginPath();
  c.arc(h.hx, h.hy, 0.3 * m, 0, Math.PI * 2);
  c.moveTo(h.hx + nx * rn, h.hy + ny * rn); c.lineTo(ex + nx * rn, ey + ny * rn); c.lineTo(ex - nx * rn, ey - ny * rn); c.lineTo(h.hx - nx * rn, h.hy - ny * rn); c.closePath();
  c.clip('nonzero');
  paintHorse(c, h);
  c.restore();
}
function drawHorseSprite(c, kind, anim, dir, phase, color) {
  const h = horseFrame(kind, anim, dir, phase, color);
  if (!h) return null;
  paintHorse(c, h);
  return { x: h.sx, y: h.sy };
}
// Gangart nach dem Tempo: Stehen, Schritt, Galopp. Die Beine laufen im Takt der Bewegung.
function horseGait(u) {
  const dt = Math.max(0, Math.min(0.25, G.time - (u._ht ?? G.time)));
  const d = u._hx === undefined ? 0 : Math.hypot(u.x - u._hx, u.y - u._hy);
  if (dt > 0) u._hv = (u._hv || 0) * 0.85 + (Math.min(d / dt, 8)) * 0.15;
  u._hx = u.x; u._hy = u.y; u._ht = G.time;
  // Schritt beim Gehen, Galopp nur beim Laufen (feste Gangart, kein Flackern); die Beine folgen dem Weg
  const anim = !u.moving ? 'stehen' : u.run ? 'galopp' : 'schritt';
  const adv = anim === 'stehen' ? dt / 4 : Math.min(d, 0.6) / (anim === 'schritt' ? 1.25 : 1.6);
  u._hp = (u._hp || ((u.id || 0) % 7) * 0.13) + adv;
  return { anim, phase: u._hp };
}
// Pferd eines Reiters: Sattelpunkt (im gespiegelten Raum der Figur) und eine Malfunktion.
// front: Blick genau von vorn, dann steht der Kopf des Pferdes vor dem Reiter und wird nach ihm gemalt.
function horse3dFor(u, L) {
  const kind = ROSS[u.eq.pferd] ? 'ross' : 'pferd';
  if (!horseReady(kind)) return null;
  const { anim, phase } = horseGait(u);
  const color = kind === 'ross' ? (u.tunic || L.tunic || '#7a2a22') : HORSES[u.eq.pferd] || '#7a5232';
  const dir = dirIndex(u.dirX ?? 0, u.dirY ?? 1);
  const h = horseFrame(kind, anim, dir, phase, color, kind === 'ross' ? riderArms(u) : null);
  if (!h) return null;
  const f = u.facing || 1;
  return {
    x: h.sx * f, y: h.sy, front: dir <= 2,
    paint: (c) => { c.save(); c.scale(f, 1); paintHorse(c, h); c.restore(); },
    head: (c) => { c.save(); c.scale(f, 1); paintHorseHead(c, h); c.restore(); },
  };
}

// ---------------------------------------------------------------- 3D-Figur malen (Held, Gefolge, Volk, Gegner)
// Der Held: ohne Rüstung ein Edelmann im Wams in der Wappenfarbe; jede Rüstung ist dieselbe Figur in anderer Bemalung, die
// Kettenrüstung dazu mit Topfhelm und einem Waffenrock in der Wappenfarbe. Waffe, Schild und Werkzeug malt das Spiel
// an die gerenderten Handpunkte, zu Pferd sitzt die Hüfte auf dem Sattelpunkt.
const heroK = (M) => FIG3D_H / (M.figur_px || 60);
const TOOL3D = { hacke: 'hacke', sichel: 'sichel', axt: 'axt', hammer: 'hammer', gabel: 'gabel', besen: 'besen', saege: 'saege' };
// Dinge in den Händen der Grundfigur als 3D-Modelle (tools/waffen3d.py, nah3d.js n3DingeWahl): Waffe -> Ding in der
// Rechten (Lanze und Schleuder bleiben gemalt), Bögen in der Linken, Schilde am linken Unterarm, Werkzeug der Dorfleute
// (handTool) in der Rechten. Was nah3d.js zeichnet (n3f.dinge), malt gear() nicht noch einmal
const W3D = { knueppel: 'knueppel', pilgerstab: 'pilgerstab', kurzschwert: 'kurzschwert', speer: 'speer', langschwert: 'langschwert',
  streitaxt: 'streitaxt', armbrust: 'armbrust', ritterschwert: 'ritterschwert', kriegshammer: 'kriegshammer', dolch: 'dolch', beil: 'beil',
  wurfspeer: 'wurfspeer', falchion: 'falchion', streitkolben: 'streitkolben', daenenaxt: 'daenenaxt', mistgabel: 'mistgabel', sense: 'sense',
  feldhacke: 'hacke' };
const W3D_L = { kurzbogen: 'kurzbogen', langbogen: 'langbogen', eibenbogen: 'eibenbogen',
  holzschild: 'holzschild', rundschild: 'rundschild', drachenschild: 'drachenschild', wappenschild: 'wappenschild' };
const T3D = { hacke: 'hacke', sichel: 'sichel', sense: 'sense', axt: 'axt', hammer: 'hammer', gabel: 'mistgabel', besen: 'besen', saege: 'saege',
  schaufel: 'schaufel', spitzhacke: 'spitzhacke' };
const dinge3dC = new Map();   // "rechts|links" -> { r, l } (geteilt, nichts an der Figur)
function dinge3d(u, anim) {
  if (u.lance) return null;
  let r = null, l = null;
  const e = u.eq;
  if (e) {
    r = W3D[e.waffe] || null; l = W3D_L[e.waffe] || null;
    if (!l && e.schild) l = W3D_L[e.schild] || null;
  }
  if (u.kind === 'peasant') {
    const t = handTool(u);
    if (t && T3D[t]) r = T3D[t];
    else if (u.staff && anim !== 'sitzen' && anim !== 'knien') r = 'pilgerstab';
    if (u.bow && !l) l = 'kurzbogen';
  }
  if (!r && !l) return null;
  // Helden der Spieler: das Wappen auf der Schauseite des Schildes (nah3d.js n3WappenBild malt es mit wappenSchildBild)
  const w = l && SCHILD3D_FORM[l] && (u.kind === 'player' || u.kind === 'remote') ? riderArms(u) : null;
  const wk = w && w.field ? armsKey(w) : '';
  const k = `${r}|${l}|${wk}`;
  let d = dinge3dC.get(k);
  if (!d) {
    d = { r, l, w: wk ? w : null, wk, mal: wappenSchildBild };
    if (dinge3dC.size > 200) dinge3dC.clear();
    dinge3dC.set(k, d);
  }
  return d;
}
// Schauseite eines 3D-Schildes mit dem Wappen: das Feld über die ganze Fläche, das Heroldsbild darüber, die Wappenbilder
// wie im Schild 100 × 116 von oben gezählt; Höhe zu Breite wie die Schauseite (tools/waffen3d.py). Der Umriss des
// Schildes schneidet das Bild zu. fertig: das gemalte Wappenbild ist schon geladen
const SCHILD3D_FORM = { drachenschild: 2.05, wappenschild: 1.25, rundschild: 1 };
function wappenSchildBild(arms, schild) {
  const W = 160, H = Math.round(W * (SCHILD3D_FORM[schild] || 1.25));
  const cv = makeCanvas(W, H), g = cv.getContext('2d');
  g.fillStyle = /^#[0-9a-f]{6}$/i.test(arms.field || '') ? arms.field : '#7a2a22'; g.fillRect(0, 0, W, H);
  drawTeilRect(g, arms, 0, 0, W, Math.min(H, W * 1.16));
  if (arms.charge) for (const [x, y, sz] of chargeSpots(arms)) drawCharge(g, arms, (x * W) / 100, (y * W) / 100, W * sz);
  return { cv, fertig: !arms.charge || !!chargeFit(arms).art };
}
// Umhang in der Wappenfarbe für die Helden der Spieler (du, die Mitspieler, die Vorschau): so erkennt man jeden in jeder
// Rüstung an seiner Farbe. Er hängt von den Schultern bis zu den Waden (zu Pferd bis zum Sattel) und weht beim Gehen nach
// hinten. Schaut der Held vom Betrachter weg, liegt er über dem Rücken, sonst hinter dem Körper.
const wantsCape = (u) => u.kind === 'player' || u.kind === 'remote' || u.kind === 'preview';
// Gemalte Umhänge (tools/umhang.py): je Körper, Bewegung und Ebene [Bilder, Zellbreite, Zellhöhe, Fußpunkt x, y, belegte
// Zellen r0b0 r0b1 …]. Ein Bildpunkt = 26/120 Weltpixel wie bei den Heldenbögen. Ebene hinten: vor der Figur gemalt
// (zu Pferd nach dem Pferd), vorn: nach ihr. Für Schlag und Treffer gibt es keine eigenen, dort der des Stehens.
const UMHANG = {"held_gehen_hinten":[8,83,83,45.0,109.0,"1111111111111111111111111111111100000000000000000000000011111111"],"held_gehen_vorn":[8,71,85,37.0,110.0,"1111111111111111111111111111111111111111111111111111111111111111"],"held_laufen_hinten":[8,82,82,45.0,108.0,"1111111111111111111111111111111100000000000000000000000011111111"],"held_laufen_vorn":[8,68,82,36.0,112.0,"1111111111111111111111111111111111111111111111111111111111111111"],"held_reiten_hinten":[1,64,67,32.0,108.0,"11110001"],"held_reiten_vorn":[1,70,68,36.0,108.0,"11111111"],"held_stehen_hinten":[4,74,81,41.0,103.0,"11011111101110110010011001001101"],"held_stehen_vorn":[4,64,84,34.0,108.0,"11111111111111111111111111111111"],"heldin_gehen_hinten":[8,87,98,44.0,102.0,"1111111111111111111111111111111100000000000000000000000011111111"],"heldin_gehen_vorn":[8,72,105,35.0,102.0,"1111111111111111111111111111111111111111111111111111111111111111"],"heldin_laufen_hinten":[8,86,96,44.0,103.0,"1111111111111111111111111111111100000000000000000000000011111111"],"heldin_laufen_vorn":[8,73,100,36.0,103.0,"1111111111111111111111111111111111111111111111111111111111111111"],"heldin_reiten_hinten":[1,65,64,32.0,101.0,"11110001"],"heldin_reiten_vorn":[1,71,71,36.0,104.0,"11111111"],"heldin_stehen_hinten":[4,75,94,40.0,97.0,"11011111101110110010011001001101"],"heldin_stehen_vorn":[4,63,105,33.0,100.0,"11111111111111111111111111111111"]};
const CAPE_ANIM = { stehen: 'stehen', gehen: 'gehen', laufen: 'laufen', reiten: 'reiten', reiten_nah: 'reiten' };
// Im Kampf bleibt der Umhang (seit 0.8.42): der ruhige Umhang des Stehens (zu Pferd des Reitens), von vorn und von der Seite nur die hintere
// Ebene (sonst läge der Saum über dem schlagenden Arm), von hinten auch die vordere, die den Rücken deckt
const CAPE_KAMPF = new Set(['kampfhaltung', 'schlag', 'stich', 'hacken', 'wuchthieb', 'schildstoss', 'abwehr', 'getroffen', 'bogen', 'nachladen']);
// Hieb und Stich vom Pferd: der Umhang des Reitens, ebenso an der Hüfte
const CAPE_REITKAMPF = new Set(['reiten_schlag', 'reiten_schlag_nah', 'reiten_stich', 'reiten_stich_nah']);
// Vorlehnen beim Schlag (seit 0.8.42): die Meshy-Bewegungen schlagen aufrecht; die ganze Figur neigt sich um den Fußpunkt
// in die Schlagrichtung, beim Ausholen ein wenig zurück. Stärke je Bewegung in Bogenmaß.
const LEAN3D = { schlag: 0.15, hacken: 0.17, wuchthieb: 0.2, stich: 0.19, schildstoss: 0.17, kampfhaltung: 0.05 };
function leanOf(anim, frame, n) {
  const amp = LEAN3D[anim];
  if (!amp) return 0;
  if (anim === 'kampfhaltung') return amp;
  const p = (frame + 0.5) / n;
  return amp * (p < 0.35 ? -0.3 * Math.sin(Math.PI * p / 0.35) : Math.sin(Math.PI * Math.min(1, (p - 0.35) / 0.6)));
}
const capeCache = new Map();
function capeCell(body, anim, layer, dir, frame, color) {
  const key = `${body}_${anim}_${layer}`, m = UMHANG[key];
  if (!m) return null;
  const f = Math.min(frame, m[0] - 1), idx = dir * m[0] + f;
  if (m[5][idx] !== '1') return { empty: true };
  const ck = `${key}|${dir}|${f}|${color}`;
  let cv = capeCache.get(ck);
  if (cv) { capeCache.delete(ck); capeCache.set(ck, cv); return { cv, m }; }
  const im = wantArt(`umhang_${key}`);
  if (!im) return null;
  cv = makeCanvas(m[1], m[2]);
  const g = cv.getContext('2d');
  g.drawImage(im, f * m[1], dir * m[2], m[1], m[2], 0, 0, m[1], m[2]);
  tintMagenta(g, m[1], m[2], /^#[0-9a-f]{6}$/i.test(color) ? color : '#7a2a22', true);
  capeCache.set(ck, cv);
  while (capeCache.size > 600) capeCache.delete(capeCache.keys().next().value);
  return { cv, m };
}
// Beide Ebenen eines Bildes bereit? Dann den gemalten Umhang, sonst den gezeichneten
function paintedCape(u, anim, dir, frame, color) {
  const reit = CAPE_REITKAMPF.has(anim), kampf = reit || CAPE_KAMPF.has(anim), a = reit ? 'reiten' : kampf ? 'stehen' : CAPE_ANIM[anim];
  if (!a) return null;
  if (kampf) frame = 0;
  const body = u.female ? 'heldin' : 'held';
  const back = capeCell(body, a, 'hinten', dir, frame, color), front = capeCell(body, a, 'vorn', dir, frame, color);
  if (!back || !front) return null;
  return { back, front: kampf && !(dir >= 4 && dir <= 6) ? null : front, kampf: kampf ? a : null };
}
const CAPE_K = FIG3D_H / 120;
function drawCapeCell(c, part, ox, oy) {
  if (!part || part.empty) return;
  const { cv, m } = part;
  c.drawImage(lodOf(cv, c, CAPE_K), ox - m[3] * CAPE_K, oy - m[4] * CAPE_K, m[1] * CAPE_K, m[2] * CAPE_K);
}
function drawModel3d(c, u, L, m, key) {
  const { M } = model3d(key);
  // _pose und _dir: feste Bewegung, Bild und Richtung (Vorlagen, figureSnapshot)
  const { anim, frame, q, z, g3 } = u._pose || modelAnim(u, key, m);
  const dir = u._dir ?? dirIndex(u.dirX ?? 0, u.dirY ?? 1);
  const color = u.tunic || L.tunic || (u.kind === 'player' || u.kind === 'preview' ? playerColor() : '#8a6e4b');
  const hurt = u._snap ? 0 : hurtLevel(u), hv = (u.id || 0) % 3;
  const ss = screenScale(c), k = heroK(M), lv = cellLevel(ss * k);
  // 3D-Nahansicht (nah3d.js): nah herangezoomt die Figur zu Fuß live in 3D statt des Bogens; Hände und Hüfte aus dem
  // Skelett, Waffen, Schild und Umhang malt der Rest dieser Funktion wie sonst
  // Zu Pferd sitzt der Reiter auf dem 3D-Pferd (nah3d.js, in derselben Zelle, stufenlos gedreht); solange es lädt, auf
  // dem Pferdebogen in dessen acht Richtungen, das abgewandte Bein unter dem Pferd
  let n3f = null;
  const hKind = m ? (ROSS[u.eq.pferd] ? 'ross' : 'pferd') : null, hGait = m ? horseGait(u) : null;
  const hCol = m ? (hKind === 'ross' ? (u.tunic || L.tunic || playerColor()) : HORSES[u.eq.pferd] || '#7a5232') : null;
  if (!u._snap && nah3dAn(G.cam.zoom)) {
    const A = M.bewegungen[anim], qq = q ?? (A && A.bilder > 1 ? frame / (A.bilder - 1) : 0);
    const rd = u._dir;
    const ri = rd != null ? [Math.sin(rd * Math.PI / 4), Math.cos(rd * Math.PI / 4)] : [u.dirX ?? 0, u.dirY ?? 1];
    // Schlachtross: das Wappen des Reiters auf der Schabracke (nah3d.js legt das Tuch aus wappenTuch in seinen Atlas)
    const hArms = hKind === 'ross' ? riderArms(u) : null, hTuch = hArms && hArms.charge ? hArms : null;
    const pf = m ? { art: hKind, anim: hGait.anim, q: ((hGait.phase % 1) + 1) % 1, farbe: hCol, tuch: hTuch, tk: hTuch ? armsKey(hTuch) : '', mal: wappenTuch } : null;
    // lauf: fortlaufende Zyklen (z) und Sekunden (s) für die Grundfigur, deren Bewegungen anders lang sind
    n3f = nah3dFigur(u, key === 'ritter' ? 'held_ritter' : key, anim, qq, color, ss, ri, hurt, hv, z != null ? { z, s: z * (A ? A.dauer : 1) } : null, g3, !!m, pf,
      dinge3d(u, anim));
  }
  const cell = n3f ? null : modelCell(key, anim, dir, frame, color, hurt, hv, lv);
  if (!cell && !n3f) return null;
  const f = u.facing || 1, CW = M.breite || M.zelle, CH = M.hoehe || M.zelle;
  const pt = n3f ? (which) => n3f.pt(which) : (which) => modelPoint(key, anim, dir, frame, which);
  // Ohne save/restore (bei 1000 Figuren spürbar): gespiegelt und am Ende zurück; nur Vorlagen verschieben mehr
  const snap = !!u._snap;
  if (snap) c.save();
  c.scale(f, 1);   // die Richtung steckt im Bild, nicht spiegeln
  figSS = ss;
  // Zu Pferd: Pferd malen, Reiter mit der Hüfte auf den Sattel
  let ox = 0, oy = 0, horse = null, near = null, reins = null;
  if (m && n3f && n3f.pferd) {
    // 3D-Pferd: steht schon im Bild der Figur, der Reiter im Sattel; nur die Zügel vom Kopf des Pferdes
    const kp = n3f.pt('_kopf'), sp = n3f.pt('_sattel');
    reins = kp && sp ? { hx: kp.x, hy: kp.y, sx: sp.x, sy: sp.y } : null;
  } else if (m) {
    if (horseReady(hKind)) horse = horseFrame(hKind, hGait.anim, dir, hGait.phase, hCol, hKind === 'ross' ? riderArms(u) : null, ss);
    if (horse) {
      // In 3D die Mitte der beiden Hüftgelenke (beim Held liegt der Hüftknochen höher als bei der Grundfigur), sonst die Hüfte
      const lu = n3f && pt('LeftUpLeg'), ru = lu && pt('RightUpLeg');
      const hip = (ru ? { x: (lu.x + ru.x) / 2, y: (lu.y + ru.y) / 2 } : null) || pt('Hips') || { x: 0, y: -22 };
      // Das Hüftgelenk liegt rund 9 cm über der Sitzfläche
      ox = horse.sx - hip.x; oy = horse.sy - hip.y - 0.09 * FIG3D_H / 1.8;
      if (u._snap) c.translate(-ox, -oy);   // Vorlage: der Fußpunkt des Reiters bleibt am Ursprung
      // Das abgewandte Bein hängt hinter dem Pferdeleib: erst den ganzen Reiter, dann das Pferd, darüber den Reiter
      // ohne dieses Bein (reiten_nah). So schaut es nur unter dem Bauch hervor, wie es sein soll. In 3D (nah3d.js)
      // zuerst das Bein allein, nach dem Pferd der Rest.
      const na = `${anim}_nah`;
      near = !n3f && modelHas(key, na) ? modelCell(key, na, dir, frame, color, hurt, hv, lv) : null;
      if (n3f) n3f.malenBein(c, ox, oy);
      else if (near) c.drawImage(cell, ox - M.fusspunkt[0] * k, oy - M.fusspunkt[1] * k, CW * k, CH * k);
      paintHorse(c, horse);
    } else if (n3f) n3f.malenBein(c, 0, 0);
  }
  // Waffe, Schild und Werkzeug: von hinten gesehen hinter dem Körper, sonst davor; in der Seitenansicht liegt die Hand
  // auf der abgewandten Seite hinter dem Körper (nach rechts schauend der Schild links, nach links schauend die Waffe)
  const back = dir >= 4 && dir <= 6, shieldBehind = back || dir === 3, weaponBehind = back || dir === 7;
  // Ganz klein (unter etwa 19 Bildpunkten) sieht man Schwert und Schild nicht mehr; nur Lanzen bleiben
  const tiny = lv >= 3 && !u._snap;
  const gear = (behind) => {
    const sgn = (u.dirX ?? 0) - (u.dirY ?? 1) >= 0 ? 1 : -1;
    const rh = pt('RightHand'), lh = pt('LeftHand');
    const lance = u.lance || (u.eq && ITEMS[u.eq.waffe] && ITEMS[u.eq.waffe].lance);
    // Zügel: von hinten gesehen hinter dem Reiter, sonst davor (und unter dem Schild). Wer eine Waffe führt, hält sie
    // nur in der Linken, sonst in beiden Händen.
    const rz = horse || reins;
    if (rz && !tiny && back === behind && lh) {
      const armed = lance || (u.eq && u.eq.waffe);
      drawReins(c, rz, armed || !rh ? [{ x: ox + lh.x, y: oy + lh.y }] : [{ x: ox + lh.x, y: oy + lh.y }, { x: ox + rh.x, y: oy + rh.y }]);
    }
    if (tiny && !lance) return;
    // In 3D an der Hand gezeichnet (nah3d.js): nicht noch einmal malen
    const d3 = n3f && n3f.dinge;
    const s3 = d3 && u.eq && d3.l && d3.l === W3D_L[u.eq.schild];
    if (!s3 && shieldBehind === behind && u.eq && u.eq.schild && lh && !tiny) drawHeroShield(c, u, L, ox + lh.x + 1.5 * sgn, oy + lh.y, sgn, back, dir);
    // Waffe in der Faust, wo die Hand gemessen ist; sonst am Handgelenk in festen Winkeln. Die Grundfigur (nah3d.js
    // n3Griff) liefert Griff und Klinge aus ihrem Skelett, auch für die Armbrust (beim Spannen steht sie am Fuß: frei)
    const it = !u.lance && u.eq && ITEMS[u.eq.waffe], g3g = n3f ? n3f.pt('_griff') : null;
    const w3 = !!(d3 && it && ((d3.r && d3.r === W3D[u.eq.waffe]) || (d3.l && d3.l === W3D_L[u.eq.waffe])));
    const gp = !w3 && rh && it && !it.lance && (g3g ? it.kind !== 'bogen' && it.kind !== 'schleuder' : !GRIP_FREE.has(it.kind)) ? g3g || gripOf(key, M, anim, dir, frame) : null;
    if (gp) {
      if (gripBehind(gp) === behind) {
        const wg = WEAPON_GEG[u.eq.waffe], x = ox + rh.x + gp.dx, y = oy + rh.y + gp.dy;
        drawGripped(c, x, y, gp, gp.frei ? null : fistColor(x, y), () => (wg && drawGeg(c, wg[0], 0, wg[1], null, dir)) || drawWeaponPlain(c, it));
      }
    } else if (!w3 && weaponBehind === behind && rh && ((u.eq && u.eq.waffe) || u.lance)) {
      const hx = ox + rh.x, hy = oy + rh.y;
      gearAnim = anim; gearDir = dir; gearFrame = frame;
      c.translate(hx, hy); c.scale(sgn, 1); c.translate(-4, 12); drawWeapon(c, u, 0); c.translate(4, -12); c.scale(sgn, 1); c.translate(-hx, -hy);
      gearAnim = null; gearDir = null; gearFrame = null;
    }
    if (u.kind === 'peasant') {
      // Werkzeug der Dorfleute ebenso in der Faust
      const tool = rh ? handTool(u) : null, t3 = !!(tool && d3 && d3.r && d3.r === T3D[tool]);
      const tp = tool && !t3 ? g3g || gripOf(key, M, anim, dir, frame) : null;
      if (tp && gripBehind(tp) === behind) {
        const x = ox + rh.x + tp.dx, y = oy + rh.y + tp.dy;
        drawGripped(c, x, y, tp, fistColor(x, y), () => drawGeg(c, TOOL_GEG[tool] || tool, 0, 1, null, dir));
      }
      if (back === behind) drawHandGear(c, u, rh && { x: ox + rh.x, y: oy + rh.y }, lh && { x: ox + lh.x, y: oy + lh.y }, sgn, anim, dir, !!tp || t3, d3);
    }
  };
  // Farbe der Hand an der Handfläche x, y (Figureneinheiten) aus dem Bild der Figur; nur nah genug, dass man die Faust sieht
  const fistColor = (x, y) => {
    const cv = near || cell;
    if (lv > 1 || !cv) return null;
    return handColor(cv, ((x - ox) / k + M.fusspunkt[0]) * cv.width / CW, ((y - oy) / k + M.fusspunkt[1]) * cv.height / CH);
  };
  // Umhang der Spielerhelden: gemalt (hinten, Figur, vorn), wo es die Bilder gibt, sonst gezeichnet
  // Hiebe, Abwehr und Treffer tragen den Umhang des Stehens (CAPE_KAMPF); beim Fallen und Sterben keinen.
  // Die Grundfigur der Helden trägt ihren Umhang selbst (grund3d.js g3HeldEntwurf)
  const capeOn = wantsCape(u) && !u._noCape && !(n3f && n3f.grund), painted = capeOn ? paintedCape(u, anim, dir, frame, color) : null;
  // Vorlehnen: seitlich eine Drehung um den Fußpunkt, zur Kamera hin oder von ihr weg ein leichtes Stauchen
  let lean = !m && !tiny ? leanOf(anim, frame, (M.bewegungen[anim] || { bilder: 1 }).bilder) : 0, squash = 1;
  if (lean) {
    const a = dir * Math.PI / 4, sx = Math.sin(a) - Math.cos(a), sy = (Math.sin(a) + Math.cos(a)) / 2, n = Math.hypot(sx, sy);
    squash = 1 - Math.abs(lean) * 0.35 * Math.abs(sy / n);
    lean *= (sx / n) * f;
    c.rotate(lean); c.scale(1, squash);
  }
  // Im Kampf hängt der Umhang des Stehens an der Hüfte: er folgt dem Ausfallschritt und dem Ducken
  let cx = ox, cy = oy;
  if (painted && painted.kampf) {
    const h1 = pt('Hips'), h0 = modelPoint(key, painted.kampf, dir, 0, 'Hips');
    if (h1 && h0) { cx += h1.x - h0.x; cy += h1.y - h0.y; }
  }
  gear(true);
  if (painted) drawCapeCell(c, painted.back, cx, cy);
  if (n3f) n3f.malen(c, ox, oy);
  else c.drawImage(near || cell, ox - M.fusspunkt[0] * k, oy - M.fusspunkt[1] * k, CW * k, CH * k);
  if (painted) drawCapeCell(c, painted.front, cx, cy);
  gear(false);
  if (lean || squash !== 1) { c.scale(1, 1 / squash); c.rotate(-lean); }
  if (horse) paintHorseHead(c, horse);
  figSS = null;
  if (snap) c.restore(); else c.scale(f, 1);
  const head = pt('Hips');
  return (head ? oy + head.y : -10) - 2;
}
// ---------------------------------------------------------------- Strohpuppe (Gefolge-Tafel, Taste I)
// Statt der Figur selbst eine Übungspuppe aus Sackleinen und Stroh von vorn (tools/strohpuppe.py), die die Rüstung der
// Person trägt; Waffe und Schild kommen aus denselben Gegenstandsbildern wie in der Welt an die Hände. Wappenfarbe
// (Gambeson, Waffenrock, Schilde) in der Farbe der Person, auf Wappen- und Normannenschild ihr Wappen.
// Punkte in Bildpunkten des Puppenbildes (puppe.json): Hände, Schild am linken Unterarm, Fuß; ppm Bildpunkte je Meter.
const PUPPE = { w: 440, h: 480, ppm: 200, rechts: [91, 194], links: [349, 194], schild: [349, 202], fuss: [220, 465.2] };
const PUPPE_ART = new Set(['gambeson', 'lederwams', 'kettenhemd', 'schuppenpanzer', 'kettenruestung']);
// Pavese ohne Bild: mannshoher Setzschild aus Holz mit Wappenfarbe, neben der Puppe auf dem Boden
function puppePavese(c, color) {
  const k = PUPPE.ppm, bw = 0.56 * k, bh = 1.04 * k, x = PUPPE.links[0] - bw / 2 + 8, y = PUPPE.fuss[1] - bh;
  c.save();
  c.fillStyle = '#7a5532'; c.strokeStyle = OUTLINE; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x, y + 18); c.quadraticCurveTo(x + bw / 2, y - 8, x + bw, y + 18); c.lineTo(x + bw, y + bh); c.lineTo(x, y + bh); c.closePath();
  c.fill(); c.save(); c.clip();
  c.fillStyle = color; c.fillRect(x + bw * 0.36, y - 10, bw * 0.28, bh + 10);
  c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x + bw * 0.66, y - 10, bw * 0.34, bh + 10);
  c.restore(); c.stroke();
  c.restore();
}
// Malt die Puppe mit der Ausrüstung von u auf c (Leinwand in der Größe des Puppenbildes). false: Bilder laden noch.
export function strohpuppeMalen(c, u) {
  const eq = u.eq || {}, art = PUPPE_ART.has(eq.ruestung) ? eq.ruestung : 'ohne', id = `puppe_${art}`;
  const color = u.tunic || playerColor();
  if (!wantArt(id)) return false;
  const spr = figSprite(id, color);
  if (!spr) return false;
  const T0 = c.getTransform();
  // Schatten am Fuß
  const [fx, fy] = PUPPE.fuss, g = c.createRadialGradient(fx, fy, 4, fx, fy, 130);
  g.addColorStop(0, 'rgba(40,26,14,0.34)'); g.addColorStop(1, 'rgba(40,26,14,0)');
  c.save(); c.translate(fx, fy); c.scale(1, 0.22); c.translate(-fx, -fy);
  c.fillStyle = g; c.beginPath(); c.arc(fx, fy, 130, 0, Math.PI * 2); c.fill(); c.restore();
  if (eq.schild === 'pavese') puppePavese(c, color);
  c.drawImage(spr.mips[0], 0, 0, PUPPE.w, PUPPE.h);
  // Gegenstände: 1 Einheit des Gegenstandsbildes = UPM je Meter, hier PUPPE.ppm Bildpunkte je Meter
  const k = PUPPE.ppm / UPM;
  let ok = true;
  const an = (p, sx, f) => { c.setTransform(T0); c.translate(p[0], p[1]); c.scale(k * sx, k); const r = f(); c.setTransform(T0); return r; };
  const it = eq.waffe && ITEMS[eq.waffe];
  const bogen = it && it.kind === 'bogen';
  // Schild am linken Unterarm (vom Betrachter rechts), Schauseite nach vorn
  const sg = eq.schild && SHIELD_GEG[eq.schild];
  if (sg) ok = an(PUPPE.schild, 1, () => drawGeg(c, sg, 0, 1, color, 1, SHIELD_ARMS.has(sg) ? riderArms(u) : null)) && ok;
  if (it) {
    const wg = WEAPON_GEG[eq.waffe];
    if (bogen && wg) {
      // Bogen senkrecht in der linken Hand
      ok = an(PUPPE.links, 1, () => drawGeg(c, wg[0], -Math.PI / 2, wg[1], null, 3)) && ok;
    } else if (it.kind === 'lanze') {
      // Kriegslanze aufrecht in der rechten Hand, die Spitze ragt aus dem Bild
      const lg = GEG3.kriegslanze_0, ls = lg && wantArt('g3_kriegslanze_0') && figSprite('g3_kriegslanze_0', '#808080');
      if (ls) an(PUPPE.rechts, 1, () => { const s = UPM / lg[3]; c.rotate(-Math.PI / 2 - 0.12); c.drawImage(ls.mips[0], -lg[0] * s, -lg[1] * s, ls.w * s, ls.h * s); return true; });
      else ok = false;
    } else if (wg) {
      // rechte Hand (vom Betrachter links): Spitze oder Kopf nach oben, leicht nach außen geneigt, Schneide nach außen;
      // die Armbrust liegt schräg; die Schleuder hängt herab (ihr Griff liegt am rechten Ende des Bildes)
      const ang = it.kind === 'schleuder' ? -Math.PI / 2 + 0.12 : it.kind === 'armbrust' ? -Math.PI / 2 + 0.75 : -Math.PI / 2 + 0.28;
      ok = an(PUPPE.rechts, -1, () => drawGeg(c, wg[0], ang, wg[1], null, 3)) && ok;
    }
  }
  c.setTransform(T0);
  return ok;
}
// Werkzeug (tools/umhang_vorlagen.cjs): eine Figur freigestellt auf eine eigene Leinwand, wie im Spiel gemalt.
// o: unit, mounted, anim, frame, dir, w, h (Leinwand), ax, ay (Fußpunkt auf der Leinwand), s (Bildpunkte je Weltpixel),
// cape (gezeichneter Umhang an oder aus). Gibt null zurück, solange die Bilder noch laden.
export function figureSnapshot(o) {
  const u = o.unit, m = !!o.mounted;
  const key = modelFor(u, m);
  if (!key || (m && !horseReady(ROSS[u.eq.pferd] ? 'ross' : 'pferd'))) return null;
  modelHas(key, o.anim);   // Kampfbilder werden erst bei Bedarf geladen: hier anfordern
  u._pose = { anim: o.anim, frame: o.frame }; u._dir = o.dir; u._snap = true; u._noCape = !o.cape;
  u.facing = 1; u.moving = false; u.mounted = m;
  const cv = makeCanvas(o.w, o.h), c = cv.getContext('2d');
  c.setTransform(o.s, 0, 0, o.s, o.ax, o.ay);
  const hips = modelPoint(key, o.anim, o.dir, o.frame, 'Hips');
  const ok = drawModel3d(c, u, unitLook(u), m, key);
  return ok === null ? null : { cv, key, hips };
}
// ---------------------------------------------------------------- Waffe in der Faust (tools/griffe_messen.py)
// Je Körper, Bewegung, Richtung und Bild gemessen: wo die Handfläche gegenüber dem Handgelenk (Punkt RightHand) liegt und
// wohin die Klinge zeigt (die Achse aus dem Daumen heraus, im Bild verkürzt, wenn sie zur Kamera hin oder von ihr weg
// zeigt), dazu ob Hand und Klinge vor oder hinter dem Körper sind. Rüstungen und Trachten tragen die Bewegungen ihres
// Grundkörpers. Die Waffe sitzt so in der Hand und folgt dem Arm in jedem Bild; eine Faust darüber schließt die Hand.
// Bogen, Armbrust und Schleuder hält die Figur anders: dort bleibt es bei den festen Winkeln (weaponAngle).
const GRIP_FREE = new Set(['bogen', 'armbrust', 'schleuder']);
function griffKoerper(key) {
  return key.startsWith('held_') ? GRIFFE.held : GRIFFE[key.split('_')[0]] || null;
}
// { dx, dy: Handfläche gegenüber RightHand (Figureneinheiten), vx, vy: Klinge (Länge 1 = quer zum Blick),
//   zp, zm: Tiefe von Handfläche und Klingenmitte gegenüber der Körpermitte in Metern (+ = dahinter) } oder null
function gripOf(key, M, anim, dir, frame) {
  const g = griffKoerper(key), A = M.bewegungen[anim];
  if (!g || !A) return null;
  const a = g.b[anim] || g.b[anim.replace(/_nah$/, '')];
  if (!a || a.length !== (M.richtungen || 8) * A.bilder * 6) return null;
  const i = (dir * A.bilder + frame) * 6, kk = FIG3D_H / g.s;
  return { dx: a[i] * 0.5 * kk, dy: a[i + 1] * 0.5 * kk, vx: a[i + 2] / 100, vy: a[i + 3] / 100, zp: a[i + 4] / 100, zm: a[i + 5] / 100 };
}
const gripBehind = (gp) => gp.zp + gp.zm > 0;
// Lage der Klinge: Winkel, Verkürzung (nie ganz auf null, sonst verschwindet die Waffe) und Spiegelung quer zur Klinge,
// damit Schneide und Blatt im Bild unten liegen
function gripPose(gp) {
  const ang = Math.atan2(gp.vy, gp.vx);
  return { ang, l: Math.max(0.3, Math.min(1, Math.hypot(gp.vx, gp.vy))), fl: Math.cos(ang) < 0 ? -1 : 1 };
}
// Farbe der Hand im Bild der Figur (Haut, Handschuh, Kettenfäustling): Mittel der helleren Hälfte der deckenden Punkte
// um die Handfläche, je Zelle einmal gemessen; null, wenn dort nichts von der Figur liegt
const handCols = new WeakMap();
function handColor(cell, x, y) {
  let col = handCols.get(cell);
  if (col !== undefined) return col;
  col = null;
  try {
    const x0 = Math.max(0, Math.round(x) - 1), y0 = Math.max(0, Math.round(y) - 1);
    const w = Math.min(3, cell.width - x0), h = Math.min(3, cell.height - y0);
    if (w > 0 && h > 0) {
      const d = cell.getContext('2d').getImageData(x0, y0, w, h).data, px = [];
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2], d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11]);
      if (px.length >= 3) {
        px.sort((p, q) => q[3] - p[3]);
        const top = px.slice(0, Math.ceil(px.length / 2)), m = [0, 1, 2].map((j) => Math.round(top.reduce((t, p) => t + p[j], 0) / top.length));
        col = `rgb(${m[0]},${m[1]},${m[2]})`;
      }
    }
  } catch (e) { col = null; }
  handCols.set(cell, col);
  return col;
}
// Faust um den Griff, in der Lage der Klinge (x entlang der Klinge): vier Finger breit, vorn die Knöchel
function drawFist(c, col) {
  const rx = 0.05 * UPM, ry = 0.043 * UPM;
  c.fillStyle = col; c.strokeStyle = 'rgba(28,18,10,0.7)'; c.lineWidth = 0.2;
  c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(28,18,10,0.35)'; c.lineWidth = 0.12;
  c.beginPath();
  for (const t of [-0.33, 0.33]) { c.moveTo(t * rx, -ry * 0.85); c.lineTo(t * rx, ry * 0.2); }
  c.stroke();
}
// Ding (Waffe, Werkzeug) an der Handfläche x, y in der gemessenen Lage malen, die Faust darüber (col, wenn bekannt).
// draw(): malt das Ding mit dem Griff am Ursprung, lang entlang +x; false, wenn es kein Bild gibt
function drawGripped(c, x, y, gp, col, draw) {
  const { ang, l, fl } = gripPose(gp);
  c.translate(x, y); c.rotate(ang); c.scale(l, fl);
  const ok = draw();
  c.scale(1 / l, fl);
  if (ok && col) drawFist(c, col);
  c.rotate(-ang); c.translate(-x, -y);
  return ok;
}
// Gezeichneter Ersatz, solange das Bild der Waffe fehlt: Klinge oder Stiel entlang +x
function drawWeaponPlain(c, it) {
  if (it.kind === 'axt' || it.kind === 'hammer' || it.kind === 'keule') {
    c.strokeStyle = '#6b4a2a'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-2, 0); c.lineTo(11, 0); c.stroke();
    c.fillStyle = it.kind === 'keule' ? '#6b4a2a' : '#a2a8ae';
    if (it.kind === 'axt') { c.beginPath(); c.moveTo(9, -1); c.lineTo(13, 5); c.lineTo(13, -3); c.closePath(); c.fill(); }
    else c.fillRect(9, -3, 4, 6);
  } else if (it.kind === 'stab') {
    c.strokeStyle = '#7a5a3a'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-12, 0); c.lineTo(10, 0); c.stroke();
    c.fillStyle = '#7a5a3a'; c.beginPath(); c.arc(10, 0, 1.6, 0, Math.PI * 2); c.fill();
  } else if (it.kind === 'speer' || it.kind === 'wurfspeer') {
    c.strokeStyle = '#7a5a3a'; c.lineWidth = 1.6;
    c.beginPath(); c.moveTo(-10, 0); c.lineTo(16, 0); c.stroke();
    c.fillStyle = '#d0d5da'; c.beginPath(); c.moveTo(16, -2); c.lineTo(21, 0); c.lineTo(16, 2); c.fill();
  } else {
    c.strokeStyle = '#e2e6e9'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(2, 0); c.lineTo(it.atk >= 7 ? 15 : 11, 0); c.stroke();
    c.strokeStyle = '#8a6a2a'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(2, -3); c.lineTo(2, 3); c.moveTo(-1.5, 0); c.lineTo(2, 0); c.stroke();
  }
  return true;
}
// Werkzeug der Dorfleute zur Arbeit (Meshy-Handdinge): Spaten am Grab, Spitzhacke im Stollen, Sense bei der Ernte, Säge am Bau
function handTool(u) {
  let tool = TOOL3D[u.act];
  if (tool === 'hacke' && u.grave) tool = 'schaufel';
  else if (tool === 'hacke' && u.home && u.home.type === 'mine') tool = 'spitzhacke';
  else if (tool === 'sichel' && !u.female && u.id % 2) tool = 'sense';
  else if (tool === 'hammer' && u.task && u.task.repair && u.id % 3 === 0) tool = 'saege';
  return tool;
}
// Werkzeug in der rechten Hand, Bogen, Eimer, Korb oder Stab bei den Dorfleuten (toolDone: das Werkzeug ist schon in der
// Faust gemalt; d3: Bogen oder Stab zeichnet die Grundfigur in 3D, nah3d.js)
function drawHandGear(c, u, rh, lh, sgn, anim, dir = null, toolDone = false, d3 = null) {
  const t0 = TOOL3D[u.act];
  c.strokeStyle = OUTLINE; c.lineWidth = 0.9;
  if (WORK_SOUND[t0]) emitWork(u.x, u.y, workKind(u, t0), ACT_SPEED[u.act] || 1, u.id % 7);
  let tool = toolDone ? null : handTool(u);
  if (tool && rh) {
    c.save(); c.translate(rh.x, rh.y); c.scale(sgn, 1);
    // Stiel von der Hand nach oben vorn; bei Schlagbewegungen folgt er der Hand
    c.rotate(anim === 'stehen' ? -1.2 : -1.9);
    if (drawGeg(c, TOOL_GEG[tool] || tool, 0, 1, null, dir)) { c.restore(); tool = null; }
  }
  if (tool && rh) {
    c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.5;
    const L2 = tool === 'besen' || tool === 'gabel' ? 11 : 8;
    c.beginPath(); c.moveTo(-2, 0); c.lineTo(L2, 0); c.stroke();
    c.fillStyle = '#9aa0a6'; c.strokeStyle = '#9aa0a6'; c.lineWidth = 1.3;
    if (tool === 'hammer') c.fillRect(L2 - 1.5, -2, 2.6, 4);
    else if (tool === 'axt') { c.beginPath(); c.moveTo(L2 - 1, -0.5); c.lineTo(L2 + 2, -3.4); c.lineTo(L2 + 2, 2.2); c.closePath(); c.fill(); }
    else if (tool === 'hacke') { c.beginPath(); c.moveTo(L2, -0.5); c.lineTo(L2, 3.5); c.stroke(); }
    else if (tool === 'sichel') { c.beginPath(); c.arc(L2 + 1, -1.8, 2.6, -Math.PI * 0.6, Math.PI * 0.7); c.stroke(); }
    else if (tool === 'gabel') { c.beginPath(); c.moveTo(L2, -1.3); c.lineTo(L2 + 3, -1.3); c.moveTo(L2, 1.3); c.lineTo(L2 + 3, 1.3); c.moveTo(L2, -1.3); c.lineTo(L2, 1.3); c.stroke(); }
    else if (tool === 'besen') { c.fillStyle = '#b89a5a'; c.beginPath(); c.moveTo(L2, -2.2); c.lineTo(L2 + 3.5, -3); c.lineTo(L2 + 3.5, 3); c.lineTo(L2, 2.2); c.closePath(); c.fill(); }
    c.restore();
  }
  const bucket = (p) => { c.fillStyle = '#7a6a55'; c.fillRect(p.x - 1.6, p.y, 3.2, 3.4); c.fillStyle = '#5f86a0'; c.fillRect(p.x - 1.2, p.y, 2.4, 0.9); c.strokeStyle = '#c9b48a'; c.lineWidth = 0.6; c.beginPath(); c.arc(p.x, p.y, 1.6, Math.PI, 0); c.stroke(); };
  if ((u.carry === 'eimer' && anim !== 'eimer') || u.act === 'eimer' || u.act === 'schoepfen' || u.act === 'loeschen') { if (rh) bucket(rh); }
  if (u.carry === 'korb' && lh) { c.fillStyle = '#a07a44'; c.beginPath(); c.ellipse(lh.x, lh.y + 1.5, 2.6, 1.8, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
  // Bogen, Pilgerstab, Becher, Bettelschale und Angel gemalt, wo es das Bild gibt
  const at = (p, f) => { c.save(); c.translate(p.x, p.y); c.scale(sgn, 1); const ok = f(); c.restore(); return ok; };
  const bow2 = u.bow && !(d3 && d3.l === 'kurzbogen'), staff2 = u.staff && !(d3 && d3.r === 'pilgerstab');
  if (bow2 && lh && anim !== 'bogen' && at(lh, () => drawGeg(c, 'kurzbogen', -Math.PI / 2))) { /* gemalt */ }
  else if (bow2 && lh && anim !== 'bogen') { c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.2; c.beginPath(); c.arc(lh.x - 1, lh.y, 7, -Math.PI * 0.45, Math.PI * 0.45); c.stroke(); }
  if (staff2 && rh && anim !== 'sitzen' && anim !== 'knien' && at(rh, () => drawGeg(c, 'wanderstab', -Math.PI / 2))) { /* gemalt */ }
  else if (staff2 && rh && anim !== 'sitzen' && anim !== 'knien') { c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(rh.x + 1, rh.y + 13); c.lineTo(rh.x + 1, rh.y - 10); c.stroke(); }
  if (anim === 'trinken' && rh && at(rh, () => drawGeg(c, 'becher', 0, 1.4))) { /* gemalt */ }
  else if (anim === 'trinken' && rh) { c.fillStyle = '#8a6a44'; c.fillRect(rh.x - 1.1, rh.y - 2.2, 2.2, 2.8); c.strokeRect(rh.x - 1.1, rh.y - 2.2, 2.2, 2.8); }
  if (u.act === 'betteln' && rh && at({ x: rh.x + sgn, y: rh.y }, () => drawGeg(c, 'bettelschale', 0, 1.5))) { /* gemalt */ }
  else if (u.act === 'betteln' && rh) { c.fillStyle = '#8a6a44'; c.beginPath(); c.ellipse(rh.x + 1, rh.y, 2.4, 1.1, 0, 0, Math.PI * 2); c.fill(); c.stroke(); }
  // Angel im Winkel, in dem sie gemalt war: die Schnur hängt dann senkrecht ins Wasser
  if (u.act === 'angeln' && rh && at(rh, () => drawGeg(c, 'angelrute', GEG.angelrute[4] * Math.PI / 180, 0.8))) { /* gemalt */ }
  else if (u.act === 'angeln' && rh) { c.strokeStyle = '#6b4a2a'; c.lineWidth = 1; c.beginPath(); c.moveTo(rh.x, rh.y); c.lineTo(rh.x + 14 * sgn, rh.y - 10); c.stroke(); c.strokeStyle = 'rgba(230,230,220,0.7)'; c.lineWidth = 0.5; c.beginPath(); c.moveTo(rh.x + 14 * sgn, rh.y - 10); c.lineTo(rh.x + 16 * sgn, rh.y + 8); c.stroke(); }
  if (u.act === 'saeen' && rh && Math.sin(G.time * 3.3 + u.id) > 0.5) { c.fillStyle = '#d8c48a'; for (let q = 0; q < 4; q++) c.fillRect(rh.x + 2 + q * 1.8, rh.y + 1 + q * 1.4 + ((G.time * 9 + q) % 3), 1, 1); }
  if (u.act === 'gefesselt' && rh) { c.strokeStyle = '#b8a070'; c.lineWidth = 1; c.beginPath(); c.moveTo(rh.x - 2, rh.y); c.lineTo(rh.x + 2, rh.y); c.stroke(); }
}
function drawHeroShield(c, u, L, x, y, sgn, inner = false, dir = null) {
  const it = ITEMS[u.eq.schild];
  const col = u.tunic || playerColor(), trim = '#d8b54a';
  // Gemalter Schild: von vorn die Schauseite (Wappenschild in der Farbe des Trägers), von hinten Riemen und Griff
  const sg = SHIELD_GEG[u.eq.schild];
  if (sg) {
    c.translate(x, y); c.scale(sgn, 1);
    const ok = drawGeg(c, inner ? `${sg}_innen` : sg, 0, 0.85, u.tunic || (L && L.tunic) || col, dir, SHIELD_ARMS.has(sg) && !inner ? riderArms(u) : null);
    c.scale(sgn, 1); c.translate(-x, -y);
    if (ok) return;
  }
  c.save(); c.translate(x, y); c.scale(sgn, 1);
  c.strokeStyle = OUTLINE; c.lineWidth = 0.8;
  c.fillStyle = it && it.def >= 4 ? shade(col, 1.05) : '#8a6440';
  if (it && (u.eq.schild === 'rundschild' || u.eq.schild === 'holzschild')) {
    c.beginPath(); c.ellipse(1.5, 0, 3.6, 4.2, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.fillStyle = '#9aa1a6'; c.beginPath(); c.arc(1.5, 0, 1, 0, Math.PI * 2); c.fill();
  } else {
    // Normannischer Lang- oder Wappenschild: oben rund, unten spitz
    c.beginPath(); c.moveTo(-1.5, -4.5); c.quadraticCurveTo(1.8, -6.2, 5, -4.5); c.lineTo(4.4, 2); c.lineTo(1.75, 7); c.lineTo(-0.9, 2); c.closePath(); c.fill(); c.stroke();
    if (it && it.def >= 6) { c.fillStyle = trim; c.fillRect(1.2, -4.6, 1.1, 9.5); c.fillRect(-0.6, -2.2, 4.7, 1); }
  }
  c.restore();
}

// ---------------------------------------------------------------- Handgemalte Figuren (assets/figuren)
// Magenta im Bild wird zur Wappenfarbe, Schatten und Lichter bleiben erhalten. Für kleine Zoomstufen
// gibt es vorab verkleinerte Stufen, damit die Figur beim Herauszoomen nicht flimmert.
const SPRITE_INFO = { fig_ritter: { ax: 85, ay: 182, top: 4 } };
const spriteCache = new Map();
function spriteRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
// Magenta (Farbton um 313°) auf einer Leinwand in eine Farbe umfärben, Licht und Schatten bleiben.
// loose: auch sehr dunkles, wenig gesättigtes Magenta (das Futter der gemalten Umhänge)
function tintMagenta(g, w, h, color, loose = false) {
  const minV = loose ? 14 : 45, minC = loose ? 10 : 45, h0 = loose ? 290 : 285, h1 = loose ? 345 : 350;
  try {
    const d = g.getImageData(0, 0, w, h), a = d.data;
    const [tr, tg, tb] = spriteRgb(color);
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] < 8) continue;
      const r = a[i], gg = a[i + 1], b = a[i + 2];
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      if (mx < minV || mx - mn < minC || mx === gg) continue;
      const hue = mx === r ? (60 * ((gg - b) / (mx - mn)) + 360) % 360 : 60 * ((r - gg) / (mx - mn)) + 240;
      if (hue < h0 || hue > h1) continue;
      const f = Math.min(1.35, mx / 255 / 0.72);
      a[i] = Math.min(255, tr * f); a[i + 1] = Math.min(255, tg * f); a[i + 2] = Math.min(255, tb * f);
    }
    g.putImageData(d, 0, 0);
  } catch (e) { /* ohne Pixelzugriff bleibt Magenta stehen */ }
}
// Wappen auf dem Schild: Wappen- und Normannenschild tragen von vorn (Blicke 0, 45, 75) das Wappen ihres Trägers (riderArms).
// Wo das Bild Magenta hat (die bemalbare Schauseite), kommt das Wappen hin: Feld in der Grundfarbe, das Wappenbild oben
// mittig, schräg gesehen schmaler; Licht und Schatten des Schildes bleiben (Helligkeit des Magentas).
const SHIELD_ARMS = new Set(['wappenschild', 'langschild']);
function armsSprite(id, arms, color) {
  if (!arms || !arms.field) return figSprite(id, color);
  const im = ART[id];
  if (!im) return null;
  const key = `${id}|wappen|${armsKey(arms)}`;
  let s = spriteCache.get(key);
  if (s) return s;
  const W = im.width, H = im.height, cv = makeCanvas(W, H), g = cv.getContext('2d');
  g.drawImage(im, 0, 0);
  try {
    const d = g.getImageData(0, 0, W, H), a = d.data, shade = new Float32Array(W * H);
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let i = 0, p = 0; i < a.length; i += 4, p++) {
      if (a[i + 3] < 8) continue;
      const r = a[i], gg = a[i + 1], b = a[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      if (mx < 45 || mx - mn < 45 || mx === gg) continue;
      const hue = mx === r ? (60 * ((gg - b) / (mx - mn)) + 360) % 360 : 60 * ((r - gg) / (mx - mn)) + 240;
      if (hue < 285 || hue > 350) continue;
      shade[p] = Math.min(1.35, mx / 255 / 0.72);
      const x = p % W, y = (p / W) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 >= x0) {
      // Wappen in der Größe der Schauseite malen (schräg gesehen gestaucht), dann Bildpunkt für Bildpunkt mit dem Licht
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1, face = Math.max(bw, bh * 0.78);
      const ac = makeCanvas(bw, bh), ag = ac.getContext('2d');
      ag.fillStyle = arms.field; ag.fillRect(0, 0, bw, bh);
      drawTeilRect(ag, arms, 0, 0, bw, bh);
      ag.save(); ag.scale(bw / face, 1);
      // Mehrere Wappenbilder (zeitgenössische Wappen): verteilt wie auf dem Schild, sonst eines oben mittig
      if ((arms.n || 1) > 1 || arms.teil) for (const [x, y, k] of chargeSpots(arms)) drawCharge(ag, arms, (x / 100) * face, (y / 116) * bh, k * Math.min(face, bh * 0.86));
      else drawCharge(ag, arms, face / 2, bh * 0.42, Math.min(face * 0.78, bh * 0.62));
      ag.restore();
      const t = ag.getImageData(0, 0, bw, bh).data;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const p = y * W + x, f = shade[p];
        if (!f) continue;
        const q = ((y - y0) * bw + (x - x0)) * 4, i = p * 4;
        a[i] = Math.min(255, t[q] * f); a[i + 1] = Math.min(255, t[q + 1] * f); a[i + 2] = Math.min(255, t[q + 2] * f);
      }
      g.putImageData(d, 0, 0);
    } else tintMagenta(g, W, H, color);
  } catch (e) { tintMagenta(g, W, H, color); }
  const mips = [cv];
  let prev = cv;
  while (prev.width > 24) {
    const n = makeCanvas(Math.ceil(prev.width / 2), Math.ceil(prev.height / 2)), ng = n.getContext('2d');
    ng.imageSmoothingQuality = 'high'; ng.drawImage(prev, 0, 0, n.width, n.height);
    mips.push(n); prev = n;
  }
  s = { mips, w: W, h: H, info: null };
  spriteCache.set(key, s);
  return s;
}
function figSprite(id, color) {
  const im = ART[id];
  if (!im) return null;
  const key = `${id}|${color}`;
  let s = spriteCache.get(key);
  if (s) return s;
  const cv = makeCanvas(im.width, im.height), g = cv.getContext('2d');
  g.drawImage(im, 0, 0);
  tintMagenta(g, cv.width, cv.height, color);
  const mips = [cv];
  let prev = cv;
  while (prev.width > 24) {
    const n = makeCanvas(Math.ceil(prev.width / 2), Math.ceil(prev.height / 2)), ng = n.getContext('2d');
    ng.imageSmoothingQuality = 'high';
    ng.drawImage(prev, 0, 0, n.width, n.height);
    mips.push(n);
    prev = n;
  }
  s = { mips, w: im.width, h: im.height, info: SPRITE_INFO[id] };
  spriteCache.set(key, s);
  return s;
}

// Bisher eine Pose: Beim Gehen wippt und neigt sich die Figur, beim Schlag kippt sie nach vorn.
// Das Bild schaut nach links unten, im Spiel schaut die Figur bei facing = 1 nach rechts.
function drawSpriteFigure(c, u, spr) {
  const A = spr.info;
  const k = 23.5 / (A.ay - A.top);
  const ph = (u.anim || 0) * 7;
  const bob = u.moving ? Math.abs(Math.sin(ph)) * 1.3 : 0;
  const tilt = u.moving ? Math.sin(ph) * 0.06 : 0;
  const hit = u.swing > 0 ? Math.sin(Math.min(1, 1 - u.swing / (u.swingT || 0.3)) * Math.PI) * 0.22 : 0;
  c.save();
  c.translate(0, -bob);
  c.rotate(tilt + hit);
  c.scale(-k, k);
  // Passende Verkleinerungsstufe für die aktuelle Bildschirmgröße
  const t = c.getTransform(), px = Math.hypot(t.a, t.b);
  let lv = 0;
  while (lv < spr.mips.length - 1 && px * (1 << (lv + 1)) <= 1.05) lv++;
  const mip = spr.mips[lv], q = 1 << lv;
  c.imageSmoothingEnabled = true;
  c.drawImage(mip, -A.ax, -A.ay, mip.width * q, mip.height * q);
  c.restore();
  return -bob;
}

// Kleidung, Werkzeug und Last der Bewohner, dazu die Arbeitsbewegung
const ACT_SPEED = { hacke: 3, sichel: 3.4, axt: 3.6, hammer: 5.5, saege: 2.6, gabel: 2.6, eimer: 1.6, schoepfen: 1.6, besen: 3.2, verkaufen: 1.4, reden: 1.1, kaufen: 0.8, loeschen: 3.2, saeen: 2.2, sammeln: 2.6, pirschen: 0.6 };
function drawVillagerGear(c, u, yb) {
  const t = G.time * (ACT_SPEED[u.act] || 1) + (u.id % 7);
  const s = Math.sin(t), lift = s > 0 ? s : 0;
  c.strokeStyle = OUTLINE; c.lineWidth = 0.9;
  if (u.apron) { c.fillStyle = u.apron; c.fillRect(-2.6, yb - 13, 5.2, 6.4); }
  // Kopfbedeckung
  if (u.scarf) {
    c.fillStyle = u.scarf;
    c.beginPath(); c.arc(0, yb - 19.4, 3.8, Math.PI * 0.85, Math.PI * 2.15); c.fill(); c.stroke();
    c.fillRect(-4, yb - 19.5, 2, 5.5);
  } else if (u.hat) {
    c.fillStyle = u.hat;
    c.beginPath(); c.ellipse(0, yb - 21.3, 5.6, 1.6, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, yb - 22.4, 2.8, 2, 0, Math.PI, Math.PI * 2); c.fill();
  } else if (u.cap) {
    c.fillStyle = u.cap;
    c.beginPath(); c.arc(0, yb - 20.4, 3.5, Math.PI, Math.PI * 2); c.fill(); c.stroke();
    c.fillRect(-3.8, yb - 21, 2.2, 1.6);
  } else if (u.helm) {
    c.fillStyle = '#9aa1a6';
    c.beginPath(); c.arc(0, yb - 20, 3.6, Math.PI, Math.PI * 2); c.fill(); c.stroke(); c.fillRect(0.8, yb - 20.2, 1, 3);
  }
  // Werkzeug in der Hand
  const tool = { hacke: 'hacke', sichel: 'sichel', axt: 'axt', hammer: 'hammer', gabel: 'gabel', besen: 'besen', saege: 'axt' }[u.act];
  if (WORK_SOUND[tool]) emitWork(u.x, u.y, u.act === 'saege' ? 'saege' : workKind(u, tool), ACT_SPEED[u.act] || 1, u.id % 7);
  if (tool) {
    c.save(); c.translate(2.5, yb - 13); c.rotate(-2.3 + lift * 2.0);
    c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.8;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(tool === 'besen' || tool === 'gabel' ? 12 : 9, 0); c.stroke();
    c.fillStyle = '#9aa0a6'; c.strokeStyle = '#9aa0a6'; c.lineWidth = 1.5;
    if (tool === 'hammer') c.fillRect(7.5, -2.5, 3, 5);
    else if (tool === 'axt') { c.beginPath(); c.moveTo(8, -0.5); c.lineTo(11, -4); c.lineTo(11, 2.5); c.closePath(); c.fill(); }
    else if (tool === 'hacke') { c.beginPath(); c.moveTo(9, -0.5); c.lineTo(9, 4); c.stroke(); }
    else if (tool === 'sichel') { c.beginPath(); c.arc(10, -2, 3, -Math.PI * 0.6, Math.PI * 0.7); c.stroke(); }
    else if (tool === 'gabel') { c.beginPath(); c.moveTo(12, -1.5); c.lineTo(15, -1.5); c.moveTo(12, 1.5); c.lineTo(15, 1.5); c.moveTo(12, -1.5); c.lineTo(12, 1.5); c.stroke(); }
    else if (tool === 'besen') { c.fillStyle = '#b89a5a'; c.beginPath(); c.moveTo(12, -2.5); c.lineTo(16, -3.5); c.lineTo(16, 3.5); c.lineTo(12, 2.5); c.closePath(); c.fill(); }
    c.restore();
  }
  if (u.bow && u.act !== 'pirschen') {
    c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.3;
    c.beginPath(); c.arc(-2, yb - 12, 8, -Math.PI * 0.45, Math.PI * 0.45); c.stroke();
  }
  if (u.act === 'pirschen') {
    const draw = Math.max(0, Math.sin(t * 0.5)) * 2.5;
    c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.6;
    c.beginPath(); c.arc(6, yb - 12, 7, -Math.PI / 2.4, Math.PI / 2.4); c.stroke();
    c.strokeStyle = 'rgba(240,230,200,0.85)'; c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(6 + 7 * Math.cos(-Math.PI / 2.4), yb - 12 + 7 * Math.sin(-Math.PI / 2.4)); c.lineTo(5 - draw, yb - 12); c.lineTo(6 + 7 * Math.cos(Math.PI / 2.4), yb - 12 + 7 * Math.sin(Math.PI / 2.4)); c.stroke();
    c.strokeStyle = '#7a5a3a'; c.lineWidth = 1; c.beginPath(); c.moveTo(4 - draw, yb - 12); c.lineTo(14, yb - 12); c.stroke();
  }
  if (u.act === 'sammeln') {
    c.strokeStyle = '#7a5636'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(3, yb - 6 - lift * 2); c.lineTo(9, yb - 8 - lift * 2); c.moveTo(4, yb - 4); c.lineTo(8, yb - 6); c.stroke();
  }
  if (u.act === 'saeen') {
    const sw = Math.sin(t * 1.5);
    c.strokeStyle = shade(u.tunic || '#8a6e4b', 0.85); c.lineWidth = 2;
    c.beginPath(); c.moveTo(2.5, yb - 14); c.lineTo(6 + sw * 3, yb - 11 - Math.abs(sw) * 3); c.stroke();
    if (sw > 0.6) { c.fillStyle = '#d8c48a'; for (let q = 0; q < 5; q++) c.fillRect(8 + q * 2.2, yb - 12 + q * 1.6 + ((G.time * 9 + q) % 3), 1.1, 1.1); }
  }
  if (u.act === 'loeschen') {
    const up = Math.max(0, Math.sin(t));
    c.save(); c.translate(5, yb - 12 - up * 4); c.rotate(-up * 1.2);
    c.fillStyle = '#7a6a55'; c.fillRect(-1.5, -2, 4, 4.4); c.fillStyle = '#5f86a0'; c.fillRect(-1.1, -2, 3.2, 1);
    c.restore();
  }
  if (u.act === 'eimer' || u.act === 'schoepfen') {
    const by = yb - 5 - lift * 7;
    c.strokeStyle = '#c9b48a'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(5.5, yb - 18); c.lineTo(5.5, by); c.stroke();
    c.fillStyle = '#7a6a55'; c.fillRect(3.8, by, 3.4, 3.6); c.fillStyle = '#5f86a0'; c.fillRect(4.2, by, 2.6, 1);
  }
  if (u.act === 'verkaufen' || u.act === 'reden') {
    const wave = u.act === 'verkaufen' ? Math.sin(t * 2) * 2.5 : Math.sin(t * 3) * 1.2;
    c.strokeStyle = shade(u.tunic || '#8a6e4b', 0.85); c.lineWidth = 2;
    c.beginPath(); c.moveTo(2.8, yb - 14); c.lineTo(6.5, yb - 17 - wave); c.stroke();
    c.fillStyle = '#e4ba94'; c.beginPath(); c.arc(6.8, yb - 17.5 - wave, 1.3, 0, Math.PI * 2); c.fill();
  }
  if (u.beard) { c.fillStyle = '#d8d4cc'; c.beginPath(); c.moveTo(-1.5, yb - 17.5); c.lineTo(3.8, yb - 17.5); c.lineTo(1.6, yb - 11.5); c.closePath(); c.fill(); }
  if (u.staff && !['sitzen', 'beten'].includes(u.act)) { c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(5, yb + 1); c.lineTo(5, yb - 27); c.stroke(); c.fillStyle = '#e8dcc0'; c.beginPath(); c.arc(5, yb - 27, 1.8, 0, Math.PI * 2); c.fill(); }
  if (u.act === 'gefesselt') { c.strokeStyle = '#b8a070'; c.lineWidth = 1; c.beginPath(); c.moveTo(-3, yb - 10); c.lineTo(3, yb - 10); c.stroke(); }
  if (u.patches) { c.fillStyle = shade(u.tunic || '#7a7062', 0.7); c.fillRect(-2.6, yb - 13, 2.2, 2.4); c.fillStyle = shade(u.tunic || '#7a7062', 1.25); c.fillRect(1, yb - 10, 2.4, 2); }
  if (u.crutch) { c.strokeStyle = '#7a5a3a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-7, yb + 3); c.lineTo(-4.5, yb - 17); c.moveTo(-6.4, yb - 16.5); c.lineTo(-2.6, yb - 17.5); c.stroke(); }
  if (u.act === 'betteln') {
    const up = Math.max(0, Math.sin(G.time * 0.9 + u.id)) > 0.8 ? 2.5 : 0;
    c.strokeStyle = shade(u.tunic || '#7a7062', 0.85); c.lineWidth = 2; c.beginPath(); c.moveTo(2.5, yb - 13); c.lineTo(6, yb - 9 - up); c.stroke();
    c.fillStyle = '#8a6a44'; c.beginPath(); c.ellipse(7.5, yb - 8.5 - up, 3, 1.3, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  }
  if (u.act === 'jubeln') {
    const w1 = Math.sin(G.time * 9 + u.id) * 2, w2 = Math.sin(G.time * 9 + u.id + 2) * 2;
    c.strokeStyle = shade(u.tunic || '#8a6e4b', 0.85); c.lineWidth = 2;
    c.beginPath(); c.moveTo(-2.8, yb - 15); c.lineTo(-5.5, yb - 23 + w1); c.moveTo(2.8, yb - 15); c.lineTo(5.5, yb - 23 + w2); c.stroke();
    c.fillStyle = '#e4ba94'; c.beginPath(); c.arc(-5.6, yb - 23.5 + w1, 1.3, 0, Math.PI * 2); c.arc(5.6, yb - 23.5 + w2, 1.3, 0, Math.PI * 2); c.fill();
  }
  if (u.act === 'kaufen') { c.fillStyle = '#e8c35a'; c.beginPath(); c.arc(5.5, yb - 11, 1.2, 0, Math.PI * 2); c.fill(); }
  if (u.act === 'kreuz') {
    c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(4.2, yb - 3); c.lineTo(4.2, yb - 32); c.stroke();
    c.fillStyle = '#d6ad4c'; c.fillRect(3.4, yb - 38, 1.6, 9); c.fillRect(1.6, yb - 35, 5.2, 1.6);
  }
  if (u.act === 'segnen') {
    const a = Math.sin(G.time * 2.4) * 0.7;
    const hx = 3, hy = yb - 13, ex = hx + Math.sin(a) * 9, ey = hy + Math.cos(a) * 9;
    c.strokeStyle = '#c9b48a'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(hx, hy); c.lineTo(ex, ey); c.stroke();
    c.fillStyle = '#d6ad4c'; c.beginPath(); c.arc(ex, ey, 1.8, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(230,230,230,0.5)'; c.beginPath(); c.arc(ex + 1, ey - 4 - (G.time * 6 % 6), 1.8, 0, Math.PI * 2); c.fill();
  }
  if (u.act === 'trinken') {
    const up = Math.max(0, Math.sin(G.time * 1.2 + u.id)) > 0.85;
    c.fillStyle = '#9a7a4a'; c.fillRect(up ? 1.5 : 4, up ? yb - 20 : yb - 12, 3, 4);
    c.fillStyle = '#f0e6c8'; c.fillRect(up ? 1.5 : 4, up ? yb - 20 : yb - 12, 3, 1);
  }
  if (u.act === 'beten') { c.fillStyle = '#e4ba94'; c.beginPath(); c.arc(1.5, yb - 13.5, 1.3, 0, Math.PI * 2); c.fill(); }
  if (u.act === 'angeln') {
    const bob = Math.sin(G.time * 2 + u.id) * 1.5;
    c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(3, yb - 12); c.lineTo(15, yb - 24); c.stroke();
    c.strokeStyle = 'rgba(230,230,220,0.8)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(15, yb - 24); c.lineTo(17, yb + 3 + bob); c.stroke();
  }
  if ((u.act === 'hueten' || u.role === 'hirte') && !u.staff) {
    c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(4.5, yb - 1); c.lineTo(4.5, yb - 24); c.arc(6.3, yb - 24, 1.8, Math.PI, Math.PI * 2.2); c.stroke();
  }
  if (u.tool === 'speer' && !tool) {
    c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(4.2, yb - 2); c.lineTo(4.2, yb - 30); c.stroke();
    c.fillStyle = '#c8cdd2'; c.beginPath(); c.moveTo(4.2, yb - 34); c.lineTo(5.6, yb - 29); c.lineTo(2.8, yb - 29); c.closePath(); c.fill();
  }
  // Last
  switch (u.carry) {
    case 'sack': c.fillStyle = '#b39468'; c.beginPath(); c.ellipse(-3.4, yb - 17, 3.4, 4.3, -0.3, 0, Math.PI * 2); c.fill(); c.stroke(); break;
    case 'korb':
      c.fillStyle = '#8a6a40'; c.beginPath(); c.moveTo(3, yb - 10); c.lineTo(8, yb - 10); c.lineTo(7, yb - 6); c.lineTo(4, yb - 6); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#c9483a'; c.fillRect(4, yb - 11.5, 1.6, 1.6); c.fillStyle = '#6f9b45'; c.fillRect(5.8, yb - 11.8, 1.8, 1.8); break;
    case 'eimer': c.fillStyle = '#7a6a55'; c.fillRect(4, yb - 7, 3.6, 4); c.fillStyle = '#5f86a0'; c.fillRect(4.4, yb - 7, 2.8, 1); break;
    case 'holz': c.strokeStyle = '#7a5636'; c.lineWidth = 2.2; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(-5, yb - 18.5 + k * 1.6); c.lineTo(5, yb - 20 + k * 1.6); c.stroke(); } break;
    case 'heu': c.fillStyle = '#d8b452'; c.beginPath(); c.ellipse(0, yb - 24.5, 5.5, 2.8, 0, 0, Math.PI * 2); c.fill(); c.stroke(); break;
    case 'fisch': c.fillStyle = '#b9c4c8'; c.beginPath(); c.ellipse(5.5, yb - 6, 3, 1.2, 0.4, 0, Math.PI * 2); c.fill(); break;
    case 'erz':
      c.fillStyle = '#6b4a2a'; c.beginPath(); c.moveTo(-8, yb - 21); c.lineTo(-1, yb - 21); c.lineTo(-2, yb - 13); c.lineTo(-7, yb - 13); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = '#7a5a4a'; c.beginPath(); c.arc(-5.5, yb - 21.5, 2, 0, Math.PI * 2); c.arc(-3, yb - 22, 1.8, 0, Math.PI * 2); c.fill();
      break;
    case 'balken': c.fillStyle = '#9a7448'; c.save(); c.translate(0, yb - 18); c.rotate(-0.18); c.fillRect(-12, -1.6, 24, 3.2); c.strokeRect(-12, -1.6, 24, 3.2); c.restore(); break;
    case 'reisig':
      c.strokeStyle = '#6e5232'; c.lineWidth = 1.1;
      for (let q = 0; q < 7; q++) { c.beginPath(); c.moveTo(-7 + q * 0.6, yb - 10 - q * 0.9); c.lineTo(-1 + q * 0.5, yb - 21 - q * 0.5); c.stroke(); }
      c.strokeStyle = '#c9b48a'; c.lineWidth = 1; c.beginPath(); c.moveTo(-6, yb - 14); c.lineTo(-1, yb - 17); c.stroke();
      break;
    case 'wild':
      c.fillStyle = '#8a5a34'; c.beginPath(); c.ellipse(0, yb - 19, 8, 3, -0.1, 0, Math.PI * 2); c.fill(); c.stroke();
      c.strokeStyle = '#5a3a22'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-6, yb - 18); c.lineTo(-7, yb - 12); c.moveTo(6, yb - 19); c.lineTo(7, yb - 13); c.moveTo(-8, yb - 21); c.lineTo(-11, yb - 25); c.stroke();
      break;
    case 'hase': c.fillStyle = '#8a7a66'; c.beginPath(); c.ellipse(5.5, yb - 7, 1.6, 3.6, 0.2, 0, Math.PI * 2); c.fill(); c.fillRect(5, yb - 12, 1, 2.5); break;
    case 'saatsack': c.fillStyle = '#c9b48a'; c.beginPath(); c.ellipse(-3.6, yb - 9, 2.6, 3.2, 0, 0, Math.PI * 2); c.fill(); c.stroke(); break;
    case 'bahre':
      c.strokeStyle = '#6b4a2a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(6, yb - 14); c.lineTo(-22, yb - 14); c.stroke();
      c.fillStyle = '#ece6d8'; c.beginPath(); c.ellipse(-8, yb - 16, 10, 2.8, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = 'rgba(80,70,60,0.6)'; c.lineWidth = 0.8; c.stroke();
      break;
    default: break;
  }
}

// Sprechblasen der Bewohner (Bildschirmkoordinaten)
function drawSpeech(c, z, inView) {
  c.font = '600 12px "Alegreya Sans", sans-serif';
  c.textAlign = 'center';
  // Bewohner und Figuren am Rand (Herold am Turnierplatz)
  const listen = G.extras && G.extras.length ? [G.peasants || [], G.extras] : [G.peasants || []];
  for (const liste of listen) for (const v of liste) {
    if (!v.say || v.hidden || !inView(v.x, v.y)) continue;
    const sp = toScreen(v.x, v.y);
    const a = Math.min(1, (v.say.dur - v.say.t) * 2, v.say.t * 4);
    const tw = c.measureText(v.say.text).width;
    const bx = sp.x, by = sp.y - (v.small ? 34 : 42) * FIG * z;
    c.globalAlpha = a;
    c.fillStyle = 'rgba(250,244,228,0.95)'; c.strokeStyle = 'rgba(60,44,28,0.85)'; c.lineWidth = 1.2;
    c.beginPath();
    if (c.roundRect) c.roundRect(bx - tw / 2 - 7, by - 18, tw + 14, 20, 7); else c.rect(bx - tw / 2 - 7, by - 18, tw + 14, 20);
    c.fill(); c.stroke();
    c.beginPath(); c.moveTo(bx - 4, by + 1.5); c.lineTo(bx, by + 7); c.lineTo(bx + 4, by + 1.5); c.closePath(); c.fill();
    c.fillStyle = '#2a1e14'; c.fillText(v.say.text, bx, by - 4);
  }
  c.globalAlpha = 1;
}

// Wie lange der Sturz dauert, ehe die Figur liegen bleibt (Sekunden)
const FALL_T = 1.0;
function drawCorpse3d(c, f, x, y) {
  const fg = f.fig;
  if (fg.key === undefined) {
    const u = fg.unit, key = u ? modelFor(u, false) : null, B = key && model3d(key).M.bewegungen;
    const anim = B && (B[fg.fall] ? fg.fall : B.sterben ? 'sterben' : B.fallen_rueck ? 'fallen_rueck' : null);
    fg.key = anim ? key : null; fg.anim = anim; fg.dir = dirIndex(fg.dirX, fg.dirY); fg.t0 = null;
    fg.color = (u && u.tunic) || (f.look && f.look.tunic) || '#8a6e4b'; fg.unit = null;
  }
  if (!fg.key) return false;
  // Noch nicht geladen (meist schon beim ersten Hieb angefordert): einen Augenblick nichts, dann der Sturz;
  // kommt der Bogen nicht, der gemalte Tote
  if (!modelHas(fg.key, fg.anim)) { if (f.t < 1.5) return true; fg.key = null; return false; }
  if (fg.t0 == null) fg.t0 = f.t;
  const { M } = model3d(fg.key), A = M.bewegungen[fg.anim];
  const frame = Math.min(A.bilder - 1, Math.floor(((f.t - fg.t0) / FALL_T) * A.bilder));
  const k = heroK(M), cell = modelCell(fg.key, fg.anim, fg.dir, frame, fg.color, 2, fg.dir % 3, cellLevel(screenScale(c) * FIG * 1.14 * k));
  if (!cell) return false;
  const CW = M.breite || M.zelle, CH = M.hoehe || M.zelle, lie = Math.min(1, (f.t - fg.t0) / FALL_T);
  c.save(); c.translate(x, y); c.scale(FIG * 1.14, FIG * 1.14);
  c.globalAlpha = Math.min(1, (f.dur - f.t) / 3);
  c.fillStyle = 'rgba(20,30,10,0.26)'; c.beginPath(); c.ellipse(0, 0, 8 + 5 * lie, 3.4, 0, 0, Math.PI * 2); c.fill();
  c.drawImage(cell, -M.fusspunkt[0] * k, -M.fusspunkt[1] * k, CW * k, CH * k);
  c.restore();
  return true;
}
function drawCorpse(c, f, x, y) {
  if (f.fig && drawCorpse3d(c, f, x, y)) return;
  c.save(); c.translate(x, y); c.scale(FIG, FIG); x = 0; y = 0;
  c.globalAlpha = Math.min(1, (f.dur - f.t) / 3);
  // Gemalter Gefallener: Waffenknecht (rot), Wegelagerer (grün) oder Bauer (braun), eine von vier Lagen, zufällig gespiegelt
  const id = `fh_toter_${f.typ || 'braun'}_${f.v || 1}`, a = P5[id], spr = a && ART[id] ? figSprite(id, '#808080') : null;
  if (spr) {
    // so groß wie die stehenden Figuren (die zeichnet drawFigure 1,14-fach)
    c.scale(f.flip ? -1.14 : 1.14, 1.14);
    c.drawImage(lodOf(spr.mips[0], c, a[2]), -a[0], -a[1], spr.w * a[2], spr.h * a[2]);
    c.restore();
    return;
  }
  c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(x, y, 9, 3.5, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = f.look.tunic; c.beginPath(); c.ellipse(x, y - 2, 6.5, 2.6, -0.2, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#d9b08c'; c.beginPath(); c.arc(x + 7, y - 3.5, 2.6, 0, Math.PI * 2); c.fill();
  c.globalAlpha = 1;
  c.restore();
}

// ---------------------------------------------------------------- Tiere
// Bögen mit 6 Spalten (stehen, gehen 1, gehen 2, grasen/picken, rennen, erlegt) und 2 Zeilen: von vorn (schaut nach
// links unten) und von hinten (schaut nach rechts oben). Gespiegelt ergeben sich vier Blickrichtungen.
// TIER: Zelle (Breite, Höhe) und Fußpunkt im Bild; TIER_K: Größe eines Bildpunkts in Figureneinheiten. Die Pferde sind
// gemalt (Paket 8), alle übrigen Tiere in Blender gebaut und gerendert (tools/tiere.py, gepackt mit tools/tiere_packen.py,
// das diese Zeilen schreibt); Schaf, Kuh, Hirsch, Reh, Huhn und Ente haben die Größe der gemalten behalten.
const TIER = {'schaf':[149,134,74.5,97.8],'kuh':[135,125,67.5,90.0],'huhn':[148,112,74.0,90.1],'hirsch':[127,127,63.5,92.8],'reh':[135,139,67.5,102.3],'ente':[115,112,57.5,91.9],'pferd':[224,192,105.5,171],'klepper':[224,192,105.5,171],'packpferd':[224,192,105.5,171],'schlachtross':[224,192,105.5,171],
  // Hof und Wald
  'hund':[154,131,77.0,92.7],'wolf':[156,135,78.0,96.7],'fuchs':[194,143,97.0,102.3],'baer':[108,100,54.0,70.7],'wildschwein':[135,117,67.5,80.7],'schwein':[148,113,74.0,78.2],
  'ziege':[135,134,67.5,97.9],'esel':[127,131,63.5,95.4],'katze':[160,131,80.0,96.1],'hase':[117,139,58.5,103.5],'luchs':[149,147,74.5,107.3],'gans':[173,154,86.5,125.9],
  'auerochse':[127,124,63.5,89.4],'wisent':[111,104,55.5,75.3],'elch':[107,117,53.5,84.3],'steinbock':[129,142,64.5,109.0],'gaemse':[135,143,67.5,106.4],'wildpferd':[120,121,60.0,86.6],'rentier':[148,157,74.0,119.5]};
// Maßstab je Tier, aus der Höhe im Bild und der echten Größe (Schaf 0,9 m, Kuh 1,5 m, Hirsch mit Geweih 2 m, Reh 1,1 m, Huhn 0,45 m, Ente 0,3 m)
const TIER_K = {'schaf':0.1979,'kuh':0.3746,'huhn':0.1012,'hirsch':0.4046,'reh':0.251,'ente':0.0851,'pferd':0.2616,'klepper':0.24,'packpferd':0.2616,'schlachtross':0.28,
  'hund':0.1811,'wolf':0.1958,'fuchs':0.1173,'baer':0.3353,'wildschwein':0.2136,'schwein':0.1955,'ziege':0.1955,'esel':0.3137,'katze':0.1129,'hase':0.113,'luchs':0.1563,'gans':0.1336,
  'auerochse':0.5095,'wisent':0.4692,'elch':0.5587,'steinbock':0.2945,'gaemse':0.2129,'wildpferd':0.3918,'rentier':0.3351};
// Die Blender-Tiere haben alle einen Laufschritt (Spalte 4); Schattengröße (Halbachsen) nach Tiergröße
const TIER_RENNT = { schaf: 1, kuh: 1, huhn: 1, ente: 1, hirsch: 1, reh: 1, hund: 1, wolf: 1, fuchs: 1, baer: 1, wildschwein: 1, schwein: 1, ziege: 1, esel: 1, katze: 1, hase: 1, luchs: 1, gans: 1,
  auerochse: 1, wisent: 1, elch: 1, steinbock: 1, gaemse: 1, wildpferd: 1, rentier: 1 };
const TIER_SCHATTEN = { huhn: [3.5, 1.5], katze: [4.4, 1.7], hase: [4.2, 1.6], gans: [5, 1.9], fuchs: [5.5, 2], hund: [6, 2.2], luchs: [6, 2.2], ziege: [6.5, 2.4], baer: [9.5, 3.2], esel: [8.5, 3],
  auerochse: [11, 3.6], wisent: [11, 3.6], elch: [10, 3.2], steinbock: [7, 2.5], gaemse: [6, 2.2], wildpferd: [9.5, 3.2], rentier: [8, 2.8] };
// Spalte und Zeile malen; flip spiegelt. Beim Herauszoomen die passende verkleinerte Stufe des Bogens.
function drawTierCell(c, kind, col, row, flip, color = '#808080') {
  const T = TIER[kind], spr = T && ART[`tier_${kind}`] ? figSprite(`tier_${kind}`, color) : null;
  if (!spr) return false;
  const [cw, ch, ax, ay] = T, K = TIER_K[kind] || 0.2, t = c.getTransform(), on = Math.hypot(t.a, t.b) * K;
  const lv = Math.max(0, Math.min(spr.mips.length - 1, Math.floor(Math.log2(1 / Math.max(on, 1e-3)))));
  const im = spr.mips[lv], f = im.width / spr.w;
  c.save(); if (flip) c.scale(-1, 1);
  c.drawImage(im, col * cw * f, row * ch * f, cw * f, ch * f, -ax * K, -ay * K, cw * K, ch * K);
  c.restore();
  return true;
}
// Zahl der Schrittbilder im Bogen eines Tiers: 8 bei 14 Spalten (Schrittzyklus nach den sechs Haltungen), sonst 0
const tierGangN = new Map();
function tierGang(kind) {
  let n = tierGangN.get(kind);
  if (n === undefined) {
    const im = ART[`tier_${kind}`], T = TIER[kind];
    if (!im || !im.width || !T) return 0;
    n = Math.round(im.width / T[0]) >= 14 ? 8 : 0;
    tierGangN.set(kind, n);
  }
  return n;
}
// Blickrichtung: Zeile 0 schaut nach links unten, Zeile 1 nach rechts oben; facing > 0 heißt nach rechts
function tierView(a) { const row = a.away ? 1 : 0; return { row, flip: row === 0 ? (a.facing || 1) > 0 : (a.facing || 1) < 0 }; }
// Blickrichtung in Feldern für die 3D-Nahansicht: aus dem letzten Schritt, sonst aus den vier Ansichten des Bogens
// (Zeile 0 schaut nach +y, gespiegelt nach +x; Zeile 1 nach −y, gespiegelt nach −x)
function tierRichtung(a) {
  const dx = a.x - (a._lx ?? a.x), dy = a.y - (a._ly ?? a.y);
  a._lx = a.x; a._ly = a.y;
  if (dx * dx + dy * dy > 1e-7 && dx * dx + dy * dy < 4) { a._rx = dx; a._ry = dy; a._rf = a.facing; a._ra = a.away; }
  else if (a._rx === undefined || a._rf !== a.facing || a._ra !== a.away) {
    const { row, flip } = tierView(a);
    a._rx = row === 0 ? (flip ? 1 : 0) : (flip ? -1 : 0); a._ry = row === 0 ? (flip ? 0 : 1) : (flip ? 0 : -1);
    a._rf = a.facing; a._ra = a.away;
  }
  return [a._rx, a._ry];
}
// Gelaufene Strecke eines Tiers in Feldern (Sprünge über 2 Felder, etwa beim Spiegeln, zählen nicht): Tiere mit vorlauf
// (nah3d_tiere.js) setzen den Beintakt danach, so dass die Hufe nicht über den Boden rutschen
function tierWeg(a) {
  const d = a._wx === undefined ? 0 : Math.hypot(a.x - a._wx, a.y - a._wy);
  if (d < 2) a._weg = (a._weg || 0) + d;
  a._wx = a.x; a._wy = a.y;
  return a._weg;
}

function drawAnimal(c, a, x, y) {
  const winter = seasonIndex() === 3;
  c.save();
  c.translate(x, y);
  c.scale(FIG, FIG);
  if (a.kind !== 'ente') { const sh = TIER_SCHATTEN[a.kind] || [8, 2.8]; c.fillStyle = 'rgba(20,30,10,0.22)'; c.beginPath(); c.ellipse(2, 0, sh[0], sh[1], 0, 0, Math.PI * 2); c.fill(); }
  if (TIER[a.kind] && ART[`tier_${a.kind}`]) {
    const { row, flip } = tierView(a);
    const graze = !a.moving && Math.sin(G.time * (a.kind === 'huhn' ? 5 : 0.8) + a.v * 12) > (a.kind === 'huhn' ? 0.5 : 0.2);
    // Laufschritt auf der Flucht und im Angriff (Wolf, Bär, Keiler; beim Gast kommt der Angriff als „wütend“)
    const hetz = a.flee > 0 || a.angriff || a.wuetend;
    const run = a.moving && hetz && (a.kind === 'hirsch' || a.kind === 'reh' || TIER_RENNT[a.kind] || TIER_K[a.kind] >= 0.24);
    // Galopp: gestreckt (Spalte 4) und gesammelt (Schrittbilder) im Wechsel, Hirsch und Reh springen dabei; erschöpftes
    // Wild (animals.js, a.puste) galoppiert langsamer
    // Tiere mit vorlauf (Reh): Takt nach der gelaufenen Strecke, Doppelschritte = Meter / Meter je Doppelschritt
    const D3 = NAH3D_TIER[a.kind], vl = D3 && D3.vorlauf, weg = vl ? tierWeg(a) : null;
    const zyk = vl ? weg * 54.43 / ((TIER_K[a.kind] || 0.2) * D3.px_m) : 0;
    const gal = run ? (vl ? zyk / vl.rennen : a.anim * (1.8 + 1.2 * (a.puste ?? 1))) : 0, gp = gal % 1;
    // Gehen: Bögen mit Schrittzyklus (tools/tiere.py, Spalten 6 … 13) im Takt der 3D-Nahansicht, sonst zwei Schrittbilder
    const gang = a.moving && !run ? tierGang(a.kind) : 0;
    const col = run ? (gp < 0.45 ? 4 : gp < 0.7 ? 2 : 1)
      : gang ? 6 + (Math.floor((vl ? zyk / vl.gehen : a.anim * (D3?.gehen || 1) * (hetz ? 1.8 : 1)) * gang) % gang + gang) % gang
      : a.moving ? 1 + (Math.floor(a.anim * (hetz ? 9 : 4.5)) % 2) : graze ? 3 : 0;
    const bob = a.kind === 'ente' ? Math.sin(G.time * 2 + a.v * 10) * 0.5 : run ? -Math.sin(Math.min(1, gp / 0.45) * Math.PI) * (a.kind === 'hirsch' || a.kind === 'reh' || a.kind === 'gaemse' ? 3.2 : 1.4) : 0;
    if (a.kind === 'ente') { c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(0, 0.5, 5.5, 1.8, 0, 0, Math.PI * 2); c.stroke(); }
    // Das Wippen im Lauf gilt nur dem flachen Bild: in 3D hebt und senkt die Bewegung selbst den Rumpf (sonst
    // hüpfte das Tier in einem fremden Takt über seinen Läufen); die Ente schaukelt auf dem Wasser in beiden
    const bob3 = a.kind === 'ente' ? bob : 0;
    c.translate(0, bob3);
    // 3D-Nahansicht (nah3d.js): nah herangezoomt das Tier live in 3D, solange es ein Modell hat
    if (a.kind !== 'schlachtross' && nah3dAn(G.cam.zoom)) {
      const anim = run ? 'rennen' : a.moving ? 'gehen' : graze ? 'grasen' : 'stehen';
      const n3 = nah3dTier(a, a.kind, anim, a.moving ? a.anim : G.time + a.v * 10, screenScale(c), tierRichtung(a), TIER_K[a.kind] || 0.2, weg);
      if (n3) { n3.malen(c); c.restore(); return; }
    }
    c.translate(0, bob - bob3);
    // Das Schlachtross trägt die Farbe des Burgherrn auf der Schabracke
    const lord = a.kind === 'schlachtross' ? siteColor(G.world.sites.find((s) => s.id === a.site)) : null;
    drawTierCell(c, a.kind, col, row, flip, lord || '#808080');
    c.restore();
    return;
  }
  c.scale(a.facing, 1);
  const step = a.moving ? Math.sin(a.anim * 10) * 1.6 : 0;
  const graze = !a.moving && Math.sin(G.time * 0.8 + a.v * 12) > 0.2;
  c.strokeStyle = OUTLINE; c.lineWidth = 0.8;
  switch (a.kind) {
    case 'schaf': {
      c.strokeStyle = '#3a3029'; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(-3, -3); c.lineTo(-3 + step, 0); c.moveTo(-1, -3); c.lineTo(-1 - step, 0); c.moveTo(2.5, -3); c.lineTo(2.5 - step, 0); c.moveTo(4, -3); c.lineTo(4 + step, 0); c.stroke();
      const wool = winter ? '#f6f6f2' : '#efe9dc';
      c.strokeStyle = OUTLINE; c.lineWidth = 0.8;
      for (const [bx, by, r] of [[-2.8, -5.8, 3.3], [0.5, -6.6, 3.6], [3, -5.6, 3.1], [-0.4, -4.6, 3.3]]) { c.fillStyle = wool; c.beginPath(); c.arc(bx, by, r, 0, Math.PI * 2); c.fill(); c.stroke(); }
      c.fillStyle = wool;
      for (const [bx, by, r] of [[-2.8, -5.8, 2.6], [0.5, -6.6, 2.9], [3, -5.6, 2.4], [-0.4, -4.6, 2.6]]) { c.beginPath(); c.arc(bx, by, r, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = '#ffffff'; c.beginPath(); c.arc(-0.5, -8, 1.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3b322b';
      c.beginPath(); c.ellipse(5.8, graze ? -3.5 : -7, 2.2, 1.7, graze ? 0.6 : 0, 0, Math.PI * 2); c.fill(); c.stroke();
      break;
    }
    case 'kuh': {
      c.strokeStyle = '#4a3a2c'; c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(-5, -5); c.lineTo(-5 + step, 0); c.moveTo(-2.5, -5); c.lineTo(-2.5 - step, 0); c.moveTo(3, -5); c.lineTo(3 - step, 0); c.moveTo(5.5, -5); c.lineTo(5.5 + step, 0); c.stroke();
      c.strokeStyle = OUTLINE; c.lineWidth = 0.8;
      c.fillStyle = a.v > 0.5 ? '#f0ebe0' : '#9a6a42';
      c.beginPath(); c.ellipse(0, -7.5, 7.5, 3.8, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = a.v > 0.5 ? '#5a3d26' : '#f0ebe0';
      c.beginPath(); c.ellipse(-2.5, -8.5, 2.4, 1.8, 0.3, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.ellipse(3, -7, 1.8, 1.4, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = a.v > 0.5 ? '#f0ebe0' : '#8a5a38';
      c.beginPath(); c.ellipse(8.5, graze ? -4.5 : -8.5, 2.6, 2, 0.3, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#e8c9a8'; c.fillRect(9.5, graze ? -4.5 : -8.5, 1.6, 1.4);
      c.strokeStyle = '#4a3a2c'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(-7.5, -8); c.quadraticCurveTo(-9.5, -6, -8.5, -3); c.stroke();
      break;
    }
    case 'huhn': {
      const peck = !a.moving && Math.sin(G.time * 5 + a.v * 20) > 0.5;
      c.strokeStyle = '#c98a2a'; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(-0.5, -1.6); c.lineTo(-0.5 + step * 0.5, 0); c.moveTo(0.8, -1.6); c.lineTo(0.8 - step * 0.5, 0); c.stroke();
      c.strokeStyle = OUTLINE; c.lineWidth = 0.7;
      c.fillStyle = a.v > 0.5 ? '#f2eee6' : '#a8642e';
      c.beginPath(); c.ellipse(0, -3, 2.6, 1.9, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.beginPath(); c.arc(2.3, peck ? -1.6 : -4.6, 1.3, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#d6322a'; c.fillRect(1.9, peck ? -3.2 : -6.2, 1, 1);
      c.fillStyle = '#e8b030'; c.fillRect(3.4, peck ? -1.6 : -4.6, 1.2, 0.8);
      break;
    }
    case 'hirsch': {
      c.strokeStyle = '#5a3a22'; c.lineWidth = 1.3;
      c.beginPath(); c.moveTo(-4, -6); c.lineTo(-4 + step * 1.4, 0); c.moveTo(-2, -6); c.lineTo(-2 - step * 1.4, 0); c.moveTo(3, -6); c.lineTo(3 - step * 1.4, 0); c.moveTo(4.5, -6); c.lineTo(4.5 + step * 1.4, 0); c.stroke();
      c.strokeStyle = OUTLINE; c.lineWidth = 0.8;
      c.fillStyle = '#8a5a34';
      c.beginPath(); c.ellipse(0, -8, 6, 2.7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#f2e6d2'; c.beginPath(); c.ellipse(-5.6, -8.4, 1.3, 1.1, 0, 0, Math.PI * 2); c.fill();
      const hy = graze ? -4 : -14;
      c.strokeStyle = '#8a5a34'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(4, -9); c.lineTo(6, hy + 1); c.stroke();
      c.fillStyle = '#8a5a34'; c.strokeStyle = OUTLINE; c.lineWidth = 0.8;
      c.beginPath(); c.ellipse(7, hy, 2.4, 1.5, 0.3, 0, Math.PI * 2); c.fill(); c.stroke();
      if (a.v > 0.5) {
        c.strokeStyle = '#d8c6a0'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(6.4, hy - 1); c.lineTo(5, hy - 6); c.lineTo(3.5, hy - 7); c.moveTo(5.5, hy - 4); c.lineTo(7.5, hy - 6.5); c.moveTo(7.2, hy - 1); c.lineTo(8.5, hy - 5); c.stroke();
      }
      break;
    }
    case 'ente': {
      const bob = Math.sin(G.time * 2 + a.v * 10) * 0.6;
      c.strokeStyle = 'rgba(255,255,255,0.4)'; c.lineWidth = 0.8;
      c.beginPath(); c.ellipse(0, 0.5, 5.5, 1.8, 0, 0, Math.PI * 2); c.stroke();
      c.strokeStyle = OUTLINE; c.lineWidth = 0.7;
      c.fillStyle = '#8a6a45';
      c.beginPath(); c.ellipse(0, -1 + bob, 3.4, 1.7, 0, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = a.v > 0.5 ? '#2f6a3a' : '#7a5a3a';
      c.beginPath(); c.arc(2.8, -3 + bob, 1.4, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = '#e8b030'; c.fillRect(3.8, -3.2 + bob, 1.6, 0.9);
      break;
    }
    default: break;
  }
  c.restore();
}

// Erlegtes Tier, liegt eine Weile im Gras
// ---------------------------------------------------------------- Greifvögel (greifvoegel.js)
// Bogen aus tools/greifvoegel.py: 8 Zeilen (Flugrichtung), 8 Spalten (Haltung); der Fußpunkt ist der Boden unter dem
// Vogel, hoch hebt ihn in Weltbildpunkten (Flughöhe, Ast). Am Boden steht er auf den Fängen, der Schwanz hängt nicht
// in die Erde (unter).
// Greifvögel lesbar größer als in Wirklichkeit (sonst nur Flecken neben dem Helden)
const GREIF_ZOOM = 1.65;
function drawGreif(c, b, x, y, hoch) {
  const D = GREIF_BOGEN[b.art], id = `greif_${b.art}`;
  const spr = D && D.zelle[0] && ART[id] ? figSprite(id, '#808080') : null;
  if (!spr) return;
  const [cw, ch, ax, ay] = D.zelle, K = D.k, col = greifPose(b, G.time), row = greifZeile(b);
  const amBoden = b.h < 1 && col >= 6;
  c.save();
  c.translate(x, y - hoch);
  c.scale(FIG * GREIF_ZOOM, FIG * GREIF_ZOOM);
  if (amBoden) c.translate(0, -D.unter * 0.8);
  const t = c.getTransform(), on = Math.hypot(t.a, t.b) * K;
  const lv = Math.max(0, Math.min(spr.mips.length - 1, Math.floor(Math.log2(1 / Math.max(on, 1e-3)))));
  const im = spr.mips[lv], f = im.width / spr.w;
  c.drawImage(im, col * cw * f, row * ch * f, cw * f, ch * f, -ax * K, -ay * K, cw * K, ch * K);
  c.restore();
}
// Schatten des fliegenden Vogels auf dem Boden: kleiner und blasser, je höher er fliegt
function drawGreifSchatten(c, b, x, y) {
  const k = Math.max(0.25, 1 - b.h / 160), r = (b.art === 'eule' ? 6 : 6.5) * FIG * GREIF_ZOOM * k;
  c.fillStyle = `rgba(20,30,10,${(0.2 * k).toFixed(3)})`;
  c.beginPath(); c.ellipse(x, y, r, r * 0.4, 0, 0, Math.PI * 2); c.fill();
}
// Rupfung: Federn (Huhn) oder Haarbüschel (Hase) im Kreis um die Stelle, verblassen langsam
function drawRupfung(c, f, x, y) {
  const a = Math.max(0, Math.min(1, (f.dur - f.t) / 60)), rnd = mulberry32(f.seed || 1);
  const farben = f.huhn ? ['#f4efe4', '#c99a62', '#efe6d4', '#8a5a34'] : ['#a89478', '#c8b8a0', '#8c7a62', '#e4dccc'];
  c.save();
  c.globalAlpha = 0.9 * a;
  c.lineWidth = 0.9; c.lineCap = 'round';
  const n = 9 + Math.floor(Math.min(1, f.t / 6) * 9);
  for (let i = 0; i < n; i++) {
    const w = rnd() * Math.PI * 2, r = 1 + rnd() * 7, px = x + Math.cos(w) * r, py = y + Math.sin(w) * r * 0.45, l = 1.2 + rnd() * 1.6, d = rnd() * Math.PI;
    c.strokeStyle = farben[Math.floor(rnd() * farben.length)];
    c.beginPath(); c.moveTo(px - Math.cos(d) * l, py - Math.sin(d) * l * 0.5); c.lineTo(px + Math.cos(d) * l, py + Math.sin(d) * l * 0.5); c.stroke();
  }
  c.restore();
}
// Sitzhöhe im Baum (für den Kauz): gut halbe Höhe des Baumbilds
greifSetzeAst((o) => {
  const S = sprites;
  const set = S ? (o.kind in S ? S[o.kind] : S.laub) : null;
  if (!set || !set.length) return 40;
  const sp = set[treeIndex(o, set.length)];
  return sp.ay * o.s * 0.58;
});

function drawCarcass(c, f, x, y) {
  // Gemalt: das erlegte Tier aus der letzten Spalte des Bogens
  if (TIER[f.animal] && ART[`tier_${f.animal}`]) {
    const v = tierView(f);
    c.save(); c.globalAlpha = Math.min(1, (f.dur - f.t) / 4); c.translate(x, y); c.scale(FIG, FIG);
    drawTierCell(c, f.animal, 5, v.row, v.flip);
    c.restore();
    return;
  }
  const col = { hirsch: '#8a5a34', schaf: '#efe9dc', kuh: '#9a6a42', huhn: '#f2eee6', ente: '#8a6a45' }[f.animal] || '#8a5a34';
  const big = (f.animal === 'hirsch' || f.animal === 'kuh' ? 1 : f.animal === 'schaf' ? 0.8 : 0.45) * FIG;
  c.globalAlpha = Math.min(1, (f.dur - f.t) / 4);
  c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.ellipse(x, y, 10 * big, 3.5 * big, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = col; c.strokeStyle = OUTLINE; c.lineWidth = 0.8;
  c.beginPath(); c.ellipse(x, y - 2 * big, 7.5 * big, 3 * big, 0.08 * (f.facing || 1), 0, Math.PI * 2); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(x + 7 * big * (f.facing || 1), y - 1.5 * big, 2.4 * big, 1.6 * big, 0, 0, Math.PI * 2); c.fill(); c.stroke();
  c.strokeStyle = shade(col, 0.6); c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(x - 3 * big, y - 1); c.lineTo(x - 6 * big, y + 1.5); c.moveTo(x + 2 * big, y - 1); c.lineTo(x + 4 * big, y + 2); c.stroke();
  c.globalAlpha = 1;
}

// Vorschau der Spielfigur im Startmenü: Reiter mit Banner in der gewählten Farbe
// Vorschau im Startmenü: der Ritter wie in einer Handschrift, mit Wappenschild und Pferd in Livree
export function drawHeroPreview(cv, arms, female, t, title = '') {
  const c = cv.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  drawKnightPlate(c, cv.width, cv.height, arms, t, { female, title });
}

// Tier unter dem Mauszeiger (für die Jagd)
export function animalAtScreen(px, py) {
  let best = null, bd = 16 * G.cam.zoom + 6;
  for (const a of G.animals || []) {
    if (a.dead) continue;
    if (a.kind === 'huhn' && darkness() > 0.4) continue;
    const sp = toScreen(a.x, a.y);
    const d = Math.hypot(sp.x - px, sp.y - 6 * FIG * G.cam.zoom - py);
    if (d < bd) { bd = d; best = a; }
  }
  return best;
}

// ---------------------------------------------------------------- Rauch, Schnee, Vögel
function smokeEmit(x, y, rate, dark = false, size = 1) {
  // Der Rauch zieht mit dem Wind: bei Flaute steigt er fast senkrecht, im Sturm reißt er flach ab. Brandrauch (dark) ist
  // dunkel, quillt breit auf, steigt erst schnell und dann träge und steht lange in der Luft.
  const ws = windScreen(), wv = ws.x * (2 + 26 * ws.str);
  if (Math.random() >= rate) return;
  if (dark) smoke.push({ x, y, vx: wv * 0.3 + (Math.random() - 0.5) * 4, vy: -(18 + Math.random() * 10) + ws.y * 6 * ws.str, wv, r: 3 * size, grow: (6 + Math.random() * 4) * size, life: 0, max: 4.5 + Math.random() * 2.5, dark, v: (Math.random() * 3) | 0, flip: Math.random() < 0.5 });
  else smoke.push({ x, y, vx: wv + (Math.random() - 0.5) * 3, vy: -12 - Math.random() * 6 + ws.y * 10 * ws.str, r: 2.5, life: 0, max: 2.5 + Math.random(), dark });
}

function drawSmoke(c, dt) {
  const a0 = c.globalAlpha;
  for (let i = smoke.length - 1; i >= 0; i--) {
    const p = smoke[i];
    p.life += dt;
    if (p.life > p.max) { smoke.splice(i, 1); continue; }
    const u = p.life / p.max;
    if (p.dark) {
      // Auftrieb lässt nach, der Wind nimmt den Ballen mit, je höher, desto mehr
      p.vy *= 1 - 0.35 * dt; p.vx += (p.wv - p.vx) * 0.6 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * p.grow * (1 - u * 0.5);
      const d = p.r * 2.6, a = Math.min(1, u / 0.08) * Math.pow(1 - u, 1.2);
      c.save(); c.translate(p.x, p.y); if (p.flip) c.scale(-1, 1);
      if (p.dark === 'hell') {
        // Holzrauch vom Lagerfeuer und weißgrauer Qualm beim Löschen: hell und dünner
        c.globalAlpha = 0.36 * a; c.drawImage(rauchBild(false, p.v), -d / 2, -d / 2, d, d);
      } else {
        c.globalAlpha = 0.5 * a * (1 - u * 0.7);
        c.drawImage(rauchBild(true, p.v), -d / 2, -d / 2, d, d);
        if (u > 0.25) { c.globalAlpha = 0.45 * a * (u - 0.25); c.drawImage(rauchBild(false, p.v), -d / 2, -d / 2, d, d); }
      }
      // Unten, dicht über den Flammen, leuchtet der Rauch orange vom Feuer
      if (u < 0.22) {
        c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.3 * (1 - u / 0.22);
        c.drawImage(flammeBild(3), -d * 0.35, -d * 0.45, d * 0.7, d * 0.9);
        c.globalCompositeOperation = 'source-over';
      }
      c.restore();
      continue;
    }
    p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 3;
    c.globalAlpha = a0;
    c.fillStyle = `rgba(205,205,200,${0.38 * (1 - u)})`;
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = a0;
  if (smoke.length > 600) smoke.splice(0, smoke.length - 600);
}

// Wind als Richtung im Bild (Einheitsvektor) und Stärke 0..1 (weather.js: dir auf der Karte, 0 = nach Osten)
function windScreen() {
  const wd = windNow(), dx = Math.cos(wd.dir), dy = Math.sin(wd.dir);
  const sx = (dx - dy) * HW, sy = (dx + dy) * HH, l = Math.hypot(sx, sy) || 1;
  return { x: sx / l, y: sy / l, str: wd.str };
}
// Wetter über dem fertigen Bild: Schneeflocken, Regenschnüre, Wolkenschatten, Nebel
const rain = [];
let clouds = null;
function drawWeather(c, w, h, dt) {
  const kind = weatherKind(), int = precip() || (G.s.weather ? G.s.weather.int : 0), ws = windScreen();
  // Schnee
  const nSnow = kind === 'schnee' ? Math.round(170 * int) : 0;
  while (snow.length < nSnow) snow.push({ x: Math.random() * w, y: Math.random() * h, v: 20 + Math.random() * 30, r: 1 + Math.random() * 1.6 });
  if (snow.length > nSnow) snow.length = nSnow;
  if (nSnow) {
    c.fillStyle = `rgba(225,230,238,${0.1 * int})`; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (const f of snow) {
      f.y += f.v * dt + ws.y * 30 * ws.str * dt; f.x += (Math.sin(G.time + f.v) * 10 + ws.x * (8 + 70 * ws.str)) * dt;
      if (f.x < -6) f.x = w + 4; else if (f.x > w + 6) f.x = -4;
      if (f.y > h) { f.y = -4; f.x = Math.random() * w; }
      c.beginPath(); c.arc(f.x, f.y, f.r, 0, Math.PI * 2); c.fill();
    }
  }
  // Regen: schräge Schnüre, etwas dunkler, kleine Spritzer am Boden; im Gewitter dichter, schräger und finsterer
  // Schräge der Regenschnüre nach dem Wind (nach links oder rechts), im Gewitter stärker
  const sturm = kind === 'gewitter', sl = -Math.max(-0.55, Math.min(0.55, ws.x * (0.06 + 0.5 * ws.str))) - (sturm ? 0.06 * Math.sign(ws.x || 1) : 0);
  const nRain = kind === 'regen' || sturm ? Math.round((sturm ? 340 : 240) * int) : 0;
  while (rain.length < nRain) rain.push({ x: Math.random() * (w + 400) - 200, y: Math.random() * h, l: 10 + Math.random() * 14, v: 560 + Math.random() * 260 });
  if (rain.length > nRain) rain.length = nRain;
  if (nRain) {
    c.fillStyle = sturm ? `rgba(24,30,42,${0.32 * int})` : `rgba(40,52,66,${0.18 * int})`; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(200,214,228,0.45)'; c.lineWidth = 1;
    c.beginPath();
    for (const d of rain) {
      d.y += d.v * dt; d.x -= d.v * sl * dt;
      if (d.y > h) { d.y = -d.l; d.x = Math.random() * (w + 400) - 200; }
      c.moveTo(d.x, d.y); c.lineTo(d.x + d.l * sl, d.y - d.l);
    }
    c.stroke();
    c.fillStyle = 'rgba(220,232,240,0.45)';
    for (let k = 0; k < 18 * int; k++) { const x = Math.random() * w, y = Math.random() * h; c.fillRect(x - 1.5, y, 3, 1); }
  }
  // Wolkenschatten ziehen über das Land
  if (kind === 'wolken' || kind === 'regen' || kind === 'schnee' || sturm) {
    if (!clouds) clouds = [0, 1, 2, 3].map((k) => ({ x: Math.random() * w, y: Math.random() * h, r: 220 + Math.random() * 200, v: 10 + k * 4 }));
    for (const cl of clouds) {
      // Wolken ziehen mit dem Wind, bei Sturm schnell
      const cv = cl.v * (0.4 + 2.2 * ws.str);
      cl.x += ws.x * cv * dt; cl.y += ws.y * cv * dt;
      if (cl.x - cl.r > w || cl.y - cl.r > h || cl.x + cl.r < 0 || cl.y + cl.r < 0) {
        // Auf der Seite wieder hereinkommen, von der der Wind kommt
        if (Math.abs(ws.x) >= Math.abs(ws.y)) { cl.x = ws.x > 0 ? -cl.r : w + cl.r; cl.y = Math.random() * h; }
        else { cl.y = ws.y > 0 ? -cl.r : h + cl.r; cl.x = Math.random() * w; }
      }
      const g = c.createRadialGradient(cl.x, cl.y, 0, cl.x, cl.y, cl.r);
      g.addColorStop(0, `rgba(20,26,34,${kind === 'wolken' ? 0.13 : sturm ? 0.16 : 0.08})`); g.addColorStop(1, 'rgba(20,26,34,0)');
      c.fillStyle = g; c.fillRect(cl.x - cl.r, cl.y - cl.r, cl.r * 2, cl.r * 2);
    }
  }
  // Nebel: milchiger Schleier, unten dichter
  if (kind === 'nebel') {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `rgba(220,224,226,${0.18 * int})`); g.addColorStop(1, `rgba(228,232,234,${0.42 * int})`);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }
  drawBlitz(c, w, h);
}

// Blitz: greller Schein über dem ganzen Bild, der zweimal zuckt und verglimmt; nahe und mittlere Blitze zeigen
// den gezackten Strahl mit Verästelungen, beim Einschlag genau auf das getroffene Dach (weather.js blitzLage)
function drawBlitz(c, w, h) {
  const b = blitzLage, a = performance.now() / 1000 - b.t;
  if (!b.stark || a < 0 || a > 0.9) return;
  // Ohne helle Blitze (Optionen): ein ruhiger, schwacher Schein, der an- und abschwillt, ohne zu flackern
  const hell = helleBlitze();
  const f = !hell ? 0.5 * Math.sin(Math.PI * (a / 0.9)) : a < 0.07 ? 1 : a < 0.12 ? 0.2 : a < 0.2 ? 0.8 : 0.55 * (1 - (a - 0.2) / 0.7);
  c.fillStyle = `rgba(226,234,255,${((hell ? 0.42 : 0.14) * b.stark * f).toFixed(3)})`;
  c.fillRect(0, 0, w, h);
  if (b.stark < 0.6 || a > 0.3) return;
  let tx = b.x * w, ty = h * (0.4 + ((b.seed % 97) / 97) * 0.35);
  if (b.wx !== null) { const sp = toScreen(b.wx, b.wy); tx = sp.x; ty = sp.y - 18 * G.cam.zoom; }
  const r = mulberry32(b.seed), n = 14, pts = [];
  let x = tx + (r() - 0.5) * w * 0.25;
  for (let k = 0; k <= n; k++) {
    x = k === n ? tx : x + (tx - x) / (n - k + 1) + (r() - 0.5) * 38;
    pts.push([x, -10 + (ty + 10) * (k / n)]);
  }
  c.save();
  c.lineJoin = 'round'; c.shadowColor = 'rgba(170,195,255,0.95)'; c.shadowBlur = 16;
  c.strokeStyle = `rgba(248,250,255,${f.toFixed(3)})`; c.lineWidth = 2.6;
  c.beginPath();
  pts.forEach(([px, py], k) => (k ? c.lineTo(px, py) : c.moveTo(px, py)));
  c.stroke();
  c.lineWidth = 1.2;
  for (let k = 2; k < n - 2; k += 3) {
    if (r() < 0.45) continue;
    let [bx, by] = pts[k];
    const dir = r() < 0.5 ? -1 : 1;
    c.beginPath(); c.moveTo(bx, by);
    for (let m = 0; m < 4; m++) { bx += dir * (8 + r() * 22); by += 10 + r() * 22; c.lineTo(bx, by); }
    c.stroke();
  }
  c.restore();
}

// Die gezeichneten Vogelschwärme (dunkle Striche über dem Bild) sind entfernt: Sie sahen aus wie Schatten auf der Wiese.
// Vögel gibt es als echte Figuren (greifvoegel.js). birdsNow bleibt für alte Proben.
export function birdsNow() { return 0; }

// ---------------------------------------------------------------- Retro-Modus
// Eigene 32-Farben-Palette im Stil der Amiga-Ära, dazu geordnetes Dithering.
const RETRO_PAL = [
  '#0c0a08', '#2a1c14', '#4a3222', '#6e4c30', '#946a44', '#b88e5e', '#d8b483', '#f0dcb0',
  '#1e2e14', '#2e4a1c', '#426626', '#5a8230', '#78a03c', '#9cbc52', '#c4d878',
  '#14203c', '#24406a', '#3a6496', '#5a8cbc', '#8cb8d8',
  '#4a4844', '#6e6a62', '#948e82', '#bab4a6', '#e2ddd0', '#ffffff',
  '#6a1e16', '#a8342a', '#d85c34', '#f0a048', '#e8c440', '#2a2440',
];
const BAYER_RAW = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const BAYER4 = BAYER_RAW.map((v) => (v / 16 - 0.47) * 13);
let retroLut = null, retroPal = null;


function buildRetroLut() {
  retroPal = RETRO_PAL.map((hx) => { const n = parseInt(hx.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; });
  retroLut = new Uint8Array(32768);
  for (let r = 0; r < 32; r++) for (let g = 0; g < 32; g++) for (let b = 0; b < 32; b++) {
    const R = r * 8 + 4, Gc = g * 8 + 4, B = b * 8 + 4;
    let best = 0, bd = Infinity;
    for (let i = 0; i < retroPal.length; i++) {
      const q = retroPal[i];
      const dr = R - q[0], dg = Gc - q[1], db = B - q[2];
      const d = dr * dr * 2 + dg * dg * 4 + db * db * 3;
      if (d < bd) { bd = d; best = i; }
    }
    retroLut[(r << 10) | (g << 5) | b] = best;
  }
}

function quantizeRetro(c, w, h) {
  if (!retroLut) buildRetroLut();
  const img = c.getImageData(0, 0, w, h), d = img.data;
  for (let y = 0; y < h; y++) {
    const by = (y & 3) * 4;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, o = BAYER4[by + (x & 3)];
      let r = d[i] + o, g = d[i + 1] + o, b = d[i + 2] + o;
      r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
      const q = retroPal[retroLut[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)]];
      d[i] = q[0]; d[i + 1] = q[1]; d[i + 2] = q[2];
    }
  }
  c.putImageData(img, 0, 0);
}

// Pixelgröße im Pixel- und Retro-Modus (2 = halbe Auflösung)
export function retroScale() { return 2; }

// Tag und Nacht in Bildschirmkoordinaten (CSS-Pixel)
function drawDayNight(c, w, h, p, cam, z) {
  const dark = darkness();
  const warm = warmth();
  if (warm > 0) { c.fillStyle = `rgba(255,140,60,${warm * 0.14})`; c.fillRect(0, 0, w, h); }
  if (dark <= 0.01) return;
  c.fillStyle = `rgba(14,20,52,${dark})`;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'lighter';
  for (const L of lights) {
    const sx = (isoX(L.x, L.y) - cam.x) * z + w / 2, sy = (isoY(L.x, L.y) - L.z - cam.y) * z + h / 2;
    if (sx < -100 || sy < -100 || sx > w + 100 || sy > h + 100) continue;
    // Kerzen und Herdfeuer hinter kleinen Fenstern: ein schwacher, warmer Schein dicht am Haus (seit 0.8.52 viel
    // dunkler und kleiner; vorher leuchteten ganze Städte wie Laternen)
    const r = L.r * z * 1.3 * (1 + Math.sin(G.time * 9 + L.x) * 0.04), al = 0.2 * L.s * (L.s >= 1.2 ? 1.6 : 1) * dark / 0.62;   // offenes Feuer (Lagerfeuer, Brand) heller
    const g = c.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, `rgba(255,170,80,${al})`);
    g.addColorStop(0.35, `rgba(255,150,60,${al * 0.4})`);
    g.addColorStop(1, 'rgba(255,140,50,0)');
    c.fillStyle = g;
    c.fillRect(sx - r, sy - r, r * 2, r * 2);
  }
  // Der Held trägt kein Licht: nur ein schwacher Schimmer, damit man ihn in der Nacht wiederfindet
  const ps = toScreen(p.x, p.y), hr = 70 * z;
  const g = c.createRadialGradient(ps.x, ps.y - 10, 0, ps.x, ps.y - 10, hr);
  g.addColorStop(0, `rgba(255,200,130,${0.11 * dark / 0.62})`);
  g.addColorStop(1, 'rgba(255,160,80,0)');
  c.fillStyle = g; c.fillRect(ps.x - hr, ps.y - 10 - hr, hr * 2, hr * 2);
  c.globalCompositeOperation = 'source-over';
}

// ---------------------------------------------------------------- Hauptschleife
export function initRender(cv) { canvas = cv; G.onGrafikWahl = grafikWahl; grafikWahl(); }
// Wer zeichnet das Weltbild: die Grafikkarte (eigene Zeichenfläche unter #view, siehe gpu2d.js) oder wie früher das
// 2D-Bild von #view. Beim Umschalten in den Optionen und wenn die Grafikkarte verloren geht, ohne Neustart.
let gpuK = null, gpuGescheitert = false, zweiDBenutzt = false;
function grafikWahl() {
  const an = grafikkarteAn() && !gpuGescheitert;
  if (an && !gpuK) gpuK = gpuKontext(canvas);
  else if (!an && gpuK) { gpuWeg(gpuK); gpuK = null; }
  if (gpuK) {
    // #view bleibt durchsichtig über der Zeichenfläche der Grafikkarte; was das 2D-Bild vorher gemalt hat, weg damit
    if (zweiDBenutzt) { const c2 = canvas.getContext('2d'); c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, canvas.width, canvas.height); }
    ctx = gpuK;
  } else { ctx = canvas.getContext('2d'); zweiDBenutzt = true; }
  G.glAn = !!gpuK;
  G.gpuStat = gpuK ? () => gpuK.letzt : null;
}
// Grafikkarte verloren oder Fehler beim Zeichnen: für den Rest der Sitzung zurück zum 2D-Bild
function gpuPruefen() {
  if (!gpuK || !(gpuK.verloren || gpuK.fehler)) return;
  console.warn('Grafikkarte: zurück zum 2D-Bild', gpuK.fehler || 'Zeichenfläche verloren');
  gpuGescheitert = true;
  grafikWahl();
}

export function resetRender() {
  chunkCache.clear();
  cacheSeason = -1;
  sprites = null;
  staticParts = buildStaticParts(); indexStatic();
  G.castleDirty = true;
  minimapBase = null;
  smoke = [];
}

// Alle Zwischenbilder freigeben (beim Neuladen einer neuen Fassung im selben Fenster)
export function releaseRender() {
  chunkCache.clear();
  partCache.clear();
  sprites = null;
  minimapBase = null;
  lowCv = null; lowCtx = null;
  for (const cv of [canvas]) if (cv) { cv.width = 1; cv.height = 1; }
  if (gpuK) gpuK.freigeben();
}

export function onSeasonChanged() { chunkCache.clear(); partCache.clear(); minimapBase = null; G.castleDirty = true; G.staticDirty = true; partLook = ''; }
// Optionen: andere Häuser (Baukasten oder gemalt) - alle Hausbilder neu zeichnen
G.onLookChanged = onSeasonChanged;
// Straßen ausgebaut oder verfallen (strassen.js): Bodenkacheln mit dem neuen Belag neu malen
G.onWegeChanged = () => { chunkCache.clear(); minimapBase = null; };
// Bautrupps legen neue Wegkacheln oder werten sie auf (strassen.js): bei neuen Kacheln die Linienzüge dort neu ablaufen,
// dann die Bodenkacheln im Umkreis neu malen (geglättete Wege reichen ein paar Felder weit)
G.onWegKacheln = (tiles, gelegt) => {
  const W = G.world;
  if (!W || !tiles.length) return;
  if (gelegt) roadNetPatch(W, tiles);
  const N = W.N, CN = W.CN, R = gelegt ? 10 : 2, ks = new Set();
  for (const i of tiles) {
    const x = i % N, y = Math.floor(i / N);
    for (let cy = Math.floor((y - R) / CHUNK); cy <= Math.floor((y + R) / CHUNK); cy++) for (let cx = Math.floor((x - R) / CHUNK); cx <= Math.floor((x + R) / CHUNK); cx++) if (cx >= 0 && cy >= 0 && cx < CN && cy < CN) ks.add(cy * CN + cx);
  }
  for (const ci of ks) for (let v = 0; v < 8; v++) chunkCache.delete(ci * 8 + v);
};

// Neue gemalte Grafik geladen: Bäume und Boden neu aufbauen
onArt((id) => {
  if (/^(laub|nadel|busch|fels|schilf|baum|wildblumen)/.test(id)) sprites = null;
  if (/^(wiese|heide|waldboden|acker|weg|wasser|schnee|fels|sand|kies|klippe|pflaster|schlamm|trocken|karg|garrigue|steppe|moorgras|weide|ortsboden)/.test(id)) { chunkCache.clear(); minimapBase = null; }
  // Burgteile: die festen Teile neu zusammenstellen (Tore und Hallen fragen beim Aufbau, ob es ein Bild gibt)
  if (id.startsWith('burg_stein_mauer_')) mirrorWall(id);
  if (id.startsWith('burg_') || id.startsWith('eigen_')) { G.staticDirty = true; G.castleDirty = true; }
  // Gemalte Häuser: zwischengespeicherte Hausbilder neu zeichnen
  if (id.startsWith('bau_') || id.startsWith('pal_') || id.startsWith('york_') || id.startsWith('fl_') || id.startsWith('ort_') || id.startsWith('haus_') || id.startsWith('staette_')) { partCache.clear(); G.staticDirty = true; }
  if (id.startsWith('york_bruecke') || id.startsWith('fl_steinbruecke') || id.startsWith('fl_kaimauer') || id.startsWith('haus_kai_') || id.startsWith('haus_bruecke_') || id.startsWith('bk_')) chunkCache.clear();
  if (id.startsWith('sm_')) G.staticDirty = true;
  if (id.startsWith('hb_')) { G.staticDirty = true; G.castleDirty = true; }
  if (id.startsWith('th_')) { G.staticDirty = true; if (id.startsWith('th_steg')) chunkCache.clear(); }
});

export function zAt(x, y) { return G.world ? groundZ(G.world, x, y) : 0; }

// Bildschirmpunkt -> Weltpunkt auf dem Gelände (berücksichtigt die Höhe)
export function screenToGround(px, py) {
  const { w, h } = G.view;
  let wp = screenToWorld(px, py, G.cam, w, h);
  for (let k = 0; k < 4; k++) wp = screenToWorld(px, py + zAt(wp.x, wp.y) * G.cam.zoom, G.cam, w, h);
  return wp;
}

// Für Tests: Weltpunkt auf dem Bildschirm
export function tileToScreen(x, y) { return toScreen(x, y); }
// Fahnen der Banner (banner.js): Stange über dem Bannerträger, Tuch in den Farben des Herrn mit seinem Wappenbild, in
// der Schlacht darunter die Moral (grün bis rot); ein fliehendes Banner hängt schief
function drawBannerFlags(ctx, z) {
  const list = bannerFlags();
  if (!list.length) return;
  const { w, h } = G.view;
  ctx.save();
  ctx.font = `bold ${Math.round(11 * Math.min(1.3, Math.max(0.8, z)))}px "Alegreya Sans", sans-serif`;
  ctx.textAlign = 'center';
  for (const f of list) {
    const sp = toScreen(f.x, f.y, f.lift || 0);
    if (sp.x < -60 || sp.y < -80 || sp.x > w + 60 || sp.y > h + 80) continue;
    const k = Math.max(0.7, Math.min(1.5, z));
    if (f.down) {
      // Gefallenes Banner: Stange und Tuch liegen am Boden
      ctx.save(); ctx.translate(sp.x, sp.y - 2 * k); ctx.rotate(-0.25);
      ctx.strokeStyle = '#3a2614'; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.moveTo(-18 * k, 0); ctx.lineTo(16 * k, 0); ctx.stroke();
      ctx.fillStyle = (f.arms && f.arms.field) || f.color || '#7a2a24'; ctx.fillRect(4 * k, -1 * k, 14 * k, 8 * k);
      ctx.restore();
      continue;
    }
    const top = sp.y - 64 * k, base = sp.y - 22 * k, x = sp.x + 7 * k;
    const lean = f.flee ? 0.35 : 0;
    ctx.strokeStyle = '#3a2614'; ctx.lineWidth = 2 * k;
    ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x + lean * 30 * k, top); ctx.stroke();
    const cw = 22 * k, ch = 14 * k, tx = x + lean * 30 * k, ph = G.time * 3 + f.x;
    ctx.beginPath();
    ctx.moveTo(tx, top);
    for (let i = 1; i <= 6; i++) { const q = i / 6; ctx.lineTo(tx + q * cw, top + Math.sin(ph + q * 3) * 1.6 * k * q); }
    for (let i = 6; i >= 0; i--) { const q = i / 6; ctx.lineTo(tx + q * cw, top + ch + Math.sin(ph + q * 3) * 1.6 * k * q + (f.flee ? q * 4 * k : 0)); }
    ctx.closePath();
    ctx.fillStyle = (f.arms && f.arms.field) || f.color || '#7a2a24'; ctx.fill();
    // Gewählt (Befehle gehen an dieses Banner): heller Rand und ein Zeichen über der Stange
    if (f.sel) {
      ctx.save(); ctx.strokeStyle = '#ffe27a'; ctx.lineWidth = 3.2 * k; ctx.shadowColor = 'rgba(255,220,120,0.9)'; ctx.shadowBlur = 8 * k; ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#ffe27a'; ctx.beginPath(); ctx.moveTo(tx - 4 * k, top - 9 * k); ctx.lineTo(tx + 4 * k, top - 9 * k); ctx.lineTo(tx, top - 3 * k); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = f.side === 0 ? '#d8b54a' : 'rgba(30,18,10,0.9)'; ctx.lineWidth = 1.2 * k; ctx.stroke();
    if (f.traitor) {
      // Verräter: das Wappenbild gestürzt (Zeichen der Schande), darüber ein schwarzer Schrägbalken
      if (f.arms) { ctx.save(); ctx.translate(tx + cw * 0.5, top + ch * 0.52); ctx.rotate(Math.PI); try { drawCharge(ctx, f.arms, 0, 0, ch * 0.9); } catch (e) { /* Wappenbild fehlt */ } ctx.restore(); }
      // Tuch noch einmal als Umriss (drawCharge hat den Pfad ersetzt), nur darin den Balken zeichnen
      ctx.save(); ctx.beginPath(); ctx.moveTo(tx, top);
      for (let i = 1; i <= 6; i++) { const q = i / 6; ctx.lineTo(tx + q * cw, top + Math.sin(ph + q * 3) * 1.6 * k * q); }
      for (let i = 6; i >= 0; i--) { const q = i / 6; ctx.lineTo(tx + q * cw, top + ch + Math.sin(ph + q * 3) * 1.6 * k * q + (f.flee ? q * 4 * k : 0)); }
      ctx.closePath(); ctx.clip();
      ctx.strokeStyle = 'rgba(12,8,6,0.92)'; ctx.lineWidth = 4 * k;
      ctx.beginPath(); ctx.moveTo(tx + cw, top - 2 * k); ctx.lineTo(tx, top + ch + 4 * k); ctx.stroke();
      ctx.restore();
    } else if (f.arms) { try { drawCharge(ctx, f.arms, tx + cw * 0.5, top + ch * 0.52, ch * 0.9); } catch (e) { /* Wappenbild fehlt */ } }
    // Hornbläser im Banner: ein Horn hängt an der Stange unter dem Tuch
    if (f.horn) {
      const hx = x - 1 * k, hy = top + ch + 9 * k;
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(20,12,6,0.9)'; ctx.lineWidth = 4.4 * k;
      ctx.beginPath(); ctx.arc(hx + 5 * k, hy - 4 * k, 6 * k, 0.35 * Math.PI, 0.95 * Math.PI); ctx.stroke();
      ctx.strokeStyle = '#e6c25a'; ctx.lineWidth = 2.6 * k;
      ctx.beginPath(); ctx.arc(hx + 5 * k, hy - 4 * k, 6 * k, 0.35 * Math.PI, 0.95 * Math.PI); ctx.stroke();
      ctx.fillStyle = '#e6c25a'; ctx.beginPath(); ctx.ellipse(hx + 8.2 * k, hy + 1.4 * k, 2.1 * k, 1.5 * k, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    if (f.morale != null) {
      const bw = cw, by = top + ch + 4 * k, m = Math.max(0, Math.min(1, f.morale));
      ctx.fillStyle = 'rgba(20,12,6,0.8)'; ctx.fillRect(tx - 1, by - 1, bw + 2, 4 * k + 2);
      ctx.fillStyle = m > 0.5 ? '#7cc45a' : m > 0.3 ? '#e0b030' : '#d8503a'; ctx.fillRect(tx, by, bw * m, 4 * k);
    }
    if (f.label) {
      ctx.strokeStyle = 'rgba(20,10,5,0.85)'; ctx.lineWidth = 3; ctx.strokeText(f.label, tx + cw / 2, top - 4 * k);
      ctx.fillStyle = f.traitor ? '#ff7a5a' : '#f4e6c4'; ctx.fillText(f.label, tx + cw / 2, top - 4 * k);
    }
  }
  ctx.restore();
}

// Klick auf eine Fahne deiner Banner (main.js): Welches Banner ist gemeint?
export function bannerFlagAtScreen(px, py) {
  let best = null, bd = Infinity;
  const k = Math.max(0.7, Math.min(1.5, G.cam.zoom));
  for (const f of bannerFlags()) {
    if (!f.cmd || f.down) continue;
    const sp = toScreen(f.x, f.y, f.lift || 0), x0 = sp.x + 2 * k, x1 = sp.x + 34 * k, y0 = sp.y - 80 * k, y1 = sp.y - 20 * k;
    if (px < x0 || px > x1 || py < y0 || py > y1) continue;
    const d = Math.hypot(px - (sp.x + 18 * k), py - (sp.y - 56 * k));
    if (d < bd) { bd = d; best = f.id; }
  }
  return best;
}

// lift: Pixel über dem Boden (W2: Mann auf der Mauer)
function toScreen(x, y, lift = 0) {
  const { w, h } = G.view, cam = G.cam;
  return { x: (isoX(x, y) - cam.x) * cam.zoom + w / 2, y: (isoY(x, y) - zAt(x, y) - lift - cam.y) * cam.zoom + h / 2 };
}
const mauerLift = (u) => (u.mauer && u.mz > 0 ? u.mauer.lift * u.mz : 0);

let lastFrame = 0;
export function render() {
  const now = performance.now();
  const dt = Math.min(0.05, (now - (lastFrame || now)) / 1000);
  lastFrame = now;
  const { w, h, dpr } = G.view;
  const cam = G.cam;
  const z = cam.zoom;
  gpuPruefen();
  if (gpuK) gpuK.bildAnfang();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#1a2018';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  workSounds = [];
  if (!G.world || !G.s) return;
  ensureSprites();
  nah3dNeuesBild();
  if (cacheSeason !== lookKey()) { chunkCache.clear(); cacheSeason = lookKey(); minimapBase = null; }
  {
    // Schnee kommt oder geht (auch mitten in der Jahreszeit, oder beim Blick vom Norden in den warmen Süden): Burgen,
    // Häuser und Palisaden mit oder ohne Schnee neu bauen, sonst bleiben die Winterbilder stehen
    const look = `${objSeason()}|${treeSeason()}`;
    if (look !== partLook) { partLook = look; partCache.clear(); G.castleDirty = true; G.staticDirty = true; }
  }
  if (G.castleDirty) { castleParts = buildPlayerCastle(); G.castleDirty = false; }
  if (G.staticDirty) { staticParts = buildStaticParts(); indexStatic(); G.staticDirty = false; }
  lights = [];

  // Welt zeichnen (im Pixel- und Retro-Modus in halber Auflösung)
  let wc = ctx, ws = dpr;
  const mode = G.gfx || 'klar';
  const low = mode !== 'klar', retro = mode === 'retro';
  const rk = low ? retroScale() : 1;
  if (low) {
    const pw = Math.max(1, Math.ceil(w / rk)), ph = Math.max(1, Math.ceil(h / rk));
    if (!lowCv || lowCv.width !== pw || lowCv.height !== ph) { lowCv = makeCanvas(pw, ph); lowCtx = lowCv.getContext('2d', { willReadFrequently: true }); }
    wc = lowCtx; ws = 1 / rk;
    wc.setTransform(1, 0, 0, 1, 0, 0);
    wc.fillStyle = '#1a2018'; wc.fillRect(0, 0, pw, ph);
  }
  wc.setTransform(ws * z, 0, 0, ws * z, ws * (w / 2 - cam.x * z), ws * (h / 2 - cam.y * z));
  worldSS = ws * z; worldE = ws * (w / 2 - cam.x * z); worldF = ws * (h / 2 - cam.y * z);
  pcTick++;

  const c1 = screenToWorld(0, 0, cam, w, h), c2 = screenToWorld(w, 0, cam, w, h), c3 = screenToWorld(0, h, cam, w, h), c4 = screenToWorld(w, h, cam, w, h);
  const minX = Math.min(c1.x, c2.x, c3.x, c4.x) - 3, maxX = Math.max(c1.x, c2.x, c3.x, c4.x) + 6;
  const minY = Math.min(c1.y, c2.y, c3.y, c4.y) - 3, maxY = Math.max(c1.y, c2.y, c3.y, c4.y) + 7;
  const W = G.world, CN = W.CN;
  // Hohe Berge unterhalb des Bildes ragen ins Bild (Hochalpen): so viele Felder mehr nach vorn
  const vorn = W.hTop > HMAX + 16 ? Math.ceil((W.hTop + 22 - PAD_TOP) / 16) : 0;
  const cx0 = Math.max(0, Math.floor(minX / CHUNK)), cx1 = Math.min(CN - 1, Math.floor((maxX + vorn) / CHUNK));
  const cy0 = Math.max(0, Math.floor(minY / CHUNK)), cy1 = Math.min(CN - 1, Math.floor((maxY + vorn) / CHUNK));
  const isoL = cam.x - w / 2 / z - 80, isoR = cam.x + w / 2 / z + 80, isoT = cam.y - h / 2 / z - 140, isoB = cam.y + h / 2 / z + 120;

  const cs = low ? 1 : Math.max(1, Math.min(3, Math.ceil(z * dpr - 0.15)));
  cacheOn = low || z * dpr <= 2.6;
  // Weit draußen halten die Zwischenbilder nur die halbe oder viertel Größe (nie kleiner als gezeigt)
  const zs = z * dpr;
  cacheScale = low ? 1 : zs <= 0.25 ? 0.25 : zs <= 0.5 ? 0.5 : Math.max(1, Math.min(2, Math.ceil(zs - 0.15)));
  // Platz für alles, was im letzten Bild zu sehen war, plus Reserve (kein ständiges Neuzeichnen)
  cacheMax = Math.max(Math.floor(300 / (cacheScale * cacheScale)), Math.ceil(cacheUsed * 1.3) + 20);
  cacheUsed = 0;
  let nVis = 0;
  const glv = low ? 0 : z * dpr < 0.31 ? 2 : z * dpr < 0.62 ? 1 : 0;
  // Nur Kacheln im Bild malen und bauen: Das Rechteck der Kachelnummern deckt in der Schrägsicht rund doppelt so viel
  // Fläche ab, wie zu sehen ist (Lage wie in renderChunk)
  const chW = CHUNK * TW;
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    const gx = isoX(cx * CHUNK, cy * CHUNK + CHUNK);
    if (gx > isoR || gx + chW < isoL) continue;
    const pad = chunkPad(W, cx, cy), gy = isoY(cx * CHUNK, cy * CHUNK) - pad;
    if (gy > isoB || gy + CHUNK * TH + pad + 4 < isoT) continue;
    const ch = glv ? getChunkLod(cx, cy, glv) : getChunk(cx, cy, cs);
    nVis++;
    wc.drawImage(ch.cvs, ch.x, ch.y, ch.w, ch.h);
  }
  chunksVisible = nVis;
  drawSlab(wc, minX, maxX, minY, maxY);
  drawWaterShimmer(wc, minX, maxX, minY, maxY);
  // Erde um die Häuser (Bodenanschluss), unter allem anderen
  const sgView = staticIn(minX, maxX, minY, maxY, 4);
  for (const fach of sgView) for (const part of fach) { const b = part.b; if (b && b.kind === 'house' && !(b.cons < 1) && b.x >= minX && b.x <= maxX && b.y >= minY && b.y <= maxY) drawHouseGround(wc, b); }

  // Wegmarken
  const p = G.s.player;
  setSeeThru(W);
  if (p.path && p.path.length) {
    wc.fillStyle = 'rgba(255,230,150,0.6)';
    for (let k = p.pathI; k < p.path.length; k++) { const q = p.path[k]; wc.beginPath(); wc.ellipse(isoX(q.x, q.y), isoY(q.x, q.y) - zAt(q.x, q.y), 2.5, 1.3, 0, 0, Math.PI * 2); wc.fill(); }
  }
  if (G.clickMarker) {
    const m = G.clickMarker;
    m.t += dt;
    if (m.t > 0.8) G.clickMarker = null;
    else {
      wc.strokeStyle = `rgba(255,220,120,${1 - m.t / 0.8})`; wc.lineWidth = 1.5;
      wc.beginPath(); wc.ellipse(isoX(m.x, m.y), isoY(m.x, m.y) - zAt(m.x, m.y), 6 + m.t * 14, 3 + m.t * 7, 0, 0, Math.PI * 2); wc.stroke();
    }
  }

  // Objekte sammeln und nach Tiefe sortieren
  const objs = [];
  const inView = (x, y) => x >= minX && x <= maxX && y >= minY && y <= maxY;
  const lists = tourneyLayout(), listsCore = lists && tourneyCore(lists.lx, lists.ly, lists.knights.length);
  const gallows = [];
  for (const s of W.sites) {
    if (s.x < minX - 24 || s.x > maxX + 24 || s.y < minY - 24 || s.y > maxY + 24) continue;
    const g = gallowsFor(s);
    if (g && inView(g.x, g.y)) gallows.push(g);
  }
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
    for (const o of chunkObjs(W, cy * CN + cx)) {
      const ix = isoX(o.x, o.y);
      if (ix < isoL || ix > isoR) continue;
      if (listsCore && Math.abs(o.x - lists.lx) < 11 && Math.abs(o.y - lists.ly) < 5 && listsCore.some((q) => o.x > q.x0 && o.x < q.x1 && o.y > q.y0 && o.y < q.y1)) continue;
      if (gallows.length && gallows.some((g) => Math.abs(o.x - g.x) < 2 && Math.abs(o.y - g.y) < 2.2)) continue;
      if (o.kind === 'mauer') objs.push({ d: o.x + o.y, z: groundZ(W, o.x, o.y), f: (c) => drawWallRuin(c, o) });
      else if (o.kind === 'feld') { if (ART.feld_brach_x) objs.push({ d: o.x + o.y - 0.15, z: groundZ(W, o.x, o.y), f: (c) => drawFieldObj(c, o) }); }
      else objs.push({ d: o.x + o.y, z: 0, f: (c) => drawTreeObj(c, o), box: o.box || (o.box = [o.x - 0.25, o.x + 0.25, o.y - 0.25, o.y + 0.25]) });
    }
  }
  for (const fach of sgView) for (const part of fach) if (inView(part.x, part.y)) objs.push(part);
  // Handelskoggen auf See und deine eigene Kogge am Liegeplatz (nordsee.js)
  updateSeaCogs(dt);
  for (const k of seaCogs()) if (k.x != null && inView(k.x, k.y)) objs.push({ d: k.x + k.y, z: 0, f: (c) => { c.globalAlpha = Math.max(0, k.alpha); drawShip(c, k); c.globalAlpha = 1; } });
  // Flusskähne auf den großen Flüssen (fluss.js)
  updateRiverBarges(dt);
  for (const k of riverBarges()) if (k.alpha > 0.02 && inView(k.x, k.y)) objs.push({ d: k.x + k.y, z: 0, f: (c) => { c.globalAlpha = Math.max(0, k.alpha); drawShip(c, k); c.globalAlpha = 1; } });
  const ownK = ownKoggeSpot();
  if (ownK && inView(ownK.x, ownK.y)) objs.push({ d: ownK.x + ownK.y, z: 0, f: (c) => drawShip(c, { ...ownK, color: playerColor() }) });
  // Deine Flotte und die der Mitspieler (flotte.js): auf See in Kolonne, sonst im Hafen oder vor der Küste
  for (const k of flotteBilder()) if (inView(k.x, k.y)) objs.push({ d: k.x + k.y, z: 0, f: (c) => drawShip(c, k) });
  if (G.siege) {
    const sg = G.siege;
    if (sg.stage !== 'anmarsch') {
      for (const t of sg.tents) if (inView(t.x, t.y)) objs.push({ d: t.x + t.y, z: zAt(t.x, t.y), f: (c) => drawTent(c, { x: t.x, y: t.y, wx: 0.9, wy: 0.9, color: armyColor(sg.army) }) });
      // Bliden: so viele, wie gebaut sind (ohne Belagerungsbuch, etwa im alten Ablauf, eine)
      const tres = sg.tres || [sg.tre], nb = sg.L ? (sg.L.inKeep ? 0 : Math.min(3, sg.L.works.blide || 0)) : 1;
      for (let k = 0; k < Math.min(nb, tres.length); k++) { const tr = tres[k]; if (inView(tr.x, tr.y)) objs.push({ d: tr.x + tr.y, z: zAt(tr.x, tr.y), f: (c) => drawTrebuchet(c, tr, sg.site) }); }
      if (sg.L) for (const o of siegeWorkParts(sg)) if (inView(o.x, o.y)) objs.push(o);
    }
    for (const sh of sg.shots) objs.push({ d: 1e6, z: 0, f: (c) => drawSiegeShot(c, sh) });
  }
  // Lagerplatz vor feindlichen Burgen (W3, main.js): Pflock mit Wimpel in deiner Farbe und ein Steinkreis
  for (const m of G.lagerMarken || []) if (inView(m.x, m.y)) objs.push({ d: m.x + m.y, z: zAt(m.x, m.y), f: (c) => drawLagerMarke(c, m) });
  for (const part of tourneyParts()) if (inView(part.x, part.y)) objs.push(part);
  // Zunftschilder deiner Betriebe (betriebe.js)
  for (const sc of betriebSchilder()) if (inView(sc.x, sc.y)) objs.push({ d: sc.x + sc.y + 0.6, z: zAt(sc.x, sc.y), f: (c) => drawBetriebSchild(c, sc) });
  // Meister, Gesellen und Lehrlinge deiner Betriebe bei der Arbeit (W8)
  for (const w of werkLeute()) if (inView(w.x, w.y)) objs.push({ d: w.x + w.y, z: zAt(w.x, w.y), f: (c) => drawWorker(c, w.x, w.y, w.tool, w.ph, w.o) });
  for (const part of siegeGateParts()) if (inView(part.x, part.y)) objs.push(part);
  // Zollstellen: Häuschen, Schranke, zwei Wachen (wirtschaft.js)
  for (const t of tollStations()) if (inView(t.x, t.y)) objs.push(...tollParts(t));
  // Straßenbautrupps (strassen.js)
  for (const b of bautruppen()) if (inView(b.x, b.y)) objs.push(...bautruppParts(b));
  for (const s of W.sites) if (s.type === 'einsiedelei' && inView(s.x, s.y)) objs.push({ d: s.x + s.y + 3, z: zAt(s.x, s.y), f: (c) => drawMysticGlow(c, s) });
  for (const g of gallows) objs.push({ d: g.x + g.y, z: zAt(g.x, g.y), f: (c) => drawGallows(c, g, G.exec && G.exec.g === g && G.exec.hanged) });
  for (const f of G.fx) {
    if (f.kind === 'pferd' && inView(f.x, f.y)) objs.push({ d: f.x + f.y + 0.1, z: zAt(f.x, f.y), f: (c) => drawLooseHorse(c, f) });
    else if (f.kind === 'splitter') objs.push({ d: f.stueck && f.t > f.land ? f.x + f.y + (f.vx + f.vy) * f.land : 1e6, z: zAt(f.x, f.y), f: (c) => drawSplinter(c, f) });
    else if (f.kind === 'treffer' && inView(f.x, f.y)) objs.push({ d: f.x + f.y + (f.art === 'staub' ? -0.2 : 0.12), z: zAt(f.x, f.y), f: (c) => drawHitFx(c, f) });
  }
  for (const g of funeralProps()) if (inView(g.x, g.y)) objs.push({ d: g.x + g.y - 0.4, z: zAt(g.x, g.y), f: (c) => drawOpenGrave(c, g) });
  const vuGrab = vuOffenesGrab();
  if (vuGrab && inView(vuGrab.x, vuGrab.y)) objs.push({ d: vuGrab.x + vuGrab.y - 0.4, z: zAt(vuGrab.x, vuGrab.y), f: (c) => drawOpenGrave(c, vuGrab) });
  for (const f of G.fx) if (f.kind === 'staub' && inView(f.x, f.y)) objs.push({ d: f.x + f.y + 1, z: zAt(f.x, f.y), f: (c) => { const k = f.t / f.dur, [px, py] = P(f.x, f.y, 10); c.globalAlpha = Math.max(0, 0.7 * (1 - k)); c.fillStyle = f.col || '#8a7a66'; c.beginPath(); c.arc(px, py - k * 14, 8 + k * 22, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; } });
  for (const part of castleParts) if (inView(part.x, part.y)) objs.push(part);
  let nFig = 0;
  for (const u of G.units) {
    if (u.hidden || (u.dead && u.kind !== 'player') || !inView(u.x, u.y)) continue;
    nFig++;
    // W2: Auf Mauer oder Turm (banner.js mauerTick): um die Höhe des Wehrgangs angehoben. Auf der vorderen Mauer vor
    // dem Mauerteil einsortiert, so verdecken die Zinnen (Stämme) die Beine; hinten und auf Türmen danach
    const mp = u.mauer && u.mz > 0 ? u.mauer : null;
    if (mp) { const lz = mp.lift * u.mz; objs.push({ d: mp.vorn ? mp.d - 0.02 : mp.d + 0.05, z: 0, f: (c) => drawFigure(c, u, isoX(u.x, u.y), isoY(u.x, u.y) - zAt(u.x, u.y) - lz, true) }); continue; }
    objs.push({ d: u.x + u.y + 0.05, z: 0, f: (c) => drawFigure(c, u, isoX(u.x, u.y), isoY(u.x, u.y) - zAt(u.x, u.y), true), box: [u.x - 0.15, u.x + 0.15, u.y - 0.15, u.y + 0.15] });
  }
  // Eigene Karren und Wagen hinter dem Zug (fuhrpark.js)
  for (const u of fuhrZug()) {
    if (!inView(u.x, u.y)) continue;
    objs.push({ d: u.x + u.y + 0.05, z: 0, f: (c) => drawFigure(c, u, isoX(u.x, u.y), isoY(u.x, u.y) - zAt(u.x, u.y), true), box: [u.x - 0.3, u.x + 0.3, u.y - 0.3, u.y + 0.3] });
  }
  // Helden der Mitspieler (mp.js)
  for (const u of G.remoteUnits || []) {
    if (u.hidden || u.dead || !inView(u.x, u.y)) continue;
    objs.push({ d: u.x + u.y + 0.05, z: 0, f: (c) => drawFigure(c, u, isoX(u.x, u.y), isoY(u.x, u.y) - zAt(u.x, u.y)), box: [u.x - 0.15, u.x + 0.15, u.y - 0.15, u.y + 0.15] });
  }
  const night = darkness() > 0.4;
  for (const a of G.animals || []) {
    if (!inView(a.x, a.y) || (night && a.kind === 'huhn')) continue;
    objs.push({ d: a.x + a.y, z: 0, box: [a.x - 0.2, a.x + 0.2, a.y - 0.2, a.y + 0.2], f: (c) => { const ax = isoX(a.x, a.y), ay = isoY(a.x, a.y) - zAt(a.x, a.y); if (G.s.player.huntTarget === a || G.s.player.attackTarget === a) { c.strokeStyle = 'rgba(255,120,80,0.9)'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(ax, ay, 11, 4.5, 0, 0, Math.PI * 2); c.stroke(); } drawAnimal(c, a, ax, ay); } });
  }
  for (const f of G.fx) if (f.kind === 'kadaver' && inView(f.x, f.y)) objs.push({ d: f.x + f.y - 0.3, z: 0, f: (c) => drawCarcass(c, f, isoX(f.x, f.y), isoY(f.x, f.y) - zAt(f.x, f.y)) });
  for (const f of G.fx) if (f.kind === 'corpse' && inView(f.x, f.y)) objs.push({ d: f.x + f.y - 0.3, z: 0, f: (c) => drawCorpse(c, f, isoX(f.x, f.y), isoY(f.x, f.y) - zAt(f.x, f.y)) });
  for (const f of G.fx) if (f.kind === 'rupfung' && inView(f.x, f.y)) objs.push({ d: f.x + f.y - 0.4, z: 0, f: (c) => drawRupfung(c, f, isoX(f.x, f.y), isoY(f.x, f.y) - zAt(f.x, f.y)) });
  const greifHoch = [];
  for (const b of greifvoegel()) {
    if (!inView(b.x, b.y)) continue;
    // Im Baum sitzend gleich nach dem Baum gezeichnet, am Boden und knapp darüber wie ein Tier; hoch Fliegende zuletzt
    if (b.zustand === 'sitzt' && b.baum) objs.push({ d: b.baum.x + b.baum.y + 0.02, z: 0, f: (c) => drawGreif(c, b, isoX(b.x, b.y) - 3, isoY(b.x, b.y) - zAt(b.x, b.y), b.h) });
    else if (b.h < 14) objs.push({ d: b.x + b.y + 0.05, z: 0, f: (c) => { const gx = isoX(b.x, b.y), gy = isoY(b.x, b.y) - zAt(b.x, b.y); if (b.h > 0.5) drawGreifSchatten(c, b, gx, gy); drawGreif(c, b, gx, gy, b.h); } });
    else greifHoch.push(b);
  }
  renderStats.figs = nFig; renderStats.objs = objs.length;
  for (const o of sortObjects(objs)) { baseZ = o.z || 0; o.f(wc); }
  baseZ = 0;

  for (const fach of sgView) for (const part of fach) if (part.b && part.b.smoke && inView(part.x, part.y)) smokeEmit(part.b.smoke[0], part.b.smoke[1], 0.04);
  drawSmoke(wc, dt);
  for (const b of greifHoch) { const gx = isoX(b.x, b.y), gy = isoY(b.x, b.y) - zAt(b.x, b.y); drawGreifSchatten(wc, b, gx, gy); drawGreif(wc, b, gx, gy, b.h); }

  // Geschosse
  for (const pr of G.projectiles) {
    const k = pr.t / pr.dur;
    const x = pr.x + (pr.tx - pr.x) * k, y = pr.y + (pr.ty - pr.y) * k;
    const d = Math.hypot(pr.tx - pr.x, pr.ty - pr.y);
    // Indirektes Feuer (units.js, ohne Sichtlinie) steigt in einem hohen Bogen über Mauer oder Dach
    const zz = 14 + (pr.z0 || 0) * (1 - k) + Math.sin(k * Math.PI) * d * (pr.ind ? 9 : pr.bolt ? 1.5 : pr.pk === 'speer' || pr.pk === 'rohr' ? 2.6 : pr.pk === 'stein' ? 2.2 : 4) + zAt(x, y);
    const sx = isoX(x, y), sy = isoY(x, y) - zz;
    const dx = isoX(pr.tx, pr.ty) - isoX(pr.x, pr.y), dy = isoY(pr.tx, pr.ty) - isoY(pr.x, pr.y);
    const l = Math.hypot(dx, dy) || 1;
    if (pr.pk === 'stein') {
      // Schleuderstein: kleiner grauer Kiesel
      wc.fillStyle = '#6e6a62'; wc.beginPath(); wc.arc(sx, sy, 1.3, 0, Math.PI * 2); wc.fill();
      continue;
    }
    // Pfeil 0,75 m, Wurfspeer 1,4 m mit Eisenspitze, Rohrspeer der Reiterspiele (reiterspiele.js) stumpf und hell;
    // der Bogen der Flugbahn kippt Spitze und Ende
    const sp = pr.pk === 'speer' || pr.pk === 'rohr';
    const len = sp ? 18 : 7, tilt = (k - 0.5) * (sp ? 7 : pr.ind ? 10 : 4);
    const ex = sx - (dx / l) * len, ey = sy - (dy / l) * len + tilt;
    wc.strokeStyle = pr.pk === 'rohr' ? '#c2a86e' : pr.pk === 'speer' ? '#6b4a2a' : '#3a2a1a'; wc.lineWidth = sp ? 1.3 : 1.4;
    wc.beginPath(); wc.moveTo(ex, ey); wc.lineTo(sx, sy); wc.stroke();
    if (pr.pk === 'speer') { wc.strokeStyle = '#a9adb2'; wc.lineWidth = 1.6; wc.beginPath(); wc.moveTo(sx - (sx - ex) * 0.16, sy - (sy - ey) * 0.16); wc.lineTo(sx, sy); wc.stroke(); }
  }

  // Retro-Modus: Nacht und Schnee noch in die Pixelebene, dann Palette und Dithering
  if (retro) {
    wc.setTransform(ws, 0, 0, ws, 0, 0);
    quantizeRetro(wc, lowCv.width, lowCv.height);
  }
  if (low) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(lowCv, 0, 0, lowCv.width * rk * dpr, lowCv.height * rk * dpr);
    ctx.imageSmoothingEnabled = true;
  }

  // Ab hier Bildschirmkoordinaten
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.font = 'bold 13px "Alegreya Sans", sans-serif';
  ctx.textAlign = 'center';
  // Trefferzahlen (12, 12!) nur, wenn in den Optionen eingeschaltet; Rufe wie „Ansturm!“ oder „Schild“ bleiben
  const nums = showHitNumbers();
  for (const f of G.fx) {
    if (f.kind !== 'text') continue;
    if (f.t < 0) continue;
    if (!nums && /^\d+!?$/.test(f.text)) continue;
    const sp = toScreen(f.x, f.y);
    // Große Rufe (Verrat, Entsatz): größer und langsamer steigend
    if (f.big) {
      const y = sp.y - (46 + f.t * 10) * z;
      ctx.font = 'bold 20px "Alegreya Sans", sans-serif'; ctx.globalAlpha = Math.max(0, Math.min(1, (f.dur - f.t) / 1.2));
      ctx.strokeStyle = 'rgba(20,10,5,0.9)'; ctx.lineWidth = 4; ctx.strokeText(f.text, sp.x, y);
      ctx.fillStyle = f.color; ctx.fillText(f.text, sp.x, y);
      ctx.font = 'bold 13px "Alegreya Sans", sans-serif';
      continue;
    }
    const y = sp.y - (34 + f.t * 26) * z;
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.dur);
    // Gemaltes Zeichen (halten, angriff, heilung) statt Schriftzeichen, sobald das Bild geladen ist
    const sb = f.sym && fxSymBild(f.sym);
    if (sb) { ctx.drawImage(sb, sp.x - 12, y - 19, 24, 24); continue; }
    ctx.strokeStyle = 'rgba(20,10,5,0.85)'; ctx.lineWidth = 3; ctx.strokeText(f.text, sp.x, y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, sp.x, y);
  }
  ctx.globalAlpha = 1;
  drawBannerFlags(ctx, z);

  // Tag und Nacht: sanft über das fertige Bild, in allen Grafikstufen gleich gut lesbar
  drawDayNight(ctx, w, h, p, cam, z);
  drawWeather(ctx, w, h, dt);

  drawSpeech(ctx, z, inView);
  if (G.tour && G.tour.aim) drawAimBar(ctx, w, h, G.tour.aim);
  // Sehenswürdigkeiten
  ctx.textAlign = 'center';
  for (const p of W.pois || []) {
    if (p.kind === 'wall' || !inView(p.x, p.y)) continue;
    const sp = toScreen(p.x, p.y);
    ctx.font = `italic 600 ${Math.round(12 + z * 2)}px "IM Fell English SC", Georgia, serif`;
    const yy = sp.y - 46 * z, tw = ctx.measureText(p.name).width;
    ctx.fillStyle = 'rgba(28,20,14,0.62)'; ctx.fillRect(sp.x - tw / 2 - 8, yy - 13, tw + 16, 18);
    ctx.fillStyle = '#e8dcb8'; ctx.fillText(p.name, sp.x, yy);
  }
  // Ortsnamen
  ctx.textAlign = 'center';
  for (const s of W.sites) {
    if (!inView(s.x, s.y)) continue;
    const sp = toScreen(s.x, s.y);
    const yy = sp.y - (s.type === 'spieler' || s.type === 'burg' ? 125 : 72) * z;
    ctx.font = `600 ${Math.round(13 + z * 2)}px "IM Fell English SC", Georgia, serif`;
    const label = abandonedId(s.id) ? `${s.name} · verlassen` : s.name;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(28,20,14,0.72)';
    ctx.fillRect(sp.x - tw / 2 - 10, yy - 14, tw + 20, 20);
    ctx.fillStyle = siteColor(s) || '#d6ad4c';
    ctx.fillRect(sp.x - tw / 2 - 10, yy + 5, tw + 20, 2);
    ctx.fillStyle = '#f3ead2';
    ctx.fillText(label, sp.x, yy);
  }
  if (G.hover && !G.hover.dead) {
    const u = G.hover;
    const sp = toScreen(u.x, u.y);
    ctx.font = '600 12px "Alegreya Sans", sans-serif';
    const label = `${u.name}${u.kind !== 'peasant' ? ` · Stufe ${u.level}` : u.role === 'bettler' ? ' · Klick: Almosen geben' : u.condemned ? ' · Klick: befreien' : ''}`;
    const tw = ctx.measureText(label).width;
    const yy = sp.y - (u.mounted ? 56 : 44) * FIG * z;
    ctx.fillStyle = 'rgba(28,20,14,0.82)'; ctx.fillRect(sp.x - tw / 2 - 6, yy - 12, tw + 12, 17);
    ctx.fillStyle = u.group && (u.group.engaged || u.group.provoked) ? '#ff9a80' : '#f3ead2';
    ctx.fillText(label, sp.x, yy);
  } else if (G.hoverAnimal && !G.hoverAnimal.dead) {
    const a = G.hoverAnimal;
    const sp = toScreen(a.x, a.y);
    ctx.font = '600 12px "Alegreya Sans", sans-serif';
    const label = G.animalTitle ? G.animalTitle(a) : a.kind;
    const tw = ctx.measureText(label).width;
    const yy = sp.y - 26 * z;
    ctx.fillStyle = 'rgba(28,20,14,0.84)'; ctx.fillRect(sp.x - tw / 2 - 6, yy - 12, tw + 12, 17);
    ctx.fillStyle = '#f3ead2'; ctx.fillText(label, sp.x, yy);
  } else if (G.hoverBuilding) {
    const a = G.hoverBuilding;
    const sp = toScreen(a.x, a.y);
    ctx.font = '600 13px "Alegreya Sans", sans-serif';
    const tw = ctx.measureText(a.label).width;
    const yy = sp.y - (a.h + 22) * z;
    ctx.fillStyle = 'rgba(28,20,14,0.86)'; ctx.fillRect(sp.x - tw / 2 - 7, yy - 13, tw + 14, 19);
    ctx.strokeStyle = 'rgba(214,173,76,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(sp.x - tw / 2 - 7, yy - 13, tw + 14, 19);
    ctx.fillStyle = '#f3ead2';
    ctx.fillText(a.label, sp.x, yy);
  }
  drawEventPointers(ctx, w, h);
  drawCelebration(ctx, dt);
  drawCompass(ctx, w, h);
  if (gpuK) gpuK.flush();
}

function drawCompass(c, w, h) {
  const cx = w - 46, cy = h - (w < 720 ? 128 : 96), r = 22;
  c.save();
  c.translate(cx, cy);
  c.fillStyle = 'rgba(28,20,14,0.62)';
  c.beginPath(); c.arc(0, 0, r + 9, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(214,173,76,0.75)'; c.lineWidth = 1.2;
  c.beginPath(); c.arc(0, 0, r + 6, 0, Math.PI * 2); c.stroke();
  // Richtungen im Bild: Norden ist Kachel -y, Osten +x
  const dir = (dx, dy) => { const sx = (dx - dy) * HW, sy = (dx + dy) * HH, l = Math.hypot(sx, sy); return [sx / l, sy / l]; };
  const pts = [['N', dir(0, -1), '#e8c35a'], ['O', dir(1, 0), '#e9dfc6'], ['S', dir(0, 1), '#e9dfc6'], ['W', dir(-1, 0), '#e9dfc6']];
  for (const [label, [ux, uy], col] of pts) {
    const vx = -uy, vy = ux;
    c.fillStyle = label === 'N' ? '#c9483a' : 'rgba(233,223,198,0.85)';
    c.beginPath(); c.moveTo(ux * r, uy * r); c.lineTo(vx * 4, vy * 4); c.lineTo(-vx * 4, -vy * 4); c.closePath(); c.fill();
    c.font = `700 ${label === 'N' ? 13 : 10}px "IM Fell English SC", Georgia, serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = col;
    c.fillText(label, ux * (r + 15), uy * (r + 15));
  }
  // Wind: hellblauer Pfeil dorthin, wohin er weht, je länger, desto stärker; bei Flaute nur ein Ring
  const wd = windNow();
  if (wd.str >= 0.08) {
    const [ux, uy] = dir(Math.cos(wd.dir), Math.sin(wd.dir)), L = 7 + 14 * Math.min(1, wd.str), vx = -uy, vy = ux;
    c.strokeStyle = 'rgba(150,200,236,0.95)'; c.fillStyle = 'rgba(150,200,236,0.95)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-ux * L, -uy * L); c.lineTo(ux * (L - 5), uy * (L - 5)); c.stroke();
    c.beginPath(); c.moveTo(ux * L, uy * L); c.lineTo(ux * (L - 7) + vx * 4, uy * (L - 7) + vy * 4); c.lineTo(ux * (L - 7) - vx * 4, uy * (L - 7) - vy * 4); c.closePath(); c.fill();
    // Federn am Schaft: eine je Windstufe
    const n = wd.str < 0.3 ? 1 : wd.str < 0.55 ? 2 : wd.str < 0.8 ? 3 : 4;
    c.lineWidth = 1.4;
    for (let k = 0; k < n; k++) { const t = -L + 2 + k * 3.2; c.beginPath(); c.moveTo(ux * t, uy * t); c.lineTo(ux * (t - 3) + vx * 5, uy * (t - 3) + vy * 5); c.stroke(); }
  } else {
    c.strokeStyle = 'rgba(150,200,236,0.7)'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(0, 0, 7, 0, Math.PI * 2); c.stroke();
  }
  c.fillStyle = '#d6ad4c'; c.beginPath(); c.arc(0, 0, 2.5, 0, Math.PI * 2); c.fill();
  c.restore();
  c.textBaseline = 'alphabetic';
  compassTip = { x: cx, y: cy, r: r + 9, text: wd.str < 0.08 ? 'Flaute' : `${windName(wd.dir)}, ${windStufe(wd.str)}` };
}
// Für den Hinweis beim Darüberfahren (ui.js): Lage des Kompasses und der Wind in Worten
let compassTip = null;
export function compassHover(mx, my) { return compassTip && Math.hypot(mx - compassTip.x, my - compassTip.y) <= compassTip.r ? compassTip.text : null; }

// ---------------------------------------------------------------- Minikarte
const MINI_COL = [
  ['#3e7393', '#6f9b45', '#3f6a2c', '#8c9259', '#b39a6e', '#a8b85a', '#8a6a42', '#cdbd8c'],
  ['#3b7090', '#7d9d3f', '#3d6429', '#979159', '#b39a6e', '#d4b64f', '#8a6a42', '#d5c493'],
  ['#3a6683', '#8e9045', '#6a5a2c', '#918259', '#a88d66', '#9e7c3d', '#8a6a42', '#c4b083'],
  ['#8fb0c2', '#dfe6e6', '#a9b8b5', '#c9cfcb', '#a49d90', '#d8dddc', '#8a6a42', '#dadcd6'],
  ['#3a6680', '#7f8a50', '#5c5a36', '#8a8660', '#9e8662', '#8a6e48', '#8a6a42', '#c4b48a'],
];

const ICE_MINI = [198, 216, 226];
// Klimazonen auf der Karte (src/boden.js): Gras, Wald, Hügel je look 0 … 4 (Schnee: null, dann wie im Grünland;
// im warmen Süden gibt es keinen Schnee, dort gilt der kahle Winter)
const MINI_ZONE = {
  trocken: [['#94954c', '#4f6232', '#a59a6a'], ['#b8a05c', '#5a6436', '#b0a275'], ['#a68c52', '#5c5a34', '#a6966c'], null, ['#8f9355', '#506034', '#a09670']],
  steppe: [['#8aa24a', '#3f6a2c', '#8c9259'], ['#c0ac66', '#4a6430', '#a89a62'], ['#a08a5a', '#6a5a2c', '#918259'], null, ['#97895e', '#5c5a36', '#8a8660']],
  moor: [['#77804a', '#3f6a2c', '#7c6a4c'], ['#7e7d48', '#3d6429', '#7e6a4e'], ['#86663e', '#6a5a2c', '#7a5a44'], null, ['#7a6c4a', '#5c5a36', '#776650']],
};
// Auf der großen Karte ein Bildpunkt je S × S Felder, das Bild bleibt höchstens gut 3000 Punkte breit
// (bei 12256 Feldern ein Punkt je 4 × 4, sonst wäre es 12256 Punkte breit, 600 MB)
// Farben von Gras, Wald und Hügeln nach den Anteilen der Klimazonen um (x, y): z.at(x, y) füllt z.mix[1..3]
function miniZonen(look, cols) {
  const W = G.world;
  const zc = {};
  for (const z of Object.keys(MINI_ZONE)) zc[z] = (MINI_ZONE[z][look] || MINI_ZONE[z][4]).map(rgbOfHex);
  const mix = [null, cols[T.GRASS].slice(), cols[T.FOREST].slice(), cols[T.HILLS].slice()];
  const at = (x, y) => {
    const a = bodenAnteile(W, x, y), warm = a.trocken > 0.5;
    for (let q = 1; q <= 3; q++) {
      const t = q === 1 ? T.GRASS : q === 2 ? T.FOREST : T.HILLS;
      let c = look === 3 && warm ? MINI_COL[4][t] ? rgbOfHex(MINI_COL[4][t]) : cols[t] : cols[t];
      for (const z of ['steppe', 'moor', 'trocken']) {
        const w = Math.min(1, a[z]);
        if (w < 0.01 || (look === 3 && z !== 'trocken')) continue;
        const k = zc[z][q - 1];
        c = [c[0] + (k[0] - c[0]) * w, c[1] + (k[1] - c[1]) * w, c[2] + (k[2] - c[2]) * w];
      }
      mix[q] = c;
    }
  };
  return { mix, at };
}
// Grundfarbe eines Feldes (k = Index) und Helligkeit nach dem Hang
function miniFeld(W, k, i, j, mix, cols) {
  const t = W.tiles[k];
  let f = 1;
  if (t === T.WATER) f = W.sea[k] ? 0.86 : 1.08;
  else f = 1 + Math.max(-0.28, Math.min(0.26, (W.vh[j * W.M + i] - W.vh[(j + 1) * W.M + i + 1]) / 14));
  // Zugefrorene Flüsse und Seen hell wie Eis
  const col = t === T.WATER && W.frozen && !W.sea[k] ? ICE_MINI : t === T.GRASS ? mix[1] : t === T.FOREST ? mix[2] : t === T.HILLS ? (felsTile(W, k) ? (W.elev[k] > FIRN_E8 ? MINI_FIRN : MINI_FELS) : mix[3]) : cols[t];
  return { t, f, col };
}
// Fels der Hochalpen (world.js markHighAlps, wallStatic Bit 2): grau, oben Firn
const MINI_FELS = [158, 152, 142], MINI_FIRN = [232, 236, 240], FIRN_E8 = 128;
function felsTile(W, k) { return W.wallStatic && (W.wallStatic[k] & 2); }
function buildMinimap() {
  const W = G.world, N = W.N, S = Math.max(1, Math.ceil(N / 3100)), n = Math.ceil(N / S);
  const cv = makeCanvas(n, n);
  const g = cv.getContext('2d');
  const img = g.createImageData(n, n);
  const look = lookSeason();
  const cols = MINI_COL[look].map(rgbOfHex);
  const z = miniZonen(look, cols);
  for (let jj = 0; jj < n; jj++) for (let ii = 0; ii < n; ii++) {
    const i = Math.min(N - 1, ii * S), j = Math.min(N - 1, jj * S);
    // Farben der Klimazonen alle 4 Bildpunkte neu, die Anteile ändern sich langsam
    if ((ii & 3) === 0) z.at(i, j);
    // Wasser schlägt durch, damit schmale Flüsse auf der halben Auflösung nicht verschwinden
    let k = j * N + i;
    if (S > 1) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) { const kk = Math.min(N - 1, j + dy) * N + Math.min(N - 1, i + dx); if (W.tiles[kk] === T.WATER && !W.sea[kk]) { k = kk; break; } }
    const { f, col } = miniFeld(W, k, i, j, z.mix, cols), o = (jj * n + ii) * 4;
    img.data[o] = Math.min(255, col[0] * f); img.data[o + 1] = Math.min(255, col[1] * f); img.data[o + 2] = Math.min(255, col[2] * f); img.data[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  minimapBase = cv;
  minimapSeason = lookKey();
  miniGen++;
}

// ---------------------------------------------------------------- Nahkarte der Minikarte
// Ausschnitt um den Helden mit NAH_PX Bildpunkten je Feld: Bodenfarben wie auf der großen Karte, dazu Baumkronen im Wald,
// Furchen auf den Äckern, Mauern und die Dächer der Gebäude. Neu gezeichnet, wenn der Held sich dem Rand nähert, die
// Jahreszeit wechselt, Gebäude dazukommen und sonst alle 30 Sekunden (Brände, Ausbau).
const NAH_N = 208, NAH_PX = 3;
// Dachfarben wie die gemalten Häuser: Stroh, Ziegel, verwitterte Holzschindeln (grau), Schiefer
const NAH_DACH = { thatch: '#c4a55e', tile: '#a95c41', wood: '#857e72', slate: '#6f7882' };
const NAH_ART = { church: '#9a958b', landmark: '#9a958b', longhall: '#7d5d3e', klause: '#8c8576', stall: '#a07a48', tent: '#ddd3b4', halde: '#5d554b', stollen: '#5d554b' };
// Zertretene Erde um Häuser und auf den Plätzen (wie ORTSBODEN in der Spielansicht), im Winter liegt Schnee
const NAH_ERDE = ['#8d7c56', '#8a7650', '#7b6545', null, '#7b6545'];
function nahHash(x, y) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Aufbau in Schritten (nahSchritt: so viele Zeilen je Aufruf), damit das Reiten nicht ruckelt; die alte Nahkarte
// bleibt so lange stehen. Zwei Leinwände wechseln sich ab.
let nahLeinwand = 0;
const nahLeinwaende = [null, null];
function nahAufbau(cx, cy, key) {
  const W = G.world, N = W.N, M = W.M, P = NAH_PX, n = NAH_N * P, K = NAH_N;
  const x0 = Math.max(0, Math.min(N - K, Math.round(cx - K / 2))), y0 = Math.max(0, Math.min(N - K, Math.round(cy - K / 2)));
  // Die Leinwand, die gerade nicht gezeigt wird
  nahLeinwand = nahKarte && nahKarte.cv === nahLeinwaende[0] ? 1 : 0;
  const cv = nahLeinwaende[nahLeinwand] || (nahLeinwaende[nahLeinwand] = makeCanvas(n, n));
  const g = cv.getContext('2d');
  const img = g.createImageData(n, n), d = img.data;
  const look = lookSeason(), cols = MINI_COL[look].map(rgbOfHex), z = miniZonen(look, cols);
  const erde = NAH_ERDE[look] ? rgbOfHex(NAH_ERDE[look]) : null;
  const bld = W.buildings.filter((b) => b.x > x0 - 6 && b.y > y0 - 6 && b.x < x0 + K + 6 && b.y < y0 + K + 6);
  // Zertretener Boden je Feld (0..1): um jedes Haus nach außen auslaufend, auf den Plätzen der Orte und Höfe
  const tritt = new Float32Array(K * K);
  const fleck = (bx, by, hx, hy, r, max = 1) => {
    for (let j = Math.max(0, Math.floor(by - hy - r - y0)); j <= Math.min(K - 1, Math.ceil(by + hy + r - y0)); j++) {
      for (let i = Math.max(0, Math.floor(bx - hx - r - x0)); i <= Math.min(K - 1, Math.ceil(bx + hx + r - x0)); i++) {
        const dx = Math.max(0, Math.abs(x0 + i + 0.5 - bx) - hx), dy = Math.max(0, Math.abs(y0 + j + 0.5 - by) - hy);
        const w = Math.min(max, 1 - Math.hypot(dx, dy) / r);
        if (w > tritt[j * K + i]) tritt[j * K + i] = w;
      }
    }
  };
  if (erde) {
    for (const b of bld) if (b.kind !== 'ship' && b.kind !== 'prop' && b.kind !== 'fence' && b.prop !== 'obstgarten') fleck(b.x, b.y, (b.wx || 0.5) / 2, (b.wy || 0.5) / 2, 1.8);
    for (const st of W.sites) if (Math.abs(st.x - cx) < K && Math.abs(st.y - cy) < K) fleck(st.x, st.y, 0, 0, st.type === 'lager' ? 2.8 : Math.min(3.2, (st.clear || 2) * 0.5 + 0.8));
    for (const f of W.farms || []) if (Math.abs(f.x - cx) < K && Math.abs(f.y - cy) < K) fleck(f.x, f.y, 0, 0, 2.6);
  }
  // Helligkeit je Feld aus dem Hang (über drei Felder gemittelt, sonst flimmert das Relief), zwischen den Feldern
  // weich verlaufend
  const vh = (i, j) => W.vh[Math.max(0, Math.min(M - 1, j)) * M + Math.max(0, Math.min(M - 1, i))];
  const hell = new Float32Array((K + 1) * (K + 1));
  for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) {
    const tx = x0 + i, ty = y0 + j;
    hell[j * (K + 1) + i] = 1 + Math.max(-0.22, Math.min(0.22, (vh(tx - 1, ty - 1) - vh(tx + 2, ty + 2)) / 40));
  }
  let zeile = 0;
  const zeilen = (bis) => { for (let j = zeile; j < bis; j++) for (let i = 0; i < K; i++) {
    const tx = x0 + i, ty = y0 + j, k = ty * N + tx;
    if ((i & 3) === 0) z.at(tx, ty);
    const t = W.tiles[k];
    let { col } = miniFeld(W, k, Math.min(N - 2, tx), Math.min(N - 2, ty), z.mix, cols);
    // Hügel sind in der Nähe grün wie die Wiese, das Relief zeigt sie
    if (t === T.HILLS && !felsTile(W, k)) { const a = z.mix[1], h = z.mix[3]; col = [a[0] + (h[0] - a[0]) * 0.4, a[1] + (h[1] - a[1]) * 0.4, a[2] + (h[2] - a[2]) * 0.4]; }
    const wet = t === T.WATER, weg = t === T.ROAD || t === T.BRIDGE;
    const wt = erde && !wet && !weg ? tritt[j * K + i] : 0;
    const quer = ((tx >> 2) + (ty >> 2)) & 1;
    for (let sy = 0; sy < P; sy++) for (let sx = 0; sx < P; sx++) {
      const gx = tx * P + sx, gy = ty * P + sy, r = nahHash(gx, gy);
      // Helligkeit bilinear zwischen den Feldmitten
      const fx = (sx + 0.5) / P, fy = (sy + 0.5) / P;
      const h00 = hell[j * (K + 1) + i], h10 = hell[j * (K + 1) + i + 1], h01 = hell[(j + 1) * (K + 1) + i], h11 = hell[(j + 1) * (K + 1) + i + 1];
      let ff = wet ? (W.sea[k] ? 0.86 : 1.08) : (h00 * (1 - fx) + h10 * fx) * (1 - fy) + (h01 * (1 - fx) + h11 * fx) * fy;
      if (t === T.FOREST) ff *= r < 0.3 ? 0.7 : r > 0.82 ? 1.14 : 0.93;          // Baumkronen und Lücken
      else if (t === T.FIELD) ff *= ((quer ? gx : gy) & 1) ? 0.88 : 1.07;
      else if (wet) ff *= 0.97 + r * 0.06;
      else if (weg) ff *= 0.96 + r * 0.08;
      else ff *= 0.94 + r * 0.12;
      let c0 = col[0], c1 = col[1], c2 = col[2];
      // Ausgefranster Rand des zertretenen Bodens
      if (wt > 0.12 && t !== T.FOREST) { const w = Math.min(0.8, (wt - 0.12 + (r - 0.5) * 0.35) * 1.6); if (w > 0) { c0 += (erde[0] - c0) * w; c1 += (erde[1] - c1) * w; c2 += (erde[2] - c2) * w; } }
      const o = ((j * P + sy) * n + i * P + sx) * 4;
      d[o] = Math.min(255, c0 * ff); d[o + 1] = Math.min(255, c1 * ff); d[o + 2] = Math.min(255, c2 * ff); d[o + 3] = 255;
    }
  } zeile = bis; };
  const fertig = () => {
  g.putImageData(img, 0, 0);
  const winter = look === 3;
  // Mauern: Stadtmauern, Mauerringe und Bergfriede der Burgen, Palisaden
  if (W.wallStatic) {
    g.fillStyle = winter ? '#77736c' : '#5e5850';
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) if (W.wallStatic[(y0 + j) * N + x0 + i] & 1) g.fillRect(i * P, j * P, P, P);
  }
  // Ring deiner Burg (Palisade oder Mauer) und der äußere Ring
  const home = W.playerWalls && W.sites.find((x) => x.type === 'spieler');
  if (home) {
    const holz = !(G.s && G.s.castle && G.s.castle.level >= 2);
    g.strokeStyle = holz ? '#6a4d30' : winter ? '#77736c' : '#5e5850'; g.lineWidth = P * 0.9;
    for (const R of [W.playerR || 4, W.playerR2 || 0]) if (R) { g.beginPath(); g.arc((home.x - x0) * P, (home.y - y0) * P, R * P, 0, Math.PI * 2); g.stroke(); }
  }
  // Gebäude: Dach in der Farbe der Bauart, im Winter verschneit, mit dunklem Rand
  const dach = (b) => {
    const c = b.kind === 'house' ? NAH_DACH[b.roof] || NAH_DACH.thatch : NAH_ART[b.kind];
    if (!c) return null;
    if (b.burned) return '#3b322b';
    return winter && b.kind !== 'tent' && b.kind !== 'halde' ? '#e3e7e6' : c;
  };
  const rect = (x, y, wx, wy, fill, edge) => {
    const px = (x - wx / 2 - x0) * P, py = (y - wy / 2 - y0) * P, pw = Math.max(1.5, wx * P), ph = Math.max(1.5, wy * P);
    if (px + pw < 0 || py + ph < 0 || px > n || py > n) return;
    if (fill) { g.fillStyle = fill; g.fillRect(px, py, pw, ph); }
    // Rand nur bei größeren Dächern, sonst bliebe vom Dach nichts übrig
    if (!fill || (pw >= 5 && ph >= 5)) { g.strokeStyle = edge; g.lineWidth = 1; g.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1); }
  };
  for (const b of bld) {
    if (!b.wx) continue;
    if (b.kind === 'fence') { rect(b.x, b.y, b.wx, b.wy, null, 'rgba(110,80,44,0.9)'); continue; }
    const c = dach(b);
    if (c) rect(b.x, b.y, b.wx, b.wy, c, winter ? 'rgba(70,74,78,0.7)' : 'rgba(34,22,14,0.55)');
  }
  // Gebäude deiner Burg und der Burgen der Mitspieler (Bergfried, Saal, Türme, Hütten, Pferche)
  for (const r of [...(W.playerRects || []), ...(W.peerRects || [])]) {
    if (r.pen) rect(r.x, r.y, r.wx, r.wy, null, 'rgba(110,80,44,0.9)');
    else rect(r.x, r.y, r.wx, r.wy, winter ? '#dfe2e1' : '#8f8778', 'rgba(34,22,14,0.85)');
  }
  return { cv, x0, y0, cx, cy, key, t: performance.now() };
  };
  // schritt(n): n weitere Zeilen; gibt am Ende die fertige Nahkarte zurück
  return { cx, cy, key, schritt: (nz) => { zeilen(Math.min(K, zeile + nz)); return zeile >= K ? fertig() : null; } };
}
// Nahkarte, die (x, y) mit dem Umkreis reach abdeckt (reach in Feldern, höchstens bis kurz vor den Rand). Nähert sich der
// Held dem Rand, entsteht die nächste in Schritten von 28 Zeilen je Zeichnen der Minikarte (alle 0,25 s, unter 10 ms);
// nur ohne brauchbare alte Karte (Anfang, Jahreszeit, Sprung) auf einmal.
let nahJob = null;
function nahKarteUm(x, y, reach) {
  const W = G.world;
  const key = `${miniGen}|${W.buildings.length}|${(W.playerRects || []).length}|${(W.peerRects || []).length}`;
  const k = nahKarte, r = Math.min(reach, NAH_N / 2 - 16), rand = NAH_N / 2 - r;
  const deckt = k && k.key.split('|')[0] === String(miniGen) && Math.abs(x - k.cx) <= rand && Math.abs(y - k.cy) <= rand;
  const neu = !k || k.key !== key || Math.abs(x - k.cx) > rand - 14 || Math.abs(y - k.cy) > rand - 14 || performance.now() - k.t > 30000;
  if (nahJob && (nahJob.key !== key || Math.abs(x - nahJob.cx) > rand - 4 || Math.abs(y - nahJob.cy) > rand - 4)) nahJob = null;
  if (neu && !nahJob) nahJob = nahAufbau(x, y, key);
  if (nahJob) {
    const fertig = nahJob.schritt(deckt ? 28 : NAH_N);
    if (fertig) { nahKarte = fertig; nahJob = null; }
  }
  return nahKarte;
}

// Detailstufe der großen Karte nach dem Zoom (1 = ganze Karte): Reiche, Grafschaften, Orte
export function mapLod(zoom) { return zoom < 2.4 ? 1 : zoom < 6 ? 2 : 3; }
// Kartenansicht: v = { ox, oy, s, dx, dy } (Welt -> Bild: (x - ox) * s + dx)
// Die Minikarte (v.iso) liegt gedreht wie die Spielansicht: Welt-x nach rechts unten, Welt-y nach links unten,
// halb so hoch wie breit, um den Punkt (cx, cy) in der Bildmitte (w2, h2)
export function miniPos(x, y, v) {
  if (v.iso) { const dx = x - v.cx, dy = y - v.cy; return { x: v.w2 + (dx - dy) * v.s, y: v.h2 + (dx + dy) * v.s * 0.5 }; }
  return { x: (x - v.ox) * v.s + v.dx, y: (y - v.oy) * v.s + v.dy };
}
export function miniToWorld(mx, my, v) {
  if (v.iso) { const u = (mx - v.w2) / v.s, t = (2 * (my - v.h2)) / v.s; return { x: v.cx + (u + t) / 2, y: v.cy + (t - u) / 2 }; }
  return { x: (mx - v.dx) / v.s + v.ox, y: (my - v.dy) / v.s + v.oy };
}

// Kartenzeichen je Ortsart, damit man Stadt, Burg, Kloster, Markt und Dorf auf einen Blick unterscheidet:
// Stadt = Mauerring mit Türmen, Burg = Turm mit Zinnen, Abtei = Kreuz, Marktflecken = Haus, Halle = Langhaus,
// Dorf = Punkt (Weiler kleiner), Lager = Zelt, Erzgrube = Schlägel und Eisen, mystischer Ort = Stern.
// col ist die Farbe des Herrn, k die Grundgröße in Bildpunkten. Gibt die halbe Ausdehnung zurück (für die Namen).
export const ORTSZEICHEN = [['stadt', 'Stadt'], ['burg', 'Burg'], ['abtei', 'Abtei, Kloster'], ['markt', 'Marktflecken'], ['halle', 'Halle, Hof'], ['dorf', 'Dorf'], ['weiler', 'Weiler'], ['lager', 'Lager'], ['mine', 'Erzgrube'], ['einsiedelei', 'Mystischer Ort']];
// Gemalte Kartenzeichen (Recraft, Stil der Symbole): Medaillon mit Ring in der Farbe des Herrn, darin das Bild.
// Dorf und Weiler bleiben Punkte; bis ein Bild geladen ist, gilt das gezeichnete Zeichen darunter.
const OZ_BILD = {
  stadt: 'assets/kartenzeichen/stadt.webp', burg: 'assets/kartenzeichen/burg.webp', abtei: 'assets/kartenzeichen/abtei.webp',
  markt: 'assets/kartenzeichen/markt.webp', halle: 'assets/kartenzeichen/halle.webp', lager: 'assets/kartenzeichen/lager.webp',
  mine: 'assets/kartenzeichen/mine.webp', einsiedelei: 'assets/kartenzeichen/einsiedelei.webp',
};
const OZ_IMG = {}, OZ_CACHE = {};
// Bild in passender Größe (px Bildpunkte), halbierend verkleinert, damit die kleinen Zeichen scharf bleiben
function ozBild(art, px) {
  const key = `${art}:${px}`;
  if (OZ_CACHE[key]) return OZ_CACHE[key];
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  let im = OZ_IMG[art];
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = OZ_BILD[art]; OZ_IMG[art] = im; }
  if (!im.complete || !im.naturalWidth) return null;
  let src = im, w = im.naturalWidth;
  while (w / 2 >= px) {
    w = Math.round(w / 2);
    const cv = document.createElement('canvas'); cv.width = cv.height = w;
    const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, w, w); src = cv;
  }
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, px, px);
  OZ_CACHE[key] = cv;
  return cv;
}
// Alle Kartenzeichen laden; das Versprechen ist erfüllt, sobald sie bereitstehen (für die Legende)
export function ozVorladen() {
  if (typeof Image === 'undefined') return Promise.resolve();
  return Promise.all(Object.keys(OZ_BILD).map((art) => {
    let im = OZ_IMG[art];
    if (!im) { im = new Image(); im.decoding = 'async'; im.src = OZ_BILD[art]; OZ_IMG[art] = im; }
    return im.complete ? Promise.resolve() : new Promise((r) => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); });
  }));
}
// Schwebende Zeichen über den Truppen (G.fx mit sym)
const FX_SYM = {};
function fxSymBild(name) {
  let im = FX_SYM[name];
  if (im === undefined) {
    const src = symBildPfad(name);
    im = FX_SYM[name] = src && typeof Image !== 'undefined' ? Object.assign(new Image(), { src }) : null;
  }
  return im && im.complete && im.naturalWidth ? im : null;
}
export function drawOrtszeichen(c, art, x, y, k, col) {
  const ink = '#1d140c', lw = Math.max(1.2, k * 0.32);
  c.lineJoin = 'round';
  const bildArt = art === 'spieler' ? 'burg' : art === 'spieler_stadt' ? 'stadt' : art;
  if (OZ_BILD[bildArt]) {
    const r = k * 1.55, rw = Math.max(1.6, k * 0.42);
    // Bildpunkte auf dem Gerät (die große Karte ist doppelt aufgelöst)
    const scale = c.getTransform ? Math.max(1, Math.abs(c.getTransform().a)) : 1;
    const side = r * 1.92, im = ozBild(bildArt, Math.max(8, Math.round(side * scale)));
    if (im) {
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = 'rgba(244,232,204,0.92)'; c.fill();
      c.lineWidth = rw; c.strokeStyle = col; c.stroke();
      c.lineWidth = Math.max(0.6, k * 0.12); c.strokeStyle = ink;
      c.beginPath(); c.arc(x, y, r + rw / 2, 0, Math.PI * 2); c.stroke();
      c.drawImage(im, x - side / 2, y - side / 2, side, side);
      if (art === 'spieler' || art === 'spieler_stadt') {
        // Wimpel in deiner Farbe über dem Medaillon
        const px = x + r * 0.62, top = y - r * 1.95, bot = y - r * 0.72;
        c.strokeStyle = ink; c.lineWidth = Math.max(1, k * 0.22); c.beginPath(); c.moveTo(px, bot); c.lineTo(px, top); c.stroke();
        c.beginPath(); c.moveTo(px, top); c.lineTo(px + r * 1.05, top + r * 0.28); c.lineTo(px, top + r * 0.56); c.closePath();
        c.fillStyle = col; c.fill(); c.lineWidth = Math.max(0.6, k * 0.12); c.stroke();
        return r * 1.95; // der Name steht über dem Wimpel
      }
      return r + rw;
    }
  }
  const fillStroke = () => { c.fillStyle = col; c.fill(); c.strokeStyle = ink; c.lineWidth = lw; c.stroke(); };
  if (art === 'stadt' || art === 'spieler_stadt') {
    // Mauerring mit sechs Türmen, innen ein heller Platz
    const r = k * 1.25;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); fillStroke();
    const t = k * 0.42;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2, tx = x + Math.cos(a) * r, ty = y + Math.sin(a) * r;
      c.beginPath(); c.rect(tx - t, ty - t, t * 2, t * 2); fillStroke();
    }
    c.fillStyle = ink; c.beginPath(); c.arc(x, y, k * 0.45, 0, Math.PI * 2); c.fill();
    return r + t;
  }
  if (art === 'burg' || art === 'spieler') {
    // Turm mit drei Zinnen und dunklem Tor; die eigene Burg trägt einen Wimpel
    const bw = k * 0.95, bh = k * 1.05, m = bw * 2 / 5;
    c.beginPath();
    c.moveTo(x - bw, y + bh); c.lineTo(x - bw, y - bh + m * 0.2);
    c.lineTo(x - bw, y - bh - m); c.lineTo(x - bw + m, y - bh - m); c.lineTo(x - bw + m, y - bh);
    c.lineTo(x - m / 2, y - bh); c.lineTo(x - m / 2, y - bh - m); c.lineTo(x + m / 2, y - bh - m); c.lineTo(x + m / 2, y - bh);
    c.lineTo(x + bw - m, y - bh); c.lineTo(x + bw - m, y - bh - m); c.lineTo(x + bw, y - bh - m);
    c.lineTo(x + bw, y + bh); c.closePath(); fillStroke();
    c.fillStyle = ink; c.beginPath(); c.rect(x - k * 0.28, y + bh * 0.15, k * 0.56, bh * 0.85); c.fill();
    if (art === 'spieler') {
      c.strokeStyle = ink; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y - bh - m); c.lineTo(x, y - bh - m - k * 1.3); c.stroke();
      c.fillStyle = '#ffd65a'; c.beginPath(); c.moveTo(x, y - bh - m - k * 1.3); c.lineTo(x + k * 1.1, y - bh - m - k * 1.0); c.lineTo(x, y - bh - m - k * 0.7); c.closePath(); c.fill();
    }
    return Math.max(bw, bh + m);
  }
  if (art === 'abtei') {
    // Lateinisches Kreuz
    const a = k * 0.42, h = k * 1.35;
    c.beginPath();
    c.moveTo(x - a, y - h); c.lineTo(x + a, y - h); c.lineTo(x + a, y - h * 0.45); c.lineTo(x + h * 0.85, y - h * 0.45); c.lineTo(x + h * 0.85, y + a - h * 0.45 + a);
    c.lineTo(x + a, y + a - h * 0.45 + a); c.lineTo(x + a, y + h); c.lineTo(x - a, y + h); c.lineTo(x - a, y + a - h * 0.45 + a);
    c.lineTo(x - h * 0.85, y + a - h * 0.45 + a); c.lineTo(x - h * 0.85, y - h * 0.45); c.lineTo(x - a, y - h * 0.45); c.closePath(); fillStroke();
    return h;
  }
  if (art === 'markt' || art === 'halle') {
    // Haus mit Giebel; die Halle ist ein breites, niedriges Langhaus
    const bw = art === 'halle' ? k * 1.3 : k * 0.95, bh = art === 'halle' ? k * 0.55 : k * 0.75, rh = art === 'halle' ? k * 0.75 : k * 0.95;
    c.beginPath();
    c.moveTo(x - bw, y + bh); c.lineTo(x - bw, y - bh * 0.2); c.lineTo(x, y - bh * 0.2 - rh); c.lineTo(x + bw, y - bh * 0.2); c.lineTo(x + bw, y + bh); c.closePath(); fillStroke();
    if (art === 'markt') { c.fillStyle = ink; c.beginPath(); c.arc(x, y + bh * 0.25, k * 0.3, 0, Math.PI * 2); c.fill(); }
    return Math.max(bw, bh + rh);
  }
  if (art === 'lager') {
    // Zelt mit Eingang
    const r = k * 1.15;
    c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y + r * 0.8); c.lineTo(x - r, y + r * 0.8); c.closePath(); fillStroke();
    c.fillStyle = ink; c.beginPath(); c.moveTo(x, y - r * 0.05); c.lineTo(x + r * 0.32, y + r * 0.8); c.lineTo(x - r * 0.32, y + r * 0.8); c.closePath(); c.fill();
    return r;
  }
  if (art === 'mine') {
    // Schlägel und Eisen: zwei gekreuzte Werkzeuge
    const r = k * 1.15;
    c.lineCap = 'round';
    for (const sgn of [1, -1]) {
      c.strokeStyle = ink; c.lineWidth = lw + k * 0.5; c.beginPath(); c.moveTo(x - r * sgn, y + r); c.lineTo(x + r * 0.7 * sgn, y - r * 0.7); c.stroke();
      c.strokeStyle = col; c.lineWidth = k * 0.5; c.beginPath(); c.moveTo(x - r * sgn, y + r); c.lineTo(x + r * 0.7 * sgn, y - r * 0.7); c.stroke();
    }
    for (const sgn of [1, -1]) {
      c.save(); c.translate(x + r * 0.7 * sgn, y - r * 0.7); c.rotate(sgn * Math.PI / 4);
      c.beginPath(); c.rect(-k * 0.75, -k * 0.38, k * 1.5, k * 0.76); fillStroke(); c.restore();
    }
    c.lineCap = 'butt';
    return r * 1.2;
  }
  if (art === 'einsiedelei') {
    const r = k * 1.1;
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fillStyle = '#d8f0a8'; c.fill(); c.strokeStyle = ink; c.lineWidth = lw; c.stroke();
    return r;
  }
  // Dorf (Punkt) und Weiler (kleinerer Punkt); alles Unbekannte ebenso
  const r = art === 'weiler' ? k * 0.5 : k * 0.72;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); fillStroke();
  return r;
}
export function ortszeichenArt(s) { return s.klein ? 'weiler' : s.type; }

// Minikarte: drei Zoomstufen (Bildpunkte je Feld: weit, mittel, nah) und die Lupe unten rechts, die sie umschaltet
export const MINI_STUFEN = [1.1, 2.6, 5.5];
export const MINI_LUPE = { w: 44, h: 22 };
function drawMiniLupe(c, w, h) {
  const st = G.miniStufe ?? 1, x = w - MINI_LUPE.w, y = h - MINI_LUPE.h;
  c.fillStyle = 'rgba(20,14,9,0.72)'; c.fillRect(x, y, MINI_LUPE.w, MINI_LUPE.h);
  c.strokeStyle = 'rgba(232,214,170,0.9)'; c.lineWidth = 1.4;
  // Lupe (gemalt, bis das Bild geladen ist gezeichnet)
  const lb = fxSymBild('lupe');
  if (lb) c.drawImage(lb, x, y + 1, 20, 20);
  else {
    c.beginPath(); c.arc(x + 9, y + 9.5, 4.2, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(x + 12, y + 12.5); c.lineTo(x + 15.5, y + 16); c.stroke();
  }
  // drei Stufen: gefüllt bis zur gewählten
  for (let k = 0; k < MINI_STUFEN.length; k++) {
    const bx = x + 20 + k * 7.5, bh = 5 + k * 3.5;
    c.fillStyle = k <= st ? 'rgba(232,214,170,0.95)' : 'rgba(232,214,170,0.25)';
    c.fillRect(bx, y + 17 - bh, 5, bh);
  }
}

export function drawMap(c, w, h, opts = {}) {
  if (!minimapBase || minimapSeason !== lookKey()) buildMinimap();
  const W = G.world, N = W.N;
  const p = G.s.player;
  const big = !!opts.big;
  let v;
  if (big) {
    // Große Karte: Zoomstufe 1 zeigt alles, darüber ein Ausschnitt um (cx, cy)
    const s = (Math.min(w, h) / N) * (opts.zoom || 1);
    const fit = (len, c) => (N * s <= len ? { o: 0, d: (len - N * s) / 2 } : { o: Math.max(0, Math.min(N - len / s, c - len / (2 * s))), d: 0 });
    const fx = fit(w, opts.cx ?? N / 2), fy = fit(h, opts.cy ?? N / 2);
    v = { ox: fx.o, oy: fy.o, s, dx: fx.d, dy: fy.d };
  } else {
    const s = opts.zoom || G.miniZoom || 2.6;
    v = { iso: true, s, cx: p.x, cy: p.y, w2: w / 2, h2: h / 2 };
  }
  // Detailstufe der großen Karte (mapLod): 1 nur die Reiche, 2 die Grafschaften und Herrschaften mit Städten und Burgen,
  // 3 alle Orte, Herren und Heere. Die Färbung folgt der Stufe oder ist fest gewählt (Reiche, Grafschaften, Besitz).
  const lod = big ? mapLod(opts.zoom || 1) : 3;
  const layer = opts.layer || 'auto';
  const tint = layer === 'auto' ? (lod === 1 ? 'reiche' : 'grafschaften') : layer;
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#35627d'; c.fillRect(0, 0, w, h);
  if (v.iso) {
    // Grobe Karte für den Rand, darüber die feine Nahkarte um den Helden
    const nk = nahKarteUm(p.x, p.y, (w / 2 + h) / (2 * v.s) + 2);
    c.save();
    c.transform(v.s, v.s / 2, -v.s, v.s / 2, v.w2 - (v.cx - v.cy) * v.s, v.h2 - (v.cx + v.cy) * v.s / 2);
    c.imageSmoothingEnabled = true;
    c.drawImage(minimapBase, 0, 0, N, N);
    c.drawImage(nk.cv, nk.x0, nk.y0, NAH_N, NAH_N);
    c.restore();
  } else {
    c.imageSmoothingEnabled = v.s > 1.2;
    c.drawImage(minimapBase, v.dx - v.ox * v.s, v.dy - v.oy * v.s, N * v.s, N * v.s);
    c.imageSmoothingEnabled = true;
  }
  if (big) {
    if (tint === 'besitz') drawShires(c, v);
    else drawHerrschaften(c, v, W, { mode: tint, alpha: lod === 3 ? 0.32 : 0.6 });
    drawMapDecor(c, v, lod, tint);
    if (lod >= 2) drawCampaigns(c, v);
  }
  // Furten: ein kurzer heller Strich quer über den Fluss (ab einer gewissen Vergrößerung)
  if (big && v.s > 0.9 && W.fords) {
    c.strokeStyle = 'rgba(224,206,150,0.95)'; c.lineWidth = Math.max(1.5, v.s * 0.8); c.lineCap = 'round';
    for (const f of W.fords) {
      const a = miniPos(f.ax, f.ay, v), b = miniPos(f.bx, f.by, v);
      if (Math.max(a.x, b.x) < 0 || Math.min(a.x, b.x) > w || Math.max(a.y, b.y) < 0 || Math.min(a.y, b.y) > h) continue;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
    }
  }
  for (const g of G.groups) {
    if (g.army && g.cmd && !g.siege) continue;
    if (lod < 2 || (lod < 3 && !g.army)) continue;
    if (g.army) {
      const q = miniPos(g.x, g.y, v);
      c.fillStyle = armyColor(g); c.strokeStyle = '#1d140c'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(q.x, q.y, big ? 6 : 4.5, 0, Math.PI * 2); c.fill(); c.stroke();
      continue;
    }
    if (Math.hypot(g.x - p.x, g.y - p.y) > (big ? 30 : 24)) continue;
    const q = miniPos(g.x, g.y, v);
    c.fillStyle = g.engaged || g.provoked ? '#ff4a3a' : g.faction ? FACTIONS[g.faction].color : '#3a2a1a';
    c.beginPath(); c.arc(q.x, q.y, big ? 3 : 2.4, 0, Math.PI * 2); c.fill();
  }
  // Gefährten auf Reisen: auf jeder Zoomstufe ein Reiterpunkt in deiner Farbe, auf der großen Karte mit gestrichelter
  // Strecke zum nächsten Halt und dem Namen dessen, der reist
  for (const t of G.s.trips || []) {
    const pos = tripPos(t), q = miniPos(pos.x, pos.y, v);
    if (!big && (q.x < -10 || q.y < -10 || q.x > w + 10 || q.y > h + 10)) continue;
    if (big) {
      const a = miniPos(t.from.x, t.from.y, v), b = miniPos(pos.to.x, pos.to.y, v);
      c.save(); c.setLineDash([4, 3]); c.strokeStyle = 'rgba(40,28,18,0.75)'; c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.restore();
      c.fillStyle = 'rgba(40,28,18,0.8)'; c.beginPath(); c.arc(b.x, b.y, 2.5, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = playerColor(); c.strokeStyle = '#f3ead2'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(q.x, q.y, big ? 5 : 3.4, 0, Math.PI * 2); c.fill(); c.stroke();
    if (big) {
      const u = (G.s.companions || []).find((x) => x.id === t.who[0]);
      const label = `${u ? u.name : 'Gefährten'}${t.who.length > 1 ? ` +${t.who.length - 1}` : ''} → ${pos.to.act === 'heim' ? 'heim' : pos.to.name}`;
      // Schildchen über dem Punkt, damit der Name nicht in den Ortsnamen untergeht
      c.font = '700 11px "Alegreya Sans", sans-serif'; c.textAlign = 'center';
      const tw = c.measureText(label).width + 10, ty = q.y - 19;
      c.fillStyle = 'rgba(28,18,10,0.88)'; c.strokeStyle = playerColor(); c.lineWidth = 1.5;
      c.beginPath(); c.roundRect ? c.roundRect(q.x - tw / 2, ty - 8, tw, 16, 4) : c.rect(q.x - tw / 2, ty - 8, tw, 16); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(q.x - 4, ty + 8); c.lineTo(q.x + 4, ty + 8); c.lineTo(q.x, ty + 13); c.closePath(); c.fillStyle = playerColor(); c.fill();
      c.fillStyle = '#ffe9a8'; c.textBaseline = 'middle'; c.fillText(label, q.x, ty + 0.5); c.textBaseline = 'alphabetic';
    }
  }
  for (const qq of G.s.quests) {
    const t = questTarget(qq);
    const q = miniPos(t.x, t.y, v);
    c.strokeStyle = '#ffe066'; c.lineWidth = big ? 2 : 1.4;
    c.beginPath(); c.arc(q.x, q.y, big ? 7 : 5, 0, Math.PI * 2); c.stroke();
  }
  c.textAlign = 'center';
  const RANK = { spieler: 0, stadt: 1, burg: 2, abtei: 3, markt: 4, halle: 5, dorf: 6, lager: 7, mine: 8, einsiedelei: 9 };
  const placed = [];
  // Ereignisse (Belagerung, Schlacht, Turnier): Platz für Symbol und Beschriftung freihalten
  const marks = eventMarks().map((mk) => {
    const q = miniPos(mk.x, mk.y, v), r = big ? 10 : 6.5;
    placed.push({ x0: q.x - r - 2, y0: q.y - r - 2, x1: q.x + r + 2, y1: q.y + r + 2 });
    let cap = null;
    if (big && lod >= 2) {
      c.font = '700 12px "Alegreya Sans", sans-serif';
      const tw = c.measureText(mk.label).width;
      cap = { x: q.x, y: q.y + r + 15, tw };
      placed.push({ x0: q.x - tw / 2 - 4, y0: cap.y - 12, x1: q.x + tw / 2 + 4, y1: cap.y + 4 });
    }
    return { mk, q, r, cap };
  });
  const home = castleSite();
  // Stufe 1: nur deine Burg; Stufe 2: Städte mit Namen, Burgen ohne
  const shown = (s) => lod >= 3 || s === home || s.type === 'spieler' || (lod === 2 && (s.type === 'stadt' || s.type === 'burg'));
  // Kleine Dörfer (doerfer.js) zuletzt: Ihre Namen weichen allen anderen aus und kommen erst in der Nähe
  const rang = (s) => (s.klein ? 6.5 : RANK[s.type]);
  const order = W.sites.filter(shown).sort((a, b) => rang(a) - rang(b));
  for (const s of order) {
    const q = miniPos(s.x, s.y, v);
    if (q.x < -20 || q.y < -20 || q.x > w + 20 || q.y > h + 20) continue;
    const col = abandonedId(s.id) ? '#7a7468' : siteColor(s) || '#ffd65a';
    // Kartenzeichen je Ortsart (drawOrtszeichen); Städte und Burgen etwas größer, damit sie hervortreten
    const art = ortszeichenArt(s);
    const k = (big ? 4.6 : 3.1) * (art === 'stadt' || art === 'spieler' ? 1.15 : art === 'weiler' ? 0.85 : 1);
    const r = drawOrtszeichen(c, art, q.x, q.y, k, col);
    placed.push({ x0: q.x - r - 1, y0: q.y - r - 1, x1: q.x + r + 1, y1: q.y + r + 1 });
    // Minikarte: Namen der größeren Orte, nicht der Weiler
    if (!big && (s.klein || v.s < 1.6)) continue;
    if (lod === 2 && s.type === 'burg' && s !== home) continue;
    if (s.klein && big && v.s < 0.9) continue;
    const fs = s.klein ? 10 : big ? (s.type === 'stadt' || s.type === 'spieler' ? 13 : 11) : 11;
    c.font = `600 ${fs}px "Alegreya Sans", sans-serif`;
    const label = s.type === 'lager' ? s.name.replace(/^Lager im /, '') : s.name;
    const tw = c.measureText(label).width;
    // Über, unter, rechts oder links vom Ort, sonst weglassen
    const spots = [[q.x, q.y - r - 4, 'center'], [q.x, q.y + r + fs + 1, 'center'], [q.x + r + 3, q.y + fs * 0.35, 'left'], [q.x - r - 3, q.y + fs * 0.35, 'right']];
    for (const [lx, ly, al] of spots) {
      const x0 = al === 'center' ? lx - tw / 2 : al === 'left' ? lx : lx - tw;
      const box = { x0: x0 - 1, y0: ly - fs + 2, x1: x0 + tw + 1, y1: ly + 2 };
      if (placed.some((o) => box.x0 < o.x1 && box.x1 > o.x0 && box.y0 < o.y1 && box.y1 > o.y0)) continue;
      placed.push(box);
      c.textAlign = al;
      c.lineWidth = 3; c.strokeStyle = 'rgba(20,12,6,0.85)';
      c.strokeText(label, lx, ly); c.fillStyle = s === home ? '#ffe9a0' : '#f3ead2'; c.fillText(label, lx, ly);
      break;
    }
  }
  // Namen der Reiche oder Gebiete nach den Orten: Sie weichen deren Namen aus
  if (big && tint !== 'besitz') drawHerrschaftNamen(c, v, lod === 1 ? 'reiche' : 'grafschaften', placed);
  if (lod >= 2) drawCommanders(c, v, w, h, big, lod);
  // Grafen, Sheriffs und Bischöfe (herren.js) in der nahen Stufe
  if (big && lod >= 3 && G.drawHerrenMap) G.drawHerrenMap(c, v, w, h, miniPos);
  // Lagerplätze vor feindlichen Burgen in der Nähe (W3): ein kleines Zelt in deiner Farbe
  if (big && lod >= 3) for (const m of G.lagerMarken || []) {
    const q = miniPos(m.x, m.y, v);
    if (q.x < -8 || q.y < -8 || q.x > w + 8 || q.y > h + 8) continue;
    c.fillStyle = playerColor(); c.strokeStyle = 'rgba(20,12,6,0.9)'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(q.x, q.y - 6); c.lineTo(q.x + 5, q.y + 3); c.lineTo(q.x - 5, q.y + 3); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(q.x, q.y - 6); c.lineTo(q.x, q.y - 10); c.stroke();
  }
  c.textAlign = 'center';
  for (const { mk, q, r, cap } of marks) {
    const k = big ? 0.35 : ((G.time || 0) * 0.8) % 1;
    c.strokeStyle = mk.col; c.globalAlpha = 0.85 * (1 - k); c.lineWidth = 2;
    c.beginPath(); c.arc(q.x, q.y, r + 2 + k * r * 1.3, 0, Math.PI * 2); c.stroke();
    c.globalAlpha = 1;
    drawEventIcon(c, mk, q.x, q.y, r);
    if (cap) {
      c.font = '700 12px "Alegreya Sans", sans-serif';
      c.lineWidth = 3; c.strokeStyle = 'rgba(20,12,6,0.9)'; c.strokeText(mk.label, cap.x, cap.y);
      c.fillStyle = mk.col; c.fillText(mk.label, cap.x, cap.y);
    }
  }
  // Mehrspieler: die Helden der Mitspieler als Punkt in ihrer Farbe, auf der großen Karte mit Namen
  for (const u of G.remoteUnits || []) {
    if (u.team !== 'remote' || u.rk !== 'held') continue;
    const qq = miniPos(u.x, u.y, v);
    if (qq.x < -10 || qq.y < -10 || qq.x > w + 10 || qq.y > h + 10) continue;
    c.fillStyle = u.tunic || '#888'; c.strokeStyle = '#f3ead2'; c.lineWidth = 2;
    c.beginPath(); c.arc(qq.x, qq.y, big ? 5.5 : 3.6, 0, Math.PI * 2); c.fill(); c.stroke();
    if (big && u.name) {
      c.font = '700 12px "Alegreya Sans", sans-serif'; c.textAlign = 'center';
      c.lineWidth = 3; c.strokeStyle = 'rgba(20,12,6,0.9)'; c.strokeText(u.name, qq.x, qq.y - 9);
      c.fillStyle = '#f3ead2'; c.fillText(u.name, qq.x, qq.y - 9);
    }
  }
  const q = miniPos(p.x, p.y, v);
  // Du: weißer Punkt, im Mehrspieler mit einem Ring in deiner Farbe
  if (G.mp) { c.strokeStyle = playerColor(); c.lineWidth = 3; c.beginPath(); c.arc(q.x, q.y, big ? 8 : 5.6, 0, Math.PI * 2); c.stroke(); }
  c.fillStyle = '#ffffff'; c.strokeStyle = '#1d140c'; c.lineWidth = 2;
  c.beginPath(); c.arc(q.x, q.y, big ? 5 : 3.4, 0, Math.PI * 2); c.stroke(); c.fill();
  if (!big) {
    const { w: vw, h: vh } = G.view;
    const corners = [[0, 0], [vw, 0], [vw, vh], [0, vh]].map(([sx, sy]) => { const wp = screenToWorld(sx, sy, G.cam, vw, vh); return miniPos(wp.x, wp.y, v); });
    c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1;
    c.beginPath(); corners.forEach((pt, k) => (k ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y))); c.closePath(); c.stroke();
    // Nordpfeil: Norden liegt wie in der Spielansicht oben rechts
    const nx = w - 15, ny = 15, nq = miniPos(v.cx, v.cy - 1, v), nl = Math.hypot(nq.x - v.w2, nq.y - v.h2) || 1;
    const ux = (nq.x - v.w2) / nl, uy = (nq.y - v.h2) / nl;
    c.fillStyle = 'rgba(20,14,9,0.7)'; c.beginPath(); c.arc(nx, ny, 11, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e8c35a';
    c.beginPath(); c.moveTo(nx + ux * 9, ny + uy * 9); c.lineTo(nx - uy * 3.5 - ux * 4, ny + ux * 3.5 - uy * 4); c.lineTo(nx + uy * 3.5 - ux * 4, ny - ux * 3.5 - uy * 4); c.closePath(); c.fill();
    c.font = '700 9px "IM Fell English SC", Georgia, serif'; c.textAlign = 'center';
    c.fillText('N', nx - ux * 5.5, ny - uy * 5.5 + 3);
    drawMiniLupe(c, w, h);
  }
  return v;
}

// ---------------------------------------------------------------- Ereignisse markieren
// Belagerung, Feldschlacht und angekündigtes Turnier: auf beiden Karten und als Pfeil am Bildrand
export function eventMarks() {
  const out = [];
  const sg = G.siege;
  if (sg) {
    const name = sg.site.type === 'spieler' ? homeName() : sg.site.name;
    out.push({ kind: 'siege', x: sg.site.x, y: sg.site.y, label: `Belagerung von ${name}`, short: 'Belagerung', col: '#ff6a4a', reach: 170 });
  }
  if (G.battle) out.push({ kind: 'battle', x: G.battle.x, y: G.battle.y, label: 'Feldschlacht', short: 'Schlacht', col: '#ff6a4a', reach: 120 });
  // Belagerungen der Heerführer fern von dir: nur auf den Karten (reach 0: kein Pfeil am Bildrand)
  for (const cm of commanders()) {
    if (cm.st !== 'belagerung' || !cm.tgt || (sg && sg.site.id === cm.tgt)) continue;
    const t = G.world.sites.find((q) => q.id === cm.tgt);
    if (t) out.push({ kind: 'siege', x: t.x, y: t.y, label: `${cmdName(cm)} belagert ${t.name}`, short: 'Belagerung', col: '#ff8a5a', reach: 0 });
  }
  const tr = G.s && G.s.tourney;
  if (tr && !tr.done) {
    const host = G.world.sites.find((s) => s.id === tr.site);
    const when = tr.day === G.s.day ? 'heute' : tr.day === G.s.day + 1 ? 'morgen' : `Tag ${tr.day}`;
    const was = tourneyArt(tr) === 'reiter' ? 'Reiterspiele' : 'Turnier';
    out.push({ kind: 'tourney', x: tr.lx, y: tr.ly, label: `${was} in ${host ? host.name : ''} · ${when}`, short: `${was} ${when}`, col: '#ffd65a', reach: tr.day - G.s.day <= 1 ? 170 : 0 });
  }
  // Kleine Kampagne: das Ziel des aktuellen Schritts (kampagne.js), als goldener Wimpel, auch am Bildrand
  const kz = G.kampagneZiel ? G.kampagneZiel() : null;
  if (kz) out.push({ kind: 'ziel', x: kz.x, y: kz.y, label: kz.label, short: kz.short, col: '#ffe066', reach: Infinity, up: kz.up });
  return out;
}

function drawEventIcon(c, mk, x, y, r) {
  c.fillStyle = '#1d140c'; c.beginPath(); c.arc(x, y, r + 1.5, 0, Math.PI * 2); c.fill();
  c.strokeStyle = mk.col; c.lineWidth = Math.max(1.5, r * 0.16); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
  const u = r / 10;
  if (mk.kind === 'siege') {
    // Turm mit Zinnen und Flamme
    c.fillStyle = '#d9d1bd';
    c.fillRect(x - 3.6 * u, y - 3 * u, 7.2 * u, 8.2 * u);
    for (let k = 0; k < 3; k++) c.fillRect(x - 3.6 * u + k * 2.8 * u, y - 5 * u, 1.6 * u, 2.2 * u);
    c.fillStyle = '#1d140c'; c.fillRect(x - 1 * u, y + 1.6 * u, 2 * u, 3.6 * u);
    c.fillStyle = '#ff8a3a'; c.beginPath(); c.moveTo(x + 2.2 * u, y - 9 * u); c.quadraticCurveTo(x + 6.5 * u, y - 4.5 * u, x + 3.6 * u, y - 2.6 * u); c.quadraticCurveTo(x + 1 * u, y - 4 * u, x + 2.2 * u, y - 9 * u); c.fill();
  } else if (mk.kind === 'battle') {
    // Gekreuzte Schwerter
    c.strokeStyle = '#e9dfc6'; c.lineWidth = Math.max(1.4, 1.6 * u); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 5.5 * u, y - 5.5 * u); c.lineTo(x + 5 * u, y + 5 * u); c.moveTo(x + 5.5 * u, y - 5.5 * u); c.lineTo(x - 5 * u, y + 5 * u); c.stroke();
    c.strokeStyle = '#ff6a4a';
    c.beginPath(); c.moveTo(x + 1.6 * u, y + 4.4 * u); c.lineTo(x + 4.4 * u, y + 1.6 * u); c.moveTo(x - 1.6 * u, y + 4.4 * u); c.lineTo(x - 4.4 * u, y + 1.6 * u); c.stroke();
    c.lineCap = 'butt';
  } else if (mk.kind === 'ziel') {
    // Wimpel an der Stange (Ziel der kleinen Kampagne)
    c.strokeStyle = '#e9dfc6'; c.lineWidth = Math.max(1.4, 1.5 * u); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 3 * u, y + 6.5 * u); c.lineTo(x - 3 * u, y - 6.5 * u); c.stroke();
    c.lineCap = 'butt';
    c.fillStyle = '#ffe066'; c.beginPath(); c.moveTo(x - 2.4 * u, y - 6.5 * u); c.lineTo(x + 6.5 * u, y - 3.6 * u); c.lineTo(x - 2.4 * u, y - 0.6 * u); c.closePath(); c.fill();
  } else {
    // Lanze mit Wimpel
    c.strokeStyle = '#e9dfc6'; c.lineWidth = Math.max(1.4, 1.5 * u); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 5 * u, y + 6 * u); c.lineTo(x + 4 * u, y - 6.5 * u); c.stroke();
    c.lineCap = 'butt';
    c.fillStyle = '#c9483a'; c.beginPath(); c.moveTo(x + 3 * u, y - 5 * u); c.lineTo(x + 7.5 * u, y - 2.6 * u); c.lineTo(x + 1.6 * u, y - 1.8 * u); c.closePath(); c.fill();
    c.fillStyle = '#ffd65a'; c.beginPath(); c.moveTo(x + 2.4 * u, y - 3.8 * u); c.lineTo(x + 5 * u, y - 2.6 * u); c.lineTo(x + 1.9 * u, y - 2.2 * u); c.closePath(); c.fill();
  }
}

// Im Bild: ein Schild über dem Ort. Außerhalb: ein Pfeil am Bildrand mit Entfernung.
function drawEventPointers(c, w, h) {
  // In einer Zwischensequenz (zwischen.js) ist die Oberfläche ausgeblendet, die Wimpel am Rand auch
  if (G.zwischenPause && G.zwischenPause()) return;
  const p = G.s.player;
  const t = G.time || 0;
  for (const mk of eventMarks()) {
    const d = Math.hypot(mk.x - p.x, mk.y - p.y);
    if (d > mk.reach) continue;
    // Mitten in der Belagerung braucht es keinen Pfeil
    if (mk.kind === 'siege' && (d < 24 || Math.hypot(G.siege.camp.x - p.x, G.siege.camp.y - p.y) < 16)) continue;
    const sp = toScreen(mk.x, mk.y);
    const z = G.cam.zoom;
    const mL = 34, mR = w - 34, mT = 70, mB = h - 96;
    const inside = sp.x > mL && sp.x < mR && sp.y > mT && sp.y < mB;
    c.font = '700 12px "Alegreya Sans", sans-serif';
    c.textAlign = 'center';
    if (inside) {
      if (mk.kind === 'battle') continue;
      const site = mk.kind === 'siege' ? G.siege.site : null;
      const up = mk.up != null ? mk.up : site ? (site.type === 'spieler' || site.type === 'burg' ? 150 : 98) : 64;
      const y = sp.y - up * z - 6 + Math.sin(t * 2.2) * 2.5;
      const tw = c.measureText(mk.label).width;
      c.fillStyle = 'rgba(28,20,14,0.82)'; c.fillRect(sp.x - tw / 2 - 26, y - 12, tw + 36, 22);
      c.strokeStyle = mk.col; c.lineWidth = 1; c.strokeRect(sp.x - tw / 2 - 26, y - 12, tw + 36, 22);
      drawEventIcon(c, mk, sp.x - tw / 2 - 12, y - 1, 8);
      c.fillStyle = mk.col; c.fillText(mk.label, sp.x + 6, y + 3);
      continue;
    }
    // Schnittpunkt der Linie Bildmitte → Ziel mit dem Rand (oben rechts liegt die Karte)
    const cx = w / 2, cy = h / 2, dx = sp.x - cx, dy = sp.y - cy;
    let k = Infinity;
    if (dx > 0) k = Math.min(k, (mR - cx) / dx); if (dx < 0) k = Math.min(k, (mL - cx) / dx);
    if (dy > 0) k = Math.min(k, (mB - cy) / dy); if (dy < 0) k = Math.min(k, (mT - cy) / dy);
    let x = cx + dx * k, y = cy + dy * k;
    // Minikarte und Meldungen freihalten (beide lassen sich verschieben, anordnung.js)
    // Ebenso den Kasten des Ratgebers oder der kleinen Kampagne oben links
    const vr = c.canvas.getBoundingClientRect();
    for (const id of ['minimap', 'ratgeber']) {
      const el = document.getElementById(id);
      const mr = el && !el.hidden && el.offsetWidth ? el.getBoundingClientRect() : null;
      if (!mr) continue;
      const l = mr.left - vr.left - 24, r = mr.right - vr.left + 24, o = mr.top - vr.top - 18, u = mr.bottom - vr.top + 18;
      if (x > l && x < r && y > o && y < u) {
        // zur nächsten Seite hinaus, die noch im Bild liegt
        const opts = [[x, u, u < mB], [x, o, o > mT], [l, y, l > mL], [r, y, r < mR]].filter((q) => q[2]);
        const best = opts.sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0];
        if (best) { x = best[0]; y = best[1]; }
      }
    }
    const logEl = document.getElementById('log');
    const lr = logEl && logEl.offsetHeight ? logEl.getBoundingClientRect() : null;
    if (lr && x < lr.right + 24 && y > lr.top - 40) { if (x <= mL + 1) y = Math.max(mT, lr.top - 40); else x = lr.right + 30; }
    const a = Math.atan2(dy, dx);
    const pulse = 1 + Math.sin(t * 4) * 0.06;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    c.fillStyle = mk.col;
    c.beginPath(); c.moveTo(25 * pulse, 0); c.lineTo(15, -7); c.lineTo(15, 7); c.closePath(); c.fill();
    c.strokeStyle = '#1d140c'; c.lineWidth = 1.2; c.stroke();
    c.restore();
    drawEventIcon(c, mk, x, y, 13);
    const mi = Math.max(1, Math.round((d * KM_PER_TILE) / 1.609));
    const txt = `${mk.short} · ${mi} ${mi === 1 ? 'Meile' : 'Meilen'}`;
    const tw = c.measureText(txt).width;
    let tx = x, ty = y + 30;
    if (ty > h - 70) ty = y - 22;
    tx = Math.max(tw / 2 + 8, Math.min(w - tw / 2 - 8, tx));
    c.fillStyle = 'rgba(28,20,14,0.8)'; c.fillRect(tx - tw / 2 - 6, ty - 12, tw + 12, 17);
    c.fillStyle = mk.col; c.fillText(txt, tx, ty);
  }
}

// Große Karte: Fährlinien, Landschaftsnamen, Windrose. Die Namen der Länder stehen nur in der Ansicht „Besitz“ (sonst
// zeigt die Karte die Reiche von 1194), die Meere immer, Sehenswürdigkeiten und Fähren erst beim Heranzoomen.
function drawMapDecor(c, v, lod = 3, tint = 'besitz') {
  const W = G.world;
  c.save();
  c.setLineDash([5, 4]);
  c.strokeStyle = 'rgba(240,230,200,0.75)'; c.lineWidth = 1.5;
  for (const f of lod >= 2 ? FERRIES : []) {
    const a = W.sites.find((s) => s.id === f.a), b = W.sites.find((s) => s.id === f.b);
    if (!a || !b) continue;
    const pa = miniPos((a.dock || a).x, (a.dock || a).y, v), pb = miniPos((b.dock || b).x, (b.dock || b).y, v);
    c.beginPath(); c.moveTo(pa.x, pa.y); c.lineTo(pb.x, pb.y); c.stroke();
  }
  c.setLineDash([]);
  c.textAlign = 'center';
  for (const r of REGIONS) {
    if (!r.sea && tint !== 'besitz') continue;
    const t = geoToTile(r.lon, r.lat), q = miniPos(t.x, t.y, v);
    const fs = Math.round(15 * r.size * Math.max(0.75, Math.min(1.6, v.s / 1.6)));
    c.font = r.sea ? `italic 500 ${fs}px "Alegreya", Georgia, serif` : `600 ${fs}px "IM Fell English SC", Georgia, serif`;
    c.fillStyle = r.sea ? 'rgba(200,225,240,0.6)' : 'rgba(40,28,16,0.42)';
    if (!r.sea && 'letterSpacing' in c) c.letterSpacing = `${Math.round(fs * 0.25)}px`;
    c.textAlign = r.align || 'center';
    if (!r.sea) { c.lineWidth = 3; c.strokeStyle = 'rgba(245,236,210,0.28)'; c.strokeText(r.name, q.x, q.y); }
    c.fillText(r.name, q.x, q.y);
    c.textAlign = 'center';
    if ('letterSpacing' in c) c.letterSpacing = '0px';
  }
  // Sehenswürdigkeiten
  for (const p of lod >= 3 ? POIS : []) {
    const t = geoToTile(p.lon, p.lat), q = miniPos(t.x, t.y, v);
    c.fillStyle = '#e8dcb8'; c.strokeStyle = '#2a1e14'; c.lineWidth = 1.2;
    c.beginPath(); c.moveTo(q.x, q.y - 5); c.lineTo(q.x + 4, q.y); c.lineTo(q.x, q.y + 5); c.lineTo(q.x - 4, q.y); c.closePath(); c.fill(); c.stroke();
    c.font = 'italic 600 11px "Alegreya", Georgia, serif'; c.fillStyle = '#f3ead2';
    c.lineWidth = 3; c.strokeStyle = 'rgba(20,12,6,0.8)'; c.strokeText(p.name, q.x, q.y + 15); c.fillText(p.name, q.x, q.y + 15);
  }
  // Windrose oben rechts
  const cx = Math.min(v.dx + W.N * v.s, c.canvas.width / 2) - 34, cy = v.dy + 38;
  c.fillStyle = 'rgba(28,20,14,0.55)'; c.beginPath(); c.arc(cx, cy, 22, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#c9483a'; c.beginPath(); c.moveTo(cx, cy - 18); c.lineTo(cx + 5, cy); c.lineTo(cx - 5, cy); c.fill();
  c.fillStyle = '#e9dfc6'; c.beginPath(); c.moveTo(cx, cy + 18); c.lineTo(cx + 5, cy); c.lineTo(cx - 5, cy); c.fill();
  c.font = '700 12px "IM Fell English SC", Georgia, serif'; c.fillStyle = '#e8c35a';
  c.fillText('N', cx, cy - 24);
  c.restore();
}

// Treffer-Test für Klicks auf Einheiten (Bildschirmkoordinaten)
export function unitAtScreen(px, py) {
  let best = null, bd = 18 * G.cam.zoom + 6;
  for (const u of G.units.concat(G.remoteUnits || [])) {
    if (u.dead || u.hidden || u.kind === 'player') continue;
    const sp = toScreen(u.x, u.y, mauerLift(u));
    const d = Math.hypot(sp.x - px, sp.y - (u.mounted ? 22 : 14) * FIG * G.cam.zoom - py);
    if (d < bd) { bd = d; best = u; }
  }
  return best;
}

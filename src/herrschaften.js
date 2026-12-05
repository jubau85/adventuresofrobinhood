// Herrschaften um 1194 (Daten: herrschaften_daten.js, erzeugt aus tools/karte1194). Die Reiche (Machtbereiche) und
// darin die Grafschaften, Herzogtümer, Bistümer, Kronländer und Stadtrepubliken mit ihrem Herrn im Jahr 1194.
// Die Kennungskarte hat eine Zelle je 8 × 8 Felder. Sie steht mit der Welt fest und wird beim ersten Zugriff ausgepackt.
// Für die große Karte: Tönung je Reich oder je Gebiet, Grenzlinien und Beschriftung (drawHerrschaften).

import { HR_K, HR_W, HR_BLOECKE, HR_ARTEN, HR_GEBIETE, HR_REICHE, HR_RASTER } from './herrschaften_daten.js';
import { geoToTile, T } from './data.js';

HR_GEBIETE.forEach((g, i) => { g.idx = i + 1; });
const HR_BY_ID = new Map(HR_GEBIETE.map((g) => [g.id, g]));
const HR_BLOCK_KEYS = Object.keys(HR_BLOECKE);
export const gebietById = (id) => HR_BY_ID.get(id) || null;

let hrRaw = null, hrFilled = null;
// hrRaw: 0 = Meer (nach den Umrissen in geo.js), sonst Gebiet + 1. hrFilled: auch das Meer trägt das nächste Gebiet, damit jedes
// Feld der Spielwelt (deren Küsten etwas anders verlaufen) eine Herrschaft hat.
function hrUnpack() {
  if (hrRaw) return;
  const bin = atob(HR_RASTER), n = HR_W * HR_W;
  hrRaw = new Uint16Array(n);
  let p = 0, i = 0;
  const vi = () => { let v = 0, s = 0, b; do { b = bin.charCodeAt(p++); v |= (b & 127) << s; s += 7; } while (b & 128); return v >>> 0; };
  while (p < bin.length && i < n) { const v = vi(), len = vi(); hrRaw.fill(v, i, i + len); i += len; }
  hrFilled = hrRaw.slice();
  // Breitensuche von allen Landzellen aus
  const q = new Int32Array(n);
  let qh = 0, qt = 0;
  for (let k = 0; k < n; k++) if (hrRaw[k]) q[qt++] = k;
  while (qh < qt) {
    const k = q[qh++], x = k % HR_W, v = hrFilled[k];
    if (x > 0 && !hrFilled[k - 1]) { hrFilled[k - 1] = v; q[qt++] = k - 1; }
    if (x < HR_W - 1 && !hrFilled[k + 1]) { hrFilled[k + 1] = v; q[qt++] = k + 1; }
    if (k >= HR_W && !hrFilled[k - HR_W]) { hrFilled[k - HR_W] = v; q[qt++] = k - HR_W; }
    if (k + HR_W < n && !hrFilled[k + HR_W]) { hrFilled[k + HR_W] = v; q[qt++] = k + HR_W; }
  }
}

// Gebiet an einem Feld der Spielwelt
export function herrschaftAt(x, y) {
  hrUnpack();
  const i = Math.floor(x / HR_K), j = Math.floor(y / HR_K);
  if (i < 0 || j < 0 || i >= HR_W || j >= HR_W) return null;
  const v = hrFilled[j * HR_W + i];
  return v ? HR_GEBIETE[v - 1] : null;
}
export const reichName = (block) => (HR_BLOECKE[block] ? HR_BLOECKE[block][0] : '');
export const reichFarbe = (block) => (HR_BLOECKE[block] ? HR_BLOECKE[block][1] : '#888888');
export const artName = (art) => (HR_ARTEN[art] ? HR_ARTEN[art][0] : '');
// Kurzname eines Reichs ohne die Klammer („Krone Frankreich (König Philipp II.)“ → „Krone Frankreich“) und der Herrscher
export function reichKurz(block) { const n = reichName(block), m = n.match(/^(.*?)\s*\((.*)\)$/); return m ? { name: m[1], herr: m[2] } : { name: n, herr: '' }; }
// Sitz eines Gebiets in Feldern (erster Saatpunkt)
export function gebietSitz(g) { return geoToTile(g.sitz[0], g.sitz[1]); }

// Zu welchem Gebiet ein Ort gehört (einmal je Welt)
export function siteGebiet(site, W) {
  if (!W.siteGebiet) W.siteGebiet = {};
  let g = W.siteGebiet[site.id];
  if (g === undefined) { const h = herrschaftAt(site.x, site.y); g = W.siteGebiet[site.id] = h ? h.id : null; }
  return g ? HR_BY_ID.get(g) : null;
}

// ---------------------------------------------------------------- Karte
const hrRgb = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
// Schattierungen innerhalb eines Reichs: Nachbarn bekommen verschiedene Stufen (gierige Färbung)
const HR_SHADES = [1.0, 0.8, 1.18, 0.9, 1.3, 0.7];
let hrShade = null;
function hrShadeGebiete() {
  if (hrShade) return hrShade;
  hrUnpack();
  const nb = HR_GEBIETE.map(() => new Set());
  for (let j = 0; j < HR_W; j++) for (let i = 0; i < HR_W; i++) {
    const a = hrRaw[j * HR_W + i];
    if (!a) continue;
    const r = i + 1 < HR_W ? hrRaw[j * HR_W + i + 1] : 0, d = j + 1 < HR_W ? hrRaw[(j + 1) * HR_W + i] : 0;
    if (r && r !== a) { nb[a - 1].add(r - 1); nb[r - 1].add(a - 1); }
    if (d && d !== a) { nb[a - 1].add(d - 1); nb[d - 1].add(a - 1); }
  }
  hrShade = new Array(HR_GEBIETE.length).fill(-1);
  const order = HR_GEBIETE.map((g, k) => k).sort((a, b) => nb[b].size - nb[a].size);
  for (const k of order) {
    const used = new Set([...nb[k]].filter((o) => HR_GEBIETE[o].block === HR_GEBIETE[k].block).map((o) => hrShade[o]));
    let s = 0; while (used.has(s) && s < HR_SHADES.length - 1) s++;
    hrShade[k] = s;
  }
  return hrShade;
}
export function gebietFarbe(g) {
  const f = HR_SHADES[hrShadeGebiete()[g.idx - 1]], c = hrRgb(reichFarbe(g.block));
  return c.map((x) => Math.max(0, Math.min(255, Math.round(f > 1 ? x + (255 - x) * (f - 1) : x * f))));
}

// Tönung als Bild (eine Zelle = ein Bildpunkt). Am Meer nach dem Anteil Land in der Zelle durchsichtig.
const hrTints = {};
function hrLandShare(W) {
  if (W.hrLand) return W.hrLand;
  const a = new Uint8Array(HR_W * HR_W), N = W.N;
  for (let j = 0; j < HR_W; j++) for (let i = 0; i < HR_W; i++) {
    let n = 0;
    for (const [dx, dy] of [[2, 2], [6, 2], [2, 6], [6, 6]]) {
      const x = Math.min(N - 1, i * HR_K + dx), y = Math.min(N - 1, j * HR_K + dy), k = y * N + x;
      if (W.tiles[k] !== T.WATER || !W.sea[k]) n++;
    }
    a[j * HR_W + i] = n;
  }
  W.hrLand = a;
  return a;
}
function hrTintCanvas(W, mode) {
  if (hrTints[mode] && hrTints[mode].world === W) return hrTints[mode].cv;
  hrUnpack();
  const land = hrLandShare(W), cv = document.createElement('canvas');
  cv.width = HR_W; cv.height = HR_W;
  const c = cv.getContext('2d'), img = c.createImageData(HR_W, HR_W), d = img.data;
  const cols = HR_GEBIETE.map((g) => (mode === 'reiche' ? hrRgb(reichFarbe(g.block)) : gebietFarbe(g)));
  for (let k = 0; k < HR_W * HR_W; k++) {
    const v = hrFilled[k], l = land[k];
    if (!v || !l) continue;
    const col = cols[v - 1], o = k * 4;
    d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = Math.round(255 * l / 4);
  }
  c.putImageData(img, 0, 0);
  hrTints[mode] = { world: W, cv };
  return cv;
}
// Grenzlinien zwischen zwei Landzellen: zwischen Reichen und zwischen Gebieten desselben Reichs (zusammenhängende
// Stücke zu einer Linie zusammengefasst)
let hrBorderCache = null;
function hrBorderPaths() {
  if (hrBorderCache) return hrBorderCache;
  hrUnpack();
  const reich = new Path2D(), gebiet = new Path2D(), K = HR_K;
  const blk = (v) => HR_GEBIETE[v - 1].block;
  // senkrechte Kanten rechts der Zelle i
  for (let i = 0; i + 1 < HR_W; i++) {
    let start = -1, kind = 0;
    for (let j = 0; j <= HR_W; j++) {
      let k = 0;
      if (j < HR_W) { const a = hrRaw[j * HR_W + i], b = hrRaw[j * HR_W + i + 1]; if (a && b && a !== b) k = blk(a) === blk(b) ? 1 : 2; }
      if (k !== kind) {
        if (kind) { const p = kind === 2 ? reich : gebiet; p.moveTo((i + 1) * K, start * K); p.lineTo((i + 1) * K, j * K); }
        kind = k; start = j;
      }
    }
  }
  // waagrechte Kanten unter der Zelle j
  for (let j = 0; j + 1 < HR_W; j++) {
    let start = -1, kind = 0;
    for (let i = 0; i <= HR_W; i++) {
      let k = 0;
      if (i < HR_W) { const a = hrRaw[j * HR_W + i], b = hrRaw[(j + 1) * HR_W + i]; if (a && b && a !== b) k = blk(a) === blk(b) ? 1 : 2; }
      if (k !== kind) {
        if (kind) { const p = kind === 2 ? reich : gebiet; p.moveTo(start * K, (j + 1) * K); p.lineTo(i * K, (j + 1) * K); }
        kind = k; start = i;
      }
    }
  }
  hrBorderCache = { reich, gebiet };
  return hrBorderCache;
}

// mode: 'reiche' oder 'grafschaften' (Tönung und welche Grenzen); alpha: Deckkraft der Tönung.
// v: Ausschnitt aus drawMap (Welt → Bild: (x - ox) * s + dx).
export function drawHerrschaften(c, v, W, { mode, alpha = 0.5, lines = true }) {
  if (typeof Path2D === 'undefined') return;
  const N = W.N;
  c.save();
  c.globalAlpha = alpha;
  c.imageSmoothingEnabled = true;
  c.drawImage(hrTintCanvas(W, mode), v.dx - v.ox * v.s, v.dy - v.oy * v.s, N * v.s, N * v.s);
  c.globalAlpha = 1;
  if (lines) {
    const b = hrBorderPaths();
    c.save();
    c.translate(v.dx - v.ox * v.s, v.dy - v.oy * v.s); c.scale(v.s, v.s);
    c.lineJoin = 'round';
    if (mode === 'grafschaften') {
      c.strokeStyle = 'rgba(40,24,12,0.55)'; c.lineWidth = Math.max(0.8, Math.min(1.4, v.s * 4)) / v.s; c.stroke(b.gebiet);
    }
    c.strokeStyle = 'rgba(250,240,215,0.55)'; c.lineWidth = 4 / v.s; c.stroke(b.reich);
    c.strokeStyle = 'rgba(48,20,10,0.9)'; c.lineWidth = 1.8 / v.s; c.stroke(b.reich);
    c.restore();
  }
  c.restore();
}

// Namen der Reiche (kind 'reiche') oder der Gebiete ('grafschaften'). placed: schon belegte Rechtecke (Orte); die Namen
// weichen ihnen aus und kommen dazu.
export function drawHerrschaftNamen(c, v, kind, placed = []) {
  const cw = c.canvas.clientWidth || c.canvas.width, ch = c.canvas.clientHeight || c.canvas.height;
  c.save();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const fits = (box) => box.x1 > 0 && box.y1 > 0 && box.x0 < cw && box.y0 < ch && !placed.some((o) => box.x0 < o.x1 && box.x1 > o.x0 && box.y0 < o.y1 && box.y1 > o.y0);
  if (kind === 'reiche') {
    // Größte Stücke zuerst; Name des Reichs groß, der Herrscher klein darunter
    for (const r of HR_REICHE.slice().sort((a, b) => b.area - a.area)) {
      const x = v.dx + (r.x - v.ox) * v.s, y = v.dy + (r.y - v.oy) * v.s, rad = r.r * v.s;
      if (rad < 12) continue;
      const { name, herr } = reichKurz(r.block);
      const fs = Math.max(11, Math.min(22, rad / 3.6));
      c.font = `600 ${fs}px "IM Fell English SC", "Alegreya", Georgia, serif`;
      if ('letterSpacing' in c) c.letterSpacing = `${Math.round(fs * 0.12)}px`;
      const tw = c.measureText(name).width;
      // Der Name darf über das Reich hinausragen (aufs Meer, zum Nachbarn), nur nicht zu weit
      if (tw > Math.max(rad * 6, 90)) continue;
      const box = { x0: x - tw / 2 - 3, y0: y - fs * 0.7, x1: x + tw / 2 + 3, y1: y + fs * (herr ? 1.5 : 0.6) };
      if (!fits(box)) continue;
      placed.push(box);
      c.lineWidth = 3.5; c.strokeStyle = 'rgba(250,242,222,0.75)'; c.strokeText(name, x, y);
      c.fillStyle = 'rgba(40,22,10,0.95)'; c.fillText(name, x, y);
      if (herr && rad > 34) {
        const f2 = Math.max(10, fs * 0.6);
        c.font = `italic 500 ${f2}px "Alegreya", Georgia, serif`;
        if ('letterSpacing' in c) c.letterSpacing = '0px';
        c.lineWidth = 3; c.strokeText(herr, x, y + fs * 0.95); c.fillText(herr, x, y + fs * 0.95);
      }
    }
  } else {
    // Gebiete: nur wenn der Name in die Fläche passt, große zuerst
    for (const g of HR_GEBIETE.slice().sort((a, b) => b.area - a.area)) {
      const x = v.dx + (g.lab[0] - v.ox) * v.s, y = v.dy + (g.lab[1] - v.oy) * v.s, rad = g.lab[2] * v.s;
      if (rad < 9 || x < -60 || y < -30 || x > cw + 60 || y > ch + 30) continue;
      const fs = Math.max(10, Math.min(15, rad / 3));
      c.font = `600 ${fs}px "IM Fell English SC", "Alegreya", Georgia, serif`;
      if ('letterSpacing' in c) c.letterSpacing = '0.5px';
      const tw = c.measureText(g.name).width;
      if (tw > rad * 3.2) continue;
      const box = { x0: x - tw / 2 - 2, y0: y - fs * 0.6, x1: x + tw / 2 + 2, y1: y + fs * 0.6 };
      if (!fits(box)) continue;
      placed.push(box);
      c.lineWidth = 3; c.strokeStyle = 'rgba(250,242,222,0.7)'; c.strokeText(g.name, x, y);
      c.fillStyle = 'rgba(40,22,10,0.92)'; c.fillText(g.name, x, y);
    }
  }
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  c.restore();
  return placed;
}

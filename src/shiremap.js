// Karte der Grafschaften für die Mehrspieler-Lobby. Die Welt gibt es dann noch nicht (der Gastgeber erschafft sie erst
// beim Start), darum entsteht die Karte aus den Umrissen in geo.js: Meer, Land, Bergland, Flüsse und die Grafschaften,
// grob so geschnitten wie im Spiel (shires.js: Ausbreitung über Land vom Sitz aus, Schottland getrennt, begrenzte
// Reichweite). Vergebene Grafschaften tragen Farbe, Wappen und Namen ihres Spielers; ein Klick wählt eine freie.

import { COAST_GB, COAST_IRELAND, COAST_CONTINENT, COAST_SCANDINAVIA, ISLANDS, RIVERS, UPLANDS } from './geo.js';
import { MAP, GEO, GEO_SCALE, SETTLEMENTS, geoToTile, MAP_S } from './data.js';
import { SHIRES } from './shires.js';
import { drawArms } from './heraldry.js';
import { tr } from './sprache.js';
import { sym } from './symbole.js';

const LM_N = MAP / 8, LM_CELL = MAP / LM_N;              // Raster: 8 Kacheln je Zelle
const LM_REACH = { en: 200 * MAP_S, wa: 200 * MAP_S, sc: 200 * MAP_S, ir: 200 * MAP_S, nd: 144 * MAP_S, fr: 144 * MAP_S, fl: 144 * MAP_S, aq: 144 * MAP_S, ok: 144 * MAP_S, de: 144 * MAP_S, dk: 144 * MAP_S, pl: 144 * MAP_S, se: 176 * MAP_S, no: 176 * MAP_S, hu: 160 * MAP_S, ka: 160 * MAP_S, le: 160 * MAP_S, an: 160 * MAP_S };   // Reichweite in Kacheln
const LM_REALMS = [['ENGLAND', -1.2, 52.55], ['WALES', -3.75, 52.25], ['SCHOTTLAND', -4.3, 57.15], ['IRLAND', -8.1, 53.25], ['NORMANDIE', -0.45, 48.95], ['FRANKREICH', 2.6, 47.9], ['ANJOU', -0.2, 47.55], ['AQUITANIEN', 0.2, 45.4], ['TOULOUSE', 2.0, 43.75], ['PROVENCE', 5.9, 43.65], ['BURGUND', 4.6, 47.0], ['DAS REICH', 10.0, 51.3], ['BAYERN', 12.0, 48.4], ['DÄNEMARK', 10.0, 55.9],
  ['POLEN', 19.0, 52.0], ['NIEDERLANDE', 5.4, 52.0], ['SCHWEDEN', 14.8, 57.8], ['NORWEGEN', 8.0, 58.75], ['ÖSTERREICH', 14.8, 47.8], ['HOCHBURGUND', 7.4, 46.75], ['UNGARN', 19.6, 47.0],
  ['ITALIEN', 11.2, 44.3], ['SIZILIEN', 15.6, 40.0], ['KASTILIEN', -3.6, 40.8], ['LEÓN', -5.9, 42.2], ['ARAGÓN', -0.4, 41.6], ['NAVARRA', -1.7, 42.75], ['PORTUGAL', -8.2, 39.9], ['AL-ANDALUS', -4.6, 37.6]];
// Reichsnamen stehen groß und gesperrt („D Ä N E M A R K“). Übersetzt wird zuerst die große Form (eigene Einträge, wo die
// Karte das Land meint: „SCHWEDEN“), sonst der Name in gewöhnlicher Schreibung („Dänemark“), danach groß (W43)
function lmReichName(n) {
  let t = tr(n);
  if (t === n) {
    const k = n.toLocaleLowerCase('de').replace(/(^|[\s-])(\p{L})/gu, (a, b, z) => b + z.toLocaleUpperCase('de')), u = tr(k);
    if (u !== k) t = u.toLocaleUpperCase();
  }
  return t.split('').join(' ');
}
const LM_MAX_ASPECT = 1.33;                                  // Ausschnitt höchstens 1,33-mal so hoch wie breit
const LM_CITIES = ['london', 'york', 'paris', 'dublin', 'edinburgh', 'bordeaux', 'toulouse', 'marseille', 'lyon', 'koeln', 'luebeck', 'wien', 'prag', 'krakau',
  'utrecht', 'linkoeping', 'gran', 'mailand', 'venedig', 'rom', 'neapel', 'palermo', 'toledo', 'leon', 'barcelona', 'lissabon', 'sevilla'];
let LM = null;

const lmTile = ([lon, lat]) => geoToTile(lon, lat);
const lmSite = (id) => SETTLEMENTS.find((s) => s.id === id);

// Land im Raster: 1 Großbritannien, 5 Schottland (nördlich von 55,74°), 2 Irland, 3 Festland, 6+ kleine Inseln
function lmLand() {
  const land = new Uint8Array(LM_N * LM_N);
  const polys = [[COAST_GB, 1], [COAST_IRELAND, 2], [COAST_CONTINENT, 3], [COAST_SCANDINAVIA, 4], ...ISLANDS.map((p, k) => [p, 6 + k])];
  const xs = [];
  for (const [poly, key] of polys) {
    const P = poly.map((q) => { const t = lmTile(q); return { x: t.x / LM_CELL, y: t.y / LM_CELL }; });
    for (let j = 0; j < LM_N; j++) {
      const yc = j + 0.5;
      xs.length = 0;
      for (let k = 0; k < P.length; k++) { const p = P[k], q = P[(k + 1) % P.length]; if ((p.y <= yc) !== (q.y <= yc)) xs.push(p.x + ((yc - p.y) / (q.y - p.y)) * (q.x - p.x)); }
      xs.sort((u, v) => u - v);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const x0 = Math.max(0, Math.ceil(xs[k] - 0.5)), x1 = Math.min(LM_N - 1, Math.floor(xs[k + 1] - 0.5));
        for (let x = x0; x <= x1; x++) land[j * LM_N + x] = key === 1 && GEO.latN - yc * LM_CELL * GEO.dLat > 55.74 ? 5 : key;
      }
    }
  }
  return land;
}

// Grafschaften: von allen Sitzen zugleich über Land fluten (gerade 10, schräg 14, mit Gewicht), bis zur Reichweite
function lmBuild() {
  const land = lmLand(), N = LM_N;
  const ids = Object.keys(SHIRES), own = new Uint8Array(N * N), cost = new Float64Array(N * N).fill(Infinity), orig = new Uint8Array(N * N);
  const seats = ids.map((id) => {
    const s = lmSite(id), t = lmTile([s.lon, s.lat]);
    const i = Math.min(N - 1, Math.floor(t.x / LM_CELL)), j = Math.min(N - 1, Math.floor(t.y / LM_CELL));
    const home = s.realm === 'sc' ? 5 : land[j * N + i] || (s.realm === 'ir' ? 2 : ['nd', 'fr', 'fl', 'aq', 'ok', 'rh', 'de', 'dk', 'pl', 'pr', 'nl', 'se', 'no', 'at', 'ch', 'hu', 'it', 'si', 'ka', 'le', 'ar', 'na', 'pt', 'an'].includes(s.realm) ? 3 : 1);
    return { id, realm: s.realm, x: t.x, y: t.y, i, j, home, w: SHIRES[id].weight || 1, reach: (LM_REACH[s.realm] || 160 * MAP_S) / LM_CELL };
  });
  const heap = [];
  const push = (c, v, k, o) => { heap.push([c, v, k, o]); let n = heap.length - 1; while (n > 0) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { const l = 2 * n + 1, r = l + 1; let m = n; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top; };
  seats.forEach((s, n) => {
    const from = [[s.i, s.j, 0], ...(SHIRES[s.id].also || []).map((id) => { const o = lmSite(id), t = lmTile([o.lon, o.lat]); return [Math.floor(t.x / LM_CELL), Math.floor(t.y / LM_CELL), 1]; })];
    for (const [i, j, o] of from) { const v = j * N + i; cost[v] = 0; own[v] = n + 1; orig[v] = o; push(0, v, n + 1, o); }
  });
  const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]];
  while (heap.length) {
    const [c, v, k, o] = pop();
    if (c !== cost[v] || own[v] !== k) continue;
    const s = seats[k - 1], i = v % N, j = (v - i) / N;
    for (const [di, dj, d] of nb) {
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
      const u = nj * N + ni, nc = c + d * s.w;
      // Die Reichweite bleibt dieselbe Strecke, auch wenn das Gewicht die Schritte verbilligt; York nimmt nur sein Umland
      if (nc / s.w > s.reach || (o && nc / s.w > 4.5) || land[u] !== s.home || nc >= cost[u]) continue;
      cost[u] = nc; own[u] = k; orig[u] = o; push(nc, u, k, o);
    }
  }
  // Mitte jeder Grafschaft für Beschriftung und Hervorhebung
  const sum = seats.map(() => ({ x: 0, y: 0, n: 0 }));
  for (let v = 0; v < own.length; v++) if (own[v]) { const a = sum[own[v] - 1], i = v % N; a.x += i + 0.5; a.y += (v - i) / N + 0.5; a.n++; }
  seats.forEach((s, n) => { const a = sum[n]; s.mx = a.n ? (a.x / a.n) * LM_CELL : s.x; s.my = a.n ? (a.y / a.n) * LM_CELL : s.y; s.cells = a.n; });
  // Ausschnitt: alles Land der Inseln und alle Sitze, mit Rand
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const q of [...COAST_GB, ...COAST_IRELAND]) { const t = lmTile(q); x0 = Math.min(x0, t.x); y0 = Math.min(y0, t.y); x1 = Math.max(x1, t.x); y1 = Math.max(y1, t.y); }
  for (const s of seats) { x0 = Math.min(x0, s.x); y0 = Math.min(y0, s.y); x1 = Math.max(x1, s.x); y1 = Math.max(y1, s.y); }
  const m = 36;
  const view = { x0: Math.max(0, x0 - m), y0: Math.max(0, y0 - m), x1: Math.min(MAP, x1 + m), y1: Math.min(MAP, y1 + m) };
  // Mit ganz Frankreich ist der Ausschnitt viel höher als breit; das Pergament der Lobby hat dafür keinen Platz.
  // Darum seitlich verbreitern (Meer im Westen, Land im Osten), bis er höchstens 1,33-mal so hoch wie breit ist
  const want = (view.y1 - view.y0) / LM_MAX_ASPECT - (view.x1 - view.x0);
  if (want > 0) {
    const left = Math.min(view.x0, want / 2);
    view.x0 -= left;
    view.x1 = Math.min(MAP, view.x1 + want - left);
  }
  // Grenzen als Pfade in Kachelmaß, einmal gerechnet (beim Zoomen nur noch neu gestrichen): zwischen Grafschaften
  // desselben Reichs gestrichelt, zwischen Reichen kräftig. Gleichartige Kanten in einer Reihe werden zu einer Linie
  const grenzeG = new Path2D(), grenzeR = new Path2D(), rOf = (n) => seats[n - 1].realm;
  const art = (a, b) => (a && b && a !== b ? (rOf(a) === rOf(b) ? 1 : 2) : 0);
  const segG = [], segR = [];
  const kante = (art2, x0, y0, x1, y1) => {
    const P = art2 === 2 ? grenzeR : grenzeG; P.moveTo(x0, y0); P.lineTo(x1, y1);
    (art2 === 2 ? segR : segG).push(x0, y0, x1, y1);
  };
  for (let i = 0; i + 1 < N; i++) {
    let a0 = 0, j0 = 0;
    for (let j = 0; j <= N; j++) {
      const a1 = j < N ? art(own[j * N + i], own[j * N + i + 1]) : 0;
      if (a1 !== a0) { if (a0) kante(a0, (i + 1) * LM_CELL, j0 * LM_CELL, (i + 1) * LM_CELL, j * LM_CELL); a0 = a1; j0 = j; }
    }
  }
  for (let j = 0; j + 1 < N; j++) {
    let a0 = 0, i0 = 0;
    for (let i = 0; i <= N; i++) {
      const a1 = i < N ? art(own[j * N + i], own[(j + 1) * N + i]) : 0;
      if (a1 !== a0) { if (a0) kante(a0, i0 * LM_CELL, (j + 1) * LM_CELL, i * LM_CELL, (j + 1) * LM_CELL); a0 = a1; i0 = i; }
    }
  }
  const coastT = new Path2D();
  for (const poly of [COAST_GB, COAST_IRELAND, COAST_CONTINENT, COAST_SCANDINAVIA, ...ISLANDS]) {
    poly.forEach((q, n) => { const t = lmTile(q); if (n) coastT.lineTo(t.x, t.y); else coastT.moveTo(t.x, t.y); });
    coastT.closePath();
  }
  return { land, own, seats, ids, view, grenzeG, grenzeR, coastT, segG: Float32Array.from(segG), segR: Float32Array.from(segR) };
}

export function lobbyMapAspect() { if (!LM) LM = lmBuild(); const v = LM.view; return (v.y1 - v.y0) / (v.x1 - v.x0); }

function lmHex(h) { const n = parseInt(String(h || '#888888').slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function lmMix(a, b, t) { return [0, 1, 2].map((c) => Math.round(a[c] + (b[c] - a[c]) * t)); }

// Politische Farben: jedes Reich ein eigener blasser Ton, verwandte Herrschaften in verwandten Tönen (die Lande der
// Plantagenets rötlich, Frankreich blau, das Reich ocker, der Norden grün, der Osten violett, die iberischen Reiche
// orange, al-Andalus grünlich). Benachbarte Grafschaften eines Reichs heben sich durch leichte Aufhellung ab.
const LM_FARBE = {
  en: '#dba08a', wa: '#d39a7c', ir: '#d5b08a', nd: '#d8ae96', aq: '#e3b38c', sc: '#a6c4bb',
  fr: '#a9badb', fl: '#b8c4e0', ok: '#c1b6dc', ko: '#c9c2ae',
  rh: '#dcc68c', de: '#e4cf8a', nl: '#d3d096', at: '#e1c194', ch: '#d4c79e', it: '#cdd496', si: '#dba6b9',
  dk: '#b1d19c', se: '#a5c9a4', no: '#9fc1ae', pl: '#c9add3', pr: '#b8a6ca', hu: '#d4ada5',
  ka: '#e8bd92', le: '#ddb29c', ar: '#ebc58a', na: '#d6b78a', pt: '#bdd29c', an: '#b0d2b8',
};
const LM_ZOOM_MAX = 10;                                     // höchstens zehnmal näher als die ganze Karte
const LMV = new Map(), LMS = new WeakMap(), LMB = new WeakSet();

// Ausschnitt je Karte (nach der Kennung des Elements, damit er bleibt, wenn die Lobby ihre Tafel neu aufbaut)
function lmView(cv) {
  const f = LM.view, key = cv.id || '_';
  let v = LMV.get(key);
  if (!v) { v = { x0: f.x0, y0: f.y0, w: f.x1 - f.x0 }; LMV.set(key, v); }
  return v;
}
function lmClamp(v) {
  const f = LM.view, fw = f.x1 - f.x0, asp = (f.y1 - f.y0) / fw;
  v.w = Math.max(fw / LM_ZOOM_MAX, Math.min(fw, v.w));
  v.x0 = Math.max(f.x0, Math.min(f.x1 - v.w, v.x0));
  v.y0 = Math.max(f.y0, Math.min(f.y1 - v.w * asp, v.y0));
}
// Zoomen um den Punkt px, py (Pixel im Element, sonst die Mitte); f > 1 rückt näher heran
export function lobbyMapZoom(cv, f, px, py) {
  if (!LM) LM = lmBuild();
  const v = lmView(cv), W = cv.clientWidth || 400, H = W * lobbyMapAspect();
  if (px == null) { px = W / 2; py = H / 2; }
  const k = W / v.w, tx = v.x0 + px / k, ty = v.y0 + py / k;
  v.w /= f; lmClamp(v);
  const k2 = W / v.w;
  v.x0 = tx - px / k2; v.y0 = ty - py / k2; lmClamp(v);
}
export function lobbyMapPan(cv, dx, dy) {
  if (!LM) LM = lmBuild();
  const v = lmView(cv), k = (cv.clientWidth || 400) / v.w;
  v.x0 -= dx / k; v.y0 -= dy / k; lmClamp(v);
}
export function lobbyMapReset(cv) { LMV.delete(cv.id || '_'); }
// Wie nah die Karte gerade ist (1 = ganz Europa)
export function lobbyMapZoomLevel(cv) { if (!LM) LM = lmBuild(); return (LM.view.x1 - LM.view.x0) / lmView(cv).w; }

// Mausrad, Ziehen, Doppelklick und Knöpfe; einmal je Element. Ein Klick nach dem Ziehen wählt nichts aus
function lmBind(cv) {
  if (LMB.has(cv)) return;
  LMB.add(cv);
  const redraw = () => {
    if (cv.__lmReq) return;
    cv.__lmReq = requestAnimationFrame(() => { cv.__lmReq = 0; const st = LMS.get(cv); if (st && cv.isConnected) drawLobbyMap(cv, st); });
  };
  const at = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    const d = Math.max(-240, Math.min(240, e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY));
    lobbyMapZoom(cv, Math.exp(-d * 0.0022), ...at(e)); redraw();
  }, { passive: false });
  let down = null;
  cv.addEventListener('pointerdown', (e) => { if (e.button === 0) down = { x: e.clientX, y: e.clientY, id: e.pointerId, drag: false }; });
  cv.addEventListener('pointermove', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.drag && Math.hypot(dx, dy) < 5) return;
    if (!down.drag) { down.drag = true; try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ohne Fang */ } }
    down.x = e.clientX; down.y = e.clientY;
    cv.style.cursor = 'grabbing';
    lobbyMapPan(cv, dx, dy); redraw();
  });
  const up = (e) => {
    if (!down || e.pointerId !== down.id) return;
    if (down.drag) { cv.__lmDragEnd = performance.now(); cv.style.cursor = ''; }
    down = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('click', (e) => { if (performance.now() - (cv.__lmDragEnd || -1e9) < 350) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  cv.addEventListener('dblclick', (e) => { e.preventDefault(); lobbyMapZoom(cv, 2, ...at(e)); redraw(); });
  const box = cv.parentElement;
  if (box && !box.querySelector('.lm-zoom')) {
    const leiste = document.createElement('div');
    leiste.className = 'lm-zoom';
    leiste.innerHTML = '<button type="button" data-lm="rein" title="Näher heran (Mausrad)" aria-label="Näher heran">' + sym('naeher') + '</button>'
      + '<button type="button" data-lm="raus" title="Weiter weg (Mausrad)" aria-label="Weiter weg">' + sym('weiter') + '</button>'
      + '<button type="button" data-lm="alles" title="Ganz Europa zeigen" aria-label="Ganz Europa zeigen">' + sym('welt') + '</button>';
    leiste.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lm]'), c2 = box.querySelector('canvas');
      if (!b || !c2) return;
      e.stopPropagation();
      if (b.dataset.lm === 'alles') lobbyMapReset(c2); else lobbyMapZoom(c2, b.dataset.lm === 'rein' ? 1.8 : 1 / 1.8);
      const st = LMS.get(c2); if (st) drawLobbyMap(c2, st);
    });
    box.append(leiste);
  }
}

// Farben der Grafschaften im Raster, nur neu gerechnet, wenn sich Wahl, Zeiger oder Spieler ändern (nicht beim Zoomen)
function lmFarben(st, by) {
  const key = JSON.stringify([[...by.values()].map((p) => [p.id, p.color]), st.mine, st.hover]);
  if (LM.offKey === key) return;
  LM.offKey = key;
  const { land, own, seats } = LM, N = LM_N;
  if (!LM.img) LM.img = new ImageData(N, N);
  const d = LM.img.data, none = lmHex('#ddd3bb'), hell = [255, 250, 232];
  const reich = {};
  for (const r of Object.keys(LM_FARBE)) reich[r] = lmHex(LM_FARBE[r]);
  const tone = seats.map((s, n) => lmMix(reich[s.realm] || lmHex('#e4d3a6'), hell, [0, 0.16, 0.3][n % 3]));
  d.fill(0);
  for (let v = 0; v < N * N; v++) {
    if (!land[v]) continue;
    let col = none;
    const k2 = own[v];
    if (k2) {
      const s = seats[k2 - 1], p = by.get(s.id);
      col = p ? lmMix(tone[k2 - 1], lmHex(p.color), s.id === st.mine ? 0.66 : 0.5) : tone[k2 - 1];
      if (s.id === st.hover) col = lmMix(col, [255, 252, 236], p ? 0.25 : 0.55);
    }
    const o = v * 4; d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
  }
  if (!LM.off) { LM.off = document.createElement('canvas'); LM.off.width = N; LM.off.height = N; }
  LM.off.getContext('2d').putImageData(LM.img, 0, 0);
}

// Zeichnen. st: { seats: [{ id, by, color, arms }], mine, hover }. Weit weg: Reiche groß, wenige Städte; näher heran
// stehen die Namen aller Grafschaften da (soweit Platz ist), und die Reichsnamen treten zurück
// Grenzstücke im sichtbaren Ausschnitt (Kachelmaß, mit Rand) als frische Pfade
function lmSichtPfade(v, hT) {
  const m = LM_CELL * 2, x0 = v.x0 - m, y0 = v.y0 - m, x1 = v.x0 + v.w + m, y1 = v.y0 + hT + m;
  const bau = (S) => {
    const P = new Path2D();
    for (let q = 0; q < S.length; q += 4) {
      const ax = S[q], ay = S[q + 1], bx = S[q + 2], byy = S[q + 3];
      if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(ay, byy) < y0 || Math.min(ay, byy) > y1) continue;
      P.moveTo(ax, ay); P.lineTo(bx, byy);
    }
    return P;
  };
  return { g: bau(LM.segG), r: bau(LM.segR) };
}

export function drawLobbyMap(cv, st) {
  if (!LM) LM = lmBuild();
  LMS.set(cv, st);
  lmBind(cv);
  const { seats } = LM, v = lmView(cv);
  lmClamp(v);
  const dpr = Math.min(window.devicePixelRatio || 1, 2), W = cv.clientWidth || 400, H = Math.round(W * lobbyMapAspect());
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  cv.style.height = `${H}px`;
  const c = cv.getContext('2d');
  const k = W / v.w, X = (x) => (x - v.x0) * k, Y = (y) => (y - v.y0) * k, z = (LM.view.x1 - LM.view.x0) / v.w;
  const kachel = () => c.setTransform(dpr * k, 0, 0, dpr * k, -v.x0 * k * dpr, -v.y0 * k * dpr);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Meer
  const sea = c.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#9fb6b6'); sea.addColorStop(1, '#b4c5bd');
  c.fillStyle = sea; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(70,100,110,0.16)'; c.lineWidth = 1;
  for (let y = 10; y < H; y += 14) { c.beginPath(); for (let x = 0; x <= W; x += 8) c.lineTo(x, y + Math.sin(x * 0.09 + y) * 1.4); c.stroke(); }
  // Flächen der Grafschaften im Raster, weich vergrößert, an der Küste scharf beschnitten
  const by = new Map((st.seats || []).filter((s) => s.by || s.id === st.mine).map((s) => [s.id, s]));
  lmFarben(st, by);
  c.save();
  kachel();
  c.clip(LM.coastT);
  c.imageSmoothingEnabled = true;
  c.drawImage(LM.off, 0, 0, MAP, MAP);
  // Bergland als weicher Schatten, Flüsse (Strichbreiten in Pixeln, darum durch k)
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const u of UPLANDS) {
    c.strokeStyle = `rgba(110,84,50,${Math.min(0.2, u.a * 0.4)})`; c.lineWidth = Math.max(3, u.r * GEO_SCALE * k * 1.4) / k;
    c.beginPath(); u.pts.forEach((q, n) => { const t = lmTile(q); if (n) c.lineTo(t.x, t.y); else c.moveTo(t.x, t.y); });
    if (u.pts.length === 1) { const t = lmTile(u.pts[0]); c.lineTo(t.x + 0.1 / k, t.y); }
    c.stroke();
  }
  c.strokeStyle = 'rgba(70,110,140,0.75)'; c.lineWidth = Math.min(2.2, 0.8 + z * 0.15) / k;
  for (const r of RIVERS) { c.beginPath(); r.pts.forEach((q, n) => { const t = lmTile(q); if (n) c.lineTo(t.x, t.y); else c.moveTo(t.x, t.y); }); c.stroke(); }
  // Grenzen: zwischen Grafschaften fein gestrichelt, zwischen Reichen kräftig
  // Ab etwa 1,5-fach nur die sichtbaren Stücke streichen: ein gestrichelter Pfad über ganz Europa hat bei starkem
  // Zoom zu viele Strichstücke, dann lässt der Browser den ganzen Strich weg
  const sicht = z < 1.5 ? null : lmSichtPfade(v, H / k);
  c.strokeStyle = `rgba(92,62,30,${Math.min(0.7, 0.5 + z * 0.03)})`; c.lineWidth = Math.min(1.3, 0.75 + z * 0.06) / k; c.setLineDash([2.5 / k, 2 / k]);
  c.stroke(sicht ? sicht.g : LM.grenzeG);
  c.setLineDash([]);
  c.strokeStyle = 'rgba(78,40,22,0.8)'; c.lineWidth = Math.min(2.6, 1.5 + z * 0.1) / k;
  c.stroke(sicht ? sicht.r : LM.grenzeR);
  c.restore();
  // Küste
  c.save(); kachel(); c.strokeStyle = '#4a3420'; c.lineWidth = 1.2 / k; c.stroke(LM.coastT); c.restore();
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const drin = (x, y, m = 0) => x > -m && x < W + m && y > -m && y < H + m;
  // Reiche: weit weg groß und deutlich, näher heran blasser
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `600 ${Math.round(Math.max(10, W / 34) * Math.min(1.8, 1 + (z - 1) * 0.2))}px "IM Fell English SC", Georgia, serif`;
  c.fillStyle = `rgba(74,52,32,${z < 2.5 ? 0.36 : 0.2})`;
  for (const [name, lon, lat] of LM_REALMS) { const t = lmTile([lon, lat]), x = X(t.x), y = Y(t.y); if (drin(x, y, 40)) c.fillText(lmReichName(name), x, y); }
  // Große Städte zur Orientierung, solange die Grafschaftsnamen noch nicht dastehen
  const voll = z >= 2.2;
  if (!voll) {
    c.font = `italic 400 ${Math.max(10, Math.round(W / 46))}px "Alegreya", Georgia, serif`;
    for (const id of LM_CITIES) {
      const s = lmSite(id);
      if (!s) continue;
      const t = lmTile([s.lon, s.lat]), x = X(t.x), y = Y(t.y);
      if (!drin(x, y)) continue;
      c.fillStyle = '#3a2614'; c.beginPath(); c.arc(x, y, 1.8, 0, Math.PI * 2); c.fill();
      lmLabel(c, s.name, x + 4, y - 1, 'left', '#3a2614', 'rgba(240,228,200,0.85)');
    }
  }
  // Sitze: frei ein Turm, vergeben das Wappen des Spielers mit Namen; deine Wahl golden umrandet
  const fs = Math.max(10, Math.round(W / 42));
  for (const s of seats) {
    const p = by.get(s.id), x = X(s.x), y = Y(s.y), mine = s.id === st.mine, hov = s.id === st.hover;
    if (!drin(x, y, 24)) continue;
    if (p && p.arms) {
      const w = (mine ? 20 : 16) * Math.min(1.4, 1 + (z - 1) * 0.06);
      if (mine) { c.fillStyle = 'rgba(255,214,120,0.9)'; c.beginPath(); c.arc(x, y + w * 0.5, w * 0.82, 0, Math.PI * 2); c.fill(); }
      drawArms(c, p.arms, x, y - w * 0.08, w);
    } else {
      c.fillStyle = hov ? '#7a1a10' : '#4a3420';
      c.beginPath(); c.moveTo(x - 4, y + 4); c.lineTo(x - 4, y - 2); c.lineTo(x - 2.6, y - 2); c.lineTo(x - 2.6, y - 4); c.lineTo(x - 1, y - 4); c.lineTo(x - 1, y - 2); c.lineTo(x + 1, y - 2); c.lineTo(x + 1, y - 4); c.lineTo(x + 2.6, y - 4); c.lineTo(x + 2.6, y - 2); c.lineTo(x + 4, y - 2); c.lineTo(x + 4, y + 4); c.closePath(); c.fill();
    }
  }
  // Namen: zuerst deine Grafschaft, die unter dem Zeiger und die vergebenen (mit Spielername), dann, wenn nah genug,
  // alle übrigen, soweit sie sich nicht überdecken
  const belegt = [];
  const frei = (x0, y0, x1, y1) => !belegt.some((r) => x0 < r[2] && x1 > r[0] && y0 < r[3] && y1 > r[1]);
  const reihe = seats.filter((s) => s.id === st.mine || s.id === st.hover || by.has(s.id))
    .sort((a, b) => (b.id === st.mine) - (a.id === st.mine) || (b.id === st.hover) - (a.id === st.hover));
  c.font = `600 ${fs}px "Alegreya", Georgia, serif`;
  for (const s of reihe) {
    const p = by.get(s.id), mine = s.id === st.mine;
    const x = X(s.x), y = Y(s.y) + (p && p.arms ? (mine ? 26 : 22) : 13);
    if (!drin(x, y, 60)) continue;
    const txt = p && p.by ? `${SHIRES[s.id].name} · ${p.by}` : SHIRES[s.id].name, w = c.measureText(txt).width;
    lmLabel(c, txt, x, y, 'center', mine ? '#5a1a08' : '#2a1a0c', 'rgba(250,240,214,0.92)');
    belegt.push([x - w / 2 - 2, y - fs * 0.6, x + w / 2 + 2, y + fs * 0.6]);
  }
  if (voll) {
    const fk = Math.round(Math.max(9, W / 60) * Math.min(1.35, 0.85 + z * 0.08));
    c.font = `500 ${fk}px "Alegreya", Georgia, serif`;
    for (const s of seats.slice().sort((a, b) => b.cells - a.cells)) {
      if (reihe.includes(s)) continue;
      const x = X(s.x), y = Y(s.y) + 11;
      if (!drin(x, y)) continue;
      const txt = SHIRES[s.id].name, w = c.measureText(txt).width;
      const r = [x - w / 2 - 2, y - fk * 0.6, x + w / 2 + 2, y + fk * 0.6];
      if (!frei(...r)) continue;
      lmLabel(c, txt, x, y, 'center', '#3a2614', 'rgba(246,236,210,0.85)');
      belegt.push(r);
    }
  }
}

function lmLabel(c, text, x, y, align, ink, halo) {
  c.textAlign = align; c.textBaseline = 'middle';
  c.lineJoin = 'round'; c.lineWidth = 3.2; c.strokeStyle = halo; c.strokeText(text, x, y);
  c.fillStyle = ink; c.fillText(text, x, y);
}

// Welche Grafschaft liegt unter dem Zeiger (Fläche, sonst der nächste Sitz in 18 Pixeln)?
export function lobbyMapPick(cv, px, py) {
  if (!LM) LM = lmBuild();
  const { own, seats } = LM, v = lmView(cv), W = cv.clientWidth || 400, k = W / v.w;
  const tx = v.x0 + px / k, ty = v.y0 + py / k;
  let best = null, bd = 18 / k;
  for (const s of seats) { const d = Math.hypot(s.x - tx, s.y - ty); if (d < bd) { bd = d; best = s.id; } }
  if (best) return best;
  const i = Math.floor(tx / LM_CELL), j = Math.floor(ty / LM_CELL);
  if (i < 0 || j < 0 || i >= LM_N || j >= LM_N) return null;
  const n = own[j * LM_N + i];
  return n ? seats[n - 1].id : null;
}

// Für Tests: wo ein Sitz auf der gezeichneten Karte liegt (Pixel im Element)
export function lobbyMapSeatPos(cv, id) {
  if (!LM) LM = lmBuild();
  const s = LM.seats.find((x) => x.id === id), v = lmView(cv), k = (cv.clientWidth || 400) / v.w;
  return s ? { x: (s.x - v.x0) * k, y: (s.y - v.y0) * k } : null;
}

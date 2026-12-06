// Sucht Plätze für zusätzliche Dörfer in den großen Lücken zwischen den Orten (DESIGN.md „Mehr Dörfer“).
// Lädt das Spiel ohne Fenster, erzeugt die Welt und wählt auf einem groben Raster Plätze aus, die mindestens D Felder
// von jedem Ort entfernt sind. Bevorzugt werden Täler an Flüssen und Plätze an Straßen; Gebirge, Wald und Küstensaum
// meiden die Dörfer. Ausgabe: JSON mit Feld, Länge/Breite, Gegend und Lage (Fluss, Straße, Hügel).
// Aufruf: node tools/doerfer_platz.cjs <D> <ausgabe.json>
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const D = +(process.argv[2] || 150), OUT = process.argv[3];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json' };
(async () => {
  const browser = await chromium.launch({ args: ['--js-flags=--max-old-space-size=4096'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', (e) => console.error('Seitenfehler', e.message));
  await page.route('http://game.local/**', (r) => { const f = path.join(ROOT, new URL(r.request().url()).pathname); r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.goto('http://game.local/index.html');
  await page.waitForTimeout(800);
  await page.click('#btn-new');
  await page.waitForFunction(() => window.__ritter && window.__ritter.started && !window.__ritter.loadingArt, null, { timeout: 400000 }).catch(() => {});
  const res = await page.evaluate(async (D) => {
    const G = window.__ritter, W = G.world, N = W.N, tl = W.tiles;
    const data = await import('/src/data.js');
    const { T, GEO } = data;
    const { herrschaftAt } = await import('/src/herrschaften.js');
    const sites = W.sites.filter((s) => !['mine', 'einsiedelei', 'lager'].includes(s.type) && !s.klein);
    const settled = new Set(sites.map((s) => s.land));
    // Nur Gebiete der Karte 1194, in denen schon ein Ort liegt (kein Dorf auf dem Balkan oder in Griechenland)
    const gebOrte = new Map();
    for (const s of sites) { const g = herrschaftAt(s.tx, s.ty); if (g) (gebOrte.get(g.id) || gebOrte.set(g.id, []).get(g.id)).push(s); }
    const h = (x, y, k) => { let v = Math.imul(x * 374761393 + y * 668265263 + k * 2147483647, 1274126177) >>> 0; v ^= v >>> 13; v = Math.imul(v, 1103515245) >>> 0; return (v >>> 0) / 4294967296; };
    const count = (x, y, r, t) => { let n = 0; for (let oy = -r; oy <= r; oy += 2) for (let ox = -r; ox <= r; ox += 2) { const xx = x + ox, yy = y + oy; if (xx >= 0 && yy >= 0 && xx < N && yy < N && tl[yy * N + xx] === t) n++; } return n; };
    const near = (x, y, r, pred) => { for (let rr = 1; rr <= r; rr++) for (let oy = -rr; oy <= rr; oy++) for (let ox = -rr; ox <= rr; ox++) { if (Math.max(Math.abs(ox), Math.abs(oy)) !== rr) continue; const xx = x + ox, yy = y + oy; if (xx >= 0 && yy >= 0 && xx < N && yy < N && pred(tl[yy * N + xx], yy * N + xx)) return rr; } return 0; };
    // Kandidaten auf einem Raster von 8 Feldern
    const S = 8, cand = [];
    for (let y = 40; y < N - 40; y += S) for (let x = 40; x < N - 40; x += S) {
      const jx = x + Math.floor(h(x, y, 1) * S), jy = y + Math.floor(h(x, y, 2) * S);
      const i = jy * N + jx, t = tl[i];
      if (t === T.WATER || t === T.ROAD || t === T.BRIDGE || !settled.has(W.landId[i])) continue;
      const g = herrschaftAt(jx, jy);
      if (!g || !gebOrte.has(g.id)) continue;
      cand.push([jx, jy]);
    }
    // Bewertung erst für die Kandidaten, die nach dem Abstand überhaupt in Frage kommen
    const C = D, grid = new Map();
    const key = (x, y) => (Math.floor(x / C) * 100000 + Math.floor(y / C));
    const add = (p) => { const k = key(p.x, p.y); (grid.get(k) || grid.set(k, []).get(k)).push(p); };
    for (const s of sites) add({ x: s.tx, y: s.ty, alt: 1, r: s.clear || 6 });
    const frei = (x, y) => {
      const cx = Math.floor(x / C), cy = Math.floor(y / C);
      for (let yy = cy - 1; yy <= cy + 1; yy++) for (let xx = cx - 1; xx <= cx + 1; xx++) for (const p of grid.get(xx * 100000 + yy) || []) if (Math.hypot(p.x - x, p.y - y) < D) return false;
      return true;
    };
    const vor = cand.filter(([x, y]) => frei(x, y));
    const scored = [];
    for (const [x, y] of vor) {
      const hills = count(x, y, 8, T.HILLS), forest = count(x, y, 6, T.FOREST), water = count(x, y, 4, T.WATER);
      if (water > 0 || hills > 60) continue;
      const fluss = near(x, y, 16, (t, i) => t === T.WATER && !W.sea[i]);
      const meer = near(x, y, 10, (t, i) => W.sea[i]);
      const strasse = near(x, y, 14, (t) => t === T.ROAD || t === T.BRIDGE);
      let sc = h(x, y, 3) * 4 - hills * 0.08 - forest * 0.05;
      if (fluss) sc += 3 - fluss * 0.1;
      if (strasse) sc += 2.5 - strasse * 0.12;
      if (meer && meer < 6) sc -= 1;
      scored.push({ x, y, sc, fluss: !!fluss, strasse: !!strasse, meer: !!meer, hills });
    }
    // Größte Lücke zuerst: Kandidaten nach Abstand zum nächsten Ort in Bändern, innerhalb des Bandes nach Güte
    const dist0 = (x, y) => { let best = Infinity; const cx = Math.floor(x / C), cy = Math.floor(y / C); for (let R = 1; R < 30; R++) { for (let yy = cy - R; yy <= cy + R; yy++) for (let xx = cx - R; xx <= cx + R; xx++) { if (Math.max(Math.abs(xx - cx), Math.abs(yy - cy)) !== R && R > 1) continue; for (const p of grid.get(xx * 100000 + yy) || []) best = Math.min(best, Math.hypot(p.x - x, p.y - y)); } if (best < (R - 1) * C) break; } return best; };
    for (const c of scored) c.d0 = dist0(c.x, c.y);
    scored.sort((a, b) => (Math.floor(b.d0 / (D * 0.75)) - Math.floor(a.d0 / (D * 0.75))) || b.sc - a.sc);
    const out = [];
    for (const c of scored) {
      if (!frei(c.x, c.y)) continue;
      const p = { x: c.x, y: c.y, alt: 0 }; add(p);
      // Gegend: die des nächsten Ortes im selben Gebiet und auf derselben Landmasse, sonst des nächsten auf der Landmasse
      let best = null, bd = Infinity;
      const land = W.landId[c.y * N + c.x], g = herrschaftAt(c.x, c.y);
      for (const s of gebOrte.get(g.id)) if (s.land === land) { const d = Math.hypot(s.tx - c.x, s.ty - c.y); if (d < bd) { bd = d; best = s; } }
      if (!best) for (const s of sites) if (s.land === land) { const d = Math.hypot(s.tx - c.x, s.ty - c.y); if (d < bd) { bd = d; best = s; } }
      const lon = GEO.lonW + (c.x + 0.5) * GEO.dLon, lat = GEO.latN - (c.y + 0.5) * GEO.dLat;
      out.push({ x: c.x, y: c.y, lon: +lon.toFixed(3), lat: +lat.toFixed(3), r: best ? best.realm : null, g: g.id, nah: best ? best.id : null, d: Math.round(bd), fluss: c.fluss, strasse: c.strasse, meer: c.meer, huegel: c.hills });
    }
    // Neue Abdeckung messen
    const alle = sites.map((s) => ({ x: s.tx, y: s.ty })).concat(out);
    const nn = alle.map((a) => { let d = Infinity; for (const b of alle) if (b !== a) d = Math.min(d, Math.hypot(a.x - b.x, a.y - b.y)); return d; }).sort((a, b) => a - b);
    const q = (p) => Math.round(nn[Math.floor(nn.length * p)]);
    const proGegend = {}; for (const o of out) proGegend[o.r] = (proGegend[o.r] || 0) + 1;
    return { D, neu: out.length, vorher: sites.length, nn: { p10: q(0.1), p50: q(0.5), p90: q(0.9) }, proGegend, out };
  }, D);
  console.log(JSON.stringify({ ...res, out: undefined }));
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(res.out));
  await browser.close();
})();

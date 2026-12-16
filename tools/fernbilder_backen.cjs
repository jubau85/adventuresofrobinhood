// Fernbilder aus der Grundfigur backen: dieselbe 3D-Figur wie in der Nahansicht (src/nah3d.js, src/grund3d.js), im
// Browser (Playwright, SwiftShader) in 8 Richtungen und allen Bildern je Bewegung auf Bögen gezeichnet. Danach packt
// tools/fernbilder_packen.py (verkleinern, Umriss, Maske, figuren.js, griffe_daten.js).
//   ROOT=<spielordner> OUT=<arbeitsordner> [KEYS=soldat,bauer,...] [NUR=gehen,reiten] [RICHTUNGEN=0,2] [ID=<kennung>]
//   [IDS=key:id,...] node tools/fernbilder_backen.cjs
// Ohne KEYS alle Figuren aus FIG3D außer den Ritterinnen (die Heldin bleibt beim Meshy-Körper), dazu 'ritter'
// (Ritter der Herren, Grundfigur held_ritter). Je Figur ein Ordner <OUT>/<key>/ mit <bewegung>.png (Zelle 448, doppelte
// Größe: Figur 180 Bildpunkte, Fußpunkt bei 224, 336) und backen.json (Bewegungen, Punkte, Griffe in einfacher Größe).
// Die Wappen- und Kittelfarbe ist Cyan (#00e0e0), damit tools/sprite_pack.py daraus die Maske zum Umfärben macht.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.dirname(__dirname);
const OUT = process.env.OUT;
if (!OUT) { console.error('OUT fehlt'); process.exit(2); }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.ktx2': 'application/octet-stream' };
const ZELLE = 448, FX = 224, FY = 336, FIGPX = 180, CYAN = process.env.CYAN || '#00e0e0';

(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 });
  const fehler = []; page.on('pageerror', (e) => fehler.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { const t = m.text(); if (!/GL Driver|GPU stall|Automatic fallback|WebGL/.test(t)) console.log('konsole', t.slice(0, 300)); } });
  await page.route('http://game.local/**', (r) => {
    const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname));
    fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: 'nf' });
  });
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.goto('http://game.local/index.html');
  await page.waitForTimeout(1500);
  const stand = await page.evaluate(async ({ ZELLE, FX, FY, FIGPX, CYAN }) => {
    const N = await import('/src/nah3d.js'), G3 = await import('/src/grund3d.js'), F = await import('/src/figuren.js');
    window.__nah3dBacken(true);
    N.nah3dAn(5);
    for (let i = 0; i < 600 && window.__nah3d().zustand !== 'bereit'; i++) await new Promise((r) => setTimeout(r, 100));
    const ZIVIL = new Set(['bauer', 'buerger', 'handwerker', 'frau', 'kind']);
    const GANG = new Set(['gehen', 'laufen', 'eimer', 'schleichen', 'huepfen']);
    const BEWAFFNET = (k) => k === 'ritter' || k === 'jaeger' || k.startsWith('soldat');
    const fb = window.__fb = { N, G3, F, pool: [] };
    // Bewegungen einer Figur: Spielname -> Bilder, Quelle (Bewegung der Grundfigur), Art der Abtastung
    fb.plan = (key) => {
      const M = key === 'ritter' ? F.HERO3D.ritter : F.FIG3D[key], g3key = key === 'ritter' ? 'held_ritter' : key;
      const basis = g3key.replace(/_(gael|kymr|maur|nord|polen|ungarn|sarazen)$/, '');
      const g = basis === 'frau' ? 'frau' : basis === 'kind' ? 'kind' : 'mann';
      const out = [];
      for (const [anim, A] of Object.entries(M.bewegungen)) {
        if (anim.endsWith('_nah')) continue;
        const reiter = anim === 'reiten' || anim === 'reiten_schlag' || anim === 'reiten_stich';
        let name = anim;
        if (anim === 'stich') name = 'speer_stoss';
        else if (anim === 'nachladen') name = 'armbrust_spannen';
        else if (anim === 'reiten') name = BEWAFFNET(key) ? 'reiten_waffe' : 'reiten';
        const bw = GANG.has(anim) ? G3.g3Bewegung(g, g3key, anim) : G3.g3Bewegung(g, g3key, name);
        if (!bw) { out.push({ anim, fehlt: true }); continue; }
        const gang = GANG.has(anim) && bw.gang;
        out.push({ anim, name: bw.name, bilder: A.bilder, reiter, nah: reiter && !!M.bewegungen[`${anim}_nah`],
          art: gang ? 'gang' : bw.schleife ? 'schleife' : 'einmal', zyklus: gang ? bw.dauer / bw.gang[0] : bw.dauer, takt: gang ? bw.gang[1] : 1, dauer: gang ? bw.dauer / bw.gang[0] : bw.dauer });
      }
      return { key, g3key, g, zivil: ZIVIL.has(basis), plan: out };
    };
    // Eine Bewegung in den Richtungen dirs: Bögen als PNG (dataURL), Punkte und Griffe je Richtung und Bild
    fb.anim = async (job) => {
      const { key, g3key, zivil, anim, name, bilder: n, reiter, art, dirs, id } = job;
      const ss = FIGPX / 26, kf = FIGPX / 2 / 26;
      const specs = [];
      for (const d of dirs) for (let i = 0; i < n; i++) specs.push({ d, i });
      const cv = document.createElement('canvas'); cv.width = n * ZELLE; cv.height = dirs.length * ZELLE;
      const c = cv.getContext('2d');
      let cn = null, cnx = null;
      if (job.nah) { cn = document.createElement('canvas'); cn.width = cv.width; cn.height = cv.height; cnx = cn.getContext('2d'); }
      for (const cx of [c, cnx]) if (cx) { cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high'; }
      const punkte = { Hips: [], LeftHand: [], RightHand: [] }, griffe = [];
      const fertig = new Array(specs.length).fill(false);
      const args = (k) => {
        const { d, i } = specs[k], ri = [Math.sin(d * Math.PI / 4), Math.cos(d * Math.PI / 4)];
        let g3 = null, lauf = null;
        if (art === 'gang') lauf = { z: (i / n) / job.takt, s: 0 };
        // Schleifen wie im Spiel (render.js loop): Bild i zeigt den Anteil i/n, einmalige Bewegungen Anfang bis Ende
        else g3 = { name, q: art === 'schleife' ? i / n : n > 1 ? i / (n - 1) : 0 };
        return [g3key, anim, 0, CYAN, ss, ri, 0, 0, lauf, g3, reiter];
      };
      // Je Figur und Kennung eigene Einheiten (das Aussehen merkt sich grund3d.js je Einheit), alle mit derselben Kennung
      const sig = `${g3key}|${id}`;
      if (fb.sig !== sig) { fb.sig = sig; fb.pool = []; }
      for (let k = 0; k < specs.length; k++) if (!fb.pool[k]) fb.pool[k] = { id, kind: zivil ? 'peasant' : 'soldat', tunic: CYAN };
      let runden = 0;
      const t0 = performance.now();
      while (fertig.some((x) => !x) && runden < 400) {
        runden++;
        for (let k = 0; k < specs.length; k++) if (!fertig[k]) N.nah3dFigur(fb.pool[k], ...args(k));
        N.nah3dNeuesBild();
        let neu = 0;
        for (let k = 0; k < specs.length; k++) {
          if (fertig[k]) continue;
          const r = N.nah3dFigur(fb.pool[k], ...args(k));
          if (!r) continue;
          const { d, i } = specs[k], row = dirs.indexOf(d);
          c.setTransform(ss, 0, 0, ss, i * ZELLE + FX, row * ZELLE + FY);
          if (reiter && r.malenBein) r.malenBein(c);
          r.malen(c);
          if (cnx) { cnx.setTransform(ss, 0, 0, ss, i * ZELLE + FX, row * ZELLE + FY); r.malen(cnx); }
          for (const p of Object.keys(punkte)) { const q = r.pt(p); punkte[p][row * n + i] = q ? [+(FX / 2 + q.x * kf).toFixed(1), +(FY / 2 + q.y * kf).toFixed(1)] : null; }
          const gr = r.pt('_griff');
          griffe[row * n + i] = gr ? [Math.round(gr.dx * 2 * 90 / 26), Math.round(gr.dy * 2 * 90 / 26), Math.round(gr.vx * 100), Math.round(gr.vy * 100),
            Math.round(gr.zp * 100), Math.round(gr.zm * 100)] : null;
          if (job.pruef) (fb.wer || (fb.wer = [])).push([d, i, window.__nah3dWer(fb.pool[k])]);
          fertig[k] = true; neu++;
        }
        if (!neu) await new Promise((r) => setTimeout(r, 40));
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (fertig.some((x) => !x)) return { fehler: `${key} ${anim}: ${fertig.filter((x) => !x).length} Figuren nicht gezeichnet`, stand: window.__nah3d() };
      const wer = fb.wer; fb.wer = null;
      return { wer, bild: cv.toDataURL('image/png'), nah: cn ? cn.toDataURL('image/png') : null, punkte, griffe, ms: Math.round(performance.now() - t0), runden };
    };
    return window.__nah3d();
  }, { ZELLE, FX, FY, FIGPX, CYAN });
  console.log('STAND', JSON.stringify(stand));
  const alle = await page.evaluate(() => [...new Set(Object.keys(window.__fb.F.FIG3D).filter((k) => !k.startsWith('ritterin')).concat(['ritter']))]);
  const keys = process.env.KEYS ? process.env.KEYS.split(',') : alle;
  const nur = process.env.NUR ? new Set(process.env.NUR.split(',')) : null;
  const dirs = process.env.RICHTUNGEN ? process.env.RICHTUNGEN.split(',').map(Number) : [0, 1, 2, 3, 4, 5, 6, 7];
  const ids = Object.fromEntries((process.env.IDS || '').split(',').filter((x) => x.includes(':')).map((x) => x.split(':')));
  const T0 = Date.now();
  for (const key of keys) {
    const p = await page.evaluate((k) => window.__fb.plan(k), key);
    const id = +(ids[key] ?? process.env.ID ?? 1);
    const dir = path.join(OUT, key);
    fs.mkdirSync(dir, { recursive: true });
    const meta = { key, g3key: p.g3key, id, zelle: ZELLE / 2, fusspunkt: [FX / 2, FY / 2], figur_px: FIGPX / 2, richtungen: dirs.length, bewegungen: {}, punkte: {}, griffe: {} };
    const alt = fs.existsSync(path.join(dir, 'backen.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'backen.json'))) : null;
    if (alt && nur) { Object.assign(meta.bewegungen, alt.bewegungen); Object.assign(meta.punkte, alt.punkte); Object.assign(meta.griffe, alt.griffe); }
    for (const j of p.plan) {
      if (nur && !nur.has(j.anim)) continue;
      if (j.fehlt) { console.log('FEHLT', key, j.anim); continue; }
      const r = await page.evaluate((job) => window.__fb.anim(job), { ...j, key, g3key: p.g3key, zivil: p.zivil, dirs, id, pruef: !!process.env.PRUEF });
      if (r.fehler) { console.log('FEHLER', r.fehler, JSON.stringify(r.stand)); continue; }
      if (r.wer) console.log('WER', JSON.stringify(r.wer).slice(0, 1500));
      const schreib = (name, url) => fs.writeFileSync(path.join(dir, `${name}.png`), Buffer.from(url.split(',')[1], 'base64'));
      schreib(j.anim, r.bild);
      const info = { bilder: j.bilder, dauer: +j.dauer.toFixed(3), quelle: j.name };
      if (j.art === 'gang' && Math.abs(j.takt - 1) > 1e-3) info.takt = +j.takt.toFixed(3);
      meta.bewegungen[j.anim] = info;
      for (const [pn, arr] of Object.entries(r.punkte)) meta.punkte[`${j.anim}|${pn}`] = arr;
      meta.griffe[j.anim] = r.griffe;
      if (r.nah) {
        schreib(`${j.anim}_nah`, r.nah);
        meta.bewegungen[`${j.anim}_nah`] = { ...info };
        for (const [pn, arr] of Object.entries(r.punkte)) meta.punkte[`${j.anim}_nah|${pn}`] = arr;
      }
      console.log('fertig', key, j.anim, j.name, `${j.bilder}x${dirs.length}`, r.ms, 'ms', r.runden, 'Runden', Math.round((Date.now() - T0) / 1000), 's');
    }
    fs.writeFileSync(path.join(dir, 'backen.json'), JSON.stringify(meta));
    console.log('FIGUR FERTIG', key);
  }
  if (fehler.length) console.log('SEITENFEHLER', fehler.slice(0, 5).join(' | '));
  console.log('BACKEN FERTIG', Math.round((Date.now() - T0) / 1000), 's');
  await browser.close();
})().catch((e) => { console.log('ABBRUCH', e.stack || e); process.exit(1); });

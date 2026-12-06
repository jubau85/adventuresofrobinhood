// Langzeitlauf: die Welt ohne Eingriff des Helden über viele Jahre raffen (1 Jahr = 24 Tage) und je Jahr festhalten,
// wie sich Herren, Parteien, Kriege, Orte, Geld und der Spielstand entwickeln.
// Aufruf: node tools/welt_lauf.cjs <outdir> <schwierigkeit> <jahre> [name]   (Auswertung: tools/welt_vergleich.py)
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.json': 'application/json', '.txt': 'text/plain', '.glb': 'model/gltf-binary' };
const OUT = process.argv[2] || 'wl';
const DIFF = process.argv[3] || 'mittel';
const JAHRE = +(process.argv[4] || 50);
const NAME = process.argv[5] || DIFF;
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const browser = await chromium.launch({ args: ['--js-flags=--max-old-space-size=6144'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const heap = async () => { const m = await cdp.send('Performance.getMetrics'); const v = m.metrics.find((x) => x.name === 'JSHeapUsedSize'); return v ? Math.round(v.value / 1e6) : -1; };
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' ')));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 200)); });
  await page.route('http://game.local/**', (r) => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' }); r.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  await page.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.goto('http://game.local/index.html?ohneintro');
  await page.waitForTimeout(800);
  await page.evaluate((d) => { const r = document.querySelector(`input[name="schwierigkeit"][value="${d}"]`); if (r) r.checked = true; }, DIFF);
  await page.click('#btn-new');
  await page.waitForFunction(() => window.__ritter && window.__ritter.started && !window.__ritter.loadingArt, null, { timeout: 600000 }).catch(() => {});
  await page.waitForTimeout(2000);
  await page.evaluate(async () => {
    const G = window.__ritter;
    G.s.safeTime = 1e9;
    window.T = {
      G, he: await import('/src/herren.js'), le: await import('/src/lehen.js'), fe: await import('/src/fehden.js'),
      ha: await import('/src/haeuser.js'), wa: await import('/src/war.js'), dy: await import('/src/dynamics.js'), hs: await import('/src/herrsinn.js'),
    };
    const L = window.T.le.lehen();
    if (!L.lage) L.lage = [];
    window.__alle = [];
    const lp = L.lage.push;
    L.lage.push = function (...e) { for (const x of e) window.__alle.push({ day: G.s.day, t: x.t }); return lp.apply(this, e); };
    // auch die Chronik des Helden mitschreiben (Kriege der Parteien, Belagerungen, Heerführer)
    window.__chronik = [];
    const ml = G.messages.push;
    G.messages.push = function (...e) { for (const x of e) window.__chronik.push({ day: G.s.day, t: x.text || String(x) }); return ml.apply(this, e); };
    if (!G.s.hFehden) G.s.hFehden = [];
    window.__fehdenNeu = 0;
    const F = G.s.hFehden, fp = F.push;
    F.push = function (...e) { window.__fehdenNeu += e.length; return fp.apply(this, e); };
  });
  const start = await page.evaluate(() => {
    const H = window.__herren.herren(), G = window.T.G;
    const k = {}; for (const l of H) k[l.kind] = (k[l.kind] || 0) + 1;
    return { herren: H.length, arten: k, tag: G.s.day, orte: G.world.sites.length };
  });
  console.log('Start', JSON.stringify(start));
  const WORTE = { fehde: 'sagt .* die Fehde an', zug: 'zieht mit', genommen: 'genommen', gefallen: 'gefallen!', gescheitert: 'gescheitert', gefangen: 'Gefangenschaft', hochzeit: 'Hochzeit', tod: 'gestorben\\.', ohneErben: 'ohne Erben', aufstand: 'Aufstand!', niedergeworfen: 'niedergeworfen', huldigt: 'huldigt nun', einigt: 'einigt sich', bund: 'Bündnis', schutz: 'Schutz', lossagen: 'sagt sich', frieden: 'Frieden', spross: 'Spross', neuVergeben: 'neu vergeben', stiftet: 'stiftet', urfehde: 'Urfehde', beigelegt: 'legen ihre Fehde bei', pfand: 'verpfändet', rüstet: 'rüstet' };
  const CHRON = { belagerung: 'belager', schlacht: 'Schlacht', fehde: 'Fehde', krieg: 'Krieg', waffenstillstand: 'Waffenstillstand', frieden: 'Frieden', erobert: 'erobert|genommen', brand: 'brennt|niedergebrannt', ueberfall: 'überfall|Überfall', heer: 'Heer' };
  const t0 = Date.now();
  const jahre = [];
  let tYear = Date.now();
  const TAGE = JAHRE * 24;
  for (let d = 0; d < TAGE; d += 4) {
    try { await page.evaluate(() => window.__ritterDebug.passHours(24 * 4)); }
    catch (e) { errors.push('passHours: ' + e.message.slice(0, 300)); break; }
    if ((d + 4) % 24 !== 0 && d + 4 < TAGE) continue;
    const st = await page.evaluate(([W, C]) => {
      const T = window.T, G = T.G, L = T.le.lehen(), H = window.__herren.herren();
      const lebend = H.filter((l) => !T.he.herrState(l).dead);
      const grafen = lebend.filter((l) => l.kind === 'graf');
      const ks = grafen.map((l) => T.le.herrKasse(l));
      const gold = ks.map((k) => k.gold).sort((a, b) => a - b), men = ks.map((k) => k.men).sort((a, b) => a - b);
      const q = (a, p) => a.length ? Math.round(a[Math.min(a.length - 1, Math.floor(a.length * p))]) : 0;
      // Besitz: Orte je Halter und je Partei
      const halter = T.le.alleHalter();
      const besitz = halter.map((h) => [h, T.le.halterOrte(h).length]).sort((a, b) => b[1] - a[1]);
      const gesamt = besitz.reduce((a, b) => a + b[1], 0) || 1;
      const top10 = besitz.slice(0, 10).reduce((a, b) => a + b[1], 0) / gesamt;
      const partei = {};
      for (const [h, n] of besitz) { const p = T.le.halterPartei(h) || '-'; partei[p] = (partei[p] || 0) + n; }
      const nameOf = (h) => { const l = T.he.herrById(h); return l ? T.he.herrDisplayName(l, T.he.herrState(l)) : h; };
      const zaehl = {};
      for (const [k, w] of Object.entries(W)) { const re = new RegExp(w); zaehl[k] = window.__alle.filter((x) => re.test(x.t)).length; }
      const chron = {};
      for (const [k, w] of Object.entries(C)) { const re = new RegExp(w, 'i'); chron[k] = window.__chronik.filter((x) => re.test(x.t)).length; }
      const fehden = (G.s.hFehden || []).filter((f) => f.b !== 'held');
      const w = T.wa.war();
      // Orte und Häuser
      const wb = G.world.buildings;
      let kaputt = 0, bau = 0;
      for (const b of wb) { if (b.kind !== 'house') continue; if (b.cons !== undefined && b.cons < 1) { if (b.cons >= 0) bau++; else kaputt++; } }
      const schaden = Object.values(G.s.damage || {}).filter((v) => v > 0).length;
      const verlassen = Object.values(G.s.abandoned || {}).filter((v) => v > G.s.day).length;
      // Größe des Spielstands und die größten Teile
      const teile = Object.entries(G.s).map(([k, v]) => { let n = 0; try { n = JSON.stringify(v).length; } catch (e) { n = -1; } return [k, n]; }).sort((a, b) => b[1] - a[1]);
      const heer = window.__ritterHeer ? window.__ritterHeer.commanders() : [];
      const hc = Array.isArray(heer) ? heer : Object.values(heer || {});
      const krone = Object.fromEntries(Object.entries(L.krone || {}).map(([h, K]) => [h, Math.round(K.gold)]));
      const kroneLeer = Object.fromEntries(Object.entries(L.krone || {}).filter(([h, K]) => K.pleite || K.gold < (K.inc || 0) * 5).map(([h, K]) => [h, { gold: Math.round(K.gold), inc: K.inc, sold: K.sold, heer: hc.filter((c) => c.host === h).map((c) => c.men) }]));
      return {
        jahr: Math.round(G.s.day / 24), day: G.s.day, herrenLebend: lebend.length, grafen: grafen.length,
        fehdenAktiv: fehden.length, fehdenNeu: window.__fehdenNeu,
        gold: [q(gold, 0.1), q(gold, 0.5), q(gold, 0.9), gold[gold.length - 1] | 0, Math.round(gold.reduce((a, b) => a + b, 0))],
        men: [q(men, 0.1), q(men, 0.5), q(men, 0.9), men[men.length - 1] | 0, men.reduce((a, b) => a + b, 0)],
        halter: halter.length, top10: +top10.toFixed(3), groesster: besitz.slice(0, 5).map(([h, n]) => [nameOf(h), n]), partei,
        ohneOrt: grafen.filter((l) => T.le.halterOrte(l.id).length === 0).length,
        ehe: Object.keys(L.ehe || {}).length, bund: Object.keys(L.bund || {}).filter((k) => L.bund[k].bis >= G.s.day).length, oben: Object.keys(L.oben || {}).length,
        zuege: ks.filter((k) => k.zug).length, aufstand: ks.filter((k) => k.aufstand).length, mauer: ks.reduce((a, k) => a + (k.mauer || 0), 0),
        krone, kroneLeer, kampagnen: (w.campaigns || []).length, kriegEnde: Object.keys(w.ended || {}).length, moral: w.morale,
        heerfuehrer: hc.length, heerMann: hc.reduce((a, c) => a + ((c && (c.men || c.size || c.n)) || 0), 0),
        haeuser: { kaputt, bau, schaden, verlassen }, zaehl, chron,
        held: { ruhm: G.s.renown | 0, gold: G.s.gold | 0, tot: !!(G.s.player && G.s.player.dead) },
        stand: teile.reduce((a, b) => a + Math.max(0, b[1]), 0), standTeile: teile.slice(0, 8),
        lage: (L.lage || []).length, meldungen: G.messages.length,
        gruende: T.hs.herrsinnGruende ? T.hs.herrsinnGruende() : null,
        ohneOrtListe: grafen.filter((l) => T.le.halterOrte(l.id).length === 0).slice(0, 12).map((l) => { const o = T.he.herrState(l), k = T.le.herrKasse(l); return { id: l.id, seat: l.seat, halterSitz: l.seat ? T.le.ortHalter(G.world.sites.find((s) => s.id === l.seat)) : null, gen: o.gen || 0, gold: Math.round(k.gold), men: k.men, oben: (T.le.herrOben(l) || {}).id || null }; }),
      };
    }, [WORTE, CHRON]);
    st.heapMB = await heap();
    st.sJahr = +((Date.now() - tYear) / 1000).toFixed(1); tYear = Date.now();
    jahre.push(st);
    console.log(`Jahr ${st.jahr} (Tag ${st.day}, ${st.sJahr}s, Heap ${st.heapMB} MB, Stand ${(st.stand / 1e6).toFixed(2)} MB): Herren ${st.herrenLebend} Grafen ${st.grafen} ohne Ort ${st.ohneOrt} | Halter ${st.halter} Top10 ${st.top10} | Fehden ${st.fehdenAktiv}/${st.fehdenNeu} Züge ${st.zuege} Aufst ${st.aufstand} | Ehen ${st.ehe} Bünde ${st.bund} | Kampagnen ${st.kampagnen} Heerführer ${st.heerfuehrer}`);
    console.log(`   Gold p10/50/90/max/sum ${st.gold.join('/')} | Mann p10/50/90/max/sum ${st.men.join('/')} | Häuser ${JSON.stringify(st.haeuser)} | Held ${JSON.stringify(st.held)}`);
    console.log(`   Größte: ${st.groesster.map(([n, k]) => `${n} ${k}`).join(', ')}`);
    console.log(`   Parteien: ${Object.entries(st.partei).sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(', ')}`);
    console.log(`   Lage: ${Object.entries(st.zaehl).map(([k, v]) => `${k}:${v}`).join(' ')}`);
    console.log(`   Chronik: ${Object.entries(st.chron).map(([k, v]) => `${k}:${v}`).join(' ')} | Krone ${JSON.stringify(st.krone)}`);
    if (st.gruende) console.log(`   Gründe: tor ${JSON.stringify(st.gruende.tor)} nachbar ${JSON.stringify(st.gruende.nachbar)} rel ${JSON.stringify(st.gruende.rel)}`);
    if (errors.length) console.log('   FEHLER bisher', errors.length, errors.slice(-2).join(' || '));
    fs.writeFileSync(`${OUT}/welt_${NAME}.json`, JSON.stringify({ start, jahre, errors }, null, 0));
  }
  console.log('s gesamt', ((Date.now() - t0) / 1000).toFixed(0));
  const ev = await page.evaluate(() => ({ lage: window.__alle, chronik: window.__chronik }));
  fs.writeFileSync(`${OUT}/ereignisse_${NAME}.json`, JSON.stringify(ev, null, 0));
  console.log('Letzte Lage:\n ' + ev.lage.slice(-25).map((x) => `T${x.day} ${x.t}`).join('\n '));
  console.log('ERRORS', errors.length, errors.slice(0, 10).join('\n'));
  await browser.close();
})();

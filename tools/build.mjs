// Bündelt das Spiel in eine einzige HTML-Datei (dist/a-knights-tale.html).
// Die Module werden in Abhängigkeitsreihenfolge aneinandergehängt; import/export entfallen.
// Aufruf: node tools/build.mjs [--fragment <pfad>] [--extern assets/held/,assets/pferde/]
//   --fragment schreibt zusätzlich eine Fassung ohne <html>/<head>/<body>-Gerüst.
//   --extern bettet Dateien unter diesen Ordnern in das Fragment nicht ein: Sie bleiben relative Pfade und müssen
//            neben der Seite liegen (Liste in <fragment>.dateien.json). Die Einzeldatei in dist/ enthält immer alles.
//   --pack bündelt die ausgelagerten .webp-Bilder unter diesen Ordnern zu wenigen Paketdateien (eine je Figur und
//            Rüstung, assets/pakete/*.txt), weil der Dienst der Webseite nur begrenzt viele Dateien je Seite hält und
//            keine Binärdateien ausliefert: ein Paket ist Base64-Text der aneinandergehängten Bilder. Im Code steht dann
//            'pak:assets/pakete/<name>.txt#<Anfang>+<Länge>' (Bytes nach dem Entschlüsseln); assets.js holt das Paket
//            einmal und zeigt jedes Bild daraus. Die Pakete liegen in <fragment>.pakete/, die Zuordnung in
//            <fragment>.pakete.json.
//   --desktop <ordner> schreibt die Fassung für die Desktop-App (desktop/): eine volle Seite, alle Bilder und Töne als
//            Dateien daneben (kopiert), die Schriften lokal aus assets/schriften/ statt von Google Fonts.
//   --ausgabe england baut die England-Ausgabe (src/state.js NUR_ENGLAND): nur die kleine Kampagne, ohne Große
//            Kampagne, Mehrspieler, Testfeld und Testmodus. Die Einzelseite heißt dann dist/a-knights-tale-england.html,
//            die Desktop-Fassung bekommt ausgabe.json (desktop/main.js: eigener Programmname und Benutzerordner).

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync, rmSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VERSION = JSON.parse(readFileSync(join(ROOT, 'desktop', 'package.json'), 'utf8')).version;
const AUSGABE = process.argv.includes('--ausgabe') && process.argv[process.argv.indexOf('--ausgabe') + 1] === 'england' ? 'england' : 'voll';
const AUSGABE_NAME = 'Occidens Europe 1194 England';
console.log(`Version ${VERSION}${AUSGABE === 'england' ? ' · Ausgabe England' : ''}`);
const ORDER = ['orte1194', 'doerfer', 'data', 'geo', 'burgstile', 'assets', 'rng', 'iso', 'state', 'naehe', 'protokoll', 'trachten', 'gewerke', 'boden', 'optionen', 'sprache_pl', 'sprache_en', 'sprache', 'nah3d_daten', 'nah3d_tiere', 'grund3d_daten', 'grund3d', 'nah3d', 'gpu2d', 'world', 'units', 'tactics', 'wesen', 'reliquien', 'banner', 'shires', 'herrschaften_daten', 'herrschaften', 'plots', 'animals', 'greifvoegel', 'life', 'siege', 'belagerung', 'wirtschaft', 'dynamics', 'tournament', 'reiterspiele', 'justice', 'mines', 'cheats', 'economy', 'politics', 'strassen', 'castle', 'fuhrpark', 'betriebe', 'holdings', 'travels', 'war', 'heerfuehrer', 'familie', 'bergfried', 'bergfried_bilder', 'bergfriedbild', 'net', 'mp', 'pvp', 'mpwelt', 'mpdorf', 'mpturnier', 'reisende', 'verkehr', 'gesandte', 'boten', 'herren_namen', 'herren', 'feste', 'hochzeit', 'nordsee', 'fluss', 'flotte', 'camps', 'gefangen', 'landfrieden', 'fehden', 'lehen', 'herrpolitik', 'heerfolge', 'haeuser', 'herrsinn', 'mpherren', 'stimmung', 'sim', 'weather', 'pferde', 'figuren', 'griffe_daten', 'heraldry', 'wappen1194_daten', 'wappen', 'render', 'titleart', 'geraeusche', 'geraeusch_dateien', 'audio', 'klangbett', 'symbole', 'erklaer', 'ratgeber', 'zwischen', 'kampagne', 'anordnung', 'ui', 'pixelfont', 'intro', 'shiremap', 'lobby', 'save', 'mpsave', 'main'];

// Aufnahmen zur Geräuschliste (src/geraeusche.js): assets/sound/id/<Kennung>.mp3, Spielarten als <Kennung>_2.mp3 …
// Die Liste der vorhandenen Dateien steht in src/geraeusch_dateien.js und wird hier vor dem Bündeln neu geschrieben,
// damit eine neu gelieferte Datei ohne weiteren Schritt im Spiel ist (und das Spiel nicht nach fehlenden Dateien fragt).
function geraeuschDateien(root = ROOT) {
  const dir = join(root, 'assets', 'sound', 'id'), map = {}, groesse = {};
  if (existsSync(dir)) {
    for (const f of readdirSync(dir).sort()) {
      const m = f.match(/^([A-Z]{2,3}-\d{3})(?:_\d+)?\.(?:mp3|ogg)$/);
      if (!m) continue;
      (map[m[1]] = map[m[1]] || []).push(`assets/sound/id/${f}`);
      groesse[m[1]] = Math.max(groesse[m[1]] || 0, statSync(join(dir, f)).size);
    }
  }
  const rows = Object.keys(map).sort().map((k) => `  '${k}': [${map[k].map((p) => `'${p}'`).join(', ')}],`);
  const gross = Object.keys(map).sort().map((k) => `'${k}': ${groesse[k]}`);
  const src = `// Vorhandene Aufnahmen zur Geräuschliste (src/geraeusche.js). Wird von tools/build.mjs geschrieben, nicht von Hand.\n` +
    `export const GERAEUSCH_DATEIEN = {\n${rows.join('\n')}${rows.length ? '\n' : ''}};\n` +
    `// Größe der größten Spielart in Bytes: audio.js lädt nur kleine Einzelgeräusche vorab\n` +
    `export const GERAEUSCH_GROESSE = {${gross.join(', ')}};\n`;
  const out = join(root, 'src', 'geraeusch_dateien.js');
  if (!existsSync(out) || readFileSync(out, 'utf8') !== src) writeFileSync(out, src);
  return Object.keys(map).length;
}
console.log(`Geräuschaufnahmen: ${geraeuschDateien()} Kennungen`);

// Alle Namen, die ein Modul auf oberster Ebene deklariert (auch „let a = 1, b = 2;“)
function topLevelNames(src) {
  const names = [];
  for (const m of src.matchAll(/^(?:async\s+)?(?:function\*?|class)\s+([A-Za-z_$][\w$]*)/gm)) names.push(m[1]);
  for (const m of src.matchAll(/^(?:const|let|var)\s+/gm)) {
    let i = m.index + m[0].length, depth = 0, start = i;
    const decls = [];
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === '(' || c === '[' || c === '{') depth++;
      else if (c === ')' || c === ']' || c === '}') depth--;
      else if (c === '\'' || c === '"' || c === '`') { const q = c; for (i++; i < src.length && src[i] !== q; i++) if (src[i] === '\\') i++; }
      else if (depth === 0 && (c === ',' || c === ';' || c === '\n' && /[;)}\]]\s*$/.test(src.slice(start, i)))) {
        decls.push(src.slice(start, i));
        start = i + 1;
        if (c !== ',') break;
      }
    }
    for (const d of decls) { const n = d.trim().match(/^([A-Za-z_$][\w$]*)/); if (n) names.push(n[1]); }
  }
  return names;
}

// Jedes Modul in src muss in ORDER stehen, sonst fehlt es in der Einzeldatei (und das Spiel bricht beim Start ab)
const missing = readdirSync(join(ROOT, 'src')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).filter((n) => !ORDER.includes(n));
if (missing.length) throw new Error(`Module fehlen in ORDER (tools/build.mjs): ${missing.join(', ')}`);

const seen = new Map();
let js = '';
for (const name of ORDER) {
  let src = readFileSync(join(ROOT, 'src', `${name}.js`), 'utf8');
  src = src.replace(/^import\s[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*$/gm, '');
  src = src.replace(/^export\s+(?=(?:async\s+)?function|const|let|class|var)/gm, '');
  if (/^\s*(import|export)\s/m.test(src)) throw new Error(`${name}.js: nicht unterstützte import/export-Form`);
  for (const id of topLevelNames(src)) {
    if (seen.has(id)) throw new Error(`Name „${id}“ ist in ${seen.get(id)}.js und ${name}.js doppelt vergeben`);
    seen.set(id, name);
  }
  js += `\n// ===== ${name}.js =====\n${src}`;
}
if (js.includes('</script')) throw new Error('Der Code enthält „</script“ und kann nicht eingebettet werden');

// Handgemalte Grafiken als data-URL einbetten, damit die Einzeldatei ohne Ordner auskommt
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' };
// Pakete: Bilder einer Figur (Name bis zum ersten „_“, bei Rüstungsvarianten mit der Rüstung) liegen zusammen in einer
// Datei. So holt das Spiel eine Figur mit einem Abruf und die Seite kommt mit wenigen Dateien aus
const RUESTUNG = new Set(['edel', 'gambeson', 'kette', 'leder', 'ritter', 'schuppe']);
// Kathedralen und Pfarrkirchen (0.8.34) sind große Bilder; ein Paket je Baustil, damit eine Stadt nur ihren Stil holt.
// Dorfkirchen und Kapellen (0.8.47) ebenso je Gegend
const JE_STIL = new Set(['dom', 'pfarr', 'dorfkirche', 'kapelle']);
function packKey(p) {
  const parts = p.split('/');
  const t = parts[parts.length - 1].replace(/\.webp$/, '').split('_');
  if (JE_STIL.has(t[0]) && t.length > 1) return `${parts[parts.length - 2]}_${t[0]}_${t[1]}`;
  return `${parts[parts.length - 2]}_${t[0]}${t.length > 2 && RUESTUNG.has(t[1]) ? `_${t[1]}` : ''}`;
}
function packLayout(pack) {
  const paths = [...new Set([...js.matchAll(/'(assets\/[^']+\.webp)'/g)].map((m) => m[1]))]
    .filter((p) => pack.some((e) => p.startsWith(e)) && existsSync(join(ROOT, p))).sort();
  const packs = new Map(), where = new Map();
  for (const p of paths) {
    const name = `assets/pakete/${packKey(p)}.txt`;
    if (!packs.has(name)) packs.set(name, []);
    const list = packs.get(name);
    const off = list.reduce((a, q) => a + statSync(join(ROOT, q)).size, 0);
    list.push(p);
    where.set(p, `pak:${name}#${off}+${statSync(join(ROOT, p)).size}`);
  }
  return { packs, where };
}
function page(extern = [], layout = null) {
  let artBytes = 0;
  const kept = [];
  const code = js.replace(/'(assets\/[^']+\.(?:jpg|jpeg|png|webp|mp3|ogg))'/g, (m, p) => {
    const file = join(ROOT, p);
    if (!existsSync(file)) return m;
    if (layout && layout.where.has(p)) return `'${layout.where.get(p)}'`;
    if (extern.some((e) => p.startsWith(e))) { kept.push(p); return m; }
    const buf = readFileSync(file);
    artBytes += buf.length;
    return `'data:${MIME[p.slice(p.lastIndexOf('.'))]};base64,${buf.toString('base64')}'`;
  });
  // Bilder aus dem Stylesheet (Pergament des Startmenüs) immer einbetten: sie sind klein und gleich beim Start zu sehen
  const css = readFileSync(join(ROOT, 'style.css'), 'utf8').replace(/url\((assets\/[^)]+\.(?:jpg|jpeg|png|webp))\)/g, (m, p) => {
    const file = join(ROOT, p);
    if (!existsSync(file)) return m;
    const buf = readFileSync(file);
    artBytes += buf.length;
    return `url(data:${MIME[p.slice(p.lastIndexOf('.'))]};base64,${buf.toString('base64')})`;
  });
  let html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  if (AUSGABE === 'england') html = html.replace('<title>Occidens – Europe 1194</title>', '<title>Occidens – Europe 1194 · England</title>');
  html = html.replace('<link rel="stylesheet" href="style.css">', () => `<style>\n${css}</style>`);
  // Spielversion (aus dem Code): Partien im Heimnetz mit anderer Version lassen sich nicht betreten. Dazu die
  // Versionsnummer für Menschen (tools/version.mjs), im Startmenü und im Spielmenü zu sehen
  const build = createHash('sha1').update(js).digest('hex').slice(0, 10);
  html = html.replace('<script type="module" src="src/main.js"></script>', () => `<script>\nwindow.__aktBuild = '${build}';\nwindow.__aktVersion = '${VERSION}';\n${AUSGABE === 'england' ? "window.__aktAusgabe = 'england';\n" : ''}(function () {\n'use strict';\n${code}\n})();\n</script>`);
  return { html, artBytes, kept };
}
// Die Geräuschaufnahmen (gut 50 MB) und die Musik nach Lage (17 MB) nicht in die Einzelseite: dort klingt der erzeugte
// Ersatz bzw. das Weltstück. Die Desktop-Fassung legt sie daneben.
const { html, artBytes } = page(['assets/sound/id/', 'assets/musik/lage/']);
if (artBytes) console.log(`Grafiken und Töne eingebettet: ${(artBytes / 1024).toFixed(0)} KB`);

mkdirSync(join(ROOT, 'dist'), { recursive: true });
const out = join(ROOT, 'dist', AUSGABE === 'england' ? 'a-knights-tale-england.html' : 'a-knights-tale.html');
writeFileSync(out, html);
console.log(`Geschrieben: ${out} (${(html.length / 1024).toFixed(0)} KB)`);

const fi = process.argv.indexOf('--fragment');
if (fi > 0 && process.argv[fi + 1]) {
  const xi = process.argv.indexOf('--extern');
  const extern = xi > 0 && process.argv[xi + 1] ? process.argv[xi + 1].split(',').filter(Boolean) : [];
  const pi = process.argv.indexOf('--pack');
  const pack = pi > 0 && process.argv[pi + 1] ? process.argv[pi + 1].split(',').filter(Boolean) : [];
  const layout = pack.length ? packLayout(pack) : null;
  const fr = extern.length || layout ? page(extern, layout) : { html, kept: [] };
  if (fr.kept.length) {
    const list = [...new Set(fr.kept)].sort();
    writeFileSync(`${process.argv[fi + 1]}.dateien.json`, JSON.stringify(list, null, 1));
    console.log(`Neben der Seite: ${list.length} Dateien (${(list.reduce((a, p) => a + readFileSync(join(ROOT, p)).length, 0) / 1024).toFixed(0)} KB), Liste in ${process.argv[fi + 1]}.dateien.json`);
  }
  if (layout) {
    // Pakete in einen eigenen, neuen Ordner neben dem Fragment schreiben (alte Pakete bleiben unberührt liegen)
    const dir = `${process.argv[fi + 1]}.pakete`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(join(dir, 'assets', 'pakete'), { recursive: true });
    const map = {};
    let bytes = 0, files = 0;
    for (const [name, list] of layout.packs) {
      const buf = Buffer.concat(list.map((p) => readFileSync(join(ROOT, p))));
      writeFileSync(join(dir, name), buf.toString('base64'));
      map[name] = join(dir, name);
      bytes += buf.length; files += list.length;
    }
    writeFileSync(`${process.argv[fi + 1]}.pakete.json`, JSON.stringify(map, null, 1));
    console.log(`Pakete: ${files} Bilder in ${layout.packs.size} Dateien (${(bytes / 1024).toFixed(0)} KB), Zuordnung in ${process.argv[fi + 1]}.pakete.json`);
  }
  const html2 = fr.html;
  const head = html2.match(/<head>([\s\S]*?)<\/head>/)[1]
    .replace(/<meta charset[^>]*>\s*/, '')
    .replace(/<meta name="viewport"[^>]*>\s*/, '');
  const body = html2.match(/<body>([\s\S]*)<\/body>/)[1];
  writeFileSync(process.argv[fi + 1], `${head.trim()}\n${body.trim()}\n`);
  console.log(`Fragment: ${process.argv[fi + 1]}`);
}

// Desktop-Fassung: volle Seite, Dateien daneben, Schriften lokal
const di = process.argv.indexOf('--desktop');
if (di > 0 && process.argv[di + 1]) {
  const dir = process.argv[di + 1];
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const fr = page(['assets/']);
  let dhtml = fr.html.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="assets/schriften/schriften.css">');
  writeFileSync(join(dir, 'index.html'), dhtml);
  if (AUSGABE === 'england') writeFileSync(join(dir, 'ausgabe.json'), JSON.stringify({ ausgabe: 'england', name: AUSGABE_NAME }, null, 1));
  const files = new Set(fr.kept);
  for (const f of readdirSync(join(ROOT, 'assets', 'schriften'))) files.add(`assets/schriften/${f}`);
  // 3D-Nahansicht (src/nah3d.js): three.js und die Figurenmodelle werden zur Laufzeit geholt, nicht im Code genannt
  for (const d of ['assets/vendor/three', 'assets/modelle']) {
    if (existsSync(join(ROOT, d))) for (const f of readdirSync(join(ROOT, d))) files.add(`${d}/${f}`);
  }
  let bytes = 0;
  for (const f of files) {
    mkdirSync(join(dir, dirname(f)), { recursive: true });
    copyFileSync(join(ROOT, f), join(dir, f));
    bytes += statSync(join(ROOT, f)).size;
  }
  console.log(`Desktop: ${join(dir, 'index.html')} (${(dhtml.length / 1024).toFixed(0)} KB) und ${files.size} Dateien (${(bytes / 1024 / 1024).toFixed(1)} MB)`);
}

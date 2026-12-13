// Zieht alle Bildschirmtexte aus src/*.js und index.html als Schlüssel für die Übersetzung (W41, src/sprache.js).
// Ein Schlüssel ist ein Textstück, so wie es später in einem Textknoten, Tooltip oder auf der Zeichenfläche steht:
// HTML-Marken trennen Stücke, eingesetzte Werte werden zu {}.
//
//   npm i --prefix /tmp/acorn acorn acorn-walk      (einmal, der Auszug braucht den Parser acorn)
//   ACORN=/tmp/acorn node tools/sprache_auszug.mjs [--sprache pl] [--fehlend] [--klein] [--aus datei.json]
//
// --fehlend: nur, was in tools/sprache/<sprache>/*.json noch fehlt. --aus: als JSON schreiben
// ([{ k, f, l, q }]: Schlüssel, Datei, Zeile, der ganze Text der Stelle als Zusammenhang), sonst eine Übersicht.
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (n, d = null) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const req = createRequire(path.join(process.env.ACORN || ROOT, 'x.js'));
const acorn = req('acorn'), walk = req('acorn-walk');

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", hellip: '…', ndash: '–', mdash: '—', times: '×' };
const ent = (s) => s.replace(/&(#?\w+);/g, (a, n) => ENT[n] ?? (n[0] === '#' ? String.fromCharCode(Number(n.slice(1))) : a));
const norm = (s) => s.replace(/\s+/g, ' ').trim();
// Sieht das Stück wie ein Bildschirmtext aus? (nicht: Schlüssel, Klassen, Farben, Pfade, Code)
// --klein: auch kleingeschriebene Wörter und Wendungen („leer“, „ablegen“, „noch leer“); die meisten sind Bezeichner,
// darum danach durch eine Häufigkeitsliste deutscher Wörter filtern (F19)
const KLEIN = process.argv.includes('--klein');
function istText(s) {
  const t = s.replace(/\{\}/g, ' ').trim();
  if (!/[A-Za-zÄÖÜäöüß]{2}/.test(t)) return false;
  if (KLEIN) return /^[a-zäöüß][a-zäöüß ,.!?…–-]*$/.test(t) && !/[_]/.test(t);
  if (/^[a-z0-9_.\-/#:]+$/.test(t)) return false; // kleingeschriebener Bezeichner, Pfad, Farbe
  if (/^(rgba?|hsla?)\(|^#[0-9a-f]{3,8}$|\bpx\b|\bvar\(--|^[\w-]+:\s*[^ ]+;|=>|\bfunction\b|\bconst\b/.test(t)) return false;
  if (/^[a-z][\w-]*( [a-z][\w-]*)+$/.test(t) && !/[äöüß]/.test(t) && !/\b(und|oder|der|die|das|nicht|mit|von|zu|im|am|ein|eine|ist|du)\b/.test(t)) return false; // CSS-Klassen
  if (/^[A-Z0-9_-]+$/.test(t) && t.length < 8) return false; // Kennungen wie TUR-002
  return true;
}
// Ein Textstück (mit \u0001 für eingesetzte Werte) in Schlüssel zerlegen
function stuecke(txt) {
  const out = [];
  const roh = txt;
  if (/<[a-zA-Z/!][^>]*>/.test(roh) || /^[^<]*>|<[a-zA-Z][^>]*$/.test(roh)) {
    for (const m of roh.matchAll(/\b(title|placeholder|aria-label|alt)="([^"]*)"/g)) out.push(m[2]);
    // Marken, auch solche, die über einen eingesetzten Wert hinweg reichen, entfernen
    for (const teil of roh.replace(/<[^<>]*>/g, '\u0002').replace(/^[^<\u0002]*>/, '\u0002').replace(/<[^>\u0002]*$/, '\u0002').split('\u0002')) out.push(teil);
  } else out.push(roh);
  // {t}, {name} …: Platzhalter, die das Spiel selbst mit replace füllt, zählen wie eingesetzte Werte
  return out.map((s) => norm(ent(s).replace(/\u0001/g, '{}').replace(/\{[a-zA-Z_]\w*\}/g, '{}')).replace(/^(\{\}\s*)+$/, '')).filter((s) => s && istText(s));
}

const funde = new Map();
function merk(k, f, l, q) {
  if (k.length > 2000) return;
  const alt = funde.get(k);
  if (alt) { alt.n++; return; }
  funde.set(k, { k, f, l, q: q.length > 400 ? `${q.slice(0, 400)}…` : q, n: 1 });
}

const dateien = fs.readdirSync(path.join(ROOT, 'src')).filter((f) => f.endsWith('.js') && !/^geraeusch|^sprache_pl/.test(f)).sort();
for (const f of dateien) {
  const src = fs.readFileSync(path.join(ROOT, 'src', f), 'utf8');
  let ast;
  try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true }); } catch (e) { console.error('Nicht lesbar:', f, e.message); continue; }
  const gesehen = new Set();
  // Verkettungen 'a' + x + 'b' als ein Stück
  const kette = (n) => {
    if (n.type === 'BinaryExpression' && n.operator === '+') return [...kette(n.left), ...kette(n.right)];
    if (n.type === 'Literal' && typeof n.value === 'string') return [n.value];
    if (n.type === 'TemplateLiteral' && !n.expressions.length) return [n.quasis[0].value.cooked ?? ''];
    return [null];
  };
  walk.fullAncestor(ast, (n, st, anc) => {
    if (gesehen.has(n)) return;
    if (n.type === 'BinaryExpression' && n.operator === '+') {
      const p = anc[anc.length - 2];
      if (p && p.type === 'BinaryExpression' && p.operator === '+') return;
      const t = kette(n);
      if (!t.some((x) => typeof x === 'string' && /[A-Za-zÄÖÜäöüß]{2}/.test(x))) return;
      const mark = (m) => { gesehen.add(m); if (m.type === 'BinaryExpression') { mark(m.left); mark(m.right); } };
      mark(n);
      const txt = t.map((x) => (x === null ? '\u0001' : x)).join('');
      for (const k of stuecke(txt)) merk(k, f, n.loc.start.line, txt);
      return;
    }
    if (n.type === 'Literal' && typeof n.value === 'string') {
      // Schlüssel von Objekten und Vergleiche mit Bezeichnern sind kein Bildschirmtext
      const p = anc[anc.length - 2];
      if (p && p.type === 'Property' && p.key === n && !p.computed) return;
      if (p && p.type === 'ImportDeclaration') return;
      for (const k of stuecke(n.value)) merk(k, f, n.loc.start.line, n.value);
    } else if (n.type === 'TemplateLiteral') {
      const p = anc[anc.length - 2];
      if (p && p.type === 'TaggedTemplateExpression') return;
      const txt = n.quasis.map((q) => q.value.cooked ?? q.value.raw).join('\u0001');
      for (const k of stuecke(txt)) merk(k, f, n.loc.start.line, txt);
    }
  });
}
// index.html: Textknoten und Tooltips
{
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, '');
  html.split('\n').forEach((zeile, i) => {
    for (const m of zeile.matchAll(/\b(title|placeholder|aria-label|data-tipt|data-tipx|alt)="([^"]*)"/g)) { const k = norm(ent(m[2])); if (istText(k)) merk(k, 'index.html', i + 1, m[2]); }
  });
  for (const m of html.matchAll(/>([^<>]+)</g)) {
    const k = norm(ent(m[1]));
    if (k && istText(k)) merk(k, 'index.html', html.slice(0, m.index).split('\n').length, m[1]);
  }
}

let liste = [...funde.values()];
const sp = arg('--sprache', 'pl');
if (process.argv.includes('--fehlend')) {
  const dir = path.join(ROOT, 'tools', 'sprache', sp), da = new Set();
  if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) for (const k of Object.keys(JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))) da.add(norm(k));
  liste = liste.filter((e) => !da.has(e.k));
}
const aus = arg('--aus');
if (aus) fs.writeFileSync(aus, JSON.stringify(liste, null, 1));
const jeDatei = {};
for (const e of liste) { jeDatei[e.f] = jeDatei[e.f] || [0, 0]; jeDatei[e.f][0]++; jeDatei[e.f][1] += e.k.length; }
console.log(Object.entries(jeDatei).sort((a, b) => b[1][1] - a[1][1]).map(([f, [n, c]]) => `${f.padEnd(26)} ${String(n).padStart(5)} Stücke ${String(c).padStart(7)} Zeichen`).join('\n'));
console.log(`Zusammen: ${liste.length} Stücke, ${liste.reduce((a, e) => a + e.k.length, 0)} Zeichen`);

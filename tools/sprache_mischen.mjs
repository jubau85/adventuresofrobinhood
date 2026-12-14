// W41: Führt die Übersetzungen aus tools/sprache/<sprache>/*.json zu src/sprache_<sprache>.js zusammen.
//   node tools/sprache_mischen.mjs [--sprache pl]
// Jede Datei ist ein Objekt { "<deutscher Text mit {} für Werte>": "<Übersetzung mit {1}, {2} …>" }. Geprüft wird, dass
// jeder Platzhalter genau einmal vorkommt; fehlerhafte Einträge werden ausgelassen und gemeldet. Spätere Dateien
// (alphabetisch) überschreiben frühere, _basis.json kommt zuerst. Schlüssel mit „_“ vorn sind Anmerkungen.
import fs from 'fs';
import path from 'path';

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const SPR = arg('--sprache', 'pl');
const ROOT = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const DIR = path.join(ROOT, 'tools', 'sprache', SPR);
const NAME = { pl: 'PL_TEXTE' }[SPR] || `${SPR.toUpperCase()}_TEXTE`;
const dateien = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort((a, b) => (a === '_basis.json' ? -1 : b === '_basis.json' ? 1 : a.localeCompare(b)));
const alle = new Map();
let fehl = 0;
for (const f of dateien) {
  const o = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  for (const [k, v] of Object.entries(o)) {
    if (k.startsWith('_')) continue; // Anmerkung („_hinweis“), kein Text
    if (/^\d+$/.test(k)) { console.log(`${f}: Nummernschlüssel ${k} (noch nicht umgeschlüsselt)`); fehl++; continue; }
    const soll = (k.match(/\{\}/g) || []).length;
    const ist = [...new Set(String(v).match(/\{-?(\d+)\}/g) || [])].map((x) => Math.abs(Number(x.slice(1, -1)))).sort((a, b) => a - b);
    const folge = (String(v).match(/\{\}/g) || []).length;
    const ok = typeof v === 'string' && v.trim() && (folge ? folge === soll && !ist.length : ist.length === soll && ist.every((x, i) => x === i + 1));
    if (!ok) { console.log(`${f}: Platzhalter passen nicht: ${k.slice(0, 60)} => ${String(v).slice(0, 60)}`); fehl++; continue; }
    alle.set(k, v);
  }
}
const zeilen = [...alle].map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
const kopf = `// ${{ pl: 'Polnische', en: 'Englische' }[SPR] || SPR} Texte (W41, W43), nach dem deutschen Text geschlüsselt; {} = eingesetzter Wert, in der Übersetzung {1}, {2} …
// (siehe sprache.js). Erzeugt von tools/sprache_mischen.mjs aus tools/sprache/${SPR}/*.json, nicht von Hand ändern.
`;
fs.writeFileSync(path.join(ROOT, 'src', `sprache_${SPR}.js`), `${kopf}export const ${NAME} = {\n${zeilen.join('\n')}\n};\n`);
console.log(`${alle.size} Einträge aus ${dateien.length} Dateien → src/sprache_${SPR}.js${fehl ? `, ${fehl} ausgelassen` : ''}`);

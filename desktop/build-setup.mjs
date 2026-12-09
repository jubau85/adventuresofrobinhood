// Windows-Installer bauen, auch unter Linux (ohne Wine): erst electron-builder für den Programmordner (win-unpacked),
// dann NSIS mit installer/setup.nsi zur „Occidens Europe 1194 Setup <version>.exe“ in release/.
// Jedes Setup bekommt eine eigene Versionsnummer: Vor dem Bauen zählt das Skript die letzte Stelle hoch
// (tools/version.mjs). Danach die Änderung an den package.json-Dateien mit einchecken.
//   node build-setup.mjs                    nächste Nummer (0.8.0 -> 0.8.1)
//   node build-setup.mjs --version 0.9.0    diese Nummer
//   node build-setup.mjs --gleiche-version  Nummer behalten (nur zum Ausprobieren, nicht zum Weitergeben)
//   node build-setup.mjs --steam            danach aus demselben Programmordner auch den Steam-Build mit Zip
//                                           (build-steam.mjs --vorhanden --zip, siehe STEAM.md)
//   node build-setup.mjs --england          die England-Ausgabe: nur die kleine Kampagne, ohne Große Kampagne,
//                                           Mehrspieler, Testfeld und Testmodus (src/state.js NUR_ENGLAND). Eigener
//                                           Name „Occidens Europe 1194 England“, eigene appId und eigener Benutzerordner,
//                                           installiert sich neben der vollen Fassung; Ausgabe in release/england/.
// Braucht makensis: Linux „apt install nsis“, Windows NSIS von nsis.sourceforge.io.
import { execFileSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readVersion, setVersion, bumpVersion } from '../tools/version.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const vi = process.argv.indexOf('--version');
const version = vi > 0 && process.argv[vi + 1] ? setVersion(process.argv[vi + 1]) : process.argv.includes('--gleiche-version') ? readVersion() : bumpVersion('patch');
console.log(`Version ${version}`);
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: DIR, stdio: 'inherit', ...opts });
const ENGLAND = process.argv.includes('--england');
const NAME = ENGLAND ? 'Occidens Europe 1194 England' : 'Occidens Europe 1194';
const REL = ENGLAND ? join('release', 'england') : 'release';
run(process.execPath, [join(DIR, '..', 'tools', 'build.mjs'), '--desktop', 'game', ...(ENGLAND ? ['--ausgabe', 'england'] : [])]);
const eb = ENGLAND ? [`-c.productName=${NAME}`, '-c.appId=com.aknightstale.england', `-c.directories.output=${REL}`] : [];
run(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['electron-builder', '--win', 'dir', ...eb], { shell: process.platform === 'win32' });
const src = join(DIR, REL, 'win-unpacked');
if (!existsSync(src)) throw new Error(`${REL}/win-unpacked fehlt`);
const out = join(DIR, REL, `${NAME} Setup ${version}.exe`);
const nsi = ENGLAND ? [`-DNAME=${NAME}`, `-DEXE=${NAME}.exe`, '-DUNKEY=Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\OccidensEurope1194England', '-DOHNE_ALT'] : [];
run('makensis', ['-V2', `-DVERSION=${version}`, `-DSRC=${src}`, `-DOUT=${out}`, ...nsi, join(DIR, 'installer', 'setup.nsi')]);
console.log(`Installer: ${out} (${(statSync(out).size / 1024 / 1024).toFixed(0)} MB)`);
if (process.argv.includes('--steam') && !ENGLAND) run(process.execPath, [join(DIR, 'build-steam.mjs'), '--vorhanden', '--zip']);

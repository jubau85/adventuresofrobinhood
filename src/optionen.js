// Optionen (Menü → Optionen): Auflösung, Lebensbalken, Trefferzahlen. Gilt für diesen Browser bzw. diese Desktop-App
// und bleibt über Spielstände hinweg (localStorage „ritter-optionen“).

import { G } from './state.js';

// Auflösung: Breite des gezeichneten Bildes in Bildpunkten; die Höhe folgt dem Fenster. „auto“: Bildschirm, bei zähem
// Spiel von selbst etwas gröber (main.js adaptResolution).
export const AUFLOESUNGEN = [
  ['auto', 'Automatisch', 'nach Bildschirm, wird bei zähem Spiel gröber'],
  ['1280', '1280', 'HD'], ['1600', '1600', 'HD+'], ['1920', '1920', 'Full HD'], ['2560', '2560', 'WQHD'],
  ['3440', '3440', 'UltraWide'], ['3840', '3840', '4K'], ['5120', '5120', '5K'], ['7680', '7680', '8K'],
];
// Schlachtgröße: wie viele Figuren eines Heeres leibhaftig im Feld stehen (heerfuehrer.js visCap, units.js battleCap)
export const SCHLACHTGROESSEN = [
  ['normal', 'Normal', 'bis etwa 200 Figuren je Schlacht, weniger bei schwacher Bildrate'],
  ['gross', 'Groß', 'bis etwa 500 Figuren je Schlacht'],
  ['riesig', 'Riesig', 'bis etwa 1000 Figuren je Schlacht; braucht einen kräftigen Rechner'],
];
// Häuser: aus dem Blender-Baukasten nach Gegend (neu) oder die gemalten (alt)
export const HAUSSTILE = [
  ['neu', 'Baukasten', 'Häuser nach Gegend aus dem Blender-Baukasten: England, Norddeutschland, Oberitalien (die übrigen folgen)'],
  ['alt', 'Gemalt', 'die gemalten Häuser wie bisher, in ganz Europa dieselben'],
];
// nah3d: Figuren beim Heranzoomen live in 3D (nah3d.js); masse3d: alle Figuren in jeder Zoomstufe in 3D, von der
// Grafikkarte in Masse gezeichnet (aus: nur nah herangezoomt, fern die gebackenen Bögen)
const DEFAULTS = { aufloesung: 'auto', lebensbalken: false, trefferzahlen: false, fps: false, schlacht: 'normal', haeuser: 'neu', erklaer: true, ratgeber: true, nah3d: true, masse3d: true, blitze: true, selbstwehr: false, grafikkarte: true, zwischen: true };

export function opts() {
  if (!G.opt) {
    let v = null;
    try { v = JSON.parse(localStorage.getItem('ritter-optionen') || 'null'); } catch (e) { /* ohne Speicher */ }
    G.opt = { ...DEFAULTS, ...(v && typeof v === 'object' ? v : {}) };
    if (!AUFLOESUNGEN.some(([k]) => k === String(G.opt.aufloesung))) G.opt.aufloesung = 'auto';
  }
  return G.opt;
}
export function setOpt(k, v) {
  opts()[k] = v;
  try { localStorage.setItem('ritter-optionen', JSON.stringify(G.opt)); } catch (e) { /* ohne Speicher */ }
  if (k === 'aufloesung' && G.onResize) G.onResize();
  if (k === 'haeuser' && G.onLookChanged) G.onLookChanged();
  if (k === 'grafikkarte' && G.onGrafikWahl) G.onGrafikWahl();
}
// Feste Breite in Bildpunkten oder 0 für automatisch
export function fixedWidth() { const a = opts().aufloesung; return a === 'auto' ? 0 : Number(a) || 0; }
export function showLifeBars() { return !!opts().lebensbalken; }
export function showHitNumbers() { return !!opts().trefferzahlen; }
// Bildraten-Anzeige oben links (F3)
export function showFps() { return !!opts().fps; }
// Gewitter: Blitze hellen das ganze Bild auf und flackern; aus = ruhiger, schwacher Schein
export function helleBlitze() { return opts().blitze !== false; }
// Weltbild über die Grafikkarte zeichnen (gpu2d.js); aus: wie früher über das 2D-Bild
export function grafikkarteAn() { return opts().grafikkarte !== false; }
// Held geht von selbst auf Gegner in der Nähe los (gut vier Felder)? Standard aus: Dann schlägt er nur zu, wer ihm in
// Reichweite kommt (units.js updatePlayer), und läuft nur auf Befehl los (Klick auf den Gegner oder Leertaste)
export function heldWehrtSich() { return !!opts().selbstwehr; }
export function houseStyle() { return opts().haeuser === 'alt' ? 'alt' : 'neu'; }
// Faktor der Schlachtgröße: 1 normal, 2,5 groß, 5 riesig
export function battleScale() { return { gross: 2.5, riesig: 5 }[opts().schlacht] || 1; }

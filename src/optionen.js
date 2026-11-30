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
const DEFAULTS = { aufloesung: 'auto', lebensbalken: false, trefferzahlen: false };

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
}
// Feste Breite in Bildpunkten oder 0 für automatisch
export function fixedWidth() { const a = opts().aufloesung; return a === 'auto' ? 0 : Number(a) || 0; }
export function showLifeBars() { return !!opts().lebensbalken; }
export function showHitNumbers() { return !!opts().trefferzahlen; }

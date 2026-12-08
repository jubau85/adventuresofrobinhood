// Musik, live im Browser erzeugt (Web Audio): gezupfte Laute, Flöte, Hörner, Bordun und Trommel.
// Stimmungen: Titel (episch), Welt (Estampie im Dreiertakt), Nacht (ruhig), Kampf (Trommeln).
// Dazu fertige Aufnahmen aus assets/musik und assets/sound (Sound-Brief): Es spielen nur noch die Aufnahmen; die
// erzeugte Musik springt allein ein, wenn eine Aufnahme gar nicht lädt (solange sie lädt, ist es still, damit nie zwei
// Stücke übereinander laufen). Hintergrundgeräusche laufen darunter in einer Schleife.
// Startet erst nach einer Eingabe des Spielers, so wie Browser es verlangen.

import { G } from './state.js';
import { isoX, screenToWorld } from './iso.js';
import { GERAEUSCHE } from './geraeusche.js';
import { GERAEUSCH_DATEIEN, GERAEUSCH_GROESSE } from './geraeusch_dateien.js';

let ac = null, master = null, dry = null, wet = null;
let enabled = true, sfxOn = true, started = false;   // enabled = Musik, sfxOn = Geräusche und Hintergrund
let mood = 'titel', playingMood = null;
let nextTime = 0, phraseIdx = 0, timer = null;
let droneNodes = null;
const pluckCache = new Map();

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------------------------------------------------------------- Einstellungen
export function musicEnabled() { return enabled; }

export function sfxEnabled() { return sfxOn; }

export function loadMusicPref() {
  try {
    const v = localStorage.getItem('ritter-musik'); enabled = v === null ? true : v === '1';
    const s = localStorage.getItem('ritter-geraeusche'); sfxOn = s === null ? true : s === '1';
    const mv = localStorage.getItem('ritter-musik-pegel'), sv = localStorage.getItem('ritter-geraeusche-pegel');
    if (mv !== null) musicVol = pegel(Number(mv));
    if (sv !== null) sfxVol = pegel(Number(sv));
  } catch (e) { enabled = true; sfxOn = true; }
  return enabled;
}

// Lautstärke von Musik und Geräuschen (0 bis 1), getrennt von an/aus: Schieberegler in den Einstellungen und im
// Startmenü. Die Musik läuft über fileBus (Aufnahmen) und dry (erzeugte Musik, Vorspann), die Geräusche über
// sfxBus (einzelne Geräusche, Schleifen an Orten) und bedBus (Klangbetten der Gegend).
let musicVol = 1, sfxVol = 1;
const pegel = (v) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 1);
export function musicVolume() { return musicVol; }
export function sfxVolume() { return sfxVol; }
export function setMusicVolume(v) {
  musicVol = pegel(v);
  try { localStorage.setItem('ritter-musik-pegel', String(Math.round(musicVol * 100) / 100)); } catch (e) { /* ohne Speicher */ }
  applyVolumes();
}
export function setSfxVolume(v) {
  sfxVol = pegel(v);
  try { localStorage.setItem('ritter-geraeusche-pegel', String(Math.round(sfxVol * 100) / 100)); } catch (e) { /* ohne Speicher */ }
  applyVolumes();
}
function applyVolumes() {
  if (!ac || !fileBus) return;
  const now = ac.currentTime;
  for (const [node, v] of [[dry, 0.85 * musicVol], [fileBus, musicVol], [sfxBus, 1.25 * sfxVol], [bedBus, sfxVol]]) {
    node.gain.cancelScheduledValues(now); node.gain.setTargetAtTime(v, now, 0.06);
  }
}

export function setMusicEnabled(on) {
  enabled = on;
  try { localStorage.setItem('ritter-musik', on ? '1' : '0'); } catch (e) { /* ohne Speicher */ }
  applyMaster();
}

export function setSfxEnabled(on) {
  sfxOn = on;
  try { localStorage.setItem('ritter-geraeusche', on ? '1' : '0'); } catch (e) { /* ohne Speicher */ }
  applyMaster();
}

// Gesamtlautstärke an, solange Musik oder Geräusche an sind; ausgeschaltete Musik hört sofort auf
function applyMaster() {
  if (!ac) { if (enabled || sfxOn) startAudio(); return; }
  const now = ac.currentTime, on = enabled || sfxOn;
  master.gain.cancelScheduledValues(now);
  master.gain.setTargetAtTime(on ? 0.55 : 0, now, 0.4);
  if (on && ac.state === 'suspended') ac.resume();
  if (!enabled) { if (track) { stopTrack(track); track = null; } restUntil = 0; if (droneNodes) setDrone(false); playingMood = null; }
  if (!sfxOn) stopBeds(1.2);
}

export function setMood(m) { mood = m; }

// Vorspann: Solange er läuft, schweigt die Spielmusik samt Hintergrund; der Vorspann spielt über introOut() seine
// eigene Musik in denselben Hall. audioRunning sagt, ob der Browser schon Ton erlaubt.
let hush = false;
export function setHush(on) {
  hush = !!on;
  if (!ac || !hush) return;
  if (track) { stopTrack(track, 0.3); track = null; }
  stopBeds(0.3);
  if (droneNodes) setDrone(false);
  playingMood = null; restUntil = 0;
}
export function introOut() {
  if (!ac || !enabled) return null;
  const now = ac.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(0.55, now);
  return { ac, dry, wet };
}
export function audioRunning() { return !!ac && ac.state === 'running'; }

// ---------------------------------------------------------------- Aufbau
function makeImpulse(seconds, decay) {
  const sr = ac.sampleRate, len = Math.floor(sr * seconds);
  const buf = ac.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

export function startAudio() {
  // Schon gestartet, aber vom Browser angehalten (vor der ersten Eingabe erzeugt): jetzt fortsetzen
  if (started) { if (ac && ac.state === 'suspended' && (enabled || sfxOn) && !document.hidden) ac.resume(); return; }
  if (!(enabled || sfxOn)) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ac = new AC(); } catch (e) { return; }
  started = true;
  master = ac.createGain();
  master.gain.value = 0;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 3;
  master.connect(comp); comp.connect(ac.destination);
  dry = ac.createGain(); dry.gain.value = 0.85 * musicVol; dry.connect(master);
  const conv = ac.createConvolver(); conv.buffer = makeImpulse(3.2, 2.6);
  wet = ac.createGain(); wet.gain.value = 0.35; wet.connect(conv); conv.connect(master);
  master.gain.setTargetAtTime(0.55, ac.currentTime, 1.2);
  fileBus = ac.createGain(); fileBus.gain.value = musicVol; fileBus.connect(master);
  sfxBus = ac.createGain(); sfxBus.gain.value = 1.25 * sfxVol; sfxBus.connect(master);
  bedBus = ac.createGain(); bedBus.gain.value = sfxVol; bedBus.connect(master);
  loadFiles();
  ladeKurze();
  nextTime = ac.currentTime + 0.3;
  timer = setInterval(tick, 150);
  document.addEventListener('visibilitychange', () => {
    if (!ac) return;
    if (document.hidden) ac.suspend(); else if (enabled || sfxOn) ac.resume();
  });
}

function out(node, send = 0.4) {
  node.connect(dry);
  if (send > 0) { const s = ac.createGain(); s.gain.value = send * musicVol; node.connect(s); s.connect(wet); }
}

// ---------------------------------------------------------------- Instrumente
function pluckBuffer(m) {
  let b = pluckCache.get(m);
  if (b) return b;
  const sr = ac.sampleRate, len = Math.floor(sr * 2.4);
  b = ac.createBuffer(1, len, sr);
  const d = b.getChannelData(0);
  const N = Math.max(2, Math.round(sr / midiHz(m)));
  const ring = new Float32Array(N);
  for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const a = ring[idx], c = ring[(idx + 1) % N];
    ring[idx] = (a + c) * 0.5 * 0.996;
    d[i] = a;
    idx = (idx + 1) % N;
  }
  pluckCache.set(m, b);
  return b;
}

function lute(m, t, vol = 0.32) {
  const src = ac.createBufferSource();
  src.buffer = pluckBuffer(m);
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600;
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); out(g, 0.3);
  src.start(t); src.stop(t + 2.4);
}

function flute(m, t, dur, vol = 0.12) {
  const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = midiHz(m);
  const o2 = ac.createOscillator(); o2.type = 'triangle'; o2.frequency.value = midiHz(m) * 2;
  const g2 = ac.createGain(); g2.gain.value = 0.12;
  const lfo = ac.createOscillator(); lfo.frequency.value = 5.2;
  const lg = ac.createGain(); lg.gain.value = 0;
  lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(midiHz(m) * 0.008, t + Math.min(0.5, dur * 0.6));
  lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.07);
  g.gain.setValueAtTime(vol * 0.85, t + Math.max(0.08, dur - 0.12));
  g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
  o.connect(g); o2.connect(g2); g2.connect(g); out(g, 0.5);
  for (const n of [o, o2, lfo]) { n.start(t); n.stop(t + dur + 0.1); }
}

function horn(m, t, dur, vol = 0.07) {
  const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m);
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2;
  f.frequency.setValueAtTime(300, t); f.frequency.linearRampToValueAtTime(1400, t + 0.25); f.frequency.linearRampToValueAtTime(800, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.2);
  g.gain.setValueAtTime(vol, t + dur - 0.3); g.gain.linearRampToValueAtTime(0, t + dur + 0.1);
  o.connect(f); f.connect(g); out(g, 0.6);
  o.start(t); o.stop(t + dur + 0.2);
}

function drum(t, vol = 0.5, low = true) {
  const o = ac.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(low ? 95 : 160, t); o.frequency.exponentialRampToValueAtTime(low ? 45 : 90, t + 0.25);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + (low ? 0.45 : 0.18));
  o.connect(g); out(g, 0.25);
  o.start(t); o.stop(t + 0.5);
  const len = Math.floor(ac.sampleRate * 0.12);
  const nb = ac.createBuffer(1, len, ac.sampleRate);
  const d = nb.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const n = ac.createBufferSource(); n.buffer = nb;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = low ? 220 : 900;
  const ng = ac.createGain(); ng.gain.value = vol * 0.35;
  n.connect(bp); bp.connect(ng); out(ng, 0.2);
  n.start(t);
}

function setDrone(on, roots = [38, 45]) {
  if (droneNodes) {
    const old = droneNodes;
    const now = ac.currentTime;
    old.g.gain.setTargetAtTime(0, now, 0.6);
    setTimeout(() => old.oscs.forEach((o) => { try { o.stop(); } catch (e) { /* schon aus */ } }), 3000);
    droneNodes = null;
  }
  if (!on) return;
  const g = ac.createGain(); g.gain.value = 0;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520;
  const oscs = roots.map((m, i) => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midiHz(m); o.detune.value = i ? 4 : -3; o.connect(f); o.start(); return o; });
  f.connect(g); out(g, 0.5);
  g.gain.setTargetAtTime(0.035, ac.currentTime, 1.5);
  droneNodes = { g, oscs };
}

// ---------------------------------------------------------------- Noten
// Titel: D-Moll, langsam und weit. Je Takt: Melodie [Ton, Schläge], Akkord für Hörner und Laute.
const TITLE = {
  bpm: 64, beats: 4,
  bars: [
    { mel: [[69, 2], [67, 1], [65, 1]], ch: [50, 57, 62] },
    { mel: [[67, 2], [69, 1], [72, 1]], ch: [46, 53, 58] },
    { mel: [[74, 3], [72, 1]], ch: [48, 55, 60] },
    { mel: [[69, 4]], ch: [45, 52, 57] },
    { mel: [[65, 2], [67, 1], [69, 1]], ch: [50, 57, 62] },
    { mel: [[70, 2], [69, 1], [67, 1]], ch: [46, 53, 58] },
    { mel: [[69, 2], [67, 1], [64, 1]], ch: [48, 55, 60] },
    { mel: [[62, 4]], ch: [50, 57, 62] },
  ],
};

// Welt: D-Dorisch im Dreiertakt. Vier Phrasen zu je vier Takten.
const CH = { Dm: [50, 53, 57], G: [55, 59, 62], C: [48, 52, 55], Am: [45, 48, 52], F: [41, 45, 48], Em: [52, 55, 59] };
const WORLD = [
  { mel: [[[74, 1], [72, 0.5], [71, 0.5], [69, 1]], [[67, 1], [69, 1], [65, 1]], [[64, 1], [65, 0.5], [67, 0.5], [69, 1]], [[62, 3]]], ch: ['Dm', 'G', 'C', 'Dm'] },
  { mel: [[[69, 1], [71, 0.5], [72, 0.5], [74, 1]], [[72, 1], [69, 1], [67, 1]], [[65, 1], [64, 1], [67, 1]], [[69, 3]]], ch: ['Am', 'F', 'C', 'Am'] },
  { mel: [[[65, 0.5], [67, 0.5], [69, 1], [65, 1]], [[67, 0.5], [69, 0.5], [71, 1], [67, 1]], [[69, 1], [67, 1], [64, 1]], [[62, 3]]], ch: ['Dm', 'G', 'C', 'Dm'] },
  { mel: [[[62, 1], [64, 1], [65, 1]], [[67, 1.5], [65, 0.5], [64, 1]], [[62, 1], [60, 1], [64, 1]], [[62, 3]]], ch: ['Dm', 'C', 'Am', 'Dm'] },
];
const WORLD_ORDER = [0, 1, 0, 2, 3, 1, 2, 0];

function schedTitle(t0) {
  const spb = 60 / TITLE.bpm;
  let t = t0;
  TITLE.bars.forEach((bar, i) => {
    const barLen = TITLE.beats * spb;
    for (const m of bar.ch) horn(m, t, barLen * 0.98, 0.05);
    lute(bar.ch[0] - 12, t, 0.35);
    [0, 1, 2, 1].forEach((k, j) => lute(bar.ch[k] + 12, t + j * spb, 0.16));
    drum(t, 0.55); drum(t + 2 * spb, 0.3);
    if (i % 4 === 3) { drum(t + 3 * spb, 0.25, false); drum(t + 3.5 * spb, 0.3, false); }
    let mt = t;
    for (const [m, b] of bar.mel) { flute(m, mt, b * spb * 0.95, 0.11); mt += b * spb; }
    t += barLen;
  });
  return t;
}

function schedWorld(t0, kind) {
  const bpm = kind === 'kampf' ? 132 : kind === 'nacht' ? 76 : 104;
  const spb = 60 / bpm;
  const ph = WORLD[WORLD_ORDER[phraseIdx % WORLD_ORDER.length]];
  phraseIdx++;
  let t = t0;
  ph.mel.forEach((bar, bi) => {
    const ch = CH[ph.ch[bi]];
    const pattern = kind === 'nacht' ? [0, 2] : [0, 1, 2, 1, 2, 1];
    const step = (3 * spb) / pattern.length;
    pattern.forEach((k, j) => lute(ch[k] + (j % 3 === 2 ? 12 : 0), t + j * step, kind === 'nacht' ? 0.18 : 0.22));
    if (kind !== 'nacht') {
      drum(t, kind === 'kampf' ? 0.55 : 0.32);
      drum(t + 2 * spb, kind === 'kampf' ? 0.35 : 0.14, false);
      if (kind === 'kampf') { drum(t + spb, 0.3); drum(t + 2.5 * spb, 0.25, false); }
    }
    let mt = t;
    for (const [m, b] of bar) { flute(m + (kind === 'nacht' ? -12 : 0), mt, b * spb * 0.92, kind === 'nacht' ? 0.08 : 0.1); mt += b * spb; }
    t += 3 * spb;
  });
  return t;
}

// ---------------------------------------------------------------- Aufnahmen
// Fehlt eine Datei oder lädt sie nicht, bleibt es bei der erzeugten Musik und Stille.
const FILES = {
  welt_sommer: 'assets/musik/welt_sommer.mp3',
  wiese_tag: 'assets/sound/ambiente/wiese_tag.mp3',
  intro_studio: 'assets/intro/studio.mp3',
  intro_geschichte: 'assets/intro/geschichte.mp3',
};
const buffers = {}, loadFailed = {};
let fileBus = null, bedBus = null, want = { music: null }, track = null, restUntil = 0;

// Musik nach Lage (main.js bestimmt die Lage, hier wird das Stück gewählt): Jahreszeiten, Schlacht, Belagerung,
// Hochzeitsfest. Die gelieferten Stücke sind 3–6 dB lauter als welt_sommer; der Pegel je Stück gleicht sie auf dessen
// Lautheit an (gemessen mit EBU R128: welt_sommer −16,4 LUFS), damit sie nicht über Geräusche und Hintergrund
// hinwegspielen. Entpackt belegt ein Stück von zwei Minuten gut 40 MB: Diese Stücke laden erst, wenn sie dran sind,
// und werden nach MUSIK_FREI Sekunden ohne Gebrauch wieder freigegeben.
const MUSIK = {
  m_fruehling: ['assets/musik/lage/fruehling.mp3', 0.56],
  m_fruehling_linden: ['assets/musik/lage/fruehling_linden.mp3', 0.58],
  m_sommer: ['assets/musik/lage/sommer.mp3', 0.47],
  m_herbst: ['assets/musik/lage/herbst.mp3', 0.53],
  m_winter: ['assets/musik/lage/winter.mp3', 0.63],
  m_winter_lied: ['assets/musik/lage/winter_lied.mp3', 0.75],
  m_schlacht: ['assets/musik/lage/schlacht.mp3', 0.7],
  m_belagerung: ['assets/musik/lage/belagerung.mp3', 0.54],
  m_hochzeit: ['assets/musik/lage/hochzeit.mp3', 0.66],
  m_turnier: ['assets/musik/lage/turnier.mp3', 0.52],
  m_turnier_eroeffnung: ['assets/musik/lage/turnier_eroeffnung.mp3', 0.52],
  m_land_england: ['assets/musik/lage/land_england.mp3', 0.7],
  m_land_frankreich: ['assets/musik/lage/land_frankreich.mp3', 0.57],
  m_land_deutschland: ['assets/musik/lage/land_deutschland.mp3', 0.62],
  m_land_daenemark: ['assets/musik/lage/land_daenemark.mp3', 0.55],
  m_land_polen: ['assets/musik/lage/land_polen.mp3', 0.55],
  m_land_spanien: ['assets/musik/lage/land_spanien.mp3', 0.52],
};
// Lieder aus den Ländern Europas: Sie gehören zu keiner Jahreszeit und laufen überall in der Welt, gleich wo der Held
// gerade ist. Damit sie die Jahreszeitenstücke nicht verdrängen (es sind mehr), kommt eins nur mit LAND_ANTEIL dran.
const LAND = ['m_land_england', 'm_land_frankreich', 'm_land_deutschland', 'm_land_daenemark', 'm_land_polen', 'm_land_spanien'];
const LAND_ANTEIL = 0.4;
const LAGEN = {
  fruehling: ['m_fruehling', 'm_fruehling_linden', ...LAND],
  sommer: ['m_sommer', 'welt_sommer', ...LAND],
  herbst: ['m_herbst', ...LAND],
  winter: ['m_winter', 'm_winter_lied', ...LAND],
  schlacht: ['m_schlacht'],
  belagerung: ['m_belagerung'],
  hochzeit: ['m_hochzeit'],
  turnier: ['m_turnier', 'm_turnier_eroeffnung'],
};
// Beginnt eine Lage neu, spielt zuerst dieses Stück: Das Turnier wird mit seiner Eröffnung eingeleitet
const LAGE_ERST = { turnier: 'm_turnier_eroeffnung' };
// Zwischen zwei Stücken: in der Welt eine längere Pause nur mit Hintergrund, in Schlacht, Belagerung und Fest kaum eine
const LAGE_DICHT = new Set(['schlacht', 'belagerung', 'hochzeit']);
const MUSIK_FREI = 90;
const musikLaedt = {}, musikZuletzt = {}, lageZuletzt = {};
let musikDran = null, lageVorher = null, lageNeu = false;

// Was gerade laufen soll: eine Lage aus LAGEN oder ein einzelnes Stück aus FILES (Titelbild), oder null. Den
// Hintergrund wählt klangbett.js (setBeds).
export function setScene(music) { want = { music: music || null }; }

function lageListe() { return !enabled || !want.music ? null : LAGEN[want.music] || [want.music]; }
function musikPegel(id) { return MUSIK[id] ? MUSIK[id][1] : 1; }
// Das nächste Stück der Lage: nicht das zuletzt gespielte, wenn es mehrere gibt, und keins, das nicht laden will. Gibt
// es Länderlieder und eigene Stücke der Lage, wird erst gewürfelt, aus welcher Gruppe es kommt.
function musikWahl(liste) {
  const erst = LAGE_ERST[want.music];
  if (lageNeu && erst && liste.includes(erst) && !loadFailed[erst]) { lageNeu = false; return erst; }
  lageNeu = false;
  const ok = liste.filter((id) => !loadFailed[id]);
  if (!ok.length) return null;
  let rest = ok.length > 1 ? ok.filter((id) => id !== lageZuletzt[want.music]) : ok;
  const land = rest.filter((id) => LAND.includes(id)), eigen = rest.filter((id) => !LAND.includes(id));
  if (land.length && eigen.length) rest = Math.random() < LAND_ANTEIL ? land : eigen;
  return rest[Math.floor(Math.random() * rest.length)];
}
function musikLaden(id) {
  if (buffers[id] || loadFailed[id] || musikLaedt[id] || !MUSIK[id]) return;
  musikLaedt[id] = true;
  urlBytes(MUSIK[id][0])
    .then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
    .then((buf) => { buffers[id] = buf; musikZuletzt[id] = ac.currentTime; })
    .catch(() => { loadFailed[id] = true; })
    .then(() => { musikLaedt[id] = false; });
}
function musikFreigeben() {
  const now = ac.currentTime;
  if (track && MUSIK[track.id]) musikZuletzt[track.id] = now;
  if (musikDran) musikZuletzt[musikDran] = now;
  for (const id of Object.keys(MUSIK)) if (buffers[id] && now - (musikZuletzt[id] || 0) > MUSIK_FREI) delete buffers[id];
}
// Alle Stücke der Lage laden nicht: Nur dann springt die erzeugte Musik ein
function musikFehlt() { const l = lageListe(); return !!l && l.every((id) => loadFailed[id]); }

// Eingebettete Dateien (data-URL) direkt entpacken: Manche Seiten erlauben keinen Abruf von data-URLs
function urlBytes(url) {
  if (url.startsWith('data:')) {
    try {
      const bin = atob(url.slice(url.indexOf(',') + 1));
      const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return Promise.resolve(u.buffer);
    } catch (e) { return Promise.reject(e); }
  }
  return fetch(url).then((r) => r.arrayBuffer());
}

function loadFiles() {
  for (const [id, url] of Object.entries(FILES)) {
    urlBytes(url)
      .then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))
      .then((buf) => { buffers[id] = buf; })
      .catch(() => { loadFailed[id] = true; /* ohne Datei springt die erzeugte Musik ein */ });
  }
}

function fadeTo(g, to, tc) {
  const now = ac.currentTime;
  g.gain.cancelScheduledValues(now);
  g.gain.setValueAtTime(g.gain.value, now);
  g.gain.setTargetAtTime(to, now, tc);
}

function startTrack(id, loop, level) { return startBuf(id, buffers[id], loop, level); }
function startBuf(id, buf, loop, level, tc = 1.2, bus = fileBus) {
  const src = ac.createBufferSource();
  src.buffer = buf; src.loop = loop;
  const g = ac.createGain(); g.gain.value = 0;
  src.connect(g); g.connect(bus);
  // Eine Schleife beginnt an einer zufälligen Stelle, damit nicht jedes Mal derselbe Anfang zu hören ist
  if (loop) src.start(ac.currentTime, Math.random() * buf.duration); else src.start();
  fadeTo(g, level, tc);
  return { id, src, g, v: level, endsAt: loop ? Infinity : ac.currentTime + buf.duration };
}

function stopTrack(t, tc = 1.2) {
  fadeTo(t.g, 0, tc);
  setTimeout(() => { try { t.src.stop(); } catch (e) { /* schon aus */ } t.g.disconnect(); }, tc * 6000);
}

// Ein Stück der Lage einmal ganz, dann eine Pause (in der Welt nur mit Hintergrund), dann das nächste. Wechselt die Lage,
// blendet das laufende Stück aus und das neue ein, sobald es geladen ist.
function updateFiles() {
  const liste = lageListe();
  if (want.music !== lageVorher) { lageVorher = want.music; lageNeu = true; }
  if (track && !(liste && liste.includes(track.id))) { stopTrack(track); track = null; restUntil = 0; musikDran = null; }
  if (track && ac.currentTime >= track.endsAt - 0.05) {
    lageZuletzt[want.music] = track.id; track = null;
    restUntil = ac.currentTime + (LAGE_DICHT.has(want.music) ? 2 + Math.random() * 3 : 18 + Math.random() * 22);
  }
  if (!track && liste) {
    if (!musikDran || !liste.includes(musikDran) || loadFailed[musikDran]) musikDran = musikWahl(liste);
    if (musikDran) {
      musikLaden(musikDran);
      if (buffers[musikDran] && ac.currentTime >= restUntil) { track = startTrack(musikDran, false, 0.9 * musikPegel(musikDran)); musikDran = null; }
    }
  }
  if (!liste) musikDran = null;
  musikFreigeben();
  updateBeds();
  updateLoops();
}

// ---------------------------------------------------------------- Geräuschliste
// Kennungen wie 'HOF-001' (geraeusche.js): die gelieferte Aufnahme, sonst der erzeugte Ersatz. Kurze Einzelgeräusche
// laden gleich nach dem Start im Hintergrund, alles andere (lange Geräusche, Schleifen, Klangbetten), wenn es zum ersten
// Mal gebraucht wird; ein Einzelgeräusch erklingt dann, sobald es entpackt ist. Entpackt belegt eine Sekunde Mono rund
// 190 KB: Über ID_SPEICHER hinaus fliegen die am längsten unbenutzten Aufnahmen wieder hinaus (nicht, was gerade als
// Klangbett oder Schleife läuft) und werden bei Bedarf neu geladen.
const ID_SPEICHER = 160 * 1024 * 1024, VORAB_BYTES = 32 * 1024;
const idBuf = {}, idLoad = {}, versucht = {}, idBytes = {}, idZuletzt = {}, idWartet = {};
let idSumme = 0, idRaeumtSpaeter = false;
function ladeId(id, dann) {
  const list = GERAEUSCH_DATEIEN[id];
  if (!list || !ac) return;
  if (dann && idLoad[id] === 1) (idWartet[id] = idWartet[id] || []).push(dann);
  if (idLoad[id]) return;
  idLoad[id] = 1;
  if (dann) idWartet[id] = [dann];
  Promise.all(list.map((url) => urlBytes(url).then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(() => null)))
    .then((bufs) => {
      const ok = bufs.filter(Boolean), warten = idWartet[id] || [];
      delete idWartet[id];
      idLoad[id] = ok.length ? 2 : -1;
      if (!ok.length) return;
      idBuf[id] = ok;
      idBytes[id] = ok.reduce((a, b) => a + b.length * b.numberOfChannels * 4, 0);
      idSumme += idBytes[id];
      idZuletzt[id] = ac.currentTime;
      for (const f of warten) f();
      raeumeAuf();
    });
}
function benutzt(id) { if (ac) idZuletzt[id] = ac.currentTime; }
function raeumeAuf() {
  if (idSumme <= ID_SPEICHER) return;
  const laeuft = new Set(beds.keys());
  for (const L of loops.values()) laeuft.add(L.id);
  const now = ac.currentTime;
  // Ein laufendes Einzelgeräusch hält seine Daten selbst fest: Schutz nur für das gerade erst Geladene
  const alt = Object.keys(idBuf).filter((id) => !laeuft.has(id) && now - (idZuletzt[id] || 0) > 2)
    .sort((a, b) => (idZuletzt[a] || 0) - (idZuletzt[b] || 0));
  for (const id of alt) {
    if (idSumme <= ID_SPEICHER * 0.85) break;
    idSumme -= idBytes[id] || 0;
    delete idBuf[id]; delete idBytes[id]; idLoad[id] = 0;
  }
  // Noch zu viel (viel Neues auf einmal): gleich noch einmal nachsehen
  if (idSumme > ID_SPEICHER && !idRaeumtSpaeter) { idRaeumtSpaeter = true; setTimeout(() => { idRaeumtSpaeter = false; raeumeAuf(); }, 2500); }
}
function ladeKurze() {
  const ids = Object.keys(GERAEUSCH_DATEIEN).filter((id) => (!GERAEUSCHE[id] || GERAEUSCHE[id].a === 'e') && (GERAEUSCH_GROESSE[id] || 0) <= VORAB_BYTES);
  let i = 0;
  const next = () => { for (let k = 0; k < 4 && i < ids.length; k++) ladeId(ids[i++]); if (i < ids.length) setTimeout(next, 150); };
  next();
}
const pickBuf = (bufs) => bufs[Math.floor(Math.random() * bufs.length)];
// Liegt zu der Kennung eine Aufnahme vor (geladen oder nicht)?
export function hatAufnahme(id) { return !!GERAEUSCH_DATEIEN[id]; }
// Gibt es zu der Kennung etwas zu hören: eine Aufnahme oder einen erzeugten Ersatz?
export function hatGeraeusch(id) { const e = GERAEUSCHE[id]; return !!(GERAEUSCH_DATEIEN[id] || (e && e.s && SFX[e.s]) || SFX[id]); }

// Klangbetten ohne Ort (Art b): klangbett.js wählt sie nach Gegend, Stunde und Wetter als [[Kennung, Lautstärke], ...];
// hier wird übergeblendet. Ein Name aus FILES (wiese_tag) geht auch. Ohne Aufnahme bleibt ein Bett still.
let wantBeds = [];
const beds = new Map();
export function setBeds(list) { wantBeds = list || []; }
function bedBufs(id) { return idBuf[id] || (buffers[id] ? [buffers[id]] : null); }
// Alle Klangbetten und Schleifen aus (Geräusche abgeschaltet, Vorspann)
function stopBeds(tc) {
  for (const B of beds.values()) stopTrack(B, tc);
  beds.clear();
  for (const L of loops.values()) if (L.src) stopTrack(L, tc);
  loops.clear();
}
function updateBeds() {
  const want = new Map();
  if (sfxOn) {
    for (const [id, v] of wantBeds) {
      versucht[id] = (versucht[id] || 0) + 1;
      if (!bedBufs(id)) { if (GERAEUSCH_DATEIEN[id] && !idLoad[id]) ladeId(id); continue; }
      benutzt(id);
      want.set(id, Math.max(want.get(id) || 0, v));
    }
  }
  for (const [id, B] of beds) if (!want.has(id)) { stopTrack(B, 2); beds.delete(id); }
  for (const [id, v] of want) {
    const B = beds.get(id);
    if (!B) beds.set(id, startBuf(id, pickBuf(bedBufs(id)), true, v, 2, bedBus));
    else if (Math.abs(B.v - v) > 0.02) { fadeTo(B.g, v, 1.5); B.v = v; }
  }
}

// Schleifen an Orten (Art o: Lagerfeuer, Mühle, Schritte des Helden): klangbett.js meldet sie laufend mit Schlüssel,
// Kennung, Ort und Lautstärke; was nicht mehr gemeldet wird, blendet aus. Ohne Aufnahme wiederholt sich der
// erzeugte Ersatz im Abstand r (Feuer knistert), sonst bleibt es still.
const loops = new Map();
export function loopAt(key, id, x, y, vol = 1, range = 22) {
  if (!ac || !sfxOn || !G.s) return;
  versucht[id] = (versucht[id] || 0) + 1;
  const c = screenToWorld(G.view.w / 2, G.view.h / 2, G.cam, G.view.w, G.view.h);
  const d = Math.hypot(x - c.x, y - c.y);
  if (d > range) return;
  const lv = vol * Math.pow(1 - d / range, 1.3);
  const pan = Math.max(-1, Math.min(1, ((isoX(x, y) - G.cam.x) * G.cam.zoom) / (G.view.w / 2))) * 0.75;
  const now = ac.currentTime;
  let L = loops.get(key);
  if (L && L.id !== id) { if (L.src) stopTrack(L, 0.4); loops.delete(key); L = null; }
  const bufs = idBuf[id];
  if (bufs) benutzt(id);
  if (!bufs) {
    if (GERAEUSCH_DATEIEN[id] && !idLoad[id]) ladeId(id);
    const e = GERAEUSCHE[id];
    if (!e || !e.s || !e.r || !SFX[e.s]) return;
    if (!L) { L = { id, next: 0 }; loops.set(key, L); }
    L.seen = now;
    if (now >= L.next) { L.next = now + vary(e.r, 0.3); playSfx(e.s, lv, pan, d / range); }
    return;
  }
  // Ohne Klangquelle (L stammt noch aus der Zeit, bevor die Datei geladen war): jetzt die Schleife anlegen
  if (!L || !L.src) {
    const src = ac.createBufferSource(), buf = pickBuf(bufs);
    src.buffer = buf; src.loop = true; src.playbackRate.value = vary(1, 0.03);
    const g = ac.createGain(); g.gain.value = 0;
    const pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
    src.connect(g); if (pn) { g.connect(pn); pn.connect(sfxBus); } else g.connect(sfxBus);
    src.start(now, Math.random() * buf.duration);
    L = { id, src, g, pn }; loops.set(key, L);
  }
  L.seen = now;
  L.g.gain.setTargetAtTime(Math.min(1, lv), now, 0.2);
  if (L.pn) L.pn.pan.setTargetAtTime(pan, now, 0.1);
}
function updateLoops() {
  const now = ac.currentTime;
  for (const [key, L] of loops) {
    if (sfxOn && now - L.seen < 0.8) continue;
    if (L.src) stopTrack(L, 0.35);
    loops.delete(key);
  }
}

// ---------------------------------------------------------------- Geräusche
// Live erzeugt aus Rauschen, Tönen und Hüllkurven, jedes Mal ein wenig anders. Leiser mit der Entfernung zum
// Helden, links oder rechts nach der Lage im Bild, ferne Geräusche mit etwas mehr Hall.
let sfxBus = null, noiseBuffer = null;
const lastKind = {};
let voicesT = 0, voices = 0;
const vary = (v, k = 0.06) => v * (1 + (Math.random() * 2 - 1) * k);

function noiseBuf() {
  if (noiseBuffer) return noiseBuffer;
  const len = ac.sampleRate;
  noiseBuffer = ac.createBuffer(1, len, ac.sampleRate);
  const d = noiseBuffer.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}
function envGain(t, attack, peak, decay) {
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}
// Rauschen durch einen Filter, auf Wunsch mit wandernder Mittenfrequenz
function nz(out, t, { type = 'bandpass', f = 1000, f2 = null, q = 1, vol = 0.5, a = 0.002, d = 0.1 }) {
  const n = ac.createBufferSource(); n.buffer = noiseBuf();
  n.playbackRate.value = vary(1, 0.2);
  const flt = ac.createBiquadFilter(); flt.type = type; flt.frequency.setValueAtTime(f, t); flt.Q.value = q;
  if (f2) flt.frequency.exponentialRampToValueAtTime(f2, t + a + d);
  const g = envGain(t, a, vol, d);
  n.connect(flt); flt.connect(g); g.connect(out);
  n.start(t, Math.random() * 0.5); n.stop(t + a + d + 0.05);
}
// Ein Teilton, auf Wunsch mit fallender Tonhöhe und Tiefpass (lp) gegen zu scharfe Obertöne
function tone(out, t, { f = 440, f2 = null, type = 'sine', vol = 0.3, a = 0.002, d = 0.3, lp = 0 }) {
  const o = ac.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
  const g = envGain(t, a, vol, d);
  if (lp) { const flt = ac.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = lp; o.connect(flt); flt.connect(g); } else o.connect(g);
  g.connect(out);
  o.start(t); o.stop(t + a + d + 0.05);
}

// Eine Stimme (Tier): Oszillator mit Tonhöhenverlauf, Vibrato und Zittern, durch zwei Formantfilter
function voice(out, t, { f = 300, pts = null, dur = 0.6, type = 'sawtooth', vol = 0.2, vib = 0, vibF = 6, trem = 0, tremF = 7, formants = [[700, 4], [1200, 5]], lp = 2600, a = 0.04 }) {
  const o = ac.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f, t);
  // Tonhöhenverlauf: [[Zeitanteil, Frequenz], ...]
  if (pts) for (const [k, fr] of pts) o.frequency.linearRampToValueAtTime(fr, t + k * dur);
  if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = vibF; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.1); }
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + a);
  g.gain.setValueAtTime(vol, t + Math.max(a, dur * 0.7));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let src = o;
  if (trem) {
    const tg = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    tg.gain.value = 1 - trem; l.frequency.value = tremF; lg.gain.value = trem; l.connect(lg); lg.connect(tg.gain); l.start(t); l.stop(t + dur + 0.1);
    o.connect(tg); src = tg;
  }
  const mix = ac.createGain(); mix.gain.value = 1;
  for (const [ff, q] of formants) { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = ff; b.Q.value = q; src.connect(b); b.connect(mix); }
  const lpf = ac.createBiquadFilter(); lpf.type = 'lowpass'; lpf.frequency.value = lp;
  mix.connect(lpf); lpf.connect(g); g.connect(out);
  o.start(t); o.stop(t + dur + 0.05);
}

const SFX = {
  // Schmied: glühendes Eisen im Wassertrog, Zischen und ein paar Blasen
  zischen(o, t) {
    nz(o, t, { type: 'highpass', f: 3200, vol: 0.32, a: 0.02, d: 1.4 });
    nz(o, t, { f: 5200, f2: 3600, q: 1.2, vol: 0.22, a: 0.03, d: 1.1 });
    for (let k = 0; k < 7; k++) nz(o, t + 0.25 + Math.random() * 1.1, { f: vary(900, 0.3), q: 6, vol: 0.06, d: 0.03 });
  },
  // Holzfäller: Bügelsäge, ein Zug hin und einer zurück (die Zähne als schnelle Folge kleiner Rauschstöße)
  saege(o, t) {
    for (const [t0, f0, n] of [[0, 2600, 12], [0.42, 2100, 11]]) {
      for (let k = 0; k < n; k++) nz(o, t + t0 + k * 0.028, { f: vary(f0 + k * 25, 0.06), q: 2.5, vol: 0.55 + 0.3 * Math.sin((k / n) * Math.PI), d: 0.03 });
      nz(o, t + t0, { f: f0 * 0.6, q: 1.2, vol: 0.22, a: 0.05, d: 0.3 });
    }
  },
  // Steinbruch: Spitzhacke auf Fels, ein harter heller Schlag und Gesteinsbröckchen
  stein(o, t) {
    nz(o, t, { type: 'highpass', f: 3800, vol: 0.3, d: 0.02 });
    nz(o, t, { f: vary(2100, 0.1), q: 7, vol: 0.55, d: 0.06 });
    tone(o, t, { f: vary(180), f2: 120, vol: 0.18, d: 0.07 });
    for (let k = 0; k < 4; k++) nz(o, t + 0.05 + Math.random() * 0.3, { f: vary(2600, 0.3), q: 3, vol: 0.06, d: 0.02 });
  },
  // Steinmetz: Meißel auf Stein, heller Klick mit metallischem Nachklang
  meissel(o, t) {
    nz(o, t, { f: vary(3000, 0.1), q: 8, vol: 0.45, d: 0.04 });
    tone(o, t, { f: vary(2900, 0.05), vol: 0.05, d: 0.09 });
    nz(o, t, { type: 'lowpass', f: 700, vol: 0.18, d: 0.03 });
  },
  // Kuh: tiefes, langes Muhen
  muh(o, t) {
    const f = vary(118, 0.1);
    voice(o, t, { f: f * 0.9, pts: [[0.15, f * 1.15], [0.6, f * 1.05], [1, f * 0.78]], dur: vary(1.4, 0.15), vol: 0.32, vib: 2, vibF: 5, formants: [[420, 3], [850, 4], [1500, 6]], lp: 1500, a: 0.12 });
  },
  // Schaf: zittriges „Mäh“
  maeh(o, t) {
    const f = vary(330, 0.12);
    voice(o, t, { f, pts: [[0.2, f * 1.08], [1, f * 0.92]], dur: vary(0.75, 0.15), vol: 0.42, trem: 0.55, tremF: vary(7.5, 0.15), formants: [[900, 4], [1700, 5], [2600, 7]], lp: 3200, a: 0.03 });
  },
  // Hühner: ein paar kurze Glucker und ein langgezogenes „Gaak“
  gackern(o, t) {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) { const f = vary(620, 0.12); voice(o, t + k * vary(0.13, 0.2), { f: f * 1.2, pts: [[1, f * 0.85]], dur: 0.07, type: 'square', vol: 0.26, formants: [[1100, 4], [2200, 5]], lp: 3500, a: 0.008 }); }
    const f = vary(720, 0.1);
    voice(o, t + n * 0.14 + 0.05, { f, pts: [[0.3, f * 1.35], [1, f * 1.1]], dur: 0.32, type: 'square', vol: 0.28, formants: [[1300, 4], [2500, 6]], lp: 3800, a: 0.02 });
  },
  // Hahn: „Ki-ke-ri-kiii“
  kikeriki(o, t) {
    const f = vary(560, 0.06);
    const syl = [[0, 0.13, f, f * 1.25], [0.17, 0.12, f * 1.15, f * 1.3], [0.33, 0.14, f * 1.3, f * 1.45], [0.52, 0.75, f * 1.5, f * 1.1]];
    for (const [t0, d, a0, a1] of syl) voice(o, t + t0, { f: a0, pts: [[0.25, a0 * 1.08], [1, a1]], dur: d, type: 'sawtooth', vol: 0.34, vib: t0 > 0.5 ? 14 : 0, vibF: 9, formants: [[1100, 3], [2300, 4], [3400, 6]], lp: 4200, a: 0.015 });
  },
  // Hund: ein bis drei kurze, raue Beller
  bellen(o, t) {
    const n = 1 + Math.floor(Math.random() * 3), f = vary(420, 0.18);
    for (let k = 0; k < n; k++) {
      const t0 = t + k * vary(0.27, 0.15);
      voice(o, t0, { f: f * 1.15, pts: [[0.25, f * 1.25], [1, f * 0.7]], dur: 0.16, type: 'sawtooth', vol: 0.4, formants: [[650, 3], [1500, 4], [2700, 6]], lp: 3600, a: 0.008 });
      nz(o, t0, { f: 1200, q: 1.5, vol: 0.12, a: 0.005, d: 0.08 });
    }
  },
  // Hund getroffen: hohes Aufjaulen
  jaulen(o, t) {
    const f = vary(820, 0.1);
    voice(o, t, { f, pts: [[0.2, f * 1.6], [1, f * 0.9]], dur: 0.38, type: 'sawtooth', vol: 0.32, formants: [[1200, 4], [2500, 5]], lp: 4000, a: 0.01 });
  },
  // Hund, Wolf: tiefes Knurren mit rauem Flattern
  knurren(o, t) {
    const f = vary(95, 0.12);
    voice(o, t, { f, pts: [[0.5, f * 1.12], [1, f * 0.95]], dur: vary(1.1, 0.2), type: 'sawtooth', vol: 0.34, trem: 0.75, tremF: vary(26, 0.2), formants: [[380, 3], [800, 4]], lp: 1100, a: 0.1 });
    nz(o, t, { type: 'lowpass', f: 500, vol: 0.08, a: 0.1, d: 0.9 });
  },
  // Wolf: langgezogenes Heulen, steigt an, hält, fällt ab
  heulen(o, t) {
    const f = vary(360, 0.12), d = vary(2.6, 0.15);
    voice(o, t, { f, pts: [[0.22, f * 1.55], [0.7, f * 1.48], [1, f * 0.95]], dur: d, type: 'triangle', vol: 0.3, vib: 5, vibF: 5.5, formants: [[700, 3], [1300, 5]], lp: 2400, a: 0.35 });
    voice(o, t, { f: f * 2, pts: [[0.22, f * 3.1], [0.7, f * 2.96], [1, f * 1.9]], dur: d, type: 'sine', vol: 0.05, vib: 10, vibF: 5.5, formants: [[1400, 3]], lp: 3200, a: 0.35 });
  },
  // Bär: tiefes Brummen
  brummen(o, t) {
    const f = vary(68, 0.12);
    voice(o, t, { f, pts: [[0.4, f * 1.18], [1, f * 0.9]], dur: vary(1.5, 0.2), type: 'sawtooth', vol: 0.42, trem: 0.6, tremF: vary(17, 0.2), formants: [[260, 3], [560, 4], [900, 5]], lp: 900, a: 0.15 });
  },
  // Bär im Angriff: lautes Brüllen
  bruellen(o, t) {
    const f = vary(150, 0.1);
    voice(o, t, { f, pts: [[0.15, f * 1.3], [1, f * 0.7]], dur: 1.2, type: 'sawtooth', vol: 0.5, trem: 0.45, tremF: 31, formants: [[420, 2.5], [900, 3], [1700, 4]], lp: 2200, a: 0.06 });
    nz(o, t, { f: 700, f2: 400, q: 0.9, vol: 0.22, a: 0.06, d: 1.0 });
  },
  // Schwein, Wildschwein: kurze tiefe Grunzer
  grunzen(o, t) {
    const n = 2 + Math.floor(Math.random() * 3), f = vary(105, 0.15);
    for (let k = 0; k < n; k++) voice(o, t + k * vary(0.22, 0.25), { f: f * vary(1, 0.08), pts: [[1, f * 0.8]], dur: vary(0.17, 0.2), type: 'sawtooth', vol: 0.36, trem: 0.8, tremF: 34, formants: [[420, 3], [950, 4]], lp: 1400, a: 0.015 });
  },
  // Schwein getroffen: schrilles Quieken
  quieken(o, t) {
    const f = vary(900, 0.1);
    voice(o, t, { f, pts: [[0.3, f * 1.45], [1, f * 1.05]], dur: vary(0.55, 0.2), type: 'sawtooth', vol: 0.32, vib: 30, vibF: 13, formants: [[1500, 4], [2900, 5]], lp: 4200, a: 0.02 });
  },
  // Ziege: helles, meckerndes „Mäh“
  meckern(o, t) {
    const f = vary(460, 0.12);
    voice(o, t, { f, pts: [[0.2, f * 1.1], [1, f * 0.9]], dur: vary(0.6, 0.15), vol: 0.38, trem: 0.7, tremF: vary(11, 0.15), formants: [[1100, 4], [2000, 5], [3000, 7]], lp: 3600, a: 0.02 });
  },
  // Gänse: mehrere nasale Rufe
  schnattern(o, t) {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let k = 0; k < n; k++) { const f = vary(420, 0.15); voice(o, t + k * vary(0.17, 0.25), { f, pts: [[0.3, f * 1.2], [1, f * 0.85]], dur: vary(0.13, 0.25), type: 'square', vol: 0.26, formants: [[950, 5], [1900, 6]], lp: 3000, a: 0.01 }); }
  },
  // Gans, Katze, Luchs: Fauchen
  fauchen(o, t) {
    nz(o, t, { f: vary(3400, 0.15), f2: 2600, q: 0.8, vol: 0.3, a: 0.04, d: 0.6 });
    nz(o, t, { type: 'highpass', f: 5000, vol: 0.1, a: 0.03, d: 0.5 });
  },
  // Esel: abwechselnd hohes Einatmen und tiefes, raues Ausatmen
  iah(o, t) {
    const f = vary(230, 0.1), n = 2 + Math.floor(Math.random() * 2);
    for (let k = 0; k < n; k++) {
      const t0 = t + k * 0.78;
      voice(o, t0, { f: f * 3.2, pts: [[1, f * 3.6]], dur: 0.3, type: 'sawtooth', vol: 0.24, trem: 0.4, tremF: 22, formants: [[1600, 4], [2800, 5]], lp: 3800, a: 0.03 });
      voice(o, t0 + 0.33, { f: f * 1.2, pts: [[1, f * 0.85]], dur: 0.42, type: 'sawtooth', vol: 0.38, trem: 0.55, tremF: 28, formants: [[600, 3], [1100, 4]], lp: 2000, a: 0.03 });
    }
  },
  // Katze: „Miau“
  miau(o, t) {
    const f = vary(620, 0.12);
    voice(o, t, { f: f * 0.9, pts: [[0.35, f * 1.25], [1, f * 0.8]], dur: vary(0.65, 0.2), type: 'sawtooth', vol: 0.26, vib: 8, vibF: 6, formants: [[750, 5], [1700, 5], [3000, 7]], lp: 3600, a: 0.06 });
  },
  // Fuchs bei Nacht: heiserer Schrei
  fuchsschrei(o, t) {
    const f = vary(720, 0.1);
    voice(o, t, { f, pts: [[0.25, f * 1.3], [1, f * 0.8]], dur: vary(0.6, 0.2), type: 'sawtooth', vol: 0.3, trem: 0.4, tremF: 38, formants: [[1200, 3], [2400, 4]], lp: 3800, a: 0.02 });
    nz(o, t, { f: 2200, q: 1.2, vol: 0.08, a: 0.02, d: 0.5 });
  },
  // Hirsch in der Brunft: langes, raues Röhren
  roehren(o, t) {
    const f = vary(118, 0.1);
    voice(o, t, { f: f * 0.9, pts: [[0.2, f * 1.3], [0.75, f * 1.15], [1, f * 0.75]], dur: vary(1.9, 0.15), type: 'sawtooth', vol: 0.4, trem: 0.5, tremF: 21, formants: [[340, 3], [720, 4], [1250, 5]], lp: 1700, a: 0.12 });
    for (let k = 0; k < 2; k++) voice(o, t + 2.1 + k * 0.35, { f: f * 0.9, pts: [[1, f * 0.7]], dur: 0.22, type: 'sawtooth', vol: 0.3, trem: 0.5, tremF: 21, formants: [[340, 3], [720, 4]], lp: 1400, a: 0.02 });
  },
  // Biss: Zuschnappen der Kiefer
  biss(o, t) {
    nz(o, t, { f: 1800, q: 1.4, vol: 0.4, a: 0.003, d: 0.05 });
    nz(o, t + 0.01, { type: 'lowpass', f: 600, vol: 0.3, d: 0.08 });
  },
  // Schmied: Hammer auf Amboss, heller Klang mit unharmonischen Obertönen
  amboss(o, t) {
    const f = vary(980, 0.05);
    [[1, 0.42, 1.1], [2.76, 0.26, 0.8], [5.4, 0.15, 0.5], [8.93, 0.08, 0.3]].forEach(([r, v, d]) => tone(o, t, { f: f * r, vol: v, d }));
    nz(o, t, { f: 3500, q: 1, vol: 0.35, d: 0.03 });
  },
  // Baustelle: Hammer auf Holz
  hammer(o, t) {
    nz(o, t, { f: vary(450, 0.15), q: 1.2, vol: 0.7, d: 0.09 });
    tone(o, t, { f: vary(140), f2: 90, vol: 0.55, d: 0.08 });
    nz(o, t, { type: 'highpass', f: 2200, vol: 0.22, d: 0.015 });
  },
  axt(o, t) {
    nz(o, t, { f: vary(900, 0.15), q: 1.5, vol: 0.6, d: 0.12 });
    tone(o, t, { f: vary(220), f2: 160, vol: 0.32, d: 0.1 });
    nz(o, t + 0.03, { type: 'highpass', f: 3000, vol: 0.18, d: 0.05 });
  },
  hacke(o, t) {
    nz(o, t, { type: 'lowpass', f: vary(500, 0.2), vol: 0.55, d: 0.12 });
    nz(o, t + 0.01, { f: 1600, q: 0.8, vol: 0.14, d: 0.05 });
  },
  hieb(o, t) { nz(o, t, { f: 700, f2: 2600, q: 1.4, vol: 0.32, a: 0.07, d: 0.13 }); },
  klirren(o, t) {
    const f = vary(1500, 0.1);
    [[1, 0.3, 0.35], [2.1, 0.18, 0.25], [3.7, 0.1, 0.15]].forEach(([r, v, d]) => tone(o, t, { f: f * r, vol: v, d }));
    nz(o, t, { type: 'highpass', f: 4000, vol: 0.25, d: 0.03 });
  },
  // Nahkampf: Hieb ins Wams, kurz und dumpf, ohne Paukenton
  treffer(o, t) {
    nz(o, t, { type: 'lowpass', f: 1500, vol: 0.4, d: 0.06 });
    nz(o, t, { f: vary(650, 0.15), q: 1.3, vol: 0.4, d: 0.05 });
    tone(o, t, { f: vary(190), f2: 130, vol: 0.05, d: 0.03 });
  },
  // Nahkampf: Schlag auf den Holzschild, ein heller, hohler Knall
  schild(o, t) {
    nz(o, t, { type: 'highpass', f: 2500, vol: 0.14, d: 0.01 });
    nz(o, t, { f: vary(720, 0.1), q: 4, vol: 0.75, d: 0.08 });
    nz(o, t, { f: 1500, q: 2.5, vol: 0.28, d: 0.04 });
  },
  // Bogen: Die Sehne schnellt vor (kurzes Schnarren und Klatschen), dann zischt der Pfeil davon
  bogen(o, t) {
    const f = vary(360, 0.08);
    tone(o, t, { f, f2: f * 0.94, type: 'sawtooth', vol: 0.16, d: 0.1, lp: 2200 });
    tone(o, t, { f: f * 2.02, f2: f * 1.92, type: 'triangle', vol: 0.06, d: 0.07 });
    nz(o, t, { type: 'highpass', f: 2600, vol: 0.16, d: 0.012 });
    nz(o, t, { f: 1100, q: 2.5, vol: 0.22, d: 0.035 });
    nz(o, t + 0.02, { f: 3200, f2: 1300, q: 0.9, vol: 0.1, a: 0.03, d: 0.24 });
  },
  // Armbrust: harter Knall des Bügels, Schlag am Schaft, kurzes Sirren des Bolzens
  armbrust(o, t) {
    nz(o, t, { type: 'highpass', f: 1800, vol: 0.28, d: 0.018 });
    tone(o, t, { f: vary(260), f2: 230, type: 'sawtooth', vol: 0.12, d: 0.06, lp: 1600 });
    nz(o, t + 0.004, { f: 1100, q: 3, vol: 0.45, d: 0.035 });
    nz(o, t + 0.02, { f: 3000, f2: 1300, q: 1, vol: 0.09, a: 0.02, d: 0.16 });
  },
  // Pfeil trifft Fleisch oder Kleidung: helles Einschlagen, kurzes „tschock“, der Schaft zittert nach
  pfeil(o, t) {
    nz(o, t, { type: 'highpass', f: 3000, vol: 0.12, d: 0.008 });
    nz(o, t, { f: vary(1400, 0.15), q: 1.3, vol: 0.7, d: 0.05 });
    nz(o, t + 0.003, { f: vary(700, 0.1), q: 1.4, vol: 0.22, d: 0.04 });
    tone(o, t + 0.005, { f: vary(520, 0.1), f2: 470, type: 'triangle', vol: 0.022, d: 0.08 });
  },
  // Pfeil schlägt in Holz (Schild, Pfahl): hohles „tock“ und federnder Schaft
  pfeilholz(o, t) {
    nz(o, t, { type: 'highpass', f: 2500, vol: 0.12, d: 0.01 });
    nz(o, t, { f: vary(950, 0.1), q: 4, vol: 0.9, d: 0.07 });
    nz(o, t, { f: 1800, q: 3, vol: 0.3, d: 0.03 });
    tone(o, t + 0.005, { f: vary(620, 0.08), f2: 560, type: 'triangle', vol: 0.035, d: 0.14 });
  },
  // Pfeil prallt von Kette oder Platte ab: hohes Pling
  pfeilmetall(o, t) {
    const f = vary(2300, 0.1);
    tone(o, t, { f, vol: 0.14, d: 0.12 });
    tone(o, t, { f: f * 2.7, vol: 0.06, d: 0.06 });
    nz(o, t, { type: 'highpass', f: 4500, vol: 0.15, d: 0.012 });
  },
  // Pfeil verfehlt und fährt in den Boden
  pfeilboden(o, t) {
    nz(o, t, { type: 'lowpass', f: 1500, vol: 0.14, d: 0.03 });
    nz(o, t, { f: 600, q: 1, vol: 0.1, d: 0.04 });
  },
  trebuchet(o, t) {
    tone(o, t, { f: 70, f2: 52, type: 'sawtooth', vol: 0.12, a: 0.05, d: 0.5 });
    nz(o, t + 0.15, { f: 300, f2: 900, q: 0.8, vol: 0.25, a: 0.25, d: 0.35 });
  },
  einschlag(o, t) {
    nz(o, t, { type: 'lowpass', f: 320, vol: 0.9, d: 0.45 });
    tone(o, t, { f: 62, f2: 40, vol: 0.6, d: 0.3 });
    for (let k = 0; k < 8; k++) nz(o, t + 0.05 + Math.random() * 0.5, { f: vary(1500, 0.4), q: 1.2, vol: 0.12, d: 0.04 });
  },
  einsturz(o, t) {
    nz(o, t, { type: 'lowpass', f: 260, vol: 1, a: 0.05, d: 1.6 });
    tone(o, t, { f: 55, f2: 35, vol: 0.6, d: 0.8 });
    for (let k = 0; k < 22; k++) nz(o, t + Math.random() * 1.4, { f: vary(1300, 0.5), q: 1, vol: 0.14, d: 0.05 });
  },
  tor(o, t) {
    nz(o, t, { type: 'lowpass', f: 220, vol: 0.9, d: 0.28 });
    tone(o, t, { f: 72, f2: 50, vol: 0.5, d: 0.22 });
    nz(o, t + 0.16, { f: 2500, q: 2, vol: 0.3, d: 0.03 });
  },
  lanze(o, t) {
    nz(o, t, { f: 1200, q: 0.8, vol: 0.8, d: 0.25 });
    nz(o, t, { type: 'highpass', f: 3000, vol: 0.4, d: 0.05 });
    tone(o, t, { f: 130, f2: 80, vol: 0.4, d: 0.12 });
  },
  muenzen(o, t) {
    for (let k = 0; k < 4; k++) {
      const tt = t + k * vary(0.07, 0.4), f = 2600 + Math.random() * 1800;
      tone(o, tt, { f, vol: 0.09, d: vary(0.12, 0.3) });
      tone(o, tt, { f: f * 2.4, vol: 0.04, d: 0.06 });
    }
  },
  glocke(o, t) {
    const f = 300;
    [[0.5, 0.22, 5], [1, 0.3, 4], [1.2, 0.17, 3], [1.5, 0.12, 3], [2, 0.15, 2.5], [2.5, 0.07, 1.5], [3, 0.05, 1]]
      .forEach(([r, v, d]) => tone(o, t, { f: f * r, vol: v, d }));
  },
  knistern(o, t) {
    for (let k = 0; k < 3; k++) nz(o, t + Math.random() * 0.2, { type: 'highpass', f: vary(1400, 0.3), vol: 0.1 + Math.random() * 0.25, d: 0.012 + Math.random() * 0.015 });
  },
};

// Geräusch ohne Ort (Bedienung, Münzen)
export function sfx(kind, vol = 1) { playSfx(kind, vol, 0, 0); }
// Ohne Ort, aber fern (0..1, mit Hall und ab 0,55 der fernen Fassung) und zur Seite (Donner)
export function sfxFern(kind, vol = 1, far = 0.5, pan = 0) { playSfx(kind, vol, pan, far); }

// Für Tests und Hörproben: Geräusche nacheinander in eine Tonspur rechnen. list: [[art, lautstärke, abstand s], ...]
export async function renderSfx(list, sr = 44100) {
  const total = list.reduce((a, q) => a + q[2], 0) + 0.8;
  const off = new OfflineAudioContext(1, Math.ceil(total * sr), sr);
  const saved = ac, nb = noiseBuffer;
  ac = off; noiseBuffer = null;
  let t = 0.1;
  for (const [kind, vol, gap] of list) {
    const k = SFX[kind] ? kind : GERAEUSCHE[kind] && GERAEUSCHE[kind].s;
    if (k) { const g = off.createGain(); g.gain.value = vol; g.connect(off.destination); SFX[k](g, t); }
    t += gap;
  }
  ac = saved; noiseBuffer = nb;
  const buf = await off.startRendering();
  return Array.from(buf.getChannelData(0));
}

// Geräusch an einem Ort der Welt. Man hört von der Bildmitte aus: Was man sieht, hört man auch.
export function sfxAt(kind, x, y, vol = 1, range = 22) {
  if (!ac || !sfxOn || !G.s) return;
  const c = screenToWorld(G.view.w / 2, G.view.h / 2, G.cam, G.view.w, G.view.h);
  const d = Math.hypot(x - c.x, y - c.y);
  if (!(d <= range)) return;   // auch bei NaN (Figur oder Tier ohne gültige Lage)
  const k = 1 - d / range;
  const pan = Math.max(-1, Math.min(1, ((isoX(x, y) - G.cam.x) * G.cam.zoom) / (G.view.w / 2))) * 0.75;
  playSfx(kind, vol * Math.pow(k, 1.3), pan, d / range);
}

function playSfx(kind, vol, pan, far) {
  // Eine ungültige Zahl an einem AudioParam wirft einen Fehler: dann lieber still
  if (!ac || !sfxOn || !(vol >= 0.02) || !Number.isFinite(vol)) return;
  if (!Number.isFinite(pan)) pan = 0;
  if (!Number.isFinite(far)) far = 0;
  let e = GERAEUSCHE[kind];
  // Weit weg die ferne Fassung (Hahn in der Ferne), wenn es für sie eine Aufnahme gibt oder für beide keine
  if (e && e.f && far > 0.55 && (GERAEUSCH_DATEIEN[e.f] || !GERAEUSCH_DATEIEN[kind])) { kind = e.f; e = GERAEUSCHE[kind]; }
  if (e) versucht[kind] = (versucht[kind] || 0) + 1;
  const bufs = idBuf[kind];
  if (bufs) benutzt(kind);
  else if (GERAEUSCH_DATEIEN[kind] && idLoad[kind] !== -1) {
    // Aufnahme noch nicht im Speicher: laden und dann spielen, wenn es nicht zu spät ist (sonst klänge es versetzt)
    const t0 = ac.currentTime;
    ladeId(kind, () => { if (ac.currentTime - t0 < 0.8) playSfx(kind, vol, pan, far); });
    return;
  }
  const synth = bufs ? null : e ? e.s : kind;
  if (!bufs && !(synth && SFX[synth])) return;
  const now = ac.currentTime;
  // Gleiche Geräusche nicht übereinander stapeln, insgesamt höchstens zwölf je Zehntelsekunde
  if (now - (lastKind[kind] || 0) < 0.045) return;
  if (now - voicesT > 0.1) { voicesT = now; voices = 0; }
  if (++voices > 12) return;
  lastKind[kind] = now;
  const g = ac.createGain(); g.gain.value = Math.min(1, vol);
  const pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
  if (pn) { pn.pan.value = pan; g.connect(pn); pn.connect(sfxBus); } else g.connect(sfxBus);
  if (far > 0.2) { const s = ac.createGain(); s.gain.value = 0.25 * far * sfxVol; g.connect(s); s.connect(wet); }
  let len = 6.5;
  if (bufs) {
    const src = ac.createBufferSource(), buf = pickBuf(bufs);
    src.buffer = buf; src.playbackRate.value = vary(1, 0.03); src.connect(g); src.start(now + 0.005);
    len = buf.duration + 0.5;
  } else SFX[synth](g, now + 0.005);
  setTimeout(() => g.disconnect(), len * 1000);
}

// Werkzeuge im Bild: Jeder Schlag erklingt in dem Augenblick, in dem das Werkzeug trifft (siehe render.js)
let lastWorkT = null;
// Werkstattgeräusche (work.js): Art auf Kennung der Geräuschliste; ohne Aufnahme spielt der erzeugte Ersatz
const WORK_ID = { amboss: 'HWK-001', hammer: 'HWK-009', axt: 'HWK-006', saege: 'HWK-008', meissel: 'HWK-013', zischen: 'HWK-004' };
export function playWork(list) {
  if (!ac || !sfxOn || !G.s) return;
  const now = G.time;
  if (lastWorkT === null || G.fast || now < lastWorkT || now - lastWorkT > 0.5) { lastWorkT = now; return; }
  const prev = lastWorkT; lastWorkT = now;
  let n = 0;
  for (const e of list) {
    // Einmalige Geräusche (Zischen beim Abschrecken)
    if (e.once) { sfxAt(WORK_ID[e.kind] || e.kind, e.x, e.y, e.vol || 0.9, 20); continue; }
    const a = prev * e.speed + e.phase - Math.PI, b = now * e.speed + e.phase - Math.PI;
    if (Math.floor(b / (Math.PI * 2)) > Math.floor(a / (Math.PI * 2))) {
      const id = WORK_ID[e.kind] || e.kind;
      // Eine lange Aufnahme (die Säge zieht 15 Sekunden) nicht bei jedem Zug neu anwerfen: sonst sägen bald ein Dutzend
      // Kopien übereinander und übertönen die ganze Burg. Erst wenn die laufende fast aus ist, darf die nächste beginnen.
      if (ac.currentTime < (workBis[id] || 0)) continue;
      const vorher = lastKind[id];
      sfxAt(id, e.x, e.y, WORK_VOL[e.kind] || 0.95, 20);
      if (lastKind[id] !== vorher && idBuf[id]) workBis[id] = ac.currentTime + Math.max(0, Math.max(...idBuf[id].map((x) => x.duration)) - 1.5);
      if (++n >= 6) break;
    }
  }
}
// Lautstärke je Werkzeug: der Amboss klingt hell und weit, die Säge rauscht dauernd und bleibt deshalb leise im Hintergrund
const WORK_VOL = { amboss: 0.7, saege: 0.28 };
const workBis = {};

// Für den Vorspann: eine geladene Aufnahme (oder null, solange sie noch lädt oder fehlt)
export function audioBuffer(id) { return buffers[id] || null; }
// Lädt die Aufnahme nicht (Fehler beim Abruf oder Entpacken)? Nur dann darf erzeugte Musik sie ersetzen.
export function audioFailed(id) { return !!loadFailed[id]; }

// Für Tests: was geladen ist und was gerade läuft
export function audioDebug() {
  return { started, musik: enabled, geraeusche: sfxOn, state: ac && ac.state, loaded: Object.keys(buffers), music: track && track.id, beds: [...beds.keys()], wantBeds: wantBeds.map((b) => b[0]), loops: [...loops.keys()], ids: Object.keys(idBuf), idMB: Math.round(idSumme / 1048576), resting: !!ac && !track && ac.currentTime < restUntil, want, dran: musikDran, laedt: Object.keys(musikLaedt).filter((k) => musikLaedt[k]), fehlt: Object.keys(loadFailed), musikMB: Math.round(Object.keys(MUSIK).reduce((a, k) => a + (buffers[k] ? buffers[k].length * buffers[k].numberOfChannels * 4 : 0), 0) / 1048576), lastSfx: { ...lastKind }, versucht: { ...versucht } };
}

function fileMusicActive() { return !!track || ac.currentTime < restUntil; }

function tick() {
  if (!ac || !(enabled || sfxOn)) return;
  if (hush) { nextTime = ac.currentTime + 0.3; return; }
  updateFiles();
  if (!enabled) { if (droneNodes) setDrone(false); playingMood = null; nextTime = ac.currentTime + 0.3; return; }
  // Läuft eine Aufnahme (oder die Pause danach) oder lädt sie noch, schweigt die erzeugte Musik; sie ersetzt nur eine
  // Aufnahme, die nicht geladen werden kann
  if (fileMusicActive() || !musikFehlt()) {
    if (droneNodes) setDrone(false);
    playingMood = null;
    nextTime = ac.currentTime + 0.3;
    return;
  }
  if (ac.currentTime < nextTime - 0.8) return;
  const t0 = Math.max(nextTime, ac.currentTime + 0.1);
  if (mood !== playingMood) {
    playingMood = mood;
    setDrone(true, mood === 'titel' ? [38, 45] : mood === 'kampf' ? [38, 50] : [38, 45]);
  }
  nextTime = mood === 'titel' ? schedTitle(t0) : schedWorld(t0, mood);
}

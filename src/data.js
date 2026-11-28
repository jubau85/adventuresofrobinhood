// Zentrale Spieldaten. Alles, was Balancing ist, steht hier.

export const TW = 64;            // Kachelbreite in Pixeln (isometrisch)
export const TH = 32;            // Kachelhöhe
export const MAP = 2448;         // Kartengröße in Kacheln (eine Kachel gut 800 m)
// Maßstab gegenüber der Karte mit 512 Kacheln: Reichweiten zwischen Orten wachsen mit MAP_K, Anzahlen mit der Fläche.
// Seit Schottland und Irland dazugekommen sind, ist die Karte größer, der Maßstab der Kacheln aber derselbe: MAP_K bleibt 2,
// die Landfläche ist um rund die Hälfte gewachsen, mit ganz Frankreich noch einmal auf das Doppelte (MAP_AREA begrenzt
// die Wegsuche über weite Strecken).
export const MAP_K = 2, MAP_AREA = MAP_K * MAP_K * 3;
export const CHUNK = 8;          // Kacheln pro Render-Chunk
export const HMAX = 52;          // größte Geländehöhe in Pixeln
export const DAY_LEN = 240;      // Sekunden Echtzeit pro Spieltag
export const DAYS_PER_SEASON = 6;
export const SEASONS = ['Frühling', 'Sommer', 'Herbst', 'Winter'];
export const SAVE_KEY = 'a-knights-tale-v4';
export const SAVE_VERSION = 8;   // 5: Karte mit 1024 Kacheln, 6: mit Schottland und Irland (1536 Kacheln), 7: mit ganz Frankreich (2448), 8: mit dem Reich und Dänemark

// Die Karte bildet England, Wales, Schottland, Irland und ganz Frankreich bis zu den Pyrenäen und Korsika ab, dazu die
// Ränder der Nachbarn (Spanien, Italien, das Reich, Dänemark, Südschweden). Kachel x zeigt nach Osten, y nach Süden.
// Eine Kachel entspricht gut 800 m. Längengrade sind mit cos(51,5°) gestaucht. Gegenüber der Karte mit 1024 Kacheln liegt
// alles um 416 Kacheln weiter östlich und 512 weiter südlich (westlicher und nördlicher Rand für Irland und Schottland).
// Die Karte mit Frankreich wuchs nach Süden und Osten bei gleichem Maßstab: Britannien liegt auf denselben Kacheln.
const LAT_N = 59.0;
const D_LAT = 11.1 / 1536, D_LON = D_LAT / 0.6225;
export const GEO = { lonW: -6.4 - 416 * D_LON, latN: LAT_N, dLat: D_LAT, dLon: D_LON };
export const KM_PER_TILE = GEO.dLat * 111.2;

// Richtung nach der echten Himmelsrichtung (Kachel x = Osten, y = Süden), Entfernung in Meilen
export function dirText(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) return 'ganz in der Nähe';
  const a = (Math.atan2(dx, -dy) * 180) / Math.PI;
  const names = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
  const name = names[(Math.round(((a + 360) % 360) / 45)) % 8];
  return `${Math.round((d * KM_PER_TILE) / 1.609)} Meilen Richtung ${name}`;
}
// Maßstab gegenüber der ersten Fassung (320 Kacheln für England): Reichweiten in geo.js sind darauf bezogen
export const GEO_SCALE = 3.2;
export function geoToTile(lon, lat) { return { x: (lon - GEO.lonW) / GEO.dLon, y: (GEO.latN - lat) / GEO.dLat }; }

export const T = { WATER: 0, GRASS: 1, FOREST: 2, HILLS: 3, ROAD: 4, FIELD: 5, BRIDGE: 6, SAND: 7 };
export const TERRAIN_SPEED = [0, 1, 0.62, 0.75, 1.3, 0.95, 1.25, 0.9];
export const TERRAIN_COST = [1e9, 1, 2.4, 1.8, 0.5, 1.1, 0.55, 1.2];
export const TERRAIN_NAME = ['Wasser', 'Wiese', 'Wald', 'Hügel', 'Straße', 'Feld', 'Brücke', 'Ufer'];

// ---------------------------------------------------------------- Fraktionen
export const FACTIONS = {
  sachsen: {
    name: 'Sächsische Thane', short: 'Sachsen', color: '#5b8a3c', rivals: ['normannen'],
    desc: 'Der alte angelsächsische Adel. Stolz, verarmt und voller Groll gegen die normannischen Herren.',
    ally: 'Sächsische Freisassen verstärken deine Burg (+20 Verteidigung), Anwerben kostet 20 % weniger.',
  },
  normannen: {
    name: 'Normannische Barone', short: 'Normannen', color: '#a33b32', rivals: ['sachsen', 'waldleute', 'schotten', 'iren'],
    desc: 'Prinz Johns Gefolgsleute. Sie halten die Burgen, die Gerichte und die Steuerkassen.',
    ally: 'Der Vogt verlangt keine Abgaben mehr, Patrouillen lassen dich in Ruhe.',
  },
  kirche: {
    name: 'Kirche & Orden', short: 'Kirche', color: '#c9b25e', rivals: [],
    desc: 'Abteien und Ordenshäuser. Reich an Land, Wolle und Wein und an Einfluss.',
    ally: 'Verwundete heilen doppelt so schnell, alle zwei Tage +1 Ruhm.',
  },
  gilde: {
    name: 'Kaufmannsgilde', short: 'Gilde', color: '#9a4fc4', rivals: ['waldleute'],
    desc: 'Die Händler der Städte. Ihnen ist gleich, wer herrscht, solange die Straßen sicher sind.',
    ally: 'Bessere Preise auf allen Märkten, +15 Gold am Tag aus Handelsanteilen.',
  },
  waldleute: {
    name: 'Waldleute', short: 'Waldleute', color: '#8a7a3e', rivals: ['normannen', 'gilde'],
    desc: 'Geächtete, Wilderer und Enteignete. Sie leben in den Wäldern und hoffen auf König Richard.',
    ally: 'Wegelagerer meiden dich, im Rittersaal melden sich Langbogenschützen.',
  },
  franken: {
    name: 'Krone Frankreichs', short: 'Franzosen', color: '#3a56a8', rivals: ['normannen'],
    desc: 'König Philipp und seine Barone. Sie wollen die Normandie, solange Richard fern ist.',
    ally: 'Französische Häfen verlangen keinen Fährlohn, im Rittersaal melden sich Armbrustschützen.',
  },
  schotten: {
    name: 'Schottische Krone', short: 'Schotten', color: '#2f8291', rivals: ['normannen'],
    desc: 'König Wilhelm der Löwe, seine Earls und die Clans. Richard hat ihnen die Freiheit verkauft, aber Northumberland wollen sie noch immer.',
    ally: 'Schottische Grenzer stärken deine Burg (+15 Verteidigung), auf schottischen Märkten kaufst und verkaufst du besser.',
  },
  iren: {
    name: 'Gälische Könige', short: 'Iren', color: '#b8682c', rivals: ['normannen'],
    desc: 'Die Ó Néill, Ó Conchobair, Ó Briain und Mac Cárthaigh. Sie halten den Westen Irlands gegen Prinz Johns Barone.',
    ally: 'Irische Häfen verlangen keinen Fährlohn, irische Speerträger stärken deine Burg (+10 Verteidigung).',
  },
  // Das Reich und Dänemark (seit der Karte mit Deutschland und Dänemark)
  kaiser: {
    name: 'Kaiser und Reich', short: 'Kaiserliche', color: '#3d3a36', rivals: ['welfen', 'daenen'],
    desc: 'Kaiser Heinrich VI. aus dem Haus der Staufer und seine Reichsfürsten. Er hielt König Richard gefangen, bis England ein Königslösegeld zahlte, und greift jetzt nach Sizilien.',
    ally: 'Auf den Märkten des Reiches kaufst und verkaufst du besser, Reichsritter stärken deine Burg (+10 Verteidigung).',
  },
  welfen: {
    name: 'Welfen', short: 'Welfen', color: '#a8467a', rivals: ['kaiser'],
    desc: 'Heinrich der Löwe, einst Herzog von Sachsen und Bayern, Schwager König Richards. Der Kaiser hat ihm die Herzogtümer genommen, Braunschweig und Lüneburg sind ihm geblieben.',
    ally: 'Welfische Ritter stärken deine Burg (+15 Verteidigung).',
  },
  daenen: {
    name: 'Dänische Krone', short: 'Dänen', color: '#8e9aa3', rivals: ['kaiser'],
    desc: 'König Knut VI., sein Bruder Waldemar und Erzbischof Absalon. Die Dänen beherrschen die Ostsee bis Pommern, und König Philipp hat ihre Prinzessin Ingeborg am Tag nach der Hochzeit verstoßen.',
    ally: 'Dänische Häfen verlangen keinen Fährlohn, dänische Krieger stärken deine Burg (+10 Verteidigung).',
  },
};
export const FACTION_IDS = Object.keys(FACTIONS);

// ---------------------------------------------------------------- Waren
export const GOODS = {
  getreide: { name: 'Getreide', base: 6 },
  holz: { name: 'Holz', base: 8 },
  stein: { name: 'Stein', base: 12 },
  eisen: { name: 'Eisen', base: 24 },
  wolle: { name: 'Wolle', base: 14 },
  bier: { name: 'Bier', base: 10 },
  salz: { name: 'Salz', base: 18 },
  wein: { name: 'Wein', base: 30 },
  fleisch: { name: 'Fleisch', base: 12 },
  felle: { name: 'Felle', base: 20 },
  blei: { name: 'Blei', base: 16 },
  zinn: { name: 'Zinn', base: 22 },
  silber: { name: 'Silber', base: 60 },
  // Fernware: gibt es im Königreich nicht, nur über See aus Norwegen, Dänemark und von der Ostsee (nordsee.js)
  stockfisch: { name: 'Stockfisch', base: 16, fern: true },
  teer: { name: 'Teer', base: 14, fern: true },
  wachs: { name: 'Wachs', base: 28, fern: true },
  bernstein: { name: 'Bernstein', base: 55, fern: true },
  pelze: { name: 'Pelze', base: 70, fern: true },
  walrosszahn: { name: 'Walrosszahn', base: 90, fern: true },
  gerfalke: { name: 'Gerfalken', base: 150, fern: true },
};
export const GOOD_IDS = Object.keys(GOODS);
// Waren, die im Land selbst erzeugt werden (ohne Fernware)
export const LAND_GOODS = GOOD_IDS.filter((g) => !GOODS[g].fern);

// ---------------------------------------------------------------- Ausrüstung
export const ITEMS = {
  knueppel: { name: 'Knüppel', slot: 'waffe', kind: 'keule', atk: 2, range: 1.15, cd: 1.0, price: 8, tier: 0 },
  kurzschwert: { name: 'Kurzschwert', slot: 'waffe', kind: 'schwert', atk: 4, range: 1.2, cd: 0.95, price: 45, tier: 1 },
  speer: { name: 'Speer', slot: 'waffe', kind: 'speer', atk: 4, range: 1.7, cd: 1.15, price: 35, tier: 1 },
  // Lanze: zu Pferd im Ansturm verheerend (units.js, attack), kann dabei splittern; zu Fuß ein langer, langsamer Speer
  lanze: { name: 'Lanze', slot: 'waffe', kind: 'lanze', atk: 5, range: 1.9, cd: 1.5, price: 120, tier: 2, lance: true },
  kurzbogen: { name: 'Kurzbogen', slot: 'waffe', kind: 'bogen', atk: 4, range: 6, cd: 1.6, ranged: true, twoHanded: true, price: 50, tier: 1 },
  langschwert: { name: 'Langschwert', slot: 'waffe', kind: 'schwert', atk: 7, range: 1.3, cd: 1.05, price: 150, tier: 2 },
  streitaxt: { name: 'Streitaxt', slot: 'waffe', kind: 'axt', atk: 9, range: 1.2, cd: 1.35, price: 170, tier: 2 },
  langbogen: { name: 'Langbogen', slot: 'waffe', kind: 'bogen', atk: 7, range: 8, cd: 1.8, ranged: true, twoHanded: true, price: 190, tier: 2 },
  armbrust: { name: 'Armbrust', slot: 'waffe', kind: 'armbrust', atk: 10, range: 7, cd: 2.6, ranged: true, twoHanded: true, price: 210, tier: 2 },
  ritterschwert: { name: 'Ritterschwert', slot: 'waffe', kind: 'schwert', atk: 11, range: 1.35, cd: 1.0, price: 440, tier: 3 },
  kriegshammer: { name: 'Kriegshammer', slot: 'waffe', kind: 'hammer', atk: 14, range: 1.25, cd: 1.5, price: 480, tier: 3 },
  eibenbogen: { name: 'Eibenbogen', slot: 'waffe', kind: 'bogen', atk: 10, range: 9, cd: 1.7, ranged: true, twoHanded: true, price: 460, tier: 3 },

  gambeson: { name: 'Gambeson', slot: 'ruestung', def: 2, price: 30, tier: 1 },
  lederwams: { name: 'Lederwams', slot: 'ruestung', def: 3, price: 60, tier: 1 },
  kettenhemd: { name: 'Kettenhemd', slot: 'ruestung', def: 6, slow: 0.04, price: 230, tier: 2 },
  schuppenpanzer: { name: 'Schuppenpanzer', slot: 'ruestung', def: 8, slow: 0.08, price: 340, tier: 2 },
  kettenruestung: { name: 'Kettenrüstung mit Topfhelm', slot: 'ruestung', def: 12, slow: 0.1, price: 720, tier: 3 },

  holzschild: { name: 'Holzschild', slot: 'schild', def: 1, price: 15, tier: 1 },
  rundschild: { name: 'Rundschild', slot: 'schild', def: 2, price: 45, tier: 1 },
  drachenschild: { name: 'Normannischer Langschild', slot: 'schild', def: 4, price: 160, tier: 2 },
  wappenschild: { name: 'Wappenschild', slot: 'schild', def: 6, price: 390, tier: 3 },

  klepper: { name: 'Klepper', slot: 'pferd', speed: 0.45, atk: 1, def: 0, price: 120, tier: 1 },
  zelter: { name: 'Zelter', slot: 'pferd', speed: 0.7, atk: 1, def: 1, price: 320, tier: 2 },
  schlachtross: { name: 'Schlachtross', slot: 'pferd', speed: 0.55, atk: 4, def: 3, price: 950, tier: 3 },
};
export const SLOTS = ['waffe', 'ruestung', 'schild', 'pferd'];
export const SLOT_NAME = { waffe: 'Waffe', ruestung: 'Rüstung', schild: 'Schild', pferd: 'Pferd' };

// Was die Händler je Siedlungstyp anbieten
export const SHOPS = {
  stadt: ['kurzschwert', 'speer', 'kurzbogen', 'langschwert', 'streitaxt', 'armbrust', 'gambeson', 'lederwams', 'kettenhemd', 'holzschild', 'rundschild', 'drachenschild', 'klepper', 'zelter'],
  burg: ['langschwert', 'ritterschwert', 'kriegshammer', 'armbrust', 'kettenhemd', 'schuppenpanzer', 'kettenruestung', 'drachenschild', 'wappenschild', 'schlachtross'],
  halle: ['speer', 'streitaxt', 'kurzbogen', 'langbogen', 'gambeson', 'lederwams', 'rundschild', 'klepper'],
  dorf: ['knueppel', 'speer', 'kurzbogen', 'gambeson', 'holzschild', 'klepper'],
  abtei: ['gambeson', 'lederwams', 'holzschild', 'zelter'],
  markt: ['kurzschwert', 'langschwert', 'gambeson', 'kettenhemd', 'rundschild', 'drachenschild', 'wappenschild', 'klepper', 'zelter', 'schlachtross'],
  lager: ['kurzbogen', 'langbogen', 'eibenbogen', 'lederwams', 'speer'],
};

// ---------------------------------------------------------------- Einheiten
export const CLASSES = {
  ritter: { name: 'Ritter', hp: 70, atk: 6, def: 3, speed: 1.5 },
  reisiger: { name: 'Reisiger', hp: 55, atk: 5, def: 3, speed: 1.45, cost: 140, wage: 7, start: { waffe: 'kurzschwert', ruestung: 'lederwams', schild: 'rundschild' } },
  knecht: { name: 'Waffenknecht', hp: 48, atk: 4, def: 2, speed: 1.45, cost: 70, wage: 4, start: { waffe: 'speer', ruestung: 'gambeson', schild: 'holzschild' } },
  schuetze: { name: 'Bogenschütze', hp: 36, atk: 3, def: 1, speed: 1.5, bow: 1.4, cost: 80, wage: 5, start: { waffe: 'kurzbogen', ruestung: 'gambeson' } },
  armbruster: { name: 'Armbrustschütze', hp: 42, atk: 4, def: 2, speed: 1.4, bow: 1.3, cost: 150, wage: 8, start: { waffe: 'armbrust', ruestung: 'gambeson' } },
  waldlaeufer: { name: 'Langbogenschütze', hp: 40, atk: 4, def: 1, speed: 1.55, bow: 1.6, cost: 160, wage: 8, start: { waffe: 'langbogen', ruestung: 'lederwams' } },
  bauer: { name: 'Bauernbursche', hp: 32, atk: 3, def: 1, speed: 1.45, cost: 25, wage: 2, start: { waffe: 'knueppel' } },
  bandit: { name: 'Wegelagerer', hp: 30, atk: 3, def: 1, speed: 1.41 },
  soldat: { name: 'Soldat', hp: 46, atk: 4, def: 2, speed: 1.38 },
  zivil: { name: 'Zivilist', hp: 22, atk: 1, def: 0, speed: 1.2 },
};

// Vorlagen für Einheiten der KI-Gruppen
export const NPC_TYPES = {
  bandit: { cls: 'bandit', name: 'Wegelagerer', eq: { waffe: 'knueppel' }, lv: [1, 2], look: 'bandit' },
  bandit_bogen: { cls: 'bandit', name: 'Wilddieb', eq: { waffe: 'kurzbogen' }, lv: [1, 2], look: 'bandit' },
  bandit_boss: { cls: 'bandit', name: 'Bandenführer', eq: { waffe: 'kurzschwert', ruestung: 'lederwams', schild: 'holzschild' }, lv: [2, 4], look: 'bandit' },
  // sidearm: die Waffe, zu der ein Ritter greift, wenn seine Lanze splittert
  raubritter: { cls: 'ritter', name: 'Raubritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'klepper' }, lv: [2, 4], look: 'raubritter', sidearm: 'langschwert' },
  soeldner: { cls: 'soldat', name: 'Söldner', eq: { waffe: 'streitaxt', ruestung: 'lederwams' }, lv: [2, 3], look: 'raubritter' },
  soldat: { cls: 'soldat', name: 'Soldat', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild' }, lv: [1, 3], look: 'soldat' },
  armbrust: { cls: 'soldat', name: 'Armbrustschütze', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 3], look: 'soldat' },
  // wagon: fährt in einem Wagen (Platzhalter gezeichnet, render.js drawWagon); motley: bunte Kleider
  vogt: { cls: 'zivil', name: 'Steuereintreiber', eq: { waffe: 'knueppel', pferd: 'klepper' }, lv: [1, 1], look: 'vogt', wagon: 'kutsche' },
  gaukler: { cls: 'zivil', name: 'Gaukler', eq: {}, lv: [1, 1], look: 'gaukler', motley: true },
  gauklerwagen: { cls: 'zivil', name: 'Prinzipal der Gaukler', eq: { pferd: 'klepper' }, lv: [1, 1], look: 'gaukler', wagon: 'gaukler', motley: true },
  postkutscher: { cls: 'zivil', name: 'Postkutscher', eq: { pferd: 'zelter' }, lv: [1, 1], look: 'post', wagon: 'post' },
  postreiter: { cls: 'soldat', name: 'Postreiter', eq: { waffe: 'kurzschwert', ruestung: 'gambeson', pferd: 'zelter' }, lv: [1, 2], look: 'post' },
  haendler: { cls: 'zivil', name: 'Händler', eq: { pferd: 'klepper' }, lv: [1, 1], look: 'haendler' },
  // Verkehr auf den Wegen (verkehr.js): Bauern mit dem Karren auf dem Weg zum Markt, Pilger zu Abteien und Kathedralen
  bauer_karren: { cls: 'zivil', name: 'Bauer mit Karren', eq: { pferd: 'klepper' }, lv: [1, 1], look: 'bauer', wagon: 'karren' },
  bauer_weg: { cls: 'zivil', name: 'Bauer', eq: { waffe: 'knueppel' }, lv: [1, 1], look: 'bauer' },
  pilger: { cls: 'zivil', name: 'Pilger', eq: { waffe: 'knueppel' }, lv: [1, 1], look: 'pilger' },
  wache: { cls: 'soldat', name: 'Söldnerwache', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'rundschild' }, lv: [1, 2], look: 'wache' },
  waldmann: { cls: 'waldlaeufer', name: 'Waldmann', eq: { waffe: 'langbogen', ruestung: 'lederwams' }, lv: [1, 3], look: 'wald' },
  huskarl: { cls: 'soldat', name: 'Huskarl', eq: { waffe: 'streitaxt', ruestung: 'kettenhemd', schild: 'rundschild' }, lv: [2, 3], look: 'sachsen' },
  freisasse: { cls: 'soldat', name: 'Freisasse', eq: { waffe: 'streitaxt', ruestung: 'lederwams', schild: 'rundschild' }, lv: [1, 3], look: 'sachsen' },
  sachs_bogen: { cls: 'soldat', name: 'Sächsischer Bogner', eq: { waffe: 'kurzbogen', ruestung: 'lederwams' }, lv: [1, 2], look: 'sachsen' },
  ritter_n: { cls: 'ritter', name: 'Normannischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'klepper' }, lv: [2, 3], look: 'soldat', sidearm: 'langschwert' },
  thane: { cls: 'ritter', name: 'Sächsischer Than', eq: { waffe: 'streitaxt', ruestung: 'kettenhemd', schild: 'rundschild', pferd: 'klepper' }, lv: [2, 3], look: 'sachsen' },
  sergent: { cls: 'soldat', name: 'Sergent', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild' }, lv: [1, 3], look: 'franken' },
  arbaletrier: { cls: 'soldat', name: 'Arbalétrier', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 3], look: 'franken' },
  chevalier: { cls: 'ritter', name: 'Chevalier', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'zelter' }, lv: [2, 4], look: 'franken', sidearm: 'langschwert' },
  reichsritter: { cls: 'ritter', name: 'Reichsritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'klepper' }, lv: [2, 3], look: 'soldat', sidearm: 'langschwert' },
  reichsknecht: { cls: 'soldat', name: 'Reichsknecht', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild' }, lv: [1, 3], look: 'soldat' },
  welfenritter: { cls: 'ritter', name: 'Welfischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'klepper' }, lv: [2, 3], look: 'soldat', sidearm: 'langschwert' },
  daene: { cls: 'soldat', name: 'Dänischer Krieger', eq: { waffe: 'streitaxt', ruestung: 'kettenhemd', schild: 'rundschild' }, lv: [1, 3], look: 'sachsen' },
  daene_bogen: { cls: 'soldat', name: 'Dänischer Bogner', eq: { waffe: 'kurzbogen', ruestung: 'lederwams' }, lv: [1, 2], look: 'sachsen' },
  daenen_ritter: { cls: 'ritter', name: 'Dänischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'rundschild', pferd: 'klepper' }, lv: [2, 3], look: 'sachsen', sidearm: 'langschwert' },
};

// Gruppen, die auf der Karte unterwegs sind
export const GROUP_TYPES = {
  banditen: {
    name: 'Wegelagerer', nom: 'Wegelagerer', acc: 'die Wegelagerer', pl: true, faction: null, hostile: true, members: [['bandit', 1, 3], ['bandit_bogen', 0, 1], ['bandit_boss', 0, 1]],
    gold: [15, 45], itemChance: 0.25, renown: 1, count: 24, spawn: 'wild', speed: 1.18,
  },
  raubritter: {
    name: 'Raubritter', nom: 'Raubritter', acc: 'die Raubritter', pl: true, faction: null, hostile: true, members: [['raubritter', 1, 1], ['soeldner', 1, 2], ['armbrust', 0, 1]],
    gold: [70, 150], itemChance: 0.6, renown: 4, count: 7, spawn: 'wild', speed: 1.24, minDay: 3,
  },
  patrouille: {
    name: 'Normannische Patrouille', nom: 'Eine normannische Patrouille', acc: 'die normannische Patrouille', pl: false, faction: 'normannen', members: [['soldat', 2, 3], ['armbrust', 1, 1]],
    gold: [25, 50], itemChance: 0.3, renown: 2, count: 10, spawn: 'patrol', realms: ['en', 'nd', 'wa', 'ir', 'aq'], realmFaction: { ir: 'normannen', aq: 'normannen' }, speed: 1.24,
    kill: { normannen: -12, sachsen: 4, waldleute: 4 },
  },
  // Fahrende: Gaukler ziehen von Ort zu Ort und spielen auf, die Postkutsche bringt Briefe und Nachrichten (reisende.js)
  gaukler: {
    name: 'Fahrende Gaukler', nom: 'Die fahrenden Gaukler', acc: 'die Gaukler', pl: true, faction: null, members: [['gauklerwagen', 1, 1], ['gaukler', 2, 3]],
    gold: [10, 30], renown: 0, count: 4, spawn: 'route', speed: 0.95, entertain: true,
    kill: { kirche: -8, sachsen: -6, gilde: -4 },
  },
  post: {
    name: 'Postkutsche', nom: 'Die Postkutsche', acc: 'die Postkutsche', pl: false, faction: 'gilde', members: [['postkutscher', 1, 1], ['postreiter', 1, 2]],
    gold: [40, 90], renown: 0, count: 5, spawn: 'route', speed: 1.3, post: true,
    kill: { gilde: -15, normannen: -6 },
  },
  // Der Steuereintreiber zieht nicht mehr ständig herum: Einmal im Vierteljahr holt er die Abgaben jeder normannischen
  // Grafschaft (und deine) und bringt sie in der Geldtruhe nach London (verkehr.js). Die Truhe (g.chest) ist die Beute.
  steuer: {
    name: 'Steuereintreiber', nom: 'Der Steuereintreiber und seine Wache', acc: 'den Steuereintreiber', pl: true, faction: 'normannen', members: [['vogt', 1, 1], ['soldat', 2, 3]],
    gold: [60, 120], itemChance: 0.2, renown: 3, count: 0, spawn: 'route', speed: 1.12, tax: true,
    kill: { normannen: -18, sachsen: 8, waldleute: 10 },
  },
  haendler: {
    name: 'Händlerzug', nom: 'Der Händlerzug', acc: 'den Händlerzug', pl: false, faction: 'gilde', members: [['haendler', 1, 1], ['wache', 1, 2]],
    gold: [50, 110], goods: true, renown: 0, count: 18, spawn: 'route', speed: 1.12,
    kill: { gilde: -20, waldleute: 5 },
  },
  // Verkehr in der Nähe der Helden (verkehr.js, count 0: nicht über maintainGroups)
  bauern: {
    name: 'Bauern auf dem Weg zum Markt', nom: 'Die Bauern', acc: 'die Bauern', pl: true, faction: null, members: [['bauer_karren', 1, 1], ['bauer_weg', 0, 2]],
    gold: [3, 12], goods: true, renown: 0, count: 0, spawn: 'local', speed: 0.9, talk: true, civil: true,
    kill: { sachsen: -10, kirche: -5, waldleute: -4 },
  },
  pilger: {
    name: 'Pilger', nom: 'Die Pilger', acc: 'die Pilger', pl: true, faction: null, members: [['pilger', 2, 4]],
    gold: [4, 16], renown: 0, count: 0, spawn: 'local', speed: 0.85, talk: true, civil: true,
    kill: { kirche: -15, sachsen: -4 },
  },
  waldleute: {
    name: 'Waldleute', nom: 'Waldleute', acc: 'die Waldleute', pl: true, faction: 'waldleute', members: [['waldmann', 2, 3]],
    gold: [5, 25], renown: 2, count: 5, spawn: 'forest', speed: 1.3,
    kill: { waldleute: -15, normannen: 6 },
  },
  sachsen: {
    name: 'Sächsische Freisassen', nom: 'Sächsische Freisassen', acc: 'die sächsischen Freisassen', pl: true, faction: 'sachsen', members: [['freisasse', 2, 3], ['sachs_bogen', 0, 1]],
    gold: [20, 50], itemChance: 0.3, renown: 2, count: 6, spawn: 'patrol', speed: 1.24, realms: ['en', 'wa'], siteFaction: 'sachsen',
    kill: { sachsen: -14, normannen: 5 },
  },
  schotten: {
    name: 'Schottische Grenzer', nom: 'Schottische Grenzer', acc: 'die schottischen Grenzer', pl: true, faction: 'schotten', members: [['freisasse', 2, 3], ['sachs_bogen', 0, 1]],
    gold: [20, 55], itemChance: 0.3, renown: 2, count: 6, spawn: 'patrol', speed: 1.26, realms: ['sc'], siteFaction: 'schotten',
    kill: { schotten: -14, normannen: 4 },
  },
  iren: {
    name: 'Irische Kerne', nom: 'Irische Kerne', acc: 'die irischen Kerne', pl: true, faction: 'iren', members: [['waldmann', 1, 2], ['freisasse', 1, 2]],
    gold: [15, 45], itemChance: 0.25, renown: 2, count: 5, spawn: 'patrol', speed: 1.3, realms: ['ir'], siteFaction: 'iren',
    kill: { iren: -14, normannen: 4 },
  },
  // Das Reich und Dänemark: Streifen um die Burgen ihrer Herren
  kaiserliche: {
    name: 'Kaiserliche Streife', nom: 'Eine kaiserliche Streife', acc: 'die kaiserliche Streife', pl: false, faction: 'kaiser', members: [['reichsknecht', 2, 3], ['armbrust', 1, 1], ['reichsritter', 0, 1]],
    gold: [30, 70], itemChance: 0.35, renown: 3, count: 5, spawn: 'patrol', speed: 1.22, realms: ['de'], siteFaction: 'kaiser',
    kill: { kaiser: -14, welfen: 5 },
  },
  welfenreiter: {
    name: 'Welfische Reiter', nom: 'Welfische Reiter', acc: 'die welfischen Reiter', pl: true, faction: 'welfen', members: [['welfenritter', 1, 1], ['reichsknecht', 2, 2]],
    gold: [30, 70], itemChance: 0.35, renown: 3, count: 3, spawn: 'patrol', speed: 1.24, realms: ['de'], siteFaction: 'welfen',
    kill: { welfen: -14, kaiser: 5 },
  },
  daenen: {
    name: 'Dänische Krieger', nom: 'Dänische Krieger', acc: 'die dänischen Krieger', pl: true, faction: 'daenen', members: [['daene', 2, 3], ['daene_bogen', 0, 1]],
    gold: [20, 55], itemChance: 0.3, renown: 2, count: 4, spawn: 'patrol', speed: 1.26, realms: ['dk'], siteFaction: 'daenen',
    kill: { daenen: -14, kaiser: 4 },
  },
  // Heere für Schlacht-Ereignisse (je 50 Mann, bei wenig Leistung kleiner)
  heer_john: {
    name: 'Prinz Johns Heer', nom: 'Prinz Johns Heer', acc: 'Prinz Johns Heer', pl: false, faction: 'normannen', army: true,
    members: [['ritter_n', 6, 6], ['soldat', 20, 20], ['armbrust', 12, 12], ['soeldner', 12, 12]],
    gold: [320, 560], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['en', 'wa'],
    kill: { normannen: -14, sachsen: 12 },
  },
  heer_richard: {
    name: 'Das Heer der Getreuen König Richards', nom: 'Das Heer der Getreuen', acc: 'das Heer der Getreuen', pl: false, faction: 'sachsen', army: true,
    // Richards Getreue: Thane und Huskarle in Kettenhemd, Freisassen, Langbogenschützen aus den Wäldern
    members: [['thane', 6, 6], ['huskarl', 7, 7], ['freisasse', 17, 17], ['waldmann', 6, 6], ['sachs_bogen', 13, 13], ['bandit', 1, 1]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['en', 'wa'],
    kill: { sachsen: -14, normannen: 12 },
  },
  heer_philipp: {
    name: 'König Philipps Heer', nom: 'König Philipps Heer', acc: 'König Philipps Heer', pl: false, faction: 'franken', army: true,
    members: [['chevalier', 6, 6], ['sergent', 22, 22], ['arbaletrier', 14, 14], ['soeldner', 8, 8]],
    gold: [320, 560], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['fr', 'fl', 'nd', 'aq', 'ok'],
    kill: { franken: -14, normannen: 12 },
  },
  heer_normandie: {
    name: 'Das normannische Aufgebot', nom: 'Das normannische Aufgebot', acc: 'das normannische Aufgebot', pl: false, faction: 'normannen', army: true,
    members: [['ritter_n', 6, 6], ['soldat', 20, 20], ['armbrust', 12, 12], ['soeldner', 12, 12]],
    gold: [300, 520], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['fr', 'fl', 'nd', 'aq', 'ok'],
    kill: { normannen: -14, franken: 12 },
  },
  heer_schotten: {
    name: 'Das Heer König Wilhelms', nom: 'Das Heer König Wilhelms', acc: 'das Heer König Wilhelms', pl: false, faction: 'schotten', army: true,
    members: [['thane', 5, 5], ['huskarl', 8, 8], ['freisasse', 20, 20], ['sachs_bogen', 12, 12], ['waldmann', 5, 5]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['sc'],
    kill: { schotten: -14, normannen: 10 },
  },
  heer_iren: {
    name: 'Das Aufgebot der gälischen Könige', nom: 'Das Aufgebot der gälischen Könige', acc: 'das Aufgebot der gälischen Könige', pl: false, faction: 'iren', army: true,
    members: [['thane', 4, 4], ['huskarl', 6, 6], ['freisasse', 18, 18], ['waldmann', 14, 14], ['sachs_bogen', 8, 8]],
    gold: [220, 420], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['ir'],
    kill: { iren: -14, normannen: 10 },
  },
  heer_kaiser: {
    name: 'Das Reichsheer', nom: 'Das Reichsheer', acc: 'das Reichsheer', pl: false, faction: 'kaiser', army: true,
    members: [['reichsritter', 7, 7], ['reichsknecht', 21, 21], ['armbrust', 12, 12], ['soeldner', 10, 10]],
    gold: [320, 560], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['de'],
    kill: { kaiser: -14, welfen: 10 },
  },
  heer_welfen: {
    name: 'Das Heer des Löwen', nom: 'Das Heer des Löwen', acc: 'das Heer des Löwen', pl: false, faction: 'welfen', army: true,
    members: [['welfenritter', 6, 6], ['reichsknecht', 22, 22], ['armbrust', 10, 10], ['soeldner', 12, 12]],
    gold: [280, 500], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['de'],
    kill: { welfen: -14, kaiser: 10 },
  },
  heer_daenen: {
    name: 'Das Heer König Knuts', nom: 'Das Heer König Knuts', acc: 'das Heer König Knuts', pl: false, faction: 'daenen', army: true,
    members: [['daenen_ritter', 5, 5], ['daene', 25, 25], ['daene_bogen', 14, 14], ['soeldner', 6, 6]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['dk'],
    kill: { daenen: -14, kaiser: 10 },
  },
  // Dein eigenes Aufgebot vor einer Grafschaftsburg (holdings.js); die Männer stellt startOwnSiege zusammen
  heer_spieler: {
    name: 'Dein Aufgebot', nom: 'Dein Aufgebot', acc: 'dein Aufgebot', pl: false, faction: null, army: true, own: true,
    members: [['soeldner', 1, 1]], gold: [0, 0], renown: 0, count: 0, spawn: 'army', speed: 1.05,
  },
  // Besatzung einer belagerten Burg oder Stadt (Fraktion wird beim Aufstellen gesetzt)
  verteidiger: {
    name: 'Besatzung', nom: 'Die Besatzung', acc: 'die Besatzung', pl: false, faction: null, defender: true,
    members: [['wache', 6, 6]], gold: [40, 90], itemChance: 0.5, renown: 3, count: 0, spawn: 'none', speed: 1.1,
  },
  franzosen: {
    name: 'Französische Streife', nom: 'Eine französische Streife', acc: 'die französische Streife', pl: false, faction: 'franken', members: [['sergent', 2, 3], ['arbaletrier', 1, 1], ['chevalier', 0, 1]],
    gold: [30, 70], itemChance: 0.35, renown: 3, count: 7, spawn: 'patrol', speed: 1.22, realms: ['fr', 'fl', 'nd', 'aq', 'ok'], realmFaction: { aq: 'franken', ok: 'franken' },
    kill: { franken: -14, normannen: 6 },
  },
};

// ---------------------------------------------------------------- Burg
// Stufe L eines Gebäudes braucht mindestens Burgstufe L-1.
export const BUILDINGS = {
  burg: {
    name: 'Burg', levels: [
      { name: 'Ruine', eff: 'Ein paar Mauerstümpfe und dein Zelt.' },
      { name: 'Holzburg', cost: { gold: 250, holz: 40 }, days: 2, eff: 'Palisade und Holzturm. Erlaubt Gebäude der Stufe 2.' },
      { name: 'Steinburg', cost: { gold: 900, holz: 30, stein: 80 }, days: 3, need: { renown: 25 }, eff: 'Steinmauern, Türme und ein Bergfried. Erlaubt Gebäude der Stufe 3.' },
      { name: 'Festung', cost: { gold: 2400, stein: 160, eisen: 40 }, days: 4, need: { renown: 70, allies: 1 }, eff: 'Eine Festung, die man in ganz England kennt. +2 Gefolge.' },
    ],
  },
  halle: {
    name: 'Rittersaal', desc: 'Hier melden sich Leute, die dir dienen wollen.', levels: [
      null,
      { cost: { gold: 120, holz: 15 }, days: 1, eff: '3 Anwärter, Stufe 1 bis 2' },
      { cost: { gold: 350, holz: 30, stein: 20 }, days: 2, eff: '4 Anwärter, auch Reisige' },
      { cost: { gold: 800, stein: 50, eisen: 10 }, days: 3, eff: '5 erfahrene Anwärter' },
    ],
  },
  kaserne: {
    name: 'Unterkunft', desc: 'Schlafplätze und Übungsplatz. Mehr Leute können dich begleiten.', levels: [
      null,
      { cost: { gold: 100, holz: 25 }, days: 1, eff: 'Gefolge bis 4, Garnison übt (+6 EP am Tag)' },
      { cost: { gold: 300, holz: 30, stein: 25 }, days: 2, eff: 'Gefolge bis 6, +12 EP am Tag' },
      { cost: { gold: 700, stein: 60, eisen: 15 }, days: 3, eff: 'Gefolge bis 8, +18 EP am Tag' },
    ],
  },
  schmiede: {
    name: 'Schmiede', desc: 'Ein eigener Schmied fertigt Waffen und Rüstungen günstiger.', levels: [
      null,
      { cost: { gold: 140, holz: 10, eisen: 5 }, days: 1, eff: 'Ausrüstung der Güte 1, 15 % günstiger' },
      { cost: { gold: 380, stein: 25, eisen: 15 }, days: 2, eff: 'Ausrüstung der Güte 2' },
      { cost: { gold: 900, stein: 40, eisen: 40 }, days: 3, eff: 'Ausrüstung der Güte 3' },
    ],
  },
  stall: {
    name: 'Stallungen', desc: 'Pferde für dein Gefolge und Packtiere für den Handel.', levels: [
      null,
      { cost: { gold: 110, holz: 25 }, days: 1, eff: 'Klepper kaufen, +20 Ladung' },
      { cost: { gold: 320, holz: 40, stein: 10 }, days: 2, eff: 'Zelter kaufen, +40 Ladung' },
      { cost: { gold: 750, holz: 40, stein: 40 }, days: 3, eff: 'Schlachtrösser kaufen, +60 Ladung' },
    ],
  },
  holzfaeller: {
    name: 'Holzfällerlager', desc: 'Liefert jeden Tag Holz ins Burglager.', levels: [
      null,
      { cost: { gold: 80 }, days: 1, eff: '+6 Holz am Tag' },
      { cost: { gold: 220, holz: 20 }, days: 1, eff: '+12 Holz am Tag' },
      { cost: { gold: 500, holz: 30, stein: 20 }, days: 2, eff: '+18 Holz am Tag' },
    ],
  },
  steinbruch: {
    name: 'Steinbruch', desc: 'Steinmetze brechen Quader für Mauern und Türme.', levels: [
      null,
      { cost: { gold: 150, holz: 20 }, days: 1, eff: '+4 Stein am Tag' },
      { cost: { gold: 380, holz: 30 }, days: 2, eff: '+8 Stein am Tag' },
      { cost: { gold: 800, holz: 40, eisen: 10 }, days: 2, eff: '+12 Stein am Tag' },
    ],
  },
  felder: {
    name: 'Felder', desc: 'Äcker rund um die Burg. Sie ernähren dich, dein Gefolge und die Garnison.', levels: [
      null,
      { cost: { gold: 90, holz: 10 }, days: 1, eff: '+6 Getreide am Tag (im Frühling weniger, im Herbst mehr, im Winter nichts)' },
      { cost: { gold: 260, holz: 25 }, days: 1, eff: '+12 Getreide am Tag, eine Zehntscheune' },
      { cost: { gold: 600, holz: 30, stein: 30 }, days: 2, eff: '+18 Getreide am Tag, Windmühle: +10 Gold Mahlgeld' },
    ],
  },
  schafzucht: {
    name: 'Schafzucht', desc: 'Schafe auf eigener Weide. Wolle verkauft sich gut, dazu gibt es Fleisch.', levels: [
      null,
      { cost: { gold: 100, holz: 20 }, days: 1, eff: '6 Schafe, +4 Wolle am Tag' },
      { cost: { gold: 280, holz: 30 }, days: 1, eff: '10 Schafe, +8 Wolle und +2 Fleisch am Tag' },
      { cost: { gold: 620, holz: 30, stein: 20 }, days: 2, eff: '14 Schafe, +12 Wolle, +4 Fleisch und +1 Fell am Tag' },
    ],
  },
  markt: {
    name: 'Markt', desc: 'Händler kommen zu dir. Bringt Marktgeld und erlaubt Handel in der Burg.', levels: [
      null,
      { cost: { gold: 200, holz: 30 }, days: 1, eff: '+15 Gold am Tag, Handel in der Burg' },
      { cost: { gold: 500, holz: 30, stein: 30 }, days: 2, eff: '+35 Gold am Tag' },
      { cost: { gold: 1100, stein: 60 }, days: 3, eff: '+60 Gold am Tag' },
    ],
  },
  kapelle: {
    name: 'Kapelle', desc: 'Ein Ort für Gebet und Heilung.', levels: [
      null,
      { cost: { gold: 160, holz: 20, stein: 10 }, days: 1, eff: '+1 Ruhm alle 3 Tage' },
      { cost: { gold: 420, stein: 40 }, days: 2, eff: '+1 Kirche-Ansehen alle 2 Tage' },
      { cost: { gold: 900, stein: 70, wein: 10 }, days: 3, eff: '+1 Ruhm am Tag' },
    ],
  },
  hospiz: {
    name: 'Hospiz', desc: 'Kräuter, Betten und Pflege. Verwundete kommen schneller wieder auf die Beine.', levels: [
      null,
      { cost: { gold: 120, holz: 20 }, days: 1, eff: 'Verwundete heilen doppelt so schnell. In der Burg kommst du rasch wieder zu Kräften.' },
      { cost: { gold: 340, holz: 20, stein: 25, wolle: 10 }, days: 2, eff: 'Verwundete heilen dreimal so schnell. Ein Feldscher reist mit: unterwegs heilt ihr um die Hälfte schneller.' },
      { cost: { gold: 780, stein: 50, wein: 10 }, days: 3, eff: 'Spital: Verwundete heilen viermal so schnell, unterwegs heilt ihr doppelt so schnell.' },
    ],
  },
  wehr: {
    name: 'Wachtürme', desc: 'Türme und Wachen schützen deine Burg vor Überfällen.', levels: [
      null,
      { cost: { gold: 120, holz: 30 }, days: 1, eff: '+15 Verteidigung, ein Turm mit Bogenschützen' },
      { cost: { gold: 350, stein: 40 }, days: 2, eff: '+35 Verteidigung, zwei Türme schießen schärfer' },
      { cost: { gold: 800, stein: 80, eisen: 20 }, days: 3, eff: '+60 Verteidigung, drei Türme mit Armbrüsten' },
    ],
  },
};
export const BUILDING_IDS = Object.keys(BUILDINGS);

// Lage der Burggebäude relativ zur Burgmitte (in Kacheln)
export const CASTLE_LAYOUT = {
  halle: { dx: 2.0, dy: -1.6 },
  kaserne: { dx: -1.7, dy: 2.1 },
  schmiede: { dx: 7.0, dy: -2.4 },
  stall: { dx: 7.2, dy: 2.4 },
  kapelle: { dx: -3.0, dy: -7.2 },
  markt: { dx: 3.4, dy: 7.4 },
  holzfaeller: { dx: -7.6, dy: 1.0 },
  steinbruch: { dx: 3.4, dy: -7.6 },
  wehr: { dx: 6.4, dy: 6.4 },
  hospiz: { dx: -7.6, dy: -3.4 },
  schafzucht: { dx: -6.8, dy: 6.0 },
  felder: { dx: -3.4, dy: 8.9 },
};
// Wachtürme der eigenen Burg (relativ zur Burgmitte), in der Reihenfolge des Ausbaus
export const CASTLE_TOWERS = [[6.4, 6.4], [-6.4, -6.4], [6.4, -6.4]];
// Bauplätze der eigenen Burg: Breite und Tiefe in Feldern
export const CASTLE_PLOT = { halle: [1.5, 2.9], kaserne: [2.6, 1.2], schmiede: [1.8, 1.5], stall: [1.4, 3.0], holzfaeller: [1.4, 1.2], steinbruch: [2.2, 1.8], markt: [2.8, 2.4], kapelle: [2.6, 1.3], wehr: [1.0, 1.0], hospiz: [2.0, 2.4], schafzucht: [3.0, 2.6], felder: [1.8, 1.6] };
// Gebäude, die man nicht durchschreiten kann (Markt, Weide und Äcker bleiben begehbar)
export const CASTLE_SOLID = ['halle', 'kaserne', 'schmiede', 'stall', 'holzfaeller', 'steinbruch', 'kapelle', 'hospiz'];
// Bergfried je Burgstufe: Mitte relativ zur Burgmitte und Kantenlänge
// Stufe 1: die Motte (Erdhügel mit Holzturm) mitten im freien 4 × 4-Block des Hofs
export const CASTLE_KEEP = [{ dx: -1.2, dy: -1.2, w: 2.1 }, { dx: -1.5, dy: -1.5, w: 2.6 }, { dx: -1.05, dy: -1.05, w: 2.4 }, { dx: -1.1, dy: -1.1, w: 2.8 }];
// Kampfbonus innerhalb der eigenen Mauern je Burgstufe (Anteil an Angriff und Abwehr)
export const CASTLE_BONUS = [{ atk: 0, def: 0.1 }, { atk: 0.1, def: 0.25 }, { atk: 0.2, def: 0.5 }, { atk: 0.3, def: 0.8 }];
// Verpflegung: Waren, die als Nahrung zählen, und Preis für Zukauf je Ration
export const FOOD_GOODS = ['getreide', 'fleisch'];
export const FOOD_PRICE = 3;

// ---------------------------------------------------------------- Siedlungen
export const SETTLEMENTS = [
  // ---------------- England (in Yorkshire etwas auseinandergezogen, damit jeder Ort Platz hat)
  { id: 'ashcombe', name: 'Ashcombe', type: 'spieler', faction: null, clear: 11, realm: 'en', lon: -1.81, lat: 53.62, produces: [], demands: [],
    desc: 'Dein Erbe: ein verfallener Burgstall am Rand der Pennines. Der Vogt hat dir nur die Steine gelassen.' },
  { id: 'york', name: 'York', type: 'stadt', cityR: 15, faction: 'gilde', clear: 8, realm: 'en', lon: -0.95, lat: 54.05, landmarks: [{ kind: 'kathedrale', name: 'York Minster', len: 4.2, westTowers: 2, central: 'turm' }, { kind: 'motte', name: 'Burghügel von York', wooden: true }], produces: ['wolle', 'bier', 'salz'], demands: ['eisen', 'holz', 'wein', 'fleisch', 'felle', 'blei'],
    desc: 'Die größte Stadt des Nordens. Flämische Wollhändler, Zünfte und ein Erzbischof, der überall mitredet.' },
  { id: 'london', name: 'London', type: 'stadt', cityR: 22, faction: 'gilde', clear: 9, realm: 'en', lon: -0.10, lat: 51.51, port: true, landmarks: [{ kind: 'tower', name: 'Tower von London', near: 'dock' }, { kind: 'kathedrale', name: 'St Paul\'s', len: 4.6, spire: true }], produces: ['wein', 'salz', 'eisen'], demands: ['wolle', 'getreide', 'fleisch', 'felle', 'holz', 'zinn'],
    desc: 'Die reichste Stadt des Reiches, mit dem Tower und dem Hafen an der Themse. Von hier segeln die Wollschiffe nach Brügge.' },
  { id: 'nottingham', name: 'Nottingham', type: 'burg', faction: 'normannen', clear: 8, realm: 'en', lon: -1.18, lat: 52.91, produces: ['eisen', 'stein'], demands: ['getreide', 'bier', 'wein', 'fleisch'],
    desc: 'Die Burg des Sheriffs auf dem Sandsteinfelsen. Prinz Johns Leute halten sie noch immer.' },
  { id: 'torquilstone', name: 'Torquilstone', type: 'burg', faction: 'normannen', clear: 8, realm: 'en', lon: -0.38, lat: 53.86, produces: ['eisen', 'stein'], demands: ['getreide', 'bier', 'wein', 'fleisch'],
    desc: 'Die Feste eines gefürchteten normannischen Barons. Ihre Kerker sind berüchtigt.' },
  { id: 'pontefract', name: 'Pontefract', type: 'burg', faction: 'normannen', clear: 7, realm: 'en', lon: -1.31, lat: 53.69, produces: ['getreide', 'wolle'], demands: ['wein', 'eisen', 'salz', 'fleisch'],
    desc: 'Die Burg über dem Aire-Tal, Sitz des West Riding. Prinz Johns Vogt hält sie und mit ihr auch dein Erbe. Wer Pontefract zurückgewinnt, beherrscht die Grafschaft.' },
  { id: 'rotherwood', name: 'Rotherwood', type: 'halle', faction: 'sachsen', clear: 7, realm: 'en', lon: -1.95, lat: 53.05, produces: ['getreide', 'bier'], demands: ['wein', 'eisen', 'salz', 'fleisch'],
    desc: 'Die Halle eines alten sächsischen Thans. Gastfreundlich gegenüber jedem, der keine normannischen Sporen trägt.' },
  { id: 'newforest', name: 'Lager im New Forest', type: 'lager', faction: 'waldleute', clear: 3, realm: 'en', lon: -1.62, lat: 50.86, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Tief im königlichen Forst, wo einst ein König vom Pfeil getroffen starb. Die Förster kommen nur zu zehnt hierher.' },
  { id: 'jorvaulx', name: 'Abtei Jorvaulx', type: 'abtei', faction: 'kirche', clear: 7, realm: 'en', lon: -1.85, lat: 54.42, produces: ['wolle', 'bier', 'wein'], demands: ['salz', 'getreide', 'stein'],
    desc: 'Eine reiche Zisterzienserabtei. Der Prior liebt guten Wein und die Jagd.' },
  { id: 'ashby', name: 'Ashby', type: 'markt', faction: 'gilde', clear: 8, realm: 'en', lon: -1.47, lat: 52.75, produces: ['wein', 'wolle'], demands: ['getreide', 'bier', 'holz', 'fleisch'],
    desc: 'Marktflecken mit Turnierwiese. Wer Rang und Namen hat, zeigt sich hier.' },
  // Mittel- und Ostengland
  { id: 'warwick', name: 'Warwick', type: 'burg', faction: 'normannen', clear: 7, realm: 'en', lon: -1.58, lat: 52.28, produces: ['eisen', 'wolle'], demands: ['wein', 'getreide', 'salz'],
    desc: 'Die Burg der Grafen von Warwick hoch über dem Avon. Ringsum liegt der Forst von Arden.' },
  { id: 'northampton', name: 'Northampton', type: 'markt', faction: 'gilde', clear: 7, realm: 'en', lon: -0.90, lat: 52.24, produces: ['felle', 'wolle'], demands: ['eisen', 'salz', 'wein'],
    desc: 'Gerber und Schuhmacher, eine Burg des Königs und eine runde Kirche nach dem Vorbild des Heiligen Grabes.' },
  { id: 'bedford', name: 'Bedford', type: 'dorf', faction: 'sachsen', clear: 6, realm: 'en', lon: -0.47, lat: 52.14, produces: ['getreide', 'fleisch'], demands: ['salz', 'eisen', 'bier'],
    desc: 'Ein Dorf an der Great Ouse zwischen Weiden und Kornfeldern. Die Bauern hier haben die Normannen nie gemocht.' },
  { id: 'stamford', name: 'Stamford', type: 'markt', faction: 'gilde', clear: 7, realm: 'en', lon: -0.48, lat: 52.65, produces: ['wolle', 'getreide'], demands: ['wein', 'eisen', 'holz'],
    desc: 'Berühmt für sein feines Wolltuch und die große Fastenmesse. Kaufleute aus Flandern kommen jedes Jahr.' },
  { id: 'lynn', name: 'Lynn', type: 'markt', faction: 'gilde', clear: 7, realm: 'en', lon: 0.40, lat: 52.75, port: true, produces: ['salz', 'fleisch'], demands: ['wolle', 'getreide', 'holz'],
    desc: 'Hafen des Bischofs an der Wash. Schiffe aus Norwegen und Flandern bringen Pelze und Wachs und laden Korn und Wolle.' },
  { id: 'boston', name: 'Boston', type: 'markt', faction: 'gilde', clear: 7, realm: 'en', lon: -0.02, lat: 52.97, port: true, produces: ['wolle', 'salz'], demands: ['wein', 'eisen', 'holz'],
    desc: 'Hafen an der Wash. Auf der Messe des heiligen Botolph kaufen Kaufleute aus Flandern, Köln und von der Ostsee englische Wolle.' },
  { id: 'grimsby', name: 'Grimsby', type: 'dorf', faction: 'gilde', clear: 6, realm: 'en', lon: -0.07, lat: 53.565, port: true, produces: ['salz', 'fleisch'], demands: ['getreide', 'holz', 'bier'],
    desc: 'Fischerhafen an der Mündung des Humber. Hier legen Koggen nach Norwegen ab, und Seeleute erzählen von Bergen und vom Eismeer.' },
  { id: 'yarmouth', name: 'Yarmouth', type: 'markt', faction: 'gilde', clear: 7, realm: 'en', lon: 1.72, lat: 52.61, port: true, produces: ['salz', 'fleisch'], demands: ['holz', 'getreide', 'bier'],
    desc: 'Hafen auf der Sandbank vor Norwich. Im Herbst kommen Fischer und Händler von der ganzen Nordsee zur großen Heringsmesse.' },
  { id: 'newcastle', name: 'Newcastle', type: 'markt', faction: 'normannen', clear: 7, realm: 'en', lon: -1.60, lat: 54.97, port: true, produces: ['blei', 'wolle', 'stein'], demands: ['wein', 'getreide', 'salz'],
    desc: 'Die neue Burg am Tyne, gebaut gegen die Schotten. Von der Kaje gehen Wolle und Blei nach Dänemark und an die Ostsee.' },
  { id: 'bury', name: 'Bury St Edmunds', type: 'markt', faction: 'kirche', clear: 7, realm: 'en', lon: 0.71, lat: 52.25, landmarks: [{ kind: 'kathedrale', name: 'Abtei des heiligen Edmund', len: 4.0, westTowers: 1, central: 'turm' }], produces: ['wolle', 'bier'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Um die mächtige Abtei des heiligen Edmund wächst eine reiche Marktstadt. Pilger kommen von überall her.' },
  { id: 'worcester', name: 'Worcester', type: 'stadt', faction: 'kirche', clear: 8, realm: 'en', lon: -2.22, lat: 52.19, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Worcester', len: 3.8, central: 'turm' }], produces: ['getreide', 'salz'], demands: ['wein', 'eisen', 'felle'],
    desc: 'Bischofsstadt am Severn. Salz aus den Siedepfannen von Droitwich geht von hier ins ganze Land.' },
  { id: 'gloucester', name: 'Gloucester', type: 'burg', faction: 'normannen', clear: 7, realm: 'en', lon: -2.24, lat: 51.86, produces: ['eisen', 'holz'], demands: ['wein', 'getreide', 'salz'],
    desc: 'Königliche Burg am Severn. Aus dem Forest of Dean kommen Eisen und Holz, und manchmal Wilderer.' },
  { id: 'dorchester', name: 'Dorchester', type: 'dorf', faction: 'sachsen', clear: 6, realm: 'en', lon: -2.44, lat: 50.72, produces: ['wolle', 'fleisch'], demands: ['salz', 'eisen', 'wein'],
    desc: 'Ein Dorf in den Hügeln von Dorset, unter den grasbewachsenen Wällen einer uralten Burg. Hier zählt man noch nach Schafen.' },
  // Erzgruben: Erz direkt kaufen oder einen Anteil pachten
  { id: 'dean', name: 'Eisengruben im Forest of Dean', type: 'mine', ore: 'eisen', faction: 'normannen', clear: 4, realm: 'en', lon: -2.55, lat: 51.80, produces: ['eisen', 'holz'], demands: ['getreide', 'bier', 'fleisch'],
    desc: 'Im Königsforst graben freie Bergleute nach Eisenerz, wie ihre Väter seit Römerzeiten. Ihre Rechte verteidigen sie zäh.' },
  { id: 'weald', name: 'Eisengruben im Weald', type: 'mine', ore: 'eisen', faction: 'sachsen', clear: 4, realm: 'en', lon: 0.20, lat: 51.03, produces: ['eisen', 'holz'], demands: ['getreide', 'bier', 'salz'],
    desc: 'Rauch steigt aus den Rennöfen im Wald. Die Köhler und Erzgräber hier sprechen noch die alte Sprache.' },
  { id: 'peak', name: 'Bleigruben im Peak', type: 'mine', ore: 'blei', faction: 'normannen', clear: 4, realm: 'en', lon: -1.78, lat: 53.33, produces: ['blei', 'stein'], demands: ['getreide', 'bier', 'holz'],
    desc: 'Unter der Burg im Peak bricht man Bleiglanz. Das Blei deckt die Dächer der Kathedralen von Lincoln bis Canterbury.' },
  { id: 'alston', name: 'Silbergruben von Alston', type: 'mine', ore: 'silber', faction: 'normannen', clear: 4, realm: 'en', lon: -2.44, lat: 54.81, produces: ['silber', 'blei'], demands: ['getreide', 'fleisch', 'bier', 'holz'],
    desc: 'Die Silbergruben des Königs im kahlen Hochmoor. Aus ihrem Erz wird in Carlisle Münzgeld geschlagen.' },
  { id: 'dartmoor', name: 'Zinngruben im Dartmoor', type: 'mine', ore: 'zinn', faction: 'normannen', clear: 4, realm: 'en', lon: -3.95, lat: 50.55, produces: ['zinn'], demands: ['getreide', 'bier', 'salz'],
    desc: 'Zinnwäscher im Moor. Sie stehen unter eigenem Recht und zahlen ihren Zoll direkt an den König.' },
  { id: 'ferriere', name: 'Eisengruben von Ferrière', type: 'mine', ore: 'eisen', faction: 'normannen', clear: 4, realm: 'nd', lon: 0.80, lat: 48.95, produces: ['eisen'], demands: ['getreide', 'wein', 'holz'],
    desc: 'Das Eisen der Normandie: Schmiede aus der ganzen Gegend kaufen hier ihr Luppeneisen.' },
  // Mystische Orte: Einsiedler an heiligen Quellen, alten Steinen und Höhlen
  { id: 'knaresborough', name: 'Höhle des heiligen Robert', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'en', lon: -1.46, lat: 54.00, produces: [], demands: [],
    desc: 'Ein frommer Einsiedler lebt in einer Felshöhle am Fluss. Die Armen kommen zu ihm, die Reichen fürchten seine Worte.' },
  { id: 'cratcliffe', name: 'Einsiedlerhöhle am Cratcliffe', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'en', lon: -1.66, lat: 53.16, produces: [], demands: [],
    desc: 'Unter einer Felswand hat ein Eremit ein Kreuz in den Stein gehauen. Wanderer bringen ihm Brot und erbitten seinen Segen.' },
  { id: 'wayland', name: 'Wielands Schmiede', type: 'einsiedelei', feature: 'grab', faction: 'kirche', clear: 3, realm: 'en', lon: -1.60, lat: 51.57, produces: [], demands: [],
    desc: 'Ein uraltes Hügelgrab am Ridgeway. Wer sein Pferd hier über Nacht lässt und eine Münze dazulegt, findet es am Morgen beschlagen, sagt man.' },
  { id: 'avebury', name: 'Steinkreis von Avebury', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'en', lon: -1.85, lat: 51.41, produces: [], demands: [],
    desc: 'Ein riesiger Kreis aus grauen Steinen, älter als jede Kirche. Ein alter Mann wacht über ihn und weiß Dinge, die er nicht wissen dürfte.' },
  { id: 'longmeg', name: 'Long Meg und ihre Töchter', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'en', lon: -2.67, lat: 54.73, produces: [], demands: [],
    desc: 'Eine Hexe und ihr Hexenzirkel, zu Stein verwandelt, so erzählt man im Tal. Zählt man die Steine zweimal, kommt nie dieselbe Zahl heraus.' },
  { id: 'holywell', name: 'Quelle der heiligen Winefride', type: 'einsiedelei', feature: 'quelle', faction: 'kirche', clear: 3, realm: 'wa', lon: -3.22, lat: 53.27, produces: [], demands: [],
    desc: 'Wo das Haupt der Heiligen fiel, sprang eine Quelle auf. Pilger baden darin und hoffen auf Heilung.' },
  { id: 'grimes', name: 'Teufelslöcher von Grimes', type: 'einsiedelei', feature: 'grab', faction: 'kirche', clear: 3, realm: 'en', lon: 0.67, lat: 52.48, produces: [], demands: [],
    desc: 'Hunderte alte Gruben in der Heide, von Riesen gegraben, sagen die Leute. Ein Einsiedler hält dort Wache gegen den Teufel.' },
  { id: 'broceliande', name: 'Quelle von Barenton', type: 'einsiedelei', feature: 'quelle', faction: 'kirche', clear: 3, realm: 'fr', lon: -2.2, lat: 48.02, produces: [], demands: [],
    desc: 'Tief im Wald von Brocéliande. Gießt man Wasser auf den Stein am Brunnen, so zieht ein Sturm auf. Hier soll Merlin geschlafen haben.' },
  { id: 'fontainebleau', name: 'Klause im Wald von Bière', type: 'einsiedelei', feature: 'eibe', faction: 'kirche', clear: 3, realm: 'fr', lon: 2.70, lat: 48.40, produces: [], demands: [],
    desc: 'Unter einer uralten Eibe zwischen Sandsteinfelsen lebt ein Einsiedler, der einst Ritter war. Er spricht nicht über seine Vergangenheit.' },
  { id: 'lincoln', name: 'Lincoln', type: 'stadt', faction: 'kirche', clear: 8, realm: 'en', lon: -0.48, lat: 53.21, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Lincoln', len: 4.4, westTowers: 2, central: 'turm', scaffold: true }], produces: ['wolle', 'getreide', 'bier'], demands: ['wein', 'eisen', 'stein', 'felle', 'blei'],
    desc: 'Die Kathedrale über der Stadt ist das höchste Bauwerk der Christenheit. Der Bischof ist ein Freund des Königs.' },
  { id: 'durham', name: 'Durham', type: 'abtei', faction: 'kirche', clear: 7, realm: 'en', lon: -1.57, lat: 54.78, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Durham', len: 4.0, westTowers: 2, central: 'turm' }], produces: ['stein', 'wolle'], demands: ['wein', 'getreide', 'salz'],
    desc: 'Dom und Burg des Fürstbischofs hoch über der Flussschleife. Wer hier Zuflucht sucht, ist sicher.' },
  { id: 'carlisle', name: 'Carlisle', type: 'burg', faction: 'normannen', clear: 8, realm: 'en', lon: -2.93, lat: 54.89, produces: ['wolle', 'felle'], demands: ['getreide', 'wein', 'eisen', 'bier'],
    desc: 'Grenzfeste gegen die Schotten. Die Besatzung ist rau und schlecht bezahlt.' },
  { id: 'chester', name: 'Chester', type: 'burg', faction: 'normannen', clear: 8, realm: 'en', lon: -2.89, lat: 53.19, produces: ['salz', 'stein'], demands: ['getreide', 'wein', 'fleisch'],
    desc: 'Der Graf von Chester hält die Grenze zu Wales. Sein Salz kommt aus Cheshire.' },
  { id: 'norwich', name: 'Norwich', type: 'stadt', faction: 'gilde', clear: 8, realm: 'en', lon: 1.30, lat: 52.63, produces: ['wolle', 'getreide', 'salz'], demands: ['holz', 'eisen', 'wein', 'fleisch'],
    desc: 'Wollstadt im flachen Osten. Die Weber hier sind die besten des Landes.' },
  { id: 'ely', name: 'Ely', type: 'abtei', faction: 'kirche', clear: 7, realm: 'en', lon: 0.26, lat: 52.40, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Ely', len: 4.4, westTowers: 1, central: 'turm' }], produces: ['getreide', 'bier', 'fleisch'], demands: ['stein', 'holz', 'salz'],
    desc: 'Die Insel in den Fens. Mönche, Aale und Schilf, so weit das Auge reicht.' },
  { id: 'oxford', name: 'Oxford', type: 'markt', faction: 'gilde', clear: 8, realm: 'en', lon: -1.26, lat: 51.75, produces: ['bier', 'wolle'], demands: ['wein', 'salz', 'fleisch', 'holz'],
    desc: 'Marktstadt an der Themse, wo neuerdings Magister Latein und Logik lehren.' },
  { id: 'bristol', name: 'Bristol', type: 'stadt', faction: 'gilde', clear: 8, realm: 'en', lon: -2.59, lat: 51.45, port: true, produces: ['wein', 'felle', 'eisen'], demands: ['getreide', 'wolle', 'bier'],
    desc: 'Hafenstadt am Avon. Wein aus der Gascogne, Felle aus Irland.' },
  { id: 'winchester', name: 'Winchester', type: 'stadt', faction: 'normannen', clear: 8, realm: 'en', lon: -1.31, lat: 51.06, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Winchester', len: 4.8, central: 'stumpf' }], produces: ['wein', 'eisen'], demands: ['getreide', 'fleisch', 'wolle', 'holz'],
    desc: 'Die alte Königsstadt mit dem Schatz der Krone. Hier wird Richard ein zweites Mal gekrönt.' },
  { id: 'portsmouth', name: 'Portsmouth', type: 'dorf', faction: 'normannen', clear: 6, realm: 'en', lon: -1.02, lat: 50.82, port: true, produces: ['salz', 'holz'], demands: ['getreide', 'bier', 'fleisch'],
    desc: 'Hafen am Solent. Von hier setzen die Heere nach Barfleur über.' },
  { id: 'canterbury', name: 'Canterbury', type: 'abtei', faction: 'kirche', clear: 7, realm: 'en', lon: 0.72, lat: 51.27, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Canterbury', len: 4.4, westTowers: 2, central: 'turm' }], produces: ['wein', 'bier'], demands: ['wolle', 'getreide', 'stein', 'blei'],
    desc: 'Pilger aus aller Welt kommen zum Grab des heiligen Thomas.' },
  { id: 'dover', name: 'Dover', type: 'burg', faction: 'normannen', clear: 7, realm: 'en', lon: 1.30, lat: 51.13, port: true, castleLevel: 3, produces: ['stein', 'salz'], demands: ['getreide', 'wein', 'fleisch'],
    desc: 'Die Burg über den Kreidefelsen wacht über die kürzeste Überfahrt nach Frankreich.' },
  { id: 'exeter', name: 'Exeter', type: 'markt', faction: 'sachsen', clear: 7, realm: 'en', lon: -3.53, lat: 50.72, produces: ['wolle', 'felle', 'eisen'], demands: ['wein', 'salz', 'getreide'],
    desc: 'Marktstadt im Westen. Zinn aus Cornwall und Wolle aus Devon wechseln hier den Besitzer.' },
  { id: 'scarborough', name: 'Scarborough', type: 'burg', faction: 'normannen', clear: 7, realm: 'en', lon: -0.42, lat: 54.27, castleLevel: 3, produces: ['salz', 'fleisch'], demands: ['getreide', 'bier', 'holz'],
    desc: 'Die Königsburg auf der Landzunge über der Nordsee. Unten im Hafen trocknen Heringe.' },
  { id: 'lancaster', name: 'Lancaster', type: 'burg', faction: 'normannen', clear: 7, realm: 'en', lon: -2.80, lat: 54.05, produces: ['wolle', 'felle'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Burg und Gericht im Nordwesten. Die Grafschaft gehört Prinz John, und seine Leute führen sich auch so auf.' },
  { id: 'keswick', name: 'Keswick', type: 'dorf', faction: 'sachsen', clear: 6, realm: 'en', lon: -3.13, lat: 54.60, produces: ['wolle', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Ein Schäferdorf zwischen den Seen und Bergen des Nordwestens. Hier zählt man die Schafe noch auf die alte Weise.' },
  { id: 'shrewsbury', name: 'Shrewsbury', type: 'markt', faction: 'gilde', clear: 7, realm: 'en', lon: -2.75, lat: 52.71, produces: ['wolle', 'felle'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Marktstadt in der Severnschleife. Walisische Viehtreiber und englische Wollhändler feilschen hier um jeden Penny.' },
  { id: 'hereford', name: 'Hereford', type: 'abtei', faction: 'kirche', clear: 7, realm: 'en', lon: -2.72, lat: 52.06, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Hereford', len: 3.8, central: 'turm', color: '#b8826a' }], produces: ['getreide', 'bier', 'wolle'], demands: ['wein', 'salz', 'stein'],
    desc: 'Bischofssitz an der walisischen Grenze. Die Kathedrale aus rotem Sandstein ist weithin zu sehen.' },
  { id: 'glastonbury', name: 'Glastonbury', type: 'abtei', faction: 'kirche', clear: 7, realm: 'en', lon: -2.72, lat: 51.15, landmarks: [{ kind: 'kathedrale', name: 'Abtei Glastonbury (im Wiederaufbau)', len: 4.0, westTowers: 1, burned: true, scaffold: true }, { kind: 'tor', name: 'Glastonbury Tor' }], produces: ['wein', 'wolle'], demands: ['stein', 'holz', 'eisen'],
    desc: 'Die älteste Abtei Englands brannte vor zehn Jahren nieder. Seit die Mönche hier das Grab von König Artus gefunden haben, strömen Pilger und Spenden herbei.' },
  { id: 'sarum', name: 'Old Sarum', type: 'abtei', faction: 'kirche', clear: 7, realm: 'en', lon: -1.80, lat: 51.09, landmarks: [{ kind: 'kathedrale', name: 'Dom von Old Sarum', len: 3.6, central: 'turm' }, { kind: 'motte', name: 'Burghügel von Sarum' }], produces: ['wolle', 'getreide'], demands: ['wein', 'holz', 'salz'],
    desc: 'Burg und Dom teilen sich einen windigen Hügel. Die Domherren klagen über die Soldaten und über das fehlende Wasser.' },
  { id: 'windsor', name: 'Windsor', type: 'burg', faction: 'normannen', clear: 8, realm: 'en', lon: -0.60, lat: 51.48, castleLevel: 3, produces: ['holz', 'fleisch'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Die königliche Burg über der Themse. Prinz Johns Männer halten sie noch, Richards Getreue liegen davor.' },
  { id: 'colchester', name: 'Colchester', type: 'burg', faction: 'normannen', clear: 8, realm: 'en', lon: 0.90, lat: 51.89, castleLevel: 3, produces: ['salz', 'wolle'], demands: ['holz', 'wein', 'eisen'],
    desc: 'Der größte Bergfried des Reiches, gebaut auf den Grundmauern eines römischen Tempels.' },
  { id: 'battle', name: 'Battle', type: 'abtei', faction: 'kirche', clear: 6, realm: 'en', lon: 0.49, lat: 50.92, landmarks: [{ kind: 'kathedrale', name: 'Battle Abbey', len: 3.4, central: 'turm' }], produces: ['wein', 'getreide'], demands: ['stein', 'salz', 'eisen'],
    desc: 'Die Abtei steht dort, wo König Harold 1066 fiel. Der Hochaltar markiert die Stelle.' },
  { id: 'bodmin', name: 'Bodmin', type: 'dorf', faction: 'sachsen', clear: 6, realm: 'en', lon: -4.72, lat: 50.47, produces: ['eisen', 'salz'], demands: ['getreide', 'wein', 'bier'],
    desc: 'Ein Ort der Zinnbergleute im Moor von Cornwall. Man spricht hier Kornisch und misstraut jedem Fremden.' },
  // ---------------- Wales
  { id: 'stdavids', name: 'St Davids', type: 'abtei', faction: 'kirche', clear: 6, realm: 'wa', lon: -5.20, lat: 51.89, produces: ['wolle', 'fleisch'], demands: ['wein', 'eisen', 'getreide'],
    desc: 'Die Kathedrale am Ende der Welt. Zwei Pilgerfahrten hierher wiegen eine nach Rom auf.' },
  { id: 'brecon', name: 'Brecon', type: 'halle', faction: 'sachsen', clear: 6, realm: 'wa', lon: -3.39, lat: 51.95, produces: ['wolle', 'fleisch', 'felle'], demands: ['salz', 'eisen', 'wein'],
    desc: 'Halle eines walisischen Fürsten in den Bergen. Man spricht hier nicht gern Französisch.' },
  { id: 'pembroke', name: 'Pembroke', type: 'burg', faction: 'normannen', clear: 7, realm: 'wa', lon: -4.92, lat: 51.67, port: true, produces: ['wolle', 'fleisch'], demands: ['wein', 'getreide', 'eisen'],
    desc: 'Die Burg des Marschalls am Ende von Wales. Von hier segeln die Normannen nach Irland.' },
  { id: 'cardiff', name: 'Cardiff', type: 'burg', faction: 'normannen', clear: 7, realm: 'wa', lon: -3.18, lat: 51.48, produces: ['eisen', 'stein'], demands: ['getreide', 'wein', 'bier'],
    desc: 'Eine normannische Burg über dem Taff. Die walisischen Fürsten in den Bergen warten auf ihre Gelegenheit.' },
  { id: 'dolwyddelan', name: 'Dolwyddelan', type: 'halle', faction: 'sachsen', clear: 6, realm: 'wa', lon: -3.88, lat: 53.05, produces: ['fleisch', 'felle', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Hof eines walisischen Fürsten am Fuß des Snowdon. Harfner singen hier von alten Siegen über die Engländer.' },
  // ---------------- Normandie
  { id: 'barfleur', name: 'Barfleur', type: 'dorf', faction: 'normannen', clear: 6, realm: 'nd', lon: -1.32, lat: 49.62, port: true, produces: ['salz', 'fleisch'], demands: ['wolle', 'eisen', 'bier'],
    desc: 'Fischerhafen an der Spitze des Cotentin. Hier landen die Könige von England.' },
  { id: 'caen', name: 'Caen', type: 'burg', faction: 'normannen', clear: 8, realm: 'nd', lon: -0.36, lat: 49.18, produces: ['stein', 'getreide'], demands: ['wein', 'wolle', 'eisen'],
    desc: 'Die Burg des Eroberers. Der Kalkstein von Caen steckt in halb England.' },
  { id: 'rouen', name: 'Rouen', type: 'stadt', cityR: 14, faction: 'normannen', clear: 8, realm: 'nd', lon: 1.10, lat: 49.44, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Rouen', len: 4.2, westTowers: 2, central: 'spitze' }], produces: ['wein', 'salz', 'eisen'], demands: ['wolle', 'getreide', 'holz', 'fleisch', 'zinn'],
    desc: 'Hauptstadt der Normandie an der Seine. Richards Seneschall hält sie gegen König Philipp.' },
  { id: 'montstmichel', name: 'Mont-Saint-Michel', type: 'abtei', faction: 'kirche', clear: 6, realm: 'nd', lon: -1.48, lat: 48.60, landmarks: [{ kind: 'kathedrale', name: 'Abtei auf dem Felsen', len: 3.2, central: 'spitze', rock: true }], produces: ['salz', 'wolle'], demands: ['wein', 'getreide', 'holz'],
    desc: 'Die Abtei auf dem Felsen im Watt. Bei Flut ist sie eine Insel.' },
  { id: 'falaise', name: 'Falaise', type: 'burg', faction: 'normannen', clear: 7, realm: 'nd', lon: -0.20, lat: 48.89, castleLevel: 3, produces: ['stein', 'eisen'], demands: ['wein', 'getreide', 'fleisch'],
    desc: 'Die Burg auf dem Felsen, in der Wilhelm der Eroberer geboren wurde.' },
  { id: 'fecamp', name: 'Fécamp', type: 'abtei', faction: 'kirche', clear: 6, realm: 'nd', lon: 0.37, lat: 49.76, landmarks: [{ kind: 'kathedrale', name: 'Abtei der Dreifaltigkeit', len: 3.8, central: 'turm' }], produces: ['wein', 'salz'], demands: ['wolle', 'getreide', 'holz'],
    desc: 'Die reiche Abtei an der Alabasterküste. Die Mönche hüten hier eine Reliquie vom Blut Christi.' },
  { id: 'evreux', name: 'Évreux', type: 'burg', faction: 'normannen', clear: 7, realm: 'nd', lon: 1.15, lat: 49.02, produces: ['getreide', 'eisen'], demands: ['wein', 'wolle', 'fleisch'],
    desc: 'Die Grenzstadt hat schon zweimal den Herrn gewechselt. Wem sie gerade gehört, hängt davon ab, wen man fragt.' },
  // ---------------- Frankreich und Flandern
  { id: 'calais', name: 'Calais', type: 'dorf', faction: 'gilde', clear: 6, realm: 'fl', lon: 1.86, lat: 50.93, port: true, produces: ['salz', 'fleisch'], demands: ['wolle', 'bier', 'holz'],
    desc: 'Ein Fischerort an der engsten Stelle des Kanals. Bei klarem Wetter sieht man die Felsen von Dover.' },
  { id: 'brugge', name: 'Brügge', type: 'stadt', cityR: 14, faction: 'gilde', clear: 8, realm: 'fl', lon: 3.22, lat: 51.20, port: true, landmarks: [{ kind: 'tuchhalle', name: 'Tuchhalle mit Belfried', belfry: true }], produces: ['wein', 'eisen', 'salz'], demands: ['wolle', 'getreide', 'felle', 'zinn'],
    desc: 'Die flämische Handelsstadt lebt von englischer Wolle. Die Tuchhallen sind voller Kaufleute aus aller Welt.' },
  { id: 'gent', name: 'Gent', type: 'markt', faction: 'gilde', clear: 7, realm: 'fl', lon: 3.72, lat: 51.05, landmarks: [{ kind: 'tower', name: 'Gravensteen', grey: true }], produces: ['wolle', 'bier'], demands: ['getreide', 'fleisch', 'holz'],
    desc: 'Die Weberstadt an der Schelde. Ihre Tuche gehen bis nach Konstantinopel.' },
  { id: 'amiens', name: 'Amiens', type: 'markt', faction: 'franken', clear: 7, realm: 'fr', lon: 2.30, lat: 49.89, produces: ['getreide', 'wolle', 'bier'], demands: ['salz', 'eisen', 'wein'],
    desc: 'Marktstadt an der Somme. König Philipp hat sie erst vor wenigen Jahren an sich gezogen.' },
  { id: 'gisors', name: 'Gisors', type: 'burg', faction: 'franken', clear: 7, realm: 'fr', lon: 1.78, lat: 49.28, castleLevel: 3, produces: ['stein', 'eisen'], demands: ['getreide', 'wein', 'fleisch'],
    desc: 'Die umkämpfte Grenzburg im Vexin. Seit dem letzten Jahr wehen hier die Lilien.' },
  { id: 'paris', name: 'Paris', type: 'stadt', cityR: 20, faction: 'franken', clear: 9, realm: 'fr', lon: 2.35, lat: 48.86, landmarks: [{ kind: 'kathedrale', name: 'Notre-Dame (im Bau)', len: 4.4, westTowers: 2, central: 'reiter', scaffold: true, unfinished: true }, { kind: 'rundturm', name: 'Der neue Louvre (im Bau)', scaffold: true }], produces: ['wein', 'getreide', 'eisen'], demands: ['wolle', 'holz', 'salz', 'fleisch', 'felle', 'silber'],
    desc: 'König Philipps Hauptstadt. An der Seine baut man eine neue Kathedrale und eine Mauer um die ganze Stadt.' },
  { id: 'chartres', name: 'Chartres', type: 'abtei', faction: 'kirche', clear: 7, realm: 'fr', lon: 1.49, lat: 48.45, landmarks: [{ kind: 'kathedrale', name: 'Dom von Chartres (abgebrannt)', len: 4.2, westTowers: 2, burned: true, scaffold: true }], produces: ['getreide', 'wein'], demands: ['stein', 'holz', 'eisen'],
    desc: 'Der Dom ist in diesem Jahr abgebrannt. Jetzt sucht der Bischof Steine, Holz und Spender.' },
  { id: 'reims', name: 'Reims', type: 'abtei', faction: 'kirche', clear: 7, realm: 'fr', lon: 4.03, lat: 49.26, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Reims', len: 4.2, westTowers: 2, central: 'turm' }], produces: ['wein', 'wolle'], demands: ['salz', 'fleisch', 'getreide'],
    desc: 'Hier werden die Könige Frankreichs gesalbt. Die Weinberge der Champagne reichen bis an die Stadt.' },
  { id: 'troyes', name: 'Troyes', type: 'markt', faction: 'gilde', clear: 8, realm: 'fr', lon: 4.07, lat: 48.30, landmarks: [{ kind: 'tuchhalle', name: 'Messehallen der Champagne' }], produces: ['wein', 'salz', 'wolle'], demands: ['felle', 'eisen', 'fleisch', 'holz', 'silber'],
    desc: 'Die Messestadt der Champagne. Zweimal im Jahr trifft sich hier halb Europa zum Handel.' },
  { id: 'rennes', name: 'Rennes', type: 'stadt', faction: 'gilde', clear: 8, realm: 'fr', lon: -1.68, lat: 48.13, produces: ['salz', 'wolle', 'getreide'], demands: ['wein', 'eisen', 'holz'],
    desc: 'Hauptstadt der Bretagne. Herzogin Konstanze sorgt sich um ihren kleinen Sohn Arthur, den manche schon als Erben Englands sehen.' },
  { id: 'ypern', name: 'Ypern', type: 'markt', faction: 'gilde', clear: 7, realm: 'fl', lon: 2.88, lat: 50.85, landmarks: [{ kind: 'tuchhalle', name: 'Tuchhalle von Ypern' }], produces: ['bier', 'eisen'], demands: ['wolle', 'getreide', 'felle'],
    desc: 'Die Tuchstadt Flanderns. Ihre Weber brauchen Wolle, viel Wolle, am liebsten englische.' },
  { id: 'arras', name: 'Arras', type: 'markt', faction: 'gilde', clear: 7, realm: 'fl', lon: 2.78, lat: 50.29, produces: ['wein', 'getreide'], demands: ['wolle', 'holz', 'fleisch'],
    desc: 'Die Geldwechsler und Tuchhändler von Arras leihen Fürsten Geld und lassen es sich fürstlich vergüten.' },
  { id: 'laon', name: 'Laon', type: 'abtei', faction: 'kirche', clear: 7, realm: 'fr', lon: 3.62, lat: 49.56, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Laon', len: 4.0, westTowers: 2, central: 'turm' }], produces: ['wein', 'getreide'], demands: ['salz', 'holz', 'eisen'],
    desc: 'Die Kathedrale auf dem Berg bekommt Ochsen aus Stein auf die Türme, zum Dank für die Tiere, die die Steine hinaufzogen.' },
  { id: 'compiegne', name: 'Compiègne', type: 'burg', faction: 'franken', clear: 7, realm: 'fr', lon: 2.82, lat: 49.42, produces: ['holz', 'fleisch', 'felle'], demands: ['wein', 'getreide', 'salz'],
    desc: 'Königspfalz am großen Forst. König Philipp jagt hier, wenn er nicht gerade Krieg führt.' },
  { id: 'provins', name: 'Provins', type: 'markt', faction: 'gilde', clear: 7, realm: 'fr', lon: 3.30, lat: 48.56, landmarks: [{ kind: 'tuchhalle', name: 'Messehalle von Provins' }], produces: ['wolle', 'wein', 'salz'], demands: ['felle', 'fleisch', 'eisen'],
    desc: 'Eine der Messestädte der Champagne. Kaufleute aus Italien und Flandern treffen sich hier unter dem Schutz des Grafen.' },
  // ---------------- Normandie: die Grenze an der Avre
  { id: 'verneuil', name: 'Verneuil', type: 'burg', faction: 'normannen', clear: 7, realm: 'nd', lon: 0.93, lat: 48.74, produces: ['getreide', 'eisen'], demands: ['wein', 'salz', 'fleisch'],
    desc: 'Die Grenzfeste an der Avre. Im Mai lag König Philipp mit seinem Heer davor und zog ab, als Richard heranrückte.' },
  // ---------------- Krondomäne, Loire, Berry, Burgund, Auvergne (Krone Frankreichs und ihre Vasallen)
  { id: 'orleans', name: 'Orléans', type: 'stadt', cityR: 13, faction: 'franken', clear: 8, realm: 'fr', lon: 1.90, lat: 47.90, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale Sainte-Croix', len: 4.0, westTowers: 2, central: 'turm' }], produces: ['wein', 'getreide', 'holz'], demands: ['wolle', 'salz', 'eisen', 'fleisch'],
    desc: 'Die Königsstadt an der großen Biegung der Loire. Den Wein des Orléanais verlädt man hier auf Kähne nach Paris.' },
  { id: 'blois', name: 'Blois', type: 'burg', faction: 'franken', clear: 7, realm: 'fr', lon: 1.33, lat: 47.59, produces: ['wein', 'holz'], demands: ['getreide', 'eisen', 'salz'],
    desc: 'Die Burg der Grafen von Blois über der Loire. Graf Ludwig kam vom Kreuzzug zurück und hält zu König Philipp.' },
  { id: 'freteval', name: 'Fréteval', type: 'burg', faction: 'franken', clear: 7, realm: 'fr', lon: 1.21, lat: 47.88, produces: ['getreide', 'holz'], demands: ['wein', 'eisen', 'fleisch'],
    desc: 'Ein Rundturm über dem Loir an der Straße nach Vendôme. Hier zieht König Philipps Tross mit Kriegskasse und Urkunden entlang.' },
  { id: 'bourges', name: 'Bourges', type: 'stadt', cityR: 12, faction: 'franken', clear: 8, realm: 'fr', lon: 2.40, lat: 47.08, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale Saint-Étienne', len: 4.4, westTowers: 2, scaffold: true }], produces: ['wolle', 'getreide', 'eisen'], demands: ['wein', 'salz', 'fleisch'],
    desc: 'Die Hauptstadt des Berry gehört seit hundert Jahren der Krone. Der Erzbischof will eine Kathedrale bauen, größer als alle im Norden.' },
  { id: 'issoudun', name: 'Issoudun', type: 'burg', faction: 'franken', clear: 7, realm: 'fr', lon: 1.99, lat: 46.95, produces: ['getreide', 'wolle'], demands: ['wein', 'eisen', 'salz'],
    desc: 'Der weiße Turm von Issoudun ist der Zankapfel zwischen Richard und Philipp. Wer ihn hält, hält das Berry.' },
  { id: 'bourbon', name: 'Bourbon', type: 'burg', faction: 'franken', clear: 7, realm: 'fr', lon: 3.06, lat: 46.58, produces: ['fleisch', 'holz'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die Burg der Herren von Bourbon, treuer Vasallen des Königs. Unten im Ort sprudeln warme Quellen.' },
  { id: 'nevers', name: 'Nevers', type: 'markt', faction: 'gilde', clear: 7, realm: 'fr', lon: 3.16, lat: 46.99, produces: ['eisen', 'holz'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Die Grafenstadt an der Mündung der Nièvre in die Loire. In den Wäldern ringsum schmelzen Köhler und Schmiede Eisen.' },
  { id: 'auxerre', name: 'Auxerre', type: 'markt', faction: 'gilde', clear: 7, realm: 'fr', lon: 3.57, lat: 47.80, produces: ['wein', 'holz'], demands: ['salz', 'wolle', 'fleisch'],
    desc: 'Die Weinstadt an der Yonne. Ihre Fässer schwimmen auf dem Fluss bis nach Paris.' },
  { id: 'vezelay', name: 'Vézelay', type: 'abtei', faction: 'kirche', clear: 7, realm: 'fr', lon: 3.75, lat: 47.47, landmarks: [{ kind: 'kathedrale', name: 'Basilika der heiligen Magdalena', len: 4.0, central: 'turm' }], produces: ['wein', 'wolle'], demands: ['salz', 'getreide', 'holz'],
    desc: 'Die Basilika auf dem Hügel hütet die Gebeine Maria Magdalenas. Vor vier Jahren brachen hier Richard und Philipp gemeinsam zum Kreuzzug auf.' },
  { id: 'sens', name: 'Sens', type: 'abtei', faction: 'kirche', clear: 7, realm: 'fr', lon: 3.28, lat: 48.20, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Sens', len: 4.2, westTowers: 2 }], produces: ['wein', 'getreide'], demands: ['salz', 'holz', 'eisen'],
    desc: 'Sitz des Erzbischofs, in dessen Schutz Thomas Becket im Exil lebte. Die Kathedrale ist die erste im neuen, hohen Stil.' },
  { id: 'clairvaux', name: 'Clairvaux', type: 'abtei', faction: 'kirche', clear: 7, realm: 'fr', lon: 4.78, lat: 48.15, produces: ['wolle', 'eisen'], demands: ['salz', 'wein', 'getreide'],
    desc: 'Die Abtei des heiligen Bernhard im Tal der Aube. Ihre Mönche betreiben Schmelzöfen und Schmieden in der ganzen Gegend.' },
  { id: 'dijon', name: 'Dijon', type: 'burg', faction: 'franken', clear: 8, realm: 'fr', lon: 5.04, lat: 47.32, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Burg der Herzöge von Burgund. Herzog Odo hat sein Erbe eben angetreten; sein Vater starb vor Akkon.' },
  { id: 'citeaux', name: 'Cîteaux', type: 'abtei', faction: 'kirche', clear: 6, realm: 'fr', lon: 5.10, lat: 47.13, produces: ['wein', 'wolle'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Das Mutterkloster der Zisterzienser, im Sumpf gegründet. Die weißen Mönche roden, pflanzen Reben und schweigen.' },
  { id: 'cluny', name: 'Cluny', type: 'abtei', faction: 'kirche', clear: 7, realm: 'fr', lon: 4.66, lat: 46.43, landmarks: [{ kind: 'kathedrale', name: 'Abteikirche von Cluny', len: 5.0, westTowers: 2, central: 'turm' }], produces: ['wein', 'wolle', 'getreide'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Die größte Kirche der Christenheit. Der Abt von Cluny gebietet über tausend Klöster.' },
  { id: 'clermont', name: 'Clermont', type: 'stadt', cityR: 12, faction: 'gilde', clear: 8, realm: 'fr', lon: 3.08, lat: 45.78, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Clermont', len: 3.8, westTowers: 2 }], produces: ['wolle', 'felle', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Hier rief Papst Urban vor hundert Jahren zum ersten Kreuzzug. Über der Stadt erhebt sich der Puy de Dôme.' },
  { id: 'lepuy', name: 'Le Puy', type: 'abtei', faction: 'kirche', clear: 7, realm: 'fr', lon: 3.88, lat: 45.04, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale auf dem Felsen', len: 3.6, central: 'turm', rock: true }], produces: ['wolle', 'felle'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Der Wallfahrtsort der schwarzen Madonna. Von hier ziehen die Pilger über die Berge nach Santiago.' },
  { id: 'aurillac', name: 'Aurillac', type: 'abtei', faction: 'kirche', clear: 6, realm: 'fr', lon: 2.44, lat: 44.93, produces: ['fleisch', 'felle', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Abtei des heiligen Gerald am Fuß des Cantal. Hier lernte der gelehrte Gerbert, der später Papst wurde.' },
  { id: 'beauvais', name: 'Beauvais', type: 'abtei', faction: 'kirche', clear: 7, realm: 'fr', lon: 2.08, lat: 49.43, produces: ['wolle', 'getreide'], demands: ['salz', 'eisen', 'wein'],
    desc: 'Bischof Philipp von Dreux zieht selbst in den Krieg. Weil ein Geistlicher kein Blut vergießen darf, schlägt er mit einer Keule zu.' },
  // ---------------- Bretagne
  { id: 'nantes', name: 'Nantes', type: 'stadt', cityR: 13, faction: 'gilde', clear: 8, realm: 'fr', lon: -1.55, lat: 47.22, port: true, produces: ['salz', 'wein', 'getreide'], demands: ['wolle', 'eisen', 'holz'],
    desc: 'Die Herzogsstadt an der Loiremündung. Hier lädt man das Salz der Bucht von Bourgneuf auf Schiffe nach England und Flandern.' },
  { id: 'vannes', name: 'Vannes', type: 'markt', faction: 'gilde', clear: 7, realm: 'fr', lon: -2.76, lat: 47.66, port: true, produces: ['salz', 'fleisch'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Die alte Stadt am Golf von Morbihan, wo einst die Veneter mit ihren Schiffen Caesar trotzten.' },
  { id: 'quimper', name: 'Quimper', type: 'abtei', faction: 'kirche', clear: 6, realm: 'fr', lon: -4.10, lat: 48.00, produces: ['fleisch', 'wolle'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die Bischofsstadt der Cornouaille. Man spricht Bretonisch, und die Spielleute singen von König Gradlon und der versunkenen Stadt Ys.' },
  { id: 'brest', name: 'Brest', type: 'dorf', faction: 'gilde', clear: 6, realm: 'fr', lon: -4.49, lat: 48.39, port: true, produces: ['fleisch', 'salz'], demands: ['getreide', 'wein', 'holz'],
    desc: 'Ein Hafen mit Burg am Ende der Welt, im Land Léon. Die Strandräuber der Küste holen sich, was die Stürme bringen.' },
  { id: 'fougeres', name: 'Fougères', type: 'burg', faction: 'franken', clear: 7, realm: 'fr', lon: -1.20, lat: 48.35, produces: ['holz', 'eisen'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Die Grenzburg der Bretagne im Sumpftal des Nançon. Ihre Herren haben sich schon mehrmals gegen die Plantagenets erhoben.' },
  { id: 'stmalo', name: 'Saint-Malo', type: 'dorf', faction: 'gilde', clear: 6, realm: 'fr', lon: -2.00, lat: 48.64, port: true, produces: ['fleisch', 'salz'], demands: ['getreide', 'wein', 'holz'],
    desc: 'Das Inselstädtchen des Bischofs auf dem Felsen vor der Rance. Seine Seeleute fahren bis nach Irland.' },
  { id: 'carnac', name: 'Steinreihen von Carnac', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'fr', lon: -3.08, lat: 47.60, produces: [], demands: [],
    desc: 'Tausende Steine stehen hier in langen Reihen. Man sagt, es sei ein heidnisches Heer, das der heilige Cornelius in Stein verwandelt hat.' },
  // ---------------- Anjou, Maine, Touraine, Poitou, Aquitanien und Gascogne (König Richards Erbe)
  { id: 'lemans', name: 'Le Mans', type: 'stadt', cityR: 12, faction: 'normannen', clear: 8, realm: 'aq', lon: 0.20, lat: 48.00, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale Saint-Julien', len: 4.0, westTowers: 2, central: 'turm' }], produces: ['wolle', 'getreide', 'eisen'], demands: ['wein', 'salz', 'holz'],
    desc: 'Die Hauptstadt des Maine und Geburtsort König Heinrichs. Sie brannte, als Richard und Philipp den alten König von hier vertrieben.' },
  { id: 'angers', name: 'Angers', type: 'burg', faction: 'normannen', clear: 8, realm: 'aq', lon: -0.55, lat: 47.47, castleLevel: 3, produces: ['wein', 'stein', 'getreide'], demands: ['eisen', 'salz', 'wolle'],
    desc: 'Die Stammburg der Grafen von Anjou, nach denen die Könige Englands Angeviner heißen. Aus dem Schiefer ringsum deckt man die Dächer.' },
  { id: 'fontevraud', name: 'Abtei Fontevraud', type: 'abtei', faction: 'kirche', clear: 7, realm: 'aq', lon: 0.05, lat: 47.18, landmarks: [{ kind: 'kathedrale', name: 'Abteikirche von Fontevraud', len: 3.8, central: 'turm' }], produces: ['wein', 'getreide'], demands: ['salz', 'holz', 'eisen'],
    desc: 'Hier liegt König Heinrich begraben, und die alte Königin Eleonore hat sich hierher zurückgezogen. Eine Äbtissin gebietet über Nonnen und Mönche.' },
  { id: 'chinon', name: 'Chinon', type: 'burg', faction: 'normannen', clear: 7, realm: 'aq', lon: 0.24, lat: 47.17, castleLevel: 3, produces: ['wein', 'holz'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Lieblingsburg der Plantagenets hoch über der Vienne. Hier starb König Heinrich, und hier liegt der Schatz des Reiches.' },
  { id: 'tours', name: 'Tours', type: 'stadt', cityR: 13, faction: 'gilde', clear: 8, realm: 'aq', lon: 0.69, lat: 47.39, landmarks: [{ kind: 'kathedrale', name: 'Basilika des heiligen Martin', len: 4.4, westTowers: 2, central: 'turm' }], produces: ['wein', 'wolle', 'salz'], demands: ['getreide', 'eisen', 'holz', 'fleisch'],
    desc: 'Die Stadt des heiligen Martin, zu dessen Grab Pilger aus ganz Europa kommen. Ihre Münze, der Turnose, gilt überall.' },
  { id: 'loches', name: 'Loches', type: 'burg', faction: 'franken', clear: 7, realm: 'aq', lon: 0.99, lat: 47.13, castleLevel: 3, produces: ['stein', 'holz'], demands: ['getreide', 'wein', 'fleisch'],
    desc: 'Der gewaltige Donjon über der Indre. König Philipp hat ihn sich genommen, während Richard gefangen saß, und Richard schwört, ihn zurückzuholen.' },
  { id: 'poitiers', name: 'Poitiers', type: 'stadt', cityR: 13, faction: 'normannen', clear: 8, realm: 'aq', lon: 0.34, lat: 46.58, landmarks: [{ kind: 'kathedrale', name: 'Notre-Dame-la-Grande', len: 3.8, westTowers: 2 }], produces: ['wein', 'getreide', 'wolle'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Die Hauptstadt des Poitou und Hof der Königin Eleonore. Troubadoure sangen hier von der höfischen Liebe.' },
  { id: 'niort', name: 'Niort', type: 'burg', faction: 'normannen', clear: 7, realm: 'aq', lon: -0.46, lat: 46.32, castleLevel: 3, produces: ['felle', 'wolle'], demands: ['wein', 'getreide', 'salz'],
    desc: 'König Heinrich und Richard bauten über der Sèvre einen doppelten Donjon. Die Gerber der Stadt verarbeiten die Felle des Poitou.' },
  { id: 'melle', name: 'Silbergruben von Melle', type: 'mine', ore: 'silber', faction: 'normannen', clear: 4, realm: 'aq', lon: -0.14, lat: 46.22, produces: ['silber', 'blei'], demands: ['getreide', 'wein', 'holz'],
    desc: 'Die alten Silberstollen, aus deren Erz schon die Karolinger ihre Pfennige schlugen.' },
  { id: 'larochelle', name: 'La Rochelle', type: 'markt', faction: 'gilde', clear: 7, realm: 'aq', lon: -1.15, lat: 46.16, port: true, landmarks: [{ kind: 'tower', name: 'Hafenturm' }], produces: ['salz', 'wein'], demands: ['wolle', 'getreide', 'holz', 'eisen'],
    desc: 'Der junge Hafen des Poitou. Weinschiffe nach England und Flandern laufen hier aus, und die Templer haben ein großes Haus.' },
  { id: 'taillebourg', name: 'Taillebourg', type: 'burg', faction: 'franken', clear: 7, realm: 'aq', lon: -0.64, lat: 45.84, produces: ['wein', 'salz'], demands: ['eisen', 'getreide', 'fleisch'],
    desc: 'Die Felsenburg der Herren von Rancon an der Charente. Richard nahm sie vor fünfzehn Jahren im Sturm, doch ihre Herren sind ihm nicht grün.' },
  { id: 'angouleme', name: 'Angoulême', type: 'burg', faction: 'franken', clear: 7, realm: 'aq', lon: 0.15, lat: 45.65, produces: ['getreide', 'wein', 'eisen'], demands: ['salz', 'wolle', 'fleisch'],
    desc: 'Die Grafen Taillefer von Angoulême haben sich oft gegen Richard erhoben und schielen nach Paris.' },
  { id: 'limoges', name: 'Limoges', type: 'stadt', cityR: 12, faction: 'gilde', clear: 8, realm: 'aq', lon: 1.26, lat: 45.83, landmarks: [{ kind: 'kathedrale', name: 'Abtei Saint-Martial', len: 4.0, central: 'turm' }], produces: ['wolle', 'felle', 'holz'], demands: ['wein', 'salz', 'getreide', 'silber'],
    desc: 'Die Stadt des heiligen Martial, berühmt für ihre Goldschmiede und ihr blaues Email. Der Vizegraf ist ein unruhiger Vasall Richards.' },
  { id: 'perigueux', name: 'Périgueux', type: 'markt', faction: 'gilde', clear: 7, realm: 'aq', lon: 0.72, lat: 45.18, produces: ['eisen', 'holz', 'wein'], demands: ['salz', 'getreide', 'wolle'],
    desc: 'Die Stadt mit der Kirche der fünf Kuppeln. In den Wäldern des Périgord schmelzen Köhler Eisen.' },
  { id: 'rocamadour', name: 'Heiligtum von Rocamadour', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'aq', lon: 1.62, lat: 44.80, produces: [], demands: [],
    desc: 'Kapellen und Pilgerherbergen kleben am Felsen über der Alzou. Hier fand man den unversehrten Leib des heiligen Amadour.' },
  { id: 'cahors', name: 'Cahors', type: 'markt', faction: 'gilde', clear: 7, realm: 'aq', lon: 1.44, lat: 44.45, produces: ['wein', 'wolle'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Richard nahm die Stadt am Lot vor sechs Jahren dem Grafen von Toulouse. Die Geldwechsler von Cahors leihen bis nach London.' },
  { id: 'blaye', name: 'Blaye', type: 'burg', faction: 'normannen', clear: 7, realm: 'aq', lon: -0.66, lat: 45.13, produces: ['wein', 'salz'], demands: ['getreide', 'eisen', 'wolle'],
    desc: 'Die Burg über der Gironde gehörte Jaufré Rudel, dem Troubadour, der eine ferne Prinzessin in Tripolis liebte und in ihren Armen starb.' },
  { id: 'bordeaux', name: 'Bordeaux', type: 'stadt', cityR: 15, faction: 'normannen', clear: 8, realm: 'aq', lon: -0.57, lat: 44.84, port: true, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale Saint-André', len: 4.2, westTowers: 2 }], produces: ['wein', 'salz', 'holz'], demands: ['wolle', 'getreide', 'zinn', 'eisen', 'fleisch'],
    desc: 'Die Hauptstadt der Gascogne an der Garonne. Jedes Jahr segeln von hier die Weinflotten nach England.' },
  { id: 'agen', name: 'Agen', type: 'markt', faction: 'gilde', clear: 7, realm: 'aq', lon: 0.62, lat: 44.20, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Marktstadt an der Garonne zwischen Bordeaux und Toulouse. Um das Agenais streiten Richard und der Graf von Toulouse.' },
  { id: 'bayonne', name: 'Bayonne', type: 'markt', faction: 'gilde', clear: 7, realm: 'aq', lon: -1.47, lat: 43.49, port: true, produces: ['fleisch', 'salz', 'holz'], demands: ['getreide', 'wein', 'wolle'],
    desc: 'Basken und Gascogner treiben hier Handel. Ihre Walfänger jagen draußen in der Biskaya den großen Fisch.' },
  { id: 'dax', name: 'Dax', type: 'dorf', faction: 'gilde', clear: 6, realm: 'aq', lon: -1.05, lat: 43.71, produces: ['salz', 'fleisch'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Das Städtchen der heißen Quellen am Adour. Kranke kommen von weit her, um im warmen Schlamm zu baden.' },
  { id: 'stjean', name: 'Saint-Jean-Pied-de-Port', type: 'dorf', faction: 'normannen', clear: 6, realm: 'aq', lon: -1.24, lat: 43.16, produces: ['fleisch', 'felle'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Das letzte Städtchen vor dem Pass von Roncesvalles, wo Roland fiel. Die Pilger rasten hier vor dem Weg über die Berge nach Santiago.' },
  { id: 'routiers', name: 'Lager der Routiers im Limousin', type: 'lager', faction: 'waldleute', clear: 3, realm: 'aq', lon: 1.60, lat: 45.45, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Söldner ohne Herrn hausen hier im Wald und plündern, wen sie können. Man nennt sie Brabanzonen oder Cottereaux.' },
  { id: 'landes', name: 'Lager in den Landes', type: 'lager', faction: 'waldleute', clear: 3, realm: 'aq', lon: -0.90, lat: 44.30, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Harzsammler und Geächtete leben versteckt in den endlosen Kiefernwäldern der Landes.' },
  // ---------------- Toulouse, Languedoc, Roussillon, Provence
  { id: 'toulouse', name: 'Toulouse', type: 'stadt', cityR: 16, faction: 'franken', clear: 9, realm: 'ok', lon: 1.44, lat: 43.60, landmarks: [{ kind: 'kathedrale', name: 'Basilika Saint-Sernin', len: 4.6, central: 'turm' }], produces: ['getreide', 'wein', 'wolle'], demands: ['salz', 'eisen', 'holz', 'felle', 'silber'],
    desc: 'Die Stadt des Grafen Raimund, Herrn des halben Südens. Die Konsuln sind stolz und reich, und die Prediger der „guten Christen“ finden viele Zuhörer.' },
  { id: 'carcassonne', name: 'Carcassonne', type: 'burg', faction: 'franken', clear: 8, realm: 'ok', lon: 2.35, lat: 43.21, castleLevel: 3, produces: ['wolle', 'wein', 'stein'], demands: ['getreide', 'eisen', 'salz'],
    desc: 'Die Stadt mit dem doppelten Mauerring der Vizegrafen Trencavel. Sie schützen die Katharer, zum Ärger des Papstes.' },
  { id: 'beziers', name: 'Béziers', type: 'markt', faction: 'gilde', clear: 7, realm: 'ok', lon: 3.22, lat: 43.34, produces: ['wein', 'getreide'], demands: ['salz', 'wolle', 'eisen'],
    desc: 'Die Weinstadt auf dem Hügel über dem Orb. Vor bald dreißig Jahren erschlugen die Bürger ihren Vizegrafen in der Kirche.' },
  { id: 'narbonne', name: 'Narbonne', type: 'markt', faction: 'gilde', clear: 7, realm: 'ok', lon: 3.00, lat: 43.18, produces: ['salz', 'wein'], demands: ['getreide', 'wolle', 'eisen'],
    desc: 'Die alte Römerstadt der Vizegräfin Ermengarde, die seit fünfzig Jahren klug regiert und Troubadoure an ihrem Hof hält.' },
  { id: 'albi', name: 'Albi', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ok', lon: 2.15, lat: 43.93, produces: ['wein', 'wolle'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die Bischofsstadt am Tarn gab den Ketzern ihren Namen: Albigenser nennt man im Norden die „guten Christen“.' },
  { id: 'foix', name: 'Foix', type: 'burg', faction: 'franken', clear: 7, realm: 'ok', lon: 1.61, lat: 42.97, produces: ['eisen', 'felle'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Die Felsenburg der Grafen von Foix am Fuß der Pyrenäen. Der Graf duldet die Prediger der Katharer in seinem Land.' },
  { id: 'rancie', name: 'Eisengruben von Rancié', type: 'mine', ore: 'eisen', faction: 'franken', clear: 4, realm: 'ok', lon: 1.45, lat: 42.80, produces: ['eisen'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Die Bergleute des Vicdessos graben das beste Eisen der Pyrenäen aus dem Berg.' },
  { id: 'montpellier', name: 'Montpellier', type: 'stadt', cityR: 12, faction: 'gilde', clear: 8, realm: 'ok', lon: 3.88, lat: 43.61, produces: ['salz', 'wein'], demands: ['wolle', 'getreide', 'eisen', 'felle'],
    desc: 'Die Stadt der Herren Wilhelm wächst schnell. Ärzte lehren hier die Heilkunst der Araber und Juden.' },
  { id: 'nimes', name: 'Nîmes', type: 'markt', faction: 'gilde', clear: 7, realm: 'ok', lon: 4.36, lat: 43.84, produces: ['wolle', 'wein'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'In der alten römischen Arena wohnen heute die Ritter der Stadt, ein ganzes Dorf in einem steinernen Rund.' },
  { id: 'perpignan', name: 'Perpignan', type: 'markt', faction: 'gilde', clear: 7, realm: 'ok', lon: 2.90, lat: 42.70, produces: ['wein', 'wolle', 'salz'], demands: ['eisen', 'getreide', 'holz'],
    desc: 'Der Hauptort des Roussillon gehört dem König von Aragón. Katalanische Kaufleute bringen Waren übers Meer.' },
  { id: 'arles', name: 'Arles', type: 'stadt', cityR: 12, faction: 'gilde', clear: 8, realm: 'ok', lon: 4.63, lat: 43.68, landmarks: [{ kind: 'kathedrale', name: 'Saint-Trophime', len: 3.8, central: 'turm' }], produces: ['salz', 'wolle', 'getreide'], demands: ['wein', 'eisen', 'holz'],
    desc: 'Die alte Römerstadt an der Rhône. Vor sechzehn Jahren ließ sich Kaiser Friedrich hier zum König von Arelat krönen.' },
  { id: 'lesbaux', name: 'Les Baux', type: 'burg', faction: 'franken', clear: 7, realm: 'ok', lon: 4.80, lat: 43.74, produces: ['stein', 'wein'], demands: ['getreide', 'eisen', 'salz'],
    desc: 'Das Adlernest der Herren von Baux auf einem kahlen Felsen. Sie führen den Stern der Heiligen Drei Könige im Wappen und beugen sich keinem Grafen.' },
  { id: 'avignon', name: 'Avignon', type: 'markt', faction: 'gilde', clear: 7, realm: 'ok', lon: 4.81, lat: 43.95, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die junge Brücke des heiligen Bénézet überspannt hier die Rhône, die einzige zwischen Lyon und dem Meer.' },
  { id: 'marseille', name: 'Marseille', type: 'stadt', cityR: 14, faction: 'gilde', clear: 8, realm: 'ok', lon: 5.37, lat: 43.30, port: true, produces: ['salz', 'wein'], demands: ['wolle', 'getreide', 'holz', 'felle', 'zinn'],
    desc: 'Der alte Hafen der Griechen. Vor vier Jahren sammelte sich hier Richards Kreuzfahrerflotte; heute laden die Schiffe für Akkon und Alexandria.' },
  { id: 'saintebaume', name: 'Grotte der Sainte-Baume', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'ok', lon: 5.75, lat: 43.33, produces: [], demands: [],
    desc: 'In dieser Höhle hoch im Kalkfelsen soll Maria Magdalena dreißig Jahre lang gebüßt haben.' },
  { id: 'vaucluse', name: 'Quelle von Vaucluse', type: 'einsiedelei', feature: 'quelle', faction: 'kirche', clear: 3, realm: 'ok', lon: 5.13, lat: 43.92, produces: [], demands: [],
    desc: 'Unter einer Felswand bricht ein ganzer Fluss aus der Erde, tiefer, als je ein Seil gereicht hat.' },
  { id: 'frejus', name: 'Fréjus', type: 'dorf', faction: 'gilde', clear: 6, realm: 'ok', lon: 6.74, lat: 43.43, port: true, produces: ['fleisch', 'holz', 'salz'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Die alte Römerstadt verlandet: Der Hafen, in dem einst Kriegsgaleeren lagen, ist heute ein Sumpf.' },
  { id: 'nizza', name: 'Nizza', type: 'markt', faction: 'gilde', clear: 7, realm: 'ok', lon: 7.27, lat: 43.70, port: true, produces: ['salz', 'wein', 'fleisch'], demands: ['getreide', 'wolle', 'eisen'],
    desc: 'Ein Hafen der Grafen der Provence zwischen den Bergen und dem Meer. Galeeren aus Genua und Pisa legen hier an.' },
  { id: 'conques', name: 'Abtei Conques', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ok', lon: 2.40, lat: 44.60, landmarks: [{ kind: 'kathedrale', name: 'Abteikirche Sainte-Foy', len: 3.6, westTowers: 2, central: 'turm' }], produces: ['wolle', 'felle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Im engen Tal hütet die Abtei den goldenen Schrein der heiligen Fides. Die Pilger nach Santiago machen hier Rast.' },
  { id: 'cevennen', name: 'Lager in den Cevennen', type: 'lager', faction: 'waldleute', clear: 3, realm: 'ok', lon: 3.75, lat: 44.20, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'In den Kastanienwäldern der Cevennen verstecken sich Geächtete, Schmuggler und Ketzer auf der Flucht.' },
  // ---------------- Korsika (die Pisaner beherrschen die Insel, Genua neidet sie ihnen)
  { id: 'mariana', name: 'Mariana', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ko', lon: 9.45, lat: 42.55, landmarks: [{ kind: 'kathedrale', name: 'La Canonica', len: 3.4 }], produces: ['wein', 'fleisch'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Kathedrale der Pisaner in der Ebene am Golo, gebaut aus den Steinen einer alten Römerstadt.' },
  { id: 'calvi', name: 'Calvi', type: 'dorf', faction: 'gilde', clear: 6, realm: 'ko', lon: 8.76, lat: 42.55, port: true, produces: ['fleisch', 'felle'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Ein kleiner Hafen an der Westküste. Hirten bringen Käse und Felle aus den Bergen herunter.' },
  { id: 'bonifacio', name: 'Bonifacio', type: 'dorf', faction: 'gilde', clear: 6, realm: 'ko', lon: 9.16, lat: 41.40, port: true, produces: ['fleisch', 'salz'], demands: ['getreide', 'wein', 'holz'],
    desc: 'Ein Felsennest über der Meerenge nach Sardinien. Die Genuesen hätten es gern, die Pisaner wollen es behalten.' },
  // ---------------- Reichsland: Lyon, Dauphiné, Freigrafschaft, Lothringen, Elsass (Kaiser Heinrich VI.)
  { id: 'lyon', name: 'Lyon', type: 'stadt', cityR: 15, faction: 'gilde', clear: 9, realm: 'rh', lon: 4.83, lat: 45.76, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale Saint-Jean (im Bau)', len: 4.2, westTowers: 2, scaffold: true, unfinished: true }], produces: ['wein', 'wolle', 'getreide'], demands: ['salz', 'eisen', 'felle', 'holz'],
    desc: 'Die Stadt an Rhône und Saône gehört dem Erzbischof und, auf dem Pergament, dem Kaiser. Die Anhänger des Kaufmanns Waldes predigen hier Armut, ohne Erlaubnis der Kirche.' },
  { id: 'vienne', name: 'Vienne', type: 'abtei', faction: 'kirche', clear: 6, realm: 'rh', lon: 4.87, lat: 45.52, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Der Erzbischof von Vienne nennt sich Primas der Primasse. Mitten in der Stadt steht ein Tempel aus der Römerzeit.' },
  { id: 'grenoble', name: 'Grenoble', type: 'markt', faction: 'gilde', clear: 7, realm: 'rh', lon: 5.72, lat: 45.19, produces: ['holz', 'felle', 'eisen'], demands: ['salz', 'wein', 'getreide'],
    desc: 'Die Stadt des Dauphins zwischen den Bergen an der Isère. Im Sommer ziehen die Hirten mit ihren Herden in die Alpen.' },
  { id: 'chartreuse', name: 'Große Kartause', type: 'einsiedelei', feature: 'eibe', faction: 'kirche', clear: 3, realm: 'rh', lon: 5.80, lat: 45.34, produces: [], demands: [],
    desc: 'In der Wildnis der Berge lebt jeder Kartäuser für sich in seiner Zelle und schweigt. Der heilige Bruno gründete sie vor hundert Jahren.' },
  { id: 'besancon', name: 'Besançon', type: 'abtei', faction: 'kirche', clear: 7, realm: 'rh', lon: 6.02, lat: 47.24, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale Saint-Jean', len: 3.8, central: 'turm' }], produces: ['salz', 'holz', 'wolle'], demands: ['wein', 'getreide', 'eisen'],
    desc: 'Der Erzbischof herrscht in der Schleife des Doubs. Hier hielt Kaiser Friedrich Hof, und die Salzsieder von Salins füllen seine Kasse.' },
  { id: 'salins', name: 'Salinen von Salins', type: 'mine', ore: 'salz', faction: 'gilde', clear: 4, realm: 'rh', lon: 5.88, lat: 46.94, produces: ['salz', 'holz'], demands: ['getreide', 'wein', 'fleisch'],
    desc: 'Aus tiefen Brunnen schöpfen die Sieder Sole und kochen sie über Holzfeuern zu Salz. Ganze Wälder gehen dafür in Rauch auf.' },
  { id: 'metz', name: 'Metz', type: 'stadt', cityR: 13, faction: 'gilde', clear: 8, realm: 'rh', lon: 6.18, lat: 49.12, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale Saint-Étienne', len: 4.0, westTowers: 2 }], produces: ['wein', 'salz', 'getreide'], demands: ['wolle', 'eisen', 'holz'],
    desc: 'Die reiche Bischofsstadt an der Mosel regieren in Wahrheit ihre Schöffen. Das Salz kommt aus den Quellen an der Seille.' },
  { id: 'verdun', name: 'Verdun', type: 'abtei', faction: 'kirche', clear: 6, realm: 'rh', lon: 5.38, lat: 49.16, produces: ['getreide', 'holz'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Bischofsstadt an der Maas, in der vor dreihundertfünfzig Jahren das Reich Karls des Großen geteilt wurde.' },
  { id: 'nancy', name: 'Nancy', type: 'markt', faction: 'gilde', clear: 7, realm: 'rh', lon: 6.18, lat: 48.69, produces: ['salz', 'holz'], demands: ['wein', 'getreide', 'eisen'],
    desc: 'Die junge Residenz der Herzöge von Lothringen, zwischen Wäldern und Salzquellen.' },
  { id: 'strassburg', name: 'Straßburg', type: 'stadt', cityR: 14, faction: 'gilde', clear: 8, realm: 'rh', lon: 7.75, lat: 48.58, landmarks: [{ kind: 'kathedrale', name: 'Münster (im Bau)', len: 4.4, westTowers: 2, scaffold: true, unfinished: true }], produces: ['wein', 'getreide', 'holz'], demands: ['salz', 'wolle', 'eisen', 'felle'],
    desc: 'Die Stadt des Bischofs am Rhein. Nach dem großen Brand baut man ein neues Münster, und die Weine des Elsass gehen rheinabwärts bis nach Köln.' },
  { id: 'colmar', name: 'Colmar', type: 'markt', faction: 'gilde', clear: 7, realm: 'rh', lon: 7.36, lat: 48.08, produces: ['wein'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Ein Marktflecken zwischen den Weinbergen der Vogesen und dem Rhein, auf Königsgut des Kaisers.' },
  { id: 'odilienberg', name: 'Quelle auf dem Odilienberg', type: 'einsiedelei', feature: 'quelle', faction: 'kirche', clear: 3, realm: 'rh', lon: 7.40, lat: 48.44, produces: [], demands: [],
    desc: 'Auf dem Berg über dem Elsass beten Pilger an der Quelle der heiligen Odilia, die Blinden das Augenlicht wiedergibt.' },
  // ---------------- Das Reich: Norden (Welfen, Hansestädte im Werden, Erzbischöfe)
  { id: 'hamburg', name: 'Hamburg', type: 'stadt', cityR: 12, faction: 'gilde', clear: 8, realm: 'de', lon: 9.99, lat: 53.55, port: true, produces: ['bier', 'fleisch', 'salz'], demands: ['wolle', 'getreide', 'wein', 'eisen'],
    desc: 'Die Stadt an der Elbe brauht Bier für den ganzen Norden. Ihre Kaufleute fahren nach Flandern, London und über Land nach Lübeck.' },
  { id: 'luebeck', name: 'Lübeck', type: 'stadt', cityR: 13, faction: 'gilde', clear: 8, realm: 'de', lon: 10.69, lat: 53.87, port: true, landmarks: [{ kind: 'kathedrale', name: 'Dom des Löwen', len: 4.0, westTowers: 2 }], produces: ['pelze', 'wachs', 'salz', 'bernstein'], demands: ['wolle', 'zinn', 'blei', 'wein', 'silber'],
    desc: 'Die junge Stadt der deutschen Kaufleute an der Trave, gegründet von Heinrich dem Löwen. Ihre Koggen fahren bis Gotland und Nowgorod und bringen Pelze, Wachs und Lüneburger Salz.' },
  { id: 'bremen', name: 'Bremen', type: 'stadt', cityR: 12, faction: 'gilde', clear: 8, realm: 'de', lon: 8.80, lat: 53.08, port: true, produces: ['bier', 'getreide', 'fleisch'], demands: ['wein', 'wolle', 'eisen', 'salz'],
    desc: 'Die Stadt des Erzbischofs an der Weser. Von hier zogen die Missionare in den Norden, heute ziehen die Kaufleute.' },
  { id: 'braunschweig', name: 'Braunschweig', type: 'burg', faction: 'welfen', clear: 8, realm: 'de', lon: 10.52, lat: 52.26, castleLevel: 3, produces: ['getreide', 'eisen'], demands: ['wein', 'salz', 'wolle'],
    desc: 'Die Burg Dankwarderode Heinrichs des Löwen. Vor ihr steht der bronzene Löwe, den er gießen ließ, und Heinrich ist der Schwager König Richards.' },
  { id: 'lueneburg', name: 'Lüneburg', type: 'markt', faction: 'welfen', clear: 7, realm: 'de', lon: 10.41, lat: 53.25, produces: ['salz'], demands: ['holz', 'getreide', 'wein'],
    desc: 'Die Salzstadt der Welfen. Die Sole kocht in hunderten Pfannen, und die Wälder der Heide gehen dafür in Rauch auf.' },
  { id: 'schwerin', name: 'Schwerin', type: 'burg', faction: 'welfen', clear: 7, realm: 'de', lon: 11.41, lat: 53.63, produces: ['fleisch', 'holz'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die Inselburg im See, die Heinrich der Löwe den Obotriten nahm. Die Grafen von Schwerin halten zu ihm.' },
  { id: 'brandenburg', name: 'Brandenburg', type: 'burg', faction: 'kaiser', clear: 7, realm: 'de', lon: 12.56, lat: 52.41, produces: ['holz', 'felle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die Burg der Markgrafen an der Havel, an der Grenze zu den Slawen. Siedler aus Flandern und Sachsen roden hier die Wälder.' },
  { id: 'stettin', name: 'Stettin', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 14.55, lat: 53.43, produces: ['getreide', 'fleisch', 'bernstein'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Handelsplatz der Pommern an der Oder. Seit ein paar Jahren schuldet ihr Herzog dem König von Dänemark die Treue.' },
  { id: 'magdeburg', name: 'Magdeburg', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 11.63, lat: 52.13, landmarks: [{ kind: 'kathedrale', name: 'Dom von Magdeburg', len: 4.2, westTowers: 2 }], produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt Kaiser Ottos an der Elbe, in deren Dom er begraben liegt. Der Erzbischof gebietet bis weit in das Land der Slawen.' },
  { id: 'halle', name: 'Salinen von Halle', type: 'mine', ore: 'salz', faction: 'kirche', clear: 4, realm: 'de', lon: 11.97, lat: 51.48, produces: ['salz', 'holz'], demands: ['getreide', 'bier', 'fleisch'],
    desc: 'An der Saale schöpfen die Halloren die Sole aus tiefen Brunnen und sieden sie zu weißem Salz.' },
  { id: 'goslar', name: 'Goslar', type: 'burg', faction: 'kaiser', clear: 8, realm: 'de', lon: 10.43, lat: 51.91, castleLevel: 3, produces: ['silber', 'blei', 'eisen'], demands: ['getreide', 'wein', 'holz'],
    desc: 'Die Kaiserpfalz am Fuß des Harzes. Das Silber aus dem Rammelsberg hat die Kaiser reich gemacht.' },
  { id: 'rammelsberg', name: 'Silbergruben am Rammelsberg', type: 'mine', ore: 'silber', faction: 'kaiser', clear: 4, realm: 'de', lon: 10.40, lat: 51.86, produces: ['silber', 'blei'], demands: ['getreide', 'bier', 'holz'],
    desc: 'Seit zweihundert Jahren graben die Bergleute hier Silber, Blei und Kupfer aus dem Berg. Ein Ritter fand das Erz, als sein Pferd mit dem Huf scharrte, erzählt man.' },
  { id: 'hildesheim', name: 'Hildesheim', type: 'abtei', faction: 'kirche', clear: 6, realm: 'de', lon: 9.95, lat: 52.15, produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Bischofsstadt mit den bronzenen Türen Bischof Bernwards. Am Dom blüht ein Rosenstock, so alt wie das Bistum.' },
  { id: 'corvey', name: 'Corvey', type: 'abtei', faction: 'kirche', clear: 6, realm: 'de', lon: 9.41, lat: 51.78, produces: ['wolle', 'getreide'], demands: ['salz', 'eisen', 'wein'],
    desc: 'Die alte Reichsabtei an der Weser. Ihre Mönche schrieben die Taten der Sachsenkaiser auf.' },
  { id: 'externsteine', name: 'Externsteine', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'de', lon: 8.92, lat: 51.87, produces: [], demands: [],
    desc: 'Fünf gewaltige Felsen ragen aus dem Wald des Teutoburger Landes. Mönche haben eine Kreuzabnahme in den Stein gehauen.' },
  { id: 'huenengraeber', name: 'Hünengräber an der Hunte', type: 'einsiedelei', feature: 'grab', faction: 'kirche', clear: 3, realm: 'de', lon: 8.43, lat: 52.90, produces: [], demands: [],
    desc: 'Steinkammern aus Findlingen, so groß, dass nur Riesen sie gebaut haben können, sagen die Bauern.' },
  { id: 'muenster', name: 'Münster', type: 'abtei', faction: 'kirche', clear: 6, realm: 'de', lon: 7.63, lat: 51.96, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Bischofsstadt im Münsterland, um das Kloster gewachsen, das ihr den Namen gab.' },
  { id: 'soest', name: 'Soest', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 8.11, lat: 51.57, produces: ['salz', 'getreide'], demands: ['wein', 'wolle', 'eisen'],
    desc: 'Die reiche Kaufmannsstadt am Hellweg. Ihr Stadtrecht schreiben sich die jungen Städte an der Ostsee ab.' },
  { id: 'dortmund', name: 'Dortmund', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 7.47, lat: 51.51, produces: ['eisen', 'bier'], demands: ['wolle', 'wein', 'salz'],
    desc: 'Eine Reichsstadt am Hellweg. Ihre Kaufleute handeln mit London und haben dort ein eigenes Haus.' },
  // ---------------- Rhein und Mosel
  { id: 'koeln', name: 'Köln', type: 'stadt', cityR: 16, faction: 'gilde', clear: 9, realm: 'de', lon: 6.96, lat: 50.94, landmarks: [{ kind: 'kathedrale', name: 'Dom mit dem Dreikönigsschrein', len: 4.6, westTowers: 2, central: 'turm' }], produces: ['wein', 'eisen', 'wolle'], demands: ['wolle', 'zinn', 'getreide', 'blei'],
    desc: 'Die größte Stadt im Reich. Der Erzbischof hütet die Gebeine der Heiligen Drei Könige, und die Kölner Kaufleute haben in London ihre eigene Gildhalle.' },
  { id: 'aachen', name: 'Aachen', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 6.08, lat: 50.78, landmarks: [{ kind: 'kathedrale', name: 'Pfalzkapelle Karls des Großen', len: 3.4, central: 'turm' }], produces: ['wolle', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Kapelle Karls des Großen, in der die deutschen Könige gekrönt werden. Aus den heißen Quellen steigt Dampf.' },
  { id: 'drachenfels', name: 'Höhle am Drachenfels', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'de', lon: 7.21, lat: 50.67, produces: [], demands: [],
    desc: 'Hier über dem Rhein soll Siegfried den Drachen erschlagen und in seinem Blut gebadet haben.' },
  { id: 'siegerland', name: 'Eisengruben im Siegerland', type: 'mine', ore: 'eisen', faction: 'gilde', clear: 4, realm: 'de', lon: 8.02, lat: 50.87, produces: ['eisen', 'holz'], demands: ['getreide', 'bier', 'salz'],
    desc: 'In den Bergen an der Sieg rauchen die Rennöfen. Das Eisen geht rheinabwärts bis nach Köln.' },
  { id: 'trier', name: 'Trier', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 6.64, lat: 49.75, produces: ['wein', 'stein'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die alte Kaiserstadt der Römer an der Mosel. Das Schwarze Tor steht noch, und der Erzbischof wählt den König mit.' },
  { id: 'mainz', name: 'Mainz', type: 'stadt', cityR: 13, faction: 'gilde', clear: 8, realm: 'de', lon: 8.27, lat: 50.00, landmarks: [{ kind: 'kathedrale', name: 'Mainzer Dom', len: 4.4, westTowers: 2, central: 'turm' }], produces: ['wein', 'getreide'], demands: ['salz', 'wolle', 'eisen'],
    desc: 'Die Stadt des Erzbischofs, des ersten Fürsten im Reich. Auf dem großen Hoffest vor zehn Jahren wurden die Söhne des Kaisers zu Rittern geschlagen.' },
  { id: 'worms', name: 'Worms', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 8.36, lat: 49.63, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Hier schlossen Kaiser und Richard im letzten Sommer den Vertrag über das Lösegeld. Die Spielleute singen von den Nibelungen, die hier Hof hielten.' },
  { id: 'speyer', name: 'Speyer', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 8.43, lat: 49.32, landmarks: [{ kind: 'kathedrale', name: 'Kaiserdom', len: 4.8, westTowers: 2, central: 'turm' }], produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Im Kaiserdom liegen die salischen Kaiser begraben. Vor den Fürsten des Reiches verteidigte sich hier König Richard gegen alle Anklagen.' },
  { id: 'trifels', name: 'Burg Trifels', type: 'burg', faction: 'kaiser', clear: 8, realm: 'de', lon: 7.99, lat: 49.20, castleLevel: 3, produces: ['stein', 'holz'], demands: ['getreide', 'wein', 'fleisch'],
    desc: 'Die Reichsburg auf dem Felsen im Pfälzerwald. Hier liegen Krone und Reichsschatz, und hier saß König Richard gefangen.' },
  { id: 'frankfurt', name: 'Frankfurt', type: 'markt', faction: 'gilde', clear: 8, realm: 'de', lon: 8.68, lat: 50.11, produces: ['wein', 'getreide', 'wolle'], demands: ['salz', 'eisen', 'felle'],
    desc: 'Die Furt der Franken am Main mit einer Kaiserpfalz. Im Herbst kommen Kaufleute von überall zur Messe.' },
  { id: 'fulda', name: 'Fulda', type: 'abtei', faction: 'kirche', clear: 6, realm: 'de', lon: 9.68, lat: 50.55, produces: ['wolle', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die reiche Abtei am Grab des heiligen Bonifatius, der den Germanen das Evangelium brachte.' },
  { id: 'spessart', name: 'Lager im Spessart', type: 'lager', faction: 'waldleute', clear: 3, realm: 'de', lon: 9.40, lat: 50.02, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Im dunklen Wald zwischen Main und Kinzig hausen Räuber, Köhler und Leute, die man lieber nicht fragt, woher sie kommen.' },
  // ---------------- Thüringen, Sachsen, Franken
  { id: 'wartburg', name: 'Wartburg', type: 'burg', faction: 'kaiser', clear: 7, realm: 'de', lon: 10.31, lat: 50.97, produces: ['holz', 'fleisch'], demands: ['wein', 'getreide', 'salz'],
    desc: 'Die Burg der Landgrafen von Thüringen hoch über Eisenach. Landgraf Hermann holt Minnesänger an seinen Hof.' },
  { id: 'erfurt', name: 'Erfurt', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 11.03, lat: 50.98, produces: ['getreide', 'wolle'], demands: ['salz', 'eisen', 'wein'],
    desc: 'Die Stadt des Mainzer Erzbischofs in Thüringen. Aus dem Waid der Felder färbt man das Tuch blau.' },
  { id: 'leipzig', name: 'Leipzig', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 12.37, lat: 51.34, produces: ['getreide', 'felle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Ein Markt an der Kreuzung zweier großer Straßen. Der Markgraf hat ihm das Stadtrecht gegeben.' },
  { id: 'meissen', name: 'Meißen', type: 'burg', faction: 'kaiser', clear: 7, realm: 'de', lon: 13.47, lat: 51.16, produces: ['silber', 'getreide'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die Burg der Markgrafen auf dem Felsen über der Elbe. Das Silber aus Freiberg hat sie reich gemacht.' },
  { id: 'freiberg', name: 'Silbergruben von Freiberg', type: 'mine', ore: 'silber', faction: 'kaiser', clear: 4, realm: 'de', lon: 13.34, lat: 50.91, produces: ['silber', 'blei'], demands: ['getreide', 'bier', 'fleisch'],
    desc: 'Vor fünfundzwanzig Jahren fanden Fuhrleute hier Silbererz im Wagengeleis. Seitdem strömen Bergleute aus dem Harz herbei.' },
  { id: 'wuerzburg', name: 'Würzburg', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 9.93, lat: 49.79, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Stadt des Bischofs am Main, Herzog von Franken. Hier heiratete Kaiser Friedrich seine Beatrix.' },
  { id: 'bamberg', name: 'Bamberg', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 10.89, lat: 49.89, landmarks: [{ kind: 'kathedrale', name: 'Bamberger Dom', len: 4.2, westTowers: 2 }], produces: ['getreide', 'bier'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt Kaiser Heinrichs des Heiligen auf sieben Hügeln. Er liegt hier mit seiner Kunigunde begraben.' },
  { id: 'nuernberg', name: 'Nürnberg', type: 'burg', faction: 'kaiser', clear: 8, realm: 'de', lon: 11.08, lat: 49.45, produces: ['eisen', 'holz'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Die Kaiserburg auf dem Sandsteinfelsen. Die Burggrafen aus Zollern verwalten sie für den Staufer.' },
  // ---------------- Schwaben, Bayern, Österreich, Böhmen, Schweiz
  { id: 'hohenstaufen', name: 'Burg Hohenstaufen', type: 'burg', faction: 'kaiser', clear: 7, realm: 'de', lon: 9.71, lat: 48.74, produces: ['getreide', 'holz'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die Stammburg der Staufer auf ihrem kegelförmigen Berg. Von hier stammt das Kaiserhaus.' },
  { id: 'ulm', name: 'Ulm', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 9.99, lat: 48.40, produces: ['wolle', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine staufische Stadt an der Donau. Ihre Weber machen Barchent aus Flachs und Baumwolle.' },
  { id: 'augsburg', name: 'Augsburg', type: 'stadt', cityR: 12, faction: 'gilde', clear: 8, realm: 'de', lon: 10.90, lat: 48.37, produces: ['wolle', 'eisen'], demands: ['salz', 'wein', 'getreide'],
    desc: 'Die alte Römerstadt am Lech. Auf dem Lechfeld davor schlug Otto der Große vor über zweihundert Jahren die Ungarn.' },
  { id: 'muenchen', name: 'München', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 11.58, lat: 48.14, produces: ['salz', 'bier'], demands: ['wein', 'getreide', 'eisen'],
    desc: 'Heinrich der Löwe hat die Salzbrücke an der Isar hierher verlegt, und der Markt bei den Mönchen wächst schnell.' },
  { id: 'reichenhall', name: 'Salinen von Reichenhall', type: 'mine', ore: 'salz', faction: 'kirche', clear: 4, realm: 'de', lon: 12.88, lat: 47.72, produces: ['salz', 'holz'], demands: ['getreide', 'wein', 'fleisch'],
    desc: 'Aus den Quellen am Fuß der Berge kommt die stärkste Sole weit und breit. Säumer tragen das Salz bis nach Böhmen.' },
  { id: 'salzburg', name: 'Salzburg', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 13.04, lat: 47.80, produces: ['salz', 'felle'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Die Stadt des Erzbischofs unter der Festung Hohensalzburg, reich durch das Salz der Berge.' },
  { id: 'regensburg', name: 'Regensburg', type: 'stadt', cityR: 13, faction: 'gilde', clear: 8, realm: 'de', lon: 12.10, lat: 49.02, landmarks: [{ kind: 'tower', name: 'Steinerne Brücke' }], produces: ['salz', 'wein', 'felle'], demands: ['wolle', 'eisen', 'getreide'],
    desc: 'Die reichste Stadt am Donaustrom mit der steinernen Brücke. Ihre Kaufleute handeln bis Kiew und Venedig, und hier sammelte sich das Kreuzheer Kaiser Friedrichs.' },
  { id: 'passau', name: 'Passau', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 13.46, lat: 48.57, produces: ['salz', 'getreide'], demands: ['wein', 'eisen', 'wolle'],
    desc: 'Die Bischofsstadt, wo Inn und Ilz in die Donau fließen. Am Hof Bischof Wolfgers singt man das Lied von den Nibelungen.' },
  { id: 'boehmerwald', name: 'Lager im Böhmerwald', type: 'lager', faction: 'waldleute', clear: 3, realm: 'de', lon: 13.35, lat: 48.95, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Säumer, Schmuggler und Geächtete kennen die Pfade durch den großen Grenzwald.' },
  { id: 'duernstein', name: 'Dürnstein', type: 'burg', faction: 'kaiser', clear: 7, realm: 'de', lon: 15.52, lat: 48.39, produces: ['wein', 'stein'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Burg der Kuenringer über der Wachau, wo Herzog Leopold König Richard gefangen hielt. Ein Spielmann namens Blondel soll ihn hier mit einem Lied gefunden haben.' },
  { id: 'wien', name: 'Wien', type: 'stadt', cityR: 13, faction: 'kaiser', clear: 8, realm: 'de', lon: 16.37, lat: 48.21, produces: ['wein', 'getreide', 'silber'], demands: ['salz', 'wolle', 'eisen'],
    desc: 'Die Stadt des Herzogs Leopold an der Donau. Mit seinem Anteil am englischen Lösegeld baut er eine neue Mauer.' },
  { id: 'prag', name: 'Prag', type: 'stadt', cityR: 14, faction: 'kaiser', clear: 8, realm: 'de', lon: 14.42, lat: 50.08, landmarks: [{ kind: 'kathedrale', name: 'Veitsdom auf der Burg', len: 4.0, westTowers: 2 }], produces: ['silber', 'getreide', 'felle'], demands: ['salz', 'wein', 'wolle'],
    desc: 'Die Stadt der böhmischen Herzöge an der Moldau, unter der Burg auf dem Hradschin. Hierher kommen Kaufleute aus allen Ländern.' },
  { id: 'konstanz', name: 'Konstanz', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 9.17, lat: 47.66, produces: ['wein', 'wolle'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die Bischofsstadt am Bodensee, in der Kaiser Friedrich mit den Städten Italiens Frieden schloss.' },
  { id: 'freiburg', name: 'Freiburg', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 7.85, lat: 47.99, produces: ['silber', 'wein'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die Stadt der Herzöge von Zähringen am Rand des Schwarzwalds, reich durch das Silber der Berge.' },
  { id: 'basel', name: 'Basel', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 7.59, lat: 47.56, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Bischofsstadt am Knie des Rheins, wo die Schiffe aus den Bergen beladen werden.' },
  { id: 'zuerich', name: 'Zürich', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 8.54, lat: 47.37, produces: ['wolle', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine Reichsstadt am See. Seidenweber und Fraumünster, und dahinter die Pässe nach Italien.' },
  { id: 'bern', name: 'Bern', type: 'dorf', faction: 'gilde', clear: 6, realm: 'de', lon: 7.45, lat: 46.95, produces: ['fleisch', 'holz'], demands: ['salz', 'wein', 'getreide'],
    desc: 'Die neue Stadt der Zähringer in der Schleife der Aare, erst drei Jahre alt. Nach dem ersten Tier, das man hier erlegte, heißt sie Bär.' },
  // ---------------- Dänemark und Schonen (König Knut VI.)
  { id: 'ribe', name: 'Ribe', type: 'markt', faction: 'daenen', clear: 7, realm: 'dk', lon: 8.76, lat: 55.33, port: true, landmarks: [{ kind: 'kathedrale', name: 'Dom von Ribe', len: 3.6, westTowers: 1 }], produces: ['bernstein', 'wachs', 'fleisch', 'teer'], demands: ['wolle', 'wein', 'zinn', 'salz', 'eisen'],
    desc: 'Die älteste Stadt der Dänen, am Fluss hinter dem Wattenmeer. Rinder von der Halbinsel, Bernstein von der Küste und Wachs aus dem Osten wechseln hier den Besitzer.' },
  { id: 'schleswig', name: 'Schleswig', type: 'markt', faction: 'daenen', clear: 7, realm: 'dk', lon: 9.57, lat: 54.52, port: true, produces: ['fleisch', 'felle', 'bernstein'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt an der Schlei, Erbe des alten Haithabu. Hier treffen sich Friesen, Sachsen und Dänen, und Waldemar, der Bruder des Königs, ist hier Herzog.' },
  { id: 'jelling', name: 'Runensteine von Jelling', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'dk', lon: 9.42, lat: 55.75, produces: [], demands: [],
    desc: 'Zwischen zwei Grabhügeln stehen die Runensteine König Harald Blauzahns, der die Dänen zu Christen machte.' },
  { id: 'skanderborg', name: 'Skanderborg', type: 'burg', faction: 'daenen', clear: 7, realm: 'dk', lon: 9.93, lat: 56.04, produces: ['fleisch', 'holz'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Die Königsburg am See mitten in Jütland. Von hier jagt der König in den Wäldern.' },
  { id: 'aarhus', name: 'Aarhus', type: 'dorf', faction: 'gilde', clear: 6, realm: 'dk', lon: 10.21, lat: 56.16, port: true, produces: ['fleisch', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine Bischofsstadt an der Bucht. Fährleute setzen von hier nach Fünen über.' },
  { id: 'viborg', name: 'Viborg', type: 'abtei', faction: 'kirche', clear: 6, realm: 'dk', lon: 9.40, lat: 56.45, produces: ['fleisch', 'felle'], demands: ['salz', 'wein', 'getreide'],
    desc: 'Hier tagt das Landesthing der Jüten, das die Könige wählt. Der Dom ist aus Granit gebaut.' },
  { id: 'odense', name: 'Odense', type: 'abtei', faction: 'kirche', clear: 6, realm: 'dk', lon: 10.39, lat: 55.40, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Am Grab König Knuts des Heiligen auf Fünen beten Pilger aus dem ganzen Norden.' },
  { id: 'nyborg', name: 'Nyborg', type: 'burg', faction: 'daenen', clear: 7, realm: 'dk', lon: 10.79, lat: 55.31, port: true, produces: ['getreide', 'fleisch'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die neue Burg am Großen Belt, die den Übergang nach Seeland bewacht.' },
  { id: 'roskilde', name: 'Roskilde', type: 'abtei', faction: 'kirche', clear: 7, realm: 'dk', lon: 12.08, lat: 55.64, landmarks: [{ kind: 'kathedrale', name: 'Dom von Roskilde (im Bau)', len: 4.0, westTowers: 2, scaffold: true }], produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt der dänischen Könige am Fjord. Bischof Absalon hat einen Dom aus Backstein begonnen, wie man ihn sonst nur in Frankreich sieht.' },
  { id: 'koebenhavn', name: 'Kopenhagen', type: 'burg', faction: 'daenen', clear: 8, realm: 'dk', lon: 12.57, lat: 55.68, port: true, produces: ['salz', 'fleisch'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Absalons Burg auf der Insel vor dem Kaufmannshafen am Sund. Hier wird der Hering des Sundes gesalzen und verschifft.' },
  { id: 'vordingborg', name: 'Vordingborg', type: 'burg', faction: 'daenen', clear: 7, realm: 'dk', lon: 11.91, lat: 55.01, produces: ['fleisch', 'holz'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Die Burg König Waldemars des Großen, von der aus die Dänen gegen die Wenden an der Ostsee segelten.' },
  { id: 'lund', name: 'Lund', type: 'abtei', faction: 'kirche', clear: 7, realm: 'dk', lon: 13.19, lat: 55.70, landmarks: [{ kind: 'kathedrale', name: 'Dom von Lund', len: 4.0, westTowers: 2 }], produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Sitz des Erzbischofs des ganzen Nordens. Absalon führt hier den Krummstab, und unter dem Dom, so sagt man, steht ein versteinerter Riese.' },
  { id: 'helsingborg', name: 'Helsingborg', type: 'burg', faction: 'daenen', clear: 7, realm: 'dk', lon: 12.70, lat: 56.05, port: true, produces: ['salz', 'fleisch'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Die Burg an der engsten Stelle des Sundes, gegenüber von Seeland. Im Herbst kommen die Heringsschwärme, und mit ihnen die Kaufleute aus Lübeck zum Schonenmarkt.' },
  // ---------------- Schottland (König Wilhelm der Löwe; Richard hat den Schotten ihre Freiheit für Silber zurückverkauft)
  { id: 'edinburgh', name: 'Edinburgh', type: 'stadt', cityR: 13, faction: 'schotten', clear: 8, realm: 'sc', lon: -3.19, lat: 55.95, landmarks: [{ kind: 'tower', name: 'Burg auf dem Felsen', grey: true }], produces: ['wolle', 'felle', 'salz'], demands: ['wein', 'getreide', 'eisen', 'holz'],
    desc: 'Die Burg auf dem schwarzen Felsen und darunter die Häuser bis hinab nach Holyrood. Englische Truppen sind erst vor ein paar Jahren abgezogen.' },
  { id: 'stirling', name: 'Stirling', type: 'burg', faction: 'schotten', clear: 7, realm: 'sc', lon: -3.95, lat: 56.125, castleLevel: 3, produces: ['stein', 'fleisch'], demands: ['wein', 'getreide', 'eisen'],
    desc: 'Die Brücke über den Forth und die Burg darüber: Wer Stirling hält, hält den Schlüssel zu den Highlands.' },
  { id: 'roxburgh', name: 'Roxburgh', type: 'burg', faction: 'schotten', clear: 7, realm: 'sc', lon: -2.45, lat: 55.59, produces: ['wolle', 'felle'], demands: ['wein', 'eisen', 'salz'],
    desc: 'Königsburg zwischen Tweed und Teviot an der Grenze. Hier treffen schottische und englische Viehdiebe aufeinander.' },
  { id: 'berwick', name: 'Berwick', type: 'markt', faction: 'gilde', clear: 7, realm: 'sc', lon: -2.02, lat: 55.78, port: true, produces: ['wolle', 'salz', 'fleisch'], demands: ['wein', 'eisen', 'holz'],
    desc: 'Der reichste Hafen Schottlands an der Mündung des Tweed. Flämische Schiffe holen hier die Wolle der Abteien ab.' },
  { id: 'melrose', name: 'Melrose', type: 'abtei', faction: 'kirche', clear: 6, realm: 'sc', lon: -2.74, lat: 55.6, produces: ['wolle', 'bier'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die große Zisterzienserabtei im Tweedtal. Ihre Schafherden sind die größten des ganzen Königreichs.' },
  { id: 'glasgow', name: 'Glasgow', type: 'abtei', faction: 'kirche', clear: 7, realm: 'sc', lon: -4.24, lat: 55.865, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale des heiligen Mungo', len: 3.8, central: 'turm' }], produces: ['fleisch', 'bier'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Ein Bischofssitz am Clyde mit einem jungen Markt. Der Bischof baut eine neue Kathedrale über dem Grab des heiligen Mungo.' },
  { id: 'ayr', name: 'Ayr', type: 'dorf', faction: 'schotten', clear: 6, realm: 'sc', lon: -4.62, lat: 55.46, port: true, produces: ['fleisch', 'salz'], demands: ['getreide', 'eisen', 'bier'],
    desc: 'Ein junger Königsflecken an der Westküste, mit einer neuen Burg gegen die Herren von Galloway.' },
  { id: 'dumfries', name: 'Dumfries', type: 'markt', faction: 'gilde', clear: 6, realm: 'sc', lon: -3.61, lat: 55.07, produces: ['wolle', 'felle'], demands: ['wein', 'salz', 'getreide'],
    desc: 'Markt am Nith, wo die Leute aus Galloway ihr Vieh verkaufen. Man hört hier noch Gälisch.' },
  { id: 'dunfermline', name: 'Dunfermline', type: 'abtei', faction: 'kirche', clear: 6, realm: 'sc', lon: -3.46, lat: 56.07, landmarks: [{ kind: 'kathedrale', name: 'Abteikirche der Königin Margarete', len: 3.6, westTowers: 2 }], produces: ['bier', 'getreide'], demands: ['wein', 'salz', 'stein'],
    desc: 'Die Benediktiner hüten hier die Gräber der schottischen Könige und der heiligen Königin Margarete.' },
  { id: 'standrews', name: 'St Andrews', type: 'abtei', faction: 'kirche', clear: 7, realm: 'sc', lon: -2.8, lat: 56.335, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale des heiligen Andreas (im Bau)', len: 4.6, westTowers: 2, scaffold: true }], produces: ['wolle', 'fleisch'], demands: ['stein', 'wein', 'eisen'],
    desc: 'Pilger kommen über das Meer zu den Gebeinen des Apostels. Die Bischöfe bauen die größte Kirche Schottlands.' },
  { id: 'perth', name: 'Perth', type: 'markt', faction: 'gilde', clear: 7, realm: 'sc', lon: -3.44, lat: 56.395, produces: ['wolle', 'felle', 'getreide'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die Stadt am Tay, bis wohin die Schiffe fahren. Nebenan in Scone werden die Könige auf dem Schicksalsstein gekrönt.' },
  { id: 'dundee', name: 'Dundee', type: 'dorf', faction: 'schotten', clear: 6, realm: 'sc', lon: -2.97, lat: 56.465, port: true, produces: ['fleisch', 'salz'], demands: ['getreide', 'holz', 'bier'],
    desc: 'Fischer und Kaufleute an der Mündung des Tay. Der Bruder des Königs hat hier eine Kirche gestiftet.' },
  { id: 'dunkeld', name: 'Dunkeld', type: 'abtei', faction: 'kirche', clear: 6, realm: 'sc', lon: -3.59, lat: 56.565, produces: ['holz', 'felle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein alter Bischofssitz am Tor zu den Highlands, wo der Tay aus den Bergen kommt.' },
  { id: 'aberdeen', name: 'Aberdeen', type: 'markt', faction: 'gilde', clear: 7, realm: 'sc', lon: -2.1, lat: 57.15, port: true, produces: ['fleisch', 'felle', 'salz'], demands: ['getreide', 'wein', 'eisen', 'bier'],
    desc: 'Hafen zwischen Dee und Don. Kaufleute aus Norwegen und Flandern handeln hier Lachs und Felle.' },
  { id: 'kinloss', name: 'Kinloss', type: 'abtei', faction: 'kirche', clear: 6, realm: 'sc', lon: -3.56, lat: 57.63, produces: ['getreide', 'bier'], demands: ['salz', 'eisen', 'wein'],
    desc: 'Eine Zisterzienserabtei an der Küste von Moray, gestiftet von König David, mit Gärten und Obstbäumen.' },
  { id: 'inverness', name: 'Inverness', type: 'burg', faction: 'schotten', clear: 7, realm: 'sc', lon: -4.23, lat: 57.475, produces: ['felle', 'holz'], demands: ['getreide', 'wein', 'eisen', 'salz'],
    desc: 'Die Königsburg an der Mündung der Ness, der letzte feste Platz des Königs. Dahinter beginnen die Länder der Clans.' },
  { id: 'dornoch', name: 'Dornoch', type: 'dorf', faction: 'schotten', clear: 6, realm: 'sc', lon: -4.03, lat: 57.88, produces: ['fleisch', 'felle'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Ein Dorf am Firth im Land Sutherland. Nördlich davon herrschen die Jarle von Orkney.' },
  { id: 'thurso', name: 'Thurso', type: 'dorf', faction: 'schotten', clear: 6, realm: 'sc', lon: -3.53, lat: 58.585, produces: ['fleisch', 'salz'], demands: ['getreide', 'holz', 'eisen'],
    desc: 'Am Rand der Welt: ein nordischer Fischerort in Caithness. Hier spricht man mehr Norwegisch als Gälisch.' },
  { id: 'inverlochy', name: 'Inverlochy', type: 'halle', faction: 'schotten', clear: 6, realm: 'sc', lon: -5.08, lat: 56.83, produces: ['felle', 'fleisch', 'holz'], demands: ['salz', 'getreide', 'wein'],
    desc: 'Die Halle eines Clanherrn am Fuß des Ben Nevis. Hier gilt das Wort des Clans mehr als das des Königs.' },
  { id: 'dunstaffnage', name: 'Dunstaffnage', type: 'halle', faction: 'schotten', clear: 6, realm: 'sc', lon: -5.42, lat: 56.45, produces: ['fleisch', 'felle'], demands: ['eisen', 'wein', 'getreide'],
    desc: 'Die Seefeste der Herren von Lorn, Nachkommen des großen Somerled. Ihre Galeeren beherrschen die Inseln.' },
  { id: 'leadhills', name: 'Bleigruben von Leadhills', type: 'mine', ore: 'blei', faction: 'schotten', clear: 4, realm: 'sc', lon: -3.76, lat: 55.43, produces: ['blei', 'silber'], demands: ['getreide', 'bier', 'fleisch'],
    desc: 'Gruben hoch in den Lowther Hills. Die Mönche von Newbattle waschen hier Blei und ein wenig Silber.' },
  { id: 'ettrick', name: 'Lager im Ettrick Forest', type: 'lager', faction: 'waldleute', clear: 3, realm: 'sc', lon: -3.12, lat: 55.43, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Im königlichen Jagdforst zwischen den Grenzhügeln verstecken sich Geächtete beider Reiche.' },
  { id: 'whithorn', name: 'Höhle des heiligen Ninian', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'sc', lon: -4.48, lat: 54.71, produces: [], demands: [],
    desc: 'Eine Höhle an der Küste von Galloway, in der der heilige Ninian betete. Pilger ritzen Kreuze in den Fels.' },
  { id: 'clava', name: 'Steingräber von Clava', type: 'einsiedelei', feature: 'grab', faction: 'kirche', clear: 3, realm: 'sc', lon: -4.07, lat: 57.46, produces: [], demands: [],
    desc: 'Runde Steinhügel im Kreis aufrechter Steine. Die Alten sagen, darunter schlafen die Feen.' },
  // ---------------- Irland (Prinz John ist Herr von Irland; die gälischen Könige halten den Westen)
  { id: 'dublin', name: 'Dublin', type: 'stadt', cityR: 14, faction: 'normannen', clear: 8, realm: 'ir', lon: -6.27, lat: 53.345, port: true, landmarks: [{ kind: 'kathedrale', name: 'Christ Church', len: 4.0, central: 'turm' }], produces: ['felle', 'fleisch', 'salz'], demands: ['wein', 'eisen', 'getreide', 'wolle'],
    desc: 'Die alte Stadt der Nordmänner an der Liffey, heute in normannischer Hand. Prinz John hat sie den Bürgern von Bristol gegeben.' },
  { id: 'drogheda', name: 'Drogheda', type: 'dorf', faction: 'normannen', clear: 6, realm: 'ir', lon: -6.36, lat: 53.71, produces: ['getreide', 'fleisch'], demands: ['salz', 'eisen', 'wein'],
    desc: 'Ein normannischer Brückenort an der Mündung der Boyne. Getreide aus Meath geht hier aufs Schiff.' },
  { id: 'trim', name: 'Trim', type: 'burg', faction: 'normannen', clear: 7, realm: 'ir', lon: -6.79, lat: 53.553, castleLevel: 3, produces: ['getreide', 'stein'], demands: ['wein', 'eisen', 'salz'],
    desc: 'Der gewaltige Bergfried der de Lacys an der Boyne: die größte Burg Irlands, mitten im fruchtbaren Meath.' },
  { id: 'carrickfergus', name: 'Carrickfergus', type: 'burg', faction: 'normannen', clear: 7, realm: 'ir', lon: -5.81, lat: 54.715, port: true, produces: ['fleisch', 'salz'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Die Burg des John de Courcy auf dem Felsen am Belfast Lough. Er hat Ulster auf eigene Faust erobert.' },
  { id: 'downpatrick', name: 'Downpatrick', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ir', lon: -5.72, lat: 54.33, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Down', len: 3.4, central: 'turm' }], produces: ['bier', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Hier sollen der heilige Patrick, Brigid und Columba begraben liegen. De Courcy hat die Gebeine feierlich erhoben.' },
  { id: 'armagh', name: 'Armagh', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ir', lon: -6.65, lat: 54.35, landmarks: [{ kind: 'rundturm_ir', name: 'Rundturm von Armagh' }], produces: ['wolle', 'bier'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Der Sitz des Nachfolgers des heiligen Patrick, Haupt aller Kirchen Irlands. Gelehrte kommen von weit her.' },
  { id: 'dungannon', name: 'Tullyhogue', type: 'halle', faction: 'iren', clear: 6, realm: 'ir', lon: -6.77, lat: 54.58, produces: ['fleisch', 'felle', 'wolle'], demands: ['wein', 'eisen', 'salz'],
    desc: 'Die Halle der Ó Néill beim Krönungshügel von Tír Eoghain. Ihre Könige weichen keinem Normannen.' },
  { id: 'donegal', name: 'Donegal', type: 'halle', faction: 'iren', clear: 6, realm: 'ir', lon: -8.1, lat: 54.655, produces: ['fleisch', 'felle'], demands: ['wein', 'salz', 'getreide'],
    desc: 'Die Festung der Fremden an der Mündung des Eske, heute Halle der Ó Domhnaill von Tír Chonaill.' },
  { id: 'galway', name: 'Galway', type: 'burg', faction: 'iren', clear: 7, realm: 'ir', lon: -9.05, lat: 53.28, produces: ['fleisch', 'felle', 'salz'], demands: ['wein', 'eisen', 'getreide'],
    desc: 'Die Burg der Ó Conchobair an der Mündung der Corrib, Bollwerk der Könige von Connacht gegen die Normannen.' },
  { id: 'clonmacnoise', name: 'Clonmacnoise', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ir', lon: -7.99, lat: 53.325, landmarks: [{ kind: 'rundturm_ir', name: 'Rundturm von Clonmacnoise' }], produces: ['bier', 'wolle'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die Klosterstadt am Shannon mit ihren Hochkreuzen und Rundtürmen. Hier liegen die Könige von Connacht begraben.' },
  { id: 'kilkenny', name: 'Kilkenny', type: 'burg', faction: 'normannen', clear: 7, realm: 'ir', lon: -7.25, lat: 52.655, produces: ['getreide', 'wolle'], demands: ['wein', 'eisen', 'salz'],
    desc: 'Die Burg des Marschalls über der Nore, Herz der Herrschaft Leinster. Um sie herum wächst eine Stadt.' },
  { id: 'wexford', name: 'Wexford', type: 'dorf', faction: 'normannen', clear: 6, realm: 'ir', lon: -6.47, lat: 52.34, port: true, produces: ['fleisch', 'salz'], demands: ['getreide', 'eisen', 'bier'],
    desc: 'Hier landeten die ersten Normannen. Der Hafen der Nordmänner liegt im Schutz der Sandbänke.' },
  { id: 'waterford', name: 'Waterford', type: 'markt', faction: 'gilde', clear: 7, realm: 'ir', lon: -7.11, lat: 52.258, port: true, landmarks: [{ kind: 'rundturm', name: 'Reginalds Turm' }], produces: ['wein', 'salz', 'felle'], demands: ['wolle', 'getreide', 'eisen'],
    desc: 'Die Hafenstadt am Suir mit dem runden Turm der Nordmänner. Hier hat Strongbow die Königstochter Aoife geheiratet.' },
  { id: 'cashel', name: 'Cashel', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ir', lon: -7.885, lat: 52.52, landmarks: [{ kind: 'rundturm_ir', name: 'Fels von Cashel' }], produces: ['wolle', 'getreide'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Auf dem Felsen der alten Könige von Munster stehen heute die Kapelle des Cormac und der Sitz eines Erzbischofs.' },
  { id: 'cork', name: 'Cork', type: 'markt', faction: 'gilde', clear: 7, realm: 'ir', lon: -8.47, lat: 51.895, port: true, produces: ['fleisch', 'felle', 'salz'], demands: ['wein', 'eisen', 'getreide'],
    desc: 'Die Stadt auf den Inseln im Sumpf des Lee. Normannische Ritter halten sie gegen die Könige von Desmond.' },
  { id: 'killarney', name: 'Lough Léin', type: 'halle', faction: 'iren', clear: 6, realm: 'ir', lon: -9.5, lat: 52.06, produces: ['fleisch', 'felle', 'holz'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Am See unter den höchsten Bergen Irlands hält der Mac Cárthaigh Mór von Desmond Hof.' },
  { id: 'limerick', name: 'Limerick', type: 'burg', faction: 'iren', clear: 7, realm: 'ir', lon: -8.625, lat: 52.67, produces: ['fleisch', 'salz', 'felle'], demands: ['wein', 'eisen', 'getreide'],
    desc: 'Die Königsstadt der Ó Briain am Shannon. Der alte König Domnall hat sie lieber angezündet, als sie den Normannen zu lassen.' },
  { id: 'silvermines', name: 'Silbergruben von Ormond', type: 'mine', ore: 'silber', faction: 'iren', clear: 4, realm: 'ir', lon: -8.24, lat: 52.8, produces: ['silber', 'blei'], demands: ['getreide', 'bier', 'fleisch'],
    desc: 'Alte Gruben in den Bergen über dem Lough Derg. Wer hier gräbt, zahlt dem König von Thomond seinen Teil.' },
  { id: 'wicklow', name: 'Lager in den Wicklow-Bergen', type: 'lager', faction: 'waldleute', clear: 3, realm: 'ir', lon: -6.55, lat: 52.88, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'bier'],
    desc: 'In den Tälern der Berge sitzen Vertriebene, die von hier aus die Höfe um Dublin heimsuchen.' },
  { id: 'newgrange', name: 'Hügel von Brú na Bóinne', type: 'einsiedelei', feature: 'grab', faction: 'kirche', clear: 3, realm: 'ir', lon: -6.48, lat: 53.695, produces: [], demands: [],
    desc: 'Ein riesiger Grabhügel mit weißen Steinen an der Boyne. Die Iren sagen, hier wohnt der Gott Aengus.' },
  { id: 'glendalough', name: 'Klause des heiligen Kevin', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'ir', lon: -6.33, lat: 53.01, produces: [], demands: [],
    desc: 'Im Tal der zwei Seen lebte der heilige Kevin in einer Felsenhöhle. Noch immer kommen Einsiedler hierher.' },
  { id: 'tara', name: 'Hügel von Tara', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'ir', lon: -6.61, lat: 53.58, produces: [], demands: [],
    desc: 'Der Sitz der alten Hochkönige. Auf dem Hügel steht der Stein des Schicksals, der aufschreit, wenn der wahre König ihn berührt.' },
  { id: 'kildare', name: 'Quelle der heiligen Brigid', type: 'einsiedelei', feature: 'quelle', faction: 'kirche', clear: 3, realm: 'ir', lon: -6.93, lat: 53.15, produces: [], demands: [],
    desc: 'Bei Kildare entspringt die Quelle der heiligen Brigid. Die Nonnen hüten dort ein Feuer, das nie erlischt.' },
  // ---------------- Die Burgen der sechs Barone (barons.js): Ihre Burgstufe und Gebäude wachsen im Spiel
  { id: 'garw', name: 'Castell Garw', type: 'burg', baron: 'gwilym', faction: 'sachsen', clear: 9, realm: 'wa', lon: -3.45, lat: 52.55, produces: ['wolle', 'fleisch', 'felle'], demands: ['wein', 'eisen', 'salz', 'getreide'],
    desc: 'Die Burg des Gwilym ap Rhys in den Bergen von Powys. Von hier sieht man die Täler, in denen die Marcher-Barone ihre Leute verloren haben.' },
  { id: 'glenarden', name: 'Glenarden', type: 'burg', baron: 'malcolm', faction: 'schotten', clear: 9, realm: 'sc', lon: -3.95, lat: 56.45, produces: ['felle', 'wolle', 'holz'], demands: ['wein', 'getreide', 'eisen', 'salz'],
    desc: 'Die Burg Malcolms am Rand der Highlands, wo die Händler aus Perth die Felle der Clans kaufen.' },
  { id: 'montcabre', name: 'Montcabré', type: 'burg', baron: 'raoul', faction: 'normannen', clear: 9, realm: 'nd', lon: 0.45, lat: 49.15, produces: ['getreide', 'wein', 'stein'], demands: ['eisen', 'wolle', 'salz', 'fleisch'],
    desc: 'Die Burg des Raoul de Montcabré im Lieuvin. Französische Boten gehen hier ein und aus, sagt man.' },
  { id: 'ravensmere', name: 'Ravensmere', type: 'burg', baron: 'hugh', faction: 'normannen', clear: 9, realm: 'en', lon: -1.45, lat: 51.3, produces: ['stein', 'wolle', 'getreide'], demands: ['wein', 'eisen', 'salz', 'holz'],
    desc: 'Die Burg des Hugh de Ravensmere in Hampshire, umgeben von Steinbrüchen und Gerüsten. Er baut immer an irgendetwas.' },
  { id: 'kirkwold', name: 'Kirkwold', type: 'burg', baron: 'geoffrey', faction: 'sachsen', clear: 9, realm: 'en', lon: -1.1, lat: 52.6, produces: ['getreide', 'bier', 'wolle'], demands: ['wein', 'eisen', 'salz', 'stein'],
    desc: 'Die Burg Geoffreys von Kirkwold zwischen Charnwood und den Kornfeldern von Leicester. Hier wird mehr gebetet als gezecht.' },
  { id: 'rathcarraig', name: 'Rathcarraig', type: 'burg', baron: 'fergal', faction: 'iren', clear: 9, realm: 'ir', lon: -7.5, lat: 53.2, produces: ['fleisch', 'felle', 'holz'], demands: ['wein', 'eisen', 'salz', 'getreide'],
    desc: 'Die Burg des Fergal Ó Duibhne in den Mittellanden, auf einem alten Ringwall gebaut. Normannen sind hier nicht willkommen.' },
];

// Fähren zwischen den Häfen: Kosten in Gold je Person, Dauer in Stunden
export const FERRIES = [
  { a: 'dover', b: 'calais', cost: 4, hours: 5, ship: 'Fährschiff' },
  { a: 'portsmouth', b: 'barfleur', cost: 7, hours: 12, ship: 'Kogge' },
  { a: 'london', b: 'brugge', cost: 9, hours: 20, ship: 'Wollschiff' },
  { a: 'pembroke', b: 'waterford', cost: 7, hours: 14, ship: 'Kogge' },
  { a: 'bristol', b: 'dublin', cost: 10, hours: 30, ship: 'Weinschiff' },
  { a: 'carrickfergus', b: 'ayr', cost: 5, hours: 9, ship: 'Galeere' },
  // Westfrankreich: Weinschiffe nach England, Küstensegler entlang der Biskaya
  { a: 'bristol', b: 'bordeaux', cost: 14, hours: 70, ship: 'Weinschiff' },
  { a: 'portsmouth', b: 'larochelle', cost: 12, hours: 55, ship: 'Kogge' },
  { a: 'barfleur', b: 'stmalo', cost: 4, hours: 10, ship: 'Küstensegler' },
  { a: 'pembroke', b: 'brest', cost: 10, hours: 32, ship: 'Kogge' },
  { a: 'nantes', b: 'larochelle', cost: 5, hours: 14, ship: 'Küstensegler' },
  { a: 'larochelle', b: 'bordeaux', cost: 5, hours: 16, ship: 'Küstensegler' },
  { a: 'bordeaux', b: 'bayonne', cost: 6, hours: 20, ship: 'Küstensegler' },
  // Mittelmeer und Korsika
  { a: 'marseille', b: 'nizza', cost: 5, hours: 14, ship: 'Galeere' },
  { a: 'nizza', b: 'calvi', cost: 6, hours: 18, ship: 'Galeere' },
  { a: 'marseille', b: 'bonifacio', cost: 9, hours: 30, ship: 'Galeere' },
  // Das Reich und Dänemark: Koggen nach Hamburg und Ribe, Fähren über die Belte und den Sund, Lübeck nach Seeland
  { a: 'london', b: 'hamburg', cost: 16, hours: 60, ship: 'Kogge' },
  { a: 'yarmouth', b: 'ribe', cost: 12, hours: 40, ship: 'Kogge' },
  { a: 'aarhus', b: 'nyborg', cost: 4, hours: 10, ship: 'Fährboot' },
  { a: 'nyborg', b: 'koebenhavn', cost: 6, hours: 16, ship: 'Kogge' },
  { a: 'koebenhavn', b: 'helsingborg', cost: 3, hours: 4, ship: 'Fährboot' },
  { a: 'luebeck', b: 'koebenhavn', cost: 10, hours: 30, ship: 'Kogge' },
];

// ---------------------------------------------------------------- Nordseehandel (nordsee.js)
// Häfen an der Ostküste, in Flandern, im Reich und in Dänemark, von denen Koggen über die Nordsee fahren. Hier gibt es
// auch etwas Fernware; in Ribe und Lübeck, wo sie herkommt, viel und billig.
export const NORTH_PORTS = ['london', 'yarmouth', 'lynn', 'boston', 'grimsby', 'newcastle', 'berwick', 'aberdeen', 'brugge', 'bremen', 'hamburg', 'ribe', 'luebeck', 'koebenhavn'];
// Ziel der Nordseefahrt jenseits der Karte: Bergen (nordsee.js). Ribe und Lübeck sind seit der Karte mit dem Reich und
// Dänemark gewöhnliche Häfen auf der Karte, mit Bernstein, Wachs, Pelzen und Teer auf dem Markt. sells: dort billig zu haben, buys: dort gefragt. detour: Umweg gegenüber der Luftlinie
export const OVERSEAS = {
  bergen: { name: 'Bergen', land: 'Norwegen', lon: 5.32, lat: 60.39, detour: 1.15,
    sells: ['stockfisch', 'walrosszahn', 'gerfalke', 'pelze', 'teer'], buys: ['getreide', 'bier', 'wein', 'wolle', 'salz'],
    desc: 'Die Stadt des Königs von Norwegen zwischen sieben Bergen. Auf den Gestellen am Hafen trocknet Stockfisch, und Fänger aus dem Norden bringen Walrosszahn, Pelze und weiße Gerfalken. Korn wächst hier kaum: Getreide, Bier und Wein sind teuer.' },
};
// Eine eigene Kogge: Preis, Laderaum, Kosten am Tag (Mannschaft, Hafengeld)
export const KOGGE = { price: 2000, sell: 1100, hold: 120, upkeep: 5 };

// Sehenswürdigkeiten: Wer sie zum ersten Mal besucht, gewinnt Ruhm
export const POIS = [
  { id: 'stonehenge', name: 'Stonehenge', kind: 'stonehenge', lon: -1.826, lat: 51.179,
    desc: 'Die riesigen Steine stehen hier seit Menschengedenken. Die Leute erzählen, Merlin habe sie aus Irland herbeigezaubert.' },
  { id: 'hadrian', name: 'Hadrianswall', kind: 'wall', lon: -2.3, lat: 55.0, pts: [[-3.2, 54.95], [-2.95, 54.93], [-2.7, 54.97], [-2.4, 55.0], [-2.1, 55.02], [-1.85, 55.0], [-1.6, 54.99]],
    desc: 'Die alte Mauer der Römer zieht sich quer durchs Land. Die Bauern holen sich die Steine für ihre Ställe.' },
];

// Beschriftungen der großen Karte
export const REGIONS = [
  { name: 'ENGLAND', lon: -1.2, lat: 52.3, size: 1.3 }, { name: 'WALES', lon: -3.7, lat: 52.35, size: 1 },
  { name: 'NORMANDIE', lon: 0.2, lat: 49.0, size: 1 }, { name: 'FRANKREICH', lon: 2.9, lat: 48.6, size: 1.3 },
  { name: 'FLANDERN', lon: 3.2, lat: 50.75, size: 0.9 }, { name: 'BRETAGNE', lon: -3.1, lat: 48.25, size: 0.9 },
  { name: 'IRLAND', lon: -8.1, lat: 53.05, size: 1.3 }, { name: 'SCHOTTLAND', lon: -4.3, lat: 57.0, size: 1.3 },
  { name: 'HIGHLANDS', lon: -5.0, lat: 57.75, size: 0.8 }, { name: 'ULSTER', lon: -6.9, lat: 54.7, size: 0.8 }, { name: 'CONNACHT', lon: -9.0, lat: 53.75, size: 0.8 },
  { name: 'MUNSTER', lon: -8.9, lat: 52.3, size: 0.8 }, { name: 'LEINSTER', lon: -6.95, lat: 52.95, size: 0.8 },
  { name: 'Atlantik', lon: -10.2, lat: 55.6, size: 1.1, sea: true }, { name: 'Nordsee', lon: -0.8, lat: 57.2, size: 1.1, sea: true },
  { name: 'Ärmelkanal', lon: -2.3, lat: 50.05, size: 0.9, sea: true }, { name: 'Nordsee', lon: 2.6, lat: 53.6, size: 1.1, sea: true },
  { name: 'Irische See', lon: -5.0, lat: 53.75, size: 0.9, sea: true }, { name: 'Atlantik', lon: -5.6, lat: 49.2, size: 0.9, sea: true },
  { name: 'ANJOU', lon: -0.25, lat: 47.6, size: 0.9 }, { name: 'POITOU', lon: -0.2, lat: 46.45, size: 0.9 }, { name: 'AQUITANIEN', lon: 0.4, lat: 45.35, size: 1.1 },
  { name: 'GASCOGNE', lon: -0.4, lat: 43.85, size: 0.9 }, { name: 'TOULOUSE', lon: 1.9, lat: 43.85, size: 1 }, { name: 'LANGUEDOC', lon: 3.3, lat: 43.6, size: 0.8 },
  { name: 'PROVENCE', lon: 5.9, lat: 43.75, size: 1 }, { name: 'AUVERGNE', lon: 2.9, lat: 45.35, size: 0.9 }, { name: 'BERRY', lon: 2.1, lat: 46.85, size: 0.8 },
  { name: 'BURGUND', lon: 4.5, lat: 47.05, size: 1 }, { name: 'CHAMPAGNE', lon: 4.2, lat: 48.75, size: 0.9 }, { name: 'LOTHRINGEN', lon: 6.2, lat: 48.9, size: 0.9 },
  { name: 'ELSASS', lon: 7.45, lat: 48.25, size: 0.8 }, { name: 'DAUPHINÉ', lon: 5.6, lat: 44.9, size: 0.8 }, { name: 'KORSIKA', lon: 9.05, lat: 42.15, size: 0.8 },
  { name: 'NAVARRA', lon: -1.6, lat: 42.7, size: 0.8 }, { name: 'ARAGÓN', lon: 0.2, lat: 41.9, size: 0.9 }, { name: 'KASTILIEN', lon: -4.3, lat: 42.2, size: 0.9 },
  { name: 'ITALIEN', lon: 10.5, lat: 44.6, size: 1.1 }, { name: 'DAS REICH', lon: 9.6, lat: 51.2, size: 1.3 }, { name: 'DÄNEMARK', lon: 10.9, lat: 55.55, size: 0.9 },
  { name: 'Biskaya', lon: -3.5, lat: 45.3, size: 1.1, sea: true }, { name: 'Mittelmeer', lon: 5.2, lat: 42.4, size: 1.1, sea: true },
  { name: 'Ligurisches Meer', lon: 8.7, lat: 43.5, size: 0.8, sea: true }, { name: 'Adria', lon: 14.0, lat: 43.6, size: 0.9, sea: true }, { name: 'Ostsee', lon: 14.5, lat: 54.9, size: 0.9, sea: true },
  { name: 'SACHSEN', lon: 10.3, lat: 52.6, size: 0.9 }, { name: 'WESTFALEN', lon: 7.9, lat: 51.75, size: 0.8 }, { name: 'THÜRINGEN', lon: 11.0, lat: 50.75, size: 0.8 },
  { name: 'SCHWABEN', lon: 9.4, lat: 48.25, size: 0.9 }, { name: 'BAYERN', lon: 12.2, lat: 48.4, size: 1 }, { name: 'ÖSTERREICH', lon: 15.2, lat: 47.95, size: 0.9 },
  { name: 'BÖHMEN', lon: 14.3, lat: 49.7, size: 1 }, { name: 'MEISSEN', lon: 13.1, lat: 51.3, size: 0.7 }, { name: 'BRANDENBURG', lon: 13.2, lat: 52.6, size: 0.8 },
  { name: 'POMMERN', lon: 15.0, lat: 53.75, size: 0.8 }, { name: 'RHEINLAND', lon: 7.2, lat: 50.4, size: 0.8 }, { name: 'SCHONEN', lon: 13.5, lat: 55.85, size: 0.8 },
  { name: 'JÜTLAND', lon: 9.2, lat: 56.5, size: 0.8 }, { name: 'Kattegat', lon: 11.4, lat: 56.75, size: 0.8, sea: true },
];

// Hallen heißen je nach Land anders
const HALL_NAME = { en: 'Sächsische Halle', wa: 'Walisische Fürstenhalle', sc: 'Halle eines Clanherrn', ir: 'Halle eines irischen Königs' };
export function siteTypeName(s) { return s.baron ? 'Burg eines Barons' : s.type === 'halle' && HALL_NAME[s.realm] ? HALL_NAME[s.realm] : TYPE_NAME[s.type]; }
export const TYPE_NAME = {
  spieler: 'Dein Burgstall', stadt: 'Stadt', markt: 'Marktflecken', halle: 'Sächsische Halle', burg: 'Burg',
  abtei: 'Abtei', lager: 'Lager', dorf: 'Dorf', mine: 'Erzgrube', einsiedelei: 'Mystischer Ort',
};

// ---------------------------------------------------------------- Aussehen
export const LOOKS = {
  spieler: { tunic: '#2c4f86', trim: '#d8b54a' },
  gefolge: { tunic: '#4d74ad', trim: '#d8b54a' },
  bandit: { tunic: '#6b5a45', trim: '#3d3328', hood: '#4e4234' },
  raubritter: { tunic: '#2d2a28', trim: '#8c2f2a' },
  soldat: { tunic: '#a33b32', trim: '#e0d6c0' },
  vogt: { tunic: '#7d2a52', trim: '#d8b54a' },
  gaukler: { tunic: '#c8402e', trim: '#e8d070' },
  post: { tunic: '#23402e', trim: '#d8b84a' },
  haendler: { tunic: '#3d6fa3', trim: '#e0c070' },
  wache: { tunic: '#556b7d', trim: '#c9c2b0' },
  wald: { tunic: '#3f6b2f', trim: '#2c4a20', hood: '#355a28' },
  franken: { tunic: '#3a56a8', trim: '#e8cf5a' },
  sachsen: { tunic: '#5b8a3c', trim: '#d8c070' },
  bauer: { tunic: '#9a8461', trim: '#6e5c40' },
  moench: { tunic: '#6a5240', trim: '#3a2c22', hood: '#5c4636' },
  pilger: { tunic: '#7d6d58', trim: '#3a2c22', hood: '#5e5040' },
};
// Livree der Bewaffneten je Partei: kräftig, damit man die Seiten im Gewühl unterscheidet (Waffenrock und Ring am Boden)
export const LIVERY = { normannen: '#d2382a', sachsen: '#3f9e32', franken: '#2c62d6', waldleute: '#8a9a2a', gilde: '#a052d0', kirche: '#e0c25a', schotten: '#1fa2b4', iren: '#e8822c', kaiser: '#2a2826', welfen: '#d0508e', daenen: '#ececec' };
// Wappenfarben zur Wahl im Startmenü
export const HERALDRY = [
  { id: 'blau', name: 'Königsblau', color: '#2c4f86' },
  { id: 'rot', name: 'Blutrot', color: '#9a2f2a' },
  { id: 'gruen', name: 'Waldgrün', color: '#3f6b2f' },
  { id: 'purpur', name: 'Purpur', color: '#5e2f6e' },
  { id: 'ocker', name: 'Ocker', color: '#a8791f' },
  { id: 'schwarz', name: 'Rabenschwarz', color: '#2b2a2e' },
];

export const PEASANT_TUNICS = ['#9a8461', '#8a6e4b', '#a8946a', '#7d6a55', '#94704a', '#b0a07a', '#8c5f45', '#6f7a55'];
export const HAIR = ['#3b2a1e', '#5a3d26', '#8a6a3a', '#c9a35a', '#2a2420', '#7a3a1e', '#9a9088'];

// ---------------------------------------------------------------- Namen
export const NAMES_M = ['Aelfric', 'Eadric', 'Wulfstan', 'Oswin', 'Godwin', 'Leofric', 'Edgar', 'Cuthbert', 'Osric', 'Aldhelm',
  'Beorn', 'Cenric', 'Dunstan', 'Hereward', 'Wat', 'Hob', 'Dickon', 'Tom', 'Jack', 'Will', 'Ranulf', 'Hugo', 'Raoul',
  'Gilbert', 'Renaud', 'Thibaut', 'Alain', 'Ivo', 'Walter', 'Simon', 'Roger', 'Odo', 'Ulf', 'Brand'];
export const NAMES_F = ['Aelfgifu', 'Edith', 'Godgifu', 'Hilda', 'Mildred', 'Wynflaed', 'Alys', 'Maud', 'Joan', 'Agnes', 'Emma', 'Matilda', 'Gytha', 'Eadgyth'];
export const EPITHETS = ['Langbein', 'Eisenhand', 'vom Moor', 'aus Wetherby', 'von der Küste', 'Schnellpfeil', 'Rabenhaar', 'Bärentatze', 'Krummnase',
  'von der Furt', 'Zweifinger', 'Steinbrecher', 'Flinkfinger', 'vom Weiher', 'Eichenherz', 'Graumantel', 'Rotbart', 'Hammerfaust', 'Kiesel'];

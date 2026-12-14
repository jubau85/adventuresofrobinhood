// Zentrale Spieldaten. Alles, was Balancing ist, steht hier.
import { ORTE_1194 } from './orte1194.js';
import { DOERFER } from './doerfer.js';

export const TW = 64;            // Kachelbreite in Pixeln (isometrisch)
export const TH = 32;            // Kachelhöhe
// Maßstab: Felder je 800 m. Seit 0.8.15 war die Karte doppelt so groß bei gleichen Orten (ein Feld gut 400 m), seit 0.8.41
// noch einmal: ein Feld ist gut 200 m, die Wege zwischen den Orten sind viermal so lang wie vor 0.8.15, Orte, Häuser,
// Figuren und Flüsse so groß wie vorher. Das Spiel läuft nur noch als Desktop-Anwendung (Electron), nicht mehr im Browser.
export const MAP_S = 4;
export const MAP = 12256;        // Kartengröße in Kacheln (eine Kachel gut 200 m); Ostrand 24,3° Ost (Livland, Makedonien), Südrand 36,9° Nord (Andalusien, Sizilien)
// Maßstab gegenüber der Karte mit 512 Kacheln: Reichweiten zwischen Orten wachsen mit MAP_K, Anzahlen mit der Fläche.
// Seit Schottland und Irland dazugekommen sind, ist die Karte größer, der Maßstab der Kacheln aber derselbe: MAP_K bleibt 2,
// die Landfläche ist um rund die Hälfte gewachsen, mit ganz Frankreich noch einmal auf das Doppelte (MAP_AREA begrenzt
// die Wegsuche über weite Strecken).
// Mit der doppelten Karte (MAP_S 2) verdoppelten sich die Reichweiten (MAP_K 4), Höfe, Lager und Hügel gab es doppelt so
// viele (MAP_AREA 24). Seit 0.8.41 (MAP_S 4) sind es MAP_K 8 und MAP_AREA 48: Auf der 16-fachen Fläche der ersten Karte
// liegen die Höfe weniger dicht, zwischen den Orten ist mehr Raum.
export const MAP_K = 2 * MAP_S, MAP_AREA = 12 * MAP_S;
export const CHUNK = 8;          // Kacheln pro Render-Chunk
export const HMAX = 52;          // größte Geländehöhe in Pixeln
export const DAY_LEN = 240;      // Sekunden Echtzeit pro Spieltag
export const DAYS_PER_SEASON = 6;
export const SEASONS = ['Frühling', 'Sommer', 'Herbst', 'Winter'];
export const SAVE_KEY = 'a-knights-tale-v4';
export const SAVE_VERSION = 13;   // 13: Lehnswesen (Herren statt Barone); 12: Orte der Herrschaften 1194; 11: Karte mit 12256 Feldern (ein Feld gut 200 m); 5: Karte mit 1024 Kacheln, 6: mit Schottland und Irland (1536 Kacheln), 7: mit ganz Frankreich (2448), 8: mit dem Reich und Dänemark, 9: doppelter Maßstab (6128)

// Die Karte bildet England, Wales, Schottland, Irland und ganz Frankreich bis zu den Pyrenäen und Korsika ab, dazu die
// Ränder der Nachbarn (Spanien, Italien, das Reich, Dänemark, Südschweden). Kachel x zeigt nach Osten, y nach Süden.
// Eine Kachel entspricht gut 800 m. Längengrade sind mit cos(51,5°) gestaucht. Gegenüber der Karte mit 1024 Kacheln liegt
// alles um 416 Kacheln weiter östlich und 512 weiter südlich (westlicher und nördlicher Rand für Irland und Schottland).
// Die Karte mit Frankreich wuchs nach Süden und Osten bei gleichem Maßstab: Britannien liegt auf denselben Kacheln.
// Mit Spanien, Italien, Ungarn und Skandinavien wuchs sie noch einmal nach Süden und Osten (3064 Kacheln).
const LAT_N = 59.0;
const D_LAT0 = 11.1 / 1536, D_LAT = D_LAT0 / MAP_S, D_LON = D_LAT / 0.6225;
// Der West- und der Nordrand liegen fest (416 Felder des alten Maßstabs westlich von 6,4° West)
export const GEO = { lonW: -6.4 - 416 * (D_LAT0 / 0.6225), latN: LAT_N, dLat: D_LAT, dLon: D_LON };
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
export const GEO_SCALE = 3.2 * MAP_S;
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
    name: 'Kaiser und Reich', short: 'Kaiserliche', color: '#3d3a36', rivals: ['welfen', 'daenen', 'lombarden', 'sizilien'],
    desc: 'Kaiser Heinrich VI. aus dem Haus der Staufer und seine Reichsfürsten. Er hielt König Richard gefangen, bis England ein Königslösegeld zahlte, und greift jetzt nach Sizilien.',
    ally: 'Auf den Märkten des Reiches kaufst und verkaufst du besser, Reichsritter stärken deine Burg (+10 Verteidigung).',
  },
  welfen: {
    name: 'Welfen', short: 'Welfen', color: '#a8467a', rivals: ['kaiser'],
    desc: 'Heinrich der Löwe, einst Herzog von Sachsen und Bayern, Schwager König Richards. Der Kaiser hat ihm die Herzogtümer genommen, Braunschweig und Lüneburg sind ihm geblieben.',
    ally: 'Welfische Ritter stärken deine Burg (+15 Verteidigung).',
  },
  daenen: {
    name: 'Dänische Krone', short: 'Dänen', color: '#8e9aa3', rivals: ['kaiser', 'schweden', 'norweger'],
    desc: 'König Knut VI., sein Bruder Waldemar und Erzbischof Absalon. Die Dänen beherrschen die Ostsee bis Pommern, und König Philipp hat ihre Prinzessin Ingeborg am Tag nach der Hochzeit verstoßen.',
    ally: 'Dänische Häfen verlangen keinen Fährlohn, dänische Krieger stärken deine Burg (+10 Verteidigung).',
  },
  // Polen und das Baltikum (seit der Karte mit Polen)
  kleinpolen: {
    name: 'Seniorat Krakau', short: 'Krakauer', color: '#8f1d3c', rivals: ['grosspolen', 'balten'],
    desc: 'Kasimir der Gerechte hält als Seniorherzog Krakau, Sandomierz und Masowien. Er ist krank, sein Sohn Leszek ist ein Kind, und die Herren von Krakau wollen keinen anderen Herzog als ihn.',
    ally: 'Krakauer Ritter stärken deine Burg (+10 Verteidigung), und auf den Märkten Polens kaufst du Salz und Blei billiger.',
  },
  grosspolen: {
    name: 'Großpolen und Schlesien', short: 'Großpolen', color: '#5c4630', rivals: ['kleinpolen', 'balten'],
    desc: 'Mieszko der Alte aus Gnesen und Posen war schon einmal Seniorherzog, bis die Krakauer ihn vertrieben. Mit seinen Söhnen und den schlesischen Vettern wartet er auf seine Stunde.',
    ally: 'Großpolnische Krieger stärken deine Burg (+10 Verteidigung).',
  },
  balten: {
    name: 'Pruzzen und Kuren', short: 'Balten', color: '#4f6b5a', rivals: ['kleinpolen', 'grosspolen', 'daenen'],
    desc: 'Die heidnischen Stämme an der Bernsteinküste, in den Sümpfen Masurens und an den Dünen Kurlands. Sie verehren ihre Götter in heiligen Hainen und dulden weder Mönch noch Herzog.',
    ally: 'Die Bernsteinsammler verkaufen dir Bernstein und Wachs billiger, und kein Pruzze überfällt dich.',
  },
  // Die neuen Länder: Niederlande, Skandinavien, Österreich, Hochburgund, Ungarn, Italien, Sizilien und die iberischen Reiche
  holland: {
    name: 'Grafschaft Holland', short: 'Holländer', color: '#c4581e', rivals: ['brabant'],
    desc: 'Graf Dirk VII. herrscht über Holland, Zeeland und die Marschen an der Küste. Seine Leute bauen Deiche gegen das Meer und streiten mit Brabant und dem Bischof von Utrecht um jeden Fußbreit Land.',
    ally: 'Holländische Fährleute setzen dich in den Niederlanden ohne Fährlohn über, holländische Krieger stärken deine Burg (+10 Verteidigung).',
  },
  brabant: {
    name: 'Herzogtum Brabant', short: 'Brabanter', color: '#6a5a14', rivals: ['holland'],
    desc: 'Herzog Heinrich I. sammelt Löwen, Brüssel, Antwerpen und die Kaufstädte an der Schelde. Seine Söldner, die Brabanzonen, kämpfen auf allen Schlachtfeldern Europas, und mit Holland liegt er in Fehde.',
    ally: 'Brabanter Söldner stärken deine Burg (+10 Verteidigung), auf den Märkten der Niederlande handelst du günstiger.',
  },
  schweden: {
    name: 'Krone Schweden', short: 'Schweden', color: '#4a7ab0', rivals: ['daenen'],
    desc: 'König Knut Eriksson herrscht über Svealand und Götaland, Jarl Birger Brosa führt die Kriegsflotte. Die Sverkerer am dänischen Hof warten auf ihre Stunde, und an der Grenze zu Schonen ist Streit nie weit.',
    ally: 'Schwedische Krieger stärken deine Burg (+10 Verteidigung), auf den Märkten Schwedens handelst du günstiger.',
  },
  norweger: {
    name: 'König Sverre und die Birkebeiner', short: 'Birkebeiner', color: '#8a7a50', rivals: ['daenen'],
    desc: 'Sverre, der Priester von den Färöern, hat sich mit den Birkebeinern, den Männern mit Birkenrinde an den Beinen, die Krone Norwegens erkämpft. Der Papst hat ihn gebannt, und die Bagler im Süden wollen ihn stürzen, mit dänischer Hilfe.',
    ally: 'Norwegische Schiffer setzen dich in Norwegen ohne Fährlohn über, Birkebeiner stärken deine Burg (+10 Verteidigung).',
  },
  babenberger: {
    name: 'Herzog von Österreich', short: 'Babenberger', color: '#a82830', rivals: ['ungarn'],
    desc: 'Leopold V. von Babenberg, Herzog von Österreich und seit zwei Jahren auch der Steiermark. In Dürnstein hielt er König Richard gefangen, mit dem Lösegeld baut er Wien aus, und der Papst hat ihn dafür gebannt.',
    ally: 'Österreichische Ritter stärken deine Burg (+15 Verteidigung), auf den Märkten Österreichs handelst du günstiger.',
  },
  ungarn: {
    name: 'Krone Ungarn', short: 'Ungarn', color: '#8a4a1e', rivals: ['babenberger',  'venedig'],
    desc: 'Béla III., am Hof von Byzanz erzogen, ist der reichste König des Abendlands. Von Gran aus herrscht er über Ungarn, Kroatien und Dalmatien und streitet mit Venedig um Zara.',
    ally: 'Ungarische Reiter stärken deine Burg (+10 Verteidigung), auf den Märkten Ungarns handelst du günstiger.',
  },
  zaehringer: {
    name: 'Herzog von Zähringen', short: 'Zähringer', color: '#c08a20', rivals: ['savoyen'],
    desc: 'Berthold V. von Zähringen, Rektor von Burgund, gründet Städte wie andere Burgen: Bern an der Aare ist sein jüngstes Werk. Der burgundische Adel hasst ihn, und Savoyen greift nach der Waadt.',
    ally: 'Zähringische Burgmannen stärken deine Burg (+15 Verteidigung).',
  },
  savoyen: {
    name: 'Grafschaft Savoyen', short: 'Savoyer', color: '#b03050', rivals: ['zaehringer'],
    desc: 'Der junge Graf Thomas hält die Pässe über die Alpen, den Mont Cenis und den Großen Sankt Bernhard. Wer nach Italien will, zahlt in Susa, Aosta oder Chillon seinen Zoll.',
    ally: 'Savoyische Wächter stärken deine Burg (+10 Verteidigung), in Hochburgund und Savoyen handelst du günstiger.',
  },
  lombarden: {
    name: 'Lombardischer Bund', short: 'Lombarden', color: '#8a8a8a', rivals: ['kaiser'],
    desc: 'Mailand, Brescia, Bologna, Verona und ihre Bundesgenossen haben Barbarossa bei Legnano geschlagen. Sie wählen ihre Konsuln selbst und trauen dem Sohn des Kaisers so wenig wie dem Vater.',
    ally: 'Auf den Märkten Italiens handelst du günstiger, Bürgermilizen stärken deine Burg (+5 Verteidigung).',
  },
  venedig: {
    name: 'Republik Venedig', short: 'Venezianer', color: '#7a1428', rivals: ['ungarn'],
    desc: 'Der greise, fast blinde Doge Enrico Dandolo lenkt die Stadt in der Lagune. Venedigs Galeeren beherrschen die Adria, und Zara, das sich Ungarn unterworfen hat, will er zurück.',
    ally: 'Venezianische Kaufleute: bessere Preise in Italien und Dalmatien.',
  },
  sizilien: {
    name: 'Königreich Sizilien', short: 'Sizilianer', color: '#3a3a8a', rivals: ['kaiser'],
    desc: 'Tankred von Lecce, ein Enkel Rogers II., hat sich zum König krönen lassen, obwohl Konstanze, die Frau des Kaisers, die Erbin ist. In Palermo leben Normannen, Griechen und Araber unter einem Dach, und der Kaiser rüstet zum Feldzug.',
    ally: 'Sarazenische Bogenschützen stärken deine Burg (+10 Verteidigung), auf den Märkten Siziliens handelst du günstiger.',
  },
  kastilien: {
    name: 'Krone Kastilien', short: 'Kastilier', color: '#9a2020', rivals: ['almohaden',  'leon',  'navarra'],
    desc: 'Alfons VIII. hat Cuenca erobert und baut an der Grenze gegen die Almohaden Burg um Burg. Mit León und Navarra liegt er im Streit, mit Aragón ist er verbündet, und seine Frau Eleonore ist König Richards Schwester.',
    ally: 'Kastilische Ritter stärken deine Burg (+15 Verteidigung).',
  },
  leon: {
    name: 'Krone León', short: 'Leonesen', color: '#6a2a7a', rivals: ['kastilien',  'portugal'],
    desc: 'Der junge Alfons IX. hat sich vor seinem Vetter von Kastilien beugen müssen. Er hat als Erster die Städte zur Versammlung nach León gerufen und sucht Verbündete, notfalls bei den Almohaden.',
    ally: 'Leonesische Ritter stärken deine Burg (+10 Verteidigung).',
  },
  aragon: {
    name: 'Krone Aragón', short: 'Aragonesen', color: '#c09a10', rivals: ['navarra',  'almohaden'],
    desc: 'Alfons II. ist König von Aragón, Graf von Barcelona und Herr der Provence. Troubadoure singen an seinem Hof, und die Kaufleute aus Barcelona fahren über das ganze Mittelmeer.',
    ally: 'Katalanische Kaufleute: bessere Preise in Aragón; aragonesische Krieger stärken deine Burg (+10 Verteidigung).',
  },
  navarra: {
    name: 'Königreich Navarra', short: 'Navarresen', color: '#2e5e5e', rivals: ['kastilien',  'aragon'],
    desc: 'Zwischen Kastilien und Aragón behauptet sich das kleine Navarra. Sancho der Weise ist alt; sein Sohn Sancho, ein Riese von Gestalt, führt das Heer, und seine Schwester Berengaria ist die Frau König Richards.',
    ally: 'Navarresische Krieger stärken deine Burg (+10 Verteidigung).',
  },
  portugal: {
    name: 'Königreich Portugal', short: 'Portugiesen', color: '#1e3a7a', rivals: ['almohaden',  'leon'],
    desc: 'Sancho I., der Städtegründer, besiedelt das Land zwischen Mondego und Tejo. Silves hat er mit Kreuzfahrern genommen und wieder verloren, und die Almohaden stehen wieder am Tejo.',
    ally: 'Portugiesische Ritter stärken deine Burg (+10 Verteidigung), auf den Märkten Portugals handelst du günstiger.',
  },
  almohaden: {
    name: 'Kalifat der Almohaden', short: 'Almohaden', color: '#2a6a4a', rivals: ['kastilien',  'portugal',  'aragon'],
    desc: 'Kalif Abu Yusuf Yaqub al-Mansur herrscht von Marrakesch bis Sevilla. Die Almohaden sind strenge Bekenner der Einheit Gottes, und al-Mansur sammelt ein großes Heer, um die Christen hinter den Tajo zurückzuwerfen.',
    ally: 'Die Märkte von al-Andalus stehen dir offen: bessere Preise, und Berberreiter stärken deine Burg (+10 Verteidigung).',
  },
};
export const FACTION_IDS = Object.keys(FACTIONS);
// Die Partei im Dativ („unterwirft sich den Holländern“, „steht zu der Kirche“), für Meldungen und ihre Übersetzung
export function factionDat(id) {
  const s = FACTIONS[id] ? FACTIONS[id].short : id;
  return /^(Kirche|Gilde)$/.test(s) ? `der ${s}` : `den ${s}${/n$/.test(s) ? '' : 'n'}`;
}
// Was ein Bündnis mit den Parteien der neuen Länder bringt: Verteidigung der Burg, bessere Preise in ihren Ländern
export const ALLY_DEFENSE = { holland: 10, brabant: 10, schweden: 10, norweger: 10, babenberger: 15, ungarn: 10, zaehringer: 15, savoyen: 10, lombarden: 5,
  sizilien: 10, kastilien: 15, leon: 10, aragon: 10, navarra: 10, portugal: 10, almohaden: 10 };
export const ALLY_TRADE = { brabant: ['nl'], schweden: ['se'], babenberger: ['at'], ungarn: ['hu'], savoyen: ['ch'], lombarden: ['it'], venedig: ['it', 'hu'],
  sizilien: ['si'], aragon: ['ar'], portugal: ['pt'], almohaden: ['an'] };

// ---------------------------------------------------------------- Waren
export const GOODS = {
  // cat: nahrung, rohstoff, ware (verarbeitet), luxus. Was woher kommt und was daraus wird: wirtschaft.js
  getreide: { name: 'Getreide', base: 6, cat: 'rohstoff' },
  brot: { name: 'Brot', base: 4, cat: 'nahrung' },
  fleisch: { name: 'Fleisch', base: 12, cat: 'nahrung' },
  hering: { name: 'Salzhering', base: 9, cat: 'nahrung' },
  bier: { name: 'Bier', base: 10, cat: 'nahrung' },
  wein: { name: 'Wein', base: 30, cat: 'nahrung' },
  met: { name: 'Met', base: 18, cat: 'nahrung' },
  honig: { name: 'Honig', base: 12, cat: 'nahrung' },
  oel: { name: 'Olivenöl', base: 16, cat: 'nahrung' },
  holz: { name: 'Holz', base: 8, cat: 'rohstoff' },
  stein: { name: 'Stein', base: 12, cat: 'rohstoff' },
  eisen: { name: 'Eisen', base: 24, cat: 'rohstoff' },
  kupfer: { name: 'Kupfer', base: 26, cat: 'rohstoff' },
  blei: { name: 'Blei', base: 16, cat: 'rohstoff' },
  zinn: { name: 'Zinn', base: 22, cat: 'rohstoff' },
  silber: { name: 'Silber', base: 60, cat: 'rohstoff' },
  salz: { name: 'Salz', base: 18, cat: 'rohstoff' },
  wolle: { name: 'Wolle', base: 14, cat: 'rohstoff' },
  flachs: { name: 'Flachs', base: 7, cat: 'rohstoff' },
  haeute: { name: 'Häute', base: 9, cat: 'rohstoff' },
  felle: { name: 'Felle', base: 20, cat: 'rohstoff' },
  farbstoff: { name: 'Färberwaid und Krapp', base: 15, cat: 'rohstoff' },
  stahl: { name: 'Stahl', base: 40, cat: 'ware' },
  leder: { name: 'Leder', base: 24, cat: 'ware' },
  tuch: { name: 'Feines Tuch', base: 45, cat: 'ware' },
  leinen: { name: 'Leinen', base: 22, cat: 'ware' },
  pergament: { name: 'Pergament', base: 30, cat: 'ware' },
  kerzen: { name: 'Kerzen', base: 20, cat: 'ware' },
  glas: { name: 'Glas', base: 35, cat: 'ware' },
  papier: { name: 'Papier', base: 40, cat: 'ware' },
  alaun: { name: 'Alaun', base: 30, cat: 'ware' },
  buecher: { name: 'Bücher', base: 120, cat: 'luxus' },
  seide: { name: 'Seide', base: 90, cat: 'luxus' },
  zucker: { name: 'Zucker', base: 50, cat: 'luxus' },
  gewuerze: { name: 'Pfeffer und Gewürze', base: 80, cat: 'luxus' },
  // Handwerkswaren (0.8.52, gewerke.js): was Schmiede, Holz- und Lederhandwerker, Schneider, Töpfer und Goldschmiede für
  // den Markt machen; Burgen und Städte brauchen sie, Dörfer ein wenig
  werkzeug: { name: 'Werkzeug und Hufeisen', base: 42, cat: 'ware' },
  naegel: { name: 'Nägel', base: 8, cat: 'ware' },
  waffen: { name: 'Waffen', base: 75, cat: 'ware' },
  balken: { name: 'Bauholz', base: 32, cat: 'ware' },
  truhen: { name: 'Truhen und Bänke', base: 40, cat: 'ware' },
  faesser: { name: 'Fässer', base: 24, cat: 'ware' },
  holzgeschirr: { name: 'Schüsseln und Becher', base: 4, cat: 'ware' },
  raeder: { name: 'Räder und Karren', base: 72, cat: 'ware' },
  kleider: { name: 'Kleider', base: 50, cat: 'ware' },
  schuhe: { name: 'Schuhe', base: 16, cat: 'ware' },
  saettel: { name: 'Sättel und Zaumzeug', base: 80, cat: 'ware' },
  toepferware: { name: 'Töpferware', base: 4, cat: 'ware' },
  schmuck: { name: 'Schmuck und Silbergerät', base: 100, cat: 'luxus' },
  // Fernware: gibt es im Königreich nicht, nur über See aus Norwegen, Dänemark und von der Ostsee (nordsee.js)
  stockfisch: { name: 'Stockfisch', base: 16, fern: true, cat: 'nahrung' },
  teer: { name: 'Teer', base: 14, fern: true, cat: 'rohstoff' },
  wachs: { name: 'Wachs', base: 28, fern: true, cat: 'rohstoff' },
  bernstein: { name: 'Bernstein', base: 55, fern: true, cat: 'luxus' },
  pelze: { name: 'Pelze', base: 70, fern: true, cat: 'luxus' },
  walrosszahn: { name: 'Walrosszahn', base: 90, fern: true, cat: 'luxus' },
  gerfalke: { name: 'Gerfalken', base: 150, fern: true, cat: 'luxus' },
};
export const GOOD_CATS = { nahrung: 'Nahrung', rohstoff: 'Rohstoffe', ware: 'Werkstoffe und Waren', luxus: 'Kostbarkeiten' };
export const GOOD_IDS = Object.keys(GOODS);
// Waren, die im Land selbst erzeugt werden (ohne Fernware)
export const LAND_GOODS = GOOD_IDS.filter((g) => !GOODS[g].fern);

// ---------------------------------------------------------------- Ausrüstung
// kg: Gewicht für das Gedränge in der Schlacht (units.js, massOf): Mensch 70 kg, dazu Rüstung (mit Helm), Schild, Waffe;
// zu Pferd zählt das Pferd mit
export const ITEMS = {
  knueppel: { name: 'Knüppel', slot: 'waffe', kg: 1.5, kind: 'keule', atk: 2, range: 1.15, cd: 1.0, price: 8, tier: 0 },
  // Pilgerstab (W39): Pilger stützen sich darauf und wehren sich damit; etwas mehr Reichweite als ein Knüppel
  pilgerstab: { name: 'Pilgerstab', slot: 'waffe', kg: 1.3, kind: 'stab', atk: 2, range: 1.45, cd: 1.1, price: 6, tier: 0 },
  kurzschwert: { name: 'Kurzschwert', slot: 'waffe', kg: 1.2, kind: 'schwert', atk: 4, range: 1.2, cd: 0.95, price: 45, tier: 1 },
  speer: { name: 'Speer', slot: 'waffe', kg: 2, kind: 'speer', atk: 4, range: 1.7, cd: 1.15, price: 35, tier: 1 },
  // Lanze: zu Pferd im Ansturm verheerend (units.js, attack), kann dabei splittern; zu Fuß ein langer, langsamer Speer
  lanze: { name: 'Lanze', slot: 'waffe', kg: 4, kind: 'lanze', atk: 5, range: 1.9, cd: 1.5, price: 120, tier: 2, lance: true },
  kurzbogen: { name: 'Kurzbogen', slot: 'waffe', kg: 0.8, kind: 'bogen', atk: 4, range: 6, cd: 1.6, ranged: true, twoHanded: true, price: 50, tier: 1 },
  langschwert: { name: 'Langschwert', slot: 'waffe', kg: 1.5, kind: 'schwert', atk: 7, range: 1.3, cd: 1.05, price: 150, tier: 2 },
  streitaxt: { name: 'Streitaxt', slot: 'waffe', kg: 2.5, kind: 'axt', atk: 9, range: 1.2, cd: 1.35, price: 170, tier: 2 },
  langbogen: { name: 'Langbogen', slot: 'waffe', kg: 1.2, kind: 'bogen', atk: 7, range: 8, cd: 1.8, ranged: true, twoHanded: true, price: 190, tier: 2 },
  armbrust: { name: 'Armbrust', slot: 'waffe', kg: 4, kind: 'armbrust', atk: 10, range: 7, cd: 2.6, ranged: true, twoHanded: true, price: 210, tier: 2 },
  ritterschwert: { name: 'Ritterschwert', slot: 'waffe', kg: 1.6, kind: 'schwert', atk: 11, range: 1.35, cd: 1.0, price: 440, tier: 3 },
  kriegshammer: { name: 'Kriegshammer', slot: 'waffe', kg: 2.5, kind: 'hammer', atk: 14, range: 1.25, cd: 1.5, durch: 4, price: 480, tier: 3 },
  eibenbogen: { name: 'Eibenbogen', slot: 'waffe', kg: 1.2, kind: 'bogen', atk: 10, range: 9, cd: 1.7, ranged: true, twoHanded: true, price: 460, tier: 3 },
  // Weitere Waffen der Zeit (tools/waffen_neu.py). durch: so viel Rüstungsschutz geht beim Treffer verloren (Wucht gegen
  // Kette und Helm). Wurfspeere und Schleuder schießen wie Bögen, lassen aber den Schild am Arm.
  dolch: { name: 'Dolch', slot: 'waffe', kg: 0.4, kind: 'schwert', atk: 3, range: 1.0, cd: 0.75, price: 20, tier: 0 },
  beil: { name: 'Handbeil', slot: 'waffe', kg: 1.0, kind: 'axt', atk: 5, range: 1.1, cd: 1.1, price: 28, tier: 0 },
  schleuder: { name: 'Schleuder', slot: 'waffe', kg: 0.3, kind: 'schleuder', atk: 3, range: 6.5, cd: 1.5, ranged: true, price: 6, tier: 0 },
  wurfspeer: { name: 'Wurfspeere', slot: 'waffe', kg: 3, kind: 'wurfspeer', atk: 7, range: 4.5, cd: 2.4, ranged: true, price: 40, tier: 1 },
  falchion: { name: 'Falchion', slot: 'waffe', kg: 1.4, kind: 'schwert', atk: 8, range: 1.25, cd: 1.1, price: 190, tier: 2 },
  streitkolben: { name: 'Streitkolben', slot: 'waffe', kg: 2, kind: 'keule', atk: 9, range: 1.15, cd: 1.25, durch: 3, price: 240, tier: 2 },
  daenenaxt: { name: 'Dänenaxt', slot: 'waffe', kg: 3, kind: 'axt', atk: 13, range: 1.5, cd: 1.65, durch: 2, twoHanded: true, price: 320, tier: 3 },
  // Bauerngerät als Waffe (Bauernaufgebot, kein Schild): die Mistgabel sticht wie ein kurzer Speer und hält Reiter auf
  // Abstand, die Sense mäht mit beiden Händen weit und langsam, die Feldhacke hackt wie ein schweres Beil. bauer: gibt es
  // nicht beim Schmied zu kaufen, die Leute bringen es vom Hof mit
  mistgabel: { name: 'Mistgabel', slot: 'waffe', kg: 1.8, kind: 'speer', atk: 3, range: 1.6, cd: 1.15, price: 6, tier: 0, bauer: true },
  sense: { name: 'Sense', slot: 'waffe', kg: 2.2, kind: 'axt', atk: 5, range: 1.5, cd: 1.6, twoHanded: true, price: 8, tier: 0, bauer: true },
  feldhacke: { name: 'Feldhacke', slot: 'waffe', kg: 2, kind: 'axt', atk: 3, range: 1.25, cd: 1.25, price: 5, tier: 0, bauer: true },

  gambeson: { name: 'Gambeson', slot: 'ruestung', kg: 4, def: 2, price: 30, tier: 1 },
  lederwams: { name: 'Lederwams', slot: 'ruestung', kg: 6, def: 3, price: 60, tier: 1 },
  kettenhemd: { name: 'Kettenhemd', slot: 'ruestung', kg: 12, def: 6, slow: 0.04, price: 230, tier: 2 },
  schuppenpanzer: { name: 'Schuppenpanzer', slot: 'ruestung', kg: 14, def: 8, slow: 0.08, price: 340, tier: 2 },
  kettenruestung: { name: 'Kettenrüstung mit Topfhelm', slot: 'ruestung', kg: 22, def: 12, slow: 0.1, price: 720, tier: 3 },

  // block: wie oft der Schild einen Treffer von vorn abfängt (Pfeil bleibt stecken, Hieb gleitet ab). Je größer der Schild,
  // desto öfter; im Schildwall deckt einer den anderen (banner.js). Von der Seite halb so oft, von hinten nie.
  holzschild: { name: 'Holzschild', slot: 'schild', kg: 4, def: 1, block: 0.12, price: 15, tier: 1 },
  rundschild: { name: 'Rundschild', slot: 'schild', kg: 5, def: 2, block: 0.2, price: 45, tier: 1 },
  drachenschild: { name: 'Normannischer Langschild', slot: 'schild', kg: 7, def: 4, block: 0.32, price: 160, tier: 2 },
  wappenschild: { name: 'Wappenschild', slot: 'schild', kg: 6, def: 6, block: 0.28, price: 390, tier: 3 },
  // Pavese: mannshoher Setzschild der Stadtmilizen und Armbrustschützen, schwer zu tragen
  pavese: { name: 'Pavese', slot: 'schild', kg: 12, def: 4, block: 0.5, slow: 0.08, price: 140, tier: 2 },

  // Pferde um 1190 (seit 0.8.52 sieben statt drei; die Stallungen deiner Burg bieten je Stufe mehr): Saumpferd trägt
  // Gepäck (last: mehr Ladung), das Maultier geht sicher durch Wald und Hügel (gelaende), der Renner ist das schnelle
  // Jagd- und Kundschafterpferd, der Hengst aus Kastilien das teuerste Streitross der Zeit
  klepper: { name: 'Klepper', slot: 'pferd', kg: 380, speed: 0.45, atk: 1, def: 0, price: 120, tier: 1 },
  saumpferd: { name: 'Saumpferd', slot: 'pferd', kg: 400, speed: 0.3, atk: 0, def: 0, last: 12, price: 90, tier: 1 },
  maultier: { name: 'Maultier', slot: 'pferd', kg: 360, speed: 0.38, atk: 0, def: 1, last: 6, gelaende: 1, price: 160, tier: 1 },
  zelter: { name: 'Zelter', slot: 'pferd', kg: 420, speed: 0.7, atk: 1, def: 1, price: 320, tier: 2 },
  renner: { name: 'Renner', slot: 'pferd', kg: 430, speed: 0.9, atk: 2, def: 0, price: 520, tier: 2 },
  schlachtross: { name: 'Schlachtross', slot: 'pferd', kg: 650, speed: 0.55, atk: 4, def: 3, price: 950, tier: 3 },
  kastilier: { name: 'Hengst aus Kastilien', slot: 'pferd', kg: 620, speed: 0.68, atk: 5, def: 3, price: 1500, tier: 3 },
};
// Streitrösser: tragen die Schabracke in deinen Farben (render.js) und zählen beim Tjost voll
export const ROSS = { schlachtross: 1, kastilier: 1 };
export const SLOTS = ['waffe', 'ruestung', 'schild', 'pferd'];
export const SLOT_NAME = { waffe: 'Waffe', ruestung: 'Rüstung', schild: 'Schild', pferd: 'Pferd' };

// Was die Händler je Siedlungstyp anbieten
export const SHOPS = {
  stadt: ['dolch', 'kurzschwert', 'falchion', 'streitkolben', 'speer', 'wurfspeer', 'kurzbogen', 'langschwert', 'streitaxt', 'armbrust', 'gambeson', 'lederwams', 'kettenhemd', 'holzschild', 'rundschild', 'drachenschild', 'klepper', 'saumpferd', 'zelter'],
  burg: ['langschwert', 'ritterschwert', 'streitkolben', 'kriegshammer', 'armbrust', 'kettenhemd', 'schuppenpanzer', 'kettenruestung', 'drachenschild', 'wappenschild', 'renner', 'schlachtross'],
  halle: ['beil', 'speer', 'wurfspeer', 'streitaxt', 'daenenaxt', 'kurzbogen', 'langbogen', 'gambeson', 'lederwams', 'rundschild', 'klepper'],
  dorf: ['knueppel', 'dolch', 'beil', 'schleuder', 'speer', 'kurzbogen', 'gambeson', 'holzschild', 'klepper', 'saumpferd'],
  abtei: ['gambeson', 'lederwams', 'holzschild', 'zelter', 'maultier'],
  markt: ['dolch', 'kurzschwert', 'falchion', 'langschwert', 'daenenaxt', 'gambeson', 'kettenhemd', 'rundschild', 'drachenschild', 'wappenschild', 'klepper', 'saumpferd', 'maultier', 'zelter', 'renner', 'schlachtross'],
  lager: ['schleuder', 'kurzbogen', 'langbogen', 'eibenbogen', 'lederwams', 'speer', 'wurfspeer', 'beil'],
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

// Truppen zum Werben (banner.js). where: Ortsarten, in denen es sie gibt; realms: nur in diesen Reichen; stock: so viele
// warten dort je Woche; chance: Wahrscheinlichkeit, dass überhaupt jemand da ist; rep: nötiges Ansehen beim Herrn
export const TROOPS = {
  aufgebot: {
    name: 'Bauernaufgebot', one: 'Bauer', pl: 'Bauern', where: ['dorf', 'markt', 'halle'], cls: 'bauer', eq: { waffe: 'mistgabel' }, waffen: ['mistgabel', 'mistgabel', 'sense', 'feldhacke'], look: 'bauer',
    cost: 10, wage: 1, lv: [1, 2], stock: [5, 10], up: { to: 'speerknecht', rank: 1 }, upIn: { an: { to: 'almohade_speer', rank: 1 } },
    desc: 'Bauern mit dem, was der Hof hergibt: Mistgabel, Sense oder Feldhacke, ohne Schild. Billig und zahlreich, aber schnell entmutigt.',
  },
  dorfbogner: {
    name: 'Dorfbogner', one: 'Bogner', where: ['dorf', 'markt', 'halle'], cls: 'schuetze', eq: { waffe: 'kurzbogen' }, look: 'bauer',
    cost: 18, wage: 2, lv: [1, 2], stock: [1, 4], up: { to: 'armbruster', rank: 1 }, upIn: { an: { to: 'andalus_bogen', rank: 1 } },
    desc: 'Jäger und Hirten mit dem Kurzbogen, ohne Rüstung. Gegen Schilde richten sie wenig aus.',
  },
  langbogner: {
    name: 'Walisische Langbogner', one: 'Langbogner', where: ['dorf', 'markt', 'halle', 'stadt'], realms: ['wa'], cls: 'waldlaeufer', eq: { waffe: 'langbogen', ruestung: 'lederwams' }, look: 'wald',
    cost: 55, wage: 4, lv: [2, 3], stock: [1, 4],
    desc: 'Die Bogner aus den walisischen Tälern schießen weit und schnell.',
  },
  axtkaempfer: {
    name: 'Axtkämpfer', one: 'Axtkämpfer', where: ['dorf', 'markt', 'halle', 'stadt'], realms: ['dk', 'no', 'se', 'sc', 'ir'], cls: 'soldat', eq: { waffe: 'daenenaxt', ruestung: 'lederwams' }, look: 'sachsen',
    cost: 60, wage: 4, lv: [2, 3], stock: [2, 5], up: { to: 'sergeant', rank: 2 },
    desc: 'Männer des Nordens mit der langen Dänenaxt, beidhändig und ohne Schild: Im Keil schlagen sie Lücken in jede Reihe, Pfeile treffen sie hart.',
  },
  schleuderer: {
    name: 'Schleuderer', one: 'Schleuderer', where: ['dorf', 'markt', 'halle'], cls: 'schuetze', eq: { waffe: 'schleuder' }, look: 'bauer',
    cost: 10, wage: 1, lv: [1, 2], stock: [2, 6], up: { to: 'dorfbogner', rank: 1 },
    desc: 'Hirtenjungen mit der Schleuder. Billig und weit, doch gegen Schild und Kettenhemd richten Steine wenig aus.',
  },
  speerwerfer: {
    name: 'Speerwerfer', one: 'Speerwerfer', where: ['dorf', 'markt', 'halle'], realms: ['wa', 'ir', 'sc', 'ar', 'na', 'ka', 'le', 'pt', 'an', 'ko'], cls: 'soldat', eq: { waffe: 'wurfspeer', ruestung: 'gambeson', schild: 'rundschild' }, look: 'wald',
    cost: 30, wage: 2, lv: [1, 3], stock: [2, 5], up: { to: 'speerknecht', rank: 2 }, upIn: { an: { to: 'almohade_speer', rank: 2 } },
    desc: 'Leichtes Fußvolk aus den Bergen mit einem Bündel Wurfspeere und Rundschild: Auf kurze Entfernung treffen die Speere hart, dann geht es ins Handgemenge.',
  },
  speerknecht: {
    name: 'Speerknechte', one: 'Speerknecht', where: ['stadt', 'markt'], ohne: ['an'], cls: 'knecht', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'drachenschild' }, look: 'soldat',
    cost: 45, wage: 3, lv: [1, 3], stock: [3, 8], up: { to: 'sergeant', rank: 2 },
    desc: 'Söldner mit Speer und großem Langschild: das Rückgrat jedes Schildwalls, gut gegen Reiter.',
  },
  schwertknecht: {
    name: 'Schwertknechte', one: 'Schwertknecht', where: ['stadt'], ohne: ['an'], cls: 'reisiger', eq: { waffe: 'kurzschwert', ruestung: 'lederwams', schild: 'rundschild' }, look: 'soldat',
    cost: 60, wage: 4, lv: [2, 3], stock: [2, 6], up: { to: 'sergeant', rank: 2 },
    desc: 'Erfahrene Söldner mit Schwert und Rundschild. Stark im Handgemenge und im Keil.',
  },
  armbruster: {
    name: 'Armbrustschützen', one: 'Armbrustschütze', where: ['stadt'], ohne: ['an'], cls: 'armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, look: 'soldat',
    cost: 75, wage: 5, lv: [1, 3], stock: [1, 5],
    desc: 'Fachleute aus der Stadt: Der Bolzen schlägt durch Kettenhemden, das Spannen dauert.',
  },
  pavesier: {
    name: 'Pavesenträger', one: 'Pavesenträger', where: ['stadt'], ohne: ['an'], cls: 'knecht', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'pavese' }, look: 'soldat',
    cost: 70, wage: 4, lv: [1, 3], stock: [0, 3],
    desc: 'Hinter der mannshohen Pavese bleibt fast jeder Pfeil stecken. Langsam, aber eine Mauer.',
  },
  priester: {
    name: 'Feldgeistlicher', one: 'Feldgeistlicher', pl: 'Feldgeistliche', where: ['abtei'], ohne: ['an'], cls: 'zivil', eq: {}, look: 'pilger', priest: true,
    cost: 90, wage: 3, lv: [1, 1], stock: [0, 1], chance: 0.7,
    desc: 'Segnet vor der Schlacht sein Banner: mehr Mut zu Beginn, Verluste wiegen leichter. Er kämpft nicht und bleibt hinten.',
  },
  sergeant: {
    name: 'Berittene Sergeanten', one: 'Sergeant', where: ['burg'], ohne: ['an'], cls: 'reisiger', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'klepper' }, look: 'soldat',
    cost: 170, wage: 8, lv: [2, 3], stock: [0, 2], chance: 0.7, up: { to: 'ritter', rank: 3, cost: 600 },
    desc: 'Reiter ohne Ritterwürde. Schnell an der Flanke und gut gegen Schützen.',
  },
  ritter: {
    name: 'Ritter', one: 'Ritter', where: ['burg'], ohne: ['an'], cls: 'ritter', eq: { waffe: 'lanze', ruestung: 'kettenruestung', schild: 'wappenschild', pferd: 'schlachtross' }, sidearm: 'langschwert', look: 'soldat',
    cost: 480, wage: 18, lv: [3, 5], stock: [1, 1], chance: 0.4, rep: 10,
    desc: 'Selten und teuer. Im Ansturm mit eingelegter Lanze bricht ein Ritter jede lockere Reihe, gegen einen Schildwall voller Speere aber nicht.',
  },
  // Al-Andalus unter den Almohaden: Dort dient niemand als Ritter, Sergeant oder Speerknecht der Christen (ohne: ['an']),
  // das Heer des Kalifen hat eigene Leute. Sie tragen Turbanhelm und Kaftan (render.js, TROOP_REGION 'sarazen').
  almohade_speer: {
    name: 'Almohadische Speerträger', one: 'Speerträger', where: ['markt', 'stadt', 'burg'], realms: ['an'], cls: 'knecht', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'rundschild' }, look: 'wache',
    cost: 45, wage: 3, lv: [1, 3], stock: [3, 8], up: { to: 'kalifengarde', rank: 2 },
    desc: 'Masmuda-Berber aus dem Atlas, die Stammtruppe der Almohaden: Speer und runder Lederschild. Sie stehen in dichten Reihen und halten Reiter auf.',
  },
  andalus_bogen: {
    name: 'Andalusische Bogenschützen', one: 'Bogenschütze', where: ['markt', 'stadt'], realms: ['an'], cls: 'schuetze', eq: { waffe: 'kurzbogen', ruestung: 'gambeson' }, look: 'wache',
    cost: 50, wage: 3, lv: [1, 3], stock: [2, 6],
    desc: 'Schützen aus den Städten von al-Andalus mit dem Reflexbogen. Die Almohaden lassen sie in Reihen hinter den Speerträgern schießen.',
  },
  berber_reiter: {
    name: 'Berberreiter', one: 'Berberreiter', where: ['dorf', 'markt', 'burg'], realms: ['an'], cls: 'reisiger', eq: { waffe: 'wurfspeer', ruestung: 'lederwams', schild: 'rundschild', pferd: 'klepper' }, sidearm: 'kurzschwert', look: 'wache',
    cost: 120, wage: 6, lv: [1, 3], stock: [1, 4], up: { to: 'andalus_reiter', rank: 2, cost: 380 },
    desc: 'Leichte Reiter der Zanata ohne Panzer, mit Wurfspeeren und Lederschild: Sie umschwärmen den Feind, werfen und weichen aus, bevor er sie stellen kann. Gut gegen Schützen und lockere Reihen, gegen einen Schildwall nicht.',
  },
  andalus_reiter: {
    name: 'Andalusische Panzerreiter', one: 'Panzerreiter', where: ['burg', 'stadt'], realms: ['an'], cls: 'ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'rundschild', pferd: 'zelter' }, sidearm: 'langschwert', look: 'wache',
    cost: 360, wage: 14, lv: [2, 4], stock: [0, 2], chance: 0.5, rep: 10,
    desc: 'Schwere Reiter der andalusischen Städte und der Heerführer des Kalifen, im Kettenhemd unter dem Kaftan, mit Turbanhelm, Lanze und Lederschild. Keine Ritter mit Wappen und Topfhelm, im Ansturm aber kaum schwächer.',
  },
  kalifengarde: {
    name: 'Garde des Kalifen', one: 'Gardist', pl: 'Gardisten', where: ['stadt'], realms: ['an'], cls: 'reisiger', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'rundschild' }, look: 'wache',
    cost: 150, wage: 7, lv: [2, 4], stock: [0, 2], chance: 0.5, rep: 20,
    desc: 'Die Fußgarde um das Zelt des Kalifen, Männer aus dem Land jenseits der Sahara mit langen Speeren und großen Schilden aus Antilopenleder. Sie weichen nicht: In der Schlacht stehen sie als lebende Mauer.',
  },
  // Regionale Truppen und Sondereinheiten der übrigen Reiche (W7), jede um 1194 belegt. Helm und Tracht nach Gegend
  // (render.js, TROOP_REGION und Werbeort)
  wehrleute: {
    name: 'Wehrleute der Waffenassise', one: 'Wehrmann', pl: 'Wehrleute', where: ['dorf', 'markt', 'halle', 'stadt'], realms: ['en', 'nd'], cls: 'knecht', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'holzschild' }, look: 'soldat',
    cost: 32, wage: 2, lv: [1, 2], stock: [3, 7], up: { to: 'speerknecht', rank: 2 },
    desc: 'Freie Männer, die nach der Waffenassise König Heinrichs (1181) Speer, Eisenhut und Gambeson im Haus haben müssen. Keine Berufskrieger, aber zahlreich und billiger als Speerknechte.',
  },
  fusssergeant: {
    name: 'Sergeanten der Kommunen', one: 'Fußsergeant', pl: 'Fußsergeanten', where: ['stadt', 'markt', 'abtei'], realms: ['fr'], cls: 'knecht', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'holzschild' }, look: 'soldat',
    cost: 30, wage: 2, lv: [1, 2], stock: [4, 9], up: { to: 'speerknecht', rank: 2 },
    desc: 'In der Prisée des sergents von 1194 hat König Philipp aufschreiben lassen, wie viele Fußsergeanten jede Stadt und Abtei ihm stellt. Speer, Gambeson und Eisenhut: zahlreich und billig, aber schnell entmutigt.',
  },
  brabanzone: {
    name: 'Brabanzonen', one: 'Brabanzone', where: ['stadt', 'markt'], realms: ['fl', 'nl'], cls: 'reisiger', eq: { waffe: 'streitaxt', ruestung: 'kettenhemd', schild: 'rundschild' }, look: 'soldat',
    cost: 110, wage: 7, lv: [2, 3], stock: [1, 4], chance: 0.8, up: { to: 'sergeant', rank: 2 },
    desc: 'Söldner aus Brabant und Flandern, die gefürchtetsten Kriegsleute der Zeit: Sie dienen Richard wie Philipp, je nachdem, wer zahlt, und das Laterankonzil von 1179 hat sie gebannt. Kettenhemd, Axt und Schild, erfahren und hart, aber teuer.',
  },
  rottenknecht: {
    name: 'Rottenknechte', one: 'Rottenknecht', where: ['markt', 'burg', 'dorf'], realms: ['aq', 'ok', 'rh', 'na'], cls: 'soldat', eq: { waffe: 'falchion', ruestung: 'lederwams', schild: 'rundschild' }, look: 'soldat',
    cost: 65, wage: 4, lv: [1, 3], stock: [1, 5], up: { to: 'schwertknecht', rank: 2 },
    desc: 'Söldnerrotten aus Navarra, der Gascogne und den Bergen, die man in Aquitanien Cotereaux nennt. Mercadier führt solche Leute für König Richard. Schnell und beutegierig, mit Falchion und Rundschild.',
  },
  ministeriale: {
    name: 'Ministerialen', one: 'Dienstmann', pl: 'Dienstmannen', where: ['burg'], realms: ['de', 'at', 'ch'], cls: 'ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'klepper' }, sidearm: 'langschwert', look: 'soldat',
    cost: 300, wage: 12, lv: [2, 4], stock: [0, 2], chance: 0.6, rep: 5,
    desc: 'Unfreie Ritter im Dienst des Kaisers und der Fürsten. Sie halten Burgen und reiten im Kettenhemd mit der Lanze wie edle Ritter, sind aber an ihren Herrn gebunden. Billiger als ein freier Ritter und kaum schwächer.',
  },
  hirdmann: {
    name: 'Hirdmannen', one: 'Hirdmann', where: ['burg', 'stadt'], realms: ['dk', 'no', 'se'], cls: 'reisiger', eq: { waffe: 'langschwert', ruestung: 'kettenhemd', schild: 'rundschild' }, look: 'sachsen',
    cost: 140, wage: 7, lv: [2, 3], stock: [0, 3], chance: 0.6, rep: 10,
    desc: 'Die eidgebundene Gefolgschaft der Könige des Nordens: Kettenhemd, Spangenhelm, Schwert und Rundschild. Sie stehen in der ersten Reihe und weichen nicht.',
  },
  birkebeiner: {
    name: 'Birkebeiner', one: 'Birkebeiner', where: ['dorf', 'markt', 'halle'], realms: ['no'], cls: 'soldat', eq: { waffe: 'streitaxt', ruestung: 'lederwams', schild: 'rundschild' }, look: 'wald',
    cost: 40, wage: 3, lv: [1, 3], stock: [2, 6], up: { to: 'hirdmann', rank: 2 },
    desc: 'König Sverres Kriegsvolk, einst so arm, dass sie die Beine in Birkenrinde wickelten. Schnell in Wald und Bergen, mit Axt und Schild, gefürchtet für Überfälle bei Nacht.',
  },
  druzyna: {
    name: 'Drużyna des Herzogs', one: 'Drużynnik', pl: 'Drużynnicy', where: ['burg'], realms: ['pl'], cls: 'reisiger', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'klepper' }, sidearm: 'langschwert', look: 'soldat',
    cost: 190, wage: 9, lv: [2, 3], stock: [0, 3], chance: 0.7, rep: 5,
    desc: 'Die berittene Gefolgschaft der piastischen Herzöge, auf Kosten des Fürsten gerüstet: Kettenhemd, Spangenhelm, Speer und Schild. Schneller als die Ritter des Westens und gut im Nachsetzen.',
  },
  pruzzenreiter: {
    name: 'Pruzzische Reiter', one: 'Pruzzischer Reiter', pl: 'Pruzzische Reiter', where: ['dorf', 'halle', 'markt'], realms: ['pr'], cls: 'reisiger', eq: { waffe: 'speer', ruestung: 'lederwams', schild: 'rundschild', pferd: 'klepper' }, sidearm: 'beil', look: 'wald',
    cost: 90, wage: 5, lv: [1, 3], stock: [1, 4],
    desc: 'Heidnische Reiter aus dem Bernsteinland auf kleinen, zähen Pferden. Leicht gerüstet, schnell bei Überfällen über die Grenze, gegen eine Lanzenreihe aber verloren.',
  },
  szekler: {
    name: 'Székler-Bogenreiter', one: 'Bogenreiter', where: ['dorf', 'markt', 'burg'], realms: ['hu'], cls: 'reisiger', eq: { waffe: 'kurzbogen', ruestung: 'lederwams', pferd: 'klepper' }, look: 'sachsen',
    cost: 130, wage: 6, lv: [1, 3], stock: [1, 4],
    desc: 'Grenzwächter an den Pässen im Osten Ungarns, Reiter nach alter Art der Steppe: Sie schießen im Galopp und wenden, bevor der Feind heran ist. Ohne Panzer und gegen einen Ansturm schwerer Reiter verloren.',
  },
  genueser: {
    name: 'Genueser Armbrustschützen', one: 'Genueser', pl: 'Genueser', where: ['stadt', 'markt'], realms: ['it', 'ko'], cls: 'armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, look: 'soldat',
    cost: 95, wage: 6, lv: [2, 3], stock: [1, 4],
    desc: 'Die Armbrustschützen der Seestädte Genua und Pisa üben schon als Knaben und verdingen sich an jeden Herrn am Mittelmeer. Besser geübt als die Armbruster anderswo.',
  },
  sizil_bogen: {
    name: 'Sarazenische Bogenschützen', one: 'Bogenschütze', where: ['stadt', 'burg'], realms: ['si'], cls: 'schuetze', eq: { waffe: 'kurzbogen', ruestung: 'gambeson' }, look: 'wache',
    cost: 50, wage: 3, lv: [1, 3], stock: [1, 5],
    desc: 'Muslime aus dem Westen Siziliens, die schon den normannischen Königen als Bogenschützen dienten. Seit Kaiser Heinrich nach dem Reich greift, werben ihre Hauptleute bei jedem, der zahlt.',
  },
  stadtreiter: {
    name: 'Stadtreiter', one: 'Stadtreiter', where: ['stadt', 'markt'], realms: ['ka', 'le', 'pt'], cls: 'reisiger', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'drachenschild', pferd: 'klepper' }, sidearm: 'kurzschwert', look: 'soldat',
    cost: 115, wage: 6, lv: [1, 3], stock: [1, 4], up: { to: 'sergeant', rank: 2 },
    desc: 'Bürger der Grenzstädte, die nach ihrem Stadtrecht ein Pferd halten und dafür keine Abgaben zahlen (caballeros villanos). Sie reiten jeden Sommer auf Beute ins Land der Almohaden und kennen jeden Weg.',
  },
  ordensritter: {
    name: 'Ordensritter', one: 'Ordensritter', where: ['burg'], realms: ['ka', 'le', 'ar', 'pt'], cls: 'ritter', eq: { waffe: 'lanze', ruestung: 'kettenruestung', schild: 'wappenschild', pferd: 'schlachtross' }, sidearm: 'langschwert', look: 'soldat',
    cost: 520, wage: 15, lv: [3, 5], stock: [0, 1], chance: 0.35, rep: 20,
    desc: 'Ritter der Orden von Calatrava, Santiago und Évora und der Templer: Mönche mit dem Schwert, die an der Grenze gegen die Almohaden stehen. Strenge Zucht, schwer gerüstet, nur für Herren mit hohem Ansehen.',
  },
  almogavar: {
    name: 'Almogavaren', one: 'Almogávar', where: ['dorf', 'markt', 'halle'], realms: ['ar'], cls: 'soldat', eq: { waffe: 'wurfspeer' }, sidearm: 'dolch', look: 'wald',
    cost: 35, wage: 2, lv: [1, 3], stock: [2, 6], up: { to: 'speerwerfer', rank: 1 },
    desc: 'Hirten und Jäger aus den Bergen Aragóns und Kataloniens, die vom Beutezug ins Land der Mauren leben: zwei Wurfspieße, ein langes Messer, kein Panzer. Sie marschieren tagelang ohne Tross.',
  },
  galloway: {
    name: 'Männer aus Galloway', one: 'Galloway-Krieger', pl: 'Galloway-Krieger', where: ['dorf', 'halle', 'markt'], realms: ['sc'], cls: 'soldat', eq: { waffe: 'speer', schild: 'rundschild' }, look: 'soldat',
    cost: 22, wage: 2, lv: [1, 2], stock: [3, 8], up: { to: 'axtkaempfer', rank: 2 },
    desc: 'Die wilden Männer aus Galloway kämpfen ohne Panzer, nur mit Speer und kleinem Schild. Ihr Ansturm ist furchtbar, doch an Kettenhemden und Pfeilen zerbricht er, wie 1138 in der Standartenschlacht.',
  },
};
export const TROOP_IDS = Object.keys(TROOPS);

// Ränge der Truppen nach Erfahrung (banner.js): jeder Rang eine Stufe mehr, mehr Mut im Banner. Mit Exerzieren allein wird
// niemand mehr als „erprobt“; Veteran wird man nur in der Schlacht.
export const RANKS = [
  { name: 'Rekrut', xp: 0, mark: '' },
  { name: 'Erprobt', xp: 30, mark: '›' },
  { name: 'Veteran', xp: 90, mark: '»' },
  { name: 'Kerntruppe', xp: 200, mark: '★' },
];
// Ansehen eines Banners nach Schlachten und Siegen
export const BANNER_RANKS = [
  { name: 'neu', xp: 0 },
  { name: 'erprobt', xp: 60 },
  { name: 'bewährt', xp: 160 },
  { name: 'berühmt', xp: 360 },
];
// Beinamen, die sich Veteranen im Feld verdienen
export const VET_EPITHETS = ['der Narbige', 'Eisenfaust', 'der Standhafte', 'Schildbrecher', 'der Graue', 'Einauge', 'der Unbeugsame',
  'Bärentatze', 'der Rote', 'Hammerfaust', 'der Treue', 'Speerbrecher', 'der Schweiger', 'Wolfsherz', 'der Lange', 'Steinhaut'];

// Formationen eines Banners (banner.js). col, row: Abstand nebeneinander und zwischen den Reihen; speed: Marschtempo;
// atk, def: Angriff und Schutz; block: wie gut die Schilde decken; arrows: Schaden durch Pfeile; dodge: Pfeile, die
// vorbeigehen; charged: Wucht eines Reiteransturms; leash: wie weit einer seinen Platz für einen Gegner verlässt
export const FORMS = {
  linie: { name: 'Linie', key: '4', col: 0.9, row: 0.95, speed: 0.85, atk: 1, def: 1, block: 1, arrows: 1, charged: 1, leash: 2.2,
    text: 'Reihen hinter Reihen. Ausgewogen, ohne besondere Stärke.' },
  schildwall: { name: 'Schildwall', key: '5', col: 0.46, row: 0.52, speed: 0.4, atk: 0.85, def: 1.1, block: 1.8, arrows: 0.75, charged: 0.4, leash: 1.0, brace: true,
    text: 'Schild an Schild: Pfeile und Reiter prallen ab, aber langsam und an den Flanken verwundbar. Ein Keil bricht ihn auf.' },
  keil: { name: 'Keil', key: '6', col: 0.8, row: 0.85, speed: 0.8, atk: 1.25, def: 0.9, block: 0.9, arrows: 1.3, charged: 1.25, leash: 2.6, impact: true,
    text: 'Spitze voran: bricht Schildwall und Linie auf, aber Pfeile und Reiter von der Seite treffen schwer.' },
  locker: { name: 'Lockere Ordnung', key: '7', col: 1.6, row: 1.6, speed: 1, atk: 0.9, def: 0.85, block: 0.8, arrows: 1, dodge: 0.4, charged: 1.4, leash: 3,
    text: 'Weit auseinander: Pfeile gehen oft vorbei, doch gegen Reiter und Keil hält sie nicht.' },
};
export const FORM_IDS = Object.keys(FORMS);

// Vorlagen für Einheiten der KI-Gruppen
export const NPC_TYPES = {
  bandit: { cls: 'bandit', name: 'Wegelagerer', eq: { waffe: 'knueppel' }, lv: [1, 2], look: 'bandit' },
  bandit_bogen: { cls: 'bandit', name: 'Wilddieb', eq: { waffe: 'kurzbogen' }, lv: [1, 2], look: 'bandit' },
  bandit_boss: { cls: 'bandit', name: 'Bandenführer', eq: { waffe: 'falchion', ruestung: 'lederwams', schild: 'holzschild' }, lv: [2, 4], look: 'bandit' },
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
  // Händler der Händlerzüge (Gilde, Herren) fahren mit dem Handelskarren (render.js, WAGONS.handel)
  haendler: { cls: 'zivil', name: 'Händler', eq: { pferd: 'klepper' }, lv: [1, 1], look: 'haendler', wagon: 'handel' },
  // Grafen, Sheriffs und Bischöfe mit ihrem Gefolge (herren.js)
  graf: { cls: 'ritter', name: 'Graf', eq: { waffe: 'langschwert', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'zelter' }, lv: [3, 5], look: 'franken' },
  herr_ritter: { cls: 'ritter', name: 'Ritter des Gefolges', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'klepper' }, lv: [2, 4], look: 'soldat', sidearm: 'langschwert' },
  bischof: { cls: 'zivil', name: 'Bischof', eq: {}, lv: [2, 2], look: 'bischof' },
  kleriker: { cls: 'zivil', name: 'Domherr', eq: { waffe: 'knueppel' }, lv: [1, 1], look: 'kleriker' },
  // Verkehr auf den Wegen (verkehr.js): Bauern mit dem Karren auf dem Weg zum Markt, Pilger zu Abteien und Kathedralen
  bauer_karren: { cls: 'zivil', name: 'Bauer mit Karren', eq: { pferd: 'klepper' }, lv: [1, 1], look: 'bauer', wagon: 'karren' },
  bauer_weg: { cls: 'zivil', name: 'Bauer', eq: { waffe: 'knueppel' }, lv: [1, 1], look: 'bauer' },
  // Aufständische Bauern deiner Herrschaften (stimmung.js)
  aufruehrer: { cls: 'bandit', name: 'Aufständischer Bauer', eq: { waffe: 'knueppel' }, lv: [1, 2], look: 'bauer' },
  aufruehrer_speer: { cls: 'bandit', name: 'Aufständischer mit Spieß', eq: { waffe: 'speer' }, lv: [1, 2], look: 'bauer' },
  aufruehrer_schleuder: { cls: 'bandit', name: 'Aufständischer Schleuderer', eq: { waffe: 'schleuder' }, lv: [1, 2], look: 'bauer' },
  aufruehrer_fuehrer: { cls: 'bandit', name: 'Rädelsführer', eq: { waffe: 'beil', ruestung: 'lederwams' }, lv: [2, 3], look: 'bauer' },
  pilger: { cls: 'zivil', name: 'Pilger', eq: { waffe: 'pilgerstab' }, lv: [1, 1], look: 'pilger' },
  wache: { cls: 'soldat', name: 'Söldnerwache', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'rundschild' }, lv: [1, 2], look: 'wache' },
  waldmann: { cls: 'waldlaeufer', name: 'Waldmann', eq: { waffe: 'langbogen', ruestung: 'lederwams' }, lv: [1, 3], look: 'wald' },
  huskarl: { cls: 'soldat', name: 'Huskarl', eq: { waffe: 'daenenaxt', ruestung: 'kettenhemd' }, lv: [2, 3], look: 'sachsen' },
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
  // Polen und Balten
  polen_ritter: { cls: 'ritter', name: 'Polnischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'klepper' }, lv: [2, 3], look: 'soldat', sidearm: 'langschwert' },
  woj: { cls: 'soldat', name: 'Polnischer Krieger', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'rundschild' }, lv: [1, 3], look: 'sachsen' },
  polen_bogen: { cls: 'soldat', name: 'Polnischer Bogenschütze', eq: { waffe: 'kurzbogen', ruestung: 'lederwams' }, lv: [1, 2], look: 'sachsen' },
  pruzze: { cls: 'soldat', name: 'Pruzzischer Krieger', eq: { waffe: 'streitaxt', ruestung: 'lederwams', schild: 'rundschild' }, lv: [1, 3], look: 'wald' },
  pruzze_bogen: { cls: 'waldlaeufer', name: 'Pruzzischer Bogner', eq: { waffe: 'kurzbogen', ruestung: 'lederwams' }, lv: [1, 2], look: 'wald' },
  pruzze_reiter: { cls: 'ritter', name: 'Pruzzischer Reiter', eq: { waffe: 'speer', ruestung: 'lederwams', schild: 'rundschild', pferd: 'klepper' }, lv: [1, 3], look: 'wald' },
  // Die neuen Länder
  holl_ritter: { cls: 'ritter', name: 'Holländischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'klepper' }, lv: [2, 3], look: 'soldat', sidearm: 'langschwert' },
  holl_knecht: { cls: 'soldat', name: 'Holländischer Fußknecht', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild' }, lv: [1, 3], look: 'sachsen' },
  holl_armbrust: { cls: 'soldat', name: 'Holländischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 2], look: 'franken' },
  brab_ritter: { cls: 'ritter', name: 'Brabanter Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'klepper' }, lv: [2, 3], look: 'soldat', sidearm: 'langschwert' },
  brabanzone: { cls: 'soldat', name: 'Brabanzone', eq: { waffe: 'streitaxt', ruestung: 'kettenhemd', schild: 'rundschild' }, lv: [2, 3], look: 'raubritter' },
  brab_armbrust: { cls: 'soldat', name: 'Brabanter Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 3], look: 'franken' },
  schwede: { cls: 'soldat', name: 'Schwedischer Krieger', eq: { waffe: 'streitaxt', ruestung: 'kettenhemd', schild: 'rundschild' }, lv: [1, 3], look: 'sachsen' },
  schwede_bogen: { cls: 'soldat', name: 'Schwedischer Bogner', eq: { waffe: 'kurzbogen', ruestung: 'lederwams' }, lv: [1, 2], look: 'sachsen' },
  schweden_ritter: { cls: 'ritter', name: 'Schwedischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'rundschild', pferd: 'klepper' }, lv: [2, 3], look: 'sachsen', sidearm: 'langschwert' },
  birkebeiner: { cls: 'soldat', name: 'Birkebeiner', eq: { waffe: 'streitaxt', ruestung: 'lederwams', schild: 'rundschild' }, lv: [1, 3], look: 'wald' },
  birke_bogen: { cls: 'waldlaeufer', name: 'Birkebeiner-Bogner', eq: { waffe: 'kurzbogen', ruestung: 'lederwams' }, lv: [1, 2], look: 'wald' },
  hirdmann: { cls: 'ritter', name: 'Hirdmann des Königs', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'rundschild', pferd: 'klepper' }, lv: [2, 3], look: 'sachsen', sidearm: 'langschwert' },
  oest_ritter: { cls: 'ritter', name: 'Österreichischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'klepper' }, lv: [2, 4], look: 'soldat', sidearm: 'streitkolben' },
  oest_knecht: { cls: 'soldat', name: 'Österreichischer Knecht', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild' }, lv: [1, 3], look: 'soldat' },
  oest_armbrust: { cls: 'soldat', name: 'Österreichischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 2], look: 'soldat' },
  ungar_reiter: { cls: 'ritter', name: 'Ungarischer Reiter', eq: { waffe: 'speer', ruestung: 'lederwams', schild: 'rundschild', pferd: 'klepper' }, lv: [1, 3], look: 'sachsen', sidearm: 'kurzschwert' },
  ungar_bogen: { cls: 'soldat', name: 'Ungarischer Bogenschütze', eq: { waffe: 'kurzbogen', ruestung: 'lederwams' }, lv: [1, 3], look: 'sachsen' },
  ungar_ritter: { cls: 'ritter', name: 'Ungarischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'klepper' }, lv: [2, 3], look: 'soldat', sidearm: 'streitkolben' },
  zaehr_ritter: { cls: 'ritter', name: 'Zähringischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'klepper' }, lv: [2, 3], look: 'soldat', sidearm: 'langschwert' },
  zaehr_knecht: { cls: 'soldat', name: 'Zähringischer Knecht', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild' }, lv: [1, 3], look: 'soldat' },
  zaehr_armbrust: { cls: 'soldat', name: 'Zähringischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 2], look: 'soldat' },
  sav_ritter: { cls: 'ritter', name: 'Savoyischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'klepper' }, lv: [2, 3], look: 'franken', sidearm: 'langschwert' },
  sav_knecht: { cls: 'soldat', name: 'Savoyischer Wächter', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild' }, lv: [1, 3], look: 'franken' },
  sav_armbrust: { cls: 'soldat', name: 'Savoyischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 2], look: 'franken' },
  lomb_ritter: { cls: 'ritter', name: 'Lombardischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'zelter' }, lv: [2, 3], look: 'franken', sidearm: 'langschwert' },
  lomb_miliz: { cls: 'soldat', name: 'Bürgermiliz', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'drachenschild' }, lv: [1, 2], look: 'franken' },
  lomb_armbrust: { cls: 'soldat', name: 'Lombardischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 3], look: 'franken' },
  ven_edler: { cls: 'ritter', name: 'Venezianischer Edler', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'zelter' }, lv: [2, 3], look: 'franken', sidearm: 'langschwert' },
  ven_soeldner: { cls: 'soldat', name: 'Venezianischer Söldner', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'rundschild' }, lv: [1, 3], look: 'soldat' },
  ven_armbrust: { cls: 'soldat', name: 'Venezianischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 3], look: 'franken' },
  sizil_ritter: { cls: 'ritter', name: 'Ritter des Königs von Sizilien', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'drachenschild', pferd: 'zelter' }, lv: [2, 3], look: 'franken', sidearm: 'langschwert' },
  sizil_knecht: { cls: 'soldat', name: 'Sizilianischer Fußknecht', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'drachenschild' }, lv: [1, 3], look: 'franken' },
  sarazene_bogen: { cls: 'soldat', name: 'Sarazenischer Bogenschütze', eq: { waffe: 'kurzbogen', ruestung: 'gambeson' }, lv: [1, 3], look: 'wache' },
  kast_ritter: { cls: 'ritter', name: 'Kastilischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'zelter' }, lv: [2, 4], look: 'franken', sidearm: 'langschwert' },
  kast_peon: { cls: 'soldat', name: 'Kastilischer Fußknecht', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'rundschild' }, lv: [1, 3], look: 'franken' },
  kast_ballestero: { cls: 'soldat', name: 'Kastilischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 3], look: 'franken' },
  leon_ritter: { cls: 'ritter', name: 'Leonesischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'zelter' }, lv: [2, 3], look: 'franken', sidearm: 'langschwert' },
  leon_peon: { cls: 'soldat', name: 'Leonesischer Fußknecht', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'rundschild' }, lv: [1, 3], look: 'franken' },
  leon_ballestero: { cls: 'soldat', name: 'Leonesischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 2], look: 'franken' },
  arag_ritter: { cls: 'ritter', name: 'Aragonesischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'zelter' }, lv: [2, 3], look: 'franken', sidearm: 'langschwert' },
  almogavar: { cls: 'soldat', name: 'Almogávar', eq: { waffe: 'wurfspeer', ruestung: 'lederwams', schild: 'rundschild' }, lv: [1, 3], look: 'wald' },
  arag_ballestero: { cls: 'soldat', name: 'Katalanischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 3], look: 'franken' },
  nav_ritter: { cls: 'ritter', name: 'Navarresischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'klepper' }, lv: [2, 3], look: 'franken', sidearm: 'langschwert' },
  nav_krieger: { cls: 'soldat', name: 'Navarresischer Krieger', eq: { waffe: 'speer', ruestung: 'lederwams', schild: 'rundschild' }, lv: [1, 3], look: 'sachsen' },
  nav_armbrust: { cls: 'soldat', name: 'Navarresischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 2], look: 'franken' },
  port_ritter: { cls: 'ritter', name: 'Portugiesischer Ritter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'wappenschild', pferd: 'zelter' }, lv: [2, 3], look: 'franken', sidearm: 'langschwert' },
  port_peao: { cls: 'soldat', name: 'Portugiesischer Fußknecht', eq: { waffe: 'speer', ruestung: 'gambeson', schild: 'rundschild' }, lv: [1, 3], look: 'franken' },
  port_besteiro: { cls: 'soldat', name: 'Portugiesischer Armbruster', eq: { waffe: 'armbrust', ruestung: 'gambeson' }, lv: [1, 2], look: 'franken' },
  almohade: { cls: 'soldat', name: 'Almohadischer Krieger', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'rundschild' }, lv: [1, 3], look: 'wache' },
  almohade_bogen: { cls: 'soldat', name: 'Almohadischer Bogenschütze', eq: { waffe: 'kurzbogen', ruestung: 'gambeson' }, lv: [1, 3], look: 'wache' },
  almohade_reiter: { cls: 'ritter', name: 'Andalusischer Panzerreiter', eq: { waffe: 'lanze', ruestung: 'kettenhemd', schild: 'rundschild', pferd: 'zelter' }, lv: [2, 4], look: 'wache', sidearm: 'langschwert' },
  almohade_garde: { cls: 'soldat', name: 'Gardist des Kalifen', eq: { waffe: 'speer', ruestung: 'kettenhemd', schild: 'rundschild' }, lv: [2, 4], look: 'wache' },
  almohade_wali: { cls: 'ritter', name: 'Statthalter', eq: { waffe: 'langschwert', ruestung: 'kettenhemd', schild: 'rundschild', pferd: 'zelter' }, lv: [3, 5], look: 'wache' },
  berberreiter: { cls: 'ritter', name: 'Berberischer Reiter', eq: { waffe: 'speer', ruestung: 'lederwams', schild: 'rundschild', pferd: 'zelter' }, lv: [1, 3], look: 'wache', sidearm: 'kurzschwert' },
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
  // Herren der Karte 1194 mit Gefolge (herren.js, count 0: erscheinen nur in der Nähe der Helden). Was ein Überfall
  // kostet, rechnet herren.js selbst (je nach Partei des Herrn).
  herr: {
    name: 'Graf mit Gefolge', nom: 'Der Herr und sein Gefolge', acc: 'den Herrn und sein Gefolge', pl: false, faction: null, members: [['graf', 1, 1], ['herr_ritter', 1, 2], ['soldat', 2, 3]],
    gold: [60, 150], itemChance: 0.5, renown: 6, count: 0, spawn: 'herr', speed: 0.95, talk: true,
  },
  herr_andalus: {
    name: 'Statthalter mit Gefolge', nom: 'Der Herr und sein Gefolge', acc: 'den Herrn und sein Gefolge', pl: false, faction: null, members: [['almohade_wali', 1, 1], ['almohade_reiter', 1, 2], ['almohade', 2, 3]],
    gold: [60, 150], itemChance: 0.5, renown: 6, count: 0, spawn: 'herr', speed: 0.95, talk: true,
  },
  bischof: {
    name: 'Bischof mit Gefolge', nom: 'Der Bischof und sein Gefolge', acc: 'den Bischof und sein Gefolge', pl: false, faction: 'kirche', members: [['bischof', 1, 1], ['kleriker', 1, 2], ['wache', 2, 2]],
    gold: [40, 120], renown: 1, count: 0, spawn: 'herr', speed: 0.8, talk: true,
  },
  // Verkehr in der Nähe der Helden (verkehr.js, count 0: nicht über maintainGroups)
  // Ein Bauernhaufen aus deinen eigenen Dörfern (stimmung.js, count 0: nur bei einem Aufstand)
  aufstand: {
    name: 'Aufständische Bauern', nom: 'Die aufständischen Bauern', acc: 'die aufständischen Bauern', pl: true, faction: null, hostile: true,
    members: [['aufruehrer', 3, 5], ['aufruehrer_speer', 1, 2], ['aufruehrer_schleuder', 1, 2], ['aufruehrer_fuehrer', 1, 1]],
    gold: [5, 20], itemChance: 0.1, renown: 0, count: 0, spawn: 'wild', speed: 1.05, aufstand: true,
    kill: { kirche: -2 },
  },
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
  // Polen und das Baltikum
  krakauer: {
    name: 'Krakauer Streife', nom: 'Eine Krakauer Streife', acc: 'die Krakauer Streife', pl: false, faction: 'kleinpolen', members: [['woj', 2, 3], ['polen_bogen', 1, 1], ['polen_ritter', 0, 1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.22, realms: ['pl'], siteFaction: 'kleinpolen',
    kill: { kleinpolen: -14, grosspolen: 5 },
  },
  grosspolnische: {
    name: 'Großpolnische Reiter', nom: 'Großpolnische Reiter', acc: 'die großpolnischen Reiter', pl: true, faction: 'grosspolen', members: [['polen_ritter', 1, 1], ['woj', 2, 2]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['pl'], siteFaction: 'grosspolen',
    kill: { grosspolen: -14, kleinpolen: 5 },
  },
  pruzzen: {
    name: 'Pruzzische Krieger', nom: 'Pruzzische Krieger', acc: 'die pruzzischen Krieger', pl: true, faction: 'balten', members: [['pruzze', 2, 3], ['pruzze_bogen', 1, 2]],
    gold: [15, 45], itemChance: 0.25, renown: 3, count: 4, spawn: 'patrol', speed: 1.28, realms: ['pr'], siteFaction: 'balten',
    kill: { balten: -14, kleinpolen: 4, grosspolen: 4 },
  },
  // Heere für Schlacht-Ereignisse (je 50 Mann, bei wenig Leistung kleiner)
  heer_john: {
    name: 'Prinz Johns Heer', nom: 'Prinz Johns Heer', acc: 'Prinz Johns Heer', pl: false, faction: 'normannen', army: true,
    members: [['ritter_n', 6, 6], ['soldat', 20, 20], ['armbrust', 12, 12], ['soeldner', 12, 12]],
    gold: [320, 560], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['en', 'wa'],
    kill: { normannen: -14, sachsen: 12 },
  },
  // Gegner der Probeschlacht (banner.js): wird nur dort aufgestellt, nie von selbst
  probe: {
    name: 'Das fremde Heer', nom: 'Das fremde Heer', acc: 'das fremde Heer', pl: false, faction: null, army: true, hostile: true,
    members: [['soldat', 1, 1]], gold: [0, 0], count: 0, spawn: 'army', speed: 1, livery: '#8a2a24',
  },
  probe_freund: {
    name: 'Die Freunde', nom: 'Die Freunde', acc: 'die Freunde', pl: true, faction: null, army: true,
    members: [['soldat', 1, 1]], gold: [0, 0], count: 0, spawn: 'army', speed: 1, livery: '#3a6a9a',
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
  heer_kleinpolen: {
    name: 'Das Krakauer Heer', nom: 'Das Krakauer Heer', acc: 'das Krakauer Heer', pl: false, faction: 'kleinpolen', army: true,
    members: [['polen_ritter', 7, 7], ['woj', 22, 22], ['polen_bogen', 13, 13], ['soeldner', 8, 8]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['pl'],
    kill: { kleinpolen: -14, grosspolen: 10 },
  },
  heer_grosspolen: {
    name: 'Das Heer Mieszkos des Alten', nom: 'Das Heer Mieszkos des Alten', acc: 'das Heer Mieszkos des Alten', pl: false, faction: 'grosspolen', army: true,
    members: [['polen_ritter', 6, 6], ['woj', 24, 24], ['polen_bogen', 12, 12], ['soeldner', 8, 8]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['pl'],
    kill: { grosspolen: -14, kleinpolen: 10 },
  },
  heer_balten: {
    name: 'Das Aufgebot der Pruzzen', nom: 'Das Aufgebot der Pruzzen', acc: 'das Aufgebot der Pruzzen', pl: false, faction: 'balten', army: true,
    members: [['pruzze_reiter', 6, 6], ['pruzze', 28, 28], ['pruzze_bogen', 16, 16]],
    gold: [180, 380], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.1, realms: ['pr'],
    kill: { balten: -14, kleinpolen: 10, grosspolen: 10 },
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
  // Die neuen Länder: Streifen um die Orte ihrer Herren und die Heere der Heerführer
  hollaender: {
    name: 'Holländische Streife', nom: 'Eine holländische Streife', acc: 'die holländische Streife', pl: false, faction: 'holland', members: [['holl_knecht',  2,  3],  ['holl_armbrust',  1,  1],  ['holl_ritter',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['nl'], siteFaction: 'holland',
    kill: { holland: -14, brabant: 5 },
  },
  heer_holland: {
    name: 'Das Heer des Grafen von Holland', nom: 'Das Heer des Grafen von Holland', acc: 'das Heer des Grafen von Holland', pl: false, faction: 'holland', army: true,
    members: [['holl_ritter',  6,  6],  ['holl_knecht',  26,  26],  ['holl_armbrust',  12,  12],  ['soeldner',  6,  6]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['nl'],
    kill: { holland: -14, brabant: 10 },
  },
  brabanter: {
    name: 'Brabanzonen', nom: 'Brabanzonen', acc: 'die Brabanzonen', pl: true, faction: 'brabant', members: [['brabanzone',  2,  3],  ['brab_armbrust',  1,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['nl'], siteFaction: 'brabant',
    kill: { brabant: -14, holland: 5 },
  },
  heer_brabant: {
    name: 'Das Heer Herzog Heinrichs', nom: 'Das Heer Herzog Heinrichs', acc: 'das Heer Herzog Heinrichs', pl: false, faction: 'brabant', army: true,
    members: [['brab_ritter',  7,  7],  ['brabanzone',  24,  24],  ['brab_armbrust',  12,  12],  ['soeldner',  7,  7]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['nl'],
    kill: { brabant: -14, holland: 10 },
  },
  schweden: {
    name: 'Schwedische Krieger', nom: 'Schwedische Krieger', acc: 'die schwedischen Krieger', pl: true, faction: 'schweden', members: [['schwede',  2,  3],  ['schwede_bogen',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['se'], siteFaction: 'schweden',
    kill: { schweden: -14, daenen: 4 },
  },
  heer_schweden: {
    name: 'Die Leidung König Knuts', nom: 'Die Leidung König Knuts', acc: 'die Leidung König Knuts', pl: false, faction: 'schweden', army: true,
    members: [['schweden_ritter',  5,  5],  ['schwede',  27,  27],  ['schwede_bogen',  14,  14],  ['soeldner',  4,  4]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['se'],
    kill: { schweden: -14, daenen: 8 },
  },
  birkebeiner: {
    name: 'Birkebeiner', nom: 'Birkebeiner', acc: 'die Birkebeiner', pl: true, faction: 'norweger', members: [['birkebeiner',  2,  3],  ['birke_bogen',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['no'], siteFaction: 'norweger',
    kill: { norweger: -14, daenen: 4 },
  },
  heer_norweger: {
    name: 'Das Heer König Sverres', nom: 'Das Heer König Sverres', acc: 'das Heer König Sverres', pl: false, faction: 'norweger', army: true,
    members: [['hirdmann',  6,  6],  ['birkebeiner',  28,  28],  ['birke_bogen',  16,  16]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['no'],
    kill: { norweger: -14, daenen: 8 },
  },
  oesterreicher: {
    name: 'Österreichische Streife', nom: 'Eine österreichische Streife', acc: 'die österreichische Streife', pl: false, faction: 'babenberger', members: [['oest_knecht',  2,  3],  ['oest_armbrust',  1,  1],  ['oest_ritter',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['at'], siteFaction: 'babenberger',
    kill: { babenberger: -14, ungarn: 5 },
  },
  heer_babenberger: {
    name: 'Das Heer Herzog Leopolds', nom: 'Das Heer Herzog Leopolds', acc: 'das Heer Herzog Leopolds', pl: false, faction: 'babenberger', army: true,
    members: [['oest_ritter',  8,  8],  ['oest_knecht',  22,  22],  ['oest_armbrust',  12,  12],  ['soeldner',  8,  8]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['at'],
    kill: { babenberger: -14, ungarn: 10 },
  },
  ungarn: {
    name: 'Ungarische Reiter', nom: 'Ungarische Reiter', acc: 'die ungarischen Reiter', pl: true, faction: 'ungarn', members: [['ungar_reiter',  1,  2],  ['ungar_bogen',  1,  2]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['hu'], siteFaction: 'ungarn',
    kill: { ungarn: -14, babenberger: 5, venedig: 4 },
  },
  heer_ungarn: {
    name: 'Das Heer König Bélas', nom: 'Das Heer König Bélas', acc: 'das Heer König Bélas', pl: false, faction: 'ungarn', army: true,
    members: [['ungar_ritter',  6,  6],  ['ungar_reiter',  12,  12],  ['ungar_bogen',  22,  22],  ['soeldner',  6,  6]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['hu'],
    kill: { ungarn: -14, babenberger: 10, venedig: 8 },
  },
  zaehringer: {
    name: 'Zähringische Streife', nom: 'Eine zähringische Streife', acc: 'die zähringische Streife', pl: false, faction: 'zaehringer', members: [['zaehr_knecht',  2,  3],  ['zaehr_armbrust',  1,  1],  ['zaehr_ritter',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['ch'], siteFaction: 'zaehringer',
    kill: { zaehringer: -14, savoyen: 5 },
  },
  heer_zaehringer: {
    name: 'Das Heer Herzog Bertholds', nom: 'Das Heer Herzog Bertholds', acc: 'das Heer Herzog Bertholds', pl: false, faction: 'zaehringer', army: true,
    members: [['zaehr_ritter',  7,  7],  ['zaehr_knecht',  24,  24],  ['zaehr_armbrust',  12,  12],  ['soeldner',  6,  6]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['ch'],
    kill: { zaehringer: -14, savoyen: 10 },
  },
  savoyer: {
    name: 'Savoyische Wächter', nom: 'Savoyische Wächter', acc: 'die savoyischen Wächter', pl: true, faction: 'savoyen', members: [['sav_knecht',  2,  3],  ['sav_armbrust',  1,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['ch'], siteFaction: 'savoyen',
    kill: { savoyen: -14, zaehringer: 5 },
  },
  heer_savoyen: {
    name: 'Das Heer des Grafen von Savoyen', nom: 'Das Heer des Grafen von Savoyen', acc: 'das Heer des Grafen von Savoyen', pl: false, faction: 'savoyen', army: true,
    members: [['sav_ritter',  6,  6],  ['sav_knecht',  24,  24],  ['sav_armbrust',  12,  12],  ['soeldner',  8,  8]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['ch'],
    kill: { savoyen: -14, zaehringer: 10 },
  },
  lombarden: {
    name: 'Lombardische Miliz', nom: 'Eine lombardische Miliz', acc: 'die lombardische Miliz', pl: false, faction: 'lombarden', members: [['lomb_miliz',  2,  3],  ['lomb_armbrust',  1,  1],  ['lomb_ritter',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['it'], siteFaction: 'lombarden',
    kill: { lombarden: -14, kaiser: 5 },
  },
  heer_lombarden: {
    name: 'Das Aufgebot des Lombardischen Bundes', nom: 'Das Aufgebot des Lombardischen Bundes', acc: 'das Aufgebot des Lombardischen Bundes', pl: false, faction: 'lombarden', army: true,
    members: [['lomb_ritter',  7,  7],  ['lomb_miliz',  24,  24],  ['lomb_armbrust',  14,  14],  ['soeldner',  5,  5]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['it'],
    kill: { lombarden: -14, kaiser: 10 },
  },
  venezianer: {
    name: 'Venezianische Söldner', nom: 'Venezianische Söldner', acc: 'die venezianischen Söldner', pl: true, faction: 'venedig', members: [['ven_soeldner',  2,  3],  ['ven_armbrust',  1,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['it'], siteFaction: 'venedig',
    kill: { venedig: -14, ungarn: 4 },
  },
  heer_venedig: {
    name: 'Das Heer des Dogen', nom: 'Das Heer des Dogen', acc: 'das Heer des Dogen', pl: false, faction: 'venedig', army: true,
    members: [['ven_edler',  4,  4],  ['ven_soeldner',  24,  24],  ['ven_armbrust',  16,  16],  ['soeldner',  6,  6]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['it'],
    kill: { venedig: -14, ungarn: 8 },
  },
  sizilianer: {
    name: 'Sizilianische Streife', nom: 'Eine sizilianische Streife', acc: 'die sizilianische Streife', pl: false, faction: 'sizilien', members: [['sizil_knecht',  2,  3],  ['sarazene_bogen',  1,  1],  ['sizil_ritter',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['si'], siteFaction: 'sizilien',
    kill: { sizilien: -14, kaiser: 5 },
  },
  heer_sizilien: {
    name: 'Das Heer König Tankreds', nom: 'Das Heer König Tankreds', acc: 'das Heer König Tankreds', pl: false, faction: 'sizilien', army: true,
    members: [['sizil_ritter',  7,  7],  ['sizil_knecht',  20,  20],  ['sarazene_bogen',  16,  16],  ['soeldner',  7,  7]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['si'],
    kill: { sizilien: -14, kaiser: 10 },
  },
  kastilier: {
    name: 'Kastilische Streife', nom: 'Eine kastilische Streife', acc: 'die kastilische Streife', pl: false, faction: 'kastilien', members: [['kast_peon',  2,  3],  ['kast_ballestero',  1,  1],  ['kast_ritter',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['ka'], siteFaction: 'kastilien',
    kill: { kastilien: -14, almohaden: 5, leon: 3 },
  },
  heer_kastilien: {
    name: 'Das Heer König Alfons’ von Kastilien', nom: 'Das Heer König Alfons’ von Kastilien', acc: 'das Heer König Alfons’ von Kastilien', pl: false, faction: 'kastilien', army: true,
    members: [['kast_ritter',  9,  9],  ['kast_peon',  22,  22],  ['kast_ballestero',  12,  12],  ['soeldner',  7,  7]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['ka'],
    kill: { kastilien: -14, almohaden: 10, leon: 6 },
  },
  leonesen: {
    name: 'Leonesische Streife', nom: 'Eine leonesische Streife', acc: 'die leonesische Streife', pl: false, faction: 'leon', members: [['leon_peon',  2,  3],  ['leon_ballestero',  1,  1],  ['leon_ritter',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['le'], siteFaction: 'leon',
    kill: { leon: -14, kastilien: 4 },
  },
  heer_leon: {
    name: 'Das Heer König Alfons’ von León', nom: 'Das Heer König Alfons’ von León', acc: 'das Heer König Alfons’ von León', pl: false, faction: 'leon', army: true,
    members: [['leon_ritter',  7,  7],  ['leon_peon',  24,  24],  ['leon_ballestero',  12,  12],  ['soeldner',  7,  7]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['le'],
    kill: { leon: -14, kastilien: 8 },
  },
  aragonesen: {
    name: 'Almogávares', nom: 'Almogávares', acc: 'die Almogávares', pl: true, faction: 'aragon', members: [['almogavar',  2,  3],  ['arag_ballestero',  1,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['ar'], siteFaction: 'aragon',
    kill: { aragon: -14, navarra: 4, almohaden: 4 },
  },
  heer_aragon: {
    name: 'Das Heer König Alfons’ von Aragón', nom: 'Das Heer König Alfons’ von Aragón', acc: 'das Heer König Alfons’ von Aragón', pl: false, faction: 'aragon', army: true,
    members: [['arag_ritter',  7,  7],  ['almogavar',  24,  24],  ['arag_ballestero',  13,  13],  ['soeldner',  6,  6]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['ar'],
    kill: { aragon: -14, navarra: 8, almohaden: 8 },
  },
  navarresen: {
    name: 'Navarresische Krieger', nom: 'Navarresische Krieger', acc: 'die navarresischen Krieger', pl: true, faction: 'navarra', members: [['nav_krieger',  2,  3],  ['nav_armbrust',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['na'], siteFaction: 'navarra',
    kill: { navarra: -14, kastilien: 4, aragon: 3 },
  },
  heer_navarra: {
    name: 'Das Heer Sanchos des Starken', nom: 'Das Heer Sanchos des Starken', acc: 'das Heer Sanchos des Starken', pl: false, faction: 'navarra', army: true,
    members: [['nav_ritter',  6,  6],  ['nav_krieger',  26,  26],  ['nav_armbrust',  12,  12],  ['soeldner',  6,  6]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['na'],
    kill: { navarra: -14, kastilien: 8, aragon: 6 },
  },
  portugiesen: {
    name: 'Portugiesische Streife', nom: 'Eine portugiesische Streife', acc: 'die portugiesische Streife', pl: false, faction: 'portugal', members: [['port_peao',  2,  3],  ['port_besteiro',  1,  1],  ['port_ritter',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['pt'], siteFaction: 'portugal',
    kill: { portugal: -14, almohaden: 5, leon: 3 },
  },
  heer_portugal: {
    name: 'Das Heer König Sanchos von Portugal', nom: 'Das Heer König Sanchos von Portugal', acc: 'das Heer König Sanchos von Portugal', pl: false, faction: 'portugal', army: true,
    members: [['port_ritter',  7,  7],  ['port_peao',  24,  24],  ['port_besteiro',  12,  12],  ['soeldner',  7,  7]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['pt'],
    kill: { portugal: -14, almohaden: 10, leon: 6 },
  },
  almohaden: {
    name: 'Almohadische Reiter', nom: 'Almohadische Reiter', acc: 'die almohadischen Reiter', pl: true, faction: 'almohaden', members: [['berberreiter',  1,  2],  ['almohade',  1,  2],  ['almohade_bogen',  0,  1]],
    gold: [25, 60], itemChance: 0.3, renown: 3, count: 4, spawn: 'patrol', speed: 1.24, realms: ['an'], siteFaction: 'almohaden',
    kill: { almohaden: -14, kastilien: 6, portugal: 5 },
  },
  heer_almohaden: {
    name: 'Das Heer des Kalifen', nom: 'Das Heer des Kalifen', acc: 'das Heer des Kalifen', pl: false, faction: 'almohaden', army: true,
    members: [['almohade_reiter',  6,  6],  ['berberreiter',  10,  10],  ['almohade',  18,  18],  ['almohade_bogen',  16,  16],  ['almohade_garde',  6,  6]],
    gold: [260, 480], itemChance: 1, renown: 12, count: 0, spawn: 'army', speed: 1.05, realms: ['an'],
    kill: { almohaden: -14, kastilien: 12, portugal: 10 },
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
  // Äußerer Ring (Vorburg, Festungsring) um die Kernburg: erst Palisade, dann Steinmauer. Was dazwischen liegt, ist bei einer
  // Belagerung geschützt; ein Angreifer muss erst diesen Ring brechen, dann den inneren.
  aussenring: {
    name: 'Äußerer Ring', desc: 'Ein zweiter Mauerring um die Kernburg. Die Vorburg dazwischen ist bei einer Belagerung geschützt, und der Feind muss zwei Ringe brechen.', levels: [
      { name: 'kein äußerer Ring', eff: 'Nur die Kernburg ist ummauert.' },
      { name: 'Palisade der Vorburg', cost: { gold: 320, holz: 90 }, days: 3, eff: 'Eine Palisade mit Tor und Ecktürmen um die Vorburg.' },
      { name: 'Festungsring', cost: { gold: 1400, stein: 220, holz: 20 }, days: 5, need: { renown: 40 }, eff: 'Eine Steinmauer mit Türmen und Torhaus um die Vorburg.' },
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
      { cost: { gold: 110, holz: 25 }, days: 1, eff: 'Klepper, Saumpferd und Maultier kaufen, +20 Ladung' },
      { cost: { gold: 320, holz: 40, stein: 10 }, days: 2, eff: 'dazu Zelter und Renner, +40 Ladung' },
      { cost: { gold: 750, holz: 40, stein: 40 }, days: 3, eff: 'dazu Schlachtross und Hengst aus Kastilien, +60 Ladung' },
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
    name: 'Felder', desc: 'Äcker rund um die Burg. Das Getreide wird in der Burgküche zu Brot gebacken; Zehntscheune und Mühle schaffen mehr. Brot ernährt dich, dein Gefolge und die Garnison.', levels: [
      null,
      { cost: { gold: 90, holz: 10 }, days: 1, eff: 'Zur Ernte im Herbst +18 Getreide am Tag (sonst wächst es noch); leg Vorräte für das Jahr an. Backen: +4 Getreide am Tag zu Brot' },
      { cost: { gold: 260, holz: 25 }, days: 1, eff: 'Zur Ernte im Herbst +36 Getreide am Tag, eine Zehntscheune. Backen: +8 Getreide am Tag zu Brot' },
      { cost: { gold: 600, holz: 30, stein: 30 }, days: 2, eff: 'Zur Ernte im Herbst +54 Getreide am Tag, Windmühle: +10 Gold Mahlgeld. Backen: +16 Getreide am Tag zu Brot' },
    ],
  },
  schafzucht: {
    name: 'Schafzucht', desc: 'Schafe auf eigener Weide. Wolle verkauft sich gut, dazu gibt es Fleisch.', levels: [
      null,
      { cost: { gold: 100, holz: 20 }, days: 1, eff: '4 Schafe in einem Pferch, +4 Wolle am Tag' },
      { cost: { gold: 280, holz: 30 }, days: 1, eff: '6 Schafe in zwei Pferchen, +8 Wolle und +2 Fleisch am Tag' },
      { cost: { gold: 620, holz: 30, stein: 20 }, days: 2, eff: '9 Schafe in drei Pferchen, +12 Wolle, +4 Fleisch und +1 Fell am Tag' },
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
  // Nur an einer Burg am Wasser: der Platz am Ufer (plots.js, Hafenplatz). Steg und Fischerboote, dann Kai mit Kran und
  // Lagerhaus; ab Stufe 2 legen Handelskoggen an (castle.js, dailyHarbor)
  hafen: {
    name: 'Hafen', desc: 'Ein Anleger am Ufer, nur an einer Burg am Wasser. Fischer fahren hinaus; ab Stufe 2 legen Handelskoggen an und zahlen Hafengeld.', levels: [
      null,
      { cost: { gold: 180, holz: 40 }, days: 1, eff: 'Bootssteg mit Fischerhütte: zwei Boote fischen, +4 Hering am Tag' },
      { cost: { gold: 520, holz: 60, stein: 20 }, days: 2, eff: 'Hafen mit Kai, Kran und Lagerschuppen: +8 Hering am Tag, etwa jede Woche legt eine Handelskogge an (Hafengeld)' },
      { cost: { gold: 1200, holz: 40, stein: 70 }, days: 3, eff: 'Steinkai und Lagerhaus: +12 Hering am Tag, Koggen kommen öfter und zahlen mehr' },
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
// Was satt macht: Getreide muss erst zu Brot gebacken werden (castle.js)
export const FOOD_GOODS = ['brot', 'fleisch', 'hering', 'stockfisch'];
export const FOOD_PRICE = 3;

// ---------------------------------------------------------------- Siedlungen
export const SETTLEMENTS = [
  // ---------------- England (in Yorkshire etwas auseinandergezogen, damit jeder Ort Platz hat)
  { id: 'ashcombe', name: 'Ashcombe', type: 'spieler', faction: null, clear: 21, realm: 'en', lon: -1.81, lat: 53.62, produces: [], demands: [],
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
  // Kleine Kampagne (kampagne.js, Kapitel „Im Sherwood“): Robert Locksleys Lager im Forst nördlich von Nottingham. Er ist
  // dein erster Verbündeter
  { id: 'sherwood', name: 'Lager im Sherwood', type: 'lager', faction: 'waldleute', clear: 3, realm: 'en', lon: -1.045, lat: 53.09, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Unter alten Eichen im königlichen Forst von Sherwood lagert Robert Locksley mit seinen Bogenschützen. Kein Förster kommt ungebeten, und kein Steuerzug kommt ungeschoren durch den Wald.' },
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
  { id: 'salzburg', name: 'Salzburg', type: 'abtei', faction: 'kirche', clear: 7, realm: 'at', lon: 13.04, lat: 47.80, produces: ['salz', 'felle'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Die Stadt des Erzbischofs unter der Festung Hohensalzburg, reich durch das Salz der Berge.' },
  { id: 'regensburg', name: 'Regensburg', type: 'stadt', cityR: 13, faction: 'gilde', clear: 8, realm: 'de', lon: 12.10, lat: 49.02, landmarks: [{ kind: 'tower', name: 'Steinerne Brücke' }], produces: ['salz', 'wein', 'felle'], demands: ['wolle', 'eisen', 'getreide'],
    desc: 'Die reichste Stadt am Donaustrom mit der steinernen Brücke. Ihre Kaufleute handeln bis Kiew und Venedig, und hier sammelte sich das Kreuzheer Kaiser Friedrichs.' },
  { id: 'passau', name: 'Passau', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 13.46, lat: 48.57, produces: ['salz', 'getreide'], demands: ['wein', 'eisen', 'wolle'],
    desc: 'Die Bischofsstadt, wo Inn und Ilz in die Donau fließen. Am Hof Bischof Wolfgers singt man das Lied von den Nibelungen.' },
  { id: 'boehmerwald', name: 'Lager im Böhmerwald', type: 'lager', faction: 'waldleute', clear: 3, realm: 'de', lon: 13.35, lat: 48.95, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Säumer, Schmuggler und Geächtete kennen die Pfade durch den großen Grenzwald.' },
  { id: 'duernstein', name: 'Dürnstein', type: 'burg', faction: 'babenberger', clear: 7, realm: 'at', lon: 15.52, lat: 48.39, produces: ['wein', 'stein'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Burg der Kuenringer über der Wachau, wo Herzog Leopold König Richard gefangen hielt. Ein Spielmann namens Blondel soll ihn hier mit einem Lied gefunden haben.' },
  { id: 'wien', name: 'Wien', type: 'stadt', cityR: 13, faction: 'babenberger', clear: 8, realm: 'at', lon: 16.37, lat: 48.21, produces: ['wein', 'getreide', 'silber'], demands: ['salz', 'wolle', 'eisen'],
    desc: 'Die Stadt des Herzogs Leopold an der Donau. Mit seinem Anteil am englischen Lösegeld baut er eine neue Mauer.' },
  { id: 'prag', name: 'Prag', type: 'stadt', cityR: 14, faction: 'kaiser', clear: 8, realm: 'de', lon: 14.42, lat: 50.08, landmarks: [{ kind: 'kathedrale', name: 'Veitsdom auf der Burg', len: 4.0, westTowers: 2 }], produces: ['silber', 'getreide', 'felle'], demands: ['salz', 'wein', 'wolle'],
    desc: 'Die Stadt der böhmischen Herzöge an der Moldau, unter der Burg auf dem Hradschin. Hierher kommen Kaufleute aus allen Ländern.' },
  { id: 'konstanz', name: 'Konstanz', type: 'abtei', faction: 'kirche', clear: 7, realm: 'de', lon: 9.17, lat: 47.66, produces: ['wein', 'wolle'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die Bischofsstadt am Bodensee, in der Kaiser Friedrich mit den Städten Italiens Frieden schloss.' },
  { id: 'freiburg', name: 'Freiburg', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 7.85, lat: 47.99, produces: ['silber', 'wein'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die Stadt der Herzöge von Zähringen am Rand des Schwarzwalds, reich durch das Silber der Berge.' },
  { id: 'basel', name: 'Basel', type: 'markt', faction: 'gilde', clear: 7, realm: 'de', lon: 7.59, lat: 47.56, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Bischofsstadt am Knie des Rheins, wo die Schiffe aus den Bergen beladen werden.' },
  { id: 'zuerich', name: 'Zürich', type: 'markt', faction: 'gilde', clear: 7, realm: 'ch', lon: 8.54, lat: 47.37, produces: ['wolle', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine Reichsstadt am See. Seidenweber und Fraumünster, und dahinter die Pässe nach Italien.' },
  { id: 'bern', name: 'Bern', type: 'markt', faction: 'zaehringer', clear: 7, realm: 'ch', lon: 7.45, lat: 46.95, produces: ['fleisch', 'holz'], demands: ['salz', 'wein', 'getreide'],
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
  // ---------------- Kleinpolen und Masowien (Seniorat Krakau, Kasimir der Gerechte)
  { id: 'krakau', name: 'Krakau', type: 'stadt', cityR: 13, faction: 'kleinpolen', clear: 8, realm: 'pl', lon: 19.94, lat: 50.06, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale auf dem Wawel', len: 4.0, westTowers: 2 }], produces: ['salz', 'blei', 'getreide', 'wachs'], demands: ['wein', 'wolle', 'eisen'],
    desc: 'Die Stadt unter dem Wawel an der Weichsel, Sitz des Seniorherzogs. Kasimir der Gerechte hat hier Mönche, Kaufleute und Schreiber versammelt, und Meister Vinzenz schreibt die Chronik der Polen.' },
  { id: 'wieliczka', name: 'Salzquellen von Wieliczka', type: 'mine', ore: 'salz', faction: 'kleinpolen', clear: 4, realm: 'pl', lon: 20.06, lat: 49.98, produces: ['salz', 'holz'], demands: ['getreide', 'bier', 'fleisch'],
    desc: 'Seit alters sieden die Leute hier die Sole aus den Brunnen. Der Herzog nimmt den Salzzehnt, und manche graben schon tiefer nach dem grauen Steinsalz.' },
  { id: 'olkusz', name: 'Bleigruben bei Olkusz', type: 'mine', ore: 'blei', faction: 'kleinpolen', clear: 4, realm: 'pl', lon: 19.54, lat: 50.28, produces: ['blei', 'silber'], demands: ['getreide', 'bier', 'holz'],
    desc: 'In den Hügeln nördlich von Krakau graben Bergleute nach Bleiglanz, in dem auch ein wenig Silber steckt.' },
  { id: 'jedrzejow', name: 'Abtei Jędrzejów', type: 'abtei', faction: 'kirche', clear: 6, realm: 'pl', lon: 20.30, lat: 50.64, produces: ['getreide', 'wachs'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Das erste Kloster der Zisterzienser in Polen, gestiftet vom Erzbischof Jan Gryfita. Die Mönche roden den Wald und legen Fischteiche an.' },
  { id: 'wislica', name: 'Wiślica', type: 'markt', faction: 'gilde', clear: 7, realm: 'pl', lon: 20.68, lat: 50.35, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Ein alter Burgort an der Nida. Herzog Kasimir hat hier eine steinerne Stiftskirche bauen lassen.' },
  { id: 'sandomierz', name: 'Sandomierz', type: 'burg', faction: 'kleinpolen', clear: 7, realm: 'pl', lon: 21.75, lat: 50.68, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Burg auf dem Hügel über der Weichsel, Erbe Kasimirs, bevor er Krakau gewann. An den Hängen wächst sogar ein wenig Wein.' },
  { id: 'lublin', name: 'Lublin', type: 'burg', faction: 'kleinpolen', clear: 7, realm: 'pl', lon: 22.57, lat: 51.25, produces: ['getreide', 'felle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine Grenzburg im Osten, gegen die Ruthenen und die Jatwinger. Hier treffen sich die Händler, die nach Kiew ziehen.' },
  { id: 'sulejow', name: 'Abtei Sulejów', type: 'abtei', faction: 'kirche', clear: 6, realm: 'pl', lon: 19.88, lat: 51.36, produces: ['getreide', 'stein'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Kasimir der Gerechte hat die Zisterzienser an die Pilica gerufen. Ihre Kirche bauen sie aus hellem Sandstein.' },
  { id: 'leczyca', name: 'Łęczyca', type: 'burg', faction: 'kleinpolen', clear: 7, realm: 'pl', lon: 19.20, lat: 52.06, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Burg in den Sümpfen an der Bzura. Hier haben die Fürsten Polens vor fünfzehn Jahren getagt und Kasimirs Sohn zum Erben bestimmt.' },
  { id: 'czersk', name: 'Czersk', type: 'burg', faction: 'kleinpolen', clear: 7, realm: 'pl', lon: 21.24, lat: 51.96, produces: ['holz', 'fleisch'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Eine Burg im Süden Masowiens über dem Tal der Weichsel, mitten in Wäldern.' },
  { id: 'plock', name: 'Płock', type: 'burg', faction: 'kleinpolen', clear: 8, realm: 'pl', lon: 19.70, lat: 52.55, produces: ['getreide', 'felle', 'wachs'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Hauptburg Masowiens auf dem Hochufer der Weichsel, mit dem Dom des Bischofs. Von Norden her kommen die Pruzzen auf Raubzüge.' },
  { id: 'wizna', name: 'Wizna', type: 'burg', faction: 'kleinpolen', clear: 7, realm: 'pl', lon: 22.38, lat: 53.20, produces: ['holz', 'felle'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die äußerste Burg Masowiens am Narew, gegen die Jatwinger und die Pruzzen. Hinter ihr beginnt die große Wildnis.' },
  { id: 'wloclawek', name: 'Włocławek', type: 'abtei', faction: 'kirche', clear: 6, realm: 'pl', lon: 19.07, lat: 52.65, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Sitz des Bischofs von Kujawien an der Weichsel. Die Flößer halten hier, bevor sie nach Danzig weiterfahren.' },
  { id: 'wildnis', name: 'Lager in der Großen Wildnis', type: 'lager', faction: 'waldleute', clear: 3, realm: 'pl', lon: 21.65, lat: 53.45, produces: ['felle', 'wachs', 'holz'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Zeidler, Biberjäger und Flüchtige leben im Grenzwald, den weder Herzog noch Pruzzen beherrschen.' },
  { id: 'beskiden', name: 'Lager in den Beskiden', type: 'lager', faction: 'waldleute', clear: 3, realm: 'pl', lon: 19.55, lat: 49.62, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Hirten, Köhler und Räuber in den Bergen an der Grenze nach Ungarn.' },
  // ---------------- Pommerellen und die Weichselmündung
  { id: 'danzig', name: 'Danzig', type: 'burg', faction: 'kleinpolen', clear: 8, realm: 'pl', lon: 18.65, lat: 54.35, port: true, produces: ['bernstein', 'wachs', 'pelze', 'getreide'], demands: ['wolle', 'wein', 'salz', 'eisen'],
    desc: 'Die Burg der Herzöge von Pommerellen an der Mündung der Weichsel. Fürst Sambor holt Kaufleute aus Lübeck und Mönche aus Dänemark ins Land.' },
  { id: 'oliva', name: 'Abtei Oliva', type: 'abtei', faction: 'kirche', clear: 6, realm: 'pl', lon: 18.56, lat: 54.41, produces: ['getreide', 'stockfisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Vor wenigen Jahren hat Fürst Sambor Zisterzienser aus Kolbatz an den Strand gerufen. Ihre Kirche steht noch in Holz.' },
  { id: 'stolp', name: 'Stolp', type: 'markt', faction: 'gilde', clear: 7, realm: 'pl', lon: 17.03, lat: 54.46, produces: ['fleisch', 'stockfisch'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Ein Burgort an der Stolpe nahe der Küste. Hier halten die Fischer ihren Markt.' },
  // ---------------- Großpolen und Kujawien (Mieszko der Alte)
  { id: 'gnesen', name: 'Gnesen', type: 'abtei', faction: 'kirche', clear: 7, realm: 'pl', lon: 17.60, lat: 52.53, landmarks: [{ kind: 'kathedrale', name: 'Dom mit der Bronzetür', len: 4.0, westTowers: 2 }], produces: ['getreide', 'wachs'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die erste Hauptstadt der Polen und Sitz des Erzbischofs. Im Dom liegt der heilige Adalbert, und seine Bronzetür erzählt sein Leben und seinen Tod bei den Pruzzen.' },
  { id: 'posen', name: 'Posen', type: 'burg', faction: 'grosspolen', clear: 8, realm: 'pl', lon: 16.93, lat: 52.41, produces: ['getreide', 'fleisch', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Dominsel in der Warthe mit Burg und ältestem Dom der Polen. Hier sitzt Mieszko der Alte und zählt die Jahre, die Kasimir ihm noch lässt.' },
  { id: 'kalisch', name: 'Kalisch', type: 'burg', faction: 'grosspolen', clear: 7, realm: 'pl', lon: 18.09, lat: 51.76, produces: ['getreide', 'felle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine alte Burg an der Prosna, schon den Römern als Calisia bekannt. Mieszko der Alte hat hier eine Stiftskirche gebaut.' },
  { id: 'kruschwitz', name: 'Kruschwitz', type: 'burg', faction: 'grosspolen', clear: 7, realm: 'pl', lon: 18.33, lat: 52.68, produces: ['getreide', 'stockfisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Burg am Goplosee in Kujawien, wo nach der Sage Fürst Popiel von den Mäusen gefressen wurde. Hier herrscht Mieszkos Sohn Bolesław.' },
  { id: 'lad', name: 'Abtei Ląd', type: 'abtei', faction: 'kirche', clear: 6, realm: 'pl', lon: 17.88, lat: 52.20, produces: ['getreide', 'stockfisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Zisterzienser vom Rhein haben sich an der Warthe niedergelassen. Sie predigen Deutsch und beten Latein.' },
  { id: 'sieradz', name: 'Sieradz', type: 'markt', faction: 'gilde', clear: 7, realm: 'pl', lon: 18.73, lat: 51.60, produces: ['getreide', 'fleisch'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Ein Burgort an der oberen Warthe zwischen Großpolen und Krakau, wo die Händler beider Herzöge sich begegnen.' },
  { id: 'santok', name: 'Santok', type: 'burg', faction: 'grosspolen', clear: 7, realm: 'pl', lon: 15.40, lat: 52.74, produces: ['holz', 'fleisch'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Der Schlüssel zum Reich der Polen, wo die Netze in die Warthe fließt. Gegen die Pommern und die Markgrafen von Brandenburg gebaut.' },
  // ---------------- Schlesien (die schlesischen Piasten)
  { id: 'breslau', name: 'Breslau', type: 'stadt', cityR: 12, faction: 'grosspolen', clear: 8, realm: 'pl', lon: 17.04, lat: 51.11, landmarks: [{ kind: 'kathedrale', name: 'Dom auf der Dominsel', len: 3.8, westTowers: 2 }], produces: ['getreide', 'wolle', 'felle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt an den Inseln der Oder, Sitz Herzog Bolesławs des Langen, der lange im Reich gelebt hat. Wallonen und Deutsche siedeln am Markt.' },
  { id: 'leubus', name: 'Abtei Leubus', type: 'abtei', faction: 'kirche', clear: 6, realm: 'pl', lon: 16.53, lat: 51.27, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Mönche aus Pforta an der Saale hat Herzog Bolesław an die Oder geholt. Sie rufen deutsche Bauern ins Land.' },
  { id: 'glogau', name: 'Glogau', type: 'burg', faction: 'grosspolen', clear: 7, realm: 'pl', lon: 16.08, lat: 51.66, produces: ['getreide', 'holz'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Burg an der Oder, die einst einem Heer Kaiser Heinrichs widerstand, als die Glogauer ihre eigenen Kinder an die Mauern banden.' },
  { id: 'liegnitz', name: 'Liegnitz', type: 'markt', faction: 'gilde', clear: 7, realm: 'pl', lon: 16.16, lat: 51.21, produces: ['getreide', 'silber'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Ein Burgort an der Katzbach. In den Bergen dahinter waschen Leute Gold aus den Bächen.' },
  { id: 'zobten', name: 'Der heilige Berg Zobten', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'pl', lon: 16.71, lat: 50.86, produces: [], demands: [],
    desc: 'Auf dem Gipfel, der über der Ebene steht, stehen alte Steinfiguren aus heidnischer Zeit. Augustiner haben dort ein Kloster begonnen.' },
  { id: 'oppeln', name: 'Oppeln', type: 'burg', faction: 'grosspolen', clear: 7, realm: 'pl', lon: 17.93, lat: 50.67, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Burg auf der Insel in der Oder, im Osten Schlesiens.' },
  { id: 'ratibor', name: 'Ratibor', type: 'burg', faction: 'grosspolen', clear: 7, realm: 'pl', lon: 18.20, lat: 50.09, produces: ['getreide', 'holz'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Sitz Herzog Mieszkos, den man Kropfbein nennt, an der oberen Oder, wo der Weg nach Mähren beginnt.' },
  // ---------------- Pruzzen, Kuren und die Bernsteinküste
  { id: 'tuwangste', name: 'Tuwangste', type: 'halle', faction: 'balten', clear: 7, realm: 'pr', lon: 20.50, lat: 54.70, produces: ['bernstein', 'felle', 'fleisch'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Ein Burgwall der Samländer am Pregel. Die Krieger hier tragen Bernstein, und Fremde lassen sie nur zum Handeln an den Fluss.' },
  { id: 'bernsteinkueste', name: 'Bernsteinstrand', type: 'lager', faction: 'balten', clear: 3, realm: 'pr', lon: 20.05, lat: 54.88, produces: ['bernstein', 'wachs', 'felle'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Nach den Herbststürmen holen die Samländer mit Keschern den Bernstein aus der Brandung. Die Kaufleute zahlen ihn mit Gold auf.' },
  { id: 'romowe', name: 'Romowe', type: 'einsiedelei', feature: 'eibe', faction: 'kirche', clear: 3, realm: 'pr', lon: 21.15, lat: 54.35, produces: [], demands: [],
    desc: 'Der heilige Hain der Pruzzen mit der alten Eiche, in der ihre Götter wohnen. Kein Christ darf ihn betreten, und doch erzählen die Mönche von einem weisen Mann, der dort lebt.' },
  { id: 'pomesanien', name: 'Burgwall in Pomesanien', type: 'halle', faction: 'balten', clear: 7, realm: 'pr', lon: 19.40, lat: 53.80, produces: ['fleisch', 'felle', 'holz'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Ein Burgwall der Pomesanier östlich der Weichsel. Von hier ziehen sie über den Fluss ins Kulmerland.' },
  { id: 'galinden', name: 'Burgwall der Galinder', type: 'halle', faction: 'balten', clear: 7, realm: 'pr', lon: 21.25, lat: 53.88, produces: ['felle', 'wachs', 'fleisch'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Zwischen den Seen Masurens hausen die Galinder. Ihre Raubzüge reichen bis Płock.' },
  { id: 'sudauen', name: 'Burgwall der Sudauer', type: 'halle', faction: 'balten', clear: 7, realm: 'pr', lon: 22.55, lat: 54.15, produces: ['felle', 'pelze', 'fleisch'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Die Jatwinger, die die Pruzzen Sudauer nennen, sind die wildesten unter den Stämmen. Erst vor zwei Jahren zog Kasimir gegen sie.' },
  { id: 'apuole', name: 'Apuolė', type: 'halle', faction: 'balten', clear: 7, realm: 'pr', lon: 21.60, lat: 56.25, produces: ['felle', 'bernstein', 'fleisch'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Die große Burg der Kuren. Ihre Seeräuber fahren bis nach Schweden und Dänemark.' },
  { id: 'kurland', name: 'Fischer der Kurischen Nehrung', type: 'lager', faction: 'balten', clear: 3, realm: 'pr', lon: 21.05, lat: 55.55, produces: ['stockfisch', 'bernstein', 'felle'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Auf den wandernden Dünen zwischen Haff und Meer leben Fischer und Bernsteinsammler.' },
  { id: 'medvegalis', name: 'Medvėgalis', type: 'halle', faction: 'balten', clear: 7, realm: 'pr', lon: 22.45, lat: 55.60, produces: ['pelze', 'felle', 'wachs'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Ein Burgberg der Schamaiten in den Wäldern. Weiter im Osten herrschen die Fürsten der Litauer.' },
  // ---------------- Gotland und Mähren
  { id: 'visby', name: 'Visby', type: 'markt', faction: 'gilde', clear: 7, realm: 'pr', lon: 18.30, lat: 57.64, port: true, produces: ['pelze', 'wachs', 'stockfisch', 'teer'], demands: ['wolle', 'wein', 'salz', 'getreide'],
    desc: 'Der Handelsplatz der Gotländer, wo sich die Kaufleute aus Lübeck mit den Russen aus Nowgorod treffen. Hier gibt es Pelze aus dem fernen Osten.' },
  { id: 'olmuetz', name: 'Olmütz', type: 'burg', faction: 'kaiser', clear: 7, realm: 'de', lon: 17.25, lat: 49.59, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Burg der mährischen Fürsten an der March, mit dem Bischofssitz. Die Straße von Prag nach Krakau führt hier vorbei.' },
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
  // ---------------- Die Niederlande: Holland, Zeeland, Utrecht, Brabant, Lüttich, Luxemburg
  { id: 'dordrecht', name: 'Dordrecht', type: 'markt', faction: 'holland', clear: 7, realm: 'nl', lon: 4.67, lat: 51.81, port: true, produces: ['fleisch', 'salz', 'bier'], demands: ['wein', 'holz', 'eisen'],
    desc: 'Der Zollplatz des Grafen von Holland, wo Maas und Rhein zusammenfließen. Kein Schiff kommt hier vorbei, ohne zu zahlen.' },
  { id: 'haarlem', name: 'Haarlem', type: 'burg', faction: 'holland', clear: 7, realm: 'nl', lon: 4.64, lat: 52.38, produces: ['fleisch', 'bier', 'holz'], demands: ['wein', 'eisen', 'salz'],
    desc: 'Der Hof der Grafen von Holland hinter den Dünen. Von hier zog Graf Dirk mit den Kreuzfahrern nach Damiette, erzählt man sich.' },
  { id: 'leiden', name: 'Burg Leiden', type: 'burg', faction: 'holland', clear: 7, realm: 'nl', lon: 4.49, lat: 52.16, produces: ['getreide', 'fleisch'], demands: ['wein', 'eisen', 'stein'],
    desc: 'Eine runde Burg auf einem künstlichen Hügel am alten Rhein. Der Burggraf wacht für den Grafen über das Rijnland.' },
  { id: 'egmond', name: 'Abtei Egmond', type: 'abtei', faction: 'kirche', clear: 6, realm: 'nl', lon: 4.65, lat: 52.62, produces: ['wolle', 'fleisch'], demands: ['wein', 'getreide', 'eisen'],
    desc: 'Das Hauskloster der Grafen von Holland in den Dünen, wo der heilige Adalbert begraben liegt und die Grafen ihre Toten bestatten.' },
  { id: 'middelburg', name: 'Middelburg', type: 'markt', faction: 'gilde', clear: 7, realm: 'nl', lon: 3.61, lat: 51.50, port: true, produces: ['salz', 'fleisch', 'wolle'], demands: ['wein', 'holz', 'getreide'],
    desc: 'Die Stadt auf der Insel Walcheren in Zeeland, wo die Schiffe aus England und Flandern anlegen.' },
  { id: 'utrecht', name: 'Utrecht', type: 'stadt', cityR: 11, faction: 'kirche', clear: 8, realm: 'nl', lon: 5.12, lat: 52.09, landmarks: [{ kind: 'kathedrale', name: 'Dom des heiligen Martin', len: 4.2, westTowers: 1, central: 'turm' }], produces: ['wolle', 'bier', 'getreide'], demands: ['wein', 'eisen', 'salz'],
    desc: 'Die Stadt des Bischofs am Rhein, die größte der nördlichen Niederlande. Der Bischof ist Fürst des Reiches, und mit Holland streitet er um jeden Deich.' },
  { id: 'nijmegen', name: 'Nimwegen', type: 'burg', faction: 'kaiser', clear: 7, realm: 'nl', lon: 5.87, lat: 51.85, produces: ['getreide', 'holz'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die alte Kaiserpfalz auf dem Valkhof über der Waal. Barbarossa hat sie neu erbaut, und der Kaiser hält hier Hof, wenn er in den Norden kommt.' },
  { id: 'deventer', name: 'Deventer', type: 'markt', faction: 'gilde', clear: 7, realm: 'nl', lon: 6.16, lat: 52.25, produces: ['holz', 'fleisch', 'bier'], demands: ['wein', 'salz', 'wolle'],
    desc: 'Eine Kaufmannsstadt an der IJssel mit großen Jahrmärkten. Die Kaufleute fahren bis nach Gotland und Nowgorod.' },
  { id: 'stavoren', name: 'Stavoren', type: 'markt', faction: 'gilde', clear: 7, realm: 'nl', lon: 5.36, lat: 52.88, port: true, produces: ['fleisch', 'felle', 'salz'], demands: ['getreide', 'wein', 'holz'],
    desc: 'Die reiche friesische Hafenstadt am Almere. Die Friesen kennen keinen Herrn außer dem Kaiser, sagen sie.' },
  { id: 'groningen', name: 'Groningen', type: 'markt', faction: 'gilde', clear: 7, realm: 'nl', lon: 6.57, lat: 53.22, produces: ['fleisch', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Marktort auf der Sandhöhe zwischen den Mooren, wo friesische Bauern und sächsische Händler zusammenkommen.' },
  { id: 'loewen', name: 'Löwen', type: 'burg', faction: 'brabant', clear: 7, realm: 'nl', lon: 4.70, lat: 50.88, produces: ['bier', 'getreide', 'wolle'], demands: ['wein', 'eisen', 'salz'],
    desc: 'Die Burg der Herzöge von Brabant an der Dijle. Herzog Heinrich lässt die Stadt mit einer Mauer umgeben.' },
  { id: 'bruessel', name: 'Brüssel', type: 'markt', faction: 'gilde', clear: 7, realm: 'nl', lon: 4.35, lat: 50.85, produces: ['wolle', 'bier'], demands: ['wein', 'eisen', 'salz'],
    desc: 'Der Markt an der Senne unter der Burg auf dem Coudenberg. Die Straße von Brügge nach Köln führt mitten hindurch.' },
  { id: 'antwerpen', name: 'Antwerpen', type: 'markt', faction: 'gilde', clear: 7, realm: 'nl', lon: 4.40, lat: 51.22, port: true, produces: ['wolle', 'salz', 'fleisch'], demands: ['wein', 'holz', 'eisen'],
    desc: 'Die Burg und der Hafen an der Schelde, die Mark des Reiches gegen Flandern. Die Schiffe kommen bis vor die Mauer.' },
  { id: 'luettich', name: 'Lüttich', type: 'stadt', cityR: 12, faction: 'kirche', clear: 8, realm: 'nl', lon: 5.57, lat: 50.64, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale des heiligen Lambert', len: 4.4, westTowers: 2, central: 'turm' }], produces: ['eisen', 'wolle', 'bier'], demands: ['wein', 'getreide', 'salz'],
    desc: 'Die Stadt des Fürstbischofs an der Maas. Ihre Schmiede und Erzgießer kennt man weit und breit, und ihre Domschule ist berühmt.' },
  { id: 'maastricht', name: 'Maastricht', type: 'markt', faction: 'gilde', clear: 7, realm: 'nl', lon: 5.69, lat: 50.85, produces: ['wolle', 'getreide'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die alte Römerbrücke über die Maas, das Grab des heiligen Servatius und ein Markt, den Bischof und Herzog sich teilen.' },
  { id: 'namur', name: 'Namur', type: 'burg', faction: 'brabant', clear: 7, realm: 'nl', lon: 4.87, lat: 50.46, produces: ['eisen', 'stein'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Die Burg auf dem Felsen, wo die Sambre in die Maas fällt. Wer sie hält, hält den Weg durch die Ardennen.' },
  { id: 'luxemburg', name: 'Luxemburg', type: 'burg', faction: 'kaiser', clear: 7, realm: 'nl', lon: 6.13, lat: 49.61, produces: ['holz', 'eisen', 'fleisch'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Die Lucilinburhuc auf dem Bockfelsen über der Alzette, Stammburg der Grafen von Luxemburg, treue Leute des Kaisers.' },
  { id: 'villers', name: 'Abtei Villers', type: 'abtei', faction: 'kirche', clear: 6, realm: 'nl', lon: 4.53, lat: 50.59, produces: ['wolle', 'getreide', 'bier'], demands: ['wein', 'eisen', 'salz'],
    desc: 'Ein Zisterzienserkloster im Tal der Thyle, das große Wälder rodet und reiche Höfe in ganz Brabant hat.' },
  { id: 'echternach', name: 'Abtei Echternach', type: 'abtei', faction: 'kirche', clear: 6, realm: 'nl', lon: 6.42, lat: 49.81, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Das Kloster des heiligen Willibrord an der Sauer. Am Pfingstdienstag springen die Pilger in einer Prozession zu seinem Grab.' },
  { id: 'drenthe', name: 'Hünengräber von Drenthe', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'nl', lon: 6.55, lat: 52.90, produces: [], demands: [],
    desc: 'Riesige Findlinge, zu Gräbern geschichtet, von Riesen, sagen die Bauern. Ein Einsiedler hat sich zwischen ihnen eine Hütte gebaut.' },
  { id: 'veluwe', name: 'Lager in der Veluwe', type: 'lager', faction: 'waldleute', clear: 3, realm: 'nl', lon: 5.85, lat: 52.15, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Ein Lager auf den Sandhügeln und in den Wäldern der Veluwe, wo der Herzog von Geldern jagt und Wilddiebe sich verstecken.' },
  // ---------------- Schweden (Götaland) und der Süden Norwegens
  { id: 'linkoeping', name: 'Linköping', type: 'stadt', cityR: 9, faction: 'schweden', clear: 8, realm: 'se', lon: 15.62, lat: 58.41, landmarks: [{ kind: 'kathedrale', name: 'Dom von Linköping', len: 3.6, westTowers: 1 }], produces: ['getreide', 'fleisch', 'felle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Bischofssitz in Östergötland, wo die Könige der Schweden zum Thing kommen. Am neuen Dom bauen Steinmetzen aus England.' },
  { id: 'skara', name: 'Skara', type: 'abtei', faction: 'kirche', clear: 6, realm: 'se', lon: 13.44, lat: 58.39, landmarks: [{ kind: 'kathedrale', name: 'Dom von Skara', len: 3.4, westTowers: 1 }], produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Das älteste Bistum Schwedens in Västergötland. Hier gilt das Gesetz der Westgoten, und der Bischof ist mächtiger als mancher Jarl.' },
  { id: 'lodose', name: 'Lödöse', type: 'markt', faction: 'gilde', clear: 7, realm: 'se', lon: 12.15, lat: 58.03, port: true, produces: ['holz', 'felle', 'fleisch'], demands: ['salz', 'wein', 'getreide'],
    desc: 'Der Handelsplatz am Göta älv, Schwedens Tor nach Westen. Die Schiffe kommen von Norwegen, Dänemark und aus Lübeck.' },
  { id: 'kalmar', name: 'Kalmar', type: 'burg', faction: 'schweden', clear: 7, realm: 'se', lon: 16.36, lat: 56.66, port: true, produces: ['holz', 'teer', 'fleisch'], demands: ['salz', 'getreide', 'wein'],
    desc: 'Der neue Wehrturm am Kalmarsund, gegen die Seeräuber von der anderen Seite der Ostsee gebaut. Gegenüber liegt Öland.' },
  { id: 'joenkoeping', name: 'Jönköping', type: 'markt', faction: 'gilde', clear: 7, realm: 'se', lon: 14.16, lat: 57.78, produces: ['eisen', 'holz'], demands: ['salz', 'getreide', 'wein'],
    desc: 'Der Markt am Südende des Vättern, wo die Straßen von Västergötland, Östergötland und Småland zusammenkommen.' },
  { id: 'vaexjoe', name: 'Växjö', type: 'abtei', faction: 'kirche', clear: 6, realm: 'se', lon: 14.81, lat: 56.88, produces: ['holz', 'felle'], demands: ['salz', 'getreide', 'wein'],
    desc: 'Der Bischofssitz in den Wäldern von Småland, wo der heilige Sigfrid aus England einst die Leute taufte.' },
  { id: 'alvastra', name: 'Kloster Alvastra', type: 'abtei', faction: 'kirche', clear: 6, realm: 'se', lon: 14.65, lat: 58.30, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Das erste Zisterzienserkloster Schwedens am Fuß des Omberg. Die Könige aus dem Haus Sverker lassen sich hier begraben.' },
  { id: 'varnhem', name: 'Kloster Varnhem', type: 'abtei', faction: 'kirche', clear: 6, realm: 'se', lon: 13.65, lat: 58.38, produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Ein Zisterzienserkloster in Västergötland, gestiftet von Königin Kristina, die Grabkirche der Erikskönige.' },
  { id: 'soederkoeping', name: 'Söderköping', type: 'markt', faction: 'gilde', clear: 7, realm: 'se', lon: 16.32, lat: 58.48, port: true, produces: ['getreide', 'holz', 'teer'], demands: ['salz', 'wein', 'wolle'],
    desc: 'Der Hafen Östergötlands an der Ostsee, wo deutsche Kaufleute ihre Kontore haben.' },
  { id: 'nykoeping', name: 'Nyköping', type: 'burg', faction: 'schweden', clear: 7, realm: 'se', lon: 17.00, lat: 58.75, port: true, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Königsburg an der Bucht von Södermanland. Von hier ist es nicht weit nach Svealand und nach Uppsala.' },
  { id: 'bjaelbo', name: 'Bjälbo', type: 'halle', faction: 'schweden', clear: 7, realm: 'se', lon: 15.00, lat: 58.37, produces: ['fleisch', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Hof der Folkunger, des mächtigsten Geschlechts Östergötlands. Jarl Birger Brosa stammt von hier.' },
  { id: 'axevalla', name: 'Axevalla', type: 'burg', faction: 'schweden', clear: 7, realm: 'se', lon: 13.62, lat: 58.40, produces: ['fleisch', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine Königsburg auf dem Höhenzug bei Skara, die Västergötland gegen die Norweger und Dänen schützt.' },
  { id: 'borgholm', name: 'Borgholm', type: 'burg', faction: 'schweden', clear: 7, realm: 'se', lon: 16.66, lat: 56.88, port: true, produces: ['fleisch', 'getreide', 'stein'], demands: ['salz', 'wein', 'holz'],
    desc: 'Ein steinerner Turm auf dem Kalkfelsen von Öland. Auf der Insel stehen mehr Windmühlen als Bäume.' },
  { id: 'taberg', name: 'Eisengruben am Taberg', type: 'mine', ore: 'eisen', faction: 'schweden', clear: 4, realm: 'se', lon: 14.08, lat: 57.68, produces: ['eisen', 'holz'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Ein ganzer Berg aus Eisenerz südlich des Vättern. Die Bauern schmelzen es in kleinen Öfen im Wald.' },
  { id: 'roek', name: 'Runenstein von Rök', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'se', lon: 14.78, lat: 58.29, produces: [], demands: [],
    desc: 'Ein mannshoher Stein, über und über mit Runen bedeckt, die niemand mehr ganz lesen kann. Sie erzählen von Theoderich und von einem toten Sohn.' },
  { id: 'smaaland', name: 'Lager in Småland', type: 'lager', faction: 'waldleute', clear: 3, realm: 'se', lon: 14.80, lat: 57.20, produces: ['holz', 'felle', 'fleisch'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Tiefe Wälder, Seen und Moore, und in einer Lichtung ein Lager von Jägern, die keinem König Abgaben zahlen.' },
  { id: 'konghelle', name: 'Konghelle', type: 'burg', faction: 'norweger', clear: 7, realm: 'no', lon: 11.97, lat: 57.87, port: true, produces: ['stockfisch', 'holz', 'felle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die Königsstadt an der Mündung des Göta älv, wo die Könige Norwegens, Schwedens und Dänemarks sich trafen. Die Wenden haben sie einst niedergebrannt.' },
  { id: 'marstrand', name: 'Marstrand', type: 'dorf', faction: 'gilde', clear: 6, realm: 'no', lon: 11.59, lat: 57.89, port: true, produces: ['stockfisch', 'salz'], demands: ['getreide', 'bier', 'holz'],
    desc: 'Ein Fischerdorf auf einer Felseninsel. Wenn der Hering kommt, ist das Wasser silbern bis zum Horizont.' },
  { id: 'lista', name: 'Hof Lista', type: 'halle', faction: 'norweger', clear: 7, realm: 'no', lon: 6.68, lat: 58.10, port: true, produces: ['stockfisch', 'fleisch', 'wolle'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Ein großer Hof auf der flachen Halbinsel ganz im Süden Norwegens, wo die Schiffe Schutz vor den Stürmen suchen.' },
  { id: 'tanum', name: 'Felsbilder von Tanum', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'no', lon: 11.33, lat: 58.70, produces: [], demands: [],
    desc: 'Glatte Felsen voller eingeritzter Bilder: Schiffe, Krieger, Jäger und Sonnen, älter als jede Erinnerung.' },
  { id: 'agder', name: 'Lager in den Wäldern von Agder', type: 'lager', faction: 'waldleute', clear: 3, realm: 'no', lon: 8.20, lat: 58.60, produces: ['holz', 'felle', 'fleisch'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Ein Lager in den Wäldern über den Fjorden. Hier verstecken sich Bagler, Birkebeiner und wer sonst nicht gefunden werden will.' },
  // ---------------- Österreich, Steier, Kärnten und Tirol
  { id: 'klosterneuburg', name: 'Klosterneuburg', type: 'abtei', faction: 'kirche', clear: 6, realm: 'at', lon: 16.33, lat: 48.31, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Das Chorherrenstift der Babenberger über der Donau. Im Stift steht ein Altar aus Gold und Email, den Meister Nikolaus von Verdun geschaffen hat.' },
  { id: 'melk', name: 'Melk', type: 'abtei', faction: 'kirche', clear: 6, realm: 'at', lon: 15.33, lat: 48.23, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Das Benediktinerstift auf dem Felsen über der Donau, einst die Burg der ersten Babenberger.' },
  { id: 'linz', name: 'Linz', type: 'markt', faction: 'gilde', clear: 7, realm: 'at', lon: 14.29, lat: 48.31, produces: ['salz', 'holz'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Ein Markt an der Donau, wo das Salz aus dem Salzkammergut auf die Schiffe kommt.' },
  { id: 'enns', name: 'Enns', type: 'markt', faction: 'gilde', clear: 7, realm: 'at', lon: 14.47, lat: 48.21, produces: ['getreide', 'eisen'], demands: ['salz', 'wein', 'wolle'],
    desc: 'Der Markt an der Grenze zwischen Österreich und Steier. Hier haben die Herzöge vereinbart, dass die Steiermark an die Babenberger fällt.' },
  { id: 'steyr', name: 'Steyr', type: 'burg', faction: 'babenberger', clear: 7, realm: 'at', lon: 14.42, lat: 48.04, produces: ['eisen', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die Burg der alten Markgrafen der Steiermark, wo die Enns und die Steyr zusammenfließen. Das Eisen vom Erzberg kommt hier durch.' },
  { id: 'graz', name: 'Graz', type: 'burg', faction: 'babenberger', clear: 7, realm: 'at', lon: 15.44, lat: 47.07, produces: ['getreide', 'wein', 'holz'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Burg auf dem Schlossberg über der Mur, Mittelpunkt der Steiermark, die seit zwei Jahren Herzog Leopold gehört.' },
  { id: 'wiener_neustadt', name: 'Wiener Neustadt', type: 'burg', faction: 'babenberger', clear: 7, realm: 'at', lon: 16.24, lat: 47.81, produces: ['stein', 'getreide'], demands: ['salz', 'eisen', 'wein'],
    desc: 'Eine neue Stadt mit Burg und Mauern gegen die Ungarn, bezahlt mit dem Lösegeld für König Richard. Noch wird überall gebaut.' },
  { id: 'admont', name: 'Admont', type: 'abtei', faction: 'kirche', clear: 6, realm: 'at', lon: 14.46, lat: 47.57, produces: ['salz', 'holz', 'felle'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Das Benediktinerstift im Ennstal, berühmt für seine Bücher und für die Salzpfannen, die ihm gehören.' },
  { id: 'erzberg', name: 'Erzberg', type: 'mine', ore: 'eisen', faction: 'babenberger', clear: 4, realm: 'at', lon: 14.90, lat: 47.53, produces: ['eisen', 'holz'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Ein Berg aus Eisenerz in der Steiermark. Man bricht es in Stufen wie in einem Steinbruch, und es nimmt kein Ende.' },
  { id: 'hallstatt', name: 'Salzberg von Hallstatt', type: 'mine', ore: 'salz', faction: 'kirche', clear: 4, realm: 'at', lon: 13.64, lat: 47.56, produces: ['salz', 'holz'], demands: ['getreide', 'fleisch', 'bier'],
    desc: 'Ein uraltes Salzbergwerk hoch über dem See. In den Stollen finden die Knappen Werkzeuge von Menschen, die vor Urzeiten hier gruben.' },
  { id: 'friesach', name: 'Friesach', type: 'markt', faction: 'gilde', clear: 7, realm: 'at', lon: 14.41, lat: 46.95, produces: ['silber', 'eisen'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Die Münzstadt des Erzbischofs von Salzburg in Kärnten. Die Friesacher Pfennige nimmt man bis nach Ungarn.' },
  { id: 'st_veit', name: 'Sankt Veit', type: 'burg', faction: 'kaiser', clear: 7, realm: 'at', lon: 14.36, lat: 46.77, produces: ['eisen', 'getreide'], demands: ['salz', 'wein', 'wolle'],
    desc: 'Die Burg der Spanheimer, Herzöge von Kärnten, treue Leute des Kaisers zwischen Babenbergern und Venezianern.' },
  { id: 'tirol', name: 'Burg Tirol', type: 'burg', faction: 'kaiser', clear: 7, realm: 'at', lon: 11.15, lat: 46.69, produces: ['wein', 'holz', 'fleisch'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Burg über dem Etschtal, nach der sich ihre Grafen nennen. Sie sind Vögte der Bischöfe von Trient und Brixen und mehren ihr Land in jedem Tal.' },
  { id: 'innsbruck', name: 'Innsbruck', type: 'markt', faction: 'gilde', clear: 7, realm: 'at', lon: 11.39, lat: 47.27, produces: ['salz', 'holz', 'silber'], demands: ['getreide', 'wein', 'wolle'],
    desc: 'Die Brücke über den Inn am Weg zum Brenner. Wer nach Italien will, kommt hier vorbei.' },
  { id: 'brixen', name: 'Brixen', type: 'abtei', faction: 'kirche', clear: 6, realm: 'at', lon: 11.66, lat: 46.71, produces: ['wein', 'holz'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die Stadt des Bischofs am Eisack, die letzte große Rast vor dem Brenner, wenn man aus Italien kommt.' },
  { id: 'zwettl', name: 'Stift Zwettl', type: 'abtei', faction: 'kirche', clear: 6, realm: 'at', lon: 15.20, lat: 48.62, produces: ['holz', 'getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Ein Zisterzienserkloster im Waldviertel, von den Kuenringern gestiftet, das die Wälder an der böhmischen Grenze rodet.' },
  { id: 'mariazell', name: 'Gnadenbild von Mariazell', type: 'einsiedelei', feature: 'quelle', faction: 'kirche', clear: 3, realm: 'at', lon: 15.32, lat: 47.77, produces: [], demands: [],
    desc: 'Eine kleine Zelle mit einem Marienbild aus Lindenholz in den Bergen. Ein Mönch hat es hierher getragen, und schon kommen die ersten Pilger.' },
  { id: 'tauern', name: 'Lager in den Tauern', type: 'lager', faction: 'waldleute', clear: 3, realm: 'at', lon: 13.00, lat: 47.15, produces: ['holz', 'felle', 'fleisch'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Ein Lager von Säumern und Wilderern unter den Gletschern der Tauern, wo die Saumpfade nach Süden gehen.' },
  // ---------------- Hochburgund und Savoyen
  { id: 'burgdorf', name: 'Burgdorf', type: 'burg', faction: 'zaehringer', clear: 7, realm: 'ch', lon: 7.62, lat: 47.06, produces: ['fleisch', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Burg der Zähringer auf dem Felsen über der Emme, von der aus Herzog Berthold das Land zwischen Jura und Alpen regiert.' },
  { id: 'thun', name: 'Thun', type: 'burg', faction: 'zaehringer', clear: 7, realm: 'ch', lon: 7.63, lat: 46.76, produces: ['fleisch', 'holz'], demands: ['salz', 'wein', 'getreide'],
    desc: 'Ein neuer, mächtiger Wohnturm mit vier Ecktürmen über dem Ausfluss der Aare aus dem See. Dahinter beginnen die Berge.' },
  { id: 'freiburg_ue', name: 'Freiburg im Üchtland', type: 'markt', faction: 'zaehringer', clear: 7, realm: 'ch', lon: 7.16, lat: 46.80, produces: ['fleisch', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine Gründung der Zähringer über der Saane, wo man deutsch und welsch spricht.' },
  { id: 'solothurn', name: 'Solothurn', type: 'markt', faction: 'gilde', clear: 7, realm: 'ch', lon: 7.54, lat: 47.21, produces: ['getreide', 'holz'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine alte Römerstadt an der Aare, die Stadt der Märtyrer Ursus und Victor.' },
  { id: 'luzern', name: 'Luzern', type: 'markt', faction: 'gilde', clear: 7, realm: 'ch', lon: 8.31, lat: 47.05, produces: ['fleisch', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Marktort am See mit dem Kloster des heiligen Leodegar. Die Bauern der Waldstätte bringen Käse und Vieh.' },
  { id: 'einsiedeln', name: 'Kloster Einsiedeln', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ch', lon: 8.75, lat: 47.13, produces: ['fleisch', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Das Kloster im finsteren Wald, wo der heilige Meinrad als Einsiedler lebte. Mit den Bauern von Schwyz streitet es um die Weiden.' },
  { id: 'st_gallen', name: 'Sankt Gallen', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ch', lon: 9.38, lat: 47.42, produces: ['wolle', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Das berühmte Kloster des heiligen Gallus. Seine Bücherei ist so reich wie keine zweite nördlich der Alpen.' },
  { id: 'lausanne', name: 'Lausanne', type: 'stadt', cityR: 10, faction: 'kirche', clear: 8, realm: 'ch', lon: 6.63, lat: 46.52, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Lausanne', len: 4.0, westTowers: 1, central: 'turm' }], produces: ['wein', 'fleisch'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die Stadt des Bischofs über dem Genfersee, wo eine große neue Kathedrale wächst. Zähringer und Savoyer streiten um die Vogtei.' },
  { id: 'genf', name: 'Genf', type: 'markt', faction: 'gilde', clear: 7, realm: 'ch', lon: 6.15, lat: 46.20, produces: ['wein', 'fleisch'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Bischofsstadt, wo die Rhône den See verlässt. Der Bischof, der Graf von Genf und Savoyen streiten um die Herrschaft.' },
  { id: 'chillon', name: 'Chillon', type: 'burg', faction: 'savoyen', clear: 7, realm: 'ch', lon: 6.93, lat: 46.41, produces: ['wein', 'fleisch'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Wasserburg auf einem Felsen im Genfersee. Wer die Straße zum Großen Sankt Bernhard nimmt, zahlt hier dem Grafen von Savoyen Zoll.' },
  { id: 'aosta', name: 'Aosta', type: 'burg', faction: 'savoyen', clear: 7, realm: 'ch', lon: 7.32, lat: 45.74, produces: ['wein', 'fleisch', 'eisen'], demands: ['getreide', 'salz', 'wolle'],
    desc: 'Die alte Römerstadt im Tal unter dem Großen Sankt Bernhard. Die Grafen von Savoyen halten sie, und ihre Burgherren hausen in den Türmen der Römer.' },
  { id: 'susa', name: 'Susa', type: 'burg', faction: 'savoyen', clear: 7, realm: 'ch', lon: 7.05, lat: 45.14, produces: ['wein', 'fleisch'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Stadt am Fuß des Mont Cenis, Tor der Savoyer nach Italien. Barbarossa musste hier einst bei Nacht fliehen.' },
  { id: 'st_bernhard', name: 'Hospiz am Großen Sankt Bernhard', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ch', lon: 7.17, lat: 45.87, produces: ['fleisch', 'holz'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Das Hospiz auf der Passhöhe, wo die Chorherren Reisende aus dem Schnee retten. Im Winter liegt hier mannshoch der Schnee.' },
  { id: 'sitten', name: 'Sitten', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ch', lon: 7.36, lat: 46.23, produces: ['wein', 'fleisch'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Stadt des Bischofs im Wallis, mit zwei Burgen auf zwei Hügeln. Der Bischof ist zugleich Graf des ganzen Tals.' },
  { id: 'kyburg', name: 'Kyburg', type: 'burg', faction: 'zaehringer', clear: 7, realm: 'ch', lon: 8.74, lat: 47.46, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stammburg der Grafen von Kyburg im Thurgau. Graf Ulrich ist mit einer Zähringerin verheiratet.' },
  { id: 'beatushoehle', name: 'Höhle des heiligen Beatus', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'ch', lon: 7.81, lat: 46.69, produces: [], demands: [],
    desc: 'Eine Höhle in der Felswand über dem Thunersee, wo der heilige Beatus einen Drachen vertrieben haben soll. Aus ihr rauscht ein Bach.' },
  { id: 'glarus', name: 'Lager in den Glarner Bergen', type: 'lager', faction: 'waldleute', clear: 3, realm: 'ch', lon: 9.07, lat: 47.04, produces: ['fleisch', 'felle', 'holz'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Ein Lager von Hirten und Jägern in einem Seitental, wo nur Gämsen und Steinböcke den Weg kennen.' },
  { id: 'gonzen', name: 'Eisengruben am Gonzen', type: 'mine', ore: 'eisen', faction: 'kirche', clear: 4, realm: 'ch', lon: 9.45, lat: 47.07, produces: ['eisen', 'holz'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Eisenerz im Berg über dem Rheintal, schon von den Römern gegraben. Die Knappen arbeiten für den Bischof von Chur.' },
  // ---------------- Ungarn, Kroatien und Dalmatien
  { id: 'gran', name: 'Gran', type: 'stadt', cityR: 12, faction: 'ungarn', clear: 8, realm: 'hu', lon: 18.74, lat: 47.79, landmarks: [{ kind: 'kathedrale', name: 'Basilika des heiligen Adalbert', len: 4.2, westTowers: 2 }], produces: ['getreide', 'wein', 'silber'], demands: ['salz', 'wolle', 'eisen'],
    desc: 'Die Königsstadt am Donauknie mit dem Palast König Bélas und dem Sitz des Erzbischofs. Hier wurde der heilige Stephan geboren und gekrönt.' },
  { id: 'stuhlweissenburg', name: 'Stuhlweißenburg', type: 'burg', faction: 'ungarn', clear: 7, realm: 'hu', lon: 18.41, lat: 47.19, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Krönungsstadt der Könige Ungarns mit der Basilika, in der der heilige Stephan begraben liegt. Jedes Jahr hält der König hier Gericht.' },
  { id: 'altofen', name: 'Altofen', type: 'markt', faction: 'gilde', clear: 7, realm: 'hu', lon: 19.04, lat: 47.54, produces: ['getreide', 'wein', 'fleisch'], demands: ['salz', 'wolle', 'eisen'],
    desc: 'Das alte Aquincum der Römer an der Donau, heute ein Markt mit Fähre hinüber nach Pest.' },
  { id: 'pressburg', name: 'Pressburg', type: 'burg', faction: 'ungarn', clear: 7, realm: 'hu', lon: 17.11, lat: 48.14, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Grenzburg der Ungarn auf dem Hügel über der Donau, gegen Österreich gebaut. Barbarossa zog hier mit dem Kreuzheer durch.' },
  { id: 'raab', name: 'Raab', type: 'markt', faction: 'gilde', clear: 7, realm: 'hu', lon: 17.63, lat: 47.69, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Markt, wo die Raab in die Donau fließt, mit der Burg des Bischofs.' },
  { id: 'martinsberg', name: 'Martinsberg', type: 'abtei', faction: 'kirche', clear: 6, realm: 'hu', lon: 17.76, lat: 47.55, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die große Benediktinerabtei auf dem Berg, wo der heilige Martin geboren sein soll, das älteste Kloster Ungarns.' },
  { id: 'oedenburg', name: 'Ödenburg', type: 'markt', faction: 'gilde', clear: 7, realm: 'hu', lon: 16.59, lat: 47.68, produces: ['wein', 'fleisch'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Eine Grenzstadt in den alten Mauern der Römer, Wein auf allen Hängen.' },
  { id: 'veszprem', name: 'Veszprém', type: 'abtei', faction: 'kirche', clear: 6, realm: 'hu', lon: 17.91, lat: 47.09, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Stadt der Königinnen auf den Felsen über dem Bakony. Der Bischof krönt hier die Königinnen Ungarns.' },
  { id: 'fuenfkirchen', name: 'Fünfkirchen', type: 'abtei', faction: 'kirche', clear: 6, realm: 'hu', lon: 18.23, lat: 46.07, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Der Bischofssitz am Mecsek mit den Grabkammern der ersten Christen. Die Kirche hat vier Türme, einen an jeder Ecke.' },
  { id: 'kalocsa', name: 'Kalocsa', type: 'abtei', faction: 'kirche', clear: 6, realm: 'hu', lon: 18.98, lat: 46.53, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Sitz des zweiten Erzbischofs Ungarns in der Ebene an der Donau.' },
  { id: 'szeged', name: 'Szeged', type: 'markt', faction: 'gilde', clear: 7, realm: 'hu', lon: 20.15, lat: 46.25, produces: ['salz', 'fleisch', 'getreide'], demands: ['wein', 'eisen', 'wolle'],
    desc: 'Der Markt an der Theiß, wo die Salzflöße aus Siebenbürgen ankommen. Von hier geht das Salz in das ganze Königreich.' },
  { id: 'temeschburg', name: 'Temeschburg', type: 'burg', faction: 'ungarn', clear: 7, realm: 'hu', lon: 21.23, lat: 45.76, produces: ['fleisch', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Gespanschaftsburg in den Sümpfen der Temesch, im Süden des Reiches, wo Ungarn, Rumänen und Serben wohnen.' },
  { id: 'erlau', name: 'Erlau', type: 'abtei', faction: 'kirche', clear: 6, realm: 'hu', lon: 20.38, lat: 47.90, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Der Bischofssitz unter dem Bükk-Gebirge, wo König Emmerich einst begraben werden will. Der Wein ist dunkel und schwer.' },
  { id: 'kaschau', name: 'Kaschau', type: 'markt', faction: 'gilde', clear: 7, realm: 'hu', lon: 21.26, lat: 48.72, produces: ['silber', 'holz'], demands: ['salz', 'wein', 'getreide'],
    desc: 'Ein Markt im Norden an der Straße nach Polen, wo deutsche Siedler Silber und Kupfer aus den Bergen bringen.' },
  { id: 'grosswardein', name: 'Großwardein', type: 'burg', faction: 'ungarn', clear: 7, realm: 'hu', lon: 21.92, lat: 47.06, produces: ['getreide', 'fleisch', 'salz'], demands: ['wein', 'eisen', 'wolle'],
    desc: 'Die Burg und das Grab des heiligen Ladislaus, wohin die Ritter Ungarns pilgern. Hier hält man Gottesurteile mit glühendem Eisen.' },
  { id: 'neutra', name: 'Neutra', type: 'burg', faction: 'ungarn', clear: 7, realm: 'hu', lon: 18.09, lat: 48.31, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Burg auf dem Felsen über der Neutra, einst Sitz der Herzöge, heute der Bischöfe und des Gespans.' },
  { id: 'varasdin', name: 'Varasdin', type: 'burg', faction: 'ungarn', clear: 7, realm: 'hu', lon: 16.34, lat: 46.31, produces: ['getreide', 'holz'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Burg an der Drau, Schlüssel zu Slawonien. Der Ban hält hier die Grenze gegen die Steiermark.' },
  { id: 'agram', name: 'Agram', type: 'abtei', faction: 'kirche', clear: 6, realm: 'hu', lon: 15.98, lat: 45.81, landmarks: [{ kind: 'kathedrale', name: 'Dom von Agram', len: 3.6, westTowers: 1 }], produces: ['getreide', 'holz'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Bischofssitz auf dem Kaptol, gegenüber dem Marktort auf dem Gradec. Die Kroaten nennen die Stadt Zagreb.' },
  { id: 'knin', name: 'Knin', type: 'burg', faction: 'ungarn', clear: 7, realm: 'hu', lon: 16.20, lat: 44.04, produces: ['fleisch', 'wolle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die Königsburg der Kroaten auf dem Felsen über der Krka. Seit König Koloman tragen die Könige Ungarns auch die Krone Kroatiens.' },
  { id: 'zara', name: 'Zara', type: 'burg', faction: 'ungarn', clear: 7, realm: 'hu', lon: 15.23, lat: 44.12, port: true, produces: ['salz', 'wein', 'fleisch'], demands: ['getreide', 'eisen', 'wolle'],
    desc: 'Die Hafenstadt in Dalmatien, die sich vor acht Jahren von Venedig losgesagt und König Béla unterstellt hat. Venedig will sie zurück.' },
  { id: 'spalato', name: 'Spalato', type: 'markt', faction: 'gilde', clear: 7, realm: 'hu', lon: 16.44, lat: 43.51, port: true, produces: ['wein', 'salz', 'stein'], demands: ['getreide', 'eisen', 'wolle'],
    desc: 'Eine Stadt, ganz in den Palast eines römischen Kaisers hineingebaut. Im Mausoleum des Kaisers steht heute der Dom.' },
  { id: 'ragusa', name: 'Ragusa', type: 'markt', faction: 'gilde', clear: 7, realm: 'hu', lon: 18.09, lat: 42.65, port: true, produces: ['salz', 'wein', 'silber'], demands: ['getreide', 'wolle', 'eisen'],
    desc: 'Die Stadt der Kaufleute unter dem Felsen, die mit Serben, Bosniern, Venezianern und Sarazenen handelt und keinem ganz gehört. König Richard soll hier nach einem Schiffbruch an Land gekommen sein.' },
  { id: 'schemnitz', name: 'Silbergruben von Schemnitz', type: 'mine', ore: 'silber', faction: 'ungarn', clear: 4, realm: 'hu', lon: 18.90, lat: 48.46, produces: ['silber', 'blei'], demands: ['getreide', 'salz', 'bier'],
    desc: 'Silbergruben in den Bergen nördlich der Donau, wo deutsche Knappen das Erz für die Münze des Königs graben.' },
  { id: 'torda', name: 'Salzgruben von Torda', type: 'mine', ore: 'salz', faction: 'ungarn', clear: 4, realm: 'hu', lon: 23.80, lat: 46.57, produces: ['salz'], demands: ['getreide', 'fleisch', 'bier'],
    desc: 'Ein Berg aus Salz in Siebenbürgen. Das Salz geht auf Flößen die Maros hinab bis nach Szeged.' },
  { id: 'klausenburg', name: 'Klausenburg', type: 'markt', faction: 'gilde', clear: 7, realm: 'hu', lon: 23.60, lat: 46.77, produces: ['salz', 'holz', 'fleisch'], demands: ['wein', 'eisen', 'wolle'],
    desc: 'Ein Markt in Siebenbürgen, wo deutsche Siedler sich unter den Mauern einer alten Römerstadt niedergelassen haben.' },
  { id: 'weissenburg', name: 'Weißenburg', type: 'abtei', faction: 'kirche', clear: 6, realm: 'hu', lon: 23.58, lat: 46.07, produces: ['salz', 'getreide'], demands: ['wein', 'eisen', 'wolle'],
    desc: 'Der Bischofssitz Siebenbürgens in den Mauern eines Römerlagers an der Maros.' },
  { id: 'aggtelek', name: 'Höhle von Aggtelek', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'hu', lon: 20.50, lat: 48.47, produces: [], demands: [],
    desc: 'Eine Tropfsteinhöhle, die tiefer in den Berg führt, als je ein Mensch gegangen ist. Die Hirten sagen, darin wohnt ein Drache.' },
  { id: 'bakony', name: 'Lager im Bakony', type: 'lager', faction: 'waldleute', clear: 3, realm: 'hu', lon: 17.75, lat: 47.25, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Lager tief im Bakonywald, wo Köhler, Schweinehirten und Räuber hausen.' },
  // ---------------- Italien: die Lombardei, Venedig, Genua, Pisa, die Toskana und der Kirchenstaat
  { id: 'mailand', name: 'Mailand', type: 'stadt', cityR: 16, faction: 'lombarden', clear: 8, realm: 'it', lon: 9.19, lat: 45.46, landmarks: [{ kind: 'kathedrale', name: 'Basilika des heiligen Ambrosius', len: 4.2, westTowers: 2 }], produces: ['wolle', 'eisen', 'getreide'], demands: ['salz', 'wein', 'zinn'],
    desc: 'Die größte Stadt der Lombardei, von Barbarossa zerstört und prächtiger wieder aufgebaut. Ihre Waffenschmiede und Tuchmacher arbeiten für ganz Europa.' },
  { id: 'brescia', name: 'Brescia', type: 'markt', faction: 'lombarden', clear: 7, realm: 'it', lon: 10.22, lat: 45.54, produces: ['eisen', 'wolle'], demands: ['salz', 'wein', 'getreide'],
    desc: 'Die Stadt der Waffenschmiede am Fuß der Alpen, eine treue Schwester Mailands und Feindin Cremonas.' },
  { id: 'bergamo', name: 'Bergamo', type: 'markt', faction: 'lombarden', clear: 7, realm: 'it', lon: 9.67, lat: 45.70, produces: ['wolle', 'eisen'], demands: ['salz', 'wein', 'getreide'],
    desc: 'Die Oberstadt auf dem Hügel, die Unterstadt mit dem großen Markt. Bergamo streitet mit Brescia um jede Burg im Tal.' },
  { id: 'piacenza', name: 'Piacenza', type: 'markt', faction: 'lombarden', clear: 7, realm: 'it', lon: 9.69, lat: 45.05, produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt am Po, wo die Via Francigena den Fluss überquert. Ihre Kaufleute leihen Geld bis nach Champagne.' },
  { id: 'bologna', name: 'Bologna', type: 'stadt', cityR: 12, faction: 'lombarden', clear: 8, realm: 'it', lon: 11.34, lat: 44.49, produces: ['getreide', 'wolle', 'wein'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Die gelehrte Stadt mit den hundert Geschlechtertürmen. Aus allen Ländern kommen die Studenten, um hier das Recht zu lernen.' },
  { id: 'verona', name: 'Verona', type: 'stadt', cityR: 12, faction: 'lombarden', clear: 8, realm: 'it', lon: 10.99, lat: 45.44, produces: ['wein', 'wolle', 'getreide'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Die Stadt an der Etsch mit der Arena der Römer, das Tor zum Brenner. Wer aus dem Reich nach Italien kommt, muss an ihr vorbei.' },
  { id: 'padua', name: 'Padua', type: 'markt', faction: 'lombarden', clear: 7, realm: 'it', lon: 11.88, lat: 45.41, produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine alte, reiche Stadt am Rand der Lagune, die Venedig nicht traut und den Herren von Este noch weniger.' },
  { id: 'treviso', name: 'Treviso', type: 'markt', faction: 'lombarden', clear: 7, realm: 'it', lon: 12.24, lat: 45.67, produces: ['getreide', 'holz'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt der Kanäle und Mühlen in der Mark, mit fröhlichen Festen und Minnehöfen.' },
  { id: 'mantua', name: 'Mantua', type: 'markt', faction: 'gilde', clear: 7, realm: 'it', lon: 10.79, lat: 45.16, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt in den Seen des Mincio, Heimat Vergils, wo man das heilige Blut Christi verwahrt.' },
  { id: 'ferrara', name: 'Ferrara', type: 'burg', faction: 'lombarden', clear: 7, realm: 'it', lon: 11.62, lat: 44.84, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt am Po, um die die Herren von Este und die Torelli kämpfen. Azzo von Este hat hier seine Burg.' },
  { id: 'pavia', name: 'Pavia', type: 'burg', faction: 'kaiser', clear: 7, realm: 'it', lon: 9.16, lat: 45.19, produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die alte Krönungsstadt der Könige Italiens am Tessin, immer kaisertreu und immer Feindin Mailands.' },
  { id: 'cremona', name: 'Cremona', type: 'markt', faction: 'kaiser', clear: 7, realm: 'it', lon: 10.02, lat: 45.13, produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine reiche Stadt am Po, die zum Kaiser hält, weil Mailand und Brescia zum Bund halten.' },
  { id: 'moncalvo', name: 'Moncalvo', type: 'burg', faction: 'kaiser', clear: 7, realm: 'it', lon: 8.27, lat: 45.05, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Eine Burg der Markgrafen von Montferrat in den Weinhügeln. Ihre Herren sind Könige in Jerusalem und Thessalonike geworden.' },
  { id: 'turin', name: 'Turin', type: 'markt', faction: 'gilde', clear: 7, realm: 'it', lon: 7.68, lat: 45.07, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Stadt des Bischofs am Po, zwischen Savoyen und Montferrat.' },
  { id: 'venedig', name: 'Venedig', type: 'stadt', cityR: 15, faction: 'venedig', clear: 8, realm: 'it', lon: 12.30, lat: 45.46, port: true, landmarks: [{ kind: 'kathedrale', name: 'Markusdom', len: 4.0, westTowers: 0, central: 'stumpf' }], produces: ['salz', 'wein', 'wolle'], demands: ['getreide', 'holz', 'eisen'],
    desc: 'Die Stadt in der Lagune, Herrin der Adria. Ihre Galeeren bringen Seide, Pfeffer und Glas aus dem Osten, und der Doge feiert jedes Jahr die Hochzeit mit dem Meer.' },
  { id: 'aquileja', name: 'Aquileja', type: 'abtei', faction: 'kirche', clear: 6, realm: 'it', lon: 13.37, lat: 45.77, landmarks: [{ kind: 'kathedrale', name: 'Basilika von Aquileja', len: 4.2, westTowers: 0, central: 'turm' }], produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Der Sitz des Patriarchen, der über Friaul herrscht wie ein Fürst. Unter dem Boden der Basilika liegen Mosaiken aus der Zeit der Römer.' },
  { id: 'cividale', name: 'Cividale', type: 'markt', faction: 'gilde', clear: 7, realm: 'it', lon: 13.43, lat: 46.09, produces: ['wein', 'holz'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die alte Stadt der Langobardenherzöge am Natisone, mit der Teufelsbrücke über die Schlucht.' },
  { id: 'genua', name: 'Genua', type: 'stadt', cityR: 14, faction: 'gilde', clear: 8, realm: 'it', lon: 8.93, lat: 44.41, port: true, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale San Lorenzo', len: 3.8, westTowers: 2 }], produces: ['salz', 'wolle', 'wein'], demands: ['getreide', 'holz', 'eisen'],
    desc: 'Die stolze Seestadt zwischen Bergen und Meer. Ihre Schiffe brachten die Kreuzfahrer nach Akkon, und ihre Kaufleute sitzen in jedem Hafen der Christenheit.' },
  { id: 'pisa', name: 'Pisa', type: 'stadt', cityR: 12, faction: 'gilde', clear: 8, realm: 'it', lon: 10.40, lat: 43.72, port: true, landmarks: [{ kind: 'kathedrale', name: 'Dom mit dem neuen Glockenturm', len: 4.4, westTowers: 1, stil: 'pisanisch' }], produces: ['eisen', 'wolle', 'salz'], demands: ['getreide', 'holz', 'wein'],
    desc: 'Die Seestadt am Arno, Rivalin Genuas. Neben dem Dom bauen sie einen runden Glockenturm, und der Boden darunter gibt schon nach.' },
  { id: 'lucca', name: 'Lucca', type: 'markt', faction: 'gilde', clear: 7, realm: 'it', lon: 10.50, lat: 43.84, produces: ['wolle', 'wein'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Die Stadt der Seidenweber in ihren Mauern, mit dem Volto Santo, dem heiligen Antlitz, zu dem die Pilger ziehen.' },
  { id: 'florenz', name: 'Florenz', type: 'stadt', cityR: 12, faction: 'gilde', clear: 8, realm: 'it', lon: 11.25, lat: 43.77, landmarks: [{ kind: 'kathedrale', name: 'Baptisterium San Giovanni', len: 3.0, westTowers: 0, central: 'stumpf' }], produces: ['wolle', 'wein', 'getreide'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Eine aufstrebende Stadt am Arno, wo die Tuchfärber reich werden. Die Geschlechter bauen Türme und befehden einander.' },
  { id: 'siena', name: 'Siena', type: 'markt', faction: 'gilde', clear: 7, realm: 'it', lon: 11.33, lat: 43.32, produces: ['wolle', 'wein', 'silber'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die Stadt auf drei Hügeln an der Via Francigena, Feindin von Florenz, reich durch ihre Bankiers.' },
  { id: 'san_miniato', name: 'San Miniato', type: 'burg', faction: 'kaiser', clear: 7, realm: 'it', lon: 10.85, lat: 43.68, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Burg des kaiserlichen Vikars hoch über dem Arnotal, von der aus der Kaiser die Toskana beherrschen will.' },
  { id: 'canossa', name: 'Canossa', type: 'burg', faction: 'kirche', clear: 7, realm: 'it', lon: 10.45, lat: 44.58, produces: ['fleisch', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die Burg der großen Gräfin Mathilde auf dem weißen Felsen, wo einst ein Kaiser drei Tage barfuß im Schnee stand. Papst und Kaiser streiten noch um ihr Erbe.' },
  { id: 'rom', name: 'Rom', type: 'stadt', cityR: 18, faction: 'kirche', clear: 8, realm: 'it', lon: 12.48, lat: 41.89, landmarks: [{ kind: 'kathedrale', name: 'Lateranbasilika', len: 4.6, westTowers: 2 }, { kind: 'kathedrale', name: 'Alt-Sankt-Peter', len: 4.8, westTowers: 1 }], produces: ['wein', 'stein', 'wolle'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Stadt der Apostel und des Papstes, zwischen den Ruinen der Alten. Papst Coelestin ist neunzig Jahre alt, und der römische Senat macht ihm das Leben schwer.' },
  { id: 'viterbo', name: 'Viterbo', type: 'markt', faction: 'gilde', clear: 7, realm: 'it', lon: 12.10, lat: 42.42, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Stadt der heißen Quellen, wohin die Päpste fliehen, wenn Rom zu unruhig wird.' },
  { id: 'perugia', name: 'Perugia', type: 'markt', faction: 'gilde', clear: 7, realm: 'it', lon: 12.39, lat: 43.11, produces: ['getreide', 'wein', 'wolle'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Die Stadt der Etrusker auf dem Hügel über dem Tibertal, stolz und streitlustig.' },
  { id: 'spoleto', name: 'Spoleto', type: 'burg', faction: 'kaiser', clear: 7, realm: 'it', lon: 12.74, lat: 42.73, produces: ['wein', 'fleisch'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Das Herzogtum, das der Kaiser seinem Getreuen Konrad von Urslingen gegeben hat, mitten im Land, das der Papst für sich fordert.' },
  { id: 'radicofani', name: 'Radicofani', type: 'burg', faction: 'kirche', clear: 7, realm: 'it', lon: 11.77, lat: 42.90, produces: ['fleisch', 'stein'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die Burg des Papstes auf dem kahlen Berg an der Via Francigena. Wer nach Rom pilgert, kommt hier vorbei.' },
  { id: 'ancona', name: 'Ancona', type: 'markt', faction: 'gilde', clear: 7, realm: 'it', lon: 13.51, lat: 43.62, port: true, produces: ['salz', 'wein'], demands: ['getreide', 'holz', 'eisen'],
    desc: 'Der Hafen an der Adria, der Barbarossa getrotzt hat. Ihre Schiffe fahren nach Ragusa und Byzanz, sehr zum Ärger Venedigs.' },
  { id: 'ravenna', name: 'Ravenna', type: 'abtei', faction: 'kirche', clear: 6, realm: 'it', lon: 12.20, lat: 44.42, produces: ['salz', 'getreide'], demands: ['wein', 'eisen', 'wolle'],
    desc: 'Die alte Hauptstadt der letzten Kaiser des Westens, mit Kirchen voller goldener Mosaike. Der Erzbischof ist ein Fürst.' },
  { id: 'farfa', name: 'Abtei Farfa', type: 'abtei', faction: 'kirche', clear: 6, realm: 'it', lon: 12.72, lat: 42.22, produces: ['wolle', 'wein'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Die reiche Reichsabtei in den Sabinerbergen, die dem Kaiser näher steht als dem Papst.' },
  { id: 'carrara', name: 'Marmorbrüche von Carrara', type: 'mine', ore: 'stein', faction: 'gilde', clear: 4, realm: 'it', lon: 10.10, lat: 44.08, produces: ['stein'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Ganze Berge aus weißem Marmor, aus denen die Römer schon ihre Tempel bauten. Heute fahren die Blöcke für die Dome von Pisa und Lucca.' },
  { id: 'massa', name: 'Silbergruben von Massa', type: 'mine', ore: 'silber', faction: 'kirche', clear: 4, realm: 'it', lon: 10.89, lat: 43.05, produces: ['silber', 'blei'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Silber, Kupfer und Blei in den Hügeln der Maremma. Der Bischof von Massa hat eigene Bergrechte geschrieben.' },
  { id: 'camaldoli', name: 'Einsiedelei Camaldoli', type: 'einsiedelei', feature: 'quelle', faction: 'kirche', clear: 3, realm: 'it', lon: 11.82, lat: 43.80, produces: [], demands: [],
    desc: 'Zwanzig Zellen im Tannenwald des Apennin, wo die Mönche des heiligen Romuald schweigend leben, jeder für sich.' },
  { id: 'sibylle', name: 'Höhle der Sibylle', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'it', lon: 13.25, lat: 42.85, produces: [], demands: [],
    desc: 'Eine Höhle hoch in den Bergen, in der eine Prophetin wohnen soll. Wer hineingeht, sagt man, kommt erst nach einem Jahr wieder heraus.' },
  { id: 'apennin', name: 'Lager im Apennin', type: 'lager', faction: 'waldleute', clear: 3, realm: 'it', lon: 11.00, lat: 44.15, produces: ['holz', 'fleisch', 'felle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Lager von Köhlern und Banditen auf den Pässen zwischen Bologna und Florenz.' },
  // ---------------- Das Königreich Sizilien
  { id: 'palermo', name: 'Palermo', type: 'stadt', cityR: 16, faction: 'sizilien', clear: 8, realm: 'si', lon: 13.36, lat: 38.12, port: true, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Palermo', len: 4.4, westTowers: 2 }], produces: ['wein', 'salz', 'wolle'], demands: ['eisen', 'holz', 'getreide'],
    desc: 'Die prächtigste Stadt des Abendlands, mit Palästen, Gärten, Kuppeln und Moscheen. König Tankred hält hier Hof, und am Hof spricht man Latein, Griechisch und Arabisch.' },
  { id: 'messina', name: 'Messina', type: 'markt', faction: 'gilde', clear: 7, realm: 'si', lon: 15.55, lat: 38.19, port: true, produces: ['wein', 'salz'], demands: ['getreide', 'holz', 'eisen'],
    desc: 'Der Hafen an der Meerenge, wo König Richard mit seinem Heer überwinterte, bevor er ins Heilige Land fuhr. Die Messinesen haben ihn nicht vergessen.' },
  { id: 'catania', name: 'Catania', type: 'markt', faction: 'gilde', clear: 7, realm: 'si', lon: 15.09, lat: 37.50, port: true, produces: ['wein', 'getreide'], demands: ['salz', 'holz', 'eisen'],
    desc: 'Die Stadt unter dem Ätna, von einem Erdbeben zerstört und neu erbaut. Die heilige Agatha schützt sie vor dem Feuer des Berges.' },
  { id: 'syrakus', name: 'Syrakus', type: 'markt', faction: 'gilde', clear: 7, realm: 'si', lon: 15.29, lat: 37.07, port: true, produces: ['getreide', 'salz'], demands: ['wein', 'holz', 'eisen'],
    desc: 'Die alte Griechenstadt auf der Insel Ortygia, mit einem Dom, der einst ein Tempel der Athene war.' },
  { id: 'agrigent', name: 'Agrigent', type: 'abtei', faction: 'kirche', clear: 6, realm: 'si', lon: 13.58, lat: 37.31, produces: ['getreide', 'salz'], demands: ['wein', 'eisen', 'holz'],
    desc: 'Der Bischofssitz auf dem Hügel über dem Tal, in dem die Tempel der Griechen stehen, halb zerfallen und noch immer gewaltig.' },
  { id: 'cefalu', name: 'Cefalù', type: 'abtei', faction: 'kirche', clear: 6, realm: 'si', lon: 14.02, lat: 38.04, landmarks: [{ kind: 'kathedrale', name: 'Dom von Cefalù', len: 3.8, westTowers: 2 }], produces: ['salz', 'wein'], demands: ['getreide', 'eisen', 'holz'],
    desc: 'Ein Dom mit zwei Türmen unter dem Felsen am Meer, von König Roger gestiftet, mit einem goldenen Christus in der Apsis.' },
  { id: 'enna', name: 'Castrogiovanni', type: 'burg', faction: 'sizilien', clear: 7, realm: 'si', lon: 14.28, lat: 37.57, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die uneinnehmbare Burg auf dem Berg in der Mitte Siziliens. Die Sarazenen hielten sie dreißig Jahre gegen die Normannen.' },
  { id: 'salinen_trapani', name: 'Salinen von Trapani', type: 'mine', ore: 'salz', faction: 'gilde', clear: 4, realm: 'si', lon: 12.50, lat: 37.98, produces: ['salz'], demands: ['getreide', 'holz', 'wein'],
    desc: 'Flache Becken am Meer, in denen die Sonne das Salz aus dem Wasser zieht. Windmühlen pumpen das Meerwasser hinein.' },
  { id: 'iato', name: 'Lager im Iato-Gebirge', type: 'lager', faction: 'waldleute', clear: 3, realm: 'si', lon: 13.18, lat: 37.97, produces: ['fleisch', 'felle', 'holz'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Ein Lager sarazenischer Bauern, die sich in die Berge geflüchtet haben, seit die Christen in Palermo Jagd auf sie machten.' },
  { id: 'neapel', name: 'Neapel', type: 'stadt', cityR: 14, faction: 'sizilien', clear: 8, realm: 'si', lon: 14.25, lat: 40.85, port: true, produces: ['wein', 'salz', 'wolle'], demands: ['getreide', 'holz', 'eisen'],
    desc: 'Die große Stadt am Golf unter dem Vesuv. Vor drei Jahren hat sie dem Kaiser getrotzt, bis die Seuche sein Heer vertrieb.' },
  { id: 'salerno', name: 'Salerno', type: 'markt', faction: 'gilde', clear: 7, realm: 'si', lon: 14.76, lat: 40.68, port: true, produces: ['wein', 'salz'], demands: ['getreide', 'eisen', 'holz'],
    desc: 'Die Stadt der Ärzte, deren Schule man in der ganzen Christenheit kennt. Salerno hat dem Kaiser die Tore geöffnet und dann seine Frau an Tankred ausgeliefert.' },
  { id: 'capua', name: 'Capua', type: 'burg', faction: 'sizilien', clear: 7, realm: 'si', lon: 14.21, lat: 41.10, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Festung am Volturno, Schlüssel zur Terra di Lavoro. Wer von Rom nach Neapel will, muss an ihr vorbei.' },
  { id: 'benevent', name: 'Benevent', type: 'abtei', faction: 'kirche', clear: 6, realm: 'si', lon: 14.78, lat: 41.13, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Eine Stadt des Papstes mitten im Königreich, mit einem Triumphbogen Kaiser Trajans.' },
  { id: 'montecassino', name: 'Montecassino', type: 'abtei', faction: 'kirche', clear: 6, realm: 'si', lon: 13.81, lat: 41.49, produces: ['wein', 'wolle'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Das Mutterkloster der Benediktiner auf dem Berg über Cassino, wo der heilige Benedikt seine Regel schrieb.' },
  { id: 'bari', name: 'Bari', type: 'markt', faction: 'gilde', clear: 7, realm: 'si', lon: 16.87, lat: 41.13, port: true, produces: ['wein', 'salz', 'wolle'], demands: ['getreide', 'eisen', 'holz'],
    desc: 'Die Hafenstadt mit dem Grab des heiligen Nikolaus, zu dem Pilger aus aller Welt kommen.' },
  { id: 'brindisi', name: 'Brindisi', type: 'markt', faction: 'gilde', clear: 7, realm: 'si', lon: 17.94, lat: 40.64, port: true, produces: ['salz', 'wein'], demands: ['getreide', 'holz', 'eisen'],
    desc: 'Der Hafen am Ende der Via Appia, wo die Kreuzfahrer nach Akkon und Byzanz übersetzen.' },
  { id: 'tarent', name: 'Tarent', type: 'markt', faction: 'gilde', clear: 7, realm: 'si', lon: 17.24, lat: 40.47, port: true, produces: ['salz', 'wolle'], demands: ['getreide', 'eisen', 'wein'],
    desc: 'Die Stadt zwischen zwei Meeren am Golf, berühmt für ihre Purpurschnecken und Austern.' },
  { id: 'lecce', name: 'Lecce', type: 'burg', faction: 'sizilien', clear: 7, realm: 'si', lon: 18.17, lat: 40.35, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Grafschaft König Tankreds, bevor er König wurde, im Absatz des italienischen Stiefels.' },
  { id: 'melfi', name: 'Melfi', type: 'burg', faction: 'sizilien', clear: 7, realm: 'si', lon: 15.65, lat: 40.99, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die erste Burg der Normannen in Italien, auf einem Vulkan erbaut. Hier hat der Papst einst die Söhne Tankreds von Hauteville belehnt.' },
  { id: 'monte_sant_angelo', name: 'Grotte des Erzengels Michael', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'si', lon: 15.96, lat: 41.71, produces: [], demands: [],
    desc: 'Eine Grotte hoch auf dem Gargano, wo der Erzengel Michael erschienen ist. Die Normannen kamen einst als Pilger hierher und blieben als Herren.' },
  { id: 'cosenza', name: 'Cosenza', type: 'abtei', faction: 'kirche', clear: 6, realm: 'si', lon: 16.25, lat: 39.30, produces: ['holz', 'wein'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Der Bischofssitz in Kalabrien, wo Alarich der Gote mit seinem Schatz im Fluss begraben liegen soll.' },
  { id: 'catanzaro', name: 'Catanzaro', type: 'burg', faction: 'sizilien', clear: 7, realm: 'si', lon: 16.59, lat: 38.91, produces: ['wolle', 'holz'], demands: ['salz', 'getreide', 'eisen'],
    desc: 'Die Burg auf dem Felsen zwischen zwei Meeren, berühmt für ihre Seidenweber.' },
  { id: 'reggio', name: 'Reggio', type: 'markt', faction: 'gilde', clear: 7, realm: 'si', lon: 15.65, lat: 38.11, port: true, produces: ['wein', 'salz'], demands: ['getreide', 'eisen', 'holz'],
    desc: 'Die Stadt an der Meerenge, gegenüber von Messina. Bei klarem Wetter sieht man den Ätna rauchen.' },
  { id: 'sulmona', name: 'Sulmona', type: 'markt', faction: 'gilde', clear: 7, realm: 'si', lon: 13.93, lat: 42.05, produces: ['wolle', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt in den Abruzzen, Heimat Ovids, wo die Hirten im Herbst mit ihren Herden nach Apulien ziehen.' },
  { id: 'sila', name: 'Lager in der Sila', type: 'lager', faction: 'waldleute', clear: 3, realm: 'si', lon: 16.50, lat: 39.30, produces: ['holz', 'felle', 'fleisch'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Lager in den Wäldern der Sila, wo Wölfe heulen und Räuber den Reisenden auflauern.' },
  // ---------------- Kastilien
  { id: 'toledo', name: 'Toledo', type: 'stadt', cityR: 15, faction: 'kastilien', clear: 8, realm: 'ka', lon: -4.02, lat: 39.86, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale, einst die große Moschee', len: 4.2, westTowers: 1 }], produces: ['eisen', 'wolle', 'wein'], demands: ['getreide', 'salz', 'holz'],
    desc: 'Die alte Königsstadt der Westgoten auf dem Felsen im Tajo. Juden, Mauren und Christen leben hier zusammen, und die Gelehrten übersetzen die Bücher der Araber ins Latein.' },
  { id: 'burgos', name: 'Burgos', type: 'burg', faction: 'kastilien', clear: 7, realm: 'ka', lon: -3.70, lat: 42.34, produces: ['wolle', 'getreide'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die Burg und Stadt der Könige von Kastilien, Heimat des Cid. Vor ihren Toren hat König Alfons das Kloster Las Huelgas gestiftet.' },
  { id: 'valladolid', name: 'Valladolid', type: 'markt', faction: 'gilde', clear: 7, realm: 'ka', lon: -4.72, lat: 41.65, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Ein Markt am Pisuerga, wo der König gern Hof hält und die Herren von Lara mächtig sind.' },
  { id: 'segovia', name: 'Segovia', type: 'markt', faction: 'gilde', clear: 7, realm: 'ka', lon: -4.12, lat: 40.95, produces: ['wolle', 'fleisch'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die Stadt der Schafzüchter mit der großen Wasserleitung der Römer, die über das ganze Tal läuft.' },
  { id: 'avila', name: 'Ávila', type: 'burg', faction: 'kastilien', clear: 7, realm: 'ka', lon: -4.70, lat: 40.66, produces: ['wolle', 'fleisch', 'stein'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die Stadt hinter der längsten Mauer Kastiliens, mit achtzig Türmen. Ihre Ritter ziehen jeden Sommer gegen die Mauren.' },
  { id: 'cuenca', name: 'Cuenca', type: 'burg', faction: 'kastilien', clear: 7, realm: 'ka', lon: -2.13, lat: 40.07, produces: ['holz', 'wolle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die Felsenstadt über zwei Schluchten, die König Alfons vor siebzehn Jahren den Mauren abgenommen hat.' },
  { id: 'calatrava', name: 'Calatrava', type: 'burg', faction: 'kastilien', clear: 7, realm: 'ka', lon: -3.82, lat: 38.96, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Grenzburg am Guadiana, Sitz der Ritter von Calatrava, Zisterziensermönche mit dem Schwert. Gleich dahinter beginnt das Land der Almohaden.' },
  { id: 'soria', name: 'Soria', type: 'markt', faction: 'gilde', clear: 7, realm: 'ka', lon: -2.47, lat: 41.76, produces: ['wolle', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Markt am Duero an der Grenze zu Aragón und Navarra, wo Wolle von den Hochweiden verkauft wird.' },
  { id: 'osma', name: 'Burgo de Osma', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ka', lon: -3.07, lat: 41.59, produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Bischofssitz am Duero. Ein junger Kanoniker namens Dominikus predigt hier, und man sagt ihm Großes voraus.' },
  { id: 'silos', name: 'Kloster Silos', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ka', lon: -3.42, lat: 41.96, produces: ['wolle', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Ein Benediktinerkloster mit einem Kreuzgang voller steinerner Wunder, wo die Mönche den heiligen Dominikus von Silos verehren.' },
  { id: 'palencia', name: 'Palencia', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ka', lon: -4.53, lat: 42.01, produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Der Bischofssitz am Carrión, wo Lehrer aus Frankreich und Italien eine Schule gründen.' },
  { id: 'siguenza', name: 'Sigüenza', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ka', lon: -2.64, lat: 41.07, produces: ['wolle', 'salz'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Eine Festungskathedrale an der Grenze zwischen Kastilien und Aragón.' },
  { id: 'medina', name: 'Medina del Campo', type: 'markt', faction: 'gilde', clear: 7, realm: 'ka', lon: -4.91, lat: 41.31, produces: ['wolle', 'getreide', 'wein'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Ein großer Marktplatz in der Ebene, wo die Messen Kaufleute aus ganz Spanien anlocken.' },
  { id: 'plasencia', name: 'Plasencia', type: 'burg', faction: 'kastilien', clear: 7, realm: 'ka', lon: -6.09, lat: 40.03, produces: ['fleisch', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Eine neue Stadt, die König Alfons vor acht Jahren gegründet hat, um Gott zu gefallen, wie ihr Name sagt. Sie bewacht die Straße nach Süden.' },
  { id: 'haro', name: 'Haro', type: 'burg', faction: 'kastilien', clear: 7, realm: 'ka', lon: -2.85, lat: 42.58, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Burg der Herren von Haro am Ebro, in der Rioja, um die Kastilien und Navarra streiten. Der Wein ist hier besser als irgendwo sonst.' },
  { id: 'santander', name: 'Santander', type: 'dorf', faction: 'gilde', clear: 6, realm: 'ka', lon: -3.81, lat: 43.46, port: true, produces: ['stockfisch', 'salz'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Ein Hafen an der Nordküste, Kastiliens Fenster zum Meer. Die Fischer fahren bis zu den Walen hinaus.' },
  { id: 'atienza', name: 'Salinen von Atienza', type: 'mine', ore: 'salz', faction: 'kastilien', clear: 4, realm: 'ka', lon: -2.87, lat: 41.20, produces: ['salz'], demands: ['getreide', 'wein', 'bier'],
    desc: 'Salzpfannen unter der Felsenburg von Atienza. Das Salz bringt dem König mehr als manche Stadt.' },
  { id: 'gredos', name: 'Lager in der Sierra de Gredos', type: 'lager', faction: 'waldleute', clear: 3, realm: 'ka', lon: -5.20, lat: 40.25, produces: ['fleisch', 'felle', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Lager von Hirten und Gesetzlosen in den Bergen, wo die Steinböcke über die Granitfelsen springen.' },
  // ---------------- León, Galicien und Asturien
  { id: 'leon', name: 'León', type: 'stadt', cityR: 12, faction: 'leon', clear: 8, realm: 'le', lon: -5.57, lat: 42.60, landmarks: [{ kind: 'kathedrale', name: 'Stiftskirche San Isidoro', len: 3.8, westTowers: 1 }], produces: ['wolle', 'getreide'], demands: ['wein', 'salz', 'eisen'],
    desc: 'Die Königsstadt in den Mauern eines römischen Legionslagers. Hier hat König Alfons die Ritter, Bischöfe und erstmals auch die Bürger zur Versammlung gerufen.' },
  { id: 'santiago', name: 'Santiago de Compostela', type: 'stadt', cityR: 12, faction: 'kirche', clear: 8, realm: 'le', lon: -8.54, lat: 42.88, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale des heiligen Jakobus', len: 4.6, westTowers: 2, central: 'turm' }], produces: ['wolle', 'wein'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Das Grab des Apostels Jakobus am Ende der Welt. Meister Mateo hat eben das Portal der Herrlichkeit vollendet, und Pilger aus allen Ländern füllen die Straßen.' },
  { id: 'oviedo', name: 'Oviedo', type: 'abtei', faction: 'kirche', clear: 6, realm: 'le', lon: -5.85, lat: 43.36, produces: ['getreide', 'holz'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die alte Hauptstadt der Könige von Asturien. In der heiligen Kammer liegen das Schweißtuch Christi und das Engelskreuz.' },
  { id: 'astorga', name: 'Astorga', type: 'markt', faction: 'gilde', clear: 7, realm: 'le', lon: -6.06, lat: 42.46, produces: ['fleisch', 'wolle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Markt in alten Römermauern am Jakobsweg, wo die Maragatos mit ihren Maultieren Waren bis an die Küste tragen.' },
  { id: 'zamora', name: 'Zamora', type: 'burg', faction: 'leon', clear: 7, realm: 'le', lon: -5.75, lat: 41.50, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die wohl befestigte Stadt am Duero, die man nicht in einer Stunde nimmt, wie man sagt.' },
  { id: 'salamanca', name: 'Salamanca', type: 'markt', faction: 'gilde', clear: 7, realm: 'le', lon: -5.66, lat: 40.96, produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Stadt an der Römerbrücke über den Tormes, wo der König bald eine Schule gründen will.' },
  { id: 'ciudad_rodrigo', name: 'Ciudad Rodrigo', type: 'burg', faction: 'leon', clear: 7, realm: 'le', lon: -6.53, lat: 40.60, produces: ['fleisch', 'wolle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Eine Grenzfeste gegen Portugal und die Mauren, die König Ferdinand von León wiederbesiedelt hat.' },
  { id: 'lugo', name: 'Lugo', type: 'abtei', faction: 'kirche', clear: 6, realm: 'le', lon: -7.56, lat: 43.01, produces: ['fleisch', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Eine Bischofsstadt in den vollständig erhaltenen Mauern der Römer, mitten in Galicien.' },
  { id: 'tui', name: 'Tui', type: 'burg', faction: 'leon', clear: 7, realm: 'le', lon: -8.64, lat: 42.05, produces: ['wein', 'fleisch'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Festungskathedrale am Miño, gegenüber von Portugal. Bischof und König halten hier gemeinsam die Grenze.' },
  { id: 'ponferrada', name: 'Ponferrada', type: 'burg', faction: 'kirche', clear: 7, realm: 'le', lon: -6.59, lat: 42.55, produces: ['eisen', 'wein'], demands: ['getreide', 'salz', 'wolle'],
    desc: 'Die Burg der Templer im Bierzo, an der eisernen Brücke des Jakobswegs. Die Ritter schützen die Pilger.' },
  { id: 'sahagun', name: 'Kloster Sahagún', type: 'abtei', faction: 'kirche', clear: 6, realm: 'le', lon: -5.03, lat: 42.37, produces: ['getreide', 'wolle'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Das reichste Kloster des Königreichs, ein Haus von Cluny, mit einem Markt, um den Abt und Bürger erbittert streiten.' },
  { id: 'benavente', name: 'Benavente', type: 'markt', faction: 'gilde', clear: 7, realm: 'le', lon: -5.68, lat: 42.00, produces: ['getreide', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Ein Markt an der Stelle, wo die Silberstraße der Römer und der Weg nach Galicien sich kreuzen.' },
  { id: 'covadonga', name: 'Grotte von Covadonga', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'le', lon: -5.05, lat: 43.31, produces: [], demands: [],
    desc: 'Die Höhle in den Bergen, in der König Pelayo und seine Männer die Mauren schlugen. Hier begann alles, sagen die Asturier.' },
  { id: 'picos', name: 'Lager in den Picos de Europa', type: 'lager', faction: 'waldleute', clear: 3, realm: 'le', lon: -4.85, lat: 43.20, produces: ['fleisch', 'felle', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Lager in den Felsen der höchsten Berge Asturiens, wo Bären, Wölfe und Hirten wohnen.' },
  // ---------------- Aragón und Katalonien
  { id: 'zaragoza', name: 'Saragossa', type: 'stadt', cityR: 14, faction: 'aragon', clear: 8, realm: 'ar', lon: -0.88, lat: 41.65, produces: ['getreide', 'wein', 'wolle'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Die Hauptstadt Aragóns am Ebro, mit dem Palast der Mauren, der Aljafería, in dem jetzt der König wohnt.' },
  { id: 'barcelona', name: 'Barcelona', type: 'stadt', cityR: 14, faction: 'aragon', clear: 8, realm: 'ar', lon: 2.17, lat: 41.39, port: true, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Barcelona', len: 3.8, westTowers: 1 }], produces: ['wolle', 'salz', 'wein'], demands: ['getreide', 'holz', 'eisen'],
    desc: 'Die Stadt der Grafen am Meer, deren Kaufleute nach Genua, Sizilien und Alexandria fahren. Ihr Seerecht gilt im ganzen Mittelmeer.' },
  { id: 'huesca', name: 'Huesca', type: 'burg', faction: 'aragon', clear: 7, realm: 'ar', lon: -0.41, lat: 42.14, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die alte Königsstadt am Fuß der Pyrenäen, wo König Ramiro der Mönch einst die Köpfe der aufrührerischen Barone zu einer Glocke reihte.' },
  { id: 'jaca', name: 'Jaca', type: 'markt', faction: 'gilde', clear: 7, realm: 'ar', lon: -0.55, lat: 42.57, produces: ['wolle', 'fleisch'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Der erste Markt der Pilger nach dem Somport-Pass, mit der ältesten Kathedrale Aragóns.' },
  { id: 'poblet', name: 'Kloster Poblet', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ar', lon: 1.08, lat: 41.38, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Das große Zisterzienserkloster in Katalonien, wo König Alfons begraben werden will.' },
  { id: 'lleida', name: 'Lleida', type: 'burg', faction: 'aragon', clear: 7, realm: 'ar', lon: 0.62, lat: 41.62, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Burg auf dem Hügel über dem Segre, die die Grafen von Barcelona den Mauren abgenommen haben.' },
  { id: 'tarragona', name: 'Tarragona', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ar', lon: 1.25, lat: 41.12, produces: ['wein', 'salz'], demands: ['getreide', 'eisen', 'wolle'],
    desc: 'Die alte Hauptstadt der Römer in Spanien, heute Sitz des Erzbischofs, der über alle Bistümer der Krone Aragón gebietet.' },
  { id: 'tortosa', name: 'Tortosa', type: 'burg', faction: 'aragon', clear: 7, realm: 'ar', lon: 0.52, lat: 40.81, produces: ['salz', 'getreide'], demands: ['eisen', 'wein', 'wolle'],
    desc: 'Die Burg am unteren Ebro, die Templer und die Montcada halten. Die Frauen der Stadt haben sie einst selbst gegen die Mauren verteidigt.' },
  { id: 'ripoll', name: 'Kloster Ripoll', type: 'abtei', faction: 'kirche', clear: 6, realm: 'ar', lon: 2.19, lat: 42.20, produces: ['wolle', 'getreide'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Das alte Kloster in den Pyrenäen mit einem steinernen Portal voller Bilder, die Grablege der Grafen von Barcelona.' },
  { id: 'girona', name: 'Girona', type: 'markt', faction: 'gilde', clear: 7, realm: 'ar', lon: 2.82, lat: 41.98, produces: ['wolle', 'wein'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die Stadt am Onyar mit einem jüdischen Viertel voller Gelehrter.' },
  { id: 'teruel', name: 'Teruel', type: 'burg', faction: 'aragon', clear: 7, realm: 'ar', lon: -1.11, lat: 40.34, produces: ['wolle', 'fleisch'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die junge Grenzstadt gegen die Mauren von Valencia, von König Alfons mit großen Freiheiten ausgestattet.' },
  { id: 'calatayud', name: 'Calatayud', type: 'markt', faction: 'gilde', clear: 7, realm: 'ar', lon: -1.64, lat: 41.35, produces: ['wein', 'eisen'], demands: ['getreide', 'salz', 'wolle'],
    desc: 'Eine Stadt an der Straße von Saragossa nach Kastilien, mit vielen Mauren unter ihren Bürgern.' },
  { id: 'cardona', name: 'Salzberg von Cardona', type: 'mine', ore: 'salz', faction: 'aragon', clear: 4, realm: 'ar', lon: 1.68, lat: 41.91, produces: ['salz'], demands: ['getreide', 'wein', 'bier'],
    desc: 'Ein ganzer Berg aus Salz, weiß, rot und grau. Die Vizegrafen von Cardona sind dadurch reicher als mancher König.' },
  { id: 'montserrat', name: 'Montserrat', type: 'einsiedelei', feature: 'hoehle', faction: 'kirche', clear: 3, realm: 'ar', lon: 1.84, lat: 41.59, produces: [], demands: [],
    desc: 'Ein zersägter Berg mit Felsnadeln, und in einer Höhle die Schwarze Madonna, die Hirten dort gefunden haben.' },
  { id: 'maestrazgo', name: 'Lager im Maestrazgo', type: 'lager', faction: 'waldleute', clear: 3, realm: 'ar', lon: -0.20, lat: 40.60, produces: ['fleisch', 'wolle', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Lager in den Bergen zwischen Aragón und Valencia, wo weder König noch Kalif viel zu sagen haben.' },
  // ---------------- Navarra
  { id: 'pamplona', name: 'Pamplona', type: 'stadt', cityR: 10, faction: 'navarra', clear: 8, realm: 'na', lon: -1.64, lat: 42.82, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Pamplona', len: 3.8, westTowers: 1 }], produces: ['wolle', 'getreide', 'wein'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Die Hauptstadt Navarras, aus drei Burgflecken zusammengewachsen, die einander oft befehden. Der Jakobsweg führt mitten hindurch.' },
  { id: 'estella', name: 'Estella', type: 'markt', faction: 'gilde', clear: 7, realm: 'na', lon: -2.03, lat: 42.67, produces: ['wein', 'wolle'], demands: ['getreide', 'salz', 'eisen'],
    desc: 'Die schöne Stadt am Ega, wo fränkische Kaufleute wohnen und die Pilger Rast machen.' },
  { id: 'tudela', name: 'Tudela', type: 'burg', faction: 'navarra', clear: 7, realm: 'na', lon: -1.60, lat: 42.06, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Burg am Ebro im Süden Navarras, wo Mauren, Juden und Christen beieinander wohnen.' },
  { id: 'olite', name: 'Olite', type: 'burg', faction: 'navarra', clear: 7, realm: 'na', lon: -1.65, lat: 42.48, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Eine Burg der Könige von Navarra inmitten von Weinbergen.' },
  { id: 'leyre', name: 'Kloster Leyre', type: 'abtei', faction: 'kirche', clear: 6, realm: 'na', lon: -1.17, lat: 42.64, produces: ['wolle', 'fleisch'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Das alte Kloster unter der Felswand, Grablege der ersten Könige von Navarra.' },
  { id: 'roncesvalles', name: 'Roncesvalles', type: 'abtei', faction: 'kirche', clear: 6, realm: 'na', lon: -1.32, lat: 43.01, produces: ['fleisch', 'holz'], demands: ['getreide', 'wein', 'salz'],
    desc: 'Das Pilgerhospital am Pass, wo Roland mit dem Horn um Hilfe rief und starb. Die Chorherren läuten bei Nebel die Glocke für die Verirrten.' },
  { id: 'vitoria', name: 'Vitoria', type: 'burg', faction: 'navarra', clear: 7, realm: 'na', lon: -2.67, lat: 42.85, produces: ['getreide', 'eisen'], demands: ['salz', 'wein', 'wolle'],
    desc: 'Die neue Stadt auf dem Hügel, die König Sancho der Weise gegründet hat, um Álava gegen Kastilien zu halten.' },
  { id: 'san_sebastian', name: 'San Sebastián', type: 'dorf', faction: 'gilde', clear: 6, realm: 'na', lon: -1.98, lat: 43.32, port: true, produces: ['stockfisch', 'salz'], demands: ['getreide', 'wein', 'eisen'],
    desc: 'Der Hafen Navarras am Meer, mit Fischern, die bis nach Irland fahren, und Gascognern, die Wein bringen.' },
  { id: 'bardenas', name: 'Lager in den Bardenas', type: 'lager', faction: 'waldleute', clear: 3, realm: 'na', lon: -1.45, lat: 42.22, produces: ['fleisch', 'wolle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Lager in der Halbwüste aus Lehm und Felsen, wo Schäfer und Räuber im Winter Unterschlupf suchen.' },
  // ---------------- Portugal
  { id: 'coimbra', name: 'Coimbra', type: 'stadt', cityR: 11, faction: 'portugal', clear: 8, realm: 'pt', lon: -8.43, lat: 40.21, landmarks: [{ kind: 'kathedrale', name: 'Alte Kathedrale von Coimbra', len: 3.6, westTowers: 1 }], produces: ['getreide', 'wein', 'wolle'], demands: ['salz', 'eisen', 'holz'],
    desc: 'Die Hauptstadt der Könige von Portugal am Mondego, mit dem Kloster Santa Cruz, wo der erste König begraben liegt.' },
  { id: 'lissabon', name: 'Lissabon', type: 'stadt', cityR: 14, faction: 'gilde', clear: 8, realm: 'pt', lon: -9.14, lat: 38.71, port: true, landmarks: [{ kind: 'kathedrale', name: 'Kathedrale von Lissabon', len: 3.8, westTowers: 2 }], produces: ['salz', 'wein', 'stockfisch'], demands: ['getreide', 'holz', 'eisen'],
    desc: 'Die große Stadt am Tejo, die englische, flämische und deutsche Kreuzfahrer vor fünfzig Jahren den Mauren abgenommen haben. Viele von ihnen sind geblieben.' },
  { id: 'porto', name: 'Porto', type: 'markt', faction: 'gilde', clear: 7, realm: 'pt', lon: -8.61, lat: 41.15, port: true, produces: ['wein', 'salz'], demands: ['getreide', 'eisen', 'wolle'],
    desc: 'Der Hafen an der Mündung des Douro, nach dem das ganze Land seinen Namen hat.' },
  { id: 'braga', name: 'Braga', type: 'abtei', faction: 'kirche', clear: 6, realm: 'pt', lon: -8.43, lat: 41.55, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Stadt des Erzbischofs, der mit dem von Santiago und dem von Toledo darum streitet, wer der Erste in Spanien ist.' },
  { id: 'guimaraes', name: 'Guimarães', type: 'burg', faction: 'portugal', clear: 7, realm: 'pt', lon: -8.29, lat: 41.45, produces: ['wein', 'fleisch'], demands: ['salz', 'eisen', 'getreide'],
    desc: 'Die Burg, in der König Afonso Henriques geboren wurde. Hier begann Portugal, sagen die Portugiesen.' },
  { id: 'santarem', name: 'Santarém', type: 'burg', faction: 'portugal', clear: 7, realm: 'pt', lon: -8.68, lat: 39.24, produces: ['getreide', 'wein'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Die Burg hoch über dem Tejo, vor deren Mauern der Kalif Abu Yaqub vor zehn Jahren tödlich verwundet wurde.' },
  { id: 'tomar', name: 'Tomar', type: 'burg', faction: 'kirche', clear: 7, realm: 'pt', lon: -8.41, lat: 39.60, produces: ['getreide', 'holz'], demands: ['salz', 'wein', 'eisen'],
    desc: 'Die Burg der Templer mit der runden Kirche nach dem Vorbild des Heiligen Grabes. Sie hat dem Kalifen standgehalten.' },
  { id: 'alcobaca', name: 'Kloster Alcobaça', type: 'abtei', faction: 'kirche', clear: 6, realm: 'pt', lon: -8.98, lat: 39.55, produces: ['getreide', 'wein', 'fleisch'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Ein großes Zisterzienserkloster, das der erste König gestiftet hat. Die Mönche roden das Land und zähmen die Flüsse.' },
  { id: 'evora', name: 'Évora', type: 'burg', faction: 'portugal', clear: 7, realm: 'pt', lon: -7.91, lat: 38.57, produces: ['getreide', 'wolle'], demands: ['salz', 'eisen', 'wein'],
    desc: 'Die alte Stadt mit dem Tempel der Römer im Alentejo, die Gerald der Furchtlose den Mauren mit einer List abnahm.' },
  { id: 'viseu', name: 'Viseu', type: 'markt', faction: 'gilde', clear: 7, realm: 'pt', lon: -7.91, lat: 40.66, produces: ['wein', 'getreide'], demands: ['salz', 'eisen', 'wolle'],
    desc: 'Ein Markt in den Bergen der Beira, wo der Wein aus dem Dão-Tal gehandelt wird.' },
  { id: 'braganca', name: 'Bragança', type: 'burg', faction: 'portugal', clear: 7, realm: 'pt', lon: -6.76, lat: 41.81, produces: ['fleisch', 'wolle', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Die Burg im äußersten Nordosten, die König Sancho gegen León befestigt hat.' },
  { id: 'almendres', name: 'Steinkreis von Almendres', type: 'einsiedelei', feature: 'steine', faction: 'kirche', clear: 3, realm: 'pt', lon: -8.06, lat: 38.56, produces: [], demands: [],
    desc: 'Fast hundert aufrechte Steine im Korkeichenwald, von Menschen aufgestellt, die keiner kennt. Ein Einsiedler bewacht sie.' },
  { id: 'estrela', name: 'Lager in der Serra da Estrela', type: 'lager', faction: 'waldleute', clear: 3, realm: 'pt', lon: -7.60, lat: 40.30, produces: ['fleisch', 'wolle', 'felle'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Lager von Hirten auf den Hochweiden des Sternengebirges, wo die Hunde größer sind als die Wölfe.' },
  // ---------------- Al-Andalus unter den Almohaden
  { id: 'sevilla', name: 'Sevilla', type: 'stadt', cityR: 17, faction: 'almohaden', clear: 8, realm: 'an', lon: -5.99, lat: 37.39, port: true, produces: ['wein', 'salz', 'wolle'], demands: ['eisen', 'holz', 'getreide'],
    desc: 'Die Hauptstadt der Almohaden in Spanien am Guadalquivir. Der Kalif baut eine riesige Moschee mit einem Minarett, das man von weitem sieht.' },
  { id: 'cordoba', name: 'Córdoba', type: 'stadt', cityR: 15, faction: 'almohaden', clear: 8, realm: 'an', lon: -4.78, lat: 37.88, produces: ['wolle', 'wein', 'getreide'], demands: ['eisen', 'salz', 'holz'],
    desc: 'Die alte Stadt der Kalifen mit der Moschee der tausend Säulen. Hier lehrte der Philosoph Averroës, bis der Kalif ihn verbannte.' },
  { id: 'granada', name: 'Granada', type: 'burg', faction: 'almohaden', clear: 7, realm: 'an', lon: -3.60, lat: 37.18, produces: ['wolle', 'wein', 'getreide'], demands: ['eisen', 'salz', 'holz'],
    desc: 'Die Burg auf dem roten Hügel über der Stadt der Gärten, zu Füßen der schneebedeckten Sierra Nevada.' },
  { id: 'jaen', name: 'Jaén', type: 'burg', faction: 'almohaden', clear: 7, realm: 'an', lon: -3.79, lat: 37.77, produces: ['getreide', 'wolle'], demands: ['eisen', 'salz', 'wein'],
    desc: 'Die Festung auf dem Berg Santa Catalina, Schild Andalusiens gegen die Christen aus dem Norden.' },
  { id: 'murcia', name: 'Murcia', type: 'burg', faction: 'almohaden', clear: 7, realm: 'an', lon: -1.13, lat: 37.98, produces: ['wolle', 'getreide'], demands: ['eisen', 'holz', 'wein'],
    desc: 'Die Stadt der Gärten am Segura, deren Bewässerungsgräben das Land grün machen, und ihre Seide ist berühmt.' },
  { id: 'cartagena', name: 'Cartagena', type: 'markt', faction: 'gilde', clear: 7, realm: 'an', lon: -0.98, lat: 37.60, port: true, produces: ['salz', 'eisen'], demands: ['getreide', 'holz', 'wein'],
    desc: 'Der alte Hafen der Karthager zwischen fünf Hügeln.' },
  { id: 'valencia', name: 'Valencia', type: 'stadt', cityR: 14, faction: 'almohaden', clear: 8, realm: 'an', lon: -0.38, lat: 39.47, port: true, produces: ['getreide', 'wolle', 'salz'], demands: ['eisen', 'holz', 'wein'],
    desc: 'Die reiche Stadt in der Huerta, die der Cid einst eroberte und die seine Witwe wieder räumen musste. Reisfelder und Orangenhaine umgeben sie.' },
  { id: 'denia', name: 'Denia', type: 'markt', faction: 'gilde', clear: 7, realm: 'an', lon: 0.11, lat: 38.84, port: true, produces: ['salz', 'wein'], demands: ['getreide', 'holz', 'eisen'],
    desc: 'Ein Hafen unter der Burg auf dem Felsen, von dem die Schiffe nach Mallorca und Afrika fahren.' },
  { id: 'xativa', name: 'Xàtiva', type: 'burg', faction: 'almohaden', clear: 7, realm: 'an', lon: -0.52, lat: 38.99, produces: ['getreide', 'holz'], demands: ['eisen', 'salz', 'wein'],
    desc: 'Die doppelte Burg auf dem Berg, unter der Papier gemacht wird, wie es in keinem christlichen Land jemand kann.' },
  { id: 'badajoz', name: 'Badajoz', type: 'burg', faction: 'almohaden', clear: 7, realm: 'an', lon: -6.97, lat: 38.88, produces: ['getreide', 'fleisch'], demands: ['eisen', 'salz', 'wein'],
    desc: 'Die Alcazaba am Guadiana, um die Portugiesen, Leonesen und Almohaden immer wieder kämpfen.' },
  { id: 'merida', name: 'Mérida', type: 'markt', faction: 'gilde', clear: 7, realm: 'an', lon: -6.34, lat: 38.92, produces: ['getreide', 'stein'], demands: ['eisen', 'salz', 'wein'],
    desc: 'Die alte Hauptstadt der Römer in Lusitanien, mit Theater, Brücke und Wasserleitungen, halb verlassen an der Grenze.' },
  { id: 'caceres', name: 'Cáceres', type: 'burg', faction: 'almohaden', clear: 7, realm: 'an', lon: -6.37, lat: 39.47, produces: ['fleisch', 'wolle'], demands: ['getreide', 'eisen', 'salz'],
    desc: 'Eine Stadt mit lehmgestampften Türmen, die schon dreimal die Herren gewechselt hat.' },
  { id: 'silves', name: 'Silves', type: 'burg', faction: 'almohaden', clear: 7, realm: 'an', lon: -8.44, lat: 37.19, produces: ['wein', 'salz', 'getreide'], demands: ['eisen', 'holz', 'wolle'],
    desc: 'Die rote Burg im Algarve, die die Kreuzfahrer vor fünf Jahren für Portugal nahmen und die der Kalif zurückerobert hat.' },
  { id: 'rio_tinto', name: 'Gruben am Rio Tinto', type: 'mine', ore: 'silber', faction: 'almohaden', clear: 4, realm: 'an', lon: -6.60, lat: 37.70, produces: ['silber', 'eisen'], demands: ['getreide', 'wein', 'fleisch'],
    desc: 'Silber und Kupfer am roten Fluss, schon von den Römern gegraben. Das Wasser ist so rot wie Blut.' },
  { id: 'sierra_morena', name: 'Lager in der Sierra Morena', type: 'lager', faction: 'waldleute', clear: 3, realm: 'an', lon: -5.00, lat: 38.30, produces: ['fleisch', 'felle', 'holz'], demands: ['getreide', 'salz', 'wein'],
    desc: 'Ein Lager in den Bergen zwischen Kastilien und Andalusien, wo Räuber beiden Seiten auflauern.' },
];

// Dörfer (doerfer.js): Waren, die ein Dorf nicht selbst macht (Fernware, Bergbau, Werkstattware)
const DORF_NICHT = new Set(['eisen', 'stahl', 'silber', 'blei', 'zinn', 'kupfer', 'stein', 'alaun', 'glas', 'papier', 'buecher', 'pergament', 'seide', 'zucker', 'gewuerze', 'tuch', 'farbstoff', 'stockfisch', 'bernstein', 'pelze', 'walrosszahn', 'gerfalke', 'teer', 'wachs']);
// Kurze Beschreibung eines Dorfes aus seiner Lage (f Fluss, s Straße, m Meer, h Hügel) und seinen Waren
const DORF_WARE = { getreide: 'Korn', bier: 'Bier', wolle: 'Wolle', fleisch: 'Vieh', holz: 'Holz', honig: 'Honig', salz: 'Salz', hering: 'Hering', felle: 'Felle', haeute: 'Häute', flachs: 'Flachs', leinen: 'Leinen', leder: 'Leder', brot: 'Brot', oel: 'Öl', met: 'Met', wein: 'Wein', kerzen: 'Kerzen' };
const DORF_LAGE = {
  f: ['Ein Dorf am Flussufer. Unten am Wasser klappert die Mühle, die Frauen waschen an den Steinen.', 'Katen am Fluss, eine Furt und ein Fährmann, der für einen Pfennig übersetzt.', 'Das Dorf liegt in der Aue; im Frühjahr steht das Wasser bis an die Zäune.'],
  s: ['Ein Straßendorf: Die Katen stehen zu beiden Seiten des Weges, und wer durchzieht, hält am Krug.', 'Ein Dorf an der Landstraße. Fuhrleute tränken hier ihre Ochsen.', 'An der Straße steht ein Wegkreuz, dahinter das Dorf mit Brunnen und Krug.'],
  m: ['Ein Dorf hinter den Dünen. Die Männer fahren zum Fischen hinaus, die Frauen flicken die Netze.', 'Katen an der Küste, niedrig gegen den Wind gebaut.'],
  h: ['Ein Dorf im Hügelland; die Äcker ziehen sich in schmalen Streifen die Hänge hinauf.', 'Hoch am Hang ein paar Höfe um den Brunnen; das Vieh weidet oben auf der Heide.'],
  '': ['Ein kleines Dorf mit Brunnen, Krug und ein paar Katen um den Anger.', 'Ein paar Höfe um eine Wiese, auf der die Gänse laufen. Der Schultheiß kennt jeden Weg der Gegend.', 'Ein stilles Dorf zwischen Feldern und Wald. Fremde sieht man hier selten.'],
};
function dorfText(id, lage, produces) {
  const h = [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const k = (lage || '').split('').filter((c) => DORF_LAGE[c]);
  const satz = DORF_LAGE[k.length ? k[h % k.length] : ''];
  const ware = produces.map((g) => DORF_WARE[g]).filter(Boolean);
  return satz[(h >>> 3) % satz.length] + (ware.length ? ` Man verkauft ${ware.length > 1 ? ware.slice(0, -1).join(', ') + ' und ' + ware[ware.length - 1] : ware[0]}.` : '');
}

// Orte aus der Herrschaftskarte 1194 (orte1194.js) anhängen. Was der Eintrag nicht sagt, kommt aus der Umgebung:
// die Gegend vom nächsten Ort, die Partei nach Art (Abtei → Kirche, Markt → Gilde, Burg und Halle → die Partei, der die
// meisten Burgen der Gegend gehören, Dorf → die der Dörfer), die Waren vom nächsten Ort derselben Gegend und Art.
{
  const base = SETTLEMENTS.filter((s) => s.lon != null && !['spieler', 'mine', 'einsiedelei', 'lager'].includes(s.type));
  const near = (lon, lat, ok) => {
    const k = Math.cos(lat * Math.PI / 180);
    let best = null, bd = Infinity;
    for (const s of base) if (ok(s)) { const dx = (s.lon - lon) * k, dy = s.lat - lat, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = s; } }
    return best;
  };
  const most = (types, skip) => {
    const n = {};
    for (const s of base) if (types.includes(s.type) && !skip.includes(s.faction)) { const r = (n[s.realm] = n[s.realm] || {}); r[s.faction] = (r[s.faction] || 0) + 1; }
    const out = {};
    for (const [realm, c] of Object.entries(n)) out[realm] = Object.entries(c).sort((a, b) => b[1] - a[1])[0][0];
    return out;
  };
  const lords = most(['burg', 'halle'], ['gilde', 'kirche', 'waldleute']);
  const folk = most(['dorf', 'markt', 'burg', 'halle'], ['gilde', 'kirche', 'waldleute', 'normannen']);
  const CLEAR = { burg: 7, markt: 7, dorf: 6, abtei: 7, halle: 6 };
  const have = new Set(SETTLEMENTS.map((s) => s.id));
  for (const [id, name, type, lon, lat, desc, o = {}] of ORTE_1194) {
    if (have.has(id)) continue;
    const realm = o.r || near(lon, lat, () => true).realm;
    const faction = o.f || (type === 'abtei' ? 'kirche' : type === 'markt' ? 'gilde' : type === 'dorf' ? folk[realm] || lords[realm] : lords[realm]) || 'gilde';
    const like = near(lon, lat, (s) => s.realm === realm && s.type === type) || near(lon, lat, (s) => s.realm === realm) || near(lon, lat, () => true);
    const produces = o.p || [...like.produces];
    const demands = (o.dm || like.demands).filter((g) => !produces.includes(g));
    const s = { id, name, type, faction, clear: CLEAR[type] || 6, realm, lon, lat, produces, demands, desc, neu1194: true };
    if (o.port) s.port = true;
    if (o.kat) {
      // Bischofskirchen etwas kleiner als die berühmten Kathedralen, Türme nach der Kennung abwechselnd
      const h = [...id].reduce((a, c) => a + c.charCodeAt(0), 0);
      s.landmarks = [{ kind: 'kathedrale', name: o.kat, len: type === 'markt' ? 3.6 : 3.4, westTowers: 1 + (h % 2), central: h % 3 ? 'turm' : undefined }];
    }
    if (o.bischof) s.bischof = o.bischof;
    if (o.erz) s.erz = true;
    if (o.c) s.cityR = o.c;
    SETTLEMENTS.push(s);
    have.add(id);
  }
  // W13 (0.8.59): Jede Grafschaft hat eine Stadt. Orte, die um 1194 schon Stadt waren (Bischofsstadt, Stadtrecht oder
  // großer Handelsort), werden Stadt; die Zahl ist die Größe (cityR). Wo die Stadt den Namen des Grafensitzes trägt,
  // heißt der Sitz nun Burg (in al-Andalus Alcazaba) und die Stadt liegt daneben (orte1194.js, Kennung …_stadt).
  const STADTRECHT = {
    coventry: 11, newcastle: 11, shrewsbury: 11, rochester: 10, bayeux: 10, lisieux: 10, beauvais: 11, chartres: 12,
    besancon: 12, saintes: 10, narbonne: 11, lueneburg: 10, magdeburg: 13, hildesheim: 11, erfurt: 12, leipzig: 10,
    aarhus: 10, odense: 10, roskilde: 11, lund: 12, wislica: 9, gnesen: 10, sieradz: 9, stettin: 10, liegnitz: 9,
    berwick: 11, elgin: 9, armagh: 9, waterford: 10, cork: 10, tuam: 9, dordrecht: 10, deventer: 10, gent: 12,
    skara: 9, lodose: 9, salzburg: 11, friesach: 9, trient: 10, basel: 11, freiburg_ue: 9, zuerich: 10, grenoble: 10,
    raab: 10, szeged: 9, agram: 9, spalato: 10, perugia: 10, parma: 10, brindisi: 10, bari: 11, reggio: 10,
    palencia: 10, segovia: 10, siguenza: 9, salamanca: 10, jaca: 9, tarragona: 10, bayonne: 10, porto: 10,
  };
  const SITZ_NAME = {
    scarborough: 'Burg Scarborough', blois: 'Burg Blois', lublin: 'Burg Lublin', plock: 'Burg Płock',
    leczyca: 'Burg Łęczyca', wizna: 'Burg Wizna', danzig: 'Burg Danzig', kalmar: 'Burg Kalmar', graz: 'Burg Graz',
    aosta: 'Burg Aosta', grosswardein: 'Burg Großwardein', neutra: 'Burg Neutra', zara: 'Burg Zara',
    plasencia: 'Burg Plasencia', lleida: 'Burg Lleida', evora: 'Burg Évora', braganca: 'Burg Bragança',
    granada: 'Alcazaba von Granada', murcia: 'Alcazaba von Murcia', badajoz: 'Alcazaba von Badajoz',
    silves: 'Alcazaba von Silves', stuhlweissenburg: 'Burg Stuhlweißenburg', ciudad_rodrigo: 'Burg Ciudad Rodrigo',
    tudela: 'Burg Tudela', ratibor: 'Burg Ratibor', dover: 'Burg Dover', goslar: 'Kaiserpfalz Goslar', falaise: 'Burg Falaise',
    posen: 'Burg Posen', haarlem: 'Grafenburg Haarlem', calatrava: 'Burg Calatrava', brandenburg: 'Burg Brandenburg',
    wiener_neustadt: 'Burg Wiener Neustadt', oppeln: 'Burg Oppeln',
  };
  for (const s of SETTLEMENTS) {
    if (STADTRECHT[s.id] && s.type !== 'stadt') { s.type = 'stadt'; s.cityR = STADTRECHT[s.id]; }
    if (SITZ_NAME[s.id]) s.name = SITZ_NAME[s.id];
  }

  // Dörfer in den Lücken (doerfer.js, seit 0.8.46): kleine Orte mit Wirtshaus, Brunnen und ein paar Katen, damit man
  // unterwegs alle 20 bis 30 km auf ein Dorf trifft. Partei wie die Dörfer der Gegend, Waren vom nächsten Dorf (sonst
  // Markt oder Halle) derselben Gegend. klein: weniger Häuser, halbe Abgabe, kein Sitz eines Herrn, kein Ziel der Fehden.
  const proGegend = new Map();
  for (const s of base) { if (!proGegend.has(s.realm)) proGegend.set(s.realm, []); proGegend.get(s.realm).push(s); }
  const naheIn = (lon, lat, realm, types) => {
    const k = Math.cos(lat * Math.PI / 180);
    let best = null, bd = Infinity;
    for (const s of proGegend.get(realm) || base) if (types.includes(s.type)) { const dx = (s.lon - lon) * k, dy = s.lat - lat, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = s; } }
    return best;
  };
  for (const [id, name, lon, lat, realm, lage] of DOERFER) {
    if (have.has(id)) continue;
    const like = naheIn(lon, lat, realm, ['dorf']) || naheIn(lon, lat, realm, ['markt', 'halle']) || naheIn(lon, lat, realm, ['burg', 'stadt', 'abtei']) || near(lon, lat, () => true);
    const produces = like.produces.filter((g) => !DORF_NICHT.has(g)).slice(0, 3);
    if (!produces.length) produces.push('getreide');
    const demands = like.demands.filter((g) => !produces.includes(g));
    const faction = folk[realm] || lords[realm] || like.faction || 'gilde';
    SETTLEMENTS.push({ id, name, type: 'dorf', faction, clear: 5, realm, lon, lat, produces, demands, desc: dorfText(id, lage, produces), klein: true, lage });
    have.add(id);
  }
}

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
  // Ostsee: Danzig, Gotland und Lübeck
  { a: 'danzig', b: 'luebeck', cost: 12, hours: 40, ship: 'Kogge' },
  { a: 'danzig', b: 'visby', cost: 8, hours: 26, ship: 'Kogge' },
  { a: 'visby', b: 'luebeck', cost: 12, hours: 44, ship: 'Kogge' },
];

// ---------------------------------------------------------------- Nordseehandel (nordsee.js)
// Häfen an der Ostküste, in Flandern, im Reich und in Dänemark, von denen Koggen über die Nordsee fahren. Hier gibt es
// auch etwas Fernware; in Ribe und Lübeck, wo sie herkommt, viel und billig.
export const NORTH_PORTS = ['london', 'yarmouth', 'lynn', 'boston', 'grimsby', 'newcastle', 'berwick', 'aberdeen', 'brugge', 'bremen', 'hamburg', 'ribe', 'luebeck', 'koebenhavn', 'danzig', 'visby'];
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
  { name: 'POLEN', lon: 19.0, lat: 51.9, size: 1.3 }, { name: 'KLEINPOLEN', lon: 20.9, lat: 50.4, size: 0.8 }, { name: 'MASOWIEN', lon: 20.9, lat: 52.6, size: 0.8 },
  { name: 'GROSSPOLEN', lon: 17.2, lat: 52.15, size: 0.8 }, { name: 'SCHLESIEN', lon: 16.8, lat: 50.95, size: 0.8 }, { name: 'POMMERELLEN', lon: 18.0, lat: 54.05, size: 0.7 },
  { name: 'PREUSSEN', lon: 20.6, lat: 54.15, size: 0.9 }, { name: 'KURLAND', lon: 21.9, lat: 56.95, size: 0.8 }, { name: 'LITAUEN', lon: 22.3, lat: 55.25, size: 0.8 },
  { name: 'MÄHREN', lon: 17.0, lat: 49.35, size: 0.8 }, { name: 'UNGARN', lon: 19.6, lat: 47.1, size: 1.2 }, { name: 'KROATIEN', lon: 15.9, lat: 45.45, size: 0.9 },
  { name: 'BOSNIEN', lon: 17.9, lat: 44.2, size: 0.8 }, { name: 'SERBIEN', lon: 21.0, lat: 43.7, size: 0.9 }, { name: 'ALBANIEN', lon: 20.1, lat: 41.1, size: 0.8 },
  { name: 'GRIECHENLAND', lon: 21.7, lat: 39.3, size: 0.9 }, { name: 'APULIEN', lon: 16.4, lat: 40.95, size: 0.8 }, { name: 'KALABRIEN', lon: 16.3, lat: 39.0, size: 0.8 },
  { name: 'SIZILIEN', lon: 14.1, lat: 37.95, size: 0.8 }, { name: 'SARDINIEN', lon: 9.0, lat: 40.0, size: 0.8 }, { name: 'VALENCIA', lon: -0.9, lat: 39.4, size: 0.8 },
  { name: 'Ostsee', lon: 19.3, lat: 56.0, size: 1, sea: true }, { name: 'Ionisches Meer', lon: 18.6, lat: 38.6, size: 0.9, sea: true },
  { name: 'Tyrrhenisches Meer', lon: 12.2, lat: 39.6, size: 0.9, sea: true }, { name: 'Adria', lon: 17.6, lat: 42.2, size: 0.8, sea: true },
];

// Hallen heißen je nach Land anders
const HALL_NAME = { en: 'Sächsische Halle', wa: 'Walisische Fürstenhalle', sc: 'Halle eines Clanherrn', ir: 'Halle eines irischen Königs', pr: 'Burgwall der Balten' };
export function siteTypeName(s) { return s.type === 'halle' && HALL_NAME[s.realm] ? HALL_NAME[s.realm] : TYPE_NAME[s.type]; }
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
  bischof: { tunic: '#ece4cf', trim: '#c9a23a', hood: '#ece4cf' },
  kleriker: { tunic: '#2e2a2c', trim: '#8a7a5a', hood: '#2e2a2c' },
  pilger: { tunic: '#7d6d58', trim: '#3a2c22', hood: '#5e5040' },
};
// Livree der Bewaffneten je Partei: kräftig, damit man die Seiten im Gewühl unterscheidet (Waffenrock und Ring am Boden)
export const LIVERY = { normannen: '#d2382a', sachsen: '#3f9e32', franken: '#2c62d6', waldleute: '#8a9a2a', gilde: '#a052d0', kirche: '#e0c25a', schotten: '#1fa2b4', iren: '#e8822c', kaiser: '#2a2826', welfen: '#d0508e', daenen: '#ececec', kleinpolen: '#b0234a', grosspolen: '#7a5a36', balten: '#6f8f6a',
  holland: '#e06a22', brabant: '#9a8420', schweden: '#7aa6d8', norweger: '#b8a77a', babenberger: '#cf3a44', ungarn: '#b8642a', zaehringer: '#e0a83a', savoyen: '#d85070', lombarden: '#cfcfcf', venedig: '#a8203a', sizilien: '#4a4ab8', kastilien: '#c83a30', leon: '#8e3aa0', aragon: '#f0c838', navarra: '#3a8a8a', portugal: '#3050a8', almohaden: '#3a9a6a' };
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

// ---------------------------------------------------------------- Warenbilder (assets/waren, aus den Gegenstands-Vorlagen)
export const WAREN_BILD = {
  getreide: 'assets/waren/getreidesack.webp', holz: 'assets/waren/holz.webp', stein: 'assets/waren/steinblock.webp', eisen: 'assets/waren/eisenbarren.webp',
  wolle: 'assets/waren/wollballen.webp', bier: 'assets/waren/bierfass.webp', salz: 'assets/waren/salzsack.webp', wein: 'assets/waren/weinfass.webp',
  fleisch: 'assets/waren/fleisch.webp', felle: 'assets/waren/felle.webp', blei: 'assets/waren/bleibarren.webp',
  // Aus dem Blender-Baukasten (tools/waren_baukasten.py, umgewandelt mit tools/waren.py --bilder)
  tuch: 'assets/waren/tuchballen.webp', alaun: 'assets/waren/alaun.webp', balken: 'assets/waren/balken.webp',
  bernstein: 'assets/waren/bernstein.webp', brot: 'assets/waren/brot.webp', buecher: 'assets/waren/buecher.webp',
  faesser: 'assets/waren/faesser.webp', farbstoff: 'assets/waren/farbstoff.webp', flachs: 'assets/waren/flachs.webp',
  gerfalke: 'assets/waren/gerfalke.webp', gewuerze: 'assets/waren/gewuerze.webp', glas: 'assets/waren/glas.webp', haeute: 'assets/waren/haeute.webp',
  hering: 'assets/waren/hering.webp', holzgeschirr: 'assets/waren/holzgeschirr.webp', honig: 'assets/waren/honig.webp',
  kerzen: 'assets/waren/kerzen.webp', kleider: 'assets/waren/kleider.webp', kupfer: 'assets/waren/kupfer.webp', leder: 'assets/waren/leder.webp',
  leinen: 'assets/waren/leinen.webp', met: 'assets/waren/met.webp', naegel: 'assets/waren/naegel.webp', oel: 'assets/waren/oel.webp',
  papier: 'assets/waren/papier.webp', pergament: 'assets/waren/pergament.webp', pelze: 'assets/waren/pelze.webp', raeder: 'assets/waren/raeder.webp',
  saettel: 'assets/waren/saettel.webp', schmuck: 'assets/waren/schmuck.webp', schuhe: 'assets/waren/schuhe.webp', seide: 'assets/waren/seide.webp',
  silber: 'assets/waren/silber.webp', stahl: 'assets/waren/stahl.webp', stockfisch: 'assets/waren/stockfisch.webp', teer: 'assets/waren/teer.webp',
  toepferware: 'assets/waren/toepferware.webp', truhen: 'assets/waren/truhen.webp', wachs: 'assets/waren/wachs.webp',
  waffen: 'assets/waren/waffen.webp', walrosszahn: 'assets/waren/walrosszahn.webp', werkzeug: 'assets/waren/werkzeug.webp',
  zinn: 'assets/waren/zinn.webp', zucker: 'assets/waren/zucker.webp',
};

// Heerführer: Jede Kriegspartei hat drei bekannte Anführer. Sie ziehen über die Straßen von Ort zu Ort, werben in den
// Burgen, Städten und Hallen ihrer Partei Männer an (in Gildestädten auch Söldner), höchstens 200, stellen feindliche
// Heerführer zur Schlacht und belagern Burgen und Städte der Gegenseite. Feldschlachten gibt es nur noch, wo zwei
// feindliche Heerführer aufeinandertreffen, Belagerungen nur, wo einer vor eine Burg oder Stadt zieht.
//
// Fern von allen Menschen wird nur gerechnet: Lage auf der Karte, Mannstärke, Ausgang von Schlacht und Belagerung.
// Kommt ein Held näher, steht das Heer leibhaftig im Land, als Gruppe mit bis zu 70 Figuren, von denen jede für
// mehrere Männer steht. Treffen zwei feindliche Heere vor deinen Augen aufeinander, wird daraus eine echte Feldschlacht
// (tactics.js), vor einer Burg oder Stadt in deiner Nähe eine echte Belagerung (siege.js).
//
// Spielstand: G.s.heer = { [id]: { id, host, x, y, men, want, st, at, stay, route, tgt, hunt, until, ... } }
// st: werben (zieht von Ort zu Ort und wirbt an), zug (zieht gegen ein Ziel), belagerung, jagd (stellt einen feindlichen
// Heerführer), rueckzug (geschlagen, zieht heim), gefangen (gefangen oder verwundet, kommt später wieder)

import { G, log } from './state.js';
import { battleScale } from './optionen.js';
import { FACTIONS, GROUP_TYPES, FERRIES, DAY_LEN, dirText, MAP_S, DAYS_PER_SEASON } from './data.js';
import { rand, randInt, pick } from './rng.js';
import { SHIRES, shireOwner, shireName } from './shires.js';
import { siteById } from './economy.js';
import { spawnGroup, removeGroup, rebuildUnits, humanDist } from './units.js';
import { isWalkable, landAt, nearestWalkable } from './world.js';
import { startSiege, siteBuildings, damageBuilding, defenderWesen } from './siege.js';
import { THEATERS, sideOfSeat, sideStrength, takeSeat, war, warLog } from './war.js';
import { isHeld, holdingOf, holdingDefense } from './holdings.js';
import { isHomeBase } from './castle.js';
import { mpOn, mpBroadcast } from './mp.js';
import { wesenAus, wesenWert, omenFuer, wesenAnteil } from './wesen.js';

// ---------------------------------------------------------------- Die Parteien und ihre Anführer
// realms: wo das Heer zieht; home: wo es Männer wirbt; border: Länder, in die es nur nahe der eigenen Orte zieht (Felder);
// plunder: Länder, deren Burgen es nur plündert und nicht einnimmt; rec: wie schnell sich Männer finden
// Eigenschaften: kuehn (zieht früh los, sucht die Schlacht), bedacht (sammelt lange, belagert lieber), raeuber (plündert Städte)
export const HOSTS = {
  richard: {
    army: 'heer_richard', faction: 'sachsen', th: 'england', side: 'richard', title: 'Richards Getreue in England',
    // W42: Richards Getreue sind zum Teil Kreuzfahrer, die mit ihm in Outremer standen: im Feld etwas besser als Johanns Leute
    realms: ['en', 'wa'], home: ['en', 'wa'], rec: 1.5, qual: 1.15,
    leaders: [
      { id: 'wulfstan', name: 'Wulfstan von Haldene', trait: 'kuehn', text: 'Ein Thane aus dem Norden, der die Vögte Prinz Johanns lieber heute als morgen aus dem Land jagen will.' },
      { id: 'godwin', name: 'Godwin Leofricson', trait: 'bedacht', text: 'Ein alter Huskarl, der jede Furt und jeden Waldweg zwischen Trent und Themse kennt.' },
      { id: 'eadmer', name: 'Eadmer der Graue', acc: 'Eadmer den Grauen', dat: 'Eadmer dem Grauen', trait: 'raeuber', text: 'Führt Freisassen und Bogenschützen aus den Wäldern. Seine Männer leben von dem, was sie den Normannen abnehmen.' },
    ],
  },
  john: {
    army: 'heer_john', faction: 'normannen', th: 'england', side: 'john', title: 'Prinz Johanns Barone',
    realms: ['en', 'wa', 'ir'], home: ['en', 'wa', 'ir'], rec: 1, qual: 1.05,
    leaders: [
      { id: 'vaudreuil', name: 'Robert de Vaudreuil', trait: 'bedacht', text: 'Kastellan im Dienst Prinz Johanns, ein kühler Rechner mit gut gefüllter Kriegskasse.' },
      { id: 'mortain', name: 'Gilbert de Mortain', trait: 'kuehn', text: 'Ein Ritter aus Johanns Grafschaft Mortain, schnell zu Pferd und schnell mit dem Schwert.' },
      { id: 'sauvage', name: 'Hamon le Sauvage', trait: 'raeuber', text: 'Ein Söldnerhauptmann, der für Johann Steuern eintreibt und die Hallen der Sachsen brandschatzt.' },
    ],
  },
  normandie: {
    army: 'heer_normandie', faction: 'normannen', th: 'normandie', side: 'richard', title: 'Das normannische Aufgebot',
    realms: ['nd', 'fr', 'aq'], home: ['nd', 'fr', 'aq'], rec: 1, qual: 1.05,
    leaders: [
      { id: 'mercadier', name: 'Mercadier', trait: 'raeuber', text: 'König Richards Söldnerführer aus dem Süden, gefürchtet in ganz Frankreich und seinem Herrn unbedingt treu.' },
      { id: 'preaux', name: 'Guillaume de Préaux', trait: 'kuehn', text: 'Ein Ritter aus Richards engstem Gefolge, der ihm im Heiligen Land das Leben gerettet hat.' },
      { id: 'varenne', name: 'Raoul de Varenne', trait: 'bedacht', text: 'Ein normannischer Baron aus dem Pays de Caux, der lieber eine Burg aushungert als eine Schlacht wagt.' },
    ],
  },
  philipp: {
    army: 'heer_philipp', faction: 'franken', th: 'normandie', side: 'philipp', title: 'König Philipps Heerführer',
    realms: ['nd', 'fr', 'aq', 'fl', 'ok'], home: ['fr', 'aq', 'fl', 'ok', 'nd'], rec: 1.25, qual: 1.05,
    leaders: [
      { id: 'barres', name: 'Guillaume des Barres', trait: 'kuehn', text: 'Der berühmteste Ritter Frankreichs, der schon mit Richard selbst die Klingen gekreuzt hat.' },
      { id: 'mello', name: 'Dreux de Mello', trait: 'bedacht', text: 'Der Konnetabel König Philipps, ein bedächtiger Feldherr, der keine Burg unbewacht lässt.' },
      { id: 'cadoc', name: 'Lambert Cadoc', trait: 'raeuber', text: 'Philipps Söldnerhauptmann, der Mercadier an Härte in nichts nachsteht.' },
    ],
  },
  schotten: {
    army: 'heer_schotten', faction: 'schotten', th: null, title: 'Die Heerführer König Wilhelms',
    realms: ['sc', 'en'], home: ['sc'], border: { en: 220 * MAP_S }, plunder: ['en'], rec: 1.1, qual: 0.95,
    leaders: [
      { id: 'carrick', name: 'Duncan von Carrick', trait: 'kuehn', text: 'Ein Graf aus dem Südwesten, halb Gäle, halb Normanne, und immer bereit zum Krieg.' },
      { id: 'angus', name: 'Gilchrist von Angus', trait: 'raeuber', text: 'Ein alter Graf König Wilhelms, der lieber in Northumberland Vieh treibt als daheim Gericht hält.' },
      { id: 'fitzwalter', name: 'Alan Fitz Walter', trait: 'bedacht', text: 'Der Truchsess des Königs, der das Aufgebot der Lowlands führt.' },
    ],
  },
  iren: {
    army: 'heer_iren', faction: 'iren', th: null, title: 'Die gälischen Könige',
    realms: ['ir'], home: ['ir'], rec: 1.1, qual: 0.9,
    leaders: [
      { id: 'cathal', name: 'Cathal Crobderg', trait: 'kuehn', text: 'Der „Rothand“ aus dem Haus Ua Conchobair, ein Fürst aus Connacht, der die Normannen hasst.' },
      { id: 'muirchertach', name: 'Muirchertach Ua Briain', trait: 'bedacht', text: 'Ein Fürst von Thomond, der Limerick gegen die Normannen hält.' },
      { id: 'aed', name: 'Áed Mac Lochlainn', trait: 'raeuber', text: 'Ein Kriegsherr aus dem Norden, dessen Kerne bis vor die Tore Dublins streifen.' },
    ],
  },
  kaiser: {
    army: 'heer_kaiser', faction: 'kaiser', th: null, title: 'Die Heerführer des Kaisers',
    realms: ['de', 'rh', 'it', 'si'], home: ['de', 'rh', 'it'], border: { si: 260 * MAP_S }, rec: 1.2, qual: 1.1,
    leaders: [
      { id: 'kalden', name: 'Heinrich von Kalden', trait: 'kuehn', text: 'Der Marschall des Kaisers, ein harter Reiterführer.' },
      { id: 'annweiler', name: 'Markward von Annweiler', trait: 'bedacht', text: 'Truchsess des Reiches und Herr über die Reichsburgen in der Pfalz.' },
      { id: 'urslingen', name: 'Konrad von Urslingen', trait: 'raeuber', text: 'Ein schwäbischer Edler mit Söldnern aus Italien, die nehmen, was sie finden.' },
    ],
  },
  welfen: {
    army: 'heer_welfen', faction: 'welfen', th: null, title: 'Die Söhne des Löwen',
    realms: ['de'], home: ['de'], rec: 1.1, qual: 1,
    leaders: [
      { id: 'pfalzgraf', name: 'Heinrich der Pfalzgraf', acc: 'Heinrich den Pfalzgrafen', dat: 'Heinrich dem Pfalzgrafen', trait: 'bedacht', text: 'Der älteste Sohn Heinrichs des Löwen und Erbe von Braunschweig.' },
      { id: 'otto', name: 'Otto von Braunschweig', trait: 'kuehn', text: 'Der zweite Sohn des Löwen, am Hof König Richards erzogen und begierig nach Ruhm.' },
      { id: 'blankenburg', name: 'Jordan von Blankenburg', trait: 'raeuber', text: 'Der Truchsess des Löwen, der die Grenzlande zur Mark bewacht.' },
    ],
  },
  daenen: {
    army: 'heer_daenen', faction: 'daenen', th: null, title: 'Die Heerführer König Knuts',
    realms: ['dk', 'de', 'se', 'no'], home: ['dk'], border: { de: 240 * MAP_S, se: 160 * MAP_S, no: 160 * MAP_S }, rec: 1.3, qual: 1,
    leaders: [
      { id: 'waldemar', name: 'Herzog Waldemar', trait: 'kuehn', text: 'Der junge Herzog von Schleswig, Bruder König Knuts.' },
      { id: 'absalon', name: 'Absalon von Lund', trait: 'bedacht', text: 'Der Erzbischof, der mit dem Schwert so gut umgeht wie mit dem Kreuz.' },
      { id: 'esbern', name: 'Esbern Snare', trait: 'raeuber', text: 'Absalons Bruder, ein Seekrieger, der die wendische Küste das Fürchten gelehrt hat.' },
    ],
  },
  // Polen: das Krakauer Seniorat gegen Mieszko den Alten; die Pruzzen plündern beide
  kleinpolen: {
    army: 'heer_kleinpolen', faction: 'kleinpolen', th: null, title: 'Die Krakauer Herren',
    realms: ['pl', 'pr'], home: ['pl'], border: { pr: 160 * MAP_S }, plunder: ['pr'], rec: 1.1, qual: 1,
    leaders: [
      { id: 'mikolaj', name: 'Wojewode Mikołaj', acc: 'den Wojewoden Mikołaj', dat: 'dem Wojewoden Mikołaj', trait: 'bedacht', text: 'Der Wojewode von Krakau, der mit dem Bischof für Kasimirs Sohn spricht. Er will keinen Mieszko auf dem Wawel sehen.' },
      { id: 'goworek', name: 'Goworek von Sandomierz', trait: 'kuehn', text: 'Der Wojewode von Sandomierz, ein harter Reiterführer, der als Erster in die Schlacht reitet.' },
      { id: 'pakoslaw', name: 'Pakosław Awdaniec', trait: 'raeuber', text: 'Ein Krakauer Herr aus altem Geschlecht, der seine Leute lieber im Land der Feinde verpflegt.' },
    ],
  },
  grosspolen: {
    army: 'heer_grosspolen', faction: 'grosspolen', th: null, title: 'Mieszko der Alte und seine Söhne',
    realms: ['pl', 'pr'], home: ['pl'], border: { pr: 160 * MAP_S }, plunder: ['pr'], rec: 1.1, qual: 1,
    leaders: [
      { id: 'mieszko', name: 'Mieszko der Alte', acc: 'Mieszko den Alten', dat: 'Mieszko dem Alten', trait: 'bedacht', text: 'Der greise Herzog von Großpolen, der schon einmal auf dem Wawel saß und es wieder will.' },
      { id: 'boleslaw', name: 'Bolesław von Kujawien', trait: 'kuehn', text: 'Mieszkos Sohn, Herr von Kujawien, ungeduldig und tapfer.' },
      { id: 'kropfbein', name: 'Mieszko Kropfbein', trait: 'raeuber', text: 'Der Herzog von Ratibor aus dem schlesischen Zweig, der die Gelegenheit sucht, sein Land zu mehren.' },
    ],
  },
  balten: {
    army: 'heer_balten', faction: 'balten', th: null, title: 'Die Häuptlinge der Pruzzen',
    realms: ['pr', 'pl'], home: ['pr'], border: { pl: 170 * MAP_S }, plunder: ['pl'], rec: 1.2, qual: 0.9,
    leaders: [
      { id: 'glande', name: 'Glande', trait: 'kuehn', text: 'Ein Häuptling der Samländer, der Bernstein gegen Schwerter tauscht und die Schwerter gegen Masowien trägt.' },
      { id: 'auktume', name: 'Auktume', trait: 'raeuber', text: 'Ein Kriegsherr der Pomesanier, dessen Leute jedes Frühjahr über die Weichsel setzen.' },
      { id: 'diwane', name: 'Diwane', trait: 'bedacht', text: 'Ein Ältester der Galinder, der die Pfade durch die Sümpfe kennt und nie eine offene Schlacht sucht.' },
    ],
  },
  // Die neuen Länder
  holland: {
    army: 'heer_holland', faction: 'holland', th: null, title: 'Die Heerführer des Grafen von Holland',
    realms: ['nl'], home: ['nl'], rec: 1.1, qual: 1,
    leaders: [
      { id: 'dirk', name: 'Graf Dirk VII.', trait: 'bedacht', text: 'Der Graf von Holland, der seine Grafschaft mit Deichen und Burgen gegen das Meer und die Nachbarn sichert.' },
      { id: 'wilhelm_holland', name: 'Wilhelm von Holland', trait: 'kuehn', text: 'Der jüngere Bruder des Grafen, der in Friesland Krieg führt und nach mehr verlangt.' },
      { id: 'leiden', name: 'Burggraf Dirk von Leiden', acc: 'den Burggrafen Dirk von Leiden', dat: 'dem Burggrafen Dirk von Leiden', trait: 'raeuber', text: 'Der Herr der Burg am Rhein bei Leiden, dessen Leute in Fehdezeiten die Brabanter Dörfer heimsuchen.' },
    ],
  },
  brabant: {
    army: 'heer_brabant', faction: 'brabant', th: null, title: 'Herzog Heinrich und seine Getreuen',
    realms: ['nl'], home: ['nl'], rec: 1.2, qual: 1,
    leaders: [
      { id: 'heinrich_brabant', name: 'Herzog Heinrich von Brabant', trait: 'kuehn', text: 'Der junge Herzog, ehrgeizig und rastlos, der Löwen, Brüssel und Antwerpen zu einem Land zusammenschmiedet.' },
      { id: 'gottfried_loewen', name: 'Gottfried von Löwen', trait: 'bedacht', text: 'Der Bruder des Herzogs, ein besonnener Ratgeber, der mit Kaiser und Papst zu verhandeln weiß.' },
      { id: 'wezemaal', name: 'Gerhard von Wezemaal', trait: 'raeuber', text: 'Der Marschall von Brabant, der die Brabanzonen anführt und von Beute lebt.' },
    ],
  },
  schweden: {
    army: 'heer_schweden', faction: 'schweden', th: null, title: 'Die Heerführer König Knuts von Schweden',
    realms: ['se', 'dk'], home: ['se'], border: { dk: 160 * MAP_S }, rec: 1.1, qual: 1,
    leaders: [
      { id: 'knut_eriksson', name: 'König Knut Eriksson', acc: 'König Knut Eriksson', dat: 'König Knut Eriksson', trait: 'bedacht', text: 'Der König der Schweden, der seinen Vater rächte und das Reich seit zwanzig Jahren zusammenhält.' },
      { id: 'birger', name: 'Jarl Birger Brosa', acc: 'Jarl Birger Brosa', dat: 'Jarl Birger Brosa', trait: 'kuehn', text: 'Der Jarl der Schweden, Herr der Leidung, die bis an die Küsten der Esten fährt.' },
      { id: 'sverker', name: 'Sverker Karlsson', trait: 'raeuber', text: 'Der Spross des anderen Königshauses, am dänischen Hof aufgewachsen und begierig auf die Krone.' },
    ],
  },
  norweger: {
    army: 'heer_norweger', faction: 'norweger', th: null, title: 'Die Heerführer König Sverres',
    realms: ['no', 'se', 'dk'], home: ['no'], border: { se: 160 * MAP_S, dk: 160 * MAP_S }, rec: 1.2, qual: 1,
    leaders: [
      { id: 'sverre', name: 'König Sverre', trait: 'bedacht', text: 'Der gebannte König, ein Meister der List, der keine Schlacht verloren hat, die er schlagen wollte.' },
      { id: 'hakon_galen', name: 'Håkon Galen', trait: 'kuehn', text: 'Sverres Neffe, ein wilder Kämpfer, den man den Verrückten nennt.' },
      { id: 'ulv', name: 'Ulv von Lauvnes', trait: 'raeuber', text: 'Ein alter Birkebeiner und Gefolgsmann des Königs, der die Bagler bis in die Täler jagt.' },
    ],
  },
  babenberger: {
    army: 'heer_babenberger', faction: 'babenberger', th: null, title: 'Die Heerführer Herzog Leopolds',
    realms: ['at', 'hu'], home: ['at'], border: { hu: 170 * MAP_S }, rec: 1.2, qual: 1.05,
    leaders: [
      { id: 'leopold', name: 'Herzog Leopold', trait: 'bedacht', text: 'Der Herzog von Österreich und Steier, der König Richard gefangen nahm und dafür im Kirchenbann steht.' },
      { id: 'friedrich_oe', name: 'Friedrich von Österreich', trait: 'kuehn', text: 'Leopolds älterer Sohn und Erbe, der es kaum erwarten kann, ein Heer zu führen.' },
      { id: 'kuenring', name: 'Hadmar von Kuenring', trait: 'raeuber', text: 'Der Herr von Dürnstein, der König Richard bewachte, ein reicher Ministeriale mit harter Hand.' },
    ],
  },
  ungarn: {
    army: 'heer_ungarn', faction: 'ungarn', th: null, title: 'Die Heerführer König Bélas',
    realms: ['hu', 'at'], home: ['hu'], border: { at: 170 * MAP_S }, rec: 1.3, qual: 1,
    leaders: [
      { id: 'bela', name: 'König Béla', trait: 'bedacht', text: 'Der König von Ungarn und Kroatien, in Byzanz erzogen und reicher als jeder Fürst des Westens.' },
      { id: 'emmerich', name: 'Prinz Emmerich', trait: 'kuehn', text: 'Der gekrönte Sohn Bélas, ein ungestümer Reiter, der den Thron schon trägt, aber noch nicht hat.' },
      { id: 'andreas_hu', name: 'Herzog Andreas', trait: 'raeuber', text: 'Der jüngere Bruder Emmerichs, der seine Erbschaft fordert und dafür Söldner wirbt.' },
    ],
  },
  zaehringer: {
    army: 'heer_zaehringer', faction: 'zaehringer', th: null, title: 'Die Heerführer des Zähringers',
    realms: ['ch'], home: ['ch'], rec: 1.1, qual: 1.05,
    leaders: [
      { id: 'berthold', name: 'Herzog Berthold', trait: 'kuehn', text: 'Berthold V. von Zähringen, der Bern gegründet und den burgundischen Adel geschlagen hat.' },
      { id: 'bubenberg', name: 'Kuno von Bubenberg', trait: 'bedacht', text: 'Der Baumeister Berns, ein umsichtiger Ministeriale, der Mauern höher schätzt als Schlachten.' },
      { id: 'kyburg', name: 'Graf Ulrich von Kyburg', acc: 'den Grafen Ulrich von Kyburg', dat: 'dem Grafen Ulrich von Kyburg', trait: 'raeuber', text: 'Der Schwager des Herzogs, der seine Burgen im Thurgau mehrt, wo er kann.' },
    ],
  },
  savoyen: {
    army: 'heer_savoyen', faction: 'savoyen', th: null, title: 'Die Heerführer des Grafen von Savoyen',
    realms: ['ch', 'it'], home: ['ch'], border: { it: 140 * MAP_S }, rec: 1.1, qual: 1,
    leaders: [
      { id: 'thomas', name: 'Graf Thomas', trait: 'kuehn', text: 'Der junge Graf von Savoyen, kaum mündig, der die Waadt den Zähringern abringen will.' },
      { id: 'montferrat', name: 'Bonifatius von Montferrat', trait: 'bedacht', text: 'Der Markgraf von Montferrat, Vormund des jungen Grafen und ein erfahrener Feldherr.' },
      { id: 'faucigny', name: 'Aymon von Faucigny', trait: 'raeuber', text: 'Der Herr der Täler am Mont Blanc, der Kaufleute auf den Pässen lieber ausraubt als verzollt.' },
    ],
  },
  lombarden: {
    army: 'heer_lombarden', faction: 'lombarden', th: null, title: 'Die Rektoren des Lombardischen Bundes',
    realms: ['it'], home: ['it'], rec: 1.3, qual: 1,
    leaders: [
      { id: 'landriano', name: 'Guido von Landriano', trait: 'bedacht', text: 'Ein Mailänder Konsul und Rektor des Bundes, der schon in Legnano dabei war.' },
      { id: 'este', name: 'Azzo von Este', trait: 'kuehn', text: 'Der Markgraf von Este, Herr über Ferrara und Führer der Welfenfreunde in der Mark Verona.' },
      { id: 'romano', name: 'Ezzelino von Romano', trait: 'raeuber', text: 'Der Herr von Bassano, den man den Mönch nennt, und der doch jede Fehde sucht.' },
    ],
  },
  venedig: {
    army: 'heer_venedig', faction: 'venedig', th: null, title: 'Die Heerführer der Serenissima',
    realms: ['it', 'hu'], home: ['it'], border: { hu: 200 * MAP_S }, rec: 1.2, qual: 1,
    leaders: [
      { id: 'dandolo', name: 'Doge Enrico Dandolo', trait: 'bedacht', text: 'Der greise, fast blinde Doge, der klüger rechnet als alle Kaufleute Venedigs zusammen.' },
      { id: 'ranieri', name: 'Ranieri Dandolo', trait: 'kuehn', text: 'Der Sohn des Dogen, der die Galeeren gegen Zara führt.' },
      { id: 'ziani', name: 'Pietro Ziani', trait: 'raeuber', text: 'Der reichste Mann Venedigs, der Söldner kauft, wo andere Ritter werben.' },
    ],
  },
  sizilien: {
    army: 'heer_sizilien', faction: 'sizilien', th: null, title: 'Die Heerführer König Tankreds',
    realms: ['si', 'it'], home: ['si'], border: { it: 160 * MAP_S }, rec: 1.2, qual: 1,
    leaders: [
      { id: 'tankred', name: 'König Tankred', trait: 'bedacht', text: 'Der König von Sizilien, klein von Gestalt und groß an Mut, der Neapel gegen den Kaiser gehalten hat.' },
      { id: 'acerra', name: 'Richard von Acerra', trait: 'kuehn', text: 'Der Schwager Tankreds, Graf von Acerra und Verteidiger Neapels.' },
      { id: 'margarito', name: 'Margarito von Brindisi', trait: 'raeuber', text: 'Der Admiral Siziliens, ein Pirat in königlichen Diensten, der die Küsten des Kaisers plündert.' },
    ],
  },
  kastilien: {
    army: 'heer_kastilien', faction: 'kastilien', th: null, title: 'Die Heerführer König Alfons’ von Kastilien',
    realms: ['ka', 'le', 'na', 'an'], home: ['ka'], border: { le: 170 * MAP_S, na: 160 * MAP_S, an: 220 * MAP_S }, rec: 1.2, qual: 1.05,
    leaders: [
      { id: 'alfons_ka', name: 'König Alfons von Kastilien', trait: 'kuehn', text: 'Alfons VIII., der Eroberer von Cuenca, der die Almohaden in einer großen Schlacht schlagen will.' },
      { id: 'haro', name: 'Diego López de Haro', trait: 'raeuber', text: 'Der Herr von Biskaya und Fahnenträger des Königs, stolz, reich und launisch.' },
      { id: 'pisuerga', name: 'Erzbischof Martín von Toledo', acc: 'den Erzbischof Martín von Toledo', dat: 'dem Erzbischof Martín von Toledo', trait: 'bedacht', text: 'Der Primas von Spanien, der mit dem Kreuz in der Hand zu Felde zieht.' },
    ],
  },
  leon: {
    army: 'heer_leon', faction: 'leon', th: null, title: 'Die Heerführer König Alfons’ von León',
    realms: ['le', 'ka', 'pt'], home: ['le'], border: { ka: 170 * MAP_S, pt: 170 * MAP_S }, rec: 1.1, qual: 1,
    leaders: [
      { id: 'alfons_le', name: 'König Alfons von León', trait: 'kuehn', text: 'Alfons IX., jung und zornig, der die Demütigung durch seinen kastilischen Vetter nicht vergisst.' },
      { id: 'castro', name: 'Pedro Fernández de Castro', trait: 'raeuber', text: 'Der Kastilier im Exil, Feind der Lara und Haro, der sein Schwert jedem leiht, der gegen Kastilien zieht.' },
      { id: 'lemos', name: 'Sancho Fernández de Lemos', trait: 'bedacht', text: 'Der Meister des Ordens von Santiago, der die Grenzburgen am Tajo hält.' },
    ],
  },
  aragon: {
    army: 'heer_aragon', faction: 'aragon', th: null, title: 'Die Heerführer König Alfons’ von Aragón',
    realms: ['ar', 'na', 'an'], home: ['ar'], border: { na: 160 * MAP_S, an: 200 * MAP_S }, rec: 1.2, qual: 1,
    leaders: [
      { id: 'alfons_ar', name: 'König Alfons von Aragón', trait: 'bedacht', text: 'Alfons der Keusche, König und Troubadour, Herr von Aragón, Katalonien und der Provence.' },
      { id: 'pedro_ar', name: 'Infant Peter', acc: 'den Infanten Peter', dat: 'dem Infanten Peter', trait: 'kuehn', text: 'Der Thronfolger, ein großer, kühner Ritter, der sich auf Turnieren und in Schlachten gleichermaßen hervortut.' },
      { id: 'montcada', name: 'Guillem Ramon de Montcada', trait: 'raeuber', text: 'Der Seneschall von Katalonien, ein harter Baron aus altem Haus.' },
    ],
  },
  navarra: {
    army: 'heer_navarra', faction: 'navarra', th: null, title: 'Die Heerführer von Navarra',
    realms: ['na', 'ka', 'ar'], home: ['na'], border: { ka: 150 * MAP_S, ar: 150 * MAP_S }, rec: 1.1, qual: 1,
    leaders: [
      { id: 'sancho_starke', name: 'Sancho der Starke', trait: 'kuehn', text: 'Der Thronerbe Navarras, ein Riese, so groß, dass sein Schwert für andere ein Zweihänder wäre.' },
      { id: 'sancho_weise', name: 'Sancho der Weise', trait: 'bedacht', text: 'Der alte König von Navarra, der sein kleines Reich seit vierzig Jahren mit Verstand zusammenhält.' },
      { id: 'agoncillo', name: 'Gómez von Agoncillo', trait: 'raeuber', text: 'Ein Grenzherr an der Rioja, der kastilische Herden über den Ebro treibt.' },
    ],
  },
  portugal: {
    army: 'heer_portugal', faction: 'portugal', th: null, title: 'Die Heerführer König Sanchos von Portugal',
    realms: ['pt', 'le', 'an'], home: ['pt'], border: { le: 160 * MAP_S, an: 200 * MAP_S }, rec: 1.1, qual: 1,
    leaders: [
      { id: 'sancho_pt', name: 'König Sancho von Portugal', trait: 'bedacht', text: 'Sancho I., der Städtegründer, der das Land zwischen Mondego und Tejo besiedelt.' },
      { id: 'gualdim', name: 'Gualdim Pais', trait: 'kuehn', text: 'Der greise Meister der Templer, Erbauer der Burg Tomar, der schon in Jerusalem gefochten hat.' },
      { id: 'sousa', name: 'Gonçalo Mendes de Sousa', trait: 'raeuber', text: 'Der Truchsess des Königs, Haupt des mächtigsten Geschlechts im Norden.' },
    ],
  },
  almohaden: {
    army: 'heer_almohaden', faction: 'almohaden', th: null, title: 'Die Heerführer des Kalifen',
    realms: ['an', 'ka', 'pt', 'ar'], home: ['an'], border: { ka: 220 * MAP_S, pt: 220 * MAP_S, ar: 180 * MAP_S }, rec: 1.3, qual: 1,
    leaders: [
      { id: 'mansur', name: 'Abd al-Wahid', trait: 'bedacht', text: 'Abu Muhammad Abd al-Wahid, Sohn des Abu Hafs und Bruder des Abu Yahya, führt das Heer des Kalifen. Der Kalif selbst hält in Sevilla Hof und stößt zum Heer, wenn es in die große Schlacht geht.' },
      { id: 'abu_yahya', name: 'Abu Yahya', trait: 'kuehn', text: 'Ein Scheich der Hintata aus dem Haus des Abu Hafs, der die Vorhut des Kalifen führt.' },
      { id: 'sanadid', name: 'Ibn Sanadid', trait: 'raeuber', text: 'Ein andalusischer Feldherr, der jeden Pass der Sierra Morena kennt und die Grenzlande der Christen plündert.' },
    ],
  },
};
export const HOST_IDS = Object.keys(HOSTS);
// Wer gegen wen kämpft (Heerführer stellen einander und belagern die Orte der Gegenseite)
const ENEMIES = {
  richard: ['john'], john: ['richard', 'schotten', 'iren'], normandie: ['philipp'], philipp: ['normandie'],
  schotten: ['john'], iren: ['john'], kaiser: ['welfen', 'daenen', 'lombarden', 'sizilien'], welfen: ['kaiser'], daenen: ['kaiser', 'schweden', 'norweger'],
  kleinpolen: ['grosspolen', 'balten'], grosspolen: ['kleinpolen', 'balten'], balten: ['kleinpolen', 'grosspolen'],
  holland: ['brabant'], brabant: ['holland'], schweden: ['daenen'], norweger: ['daenen'], babenberger: ['ungarn'], ungarn: ['babenberger', 'venedig'],
  zaehringer: ['savoyen'], savoyen: ['zaehringer'], lombarden: ['kaiser'], venedig: ['ungarn'], sizilien: ['kaiser'],
  kastilien: ['almohaden', 'leon', 'navarra'], leon: ['kastilien', 'portugal'], aragon: ['navarra', 'almohaden'], navarra: ['kastilien', 'aragon'],
  portugal: ['almohaden', 'leon'], almohaden: ['kastilien', 'portugal', 'aragon'],
};
export function hostEnemies(h) { return ENEMIES[h] || []; }
export const TRAITS = {
  kuehn: { name: 'kühn', want: [100, 140], hunt: 1.35 },
  bedacht: { name: 'bedacht', want: [160, 200], hunt: 0.75 },
  raeuber: { name: 'räuberisch', want: [120, 160], hunt: 1 },
};
const LEADER = {};
for (const [h, H] of Object.entries(HOSTS)) for (const l of H.leaders) LEADER[l.id] = { ...l, host: h };
export function leaderDef(id) { return LEADER[id] || null; }
// Wesensart (wesen.js): kühn Rot (+Gelb), bedacht Blau (+Grün), räuberisch Rot (+Blau)
const LEADER_BASIS = { kuehn: ['rot', 'gelb'], bedacht: ['blau', 'gruen'], raeuber: ['rot', 'blau'] };
export function cmdWesen(id) { const l = LEADER[id]; return l ? wesenAus(`h:${id}`, LEADER_BASIS[l.trait]) : null; }
// Wie viel Übermacht ein Heerführer braucht, ehe er angreift (Rot wenig, Grün viel; ein gutes Omen macht Mut)
function cmdNeed(c) { const w = cmdWesen(c.id); return Math.max(0.6, wesenWert(w, 'angriff') - omenFuer(w) * 0.35); }
// Zur Schlacht drängt, wer nach außen lebt (Rot, Gelb)
function cmdForsch(c) { const w = cmdWesen(c.id); return wesenAnteil(w, 'rot') + wesenAnteil(w, 'gelb'); }

export const MEN_MAX = 200;
const CMD_SPEED = 0.36;              // Felder je Sekunde Spielzeit fern vom Spieler (rund 85 Felder am Tag)
const CMD_SEA_SPEED = 0.55;          // auf der Fähre
const MAT_IN = 72, MAT_OUT = 105; // ab hier steht das Heer leibhaftig im Land, ab hier wieder nur gerechnet
const BATTLE_R = 7;              // so nah müssen zwei feindliche Heere sein, damit es zur Schlacht kommt
const CMD_RECRUIT = { stadt: [10, 16], burg: [7, 12], halle: [6, 10], markt: [4, 7], dorf: [2, 4] };
const CMD_REMOTE = { einsiedelei: 1, mine: 1, lager: 1 };
const RAID_TYPES = { burg: 1, stadt: 1, halle: 1, markt: 1 };

// ---------------------------------------------------------------- Zugriff
export function heer() { return (G.s && G.s.heer) || {}; }
// Im Mehrspieler sieht ein Gast die Heerführer des Gastgebers (Abbild ohne Spielstand)
export function commanders() {
  if (G.mp && G.mp.role === 'guest') return G.cmdMirror || [];
  return Object.values(heer());
}
G.cmdBelagert = (id) => commanders().some((c) => c.st === 'belagerung' && c.tgt === id);
export function commander(id) { return heer()[id] || (G.cmdMirror || []).find((c) => c.id === id) || null; }
// Name im Werfall, Wenfall (acc) oder Wemfall (dat): „schlägt Mieszko den Alten“, „Mann von Mieszko dem Alten“
export function cmdName(c, kasus = 'nom') { const l = c && LEADER[c.id]; return l ? l[kasus] || l.name : ''; }
export function hostOf(c) { return HOSTS[c.host]; }
export function enemyHosts(h) { return ENEMIES[h] || []; }
export function cmdHostile(a, b) { return (ENEMIES[a.host] || []).includes(b.host); }
const MAT = new Map();           // Heerführer → seine Gruppe, solange das Heer leibhaftig im Land steht
// Spieluhr in Sekunden (läuft auch, wenn Zeit ohne Bilder vergeht: Rast, Schlaf, Reise)
let passOff = 0;
const clock = () => (G.s ? G.s.day * DAY_LEN + G.s.time : 0) + passOff;
export function cmdGroup(id) { return MAT.get(id) || null; }
const active = (c) => c.st !== 'gefangen';
const cmdIsGuest = () => !!(G.mp && G.mp.role === 'guest');

function enemyFactions(H) { return [...new Set((ENEMIES[Object.keys(HOSTS).find((k) => HOSTS[k] === H)] || []).map((e) => HOSTS[e].faction))]; }
function enemySide(H) { return H.th ? Object.keys(THEATERS[H.th].sides).find((k) => k !== H.side) : null; }

// ---------------------------------------------------------------- Wege: Straßen, Nachbarorte und Fähren
const GRAPH = {};
function homeSites(H) { return G.world.sites.filter((s) => H.home.includes(s.realm) && s.faction === H.faction && !CMD_REMOTE[s.type]); }
function allowedSite(H, s, homes) {
  if (!H.realms.includes(s.realm) || CMD_REMOTE[s.type] || s.type === 'spieler') return false;
  const lim = H.border && H.border[s.realm];
  if (lim && !homes.some((o) => Math.hypot(o.x - s.x, o.y - s.y) < lim)) return false;
  return true;
}
function graph(h) {
  const W = G.world;
  let gr = GRAPH[h];
  if (gr && gr.W === W && gr.ver === (W.roadsVer || 0)) return gr;
  const H = HOSTS[h], homes = homeSites(H);
  const nodes = W.sites.filter((s) => allowedSite(H, s, homes));
  const adj = new Map(nodes.map((s) => [s.id, []]));
  const add = (A, B, sea) => {
    const d = Math.hypot(A.x - B.x, A.y - B.y) * (sea ? 1.3 : 1);
    adj.get(A.id).push({ to: B.id, d, sea }); adj.get(B.id).push({ to: A.id, d, sea });
  };
  for (const [a, b] of W.roads) if (adj.has(a) && adj.has(b)) add(siteById(a), siteById(b), false);
  // Nachbarorte auf demselben Land: Feldwege und Pfade, wo keine Straße gebaut ist
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const A = nodes[i], B = nodes[j];
    if (A.land !== B.land) continue;
    if (Math.hypot(A.x - B.x, A.y - B.y) < 100 * MAP_S) add(A, B, false);
  }
  for (const f of FERRIES) if (adj.has(f.a) && adj.has(f.b)) add(siteById(f.a), siteById(f.b), true);
  gr = { W, ver: W.roadsVer || 0, adj, nodes, ids: new Set(nodes.map((s) => s.id)) };
  GRAPH[h] = gr;
  return gr;
}
// Kürzeste Wege von einem Ort zu allen (Dijkstra mit Halde). Das Wegenetz ändert sich nicht: einmal je Partei und Ort.
function paths(h, from) {
  const gr = graph(h);
  const memo = gr.memo || (gr.memo = new Map());
  let P = memo.get(from);
  if (P) return P;
  const { adj } = gr;
  const dist = new Map([[from, 0]]), prev = new Map(), done = new Set();
  P = { dist, prev };
  memo.set(from, P);
  if (!adj.has(from)) return P;
  // Halde aus [Entfernung, Ort]
  const heap = [[0, from]];
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; } };
  const popMin = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; }
    }
    return top;
  };
  while (heap.length) {
    const [du, u] = popMin();
    if (done.has(u) || du > dist.get(u)) continue;
    done.add(u);
    for (const e of adj.get(u)) {
      const nd = du + e.d;
      if (nd < (dist.get(e.to) ?? Infinity)) { dist.set(e.to, nd); prev.set(e.to, u); push([nd, e.to]); }
    }
  }
  return P;
}
function routeFrom(P, from, to) {
  if (!P.dist.has(to)) return null;
  const r = [];
  for (let v = to; v !== from; v = P.prev.get(v)) r.push(v);
  return r.reverse();
}
// Der Ort, an dem der Heerführer steht oder dem er am nächsten ist
function hereNode(c) {
  if (c.at && graph(c.host).ids.has(c.at)) return c.at;
  let best = null, bd = Infinity;
  for (const s of graph(c.host).nodes) { const d = Math.hypot(s.x - c.x, s.y - c.y); if (d < bd) { bd = d; best = s; } }
  return best ? best.id : null;
}
// Lagerplatz vor einem Ort (dort schlägt das Heer sein Lager auf, wenn es leibhaftig im Land steht)
const CAMP = new Map();
function campSpot(s) {
  let q = CAMP.get(s.id);
  if (q && q.W === G.world) return q;
  const W = G.world;
  q = null;
  for (let k = 0; k < 48 && !q; k++) {
    const a = (k / 48) * Math.PI * 2 * 3.1, r = (s.clear || 7) + 5 + (k % 4);
    const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
    if (isWalkable(W, x, y) && landAt(W, x, y) === s.land) q = { x, y, W };
  }
  if (!q) q = { x: s.x, y: s.y, W };
  CAMP.set(s.id, q);
  return q;
}
// Wohin eine Gruppe vor einem Ort zieht: ein freies Feld vor dem Ort auf ihrer Seite (nicht über den Fluss hinweg)
function approach(s, g) {
  const W = G.world, a = Math.atan2(g.y - s.y, g.x - s.x), r = (s.clear || 7) + 5;
  const q = nearestWalkable(W, Math.floor(s.x + Math.cos(a) * r), Math.floor(s.y + Math.sin(a) * r), 6);
  if (q && landAt(W, q.x + 0.5, q.y + 0.5) === s.land) return { x: q.x + 0.5, y: q.y + 0.5 };
  return campSpot(s);
}
const nearSite = (s, x, y) => Math.hypot(s.x - x, s.y - y) < (s.clear || 7) + 7;
function setRoute(c, to) {
  const from = hereNode(c);
  if (!from || !to) return false;
  if (from === to) { assignRoute(c, from, []); return true; }
  const r = routeFrom(paths(c.host, from), from, to);
  if (!r) return false;
  assignRoute(c, from, r);
  return true;
}
// Liegt das erste Stück des Weges auf See (Fähre), fährt das Heer übers Wasser und steht nicht im Land
function assignRoute(c, from, r) {
  c.route = r; c.at = null; c.last = from;
  c.sea = r.length && isSeaLeg(c.host, from, r[0]) ? r[0] : null;
}

// ---------------------------------------------------------------- Beginn
export function initCommanders() {
  if (!G.s) return;
  for (const k of Object.keys(GRAPH)) delete GRAPH[k];
  CAMP.clear();
  MAT.clear();
  if (cmdIsGuest()) return;
  // Alter Spielstand: Unbekannte Heerführer fallen weg, Parteien neuer Länder bekommen ihre Anführer dazu
  if (G.s.heer) {
    for (const c of Object.values(G.s.heer)) if (!HOSTS[c.host]) delete G.s.heer[c.id];
    for (const [h, H] of Object.entries(HOSTS)) if (!H.leaders.some((l) => G.s.heer[l.id])) placeHost(h, H);
    return;
  }
  // Ein Gast übernimmt die Partie: Die Heerführer stehen, wo der Gastgeber sie zuletzt gemeldet hat
  if (G.cmdMirror && G.cmdMirror.length) {
    G.s.heer = {};
    for (const r of G.cmdMirror) {
      const tr = TRAITS[LEADER[r.id].trait], st = r.st === 'zug' || r.st === 'jagd' || r.st === 'rueckzug' ? 'werben' : r.st;
      const at = hereNodeAt(r.host, r.x, r.y);
      G.s.heer[r.id] = { id: r.id, host: r.host, x: r.x, y: r.y, at: st === 'werben' ? at : null, home: at, men: r.men, want: randInt(tr.want[0], tr.want[1]),
        st, stay: G.s.day + 1, route: null, tgt: st === 'belagerung' ? r.tgt : null, hunt: null, until: r.until || G.s.day + 2, wins: r.wins || 0, losses: r.losses || 0, seen: {} };
    }
    return;
  }
  G.s.heer = {};
  for (const [h, H] of Object.entries(HOSTS)) placeHost(h, H);
}
// Die Anführer einer Partei auf drei ihrer Orte, weit auseinander und nicht gleich neben dir
function placeHost(h, H) {
  const p = G.s.player;
  {
    let cand = homeSites(H).filter((s) => graph(h).ids.has(s.id) && CMD_RECRUIT[s.type]);
    if (!cand.length) return;
    const far = cand.filter((s) => Math.hypot(s.x - p.x, s.y - p.y) > 140 * MAP_S);
    if (far.length >= 3) cand = far;
    const big = cand.filter((s) => s.type === 'burg' || s.type === 'stadt');
    const picks = [pick(big.length ? big : cand)];
    while (picks.length < H.leaders.length) {
      const next = cand.filter((s) => !picks.includes(s)).sort((a, b) => Math.min(...picks.map((q) => Math.hypot(q.x - b.x, q.y - b.y))) - Math.min(...picks.map((q) => Math.hypot(q.x - a.x, q.y - a.y))))[0];
      picks.push(next || pick(cand));
    }
    H.leaders.forEach((l, k) => {
      const s = picks[k], tr = TRAITS[l.trait];
      G.s.heer[l.id] = {
        id: l.id, host: h, x: s.x, y: s.y, at: s.id, home: s.id, men: randInt(55, 120), want: randInt(tr.want[0], tr.want[1]),
        st: 'werben', stay: G.s.day + randInt(1, 3), route: null, tgt: null, hunt: null, until: 0, wins: 0, losses: 0, seen: { [s.id]: G.s.day },
      };
    });
  }
}

// ---------------------------------------------------------------- Jedes Bild
let matT = 0, encT = 0, sendT = 0, hooked = false;
// Was die Gäste schon haben (je Heerführer der Text der letzten Meldung) und wann wieder alle gehen
const cmdGesandt = new Map();
let cmdVollT = 0;
G.mpHeerBald = () => { cmdVollT = 0; sendT = 0; };
function hookMp() {
  if (hooked) return;
  hooked = true;
  // Gast: Lage der Heerführer vom Gastgeber
  // l: alle (alle 20 Sekunden oder wenn jemand neu dazukommt), d: nur die, die sich seit dem letzten Mal geändert haben
  mpOn('heerfuehrer', (mp, from, d) => {
    if (!mp || mp.role !== 'guest' || !d || from !== mp.hostId) return;
    const lies = (r) => ({
      id: r.id, host: LEADER[r.id].host, x: +r.x || 0, y: +r.y || 0, men: Math.max(0, Math.min(MEN_MAX, +r.men || 0)), st: String(r.st || 'werben'),
      at: r.at || null, tgt: r.tgt || null, hunt: r.hunt || null, until: +r.until || 0, wins: +r.wins || 0, losses: +r.losses || 0, route: null,
      why: typeof r.why === 'string' ? r.why : null, captor: typeof r.captor === 'string' ? r.captor : null, heldAt: typeof r.heldAt === 'string' ? r.heldAt : null,
      since: +r.since || 0, offer: +r.offer || 0,
    });
    if (Array.isArray(d.l)) { G.cmdMirror = d.l.slice(0, 60).filter((r) => r && LEADER[r.id]).map(lies); return; }
    if (!Array.isArray(d.d) || !G.cmdMirror) return;
    for (const r of d.d.slice(0, 60)) {
      if (!r || !LEADER[r.id]) continue;
      const i = G.cmdMirror.findIndex((c) => c.id === r.id);
      if (i >= 0) G.cmdMirror[i] = lies(r); else G.cmdMirror.push(lies(r));
    }
  });
}
export function updateCommanders(dt) {
  hookMp();
  if (!G.s || !G.s.heer || cmdIsGuest() || !G.world) return;
  const list = Object.values(G.s.heer);
  for (const c of list) {
    const g = MAT.get(c.id);
    if (g) { if (syncGroup(c, g)) continue; MAT.delete(c.id); }
    if (!active(c) || c.st === 'belagerung') continue;
    moveAbstract(c, dt);
  }
  matT -= dt;
  if (matT <= 0) { matT = 0.5; materialize(list); }
  encT -= dt;
  if (encT <= 0) { encT = 1; encounters(list); }
  if (G.mp && G.mp.role === 'host') {
    sendT -= dt;
    if (sendT <= 0) {
      sendT = 2;
      cmdVollT -= 2;
      const voll = cmdVollT <= 0;
      if (voll) cmdVollT = 20;
      const aus = [];
      for (const c of list) {
        const r = { id: c.id, x: +c.x.toFixed(1), y: +c.y.toFixed(1), men: c.men, st: c.st, at: c.at, tgt: c.tgt, hunt: c.hunt, until: c.until, wins: c.wins, losses: c.losses,
          why: c.why || null, captor: c.captor || null, heldAt: c.heldAt || null, since: c.since || 0, offer: c.offer || 0 };
        const t = JSON.stringify(r);
        if (voll || cmdGesandt.get(c.id) !== t) { aus.push(r); cmdGesandt.set(c.id, t); }
      }
      if (voll) mpBroadcast('heerfuehrer', { l: aus });
      else if (aus.length) mpBroadcast('heerfuehrer', { d: aus });
    }
  }
}

// Zeit verstreicht ohne Bilder (Rast, Schlaf, Reise): Die Heere ziehen in Schritten weiter
export function passCommanders(sec) {
  if (!G.s || !G.s.heer || cmdIsGuest() || !G.world || sec <= 0) return;
  const list = Object.values(G.s.heer);
  for (const c of list) { const g = MAT.get(c.id); if (g && !busyGroup(g)) dematerialize(c, g); }
  for (let t = 0; t < sec; t += 6) {
    const dt = Math.min(6, sec - t);
    passOff = t + dt;
    for (const c of list) if (active(c) && c.st !== 'belagerung' && !MAT.has(c.id)) moveAbstract(c, dt);
    encounters(list);
  }
  passOff = 0;
}

function moveAbstract(c, dt) {
  if (c.st === 'jagd' && (!c.route || !c.route.length)) {
    // Auf den letzten Meilen geradewegs auf den Feind zu
    const e = commander(c.hunt);
    if (e && active(e)) {
      const d = Math.hypot(e.x - c.x, e.y - c.y), v = CMD_SPEED * dt;
      if (d > 2 && d < 60) { c.x += ((e.x - c.x) / d) * Math.min(v, d); c.y += ((e.y - c.y) / d) * Math.min(v, d); }
    }
    return;
  }
  if (!c.route || !c.route.length) { c.sea = null; return; }
  let left = dt;
  while (left > 0 && c.route.length) {
    const n = siteById(c.route[0]);
    if (!n) { c.route.shift(); continue; }
    const sea = c.sea && c.sea === c.route[0];
    const v = sea ? CMD_SEA_SPEED : CMD_SPEED;
    const d = Math.hypot(n.x - c.x, n.y - c.y);
    if (d <= v * left) {
      c.x = n.x; c.y = n.y; left -= d / v;
      c.last = c.route.shift();
      c.sea = c.route.length && isSeaLeg(c.host, c.last, c.route[0]) ? c.route[0] : null;
    } else { c.x += ((n.x - c.x) / d) * v * left; c.y += ((n.y - c.y) / d) * v * left; left = 0; }
  }
  if (!c.route.length) cmdArrive(c);
}
// Auf der Fähre ist nur, wer gerade das Seestück seines Weges fährt. (Wird der Weg verworfen, bleibt c.sea womöglich
// stehen; ohne diese Prüfung erschiene der Heerführer nie wieder und könnte auch nicht mehr angegriffen werden.)
function onSea(c) { return !!c.sea && !!c.route && c.route[0] === c.sea; }
function isSeaLeg(h, a, b) { const e = (graph(h).adj.get(a) || []).find((q) => q.to === b); return !!(e && e.sea); }

// Ankunft am Ende des Weges
function cmdArrive(c) {
  const node = c.last || hereNode(c);
  c.route = null; c.sea = null;
  if (c.st === 'zug' && c.tgt) {
    const s = siteById(c.tgt);
    if (s && targetKind(HOSTS[c.host], s)) { beginSiege(c, s); return; }
    c.st = 'werben'; c.tgt = null;
  }
  if (c.st === 'rueckzug') c.st = 'werben';
  if (c.st === 'werben') { c.at = node; c.stay = Math.max(c.stay || 0, G.s.day + 1); (c.seen || (c.seen = {}))[node] = G.s.day; }
}

// ---------------------------------------------------------------- Leibhaftig im Land
// Figuren eines leibhaftigen Heeres: führst du selbst ein Heer (banner.js), stehen bis zu 200 im Feld, damit Schlachten
// Banner gegen Banner in voller Größe ausgefochten werden; sonst 70 (bei schwacher Bildrate 45)
// Mit größerer Schlachtgröße (Optionen) entsprechend mehr; bei schwacher Bildrate weniger
function visCap() {
  const f = G.fpsAvg || 60, own = (G.s && G.s.troops ? G.s.troops.filter((u) => !u.dead).length : 0), k = battleScale();
  if (k > 1) return Math.round(100 * k * (f >= 30 ? 1 : f >= 20 ? 0.6 : 0.4));
  return f >= 40 ? 70 + Math.min(130, own) : f >= 28 ? 70 : 45;
}
function busyGroup(g) { return !!(g.engaged || g.feud || g.tac || g.siege || g.bb || g.bbMarch || (g.foe && g.foe.members && g.foe.members.length)); }
function matPos(c) {
  const W = G.world;
  if (c.at) { const s = siteById(c.at); if (s) return campSpot(s); }
  const q = nearestWalkable(W, Math.floor(c.x), Math.floor(c.y), 10);
  if (!q) return null;
  const pos = { x: q.x + 0.5, y: q.y + 0.5 };
  const n = c.route && c.route.length ? siteById(c.route[0]) : null;
  if (n && landAt(W, pos.x, pos.y) !== n.land) return null;
  return pos;
}
function materialize(list) {
  for (const c of list) {
    const g = MAT.get(c.id);
    if (g) {
      if (!busyGroup(g) && humanDist(g.x, g.y) > MAT_OUT) dematerialize(c, g);
      continue;
    }
    if (!active(c) || c.st === 'belagerung' || onSea(c) || (c.noMat || 0) > clock()) continue;
    if (c.noMatNode) { if (c.route && c.route[0] === c.noMatNode) continue; c.noMatNode = null; }
    if (humanDist(c.x, c.y) > MAT_IN) continue;
    spawnFor(c);
  }
}
function spawnFor(c) {
  const H = HOSTS[c.host], pos = matPos(c);
  if (!pos || c.men < 1) { c.noMat = clock() + 30; return null; }
  const vis = Math.max(6, Math.min(c.men, visCap()));
  const g = spawnGroup(H.army, { pos, scale: vis / 50 });
  if (!g) { c.noMat = clock() + 30; return null; }
  g.cmd = c.id; g.home = { ...pos }; g.wait = rand(0, 2); g.peace = 0;
  c.per = c.men / g.members.length;
  makeLead(g.members[0], c);
  MAT.set(c.id, g);
  c.x = g.x; c.y = g.y;
  rebuildUnits();
  // Einmal am Tag eine Nachricht, wenn ein Heer in deine Nähe kommt
  if ((c.seenBy || -1) < G.s.day && Math.hypot(g.x - G.s.player.x, g.y - G.s.player.y) < MAT_IN) {
    c.seenBy = G.s.day;
    log(`Kundschafter melden: ${cmdName(c)} (${HOSTS[c.host].title}) steht mit ${c.men} Mann ${dirText(G.s.player, g)}. ${statusText(c)}.`, 'info');
  }
  return g;
}
// Der Heerführer selbst reitet mit: besser gerüstet als seine Ritter
function makeLead(m, c) {
  m.name = cmdName(c); m.cmdLead = true;
  m.st.maxHp = Math.round(m.st.maxHp * 2.2); m.hp = m.st.maxHp;
  m.st.def = (m.st.def || 0) + 3;
}
function dematerialize(c, g) {
  c.x = g.x; c.y = g.y;
  MAT.delete(c.id);
  removeGroup(g);
  rebuildUnits();
}
// Stärke, Lage und Weg der Gruppe in den Spielstand übernehmen; false, wenn es die Gruppe nicht mehr gibt
function syncGroup(c, g) {
  if (!G.groups.includes(g) || !g.members.length) {
    // Aufgerieben: Wenige entkommen mit dem Heerführer
    if (!g.cmdGone) beaten(c, null, Math.round(c.men * rand(0.05, 0.15)));
    return false;
  }
  c.x = g.x; c.y = g.y;
  // Gefangen oder verwundet nach einer verlorenen Schlacht: Die Reste ziehen ab und verschwinden außer Sicht
  if (c.st === 'gefangen') return true;
  c.men = Math.max(1, Math.min(MEN_MAX, Math.round(g.members.length * (c.per || 1))));
  // Der Heerführer selbst ist vom Pferd gestürzt: Gewinnt sein Heer, lagert es ein paar Tage, bis er wieder reiten kann;
  // verliert es, gerät er in Gefangenschaft oder wird verwundet vom Feld getragen (beaten)
  if (c.capBy && c.st !== 'gefangen' && !g.members.some((m) => m.cmdLead)) {
    beaten(c, null, Math.round(g.members.length * (c.per || 1)));
    return true;
  }
  if (!c.hurt && c.st !== 'gefangen' && !g.members.some((m) => m.cmdLead)) {
    c.hurt = true;
    const p = G.s.player;
    if (Math.hypot(g.x - p.x, g.y - p.y) < 60) log(`${cmdName(c)} ist verwundet vom Pferd gestürzt! Seine Männer tragen ihn aus dem Getümmel.`, 'gold');
  }
  if (c.hurt && !busyGroup(g) && c.st !== 'gefangen') {
    c.hurt = false;
    c.wounded = G.s.day + randInt(3, 6);
    const m2 = g.members.find((m) => m.mounted) || g.members[0];
    makeLead(m2, c);
    if (c.st === 'zug' || c.st === 'jagd') { c.st = 'werben'; c.tgt = null; c.hunt = null; c.route = null; }
    cmdNews(c, `${cmdName(c)} ist verwundet. Sein Heer lagert, bis er wieder reiten kann.`, 'info', g);
  }
  // Am nächsten Ort des Weges angekommen. Vor dem Ziel eines Feldzugs reicht es, vor der Stadt zu stehen: Den Lagerplatz
  // sucht sich die Belagerung selbst (sonst kann ein Umweg um Mauer oder Fluss das Heer hin und her schicken).
  if (c.route && c.route.length) {
    const n = siteById(c.route[0]);
    // Hängt die Gruppe zu lange an einem Wegstück fest, zieht das Heer dieses Stück gerechnet weiter
    if (c.legNode !== c.route[0]) { c.legNode = c.route[0]; c.legT = clock(); }
    else if (clock() - (c.legT || 0) > 150 && !busyGroup(g)) { c.noMatNode = c.route[0]; dematerialize(c, g); return false; }
    const goal = c.route.length === 1 && c.st === 'zug';
    if (n) {
      if (nearSite(n, g.x, g.y) || (goal && Math.hypot(n.x - g.x, n.y - g.y) < (n.clear || 7) + 22)) {
        c.last = c.route.shift();
        g.path = null; g.wait = Math.min(g.wait || 0, 1);
        if (!c.route.length) cmdArrive(c);
      }
    }
  } else if (c.st === 'zug' && c.tgt) cmdArrive(c);
  return true;
}
// Wohin die Gruppe als Nächstes zieht (units.js, chooseDest)
export function cmdDest(g) {
  const c = heer()[g.cmd];
  if (!c) return null;
  if (c.st === 'jagd') {
    const e = commander(c.hunt), eg = e && MAT.get(e.id);
    if (eg) return { x: eg.x, y: eg.y };
    if ((!c.route || !c.route.length) && e) return { x: e.x, y: e.y };
  }
  if (c.route && c.route.length) { const n = siteById(c.route[0]); if (n) return approach(n, g); }
  return null;
}
// Der Fußweg zum nächsten Ort ist viel länger als die Luftlinie (der Ort liegt jenseits eines Flusses, die Brücke ist weit):
// Dieses Stück zieht das Heer nur gerechnet und steht erst am Ort wieder leibhaftig im Land. Sonst liefe es außer Sicht,
// käme gerechnet näher, erschiene wieder und nähme erneut den Umweg.
export function cmdPathCheck(g, dest) {
  const c = heer()[g.cmd];
  if (!c || !g.path || !c.route || !c.route.length || busyGroup(g)) return;
  let l = 0, x = g.x, y = g.y;
  for (const q of g.path) { l += Math.hypot(q.x - x, q.y - y); x = q.x; y = q.y; }
  if (l > 60 && l > Math.hypot(dest.x - g.x, dest.y - g.y) * 2.5) { c.noMatNode = c.route[0]; dematerialize(c, g); }
}
// Kein Weg für die Gruppe: dann zieht das Heer eine Weile nur gerechnet weiter
export function cmdNoPath(g) {
  const c = heer()[g.cmd];
  if (!c) return;
  c.noPath = (c.noPath || 0) + 1;
  if (c.noPath >= 3 && !busyGroup(g)) { c.noPath = 0; c.noMat = clock() + 90; dematerialize(c, g); }
}

// ---------------------------------------------------------------- Begegnungen
function encounters(list) {
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!active(a)) continue;
    for (let j = i + 1; j < list.length; j++) {
      const b = list[j];
      if (!active(b) || !cmdHostile(a, b)) continue;
      if (Math.abs(a.x - b.x) > BATTLE_R || Math.abs(a.y - b.y) > BATTLE_R || Math.hypot(a.x - b.x, a.y - b.y) > BATTLE_R) continue;
      // Vor deinen Augen wird es eine echte Schlacht (units.js/tactics.js)
      if (MAT.has(a.id) || MAT.has(b.id) || humanDist((a.x + b.x) / 2, (a.y + b.y) / 2) < MAT_OUT) continue;
      if ((a.peace || 0) > clock() || (b.peace || 0) > clock() || onSea(a) || onSea(b)) continue;
      fieldBattle(a, b);
    }
  }
  // Eine gerechnete Belagerung in der Nähe eines Menschen wird zur echten
  for (const c of list) {
    if (c.st !== 'belagerung' || MAT.has(c.id) || G.siege || G.battle) continue;
    const s = siteById(c.tgt);
    if (s && humanDist(s.x, s.y) < 90) realSiege(c, s);
  }
}
function placeName(x, y) {
  let best = null, bd = Infinity;
  for (const s of G.world.sites) { if (CMD_REMOTE[s.type]) continue; const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  return best ? best.name : 'unbekanntem Ort';
}
// Feldschlacht fern von allen Menschen: Mannstärke, Güte der Truppe und Kriegsglück
function fieldBattle(a, b) {
  // Der Schwächere weicht aus, wenn er rechnet (Blau) oder sich und die Seinen schonen will (Grün)
  if (evades(a, b) || evades(b, a)) return;
  const wa = cmdWesen(a.id), wb = cmdWesen(b.id);
  const fx = (c, w) => (1 + (wesenWert(w, 'zucht') - 0.5) * 0.1) * (1 + omenFuer(w) * 0.08);
  const st = (c, w) => c.men * (HOSTS[c.host].qual || 1) * rand(0.8, 1.25) * (c.st === 'belagerung' ? 0.9 : 1) * fx(c, w);
  const sa = st(a, wa), sb = st(b, wb);
  const win = sa >= sb ? a : b, lose = win === a ? b : a;
  const ww = win === a ? wa : wb, wl = win === a ? wb : wa;
  const ratio = Math.min(sa, sb) / Math.max(sa, sb, 1);
  // Rot kämpft bis zuletzt und blutet dafür, Blau löst sich geordnet
  const lw = Math.round(win.men * rand(0.06, 0.16) * (0.5 + ratio) * (1 + wesenAnteil(ww, 'rot') * 0.15));
  const ll = Math.round(lose.men * rand(0.45, 0.7) * (1 + wesenAnteil(wl, 'rot') * 0.2 - wesenAnteil(wl, 'blau') * 0.35));
  win.men = Math.max(1, win.men - lw); lose.men = Math.max(0, lose.men - ll);
  const at = placeName((a.x + b.x) / 2, (a.y + b.y) / 2);
  cmdNews(win, `Feldschlacht bei ${at}: ${cmdName(win)} schlägt ${cmdName(lose, 'acc')}. ${win.men} Mann behaupten das Feld, ${ll} Mann von ${cmdName(lose, 'dat')} sind gefallen oder versprengt.`, 'info', win);
  battleMorale(win, lose);
  won(win);
  cmdBeute(win.host, ll * 1.5 + 20);
  beaten(lose, win, lose.men);
}
// Ausweichen vor der Feldschlacht: nur wer klar unterlegen ist, und nur einmal, bis der Friede abläuft
function evades(c, e) {
  if (c.st === 'jagd' && c.hunt === e.id) return false;
  const w = cmdWesen(c.id);
  const k = wesenAnteil(w, 'blau') * 0.55 + wesenAnteil(w, 'gruen') * 0.6 - wesenAnteil(w, 'rot') * 0.3;
  if (k <= 0 || c.men >= e.men * 0.8 || Math.random() >= k) return false;
  const besiege = c.st === 'belagerung', s = besiege && siteById(c.tgt);
  c.peace = clock() + 20; c.tgt = null; c.hunt = null;
  const home = nearestOwn(c, true);
  c.st = 'rueckzug';
  if (!home || !setRoute(c, home.id)) { c.st = 'werben'; c.route = null; }
  cmdNews(c, `${cmdName(c)} weicht ${cmdName(e, 'dat')} aus${s ? ` und hebt die Belagerung von ${s.name} auf` : ''} (${c.men} gegen ${e.men} Mann).`, 'info', c);
  return true;
}
// Kriegsglück der Seiten (nur in den Kriegen um England und die Normandie)
function battleMorale(win, lose) {
  const H = HOSTS[win.host];
  if (!H.th || HOSTS[lose.host].th !== H.th) return;
  const w = war(), foe = enemySide(H);
  w.morale[H.side] = (w.morale[H.side] || 0) + 12;
  w.morale[foe] = (w.morale[foe] || 0) - 8;
}
function won(c) {
  c.wins = (c.wins || 0) + 1;
  c.peace = clock() + 20;
  if (c.st === 'jagd') { c.st = 'werben'; c.hunt = null; c.route = null; }
}
// Geschlagen: zieht heim zum nächsten eigenen Ort, manchmal gerät der Heerführer in Gefangenschaft
function beaten(c, by, men) {
  c.losses = (c.losses || 0) + 1;
  c.men = Math.max(0, men);
  c.tgt = null; c.hunt = null; c.peace = clock() + 60;
  // Hat ein Mensch den Heerführer selbst vom Pferd geholt, ist er dessen Gefangener (gefangen.js)
  const human = c.capBy || null;
  const cw = cmdWesen(c.id);
  if (human || c.hurt || c.men < 12 || Math.random() < 0.15 + wesenAnteil(cw, 'rot') * 0.1 - wesenAnteil(cw, 'blau') * 0.05) {
    const home = MAT.has(c.id) && nearestOwn(c, true);
    c.st = 'gefangen'; c.until = G.s.day + randInt(12, 20); c.why = human ? 'gefangen' : c.hurt || (c.men < 12 && Math.random() < 0.5) ? 'verwundet' : 'gefangen'; c.route = null; c.men = 0;
    c.hurt = false; c.capBy = null;
    // Wer ihn hält und wo (bis seine Partei das Lösegeld zahlt; einen Menschen fragt sie erst, gefangen.js)
    if (c.why === 'gefangen') {
      c.captor = human || (by ? `h:${by.host}` : null);
      c.heldAt = c.captor && G.cmdPrison ? G.cmdPrison(c, c.captor) : null;
      c.since = G.s.day; c.offer = 0;
      if (human) c.until = 1e9;
      if (c.captor && G.cmdCaptured) G.cmdCaptured(c, c.captor);
    }
    // Steht das Heer vor dir, ziehen die Reste heim (ohne Weg bleiben sie stehen, bis du fort bist)
    if (home) { const P = paths(c.host, hereNode(c)); c.route = routeFrom(P, hereNode(c), home.id); }
    cmdNews(c, c.why === 'gefangen' ? `${cmdName(c)} ist ${human ? (human === 'spieler' || (G.mp && human === `p:${G.mp.seat}`) ? 'in deine Gefangenschaft' : 'in die Gefangenschaft eines fremden Ritters') : by ? `in die Gefangenschaft von ${cmdName(by, 'dat')}` : 'in Gefangenschaft'} geraten. Bis das Lösegeld gezahlt ist, führt er kein Heer.` : `${cmdName(c)} ist schwer verwundet und führt vorerst kein Heer.`, 'info', c);
    return;
  }
  c.st = 'rueckzug';
  const home = nearestOwn(c, true);
  if (!home || !setRoute(c, home.id)) { c.st = 'werben'; c.route = null; }
}
function nearestOwn(c, notHere = false) {
  const H = HOSTS[c.host], P = paths(c.host, hereNode(c));
  let best = null, bd = Infinity;
  for (const s of graph(c.host).nodes) {
    if (!recruitRate(H, s) || (notHere && Math.hypot(s.x - c.x, s.y - c.y) < 12)) continue;
    const d = P.dist.get(s.id) ?? Infinity;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

// Hilfe aus units.js/tactics.js: Eine echte Schlacht ist entschieden (Sieger behauptet das Feld, Verlierer zieht ab)
G.onArmyBattle = (wg, lg, removed) => {
  const w = wg && wg.cmd && heer()[wg.cmd], l = lg && lg.cmd && heer()[lg.cmd];
  if (w) won(w);
  if (l) {
    const g = MAT.get(l.id);
    if (removed && g) { g.cmdGone = true; MAT.delete(l.id); }
    const men = removed ? Math.round(l.men * rand(0.1, 0.25)) : g ? Math.round(g.members.length * (l.per || 1)) : l.men;
    if (w) cmdNews(w, `Feldschlacht bei ${placeName(lg.x, lg.y)}: ${cmdName(w)} schlägt ${cmdName(l, 'acc')}.`, 'info', w);
    beaten(l, w, men);
  } else if (w && lg) cmdNews(w, `${cmdName(w)} hat bei ${placeName(lg.x, lg.y)} ${GROUP_TYPES[lg.type] ? GROUP_TYPES[lg.type].acc : 'den Feind'} geschlagen.`, 'info', w);
};
// Gefangenschaft (gefangen.js): Ein Heerführer wechselt in die Hand eines anderen (Lösegeld, Befreiung) oder kommt frei.
// text: true = die übliche Nachricht (Lösegeld oder genesen), ein Text = diese Nachricht, null = keine
export function holdCommander(c, by, site) {
  c.st = 'gefangen'; c.why = 'gefangen'; c.captor = by; c.heldAt = site ? site.id : c.heldAt || c.home; c.since = G.s.day; c.offer = 0;
  c.until = by && (by === 'spieler' || by.startsWith('p:')) ? 1e9 : G.s.day + randInt(12, 20);
  c.men = 0; c.route = null; c.tgt = null; c.hunt = null;
}
export function freeCommander(c, text) {
  const H = HOSTS[c.host];
  const home = siteById(c.home), s = home && recruitRate(H, home) ? home : pick(graph(c.host).nodes.filter((q) => recruitRate(H, q))) || home;
  if (!s) return false;
  const why = c.why;
  c.st = 'werben'; c.men = randInt(20, 35); c.at = s.id; c.x = s.x; c.y = s.y; c.route = null; c.stay = G.s.day + 2; c.until = 0;
  c.captor = null; c.heldAt = null; c.offer = 0; c.capBy = null; c.why = null;
  if (text === true) cmdNews(c, `${cmdName(c)} ist ${why === 'gefangen' ? 'gegen Lösegeld frei' : 'genesen'} und sammelt in ${s.name} wieder Männer.`, 'info', s);
  else if (text) cmdNews(c, `${text} ${cmdName(c)} sammelt in ${s.name} wieder Männer.`, 'info', s);
  return true;
}
// Heerfolge eines Menschen (war.js): Söldner stoßen zu den Heerführern einer Partei, am meisten zum schwächsten
export function reinforceHost(hostId, men) {
  const list = commanders().filter((c) => c.host === hostId && c.st !== 'gefangen').sort((a, b) => a.men - b.men);
  let rest = Math.max(0, Math.min(80, men | 0));
  for (const c of list) {
    if (rest <= 0) break;
    const add = Math.min(rest, MEN_MAX - c.men, Math.ceil(men / Math.max(1, list.length)) + 10);
    if (add <= 0) continue;
    c.men += add; rest -= add;
    const g = MAT.get(c.id);
    if (g) syncGroup(c, g);
  }
  return men - rest;
}
G.cmdReinforce = reinforceHost;
export function cmdOfGroup(g) { return g && g.cmd ? heer()[g.cmd] || null : null; }
G.cmdNameOf = cmdName;

// ---------------------------------------------------------------- Belagerung
// Was ein Heer an einem Ort tun kann: 'seat' (Grafschaftsburg einnehmen), 'pluender' (Stadt oder Burg plündern), null
export function targetKind(H, s) {
  if (!s || isHomeBase(s) || s.mpHome || s.type === 'spieler' || CMD_REMOTE[s.type]) return null;
  if ((G.s.sacked && (G.s.sacked[s.id] || 0) > G.s.day)) return null;
  const foes = enemyFactions(H);
  if (SHIRES[s.id] && s.type === 'burg') {
    const thR = Object.keys(THEATERS).find((t) => THEATERS[t].realms.includes(s.realm));
    if (H.th && thR === H.th) return sideOfSeat(H.th, s) === enemySide(H) ? 'seat' : null;
    const o = shireOwner(s.id);
    if (!FACTIONS[o] || !foes.includes(o)) return null;
    return thR || (H.plunder || []).includes(s.realm) ? 'pluender' : 'seat';
  }
  if (!RAID_TYPES[s.type] || isHeld(s) || !foes.includes(s.faction)) return null;
  return 'pluender';
}
function busyTargets() { return new Set(commanders().filter((c) => (c.st === 'zug' || c.st === 'belagerung') && c.tgt).map((c) => c.tgt)); }
function pickTarget(c) {
  const H = HOSTS[c.host], from = hereNode(c), P = paths(c.host, from), busy = busyTargets();
  const raider = LEADER[c.id].trait === 'raeuber';
  const cand = [];
  for (const s of graph(c.host).nodes) {
    if (busy.has(s.id) || (G.siege && G.siege.site === s)) continue;
    const kind = targetKind(H, s);
    const d = P.dist.get(s.id);
    if (!kind || d === undefined) continue;
    cand.push({ s, kind, sc: d * (kind === 'seat' ? (raider ? 1.3 : 1) : raider ? 0.8 : 1.7) });
  }
  if (!cand.length) return null;
  cand.sort((a, b) => a.sc - b.sc);
  const t = pick(cand.slice(0, 3));
  return { s: t.s, kind: t.kind, route: routeFrom(P, from, t.s.id) };
}
function beginSiege(c, s) {
  // Eine Belagerung dauert: Bis Hunger, Bliden oder Stollen sie entscheiden, hat die Gegenseite Zeit für den Entsatz
  // Blau hungert aus und wartet länger, Rot will es schnell entscheiden
  const sw = cmdWesen(c.id);
  c.st = 'belagerung'; c.tgt = s.id; c.at = null;
  c.until = G.s.day + Math.max(4, randInt(6, 12) + Math.round(wesenAnteil(sw, 'blau') * 6 - wesenAnteil(sw, 'rot') * 3));
  const g = MAT.get(c.id);
  if ((g || humanDist(s.x, s.y) < 90) && !G.siege && !G.battle && realSiege(c, s)) return;
  if (g) dematerialize(c, g);
  c.x = s.x + rand(-4, 4); c.y = s.y + rand(-4, 4);
  const mine = isHeld(s);
  cmdNews(c, `${cmdName(c)} belagert ${s.name}${SHIRES[s.id] ? ` (${shireName(s.id)})` : ''} mit ${c.men} Mann.`, mine ? 'bad' : 'info', s, mine);
}
// Vor deinen Augen: echte Belagerung mit Lager, Trebuchet und Sturm (siege.js)
function realSiege(c, s) {
  const H = HOSTS[c.host], g = MAT.get(c.id);
  if (g) { if (busyGroup(g)) return false; g.cmdGone = true; dematerialize(c, g); }
  const vis = Math.max(10, Math.min(c.men, visCap()));
  if (!startSiege(s, H.army, vis / 50)) return false;
  const army = G.siege.army;
  army.cmd = c.id;
  makeLead(army.members[0], c);
  c.per = c.men / army.members.length;
  G.siege.cmd = c.id;
  if (targetKind(H, s) === 'pluender') G.siege.noTake = true;
  MAT.set(c.id, army);
  c.st = 'belagerung'; c.tgt = s.id;
  log(`${cmdName(c)} führt das Heer vor ${s.name} (${c.men} Mann).`, 'bad');
  return true;
}
// siege.js: Eine echte Belagerung eines Heerführers ist zu Ende
export function cmdSiegeOver(sg, how, quiet = false) {
  const c = heer()[sg.cmd];
  if (!c) return;
  const army = sg.army, alive = army && G.groups.includes(army);
  c.men = Math.max(0, Math.round((alive ? army.members.length : 0) * (c.per || 1)));
  if (alive) { c.x = army.x; c.y = army.y; }
  // Fern von dir ausgewürfelt: Die Gruppe verschwindet, die Verluste werden geschätzt
  if (quiet || !alive) {
    if (quiet && alive) c.men = Math.round(c.men * (how === 'gefallen' ? rand(0.75, 0.9) : rand(0.5, 0.7)));
    if (army) army.cmdGone = true;
    MAT.delete(c.id);
  } else { army.siege = false; army.siegeDone = false; army.feud = null; army.path = null; army.wait = rand(2, 5); }
  const s = sg.site;
  if (how === 'gefallen') {
    c.wins = (c.wins || 0) + 1;
    if (sg.noTake || !SHIRES[s.id]) sack(s, c, true);
    c.st = 'werben'; c.tgt = null; c.stay = G.s.day + 1;
    c.at = s.faction === HOSTS[c.host].faction ? s.id : null;
    if (!c.at) { const o = nearestOwn(c); if (o) setRoute(c, o.id); }
  } else beaten(c, null, c.men);
}
// siege.js: Du entfernst dich von einer Belagerung, die dich nichts angeht: Der Heerführer belagert gerechnet weiter
G.cmdSiegeHandback = (sg) => {
  const c = heer()[sg.cmd];
  if (!c) return false;
  const army = sg.army, ok = army && G.groups.includes(army);
  c.men = Math.max(1, Math.round((ok ? army.members.length : 0) * (c.per || 1)));
  if (ok) { c.x = army.x; c.y = army.y; army.cmdGone = true; MAT.delete(c.id); removeGroup(army); }
  c.st = 'belagerung'; c.tgt = sg.site.id; c.at = null;
  c.until = Math.max(c.until || 0, G.s.day + randInt(2, 6));
  return true;
};
// siege.js: Entsatz für eine Burg vor deinen Augen: ein feindlicher Heerführer, der den Belagerer stellen will und
// vor der Burg angekommen ist (vis: seine Stärke im Maßstab der sichtbaren Männer)
G.cmdReliefNear = (sg) => {
  const c = heer()[sg.cmd];
  if (!c) return null;
  const s = sg.site;
  for (const e of commanders()) {
    if (!active(e) || e.st !== 'jagd' || e.hunt !== c.id || !cmdHostile(c, e)) continue;
    if (Math.hypot(e.x - s.x, e.y - s.y) > 30 * MAP_S) continue;
    return { c: e, vis: e.men / (c.per || 1), name: cmdName(e), q: HOSTS[e.host].qual || 1 };
  }
  return null;
};
G.cmdReliefDone = (e, win, lossFrac) => {
  e.men = Math.max(0, Math.round(e.men * (1 - Math.min(0.9, Math.max(0, lossFrac)))));
  if (win) won(e); else beaten(e, null, e.men);
};
// siege.js: nach dem Laden gehört das Heer vor der Burg wieder seinem Heerführer
G.cmdAdoptArmy = (cid, army, s) => {
  const c = heer()[cid];
  if (!c || !army.members.length) return false;
  army.cmd = c.id;
  makeLead(army.members[0], c);
  c.per = Math.max(1, c.men) / army.members.length;
  MAT.set(c.id, army);
  c.st = 'belagerung'; c.tgt = s.id;
  return true;
};
// Gerechnete Belagerung: nach ein, zwei Wochen fällt die Entscheidung
function resolveSiege(c) {
  const H = HOSTS[c.host], s = siteById(c.tgt);
  const kind = s && targetKind(H, s);
  if (!kind) { c.st = 'werben'; c.tgt = null; return; }
  const cw = cmdWesen(c.id);
  // Blau baut Werke und plant, Rot stürmt mit Wucht, aber blutiger
  const A = c.men * (H.qual || 1) * (1 + wesenAnteil(cw, 'blau') * 0.15 + wesenAnteil(cw, 'rot') * 0.05) * rand(0.85, 1.15);
  let D;
  if (isHeld(s)) D = holdingDefense(holdingOf(s)) * 1.25;
  else if (SHIRES[s.id]) {
    // Grafschaftsburg: Mauern und Besatzung, im Krieg dazu ein Teil der Stärke der Seite, die sie hält
    D = (s.castleLevel >= 3 ? 125 : 100);
    if (H.th && kind === 'seat') D += sideStrength(H.th, enemySide(H)) * 0.3;
    // Außerhalb der beiden großen Kriege hält eine starke Besatzung die Burg (die Herren in Irland, die Burgvögte im Reich)
    else D += 35;
  } else D = s.cityWall ? 90 : s.type === 'burg' ? 80 : s.palisade ? 60 : 40;
  D *= rand(0.85, 1.15);
  // Grün bietet freien Abzug an: Mancher Burgvogt übergibt, ehe Blut fließt
  const dw = defenderWesen(s);
  const terms = !isHeld(s) && Math.random() < wesenAnteil(cw, 'gruen') * 0.35 * (0.5 + wesenWert(dw, 'nachgiebig'));
  const ok = terms || Math.random() < Math.max(0.12, Math.min(0.85, 0.45 + ((A - D) / (A + D)) * 0.9));
  const lost = Math.round(c.men * (terms ? rand(0.02, 0.06) : (ok ? rand(0.1, 0.22) : rand(0.25, 0.45)) * (1 + wesenAnteil(cw, 'rot') * 0.3)));
  c.men = Math.max(1, c.men - lost);
  const w = war();
  if (ok) {
    c.wins = (c.wins || 0) + 1;
    if (H.th && kind === 'seat') {
      const foe = enemySide(H);
      w.morale[H.side] = (w.morale[H.side] || 0) + 8; w.morale[foe] = (w.morale[foe] || 0) - 5;
    }
    if (terms) cmdNews(c, `Die Besatzung von ${s.name} übergibt ${cmdName(c, 'dat')} gegen freien Abzug.`, 'info', s);
    if (kind === 'seat') takeSeat(s, H.faction, terms ? `${s.name} hat sich ${cmdName(c, 'dat')} ergeben` : `${cmdName(c)} hat ${s.name} gestürmt`);
    else sack(s, c, false);
    // Beute und Brandschatzung füllen die Kronkasse (lehen.js)
    cmdBeute(c.host, (kind === 'seat' ? 120 : 50) * (terms ? 0.6 : 1));
    c.st = 'werben'; c.tgt = null; c.stay = G.s.day + 1;
    c.at = s.faction === H.faction ? s.id : null;
    if (!c.at) { const o = nearestOwn(c); if (!o || !setRoute(c, o.id)) c.at = null; }
  } else {
    if (H.th && kind === 'seat') { const foe = enemySide(H); w.morale[H.side] = (w.morale[H.side] || 0) - 6; w.morale[foe] = (w.morale[foe] || 0) + 4; }
    cmdNews(c, `Vor ${s.name} ist ${cmdName(c)} gescheitert und zieht mit ${c.men} Mann ab.`, isHeld(s) ? 'good' : 'info', s, isHeld(s));
    c.st = 'rueckzug'; c.tgt = null;
    const o = nearestOwn(c, true);
    if (!o || !setRoute(c, o.id)) c.st = 'werben';
  }
}
// Geplündert: Häuser brennen, die Vorräte der Stadt sind zur Hälfte fort; für eine Weile kein Ziel mehr
function sack(s, c, real) {
  (G.s.sacked || (G.s.sacked = {}))[s.id] = G.s.day + 25;
  if (!real) {
    for (const b of siteBuildings(s.id)) if (Math.random() < 0.35) damageBuilding(b, rand(0.15, 0.45));
    const town = G.s.towns && G.s.towns[s.id];
    if (town) for (const g of Object.keys(town.stock)) town.stock[g] = Math.floor(town.stock[g] * 0.5);
    const pd = G.s.pendingDead || (G.s.pendingDead = {});
    if (s.cemetery) pd[s.id] = (pd[s.id] || 0) + randInt(3, 9);
  }
  cmdNews(c, `${cmdName(c)} hat ${s.name} geplündert.`, 'info', s);
}

// ---------------------------------------------------------------- Jeden Tag
function recruitRate(H, s) {
  const r = CMD_RECRUIT[s.type];
  if (!r || !H.home.includes(s.realm)) return 0;
  if (s.faction === H.faction) return 1;
  // In den Städten und Märkten der Gilde lassen sich Söldner anwerben
  if (s.faction === 'gilde' && (s.type === 'stadt' || s.type === 'markt')) return 0.5;
  return 0;
}
export function dailyCommanders() {
  if (!G.s || cmdIsGuest()) return;
  if (!G.s.heer) initCommanders();
  const list = Object.values(G.s.heer);
  for (const c of list) {
    const H = HOSTS[c.host];
    if (!H) continue;
    if (c.st === 'gefangen') {
      if (G.s.day < c.until) continue;
      if (!freeCommander(c, true)) c.until = G.s.day + 1;
      continue;
    }
    // Männer anwerben: am Ort voll, unterwegs ein paar Freiwillige. Handgeld und Sold zahlt die Krone (lehen.js):
    // Ist ihre Kasse leer, wirbt niemand
    const here = c.at && siteById(c.at), K = cmdKrone(c.host), pleite = !!(K && K.pleite);
    if (here && c.st === 'werben') {
      const k = recruitRate(H, here);
      if (k && !pleite) {
        const r = CMD_RECRUIT[here.type];
        let add = Math.min(MEN_MAX - c.men, Math.round(randInt(r[0], r[1]) * k * (H.rec || 1)));
        if (K) { add = Math.max(0, Math.min(add, Math.floor(K.gold / CMD_HANDGELD))); K.gold -= add * CMD_HANDGELD; }
        c.men += add;
      }
    // Freiwillige nur, solange der Sold die Kasse nicht auffrisst (sonst wuchsen die Heere, bis sie leer war: im
    // Langzeitlauf standen Venedig und Norwegen 50 Jahre lang mit leerer Kasse da)
    } else if (c.st !== 'belagerung' && !pleite && (!K || (K.sold || 0) < (K.inc || 0) * 0.85)) c.men = Math.min(MEN_MAX, c.men + randInt(0, 2));
    // Eine volle Kronkasse kauft Söldner, wo immer der Heerführer steht (bis zu seiner Wunschstärke)
    if (K && !pleite && c.st !== 'gefangen' && c.men < (c.want || 120) && K.gold > Math.max(800, (K.inc || 50) * 25)) {
      const n = Math.min((c.want || 120) - c.men, MEN_MAX - c.men, randInt(6, 14));
      c.men += n; K.gold -= n * CMD_SOELDNER;
    }
    cmdVersorgung(c, H, here);
    const g = MAT.get(c.id);
    if (g) c.per = c.men / Math.max(1, g.members.length);
    if (c.st === 'belagerung') { if (!(G.siege && G.siege.cmd === c.id) && G.s.day >= c.until) resolveSiege(c); continue; }
    if (c.st === 'zug') { const s = siteById(c.tgt); if (!s || !targetKind(H, s)) { c.st = 'werben'; c.tgt = null; c.route = null; } continue; }
    if (c.st === 'jagd') {
      const e = commander(c.hunt);
      if (!e || !active(e) || G.s.day >= c.until || onSea(e)) { c.st = 'werben'; c.hunt = null; c.route = null; continue; }
      const en = hereNodeAt(c.host, e.x, e.y);
      if (en) setRoute(c, en);
      continue;
    }
    if (c.st === 'rueckzug') { if (!c.route || !c.route.length) c.st = 'werben'; continue; }
    plan(c);
  }
}
// Kasse der Krone (lehen.js kroneKasse; nur gelesen und beim Werben belastet)
const CMD_HANDGELD = 1, CMD_SOELDNER = 6;
function cmdBeute(h, g) { const K = cmdKrone(h); if (K) K.gold += Math.round(g * rand(0.7, 1.3)); }
function cmdKrone(h) { return (G.s.lehen && G.s.lehen.krone && G.s.lehen.krone[h]) || null; }
// Versorgung im Feld: Auf einem Zug, vor einer Burg oder auf der Jagd gehen jeden Tag ein paar Leute an Hunger,
// Krankheit und Fahnenflucht verloren, in fremdem Land und im Winter mehr. Räuberische Heerführer leben vom Land.
function cmdVersorgung(c, H, here) {
  if (c.st !== 'zug' && c.st !== 'belagerung' && c.st !== 'jagd') { c.feldTage = 0; return; }
  c.feldTage = (c.feldTage || 0) + 1;
  const ort = siteById(c.tgt) || here, fremd = !!ort && !H.home.includes(ort.realm);
  const winter = Math.floor((G.s.day - 1) / DAYS_PER_SEASON) % 4 === 3;
  let q = (fremd ? 0.012 : 0.004) + (c.st === 'belagerung' ? 0.006 : 0) + (winter ? 0.01 : 0) + Math.max(0, c.feldTage - 20) * 0.0005;
  if (LEADER[c.id] && LEADER[c.id].trait === 'raeuber') q *= 0.5;
  const loss = Math.floor(c.men * q + Math.random());
  if (loss > 0) c.men = Math.max(1, c.men - loss);
}
function hereNodeAt(h, x, y) {
  let best = null, bd = Infinity;
  for (const s of graph(h).nodes) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
  return best ? best.id : null;
}
// Was ein Heerführer als Nächstes tut, der gerade wirbt
function plan(c) {
  if (c.route && c.route.length) return;
  const H = HOSTS[c.host], tr = TRAITS[LEADER[c.id].trait];
  if (G.s.day < 3) return;
  const hurt = (c.wounded || 0) > G.s.day;
  // Feinde, die auf einem Weg dieser Partei zu erreichen sind
  const P0 = paths(c.host, hereNode(c));
  const reach = (e) => { const n = siteById(hereNodeAt(c.host, e.x, e.y)); return !!n && P0.dist.has(n.id) && Math.hypot(n.x - e.x, n.y - e.y) < 50 * MAP_S; };
  const foes = commanders().filter((e) => active(e) && cmdHostile(c, e) && !onSea(e) && reach(e));
  const dist = (e) => Math.hypot(e.x - c.x, e.y - c.y);
  // Entsatz: Ein Feind belagert einen Ort der eigenen Seite in der Nähe
  const chasing = (e) => commanders().filter((o) => o.host === c.host && o.st === 'jagd' && o.hunt === e.id).length;
  // Wesen: Wer viel Übermacht braucht, eilt nur stark zu Hilfe; Grün schützt die Seinen trotzdem gern
  const cw = cmdWesen(c.id), need = cmdNeed(c), forsch = cmdForsch(c);
  const reliefK = Math.max(0.55, Math.min(1.2, 0.4 + need * 0.3 - (wesenWert(cw, 'schutz') - 1) * 0.1));
  const relief = foes.filter((e) => e.st === 'belagerung' && dist(e) < 260 * MAP_S && c.men >= e.men * reliefK && chasing(e) < 2).sort((a, b) => dist(a) - dist(b))[0];
  if (relief && c.men >= 50 && !hurt) { hunt(c, relief, 'eilt'); return; }
  // Rot und ein gutes Omen lassen früher losziehen, Grün sammelt länger
  const wantK = Math.max(0.75, Math.min(1.15, 1 - wesenAnteil(cw, 'rot') * 0.2 - Math.max(0, omenFuer(cw)) * 0.15 + wesenAnteil(cw, 'gruen') * 0.1));
  if (c.men >= c.want * wantK && !hurt) {
    // Einen schwächeren Feind in der Nähe stellen
    const huntK = tr.hunt * Math.pow(1 / need, 0.35);
    const prey = foes.filter((e) => dist(e) < 220 * MAP_S && e.men <= c.men * huntK && chasing(e) < 1).sort((a, b) => dist(a) - dist(b))[0];
    if (prey && Math.random() < Math.max(0.15, Math.min(1, 0.25 + forsch * 0.7 + omenFuer(cw) * 0.2))) { hunt(c, prey, 'zieht'); return; }
    const camp = commanders().filter((o) => o.host === c.host && (o.st === 'zug' || o.st === 'belagerung')).length;
    const zahm = wesenAnteil(cw, 'gruen') >= 0.5;
    if (camp < (zahm ? 1 : 2) && (!zahm || Math.random() < 0.5)) {
      const t = pickTarget(c);
      if (t && t.route) {
        c.st = 'zug'; c.tgt = t.s.id; assignRoute(c, hereNode(c), t.route);
        const mine = isHeld(t.s);
        const days = Math.max(1, Math.round(routeLen(c) / 85));
        cmdNews(c, `${cmdName(c)} zieht mit ${c.men} Mann gegen ${t.s.name}${SHIRES[t.s.id] ? ` (${shireName(t.s.id)})` : ''}${t.kind === 'pluender' ? ', um zu plündern' : ''}. Ankunft in etwa ${days} ${days === 1 ? 'Tag' : 'Tagen'}.`, mine ? 'bad' : 'info', t.s, mine);
        return;
      }
    }
  }
  // Weiterziehen und anwerben: Der Heerführer bleibt ein, zwei Tage an einem Ort und zieht dann zum nächsten
  if (c.at && (c.stay || 0) > G.s.day) return;
  const P = paths(c.host, hereNode(c));
  const cand = graph(c.host).nodes.filter((s) => recruitRate(H, s) && s.id !== c.at && (P.dist.get(s.id) ?? Infinity) < 260 * MAP_S && G.s.day - ((c.seen || {})[s.id] ?? -99) > 5);
  if (!cand.length) { c.stay = G.s.day + 1; return; }
  cand.sort((a, b) => P.dist.get(a.id) / (CMD_RECRUIT[a.type][1] * recruitRate(H, a)) - P.dist.get(b.id) / (CMD_RECRUIT[b.type][1] * recruitRate(H, b)));
  const s = pick(cand.slice(0, 3));
  const from = hereNode(c), r = routeFrom(P, from, s.id);
  if (r) { assignRoute(c, from, r); c.stay = 0; }
}
function hunt(c, e, verb) {
  const en = hereNodeAt(c.host, e.x, e.y);
  if (!en || !setRoute(c, en)) return;
  c.st = 'jagd'; c.hunt = e.id; c.until = G.s.day + 4;
  cmdNews(c, `${cmdName(c)} ${verb} mit ${c.men} Mann ${e.st === 'belagerung' ? `${siteById(e.tgt) ? siteById(e.tgt).name : 'der Burg'} zu Hilfe und stellt` : 'gegen'} ${cmdName(e, 'acc')} (${e.men} Mann).`, 'info', c);
}
function routeLen(c) {
  let l = 0, x = c.x, y = c.y;
  for (const id of c.route || []) { const s = siteById(id); if (!s) continue; l += Math.hypot(s.x - x, s.y - y); x = s.x; y = s.y; }
  return l;
}

// ---------------------------------------------------------------- Nachrichten und Anzeige
// Alles kommt in die Kriegsnachrichten; laut wird es, wenn es in deiner Nähe geschieht oder dich betrifft
function cmdNews(c, text, kind = 'info', at = null, force = false) {
  const p = G.s.player;
  const near = force || (at ? Math.hypot(at.x - p.x, at.y - p.y) < 200 * MAP_S : false);
  warLog(`Kriegsnachricht: ${text}`, kind, near);
}
export function statusText(c) {
  const s = (id) => { const q = id && siteById(id); return q ? q.name : ''; };
  switch (c.st) {
    case 'werben': return c.route && c.route.length ? `Zieht nach ${s(c.route[c.route.length - 1])} und wirbt unterwegs Männer an` : c.at ? `Wirbt in ${s(c.at)} Männer an` : 'Wirbt Männer an';
    case 'zug': return `Zieht gegen ${s(c.tgt)}`;
    case 'belagerung': return `Belagert ${s(c.tgt)}`;
    case 'jagd': { const e = commander(c.hunt); return e ? `Stellt ${cmdName(e, 'acc')}` : 'Sucht den Feind'; }
    case 'rueckzug': return 'Geschlagen auf dem Rückzug';
    case 'gefangen': return `${c.why === 'verwundet' ? 'Verwundet' : 'In Gefangenschaft'} bis etwa Tag ${c.until}`;
    default: return '';
  }
}
// Für die Karte: Lage, Farbe und Ziel jedes Heerführers
export function commanderMarks() {
  return commanders().filter(active).map((c) => {
    const H = HOSTS[c.host], g = MAT.get(c.id);
    const x = g ? g.x : c.x, y = g ? g.y : c.y;
    const t = c.st === 'zug' || c.st === 'belagerung' ? siteById(c.tgt) : c.st === 'jagd' ? commander(c.hunt) : null;
    return { c, x, y, color: FACTIONS[H.faction].color, name: cmdName(c), men: c.men, st: c.st, to: t ? { x: t.x, y: t.y } : null };
  });
}
// Stärke der Heerführer einer Seite im Krieg (war.js)
export function sideCommanderStrength(th, side) {
  let n = 0;
  for (const c of commanders()) { const H = HOSTS[c.host]; if (H && H.th === th && H.side === side && active(c)) n += c.men; }
  return Math.round(n / 12);
}
if (typeof window !== 'undefined') window.__ritterHeer = { heer, commanders, HOSTS, initCommanders, dailyCommanders, passCommanders, targetKind, graph, paths, statusText, cmdGroup, fieldBattle, beaten, MAT };

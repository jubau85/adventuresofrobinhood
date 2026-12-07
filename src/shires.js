// Grafschaften (Shires). Jede Burg ist Sitz einer Grafschaft; Städte, Abteien, Hallen, Dörfer, Lager und Gruben
// gehören zu der Burg, die man über Land am schnellsten erreicht (höchstens gut hundert Kilometer weit). Wer die Burg
// hält, beherrscht die Grafschaft: Er bekommt die Abgaben ihrer Orte und einen Vorzug, der zu ihrer Geschichte passt.
// Dein Erbe Ashcombe liegt im West Riding. Dessen Sitz Pontefract hält Prinz Johns Vogt: die einzige Grafschaft mit
// zwei Burgen. Erst wer Pontefract zurückerobert, beherrscht das West Riding.

import { G, log, homeName, playerColor } from './state.js';
import { FACTIONS, GEO, DAYS_PER_SEASON, MAP_S } from './data.js';
import { landAt } from './world.js';
import { ortHalter, setOrtHalter, isHerrHalter, halterPartei, halterName, herrFarbe, ortErtrag } from './lehen.js';
import { herrById } from './herren.js';

// Sitz (Burg) → Name der Grafschaft, Vorzug für ihren Herrn und Erklärung
// goods: Waren täglich ins Burglager, gold: Gold täglich, def: Verteidigung der Burg, ruhm: Ruhm täglich,
// faehre: Fährlohn (Anteil)
export const SHIRES = {
  pontefract: { name: 'West Riding', also: ['york'], goods: { wolle: 6 }, text: 'Schafweiden am Rand der Pennines: täglich 6 Wolle.' },
  nottingham: { name: 'Nottinghamshire', goods: { fleisch: 4, holz: 4 }, text: 'Der Sherwood: täglich Wildbret und Holz.' },
  torquilstone: { name: 'East Riding', goods: { getreide: 8 }, text: 'Die fruchtbaren Wolds: täglich 8 Getreide.' },
  scarborough: { name: 'North Riding', goods: { salz: 3, felle: 2 }, text: 'Küste und Moore: täglich Salz und Felle.' },
  warwick: { name: 'Warwickshire', gold: 25, text: 'Die Mitte Englands, wo alle Straßen kreuzen: Zölle bringen täglich 25 Gold.' },
  gloucester: { name: 'Gloucestershire', goods: { eisen: 4 }, text: 'Eisen aus den Gruben im Forest of Dean: täglich 4 Eisen.' },
  carlisle: { name: 'Cumberland', def: 20, text: 'Die Grenzmark gegen die Schotten: erfahrene Grenzer stärken deine Burg (+20 Verteidigung).' },
  chester: { name: 'Cheshire', goods: { salz: 5 }, text: 'Die Pfalzgrafschaft mit den Salzpfannen von Nantwich: täglich 5 Salz.' },
  lancaster: { name: 'Lancashire', goods: { wolle: 3, felle: 3 }, text: 'Weiden und Moore zwischen Ribble und Lune: täglich Wolle und Felle.' },
  dover: { name: 'Kent', faehre: 0.5, gold: 10, text: 'Der Schlüssel Englands: Die Fährleute fahren dich zum halben Lohn, dazu 10 Gold Hafenzoll täglich.' },
  windsor: { name: 'Berkshire', ruhm: 1, text: 'Königliche Burg und Forst: Wer hier gebietet, gilt etwas am Hof (täglich Ruhm).' },
  colchester: { name: 'Essex', gold: 15, goods: { salz: 2 }, text: 'Die älteste Stadt Englands, Austernbänke und Salzgärten: täglich Gold und Salz.' },
  pembroke: { name: 'Pembroke', def: 15, text: '„Klein-England jenseits von Wales“: walisische Langbogenschützen stärken deine Burg (+15 Verteidigung).' },
  cardiff: { name: 'Glamorgan', goods: { eisen: 3, stein: 3 }, text: 'Die walisische Mark mit Erz und Bruchstein: täglich Eisen und Stein.' },
  caen: { name: 'Bessin', goods: { stein: 8 }, text: 'Der Caen-Stein, aus dem man den Tower und Canterbury baute: täglich 8 Stein.' },
  falaise: { name: 'Hiémois', ruhm: 1, text: 'Die Heimat Wilhelms des Eroberers: Wer sie hält, hat Ansehen (täglich Ruhm).' },
  evreux: { name: 'Grafschaft Évreux', goods: { getreide: 8 }, text: 'Die Kornkammer an der Eure: täglich 8 Getreide.' },
  gisors: { name: 'Vexin', def: 25, text: 'Die umkämpfte Grenzfeste zwischen Normandie und Frankreich (+25 Verteidigung).' },
  compiegne: { name: 'Île-de-France', weight: 0.72, goods: { holz: 8 }, text: 'Die Krondomäne um Paris mit dem königlichen Forst von Compiègne: täglich 8 Holz.' },
  verneuil: { name: 'Perche-Grenze', weight: 0.8, def: 15, text: 'Die Grenzmark an der Avre, wo die Normandie an Frankreich stößt (+15 Verteidigung).' },
  // Frankreich: Krone und Vasallen
  blois: { name: 'Blésois', goods: { holz: 6 }, text: 'Die Forste von Blois und Russy: täglich 6 Holz.' },
  freteval: { name: 'Vendômois', weight: 0.85, goods: { getreide: 6 }, text: 'Kornland am Loir: täglich 6 Getreide.' },
  issoudun: { name: 'Berry', goods: { wolle: 6 }, text: 'Die Schafweiden der Champagne berrichonne: täglich 6 Wolle.' },
  bourbon: { name: 'Bourbonnais', goods: { fleisch: 4, holz: 3 }, text: 'Weiden und Wälder zwischen Allier und Cher: täglich Fleisch und Holz.' },
  dijon: { name: 'Herzogtum Burgund', goods: { wein: 8 }, text: 'Die Weinberge der Côte: täglich 8 Wein.' },
  fougeres: { name: 'Bretonische Mark', def: 20, text: 'Die Grenzburgen gegen die Normandie und Maine (+20 Verteidigung).' },
  // Anjou, Touraine, Poitou, Aquitanien
  angers: { name: 'Anjou und Maine', also: ['lemans'], goods: { wein: 4, stein: 4 }, text: 'Schiefer und Wein an der Loire, Wolle aus dem Maine: täglich 4 Wein und 4 Stein.' },
  chinon: { name: 'Touraine', gold: 20, text: 'Der Garten des Reiches zwischen Loire und Vienne. Zölle der Flussschiffer: täglich 20 Gold.' },
  loches: { name: 'Lochois', weight: 0.8, def: 25, text: 'Ein Donjon, der drei Belagerungen getrotzt hat (+25 Verteidigung).' },
  niort: { name: 'Poitou', also: ['poitiers'], goods: { felle: 3, wolle: 3 }, text: 'Weiden und Gerbereien an der Sèvre: täglich Felle und Wolle.' },
  taillebourg: { name: 'Saintonge', goods: { salz: 6 }, text: 'Die Salzgärten von Brouage und Marennes: täglich 6 Salz.' },
  angouleme: { name: 'Angoumois', goods: { getreide: 6 }, text: 'Kornland an der Charente: täglich 6 Getreide.' },
  blaye: { name: 'Bordelais', goods: { wein: 8 }, text: 'Die Weinflotte nach England beginnt hier: täglich 8 Wein.' },
  // Der Süden
  carcassonne: { name: 'Carcassès', def: 25, text: 'Der doppelte Mauerring der Trencavel (+25 Verteidigung).' },
  foix: { name: 'Tolosan und Foix', goods: { eisen: 5 }, text: 'Toulouse und die Täler der Pyrenäen, mit Eisen aus dem Vicdessos: täglich 5 Eisen.' },
  lesbaux: { name: 'Herrschaft Baux', gold: 15, text: 'Die Herren von Baux erheben Zoll an der Rhône: täglich 15 Gold.' },
  // Das Reich
  braunschweig: { name: 'Braunschweig', also: ['lueneburg'], goods: { salz: 4, getreide: 4 }, text: 'Das Erbe des Löwen mit der Salzstadt Lüneburg: täglich 4 Salz und 4 Getreide.' },
  schwerin: { name: 'Mecklenburg', weight: 0.85, goods: { fleisch: 4, holz: 3 }, text: 'Seen, Wälder und Weiden im Land der Obotriten: täglich Fleisch und Holz.' },
  brandenburg: { name: 'Mark Brandenburg', goods: { holz: 6 }, text: 'Die Wälder an Havel und Spree, die die Siedler roden: täglich 6 Holz.' },
  goslar: { name: 'Harz', goods: { silber: 1, blei: 2 }, text: 'Silber und Blei aus dem Rammelsberg: täglich 1 Silber und 2 Blei.' },
  wartburg: { name: 'Thüringen', goods: { getreide: 6 }, text: 'Das Thüringer Becken mit seinen Kornfeldern: täglich 6 Getreide.' },
  meissen: { name: 'Mark Meißen', goods: { silber: 1 }, gold: 10, text: 'Das Freiberger Silber: täglich 1 Silber und 10 Gold aus dem Münzrecht.' },
  trifels: { name: 'Pfalz', ruhm: 1, def: 15, text: 'Die Burg mit dem Reichsschatz: Wer sie hält, hat Ansehen (täglich Ruhm) und eine starke Burg (+15 Verteidigung).' },
  nuernberg: { name: 'Franken', goods: { eisen: 4 }, text: 'Eisen aus den Gruben der Oberpfalz: täglich 4 Eisen.' },
  hohenstaufen: { name: 'Schwaben', gold: 15, text: 'Das Herzland der Staufer mit seinen Märkten: täglich 15 Gold.' },
  duernstein: { name: 'Wachau', goods: { wein: 6 }, text: 'Die Weinberge an der Donau: täglich 6 Wein.' },
  // Dänemark
  skanderborg: { name: 'Jütland', goods: { fleisch: 6 }, text: 'Die Ochsen der Halbinsel: täglich 6 Fleisch.' },
  nyborg: { name: 'Fünen', goods: { getreide: 6 }, text: 'Das Kornland der Inseln: täglich 6 Getreide.' },
  koebenhavn: { name: 'Seeland', gold: 15, text: 'Der Hering des Sundes und der Zoll der Kaufleute: täglich 15 Gold.' },
  vordingborg: { name: 'Südseeland', weight: 0.8, def: 15, text: 'Der Ausgangspunkt der Flotten gegen die Wenden (+15 Verteidigung).' },
  helsingborg: { name: 'Schonen', goods: { salz: 5 }, text: 'Salz für den Schonenmarkt, wenn der Hering kommt: täglich 5 Salz.' },
  // Polen und Mähren
  sandomierz: { name: 'Sandomierz', goods: { getreide: 6 }, text: 'Die fruchtbaren Lössböden an der Weichsel: täglich 6 Getreide.' },
  lublin: { name: 'Land Lublin', weight: 0.9, def: 15, text: 'Die Grenzmark gegen Ruthenen und Jatwinger (+15 Verteidigung).' },
  czersk: { name: 'Südmasowien', goods: { holz: 5 }, text: 'Die Wälder an der Weichsel: täglich 5 Holz.' },
  plock: { name: 'Masowien', goods: { wachs: 1 }, gold: 8, text: 'Honig und Wachs der Zeidler: täglich 1 Wachs und 8 Gold.' },
  leczyca: { name: 'Łęczyca', goods: { fleisch: 5 }, text: 'Die Weiden in den Sümpfen der Bzura: täglich 5 Fleisch.' },
  wizna: { name: 'Nordmasowien', weight: 0.85, def: 15, text: 'Die Grenze zur großen Wildnis (+15 Verteidigung).' },
  danzig: { name: 'Pommerellen', goods: { bernstein: 1 }, gold: 10, text: 'Bernstein und der Zoll der Weichselflößer: täglich 1 Bernstein und 10 Gold.' },
  posen: { name: 'Großpolen', goods: { getreide: 6 }, text: 'Die weiten Kornfelder um die Warthe: täglich 6 Getreide.' },
  kalisch: { name: 'Kalisch', gold: 12, text: 'Der Markt an der Bernsteinstraße: täglich 12 Gold.' },
  kruschwitz: { name: 'Kujawien', goods: { salz: 3, getreide: 3 }, text: 'Salzquellen und Korn: täglich 3 Salz und 3 Getreide.' },
  santok: { name: 'Lebuser Land', weight: 0.85, def: 15, text: 'Die Grenzburg gegen Pommern und die Mark (+15 Verteidigung).' },
  glogau: { name: 'Niederschlesien', goods: { getreide: 4 }, gold: 6, text: 'Korn und Zoll an der Oder: täglich 4 Getreide und 6 Gold.' },
  oppeln: { name: 'Oppeln', goods: { holz: 3, fleisch: 3 }, text: 'Wälder und Weiden an der oberen Oder: täglich 3 Holz und 3 Fleisch.' },
  ratibor: { name: 'Ratibor', goods: { eisen: 3 }, text: 'Raseneisen aus den Sümpfen: täglich 3 Eisen.' },
  olmuetz: { name: 'Mähren', goods: { wein: 3, getreide: 3 }, text: 'Die fruchtbare Hanna und die Weinberge an der March: täglich 3 Wein und 3 Getreide.' },
  // Schottland
  roxburgh: { name: 'Teviotdale', goods: { wolle: 6 }, text: 'Die Schafweiden der Grenzabteien: täglich 6 Wolle.' },
  stirling: { name: 'Stirlingshire', weight: 0.85, def: 20, text: 'Die Brücke über den Forth: Wer sie hält, hält das Reich zusammen (+20 Verteidigung).' },
  inverness: { name: 'Moray', weight: 0.8, goods: { felle: 4, holz: 4 }, text: 'Der Zugang zu den Highlands: täglich Felle und Holz aus den Wäldern der Clans.' },
  // Irland
  carrickfergus: { name: 'Ulster', weight: 0.85, goods: { fleisch: 5 }, text: 'Die Rinderweiden von Antrim und Down: täglich 5 Fleisch.' },
  trim: { name: 'Meath', goods: { getreide: 8 }, text: 'Das fruchtbarste Land Irlands: täglich 8 Getreide.' },
  kilkenny: { name: 'Leinster', gold: 15, text: 'Das Erbe Strongbows mit seinen Märkten und Häfen: täglich 15 Gold.' },
  limerick: { name: 'Thomond', goods: { fleisch: 3, salz: 2 }, text: 'Das Königreich der Ó Briain am Shannon: täglich Fleisch und Salz.' },
  galway: { name: 'Connacht', weight: 0.8, goods: { felle: 3, wolle: 3 }, text: 'Das weite Land jenseits des Shannon: täglich Felle und Wolle.' },
  // Die neuen Länder
  haarlem: { name: 'Kennemerland', goods: { fleisch: 4, felle: 2 }, text: 'Weiden in den Poldern hinter den Dünen: täglich Fleisch und Felle.' },
  leiden: { name: 'Rijnland', goods: { getreide: 6 }, text: 'Kornfelder am alten Rhein: täglich 6 Getreide.' },
  nijmegen: { name: 'Betuwe', goods: { getreide: 4 }, gold: 8, text: 'Das fette Land zwischen Rhein und Waal und der Zoll der Kaiserpfalz: täglich 4 Getreide und 8 Gold.' },
  loewen: { name: 'Brabant', gold: 15, text: 'Tuch und die Zölle an der Straße von Brügge nach Köln: täglich 15 Gold.' },
  namur: { name: 'Grafschaft Namur', goods: { eisen: 4 }, text: 'Eisenerz aus dem Tal der Sambre: täglich 4 Eisen.' },
  luxemburg: { name: 'Luxemburg', goods: { holz: 3 }, def: 15, text: 'Der Bockfelsen und die Wälder der Ardennen: +15 Verteidigung und täglich 3 Holz.' },
  kalmar: { name: 'Möre', def: 15, text: 'Der Wehrturm am Sund gegen die Seeräuber (+15 Verteidigung).' },
  nykoeping: { name: 'Södermanland', goods: { getreide: 6 }, text: 'Das Kornland an der Ostsee: täglich 6 Getreide.' },
  axevalla: { name: 'Västergötland', goods: { fleisch: 5 }, text: 'Rinder und Pferde der Westgoten: täglich 5 Fleisch.' },
  borgholm: { name: 'Öland', weight: 0.8, goods: { fleisch: 3, stein: 3 }, text: 'Kalkstein und Weiden auf der langen Insel: täglich 3 Fleisch und 3 Stein.' },
  konghelle: { name: 'Ranrike', goods: { stockfisch: 2, holz: 3 }, text: 'Fischerei und Wälder an der Küste: täglich 2 Stockfisch und 3 Holz.' },
  steyr: { name: 'Traungau', goods: { eisen: 4 }, text: 'Das Eisen vom Erzberg: täglich 4 Eisen.' },
  graz: { name: 'Steiermark', goods: { wein: 3, holz: 3 }, text: 'Wein und Wälder an der Mur: täglich 3 Wein und 3 Holz.' },
  wiener_neustadt: { name: 'Pittener Mark', def: 20, text: 'Die neue Festung gegen die Ungarn (+20 Verteidigung).' },
  st_veit: { name: 'Kärnten', goods: { eisen: 3, fleisch: 2 }, text: 'Erz und Almen in Kärnten: täglich 3 Eisen und 2 Fleisch.' },
  tirol: { name: 'Tirol', gold: 15, text: 'Der Zoll an der Straße zum Brenner: täglich 15 Gold.' },
  burgdorf: { name: 'Emmental', goods: { fleisch: 5 }, text: 'Die Weiden an der Emme: täglich 5 Fleisch.' },
  thun: { name: 'Berner Oberland', goods: { fleisch: 3, holz: 3 }, text: 'Almen und Bergwälder: täglich 3 Fleisch und 3 Holz.' },
  kyburg: { name: 'Thurgau', goods: { getreide: 6 }, text: 'Kornfelder zwischen Bodensee und Töss: täglich 6 Getreide.' },
  chillon: { name: 'Chablais', gold: 15, text: 'Der Zoll auf der Straße zum Großen Sankt Bernhard: täglich 15 Gold.' },
  aosta: { name: 'Aostatal', goods: { wein: 3, eisen: 2 }, text: 'Weinberge und Erzgruben im Tal: täglich 3 Wein und 2 Eisen.' },
  susa: { name: 'Susatal', gold: 12, text: 'Der Zoll am Mont Cenis: täglich 12 Gold.' },
  stuhlweissenburg: { name: 'Fejér', goods: { getreide: 6 }, text: 'Die Kornfelder der Krönungsstadt: täglich 6 Getreide.' },
  pressburg: { name: 'Pressburger Mark', def: 20, text: 'Die Grenzburg gegen Österreich (+20 Verteidigung).' },
  temeschburg: { name: 'Temesch', goods: { fleisch: 5 }, text: 'Die grauen Rinder der Ebene: täglich 5 Fleisch.' },
  grosswardein: { name: 'Bihar', ruhm: 1, text: 'Das Grab des heiligen Ladislaus: Wer es schützt, ist geachtet (täglich Ruhm).' },
  neutra: { name: 'Neutra', goods: { wein: 3, getreide: 3 }, text: 'Wein und Korn im Neutratal: täglich 3 Wein und 3 Getreide.' },
  varasdin: { name: 'Slawonien', goods: { holz: 5 }, text: 'Die Eichenwälder an Drau und Save: täglich 5 Holz.' },
  knin: { name: 'Kroatien', goods: { wolle: 3 }, def: 15, text: 'Die Königsburg der Kroaten und ihre Schafweiden: +15 Verteidigung und täglich 3 Wolle.' },
  zara: { name: 'Dalmatien', goods: { salz: 4 }, gold: 8, text: 'Salzgärten und Hafenzoll: täglich 4 Salz und 8 Gold.' },
  ferrara: { name: 'Ferrara', goods: { getreide: 6 }, text: 'Die Kornfelder im Podelta: täglich 6 Getreide.' },
  pavia: { name: 'Pavese', gold: 15, text: 'Die Zölle am Tessin und am Po: täglich 15 Gold.' },
  moncalvo: { name: 'Montferrat', goods: { wein: 6 }, text: 'Die Weinhügel des Montferrat: täglich 6 Wein.' },
  spoleto: { name: 'Herzogtum Spoleto', goods: { fleisch: 4 }, def: 10, text: 'Die Bergweiden Umbriens und eine starke Burg: täglich 4 Fleisch, +10 Verteidigung.' },
  radicofani: { name: 'Patrimonium Petri', ruhm: 1, text: 'Die Burg des Papstes an der Pilgerstraße: Wer sie schützt, ist geachtet (täglich Ruhm).' },
  san_miniato: { name: 'Reichstuskien', gold: 12, text: 'Die Abgaben der Städte an den kaiserlichen Vikar: täglich 12 Gold.' },
  canossa: { name: 'Mathildische Güter', goods: { holz: 4 }, def: 15, text: 'Die Felsenburg der Gräfin Mathilde und ihre Wälder: +15 Verteidigung und täglich 4 Holz.' },
  enna: { name: 'Inneres Sizilien', goods: { getreide: 8 }, text: 'Die Kornkammer Roms, schon in alter Zeit: täglich 8 Getreide.' },
  capua: { name: 'Terra di Lavoro', goods: { wein: 6 }, text: 'Das fruchtbare Land Kampaniens: täglich 6 Wein.' },
  lecce: { name: 'Terra d’Otranto', goods: { wein: 4, salz: 2 }, text: 'Wein und Salz im Absatz Italiens: täglich 4 Wein und 2 Salz.' },
  melfi: { name: 'Basilicata', goods: { fleisch: 5 }, text: 'Die Weiden am Vulture: täglich 5 Fleisch.' },
  catanzaro: { name: 'Kalabrien', goods: { holz: 5 }, text: 'Die Wälder der Sila: täglich 5 Holz.' },
  burgos: { name: 'Altkastilien', goods: { wolle: 6 }, text: 'Die Wolle der großen Schafherden: täglich 6 Wolle.' },
  avila: { name: 'Ávila', def: 20, text: 'Die längste Mauer Kastiliens (+20 Verteidigung).' },
  cuenca: { name: 'Cuenca', goods: { holz: 6 }, text: 'Die Kiefernwälder der Serranía: täglich 6 Holz.' },
  calatrava: { name: 'La Mancha', def: 25, text: 'Die Grenze gegen die Almohaden, gehalten von den Rittern von Calatrava (+25 Verteidigung).' },
  plasencia: { name: 'Extremadura', goods: { fleisch: 5 }, text: 'Die Weiden zwischen Tajo und Gredos: täglich 5 Fleisch.' },
  haro: { name: 'Rioja', goods: { wein: 6 }, text: 'Der beste Wein Kastiliens: täglich 6 Wein.' },
  zamora: { name: 'Zamora', goods: { getreide: 6 }, text: 'Das Kornland am Duero: täglich 6 Getreide.' },
  ciudad_rodrigo: { name: 'Riba-Côa', def: 20, text: 'Die Grenzfeste gegen Portugal und die Mauren (+20 Verteidigung).' },
  tui: { name: 'Tui', goods: { wein: 4 }, text: 'Die Weinberge am Miño: täglich 4 Wein.' },
  ponferrada: { name: 'Bierzo', goods: { eisen: 3, wein: 2 }, text: 'Eisen aus den Bergen und Wein aus dem Tal: täglich 3 Eisen und 2 Wein.' },
  huesca: { name: 'Oberaragón', goods: { wolle: 5 }, text: 'Die Schafe der Pyrenäentäler: täglich 5 Wolle.' },
  lleida: { name: 'Segrià', goods: { getreide: 6 }, text: 'Die bewässerten Felder am Segre: täglich 6 Getreide.' },
  tortosa: { name: 'Ebrodelta', goods: { salz: 5 }, text: 'Die Salzgärten im Delta des Ebro: täglich 5 Salz.' },
  teruel: { name: 'Teruel', def: 20, text: 'Die Grenzstadt gegen Valencia (+20 Verteidigung).' },
  tudela: { name: 'Ribera', goods: { getreide: 6 }, text: 'Die bewässerte Aue am Ebro: täglich 6 Getreide.' },
  olite: { name: 'Olite', goods: { wein: 6 }, text: 'Die Weinberge Navarras: täglich 6 Wein.' },
  vitoria: { name: 'Álava', goods: { eisen: 4 }, text: 'Das Eisen der baskischen Berge: täglich 4 Eisen.' },
  guimaraes: { name: 'Minho', goods: { wein: 5 }, text: 'Der grüne Wein des Nordens: täglich 5 Wein.' },
  santarem: { name: 'Ribatejo', goods: { getreide: 6 }, text: 'Die Auen am Tejo: täglich 6 Getreide.' },
  tomar: { name: 'Templerland', def: 20, text: 'Die Templerburg am Nabão (+20 Verteidigung).' },
  evora: { name: 'Alentejo', goods: { wolle: 5 }, text: 'Die Schafe der weiten Ebene: täglich 5 Wolle.' },
  braganca: { name: 'Trás-os-Montes', goods: { fleisch: 4, holz: 2 }, text: 'Das Land hinter den Bergen: täglich 4 Fleisch und 2 Holz.' },
  granada: { name: 'Granada', goods: { wolle: 3 }, gold: 10, text: 'Seide und Wolle aus der Vega: täglich 3 Wolle und 10 Gold.' },
  jaen: { name: 'Jaén', def: 20, text: 'Die Festung, Schild Andalusiens (+20 Verteidigung).' },
  murcia: { name: 'Murcia', goods: { getreide: 6 }, text: 'Die bewässerten Gärten am Segura: täglich 6 Getreide.' },
  xativa: { name: 'Xàtiva', gold: 12, text: 'Das Papier aus den Mühlen am Fluss: täglich 12 Gold.' },
  badajoz: { name: 'Badajoz', def: 15, text: 'Die Alcazaba am Guadiana (+15 Verteidigung).' },
  caceres: { name: 'Cáceres', goods: { fleisch: 5 }, text: 'Die Weiden der Extremadura: täglich 5 Fleisch.' },
  silves: { name: 'Algarve', goods: { wein: 3, salz: 3 }, text: 'Wein und Meersalz im Süden: täglich 3 Wein und 3 Salz.' },
};
export const HOME_SHIRE = 'pontefract';
// Abgaben je Ort in einer eigenen Grafschaft (Gold am Tag)
const TAX = { stadt: 15, markt: 8, abtei: 6, halle: 6, dorf: 3, burg: 10 };

const K = 4;                 // Rastergröße in Kacheln
// Reichweite in Rastern: in England und Wales bis rund 160 km (auch Devon und Cornwall), auf dem Festland rund
// 115 km (Flandern, die Bretagne, Lothringen und die Provence bleiben zum Teil eigene Herrschaften)
const SHIRE_REACH = { en: 50 * 10 * MAP_S, wa: 50 * 10 * MAP_S, nd: 36 * 10 * MAP_S, fr: 36 * 10 * MAP_S, aq: 36 * 10 * MAP_S, ok: 36 * 10 * MAP_S, de: 36 * 10 * MAP_S, dk: 36 * 10 * MAP_S, sc: 50 * 10 * MAP_S, ir: 50 * 10 * MAP_S, pl: 36 * 10 * MAP_S,
  se: 44 * 10 * MAP_S, no: 44 * 10 * MAP_S, hu: 40 * 10 * MAP_S, ka: 40 * 10 * MAP_S, le: 40 * 10 * MAP_S, an: 40 * 10 * MAP_S };

// Schottland (grob: nördlich von Solway und Tweed) hat eigene Grafschaften: Die Grenze trennt sie von den englischen
function scotland(lon, lat) {
  if (lon < -3.3) return lat > 54.6;
  if (lon < -3.05) return lat > 54.95;
  if (lon < -2.0) return lat > 54.98 + (lon + 3.05) * 0.7;
  return lat > 55.74;
}

// Raster der Grafschaften: Flutung über Land von allen Sitzen zugleich (Kosten 10 gerade, 14 schräg)
export function buildShires(W) {
  if (W.shireGrid) return;
  const N = W.N, S = Math.ceil(N / K);
  const seats = W.sites.filter((s) => s.type === 'burg' && SHIRES[s.id]);
  const grid = new Uint8Array(S * S), cost = new Int32Array(S * S).fill(1 << 30), orig = new Uint8Array(S * S);
  const land = new Int32Array(S * S);
  const york = W.sites.find((s) => s.id === 'york'), gbLand = york ? landAt(W, york.x, york.y) : 0;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = i * K + K / 2, y = j * K + K / 2;
    const l = landAt(W, x, y);
    if (!l) continue;
    const lon = GEO.lonW + x * GEO.dLon, lat = GEO.latN - y * GEO.dLat;
    // Schottische Felder bekommen eine eigene Nummer: Englische Sitze greifen nicht über die Grenze und umgekehrt
    land[j * S + i] = l === gbLand && scotland(lon, lat) ? -l : l;
  }
  const buckets = [];
  const push = (c, v, k) => { (buckets[c] || (buckets[c] = [])).push(v, k); };
  seats.forEach((s, n) => {
    s.landSeat = landAt(W, s.x, s.y);
    if (s.realm === 'sc') s.landSeat = -s.landSeat;
    // Weitere Ausgangspunkte: Das Umland von York (das Ainsty) gehört zum West Riding
    const from = [s, ...(SHIRES[s.id].also || []).map((id) => W.sites.find((o) => o.id === id)).filter(Boolean)];
    from.forEach((o, q) => {
      const i = Math.floor(o.x / K), j = Math.floor(o.y / K), v = j * S + i;
      cost[v] = 0; grid[v] = n + 1; orig[v] = q ? 1 : 0; push(0, v, n + 1);
    });
  });
  // Schritte je Sitz: Ein Gewicht unter 1 macht die Grafschaft größer (das West Riding reicht bis York)
  const steps = seats.map((s) => { const f = SHIRES[s.id].weight || 1; return [Math.round(10 * f), Math.round(14 * f)]; });
  // Die Reichweite bleibt dieselbe Strecke, auch wenn das Gewicht die Schritte verbilligt
  const reach = seats.map((s) => Math.round((SHIRE_REACH[s.realm] || 360 * MAP_S) * (SHIRES[s.id].weight || 1)));
  const maxReach = Math.max(...reach);
  const nb = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [1, 1, 1], [1, -1, 1], [-1, 1, 1], [-1, -1, 1]];
  for (let c = 0; c <= maxReach; c++) {
    const b = buckets[c];
    if (!b) continue;
    for (let q = 0; q < b.length; q += 2) {
      const v = b[q], k = b[q + 1];
      if (cost[v] !== c || grid[v] !== k) continue;
      const i = v % S, j = (v - i) / S, home = seats[k - 1].landSeat;
      for (const [di, dj, diag] of nb) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= S || nj >= S) continue;
        const u = nj * S + ni, nc = c + steps[k - 1][diag];
        // Ein weiterer Ausgangspunkt (York) nimmt nur sein Umland, rund 30 km
        if (nc > reach[k - 1] || (orig[v] && nc > 90 * MAP_S) || land[u] !== home || nc >= cost[u]) continue;
        cost[u] = nc; grid[u] = k; orig[u] = orig[v]; push(nc, u, k);
      }
    }
  }
  W.shireGrid = grid; W.shireS = S; W.shireSeats = seats.map((s) => s.id);
  // Mitte jeder Grafschaft (für die Beschriftung) und Zuordnung der Orte
  const sum = seats.map(() => ({ x: 0, y: 0, n: 0 }));
  for (let v = 0; v < grid.length; v++) if (grid[v]) { const a = sum[grid[v] - 1], i = v % S; a.x += i; a.y += (v - i) / S; a.n++; }
  W.shireMid = {};
  seats.forEach((s, n) => { const a = sum[n]; W.shireMid[s.id] = a.n ? { x: (a.x / a.n + 0.5) * K, y: (a.y / a.n + 0.5) * K, cells: a.n } : { x: s.x, y: s.y, cells: 0 }; });
  W.shireOf = {};
  for (const s of W.sites) {
    const k = shireAt(s.x, s.y, W);
    if (k) W.shireOf[s.id] = k;
  }
  W.shireOf.ashcombe = HOME_SHIRE;
}

export function shireAt(x, y, W = G.world) {
  if (!W.shireGrid) buildShires(W);
  const i = Math.floor(x / K), j = Math.floor(y / K), S = W.shireS;
  if (i < 0 || j < 0 || i >= S || j >= S) return null;
  const k = W.shireGrid[j * S + i];
  return k ? W.shireSeats[k - 1] : null;
}
export function shireOfSite(site) {
  const W = G.world;
  if (!W.shireGrid) buildShires(W);
  return W.shireOf[site.id] || null;
}
export function shireName(id) { return SHIRES[id] ? SHIRES[id].name : ''; }
// Die Orte einer Grafschaft ändern sich nicht (das Raster steht mit der Welt fest): einmal suchen, dann merken
export function shireSites(id) {
  const W = G.world;
  if (!W.shireSiteList) {
    W.shireSiteList = new Map();
    for (const s of W.sites) { const k = shireOfSite(s); if (!k || s.id === k) continue; if (!W.shireSiteList.has(k)) W.shireSiteList.set(k, []); W.shireSiteList.get(k).push(s); }
  }
  return (W.shireSiteList.get(id) || []).slice();
}

// Besitz: im Spielstand, anfangs der Herr der Burg (Fraktion), später auch du
export function shireState() {
  const st = G.s.shires || (G.s.shires = {});
  for (const id of Object.keys(SHIRES)) {
    if (st[id]) continue;
    const seat = G.world.sites.find((s) => s.id === id);
    st[id] = { owner: seat ? seat.faction : null };
  }
  return st;
}
G.shireOwnerOf = (id) => shireOwner(id);
export function shireOwner(id) { return (shireState()[id] || {}).owner || null; }
export function ownedShires() { const st = shireState(); return Object.keys(SHIRES).filter((id) => st[id].owner === 'spieler'); }
// Mehrspieler: Grafschaften eines anderen Menschen heißen 'p:<seine Grafschaft>'; Name und Farbe kennt mp.js (G.mpSeatInfo)
export function isHumanOwner(o) { return typeof o === 'string' && o.startsWith('p:'); }
function humanInfo(o) { return (G.mpSeatInfo && G.mpSeatInfo(o.slice(2))) || { name: `Herr von ${SHIRES[o.slice(2)] ? SHIRES[o.slice(2)].name : '?'}`, color: '#8a8070' }; }
export function ownerPhrase(o) { return o === 'spieler' ? 'in deiner Hand' : isHumanOwner(o) ? `in der Hand von ${humanInfo(o).name}` : o && FACTIONS[o] ? `in der Hand der ${FACTIONS[o].short}` : 'herrenlos'; }
export function ownerName(o) { return o === 'spieler' ? `${G.s && G.s.seat ? G.s.player.name : homeName()} (du)` : isHumanOwner(o) ? humanInfo(o).name : o && FACTIONS[o] ? FACTIONS[o].short : 'niemand'; }
// Eine Farbe abdunkeln, bis sie auf hellem Grund lesbar ist
function darken(col) {
  const h = String(col || '#666').replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b, k = lum > 110 ? 110 / lum : 1;
  r = Math.round(r * k); g = Math.round(g * k); b = Math.round(b * k);
  return `rgb(${r},${g},${b})`;
}
export function ownerColor(o) { return o === 'spieler' ? playerColor() : isHumanOwner(o) ? humanInfo(o).color : o && FACTIONS[o] ? FACTIONS[o].color : '#8a8070'; }

// Abgaben einer Grafschaft am Tag (Grundbetrag und je Ort)
// Überfallene Orte zahlen weniger (lehen.js ortErtrag); voll = ohne diesen Abzug
export function shireTax(id, voll = false) {
  let g = 10;
  for (const s of shireSites(id)) g += (TAX[s.type] || 0) * (voll ? 1 : ortErtrag(s));
  return Math.round(g + (SHIRES[id].gold || 0));
}
// Für die Tagesabrechnung der Burg; was die Überfälle kosten, steht dabei
export function shireIncome() {
  return ownedShires().map((id) => {
    const t = shireTax(id), v = shireTax(id, true);
    return [`Abgaben ${SHIRES[id].name}${v > t ? ` (Überfälle −${v - t})` : ''}`, t];
  });
}
// Getreide aus den Grafschaften kommt nur zur Ernte im Herbst, dann viermal so viel (übers Jahr wie vorher)
const GRAIN_SEASON = [0, 0, 4, 0];
export function shireGoods() {
  const out = {}, se = Math.floor(((G.s.day - 1) / DAYS_PER_SEASON) % 4);
  for (const id of ownedShires()) for (const [g, n] of Object.entries(SHIRES[id].goods || {})) {
    // Frondienst und Fleiß der Leute (stimmung.js; im Aufstand nichts)
    const k = (g === 'getreide' ? GRAIN_SEASON[se] : 1) * (G.leuteWaren ? G.leuteWaren(id) : 1);
    if (k) out[g] = (out[g] || 0) + Math.round(n * k);
  }
  return out;
}
// Die Texte nennen die Ernte im Herbst („täglich 8 Getreide“ → „täglich 32 Getreide zur Ernte im Herbst“)
for (const sh of Object.values(SHIRES)) if (sh.goods && sh.goods.getreide && sh.text) sh.text = sh.text.replace(/(\d+) Getreide/, (m, n) => `${Number(n) * 4} Getreide zur Ernte im Herbst`);
export function shireDef() { return ownedShires().reduce((a, id) => a + (SHIRES[id].def || 0), 0); }
export function shireRenown() { return ownedShires().reduce((a, id) => a + (SHIRES[id].ruhm || 0), 0); }
export function shireFerryFactor() { return ownedShires().reduce((a, id) => Math.min(a, SHIRES[id].faehre ?? 1), 1); }
export function ownsHomeShire() { return shireOwner(HOME_SHIRE) === 'spieler'; }

// Der Herr, der die Burg einer Grafschaft hält (lehen.js): ein Herr der Karte 1194, eine Partei (Krongut), du oder
// ein Mitspieler. Die Grafschaft selbst zählt im Krieg für seine Partei (shireOwner).
export function shireHalter(id) { const seat = G.world.sites.find((s) => s.id === id); return seat ? ortHalter(seat) : null; }
export function shireHerrName(id) {
  const h = shireHalter(id), l = isHerrHalter(h) && herrById(h);
  if (!l) return ownerName(shireOwner(id));
  const f = halterPartei(h);
  return `${halterName(h)}${f && FACTIONS[f] ? ` (${FACTIONS[f].short})` : ''}`;
}
export function shireHerrFarbe(id) { const h = shireHalter(id), l = isHerrHalter(h) && herrById(h); return l ? herrFarbe(l) : ownerColor(shireOwner(id)); }
// Die Burg wechselt den Halter, und mit ihr der Bezirk: Was der bisherige Herr der Burg darin hielt, geht an den neuen.
// Fällt sie im Krieg an eine Partei, deren Vasall sie schon hält, bleibt alles, wie es ist.
function shireHalterWechsel(id, neu, herr) {
  // Im gemeinsamen Stand (G.s.lehen) heißt ein Mensch 'p:<Sitz>', auch der Gastgeber
  if (neu === 'spieler' && G.mp && G.mp.seat) neu = `p:${G.mp.seat}`;
  const seat = G.world && G.world.sites.find((s) => s.id === id);
  const alt = seat && ortHalter(seat);
  if (!alt || alt === neu) return;
  // Holt das Heer einer Partei den Sitz eines vertriebenen Grafen ihrer Seite zurück, bekommt er ihn wieder (haeuser.js)
  if (!herr && G.herrRueckgabe && !isHerrHalter(alt)) { const r = G.herrRueckgabe(seat, neu); if (r) neu = r; }
  if (!herr && isHerrHalter(alt) && halterPartei(alt) === neu) return;
  for (const s of [seat, ...shireSites(id)]) if (ortHalter(s) === alt) setOrtHalter(s, neu);
}

// Grafschaft übernehmen (Eroberung, Testmodus)
// quiet: ohne Meldung (Mehrspieler-Start). Ein Gast meldet den Wechsel dem Gastgeber (G.onClaimShire, mp.js).
// herr: ein Herr (lehen.js), der die Burg für seine Partei (who) nimmt
export function claimShire(id, who = 'spieler', quiet = false, herr = null) {
  const st = shireState();
  if (st[id]) shireHalterWechsel(id, herr || who, herr);
  if (!st[id] || st[id].owner === who) return;
  st[id].owner = who;
  G.shireTint = null;
  if (G.onClaimShire) G.onClaimShire(id, who);
  if (quiet) return;
  if (who === 'spieler') log(`Du beherrschst jetzt die Grafschaft ${SHIRES[id].name}. ${SHIRES[id].text}`, 'gold');
  else log(`${SHIRES[id].name} fällt an ${herr ? halterName(herr) : ownerName(who)}.`);
}

// ---------------------------------------------------------------- Karte
// Farbe der Herren als zarte Fläche, Grenzen als Linie, Namen in der Mitte. v: Ausschnitt aus drawMap.
// Die Grafschaften der Menschen (deine und im Mehrspieler die der Mitspieler) kräftiger als die der Parteien und Herren
const humanLand = (o) => o === 'spieler' || isHumanOwner(o);
function tintCanvas(W) {
  const key = Object.keys(SHIRES).map((id) => { const o = shireOwner(id); return o + (humanLand(o) ? ownerColor(o) : ''); }).join(',') + playerColor();
  if (G.shireTint && G.shireTint.key === key) return G.shireTint.cv;
  const S = W.shireS, cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const c = cv.getContext('2d'), img = c.createImageData(S, S);
  const cols = W.shireSeats.map((id) => { const o = shireOwner(id), h = ownerColor(o).replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, humanLand(o) ? 135 : 75]; });
  for (let v = 0; v < S * S; v++) {
    const k = W.shireGrid[v];
    if (!k) continue;
    const [r, g, b, a] = cols[k - 1];
    img.data[v * 4] = r; img.data[v * 4 + 1] = g; img.data[v * 4 + 2] = b; img.data[v * 4 + 3] = a;
  }
  c.putImageData(img, 0, 0);
  G.shireTint = { key, cv };
  return cv;
}
function borderPath(W) {
  if (W.shireBorder) return W.shireBorder;
  const S = W.shireS, g = W.shireGrid, p = new Path2D();
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const a = g[j * S + i];
    if (i + 1 < S) { const b = g[j * S + i + 1]; if (a !== b && (a || b)) { p.moveTo((i + 1) * K, j * K); p.lineTo((i + 1) * K, (j + 1) * K); } }
    if (j + 1 < S) { const b = g[(j + 1) * S + i]; if (a !== b && (a || b)) { p.moveTo(i * K, (j + 1) * K); p.lineTo((i + 1) * K, (j + 1) * K); } }
  }
  W.shireBorder = p;
  return p;
}
export function drawShires(c, v) {
  const W = G.world;
  if (typeof Path2D === 'undefined') return;
  if (!W.shireGrid) buildShires(W);
  const N = W.N;
  c.save();
  c.imageSmoothingEnabled = true;
  c.drawImage(tintCanvas(W), v.dx - v.ox * v.s, v.dy - v.oy * v.s, N * v.s, N * v.s);
  c.translate(v.dx - v.ox * v.s, v.dy - v.oy * v.s); c.scale(v.s, v.s);
  const path = borderPath(W);
  c.strokeStyle = 'rgba(250,236,200,0.45)'; c.lineWidth = 3.2 / v.s; c.stroke(path);
  c.strokeStyle = 'rgba(70,22,12,0.85)'; c.lineWidth = 1.5 / v.s; c.setLineDash([5 / v.s, 3 / v.s]);
  c.stroke(path);
  c.restore();
  // Namen: nur wenn die Grafschaft groß genug zu sehen ist
  c.save();
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const fs = Math.max(10, Math.min(15, 9 + v.s * 2.2));
  c.font = `600 ${fs}px "IM Fell English SC", "Alegreya", Georgia, serif`;
  if ('letterSpacing' in c) c.letterSpacing = '1px';
  // Ortsnamen stehen über und unter ihrem Ort: Der Name der Grafschaft weicht ihnen aus
  const pts = W.sites.map((o) => ({ x: v.dx + (o.x - v.ox) * v.s, y: v.dy + (o.y - v.oy) * v.s, w: o.name.length * 3.6 + 8 }));
  const free = (x, y, tw) => pts.every((p) => Math.abs(p.x - x) > tw / 2 + p.w || Math.abs(p.y - y) > 17);
  const tries = [[0, 0], [0, 18], [0, -18], [0, 34], [0, -34], [46, 8], [-46, 8], [60, 24], [-60, 24]];
  for (const id of W.shireSeats) {
    const m = W.shireMid[id];
    if (!m || m.cells < 6) continue;
    const x0 = v.dx + (m.x - v.ox) * v.s, y0 = v.dy + (m.y - v.oy) * v.s + 10;
    const name = SHIRES[id].name, tw = c.measureText(name).width;
    const [ox, oy] = tries.find(([dx, dy]) => free(x0 + dx, y0 + dy, tw)) || [0, 0];
    const x = x0 + ox, y = y0 + oy;
    const own = shireOwner(id);
    c.lineWidth = 3.5; c.strokeStyle = 'rgba(248,238,214,0.9)'; c.strokeText(name, x, y);
    // Menschen: Name in ihrer Farbe (abgedunkelt, damit er lesbar bleibt), darunter klein, wem sie gehört
    c.fillStyle = humanLand(own) ? darken(ownerColor(own)) : '#6a1f12'; c.fillText(name, x, y);
    if (G.mp && humanLand(own) && v.s > 1.1) {
      const who = own === 'spieler' ? 'deine' : humanInfo(own).name;
      c.save(); c.font = `italic 600 ${Math.round(fs * 0.78)}px "Alegreya", Georgia, serif`;
      c.strokeText(who, x, y + fs); c.fillText(who, x, y + fs); c.restore();
    }
  }
  c.restore();
}

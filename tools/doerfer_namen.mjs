// Gibt den Dörfern aus tools/doerfer_platz.cjs Namen und schreibt src/doerfer.js (DESIGN.md „Mehr Dörfer“).
// Die Namen sind erfunden, folgen aber den Ortsnamen der Gegend um 1194: Wurzeln und Endungen je Sprache, in Grenzräumen
// die Formen der Nachbarn (wendisch östlich der Elbe, tschechisch in Böhmen, baskisch in Navarra, arabisch in al-Andalus
// und auf Sizilien, gälisch im Hochland …). Die Lage des Dorfes färbt die Endung: am Fluss -furt/-bach, am Hang -berg,
// an der Küste -wik. Jeder Name ist einmalig und trifft keinen Ort der Karte.
// Aufruf: node tools/doerfer_namen.mjs <platz.json> [src/doerfer.js]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [, , IN, OUT = path.join(ROOT, 'src/doerfer.js')] = process.argv;
if (!IN) { console.error('Aufruf: node tools/doerfer_namen.mjs <platz.json> [src/doerfer.js]'); process.exit(1); }
const platz = JSON.parse(fs.readFileSync(IN, 'utf8'));
const { SETTLEMENTS } = await import(path.join(ROOT, 'src/data.js'));

// ---------------------------------------------------------------- Zufall aus dem Namen der Stelle
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rngFrom(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const w = (s) => s.split(' ');
const VOK = /[aeiouyäöüåøæéèáíóúàìòùâêîôûœ]$/i;
// Wurzel und Endung zusammenfügen: kein doppelter Vokal, kein doppelter Mitlaut an der Fuge
function fuge(a, b) {
  if (!b) return a;
  // Vokal auf Vokal klingt selten nach einem Ort: dann eine andere Verbindung suchen
  if (VOK.test(a) && /^[aeiouyäöüåøæéèáíóú]/i.test(b)) return null;
  if (a.slice(-1).toLowerCase() === b[0].toLowerCase() && !/^(ss|ll|nn|tt|rr|mm)/.test(b)) a = a.slice(0, -1);
  return a + b;
}
const gross = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- Sprachen
// wurzel: Stämme; end: Endungen nach Lage (g allgemein, f Fluss, h Hügel, m Meer); vor: Vorsilben mit Anteil;
// heilig: Heiligenorte mit Zusatz; muster(r, lage): eigener Aufbau für Sprachen mit vorangestelltem Grundwort
const SPR = {
  // Englisch, Süden und Mitte
  en: { wurzel: w('Ash Ald Alder Bark Bar Bas Brad Bram Brom Bur Chal Cher Chil Chis Cod Cot Dun Ed Elm Ever Fen Gat Godd Had Hal Ham Har Hart Hay Hen Hor Hun Ick Kel Ken Lang Lid Lit Long Mar Mere Mil Mor New Nor Oak Pad Pres Puck Rad Rid Rom Sal Sand Sel Shep Shir Stan Stap Stoke Sut Thack Thorn Ting Up Wal Wad War Wes Whit Wick Wil Win Wit Wood Wool Wy'),
    end: { g: w('ton ham ley field worth stead cot wick bury hurst don den ing ington'), f: w('ford bridge well brook mere wade'), h: w('don hill ley combe hope'), m: w('wick sea fleet haven') },
    vor: [['Great ', 0.03], ['Little ', 0.04], ['Long ', 0.02], ['Kings ', 0.015]] },
  // Danelaw und Norden Englands
  enN: { wurzel: w('Ains Ald Ark Asl Barn Bil Brat Brig Car Cold Dal Ellerg Fang Gam Gar Grim Hack Haw Hol Hux Kel Kirk Kel Kettle Lang Lof Mel Nor Orm Raw Saxil Scar Skel Slings Sow Stain Swin Thor Thur Toft Ulf Ur Wad Whel Wig'),
    end: { g: w('by by thorpe thwaite ton ham ley toft holme'), f: w('by beck ford holme'), h: w('thwaite side by fell'), m: w('by wick scar') },
    vor: [['Great ', 0.03], ['Little ', 0.04], ['Nether ', 0.02], ['Kirk', 0.02]] },
  // Kent und Sussex
  enK: { wurzel: w('Ash Bet Bid Brench Cran Fris Gold Had Hawk Hor Lam Mar Nor Pens Pet Rol Sand Shad Smar Ten Ward Wit'),
    end: { g: w('den hurst field ham ley stead'), f: w('bourne bridge ford'), h: w('den hurst ley'), m: w('gate stone wick') } },
  // Cornwall
  kw: { muster: (r, l) => pick(r, w('Tre Tre Pol Pen Lan Bos Car Ros')) + pick(r, w('gothan worgey vean lowarren goose dinnick mellin fenten nance dower vose meneth hale wartha kenning')) },
  // Wales
  cy: { muster: (r, l) => {
    if (r() < 0.35) return 'Llan' + pick(r, w('deilo gadog dewi badarn fair ilar gynog dyfri dinam idloes wenog fihangel gwyfan elli'));
    const a = l.includes('f') ? pick(r, w('Aber Pont Nant Rhyd Cwm')) : l.includes('h') ? pick(r, w('Pen Bryn Moel Cefn Craig')) : l.includes('m') ? pick(r, w('Porth Aber Trwyn')) : pick(r, w('Tre Maes Caer Bod Tal Llys Pen Bryn'));
    return a + pick(r, w('-y-groes wen du fach fawr gwyn goch -y-coed -y-dre hafod celyn gwern llwyn derwen onnen')).replace(/^-/, '-');
  } },
  // Schottland, Tiefland
  scL: { wurzel: w('Ald Bal Bar Bon Cam Car Craw Dal Dun Ed Fal Gar Gil Glad Had Hay Kel Kil Lin Mid Mor New Pen Pres Rox Salt Sorn Stobs Tor Win Yet'),
    end: { g: w('ton toun law side kirk ham ford burn'), f: w('burn ford mouth haugh'), h: w('law side hope knowe'), m: w('haven ness wick') } },
  // Schottland, gälisches Hochland und Galloway
  gd: { muster: (r, l) => {
    const a = l.includes('f') ? pick(r, w('Inver Aber Strath Ach Bal')) : l.includes('h') ? pick(r, w('Ard Ben Dun Craig Auch Kin')) : l.includes('m') ? pick(r, w('Port Ard Kil Inver')) : pick(r, w('Bal Auch Kil Dal Kin Pit Ach Tulli'));
    return a + pick(r, w('more beg dhu glass nacraig nashee lochy gowan ruthven bae garve iemore inver lie arroch dallach mhor beith fearn'));
  } },
  // Irland
  ga: { muster: (r, l) => {
    const a = l.includes('f') ? pick(r, w('Ath Bally Inish Clon Kil')) : l.includes('h') ? pick(r, w('Knock Drum Ard Carrick Slieve')) : l.includes('m') ? pick(r, w('Carrick Ros Kil Bally')) : pick(r, w('Bally Kil Clon Drum Rath Tully Derry Lis Ard Ennis'));
    return a + pick(r, w('more beg keel duff glass nagh na ard reagh boy crea carra managh owen loughan gar fin sallagh brack nure'));
  } },
  // Normandie
  nd: { wurzel: w('Ama Anger Aube Bec Beuze Brique Cri Cro Dou Ecque Fau Gonne Grain Hau Hon Lille Mane Mau Ner Octe Quette Ra Rouxme Sasse Sotte Tanc Toc Tour Va Yve'),
    end: { g: w('ville ville tot mesnil beuf court lande'), f: w('bec fleur ville tot'), h: w('mont tot ville'), m: w('fleur ville bec quetot') },
    vor: [['Le Mesnil-', 0.06]] },
  // Nordfrankreich, Pikardie, Champagne, Île-de-France
  fr: { wurzel: w('Ablon Ambl Arm Aub Aul Bail Bazo Belle Bonne Bou Brév Brie Cham Chanto Charm Chau Chev Cor Cour Dam Esp Fla Fon Font Gen Gis Gour Hard Herm Ivr Jou Lan Lor Mar Mau Mon Nan Neu Noir Oiss Pom Pont Roch Ros Sa Sau Sen Sois Ver Vil'),
    end: { g: w('ville court y ay igny iers on ancourt eville ainville'), f: w('val ville-sur-Eau pont ay'), h: w('mont mont-le-Vieux roche'), m: w('ville ques') },
    heilig: { p: 0.1, n: w('Saint-Martin Saint-Germain Saint-Aubin Saint-Hilaire Saint-Rémy Saint-Médard Saint-Didier Sainte-Colombe Saint-Loup Saint-Denis'), z: w('-des-Champs -du-Bois -la-Forêt -le-Vieux -en-Plaine -des-Prés -aux-Bois -le-Petit') },
    vor: [['Le ', 0.03]] },
  // Bretagne
  br: { muster: (r, l) => pick(r, w('Plou Plé Lan Tré Ker Loc Pen Guer')) + pick(r, w('ergat ivy mel nevez goat dern hoarn bihan vras guen ouen ec ezec idy aven lec')) },
  // Poitou, Anjou, Limousin
  aqN: { wurzel: w('Aubin Bell Bourn Bress Chal Champ Chauv Coul Font Gen Jarn Lus Mar Mell Mir Mont Press Roch Saug Sav Thour Vaux Vers Vill'),
    end: { g: w('é ay euil ac on eil ière ignac'), f: w('é ay euil'), h: w('mont ac'), m: w('ière ais') },
    heilig: { p: 0.08, n: w('Saint-Martin Saint-Jean Saint-Hilaire Sainte-Radegonde Saint-Savin'), z: w('-de-Lande -du-Bois -des-Prés -la-Plaine') } },
  // Gascogne
  gas: { wurzel: w('Arz Aub Bar Bas Caz Cast Dax Esp Gab Hag Lab Lag Laur Lesc Mau Mont Nav Orth Pey Sau Sorb Tar'),
    end: { g: w('os ac an ein ède ous ost'), f: w('os ein ac'), h: w('os ède'), m: w('os osse') } },
  // Okzitanien, Languedoc, Provence
  oc: { wurzel: w('Albi Aur Aut Aig Bal Bel Bram Cab Cal Cast Caux Font Gail Gin Lau Lav Lom Mar Maz Mur Pez Puy Roque Sauv Ser Sorz Taur Ven Vil'),
    end: { g: w('ac an argues ens ols ès anne as ian'), f: w('argues ens ac'), h: w('ac anne'), m: w('argues ane') },
    heilig: { p: 0.08, n: w('Sant_Martin Sant_Joan Santa_Maria Sant_Peire Sant_Esteve Sant_Pons'), z: w('_de_la_Sèrra _del_Bòsc _de_Cauna _del_Riu') },
    vor: [['Castèl', 0.04], ['Vilanòva ', 0.02]] },
  // Burgund, Savoyen, Dauphiné
  frp: { wurzel: w('Ambér Bal Bel Bour Chal Chamb Chap Chav Cor Cul Font Grand Jarr Mar Mon Mor Pont Rom Sal Ser Tour Vaul Vil Voir'),
    end: { g: w('ieu ey ans ange az oz ier as'), f: w('ieu ans ey'), h: w('ieu oz az'), m: w('ey ans') } },
  // Flandern
  vl: { wurzel: w('Adeg Ard Belle Bev Bier Bos Dend Eek Elver Ever Gav Hol Hoo Ing Kem Koe Lede Lich Lov Mer Mold Nev Oost Pit Rumb Sint Tiel Vlam Wak Wes Wing Zed'),
    end: { g: w('gem hem kerke zele hove inge ghem'), f: w('beke dijk brugge gem'), h: w('berg hove'), m: w('kerke duin') } },
  // Pikardie und Hennegau (Westflandern-Süd)
  pic: { wurzel: w('Avel Ber Bou Cour Cuinch Fam Fres Gon Haut Hou Lam Mar Nœux Quié Rou Sain Vau Wav'),
    end: { g: w('ain ies court ehem ghem ville'), f: w('ain ies'), h: w('mont ain'), m: w('ques ain') } },
  // Holland, Seeland, Utrecht, Geldern
  nl: { wurzel: w('Aal Ab Bem Bod Bos Bruin Dalf Ed Gor Har Heem Hil Hoog Lek Lis Loos Mon Naar Nieuw Oud Puur Rijs Sas Schoon Stol Vee Velp Ven Voor War Wou Zand Zwam'),
    end: { g: w('hem dorp woude loo wijk sel horst broek'), f: w('dam recht drecht dijk'), h: w('berg loo'), m: w('dam wijk duin'), } },
  // Friesland
  fy: { wurzel: w('Akker Bols Dokk Ferw Gaast Hall Holl Jor Koll Lann Marss Oost Pinn Raerd Sexb Stiens Tjall Wier'),
    end: { g: w('um wert wâld werd'), f: w('um werd'), h: w('wâld um'), m: w('um werd') } },
  // Lothringen, Luxemburg (deutsch-romanischer Grenzraum)
  lo: { wurzel: w('Bett Boul Dalh Ett Folsch Gand Heng Hett Kett Mond Rem Rod Schif Ted Uck Volm Waldr'),
    end: { g: w('ange ingen ange ach'), f: w('ange ach'), h: w('ange ingen'), m: w('ange') } },
  // Deutsch, Norden (Sachsen, Westfalen, Holstein)
  deN: { wurzel: w('Alt Bar Beck Bev Bok Born Bram Brock Bucks Dann Eick Elm Fall Ganders Grob Hal Hems Heid Hol Horn Jork Kirch Lan Lohn Mel Nien Oster Rad Rodd Sand Schar Seh Stein Sud Twis Wal Wenn Wes Wild Win'),
    end: { g: w('dorf hausen hagen horst stedt büttel beck lohe rode feld'), f: w('furt brück beck bek fleth'), h: w('berg rode stein'), m: w('wik siel fleth') },
    vor: [['Groß ', 0.03], ['Klein ', 0.03], ['Wester', 0.015], ['Oster', 0.015]] },
  // Thüringen, Harz, Altmark
  deM: { wurzel: w('Ahl Arn Asch Ball Bisch Bonn Bür Döll Eis Ell Ers Gers Gold Gün Hall Hel Kalt Kel Lim Lohn Mens Mark Nord Ost Ritt Rot Schwab Seh Stein Teut Uf Wal Weid Wen Wilh'),
    end: { g: w('leben stedt rode hausen dorf ingen feld'), f: w('furt bach au brücken'), h: w('rode berg stein'), m: w('stedt') },
    vor: [['Groß', 0.03], ['Wenigen', 0.02], ['Nieder', 0.03], ['Ober', 0.03]] },
  // Rheinland, Hessen, Pfalz
  deW: { wurzel: w('Alf Ander Bell Bens Bor Dier Duis Elz Erp Flam Ger Hach Hamm Herr Höh Iver Kalt Kerp Lahn Lind Meck Mett Nier Ode Ret Ros Sieg Sinz Udel Wald Weil Wiss'),
    end: { g: w('heim bach rath scheid weiler hausen dorf'), f: w('bach born furt'), h: w('scheid berg rath'), m: w('heim') },
    vor: [['Ober', 0.03], ['Nieder', 0.03]] },
  // Schwaben, Franken, Baiern
  deS: { wurzel: w('Aich Alt Bann Bies Bött Bur Dettel Dinkel Ehn Eggen Ell Erl Fisch Frick Geis Gund Hag Hard Hölz Jett Kalt Kirch Lauch Lein Mind Mühl Nessel Ott Pfaff Reich Schlier Stock Tann Uhl Wald Wein Wolf'),
    end: { g: w('ingen hausen hofen dorf ach weiler stetten kirchen'), f: w('ach bach furt brunn'), h: w('berg egg stetten'), m: w('ingen') },
    vor: [['Ober', 0.03], ['Unter', 0.03], ['Alt', 0.02]] },
  // Österreich, Steiermark, Kärnten
  bai: { wurzel: w('Ab Aich Asch Berg Ebers Ed Eggen Feld Gars Gmünd Gött Grub Hart Hof Ips Kirch Kremb Lam Leon Maut Mur Ober Perch Pött Rams Reich Rohr Schwarz Stein Traun Wald Weiß Zist'),
    end: { g: w('ing dorf kirchen stetten hofen au egg leiten'), f: w('au bach ach furt'), h: w('egg berg leiten'), m: w('au') },
    heilig: { p: 0.05, n: w('St._Martin St._Georgen St._Ulrich St._Veit St._Oswald St._Leonhard'), z: w('_am_Bach _im_Walde _an_der_Leiten _am_Anger') } },
  // Kärnten und Untersteiermark (slawisch)
  slo: { wurzel: w('Bel Bisch Dob Feist Glan Gor Grad Kam Kot Lieb Lind Pod Ras Sel Strug Tref Wudm Zell'),
    end: { g: w('nitz ach ing itz ach'), f: w('nitz ach'), h: w('itz ach'), m: w('nitz') } },
  // Schweiz, deutsch
  chD: { wurzel: w('Aff Bauma Bül Dürn Eff Egl Elgg Flaach Gossau Hin Hütt Kyb Lang Lufing Maur Neft Ober Pfäff Rafz Rüti Seuz Stall Tur Uster Weiach Wila Zell'),
    end: { g: w('ikon wil ingen matt dorf hausen'), f: w('ikon wil bach'), h: w('egg berg wil'), m: w('wil') } },
  // Schweiz, welsch
  chF: { wurzel: w('Arn Aub Bav Bus Chav Coss Cug Eclé Ecu Fen Gim Lign Moll Pomp Prév Rom Sull Vufl'),
    end: { g: w('ens y ex az ier'), f: w('ens ex'), h: w('az oz'), m: w('ens') } },
  // Italienisch, Norden
  it: { wurzel: w('Alb Bagn Barz Bern Bors Brem Cad Calv Card Cas Ced Corn Cuz Fior Gall Gorg Lav Lom Marz Mons Mor Orz Pant Piev Ponz Quart Rov Sab Sest Torr Trez Varz Vill'),
    end: { g: w('ano ate ago ello ola engo ino igo one asco'), f: w('ano ate ago engo'), h: w('ello ola asco'), m: w('ano ella') },
    heilig: { p: 0.1, n: w('San_Martino San_Giorgio Santa_Maria San_Pietro San_Lorenzo Sant\'Andrea San_Michele San_Zeno'), z: w('_in_Campo _al_Monte _di_Sotto _in_Piano _alle_Fonti _in_Bosco _di_Sopra') },
    vor: [['Castel', 0.03], ['Villa', 0.03], ['Borgo ', 0.02], ['Monte', 0.02], ['Ponte', 0.015]] },
  // Italienisch, Süden
  itS: { wurzel: w('Acer Ales Aulet Bisa Bucc Calv Camp Cas Ciro Cutr Gioi Laur Mart Mels Mol Muro Nard Orsom Pagl Pisc Rapol Sant Scal Sorb Ten Turs Vall Zung'),
    end: { g: w('ano ello ito ara oli ina ina ìa'), f: w('ano ito ara'), h: w('ello ara oli'), m: w('ito ano ara') },
    heilig: { p: 0.1, n: w('San_Nicola San_Vito Santa_Lucia San_Basilio San_Giovanni Santa_Caterina San_Leucio'), z: w('_in_Piano _al_Mare _di_Sopra _del_Bosco _alle_Grotte') },
    vor: [['Casal', 0.04], ['Rocca', 0.04], ['Torre ', 0.02]] },
  // Sizilien (arabische Ortsnamen)
  scn: { muster: (r, l) => {
    if (r() < 0.25) return pick(r, w('San Santa')) + ' ' + pick(r, w('Biagio Calogero Cono Fratello Ninfa Teodoro Venera Agata Filippo'));
    const a = l.includes('m') ? pick(r, w('Marsa Mars Calta')) : l.includes('h') ? pick(r, w('Calta Gibil Gibel Calata')) : l.includes('f') ? pick(r, w('Racal Rahal Favara Gal')) : pick(r, w('Racal Rahal Misil Calta Benn Gibil Mezzo'));
    return a + pick(r, w('buturo bellotta nissetta mauro fami vardo nuovo meni rossa mendola biano ianni gerace scibetta vuturo'));
  } },
  // Korsika
  co: { wurzel: w('Alzon Albert Bocogn Calc Casam Cor Ghis Lent Mor Nocar Ocan Pietr Quenz Sart Vezz Zic'),
    end: { g: w('acciu ellu ule ani inu'), f: w('acciu ellu'), h: w('ellu ule'), m: w('acciu inu') },
    heilig: { p: 0.15, n: w('Santa_Lucia San_Gavinu Santu_Petru San_Martinu Santa_Reparata'), z: w('_di_Mercuriu _di_Tallà _d\'Orezza _di_Moriani') } },
  // Kastilisch und Leonesisch
  es: { wurzel: w('Alb Alcub Arenill Bobad Cabez Calz Carr Cast Cigal Ciru Coll Espin Fresn Hontan Lagun Maz Mor Muñ Navar Olm Pedr Quint Ren Robl Sald Sot Torquem Valb Villal Zarz'),
    end: { g: w('illa ejo uela ales ares ón ero illo osa'), f: w('ejo illa ares'), h: w('ales osa ón'), m: w('ejo illa') },
    heilig: { p: 0.1, n: w('San_Martín Santa_María San_Pedro San_Juan Santiago San_Millán San_Esteban Santa_Eulalia'), z: w('_de_la_Vega _del_Monte _de_Arriba _del_Campo _de_la_Sierra _de_Abajo _del_Río') },
    vor: [['Villa', 0.06], ['Valde', 0.03], ['Castro', 0.02], ['Fuente', 0.02], ['Torre', 0.015]] },
  // Galicisch
  gl: { wurzel: w('Agr Arz Bandeir Boim Cambr Carball Castr Cerdeir Fieit Lour Merl Moreir Our Pen Rebord Sobr Tour Vil'),
    end: { g: w('elo iño ela ido eira al'), f: w('elo eira'), h: w('elo ela'), m: w('eira iño') },
    heilig: { p: 0.15, n: w('Santa_Mariña San_Xoán San_Martiño Santa_Baia San_Pedro Santiago'), z: w('_de_Ribeira _do_Monte _de_Abaixo _de_Arriba') } },
  // Baskisch (Navarra Nord)
  eu: { muster: (r, l) => pick(r, w('Etxe Iri Uri Olabe Arra Zubi Ibar Larr Goñ Oiar Ezka Lizar Berro Ait')) + pick(r, w('ain oz ate eta iz ika ibar aga aldea berri buru ondo')) },
  // Katalanisch
  ca: { wurzel: w('Alb Bell Bons Cabr Cald Cast Cerv Font Gual Llad Llor Mal Mas Mont Olv Pals Ribe Sall Sol Tor Ull Vall Vil'),
    end: { g: w('ell et ers à ana ós er'), f: w('ell et ers'), h: w('ell à ós'), m: w('et ers') },
    heilig: { p: 0.12, n: w('Sant_Martí Santa_Maria Sant_Pere Sant_Joan Sant_Vicenç Sant_Feliu Santa_Eulàlia'), z: w('_de_la_Serra _del_Pla _de_Riu _de_Vilamajor _sa_Costa _de_Llierca') },
    vor: [['Vila', 0.05], ['Castell', 0.04], ['Mas ', 0.02], ['Coll', 0.02]] },
  // Portugiesisch
  pt: { wurzel: w('Alv Arc Barc Bem Cab Cant Carv Cast Cerz Fafe Fig Gond Lous Mac Mes Mog Ol Pen Pinh Rib Sabr Soure Tab Tond Vouz'),
    end: { g: w('elo inha ães ela osa eira al ido'), f: w('eira elo al'), h: w('elo osa'), m: w('eira inha') },
    heilig: { p: 0.1, n: w('São_Martinho São_Pedro Santa_Maria São_João Santa_Comba São_Mamede São_Romão'), z: w('_de_Ribeira _do_Monte _de_Cima _da_Várzea _de_Baixo') },
    vor: [['Vila ', 0.04], ['Quinta ', 0.02], ['Ribeira ', 0.015]] },
  // al-Andalus (arabische Ortsnamen)
  ar: { muster: (r, l) => {
    const a = l.includes('f') ? pick(r, w('Guadal Guadi Alcan Ben')) : l.includes('h') ? pick(r, w('Calat Alcal Gibal Alca Medina')) : l.includes('m') ? pick(r, w('Almu Marbel Alm Rabit')) : pick(r, w('Bena Beni Al Alca Almo Rahal Medina Alque Mor'));
    return a + pick(r, w('mejí colea cázar nastir zarán berit jarafe muñécar gazul tara ruz baida jaraz hama rata cudia rifa'));
  } },
  // Ungarisch
  hu: { muster: (r, l) => {
    if (r() < 0.12) return pick(r, w('Szent')) + pick(r, w('márton györgy miklós péter lászló iván király andrás mihály jakab imre'));
    const v = r() < 0.18 ? pick(r, w('Nagy Kis Fel Al Új Ó Felső Alsó')) : '';
    const a = pick(r, w('Bér Szil Tölgy Kő Nyír Fehér Ludas Kereki Sár Mező Tót Rác Szeg Bodo Bátor Csány Dob Eger Fok Gyar Har Ja Kál Lak Mány Nádas Ors Pát Rét Som Tard Vár Zsám'));
    const e = l.includes('f') ? pick(r, w('réve hida laka szeg')) : l.includes('h') ? pick(r, w('halom hegy kő vár')) : pick(r, w('falva háza egyháza telek szeg föld lak i d'));
    return (v ? v : '') + (v ? a.toLowerCase() : a) + e;
  } },
  // Kroatisch und Slawonisch
  hr: { wurzel: w('Bel Bukov Brez Dub Gor Grab Kamen Krapin Lip Lud Mar Nov Pod Rud Sel Slat Topol Ver Vid Zagor'),
    end: { g: w('ica ovac ec ina ci ane je'), f: w('ica ovac ec'), h: w('ina ec ovac'), m: w('ica ina') },
    heilig: { p: 0.06, n: w('Sveti_Ivan Sveti_Križ Sveti_Petar Sveta_Nedelja Sveti_Juraj'), z: w('_Zelina _na_Brdu _Žabno _u_Polju') } },
  // Slowakisch (Oberungarn)
  sk: { wurzel: w('Bab Bel Brez Dol Dub Hran Kam Kost Lehot Lip Lúč Mal Nov Pod Pov Rad Sen Slat Strelc Trn Vrb Záh'),
    end: { g: w('ovce any ice ová ín ec'), f: w('ovce any ec'), h: w('ová ín ec'), m: w('any') },
    vor: [['Horná ', 0.03], ['Dolná ', 0.03], ['Nová ', 0.02]] },
  // Tschechisch (Böhmen, Mähren)
  cs: { wurzel: w('Bran Bud Chlum Dob Dub Hostiv Hrad Kun Lib Lhot Mil Mnich Nem Pros Rad Slav Stráž Svět Tuch Újezd Vlk Vrch Zbir'),
    end: { g: w('ice ov any ín ec ky ná'), f: w('ice any ec'), h: w('ov ín ec'), m: w('ice') },
    vor: [['Horní ', 0.03], ['Dolní ', 0.03], ['Nová ', 0.02], ['Stará ', 0.02]] },
  // Wendisch (östlich von Elbe und Saale, Pommern, Mecklenburg)
  wend: { wurzel: w('Bors Bel Dob Gol Gust Kar Kot Krem Lub Lüb Mal Pod Prit Rad Sel Stra Tes Wit Zar Zeh Sar Lenz Lass Gram Teschen Rak Brün Jab Kam Kit Mirow Pütz'),
    end: { g: w('itz ow in witz enz ick low kow now nitz'), f: w('itz ow enz'), h: w('ow nitz in'), m: w('ow in itz') },
    vor: [['Groß ', 0.03], ['Klein ', 0.03], ['Wendisch ', 0.02]] },
  // Polnisch
  pl: { wurzel: w('Dęb Brzez Lip Grab Kozł Wilk Sokol Bor Strzel Mił Rad Bogusz Jarosz Krzyw Łęk Mal Nies Olsz Pias Rud Siedl Ślęz Trzc Wierzb Zabł Żyr Gostk Kłecz Pniew Bierz'),
    end: { g: w('owo ice in ów ki no ec owice'), f: w('owice ice ów'), h: w('owo ów in'), m: w('owo in') },
    vor: [['Wola ', 0.04], ['Dąbrowa ', 0.02], ['Nowa ', 0.02], ['Stary ', 0.02], ['Ostrów ', 0.015]] },
  // Pruzzisch
  prz: { wurzel: w('Ger Waldi Sambi Rud Kaltep Pobeth Lap Gird Kun Til Wars Malg Pill Tolk Kaym Laut Nad Pog Quer Sudau Tap Wil'),
    end: { g: w('ken iten auten keim lauken garben appe ainen'), f: w('appe upp ken'), h: w('garben iten'), m: w('keim ken') } },
  // Dänisch (Jütland, Inseln, Schonen)
  da: { wurzel: w('Ag Bal Ber Bjer Bred Dal Eg Elle Fjel Gan Gjer Has Hed Hol Hor Kirke Kol Lin Lund Mar Ning Ols Ring Rud Sand Skov Snejb Sol Stub Tarm Tjær Ul Vej Vor'),
    end: { g: w('by rup lev løse sted toft bølle inge ager strup'), f: w('by sted åby'), h: w('bjerg høj lev'), m: w('by næs vig') } },
  // Schwedisch
  sv: { wurzel: w('Al Ask Berg Björk Bred Dal Ek Fors Grän Hag Hall Hed Hög Kil Lid Lin Ljung Mal Nor Rid Sand Sjö Skog Sten Sval Tör Ulv Vad Vall Ög'),
    end: { g: w('by sta torp hult ryd inge tuna berga åker'), f: w('by sta ås forsa'), h: w('hult berga ås'), m: w('vik by näs') } },
  // Norwegisch
  no: { wurzel: w('Ask Berg Bjør Bø Dal Eid Fjell Gran Haug Hol Hov Kvål Lund Mo Nes Ry Sand Skog Sol Stav Strand Tveit Vang Vik'),
    end: { g: w('stad heim rud set land eid'), f: w('dal elv rud'), h: w('heim set haug'), m: w('vik nes stad') } },
};
// Heilige: Unterstriche stehen in den Tabellen für Leerzeichen innerhalb eines Namens
for (const k of Object.keys(SPR)) {
  const h = SPR[k].heilig;
  if (h) { h.n = h.n.map((s) => s.replace(/_/g, ' ')); h.z = h.z.map((s) => s.replace(/_/g, ' ')); }
}

// ---------------------------------------------------------------- Sprache an der Stelle
function sprache(p) {
  const { r, lon, lat } = p;
  switch (r) {
    case 'en':
      if (lon < -4.6) return 'kw';
      if (lon > -0.7 && lat < 51.5) return 'enK';
      if (lat > 53.3 || (lat > 52.4 && lon > -1.5)) return 'enN';
      return 'en';
    case 'wa': return lon > -4.6 && lat < 51.8 && lon < -4.4 ? 'en' : 'cy';
    case 'sc': return lat < 56.0 && lon > -4.3 ? 'scL' : 'gd';
    case 'ir': return 'ga';
    case 'nd': return 'nd';
    case 'fr': return lon < -2.2 && lat > 47.2 ? 'br' : 'fr';
    case 'fl': return lat < 50.6 ? 'pic' : 'vl';
    case 'nl': return lat > 52.85 ? 'fy' : lat < 50.3 ? 'lo' : 'nl';
    case 'aq': return lat < 44.6 && lon < 0.8 ? 'gas' : lat < 45.5 ? 'oc' : 'aqN';
    case 'ok': return 'oc';
    case 'rh': return lat > 47.8 && lon > 6.8 ? 'deW' : lat < 44.9 ? 'oc' : 'frp';
    case 'ko': return 'co';
    case 'ch': return lat < 46.35 ? 'it' : lon < 7.15 ? 'chF' : 'chD';
    case 'at': return lat < 47.0 && lon > 13.6 ? 'slo' : 'bai';
    case 'de':
      if (lon > 12.1 && lon < 18.9 && lat > 48.6 && lat < 50.95 && !(lon < 13.9 && lat < 49.3)) return 'cs';
      if (lon > 15.0 && lat < 51.6) return 'pl';
      if ((lon > 11.4 && lat > 51.2) || lon > 12.6) return 'wend';
      if (lon < 8.0 && lat < 51.6) return 'deW';
      if (lat < 49.6) return 'deS';
      if (lat < 52.4 && lon > 9.6) return 'deM';
      return 'deN';
    case 'dk': return 'da';
    case 'se': return 'sv';
    case 'no': return 'no';
    case 'pl': return 'pl';
    case 'pr': return lon < 19.4 ? 'wend' : 'prz';
    case 'hu':
      if (lat < 45.9 && lon < 19.3) return 'hr';
      if (lat > 48.1 && lon < 21.6) return 'sk';
      return 'hu';
    case 'it': return 'it';
    case 'si': return lat < 38.3 && lon < 15.66 ? 'scn' : 'itS';
    case 'ka': return 'es';
    case 'le': return lon < -7.0 && lat > 41.8 ? 'gl' : 'es';
    case 'na': return lat > 42.55 ? 'eu' : 'es';
    case 'ar': return lon > 0.55 ? 'ca' : 'es';
    case 'pt': return lat > 41.85 ? 'gl' : 'pt';
    case 'an': return 'ar';
    default: return 'fr';
  }
}

// ---------------------------------------------------------------- Ein Name
function bilde(L, r, lage) {
  if (L.muster) return L.muster(r, lage);
  if (L.heilig && r() < L.heilig.p) return pick(r, L.heilig.n) + pick(r, L.heilig.z);
  const art = lage.includes('f') && r() < 0.55 ? 'f' : lage.includes('h') && r() < 0.5 ? 'h' : lage.includes('m') && r() < 0.6 ? 'm' : 'g';
  let n = null;
  for (let t = 0; t < 12 && !n; t++) n = fuge(pick(r, L.wurzel), pick(r, L.end[art]));
  if (!n) return '';
  for (const [v, p] of L.vor || []) if (r() < p) { n = v.endsWith(' ') || v.endsWith('-') ? v + n : v + n.toLowerCase(); break; }
  return n;
}

const vergeben = new Set(SETTLEMENTS.filter((s) => !s.klein).map((s) => s.name.toLowerCase()));
const lageVon = (p) => (p.fluss ? 'f' : '') + (p.strasse ? 's' : '') + (p.meer ? 'm' : '') + (p.huegel >= 20 ? 'h' : '');
const out = [], proSprache = {};
platz.forEach((p, i) => {
  const lang = sprache(p), L = SPR[lang], lage = lageVon(p);
  const r = rngFrom(hash(`${p.x},${p.y}`));
  let name = null;
  for (let t = 0; t < 80 && !name; t++) { const n = gross(bilde(L, r, lage).trim()); if (n.length > 2 && !vergeben.has(n.toLowerCase())) name = n; }
  if (!name) throw new Error(`Kein freier Name bei ${p.x},${p.y} (${lang})`);
  vergeben.add(name.toLowerCase());
  proSprache[lang] = (proSprache[lang] || 0) + 1;
  out.push([`df${i}`, name, p.lon, p.lat, p.r, lage]);
});

const kopf = `// Kleine Dörfer in den Lücken zwischen den Orten (DESIGN.md „Mehr Dörfer“), ${out.length} Stück.
// Erzeugt mit tools/doerfer_platz.cjs (Plätze) und tools/doerfer_namen.mjs (Namen); nicht von Hand ändern.
// Je Dorf: Kennung, Name, Länge, Breite, Gegend, Lage (f Fluss, s Straße, m Meer, h Hügel)
`;
const zeilen = out.map((d) => `  [${d.map((v) => JSON.stringify(v)).join(', ')}],`).join('\n');
fs.writeFileSync(OUT, `${kopf}export const DOERFER = [\n${zeilen}\n];\n`);
console.log(`${out.length} Dörfer geschrieben nach ${path.relative(ROOT, OUT)}`);
console.log(JSON.stringify(proSprache));
const probe = {}; for (const d of out) { const l = sprache(platz[+d[0].slice(2)]); (probe[l] = probe[l] || []).length < 6 && probe[l].push(d[1]); }
for (const [l, n] of Object.entries(probe)) console.log(l.padEnd(5), n.join(', '));

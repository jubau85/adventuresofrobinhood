// Namen der Herren und Bischöfe um 1194: in der Sprache ihres Landes, historisch, wo bekannt.
// - HN_FIX: Amtsinhaber um 1194 je Herr (b:<Ort> für Bischöfe an ihrer Kathedrale, g:<Gebiet> für die Herren der Karte 1194)
// - HN_GLEICH: Gebiete, die derselbe Mann hält wie ein anderes; er erscheint nur einmal und reist zwischen seinen Sitzen
// - hnRegional(): deutsche Namensformen aus der Karte („Wilhelm von Tournebu“) in der Landessprache („Guillaume de Tournebu“)
// - hnErfinde(): ein Name aus der Gegend für Ämter ohne überlieferten Inhaber und für Nachfolger
// Titel bleiben deutsch (Graf, Bischof, Sheriff), die Namen nicht.
import { KIND_NAMEN } from './familie.js';

// Gebiet → Herr, der es zusätzlich hält
export const HN_GLEICH = {
  hexham: 'b:york', westfalen: 'b:koeln', speyer: 'b:speyer', erfurt: 'b:mainz', lowicz: 'b:gnesen', neisse: 'b:breslau',
  bornholm: 'b:lund', havn: 'b:lund', toledo: 'b:toledo', kielce: 'b:krakau', metz: 'b:metz',
  glamorgan: 'g:gloucester', leinster: 'g:pembroke', masowien: 'g:sandomierz', kujawien: 'g:sandomierz', leczyca: 'g:sandomierz',
  hessen: 'g:thueringen', hennegau: 'g:flandern', venaissin: 'g:toulouse', molina: 'g:narbonne',
  // Sheriff von Yorkshire war 1194 Erzbischof Geoffrey; Somerset und Dorset hielt der Graf von Salisbury, Essex der Kanzler
  // William Longchamp, Bischof von Ely
  westriding: 'b:york', northriding: 'b:york', eastriding: 'b:york', dorset: 'g:wiltshire', somerset: 'g:wiltshire', essex: 'b:ely',
};

// Amtsinhaber um 1194: { n: Name in der Landessprache, t: Titel (sonst der aus der Karte), f: weiblich }
export const HN_FIX = {
  // Al-Andalus und die Balearen: der Kalif der Almohaden und der Emir der Banu Ghaniya
  'g:andalus': { t: 'Kalif', n: 'Abu Yusuf Yaqub al-Mansur' }, 'g:mallorca': { t: 'Emir', n: 'Abd Allah ibn Ishaq ibn Ghaniya' },
  // England, Wales, Schottland, Irland
  'b:york': { n: 'Geoffrey Plantagenet' }, 'b:durham': { n: 'Hugh du Puiset' }, 'b:lincoln': { n: 'Hugh of Avalon' },
  'b:worcester': { n: 'Henry de Sully' }, 'b:standrews': { n: 'Roger de Beaumont', t: 'Bischof' },
  'b:armagh': { n: 'Tommaltach Ua Conchobair' }, 'g:armagh': { n: 'Tommaltach Ua Conchobair', t: 'Erzbischof' },
  'b:tuam': { n: 'Cadla Ua Dubthaig' }, 'b:dunkeld': { n: 'John Scot' }, 'b:aberdeen': { n: 'Matthew Kinninmund' },
  'g:huntingdonshire': { n: 'David of Huntingdon' }, 'g:bury': { n: 'Samson', t: 'Abt' }, 'g:wiltshire': { n: 'William FitzPatrick' },
  'g:gloucester': { n: 'John', t: 'Prinz' }, 'g:caithness': { n: 'Harald Maddadsson', t: 'Jarl' },
  'g:argyll': { n: 'Ragnall mac Somairle', t: 'Herr' },
  // Frankreich, Okzitanien, Flandern
  'b:reims': { n: 'Guillaume aux Blanches Mains' }, 'g:flandern': { n: 'Baudouin VIII.' },
  'g:luxemburg': { n: 'Henri l’Aveugle' }, 'g:bretagne': { n: 'Constance', t: 'Herzogin', f: 1 },
  'g:champagne': { n: 'Marie', t: 'Gräfin', f: 1 }, 'g:nevers': { n: 'Pierre de Courtenay', t: 'Graf' },
  'g:narbonne': { n: 'Pedro Manrique de Lara', t: 'Vizegraf' },
  'g:montpellier': { n: 'Guilhem VIII.' },
  // Reich, Polen, Pommern
  'b:krakau': { n: 'Pełka' }, 'b:metz': { n: 'Bertram' }, 'g:pommern': { n: 'Anastazja', t: 'Herzogin', f: 1 },
  'g:krakau': { n: 'Kazimierz der Gerechte', t: 'Herzog' }, 'g:sandomierz': { n: 'Leszek der Weiße', t: 'Herzog' },
  // Recherche 1194 (Sheriffs nach der Pipe Roll Michaelis 1194, Bischöfe und Äbte nach den Bischofslisten)
  "g:northumberland": { n: "Hugh Bardolf", t: "Sheriff" },
  "g:cumberland": { n: "William FitzAldelm", t: "Sheriff" },
  "g:westmorland": { n: "Hugh Bardolf", t: "Sheriff" },
  "g:lancashire": { n: "Theobald Walter", t: "Sheriff" },
  "g:nottinghamshire": { n: "William Brewer", t: "Sheriff" },
  "g:lincolnshire": { n: "Simon de Kyme", t: "Sheriff" },
  "g:shropshire": { n: "William FitzAlan", t: "Sheriff" },
  "g:staffordshire": { n: "Hugh Bardolf", t: "Sheriff" },
  "g:northamptonshire": { n: "Simon of Pattishall", t: "Sheriff" },
  "g:cambridgeshire": { n: "Reginald de Argentan", t: "Sheriff" },
  "g:suffolk": { n: "Osbert de Longchamp", t: "Sheriff" },
  "g:middlesex": { n: "Robert Besant", t: "Sheriff" },
  "g:bedfordshire": { n: "Simon de Beauchamp", t: "Sheriff" },
  "g:buckinghamshire": { n: "Simon de Beauchamp", t: "Sheriff" },
  "g:berkshire": { n: "Philip fitz Robert", t: "Sheriff" },
  "g:kent": { n: "William of St Mardal", t: "Sheriff" },
  "g:worcestershire": { n: "William de Beauchamp", t: "Sheriff" },
  "g:herefordshire": { n: "Roger fitz Maurice", t: "Sheriff" },
  "b:chartres": { n: "Renaud de Mouçon", t: "Bischof" },
  "b:laon": { n: "Roger de Rozoy", t: "Bischof" },
  "b:orleans": { n: "Henri de Dreux", t: "Bischof" },
  "b:clermont": { n: "Gilbert", t: "Bischof" },
  "b:lemans": { n: "Hamelin", t: "Bischof" },
  "b:tours": { n: "Barthélemy de Vendôme", t: "Erzbischof" },
  "b:poitiers": { n: "Guillaume Tempier", t: "Bischof" },
  "b:toulouse": { n: "Fulcrand", t: "Bischof" },
  "b:arles": { n: "Imbert d'Aiguières", t: "Erzbischof" },
  "b:besancon": { n: "Amédée de Tramelay", t: "Erzbischof" },
  "b:strassburg": { n: "Konrad von Hüneburg", t: "Bischof" },
  "b:luebeck": { n: "Dietrich", t: "Bischof" },
  "b:speyer": { n: "Otto von Henneberg", t: "Bischof" },
  "b:bamberg": { n: "Otto von Andechs", t: "Bischof" },
  "b:ribe": { n: "Omer", t: "Bischof" },
  "b:breslau": { n: "Żyrosław", t: "Bischof" },
  "b:downpatrick": { n: "Echmílid mac Máel Martain", t: "Bischof" },
  "b:utrecht": { n: "Boudewijn van Holland", t: "Bischof" },
  "b:luettich": { n: "Simon de Limbourg", t: "Bischof" },
  "b:linkoeping": { n: "Kol", t: "Bischof" },
  "b:skara": { n: "Järpulf", t: "Bischof" },
  "b:lausanne": { n: "Roger de Vico Pisano", t: "Bischof" },
  "b:agram": { n: "Dominik", t: "Bischof" },
  "b:venedig": { n: "Marco Nicola", t: "Bischof" },
  "b:aquileja": { n: "Goffredo", t: "Patriarch" },
  "b:genua": { n: "Bonifacio", t: "Erzbischof" },
  "b:pisa": { n: "Ubaldo Lanfranchi", t: "Erzbischof" },
  "b:florenz": { n: "Pietro", t: "Bischof" },
  "b:rom": { n: "Celestino III.", t: "Papst" },
  "b:palermo": { n: "Bartolomeo", t: "Erzbischof" },
  "b:cefalu": { n: "Giovanni da Cicala", t: "Bischof" },
  "b:barcelona": { n: "Ramon de Castellvell", t: "Bischof" },
  "b:pamplona": { n: "García Fernández", t: "Bischof" },
  "b:coimbra": { n: "Pedro Soares", t: "Bischof" },
  "b:lissabon": { n: "Soeiro Anes", t: "Bischof" },
  "b:dunblane": { n: "Simon", t: "Bischof" },
  "b:brechin": { n: "Turpin", t: "Bischof" },
  "b:saintes": { n: "Henri", t: "Bischof" },
  "b:stbertrand": { n: "Raymond Arnaud", t: "Bischof" },
  "b:mende": { n: "Guillaume de Peyre", t: "Bischof" },
  "b:autun": { n: "Gautier", t: "Bischof" },
  "b:macon": { n: "Renaud de Vergy", t: "Bischof" },
  "b:therouanne": { n: "Lambert de Bruges", t: "Bischof" },
  "b:merseburg": { n: "Eberhard von Seeburg", t: "Bischof" },
  "b:naumburg": { n: "Berthold", t: "Bischof" },
  "b:verden": { n: "Rudolf", t: "Bischof" },
  "b:eichstaett": { n: "Otto", t: "Bischof" },
  "b:chur": { n: "Reinher da Torre", t: "Bischof" },
  "b:viviers": { n: "Nicolas", t: "Bischof" },
  "b:valence": { n: "Falcon", t: "Bischof" },
  "b:embrun": { n: "Guillaume", t: "Erzbischof" },
  "b:aix": { n: "Gui de Fos", t: "Erzbischof" },
  "b:asti": { n: "Nazario", t: "Bischof" },
  "b:como": { n: "Ardizzone", t: "Bischof" },
  "b:parma": { n: "Bernardo", t: "Bischof" },
  "b:modena": { n: "Egidio Garzoni", t: "Bischof" },
  "b:monreale": { n: "Caro", t: "Erzbischof" },
  "b:verdun": { n: "Albert de Hierges", t: "Bischof" },
  "b:worms": { n: "Heinrich von Maastricht", t: "Bischof" },
  "b:regensburg": { n: "Konrad von Laichling", t: "Bischof" },
  "b:sitten": { n: "Guillaume", t: "Bischof" },
  "b:brixen": { n: "Heinrich von Berchtesgaden", t: "Bischof" },
  "b:vienne": { n: "Robert de La Tour du Pin", t: "Erzbischof" },
  "b:turin": { n: "Arduino di Valperga", t: "Bischof" },
  "b:ravenna": { n: "Guglielmo", t: "Erzbischof" },
  "b:kalocsa": { n: "Saul", t: "Erzbischof" },
  "b:siguenza": { n: "Rodrigo", t: "Bischof" },
  "b:tarragona": { n: "Ramon de Castellterçol", t: "Erzbischof" },
  "b:braga": { n: "Martinho Pires", t: "Erzbischof" },
  "b:battle": { n: "Odo", t: "Abt" },
  "b:vezelay": { n: "Girard d'Arcy", t: "Abt" },
  "b:cluny": { n: "Hugues de Clermont", t: "Abt" },
  "b:montecassino": { n: "Roffredo dell'Isola", t: "Abt" },
  "b:hersfeld": { n: "Siegfried", t: "Abt" },
  "b:corvey": { n: "Widukind", t: "Abt" },
  "b:fulda": { n: "Heinrich von Kronberg", t: "Abt" },
  "b:st_gallen": { n: "Ulrich von Tegerfelden", t: "Abt" },
  "b:einsiedeln": { n: "Ulrich von Rapperswil", t: "Abt" },
  "b:essen": { n: "Elisabeth", t: "Äbtissin", f: 1 },
  "g:mar": { n: "Gille Críst", t: "Graf" },
  "g:atholl": { n: "Henry", t: "Graf" },
  "g:armagnac": { n: "Géraud IV.", t: "Graf" },
  "g:auvergne": { n: "Gui II.", t: "Graf" },
  "g:abruzzen": { n: "Corrado di Lützelhard", t: "Graf" },
  "g:provence": { n: "Alfons II.", t: "König" },
  "g:vizcaya": { n: "Diego López de Haro", t: "Herr" },
  "g:comminges": { n: "Bernat IV.", t: "Graf" },
};

// Sprache des Sitzes (nach dem Reich, in dem er liegt; ein paar Grenzorte einzeln)
const HN_REALM = {
  en: 'en', wa: 'en', sc: 'en', ir: 'en', nd: 'fr', aq: 'fr', fr: 'fr', fl: 'fr', ok: 'oc', rh: 'fr', ch: 'de', de: 'de', at: 'de',
  nl: 'nl', dk: 'nord', se: 'nord', no: 'nord', pl: 'pl', hu: 'hu', it: 'it', si: 'it', ko: 'it', ka: 'es', le: 'es', na: 'es',
  ar: 'ca', pt: 'pt', an: 'arab',
};
const HN_ORT = { strassburg: 'de', genf: 'fr', lausanne: 'fr', sitten: 'fr', prag: 'cs', albarracin: 'es', trient: 'it' };
export function hnSprache(site) { return HN_ORT[site.id] || HN_REALM[site.realm] || 'de'; }

// Deutsche Vornamen der Karte in der Landessprache
const HN_VOR = {
  en: { Wilhelm: 'William', Hugo: 'Hugh', Heinrich: 'Henry', Gottfried: 'Geoffrey', Johann: 'John', Balduin: 'Baldwin', Stephan: 'Stephen',
    Moritz: 'Maurice', Ludwig: 'Louis', Philipp: 'Philip', Rainald: 'Reginald', 'Matthäus': 'Matthew', Raimund: 'Raymond', Eustachius: 'Eustace',
    Jakob: 'James', Nikolaus: 'Nicholas', Andreas: 'Andrew', Theobald: 'Theobald', Konrad: 'Conrad', Isabella: 'Isabel' },
  fr: { Wilhelm: 'Guillaume', Hugo: 'Hugues', Heinrich: 'Henri', Gottfried: 'Geoffroy', Johann: 'Jean', Walter: 'Gautier', Peter: 'Pierre',
    Balduin: 'Baudouin', Theobald: 'Thibaut', Stephan: 'Étienne', Moritz: 'Maurice', Ludwig: 'Louis', Philipp: 'Philippe', Michael: 'Michel',
    Rainald: 'Renaud', 'Matthäus': 'Mathieu', Odo: 'Eudes', Raimund: 'Raymond', Bernhard: 'Bernard', Elias: 'Élie', Helias: 'Hélie',
    Ademar: 'Adémar', Gerhard: 'Gérard', Agnes: 'Agnès', Eleonore: 'Aliénor', Konstanze: 'Constance', Beatrix: 'Béatrice', Arnold: 'Arnoul',
    Dietrich: 'Thierry', Albrecht: 'Albert', Guido: 'Guy', Jakob: 'Jacques', Nikolaus: 'Nicolas', Simon: 'Simon', Konrad: 'Conrad' },
  oc: { Wilhelm: 'Guilhem', Raimund: 'Raimon', Peter: 'Peire', Bernhard: 'Bernat', Hugo: 'Uc', Gottfried: 'Jaufre', Johann: 'Joan' },
  it: { Wilhelm: 'Guglielmo', Heinrich: 'Enrico', Konrad: 'Corrado', Otto: 'Ottone', Bonifatius: 'Bonifacio', Manfred: 'Manfredo', Milo: 'Milone',
    Peter: 'Pietro', Johann: 'Giovanni', Hugo: 'Ugo', Gottfried: 'Goffredo', Walter: 'Gualtiero', Philipp: 'Filippo', Gerhard: 'Gerardo',
    Albrecht: 'Alberto', Bernhard: 'Bernardo', Theobald: 'Tebaldo', Rainald: 'Rinaldo', Ludwig: 'Ludovico', Stephan: 'Stefano',
    Nikolaus: 'Niccolò', Tankred: 'Tancredi', Roger: 'Ruggero', Richard: 'Riccardo', Robert: 'Roberto', Simon: 'Simone', 'Matthäus': 'Matteo' },
  es: { Wilhelm: 'Guillermo', Peter: 'Pedro', Johann: 'Juan', Heinrich: 'Enrique', Alfons: 'Alfonso', Ferdinand: 'Fernando', Raimund: 'Ramón',
    Bernhard: 'Bernardo', Rodrich: 'Rodrigo', Martin: 'Martín' },
  ca: { Wilhelm: 'Guillem', Peter: 'Pere', Raimund: 'Ramon', Berengar: 'Berenguer', Bernhard: 'Bernat', Johann: 'Joan' },
  pt: { Wilhelm: 'Guilherme', Peter: 'Pedro', Johann: 'João', Martin: 'Martinho', Alfons: 'Afonso', Gonzalo: 'Gonçalo' },
  nl: { Wilhelm: 'Willem', Heinrich: 'Hendrik', Dietrich: 'Dirk', Balduin: 'Boudewijn', Gottfried: 'Godfried', Arnold: 'Arnoud', Florens: 'Floris',
    Johann: 'Jan', Peter: 'Pieter', Gerhard: 'Gerard' },
  nord: { Peter: 'Peder', Andreas: 'Anders', Knut: 'Knud', Waldemar: 'Valdemar', Erich: 'Erik', Heinrich: 'Henrik', Johann: 'Jon', Benedikt: 'Bengt' },
  pl: { Heinrich: 'Henryk', Peter: 'Piotr', Kasimir: 'Kazimierz', Johann: 'Jan', Fulko: 'Pełka', Wladislaw: 'Władysław', Nikolaus: 'Mikołaj',
    Stephan: 'Stefan', Anastasia: 'Anastazja' },
  cs: { Heinrich: 'Jindřich', Peter: 'Petr', Johann: 'Jan', Wenzel: 'Václav', Friedrich: 'Bedřich', Konrad: 'Konrád' },
  hu: { Hiob: 'Jób', Peter: 'Péter', Johann: 'János', Stephan: 'István', Andreas: 'András', Emmerich: 'Imre', Nikolaus: 'Miklós', Gregor: 'Gergely' },
};
// „von“ in der Landessprache
const HN_VON = { en: 'de', fr: 'de', oc: 'de', it: 'da', es: 'de', ca: 'de', pt: 'de', nl: 'van' };
const HN_TITEL = /^(Graf|Gräfin|Herzog|Herzogin|Markgraf|Pfalzgraf|Landgraf|Vizegraf|Fürst|Fürstin|Herr|Ban|König|Prinz|Jarl|Dauphin|Richter|Papst|Patriarch|Erzbischof|Bischof|Abt|Äbtissin|Fürstabt|Fürstäbtissin|Prior|Meister|Sheriff)$/;

// „Bischof Wilhelm von Tournebu“ → { title: 'Bischof', name: 'Guillaume de Tournebu' } in der Sprache lang
export function hnRegional(full, lang) {
  const w = full.split(' ');
  const title = HN_TITEL.test(w[0]) ? w.shift() : '';
  const vor = HN_VOR[lang] || {}, von = HN_VON[lang];
  const out = [];
  let epithet = false;
  for (let i = 0; i < w.length; i++) {
    const t = w[i];
    if (t === 'der' || t === 'die' || t === 'mit') epithet = true;
    if (epithet) { out.push(t); continue; }
    if ((i === 0 || w[i - 1] === 'und') && vor[t]) { out.push(vor[t]); continue; }
    if (von && (t === 'von' || t === 'vom') && i > 0 && i + 1 < w.length) {
      let nx = w[i + 1];
      if (lang === 'fr' || lang === 'oc' || lang === 'en') {
        if (t === 'vom' || nx === 'Le') { out.push('du'); if (nx === 'Le') i++; continue; }
        if (/^[AEIOUÉÈÂÎÔ]/.test(nx)) { out.push(`d’${nx}`); i++; continue; }
      }
      out.push(von); continue;
    }
    out.push(t);
  }
  return { title, name: out.join(' ') };
}

// Ein Name aus der Gegend (fest für denselben Schlüssel): Vorname, beim weltlichen Herrn mit Sitz
const HN_POOL = { en: 'england', fr: 'franken', oc: 'franken', it: 'italien', es: 'iberien', ca: 'iberien', pt: 'iberien', nl: 'niederlande',
  nord: 'nord', pl: 'polen', cs: 'polen', hu: 'ungarn', de: 'reich', arab: 'andalus' };
const HN_REALM_POOL = { sc: 'schotten', ir: 'iren' };
function hnHash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export function hnErfinde(site, key, female = false, weltlich = false) {
  const lang = hnSprache(site);
  const pool = KIND_NAMEN[HN_REALM_POOL[site.realm] || HN_POOL[lang] || 'reich'];
  const list = female ? pool.f : pool.m;
  const v = list[hnHash(key) % list.length];
  if (!weltlich) return v;
  // Im Land der Almohaden: Rufname und Vatersname (Yusuf ibn Umar)
  if (lang === 'arab') { const w = list.filter((x) => x !== v); return `${v} ibn ${w[hnHash(key + 'v') % w.length]}`; }
  const von = HN_VON[lang] || 'von';
  const ort = site.name;
  return /^[AEIOUÉÈÂÎÔ]/.test(ort) && (lang === 'fr' || lang === 'oc' || lang === 'en') ? `${v} d’${ort}` : `${v} ${von} ${ort}`;
}

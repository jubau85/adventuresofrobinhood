// Herrschaften um 1194 auf der Spielkarte. Jedes Gebiet: Kennung, Name, Machtbereich (Block), Art der Herrschaft,
// Herr im Jahr 1194, kurze Erklärung, Saatpunkte [Länge, Breite, Gewicht]. Die Grenzen entstehen aus einer gewichteten
// Flutung über Land von den Saatpunkten aus; sie sind schematisch.

export const BLOECKE = {
  anjou: ['Haus Anjou (König Richard)', '#b4574a'],
  frankreich: ['Krone Frankreich (König Philipp II.)', '#4d6fae'],
  reich: ['Heiliges Römisches Reich (Kaiser Heinrich VI.)', '#cdb27a'],
  kirchenstaat: ['Kirchenstaat (Papst Coelestin III.)', '#8e63bd'],
  sizilien: ['Königreich Sizilien', '#3f8a86'],
  venedig: ['Republik Venedig', '#a2384b'],
  ragusa: ['Ragusa', '#c98a95'],
  schottland: ['Königreich Schottland (Wilhelm der Löwe)', '#6d9a56'],
  inseln: ['Königreich Man und die Inseln', '#93b8a6'],
  wales: ['Walisische Fürsten', '#b5c45c'],
  irland: ['Gälische Könige Irlands', '#4e9963'],
  daenemark: ['Krone Dänemark (Knut VI.)', '#d39264'],
  schweden: ['Krone Schweden (Knut Eriksson)', '#7fa3cf'],
  norwegen: ['Krone Norwegen (Sverre)', '#a08c62'],
  polen: ['Polnische Herzogtümer (Piasten)', '#c58ba3'],
  balten: ['Pruzzen, Litauer, Kuren (Heiden)', '#8f9b80'],
  ungarn: ['Krone Ungarn (Béla III.)', '#b77a43'],
  bosnien: ['Banat Bosnien', '#a99b67'],
  serbien: ['Serbien (Stefan Nemanja)', '#8c8fb3'],
  byzanz: ['Byzantinisches Reich (Isaak II.)', '#6f7099'],
  bulgarien: ['Bulgarisches Reich (Asen)', '#7f9ca2'],
  rus: ['Fürstentümer der Rus', '#9a8fb8'],
  kumanen: ['Kumanen (Steppenvolk)', '#a59a72'],
  kastilien: ['Krone Kastilien (Alfons VIII.)', '#d6893a'],
  leon: ['Krone León (Alfons IX.)', '#a85b88'],
  portugal: ['Krone Portugal (Sancho I.)', '#4f8a75'],
  navarra: ['Krone Navarra', '#97a54b'],
  aragon: ['Krone Aragón (Alfons II.)', '#e6b02e'],
  almohaden: ['Kalifat der Almohaden', '#3e7a5a'],
  mallorca: ['Balearen (Banu Ghaniya)', '#6b9b7b'],
  sardinien: ['Sardische Judikate', '#b49b6c'],
};

export const ARTEN = {
  krone: ['Königsland', 'Krondomäne, Reichsgut: Land, das ein König oder der Kaiser selbst hält', '#d3a845'],
  weltlich: ['Weltliche Fürsten', 'Herzöge, Grafen, Barone, Fürsten', '#b97c5e'],
  geistlich: ['Geistliche Fürsten', 'Erzbischöfe, Bischöfe, Äbte und Äbtissinnen als Landesherren', '#7d58a8'],
  papst: ['Der Papst', 'Patrimonium Petri: Land, das der Papst selbst regiert', '#4a2a7a'],
  orden: ['Ritterorden', 'Templer, Johanniter, Calatrava, Santiago', '#b5322d'],
  stadt: ['Stadtrepubliken', 'Kommunen, die sich selbst regieren', '#3f7fa6'],
  frei: ['Freie Bauernlande', 'Ohne Grafen: Die Bauern regieren sich selbst', '#93b56b'],
  ostkirche: ['Ostkirche', 'Orthodoxe Herrscher, nicht unter dem Papst', '#8b8fac'],
  fremd: ['Nichtchristen', 'Muslimische Reiche und heidnische Stämme', '#5f7f5b'],
};

// Grenzlinien, über die die Flutung nicht hinweggeht (Länge, Breite)
export const SCHRANKEN = [
  // England – Schottland: Tweed, Cheviots, Liddel, Solway
  [[-1.9, 55.8], [-2.0, 55.77], [-2.12, 55.72], [-2.25, 55.65], [-2.32, 55.6], [-2.45, 55.4], [-2.6, 55.28], [-2.8, 55.13], [-2.95, 55.05], [-3.05, 54.98], [-3.2, 54.93], [-3.4, 54.9], [-3.6, 54.86], [-3.9, 54.8]],
  // Frankreich – Reich: Schelde, Cambrésis, Argonne, Langres, Saône, Rhône (die „vier Flüsse“)
  [[3.4, 51.5], [3.8, 51.42], [4.18, 51.4], [4.3, 51.3], [4.25, 51.2], [4.0, 51.1], [3.72, 51.05], [3.6, 50.85], [3.39, 50.6], [3.4, 50.4], [3.15, 50.2], [3.6, 49.95], [4.15, 49.88], [4.6, 49.78], [4.9, 49.55], [4.95, 49.2], [4.9, 48.85], [4.98, 48.55], [5.2, 48.2], [5.45, 47.98], [5.75, 47.75], [5.59, 47.45], [5.39, 47.19], [5.05, 46.95], [4.85, 46.78], [4.91, 46.56], [4.83, 46.31], [4.78, 46.0], [4.76, 45.75], [4.81, 45.52], [4.8, 45.2], [4.89, 44.93], [4.75, 44.55], [4.7, 44.13], [4.81, 43.95], [4.63, 43.68], [4.7, 43.5], [4.85, 43.33], [4.85, 43.2]],
  // Pyrenäen (Roussillon und Cerdanya gehören zu Aragón)
  [[-1.85, 43.45], [-1.6, 43.25], [-1.2, 43.05], [-0.75, 42.95], [-0.3, 42.82], [0.3, 42.72], [0.8, 42.75], [1.4, 42.62], [1.75, 42.58], [2.05, 42.68], [2.2, 42.82], [2.5, 42.9], [2.8, 42.92], [3.1, 42.93], [3.3, 42.93]],
  // Kirchenstaat – Sizilien: von Terracina zum Tronto
  [[13.0, 41.2], [13.25, 41.33], [13.52, 41.55], [13.65, 41.85], [13.55, 42.15], [13.45, 42.45], [13.6, 42.7], [13.9, 42.9], [14.1, 42.95]],
  // Dänemark – Reich: die Eider
  [[8.6, 54.25], [9.0, 54.27], [9.4, 54.3], [9.7, 54.31], [9.95, 54.35], [10.2, 54.4]],
  // Dänemark – Schweden: Halland, Schonen und Blekinge sind dänisch
  [[11.7, 57.7], [12.2, 57.55], [12.7, 57.2], [13.3, 56.9], [13.8, 56.55], [14.4, 56.45], [15.0, 56.4], [15.5, 56.3], [15.95, 56.2]],
  // Norwegen – Schweden: Göta älv
  [[11.7, 57.7], [12.0, 57.8], [12.3, 58.2], [12.4, 58.5], [12.3, 59.2]],
];

const G = [];
function t(id, name, block, art, herr, text, ...seeds) { G.push({ id, name, block, art, herr, text, seeds }); }

// ---------------------------------------------------------------- England und die walisische Mark
// England ist um 1194 in rund vierzig Grafschaften (Shires) geteilt. Die meisten verwaltet ein Sheriff für den König,
// einige tragen einen Grafen (Earl) im Titel. Dazwischen liegen die Freiheiten der Kirche und die Pfalzen.
const SHERIFF = 'ein Sheriff für König Richard';
const SH_TEXT = 'Ein Sheriff verwaltet die Grafschaft für den König: Er treibt die Abgaben ein, hält Gericht und führt das Aufgebot. Während Richard fort ist, regiert Erzbischof Hubert Walter als Justiziar.';
t('northumberland', 'Northumberland', 'anjou', 'krone', SHERIFF, 'Die Grenzgrafschaft gegen die Schotten, mit den Burgen Newcastle, Bamburgh und Alnwick. ' + SH_TEXT, [-1.95, 55.25, 1], [-1.75, 55.5, 0.9], [-2.1, 55.05, 0.9], [-1.62, 55.02, 0.9]);
t('cumberland', 'Cumberland', 'anjou', 'krone', SHERIFF, 'Das Land um Carlisle hält der König seit 1157 wieder gegen die Schotten. ' + SH_TEXT, [-3.1, 54.75, 1], [-2.85, 54.92, 0.9], [-3.3, 54.5, 0.8]);
t('westmorland', 'Westmorland', 'anjou', 'krone', SHERIFF, 'Täler und Fells um Appleby und Kendal. ' + SH_TEXT, [-2.62, 54.48, 0.8], [-2.5, 54.6, 0.7]);
t('lancashire', 'Lancashire', 'anjou', 'krone', SHERIFF, 'Die Ehre Lancaster gehörte Prinz Johann; Richard hat sie im Frühjahr 1194 eingezogen. ' + SH_TEXT, [-2.65, 53.85, 1], [-2.45, 53.6, 0.9], [-2.75, 54.08, 0.9], [-3.05, 54.25, 0.7]);
t('westriding', 'West Riding', 'anjou', 'krone', SHERIFF, 'Der westliche Teil von Yorkshire, vom Pennines-Moor bis Pontefract und dem Ainsty um York. ' + SH_TEXT, [-1.5, 53.75, 1], [-1.95, 53.95, 0.9], [-1.25, 53.5, 0.9], [-1.25, 53.9, 0.8], [-1.12, 53.94, 0.8]);
t('northriding', 'North Riding', 'anjou', 'krone', SHERIFF, 'Der nördliche Teil von Yorkshire mit Richmond, den Abteien der Zisterzienser und den Mooren. ' + SH_TEXT, [-1.45, 54.35, 1], [-0.95, 54.3, 0.9], [-1.9, 54.35, 0.8]);
t('eastriding', 'East Riding', 'anjou', 'krone', SHERIFF, 'Die Wolds und Holderness, das den Grafen von Aumale gehört. ' + SH_TEXT, [-0.6, 53.95, 0.9], [-0.25, 53.85, 0.8]);
t('derbyshire', 'Derbyshire', 'anjou', 'weltlich', 'Graf Wilhelm de Ferrers', 'Die Ferrers, Grafen von Derby, sitzen auf der Burg Tutbury. Bleigruben im Peak.', [-1.6, 53.05, 1], [-1.75, 53.3, 0.9], [-1.5, 52.85, 0.8]);
t('nottinghamshire', 'Nottinghamshire', 'anjou', 'krone', SHERIFF, 'Die Burg von Nottingham hielten Prinz Johanns Leute, bis Richard sie im März 1194 belagerte und einnahm. Der Sherwood ist königlicher Forst. ' + SH_TEXT, [-1.1, 53.05, 0.9], [-1.0, 53.3, 0.8]);
t('lincolnshire', 'Lincolnshire', 'anjou', 'krone', SHERIFF, 'Die zweitgrößte Grafschaft Englands, reich an Wolle und Häfen. ' + SH_TEXT, [-0.4, 53.2, 1], [-0.15, 52.95, 0.9], [-0.25, 53.5, 0.9], [-0.5, 52.85, 0.8]);
t('shropshire', 'Shropshire', 'anjou', 'krone', SHERIFF, 'Die Mark gegen Powys, mit Shrewsbury und Ludlow. ' + SH_TEXT, [-2.7, 52.65, 0.85], [-2.6, 52.45, 0.8]);
t('staffordshire', 'Staffordshire', 'anjou', 'krone', SHERIFF, SH_TEXT, [-2.05, 52.8, 0.9], [-2.0, 52.55, 0.8]);
t('leicester', 'Leicestershire', 'anjou', 'weltlich', 'Graf Robert von Beaumont', 'Die Beaumonts gehören zu den größten Grundherren der Midlands; der Graf sitzt auf der Burg von Leicester.', [-1.15, 52.65, 0.9], [-1.0, 52.75, 0.7]);
t('rutland', 'Rutland', 'anjou', 'krone', SHERIFF, 'Die kleinste Grafschaft, ein Wittum der Königinnen, mit der Halle von Oakham.', [-0.65, 52.65, 0.35]);
t('northamptonshire', 'Northamptonshire', 'anjou', 'krone', SHERIFF, 'Die Burg von Northampton ist ein Lieblingsort der Könige für ihre Hoftage. ' + SH_TEXT, [-0.9, 52.3, 1], [-1.1, 52.15, 0.8], [-0.55, 52.5, 0.7]);
t('huntingdonshire', 'Huntingdonshire', 'anjou', 'weltlich', 'Graf David von Huntingdon', 'Der Bruder des Königs von Schottland hält die Ehre Huntingdon als Lehen des englischen Königs.', [-0.2, 52.38, 0.55]);
t('cambridgeshire', 'Cambridgeshire', 'anjou', 'krone', SHERIFF, 'Kornland südlich der Fens; die Insel Ely gehört dem Bischof. ' + SH_TEXT, [0.1, 52.18, 0.7]);
t('norfolk', 'Norfolk', 'anjou', 'weltlich', 'Graf Roger Bigod', 'Die Bigods von Framlingham, eine der mächtigsten Baronsfamilien Ostenglands. Norwich ist nach London und York eine der größten Städte des Reiches.', [1.0, 52.65, 1], [1.3, 52.72, 0.9], [0.6, 52.7, 0.8]);
t('suffolk', 'Suffolk', 'anjou', 'krone', SHERIFF, 'Der Westen gehört dem Abt von Bury, im Osten steht die Burg der Bigods in Framlingham. ' + SH_TEXT, [1.15, 52.15, 0.9], [1.4, 52.3, 0.7]);
t('essex', 'Essex', 'anjou', 'krone', SHERIFF, 'Der Titel des Grafen von Essex ist seit 1189 verwaist. ' + SH_TEXT, [0.5, 51.8, 1], [0.85, 51.9, 0.8], [0.35, 51.6, 0.7]);
t('hertfordshire', 'Hertfordshire', 'anjou', 'weltlich', 'Graf Richard de Clare', 'Die Clares, Grafen von Hertford, sitzen in Clare und Tonbridge.', [-0.25, 51.85, 0.8]);
t('middlesex', 'Middlesex', 'anjou', 'krone', SHERIFF, 'Das Land vor den Toren Londons; seinen Sheriff wählen die Bürger der Stadt.', [-0.38, 51.56, 0.45]);
t('bedfordshire', 'Bedfordshire', 'anjou', 'krone', SHERIFF, SH_TEXT, [-0.45, 52.1, 0.6]);
t('buckinghamshire', 'Buckinghamshire', 'anjou', 'krone', SHERIFF, 'Die Chiltern-Wälder und das Tal von Aylesbury. ' + SH_TEXT, [-0.8, 51.82, 0.75], [-0.85, 52.05, 0.6]);
t('oxfordshire', 'Oxfordshire', 'anjou', 'weltlich', 'Graf Aubrey de Vere', 'Der Graf von Oxford hat seine Güter vor allem in Essex, um die Burg Hedingham. In Oxford lehren Magister an den Schulen.', [-1.3, 51.8, 0.85], [-1.35, 52.0, 0.7]);
t('berkshire', 'Berkshire', 'anjou', 'krone', SHERIFF, 'Mit Windsor, Wallingford und der Abtei Reading. ' + SH_TEXT, [-1.3, 51.5, 0.75], [-0.9, 51.45, 0.65]);
t('wiltshire', 'Wiltshire', 'anjou', 'weltlich', 'Graf Wilhelm von Salisbury', 'Kreideland mit großen Schafweiden; der Bischof hat seinen Dom auf dem Hügel von Old Sarum.', [-1.85, 51.3, 1], [-2.0, 51.1, 0.8]);
t('hampshire', 'Hampshire', 'anjou', 'krone', SHERIFF, 'Winchester, die alte Königsstadt mit dem Schatz, und der New Forest. ' + SH_TEXT, [-1.3, 51.1, 1], [-1.0, 51.2, 0.8], [-1.5, 50.95, 0.8]);
t('surrey', 'Surrey', 'anjou', 'weltlich', 'Graf Hamelin de Warenne', 'Der Halbbruder König Heinrichs II. hält Lewes, Reigate und Conisbrough.', [-0.45, 51.25, 0.75]);
t('sussex', 'Sussex', 'anjou', 'weltlich', 'Graf Wilhelm d’Aubigny', 'Die Grafen von Arundel halten die Burg über dem Fluss Arun.', [-0.5, 50.95, 0.85], [0.15, 50.95, 0.8]);
t('kent', 'Kent', 'anjou', 'krone', SHERIFF, 'Der Weg nach Dover und über das Meer; viel Land gehört dem Erzbischof. ' + SH_TEXT, [0.75, 51.25, 0.9], [0.4, 51.3, 0.8], [1.1, 51.15, 0.7]);
t('dorset', 'Dorset', 'anjou', 'krone', SHERIFF, SH_TEXT, [-2.4, 50.8, 0.8], [-2.1, 50.75, 0.7]);
t('somerset', 'Somerset', 'anjou', 'krone', SHERIFF, 'Die Levels um Glastonbury und die Mendips. ' + SH_TEXT, [-2.75, 51.05, 0.9], [-3.1, 51.1, 0.8], [-2.5, 51.25, 0.8]);
t('devon', 'Devon', 'anjou', 'weltlich', 'Graf Wilhelm de Redvers', 'Die Redvers halten Exeter, Plympton und die Insel Wight. Im Dartmoor graben Zinnbergleute.', [-3.6, 50.75, 1], [-3.9, 51.0, 0.9], [-4.0, 50.5, 0.8]);
t('cornwall', 'Cornwall', 'anjou', 'krone', 'König Richard (Prinz Johann 1194 eingezogen)', 'Richard hatte seinem Bruder Cornwall geschenkt und es ihm nach dem Aufstand wieder genommen. Zinn aus den Gruben geht bis nach Köln.', [-4.75, 50.45, 0.9], [-5.2, 50.2, 0.7], [-4.45, 50.6, 0.8]);
t('gloucester', 'Gloucestershire', 'anjou', 'weltlich', 'Prinz Johann (durch seine Frau Isabella), 1194 eingezogen',
  'Johann hat sich gegen seinen Bruder erhoben. Im Mai 1194 unterwirft er sich, Richard verzeiht ihm, behält aber seine Güter.', [-2.2, 51.8, 0.9], [-2.0, 51.95, 0.8], [-2.35, 51.62, 0.8]);
t('worcestershire', 'Worcestershire', 'anjou', 'krone', SHERIFF, 'Den Sheriff stellen seit Generationen die Beauchamps; drei Hundertschaften gehören dem Bischof. ' + SH_TEXT, [-2.15, 52.32, 0.8], [-2.0, 52.1, 0.6]);
t('herefordshire', 'Herefordshire', 'anjou', 'krone', SHERIFF, 'Die Mark gegen Wales, mit vielen Burgen der Marcher-Herren. ' + SH_TEXT, [-2.75, 52.1, 0.8]);
t('warwickshire', 'Warwickshire', 'anjou', 'weltlich', 'Graf Waleran von Beaumont', 'Die Grafen von Warwick sind Vettern der Beaumonts von Leicester.', [-1.55, 52.3, 0.85], [-1.65, 52.5, 0.7]);
t('london', 'London', 'anjou', 'stadt', 'Bürgermeister Heinrich FitzAilwin',
  'Seit 1191 eine anerkannte Kommune mit eigenem Bürgermeister, die reichste Stadt des Reiches. Die Bürger haben einen großen Teil von Richards Lösegeld aufgebracht.', [-0.1, 51.51, 0.13]);
t('chester', 'Pfalzgrafschaft Chester', 'anjou', 'weltlich', 'Graf Ranulf von Blundeville',
  'Der Graf hat in Cheshire fast königliche Rechte: eigene Gerichte und keinen Sheriff des Königs.', [-2.6, 53.2, 0.9], [-2.3, 53.15, 0.7]);
t('durham', 'Pfalz Durham', 'anjou', 'geistlich', 'Bischof Hugo von Le Puiset',
  'Zwischen Tyne und Tees ist der Bischof Landesherr: eigene Gerichte, eigene Münze, eigenes Aufgebot gegen die Schotten. Dazu gehören Norham und Islandshire am Tweed.',
  [-1.7, 54.7, 0.9], [-1.4, 54.65, 0.7], [-2.08, 55.68, 0.12]);
t('hexham', 'Hexhamshire', 'anjou', 'geistlich', 'Erzbischof Gottfried von York',
  'Eine Freiheit des Erzbischofs von York, in der der Sheriff nichts zu sagen hat. Erzbischof Gottfried ist König Richards Halbbruder.', [-2.1, 54.97, 0.2]);
t('ely', 'Insel Ely', 'anjou', 'geistlich', 'Bischof Wilhelm Longchamp',
  'Die Insel in den Fens ist eine Freiheit des Bischofs. Longchamp war Richards Kanzler und päpstlicher Legat, bis ihn die Barone 1191 aus England jagten.', [0.26, 52.4, 0.2]);
t('bury', 'Freiheit des heiligen Edmund', 'anjou', 'geistlich', 'Abt Samson von Bury',
  'Achteinhalb Hundertschaften im Westen von Suffolk gehören dem Abt mit allen Gerichten. Abt Samson ist ein strenger Haushalter.', [0.71, 52.25, 0.22]);
t('canterbury', 'Güter des Erzbischofs von Canterbury', 'anjou', 'geistlich', 'Erzbischof Hubert Walter',
  'Der Erzbischof ist zugleich Justiziar des Königs, also oberster Richter und Steuereintreiber, und hat Richards Lösegeld eingesammelt.', [1.0, 51.22, 0.2]);
t('worcester', 'Oswaldslow', 'anjou', 'geistlich', 'Bischof von Worcester',
  'Drei Hundertschaften in Worcestershire gehören seit sächsischer Zeit dem Bischof, mit eigenem Gericht.', [-2.22, 52.19, 0.14]);
t('glastonbury', 'Zwölf Hufen von Glastonbury', 'anjou', 'geistlich', 'umstritten: Bischof Savaric von Bath',
  'Die reiche Abtei ist 1184 abgebrannt und wird wieder aufgebaut. Bischof Savaric hat sie sich 1193 einverleibt, die Mönche wehren sich.', [-2.72, 51.15, 0.15]);
t('pembroke', 'Pembroke', 'anjou', 'weltlich', 'Wilhelm Marshal (durch seine Frau Isabella de Clare)',
  '„Klein-England jenseits von Wales“: flämische und englische Siedler, normannische Burgen.', [-4.9, 51.72, 0.5]);
t('glamorgan', 'Herrschaft Glamorgan', 'anjou', 'weltlich', 'Prinz Johann (1194 eingezogen)', 'Die reichste Herrschaft der walisischen Mark, mit Cardiff.', [-3.45, 51.52, 0.5]);
t('brecon', 'Brecknock und Abergavenny', 'anjou', 'weltlich', 'Wilhelm von Briouze',
  'Die Herren der Mark dürfen Burgen bauen und Krieg führen, ohne den König zu fragen.', [-3.2, 51.92, 0.5]);
// ---------------------------------------------------------------- Wales
t('deheubarth', 'Deheubarth', 'wales', 'weltlich', 'Rhys ap Gruffydd, „Lord Rhys“',
  'Der alte Fürst hält den Südwesten von Wales; seine Söhne streiten schon um das Erbe. 1176 hielt er in Cardigan das erste große Eisteddfod.', [-4.2, 52.0, 0.9], [-3.9, 52.3, 0.7]);
t('gwynedd', 'Gwynedd', 'wales', 'weltlich', 'Dafydd ab Owain, 1194 von Llywelyn ab Iorwerth geschlagen',
  'Bei Aberconwy besiegt der junge Llywelyn 1194 seinen Onkel Dafydd und beginnt seinen Aufstieg.', [-3.95, 53.0, 0.9], [-4.35, 53.25, 0.6]);
t('powys', 'Powys', 'wales', 'weltlich', 'Gwenwynwyn und die Herren von Powys Fadog', 'Das Fürstentum zwischen den Bergen und der englischen Mark ist seit 1160 geteilt.', [-3.35, 52.65, 0.7], [-3.2, 53.0, 0.5]);
t('stdavids', 'Dewisland (St Davids)', 'wales', 'geistlich', 'Bischof Peter de Leia',
  'Der Bischof von St Davids ist Herr von Dewisland. Gerald von Wales will das Bistum zum Erzbistum machen, unabhängig von Canterbury.', [-5.15, 51.92, 0.14]);
// ---------------------------------------------------------------- Schottland und die Inseln
t('sco', 'Königsland Schottland', 'schottland', 'krone', 'König Wilhelm I. der Löwe',
  'Seit 1189 ist Schottland wieder frei: Richard hat Wilhelm die Lehnshoheit für 10.000 Mark zurückverkauft.',
  [-3.0, 55.88, 1], [-2.35, 55.62, 0.9], [-3.85, 55.6, 0.9], [-3.94, 56.12, 0.9], [-3.43, 56.4, 0.7], [-3.3, 57.6, 1], [-4.22, 57.48, 0.9], [-4.6, 57.7, 0.8], [-2.3, 57.0, 0.6]);
t('fife', 'Fife', 'schottland', 'weltlich', 'Graf Donnchadh', '', [-3.15, 56.22, 0.4]);
t('angus', 'Angus', 'schottland', 'weltlich', 'Graf Gille Críst', '', [-2.85, 56.68, 0.45]);
t('mar', 'Mar', 'schottland', 'weltlich', 'die Grafen von Mar', '', [-2.95, 57.12, 0.5]);
t('buchan', 'Buchan', 'schottland', 'weltlich', 'Graf Fergus', '', [-2.1, 57.45, 0.45]);
t('atholl', 'Atholl', 'schottland', 'weltlich', 'die Grafen von Atholl', '', [-3.85, 56.78, 0.5]);
t('strathearn', 'Strathearn', 'schottland', 'weltlich', 'Graf Gille Brigte', '', [-3.75, 56.35, 0.35]);
t('lennox', 'Lennox', 'schottland', 'weltlich', 'Graf Ailín', '', [-4.5, 56.05, 0.35]);
t('galloway', 'Galloway', 'schottland', 'weltlich', 'Roland, Herr von Galloway', 'Die Herren von Galloway sind halb unabhängig und leben nach eigenem Recht.', [-4.3, 54.95, 0.6]);
t('carrick', 'Carrick', 'schottland', 'weltlich', 'Graf Donnchadh', '', [-4.75, 55.25, 0.35]);
t('argyll', 'Argyll, Kintyre und Islay', 'schottland', 'weltlich', 'die Söhne Somerleds',
  'Die Nachfahren Somerleds herrschen über Argyll und die südlichen Inseln; sie gehorchen dem König von Schottland, wenn es ihnen passt.', [-5.4, 56.3, 0.7], [-5.6, 55.6, 0.45], [-6.2, 55.8, 0.35], [-5.95, 56.45, 0.35]);
t('caithness', 'Caithness', 'schottland', 'weltlich', 'Jarl Harald Maddadsson von Orkney',
  'Der Jarl hält Caithness vom schottischen und Orkney vom norwegischen König. 1196 wird Wilhelm gegen ihn ziehen.', [-3.5, 58.45, 0.6], [-4.2, 58.2, 0.5]);
t('standrews', 'St Andrews', 'schottland', 'geistlich', 'Bischof Roger von St Andrews',
  'Der „höchste Bischof der Schotten“. Seit der Bulle Cum universi von 1192 untersteht die schottische Kirche unmittelbar dem Papst und nicht dem Erzbischof von York.', [-2.8, 56.33, 0.14]);
t('glasgow', 'Glasgow', 'schottland', 'geistlich', 'Bischof Jocelin', 'Die Stadt Glasgow gehört dem Bischof; Jocelin baut den Dom neu.', [-4.25, 55.86, 0.13]);
t('man', 'Königreich Man und die Inseln', 'inseln', 'krone', 'König Rögnvald Godredsson',
  'Ein norwegisch-gälisches Seekönigtum von Man bis zu den Äußeren Hebriden, unter der Lehnshoheit Norwegens.', [-4.5, 54.23, 0.4], [-6.25, 57.3, 0.7], [-7.0, 57.8, 0.7], [-6.6, 58.2, 0.6]);
// ---------------------------------------------------------------- Irland
t('dublin', 'Land des Herrn von Irland', 'anjou', 'krone', 'Prinz Johann, Herr von Irland',
  'Dublin, Waterford und Wexford gehören dem König und seinem Bruder Johann. Ringsum haben normannische Barone das Land der Iren unter sich verteilt.', [-6.26, 53.35, 0.45], [-7.11, 52.26, 0.35], [-6.46, 52.34, 0.3]);
t('leinster', 'Leinster', 'anjou', 'weltlich', 'Wilhelm Marshal (durch Isabella de Clare)',
  'Das Erbe Strongbows: Wer Strongbows Tochter heiratet, wird einer der reichsten Herren beider Inseln.', [-7.25, 52.65, 0.7]);
t('meath', 'Meath', 'anjou', 'weltlich', 'Walter de Lacy', '', [-6.9, 53.6, 0.7]);
t('ulster', 'Ulster', 'anjou', 'weltlich', 'Johann de Courcy', 'De Courcy hat Ulster 1177 auf eigene Faust erobert und herrscht dort fast wie ein König.', [-5.9, 54.5, 0.65]);
t('connacht', 'Connacht', 'irland', 'krone', 'König Cathal Crobderg Ua Conchobair', '', [-8.7, 53.6, 1.1], [-9.3, 53.9, 0.7]);
t('thomond', 'Thomond', 'irland', 'krone', 'Domnall Mór Ua Briain († 1194)', 'Der König von Thomond stirbt 1194; seine Söhne streiten um Limerick.', [-8.9, 52.8, 0.8]);
t('desmond', 'Desmond', 'irland', 'krone', 'Domnall Mór Mac Cárthaig', '', [-9.4, 51.95, 0.9]);
t('breifne', 'Bréifne', 'irland', 'krone', 'die Ó Ruairc', '', [-7.7, 54.05, 0.55], [-8.3, 54.23, 0.35]);
t('tireoghain', 'Tír Eoghain', 'irland', 'krone', 'die Mac Lochlainn und Ó Néill', '', [-7.0, 54.65, 0.8]);
t('tirconaill', 'Tír Conaill', 'irland', 'krone', 'die Ó Maoldoraidh', '', [-7.95, 54.9, 0.7]);
t('airgialla', 'Airgíalla', 'irland', 'krone', 'die Ó Cearbhaill und Mac Mathghamhna', '', [-6.85, 54.15, 0.5]);
t('armagh', 'Armagh', 'irland', 'geistlich', 'Erzbischof von Armagh', 'Der Sitz des heiligen Patrick, Primas von ganz Irland.', [-6.65, 54.35, 0.13]);
// ---------------------------------------------------------------- Die Festlandbesitzungen des Hauses Anjou
t('normandie', 'Herzogtum Normandie', 'anjou', 'krone', 'König Richard als Herzog',
  'Philipp hat 1193 große Teile besetzt. Seit Richards Rückkehr im Mai 1194 wird um jede Burg gekämpft; bei Fréteval schlägt Richard Philipp im Juli.', [1.1, 49.44, 1], [-0.37, 49.18, 1], [-1.4, 49.35, 0.8], [0.5, 49.7, 0.8], [0.1, 48.9, 0.8]);
t('alencon', 'Grafschaft Alençon', 'anjou', 'weltlich', 'Graf Robert von Alençon', '', [0.09, 48.43, 0.3]);
t('maine', 'Maine', 'anjou', 'krone', 'König Richard', '', [0.2, 48.0, 0.75]);
t('anjou_l', 'Anjou', 'anjou', 'krone', 'König Richard', 'Das Stammland des Hauses Anjou, mit der Abtei Fontevraud, wo König Heinrich II. begraben liegt.', [-0.55, 47.47, 0.85]);
t('touraine', 'Touraine', 'anjou', 'krone', 'König Richard', '', [0.69, 47.39, 0.6], [0.24, 47.17, 0.45]);
t('poitou', 'Grafschaft Poitou', 'anjou', 'krone', 'Königinmutter Eleonore und König Richard',
  'Eleonore von Aquitanien, über siebzig, hat das Lösegeld im Winter 1193/94 selbst nach Deutschland gebracht.', [0.34, 46.58, 1], [-1.15, 46.5, 0.8]);
t('marche', 'La Marche', 'anjou', 'krone', 'König Richard (die Lusignan erheben Anspruch)', 'Graf Audebert hat die Grafschaft 1177 an König Heinrich II. verkauft; die Lusignan wollen sie zurück.', [1.87, 46.17, 0.45]);
t('angouleme', 'Grafschaft Angoulême', 'anjou', 'weltlich', 'Graf Ademar', '', [0.16, 45.65, 0.4]);
t('limoges', 'Vizegrafschaft Limoges', 'anjou', 'weltlich', 'Vizegraf Ademar V.', 'Ein unruhiger Vasall: Vor seiner Burg Châlus wird Richard 1199 der tödliche Bolzen treffen.', [1.26, 45.83, 0.55]);
t('perigord', 'Périgord', 'anjou', 'weltlich', 'Graf Elias von Périgord', '', [0.72, 45.18, 0.45]);
t('saintonge', 'Saintonge', 'anjou', 'krone', 'König Richard', '', [-0.63, 45.75, 0.55]);
t('gascogne', 'Gascogne', 'anjou', 'krone', 'König Richard als Herzog von Aquitanien',
  'Bordeaux lebt vom Wein, den die Flotten jedes Frühjahr nach England bringen.', [-0.58, 44.84, 1], [-1.0, 44.0, 0.8], [-0.6, 43.6, 0.7], [-1.47, 43.49, 0.5]);
t('armagnac', 'Armagnac', 'anjou', 'weltlich', 'Graf Bernhard IV.', '', [0.17, 43.75, 0.4]);
t('bearn', 'Béarn', 'anjou', 'weltlich', 'Vizegraf Gaston VI.', 'Die Vizegrafen huldigen dem König von Aragón, nicht Richard.', [-0.37, 43.3, 0.4]);
t('bretagne', 'Herzogtum Bretagne', 'anjou', 'weltlich', 'Herzogin Konstanze und ihr Sohn Arthur',
  'Richard beansprucht die Vormundschaft über den kleinen Arthur, seinen möglichen Erben; die Bretonen trauen keinem Anjou.',
  [-1.68, 48.11, 0.8], [-2.76, 47.66, 0.7], [-3.6, 48.3, 0.8], [-4.1, 48.2, 0.6], [-1.55, 47.3, 0.6]);
// ---------------------------------------------------------------- Frankreich
t('krondomaene', 'Krondomäne', 'frankreich', 'krone', 'König Philipp II. August',
  'Das Land, das der König selbst besitzt, ist kleiner als das mancher Vasallen: Paris, Orléans, Bourges und die neuen Erwerbungen im Norden.',
  [2.35, 48.86, 1], [1.91, 47.9, 0.85], [3.28, 48.2, 0.4], [2.6, 49.2, 0.7], [2.83, 49.42, 0.55], [2.15, 48.45, 0.6], [2.4, 47.08, 0.55]);
t('vexin', 'Vexin und Gisors', 'frankreich', 'krone', 'König Philipp (besetzt 1193)', 'Die Grenzburg Gisors hat Philipp 1193 genommen; der Vertrag von Louviers wird sie ihm 1196 lassen.', [1.65, 49.25, 0.35]);
t('artois', 'Artois und Amiénois', 'frankreich', 'krone', 'König Philipp (für Prinz Ludwig)', 'Die Mitgift der verstorbenen Königin Isabella von Hennegau.', [2.78, 50.29, 0.55], [2.3, 49.89, 0.45], [1.76, 50.46, 0.25]);
t('vermandois', 'Vermandois und Valois', 'frankreich', 'weltlich', 'Gräfin Eleonore', 'Sie darf beides auf Lebenszeit behalten, danach fällt es an die Krone.', [3.1, 49.85, 0.35], [2.89, 49.23, 0.25]);
t('flandern', 'Grafschaft Flandern', 'frankreich', 'weltlich', 'Graf Balduin VIII. († 1195)',
  'Die reichste Grafschaft des Westens: Tuch aus Gent, Brügge und Ypern, gewebt aus englischer Wolle. Der Teil östlich der Schelde ist Reichslehen.', [3.55, 51.05, 0.8], [3.22, 51.21, 0.7], [2.88, 50.85, 0.7], [3.06, 50.63, 0.5]);
t('boulogne', 'Boulogne', 'frankreich', 'weltlich', 'Graf Rainald von Dammartin', '', [1.75, 50.65, 0.3]);
t('ponthieu', 'Ponthieu', 'frankreich', 'weltlich', 'Graf Wilhelm II.', '', [1.83, 50.12, 0.25]);
t('champagne', 'Grafschaft Champagne', 'frankreich', 'weltlich', 'Gräfin Marie für ihren Sohn Heinrich, der in Akkon das Königreich Jerusalem regiert',
  'Die Messen von Troyes, Provins, Lagny und Bar sind der große Markt zwischen Flandern und Italien.', [4.07, 48.3, 0.9], [3.3, 48.56, 0.7], [4.6, 48.6, 0.7], [3.0, 48.96, 0.5], [4.5, 49.6, 0.4]);
t('blois', 'Blois und Chartres', 'frankreich', 'weltlich', 'Graf Ludwig von Blois', '', [1.33, 47.59, 0.6], [1.35, 48.2, 0.45]);
t('dreux', 'Grafschaft Dreux', 'frankreich', 'weltlich', 'Graf Robert II.', '', [1.37, 48.74, 0.22]);
t('perche', 'Grafschaft Perche', 'frankreich', 'weltlich', 'Graf Gottfried III.', '', [0.8, 48.35, 0.28]);
t('nevers', 'Nevers und Auxerre', 'frankreich', 'weltlich', 'Gräfin Agnes und Peter von Courtenay', '', [3.16, 46.99, 0.5], [3.57, 47.8, 0.4]);
t('burgund', 'Herzogtum Burgund', 'frankreich', 'weltlich', 'Herzog Odo III.', '', [5.04, 47.32, 0.8], [4.3, 47.0, 0.6], [4.55, 46.7, 0.45]);
t('bourbon', 'Bourbon', 'frankreich', 'weltlich', 'Mathilde von Bourbon', '', [3.0, 46.5, 0.45]);
t('auvergne', 'Auvergne', 'frankreich', 'weltlich', 'die Grafen und der Dauphin von Auvergne', 'Philipp und Richard streiten um die Lehnshoheit.', [3.09, 45.78, 0.6], [2.6, 45.2, 0.55]);
t('forez', 'Forez', 'frankreich', 'weltlich', 'Graf Guigues II.', '', [4.07, 45.6, 0.35]);
t('toulouse', 'Grafschaft Toulouse', 'frankreich', 'weltlich', 'Graf Raimund V. († Dezember 1194), dann Raimund VI.',
  'Der mächtigste Fürst des Südens. In seinem Land predigen die Katharer, und der Graf lässt sie gewähren.', [1.44, 43.6, 0.9], [2.57, 44.35, 0.7], [1.35, 44.0, 0.6], [4.36, 43.84, 0.45]);
t('venaissin', 'Markgrafschaft Provence', 'frankreich', 'weltlich', 'Graf von Toulouse', 'Reichslehen östlich der Rhône, das der Graf von Toulouse hält.', [5.0, 44.05, 0.35]);
t('trencavel', 'Béziers, Carcassonne, Albi', 'frankreich', 'weltlich', 'Vizegraf Roger II. Trencavel († März 1194), dann sein neunjähriger Sohn Raimund Roger',
  'Die Vizegrafen schützen die „guten Menschen“, wie sich die Katharer nennen. Fünfzehn Jahre später wird der Kreuzzug gegen sie über das Land gehen.', [2.35, 43.21, 0.6], [3.22, 43.34, 0.45], [2.15, 43.93, 0.45]);
t('foix', 'Grafschaft Foix', 'frankreich', 'weltlich', 'Graf Raimund Roger', '', [1.6, 42.97, 0.35]);
t('comminges', 'Comminges', 'frankreich', 'weltlich', 'Graf Bernhard IV.', '', [0.73, 43.1, 0.35]);
t('narbonne', 'Narbonne', 'frankreich', 'weltlich', 'Vizegraf Peter von Lara',
  'Vizegräfin Ermengarde, die über fünfzig Jahre regierte und die die Troubadoure besangen, hat die Stadt 1192 ihrem Neffen übergeben.', [3.0, 43.18, 0.28]);
t('montpellier', 'Montpellier', 'frankreich', 'weltlich', 'Wilhelm VIII.', 'Eine Stadt der Kaufleute und Ärzte, ihre Medizinschule ist berühmt.', [3.88, 43.61, 0.28]);
t('reims', 'Erzbistum Reims', 'frankreich', 'geistlich', 'Erzbischof Wilhelm mit den weißen Händen',
  'Der Onkel des Königs, Kardinal und Herzog: Er krönt die Könige und führte 1190–1191 mit der Königinmutter die Regierung, als Philipp auf Kreuzzug war.', [4.03, 49.26, 0.35]);
t('laon', 'Bistum Laon', 'frankreich', 'geistlich', 'Bischof von Laon (zugleich Herzog)', '', [3.62, 49.56, 0.26]);
t('beauvais', 'Bistum Beauvais', 'frankreich', 'geistlich', 'Bischof Philipp von Dreux',
  'Ein Vetter des Königs, der im Kettenhemd kämpft. 1197 wird Richard ihn gefangen nehmen.', [2.08, 49.43, 0.26]);
t('chalons', 'Bistum Châlons', 'frankreich', 'geistlich', 'Bischof von Châlons (zugleich Graf)', '', [4.36, 48.96, 0.24]);
t('noyon', 'Bistum Noyon', 'frankreich', 'geistlich', 'Bischof von Noyon (zugleich Graf)', '', [3.0, 49.58, 0.18]);
t('langres', 'Bistum Langres', 'frankreich', 'geistlich', 'Bischof von Langres (zugleich Herzog)', '', [5.2, 47.86, 0.26]);
t('mende', 'Gévaudan', 'frankreich', 'geistlich', 'Bischof Wilhelm von Mende', 'Seit der Goldenen Bulle von 1161 ist der Bischof von Mende Herr des ganzen Gévaudan.', [3.5, 44.52, 0.5]);
t('lepuy', 'Velay', 'frankreich', 'geistlich', 'Bischof von Le Puy (Graf von Velay)', 'Hier sammeln sich die Pilger auf dem Weg nach Santiago.', [3.88, 45.04, 0.38]);
t('cahors', 'Cahors', 'frankreich', 'geistlich', 'Bischof von Cahors (zugleich Graf)', '', [1.44, 44.45, 0.22]);
t('cluny', 'Cluny', 'frankreich', 'geistlich', 'Abt von Cluny',
  'Das Haupt eines Verbands von über tausend Klöstern. Die Abtei ist Herrin im eigenen Land und nur dem Papst untertan.', [4.66, 46.43, 0.18]);
// ---------------------------------------------------------------- Das Reich: Niederlande und Lothringen
t('holland', 'Grafschaft Holland', 'reich', 'weltlich', 'Graf Dirk VII.', '', [4.64, 52.38, 0.55], [4.5, 52.0, 0.45], [3.8, 51.55, 0.35]);
t('friesland', 'Friesland', 'reich', 'frei', 'die freien Friesen',
  'Die Friesen kennen keinen Grafen über sich: Sie wählen ihre Richter selbst und verteidigen ihre Freiheit mit der Waffe.', [5.8, 53.15, 0.6], [7.3, 53.4, 0.5]);
t('utrecht', 'Hochstift Utrecht', 'reich', 'geistlich', 'Bischof Balduin von Holland',
  'Das Niederstift um Utrecht und das Oberstift an der IJssel: Der Bischof ist Landesherr und streitet mit Holland und Geldern.', [5.12, 52.09, 0.4], [6.3, 52.4, 0.45]);
t('geldern', 'Grafschaft Geldern', 'reich', 'weltlich', 'Graf Otto I.', '', [6.0, 51.95, 0.45], [6.2, 51.5, 0.3]);
t('kleve', 'Kleve', 'reich', 'weltlich', 'Graf Dietrich', '', [6.14, 51.79, 0.2]);
t('brabant', 'Herzogtum Brabant', 'reich', 'weltlich', 'Herzog Heinrich I.', 'Seine Söldner, die Brabanzonen, kämpfen auf allen Schlachtfeldern Europas.', [4.7, 50.88, 0.6], [4.4, 51.15, 0.45], [5.0, 51.3, 0.35]);
t('hennegau', 'Hennegau', 'reich', 'weltlich', 'Graf Balduin V. (zugleich Graf von Flandern)', '', [3.95, 50.45, 0.5]);
t('namur', 'Namur', 'reich', 'weltlich', 'umstritten: Heinrich der Blinde und Balduin von Hennegau', '', [4.87, 50.4, 0.3]);
t('luettich', 'Hochstift Lüttich', 'reich', 'geistlich', 'umstritten: Simon von Limburg und Albert von Cuyck',
  'Nach dem Mord an Bischof Albert von Löwen in Reims 1192 streiten zwei Bischöfe um das reiche Land an der Maas.', [5.57, 50.63, 0.55], [5.3, 50.25, 0.35], [5.6, 51.15, 0.3]);
t('limburg', 'Limburg', 'reich', 'weltlich', 'Herzog Heinrich III.', '', [5.94, 50.62, 0.25]);
t('cambrai', 'Hochstift Cambrai', 'reich', 'geistlich', 'Bischof von Cambrai', '', [3.24, 50.175, 0.3], [3.35, 50.15, 0.25]);
t('luxemburg', 'Luxemburg', 'reich', 'weltlich', 'Graf Heinrich der Blinde', '', [6.13, 49.61, 0.45]);
t('bar', 'Grafschaft Bar', 'reich', 'weltlich', 'Graf Theobald I.', 'Graf Heinrich I. ist 1190 vor Akkon gefallen.', [5.16, 48.77, 0.4]);
t('lothringen', 'Herzogtum Lothringen', 'reich', 'weltlich', 'Herzog Simon II.', '', [6.18, 48.69, 0.6], [6.4, 48.2, 0.5]);
t('metz', 'Hochstift Metz', 'reich', 'geistlich', 'Bischof Bertram', '', [6.6, 49.0, 0.3], [6.53, 48.78, 0.2]);
t('toul', 'Hochstift Toul', 'reich', 'geistlich', 'Bischof von Toul', '', [5.89, 48.68, 0.2]);
t('verdun', 'Hochstift Verdun', 'reich', 'geistlich', 'Bischof von Verdun', '', [5.38, 49.16, 0.22]);
// ---------------------------------------------------------------- Das Reich: Rhein, Westfalen, Sachsen
t('trier', 'Erzstift Trier', 'reich', 'geistlich', 'Erzbischof Johann I.', 'Einer der drei Erzbischöfe am Rhein, die bei der Königswahl den Ausschlag geben.', [6.64, 49.75, 0.45], [7.6, 50.36, 0.35]);
t('koeln', 'Erzstift Köln', 'reich', 'geistlich', 'Erzbischof Adolf von Altena',
  'Köln ist die größte Stadt des Reiches, ihr Erzbischof krönt die deutschen Könige in Aachen.', [6.96, 50.94, 0.45], [7.1, 50.7, 0.35]);
t('westfalen', 'Herzogtum Westfalen', 'reich', 'geistlich', 'Erzbischof Adolf von Köln',
  'Seit dem Sturz Heinrichs des Löwen 1180 ist der Erzbischof von Köln auch Herzog in Westfalen.', [8.0, 51.35, 0.55]);
t('muenster', 'Hochstift Münster', 'reich', 'geistlich', 'Bischof Hermann II.', '', [7.63, 51.96, 0.5], [7.2, 52.3, 0.35]);
t('paderborn', 'Hochstift Paderborn', 'reich', 'geistlich', 'Bischof von Paderborn', '', [8.75, 51.72, 0.35]);
t('osnabrueck', 'Hochstift Osnabrück', 'reich', 'geistlich', 'Bischof von Osnabrück', '', [8.05, 52.35, 0.35]);
t('minden', 'Hochstift Minden', 'reich', 'geistlich', 'Bischof von Minden', '', [8.92, 52.35, 0.28]);
t('essen', 'Stift Essen', 'reich', 'geistlich', 'Fürstäbtissin von Essen', 'Eine Frau als Reichsfürstin: Die Äbtissin von Essen herrscht über Land und Leute.', [7.01, 51.45, 0.12]);
t('berg', 'Grafschaft Berg', 'reich', 'weltlich', 'Graf Engelbert', '', [7.25, 51.15, 0.25]);
t('aachen', 'Aachen', 'reich', 'krone', 'der Kaiser (Reichsstadt)', 'Hier werden die deutschen Könige auf dem Thron Karls des Großen gekrönt.', [6.08, 50.78, 0.13]);
t('bremen', 'Erzstift Bremen', 'reich', 'geistlich', 'Erzbischof Hartwig II.', 'Das Erzbistum für den ganzen Norden. Hartwig hielt zu Heinrich dem Löwen und hat dafür gebüßt.', [9.0, 53.25, 0.4], [9.4, 53.55, 0.45]);
t('dithmarschen', 'Dithmarschen', 'reich', 'frei', 'freie Bauern (der Erzbischof von Bremen nur dem Namen nach)',
  'Bauerngeschlechter regieren sich in der Marsch selbst.', [9.1, 54.15, 0.28]);
t('holstein', 'Holstein und Stormarn', 'reich', 'weltlich', 'Graf Adolf III. von Schauenburg', 'Dazu gehören Hamburg und seit 1192 Lübeck.', [10.0, 54.0, 0.55], [10.0, 53.55, 0.3], [10.68, 53.87, 0.28]);
t('schwerin', 'Grafschaft Schwerin', 'reich', 'weltlich', 'Graf Gunzelin', '', [11.4, 53.63, 0.3]);
t('welfen', 'Braunschweig und Lüneburg', 'reich', 'weltlich', 'Heinrich der Löwe († 1195)',
  'Dem gestürzten Herzog sind nur seine Eigengüter geblieben. Sein Sohn Heinrich hat 1194 heimlich die Tochter des Pfalzgrafen geheiratet und so Frieden mit dem Kaiser gemacht.', [10.52, 52.27, 0.6], [10.41, 53.25, 0.5]);
t('hildesheim', 'Hochstift Hildesheim', 'reich', 'geistlich', 'Bischof Konrad von Querfurt', 'Konrad ist zugleich Kanzler des Kaisers.', [9.95, 52.1, 0.3]);
t('halberstadt', 'Hochstift Halberstadt', 'reich', 'geistlich', 'Bischof Gardolf', '', [11.05, 51.92, 0.3]);
t('quedlinburg', 'Stift Quedlinburg', 'reich', 'geistlich', 'Äbtissin Agnes', 'Auch hier herrscht eine Frau als Reichsfürstin.', [11.14, 51.79, 0.1]);
t('goslar', 'Goslar und der Harz', 'reich', 'krone', 'der Kaiser (Reichsgut)', 'Das Silber vom Rammelsberg gehört dem Kaiser.', [10.43, 51.85, 0.3]);
t('magdeburg', 'Erzstift Magdeburg', 'reich', 'geistlich', 'Erzbischof Ludolf', 'Das Erzbistum für die Slawenmission; seine Siedler roden das Land jenseits der Elbe.', [11.63, 52.13, 0.45], [12.0, 52.0, 0.3]);
t('anhalt', 'Anhalt', 'reich', 'weltlich', 'Bernhard von Anhalt', '', [12.0, 51.75, 0.22]);
t('sachsen', 'Herzogtum Sachsen', 'reich', 'weltlich', 'Herzog Bernhard (Askanier)', 'Vom großen Herzogtum des Löwen ist nur ein Rest geblieben: Lauenburg und Wittenberg.', [12.65, 51.87, 0.3], [10.56, 53.37, 0.25]);
t('brandenburg', 'Mark Brandenburg', 'reich', 'weltlich', 'Markgraf Otto II.', 'Die Askanier holen Siedler aus Flandern und dem Westen ins Land an Havel und Spree.', [12.55, 52.41, 0.8], [13.3, 52.55, 0.55], [12.0, 52.85, 0.45]);
t('lausitz', 'Mark Lausitz', 'reich', 'weltlich', 'Markgraf Konrad', '', [14.0, 51.75, 0.6]);
t('meissen', 'Mark Meißen', 'reich', 'weltlich', 'Markgraf Albrecht der Stolze', 'Das Silber von Freiberg macht die Wettiner reich.', [13.47, 51.16, 0.6]);
t('pleissen', 'Pleißenland', 'reich', 'krone', 'der Kaiser (Reichsgut)', '', [12.44, 50.9, 0.3]);
t('thueringen', 'Landgrafschaft Thüringen', 'reich', 'weltlich', 'Landgraf Hermann I.', 'Hermann hält auf der Wartburg den glänzendsten Dichterhof im Reich.', [10.5, 51.0, 0.6], [11.6, 50.85, 0.4]);
t('erfurt', 'Erfurt und Eichsfeld', 'reich', 'geistlich', 'Erzbischof von Mainz', '', [11.03, 50.98, 0.18], [10.2, 51.35, 0.22]);
t('hessen', 'Hessen', 'reich', 'weltlich', 'Landgraf Hermann I. von Thüringen', '', [9.35, 51.05, 0.45], [8.77, 50.8, 0.35]);
t('fulda', 'Reichsabtei Fulda', 'reich', 'geistlich', 'Fürstabt von Fulda', 'Das Grab des heiligen Bonifatius; der Abt ist Reichsfürst mit eigenem Land.', [9.68, 50.55, 0.28]);
t('hersfeld', 'Reichsabtei Hersfeld', 'reich', 'geistlich', 'Abt von Hersfeld', '', [9.71, 50.87, 0.13]);
t('corvey', 'Reichsabtei Corvey', 'reich', 'geistlich', 'Abt von Corvey', '', [9.4, 51.78, 0.13]);
// ---------------------------------------------------------------- Das Reich: Süden
t('mainz', 'Erzstift Mainz', 'reich', 'geistlich', 'Erzbischof Konrad von Wittelsbach',
  'Erzkanzler des Reiches, erste Stimme bei der Königswahl. Kaiser Friedrich hatte ihn 1165 abgesetzt, weil er zum Papst hielt; seit 1183 ist er wieder Erzbischof.', [8.27, 50.0, 0.4], [9.15, 49.97, 0.35]);
t('wetterau', 'Wetterau', 'reich', 'krone', 'der Kaiser (Reichsgut)', 'Frankfurt, Gelnhausen, Friedberg: Pfalzen und Reichsstädte des Kaisers.', [8.68, 50.25, 0.35]);
t('pfalz', 'Pfalzgrafschaft bei Rhein', 'reich', 'weltlich', 'Pfalzgraf Konrad von Staufen',
  'Konrad ist der Halbbruder Kaiser Friedrichs. Seine Tochter Agnes hat 1194 heimlich den Welfen Heinrich geheiratet.', [8.69, 49.41, 0.45], [7.6, 49.6, 0.35]);
t('speyer', 'Hochstift Speyer', 'reich', 'geistlich', 'Bischof von Speyer', '', [8.43, 49.25, 0.15], [8.6, 49.12, 0.15]);
t('worms', 'Hochstift Worms', 'reich', 'geistlich', 'Bischof von Worms', '', [8.36, 49.63, 0.13]);
t('elsass', 'Elsass', 'reich', 'krone', 'die Staufer (Reichs- und Hausgut)', 'Hagenau ist die Lieblingspfalz der Staufer; auf dem Trifels lag Richard 1193 gefangen.', [7.79, 48.82, 0.4], [7.35, 48.0, 0.35]);
t('strassburg', 'Hochstift Straßburg', 'reich', 'geistlich', 'Bischof Konrad von Hüneburg', '', [7.55, 48.6, 0.25]);
t('basel', 'Hochstift Basel', 'reich', 'geistlich', 'Bischof Lüthold', '', [7.4, 47.4, 0.25]);
t('zaehringen', 'Zähringer', 'reich', 'weltlich', 'Herzog Berthold V.', 'Rektor von Burgund. Die Zähringer gründen Städte: Freiburg, Freiburg im Üchtland, Bern.', [7.85, 47.99, 0.45], [7.45, 46.95, 0.45], [7.16, 46.8, 0.3], [8.55, 47.37, 0.3]);
t('kyburg', 'Kyburg', 'reich', 'weltlich', 'Graf Ulrich III. von Kyburg', '', [8.74, 47.46, 0.22]);
t('habsburg', 'Habsburg', 'reich', 'weltlich', 'Graf Albrecht III.', 'Noch kleine Grafen im Aargau.', [8.19, 47.46, 0.16]);
t('stgallen', 'Fürstabtei St. Gallen', 'reich', 'geistlich', 'Abt von St. Gallen', '', [9.37, 47.42, 0.22]);
t('einsiedeln', 'Kloster Einsiedeln', 'reich', 'geistlich', 'Abt von Einsiedeln',
  'Mit den Bauern von Schwyz streitet das Kloster seit achtzig Jahren um Alpweiden: der Marchenstreit.', [8.75, 47.13, 0.16]);
t('konstanz', 'Hochstift Konstanz', 'reich', 'geistlich', 'Bischof Diethelm', '', [9.17, 47.66, 0.13]);
t('chur', 'Hochstift Chur', 'reich', 'geistlich', 'Bischof von Chur', 'Der Bischof hält die Pässe nach Italien über Septimer und Julier.', [9.53, 46.85, 0.4]);
t('sitten', 'Wallis (Bistum Sitten)', 'reich', 'geistlich', 'Bischof von Sitten, Graf des Wallis', 'Seit 999 ist der Bischof Graf des Wallis.', [7.36, 46.23, 0.4]);
t('lausanne', 'Bistum Lausanne', 'reich', 'geistlich', 'Bischof Roger', '', [6.63, 46.55, 0.22]);
t('genf', 'Genf', 'reich', 'geistlich', 'Bischof Nantelme', '', [6.14, 46.2, 0.13]);
t('schwaben', 'Herzogtum Schwaben', 'reich', 'krone', 'Herzog Konrad, Bruder des Kaisers', 'Das Hausland der Staufer.', [9.72, 48.74, 0.55], [9.99, 48.4, 0.45], [9.3, 48.0, 0.45], [8.9, 48.5, 0.35]);
t('augsburg', 'Hochstift Augsburg', 'reich', 'geistlich', 'Bischof Udalschalk', '', [10.9, 48.37, 0.18]);
t('kempten', 'Fürstabtei Kempten', 'reich', 'geistlich', 'Fürstabt von Kempten', '', [10.3, 47.73, 0.16]);
t('wuerzburg', 'Hochstift Würzburg', 'reich', 'geistlich', 'Bischof Heinrich von Berg', 'Seit 1168 nennt sich der Bischof Herzog in Franken.', [9.93, 49.79, 0.45], [10.3, 50.2, 0.3]);
t('bamberg', 'Hochstift Bamberg', 'reich', 'geistlich', 'Bischof Otto II.', '', [10.89, 49.89, 0.3]);
t('nuernberg', 'Nürnberg', 'reich', 'krone', 'der Kaiser (Burggraf Friedrich von Zollern)', 'Seit 1192 sind die Zollern Burggrafen von Nürnberg.', [11.08, 49.45, 0.3]);
t('eger', 'Egerland', 'reich', 'krone', 'der Kaiser (Reichsgut)', '', [12.37, 50.08, 0.25]);
t('andechs', 'Andechs-Meranien', 'reich', 'weltlich', 'Herzog Berthold IV.', 'Herzog von Meranien, mit Gütern von Oberfranken bis Istrien.', [11.18, 47.98, 0.25], [11.45, 50.1, 0.25]);
t('bayern', 'Herzogtum Bayern', 'reich', 'weltlich', 'Herzog Ludwig I. (Wittelsbach)', '', [11.87, 48.92, 0.6], [12.2, 48.5, 0.55], [11.6, 48.14, 0.45]);
t('regensburg', 'Hochstift Regensburg', 'reich', 'geistlich', 'Bischof von Regensburg', '', [12.1, 49.02, 0.13]);
t('freising', 'Hochstift Freising', 'reich', 'geistlich', 'Bischof Otto II.', '', [11.75, 48.4, 0.15]);
t('passau', 'Hochstift Passau', 'reich', 'geistlich', 'Bischof Wolfger von Erla', 'Wolfger wird später dem Dichter Walther von der Vogelweide einen Pelzrock schenken.', [13.47, 48.57, 0.25]);
t('salzburg', 'Erzstift Salzburg', 'reich', 'geistlich', 'Erzbischof Adalbert III.', 'Das größte geistliche Land im Süden des Reiches, reich durch das Salz von Reichenhall und Hallein.', [13.05, 47.8, 0.55], [13.2, 47.3, 0.55]);
t('oesterreich', 'Herzogtum Österreich', 'reich', 'weltlich', 'Herzog Leopold V. († 31.12.1194)',
  'Für die Gefangennahme Richards hat ihn der Papst gebannt. Zu Silvester 1194 stirbt er nach einem Sturz vom Pferd; vom Bann gelöst wird er erst auf dem Sterbebett, als er verspricht, die Geiseln freizulassen.', [16.37, 48.21, 0.7], [15.0, 48.3, 0.6], [14.3, 48.25, 0.45]);
t('steiermark', 'Steiermark', 'reich', 'weltlich', 'Herzog Leopold V. (seit 1192)', '', [15.44, 47.07, 0.6], [14.4, 47.4, 0.45]);
t('kaernten', 'Herzogtum Kärnten', 'reich', 'weltlich', 'Herzog Ulrich II. von Spanheim', '', [14.36, 46.75, 0.55], [14.8, 46.2, 0.4]);
t('brixen', 'Hochstift Brixen', 'reich', 'geistlich', 'Bischof von Brixen (Vögte: Grafen von Tirol)',
  'Das Land am Brenner gehört den Bischöfen von Brixen und Trient. Die Grafen von Tirol sind nur ihre Vögte, aber sie werden mächtiger.', [11.66, 46.72, 0.35], [11.4, 47.25, 0.3]);
t('trient', 'Hochstift Trient', 'reich', 'geistlich', 'Bischof Konrad von Beseno', '', [11.12, 46.07, 0.35]);
t('aquileia', 'Patriarchat Aquileja', 'reich', 'geistlich', 'Patriarch Gottfried († 1194)', 'Der Patriarch ist Reichsfürst und Landesherr von Friaul, von der Adria bis an die Alpen.', [13.25, 46.07, 0.5]);
t('istrien', 'Mark Istrien', 'reich', 'weltlich', 'Herzog Berthold von Andechs-Meranien', 'Die Küstenstädte zahlen schon Tribut an Venedig.', [13.85, 45.2, 0.4]);
t('boehmen', 'Herzogtum Böhmen', 'reich', 'geistlich', 'Bischof-Herzog Heinrich Břetislav von Prag',
  'Ein Bischof als Herzog: Kaiser Heinrich hat 1193 den Bischof von Prag zum Herzog von Böhmen gemacht. Er regiert bis 1197.', [14.42, 50.08, 0.8], [13.38, 49.75, 0.6], [15.83, 50.21, 0.6], [14.47, 48.97, 0.55]);
t('maehren', 'Mähren', 'reich', 'weltlich', 'přemyslidische Teilfürsten', 'Die Markgrafschaft ist zwischen den Přemysliden umkämpft.', [17.25, 49.59, 0.6], [16.6, 49.2, 0.55]);
t('freigrafschaft', 'Pfalzgrafschaft Burgund', 'reich', 'weltlich', 'Pfalzgraf Otto, Bruder des Kaisers', '', [5.9, 47.1, 0.5], [6.4, 46.8, 0.35]);
t('besancon', 'Erzbistum Besançon', 'reich', 'geistlich', 'Erzbischof von Besançon', '', [6.02, 47.24, 0.15]);
t('savoyen', 'Grafschaft Savoyen', 'reich', 'weltlich', 'Graf Thomas I. (unter Vormundschaft)',
  'Die Grafen halten die Alpenpässe am Mont Cenis und am Großen Sankt Bernhard.', [5.92, 45.57, 0.5], [6.93, 46.4, 0.35], [7.32, 45.74, 0.4], [7.05, 45.14, 0.35]);
t('lyon', 'Lyonnais', 'reich', 'geistlich', 'Erzbischof von Lyon, Graf von Lyon', 'Seit 1173 ist der Erzbischof Herr der Stadt und des Umlands, Primas der gallischen Kirche.', [4.85, 45.76, 0.45], [4.95, 45.8, 0.3]);
t('vienne', 'Vienne', 'reich', 'geistlich', 'Erzbischof von Vienne', '', [4.88, 45.52, 0.4], [4.98, 45.48, 0.22]);
t('dauphine', 'Albon und Viennois', 'reich', 'weltlich', 'Gräfin Beatrix von Albon', '', [5.72, 45.19, 0.5], [5.9, 44.6, 0.35]);
t('viviers', 'Vivarais', 'reich', 'geistlich', 'Bischof von Viviers', 'Westlich der Rhône, aber Reichsland: Der Bischof hat seine Rechte vom Kaiser.', [4.5, 44.6, 0.35]);
t('forcalquier', 'Grafschaft Forcalquier', 'reich', 'weltlich', 'Graf Wilhelm IV.', '', [5.78, 43.96, 0.35]);
// ---------------------------------------------------------------- Das Reich: Italien
t('montferrat', 'Markgrafschaft Montferrat', 'reich', 'weltlich', 'Markgraf Bonifatius I.', 'Sein Bruder Konrad war König von Jerusalem, bis ihn 1192 Assassinen erstachen.', [8.35, 45.05, 0.5]);
t('saluzzo', 'Saluzzo', 'reich', 'weltlich', 'Markgraf Manfred II.', '', [7.49, 44.65, 0.3]);
t('turin', 'Bistum Turin', 'reich', 'geistlich', 'Bischof von Turin', '', [7.68, 45.07, 0.15]);
t('asti', 'Asti', 'reich', 'stadt', 'Kommune Asti', 'Kaufleute und Geldwechsler, die bis nach Flandern handeln.', [8.21, 44.9, 0.25]);
t('genua', 'Republik Genua', 'reich', 'stadt', 'Kommune Genua', 'Genuas Flotte hilft dem Kaiser 1194, Sizilien zu erobern; als Lohn will die Stadt Syrakus.', [8.93, 44.41, 0.45], [8.0, 43.9, 0.35], [9.6, 44.15, 0.3]);
t('pavia', 'Pavia', 'reich', 'stadt', 'Kommune Pavia (kaisertreu)', '', [9.16, 45.19, 0.3]);
t('mailand', 'Mailand', 'reich', 'stadt', 'Kommune Mailand', 'Barbarossa hat Mailand 1162 zerstört; heute ist es wieder die mächtigste Stadt der Lombardei.', [9.19, 45.46, 0.5]);
t('como', 'Como', 'reich', 'stadt', 'Kommune Como', '', [9.08, 45.81, 0.3]);
t('bergamo', 'Bergamo', 'reich', 'stadt', 'Kommune Bergamo', '', [9.67, 45.7, 0.3]);
t('brescia', 'Brescia', 'reich', 'stadt', 'Kommune Brescia', '', [10.21, 45.54, 0.35]);
t('cremona', 'Cremona', 'reich', 'stadt', 'Kommune Cremona (kaisertreu)', '', [10.02, 45.13, 0.3]);
t('piacenza', 'Piacenza', 'reich', 'stadt', 'Kommune Piacenza', '', [9.69, 45.05, 0.28]);
t('parma', 'Parma', 'reich', 'stadt', 'Kommune Parma', '', [10.33, 44.8, 0.28]);
t('modena', 'Modena und Reggio', 'reich', 'stadt', 'Kommunen Modena und Reggio', '', [10.8, 44.65, 0.28]);
t('bologna', 'Bologna', 'reich', 'stadt', 'Kommune Bologna', 'Die Stadt der Rechtsgelehrten: An ihrer Schule lernen Studenten aus ganz Europa das römische und das Kirchenrecht.', [11.34, 44.49, 0.35]);
t('verona', 'Verona', 'reich', 'stadt', 'Kommune Verona', '', [10.99, 45.44, 0.4]);
t('vicenza', 'Vicenza', 'reich', 'stadt', 'Kommune Vicenza', '', [11.55, 45.55, 0.25]);
t('padua', 'Padua', 'reich', 'stadt', 'Kommune Padua', '', [11.88, 45.41, 0.28]);
t('treviso', 'Treviso', 'reich', 'stadt', 'Kommune Treviso', '', [12.24, 45.67, 0.3]);
t('ferrara', 'Ferrara', 'reich', 'stadt', 'Kommune Ferrara', '', [11.62, 44.84, 0.3]);
t('ravenna', 'Romagna (Erzbistum Ravenna)', 'reich', 'geistlich', 'Erzbischof von Ravenna', 'Der Erzbischof hat in der Romagna gräfliche Rechte; Kaiser und Papst beanspruchen das Land.', [12.1, 44.3, 0.4]);
t('tuskien', 'Reichstuskien', 'reich', 'krone', 'kaiserlicher Vikar in San Miniato', 'Ein Jahr später macht der Kaiser seinen Bruder Philipp zum Herzog von Tuszien.', [10.85, 43.6, 0.35]);
t('mathilde', 'Mathildische Güter', 'reich', 'krone', 'umstritten zwischen Kaiser und Papst', 'Gräfin Mathilde vermachte ihr Land der Kirche, die Kaiser haben es trotzdem behalten.', [10.45, 44.45, 0.3]);
t('pisa', 'Pisa', 'reich', 'stadt', 'Kommune Pisa', 'Pisaner Schiffe fahren bis Akkon und Alexandria; der Erzbischof von Pisa ist Herr der Kirche Korsikas.', [10.4, 43.72, 0.35]);
t('lucca', 'Lucca', 'reich', 'stadt', 'Kommune Lucca', '', [10.5, 43.84, 0.22]);
t('florenz', 'Florenz', 'reich', 'stadt', 'Kommune Florenz', '', [11.25, 43.77, 0.35]);
t('siena', 'Siena', 'reich', 'stadt', 'Kommune Siena', '', [11.33, 43.32, 0.35]);
t('korsika', 'Korsika', 'reich', 'stadt', 'Pisa (die Genuesen nehmen 1195 Bonifacio)', '', [9.1, 42.2, 0.7]);
t('spoleto', 'Herzogtum Spoleto', 'reich', 'weltlich', 'Herzog Konrad von Urslingen', 'Ein Schwabe mitten in dem Land, das der Papst für sich fordert.', [12.74, 42.73, 0.55], [13.1, 42.95, 0.35]);
t('ancona', 'Mark Ancona', 'reich', 'krone', 'kaiserliche Verwaltung',
  'Ab 1195 ist hier Markward von Annweiler Markgraf: ein Reichsministeriale, also von Geburt ein Unfreier.', [13.5, 43.6, 0.5], [13.2, 43.2, 0.35]);
// ---------------------------------------------------------------- Kirchenstaat, Sizilien, Sardinien, Venedig
t('rom', 'Rom', 'kirchenstaat', 'papst', 'Papst Coelestin III. und der römische Senat',
  'Coelestin ist fast neunzig. In der Stadt regiert der Senat mit, seit 1188 durch einen Vertrag mit dem Papst.', [12.48, 41.89, 0.4]);
t('tuszia', 'Patrimonium in Tuszien', 'kirchenstaat', 'papst', 'der Papst', 'Viterbo, Orvieto und die Burg Radicofani an der Via Francigena.', [12.1, 42.42, 0.5], [11.77, 42.89, 0.3]);
t('sabina', 'Sabina', 'kirchenstaat', 'papst', 'der Papst', '', [12.75, 42.25, 0.35]);
t('campagna', 'Campagna und Marittima', 'kirchenstaat', 'papst', 'der Papst', 'Das Land südlich von Rom bis an die Grenze des Königreichs Sizilien.', [13.1, 41.6, 0.5]);
t('benevent', 'Benevent', 'kirchenstaat', 'papst', 'der Papst (Enklave)', 'Eine Stadt des Papstes mitten im Königreich Sizilien.', [14.78, 41.13, 0.11]);
t('sizilien', 'Insel Sizilien', 'sizilien', 'krone', 'König Wilhelm III. (ein Kind), ab Weihnachten Kaiser Heinrich VI.',
  'Tankred stirbt im Februar 1194. Im Herbst erobert der Kaiser das Königreich und wird an Weihnachten in Palermo gekrönt. Das Königreich ist ein Lehen des Papstes, doch Heinrich huldigt ihm nicht.',
  [13.36, 38.12, 1], [14.1, 37.55, 0.9], [15.2, 37.3, 0.8], [15.55, 38.19, 0.6], [12.6, 37.8, 0.6]);
t('monreale', 'Erzbistum Monreale', 'sizilien', 'geistlich', 'Erzbischof von Monreale',
  'König Wilhelm II. hat dem Dom ein riesiges Land im Westen der Insel geschenkt, mit Tausenden muslimischen Bauern.', [13.29, 38.085, 0.45], [13.15, 37.9, 0.4]);
t('kalabrien', 'Kalabrien', 'sizilien', 'krone', 'die Krone Siziliens', '', [16.4, 39.0, 0.7], [16.1, 39.7, 0.55]);
t('apulien', 'Apulien', 'sizilien', 'krone', 'die Krone Siziliens', 'Bari, Trani, Brindisi: Häfen der Kreuzfahrer und Pilger.', [16.6, 41.1, 0.8], [17.9, 40.6, 0.6], [15.6, 41.5, 0.55]);
t('kampanien', 'Kampanien', 'sizilien', 'krone', 'die Krone Siziliens', '', [14.25, 40.95, 0.6]);
t('abruzzen', 'Abruzzen und Molise', 'sizilien', 'weltlich', 'die Grafen des Königreichs', '', [13.9, 42.2, 0.55], [14.5, 41.7, 0.45]);
t('basilikata', 'Basilicata', 'sizilien', 'krone', 'die Krone Siziliens', '', [15.8, 40.6, 0.55]);
t('montecassino', 'Land des heiligen Benedikt', 'sizilien', 'geistlich', 'Abt von Montecassino', 'Der Abt ist Grundherr über ein Dutzend Burgen und Dörfer.', [13.81, 41.49, 0.13]);
t('cagliari', 'Judikat Cagliari', 'sardinien', 'krone', 'Richter von Cagliari', 'Die vier sardischen „Richter“ sind Könige im eigenen Land; Pisa und Genua ringen um ihren Einfluss.', [9.0, 39.35, 0.6]);
t('arborea', 'Judikat Arborea', 'sardinien', 'krone', 'Richter von Arborea', '', [8.7, 39.9, 0.55]);
t('torres', 'Judikat Torres', 'sardinien', 'krone', 'Richter von Torres', '', [8.6, 40.65, 0.55]);
t('gallura', 'Judikat Gallura', 'sardinien', 'krone', 'Richter von Gallura', '', [9.4, 40.9, 0.45]);
t('venedig', 'Venedig', 'venedig', 'stadt', 'Doge Enrico Dandolo', 'Der fast blinde Doge ist über achtzig. Zehn Jahre später wird er den Kreuzzug nach Konstantinopel lenken.', [12.33, 45.44, 0.3], [12.28, 45.22, 0.18]);
t('ragusa', 'Ragusa', 'ragusa', 'stadt', 'Kommune Ragusa unter byzantinischem Schutz', '', [18.09, 42.65, 0.13]);
// ---------------------------------------------------------------- Ungarn und der Balkan
t('ungarn', 'Königreich Ungarn', 'ungarn', 'krone', 'König Béla III.',
  'Der reichste König des Abendlands: Seine Einkünfte aus Salz, Münze und Zöllen übertreffen die des Königs von Frankreich.',
  [18.41, 47.19, 0.9], [19.04, 47.5, 0.9], [17.11, 48.14, 0.55], [18.09, 48.31, 0.65], [19.9, 48.6, 0.75], [20.8, 48.1, 0.75], [21.92, 47.07, 0.75],
  [21.23, 45.75, 0.75], [20.15, 46.25, 0.75], [17.6, 46.4, 0.65], [19.6, 45.1, 0.65], [16.59, 47.68, 0.55], [22.5, 48.6, 0.65]);
t('gran', 'Erzbistum Gran', 'ungarn', 'geistlich', 'Erzbischof Hiob', 'Der Erzbischof krönt die Könige und ist nach dem König der größte Grundherr Ungarns.', [18.74, 47.79, 0.15]);
t('kalocsa', 'Erzbistum Kalocsa', 'ungarn', 'geistlich', 'Erzbischof von Kalocsa', '', [18.98, 46.53, 0.17]);
t('pannonhalma', 'Erzabtei Pannonhalma', 'ungarn', 'geistlich', 'Abt von Pannonhalma', '', [17.76, 47.55, 0.13]);
t('siebenbuergen', 'Siebenbürgen', 'ungarn', 'krone', 'Woiwode des Königs', 'Szekler und deutsche „Gäste“ aus Flandern und vom Rhein schützen die Grenze.', [23.6, 46.77, 0.8], [24.15, 45.85, 0.55]);
t('slawonien', 'Slawonien', 'ungarn', 'krone', 'Banus des Königs', '', [16.4, 45.8, 0.6], [17.7, 45.5, 0.45]);
t('kroatien', 'Königreich Kroatien', 'ungarn', 'krone', 'König Béla III. als König von Kroatien', 'Seit 1102 in Personalunion mit Ungarn.', [15.6, 44.8, 0.6], [16.2, 44.04, 0.55]);
t('zara', 'Zara', 'ungarn', 'stadt', 'Kommune Zara unter ungarischem Schutz', 'Hat sich 1186 von Venedig gelöst; 1202 wird ein Kreuzfahrerheer die Stadt für Venedig erobern.', [15.23, 44.12, 0.13]);
t('spalato', 'Spalato und Trau', 'ungarn', 'stadt', 'Kommunen unter ungarischem Schutz', '', [16.44, 43.51, 0.15]);
t('bosnien', 'Banat Bosnien', 'bosnien', 'weltlich', 'Ban Kulin', 'Unter Kulin blüht der Handel mit Ragusa; bald wird man ihn beim Papst der Ketzerei beschuldigen.', [18.0, 44.1, 0.7], [17.4, 44.6, 0.45]);
t('raszien', 'Großfürstentum Serbien', 'serbien', 'ostkirche', 'Großfürst Stefan Nemanja', 'Nemanja wird 1196 Mönch auf dem Berg Athos; sein Sohn Sava baut die serbische Kirche auf.', [20.5, 43.3, 0.8], [21.0, 43.9, 0.55]);
t('zeta', 'Zeta', 'serbien', 'ostkirche', 'Vukan Nemanjić', 'In Vukans Küstenland gibt es katholische Bistümer; er neigt dem Papst zu.', [19.25, 42.45, 0.45]);
t('hum', 'Hum', 'serbien', 'ostkirche', 'Fürst Miroslav', 'Miroslav hat den katholischen Bischof von Ston vertrieben und wurde dafür vom Papst gerügt.', [17.8, 43.2, 0.45]);
t('byzanz', 'Byzantinisches Reich', 'byzanz', 'ostkirche', 'Kaiser Isaak II. Angelos', 'Der Kaiser in Konstantinopel; 1195 wird ihn sein eigener Bruder blenden und stürzen.',
  [19.45, 41.32, 0.55], [20.8, 41.12, 0.55], [22.94, 40.64, 0.8], [22.42, 39.64, 0.7], [20.98, 39.16, 0.55], [21.0, 44.6, 0.35], [23.73, 37.98, 0.6], [22.1, 37.5, 0.7], [21.7, 40.3, 0.55], [23.32, 42.7, 0.55], [21.43, 42.0, 0.55]);
t('bulgarien', 'Bulgarisches Reich', 'bulgarien', 'ostkirche', 'Zar Iwan Asen I.', 'Seit 1185 haben sich die Bulgaren von Byzanz losgerissen.', [23.0, 43.6, 0.7]);
// ---------------------------------------------------------------- Polen und das Baltikum
t('krakau', 'Herzogtum Krakau', 'polen', 'weltlich', 'Kasimir der Gerechte († Mai 1194), dann Leszek der Weiße',
  'Nach Kasimirs Tod regieren seine Witwe Helena, Bischof Pełka und der Woiwode Nikolaus für den kleinen Leszek.', [19.94, 50.06, 0.7], [20.6, 49.6, 0.45]);
t('sandomierz', 'Sandomierz', 'polen', 'weltlich', 'Leszek der Weiße (unter Vormundschaft)', '', [21.75, 50.68, 0.6], [22.57, 51.25, 0.55]);
t('masowien', 'Masowien', 'polen', 'weltlich', 'Leszek der Weiße (unter Vormundschaft)', '', [19.7, 52.55, 0.55], [21.0, 52.25, 0.6], [22.0, 53.1, 0.55]);
t('kujawien', 'Kujawien', 'polen', 'weltlich', 'die Herzöge von Masowien', '', [18.6, 52.75, 0.4]);
t('leczyca', 'Łęczyca', 'polen', 'weltlich', 'die Herzöge von Masowien', 'Hier gab Herzog Kasimir 1180 der Kirche ihre großen Freiheiten.', [19.2, 52.06, 0.3]);
t('grosspolen', 'Großpolen', 'polen', 'weltlich', 'Mieszko III. der Alte', 'Der alte Herzog will Krakau zurück. Manche seiner Münzen tragen hebräische Inschriften, weil jüdische Münzmeister sie schlagen.', [16.93, 52.41, 0.7], [17.6, 52.53, 0.55], [18.09, 51.76, 0.55]);
t('schlesien', 'Niederschlesien', 'polen', 'weltlich', 'Herzog Bolesław I. der Lange', '', [17.04, 51.11, 0.7], [16.0, 51.2, 0.55]);
t('oppeln', 'Ratibor und Oppeln', 'polen', 'weltlich', 'Herzog Mieszko Kreuzbein', '', [18.2, 50.1, 0.5], [17.9, 50.65, 0.4]);
t('lebus', 'Lebuser Land', 'polen', 'weltlich', 'polnische Herzöge', '', [14.54, 52.42, 0.35]);
t('pommerellen', 'Pommerellen', 'polen', 'weltlich', 'Fürst Sambor I.', 'Die Fürsten von Danzig herrschen für die polnischen Herzöge; 1186 haben sie die Zisterzienser nach Oliva geholt.', [18.65, 54.35, 0.55], [17.6, 54.2, 0.35]);
t('lowicz', 'Łowicz', 'polen', 'geistlich', 'Erzbischof von Gnesen', 'Das Land um Łowicz gehört den Erzbischöfen von Gnesen mit allen Rechten.', [19.94, 52.1, 0.15]);
t('kielce', 'Land Kielce', 'polen', 'geistlich', 'Bischof Pełka von Krakau', '', [20.63, 50.87, 0.2]);
t('neisse', 'Neisse und Ottmachau', 'polen', 'geistlich', 'Bischof von Breslau', '', [17.33, 50.47, 0.18]);
t('prussen', 'Pruzzen', 'balten', 'fremd', 'heidnische Stämme', 'Sie verehren ihre Götter in heiligen Hainen und töten Missionare. Dreißig Jahre später rufen die Polen den Deutschen Orden gegen sie.', [20.5, 54.3, 0.8], [21.8, 54.0, 0.6], [19.8, 54.0, 0.55]);
t('jatwinger', 'Jatwinger', 'balten', 'fremd', 'heidnische Stämme', '', [22.8, 53.9, 0.55]);
t('litauer', 'Litauer und Schemaiten', 'balten', 'fremd', 'heidnische Stämme', '', [23.5, 55.3, 0.7], [22.0, 55.6, 0.55]);
t('kuren', 'Kuren', 'balten', 'fremd', 'heidnische Stämme', 'Gefürchtete Seeräuber der Ostsee.', [21.5, 56.7, 0.6]);
t('semgallen', 'Semgaller', 'balten', 'fremd', 'heidnische Stämme', '', [23.7, 56.5, 0.55]);
t('liven', 'Liven', 'balten', 'fremd', 'Missionsbischof Meinhard von Üxküll', 'Seit 1186 predigt der Augustiner Meinhard an der Düna; bald wird hier Riga gegründet.', [24.1, 57.1, 0.35]);
// ---------------------------------------------------------------- Skandinavien
t('daenemark', 'Königreich Dänemark', 'daenemark', 'krone', 'König Knut VI.', 'Knut verweigert dem Kaiser die Huldigung; Dänemark beherrscht die südliche Ostsee.',
  [9.4, 56.2, 1], [9.0, 55.4, 0.6], [10.4, 55.4, 0.6], [11.8, 55.5, 0.7], [11.6, 54.75, 0.45], [13.6, 56.0, 0.7], [12.86, 56.67, 0.55], [15.3, 56.2, 0.45]);
t('schleswig', 'Herzogtum Schleswig', 'daenemark', 'weltlich', 'Herzog Waldemar, Bruder des Königs', '', [9.4, 54.75, 0.45]);
t('lund', 'Erzbistum Lund', 'daenemark', 'geistlich', 'Erzbischof Absalon',
  'Absalon ist Erzbischof, Feldherr der Flotte und der wichtigste Ratgeber des Königs. Er hat Kopenhagen gegründet.', [13.19, 55.7, 0.16]);
t('bornholm', 'Bornholm', 'daenemark', 'geistlich', 'Erzbischof von Lund', 'Drei Viertel der Insel gehören seit 1149 dem Erzbischof.', [14.9, 55.13, 0.35]);
t('havn', 'Havn (Kopenhagen)', 'daenemark', 'geistlich', 'Erzbischof Absalon', 'Die Burg am Hafen hat König Waldemar Absalon geschenkt; später geht sie an das Bistum Roskilde.', [12.57, 55.68, 0.11]);
t('ruegen', 'Fürstentum Rügen', 'daenemark', 'weltlich', 'Fürst Jaromar I., dänischer Vasall', 'Seit die Dänen 1168 das Heiligtum des Swantewit zerstört haben, sind die Ranen Christen und Vasallen Dänemarks.', [13.4, 54.42, 0.35]);
t('pommern', 'Herzogtum Pommern', 'daenemark', 'weltlich', 'Herzogin Anastasia für ihre Söhne, dänische Vasallen', 'Seit 1185 unter dänischer Lehnshoheit.', [14.55, 53.43, 0.6], [13.77, 54.0, 0.45], [16.0, 54.0, 0.55]);
t('mecklenburg', 'Mecklenburg', 'daenemark', 'weltlich', 'Fürst Heinrich Borwin I., dänischer Vasall', '', [11.5, 53.85, 0.45], [12.5, 53.7, 0.45]);
t('schweden', 'Königreich Schweden', 'schweden', 'krone', 'König Knut Eriksson', 'Jarl Birger Brosa führt die Flotte. Das Erzbistum Uppsala gibt es erst seit 1164.',
  [17.0, 58.75, 0.7], [15.62, 58.41, 0.7], [13.44, 58.39, 0.7], [14.8, 57.2, 0.7], [16.36, 56.66, 0.45], [16.65, 56.85, 0.3]);
t('gotland', 'Gotland', 'schweden', 'frei', 'die Bauernschaft von Gotland',
  'Die Gotländer zahlen dem schwedischen König Tribut, regieren sich aber selbst. Ihre Kaufleute in Visby handeln von Nowgorod bis Lübeck.', [18.5, 57.5, 0.45]);
t('norwegen', 'Königreich Norwegen', 'norwegen', 'krone', 'König Sverre Sigurdsson',
  'Sverre lässt sich 1194 in Bergen krönen. Erzbischof Eirik von Nidaros ist vor ihm zu Absalon nach Lund geflohen und hat ihn gebannt; der Papst bestätigt den Bann.', [8.0, 58.4, 0.7], [5.9, 58.9, 0.6], [10.0, 59.0, 0.55], [11.5, 58.4, 0.55]);
// ---------------------------------------------------------------- Iberien
t('leon', 'Königreich León', 'leon', 'krone', 'König Alfons IX.', 'Alfons hat 1188 zum ersten Mal Bürger in die Versammlung der Großen gerufen: die erste Cortes Europas.',
  [-5.57, 42.6, 0.8], [-5.85, 43.3, 0.6], [-7.55, 42.9, 0.6], [-5.75, 41.5, 0.7], [-5.66, 40.97, 0.6], [-6.53, 40.6, 0.55], [-8.0, 42.3, 0.55]);
t('santiago', 'Land des heiligen Jakobus', 'leon', 'geistlich', 'Erzbischof Pedro Suárez de Deza', 'Die Stadt Santiago und ihr Umland gehören dem Erzbischof; jedes Jahr kommen Zehntausende Pilger.', [-8.54, 42.88, 0.3]);
t('sahagun', 'Abtei Sahagún', 'leon', 'geistlich', 'Abt von Sahagún', 'Das reichste Kloster Leóns ist Herr der Stadt; die Bürger haben sich mehrmals gegen den Abt erhoben.', [-5.03, 42.37, 0.15]);
t('pereiro', 'San Julián del Pereiro', 'leon', 'orden', 'Ritterorden von San Julián', 'Ein junger Ritterorden an der Grenze, der spätere Orden von Alcántara.', [-6.75, 40.75, 0.16]);
t('kastilien', 'Königreich Kastilien', 'kastilien', 'krone', 'König Alfons VIII.', 'Seine Frau Eleonore ist Richards Schwester. Ein Jahr später verliert Alfons die Schlacht von Alarcos gegen die Almohaden.',
  [-3.7, 42.34, 0.8], [-4.12, 40.95, 0.7], [-4.7, 40.66, 0.6], [-2.47, 41.76, 0.6], [-2.13, 40.07, 0.6], [-4.02, 39.86, 0.6], [-2.85, 42.58, 0.45], [-6.09, 40.03, 0.55], [-3.7, 40.42, 0.55]);
t('vizcaya', 'Biskaya', 'kastilien', 'weltlich', 'die Herren von Haro', '', [-2.93, 43.26, 0.35]);
t('molina', 'Herrschaft Molina', 'kastilien', 'weltlich', 'Haus Lara', 'Die Herren von Molina regieren mit eigenem Stadtrecht fast unabhängig.', [-1.88, 40.85, 0.3]);
t('toledo', 'Güter des Erzbischofs von Toledo', 'kastilien', 'geistlich', 'Erzbischof Martín López de Pisuerga', 'Der Primas Spaniens hält Alcalá de Henares und Burgen an der Grenze und reitet selbst gegen die Mauren.', [-3.36, 40.48, 0.22]);
t('siguenza', 'Sigüenza', 'kastilien', 'geistlich', 'Bischof von Sigüenza', 'Die Stadt gehört ihrem Bischof.', [-2.64, 41.07, 0.16]);
t('calatrava', 'Campo de Calatrava', 'kastilien', 'orden', 'Orden von Calatrava', 'Zisterziensermönche als Ritter: Sie halten die Grenze gegen die Almohaden.', [-3.9, 38.95, 0.55]);
t('ucles', 'Orden von Santiago (Uclés)', 'kastilien', 'orden', 'Meister des Ordens von Santiago', '', [-2.86, 39.98, 0.35]);
t('consuegra', 'Consuegra', 'kastilien', 'orden', 'die Johanniter', '', [-3.6, 39.46, 0.28]);
t('navarra', 'Königreich Navarra', 'navarra', 'krone', 'Sancho VI. der Weise († Juni 1194), dann Sancho VII. der Starke',
  'Sancho der Starke ist über zwei Meter groß; seine Schwester Berengaria ist Königin von England.', [-1.64, 42.82, 0.7], [-1.6, 42.06, 0.55], [-2.67, 42.85, 0.55], [-2.0, 43.2, 0.45]);
t('aragon', 'Krone Aragón', 'aragon', 'krone', 'König Alfons II., Graf von Barcelona', 'König von Aragón, Graf von Barcelona und Herr der Provence, ein Dichter unter Troubadouren.',
  [-0.88, 41.65, 0.7], [-0.41, 42.14, 0.55], [-1.1, 40.35, 0.55], [0.62, 41.62, 0.55], [2.17, 41.39, 0.6], [2.82, 41.98, 0.45], [2.9, 42.65, 0.35], [0.52, 40.81, 0.35]);
t('urgell', 'Grafschaft Urgell', 'aragon', 'weltlich', 'Graf Ermengol VIII.', '', [0.81, 41.79, 0.3], [1.2, 42.1, 0.3]);
t('tarragona', 'Tarragona', 'aragon', 'geistlich', 'Erzbischof von Tarragona', 'Die Stadt gehört dem Erzbischof.', [1.25, 41.12, 0.16]);
t('templer_ar', 'Templer: Monzón und Miravet', 'aragon', 'orden', 'die Tempelritter', 'Die Templer halten in Aragón große Burgen; der König vertraut ihnen die Grenze an.', [0.19, 41.91, 0.16], [0.6, 41.04, 0.16]);
t('provence', 'Grafschaft Provence', 'aragon', 'weltlich', 'Haus Barcelona', 'Ein Reichslehen, das die Grafen von Barcelona halten. Marseille regiert sich als Kommune selbst.', [5.45, 43.53, 0.6], [6.3, 43.6, 0.5]);
t('portugal', 'Königreich Portugal', 'portugal', 'krone', 'König Sancho I.', 'Portugal steht unter dem Schutz des Papstes und zahlt ihm jährlich Zins in Gold.',
  [-8.43, 40.21, 0.7], [-8.3, 41.4, 0.6], [-9.14, 38.72, 0.5], [-8.68, 39.24, 0.5], [-6.76, 41.81, 0.55], [-7.91, 38.57, 0.55], [-7.5, 40.6, 0.55]);
t('braga', 'Braga', 'portugal', 'geistlich', 'Erzbischof von Braga', 'Die Stadt gehört dem Erzbischof, der mit Toledo um den Vorrang in Spanien streitet.', [-8.43, 41.55, 0.13]);
t('tomar', 'Templer von Tomar', 'portugal', 'orden', 'die Tempelritter', 'Die Templer halten die Linie am Tejo; 1190 haben sie Tomar gegen den Kalifen verteidigt.', [-8.41, 39.6, 0.28]);
t('andalus', 'Al-Andalus', 'almohaden', 'fremd', 'Kalif Abu Yusuf Yaqub al-Mansur',
  'Die Almohaden herrschen von Marrakesch bis Sevilla. In Córdoba lebt der Philosoph Ibn Rushd, den der Kalif bald verbannen wird.',
  [-5.98, 37.39, 1], [-4.78, 37.88, 0.9], [-3.6, 37.18, 0.8], [-3.79, 37.77, 0.6], [-1.13, 37.98, 0.8], [-0.38, 39.47, 0.8], [-6.97, 38.88, 0.7], [-6.37, 39.47, 0.6],
  [-8.44, 37.19, 0.6], [-8.51, 38.37, 0.45], [-2.5, 37.3, 0.6], [-0.7, 38.4, 0.6]);
t('ifriqiya', 'Ifrīqiya', 'almohaden', 'fremd', 'Kalif al-Mansur, bedrängt von den Banu Ghaniya', '', [9.5, 37.0, 0.5], [7.0, 36.9, 0.5]);
t('mallorca', 'Mallorca und die Balearen', 'mallorca', 'fremd', 'die Banu Ghaniya', 'Die letzten Almoraviden halten die Inseln und kapern die Schiffe der Christen.', [2.9, 39.6, 0.45], [1.43, 38.95, 0.3], [4.0, 39.95, 0.3]);

t('esten', 'Esten und Ösel', 'balten', 'fremd', 'heidnische Stämme', 'Die Esten fahren als Seeräuber bis nach Schweden; 1187 haben sie Sigtuna verbrannt.', [23.9, 58.7, 0.6], [22.5, 58.4, 0.45]);
t('wolhynien', 'Fürstentum Wolhynien', 'rus', 'ostkirche', 'Fürst Roman Mstislawitsch', 'Roman wird 1199 auch Halitsch gewinnen und einer der mächtigsten Fürsten der Rus werden.', [24.0, 50.9, 0.6]);
t('halitsch', 'Fürstentum Halitsch', 'rus', 'ostkirche', 'Fürst Wladimir Jaroslawitsch', 'Przemyśl am San ist eine Burg der Rus; um das Land streiten Polen, Ungarn und die Fürsten der Rus.', [22.77, 49.78, 0.5], [24.0, 49.4, 0.6]);
t('kumanen', 'Kumanen', 'kumanen', 'fremd', 'Stammesfürsten der Kumanen', 'Reiternomaden aus der Steppe; sie kämpfen mal für, mal gegen die Bulgaren und Ungarn.', [23.9, 44.5, 0.6]);
t('kefalonia', 'Kephalonia und Zakynthos', 'sizilien', 'weltlich', 'Admiral Margarit von Brindisi', 'Der Admiral des Königs von Sizilien hält die Inseln als Pfalzgraf. Ende 1194 lässt ihn der Kaiser gefangen nehmen und blenden.', [20.6, 38.25, 0.4], [20.85, 37.78, 0.3]);
t('perugia', 'Perugia', 'reich', 'stadt', 'Kommune Perugia', 'Heinrich VI. hat der Stadt 1186 ihre Freiheiten verbrieft; der Papst sieht sie als seine an.', [12.39, 43.11, 0.25]);
t('albarracin', 'Herrschaft Albarracín', 'navarra', 'weltlich', 'Fernando Ruiz de Azagra', 'Die Herren von Albarracín nennen sich „Vasallen der heiligen Maria“ und gehorchen keinem König.', [-1.44, 40.41, 0.3]);

export const GEBIETE = G;

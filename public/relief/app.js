/* Crues 22 · Simulation des inondations (three.js r128). Données : voir index.html et /api/relief. */
// Moteur 3D. Sans contexte WebGL (WebGL désactivé, carte graphique ou pilote refusés, navigateur sans GPU), new THREE.WebGLRenderer
// lève une exception : le simulateur affiche alors un message et un lien vers la carte 2D du site.
function noGL(box,why){if(!box||box.classList.contains('nogl'))return;box.classList.add('nogl');
  const d=document.createElement('div');d.className='nogl-msg';d.setAttribute('role','status');
  d.innerHTML=`<b>La 3D n'est pas disponible dans ce navigateur.</b><span>${why}</span><a class="btn" href="/">Voir la carte 2D</a>`;box.appendChild(d)}
function mkGL(box){
  try{if(typeof THREE==='undefined'||!THREE.OrbitControls)throw new Error('three.js non chargé');
    const r=new THREE.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,2));box.prepend(r.domElement);return r}
  catch(e){console.warn('Relief 3D indisponible :',e&&e.message||e);
    noGL(box,typeof THREE==='undefined'?'La bibliothèque 3D n\'a pas pu être chargée (connexion ou blocage du réseau).':'WebGL est désactivé ou refusé par la carte graphique de cet appareil.');return null}}
// Sans three.js, rien de la page ne peut être construit : message dans les deux vues, puis arrêt.
if(typeof THREE==='undefined'||!THREE.OrbitControls){mkGL(document.getElementById('jmap'));document.getElementById('jugon').classList.add('nogl');
  const st=document.getElementById('stamp');if(st)st.textContent='';throw new Error('three.js non chargé')}
const ST=[{"code":"J520521001","nom":"Kerien [Moulin de Camel]","cours":"Moulin Estolet","tr":"BT5","lat":48.387442,"lon":-3.244292,"s":[1.117,1.19,1.22],"h":0.347,"t":0,"at":"11:20","hist":[["19/07/2007",1.22],["28/02/2010 — Xynthia",1.19],["02/01/2024",1.117]],"tl":"stable","sl":["02/01/2024","28/02/2010 — Xynthia","19/07/2007"]},{"code":"J520211001","nom":"Kerien [Kerlouët]","cours":"Blavet","tr":"BT5","lat":48.391519,"lon":-3.250834,"s":[0.72,0.78,0.82],"h":0.149,"t":-0.1,"at":"12:00","hist":[["26/01/1995",0.82],["12/12/2000",0.78],["28/02/2010 — Xynthia",0.72]],"tl":"stable","sl":["28/02/2010 — Xynthia","12/12/2000","26/01/1995"]},{"code":"J203401001","nom":"Plouguiel [Kerallio]","cours":"Guindy","tr":"BT13","lat":48.782555,"lon":-3.256646,"s":[1.2,1.29,1.33],"h":0.312,"t":-0.2,"at":"11:45","hist":[["26/01/1995",1.33],["28/12/1999 et du 09/02/2001",1.29],["01/03/2010 — Xynthia",1.2]],"tl":"stable","sl":["01/03/2010 — Xynthia","28/12/1999 et du 09/02/2001","26/01/1995"]},{"code":"J540212001","nom":"Plélauff [Bon-Repos]","cours":"Blavet","tr":"BT5","lat":48.21266,"lon":-3.130689,"s":[2.13,2.23,2.33],"h":1.309,"t":-0.1,"at":"11:20","hist":[["07/02/2014",2.33],["28/02/2010 — Xynthia",2.23],["19/02/2026",2.13]],"tl":"stable","sl":["19/02/2026","28/02/2010 — Xynthia","07/02/2014"]},{"code":"J100452001","nom":"Pleslin-Trigavou [Vieux Moulin]","cours":"Frémur","tr":"BT15","lat":48.550659,"lon":-2.074754,"s":[1.22,1.49,1.92],"h":0.264,"t":-0.4,"at":"11:15","hist":[["25/05/2010",1.92],["28/02/2010 — Xynthia",1.49],["12/02/2026",1.22]],"tl":"stable","sl":["12/02/2026","28/02/2010 — Xynthia","25/05/2010"]},{"code":"J140531001","nom":"Plédran [Magenta]","cours":"Urne","tr":"BT14","lat":48.466786,"lon":-2.751962,"s":[1.46,1.57,1.66],"h":0.203,"t":0.3,"at":"11:45","hist":[["03/10/2020",1.66],["28/12/1999 — Martin",1.57],["21/01 et 14/02/2026",1.46]],"tl":"stable","sl":["21/01 et 14/02/2026","28/12/1999 — Martin","03/10/2020"]},{"code":"J521212001","nom":"Lanrivain [Pont D 87]","cours":"Blavet aval Kerné-Uhel","tr":"BT5","lat":48.342317,"lon":-3.248554,"s":[1.48,1.76,1.8],"h":0.239,"t":-0.1,"at":"11:20","hist":[["13/12/2000",1.8],["28/02/2010 — Xynthia",1.76],["02/01/2024",1.48]],"tl":"stable","sl":["02/01/2024","28/02/2010 — Xynthia","13/12/2000"]},{"code":"J161401002","nom":"Binic [Saint Gilles]","cours":"Ic","tr":null,"lat":48.601097,"lon":-2.852455,"s":[1.84,1.92,2.16],"h":0.342,"t":0,"at":"11:45","hist":[["03/10/2020",2.16],["28/02/2010 — Xynthia",1.92],["19/02/2026",1.84]],"tl":"stable","sl":["19/02/2026","28/02/2010 — Xynthia","03/10/2020"]},{"code":"J800231002","nom":"St-Martin-des-Prés","cours":"Oust","tr":"BT7","lat":48.321917,"lon":-2.965181,"s":[1.27,1.6,1.61],"h":0.17,"t":0,"at":"11:10","hist":[["01/05/2001",1.61],["11/02/1988",1.6],["27/01/2025",1.27]],"tl":"stable","sl":["27/01/2025","11/02/1988","01/05/2001"]},{"code":"J522401002","nom":"Ste-Tréphine [Trozulon]","cours":"Sulon","tr":"BT5","lat":48.255921,"lon":-3.152622,"s":[1.53,1.53,1.67],"h":0.15,"t":-0.1,"at":"11:20","hist":[["19/02/2026",1.67],["29/12/2020",1.53],["31/12/2022",1.53]],"tl":"stable","sl":["31/12/2022","29/12/2020","19/02/2026"]},{"code":"J111401001","nom":"Mégrit [Pont D 19]","cours":"Rosette","tr":"BT15","lat":48.364962,"lon":-2.248394,"s":[1.46,1.6,1.72],"h":0.222,"t":-0.1,"at":"11:05","hist":[["07/02/2014",1.72],["28/02/2010 — Xynthia",1.6],["12/02/2026",1.46]],"tl":"stable","sl":["12/02/2026","28/02/2010 — Xynthia","07/02/2014"]},{"code":"J151301001","nom":"St-Julien [La Saudraie]","cours":"Gouët","tr":"BT14","lat":48.446553,"lon":-2.833334,"s":[1.95,2.18,2.24],"h":0.329,"t":-0.2,"at":"11:45","hist":[["06/02/2014 et du 28/02/2010 — Xynthia",2.24],["01/05/2001",2.18],["19/02/2026",1.95]],"tl":"stable","sl":["19/02/2026","01/05/2001","06/02/2014 et du 28/02/2010 — Xynthia"]},{"code":"J171171001","nom":"St-Péver [Pont Locminé]","cours":"Trieux","tr":"BT14","lat":48.483218,"lon":-3.114503,"s":[1.74,2.14,2.22],"h":0.264,"t":-0.1,"at":"11:45","hist":[["28/02/2010 — Xynthia",2.22],["26/01/1995",2.14],["19/02/2026",1.74]],"tl":"stable","sl":["19/02/2026","26/01/1995","28/02/2010 — Xynthia"]},{"code":"J223301001","nom":"Belle-Isle-en-Terre","cours":"Léguer","tr":"BT13","lat":48.547094,"lon":-3.398424,"s":[2.18,2.45,2.95],"h":0.365,"t":-0.2,"at":"11:45","hist":[["12/12/2000",2.95],["24/12/2013",2.45],["28/02/2010 — Xynthia",2.18]],"tl":"stable","sl":["28/02/2010 — Xynthia","24/12/2013","12/12/2000"]},{"code":"J180301001","nom":"Boqueho [Moulin Neuf]","cours":"Leff","tr":"BT14","lat":48.481872,"lon":-2.951262,"s":[1.75,1.86,1.88],"h":0.094,"t":0,"at":"11:45","hist":[["28/02/2010 — Xynthia",1.88],["01/05/2001",1.86],["19/02/2026",1.75]],"tl":"stable","sl":["19/02/2026","01/05/2001","28/02/2010 — Xynthia"]},{"code":"J181301001","nom":"Quemper-Guézennec [Rivoallan]","cours":"Leff","tr":"BT14","lat":48.705903,"lon":-3.068189,"s":[1.866,2.26,2.61],"h":0.335,"t":0.1,"at":"11:45","hist":[["28/02/2010 — Xynthia",2.61],["10/01/1982",2.26],["18/01/2024",1.866]],"tl":"stable","sl":["18/01/2024","10/01/1982","28/02/2010 — Xynthia"]},{"code":"J223302001","nom":"Pluzunet [Pont Coat Dunois]","cours":"Léguer","tr":"BT13","lat":48.63578,"lon":-3.414355,"s":[2.57,2.71,2.89],"h":0.415,"t":-0.1,"at":"11:00","hist":[["13/12/2000",2.89],["24/12/2013",2.71],["28/02/2010 — Xynthia",2.57]],"tl":"stable","sl":["28/02/2010 — Xynthia","24/12/2013","13/12/2000"]},{"code":"J132401001","nom":"Coëtmieux [La Rue]","cours":"Evron","tr":"BT15","lat":48.490325,"lon":-2.606063,"s":[2.01,2.27,2.66],"h":0.244,"t":-0.1,"at":"11:10","hist":[["28/02/2010 — Xynthia",2.66],["12/02/1988",2.27],["18/01/2024",2.01]],"tl":"stable","sl":["18/01/2024","12/02/1988","28/02/2010 — Xynthia"]},{"code":"J172172001","nom":"St-Clet [Chateaulin]","cours":"Trieux","tr":"BT14","lat":48.690103,"lon":-3.167077,"s":[2.007,2.25,2.5],"h":0.244,"t":-0.2,"at":"11:45","hist":[["28/02/2010 — Xynthia",2.5],["13/12/2000",2.25],["18/01/2024",2.007]],"tl":"stable","sl":["18/01/2024","13/12/2000","28/02/2010 — Xynthia"]},{"code":"J110301001","nom":"Jugon-les-Lacs [Bois Léard]","cours":"Arguenon","tr":"BT15","lat":48.402669,"lon":-2.333372,"s":[null,2.12,2.17],"h":0.118,"t":-0.2,"at":"11:40","hist":[["28/02/2010 — Xynthia",2.17],["06/01/2001",2.12]],"tl":"stable","sl":[null,"06/01/2001","28/02/2010 — Xynthia"]},{"code":"J813301001","nom":"Plémet [St-Sauveur-le-Haut]","cours":"Lié","tr":"BT7","lat":48.201986,"lon":-2.622115,"s":[2.34,2.42,2.43],"h":0.337,"t":-0.1,"at":"11:10","hist":[["12/02/1988 et du 04/10/2020",2.43],["08/02/2026",2.42],["05/01/2001",2.34]],"tl":"stable","sl":["05/01/2001","08/02/2026","12/02/1988 et du 04/10/2020"]},{"code":"J061161001","nom":"St-Jouan-de-l'Isle [Pont Rimbert]","cours":"Rance","tr":"BT15","lat":48.254107,"lon":-2.167618,"s":[1.98,2.44,2.6],"h":0.312,"t":-0.2,"at":"11:05","hist":[["28/02/2010 — Xynthia",2.6],["16/01/2008",2.44],["12/02/2026",1.98]],"tl":"stable","sl":["12/02/2026","16/01/2008","28/02/2010 — Xynthia"]},{"code":"J371301001","nom":"Trébrivan [Le Nezert]","cours":"Hyère","tr":"BT2","lat":48.321005,"lon":-3.510224,"s":[2.56,2.61,2.87],"h":0.427,"t":-0.1,"at":"11:50","hist":[["13/12/2000",2.87],["26/01/1995 et du 28/12/1999 — Martin",2.61],["02/01/2024",2.56]],"tl":"stable","sl":["02/01/2024","26/01/1995 et du 28/12/1999 — Martin","13/12/2000"]},{"code":"J110581001","nom":"Plénée-Jugon [La Salle ès Pies]","cours":"Quiloury","tr":"BT15","lat":48.371178,"lon":-2.383216,"s":[2.02,2.04,2.06],"h":0.152,"t":-0.1,"at":"11:05","hist":[["28/02/2010 — Xynthia",2.06],["05/01/2001",2.04],["18/01/2024",2.02]],"tl":"stable","sl":["18/01/2024","05/01/2001","28/02/2010 — Xynthia"]},{"code":"J802231003","nom":"Hémonstoir [Pont D 69]","cours":"Oust","tr":"BT7","lat":48.158519,"lon":-2.816776,"s":[2.52,2.54,2.54],"h":0.293,"t":0,"at":"11:10","hist":[["02/01/2014",2.54],["27/01/2026",2.54],["28/02/2010 — Xynthia",2.52]],"tl":"stable","sl":["28/02/2010 — Xynthia","27/01/2026","02/01/2014"]},{"code":"J131301001","nom":"Andel [Le Quingueret]","cours":"Gouessant","tr":"BT15","lat":48.484562,"lon":-2.567963,"s":[2.591,2.94,3.43],"h":0.231,"t":-0.2,"at":"11:05","hist":[["28/02/2010 — Xynthia",3.43],["28/12/1999 — Martin",2.94],["18/01/2024",2.591],["12/02/2026",2.29]],"tl":"stable","sl":["18/01/2024","28/12/1999 — Martin","28/02/2010 — Xynthia"]},{"code":"J202301001","nom":"Mantallot [Kerbrido]","cours":"Jaudy","tr":"BT13","lat":48.713855,"lon":-3.270272,"s":[3.08,3.21,3.25],"h":0.214,"t":-0.1,"at":"11:45","hist":[["28/02/2010 — Xynthia",3.25],["11/12/2017",3.21],["03/10/2020",3.08]],"tl":"stable","sl":["03/10/2020","11/12/2017","28/02/2010 — Xynthia"]}];
const CAT0="2026-11-21";
const dtLoc=iso=>{const d=new Date(iso);return isNaN(d)?iso:d.toLocaleString('fr-FR',{timeZone:'Europe/Paris',weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).replace(':','h')};
// Relevé : lu en direct sur /api/relief par index.html (window.__REL), qui charge ce script sans attendre la réponse. Le relief s'affiche tout de suite ; le relevé reçu est appliqué par setReleve(), puis chaque relevé plus récent. La valeur écrite ci-dessous n'est qu'un relevé de secours, affiché comme tel tant qu'aucun relevé n'est arrivé ou si l'API ne répond pas.
const RELEVE_SECOURS={"date":"28/11/2026","heure":"07h41","t":"2026-11-28T06:41:42Z","bulletin":"27/11 15h55","vig":{"n":0,"lib":"Vert","nt":6,"hors_vert":[]},"mes":"entre 06h45 et 07h20","apic":{"n":0,"nf":0,"ech":"28/11 à 07h30"},"h":{"J520521001":[0.346,0.1,"stable","07h20","2026-11-28T06:20:00Z"],"J520211001":[0.139,0,"stable","07h00","2026-11-28T06:00:00Z"],"J203401001":[0.322,-0.1,"stable","06h50","2026-11-28T05:50:00Z"],"J540212001":[1.286,0.1,"stable","07h20","2026-11-28T06:20:00Z"],"J100452001":[0.22,0,"stable","07h15","2026-11-28T06:15:00Z"],"J140531001":[0.193,0,"stable","06h45","2026-11-28T05:45:00Z"],"J521212001":[0.239,-0.1,"stable","07h20","2026-11-28T06:20:00Z"],"J161401002":[0.343,0,"stable","06h45","2026-11-28T05:45:00Z"],"J800231002":[0.17,0,"stable","07h10","2026-11-28T06:10:00Z"],"J522401002":[0.127,0,"stable","25/11 22h20","2026-11-25T21:20:00Z"],"J111401001":[0.177,0,"stable","07h05","2026-11-28T06:05:00Z"],"J151301001":[0.304,0,"stable","07h00","2026-11-28T06:00:00Z"],"J171171001":[0.246,0,"stable","06h45","2026-11-28T05:45:00Z"],"J223301001":[0.35,0,"stable","07h00","2026-11-28T06:00:00Z"],"J180301001":[0.09,0,"stable","06h45","2026-11-28T05:45:00Z"],"J181301001":[0.302,0,"stable","06h45","2026-11-28T05:45:00Z"],"J223302001":[0.406,-0.1,"stable","07h00","2026-11-28T06:00:00Z"],"J132401001":[0.22,0,"stable","07h10","2026-11-28T06:10:00Z"],"J172172001":[0.226,0,"stable","06h45","2026-11-28T05:45:00Z"],"J110301001":[0.093,-0.1,"stable","07h10","2026-11-28T06:10:00Z"],"J813301001":[0.321,0.1,"stable","07h10","2026-11-28T06:10:00Z"],"J061161001":[0.273,0,"stable","07h05","2026-11-28T06:05:00Z"],"J371301001":[0.349,0,"stable","06h50","2026-11-28T05:50:00Z"],"J110581001":[0.139,0,"stable","07h05","2026-11-28T06:05:00Z"],"J802231003":[0.274,0,"stable","07h10","2026-11-28T06:10:00Z"],"J131301001":[0.204,-0.2,"stable","07h05","2026-11-28T06:05:00Z"],"J202301001":[0.21,-0.2,"stable","07h15","2026-11-28T06:15:00Z"]},"hist":{"t0":"2026-11-26T06:00:00Z","h":{"J520521001":[0.347,0.347,0.347,0.346,0.346,0.346,0.345,0.346,0.345,0.345,0.345,0.344,0.344,0.344,0.344,0.343,0.342,0.343,0.342,0.342,0.342,0.341,0.341,0.341,0.34,0.34,0.341,0.341,0.34,0.341,0.341,0.341,0.342,0.342,0.342,0.342,0.342,0.342,0.343,0.344,0.344,0.344,0.344,0.344,0.344,0.345,0.345,0.345,0.345],"J520211001":[0.144,0.144,0.144,0.144,0.144,0.144,0.144,0.143,0.143,0.143,0.142,0.142,0.142,0.142,0.142,0.142,0.141,0.141,0.141,0.14,0.14,0.14,0.139,0.139,0.138,0.138,0.138,0.138,0.137,0.138,0.137,0.137,0.137,0.137,0.138,0.138,0.138,0.138,0.139,0.138,0.139,0.139,0.139,0.139,0.14,0.139,0.139,0.139,0.139],"J203401001":[0.373,0.373,0.367,0.362,0.355,0.351,0.348,0.344,0.342,0.341,0.34,0.342,0.339,0.341,0.34,0.337,0.333,0.334,0.335,0.335,0.33,0.331,0.33,0.33,0.328,0.328,0.327,0.327,0.327,0.326,0.324,0.322,0.321,0.323,0.323,0.321,0.324,0.325,0.325,0.323,0.325,0.324,0.324,0.323,0.324,0.324,0.325,0.325,0.322],"J540212001":[1.291,1.291,1.291,1.291,1.291,1.29,1.29,1.29,1.289,1.289,1.288,1.288,1.288,1.288,1.287,1.287,1.287,1.287,1.287,1.287,1.285,1.285,1.286,1.285,1.284,1.284,1.284,1.284,1.285,1.285,1.285,1.284,1.284,1.284,1.283,1.283,1.284,1.283,1.284,1.284,1.284,1.284,1.284,1.285,1.285,1.284,1.285,1.285,1.286],"J100452001":[0.225,0.225,0.224,0.223,0.223,0.223,0.222,0.222,0.221,0.221,0.22,0.22,0.219,0.219,0.218,0.218,0.216,0.216,0.216,0.215,0.215,0.214,0.212,0.212,0.212,0.212,0.211,0.211,0.211,0.21,0.209,0.208,0.207,0.206,0.208,0.212,0.211,0.213,0.212,0.213,0.213,0.213,0.214,0.218,0.221,0.221,0.221,0.22,0.22],"J140531001":[0.213,0.213,0.204,0.204,0.206,0.199,0.193,0.204,0.201,0.201,0.201,0.197,0.198,0.198,0.194,0.197,0.196,0.193,0.197,0.194,0.191,0.194,0.192,0.195,0.193,0.192,0.192,0.192,0.191,0.187,0.189,0.188,0.19,0.19,0.19,0.191,0.188,0.19,0.193,0.197,0.187,0.199,0.197,0.197,0.196,0.193,0.195,0.193,0.193],"J521212001":[0.244,0.244,0.244,0.241,0.241,0.242,0.242,0.242,0.241,0.239,0.238,0.239,0.237,0.237,0.238,0.238,0.238,0.237,0.239,0.241,0.242,0.242,0.241,0.239,0.239,0.24,0.241,0.242,0.241,0.24,0.238,0.238,0.241,0.241,0.239,0.239,0.238,0.238,0.239,0.241,0.24,0.238,0.238,0.239,0.24,0.241,0.24,0.239,0.237],"J161401002":[0.352,0.352,0.352,0.352,0.352,0.351,0.35,0.349,0.349,0.348,0.348,0.347,0.346,0.346,0.345,0.345,0.345,0.345,0.344,0.343,0.343,0.343,0.343,0.343,0.341,0.341,0.341,0.341,0.341,0.341,0.341,0.341,0.341,0.341,0.341,0.343,0.343,0.342,0.342,0.343,0.342,0.343,0.344,0.343,0.343,0.344,0.344,0.344,0.343],"J800231002":[0.165,0.165,0.165,0.165,0.164,0.164,0.163,0.163,0.163,0.163,0.162,0.162,0.161,0.161,0.161,0.161,0.16,0.16,0.16,0.159,0.159,0.159,0.159,0.159,0.158,0.158,0.158,0.158,0.158,0.158,0.159,0.159,0.16,0.16,0.162,0.164,0.166,0.166,0.167,0.168,0.168,0.169,0.169,0.168,0.169,0.17,0.168,0.17,0.17],"J522401002":[null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null],"J111401001":[0.199,0.199,0.199,0.199,0.198,0.197,0.197,0.197,0.196,0.196,0.196,0.196,0.196,0.195,0.194,0.194,0.193,0.191,0.19,0.19,0.188,0.188,0.187,0.186,0.185,0.185,0.184,0.184,0.184,0.184,0.184,0.183,0.183,0.183,0.183,0.183,0.183,0.183,0.183,0.183,0.182,0.18,0.18,0.179,0.178,0.177,0.178,0.178,0.177],"J151301001":[0.314,0.314,0.314,0.31,0.311,0.31,0.308,0.308,0.308,0.308,0.308,0.308,0.308,0.308,0.307,0.306,0.307,0.306,0.304,0.306,0.304,0.303,0.303,0.303,0.302,0.302,0.301,0.3,0.299,0.299,0.298,0.297,0.297,0.298,0.298,0.297,0.3,0.303,0.303,0.304,0.306,0.303,0.304,0.303,0.302,0.302,0.304,0.302,0.304],"J171171001":[0.257,0.257,0.257,0.257,0.256,0.256,0.256,0.256,0.256,0.255,0.255,0.254,0.255,0.253,0.253,0.254,0.253,0.253,0.253,0.251,0.251,0.251,0.251,0.249,0.249,0.249,0.248,0.248,0.247,0.248,0.247,0.247,0.246,0.246,0.244,0.245,0.245,0.246,0.246,0.245,0.245,0.245,0.245,0.245,0.245,0.245,0.246,0.246,0.246],"J223301001":[0.395,0.395,0.395,0.397,0.395,0.394,0.391,0.39,0.389,0.388,0.386,0.385,0.383,0.382,0.379,0.377,0.376,0.374,0.372,0.371,0.37,0.367,0.365,0.364,0.362,0.362,0.361,0.36,0.359,0.357,0.357,0.355,0.355,0.355,0.354,0.354,0.354,0.353,0.352,0.352,0.352,0.354,0.351,0.352,0.351,0.35,0.35,0.352,0.35],"J180301001":[0.097,0.097,0.097,0.097,0.097,0.097,0.096,0.096,0.096,0.096,0.095,0.094,0.094,0.094,0.094,0.094,0.094,0.093,0.093,0.093,0.092,0.092,0.091,0.091,0.091,0.09,0.09,0.089,0.09,0.09,0.091,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09,0.09],"J181301001":[0.32,0.32,0.325,0.325,0.324,0.321,0.317,0.313,0.31,0.308,0.309,0.313,0.317,0.321,0.323,0.322,0.32,0.316,0.312,0.31,0.306,0.303,0.299,0.296,0.294,0.298,0.305,0.312,0.314,0.313,0.311,0.309,0.305,0.303,0.302,0.304,0.305,0.309,0.311,0.312,0.312,0.311,0.309,0.306,0.304,0.302,0.299,0.299,0.302],"J223302001":[0.426,0.426,0.427,0.429,0.43,0.431,0.432,0.432,0.43,0.43,0.43,0.428,0.427,0.426,0.426,0.424,0.423,0.423,0.421,0.42,0.419,0.418,0.417,0.416,0.416,0.415,0.414,0.413,0.413,0.413,0.413,0.413,0.413,0.412,0.411,0.411,0.41,0.409,0.409,0.409,0.408,0.408,0.407,0.408,0.407,0.408,0.408,0.408,0.406],"J132401001":[0.226,0.226,0.225,0.225,0.224,0.224,0.224,0.224,0.225,0.225,0.227,0.227,0.226,0.226,0.227,0.228,0.228,0.228,0.228,0.228,0.228,0.228,0.228,0.227,0.227,0.226,0.225,0.225,0.224,0.224,0.23,0.225,0.226,0.228,0.225,0.224,0.227,0.225,0.225,0.226,0.225,0.224,0.224,0.224,0.223,0.221,0.221,0.22,0.22],"J172172001":[0.237,0.237,0.237,0.236,0.235,0.235,0.235,0.235,0.237,0.237,0.237,0.238,0.237,0.237,0.237,0.236,0.237,0.234,0.234,0.234,0.234,0.234,0.233,0.232,0.231,0.232,0.231,0.231,0.23,0.231,0.23,0.228,0.228,0.227,0.228,0.23,0.234,0.234,0.233,0.232,0.23,0.231,0.23,0.229,0.227,0.227,0.227,0.227,0.226],"J110301001":[0.098,0.098,0.098,0.097,0.096,0.096,0.096,0.096,0.096,0.095,0.096,0.095,0.096,0.095,0.094,0.095,0.095,0.094,0.095,0.094,0.093,0.093,0.093,0.092,0.092,0.092,0.092,0.091,0.091,0.091,0.091,0.091,0.091,0.092,0.091,0.091,0.092,0.092,0.093,0.094,0.095,0.096,0.097,0.098,0.097,0.096,0.095,0.095,0.093],"J813301001":[0.316,0.316,0.318,0.315,0.315,0.315,0.316,0.315,0.315,0.315,0.315,0.316,0.316,0.315,0.313,0.314,0.313,0.313,0.313,0.313,0.313,0.313,0.313,0.313,0.311,0.311,0.311,0.31,0.309,0.31,0.308,0.307,0.312,0.31,0.31,0.311,0.311,0.312,0.313,0.313,0.314,0.315,0.316,0.318,0.318,0.318,0.32,0.32,0.321],"J061161001":[0.288,0.288,0.287,0.287,0.286,0.286,0.284,0.284,0.283,0.282,0.283,0.283,0.281,0.281,0.281,0.28,0.279,0.279,0.279,0.278,0.279,0.278,0.278,0.276,0.276,0.275,0.275,0.275,0.274,0.273,0.273,0.273,0.273,0.273,0.272,0.272,0.272,0.272,0.272,0.272,0.273,0.274,0.274,0.274,0.273,0.273,0.273,0.273,0.273],"J371301001":[0.378,0.378,0.376,0.376,0.374,0.374,0.374,0.373,0.376,0.375,0.375,0.374,0.375,0.373,0.37,0.369,0.365,0.364,0.361,0.359,0.358,0.354,0.353,0.351,0.35,0.346,0.344,0.342,0.345,0.344,0.342,0.341,0.34,0.338,0.34,0.341,0.34,0.342,0.344,0.345,0.345,0.347,0.347,0.346,0.347,0.347,0.349,0.35,0.349],"J110581001":[0.141,0.141,0.14,0.14,0.14,0.139,0.14,0.139,0.139,0.139,0.139,0.139,0.14,0.14,0.139,0.138,0.138,0.137,0.137,0.137,0.137,0.136,0.136,0.136,0.137,0.136,0.136,0.135,0.136,0.135,0.136,0.136,0.137,0.137,0.138,0.138,0.138,0.138,0.138,0.139,0.139,0.138,0.138,0.139,0.138,0.139,0.139,0.139,0.139],"J802231003":[0.279,0.279,0.278,0.278,0.277,0.276,0.277,0.276,0.276,0.275,0.275,0.274,0.274,0.274,0.273,0.272,0.272,0.272,0.272,0.271,0.271,0.27,0.27,0.27,0.27,0.27,0.27,0.27,0.269,0.27,0.27,0.269,0.271,0.271,0.271,0.272,0.276,0.279,0.281,0.279,0.277,0.276,0.275,0.275,0.274,0.275,0.275,0.274,0.274],"J131301001":[0.198,0.198,0.196,0.195,0.194,0.194,0.195,0.197,0.198,0.198,0.198,0.197,0.195,0.194,0.193,0.194,0.195,0.198,0.198,0.198,0.198,0.197,0.195,0.194,0.192,0.19,0.19,0.189,0.189,0.189,0.19,0.19,0.19,0.19,0.194,0.211,0.219,0.22,0.219,0.217,0.215,0.213,0.21,0.21,0.21,0.211,0.209,0.207,0.204],"J202301001":[0.241,0.241,0.248,0.25,0.251,0.251,0.252,0.251,0.248,0.244,0.242,0.244,0.243,0.238,0.236,0.237,0.236,0.235,0.234,0.233,0.233,0.228,0.226,0.222,0.219,0.22,0.217,0.216,0.218,0.219,0.22,0.22,0.222,0.221,0.219,0.217,0.212,0.212,0.212,0.211,0.211,0.21,0.212,0.216,0.217,0.218,0.216,0.213,0.211]}},"pv":{"consulte":"28/11/2026 à 07h41","st":{"J110301001":{"prod":null,"c":"","p":[]},"J111401001":{"prod":null,"c":"","p":[]},"J131301001":{"prod":null,"c":"","p":[]},"J151301001":{"prod":null,"c":"","p":[]},"J171171001":{"prod":null,"c":"","p":[]},"J180301001":{"prod":null,"c":"","p":[]},"J202301001":{"prod":null,"c":"","p":[]},"J203401001":{"prod":null,"c":"","p":[]},"J223301001":{"prod":null,"c":"","p":[]},"J223302001":{"prod":null,"c":"","p":[]},"J540212001":{"prod":null,"c":"","p":[]}}}};
let RELEVE,LIVE=false,SNAP;
// La mesure datée et le repère statique du site ont des usages distincts.
ST.forEach(s=>{s.h0=[s.h,s.t,s.tl,s.at]});
const recentStation=s=>LIVE&&s.inReleve&&Date.now()-s.measureTime<=2*3.6e6
  &&s.measureTime<=Date.now();
function setReleve(d){
  RELEVE=d||JSON.parse(JSON.stringify(RELEVE_SECOURS));
  LIVE=!!(d&&d.live);
  // Relevé de secours : la vigilance et les alertes ne s'affichent pas, faute de lecture du jour.
  if(!LIVE){RELEVE.vig={n:null,lib:'Non lue',nt:0,hors_vert:[]};RELEVE.apic={n:null,nf:null,ech:''}}
  SNAP={date:RELEVE.date,heure:RELEVE.heure,bulletin:RELEVE.bulletin};
  ST.forEach(s=>{
    const m=RELEVE.h?.[s.code],t=m?.[4]?Date.parse(m[4]):NaN;
    s.inReleve=Number.isFinite(t)&&Number.isFinite(m[0])&&!(t<s.measureTime);
    if(s.inReleve){[s.h,s.t,s.tl,s.at]=m;s.measureTime=t}
    else if(!Number.isFinite(s.measureTime))[s.h,s.t,s.tl,s.at]=s.h0;
  });
}
setReleve(window.__REL&&window.__REL.d||null);
const fr=(x,d=2)=>x.toFixed(d).replace('.',',').replace('-','−');
const css=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

// Repères : les trois plus hautes crues de référence publiées par le SPC Vilaine et côtiers bretons dans Hydroportail,
// lues dans le catalogue public du MCP Crues 22 (/stations.json). s1 est absent (null) quand la station a moins de trois crues de référence.
// La copie intégrée ci-dessus sert de secours ; le catalogue du connecteur est relu au chargement.
let CATD=CAT0;
const lbl=e=>String(e||'').replace(/^crues? (du|des) /i,'').replace(/\s+-\s+tempête\s+/i,' — ');
const bas=s=>s.s[0]!=null?s.s[0]:s.s[1];
const basN=s=>s.s[0]!=null?'crue basse':'crue médiane';
const trTxt=s=>s.tr?'tronçon '+s.tr:'aucun tronçon Vigicrues';
function prep(s){s.rec=s.hist.reduce((a,e)=>e[1]>a[1]?e:a,['',-1]);const v=s.s.filter(x=>x!=null);s.max=Math.max(s.rec[1],...v);s.top=Math.max(s.max,...v)*1.12}
ST.forEach(prep);
function applyCatalogue(c){
  const by={};(c.stations||[]).forEach(x=>by[x.code]=x);let n=0;
  ST.forEach(s=>{const x=by[s.code];if(!x||!x.seuils_m||!Array.isArray(x.crues_reference)||!x.crues_reference.length)return;
    const m=x.seuils_m,sv=x.seuils||{};s.s=[m.s1,m.s2,m.s3].map(v=>typeof v==='number'?v:null);
    if(s.s[1]==null||s.s[2]==null)return;
    s.sl=['s1','s2','s3'].map(k=>sv[k]?lbl(sv[k].evenement):null);
    s.hist=x.crues_reference.slice().sort((a,b)=>b.hauteur_m-a.hauteur_m).map(r=>[lbl(r.evenement),r.hauteur_m]);
    s.tr=x.troncon||null;prep(s);n++});
  if(n&&c.releve_le)CATD=c.releve_le;return n;
}

const level=(s,h)=>h>=s.s[2]?3:h>=s.s[1]?2:(s.s[0]!=null&&h>=s.s[0])?1:(h>=bas(s)-0.2?0.5:0);
const levelTxt=l=>l===3?"au-dessus de la crue haute":l===2?"au-dessus de la crue médiane":l===1?"au-dessus de la crue basse":l===0.5?"à moins de 20 cm du premier repère":"sous le premier repère";
const levelCol=l=>l>=3?'--s3':l>=2?'--s2':l>=1?'--s1':l>0?'--s1':'--ok';

// Secteurs des 11 PPR inondation des Côtes-d'Armor : 9 PPRi publiés sur GéoBretagne, 2 PPR submersion marine
// publiés sur Géo-IDE (Perros-Guirec ; Erquy et Pléneuf-Val-André, scripts/relief-ppr.py).
const PPRI=[{"code":"PPRI_GUINGAMP","nom":"PPRi de Guingamp","court":"PPRi Guingamp","phen":"debordement","cours":"Trieux","lon":-3.15319,"lat":48.55895,"ha":49.8,"bat":622,"communes":["Guingamp","Grâces"]},{"code":"PPRI_PONTRIEUX","nom":"PPRi de Pontrieux","court":"PPRi Pontrieux","phen":"debordement","cours":"Trieux","lon":-3.16012,"lat":48.69645,"ha":19.5,"bat":185,"communes":["Pontrieux","Saint-Clet"]},{"code":"PPRI_PAIMPOL","nom":"PPRi de Paimpol","court":"PPRi Paimpol","phen":"debordement","cours":"Quinic et Traou","lon":-3.04743,"lat":48.77715,"ha":86.3,"bat":677,"communes":["Paimpol","Ploubazlanec","Plourivo"]},{"code":"PPRI_BELLEISLE","nom":"PPRi de Belle-Isle-en-Terre","court":"PPRi Belle-Isle","phen":"debordement","cours":"Léguer et Guic","lon":-3.36868,"lat":48.53095,"ha":118.4,"bat":155,"communes":["Belle-Isle-en-Terre","Plounévez-Moëdec","Louargat","Trégrom","Plougonver"]},{"code":"PPRI_GOUAREC","nom":"PPRi de Gouarec","court":"PPRi Gouarec","phen":"debordement","cours":"Blavet","lon":-3.18054,"lat":48.2404,"ha":86.3,"bat":230,"communes":["Gouarec","Bon Repos sur Blavet","Sainte-Tréphine","Plélauff"]},{"code":"PPRI_JUGON","nom":"PPRi de Jugon-les-Lacs","court":"PPRi Jugon","phen":"debordement","cours":"Arguenon et Rosette","lon":-2.32145,"lat":48.40915,"ha":67.0,"bat":262,"communes":["Jugon-les-Lacs"]},{"code":"PPRI_PLANCOET","nom":"PPRi de Plancoët–Saint-Lormel","court":"PPRi Plancoët","phen":"debordement","cours":"Arguenon","lon":-2.21988,"lat":48.5424,"ha":126.4,"bat":262,"communes":["Plancoët","Saint-Lormel"]},{"code":"PPRI_GOUESSANT","nom":"PPRi du Gouessant","court":"PPRi Gouessant","phen":"debordement","cours":"Gouessant","lon":-2.58497,"lat":48.4972,"ha":459.6,"bat":711,"communes":["Lamballe-Armor","Andel","Coëtmieux","Hillion","Noyal","Plestan","Landéhen","Saint-Trimoël"]},{"code":"PPRI_BAIESB","nom":"PPRL‑i de la baie de Saint-Brieuc","court":"PPRL‑i baie de Saint-Brieuc","phen":"submersion","cours":"Littoral","lon":-2.67463,"lat":48.48785,"ha":290.3,"bat":1592,"communes":["Hillion","Yffiniac","Plérin","Langueux","Saint-Brieuc","Ploufragan","Trémuson","La Méaugon"]},{"code":"PPRI_PERROS","nom":"PPRi-sm de Perros-Guirec","court":"PPR Perros-Guirec","phen":"submersion","cours":"Littoral et Ruisseau de Kerduel","lon":-3.45731,"lat":48.81733,"ha":67.0,"bat":244,"communes":["Perros-Guirec","Saint-Quay-Perros","Louannec"]},{"code":"PPRI_ERQUY","nom":"PPRi-sm d’Erquy et Pléneuf-Val-André","court":"PPR Erquy–Pléneuf","phen":"submersion","cours":"Littoral, l'Islet et la Flora","lon":-2.49247,"lat":48.6152,"ha":625.5,"bat":749,"communes":["Erquy","Pléneuf-Val-André","Plurien","La Bouillie","Saint-Alban","Fréhel"]}];

/* ---------- interface ---------- */
const $=id=>document.getElementById(id);
const fd=d=>d.split('-').reverse().join('/');
// Deux premières lignes : état de la lecture en direct (chacune tient sur une ligne d'écran de téléphone). Lecture en cours et mise à jour d'un relevé ancien s'affichent ici,
// dans un bloc de hauteur fixe, et non dans le bandeau : un bandeau qui apparaît puis disparaît décale toute la page.
function stampHead(){const st=window.__REL&&window.__REL.state;
  if(st==='attente')return `<b>Lecture des mesures en direct…</b><br><b style="color:var(--s3)">En attendant : secours du ${SNAP.date} ${SNAP.heure}</b>`;
  const l2=`<br>Mesures Hub'Eau ${RELEVE.mes}`;
  if(!LIVE)return `<b style="color:var(--s3)">Relevé de secours du ${SNAP.date} à ${SNAP.heure}</b>`+l2;
  if(st==='maj')return `Relevé du ${SNAP.date} à ${SNAP.heure} · <b>mise à jour…</b>`+l2;
  return `Lu le ${SNAP.date} à ${SNAP.heure}${window.__REL&&window.__REL.next?`, relecture à ${hhmm(window.__REL.next)}`:''}`+l2}
// Heure de Paris « 07h26 », comme celle du relevé.
function hhmm(t){return new Intl.DateTimeFormat('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}).format(new Date(t)).replace(':','h')}
// Lignes de 45 caractères au plus (écran de 360 px). 3e ligne, dans la hauteur réservée : relevé incomplet,
// dit ici plutôt que par un bandeau qui décalerait la page à l'arrivée des mesures ; le détail est dans la notice.
// Stations en retard nommées ; une source muette (prévisions, marée, connecteur) n'est pas une mesure manquante.
function manque(rq){const r=RELEVE.retards;if(!r)return 'Relevé incomplet : voir le détail';
  const n=rq.length-r.length;
  if(n>0)return r.length?`Relevé incomplet : ${rq.length} points à voir`:`Relevé incomplet : ${n} source${n>1?'s':''} non lue${n>1?'s':''}`;
  const un=r.length===1&&r[0].depuis?`${r[0].nom} : pas de mesure depuis ${r[0].depuis}`:'';
  return un&&un.length<=45?un:`${r.length} station${r.length>1?'s':''} sans mesure récente`}
// Prévisions publiées et date du catalogue des repères : dans la notice (rubrique « Données »).
const escS=v=>String(v).replace(/[&"<>]/g,c=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'})[c]);
function stamp(){const rq=LIVE&&window.__REL&&window.__REL.state!=='attente'&&RELEVE.remarques&&RELEVE.remarques.length>0?RELEVE.remarques:null;
  $('stamp').innerHTML=stampHead()
    +(rq?`<br><button type="button" class="lnk" data-notice="n-donnees" aria-haspopup="dialog">${escS(manque(rq))}</button>`:'');
  const nd=$('nData');if(!nd)return;
  nd.innerHTML=`<b>Relevé affiché</b> : ${LIVE?`lu le ${SNAP.date} à ${SNAP.heure}`:`relevé de secours du ${SNAP.date} à ${SNAP.heure}`}, mesures Hub'Eau ${escS(RELEVE.mes||'')}.`
    +`<br><b>Repères de crue</b> : catalogue du ${fd(CATD)}.`
    +(rq?`<br><b>Relevé incomplet</b> :<ul class="lim">${rq.map(r=>`<li>${escS(r)}</li>`).join('')}</ul>${RELEVE.retards&&RELEVE.retards.length?"Une station transmet parfois en retard ou tombe en panne : le site garde sa dernière hauteur, avec son heure, et la remplace dès que Hub'Eau en publie une nouvelle.":''}`:'')}
stamp();

fetch('https://crues22-mcp-git.vercel.app/stations.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(c=>{
  if(!c||c.schema!=='crues22-catalogue/1'||!(c.releve_le>=CAT0))return;
  if(applyCatalogue(c)){stamp();if(window.jugRefresh)window.jugRefresh()}
}).catch(()=>{});

/* ================= simulation par station ================= */
(function(){
const SIM={"J061161001":{"ppr":0,"mode":"rel"},"J100452001":{"ppr":0,"mode":"abs"},"J110301001":{"ppr":"PPRi de Jugon","mode":"abs"},"J110581001":{"ppr":0,"mode":"rel"},"J111401001":{"ppr":0,"mode":"abs"},"J131301001":{"ppr":"PPRi du Gouessant","mode":"rel"},"J132401001":{"ppr":"PPRi du Gouessant","mode":"abs"},"J140531001":{"ppr":0,"mode":"abs"},"J151301001":{"ppr":0,"mode":"rel"},"J161401002":{"ppr":0,"mode":"rel"},"J171171001":{"ppr":0,"mode":"abs"},"J172172001":{"ppr":"PPRi de Pontrieux","mode":"rel"},"J180301001":{"ppr":0,"mode":"abs"},"J181301001":{"ppr":0,"mode":"abs"},"J202301001":{"ppr":0,"mode":"abs"},"J203401001":{"ppr":0,"mode":"abs"},"J223301001":{"ppr":"PPRi de Belle Isle en Terre","mode":"rel"},"J223302001":{"ppr":0,"mode":"abs"},"J371301001":{"ppr":0,"mode":"abs"},"J520211001":{"ppr":0,"mode":"rel"},"J520521001":{"ppr":0,"mode":"rel"},"J521212001":{"ppr":0,"mode":"abs"},"J522401002":{"ppr":0,"mode":"rel"},"J540212001":{"ppr":0,"mode":"rel"},"J800231002":{"ppr":0,"mode":"rel"},"J802231003":{"ppr":0,"mode":"rel"},"J813301001":{"ppr":0,"mode":"abs"}};window.SIMOK=SIM;
// Établissements sensibles (MCP Crues 22, get_enjeux_sensibles, relevé du 23/11/2026) placés sur la grille de 10 m de chaque station : [x, y, catégorie, nom, type, exposition officielle, détail, capacité, commune].
const ENJ={"J061161001":[[149.1,326.5,"industrie","EARL DE LA FOUTELAIS","Ied","hors_zones_connues","",null,"Saint-Jouan-de-l'Isle",{"a":"4, la Foutelais, 22350 Saint-Jouan-de-l'Isle","id":"AIOT 0052205658"}]],"J100452001":[],"J110301001":[[296.5,237.1,"medico_social","EHPAD RESIDENCE DU PRIEURE","Etablissement d'hébergement pour personnes âgées dépendantes","en_zone_inondable","PPRi de Jugon-les-Lacs : zone bleu ; PPRi de Jugon-les-Lacs : aléa moyen",50,"Jugon-les-Lacs",{"a":"3 Venelle du Prieure, 22270 Jugon-les-Lacs","t":"02 96 31 68 68","id":"FINESS 220006795"}],[275.4,307.6,"industrie","GAEC DES GRANDS CHAMPS","Ied","a_proximite","à 30 m d'une zone inondable cartographiée",null,"Jugon-les-Lacs",{"a":"Les Grands Champs, 22270 Jugon-les-Lacs","id":"AIOT 0052201611"}],[125.1,321.1,"enseignement","Ecole primaire privée Saint Yves","Ecole de niveau elementaire","hors_zones_connues","",null,"Jugon-les-Lacs",{"a":"2 rue de la Foret, 22270 Jugon-les-Lacs","t":"02 96 31 62 07","m":"ec.0221322T@ac-rennes.fr","id":"UAI 0221322T"}],[253.3,217.3,"enseignement","Ecole primaire publique de Jugon les Lacs","Ecole de niveau elementaire","hors_zones_connues","",null,"Jugon-les-Lacs",{"a":"2 impasse la Marette, 22270 Jugon-les-Lacs","t":"02 96 31 67 70","m":"ce.0221459S@ac-rennes.fr","id":"UAI 0221459S"}]],"J110581001":[[29.4,67.5,"enseignement","Collège la Croix de Pierre","College","hors_zones_connues","",null,"Plénée-Jugon",{"a":"39 rue Capitaine de la Motte, 22640 Plénée-Jugon","t":"02 96 31 80 54","m":"ce.0220154Y@ac-rennes.fr","w":"http://www.cdp22.net","id":"UAI 0220154Y"}],[1.6,132.6,"enseignement","Ecole élémentaire publique Vent d'Eveil","Ecole de niveau elementaire","hors_zones_connues","",null,"Plénée-Jugon",{"a":"2 rue Jules Ferry, 22640 Plénée-Jugon","t":"02 96 31 80 77","m":"ecole.0220239r@ac-rennes.fr","id":"UAI 0220239R"}],[21.4,79.7,"enseignement","Ecole maternelle publique de Pléné Jugon","Ecole maternelle","hors_zones_connues","",null,"Plénée-Jugon",{"a":"15 rue de l'Abbaye, 22640 Plénée-Jugon","t":"02 96 31 81 40","m":"ce.0221723D@ac-rennes.fr","id":"UAI 0221723D"}],[24.8,66.2,"enseignement","Ecole primaire privée Jeanne d'Arc","Ecole de niveau elementaire","hors_zones_connues","",null,"Plénée-Jugon",{"a":"39 rue du Capitaine de la Motte, 22640 Plénée-Jugon","t":"02 96 31 80 54","m":"ec.0221209V@ac-rennes.fr","id":"UAI 0221209V"}],[280.2,71.8,"industrie","EARL DU CHENE CROSLET","Ied","hors_zones_connues","",null,"Plénée-Jugon",{"a":"Le Chene Crosle, 22640 Plénée-Jugon","id":"AIOT 0052203424"}],[244.9,242.6,"industrie","SARL COUICLANG","Ied","hors_zones_connues","",null,"Plénée-Jugon",{"a":"Rue Beau Soleil - Langouhedre, 22640 Plénée-Jugon","id":"AIOT 0052203418"}],[48.5,89.4,"medico_social","EANMVAL QUILOURY","Etab.Accueil Non Médicalisé pour personnes handicapées","hors_zones_connues","",48,"Plénée-Jugon",{"a":"2 rue de la Fontaine, 22640 Plénée-Jugon","t":"02 96 31 80 80","id":"FINESS 220018683"}],[52.5,114.1,"medico_social","FOYER LOGEMENT PLENEE JUGON","Résidences autonomie","hors_zones_connues","",34,"Plénée-Jugon",{"a":"1 rue des Freres Gauthier, 22640 Plénée-Jugon","t":"02 96 31 87 32","id":"FINESS 220006852"}],[52.5,114.1,"medico_social","MAISON DE RETRAITE PLENEE JUGON","Etablissement d'hébergement pour personnes âgées dépendantes","hors_zones_connues","",40,"Plénée-Jugon",{"a":"1 rue des Freres Gauthier, 22640 Plénée-Jugon","t":"02 96 31 87 32","id":"FINESS 220006878"}]],"J111401001":[[184.1,314.3,"enseignement","Ecole primaire publique de Mégrit","Ecole maternelle","hors_zones_connues","",null,"Mégrit",{"a":"21 rue des Granitiers, 22270 Mégrit","t":"02 96 84 83 18","m":"ce.0221463W@ac-rennes.fr","id":"UAI 0221463W"}],[241.3,86.3,"enseignement","Ecole primaire publique de Trédias","Ecole de niveau elementaire","non_determinable","localisation approximative (Ville)",null,"Trédias",{"a":"Bourg, 22250 Trédias","t":"02 96 84 81 67","m":"ce.0220471T@ac-rennes.fr","id":"UAI 0220471T"}]],"J131301001":[[162.6,233.3,"enseignement","Ecole primaire privée Sainte Anne","Ecole de niveau elementaire","hors_zones_connues","",null,"Andel",{"a":"4 rue du Vieux Moulin, 22400 Andel","t":"02 96 31 11 19","m":"ec.0221367S@ac-rennes.fr","id":"UAI 0221367S"}]],"J132401001":[[202.7,156.3,"enseignement","Ecole primaire privée Sainte Jeanne d'Arc","Ecole de niveau elementaire","hors_zones_connues","",null,"Coëtmieux",{"a":"5 rue Beau Soleil, 22400 Coëtmieux","t":"02 96 34 66 91","m":"ec.0221388P@ac-rennes.fr","id":"UAI 0221388P"}],[248.1,160.5,"enseignement","Ecole primaire publique de Coetmieux","Ecole de niveau elementaire","hors_zones_connues","",null,"Coëtmieux",{"a":"1 rue de l'Ecole, 22400 Coëtmieux","t":"02 96 34 62 28","m":"ce.0220799Z@ac-rennes.fr","id":"UAI 0220799Z"}]],"J140531001":[[233.3,100.8,"enseignement","Ecole primaire publique Les Côteaux","Ecole de niveau elementaire","hors_zones_connues","",null,"Plédran",{"a":"Rue Roger Vercel, 22960 Plédran","t":"02 96 42 23 90","m":"ecole.0221077b@ac-rennes.fr","id":"UAI 0221077B"}],[51.0,185.1,"enseignement","Ecole primaire publique Le Créac'h","Ecole de niveau elementaire","hors_zones_connues","",null,"Trégueux",{"a":"16 rue Camp de Peran, 22950 Trégueux","t":"02 96 71 23 30","m":"ecole.0220390e@ac-rennes.fr","id":"UAI 0220390E"}],[310.5,263.8,"sante","CLINIQUE LA CERISAIE","Maison de Santé pour Maladies Mentales","hors_zones_connues","",null,"Trégueux",{"a":"53 rue de l'Atlantique, 22950 Trégueux","t":"02 96 71 31 00","id":"FINESS 220000319"}]],"J151301001":[[17.2,160.0,"enseignement","Ecole primaire privée Sainte Anne","Ecole de niveau elementaire","hors_zones_connues","",null,"Plaine-Haute",{"a":"6 impasse Porte Carfot, 22800 Plaine-Haute","t":"02 96 42 94 94","m":"ec.0221190Z@ac-rennes.fr","id":"UAI 0221190Z"}],[301.9,212.5,"enseignement","Ecole primaire privée Saint Joseph","Ecole de niveau elementaire","hors_zones_connues","",null,"Saint-Julien",{"a":"29 rue du Centre, 22940 Saint-Julien","t":"02 96 42 00 66","m":"ec.0221327Y@ac-rennes.fr","id":"UAI 0221327Y"}]],"J161401002":[[286.7,132.5,"enseignement","Ecole primaire publique La Vigie","Ecole de niveau elementaire","hors_zones_connues","",null,"Binic-Etables-sur-Mer",{"a":"6 rue du Clos Carhaix, Binic, 22520 Binic-Etables-sur-Mer","t":"02 96 73 31 83","m":"ecole.0221481r@ac-rennes.fr","id":"UAI 0221481R"}],[323.5,160.6,"medico_social","RESIDENCE AUTONOMIE DE L'IC","Résidences autonomie","hors_zones_connues","",56,"Binic-Etables-sur-Mer",{"a":"8 avenue du Général de Gaulle, 22520 Binic-Etables-sur-Mer","t":"02 96 73 73 12","id":"FINESS 220004568"}]],"J171171001":[[11.9,246.3,"enseignement","Ecole Anatole Le Roux","Ecole maternelle","hors_zones_connues","",null,"Saint-Adrien",{"a":"12 rue de la Croix, 22390 Saint-Adrien","t":"02 96 43 48 77","m":"ce.0220671K@ac-rennes.fr","id":"UAI 0220671K"}],[260.2,127.0,"enseignement","Ecole primaire publique Angéla Duval","Ecole de niveau elementaire","hors_zones_connues","",null,"Saint-Péver",{"a":"1 Route Pont Clet, 22720 Saint-Péver","t":"02 96 21 40 40","m":"ecole.0220425t@ac-rennes.fr","id":"UAI 0220425T"}],[182.5,299.4,"industrie","EARL D AVAUGOUR","Ied","hors_zones_connues","",null,"Saint-Péver",{"a":"34 Avaugour, 22720 Saint-Péver","id":"AIOT 0005520780"}],[304.3,88.3,"industrie","EARL DU REST","Ied","hors_zones_connues","",null,"Saint-Péver",{"a":"15 Le Rest et 2 Lanven, 22720 Saint-Péver","id":"AIOT 0052205868"}]],"J172172001":[[20.0,9.9,"enseignement","Ecole laïque Erik Orsenna","Ecole de niveau elementaire","hors_zones_connues","",null,"Plouëc-du-Trieux",{"a":"9 rue des Ecoliers, 22260 Plouëc-du-Trieux","t":"02 96 95 01 02","m":"ce.0221526P@ac-rennes.fr","id":"UAI 0221526P"}],[205.1,217.9,"medico_social","EHPAD LES MAGNOLIAS","Etablissement d'hébergement pour personnes âgées dépendantes","en_zone_inondable","PPRi de Pontrieux : zone rouge ; PPRi de Pontrieux : aléa fort",68,"Pontrieux",{"a":"16 rue Traou-Meledern, 22260 Pontrieux","t":"02 96 95 11 50","id":"FINESS 220005631"}],[182.5,238.4,"enseignement","Collège Notre-Dame des Fontaines","College","a_proximite","à 31 m d'une zone inondable cartographiée",null,"Pontrieux",{"a":"26 rue de Kerpontou, 22260 Pontrieux","t":"02 96 95 61 19","m":"ce.0220166L@ac-rennes.fr","w":"https://ecolepriveecatholique22.fr/etablissements/college-notre-dame-des-fontaines/","id":"UAI 0220166L"}],[171.4,258.0,"enseignement","Collège Charles Brochen","College","hors_zones_connues","",null,"Pontrieux",{"a":"13 rue Pen Fantan, 22260 Pontrieux","t":"02 96 95 61 31","m":"Ce.0221542g@ac-rennes.fr","w":"https://college-charles-brochen.ac-rennes.fr/","id":"UAI 0221542G"}],[184.0,245.8,"enseignement","Ecole primaire privée Saint Joseph","Ecole de niveau elementaire","hors_zones_connues","",null,"Pontrieux",{"a":"Rue Kerpontou, 22260 Pontrieux","t":"02 96 95 61 27","m":"ec.0221276T@ac-rennes.fr","id":"UAI 0221276T"}],[203.2,253.1,"enseignement","Ecole primaire publique Les Korrigans","Ecole de niveau elementaire","hors_zones_connues","",null,"Pontrieux",{"a":"16 rue des Galeries, 22260 Pontrieux","t":"02 96 95 60 71","m":"ecole.0220628n@ac-rennes.fr","id":"UAI 0220628N"}]],"J180301001":[[100.8,188.5,"enseignement","Ecole primaire publique de Boquého","Ecole de niveau elementaire","non_determinable","localisation approximative (Ville)",null,"Boqueho",{"a":"Bourg, 22170 Boqueho","t":"02 96 73 91 99","m":"ce.0221445B@ac-rennes.fr","id":"UAI 0221445B"}],[113.1,109.5,"industrie","MORVAN DAVID","Ied","hors_zones_connues","",null,"Boqueho",{"a":"Kergave, 22170 Boqueho","id":"AIOT 0052200130"}]],"J181301001":[[272.1,295.9,"enseignement","Ecole primaire publique de Yvias","Ecole de niveau elementaire","hors_zones_connues","",null,"Yvias",{"a":"6 rue du fournil, 22930 Yvias","t":"02 96 22 36 40","m":"ce.0221504R@ac-rennes.fr","id":"UAI 0221504R"}]],"J202301001":[[229.5,187.1,"enseignement","Lycée Pommerit","Lycee professionnel","non_determinable","localisation approximative (Lieu-dit)",null,"La Roche-Jaudy",{"a":"Le Chef du Bois, 22450 La Roche-Jaudy","t":"02 96 91 35 63","m":"lycee.pommerit@pommerit.fr","w":"http://www.lycee.pommerit.fr","id":"UAI 0221593M"}]],"J203401001":[[296.6,109.2,"enseignement","Collège Ernest Renan","College","hors_zones_connues","",null,"Minihy-Tréguier",{"a":"Chemin de la Corderie, 22220 Minihy-Tréguier","t":"02 96 92 31 89","m":"ce.0220073k@ac-rennes.fr","w":"http://www.collegerenan-minihytreguier.ac-rennes.fr","id":"UAI 0220073K"}],[259.1,131.4,"medico_social","DISPOSITIF ENFANCE TRÉGOR","Institut Médico-Educatif (I.M.E.)","hors_zones_connues","",8,"Minihy-Tréguier",{"a":"2 rue Angela Duval, 22220 Minihy-Tréguier","t":"02 96 92 33 26","id":"FINESS 220000459"}],[287.6,106.5,"medico_social","EHPAD PIERRE YVON TREMEL","Etablissement d'hébergement pour personnes âgées dépendantes","hors_zones_connues","",160,"Minihy-Tréguier",{"a":"Rue du College Ernest Renan, 22220 Minihy-Tréguier","t":"02 96 92 30 72","id":"FINESS 220021083"}],[279.2,304.4,"enseignement","Ecole primaire publique de Plouguiel","Ecole de niveau elementaire","hors_zones_connues","",null,"Plouguiel",{"a":"41 rue des Ecoles, 22220 Plouguiel","t":"02 96 92 27 92","m":"ce.0221423C@ac-rennes.fr","id":"UAI 0221423C"}],[41.4,165.1,"industrie","SARL AVICOLE DU GUINDY ex SCEA","Ied","hors_zones_connues","",null,"Plouguiel",{"a":"Pont Scoul, 22220 Plouguiel","id":"AIOT 0052204236"}],[324.4,189.5,"enseignement","Lycée polyvalent Joseph Savina","Lycee enseignt general et technologique","hors_zones_connues","",null,"Tréguier",{"a":"5 Place de la République, 22220 Tréguier","t":"02 96 92 32 63","m":"ce.0220065b@ac-rennes.fr","w":"http://www.lycee-savina.fr","id":"UAI 0220065B"}],[328.9,187.8,"enseignement","Lycée professionnel Joseph Savina","Lycee professionnel","hors_zones_connues","",null,"Tréguier",{"a":"Place de la République, 22220 Tréguier","t":"02 96 92 32 63","m":"ce.0220065b@ac-rennes.fr","w":"http://www.lycee-savina.fr","id":"UAI 0220072J"}],[321.0,136.8,"medico_social","EHPAD CH TREGUIER","Etablissement d'hébergement pour personnes âgées dépendantes","hors_zones_connues","",260,"Tréguier",{"a":"Tour Saint-Michel, 22220 Tréguier","t":"02 96 92 30 72","id":"FINESS 220006407"}],[296.7,140.6,"medico_social","FOYER-LOGEMENT GOAS MICKAEL","Résidences autonomie","hors_zones_connues","",52,"Tréguier",{"a":"Rue du Phare de la Corne, 22220 Tréguier","t":"02 96 92 21 10","id":"FINESS 220004659"}],[321.0,136.8,"sante","CENTRE HOSPITALIER TREGUIER","Centre Hospitalier (C.H.)","hors_zones_connues","",null,"Tréguier",{"a":"Tour Saint Michel, 22220 Tréguier","t":"02 96 92 30 72","id":"FINESS 220001259"}],[321.0,136.8,"sante","CTRE DE LONG SEJOUR CH TREGUIER","Etablissement de Soins Longue Durée","hors_zones_connues","",null,"Tréguier",{"a":"Tour Saint Michel, 22220 Tréguier","t":"02 96 92 30 72","id":"FINESS 220007645"}]],"J223301001":[[172.2,142.7,"medico_social","EHPAD BELLE ISLE EN TERRE","Etablissement d'hébergement pour personnes âgées dépendantes","en_zone_inondable","PPRi de Belle-Isle-en-Terre : zone bleu ; PPRi de Belle-Isle-en-Terre : aléa faible",54,"Belle-Isle-en-Terre",{"a":"5 place de l'Eglise, 22810 Belle-Isle-en-Terre","t":"02 96 43 00 16","id":"FINESS 220006688"}],[190.8,191.4,"enseignement","Ecole primaire publique de Belle Isle en Terre","Ecole de niveau elementaire","a_proximite","à 29 m d'une zone inondable cartographiée",null,"Belle-Isle-en-Terre",{"a":"Rue de Locmaria, 22810 Belle-Isle-en-Terre","t":"02 96 43 33 49","m":"ce.0221444A@ac-rennes.fr","id":"UAI 0221444A"}],[182.8,125.5,"enseignement","Collège du Prat Eles","College","non_determinable","localisation approximative (Ville)",null,"Belle-Isle-en-Terre",{"a":"Prat Eles, 22810 Belle-Isle-en-Terre","t":"02 96 43 33 09","m":"Ce.0221539d@ac-rennes.fr","w":"http://www.college-prat-eles.ac-rennes.fr","id":"UAI 0221539D"}]],"J223302001":[],"J371301001":[],"J520211001":[[272.6,69.4,"industrie","EARL TY PLUMES","Ied","hors_zones_connues","",null,"Lanrivain",{"a":"14, Kermarechal, 22480 Lanrivain","id":"AIOT 0052216025"}],[80.6,5.3,"industrie","SA KERSOLEC","Ied","hors_zones_connues","",null,"Peumerit-Quintin",{"a":"Kersolec, 22480 Peumerit-Quintin","id":"AIOT 0052202975"}]],"J520521001":[[227.9,118.4,"industrie","EARL TY PLUMES","Ied","hors_zones_connues","",null,"Lanrivain",{"a":"14, Kermarechal, 22480 Lanrivain","id":"AIOT 0052216025"}],[35.9,54.3,"industrie","SA KERSOLEC","Ied","hors_zones_connues","",null,"Peumerit-Quintin",{"a":"Kersolec, 22480 Peumerit-Quintin","id":"AIOT 0052202975"}]],"J521212001":[],"J522401002":[],"J540212001":[[224.1,234.5,"industrie","SCEA GOASMARIO","Ied","hors_zones_connues","",null,"Bon Repos sur Blavet",{"a":"Goasmario, Saint Gelvain, 22570 Bon Repos sur Blavet","id":"AIOT 0052205441"}]],"J800231002":[[25.4,138.4,"industrie","CHELIN FRANCOIS","Ied","hors_zones_connues","",null,"Saint-Martin-des-Prés",{"a":"La Ville Baud, 22320 Saint-Martin-des-Prés","id":"AIOT 0052205748"}],[87.7,150.1,"industrie","SAS HUTTEPAIN YER BREIZH","Ied","hors_zones_connues","",null,"Saint-Martin-des-Prés",{"a":"La Congrais, Ferme 2, 22320 Saint-Martin-des-Prés","id":"AIOT 0052205758"}]],"J802231003":[[64.3,166.6,"enseignement","Ecole primaire publique de Hémonstoir","Ecole de niveau elementaire","hors_zones_connues","",null,"Hémonstoir",{"a":"8 rue Pacifique Le Hello, 22600 Hémonstoir","t":"02 96 25 03 44","m":"ce.0221453K@ac-rennes.fr","id":"UAI 0221453K"}],[42.1,149.5,"medico_social","EAM BEL ORIENT","Etab.Acc.Médicalisé en tout ou partie personnes handicapées","hors_zones_connues","",2,"Hémonstoir",{"a":"13 rue Pierre le Maitre, 22600 Hémonstoir","t":"02 96 25 03 18","id":"FINESS 220020770"}],[42.1,149.5,"medico_social","FOYER BEL ORIENT","Foyer de Vie pour Adultes Handicapés","hors_zones_connues","",22,"Hémonstoir",{"a":"13 rue Pierre Lemaitre, 22600 Hémonstoir","t":"02 96 25 03 18","id":"FINESS 220000350"}]],"J813301001":[]};const ENJC={sante:["H","Santé"],medico_social:["M","Médico-social avec hébergement"],social:["S","Social avec hébergement"],enseignement:["E","Enseignement"],industrie:["I","Seveso ou IED"]};const ENJX={en_zone_inondable:"En zone inondable cartographiée",a_proximite:"À moins de 50 m d'une zone inondable",non_determinable:"Position approximative",hors_zones_connues:"Hors zones inondables connues"};
const VE=2.5,$j=id=>document.getElementById(id);
const el=$j('jmap'),msg=$j('jmsg');
const R=mkGL(el);if(!R){$j('jugon').classList.add('nogl');return}
const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(34,1,1,3000);
const oc=new THREE.OrbitControls(cam,R.domElement);oc.enableDamping=true;oc.dampingFactor=0.08;oc.maxPolarAngle=1.4;oc.minDistance=40;oc.maxDistance=900;
sc.add(new THREE.HemisphereLight(0xffffff,0x8a938f,0.62));const sun2=new THREE.DirectionalLight(0xffffff,0.45);sun2.position.set(-200,300,-150);sc.add(sun2);
const lab=document.createElement('div');lab.className='lbl tag';lab.style.visibility='hidden';el.appendChild(lab);
let h2=0,eSel=-1,root=null,cur=null,h=0,col={},mats={},queued=false,token=0,hTouched=false,pAuto=false,pMan=false;
const isP=c=>/^PPRI_/.test(c),PNAME=Object.fromEntries(PPRI.map(p=>[p.code,p]));
const ALV=['','aléa faible','aléa moyen','aléa fort','aléa très fort','zone d\'expansion'];
const dec=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
function dispose(){document.querySelectorAll('#jmap .lbl.enj').forEach(x=>x.remove());eSel=-1;if(!root)return;root.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&o.material.dispose)o.material.dispose()});sc.remove(root);root=null;cur=null}
function build(J,S){
  dispose();root=new THREE.Group();sc.add(root);mats={};
  const P_=J.kind==='ppri',cellM=J.cell||10,vs=VE*Math.sqrt(cellM/10)/(100*cellM);
  const nx=J.nx,ny=J.ny,N=nx*ny,Zc=new Uint16Array(dec(J.z).buffer),HB=dec(J.hand),FB=dec(J.f),st=J.step||0.02,F2=J.f2?dec(J.f2):null,H2=J.hand2?dec(J.hand2):null,st2=J.step2||0.05,PPR=new Uint8Array(N),rl=P_?J.a:J.ppr;
  {let k=0;for(let i=0;i<rl.length;i+=2){PPR.fill(rl[i],k,k+rl[i+1]);k+=rl[i+1]}}
  let pprN=0,zmin=65535,zmax=0;for(let k=0;k<N;k++){if(FB[k]!==0&&FB[k]!==254&&PPR[k]&&PPR[k]<254)pprN++;if(Zc[k]<zmin)zmin=Zc[k];if(Zc[k]>zmax)zmax=Zc[k]}
  const gX=i=>i-nx/2,gZ=j=>-(j-ny/2),y0=zmin*vs,yOf=z=>z*vs-y0;
  const geo=new THREE.BufferGeometry(),P=new Float32Array(N*3),C=new Float32Array(N*3);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i;P[k*3]=gX(i);P[k*3+1]=yOf(Zc[k]);P[k*3+2]=gZ(j)}
  const ix=new Uint32Array((nx-1)*(ny-1)*6);{let q=0;for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;ix[q++]=a;ix[q++]=c;ix[q++]=b;ix[q++]=b;ix[q++]=c;ix[q++]=d}}
  geo.setIndex(new THREE.BufferAttribute(ix,1));geo.setAttribute('position',new THREE.BufferAttribute(P,3));geo.setAttribute('color',new THREE.BufferAttribute(C,3));
  root.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));
  const cell=(x,y)=>Math.max(0,Math.min(ny-1,Math.round(y)))*nx+Math.max(0,Math.min(nx-1,Math.round(x)));
  const yAt=(x,y)=>yOf(Zc[cell(x,y)]);
  function lines(list,key,dy,loop){const m=mats[key]=new THREE.LineBasicMaterial(),g=new THREE.Group();
    list.forEach(r=>{const pts=r.map(([x,y])=>new THREE.Vector3(gX(x),yAt(x,y)+dy,gZ(y)));g.add(new (loop?THREE.LineLoop:THREE.Line)(new THREE.BufferGeometry().setFromPoints(pts),m))});root.add(g);return g}
  lines(J.roads.map(r=>r.p),'--road',0.25,false);
  lines(J.rivers.filter(r=>P_||!r.a).map(r=>r.p),'--river',0.3,false);
  const gPpr=lines(P_?J.zoneR:J.pprR,'--d4',0.9,true),gAzi=lines(J.aziR,'--plate-ink',0.7,true);
  const B=J.B,bm=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial(),Math.max(1,B.length)),M=new THREE.Matrix4(),q=new THREE.Quaternion(),up=new THREE.Vector3(0,1,0);
  bm.count=B.length;
  B.forEach((b,i)=>{const hh=Math.max(0.4,b[5]*100*vs);q.setFromAxisAngle(up,b[4]);M.compose(new THREE.Vector3(gX(b[0]),yAt(b[0],b[1])+hh/2,gZ(b[1])),q,new THREE.Vector3(Math.max(.5,b[2]),hh,Math.max(.5,b[3])));bm.setMatrixAt(i,M)});
  root.add(bm);
  let bInPpr=0;if(P_)bInPpr=J.stats.bat.reduce((a,b)=>a+b,0);else B.forEach(b=>{if(PPR[cell(b[0],b[1])])bInPpr++});
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.8,0.8,14,10),new THREE.MeshBasicMaterial());if(!P_)pole.position.set(gX(J.st[0]),yAt(J.st[0],J.st[1])+7,gZ(J.st[1]));pole.visible=!P_;root.add(pole);
  const rs=[];J.roads.forEach(r=>{for(let a=0;a<r.p.length-1;a++){const [x0,ya]=r.p[a],[x1,yb]=r.p[a+1],L=Math.hypot(x1-x0,yb-ya),n=Math.max(1,Math.round(L));for(let s=0;s<n;s++){const u=(s+.5)/n,i=Math.round(x0+(x1-x0)*u),j=Math.round(ya+(yb-ya)*u);if(i>=0&&i<nx&&j>=0&&j<ny)rs.push(j*nx+i,L/n)}}});
  const segs=[];let tot=0;J.rivers.filter(r=>r.a).forEach(r=>{for(let a=0;a<r.p.length-1;a++){const L=Math.hypot(r.p[a+1][0]-r.p[a][0],r.p[a+1][1]-r.p[a][1]);if(L>0){segs.push([r.p[a][0],r.p[a][1],r.p[a+1][0],r.p[a+1][1],L,tot]);tot+=L}}});
  const np=reduce||!segs.length?0:Math.min(500,Math.round(tot/2.5)),fp=new Float32Array(Math.max(1,np)*3),ft=new Float32Array(Math.max(1,np));for(let i=0;i<np;i++)ft[i]=Math.random()*tot;
  const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.BufferAttribute(fp,3));fg.setDrawRange(0,np);
  const fm=mats['--foam']=new THREE.PointsMaterial({size:2.6,sizeAttenuation:false}),pts=new THREE.Points(fg,fm);pts.frustumCulled=false;root.add(pts);
  const eg=new THREE.Group();root.add(eg);const eL=[];
  (J.E||ENJ[J.code]||[]).forEach((e,i)=>{const m=new THREE.MeshBasicMaterial(),g=new THREE.Group(),base=yAt(e[0],e[1]);
    const st=new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.35,9,8),m);st.position.y=4.5;g.add(st);
    const hd=new THREE.Mesh(new THREE.OctahedronGeometry(2.1),m);hd.position.y=10.5;g.add(hd);
    g.position.set(gX(e[0]),base,gZ(e[1]));eg.add(g);
    const t=document.createElement('button');t.type='button';t.className='lbl enj';t.textContent=ENJC[e[2]][0];t.title=e[3];t.onclick=()=>pickE(i,false);el.appendChild(t);
    eL.push({e,g,m,t,d:-1})});
  const W=Math.max(nx,ny);cam.position.set(-0.05*W,0.82*W,0.92*W);oc.target.set(0,0,0.04*W);
  cur={pm:P_,code:J.code,st,cellM,vs,F2,H2,st2,Bk:B.map(b=>cell(b[0],b[1])),eg,eL,J,S,nx,ny,N,Zc,HB,FB,PPR,pprN,P,C,geo,bm,B,rs,zmin,zmax,pole,bInPpr,gPpr,gAzi,gX,gZ,y0,segs,tot,np,fp,ft,fg,pts};
}
const Dof=()=>cur.pm?h:cur.J.mode==='abs'?cur.J.zero+h-cur.J.zst:h-cur.J.href;
// Montée au-dessus du lit d'une station pour une hauteur lue à son échelle (même calage que sa simulation).
const montee=(m,hh)=>m.mode==='abs'?m.zero+hh-m.zst:hh-m.href;
function theme(){['--t-lo','--t-hi','--lit','--w1','--w2','--w3','--w4','--wx','--t-sea','--bld','--s1','--s3'].forEach(n=>col[n]=new THREE.Color(css(n)));
  R.setClearColor(new THREE.Color(css('--surface')));if(!cur)return;
  Object.keys(mats).forEach(k=>mats[k].color.set(css(k)));cur.pole.material.color.set(css('--accent'));paint()}
// Zonage officiel (case « Aléa officiel ») : terrain, bâtiments et établissements selon l'aléa du PPRi.
function offStats(){
  const {J}=cur,s=J.stats,nf_=n=>n.toLocaleString('fr-FR'),km=m=>m>=1000?fr(m/1000,1)+' km':Math.round(m/10)*10+' m';
  $j('pHa').textContent=fr(s.ha.reduce((a,b)=>a+b,0),1)+' ha';
  $j('pB2').textContent=nf_(s.bat[1]+s.bat[2]+s.bat[3]);$j('pBr').textContent=nf_(s.res[1]+s.res[2]+s.res[3]);$j('pBt').textContent=nf_(s.bat.reduce((a,b)=>a+b,0));[0,1,2,3].forEach(i=>$j('pC'+i).textContent=nf_(s.bat[i]));
  $j('pBx').textContent=nf_(s.bat[4]);$j('pBxL').hidden=$j('pBx').hidden=!s.bat[4]&&!s.ha[4];
  $j('pEz').textContent=cur.eL.filter(o=>o.e[5]==='en_zone_inondable').length;$j('pEp').textContent=cur.eL.filter(o=>o.e[5]==='a_proximite').length;
  $j('pRd').textContent=km(s.routes_m.reduce((a,b)=>a+b,0));$j('pRf').textContent=km(s.routes_m[2]+s.routes_m[3]);
}
function legend(){const o=!!(cur&&cur.pm&&$j('jO').checked);document.querySelectorAll('#jugon .lsim').forEach(e=>e.hidden=o);document.querySelectorAll('#jugon .lo').forEach(e=>e.hidden=!o);if(cur&&cur.pm&&o)$j('jLegX').hidden=!cur.J.stats.ha[4]}
function paint(){
  if(!cur)return;const {J,S,N,Zc,HB,FB,F2,H2,st2,PPR,P,C,B,Bk,bm,rs,zmin,zmax,y0,st,cellM,vs}=cur,D=Dof(),L=h2,lo=col['--t-lo'],hi=col['--t-hi'],c=new THREE.Color(),span=Math.max(1,zmax-zmin);let wet=0,inP=0,riverOnly=0,seaOnly=0,both=0;
  const off=cur.pm&&$j('jO').checked,WL=['','--w1','--w2','--w3','--w4','--wx'];
  // L’encodage du relief et les seuils sont au centimètre ou au millimètre.
  // Comparer des millimètres entiers traite les égalités sans erreur d’arrondi binaire.
  const mm=v=>Math.round(v*1000),dmm=mm(D),lmm=mm(L),step=mm(st),step2=mm(st2);
  const mixed=cur.pm&&J.sim==='mixte';
  const riverOn=!mixed||$j('jRiverOn').checked,seaOn=!mixed||$j('jSeaOn').checked;
  const riverDepth=k=>{const f=FB[k];return riverOn&&f!==254&&(f===0||(f<=250&&f*step<=dmm))?dmm-HB[k]*step:-1000};
  const seaDepth=k=>seaOn&&FB[k]!==254&&F2&&F2[k]<=250&&F2[k]*step2<=lmm?lmm-H2[k]*step2:-1000;
  const dAt=k=>Math.max(riverDepth(k),seaDepth(k))/1000;
  cur.dAt=dAt;
  for(let k=0;k<N;k++){const f=FB[k];let y=Zc[k]*vs-y0;
    if(f===254)c.copy(col['--t-sea']);
    else{const r=riverDepth(k),m=seaDepth(k),d=Math.max(r,m)/1000;
      if(f===0)c.copy(col['--lit']);
      else if(d>0){wet++;if(r>0&&m>0)both++;else if(r>0)riverOnly++;else seaOnly++;if(PPR[k]&&PPR[k]<254)inP++;c.copy(col[d<0.5?'--w1':d<1?'--w2':d<2?'--w3':'--w4'])}
      else c.copy(lo).lerp(hi,(Zc[k]-zmin)/span);
      if(!off&&d>0)y+=d*100*vs}
    if(off){const a=PPR[k];if(a===254)c.copy(col['--t-sea']);else if(a)c.copy(col[WL[a]]);else c.copy(lo).lerp(hi,(Zc[k]-zmin)/span)}
    C[k*3]=c.r;C[k*3+1]=c.g;C[k*3+2]=c.b;P[k*3+1]=y}
  cur.geo.attributes.color.needsUpdate=true;cur.geo.attributes.position.needsUpdate=true;cur.geo.computeVertexNormals();
  const pied=dAt;
  let bt=0,b5=0,br=0;const cl=[0,0,0,0];
  B.forEach((b,i)=>{const p=pied(Bk[i]);let c=col['--bld'];
    if(p>=0.1){bt++;cl[p<0.5?0:p<1?1:p<2?2:3]++;c=col['--s1'];if(p>=0.5){b5++;br+=b[6];c=col['--s3']}}
    if(off)c=b[9]>=2&&b[9]<=4?col['--s3']:b[9]?col['--s1']:col['--bld'];
    bm.setColorAt(i,c)});
  if(bm.instanceColor)bm.instanceColor.needsUpdate=true;
  let rd=0;for(let i=0;i<rs.length;i+=2){const f=FB[rs[i]];if(f>0&&f!==254&&pied(rs[i])>=0.3)rd+=rs[i+1]}
  const rm=rd*cellM;
  $j('jHa').textContent=fr(wet*cellM*cellM/1e4,1);$j('jNgf').textContent=J.zero!=null?fr(J.zero+h)+' m NGF':'';
  if(S){const l=level(S,h);$j('jLv').textContent=l>=1?levelTxt(l):`${fr((bas(S)-h)*100,0)} cm sous la ${basN(S)}`;$j('jLv').style.color=l>=1?`var(${levelCol(l)})`:''}
  $j('jB5').textContent=`${b5} / ${B.length}`;$j('jBr').textContent=br;$j('jBt').textContent=bt;cl.forEach((n,i)=>$j('jC'+i).textContent=n);$j('jRd').textContent=rm>=1000?fr(rm/1000,1)+' km':Math.round(rm/10)*10+' m';
  const area=n=>fr(n*cellM*cellM/1e4,2)+' ha';
  $j('jSourceAreas').hidden=!mixed;
  if(mixed)$j('jSourceAreas').textContent=`Cours d’eau seuls : ${area(riverOnly)} · mer seule : ${area(seaOnly)} · les deux : ${area(both)}`;
  const pct=(n,total)=>total?Math.round(n/total*100)+' %':'–';
  $j('jCov').textContent=pct(inP,cur.pprN);
  $j('jPrecision').textContent=pct(inP,wet);
  $j('jIou').textContent=pct(inP,wet+cur.pprN-inP);
  $j('jAreas').textContent=[inP,cur.pprN-inP,wet-inP].map(area).join(' / ');
  $j('jBp').textContent=cur.bInPpr.toLocaleString('fr-FR');
  $j('jhO').textContent=fr(h)+(cur.pm&&J.sim==='mer'?' m NGF':' m');$j('jh2O').textContent=fr(h2)+' m NGF';
  if(cur.pm)offStats();
  cur.pts.visible=!off&&$j('jF').checked&&!!cur.np;
  $j('jFl').hidden=off||!cur.np;
  paintE(pied);
  if(off)cur.eL.forEach(o=>{const e=o.e,lv=e[10],cc=e[5]==='non_determinable'?'--muted':lv>=2&&lv<=4?'--s3':lv?'--s1':'--enj';o.m.color.set(css(cc));o.t.dataset.lv=cc.slice(2)});
  renderE();
}
function paintE(pied){
  const {eL,nx,ny,FB,HB}=cur;let n5=0,nt=0;
  eL.forEach(o=>{const [x,y]=o.e;let d=-1;
    for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const i=Math.round(x)+di,j=Math.round(y)+dj;if(i<0||j<0||i>=nx||j>=ny)continue;const k=j*nx+i;if(FB[k]===254)continue;d=Math.max(d,pied(k))}
    o.d=o.e[5]==='non_determinable'?null:d;
    const c=o.d==null?'--muted':o.d>=0.5?'--s3':o.d>=0.1?'--s1':'--enj';o.m.color.set(css(c));o.t.dataset.lv=c.slice(2);
    if(o.d!=null&&o.d>=0.1){nt++;if(o.d>=0.5)n5++}});
  const N=eL.length;$j('jE5').textContent=N?`${n5} / ${N}`:'aucun';$j('jEt').textContent=N?nt:'–';
}
// Coordonnées publiques : adresse, téléphone, courriel, site (FINESS, Annuaire de l'éducation, Géorisques).
const escE=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function ctE(c){if(!c)return '';const L=[];
  if(c.t)L.push(`<a href="tel:+33${escE(c.t.replace(/\D/g,'').slice(1))}">${escE(c.t)}</a>`);
  if(c.m)L.push(`<a href="mailto:${escE(c.m)}">${escE(c.m)}</a>`);
  if(c.w&&/^https?:\/\//.test(c.w))L.push(`<a href="${escE(c.w)}" target="_blank" rel="noopener">${escE(c.w.replace(/^https?:\/\/(www\.)?/,'').replace(/\/.*$/,''))}</a>`);
  return `<div class="enjct"><span>${escE(c.a||'')}</span>${L.length?`<span>${L.join(' · ')}</span>`:''}<span class="id">${escE(c.id||'')}${c.t?'':c.id&&c.id.startsWith('AIOT')?' · téléphone non publié (installation classée)':' · téléphone non publié'}</span></div>`}
function renderE(){
  const {eL}=cur,box=$j('jElist');
  if(!eL.length&&cur.pm){box.innerHTML=`<p class="meta">Aucun établissement sensible recensé dans les zones d'aléa ni à moins de 50 m${cur.J.autres?` (${cur.J.autres} dans l'emprise de la carte, hors zone)`:''}. ERP, campings, crèches et établissements des plans communaux de sauvegarde ne sont pas couverts.</p>`;return}
  if(!eL.length){box.innerHTML='<p class="meta">Aucun établissement sensible recensé dans l\'emprise de cette carte. Cela ne veut pas dire aucun enjeu : ERP, campings, crèches et établissements des plans communaux de sauvegarde ne sont pas couverts.</p>';return}
  const off=cur.pm&&$j('jO').checked;
  const rk=o=>off?(o.e[10]||0):(o.d??-2);
  const ord=eL.map((o,i)=>({o,i})).sort((a,b)=>(rk(b.o)-rk(a.o))||a.o.e[3].localeCompare(b.o.e[3],'fr'));
  box.innerHTML=ord.map(({o,i})=>{const e=o.e,dv=off?'':o.d==null?'<span class="meta">non calculable</span>':o.d>=0.1?`<b style="color:var(${o.d>=0.5?'--s3':'--s1'})">${fr(o.d)} m</b>`:'<span class="meta">hors d\'eau</span>';
    return `<div class="enjit${i===eSel?' sel':''}"><button type="button" class="enjrow" data-i="${i}"><span class="lbl enj" data-lv="${o.t.dataset.lv}">${ENJC[e[2]][0]}</span><span class="n">${e[3]}</span><span class="v">${dv}</span>
      <span class="c">${e[4]}${e[7]?` · ${e[7]} places`:''} · ${e[8]}</span><span class="c x">${ENJX[e[5]]}${e[6]?` : ${e[6]}`:''}</span></button>${ctE(e[9])}</div>`}).join('');
  box.querySelectorAll('.enjrow').forEach(b=>b.onclick=()=>pickE(+b.dataset.i,true));
}
function pickE(i,fly){
  eSel=eSel===i&&!fly?-1:i;if(!cur)return;
  cur.eL.forEach((o,k)=>{const s=k===eSel?1.6:1;o.g.scale.set(s,s,s);o.t.classList.toggle('sel',k===eSel)});
  if(eSel>=0&&fly){const p=cur.eL[eSel].g.position;oc.target.set(p.x,p.y,p.z)}
  renderE();
}
function setH2(v){if(!cur)return;if(cur.pm){pMan=true;if(pAuto){pAuto=false;nowState(!!cur.applyNow)}}const e=$j('jh2');h2=Math.max(+e.min,Math.min(+e.max,v));e.value=h2;if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;paint()})}}
function setH(v){if(!cur)return;hTouched=true;if(cur.pm){pMan=true;if(pAuto){pAuto=false;nowState(!!cur.applyNow)}}h=Math.max(0,Math.min(+$j('jh').max,v));$j('jh').value=h;if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;paint()})}}
const EM0=$j('jEm').textContent;
function mode(p){document.querySelectorAll('#jugon .ls,#notice .ls').forEach(e=>e.hidden=p);document.querySelectorAll('#jugon .lp,#notice .lp').forEach(e=>e.hidden=!p)}
// Situation actuelle : hauteurs récentes des stations rattachées au secteur et pleine mer du port voisin (relevé /api/relief).
const PORT={PPRI_PAIMPOL:['paimpol','Paimpol'],PPRI_PERROS:['perros','Perros-Guirec'],PPRI_ERQUY:['erquy','Erquy'],PPRI_PLANCOET:['saint-cast','Saint-Cast'],PPRI_BAIESB:['legue','Le Légué'],PPRI_PONTRIEUX:['lezardrieux','Lézardrieux']};
const hP=t=>new Date(t).toLocaleTimeString('fr-FR',{timeZone:'Europe/Paris',hour:'2-digit',minute:'2-digit'}).replace(':','h');
const dP=t=>{const f=d=>new Date(d).toLocaleDateString('fr-FR',{timeZone:'Europe/Paris'}),n=Date.now(),x=f(t);return x===f(n)?'':x===f(n+864e5)?' demain':x===f(n-864e5)?' hier':' le '+x.slice(0,5)};
const escH=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const stNom=s=>s.nom.replace(/\s*\[.*$/,''),aP=n=>/^Le /.test(n)?'au '+n.slice(3):'à '+n;
function riverNow(sts){
  if(!sts.length)return null;
  const rec=sts.filter(x=>recentStation(x.s));if(!rec.length)return {d:null};
  return {d:Math.max(0,...rec.map(({m,s})=>montee(m,s.h))),rec}}
function seaNow(code){
  const pt=PORT[code];if(!pt)return null;
  const p=LIVE&&RELEVE.mer&&RELEVE.mer.ports?RELEVE.mer.ports[pt[0]]:null;if(!p)return {nom:pt[1]};
  const now=Date.now(),pm=p.ext.filter(e=>e.k==='PM'),past=pm.filter(e=>Date.parse(e.t)<=now).pop(),next=pm.find(e=>Date.parse(e.t)>now);
  // Pleine mer en cours (moins de 2 h) sinon la prochaine.
  const e=past&&now-Date.parse(past.t)<=2*3.6e6?past:next||past;if(!e)return {nom:pt[1]};
  return {nom:p.nom,deduit:p.deduit,e,after:pm.find(x=>Date.parse(x.t)>Date.parse(e.t))}}
function nowBox(J,sts,R,M,can){
  const box=$j('jNow'),L=[];
  const codes=[...new Set([...sts.map(x=>x.s.code),...(J.stations||[])])],all=codes.map(c=>ST.find(s=>s.code===c)).filter(Boolean);
  all.forEach(s=>{const m=sts.find(x=>x.s===s),cl=s.measureTime?dtLoc(new Date(s.measureTime).toISOString()):null;
    L.push(recentStation(s)?`<b>${escH(stNom(s))}</b> (${escH(s.cours)}) : ${fr(s.h)} m à l’échelle à ${escH(hP(s.measureTime))}${m?`, soit une montée de ${fr(Math.max(0,montee(m.m,s.h)))} m au-dessus du lit`:' (autre cours d’eau ou hors du tronçon simulé : non utilisée pour la carte)'}`
      :`<b>${escH(stNom(s))}</b> (${escH(s.cours)}) : pas de mesure récente${cl?` (dernière le ${escH(cl)} : ${fr(s.h)} m)`:''}`)});
  if(!sts.length&&J.sim!=='mer'){const rv=J.riv.length?J.riv.join(', '):'les cours d’eau du secteur';L.push(`<b>${escH(rv[0].toUpperCase()+rv.slice(1))}</b> : aucune station de mesure rattachée, la montée actuelle n’est pas connue${J.sim==='mixte'&&M&&M.e?' ; la situation actuelle ne simule que la mer':''}.`)}
  if(M){if(M.e){const z=J.zphe?` Plus hautes eaux retenues par le PPRi : ${fr(J.zphe)} m NGF.`:'';
      L.push(`<b>Mer ${escH(aP(M.nom))}</b>${M.deduit?` (déduite de ${escH(M.deduit)})`:''} : pleine mer de ${escH(hP(M.e.t))}${escH(dP(M.e.t))} à <b>${fr(M.e.ngf)} m NGF</b>${M.e.coef?` (coefficient ${M.e.coef})`:''}${M.after?`, puis ${fr(M.after.ngf)} m NGF à ${escH(hP(M.after.t))}${escH(dP(M.after.t))}`:''}.${z}`);
      L.push('La surface sous l’eau comprend l’estran et les ports : ce sont les bâtiments et routes atteints qui signalent un débordement.')}
    else L.push(`<b>Mer ${escH(aP(M.nom))}</b> : marée indisponible pour le moment.`)}
  if(!L.length){box.hidden=true;return}
  box.innerHTML=`<b class="t">Maintenant</b>${L.map(x=>`<div>${x}</div>`).join('')}<div class="meta" id="jNowS"></div>`;box.hidden=false;nowState(can)}
function nowState(can){const e=$j('jNowS');if(!e)return;e.textContent=!can?'Situation actuelle non simulable : la carte montre le réglage ≈ PPRi.':pAuto?'La carte montre la situation actuelle et suit les nouvelles mesures.':'La carte montre un autre réglage. Bouton « Maintenant » pour revenir à la situation actuelle.'}
function setupP(){
  $j('jhH').hidden=true;
  const {J}=cur;mode(true);legend();
  const mix=J.sim==='mixte',mer=J.sim==='mer',sts=(J.simst||[]).map(m=>({m,s:ST.find(s=>s.code===m.code)})).filter(x=>x.s);
  $j('jTitle').textContent='Résultat simulé : '+J.nom;$j('nSec').textContent='Secteur affiché : '+J.nom;$j('jCalW').hidden=true;$j('jriv').textContent=`${J.cours} · ${J.phen==='submersion'?'submersion marine et débordement':'débordement de cours d\'eau'}`;
  document.querySelectorAll('#jugon .pp,#notice .pp').forEach(e=>e.hidden=false);$j('jPn').textContent='Comparaison avec le zonage du PPRi';
  $j('jPl').hidden=$j('jLegP').hidden=false;$j('jPt').textContent='Contour';$j('jNgfL').hidden=$j('jNgf').hidden=true;
  const hasA=J.aziR.length>0;$j('jAl').hidden=$j('jLegA').hidden=!hasA;$j('jFl').hidden=!cur.np;
  // curseurs : montée des cours d'eau au-dessus de leur lit ; niveau de la mer en m NGF pour les secteurs côtiers
  const sl=$j('jh'),s2=$j('jh2');$j('jh2c').hidden=!mix;
  $j('jhL').textContent=mer?'Niveau de la mer':'Montée des cours d\'eau';
  if(mer){sl.min=Math.max(0,Math.floor((J.zphe||J.dref)-1));sl.max=Math.min(12.5,Math.ceil((J.zphe||J.dref)+3));sl.step=0.05}
  else{sl.min=0;sl.max=Math.min(10,Math.max(3,Math.ceil(J.dref*1.3+1)));sl.step=0.02}
  $j('jSources').hidden=!mix;
  $j('jRiverOn').checked=$j('jSeaOn').checked=true;
  sl.disabled=s2.disabled=false;
  if(mix){s2.min=Math.max(0,Math.floor(J.zphe-2));s2.max=Math.min(12.5,Math.ceil(J.zphe+3));s2.step=0.05;h2=J.lref;s2.value=h2}
  h=J.dref;sl.value=h;pAuto=pMan=false;
  const R=mer?null:riverNow(sts),M=mix||mer?seaNow(J.code):null;
  const rOk=!!(R&&R.d!=null),sOk=!!(M&&M.e),can=mix?(rOk||sOk):!mer&&rOk;
  // Situation actuelle : montée tirée des stations récentes ; mer à la pleine mer en cours ou prochaine. Source sans donnée : coupée (secteur mixte).
  const applyNow=()=>{
    if(mix){$j('jRiverOn').checked=rOk;sl.disabled=!rOk;h=rOk?Math.min(+sl.max,R.d):0;sl.value=h;
      $j('jSeaOn').checked=sOk;s2.disabled=!sOk;
      if(sOk){const v=M.e.ngf;if(v<+s2.min)s2.min=Math.floor(v);if(v>+s2.max)s2.max=Math.ceil(v);h2=v}else h2=J.lref;s2.value=h2}
    else{h=Math.min(+sl.max,R.d);sl.value=h}
    pAuto=true;nowState(true);if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;paint()})}};
  cur.applyNow=can?applyNow:null;
  const pre=$j('jpre');pre.innerHTML='';const add=(n,f)=>{const b=document.createElement('button');b.type='button';b.textContent=n;b.onclick=()=>{pAuto=false;f();pMan=!pAuto;nowState(can)};pre.appendChild(b)};
  if(can)add(`Maintenant · ${[mix&&!rOk?null:`montée ${fr(Math.min(+sl.max,R.d))} m`,sOk?`pleine mer ${fr(M.e.ngf)} m NGF`:null].filter(Boolean).join(', ')}`,applyNow);
  add(mix?`≈ PPRi · montée ${fr(J.dref)} m, mer ${fr(J.lref)} m NGF`:`≈ PPRi · ${fr(J.dref)} m${mer?' NGF':''}`,()=>{if(mix){$j('jRiverOn').checked=$j('jSeaOn').checked=true;sl.disabled=s2.disabled=false;setH2(J.lref)}setH(J.dref)});
  if(!mer&&!mix)sts.forEach(({m,s})=>{const nm=s.nom.replace(/\s*\[.*$/,'');[['Crue médiane à '+nm,s.s[1]],['Crue haute à '+nm,s.s[2]]].filter(e=>e[1]!=null).forEach(([n,v])=>{const d=montee(m,v);if(d>=0&&d<=+sl.max)add(`${n} · montée ${fr(d)} m`,()=>setH(d))})});
  if(mix){add('Mer − 0,5 m',()=>{if($j('jSeaOn').checked)setH2(h2-0.5)});add('Mer + 0,5 m',()=>{if($j('jSeaOn').checked)setH2(h2+0.5)})}
  const rv=J.riv.length?' ('+J.riv.join(', ')+')':'';
  $j('jCal').textContent=(mix?`Deux sources : les cours d'eau${rv} montent d'une même hauteur au-dessus de leur lit relevé sur le relief (dans l'estuaire, le lit de basse mer), et la mer monte à un même niveau depuis la côte. La carte superpose les deux emprises indépendantes et retient la plus grande profondeur dans chaque maille. Elle ne calcule pas le remous de marée, les vagues, le débit ni les effets des ouvrages. Réglage de référence : montée de ${fr(J.dref)} m et une mer à ${fr(J.lref)} m NGF.`
    :mer?`Niveau de la mer unique, en mètres NGF : l'eau envahit les terrains plus bas reliés à la mer. Réglage de référence : ${fr(J.dref)} m NGF.`
    :`Montée comptée depuis le lit${rv} relevé sur le relief, supposée identique sur tout le secteur. Réglage de référence : montée de ${fr(J.dref)} m.${sts.length&&!mix?` Les repères de ${sts.map(x=>x.s.nom.replace(/\s*\[.*$/,'')).join(' et ')} sont convertis en montée au-dessus de leur lit, puis appliqués à tout le secteur.`:''}`)+(J.valid?' '+J.valid:'');
  cur.bm.visible=$j('jB').checked;cur.pts.visible=$j('jF').checked&&!!cur.np;cur.gPpr.visible=$j('jP').checked;cur.gAzi.visible=$j('jA').checked;
  $j('pCom').textContent=J.communes.map(x=>`${x.nom} (${fr(x.ha,x.ha<10?1:0)} ha)`).join(', ')||'–';
  const sb=$j('pSt');sb.innerHTML='';const all=J.stations.map(c=>ST.find(s=>s.code===c)).filter(Boolean);$j('pStS').hidden=sb.hidden=!all.length;
  all.forEach(s=>{const b=document.createElement('button');b.type='button';b.textContent=`${s.nom} · ${fr(s.h)} m${recentStation(s)?' à '+hP(s.measureTime):' (mesure ancienne)'}`;b.title='Voir l\'inondation simulée à cette station';b.onclick=()=>load(s.code,false);sb.appendChild(b)});
  $j('pCal').textContent=`Relief RGE ALTI échantillonné tous les ${J.cell} m. Zones d'aléa : ${J.nom}, ${J.src||'GéoBretagne'}. Bâtiments et routes : BD TOPO de l'IGN.`;
  $j('jEm').textContent=`Établissements situés dans une zone d'aléa du PPRi ou à moins de 50 m${J.autres?` ; ${J.autres} autres dans l'emprise de la carte, hors zone`:''}. En vue simulée, profondeur maximale parmi les 9 mailles voisines de ${cur.cellM} m de côté. Exposition officielle indiquée séparément.`;
  nowBox(J,sts,R,M,can);if(can)applyNow();
  lab.style.visibility='hidden';
}
function setup(){
  if(cur.pm)return setupP();$j('jSources').hidden=true;$j('jh').disabled=false;mode(false);legend();$j('jPt').textContent='PPRi';$j('jEm').textContent=EM0+' Mailles de '+cur.cellM+' m de côté.';$j('jhL').textContent='Hauteur à l’échelle';$j('jFl').hidden=false;
  {const sl=$j('jh');sl.min=0;sl.step=0.01}$j('jh2c').hidden=true;
  const {J,S}=cur,top=Math.ceil(S.top*10)/10;$j('jh').max=top;h=recentStation(S)?S.h:0;hTouched=false;$j('jh').value=h;
  // « Hauteur à la station, ça part d'où ? » (avis du 21/12/2026) : le curseur suit l'échelle de la station, la mesure du moment sert de point de départ.
  {const hh=$j('jhH');hh.hidden=false;hh.textContent='Hauteur lue sur l’échelle de la station, comme sur Vigicrues : ce n’est pas une montée ajoutée au niveau actuel. '+(recentStation(S)?`Maintenant : ${fr(S.h)} m (mesure de ${hP(S.measureTime)}).`:'Pas de mesure récente : le curseur part de 0.')}
  $j('jTitle').textContent='Résultat simulé à '+S.nom.replace(/\s*\[.*$/,'');$j('nSec').textContent='Secteur affiché : '+S.nom;$j('jriv').textContent=`${S.cours} · ${trTxt(S)}`;
  const pre=$j('jpre');pre.innerHTML='';
  [['Mesure récente',recentStation(S)?S.h:null],['Crue basse',S.s[0]],['Crue médiane',S.s[1]],['Crue haute',S.s[2]]].filter(e=>e[1]!=null).concat(S.max>S.s[2]+0.005?[['Record '+S.rec[0].slice(0,10).replace(/\s.*$/,''),S.max]]:[]).forEach(([n,v])=>{const b=document.createElement('button');b.type='button';b.textContent=`${n} · ${fr(v)} m`;b.onclick=()=>setH(v);pre.appendChild(b)});
  const hasP=J.pprR.length>0,hasA=J.aziR.length>0;
  document.querySelectorAll('#jugon .pp,#notice .pp').forEach(e=>e.hidden=!hasP);$j('jPl').hidden=$j('jLegP').hidden=!hasP;$j('jAl').hidden=$j('jLegA').hidden=!hasA;
  if(hasP)$j('jPn').textContent='Comparaison avec le '+(J.pprName||'PPRi');
  $j('jNgfL').hidden=$j('jNgf').hidden=J.zero==null;
  cur.bm.visible=$j('jB').checked;cur.pts.visible=$j('jF').checked;cur.gPpr.visible=$j('jP').checked;cur.gAzi.visible=$j('jA').checked;
  const d=J.zero!=null?J.zst-(J.zero+J.href):null,when='14 novembre 2026';
  $j('jCal').textContent=J.mode==='abs'?(Math.abs(d)<=0.6?`Calage : le relief levé et l'échelle concordent à ${Math.round(Math.abs(d)*100)} cm près.`:`Calage incertain : le lit relevé sur le relief est ${fr(d,1)} m au-dessus du niveau lu à l'échelle. La simulation ne déborde qu'au-delà de cet écart.`)
    :(d==null?`Calage relatif : aucune cote de zéro publiée pour cette échelle. La montée est comptée à partir du niveau du ${when}.`:`Calage relatif : la cote du zéro s'écarte de ${fr(Math.abs(d),1)} m du lit relevé sur le relief. La montée est comptée à partir du niveau du ${when}, résultat à prendre avec prudence.`);
  // Calage douteux (relief et échelle écartés de plus de 60 cm) : dit à l'écran, le détail reste dans la notice.
  {const w=J.mode==='abs'?d!=null&&Math.abs(d)>0.6:d!=null;$j('jCalW').hidden=!w;
    $j('jCalW').textContent=w?'Calage incertain entre le relief et l’échelle : résultat à prendre avec prudence (détail dans la notice).':''}
  const whenMeasured=Number.isFinite(S.measureTime)?dtLoc(new Date(S.measureTime).toISOString()):null;
  $j('jCal').textContent+=(recentStation(S)?` Mesure du ${whenMeasured}.`:whenMeasured
    ?` Mesure récente indisponible. Dernière mesure reçue le ${whenMeasured} (${fr(S.h)} m à l’échelle).`
    :' Mesure de station indisponible.');
  {const box=$j('jNow'),cl=Number.isFinite(S.measureTime)?dtLoc(new Date(S.measureTime).toISOString()):null;
    box.innerHTML=`<b class="t">Maintenant</b><div>${recentStation(S)?`<b>${escH(stNom(S))}</b> : ${fr(S.h)} m à l’échelle à ${escH(hP(S.measureTime))}${S.tl?` (${escH(S.tl)})`:''}. ${hTouched?'Bouton « Mesure récente » pour la revoir sur la carte.':'La carte montre cette hauteur.'}`:`<b>${escH(stNom(S))}</b> : pas de mesure récente${cl?` (dernière le ${escH(cl)} : ${fr(S.h)} m)`:''}.`}</div>`;box.hidden=false}
  lab.innerHTML='<b>Station</b>';
}
async function load(code,scroll){try{sessionStorage.setItem('relief-station',code)}catch(e){}
  if(cur&&cur.code===code){if(scroll)$j('jugon').scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});return}
  const S=isP(code)?null:ST.find(s=>s.code===code),my=++token;$j('jsel').value=code;msg.hidden=false;msg.textContent=S?'Chargement du relief autour de '+S.nom+'…':'Chargement du relief du '+(PNAME[code]?PNAME[code].nom:'PPRi')+'…';
  if(scroll)$j('jugon').scrollIntoView({behavior:reduce?'auto':'smooth',block:'start'});
  try{const r=await fetch('https://crues22-mcp-git.vercel.app/carte/simulation/'+code+'.json');if(!r.ok)throw new Error(r.status);const J=await r.json();if(my!==token)return;build(J,S);setup();theme();msg.hidden=true}
  catch(e){if(my===token){dispose();msg.textContent=S?'La simulation de cette station n\'a pas pu être chargée. Rechargez la page pour réessayer.':'Ce secteur PPRi n\'a pas pu être chargé. Rechargez la page pour réessayer.'}}
}
window.pilotLoad=load;window.jugRefresh=()=>{if(cur)setup()};
// Un relevé frais met à jour le scénario automatique. Une mesure absente conserve le scénario affiché.
// Secteur PPRi : les boutons de mesure et de stations suivent le relevé, les curseurs restent où ils sont.
// Secteur mixte : les sources coupées par l'utilisateur le restent.
window.jugReleve=()=>{if(!cur)return;const k=hTouched,hv=h,h2v=h2,rOn=$j('jRiverOn').checked,sOn=$j('jSeaOn').checked,man=pMan,s2min=$j('jh2').min,s2max=$j('jh2').max;setup();
  // Secteur PPRi : un réglage choisi par l'utilisateur est conservé ; sinon la carte passe à la situation actuelle du nouveau relevé
  // (y compris quand le relevé précédent ne permettait pas de la simuler, faute de marée ou de mesure récente).
  const keep=cur.pm?man:(k||!recentStation(cur.S));
  if(keep){h=hv;hTouched=k;$j('jh').value=hv}
  if(cur.pm&&keep){pAuto=false;pMan=true;$j('jh2').min=Math.min(+$j('jh2').min,+s2min);$j('jh2').max=Math.max(+$j('jh2').max,+s2max);h2=h2v;$j('jh2').value=h2v;nowState(!!cur.applyNow)}
  if(cur.pm&&keep&&cur.J.sim==='mixte'){$j('jRiverOn').checked=rOn;$j('jSeaOn').checked=sOn;$j('jh').disabled=!rOn;$j('jh2').disabled=!sOn}
  paint()};window.jugSet=t=>{if(cur&&cur.S)setH(cur.S.h+(cur.S.max-cur.S.h)*t)};
const sel=$j('jsel');
{const g1=document.createElement('optgroup');g1.label='PPR : zonage officiel';PPRI.slice().sort((a,b)=>a.nom.localeCompare(b.nom,'fr')).forEach(p=>{const o=document.createElement('option');o.value=p.code;o.textContent=`${p.nom} · ${p.cours}`;g1.appendChild(o)});
 const g2=document.createElement('optgroup');g2.label='Stations : inondation simulée';ST.filter(s=>SIM[s.code]).sort((a,b)=>a.nom.localeCompare(b.nom,'fr')).forEach(s=>{const o=document.createElement('option');o.value=s.code;o.textContent=`${s.nom} · ${s.cours}${SIM[s.code].ppr?' · PPRi':''}`;g2.appendChild(o)});
 sel.appendChild(g1);sel.appendChild(g2)}
sel.addEventListener('change',()=>load(sel.value,false));
$j('jh').addEventListener('input',e=>setH(+e.target.value));
for(const [toggle,slider] of [['jRiverOn','jh'],['jSeaOn','jh2']]){
  $j(toggle).addEventListener('change',e=>{$j(slider).disabled=!e.target.checked;if(cur&&cur.pm){pMan=true;if(pAuto){pAuto=false;nowState(!!cur.applyNow)}}paint()});
}
$j('jB').addEventListener('change',e=>{if(cur)cur.bm.visible=e.target.checked});
$j('jF').addEventListener('change',e=>{if(cur)cur.pts.visible=e.target.checked});
$j('jP').addEventListener('change',e=>{if(cur)cur.gPpr.visible=e.target.checked});
$j('jA').addEventListener('change',e=>{if(cur)cur.gAzi.visible=e.target.checked});
$j('jO').addEventListener('change',()=>{legend();if(cur)paint()});
$j('jh2').addEventListener('input',e=>setH2(+e.target.value));
function rs(){const w=el.clientWidth,hh=el.clientHeight;R.setSize(w,hh,false);R.domElement.style.width=w+'px';R.domElement.style.height=hh+'px';cam.aspect=w/hh;cam.updateProjectionMatrix()}
new ResizeObserver(rs).observe(el);
let vis=true,lastT=performance.now();new IntersectionObserver(e=>{vis=e[0].isIntersecting}).observe(el);
const pv=new THREE.Vector3();
function tick(now){const dt=Math.min(0.05,(now-lastT)/1000);lastT=now;
  if(vis&&cur){oc.update();
    if(cur.np&&cur.pts.visible){const {segs,tot,ft,fp,np,nx,ny,Zc,HB,gX,gZ,y0}=cur,D=Math.max(0,Dof()),sp=6+22*Math.min(1,cur.pm?h/Math.max(.1,cur.J.dref*1.3):h/Math.max(.1,cur.S.max)),st=cur.st,vs=cur.vs;
      for(let i=0;i<np;i++){let t=ft[i]+sp*dt;if(t>=tot)t-=tot;ft[i]=t;let a=0,b=segs.length-1;while(a<b){const m=(a+b+1)>>1;if(segs[m][5]<=t)a=m;else b=m-1}
        const s=segs[a],u=(t-s[5])/s[4],x=s[0]+(s[2]-s[0])*u,y=s[1]+(s[3]-s[1])*u,k=Math.max(0,Math.min(ny-1,Math.round(y)))*nx+Math.max(0,Math.min(nx-1,Math.round(x)));
        fp[i*3]=gX(x);fp[i*3+1]=Zc[k]*vs-y0+Math.max(0,cur.dAt?cur.dAt(k):0)*100*vs+0.35;fp[i*3+2]=gZ(y)}
      cur.fg.attributes.position.needsUpdate=true}
    pv.copy(cur.pole.position);pv.y+=8;pv.project(cam);
    if(cur.pm)lab.style.visibility='hidden';else if(pv.z>1||Math.abs(pv.x)>1.05||Math.abs(pv.y)>1.05)lab.style.visibility='hidden';else{lab.style.visibility='visible';lab.style.left=((pv.x+1)/2*el.clientWidth)+'px';lab.style.top=((1-pv.y)/2*el.clientHeight)+'px'}
    const showE=$j('jE').checked;cur.eg.visible=showE;
    cur.eL.forEach(o=>{pv.copy(o.g.position);pv.y+=10.5*o.g.scale.y;pv.project(cam);
      if(!showE||pv.z>1||Math.abs(pv.x)>1.05||Math.abs(pv.y)>1.05)o.t.style.visibility='hidden';else{o.t.style.visibility='visible';o.t.style.left=((pv.x+1)/2*el.clientWidth)+'px';o.t.style.top=((1-pv.y)/2*el.clientHeight)+'px'}});
    R.render(sc,cam)}
  requestAnimationFrame(tick)}
rs();theme();requestAnimationFrame(tick);
{let keep=null;try{keep=sessionStorage.getItem('relief-station')}catch(e){}
 // Lien « Simuler une inondation ici » du site : /relief/?station=CODE ouvre ce secteur.
 keep=new URLSearchParams(location.search).get('station')||keep;const init=keep&&(ST.some(x=>x.code===keep)||PNAME[keep])?keep:SIM.J110301001?'J110301001':sel.value;load(init,false)}
})();

// ---------- direct : bandeau d'état et nouvelles mesures ----------
// Le simulateur est déjà affiché ; les relevés arrivent de index.html (window.__REL) et sont appliqués sur place, avec leur heure de mesure.
(()=>{
  const bar=document.getElementById('live'),REL=window.__REL||{d:null,state:'erreur',err:'chargeur absent'};
  const show=(html,btn,act,info)=>{bar.innerHTML=html+(btn?` <button type="button">${btn}</button>`:'');bar.classList.toggle('info',!!info);bar.hidden=false;const b=bar.querySelector('button');if(b)b.onclick=act};
  const hide=()=>{bar.hidden=true;bar.innerHTML='';bar.classList.remove('info')};
  const reload=()=>location.reload();
  // Applique un relevé s'il est plus récent que celui affiché : mêmes calculs qu'au chargement, puis horodatage et simulateur.
  function apply(d){
    if(!d||!d.h||!Object.keys(d.h).length)return false;
    if(LIVE&&(d.t===RELEVE.t||Date.parse(d.t)<=Date.parse(RELEVE.t||0)))return false;
    setReleve(d);
    stamp();
    if(window.jugReleve)window.jugReleve();
    return true}
  function status(){
    const st=REL.state;
    stamp();
    // Lecture en cours ou mise à jour d'un relevé ancien : dites par l'horodatage (stamp), sans bandeau.
    if(st==='attente')hide();
    else if(!LIVE)show(`<b>Mesures en direct indisponibles</b>${REL.err?` (${REL.err})`:''}. La carte affiche le relevé de secours du ${SNAP.date} à ${SNAP.heure} : ne pas s'en servir pour juger de la situation en cours. Nouvel essai automatique à ${hhmm(REL.next)}.`,'Réessayer',reload);
    else if(st==='ancien')show(`<b>Relevé du ${SNAP.date} à ${SNAP.heure}</b> : la mise à jour n'a pas abouti à temps (Hub'Eau lent). Nouvel essai automatique à ${hhmm(REL.next)}.`,'Réessayer',reload);
    else hide()}
  // Prochaine relecture : son heure est affichée ; page cachée à cette heure, relecture dès son retour.
  let minuteur;
  const armer=()=>{REL.next=Date.now()+300000;clearTimeout(minuteur);minuteur=setTimeout(lire,300050)};
  armer();
  REL.cb=()=>{try{apply(REL.d)}finally{status()}};
  if(REL.d&&REL.d.t!==RELEVE.t)apply(REL.d);
  status();
  // Toutes les 5 minutes : nouvelles mesures ? Elles s'appliquent sur place, sans recharger la page ni bouger la vue.
  function lire(){if(document.hidden||Date.now()<REL.next)return;
    armer();status();
    fetch('/api/relief?r='+Date.now(),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(!d||!d.h||!d.live)return;
      if(apply(d)){REL.d=d;REL.err=null;REL.state='frais';status()}}).catch(()=>{})}
  document.addEventListener('visibilitychange',lire);
})();

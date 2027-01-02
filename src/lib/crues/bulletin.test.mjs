import assert from "node:assert/strict";
import test from "node:test";
import { composeBulletin, signalerInconnu, enjeuxRequests, etaS1, finFenetre } from "./bulletin.mjs";

const AT = "2026-11-30T15:30:00Z"; // 16:30 à Paris

const station = (over) => ({
  code: "J151301001",
  name: "St-Julien [La Saudraie]",
  river: "Gouët",
  veille: true,
  heightM: 0.36,
  observedAt: "2026-11-30T15:15:00Z",
  cmh: 0,
  s1: 1.95,
  s1Label: "crue du 19/02/2026",
  age: null,
  forecastMax: null,
  ...over,
});

const calm = (over = {}) => ({
  at: AT,
  vigilance: {
    troncons: [
      { code: "BT14", label: "Trieux - Leff - Gouët", level: 0 },
      { code: "BT15", label: "Gouessant - Arguenon - Rance", level: 0 },
    ],
    bulletin: { comment: "Pas de vigilance particulière requise.", nextUpdate: "01.12.2026 à 10h00" },
  },
  apic: { error: null, echeance: "Lundi 30 novembre à 16h30", communes: [] },
  flash: { error: null, echeance: "Lundi 30 novembre à 16h30", communes: [] },
  stations: [
    station(),
    station({ code: "J520211001", name: "Kerien [Kerlouët]", river: "Blavet", veille: false, heightM: 0.16, s1: 0.72, s1Label: null }),
    station({ code: "J522401002", name: "Ste-Tréphine [Trozulon]", river: "Sulon", veille: false, heightM: null, cmh: null, age: "depuis 4 j 18 h" }),
  ],
  zones: [
    { id: "st-brieuc", name: "Saint-Brieuc", rivers: ["Gouessant", "Gouët", "Ic"], sol: { v: 1.02, mot: "plein", jour: "29 novembre" }, days: [{ date: "2026-11-30", mm: 1 }, { date: "2026-12-01", mm: 6 }, { date: "2026-12-02", mm: 2 }] },
  ],
  coast: {
    harbor: "Perros-Guirec",
    coeffAvailable: false,
    highs: [{ t: "2026-11-30T22:16:00Z", h: 8.07, coeff: null, hpa: 1023, surgeCm: -10, gust: 25, onshore: false }],
  },
  pressure: { hpa: 1015, t: "2026-12-02T12:00:00Z", gust: 30 },
  ...over,
});

test("calme : une phrase de titre, une ligne de ce qui a été regardé, pas de redite de la carte", () => {
  const b = composeBulletin(calm());
  assert.equal(b.etat, "calme");
  assert.equal(b.points.length, 0);
  assert.equal(b.surveiller.length, 0);
  assert.match(b.titre, /^Situation calme/);
  assert.match(b.calme, /^Vigilance verte sur les 2 tronçons/);
  assert.match(b.calme, /la plus proche : Blavet à Kerien, à 56 cm/);
  // Ni la liste des tronçons, ni la phrase du SPC, ni le détail des 27 stations.
  assert.doesNotMatch(b.text, /BT14|Pas de vigilance particulière requise|Saudraie/);
  assert.ok(b.text.split("\n").length <= 4, b.text);
});

test("calme : une station sans S1 publié est comptée sous sa plus basse crue connue, sans code", () => {
  const jugon = station({ code: "J802231003", name: "Jugon-les-Lacs [Bois Léard]", river: "Arguenon", veille: false, heightM: 0.9, s1: 2.12, s1Publie: false, s1Label: null });
  const b = composeBulletin(calm({ stations: [...calm().stations, jugon] }));
  assert.match(b.calme, /3 stations sous leur plus basse crue connue/);
  assert.match(b.calme, /à 56 cm sous sa plus basse crue connue\)/);
  const near = composeBulletin(calm({ stations: [{ ...jugon, heightM: 1.95 }] }));
  assert.match(near.points[0].texte, /à 17 cm sous sa plus basse crue connue \(2,12 m\)/);
});

test("non vu : stations muettes nommées, coefficients non disponibles", () => {
  const b = composeBulletin(calm());
  assert.match(b.angles, /1 station sans mesure récente : Ste-Tréphine \(depuis 4 j 18 h\)/);
  assert.match(b.angles, /coefficients de marée non disponibles/);
});

test("rivière en hausse : S1 atteint dans l'horizon au rythme actuel ⇒ point fort daté", () => {
  const s = station({ heightM: 1.7, cmh: 5 }); // 25 cm à 5 cm/h = 5 h
  assert.equal(etaS1(s, AT), "2026-11-30T20:15:00.000Z");
  const b = composeBulletin(calm({ stations: [s] }));
  assert.equal(b.etat, "vigilance");
  assert.equal(b.points[0].niveau, "fort");
  assert.match(b.points[0].texte, /Gouët à St-Julien : 1,70 m, \+5,0 cm\/h\. Au rythme actuel, le niveau de la crue de 2026 \(1,95 m\) serait atteint vers aujourd’hui 21:15/);
});

test("rivière au-dessus de S1 ⇒ point fort avec la crue de référence", () => {
  const b = composeBulletin(calm({ stations: [station({ heightM: 2.01, cmh: 2 })] }));
  assert.match(b.points[0].texte, /au-dessus de la plus basse crue connue \(crue du 19\/02\/2026, 1,95 m\), \+2,0 cm\/h/);
});

test("proche de S1 sans baisse ⇒ point moyen ; en baisse ⇒ rien", () => {
  const near = composeBulletin(calm({ stations: [station({ heightM: 1.75, cmh: 0 })] }));
  assert.match(near.points[0].texte, /à 20 cm sous la crue de 2026/);
  assert.equal(near.points[0].niveau, "moyen");
  const falling = composeBulletin(calm({ stations: [station({ heightM: 1.75, cmh: -2 })] }));
  assert.equal(falling.points.length, 0);
});

test("pluie prévue sur sol plein ⇒ à surveiller, avec les rivières du secteur", () => {
  const zones = [{ id: "st-brieuc", name: "Saint-Brieuc", rivers: ["Gouessant", "Gouët", "Ic"], sol: { v: 1.02, mot: "plein", jour: "29 novembre" }, days: [{ date: "2026-11-30", mm: 2 }, { date: "2026-12-01", mm: 18 }, { date: "2026-12-02", mm: 4 }] }];
  const b = composeBulletin(calm({ zones }));
  assert.equal(b.surveiller.length, 1);
  assert.match(b.surveiller[0].texte, /Saint-Brieuc : 18 mm prévus demain, sur la journée entière \(24 mm sur 3 jours, aujourd’hui compris\), sol plein le 29 novembre \(indice 1,02\)\. Gouessant, Gouët et Ic peuvent réagir vite\./);
});

test("même pluie sur sol qui n’est pas plein ⇒ rien", () => {
  const zones = [{ id: "lannion", name: "Lannion", rivers: ["Jaudy"], sol: { v: 0.99, mot: "très humide", jour: "29 novembre" }, days: [{ date: "2026-12-01", mm: 18 }] }];
  assert.equal(composeBulletin(calm({ zones })).surveiller.length, 0);
});

test("grande marée et dépression à pleine mer ⇒ à surveiller, fort", () => {
  const coast = {
    harbor: "Perros-Guirec",
    coeffAvailable: true,
    highs: [{ t: "2026-12-01T10:39:00Z", h: 9.7, coeff: 98, hpa: 990, surgeCm: 23, gust: 85, onshore: true }],
  };
  const b = composeBulletin(calm({ coast, pressure: { hpa: 990, t: "2026-12-01T10:00:00Z", gust: 85 } }));
  const pm = b.surveiller.find((x) => x.id.startsWith("pm-"));
  assert.equal(pm.niveau, "fort");
  assert.match(pm.texte, /Pleine mer demain 11:39 \(Perros-Guirec, cote ≈ 9,70 m\) : coeff 98, pression 990 hPa, surcote barométrique ≈ \+23 cm et rafales 85 km\/h de vent de mer/);
  // La source de la marée est celle qui a été lue, connecteur ou secours.
  const source = (s) => composeBulletin(calm({ coast: { ...coast, source: s } })).surveiller.find((x) => x.id.startsWith("pm-")).source;
  assert.match(source("api-maree.fr"), /^api-maree\.fr \(marée\), Open-Meteo \(pression, vent\)( ;|$)/);
  assert.match(source("Open-Meteo Marine recalé SHOM"), /^Open-Meteo Marine recalé SHOM \(marée\), .*api-maree\.fr \(coefficient\)/);
  // Le creusement n'est pas répété à part quand il est déjà dans la ligne côtière.
  assert.ok(!b.surveiller.some((x) => x.id === "creusement"));
});

test("surcote du Shom : signalée même si la pression est haute, sans jargon, source citée", () => {
  const pm = { t: "2026-12-01T10:39:00Z", h: 9.1, coeff: 85, hpa: 1016, surgeCm: 45, surgeShom: "modèle au plus près du port", gust: 60, onshore: true };
  const b = composeBulletin(calm({ coast: { harbor: "Perros-Guirec", coeffAvailable: true, highs: [pm] } }));
  const x = b.surveiller.find((y) => y.id.startsWith("pm-"));
  assert.equal(x.niveau, "fort");
  assert.match(x.texte, /coeff 85 et mer plus haute d’environ 45 cm que la marée calculée \(vent et pression\)\./);
  assert.doesNotMatch(x.texte, /barométrique|hPa/);
  assert.match(x.source, /Shom \(surcote prévue, modèle au plus près du port\)/);
  // Mer plus basse que la marée calculée : rien à signaler.
  assert.equal(composeBulletin(calm({ coast: { harbor: "Perros-Guirec", coeffAvailable: true, highs: [{ ...pm, surgeCm: -6 }] } })).surveiller.length, 0);
});

test("vigilance jaune ⇒ point avec la première phrase du SPC et l'heure du prochain bulletin", () => {
  const vigilance = {
    troncons: [{ code: "BT14", label: "Trieux - Leff - Gouët", level: 1 }],
    bulletin: { comment: "Montée des eaux attendue sur le Gouët cette nuit. Pic demain matin.", nextUpdate: "01.12.2026 à 10h00" },
  };
  const b = composeBulletin(calm({ vigilance }));
  assert.match(b.points[0].texte, /^Vigilance crues : jaune sur Trieux - Leff - Gouët\. Vigicrues : « Montée des eaux attendue sur le Gouët cette nuit\. » Prochain bulletin au plus tard le 01\.12\.2026 à 10h00\./);
  assert.equal(b.points[0].resume, "vigilance jaune sur Trieux - Leff - Gouët");
});

test("vigilance : chaque tronçon garde son niveau, le titre ne met pas tout le monde en orange (rejeu du 18/02/2026)", () => {
  const vigilance = {
    troncons: [
      { code: "BT13", label: "Leguer - Guindy - Jaudy", level: 1 },
      { code: "BT14", label: "Trieux - Leff - Gouët", level: 1 },
      { code: "BT5", label: "Blavet", level: 2 },
      { code: "BT7", label: "Oust", level: 1 },
    ],
    bulletin: null,
  };
  const b = composeBulletin(calm({ vigilance }));
  assert.equal(b.points[0].texte, "Vigilance crues : orange sur Blavet ; jaune sur Leguer - Guindy - Jaudy, Trieux - Leff - Gouët et Oust.");
  assert.match(b.titre, /^Vigilance orange sur Blavet, jaune sur 3 autres tronçons\./);
  assert.doesNotMatch(b.titre, /orange sur BT13|orange sur .*Oust/);
});

test("APIC : communes nommées, niveau 2 ⇒ fort", () => {
  const apic = { error: null, echeance: "16h30", communes: [{ nom: "Plérin", niveau: 2 }, { nom: "Binic", niveau: 1 }] };
  const b = composeBulletin(calm({ apic }));
  assert.equal(b.points[0].niveau, "fort");
  assert.match(b.points[0].texte, /Alerte pluies intenses : 2 communes du 22 \(Plérin, Binic\), créneau 16h30/);
});

test("titre : nomme les deux faits les plus graves, puis le compte", () => {
  const s = station({ heightM: 1.7, cmh: 5 });
  const zones = [{ id: "st-brieuc", name: "Saint-Brieuc", rivers: ["Gouët"], sol: { v: 1.12, mot: "gorgé d’eau", jour: "29 novembre" }, days: [{ date: "2026-12-01", mm: 22 }] }];
  const b = composeBulletin(calm({ stations: [s], zones }));
  assert.equal(
    b.titre,
    `Gouët à St-Julien pourrait atteindre le niveau de la crue de 2026 vers 21:15 et 22 mm demain sur sol plein de Saint-Brieuc. 1 point sensible, 1 évolution à surveiller d’ici ${finFenetre(b.at)}.`,
  );
});

test("établissements : périmètres demandés pour les seuls points signalés", () => {
  assert.deepEqual(enjeuxRequests(calm()), []);
  const s = station({ heightM: 1.7, cmh: 5 });
  const coast = { harbor: "Perros-Guirec", coeffAvailable: true, highs: [{ t: "2026-12-01T10:39:00Z", h: 9.7, coeff: 98, hpa: 990, surgeCm: 23, gust: 85, onshore: true }] };
  assert.deepEqual(enjeuxRequests(calm({ stations: [s], coast })), ["station:J151301001", "littoral"]);
});

test("établissements : en zone nommés avec commune, places et aléa ; proximité comptée", () => {
  const s = station({ heightM: 1.7, cmh: 5 });
  const enjeux = {
    "station:J151301001": {
      perimetre: "tronçon BT14",
      en_zone: [
        { nom: "EHPAD LES MAGNOLIAS", commune: "PONTRIEUX", places: 68, detail: "aléa fort" },
        { nom: "Ecole primaire publique F. Leizour", commune: "Guingamp", places: null, detail: "aléa moyen" },
      ],
      proximite: 2,
    },
  };
  const b = composeBulletin(calm({ stations: [s], enjeux }));
  assert.match(
    b.points[0].texte,
    /Établissements sensibles en zone inondable : EHPAD LES MAGNOLIAS \(PONTRIEUX, 68 places, aléa fort\), Ecole primaire publique F\. Leizour \(Guingamp, aléa moyen\) ; 2 autres à moins de 50 m d’une zone\./,
  );
  assert.match(b.points[0].source, /connecteur Crues 22/);
});

test("établissements : périmètre dit (tout le tronçon), liste non répétée pour une 2e station du même tronçon (rejeu du 18/02/2026)", () => {
  const troncon = {
    perimetre: "tronçon BT14",
    zone: "le tronçon BT14 (48 communes)",
    en_zone: [{ nom: "EHPAD LES MAGNOLIAS", commune: "PONTRIEUX", places: 68, detail: "aléa fort" }],
    proximite: 0,
  };
  const stations = [
    station({ heightM: 1.7, cmh: 5 }),
    station({ code: "J171171001", name: "St-Péver [Pont Locminé]", river: "Trieux", heightM: 1.5, cmh: 2, s1: 1.74, s1Label: null }),
  ];
  // Le connecteur ajoute la commune de la station quand le RIC ne la liste pas : 48 et 47 communes.
  const autre = { ...troncon, zone: "le tronçon BT14 (47 communes)" };
  const b = composeBulletin(calm({ stations, enjeux: { "station:J151301001": troncon, "station:J171171001": autre } }));
  const [a, c] = b.points;
  assert.match(a.texte, /Établissement sensible en zone inondable sur le secteur de vigilance \(48 communes\) : EHPAD LES MAGNOLIAS/);
  assert.match(c.texte, /Établissements sensibles sur le secteur de vigilance : voir plus haut\.$/);
  assert.doesNotMatch(c.texte, /MAGNOLIAS/);
});

test("S1 : à égalité au cm, « au niveau de », pas « au-dessus de » (Saudraie 1,949 m le 19/02/2026)", () => {
  const b = composeBulletin(calm({ stations: [station({ heightM: 1.95, cmh: 0.5 })] }));
  assert.match(b.points[0].texte, /1,95 m, au niveau de la plus basse crue connue/);
  assert.equal(b.points[0].resume, "Gouët à St-Julien au niveau de la crue de 2026");
  const above = composeBulletin(calm({ stations: [station({ heightM: 1.97, cmh: 0.5 })] }));
  assert.match(above.points[0].texte, /au-dessus de la plus basse crue connue/);
});

test("établissements : pleine mer à risque ⇒ PPR de submersion nommés ; périmètre non lu ⇒ rien d'inventé", () => {
  const coast = { harbor: "Perros-Guirec", coeffAvailable: true, highs: [{ t: "2026-12-01T10:39:00Z", h: 9.7, coeff: 98, hpa: 990, surgeCm: 23, gust: 85, onshore: true }] };
  const lu = composeBulletin(calm({ coast, enjeux: { littoral: { perimetre: "", en_zone: [{ nom: "Collège Thalassa", commune: "Erquy", places: null, detail: "zone Bleu 2100" }], proximite: 1 } } }));
  const pm = lu.surveiller.find((x) => x.id.startsWith("pm-"));
  assert.match(pm.texte, /Zones de submersion : baie de Saint-Brieuc, Perros-Guirec et Erquy–Pléneuf-Val-André\. Établissement sensible en zone inondable : Collège Thalassa \(Erquy, zone Bleu 2100\) ; 1 autre à moins de 50 m/);
  const nonLu = composeBulletin(calm({ coast, enjeux: { littoral: null } }));
  assert.doesNotMatch(nonLu.surveiller.find((x) => x.id.startsWith("pm-")).texte, /Établissement|Aucun établissement/);
});

test("fenêtre de 72 h : date et heure de fin en clair, heure de Paris", () => {
  assert.equal(finFenetre("2026-12-28T08:53:00Z"), "jeudi 31 décembre à 9 h 53");
  assert.equal(finFenetre("2026-12-28T09:00:00Z"), "jeudi 31 décembre à 10 h");
  // Passage à l'heure d'été le 29/03 : 22 h 30 UTC le 30/03 = 0 h 30 à Paris le 31.
  assert.equal(finFenetre("2026-03-27T22:30:00Z"), "mardi 31 mars à 0 h 30");
});

test("bulletin : sans vigilance, hauteurs ni pluie, jamais « calme »", () => {
  const briques = { at: "2027-01-02T11:00:00Z", stations: [], vigilance: null, apic: null, flash: null, zones: [], coast: null, pressure: null };
  const b = signalerInconnu(composeBulletin(briques), briques);
  assert.equal(b.etat, "inconnu");
  assert.match(b.titre, /^Situation inconnue : la vigilance/);
  assert.doesNotMatch(b.text, /Situation calme/);
});

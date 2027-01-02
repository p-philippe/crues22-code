# Crues 22

Démonstrateur développé sous licence libre (EUPL-1.2) avec des données libres
d’accès, pour favoriser le développement de projets et de services innovants.
Il réunit, pour les crues des Côtes-d’Armor, la carte des 27 stations, la
vigilance Vigicrues, la météo, la saturation des sols, les marées et des webcams.

En ligne : **https://crues22.vercel.app**.

Mode d’emploi pour les lecteurs du site : [`docs/notice-utilisation.md`](docs/notice-utilisation.md),
servi tel quel sur `/notice` (`src/routes/notice.tsx`, converti par `marked` à la
construction ; bouton « Notice » du bandeau). Modifier le fichier suffit.

Visite guidée en 3D : `public/explication/`, servie sur `/explication/` (page
autonome, commentée à voix haute ; three.js r128 en copie locale, données du
19 décembre 2026 dans `donnees.js`, narration `visite.mp3`, vues fixes `vues/`
pour les navigateurs sans WebGL ou réglés en mouvement réduit). Liée depuis
l’introduction de la notice.

## Stations et seuils : repris du connecteur Crues 22

`src/lib/crues/stations.json` (importé par `catalog.ts`) n’est plus tenu à la
main pour les seuils `s1`, `s2`, `s3`, les crues (`floods`) et le tronçon
(`troncon`) : `scripts/sync-catalogue.mjs` les recopie depuis le catalogue
public du connecteur Crues 22 (`https://crues22-mcp-git.vercel.app/stations.json`),
et la tâche GitHub `.github/workflows/catalogue.yml` le relance chaque lundi.

- s1, s2, s3 = hauteurs des trois plus hautes crues de référence publiées par
  le SPC Vilaine et côtiers bretons dans Hydroportail, avec leur libellé.
- `s1: null` quand la station n’en a que deux (Jugon-les-Lacs) : l’alerte de
  franchissement prend alors le premier repère publié.
- `troncon: null` pour une station rattachée à aucun tronçon par Vigicrues
  (Binic) ; `TRONCON_CODES` est déduit des stations (il inclut désormais BT2,
  l’Aulne, pour Trébrivan).
- Date du relevé : `src/lib/crues/catalogue-meta.json`.

Nom affiché, cours d’eau, prévision et coordonnées restent tenus dans
`stations.json`.

Les seuils changent ce que le bulletin aurait dit pendant la crue de février
2026 : la recopie réécrit aussi la référence du rejeu
(`scripts/rejeu/fevrier-2026/reference.json`), dont le diff dans le commit
montre l’effet heure par heure.

## Vérifications à chaque modification

`.github/workflows/verifications.yml` tourne sur chaque pull request (pas une
seconde fois après la fusion) : types (`npm run typecheck`), lint (`npm run lint`),
tests (`npm test`) et construction (`npm run build`). Un échec se voit sur la
pull request avant la fusion.

`npm test` comprend le **rejeu de la crue de février 2026** : le bulletin est
recalculé heure par heure du 10 au 21 février par le même code que
`/api/situation`, depuis un jeu de données versionné
(`scripts/rejeu/fevrier-2026/sources.json.gz`, ~150 ko), puis comparé à la
référence. Le test dit quelles heures changent et en quoi (état, points,
titre, première ligne du texte qui diffère). Il échoue aussi si la crue n’est
plus vue (pointes du 12 et du 19 février au-dessus de S1, retour au calme le
21), même avec une référence réécrite.

Quand un changement du bulletin est voulu :

```bash
npm run rejeu:reference   # réécrit reference.json ; relire son diff avant de committer
```

Le jeu de données contient les hauteurs, les prévisions de pluie, pression et
vent telles qu’elles étaient connues à chaque heure, l’humidité des sols, le
niveau de la mer et les bulletins du SPC. Pour le refaire depuis les sources :
`scripts/rejeu/telecharger.sh`, puis
`npm run rejeu:reference -- --compacter scripts/rejeu/donnees/fevrier-2026`.

## Sonde du site

`scripts/sonde.mjs` lit le site en ligne comme un visiteur ; la tâche GitHub
`.github/workflows/sonde.yml` la lance **toutes les 6 heures** : sonde légère,
sauf à 03 h 47 UTC, sonde complète (qui comprend la légère). Règles dans `scripts/sonde-regles.mjs`,
testées par `scripts/sonde.test.mjs`.

- Sonde légère : les API (`hydro`, `vigilance`, `situation`, `prevision-j0`,
  `relief`) et les pages répondent ; les relevés sont récents (un relevé ancien
  est relu hors cache, comme le fait le navigateur) ; la vigilance du site n’est
  **jamais plus basse que celle du flux officiel InfoVigiCru**, lu directement.
- Sonde complète : en plus, les pages ouvertes dans Chrome (erreurs JavaScript,
  carte dessinée, relevé de secours de la carte 3D, captures gardées 7 jours) et
  les coefficients de marée (clé `API_MAREE_KEY`).
- Avant de conclure à une erreur, tout est relu 90 s plus tard. Une erreur ouvre
  le ticket « Sonde du site : anomalie » (ou « Sonde complète… »), complété
  seulement si l’anomalie change, refermé seul au retour à la normale
  (`scripts/sonde-ticket.mjs`). Un avertissement (Hub’Eau en retard, Vigicrues
  illisible : le site l’affiche daté ou « non lu ») reste dans le résumé du passage.
- Le rapport donne aussi la situation : vigilance, APIC, Flash, stations
  au-dessus de leur premier repère.

```bash
node scripts/sonde.mjs                      # sonde légère, rapport à l’écran
node scripts/sonde.mjs --complet --captures captures   # avec Playwright installé
```

GitHub ne garantit pas l’heure des tâches planifiées : la recopie du lundi
(06 h 53 UTC) est partie en novembre et décembre 2026 avec 12 à 20 h de retard.
Si la sonde ne tient pas le rythme de 6 heures, la passer sur les Schedules de
Vercel (au quart d’heure près).

## Archive horaire

Ce que le site affiche et qu’aucune source ne garde : vigilance par tronçon et
phrase du SPC, APIC et Vigicrues Flash (communes et niveaux), prévisions
officielles Vigicrues, prévision expérimentale du jour, bulletin Crues 22. Les
hauteurs n’y sont pas (Hydroportail les archive). De quoi rejouer en entier le
prochain épisode et noter la prévision expérimentale après coup.

- Passage horaire : Schedule Vercel « archive » (`7 * * * *`, à ± 15 min sur
  l’offre gratuite), déclaré dans `vite.config.ts` (sortie Nitro, pas de
  `vercel.json`), qui appelle `POST /api/archive` (`src/routes/api/archive.ts`,
  `src/lib/server/archive.server.ts`). Règles : `src/lib/crues/archive.mjs`,
  testées par `archive.test.mjs`.
- Stockage : magasin Vercel Blob **privé** des avis, sous `archives/` :
  `vigilance/AAAA/MM/JJ/HHmmZ.json` (instantané, environ 5 Ko) et
  `prevision-j0/AAAA-MM-JJ.json` (une émission, environ 45 Ko).
- **Quota** : l’offre gratuite compte 2 000 écritures Blob par mois, avis
  compris, et coupe le magasin 30 jours au-delà. L’instantané n’est donc écrit
  que si ce qui compte a changé (empreinte, sans les dates de lecture), jamais
  deux fois en moins de 40 min ; la prévision, une fois par émission. Par temps
  calme, environ 3 écritures par jour (bulletins de 10 h et 16 h, prévision) ;
  au pire, une par heure (moins de 800 par mois).
- Seul le déploiement de production écrit ; un aperçu dit ce qu’il écrirait.
  `GET /api/archive?essai=1` : même chose, sans rien écrire (avec `CRON_SECRET` ou la clé de lecture).
  `GET /api/archive` : état (dernier passage, dernière écriture), vérifié par la
  sonde (erreur si aucun passage depuis 3 h).
- Sécurité : avec la variable d’environnement `CRON_SECRET` (16 caractères au
  moins), seul le Schedule peut lancer un passage ; sans elle, un passage est
  accepté au plus toutes les 10 min, et n’écrit de toute façon que ce qui a changé.
- Relecture : `node scripts/lire-archives.mjs <cle-privee.pem> 2026-12-01 [2026-12-31]`
  (clé de lecture des avis, requête signée), un fichier par instantané dans
  `archives-crues22/`.

## Simulation : `/relief/`

Page statique (three.js r128), servie depuis `public/relief/`, ouverte par « Simuler une
inondation » (carte, fiche de station, onglet Rivières). Depuis le 26/12/2026, elle s’ouvre directement sur la
simulation des inondations : la carte 3D du département (synthèse, colonnes
des stations, densité de population, barrages, curseur des 48 h) a été
retirée, ses informations étant dans les onglets du site.

- `index.html` lit le relevé en direct sur `/api/relief`
  (`src/lib/server/relief.server.ts`, cache 2 min) puis charge `app.js` :
  hauteurs Hub’Eau et tendance sur 3 h, utilisées par la « situation
  actuelle » et le scénario automatique du simulateur ;
- si l’API ne répond pas, la page affiche un relevé de secours daté (écrit
  dans `app.js`), avec un bandeau ;
- le serveur répond avec son dernier relevé et le recalcule en arrière-plan :
  si le relevé reçu a plus de 8 min, la page attend le nouveau (45 s au plus,
  relectures hors cache CDN) ;
- sous l’heure du relevé, une ligne dit ce qui manque : la station sans mesure
  depuis plus de 2 h (« Hémonstoir : pas de mesure depuis 05h10 »), ou la
  source non lue (marée, connecteur) ; le détail est dans la notice ;
- fond clair pour tous, comme le site, même sur un appareil réglé en sombre ;
- toutes les 5 minutes, nouvelles mesures, appliquées sur place sans bouger la
  vue ; l’heure de la prochaine relecture est affichée à côté de celle du relevé ;
- l’écran montre le secteur choisi (station ou PPR), la situation actuelle,
  les bâtiments, établissements et routes atteints, et le zonage officiel.
  Le reste (calage, comparaison simulation / PPRi, marée, données, méthode et
  limites, sources) est dans la fenêtre « Notice » (`<dialog id="notice">`) ;
  `app.js` y écrit les parties qui dépendent du relevé et du secteur affiché.
  Un calage incertain reste signalé à l’écran ;
- `stations.json` (repères de crue) est recopié chaque lundi par
  `scripts/sync-catalogue.mjs` ; `sim/*.json` contient les simulations
  d’inondation par station et les secteurs PPR, précalculés.
- 11 secteurs PPR : les 9 PPRi publiés sur GéoBretagne, et 2 PPR submersion
  marine publiés sur Géo-IDE (standard COVADIS), Perros-Guirec
  et Erquy–Pléneuf-Val-André, construits par `scripts/relief-ppr.py`
  (Python 3, numpy, Pillow) au même format :
  - relief RGE ALTI (service d’altimétrie de la Géoplateforme) ;
  - mer = absence de donnée reliée au bord, plus l’estran de la BD TOPO ;
  - bâtiments, routes, cours d’eau (BD TOPO) et communes (Admin Express) ;
  - établissements sensibles du connecteur Crues 22.

  La montée des cours d’eau est comptée au-dessus du lit vers lequel chaque
  cellule s’écoule (HAND, cuvettes comblées). Le niveau de la mer est calé sur
  les zones de submersion, borné à 4–7,5 m NGF ; la montée des cours d’eau est
  calée sur les zones de débordement.

  | Secteur | Calage | Recouvrement | Enveloppe atteinte |
  | --- | --- | --- | --- |
  | Perros-Guirec | mer 6,55 m NGF, montée 0,16 m | 0,35 | 74 % |
  | Erquy–Pléneuf-Val-André | mer 7,5 m NGF, montée 1,28 m | 0,54 | 82 % |

  `python3 scripts/relief-ppr.py CHEMIN/crues22-mcp-code/data/enjeux.json` refait
  les deux secteurs et imprime leurs entrées pour la liste `PPRI` de `app.js`.

## Développer

```bash
npm ci
npm run dev      # http://localhost:8080
npm run build    # sortie Vercel dans .vercel/output
npm test         # tests, dont le rejeu de février 2026
```

Node 22 ou 24. Pile : TanStack Start (React 19), Vite, Tailwind 4, Leaflet,
Zustand ; graphiques SVG écrits à la main (`src/components/crues/charts.tsx`).
Thème clair, polices du système (rien à télécharger), fond de carte Plan IGN v2
de la Géoplateforme (licence ouverte, sans clé).

## Cache des API

`cached()` (`src/lib/server/http.ts`) garde chaque lecture dans le Runtime Cache
de Vercel, partagé entre instances et conservé d'un déploiement à l'autre :
réponse immédiate, même périmée (elle reste datée), et recalcul en arrière-plan
(`waitUntil`). Hub'Eau met 10 à 30 s à répondre : aucun visiteur n'attend ce
recalcul, sauf la toute première lecture. `SCHEMA` change quand la forme des
données change. Le navigateur relit 20 s plus tard (3 fois au plus) quand la
lecture reçue est ancienne, et un bandeau le signale. Pas d’authentification ni de base : le journal est gardé
dans le `localStorage` du navigateur (`v22-journal`).

## Code utile

| Emplacement | Rôle |
| --- | --- |
| `src/components/crues/` | Écrans : carte, tableau des stations, fiche station, bulletin, prévision 48 h, météo, sols, webcams |
| `src/lib/crues/` | Catalogue des 27 stations, bulletin, couleurs, marées |
| `src/lib/server/` | Récupération côté serveur (Hub’Eau, Vigicrues, Open-Meteo…) |
| `src/routes/api/` | API du site : `hydro`, `vigilance`, `meteo-pack`, `meteo-commun`, `previsions`, `prevision-j0`, `coefficient`, `bulletin`, `situation`, `relief`, `avis`, `archive` |


## Sources de données

| API | Origine |
| --- | --- |
| `/api/hydro` | Hub’Eau `observations_tr` (H + Q), par paquets de 4 stations ; tracés et niveaux `InfoVigiCru.geojson`. Dernière lecture valide resservie (`stale`) si Hub’Eau ne répond pas ; cache CDN 1 min + 15 min périmé |
| `/api/vigilance` | Connecteur MCP Crues 22 (`get_summary`) : niveaux officiels, heure du bulletin, APIC, Vigicrues Flash ; phrase du bulletin du SPC (`bulletin_local/8`) |
| `/api/meteo-pack` | Open-Meteo (Saint-Brieuc, Lannion, Guingamp, Loudéac, Dinan) ; `sols` : indice de Météo-France (SIM2) à ces villes, par le connecteur, vide si non lu |
| `/api/meteo-commun` | Lecture commune de la météo, faite **une fois par heure** par le connecteur (`/commun/meteo.json`, dès HH:05) et la même pour Crues 22, Eau 22 et Ruissellement 22 ; `src/lib/server/meteo.server.ts` lit Open-Meteo lui-même si elle manque ou date de plus de 2 h |
| Carte Météo (navigateur) | Lue par la page chez le connecteur Crues 22, sans passer par le site : `/commun/pluie-communes.json` (pluie de chaque heure aux points des communes, la même lecture qu’Eau 22), `/commun/vent-communes.json` (vent et rafales aux mêmes points) ; secours `/pluie-mf.json` (Météo-France, pluie seule) si la lecture manque ou a plus de 3 h. Contours et point de chaque commune : `public/meteo/communes.json` (`scripts/communes-meteo.py`, IGN ADMIN EXPRESS par geo.api.gouv.fr, points d’Eau 22). Règles : `src/lib/crues/meteo-carte.ts` |
| `/api/pluie-mesuree` | Connecteur MCP Crues 22 (`get_meteo`, champ `pluie_mesuree`) : pluie tombée en 1 h, 6 h et 24 h aux 14 pluviomètres de Météo-France (API Package Observations). Heures manquantes = cumul minimum, poste muet sans valeur. Cache 5 min, repli daté de 3 h au plus. La clé Météo-France est sur le connecteur, pas sur le site |
| `/api/previsions` | Vigicrues / SCHAPI (souvent vide hors crue) |
| `/api/prevision-j0` | Onglet « Prévision 48 h » : connecteur Crues 22 (`get_prevision`, résumé puis les 27 stations), prévision EXPÉRIMENTALE émise chaque matin pour demain et après-demain (probabilité de dépasser le Q99, débit attendu, hauteur attendue à l’échelle située par rapport à s1/s2/s3, facteurs réunis, embouchures, évaluation) et, pour chaque station, la prévision officielle Vigicrues lue par le connecteur. Cache 30 min (3 min le matin, tant que la prévision du jour n’est pas arrivée), resservi jusqu’à 24 h si le connecteur ne répond pas |
| `/api/coefficient` | Pleines et basses mers à Perros-Guirec et coefficients, lus par le connecteur (`/commun/marees.json`, api-maree.fr) : les mêmes que `get_marees`. Secours : Open-Meteo Marine recalé sur l’annuaire SHOM (heures + 3 min, cote = niveau du modèle + 6,00 m ; ± 10 min, ± 0,4 m) et coefficients lus ici sur api-maree.fr (`API_MAREE_KEY`), jamais calculés. Voir `src/lib/crues/tide-coeff.ts` |
| `/api/bulletin` | Bulletin (même source que `/api/vigilance`) |
| `/ppr/zones.json` | Fichier statique : zones d’aléa des 11 PPR inondation (faible à très fort, phénomène), lu par le bouton « Zones PPR » de la carte. Refait par `python3 scripts/ppr-zones.py` (GéoBretagne et Géo-IDE) |
| `/api/situation` | Bulletin Crues 22 (page « Aujourd’hui ») : court, il ne répète pas la carte. Points sensibles maintenant (vigilance au-dessus du vert, APIC, Flash, station au-dessus de S1 ou à moins de 30 cm, S1 atteint sous 12 h au rythme actuel, montée de 5 cm/h, prévision Vigicrues), avec les établissements sensibles en zone inondable du périmètre (connecteur Crues 22, `get_enjeux_sensibles`), évolutions à surveiller d’ici 72 h (pluie journalière sur sol plein, forte pluie, cumul sur 3 jours, pleine mer avec grande marée, surcote (prévue par le Shom, lue dans `get_marees` du connecteur ; à défaut, estimée par la pression) ou vent de mer, avec les PPR de submersion marine et leurs établissements en zone ; creusement) et ce qui n’est pas vu. Repères dans `SEUILS` (`src/lib/crues/bulletin.mjs`), rien d’écrit qui ne soit lu |

Heures prévues : chaque écran dit quand ses données seront relues ou
renouvelées (`src/lib/crues/horaires.ts`, testé par `horaires.test.mjs`). Le
minuteur suit l’heure affichée (`use-relecture.ts`). Le prochain bulletin
Vigicrues est l’heure limite publiée par Vigicrues ; celle de la prévision 48 h
(07:15 UTC) suit l’horaire du calcul dans `crues22-mcp-code` : la changer ici si
l’horaire change là-bas. Une source sans horaire connu n’en affiche pas.

Règles d’affichage : une mesure de plus de 2 h n’est pas présentée comme actuelle
(anneau gris, « pas de mesure depuis … », dernière valeur datée) ; une station
rattachée à aucun tronçon (Binic) garde ses mesures, avec la mention « hors
tronçon » au lieu d’un niveau ; la date `dhmentcru` du référentiel n’est jamais
affichée comme date du niveau. Fonctions dans la région Vercel `cdg1` (Paris),
au plus près de Hub’Eau et de Vigicrues.

## Licence

Le connecteur a son propre code : <https://github.com/p-philippe/crues22-mcp-code>.
Les tâches planifiées ne partent que dans ce dépôt ; pour les activer dans votre copie,
créez la variable de dépôt GitHub `TACHES_ACTIVES` avec la valeur `oui`.

Code sous **EUPL-1.2** (Licence publique de l’Union européenne, [`LICENSE`](LICENSE)) ;
[texte officiel en français](docs/licence-eupl-1.2-fr.txt).
Les données gardent la licence de leur producteur (Licence Ouverte Etalab 2.0
pour Hub’Eau, Vigicrues, Météo-France, IGN, Sandre, INSEE, OFB ; CC BY 4.0
pour Open-Meteo…). Détail : [`NOTICE.md`](NOTICE.md).

### Usage commercial autorisé

L'EUPL permet à une entreprise de reprendre ce code, de le modifier et de vendre une offre, sans
demander d'accord ni payer. Si elle le diffuse ou le propose en ligne, elle doit notamment :

- garder les mentions d'auteur et de licence, et joindre la licence ;
- signaler ses modifications et leur date ;
- donner accès au code source de sa version, sous la même licence ou une licence compatible.

Ce droit porte sur le code. Côté données, la version gratuite d'Open-Meteo (prévisions météo et niveau de la mer) est réservée à un usage non commercial ([conditions](https://open-meteo.com/en/terms)) et l'accès libre au radar RainViewer à un usage personnel ou éducatif ([conditions](https://www.rainviewer.com/api.html)). Pour une offre payante, prendre un abonnement ou une autre source.

Ce résumé n'ajoute aucune condition : seul le texte de [LICENSE](LICENSE) fait foi. Sources et licences
des données : [NOTICE.md](NOTICE.md).

## Marées : contrôle contre l’annuaire SHOM

L’annuaire du SHOM n’est pas en accès libre (son service de prédiction demande
un abonnement payant).

**Heures et hauteurs** : lues sur api-maree.fr par le connecteur. Contrôle du
29 décembre 2026 contre l’annuaire SHOM publié par maree.info (Perros-Guirec) :
10 min d’écart au plus, pleines mers à 0,1 m près, basses mers jusqu’à 0,4 m
trop basses.

Secours, modèle Open-Meteo Marine recalé (26 pleines et basses mers du
29/12/2026 au 04/01/2027) : modèle en avance de 3 min (− 4 à + 9), cote = niveau
du modèle + 6,00 m, ± 0,4 m hors tempête. Début décembre l’avance était de
39 min ; Open-Meteo a changé depuis : un recalage est à revérifier avant usage.

**Coefficients** : lus sur api-maree.fr (coefficients du jour, rattachés dans
l’ordre aux pleines mers affichées), aucun calcul sur le site. Contrôle contre
l’annuaire SHOM de Brest, 13 pleines mers du 30/11 au 06/12/2026 : 11
identiques, 2 à 1 point (61 au lieu de 62, 57 au lieu de 58). La clé
(gratuite, compte sur api-maree.fr) se met dans Vercel, projet `crues22`,
Settings → Environment Variables, nom `API_MAREE_KEY`, environnements
Production et Preview, puis un redéploiement. Sans clé : « non disponible ».

## Aperçus Vercel

Pour ménager les 10 Go de l'offre gratuite, Vercel ne construit que `main` (`ignoreCommand` de `vercel.json`). Pour obtenir l'adresse d'essai
d'une branche, écrire `[apercu]` dans le message de son dernier commit.

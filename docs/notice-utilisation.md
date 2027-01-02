# Crues 22 — notice d’utilisation

Site : **<https://crues22.vercel.app>**

Cette notice dit à quoi sert le site, comment le lire et ce que valent ses
informations. Les parties marquées « En savoir plus » se déplient pour ceux
qui veulent le détail.

Pour découvrir le site en quelques minutes, une **visite guidée en 3D**,
commentée à voix haute, le présente sur le relief des Côtes-d’Armor :
<https://crues22.vercel.app/explication/>. Elle utilise les données du
19 décembre 2026 : ce n’est pas un suivi en direct.

---

## 1. En bref

Crues 22 réunit sur un seul écran les informations publiques sur les crues
des Côtes-d’Armor :

- la hauteur des rivières aux **27 stations de mesure** du département ;
- la **vigilance crues officielle** (Vigicrues) ;
- les alertes de **pluies intenses** et de **crues soudaines** de Météo-France
  et Vigicrues ;
- la **météo**, la **pluie tombée**, l’**humidité des sols**, les **marées** ;
- les **zones inondables officielles** ;
- des **webcams** ;
- une **prévision expérimentale** pour demain et après-demain ;
- une **simulation des inondations** en 3D.

C’est un **démonstrateur** gratuit, sans compte, en logiciel libre. Il marche
sur ordinateur, tablette et téléphone, sans rien installer.

> **À retenir.** Crues 22 aide à lire la situation, il ne décide pas.
> La **vigilance officielle est celle de Vigicrues** : le site la recopie, il
> ne la calcule pas. En cas de danger, suivez les consignes de la préfecture
> et de la mairie, et appelez le **112**.

---

## 2. L’écran principal

**En haut**, le bandeau donne la **pastille de vigilance** (la couleur la plus
haute du département : vert, jaune, orange, rouge) et les boutons **Notice**,
**↻** (tout relire tout de suite, rarement utile : la page se relit seule) et
**Votre avis**. Dès la vigilance jaune, le **bulletin Vigicrues** s’y affiche
sur tous les onglets.

**Des bandeaux de couleur** peuvent s’afficher sous les onglets :

- **orange** : alerte de pluies intenses ou de crue soudaine en cours, avec
  les communes concernées, ou alertes qui n’ont pas pu être lues ;
- **bleu** : les données affichées ne sont pas toutes fraîches ;
- **rouge** : une source n’a pas répondu, les données sont incomplètes.

**Les onglets** :

| Onglet | Pour quoi faire |
| --- | --- |
| **Aujourd’hui** | Savoir d’abord s’il y a un danger : vigilance, bulletin, demain et après-demain, petite carte |
| **Carte** | Voir les stations, la pluie, les marées, les zones inondables, les webcams |
| **Rivières** | Voir les rivières les plus proches d’une crue passée, les 27 stations et la prévision 48 h |
| **Pluie et sols** | Voir la pluie prévue commune par commune, le vent, et si les sols sont gorgés d’eau |

La page « Aujourd’hui » signale les stations sans mesure. Tout en bas,
**« à propos des données »** donne le nombre de stations à jour, l’heure de
lecture et de relecture, les stations par couleur et les alertes. « n.d. »
veut dire « non disponible », jamais zéro.

La **Simulation** d’une inondation en 3D (page à part) s’ouvre depuis la
carte, la fiche d’une station ou l’onglet Rivières.

Au clavier : Tab pour avancer, Entrée pour ouvrir, Échap pour fermer.

---

## 3. Onglet par onglet

### 3.1 Carte

Chaque **point** est une station. Sa **couleur** est le niveau de vigilance
Vigicrues de son secteur. Un point gris n’a pas de niveau de vigilance
(Binic).

| Le point est… | Cela veut dire |
| --- | --- |
| plein | mesure de moins de 2 h |
| entouré de tirets | mesure de 2 à 24 h, affichée avec son heure |
| cerclé de gris | aucune mesure depuis plus de 24 h |
| cerclé d’orange | Vigicrues a publié une prévision pour cette station |
| cerclé de bleu en pointillés (couche **Prévisions des rivières**) | prévision **expérimentale** du site Crues 22, là où Vigicrues ne prévoit pas : ce n’est pas une prévision Vigicrues (§ 3.7) |

Survoler un point donne la hauteur et la tendance ; un clic ouvre la fiche de
la station.

Le bouton **Couches**, en haut de la carte, ajoute au choix :

- **Radar de pluie** : la pluie des dernières minutes.
- **Marées** : pleines et basses mers à Perros-Guirec, avec le coefficient. Coefficient de 95 ou
  plus : grande marée (rouge) ; de 70 à 94 : vives-eaux (orange).
- **Zones inondables** : les zones inondables des plans de prévention officiels.
  Elles montrent la grande crue prise pour référence par le plan, pas la
  situation du jour.
- **Humidité des sols** : l’indice des sols de Météo-France à la ville de chaque secteur,
  au dernier jour publié, de « sec » à « gorgé d’eau ». Le même que dans le
  Bulletin et la carte des sols.
- **Pluie** : la pluie prévue pour le jour choisi.
- **Surcote de la mer** : de combien la mer montera au-dessus de la marée normale à
  cause du vent et de la basse pression, d’après le Shom (le service
  hydrographique de la Marine). La houle n’est pas comptée.
- **Prévisions des rivières** : les stations où Vigicrues publie une prévision (anneau
  orange, ou violet si elle prévoit habituellement la station). Pour les
  16 autres, une prévision **expérimentale** du site Crues 22, anneau bleu en
  pointillés : ce n’est **pas une prévision Vigicrues** (§ 3.7).
- **Webcams** : la carte des webcams (§ 3.10).

<details>
<summary>En savoir plus sur la surcote</summary>

Un clic sur un port donne aussi le niveau total de la mer prévu par le Shom,
au-dessus du niveau moyen, et, pour contrôle, l’effet de la seule pression
(environ 1 cm par hPa sous 1013). Les deux ne s’additionnent pas : la surcote
du Shom comprend déjà la pression. Si le Shom ne répond pas, seul l’effet de
la pression est montré, et c’est écrit. Les zones inondables viennent de 11 plans de prévention (PPR) :
9 pour les rivières, 2 pour la mer.

</details>

### 3.2 Stations

L’onglet **Rivières** commence par un résumé et par les **trois stations les
plus proches d’une crue passée** : hauteur et écart à la plus basse des crues
connues (« 46 cm sous la crue de 2010 »). Un appui sur l’une d’elles donne
demain et après-demain, sa fiche et la simulation.

**« Voir les 27 stations »** ouvre le tableau, de la **plus proche de sa crue
connue** à la plus éloignée : hauteur, tendance sur 3 h, écart à cette crue
(**rouge** si elle est atteinte, **orange** à moins de 20 cm), âge de la
mesure et vigilance. Un clic ouvre la fiche. Quand tout n’est pas calme
(vigilance, rivière en hausse ou au niveau d’une crue, risque élevé), le
tableau est déjà ouvert.

### 3.3 Fiche station

Elle donne la hauteur et le débit, la tendance, une **courbe des
12 dernières heures** et une réglette graduée par les crues passées. Si
Vigicrues a publié une prévision, elle y figure. Pour une station que
Vigicrues ne prévoit pas, la fiche montre à la place la prévision
expérimentale du site (§ 3.7), dans un cadre bleu en pointillés qui dit
« Ce n’est pas une prévision Vigicrues ». Des liens mènent aux pages
de la station sur Vigicrues et Hydroportail.

Le « délai » affiché avant chaque crue passée suppose que la rivière monte
au même rythme que ces 3 dernières heures : c’est un calcul simple, pas une
prévision.

> **Les crues passées ne sont pas des seuils de vigilance.** Ce sont les
> hauteurs des trois plus fortes crues connues de la station, publiées par le
> service de prévision des crues (certaines stations n’en ont que deux). Seul
> Vigicrues fixe la vigilance.

### 3.4 Bulletin

Le site écrit un bulletin court à partir de toutes ses sources, affiché sur la
page « Aujourd’hui » (« Lire tout le bulletin »). Il ne garde
que ce qui mérite l’attention :

- un **état général** : *Calme*, *Attention* ou *À suivre de près* ;
- les **points sensibles maintenant** : vigilance au-dessus du vert, alerte
  en cours, rivière proche d’une crue passée ou qui monte vite, prévision
  Vigicrues publiée, établissements sensibles concernés ;
- **à surveiller d’ici 3 jours** : forte pluie, surtout sur sol gorgé d’eau,
  grande marée, mer poussée par le vent et la basse pression, tempête ;
- **non vu** : ce que le bulletin ne sait pas regarder.

Chaque point cite sa source. Le bouton **Copier** permet de le coller dans
un message.

<details>
<summary>En savoir plus : les seuils du bulletin</summary>

Points sensibles : station au-dessus de sa plus basse crue connue ou à moins
de 30 cm, cette hauteur atteinte sous 12 h au rythme actuel, montée de 5 cm/h ou plus.

À surveiller d’ici 72 h : 15 mm ou plus en un jour sur un sol plein
(indice des sols de Météo-France à 1 ou plus) ; 25 mm ou plus en un jour ; 40 mm ou plus en 3 jours ;
coefficient de 95 ou plus, ou vives-eaux avec surcote ; surcote du Shom au
plus près du port (à défaut, prévision du Shom à Saint-Quay-Portrieux, puis
effet de la pression seule) ; vent de mer fort à pleine mer ; pression sous
995 hPa.

</details>

### 3.5 Prévision 48 h (expérimentale)

Sur la page « Aujourd’hui » (les deux cases) et dans l’onglet Rivières
(« Voir la prévision 48 h en détail »). Pour chaque station, elle donne le **risque que la rivière soit très
haute** demain et après-demain, et la **hauteur d’eau attendue**.

- **Rivière très haute** : un débit que la rivière n’atteint qu’environ
  3 à 4 jours par an. C’est souvent bien en dessous d’une crue qui déborde.
  Ce n’est pas un niveau de vigilance.
- **Le risque**, en violet (ce n’est pas une couleur de vigilance) :

  | Risque | Chance |
  | --- | --- |
  | Faible | moins d’1 sur 10 |
  | Possible | 1 à 3 sur 10 |
  | Élevé | 3 à 5 sur 10 |
  | Très élevé | plus d’1 sur 2 |

- **La hauteur attendue** est comparée à la plus basse des trois plus fortes
  crues connues : « 40 % de la crue de 2014 » veut dire que l’eau monterait
  aux 4 dixièmes de la hauteur de cette crue. Au-delà de la plus forte crue
  mesurée, le site écrit seulement « plus de … m ».
- Un clic sur une station ouvre le détail. La case **« Voir avec un épisode
  fictif »** montre l’écran en période de crue, avec des données inventées.
- Les **embouchures** ont un indicateur à part : rivière haute, grande marée
  et mer surélevée. Il n’a pas été évalué.

**Comment elle est faite.** Chaque matin, un programme d’apprentissage
automatique regarde la situation du jour (débits, pluie tombée et prévue,
sols, mer) et cherche ce qui a suivi des situations semblables dans le passé
des 27 stations. Le bouton **Notice** de la prévision 48 h l’explique en détail.

> **Lisez d’abord Vigicrues.** Quand une station a une prévision officielle,
> elle prime : elle figure dans la colonne « Vigicrues » du tableau.
> **Un risque faible n’est pas une absence de risque** : lors du test, plus
> de 4 débuts de crue sur 10 n’avaient pas été annoncés la veille.

### 3.6 Précision de la prévision 48 h : l’étude

Avant sa mise en service, la prévision a été mise à l’épreuve sur les crues
passées, comme si elle avait été faite chaque matin sans connaître la suite.

**Comment.** Le test couvre deux hivers, du 1er septembre 2024 au
20 décembre 2026, aux 27 stations. Le programme n’avait jamais vu les jours
sur lesquels il était jugé. Il utilisait la pluie que Météo-France prévoyait
vraiment ces jours-là, erreurs comprises. On a compté les **débuts de crue** :
118 au total, quand une rivière devient très haute après au moins trois jours
plus bas.

**Résultat.** Une crue compte comme « annoncée » si le risque donné était
« Élevé » ou plus.

| | Annoncé la veille | Annoncé deux jours avant |
| --- | --- | --- |
| Débuts de crue annoncés | **57 %** | **62 %** |
| Fausses alertes, en jours par station et par an | 3,4 | 3,2 |

**Ce qu’il faut en retenir.**

- Plus de **4 débuts de crue sur 10** n’ont pas été annoncés la veille.
- La **pluie prévue** compte le plus. Quand la météo se trompe, la
  prévision se trompe aussi.
- Un risque « Très élevé » n’est **pas une certitude** : annoncé à plus de
  9 chances sur 10, il s’est produit 85 fois sur 100.
- La hauteur attendue est juste à quelques centimètres près en temps normal,
  mais souvent **trop basse quand l’eau monte vite** : ce n’est pas un
  maximum.
- Deux hivers, c’est court : ces chiffres seront revus chaque année.

<details>
<summary>En savoir plus : les chiffres détaillés de l’étude</summary>

Chiffres de la version en service, arrêtés au 20 décembre 2026. Le code de
l’étude est publié avec le connecteur (dossier `ml`, voir § 8).

**Méthode.** Le programme est réappris chaque 1er septembre avec le seul
passé. La pression et le vent viennent des prévisions du centre européen
(ECMWF). Un début de crue est le premier jour où la rivière dépasse son
repère « rivière très haute » après au moins trois jours en dessous ; juger
aussi les jours où la rivière est déjà haute gonflerait les résultats. Les
118 débuts de crue tombent sur 27 jours seulement : 17 stations le
8 janvier 2025, 16 le 21 janvier 2026.

**Débuts de crue annoncés, selon la pluie prévue.**

| | La veille | Deux jours avant |
| --- | --- | --- |
| Avec la pluie réellement prévue (ce que fait le site) | 57 % | 62 % |
| Si la pluie avait été parfaitement prévue | 64 % | 73 % |
| Sans aucune pluie prévue | 29 % | 20 % |

Les deux dernières lignes sont calculées avant le dernier réglage des
chances ; avant ce réglage, la première ligne donnait 53 % et 57 %. Les
erreurs de la prévision de pluie coûtent donc 11 points la veille et
16 points deux jours avant. Que deux jours avant fasse un peu mieux que la
veille tient à quelques crues sur 118.

**Les chances annoncées se sont-elles réalisées ?** Pour « demain », tous les
jours du test :

| Chance annoncée | Jours | Rivière très haute |
| --- | --- | --- |
| moins de 2 sur 100 (« Faible ») | 19 199 | 0,1 % |
| 2 à 10 sur 100 (« Faible ») | 304 | 16 % |
| 1 à 3 sur 10 (« Possible ») | 186 | 26 % |
| 3 à 5 sur 10 (« Élevé ») | 108 | 39 % |
| 5 à 7 sur 10 (« Très élevé ») | 114 | 52 % |
| 7 à 9 sur 10 (« Très élevé ») | 168 | 75 % |
| plus de 9 sur 10 (« Très élevé ») | 248 | 85 % |

Au milieu de l’échelle, la chance annoncée est juste. En bas, elle
sous-estime le risque : annoncé entre 2 et 10 chances sur 100, il s’est
produit environ une fois sur six (une fois sur neuf pour après-demain). En
haut, elle le surestime un peu.

**La hauteur attendue.** Écart moyen avec la hauteur mesurée :

| | Demain | Après-demain |
| --- | --- | --- |
| Tous les jours | 3 cm | 4 cm |
| Jours annoncés à risque | 15 cm | 17 cm |
| Jours où l’eau est montée d’au moins 25 cm | 24 cm (trop basse de 17 cm en moyenne) | 26 cm (trop basse de 20 cm) |
| Jours où une montée d’au moins 25 cm était prévue | 19 cm (trop haute de 5 cm) | 24 cm (trop haute de 6 cm) |

Les jours annoncés à risque, la hauteur mesurée est restée sous le haut de la
fourchette 9 fois sur 10 : c’est pour cela que le tableau le met en avant. Les
montées que la météo n’a pas vu venir tirent la hauteur prévue vers le bas :
le haut de la fourchette en montrait 4 sur 5 la veille, 3 sur 4 deux jours
avant. Pour comparaison, reprendre la hauteur d’hier donne un
écart moyen de 6 cm tous jours confondus, et de 49 cm les jours de montée.

**Ce que chaque donnée apporte.** Score des débuts de crue avec la pluie
réellement prévue : 1 serait parfait, 0 ne ferait pas mieux que la seule
saison (score de Brier rapporté à la saison, avant réglage).

| Données utilisées | Demain | Après-demain |
| --- | --- | --- |
| Débits et pluie seulement (point de départ) | 0,55 | 0,48 |
| + humidité des sols | 0,55 | 0,46 |
| + marée | 0,55 | 0,48 |
| + mer surélevée par la tempête (pression, vent de mer) | 0,57 | 0,48 |
| + sols, marée et mer surélevée | 0,56 | 0,48 |
| + tout, et leurs combinaisons (**version en service**) | 0,55 | 0,48 |
| Pour comparaison : sans aucune pluie prévue | 0,15 | 0,07 |

- Les débits et la pluie portent l’essentiel. Les autres données font varier
  le score de 3 centièmes au plus : sur deux hivers, c’est trop peu pour
  départager les versions. Aucune donnée n’a été retirée.
- Sols gorgés d’eau : de 2001 à 2026, avec plus de 35 mm de pluie, une crue a
  commencé le lendemain dans 45 % des cas sur sols gorgés, contre 2 % sur sols
  secs. Mais la pluie des semaines passées et le débit d’hier le disent déjà :
  la mesure des sols n’ajoute presque rien.
- Mer surélevée : petit gain ; une pression basse signale aussi les tempêtes
  qui apportent la pluie.
- Marée : aucun effet mesurable, car toutes les stations sont en amont de la
  marée. La rencontre d’une rivière haute et d’une grande marée se joue dans
  les estuaires : c’est l’objet de l’indicateur des embouchures, non évalué.

**Essais écartés**, car moins bons les jours de crue :

- la moyenne de six modèles météo au lieu de Météo-France seul : elle lisse
  les fortes pluies (4,9 mm de trop peu au-delà de 15 mm, contre 3,9) ;
- apprendre aussi sur les débits que Hub’Eau classe « douteux » : 33 % de
  fausses alertes au lieu de 27 %, pour 80 % de jours de crue annoncés au lieu
  de 79 %.

**Réglages.** Les chances brutes sont légèrement corrigées d’après les années
2001-2020, jamais d’après la période de test. Le haut de la fourchette du
débit est relevé d’une marge apprise sur les vraies prévisions : 9 débits
mesurés sur 10 restent dessous.

**Limites.** Deux hivers et une quinzaine de tempêtes seulement. « Demain »
va de minuit à minuit en temps universel (de 1 h à 1 h à Paris l’hiver). Dans
le test, le débit d’hier est le débit vérifié ; chaque matin, c’est souvent
encore une estimation. Depuis le 12 décembre 2026, chaque prévision du matin
est gardée puis comparée aux mesures ; aucune montée de crue n’a encore eu
lieu depuis : trop tôt pour conclure.

</details>

### 3.7 Prévision heure par heure des stations sans Vigicrues (expérimentale)

Vigicrues publie une prévision heure par heure pour 11 des 27 stations. Pour
les **16 autres**, le site calcule la sienne, de la même forme : une courbe
de hauteur sur 48 h et une fourchette. Elle s’affiche avec le bouton
**Prévisions** de la carte (anneau bleu en pointillés) et dans la fiche de la
station.

> **Ce n’est pas une prévision Vigicrues.** C’est un essai du site Crues 22,
> sans valeur officielle. Quand Vigicrues prévoit une station, seule sa
> prévision est montrée.

**Comment elle est faite.** Un programme d’apprentissage automatique a appris,
sur les crues des 27 stations depuis 2005, comment la hauteur réagit à la
pluie. Toutes les 15 minutes, il repart de la dernière hauteur mesurée, de la
pluie tombée sur le bassin (pluviomètres de Météo-France) et de la pluie
prévue heure par heure (Météo-France), et trace la suite. Sans hauteur
récente (plus de 6 h) ou sans pluie lue, il ne prévoit rien et le dit.

**La fourchette** devrait contenir la hauteur 8 fois sur 10 en temps
ordinaire. Quand l’eau monte vite, elle sort bien plus souvent de la
fourchette, presque toujours **par le haut** : le haut de la fourchette
n’est pas un maximum.

<details>
<summary>En savoir plus : la précision mesurée</summary>

Le programme a appris sur 2005 à août 2023, puis a été jugé sur les jours
qu’il n’avait jamais vus, aux 27 stations, avec la pluie que Météo-France
prévoyait réellement ces jours-là (archive disponible du 17 mars 2024 au
19 décembre 2026). Écart moyen entre la hauteur centrale prévue et la
hauteur mesurée, quand l’eau est montée d’au moins 25 cm, comparé à l’écart
si l’on supposait que rien ne bouge :

| Échéance | 6 h | 12 h | 24 h | 48 h |
| --- | --- | --- | --- | --- |
| Écart de la prévision | 23 cm | 25 cm | 24 cm | 27 cm |
| Écart si rien ne bouge | 38 cm | 43 cm | 47 cm | 48 cm |
| Hauteur dans la fourchette | 5 fois sur 10 | 6 sur 10 | 6 sur 10 | 6 sur 10 |
| Tous les jours : hauteur dans la fourchette | 8 sur 10 | 8 sur 10 | 8 sur 10 | 8 sur 10 |

Quand la rivière a dépassé la plus basse de ses trois crues de référence
(70 heures sur la période), l’écart est de 9 cm à 24 h, contre 16 cm si rien
ne bouge.

Ce que ces chiffres veulent dire :

- la prévision divise à peu près par deux l’écart d’une simple
  « hauteur qui ne bouge pas » ;
- les erreurs de la pluie prévue coûtent jusqu’à 7 cm, surtout à 48 h
  (avec la pluie finalement tombée, l’écart serait de 20 à 24 cm) ;
- les montées comptées ici sont choisies après coup : elles comprennent
  celles que la pluie prévue n’annonçait pas ; la hauteur est alors trop
  basse ;
- rejouée avec la pluie prévue par le centre européen ECMWF (trois hivers),
  l’écart est un peu plus grand (29 cm à 24 h), toujours bien moindre que si
  rien ne bouge (48 cm) ;
- la fourchette a été élargie d’après ces vraies prévisions de pluie ;
  réglée sur la période d’avant septembre 2025 et vérifiée sur la suite, elle
  contient toujours la hauteur 8 fois sur 10.

Essayés et non retenus, faute de gain mesurable : l’humidité des sols, la
hauteur de la station en amont, les pluviomètres des départements voisins.
Les détails sont publiés avec le connecteur (dossier `ml`, § 8).

</details>

### 3.8 Météo

Onglet **Pluie et sols**.

Une carte des 344 communes, coloriée selon la pluie prévue, comme la carte
d’Eau 22. À gauche (en haut sur téléphone), on choisit **aujourd’hui**, l’un
des trois jours suivants ou le **cumul sur 4 jours** ; chaque case donne la
moyenne des communes, la commune la plus arrosée et une barre aux couleurs de
la carte (part des communes dans chaque couleur) : on voit d’un coup d’œil à
quoi s’attendre chaque jour, sans cliquer.

- Jours de Paris, de 0 h à minuit ; **aujourd’hui** compte la journée entière,
  heures passées comprises (estimées par le modèle) : même découpage que le
  bulletin.
- Deux échelles, et la légende dit laquelle est affichée : **une journée**
  (cases des jours) : moins de 1 mm, 1 à 5, 5 à 10, 10 à 20, 20 à 40, plus de
  40 mm ; **cumul sur 4 jours** : moins de 5 mm, 5 à 15, 15 à 30, 30 à 50,
  plus de 50 mm (celle d’Eau 22, faite pour 4 jours). Une commune **grise** n’a pas de valeur lue : ce
  n’est pas une absence de pluie.
- Chaque commune prend le point de prévision le plus proche (un point tous
  les 8 à 11 km), le même qu’Eau 22 : entre deux points, il peut tomber plus
  ou moins.

**Bouton « Pluie / Vent / Sols »** : la carte s’ouvre toujours sur la pluie ;
« Vent » la colorie selon la **rafale la plus forte du jour** dans chaque
commune, en km/h, pour aujourd’hui ou l’un des trois jours suivants (pas de
cumul : le vent ne s’additionne pas). Les cases des jours donnent la rafale la
plus forte du département, la commune où elle est prévue et la barre aux
couleurs de la carte.

- Tranches de 20 km/h, calées sur l’échelle de Beaufort : moins de 40 km/h,
  40 à 60, 60 à 80 (coup de vent : des branches cassent), 80 à 100 et 100 à
  120 (fort coup de vent à tempête : des arbres peuvent tomber), plus de
  120 km/h (force 12, ouragan).
  Teintes vertes puis violettes, pour ne pas ressembler aux couleurs de la
  vigilance.
- Les **flèches** montrent où va le vent à l’heure de cette rafale, une par
  point de prévision (un tous les 8 à 11 km) : une pointe, une crête ou une
  côte exposée peut être plus ventée que la carte ne le montre.
- Le vent compte surtout sur la côte (il peut faire monter la mer) et pour les
  chutes d’arbres ; il ne fait pas monter les rivières. Ce n’est **pas une
  vigilance** : pour le vent, celle de Météo-France fait foi.
- Une heure sans vent lu laisse la commune grise ce jour-là (la rafale
  manquante a pu être la plus forte). Si Open-Meteo ne répond pas, la carte du
  vent est indisponible, et un encadré le dit.

**Un clic sur une commune** (ou son nom tapé dans la case « Commune ») ouvre
sa fiche : la pluie de chaque jour, la pluie prévue **heure par heure** sur
les 4 jours, et le **vent** prévu (vent moyen et rafales, en km/h), avec la
rafale la plus forte de chaque jour, son heure et d’où vient le vent.

Source : **Météo-France (AROME, ARPEGE), via Open-Meteo**, lue une fois par
heure par le connecteur Crues 22, la même pour tous les sites. AROME couvre
environ 2 jours, puis ARPEGE jusqu’à 4 jours environ. Au-delà, ce sont des
modèles plus larges, qui ne sont pas de Météo-France.

**Secours** : si Open-Meteo ne répond pas au connecteur (ou que sa dernière
lecture a plus de 3 h), la pluie prévue de la carte Météo, de l’onglet Carte et
du bulletin vient de Météo-France (modèles AROME puis ARPEGE, ceux
qu’Open-Meteo reprend), relue par le connecteur. Un encadré le dit, avec l’heure
des calculs ; ce secours ne donne que la pluie, sans vent.

Sous la légende (dans « Sources et pluie tombée » sur téléphone),
**« Pluie réellement tombée »** donne ce qu’ont mesuré les
14 pluviomètres de Météo-France, en 1 h, 6 h et 24 h. Une nouvelle mesure
arrive chaque heure.

- **« ≥ »** (au moins) : des heures manquent, il a pu tomber davantage ;
- **« aucune mesure »** ne veut pas dire qu’il n’a pas plu ;
- sous un orage, il a pu pleuvoir bien plus entre deux pluviomètres.

### 3.9 Sols

Onglet **Pluie et sols**, bouton **Sols**.

Une carte des communes, coloriée par l’**indice des sols Météo-France** : de
« sec » à « gorgé d’eau ». Un sol plein ne boit plus la pluie : elle ruisselle et les
rivières montent plus vite. Un clic sur une commune montre l’évolution du sol
sur 30 jours, la pluie tombée et la pluie prévue sur 4 jours.

- **Source** : l’indice d’humidité du sol de Météo-France (modèle SIM2, carrés
  de 8 km), lu par le connecteur Crues 22. 1 = sol plein ; au-delà, l’eau en
  trop s’écoule. Il tient compte du type de sol de chaque carré.
- **Pas une prévision** : Météo-France publie chaque matin, vers 9 h, la
  journée de la veille, parfois avec plusieurs jours de retard (jours fériés).
  La date est toujours écrite. Même source qu’Eau 22, qui montre, elle,
  l’écart à la saison.
- **Face à la saison** : au clic, « Sols face à la saison » d’Eau 22 dit si
  le sol des 30 derniers jours est habituel pour la saison (moyenne, normale
  et rang parmi les années passées), lu par le connecteur Crues 22. C’est
  une moyenne, pas la valeur du jour. « Sols face aux hivers »
  (Ruissellement 22, Saint-Brieuc seul) est rappelé sous la carte : autre
  échelle, à ne pas comparer.
- **Contour rouge** : forte pluie prévue sur sol plein, c’est-à-dire un sol à
  1 ou plus et au moins 15 mm prévus en une journée d’ici après-demain : la
  pluie ruisselle et les rivières peuvent monter vite. Sans contour, le risque
  n’est pas nul : une très forte pluie suffit, même sur un sol moins humide. De
  1958 à 2026, 84 % des crues connues des stations du département avaient un
  sol à 1 ou plus la veille, contre un jour d’hiver sur cinq. C’est un repère
  de lecture, pas une vigilance.
- En hiver, la carte est souvent presque toute de la même couleur, et des
  communes voisines partagent le même carré.
- **Un seul indice** : le Bulletin et la couche « Humidité des sols » de la Carte prennent le
  même, à la ville de chacun des cinq secteurs.

### 3.10 Webcams

Ouvertes par le bouton **Couches** de la Carte. Une carte d’une vingtaine de webcams publiques, de Trégastel à Saint-Cast et Dinan. Un
clic mène à la page de celui qui la diffuse. Le site ne garantit pas qu’elles
marchent.

### 3.11 Simulation (`/relief/`)

Une page à part, en 3D, ouverte par « Simuler une inondation » (carte, fiche
de station, onglet Rivières). Le menu
**Secteur** choisit une station ou une zone de plan de prévention.

- **Par station** : on choisit une hauteur d’eau et l’eau remplit la vallée.
  La page compte les bâtiments touchés, surtout ceux **sous 50 cm d’eau ou
  plus** (dangereux pour une personne), les routes et les établissements
  sensibles (hôpitaux, maisons de retraite, écoles…).
- **Plan de prévention** : les zones inondables officielles, avec les
  bâtiments concernés. Ailleurs, l’atlas des zones inondables.

C’est un **ordre de grandeur** : ni le courant, ni les ponts, ni les digues
ne sont calculés. Le plan de prévention fait foi. Le bouton **Notice** de la
page explique la méthode et ses limites. La page a besoin de la 3D (WebGL) ;
sans elle, un lien ramène à la carte.

---

## 4. Fraîcheur des informations

**Inutile de recharger la page** : elle relit les données toute seule,
toutes les 5 minutes, et affiche l’heure de la prochaine lecture. Une
hauteur mesurée apparaît en 10 minutes au plus.

| Information | Mise à jour |
| --- | --- |
| Hauteurs des rivières | au rythme de chaque station |
| Bulletin Vigicrues | au moins vers 10 h et 16 h, plus souvent en crue |
| Prévisions Vigicrues par station | seulement en période de crue |
| Pluie tombée | chaque heure |
| Météo | plusieurs fois par jour |
| Humidité des sols | une fois par jour, vers 9 h, pour la veille |
| Prévision 48 h | une fois par jour, vers 8 h 15 (9 h 15 l’été) ; avant, c’est celle de la veille, et c’est écrit |
| Prévision heure par heure des stations sans Vigicrues (expérimentale) | toutes les 15 min, depuis la dernière hauteur mesurée |
| Hauteurs des crues passées | chaque lundi |

**Des règles toujours les mêmes :**

- une mesure de plus de 2 h n’est jamais présentée comme actuelle : elle
  reste affichée avec son heure ;
- au-delà de 24 h sans mesure, la station affiche « n.d. » ;
- si une source ne répond pas, le site montre sa dernière lecture, datée, et
  le dit dans un bandeau.

> **« n.d. », zéro ou liste vide ne veulent pas dire « pas de risque ».** Ils
> veulent dire que l’information n’a pas été lue ou n’est pas publiée.
> Vérifiez sur Vigicrues.

<details>
<summary>En savoir plus : le détail des relectures</summary>

Toutes les heures sont celles de Paris. Une information passe par trois
étapes : la source la publie, le serveur du site la relit, puis la page
ouverte la relit à son tour.

**La page ouverte** relit la carte, les stations, la météo, les sols, les
marées, la vigilance et le bulletin toutes les 5 min, tant que l’onglet du
navigateur est visible (et tout de suite au retour sur l’onglet si la
dernière lecture a plus de 5 min). La prévision 48 h est relue toutes les
30 min, toutes les 5 min le matin tant que celle du jour n’est pas arrivée.
La page Simulation relit ses mesures toutes les 5 min. Si la lecture reçue
est ancienne, la page relit 20 s plus tard, jusqu’à 3 fois ; si rien n’a pu
être lu, toutes les 30 s, jusqu’à 5 fois.

**Le serveur** garde chaque lecture un court moment pour répondre vite à tous
les visiteurs :

| Donnée | Relue par le serveur au plus tous les… |
| --- | --- |
| Hauteurs et débits (Hub’Eau) | 1 min 30 environ |
| Vigilance, alertes pluie et crue soudaine | 3 min (texte du bulletin : 10 min) |
| Bulletin Crues 22 | 2 min |
| Pluie prévue, météo | 1 heure, un peu après l’heure ronde (lecture partagée avec le connecteur Crues 22, Eau 22 et Ruissellement 22) ; carte Météo relue toutes les 15 min |
| Pluie mesurée (Météo-France) | 5 min |
| Prévisions Vigicrues par station | 5 à 10 min |
| Prévision heure par heure des stations sans Vigicrues | 15 min (pluie prévue relue chaque heure) |
| Prévision 48 h | 30 min ; 3 min le matin tant que celle du jour n’est pas arrivée, ou si la prévision Vigicrues d’une station n’a pas été lue |
| Marées et coefficients | 1 h |
| Simulation (relevé) | 2 min |
| Établissements sensibles en zone inondable | 24 h |

**Les sources** : Hub’Eau publie parfois avec retard (la page « Aujourd’hui »
donne alors l’heure de sa dernière mesure) ; les débits ne sont vérifiés que le
lendemain ou plus tard ; la mesure de pluie de 14 h arrive avant 15 h ; les
repères de crue sont relevés le lundi vers 5 h et recopiés sur le site vers
8 h (une heure plus tard l’été) ; les zones inondables, les simulations et les
établissements sensibles sont mis à jour à la main (relevés de novembre 2026).

</details>

---

## 5. Donner son avis, signaler une crue

Le bouton **Votre avis**, présent partout, permet de dire si l’onglet a été
utile, de laisser un commentaire ou de **signaler une crue vue sur le
terrain** (lieu et date).

L’avis est **anonyme** : ni compte, ni adresse IP. Les courriels et numéros
de téléphone tapés sont masqués. Les avis sont lus chaque semaine.

> Ce bouton **n’est pas un moyen d’alerte**. En cas de danger, appelez le
> **112** (ou le 18, ou le 17).

---

## 6. Limites d’usage

- Ce n’est **pas un service officiel**. C’est un démonstrateur indépendant
  qui reprend des données publiques.
- Il **ne fixe aucune vigilance** : il affiche celle de Vigicrues.
- Il **ne remplace pas** les consignes de la préfecture et des mairies.
- La **prévision 48 h**, la **prévision heure par heure des stations sans
  Vigicrues** et les **simulations** sont des ordres de grandeur,
  sans valeur officielle. Le **plan de prévention des inondations fait foi**.
- Les sources tombent parfois en panne, souvent pendant les crues. **Gardez
  toujours un accès direct à [vigicrues.gouv.fr](https://www.vigicrues.gouv.fr).**
- Le site est fourni sans garantie de service.

<details>
<summary>En savoir plus : les limites des données</summary>

- Une station en panne reste en panne sur le site ; les débits du jour sont
  provisoires.
- **Marées** : heures, hauteurs et coefficients calculés par api-maree.fr, lus
  par le connecteur Crues 22. Comparés à l’annuaire du Shom fin décembre 2026
  à Perros-Guirec : 10 min d’écart au plus, pleines mers à 0,1 m près, basses
  mers jusqu’à 0,4 m trop basses. En secours, modèle Open-Meteo Marine recalé
  sur cet annuaire (± 10 min, ± 0,4 m). Si les coefficients manquent, le site
  écrit « non disponible » et ne calcule rien à la place.
- **Surcote** : modèle du Shom (un calcul par jour, environ 4 jours d’avance),
  lu en mer au plus près de chaque port ; à défaut, prévision du Shom à
  Saint-Quay-Portrieux, puis effet de la pression seule. Le niveau total du
  Shom est donné au-dessus du niveau moyen : ne pas le comparer directement à
  la hauteur de l’annuaire des marées ni à une altitude. Houle et vagues ne
  sont pas comptées.
- **Sols** : un modèle, pas une mesure.
- **Simulations** : ni débit, ni vitesse du courant, ni temps de propagation ;
  ponts, buses, digues et vannages ne sont pas modélisés. Là où l’eau court
  vite, le danger est sous-estimé. La profondeur est calculée au sol, au
  centre du bâtiment ; seuils et planchers sont inconnus. Les coordonnées des
  établissements sensibles sont à vérifier avant un appel en situation de
  crise ; les établissements recevant du public, campings, crèches et
  établissements des plans communaux de sauvegarde ne sont pas couverts. Un résultat nul ne garantit pas l’absence d’inondation :
  petits cours d’eau, ruissellement et remontées de nappe ne figurent pas
  toujours dans l’atlas.
- **Prévision 48 h** : voir l’étude au § 3.6. L’indicateur des embouchures
  n’est pas évalué.
- **Prévision heure par heure des stations sans Vigicrues** : voir § 3.7.
  Elle dépend de la pluie prévue : une pluie mal prévue fausse la courbe.

</details>

---

## 7. Questions fréquentes

**La station est verte mais la rivière déborde chez moi.**
Le vert vaut pour un long tronçon de rivière, pas pour chaque rue. Les petits
ruisseaux, le ruissellement et la nappe ne sont pas suivis. Fiez-vous au
terrain et aux consignes locales, et signalez-le par « Votre avis ».

**Une station affiche « n.d. » ou un cercle gris.**
Elle n’a rien envoyé depuis plus de 24 h (panne). Ce n’est pas un signe de
calme.

**La rivière dépasse une crue passée, et pourtant la vigilance reste verte.**
C’est une crue passée, pas un seuil de vigilance. Seul Vigicrues fixe la
vigilance, avec ses propres critères.

**La prévision 48 h dit « Faible » : suis-je tranquille ?**
Non. Un risque faible n’est pas une absence de risque. Regardez d’abord
Vigicrues, puis la pluie prévue et l’état des sols.

**Binic n’a pas de couleur.**
Cette station ne dépend d’aucun secteur de vigilance Vigicrues. Ses mesures
sont affichées sans couleur.

**J’appuie sur ↻ et rien ne change.**
La source n’a rien publié de nouveau. Le site affiche quand la suite est
attendue (« à propos des données », bandeau, prévision 48 h). Chaque station
envoie ses mesures à son rythme : on ne peut pas annoncer la prochaine.

**Le site est lent à s’ouvrir.**
La source des hauteurs met parfois 10 à 30 s à répondre. En attendant, le
site montre sa dernière lecture, datée.

---

## 8. Sources et outils liés

| Source | Ce que le site en tire |
| --- | --- |
| [Vigicrues](https://www.vigicrues.gouv.fr) (SCHAPI, SPC Vilaine et côtiers bretons) | Vigilance, [bulletin local](https://www.vigicrues.gouv.fr/bulletin_local/8), prévisions par station, Vigicrues Flash (crues soudaines) |
| [Hub’Eau](https://hubeau.eaufrance.fr) | Hauteurs et débits des 27 stations |
| [Hydroportail](https://hydro.eaufrance.fr) | Crues de référence et fiche de chaque station ; historique des hauteurs depuis 2005, pour apprendre la prévision heure par heure |
| Météo-France | APIC (pluies intenses) ; pluie mesurée par les pluviomètres (Licence Ouverte 2.0), par le connecteur Crues 22 ; pluie prévue utilisée par la prévision 48 h et la prévision heure par heure, et en secours d’Open-Meteo (« Données PNT ») ; humidité des sols (modèle SIM2, data.gouv.fr), par le connecteur Crues 22 ; historique horaire des pluviomètres (data.gouv.fr) |
| [Open-Meteo](https://open-meteo.com) | Transmet les prévisions de Météo-France (AROME, ARPEGE), puis celles de modèles plus larges au-delà de 4 jours environ : pluie et vent par commune, pression ; niveau de la mer modélisé, en secours des marées |
| [api-maree.fr](https://api-maree.fr) | Heures et hauteurs des marées, coefficients (harmoniques Ifremer / PREVIMER), par le connecteur Crues 22 |
| [Shom](https://www.data.gouv.fr/datasets/modele-hydrodynamique-2d-de-niveaux-deau-et-surcotes) — modèle de niveaux d’eau et surcotes (Licence Ouverte 2.0), par le connecteur Crues 22 | Surcote et niveau de la mer à chaque pleine mer ; à défaut, surcote prévue à Saint-Quay-Portrieux |
| [RainViewer](https://www.rainviewer.com) | Radar de pluie |
| IGN (Géoplateforme) | Fond de carte Plan IGN, relief RGE ALTI, BD TOPO, Admin Express |
| [GéoBretagne](https://geobretagne.fr) et Géo-IDE | Zones inondables des plans de prévention (Source : DDTM 22), Atlas des zones inondables |
| Sandre, INSEE, OFB | Cours d’eau, populations, barrages (référentiel des obstacles à l’écoulement) |
| FINESS, Annuaire de l’éducation, Géorisques | Établissements sensibles |
| Exploitants des webcams | Images en direct, par un lien vers leur page |

**Le connecteur Crues 22.** Les données du site passent par le connecteur
Crues 22 (`crues22-mcp-git.vercel.app`), un projet à part qui lit et met en
forme les sources : hauteurs et débits, météo, marées, vigilance et alertes,
établissements sensibles, prévisions, surcote du Shom, pluie mesurée, humidité
des sols, radar de pluie, fond de carte, zones inondables, contours des
communes, secteurs de la simulation, liste des webcams et repères de crue
(recopiés chaque lundi). Le site ne va pas les chercher ailleurs : s’il ne
répond pas, la donnée reste affichée avec son heure, ou bien le site dit qu’elle
n’est pas lue. **Une donnée absente ne veut jamais dire qu’il n’y a pas de
risque.** Restent dans le site la visite racontée (des valeurs figées) et les
polices de la page de simulation, fournies par Google Fonts.

Ce connecteur peut aussi être ajouté à un assistant conversationnel qui
accepte les connecteurs MCP (par exemple **Vibe**, de Mistral), à l’adresse
`https://crues22-mcp-git.vercel.app/mcp`. On peut alors poser des questions
en langage courant (« la Rance monte-t-elle ? »), avec les mêmes données et
les mêmes règles de prudence que sur le site.

---

## 9. Contacts et licence

- **Remarques et erreurs** : bouton « Votre avis » du site.
- **Licence** : texte complet, en français, sur
  <https://crues22.vercel.app/licence/>.
- **Code** : EUPL-1.2. **Données** : licence de leur producteur (Licence
  Ouverte Etalab 2.0 pour la plupart, CC BY 4.0 pour Open-Meteo). Le détail
  est dans le fichier `NOTICE.md` du code.
- **Récupérer le code** : le [site](https://github.com/p-philippe/crues22-code) et le
  [connecteur](https://github.com/p-philippe/crues22-mcp-code), sur GitHub.
  Il peut être repris, modifié et redistribué selon l’EUPL-1.2 ; chaque jeu
  de données garde la licence de son producteur.

### Mentions légales

Ce site est édité à titre non professionnel par un particulier, qui a choisi de
rester anonyme comme la loi le permet.

Hébergeur : Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723,
États-Unis.

Ce site mesure sa fréquentation avec Vercel Web Analytics, de façon anonyme et
sans cookie publicitaire.

Pour toute remarque : bouton « Votre avis ».

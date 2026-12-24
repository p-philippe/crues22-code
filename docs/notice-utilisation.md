# Crues 22 — notice d’utilisation

Site : **<https://crues22.vercel.app>**

Cette notice explique à quoi sert le site, comment s’en servir, d’où viennent
ses informations, ce qu’elles valent et avec quels autres outils il travaille.
On l’ouvre depuis le bouton **Notice** du bandeau du site, ou à l’adresse <https://crues22.vercel.app/notice>. Le code est
publié sur GitHub : voir « Contacts et licence », à la fin.

Pour une première découverte, une **visite guidée en 3D**, commentée à voix
haute, présente en huit étapes, sur le relief réel des Côtes-d’Armor, à quoi
sert le site et comment il fonctionne : <https://crues22.vercel.app/explication/>. Elle s’appuie sur les
données du 19 décembre 2026 ; ce n’est pas un écran de suivi en direct.

---

## 1. En bref

Crues 22 est un **démonstrateur**, développé sous **licence libre** (EUPL-1.2)
avec des **données libres d’accès**, pour favoriser le développement de projets
et de services innovants. Il montre ce que l’on peut construire en réunissant
sur un seul écran des informations publiques dispersées sur les crues des
Côtes-d’Armor :

- les hauteurs d’eau et les débits des **27 stations hydrométriques** du
  département, mesurés en temps réel ;
- la **vigilance crues officielle** (Vigicrues) et ses prévisions ;
- les avertissements **APIC** (pluies intenses, Météo-France) et
  **Vigicrues Flash** (crues soudaines) ;
- la **météo** prévue, l’**humidité des sols**, les **marées** et la
  **surcote** ;
- les **zones inondables réglementaires** (PPR) ;
- des **webcams** du littoral et des rivières ;
- une **prévision expérimentale** du risque de crue pour demain et
  après-demain ;
- une **carte 3D** du relief, avec des simulations d’inondation.

> **À retenir.** Crues 22 aide à lire la situation, il ne décide pas.
> La **vigilance officielle reste celle de Vigicrues**. Le site ne la calcule
> pas, il la recopie. Les zonages réglementaires (PPRi) font foi pour
> l’urbanisme. En cas de danger, suivez les consignes des autorités (préfecture,
> mairie) et appelez le **112**.

---

## 2. Accéder au site

- Il fonctionne dans un navigateur récent, sur ordinateur, tablette et
  téléphone. Rien à installer.
- Il n’y a ni compte ni mot de passe. Le site est public et gratuit.
- La carte 3D demande WebGL. Sans WebGL, elle affiche un message et un lien
  vers la carte 2D. La synthèse, la liste des stations et le curseur de temps
  restent disponibles.
- Le site se lit au clavier : touche Tab, Entrée ou Espace sur une station,
  Échap pour fermer une fiche ou un panneau.

---

## 3. L’écran principal

### 3.1 Le bandeau du haut

| Élément | Rôle |
| --- | --- |
| **Pastille de vigilance** | Niveau le plus élevé des tronçons Vigicrues du département : vert, jaune, orange ou rouge. « Non lue » si le bulletin n’a pas pu être lu. |
| **Ligne du bulletin** | Heure et texte du bulletin Vigicrues du SPC Vilaine et côtiers bretons. Un appui la déplie et donne un lien vers le bulletin complet. Dessous, l’heure limite du **prochain bulletin**, telle que Vigicrues l’annonce. |
| **Notice** | Ouvre cette notice. |
| **Heure** | Heure de Paris (sur grand écran). |
| **Bouton ↻** | Relit toutes les données tout de suite, puis dit l’heure du relevé et celle de la prochaine relecture automatique. Il n’est pas nécessaire : la page se relit toute seule. |
| **Votre avis** | Envoyer un avis ou signaler une crue observée (voir § 6). |

Des **bandeaux** peuvent apparaître sous les onglets :

- **orange**, avec la liste des communes concernées, quand un APIC ou un
  Vigicrues Flash est en cours ;
- **bleu**, quand les données affichées datent de plus de quelques minutes
  (« hauteurs Hub’Eau lues à … ») ou quand Hub’Eau ne répond pas ;
- **rouge**, « Données incomplètes », quand une source a échoué. L’heure des
  dernières hauteurs lues est alors indiquée.

### 3.2 La barre du bas

C’est un décompte qui sert aussi de légende :

- nombre de **stations à jour**, c’est-à-dire avec une mesure de moins de 2 h ;
- heure de la **dernière lecture** et de la **prochaine relecture
  automatique** (« Lu à 14:02, relecture à 14:07 ») ;
- nombre de stations par **couleur de vigilance** (jaune, orange et rouge ne
  s’affichent que s’il y en a) ;
- stations **hors tronçon** (Binic : mesurée, mais sans niveau de vigilance) ;
- **mesures de plus de 2 h** (contour en tirets) et stations **sans mesure**
  depuis plus de 24 h (anneau gris) ;
- nombre de communes en **APIC** et en **Flash**. « n.d. » veut dire que le
  nombre n’a pas pu être lu, pas qu’il vaut zéro.

### 3.3 Les onglets

| Onglet | Pour quoi faire |
| --- | --- |
| **Carte** | Voir les stations et les couches (radar, marées, PPR, sols, pluie, surcote, prévisions) |
| **Stations** | Classer les 27 stations, de la plus proche de sa crue de référence à la plus éloignée |
| **Bulletin** | Lire une synthèse courte : points sensibles maintenant, évolutions à surveiller d’ici 72 h |
| **Prévision 48 h** | Voir le risque de crue demain et après-demain (expérimental) |
| **Météo** | Lire la pluie, la température et les rafales dans 5 zones du département |
| **Sols** | Voir l’humidité des sols par profondeur |
| **Webcams** | Voir le littoral et les rivières en images |
| **Carte 3D ↗** | Ouvrir le relief, les simulations d’inondation et les PPRi (page séparée) |

---

## 4. Onglet par onglet

### 4.1 Carte

Chaque **point** est une station. Sa **couleur** est le niveau de vigilance
du tronçon Vigicrues de la station : vert, jaune, orange ou rouge. Le gris
cerclé de bleu marine signale une station hors tronçon.

| Aspect du point | Signification |
| --- | --- |
| Plein | Mesure de moins de 2 h |
| Contour en tirets | Dernière mesure de 2 à 24 h : valeur affichée, mais datée |
| Anneau gris | Pas de mesure depuis plus de 24 h |
| Anneau orange | Vigicrues a publié une prévision pour cette station |
| Anneau violet (couche Prévisions) | Station que Vigicrues prévoit habituellement |

En survolant un point, on voit le nom, la rivière, la hauteur et la tendance.
Un clic ouvre la **fiche station** (§ 4.3).

**Boutons de couches**, en haut de la carte :

- **Radar** : animation de la pluie récente et immédiate (RainViewer).
- **Marées** : pleines et basses mers à Perros-Guirec, cotes approchées,
  coefficients par pleine mer. Un coefficient de 95 ou plus est une grande
  marée (en rouge). De 70 à 94, ce sont des vives-eaux (en orange).
- **Zones PPR** : zones d’aléa des 11 PPR inondation des Côtes-d’Armor (9 PPRi et
  2 PPR submersion marine), de faible à très fort. Elles décrivent la **crue de
  référence du plan**, pas la situation du jour.
- **Sols** : indice de saturation des sols par zone, de « sec » à « saturé »
  (40 / 60 / 75 / 90 %).
- **Pluie** : cumul prévu pour le jour choisi (boutons par jour), par zone.
- **Surcote** : effet de la pression seule sur le niveau de la mer, par port
  (« baromètre inverse »). Le vent et la houle ne sont pas comptés. Par vent
  de mer fort, la surcote réelle peut être plus forte.
- **Prévisions** : stations où Vigicrues publie une simulation.

### 4.2 Stations

C’est un tableau des 27 stations, **classées par écart à leur premier repère
de crue**. La station la plus proche de sa crue de référence est en tête. Les
stations sans mesure récente sont à la fin.

| Colonne | Contenu |
| --- | --- |
| Hauteur | Dernière hauteur à l’échelle, en mètres. L’heure s’affiche en orange si la mesure a plus de 2 h. |
| Tendance | Variation sur 3 h, en cm/h, avec une flèche |
| Écart repère | Hauteur moins premier repère. **Rouge** : repère atteint ou dépassé. **Orange** : moins de 20 cm en dessous. |
| Relevé | Âge de la mesure |
| Vigilance | Couleur du tronçon, ou « hors tronçon » |

Un clic sur une ligne ouvre la fiche station.

### 4.3 Fiche station

Elle s’ouvre depuis la carte ou le tableau. On y trouve :

- le niveau de vigilance et le **tronçon** Vigicrues ;
- la **hauteur** en grand, la **tendance sur 3 h**, le **débit** et l’heure du
  relevé ;
- une **réglette** graduée par les crues de référence, avec l’écart à la plus
  basse ;
- la **courbe des 12 dernières heures** avec les crues de référence. Pour
  chacune, on voit le pourcentage atteint et un **délai estimé au rythme des
  3 dernières heures**. Ce délai est une extrapolation, pas une prévision ;
- la **prévision Vigicrues**, quand elle existe : tendance centrale, maximum
  et heure de production ;
- des liens vers la page de la station sur **Vigicrues** et sur
  **Hydroportail**, et le bouton « Voir sur la carte ».

> **Les repères de crue ne sont pas des seuils de vigilance.** Les repères s1,
> s2 et s3 sont les hauteurs atteintes lors des trois plus hautes crues de
> référence publiées par le SPC pour la station (Hydroportail). Ce sont des
> repères historiques. Quand le SPC ne publie que deux crues (Jugon-les-Lacs),
> il n’y a pas de s1 : le premier repère est alors la crue médiane.

### 4.4 Bulletin

Le site rédige un bulletin court à partir des sources lues. Il ne répète pas
la carte : il ne retient que ce qui mérite l’attention.

- **État général** : *Calme*, *Attention* ou *À suivre de près*, avec une
  phrase-titre.
- **Points sensibles** (maintenant) :
  - vigilance au-dessus du vert ;
  - APIC ou Flash en cours ;
  - station au-dessus de son premier repère, ou à moins de 30 cm ;
  - premier repère atteint sous 12 h au rythme actuel ;
  - montée de 5 cm/h ou plus ;
  - prévision Vigicrues publiée ;
  - établissements sensibles en zone inondable sur le secteur concerné.
- **À surveiller d’ici 72 h** :
  - pluie de 15 mm ou plus en un jour sur un sol très humide (75 % ou plus) ;
  - pluie de 25 mm ou plus en un jour ;
  - 40 mm ou plus en 3 jours ;
  - grande marée (coefficient de 95 ou plus), ou vives-eaux avec surcote ;
  - dépression, vent de mer fort à pleine mer, creusement sous 995 hPa.
- **Non vu** : ce que le bulletin ne sait pas regarder.

Chaque point cite sa source. Le bouton **Copier** met le texte dans le
presse-papiers, pour le coller dans un message ou un courriel. Le bulletin est
relu toutes les 5 minutes.

### 4.5 Prévision 48 h (expérimentale)

Cet onglet donne, pour chaque station, le **risque de rivière très haute
demain et après-demain** et la **hauteur d’eau attendue**.

- **Rivière très haute** veut dire ici un débit que la rivière n’atteint en
  moyenne qu’un jour sur cent, soit 3 à 4 jours par an. C’est un repère pour
  comparer les rivières entre elles, pas une crue historique : la hauteur reste
  en général bien sous s1. Un risque « Élevé » avec une hauteur sous s1 n’est
  donc pas une contradiction. Ce n’est ni un seuil de débordement ni un niveau
  de vigilance.
- **Classes de risque**, en violet (le violet n’est pas une couleur de
  vigilance) :

  | Classe | Probabilité |
  | --- | --- |
  | Faible | moins d’1 chance sur 10 |
  | Possible | 1 à 3 chances sur 10 |
  | Élevé | 3 à 5 chances sur 10 |
  | Très élevé | plus d’1 chance sur 2 |

- **Hauteur attendue** : le débit prévu est traduit en hauteur à l’échelle,
  puis comparé aux repères s1, s2 et s3. Le tableau met en avant le haut de la
  fourchette et sa part de s1, la plus basse des trois plus fortes crues
  connues : « 40 % de s1 » veut dire que l’eau monterait jusqu’à 40 % de la
  hauteur atteinte lors de cette crue. Une station sans s1 est comparée à s2. Au-delà de la plus forte crue mesurée, il affiche seulement
  « plus de … m ».
- Le tableau donne aussi, par station, la pluie prévue aujourd’hui, demain et
  après-demain. Un clic ouvre le détail : débit attendu, facteurs qui pèsent,
  situation du jour.
- **Embouchures** : un indicateur à part signale la rencontre d’une rivière
  haute, d’une grande marée et d’une mer surélevée. Un facteur donne « à
  suivre », deux « à surveiller », trois « risque marqué ». Il n’est pas
  évalué.
- La case **« Voir avec un épisode fictif »** montre l’affichage en période de
  crue, avec des données inventées et clairement signalées.
- Le bouton **Notice** de l’onglet explique la méthode et donne les résultats
  du test sur les crues passées.

**Comment elle est faite.** Un modèle d’apprentissage automatique, réappris
chaque matin, part de la situation du jour : débits, pluie, sols, pluie prévue
par Météo-France, pression, vent, marée. Il a appris sur l’historique des 27
stations ce qui a suivi des situations semblables.

> **Ordre de lecture pour demain et après-demain.** Lisez d’abord la
> **prévision officielle Vigicrues**, quand la station en a une : elle prime.
> Elle apparaît dans la colonne « Vigicrues » du tableau. Lisez ensuite la
> prévision expérimentale. **Un risque faible n’est pas une absence de
> risque** : lors du test, environ la moitié des débuts d’épisode n’ont pas
> été annoncés.

### 4.6 Météo

Prévisions Open-Meteo pour 5 zones :

| Zone | Ville |
| --- | --- |
| Baie de Saint-Brieuc | Saint-Brieuc |
| Trégor | Lannion |
| Argoat | Guingamp |
| Centre / Blavet | Loudéac |
| Rance / est | Dinan |

Pour chaque zone : pluie actuelle (mm/h), cumul des 12 dernières heures,
pluie prévue sur 24 h (graphique heure par heure), cumuls des jours suivants,
température et rafales. Les cumuls sont comptés par jour calendaire, à l’heure
de Paris.

### 4.7 Sols

Eau contenue dans le sol par tranche de profondeur (0–1, 1–3, 3–9, 9–27 et
27–81 cm), d’après le modèle Open-Meteo. Un indice global est calculé par
zone. Un sol déjà gorgé d’eau ruisselle davantage : la même pluie y fait
monter les rivières plus vite.

Ce n’est **pas la nappe profonde**. L’indice repose sur des seuils de sol
argilo-limoneux par défaut. Une valeur de plus de 3 h n’est jamais présentée
comme actuelle.

### 4.8 Webcams

C’est une carte d’une vingtaine de webcams publiques, de Trégastel à
Lancieux : plages, ports, embouchures (Le Légué, Lannion sur le Léguer),
et Dinan sur la Rance. Un clic donne le lien vers la page où l’exploitant
(commune, office de tourisme, Vision Environnement…) montre l’image en direct.
Le site n’affiche pas les images et ne garantit pas qu’elles fonctionnent.

### 4.9 Carte 3D (`/relief/`)

C’est une page à part, ouverte par l’onglet « Carte 3D ↗ ». Le lien
« ← Crues 22 » ramène au site.

**En haut, une synthèse** : vigilance Vigicrues, stations au-dessus de leur
premier repère, station la plus proche du sien, APIC et Flash.

**La carte du département en relief.**

- La **colonne bleue** est la hauteur mesurée. Les **anneaux** jaune, orange
  et rouge sont les trois crues de référence. L’**anneau fin noir** est le
  maximum prévu par Vigicrues.
- Couches qu’on peut masquer : densité de population (fond violet), barrages
  de 5 m de chute et plus (triangles), étiquettes des secteurs PPRi.
- **Curseur Temps** : il parcourt les 48 h de mesures, puis la prévision
  Vigicrues quand il y en a une. Le bouton « Rejouer les 48 h » anime ce
  parcours.
- Liste et fiche des stations, classées par écart au premier repère, avec la
  courbe sur 48 h.

**La section « Inondations : stations et PPRi »** offre deux vues.

- **Simulation par station** : on choisit une hauteur à l’échelle, et l’eau
  remplit le fond de vallée. Le site affiche les bâtiments atteints, en
  distinguant ceux **sous 0,5 m d’eau ou plus** (au-delà, l’eau est
  généralement dangereuse pour une personne), ainsi que les routes et les
  établissements sensibles touchés (santé, médico-social, social,
  enseignement, Seveso/IED).
- **Secteur PPRi** : le zonage officiel de la crue de référence, avec les
  bâtiments par classe d’aléa. Hors des PPRi, l’**Atlas des zones
  inondables** (AZI). Sur les secteurs côtiers, on règle le niveau de la mer
  en m NGF. Une **comparaison simulation / PPRi** indique le calage.

Toutes les explications sont dans la fenêtre **Notice** de la page : lecture
de la carte, fraîcheur des données, barrages, méthode, limites et sources.

La page relit les mesures toutes les 5 minutes et les applique sur place, sans
bouger la vue. L’heure de la prochaine relecture est affichée en haut de la
page. Si les mesures en direct ne répondent pas, elle affiche un
**relevé de secours daté**, sans vigilance ni alertes, signalé par un bandeau.
Ce relevé ne sert pas à juger de la situation en cours.

---

## 5. Horaires de mise à jour

Toutes les heures sont celles de Paris. Une information passe par trois
étapes, chacune avec son propre rythme :

1. la **source** la publie : Vigicrues, Hub’Eau, Météo-France… ;
2. le **serveur** du site la relit ;
3. la **page** ouverte dans le navigateur la relit à son tour.

### 5.1 Ce que fait la page ouverte

Il n’est pas utile de recharger la page : elle se relit toute seule, et chaque
écran affiche l’heure de la prochaine relecture.

| Écran | Relecture |
| --- | --- |
| Carte, Stations, Météo, Sols, marées, vigilance | **Toutes les 5 min**, tant que l’onglet du navigateur est visible. Au retour sur l’onglet, relecture immédiate si la dernière a plus de 5 min. |
| Bulletin | Toutes les 5 min |
| Prévision 48 h | Toutes les 30 min ; toutes les 5 min le matin, tant que celle du jour n’est pas arrivée |
| Carte 3D | Toutes les 5 min, appliquées sur place |

Le bouton **↻** du bandeau relit tout sur-le-champ. Si la lecture reçue est
ancienne, la page relit d’elle-même 20 s plus tard, jusqu’à 3 fois. Si rien
n’a pu être lu, elle réessaie toutes les 30 s, jusqu’à 5 fois.

### 5.2 Ce que fait le serveur du site

Le serveur garde chaque lecture un court moment, pour répondre vite à tous
les visiteurs. Ce délai s’ajoute au rythme de la source.

| Donnée | Relue par le serveur au plus tous les… |
| --- | --- |
| Hauteurs et débits (Hub’Eau) | 1 min 30 environ |
| Vigilance, APIC, Vigicrues Flash | 3 min (texte du bulletin du SPC : 10 min) |
| Bulletin Crues 22 | 2 min |
| Météo, humidité des sols | 2 min, puis jusqu’à 5 min de cache |
| Prévisions Vigicrues par station (couche Prévisions de la carte) | 5 à 10 min |
| Prévision 48 h | 30 min ; 3 min le matin tant que celle du jour n’est pas arrivée, ou si la prévision Vigicrues d’une station n’a pas été lue |
| Marées et coefficients | 1 h |
| Carte 3D (relevé) | 2 min |
| Établissements sensibles en zone inondable | 24 h |

En pratique, une hauteur publiée par Hub’Eau apparaît sur une page ouverte
**en 10 minutes au plus** en temps normal. Il en va de même pour la
vigilance Vigicrues.

### 5.3 Rythme des sources

| Source | Quand elle se met à jour |
| --- | --- |
| **Bulletin de vigilance Vigicrues** | Au moins deux fois par jour, **vers 10 h et 16 h**, et plus souvent en cas de crue. L’heure limite du prochain est affichée dans le bandeau. |
| **Prévisions Vigicrues par station** | Seulement en période de crue, au rythme du SPC. Hors crue, « aucune publiée » est l’état normal. |
| **APIC et Vigicrues Flash** | En continu, au fil des épisodes de pluie |
| **Hauteurs et débits (Hub’Eau)** | Au rythme de transmission de chaque station. Hub’Eau publie parfois avec retard : la barre du bas indique alors l’heure de sa dernière mesure. |
| **Débits validés** | Le lendemain ou plus tard : le débit du jour reste provisoire |
| **Météo et sols (Open-Meteo)** | Plusieurs fois par jour, selon les modèles |
| **Prévision 48 h** (connecteur Crues 22) | **Une fois par jour, le matin, vers 8 h 15** (une heure plus tard en heure d’été). Avant ce calcul, l’onglet montre celle de la veille, avec l’avertissement « Prévision émise le … ». L’onglet affiche l’heure de la prochaine. |
| **Repères de crue s1, s2, s3 et tronçons** | **Chaque lundi** : relevé par le connecteur vers 5 h, recopié sur le site vers 8 h (une heure plus tard en heure d’été) |
| **Zones PPR, simulations, établissements sensibles** | Fichiers mis à jour à la main, datés dans la notice de la carte 3D (relevés de novembre 2026) |
| **Webcams** | Au rythme de chaque exploitant |

### 5.4 Règles d’affichage

Elles sont toujours les mêmes :

- Une **mesure de plus de 2 h** n’est jamais présentée comme actuelle. Elle
  reste affichée, avec son heure.
- **Plus de 24 h** sans mesure donne « n.d. » (non disponible), avec la
  dernière valeur datée.
- Quand une source ne répond pas, le site sert sa **dernière lecture
  valide**, datée, et le dit dans un bandeau. Il réessaie de lui-même.
- À la réouverture, le navigateur affiche les **dernières valeurs connues**,
  datées, pendant la nouvelle lecture.

> **« n.d. », zéro ou liste vide ne veulent pas dire « pas de risque ».** Ils
> veulent dire que l’information n’a pas été lue ou n’est pas publiée.
> Vérifiez sur Vigicrues.

---

## 6. Donner son avis, signaler une crue

Le bouton **Votre avis** est présent sur tous les onglets et sur la carte 3D.
On peut y :

- dire si l’onglet a été **utile** (oui ou non) ;
- laisser un **commentaire** facultatif : ce qui manque, ce qui est peu
  clair, une erreur ;
- signaler une **crue constatée sur le terrain** : station la plus proche ou
  commune, et date.

L’avis est **anonyme** : pas de compte, pas d’adresse IP ni de navigateur
enregistrés. Les adresses de courriel et les numéros de téléphone tapés dans
le commentaire sont masqués. Aucun courriel n’est envoyé. Les avis sont
rangés dans un stockage privé et lus chaque semaine par le responsable du
site.

> Ce bouton **n’est pas un moyen d’alerte**. Une situation de danger se
> signale au **112** (ou au 18, ou au 17), pas sur ce site.

---

## 7. Limites d’usage

**Ce que le site n’est pas.**

- Ce n’est **pas un service officiel** de l’État ni du réseau Vigicrues. C’est
  un démonstrateur indépendant, qui reprend des données publiques.
- Il **ne fixe aucun niveau de vigilance**. Le niveau affiché est celui du
  bulletin Vigicrues, et il ne se déduit pas des hauteurs.
- Il **ne remplace pas** les consignes de la préfecture, des communes ni des
  plans communaux de sauvegarde.
- Les **simulations** de la carte 3D et la **prévision 48 h** sont des ordres
  de grandeur. Elles n’ont **aucune valeur réglementaire** et ne sont pas des
  prévisions officielles. Le **PPRi fait foi**.

**Limites des données.**

- Hub’Eau publie parfois avec retard, ou laisse une station muette. Une
  station en panne reste en panne sur le site.
- Les débits du jour sont provisoires.
- Les **marées** sont recalées sur l’annuaire du SHOM : ± 10 min sur l’heure,
  ± 0,25 m sur la cote. Les coefficients viennent d’api-maree.fr. S’il manque,
  le site affiche « non disponible » et ne fait aucun calcul de remplacement.
- La **surcote** affichée vient de la pression seule. Le vent et la houle
  peuvent l’augmenter.
- L’**humidité des sols** vient d’un modèle, pas d’une mesure.

**Limites des simulations (carte 3D).**

- Elles ne calculent ni débit, ni vitesse du courant, ni temps de
  propagation. Ponts, buses, digues et vannages ne sont pas modélisés. Là où
  l’eau court vite, le danger est **sous-estimé**.
- La profondeur est calculée au sol, au centre du bâtiment. Seuils et
  planchers sont inconnus.
- Les coordonnées des établissements sensibles sont **à vérifier avant un
  appel en situation de crise**. Les ERP, campings, crèches et établissements
  des plans communaux de sauvegarde ne sont pas couverts.
- Un résultat nul ne garantit pas l’absence d’inondation. Petits cours d’eau,
  ruissellement et remontées de nappe ne figurent pas toujours dans l’AZI.

**Limites de la prévision 48 h.**

- Elle est expérimentale. Lors du test, environ la moitié des débuts
  d’épisode n’ont pas été annoncés.
- La hauteur attendue n’a pas été testée sur les crues passées.
- L’indicateur des embouchures n’est pas évalué.

**Disponibilité.** Le site est fourni sans garantie de service. Il dépend de
sources extérieures qui peuvent être indisponibles, souvent pendant les
épisodes où on en a le plus besoin. Gardez toujours un accès direct à
[vigicrues.gouv.fr](https://www.vigicrues.gouv.fr).

---

## 8. Liens avec d’autres outils

### 8.1 Sources lues par le site

| Outil ou service | Ce que le site en tire |
| --- | --- |
| [Vigicrues](https://www.vigicrues.gouv.fr) (SCHAPI, SPC Vilaine et côtiers bretons) | Vigilance par tronçon, [bulletin local](https://www.vigicrues.gouv.fr/bulletin_local/8), prévisions par station, Vigicrues Flash |
| [Hub’Eau](https://hubeau.eaufrance.fr) — hydrométrie temps réel | Hauteurs et débits des 27 stations |
| [Hydroportail](https://hydro.eaufrance.fr) | Crues de référence (s1, s2, s3), fiche et historique de chaque station |
| Météo-France | APIC (pluies intenses) ; pluie prévue utilisée par la prévision 48 h |
| [Open-Meteo](https://open-meteo.com) | Météo, humidité des sols, pression, niveau marin modélisé |
| [api-maree.fr](https://api-maree.fr) | Coefficients de marée |
| [RainViewer](https://www.rainviewer.com) | Radar de pluie |
| IGN (Géoplateforme) | Fond de carte Plan IGN, relief RGE ALTI, BD TOPO, Admin Express |
| [GéoBretagne](https://geobretagne.fr) et Géo-IDE | Zones d’aléa des PPRi et des PPR submersion marine (Source : DDTM 22), Atlas des zones inondables |
| Sandre, INSEE, OFB | Cours d’eau, populations, barrages (référentiel des obstacles à l’écoulement) |
| FINESS, Annuaire de l’éducation, Géorisques | Établissements sensibles |
| Exploitants des webcams | Images en direct, par un lien vers leur page |

### 8.2 Le connecteur Crues 22 (MCP)

Une partie des données passe par le **connecteur Crues 22**
(`crues22-mcp-git.vercel.app`). C’est un projet distinct qui lit et met en
forme les sources officielles. Il fournit au site :

- la synthèse de vigilance, d’APIC et de Flash ;
- les établissements sensibles en zone inondable ;
- la prévision 48 h expérimentale et les prévisions Vigicrues par station ;
- le catalogue des stations : repères de crue et tronçons, recopiés chaque
  lundi par une tâche GitHub.

Le même connecteur peut être branché à un assistant conversationnel qui
accepte les connecteurs MCP, par exemple **Vibe**, de Mistral. On l’y ajoute
comme connecteur personnalisé, avec l’adresse
`https://crues22-mcp-git.vercel.app/mcp`. On peut alors poser des questions en
langage courant (« la Rance monte-t-elle ? »,
« quels établissements seraient touchés à Guingamp ? »). On obtient les mêmes
données que sur le site, avec les mêmes règles de prudence : la vigilance vient
de Vigicrues seule, une donnée manquante ne veut pas dire absence de risque, et
le PPRi fait foi.

### 8.3 Sortir du site

- Depuis une fiche station, on ouvre la page **Vigicrues** ou **Hydroportail**
  de la station.
- La ligne du bulletin mène au **bulletin Vigicrues complet**.
- Le bouton **Copier** de l’onglet Bulletin donne un texte prêt à coller dans
  un courriel ou une messagerie.
- Une webcam mène à la page de son exploitant.

---

## 9. Questions fréquentes

**La station est verte mais la rivière déborde chez moi.**
Le vert est le niveau du tronçon Vigicrues, pas l’état de chaque rue. Les
petits cours d’eau, le ruissellement et les remontées de nappe ne sont pas
suivis par les stations. Fiez-vous au terrain et aux consignes locales, et
signalez-le par « Votre avis » (crue constatée).

**Une station affiche « n.d. » ou un anneau gris.**
Hub’Eau n’a rien publié depuis plus de 24 h : panne de la station ou de la
transmission. Ce n’est pas une indication de calme.

**Pourquoi la hauteur dépasse-t-elle le « premier repère » sans vigilance
jaune ?**
Les repères sont des crues historiques, pas des seuils de vigilance. Seul
Vigicrues fixe la vigilance, à partir de ses propres critères et prévisions.

**La prévision 48 h annonce « Faible » : suis-je tranquille ?**
Non. Un risque faible n’est pas une absence de risque. Consultez d’abord
Vigicrues, puis la météo et l’état des sols.

**Binic n’a pas de couleur.**
La station n’est rattachée à aucun tronçon Vigicrues. Ses mesures sont
affichées, sans niveau de vigilance.

**J’appuie sur ↻ et rien ne change.**
La source n’a rien publié de nouveau. Le site affiche quand la suite est
attendue : prochaine relecture dans la barre du bas, prochain bulletin
Vigicrues dans le bandeau, prochaine prévision dans l’onglet « Prévision
48 h ». Les stations transmettent leurs mesures chacune à leur rythme, sans
heure fixe : leur prochaine mesure ne peut pas être annoncée.

**Le site est lent à la première ouverture.**
Hub’Eau peut mettre 10 à 30 s à répondre. Le site montre entre-temps sa
dernière lecture, datée.

---

## 10. Contacts et licence

- **Remarques et erreurs** : bouton « Votre avis » du site.
- **Lire la licence** : texte complet, en français, sur
  <https://crues22.vercel.app/licence/>.
- **Code** : EUPL-1.2. **Données** : licence de leur producteur (Licence
  Ouverte Etalab 2.0 pour la plupart, CC BY 4.0 pour Open-Meteo). Le détail
  est dans le fichier `NOTICE.md` du code.
- **Récupérer le code** : le [site](https://github.com/p-philippe/crues22-code) et le
  [connecteur](https://github.com/p-philippe/crues22-mcp-code), sur GitHub.
- **Réutilisation** : le code peut être repris, modifié et redistribué selon
  les termes de l’EUPL-1.2, pour bâtir d’autres projets ou services ; chaque
  jeu de données garde la licence de son producteur.

# Crues 22 — avis de licence

Code de [crues22.vercel.app](https://crues22.vercel.app) © 2026 p-philippe.

## Code : EUPL-1.2

Le code écrit pour Crues 22 est sous **Licence publique de l’Union européenne
v. 1.2** (EUPL-1.2), texte complet dans [`LICENSE`](LICENSE). La version
française, de même valeur juridique, est publiée par la Commission européenne :
<https://joinup.ec.europa.eu/collection/eupl/eupl-text-eupl-12>.

Cela couvre en particulier :

- `src/components/crues/`, `src/lib/crues/`, `src/lib/server/`,
  `src/routes/` : écrans, calculs et lectures des sources du site ;
- `public/relief/index.html` et `public/relief/app.js` : la carte 3D (le code ;
  les données qu’ils embarquent sont traitées plus bas) ;
- `public/explication/index.html` : la visite guidée en 3D (même réserve pour
  ses données, sa narration et ses images ; `three.min.js` est three.js, sous
  licence MIT) ;
- `scripts/sync-catalogue.mjs` et `.github/workflows/catalogue.yml` ;
- `public/` : manifeste, icônes et image de partage de Crues 22.

## Origine

Le site a été commencé avec Grok Build (xAI). Le socle fourni par cet outil
(authentification, base de données, scripts et pages d’aperçu, manifeste) a
été retiré le 30 novembre 2026 ; le code restant a été écrit ou réécrit pour
Crues 22.

## Bibliothèques

Les dépendances (`package.json`) et les bibliothèques chargées par la carte 3D
et la visite guidée (three.js) gardent leurs propres licences libres (MIT pour
la plupart). La police Manrope de la visite est sous SIL Open Font License 1.1
(texte de la licence repris dans la page). La narration de la visite est une
voix de synthèse produite avec Piper et le modèle français SIWIS (corpus SIWIS,
CC BY 4.0).

## Données

Les données affichées ou embarquées **ne sont pas** sous EUPL : elles gardent
la licence de leur producteur, et leur source est citée sur le site.

| Données | Producteur | Conditions |
|---|---|---|
| Hauteurs et débits (Hub’Eau), repères de crue (Hydroportail) | SCHAPI, SPC Vilaine et côtiers bretons (DREAL Bretagne) | Licence Ouverte Etalab 2.0 |
| Vigilance crues, prévisions, Vigicrues Flash | Vigicrues (SCHAPI) | Licence Ouverte Etalab 2.0 |
| APIC, pluie mesurée aux pluviomètres, pluie prévue en secours d’Open-Meteo (modèles AROME et ARPEGE, « Données PNT » de data.gouv.fr), humidité des sols par commune (modèle SIM2, data.gouv.fr) | Météo-France | Licence Ouverte Etalab 2.0 |
| Météo, niveau de la mer | Open-Meteo | CC BY 4.0, citation obligatoire |
| Coefficients de marée | api-maree.fr, d’après l’atlas de composantes harmoniques Ifremer / PREVIMER | CC BY, citation obligatoire |
| Radar de pluie, repris par le connecteur | [RainViewer](https://www.rainviewer.com/) | Usage personnel et éducatif, citation avec lien obligatoire |
| Fond de carte (Plan IGN v2), relief (RGE ALTI), BD TOPO, Admin Express | IGN | Licence Ouverte Etalab 2.0 |
| Cours d’eau (BD Carthage) | Sandre | Licence Ouverte Etalab 2.0 |
| Relief régional de la visite animée (Terrain Tiles : SRTM, GMTED, ETOPO1) | AWS Open Data, d’après NASA, USGS et NOAA | Attribution des sources, citées dans la fenêtre « Données et méthode » de la visite |
| Populations légales | INSEE | Licence Ouverte Etalab 2.0 |
| Obstacles à l’écoulement (ROE) | OFB | Licence Ouverte Etalab 2.0 |
| Zones d’aléa des PPRi | Source : DDTM 22, publiées sur GéoBretagne | Licence indiquée par chaque fiche GéoBretagne |
| Atlas des zones inondables | DREAL Bretagne, publié sur GéoBretagne | Licence Ouverte Etalab 2.0 |
| Zones d’aléa des PPR submersion marine de Perros-Guirec et d’Erquy–Pléneuf-Val-André (standard COVADIS) | Source : DDTM 22, publiées sur Géo-IDE | Licence Ouverte Etalab 2.0 |
| Établissements sensibles et leur exposition | Connecteur Crues 22 (FINESS, Annuaire de l’éducation, Géorisques) | Licence Ouverte Etalab 2.0 |
| Webcams | Leurs exploitants (communes, Vision Environnement…) | Les images restent chez eux ; le site ne donne que le lien vers leur page |

Le connecteur MCP Crues 22 (`crues22-mcp-git.vercel.app`) est un projet
distinct ; ses conditions sont les siennes.

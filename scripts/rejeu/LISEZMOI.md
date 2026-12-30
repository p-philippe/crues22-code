# Rejeu du bulletin Crues 22

Rejoue le bulletin (`/api/situation`) sur un épisode passé, par le même code que le site
(`buildBricks` et `composeBulletin`), pour le recetter sans attendre la prochaine crue.

```bash
# 1. Sources de l'épisode (hors dépôt, dans scripts/rejeu/donnees/)
scripts/rejeu/telecharger.sh 2026-02-08 2026-02-22 scripts/rejeu/donnees/fevrier-2026

# 2. Bulletin à une heure donnée (--enjeux : établissements lus sur le connecteur Crues 22)
npx tsx scripts/rejeu/rejeu.ts --donnees scripts/rejeu/donnees/fevrier-2026 \
  --vigilance scripts/rejeu/fevrier-2026/vigilance.json --a 2026-02-18T09:00:00Z --enjeux

# 3. Frise heure par heure
npx tsx scripts/rejeu/rejeu.ts --donnees scripts/rejeu/donnees/fevrier-2026 \
  --vigilance scripts/rejeu/fevrier-2026/vigilance.json \
  --de 2026-02-10T00:00:00Z --jusqua 2026-02-21T00:00:00Z --pas 1 --json frise.json

# 4. Bilan des alertes S1 face à ce qui s'est passé, règles actuelles et variantes
npx tsx scripts/rejeu/bilan.ts --donnees scripts/rejeu/donnees/fevrier-2026 \
  --vigilance scripts/rejeu/fevrier-2026/vigilance.json \
  --de 2026-02-10T00:00:00Z --jusqua 2026-02-21T00:00:00Z
```

## Test de non-régression

`rejeu.test.ts` (dans `npm test`) rejoue l'épisode heure par heure depuis le
jeu compact versionné `fevrier-2026/sources.json.gz` et compare à
`fevrier-2026/reference.json`. Changement voulu du bulletin :
`npm run rejeu:reference`, puis relire le diff de la référence. Refaire le jeu
depuis les sources téléchargées : `npm run rejeu:reference -- --compacter
scripts/rejeu/donnees/fevrier-2026`. Une source absente du dossier (ou une
réponse d'erreur d'Open-Meteo) est rejouée comme une source que le site n'a
pas pu lire.

## Ce que le rejeu reconstitue, et ce qu'il ne peut pas

| Brique | Source du rejeu | Écart avec le site en direct |
|---|---|---|
| Hauteurs, tendance 3 h | Hydroportail, données brutes | Hub'Eau ne garde qu'un mois ; données brutes, proches du temps réel |
| Vigilance, phrase du SPC | Bulletins du SPC archivés (`vigilance.json`, transcrits des PDF) | Pas d'archive Vigicrues : hors des créneaux d'un bulletin connu, « vigilance non lue » |
| Pluie, pression, vent à 72 h | Open-Meteo *previous runs* : J = run du jour, J+1 = run de la veille… | Approchée au jour près, pas à l'heure du run |
| Humidité du sol | Indice SIM2 de Météo-France (data.gouv.fr), publié la veille | Suppose une publication chaque jour vers 8 h UTC |
| Marées | Open-Meteo Marine recalé comme le site | Coefficients : seulement ceux cités par le SPC (pas de clé api-maree.fr ici) |
| APIC, Vigicrues Flash | aucune archive | « non lues » |
| Prévisions Vigicrues | aucune archive | lignes « prévision proche de S1 » non testables |
| Seuils S1 | catalogue actuel | Ils incluent les crues de février 2026 elles-mêmes : S1 = pic de la crue pour 9 stations |

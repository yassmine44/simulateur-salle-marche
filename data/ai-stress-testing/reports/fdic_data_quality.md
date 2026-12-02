# FDIC — Data Quality

## Couverture historique vérifiée

- Observations panel : 231,664; banques : 6,586; trimestres présents : 44.
- Première / dernière date : 2015-03-31 – 2025-12-31.
- Trimestres absents parmi les 44 théoriques (2015 T1–2025 T4): 0 — aucun.
- Clés dupliquées traitées par préparation : 4347; voir `fdic_duplicate_resolution.csv`.
- Groupes en conflit de valeurs non nulles : 3; les valeurs API priment sur les champs demandés, les compléments d'autres champs et la résolution détaillée sont consignés dans `fdic_duplicate_resolution.csv`.

## Manquants des indicateurs de l'instantané

| Colonne | Manquants (%) |
|---|---:|
| `ASSET` | 0.00% |
| `EQ` | 0.21% |
| `EQTOT` | 0.21% |
| `LNLS` | colonne absente de l'instantané |
| `LNLSNET` | 0.00% |
| `LNLSRES` | colonne absente de l'instantané |
| `NETINC` | 0.21% |
| `ROA` | 0.00% |
| `ROE` | 0.25% |
| `NCLNLSR` | 0.00% |
| `NTLNLSR` | 0.00% |
| `NTLNLS` | 0.21% |
| `LNATRESR` | 0.00% |
| `RBC1AAJ` | 0.00% |
| `IDT1RWAJR` | 0.00% |
| `NPERFV` | 0.00% |
| `DEP` | 0.00% |

## Anomalies de ratios (instantané; signalement uniquement, aucune suppression)

| Ratio | Valeurs < 0 | Valeurs > 100 | Valeurs hors bornes IQR 1,5 |
|---|---:|---:|---:|
| `ROA` | 227 | 0 | 247 |
| `ROE` | 226 | 3 | 216 |
| `NCLNLSR` | 0 | 0 | 322 |
| `NTLNLSR` | 696 | 0 | 576 |
| `LNATRESR` | 0 | 0 | 348 |
| `RBC1AAJ` | 0 | 2 | 299 |
| `IDT1RWAJR` | 0 | 25 | 107 |
| `NPERFV` | 0 | 0 | 320 |

- Colonnes entièrement vides (8) : `P9LTOT`, `MSA_NAME`, `NALTOT`, `LSAORE`, `LSALNLS`, `P3LTOT`, `LSAOA`, `LSASCDBT`.
- Les valeurs négatives de `NTLNLSR` représentent potentiellement des recouvrements nets; elles ne sont pas supprimées. Les ratios extrêmes et les valeurs au-delà de 100 sont à examiner selon la définition et le dénominateur, pas automatiquement invalides.
- Les statistiques IQR signalent des observations à investiguer; aucune ligne n'a été élaguée ou winsorisée.
- L'instantané transmis n'indique pas son URL ni les paramètres de téléchargement d'origine; le manifeste consigne son chemin source local et son empreinte, sans inventer une URL.
- Les sources tunisiennes locales sont uniquement des observations 2025; les valeurs absentes des états ne sont pas converties en zéros.

## Recommandations avant le futur Machine Learning

1. Valider les 44 trimestres et les éventuelles périodes absentes à partir du manifeste d'API, sans assimiler absence de réponse à zéro.
2. Examiner les fusions, fermetures et changements de certificat avant d'interpréter `CERT` comme une entité économique longitudinale.
3. Fixer la cible et l'horizon après validation des définitions et du panel; comparer la stabilité des ratios et les données manquantes par période.
4. Documenter les valeurs extrêmes et les changements de définition; conserver les observations brutes et les fichiers d'audit.
5. Ne pas mélanger FDIC, EBA et Tunisie sans dictionnaires, périmètres, fréquences et unités harmonisés.

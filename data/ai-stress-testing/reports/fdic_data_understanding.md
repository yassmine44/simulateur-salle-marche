# FDIC — Data Understanding (CRISP-DM)

## Provenance et périmètre

- Instantané source : `Financial_11_15_2026.csv`, 4,347 lignes × 161 colonnes.
- Encodage détecté : `utf-8-sig`; séparateur : `','`.
- Banques (`CERT`) : 4,347; dates `REPDTE` : 20251231.
- Panel préparé : 231,664 observations, 6,586 banques, 44 trimestres; dates 2015-03-31 – 2025-12-31.
- Doublons `CERT + REPDTE` dans l'instantané : 0.
- Comparaison 2025 T4 : 4,347 lignes dans le CSV fourni contre 4,411 dans l'API; 4,347 clés se chevauchent, 64 enregistrements API supplémentaires et 3 groupes avec valeurs non nulles divergentes.
- En cas de chevauchement, les champs demandés à l'API font autorité; seuls les champs non demandés à l'API sont complétés depuis le CSV fourni. Chaque ligne contributrice est traçable et l'audit est conservé.
- Les montants financiers sont conservés dans l'unité de l'extraction FDIC (milliers USD); les ratios FDIC sont laissés dans l'unité publiée (%), sans conversion heuristique.

## Disponibilité des champs pertinents dans l'instantané

| Colonne | Disponibles | Manquants (%) |
|---|---:|---:|
| `ASSET` | 4347/4347 | 0.00% |
| `EQ` | 4338/4347 | 0.21% |
| `EQTOT` | 4338/4347 | 0.21% |
| `LNLS` | colonne absente | colonne absente |
| `LNLSNET` | 4347/4347 | 0.00% |
| `LNLSRES` | colonne absente | colonne absente |
| `NETINC` | 4338/4347 | 0.21% |
| `ROA` | 4347/4347 | 0.00% |
| `ROE` | 4336/4347 | 0.25% |
| `NCLNLSR` | 4347/4347 | 0.00% |
| `NTLNLSR` | 4347/4347 | 0.00% |
| `NTLNLS` | 4338/4347 | 0.21% |
| `LNATRESR` | 4347/4347 | 0.00% |
| `RBC1AAJ` | 4347/4347 | 0.00% |
| `IDT1RWAJR` | 4347/4347 | 0.00% |
| `NPERFV` | 4347/4347 | 0.00% |
| `DEP` | 4347/4347 | 0.00% |

## Cibles possibles (candidats, pas encore définis comme cibles d'entraînement)

| Colonne | Disponible | Manquants | Paires banque-trimestres consécutifs | Définition officielle / interprétation |
|---|---:|---:|---:|---|
| `NCLNLSR` | 231664/231664 | 0.00% | 225078 | Ratio FDIC de prêts et contrats de location non courants sur prêts bruts. |
| `NTLNLSR` | 231664/231664 | 0.00% | 225078 | Ratio FDIC de pertes nettes sur prêts/contrats de location; proxy de pertes, pas coût du risque comptable. |
| `LNATRESR` | 231664/231664 | 0.00% | 225078 | Ratio FDIC de réserves pour pertes sur prêts sur prêts bruts. |
| `IDT1RWAJR` | 231664/231664 | 0.00% | 225078 | Ratio FDIC de capital Tier 1 fondé sur les actifs pondérés par le risque. |
| `RBC1AAJ` | 231664/231664 | 0.00% | 225078 | Ratio de levier FDIC sous Prompt Corrective Action. |

Les paires sont un simple décompte de disponibilité à deux trimestres consécutifs; aucune variable décalée ni modèle n'est produit.

## Sources et données bancaires tunisiennes locales

`data/banking/` contient des observations tunisiennes 2025, avec fréquence, identifiants et définitions différents. Les CSV mesurés sont :

| CSV | Lignes | Banques | Dates | Crédits bruts disponibles | Provisions de crédit disponibles |
|---|---:|---:|---|---:|---:|
| `SIX7_banques_2025_donnees_sources.csv` | 2 | 2 | 2025-12-31 | 2/2 | 2/2 |
| `SIX7_banques_2025_donnees_sources_13_banques.csv` | 13 | 13 | 2025-12-31 | 7/13 | 8/13 |
| `SIX7_banques_2025_donnees_sources_5_banques.csv` | 5 | 5 | 2025-12-31 | 5/5 | 5/5 |
| `SIX7_banques_2025_donnees_sources_8_banques.csv` | 8 | 8 | 2025-12-31 | 6/8 | 7/8 |

Les PDF source et classeurs restent inchangés. Ces fichiers n'ont ni séries trimestrielles comparables, ni clés FDIC, ni les mêmes définitions réglementaires; ils sont conservés séparément et ne sont pas fusionnés avec le panel FDIC.

## Références officielles FDIC

- API Financials : [https://api.fdic.gov/banks/docs/](https://api.fdic.gov/banks/docs/)
- Définitions des champs RISVIEW : [https://api.fdic.gov/banks/docs/risview_properties.yaml](https://api.fdic.gov/banks/docs/risview_properties.yaml)
- Téléchargements FDIC : https://www.fdic.gov/bank-data-guide/data-downloads

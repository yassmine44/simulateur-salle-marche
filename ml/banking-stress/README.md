# Banking Stress ML — CRISP-DM (prototype)

## Résultat de l’exploration des données

Les fichiers `data/banking/SIX7_banques_2025_donnees_sources_13_banques.csv` et
les classeurs associés contiennent 13 banques observées uniquement en 2025.
Le CSV comporte des états financiers partiels (notamment 7/13 valeurs de crédits
bruts et 8/13 stocks de provisions); il n’inclut ni ratio NPL ni coût du risque.
Les PDF locaux disponibles sont des documents 2025 ou des situations ponctuelles,
pas un panel historique. Aucun fichier de la prof n’a été trouvé dans `data/banking`.

**Il n’est donc pas possible de produire ou de valider une performance ML réelle
avec les données présentes.** Les tests emploient des fixtures synthétiques,
fabriquées uniquement pour vérifier le pipeline. Aucune métrique de ces fixtures
ne doit être interprétée comme une performance bancaire.

## Cible et horizon

La cible par défaut est `npl_ratio_pct`, exprimée en pourcentage. Une ligne
banque-année à *t* utilise uniquement les informations connues à *t* pour prédire
la cible observée à *t+1*. Les paires sans années consécutives sont exclues.
Le ratio de provisions sur crédits bruts peut être fourni comme cible alternative
si son numérateur est un stock documenté et homogène; il ne doit pas être appelé
NPL ou coût du risque. Les champs manquants de cible ne sont jamais imputés.

Variables dérivées : capitaux propres/actifs, crédits bruts/actifs,
provisions/crédits bruts, dépôts/actifs, résultat net/actifs et revenu bancaire
net/actifs. Les variables de taux macroéconomiques peuvent être jointes par année.
Tous les montants sont convertis vers KDT (TND/DT ÷ 1 000; MDT × 1 000).
Les ratios sont exprimés en pourcentage; la conversion de la cible fractionnelle
doit être explicitée avec `--target-unit fraction`.

Le découpage est chronologique sur l’année de la cible (jamais aléatoire).
Les valeurs manquantes des prédicteurs sont imputées par la médiane apprise sur
l’entraînement uniquement. Les variables explicatives sont mesurées à *t*;
la cible est strictement à *t+1*. La baseline est la médiane de la cible du jeu
d’entraînement. Les modèles disponibles sont Random Forest et Ridge. MAE et RMSE
sont comparés à cette baseline. L’importance par permutation décrit une association
sur le jeu de test, pas une causalité ni une explication économique.

## Provenance et années

| Source | Données / années vérifiées | Utilité et limite |
|---|---|---|
| Documents bancaires CMF/BVMT consignés dans `data/banking/sources.md` et `reports-2025/` | États de banques en 2025 | Source primaire d’indicateurs financiers par banque; une seule année et pas de cible NPL homogène. |
| World Bank API, `NY.GDP.MKTP.KD.ZG` | Tunisie, 1962–2025, 64 observations non nulles au contrôle du 10/11/2026 | Croissance du PIB, variable macro annuelle, pas une observation par banque. |
| World Bank API, `SL.UEM.TOTL.ZS` | Tunisie, 1991–2025, 35 observations non nulles au contrôle du 10/11/2026 | Chômage, variable macro annuelle. |
| World Bank API, `FP.CPI.TOTL.ZG` | Tunisie, 1984–2025, 42 observations non nulles au contrôle du 10/11/2026 | Inflation, variable macro annuelle. |
| World Bank API, `FB.AST.NPER.ZS` | 66 périodes listées, mais 0 valeur non nulle au contrôle du 10/11/2026 | L’indicateur « Bank nonperforming loans to total gross loans (%) » existe dans le catalogue, mais n’est pas exploitable à ce jour pour la Tunisie. |

Endpoints vérifiés :

- <https://api.worldbank.org/v2/country/TUN/indicator/NY.GDP.MKTP.KD.ZG?format=json&per_page=100>
- <https://api.worldbank.org/v2/country/TUN/indicator/SL.UEM.TOTL.ZS?format=json&per_page=100>
- <https://api.worldbank.org/v2/country/TUN/indicator/FP.CPI.TOTL.ZG?format=json&per_page=100>
- <https://api.worldbank.org/v2/country/TUN/indicator/FB.AST.NPER.ZS?format=json&per_page=100>

Les séries macro internationales sont réellement téléchargeables, mais elles ne
remplacent pas une cible de risque bancaire tunisienne. Les rapports annuels et
rapports de supervision de la BCT sont à collecter année par année pour retrouver
une série agrégée comparable; les états individuels CMF/BVMT restent nécessaires
pour un modèle par banque. Aucune série NPL/coût du risque banque-année n’a été
identifiée localement.

## Données supplémentaires nécessaires

1. Pour chaque banque et année, un ratio NPL (définition et dénominateur constants)
   ou un coût du risque documenté; idéalement au moins 8–10 années consécutives.
2. États financiers individuels, avec périmètre et unité explicites, notamment
   crédits bruts, encours NPL, provisions, résultat, actifs, dépôts et fonds propres.
3. Séries macro annuelles harmonisées et datées, jointes sans données postérieures
   à l’année de prédiction; métadonnées de source et révisions.
4. Le jeu de données et le dictionnaire de variables de la prof, s’ils existent
   hors de ce dépôt.

Format d’entrée attendu : une ligne par banque et année; colonnes `bank_id`,
`period`, `npl_ratio_pct` (ou une autre cible documentée), `unit` pour les
montants financiers en TND/KDT/MDT, et les colonnes financières ou macro utilisées.
CSV et Excel sont pris en charge. Pour une feuille Excel à en-tête décalé, préciser
`--sheet` et `--header-row`; pour un classeur mono-année sans colonne de date,
préciser également `--period`.

## Exécution

Depuis `ml/banking-stress` :

```powershell
python -m pip install -r requirements.txt
python -m banking_stress.cli inspect ..\..\data\banking\SIX7_banques_2025_donnees_sources_13_banques.csv
python -m banking_stress.cli inspect ..\..\data\banking\SIX7_donnees_bancaires_2025_13_banques.xlsx --sheet Synthese --header-row 3 --amount-unit MDT --period 2025
python -m banking_stress.cli evaluate path\to\historique.csv --target npl_ratio_pct --test-periods 2
python -m banking_stress.cli train path\to\historique.csv --target npl_ratio_pct --output artifacts\bank-risk.joblib
python -m unittest discover -s tests -v
```

Le jeu 2025 fourni est destiné à `inspect`; l’entraînement ou l’évaluation
échouera explicitement tant qu’une cible et des transitions annuelles suffisantes
ne sont pas disponibles. Aucun fichier de données réel n’est modifié par le pipeline.

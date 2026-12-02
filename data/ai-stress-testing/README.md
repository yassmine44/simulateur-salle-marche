# Données AI Stress Testing

Les données sont séparées par source et étape CRISP-DM :

- `raw/fdic/`: exports FDIC d'origine, non modifiés.
- `raw/eba/`, `raw/tunisia/`, `raw/macro/`: futurs imports conservés séparément.
- `processed/`: panel FDIC préparé; aucune fusion avec d'autres juridictions.
- `reports/`: constats de qualité et progression CRISP-DM.
- `metadata/`: dictionnaire, empreintes et manifestes de provenance/téléchargement.

Depuis `ml/banking-stress` (PowerShell) :

```powershell
python -m banking_stress.fdic_data inspect ..\..\data\ai-stress-testing\raw\fdic\Financial_11_15_2026.csv --origin C:\Users\utente\Downloads\Financial_11_15_2026.csv --metadata-dir ..\..\data\ai-stress-testing\metadata --reports-dir ..\..\data\ai-stress-testing\reports
python -m banking_stress.fdic_data definitions --metadata-dir ..\..\data\ai-stress-testing\metadata
python -m banking_stress.fdic_data collect --start 2015Q1 --end 2025Q4 --raw-dir ..\..\data\ai-stress-testing\raw\fdic --metadata-dir ..\..\data\ai-stress-testing\metadata
python -m banking_stress.fdic_data prepare --raw-dir ..\..\data\ai-stress-testing\raw\fdic --processed-dir ..\..\data\ai-stress-testing\processed --metadata-dir ..\..\data\ai-stress-testing\metadata --reports-dir ..\..\data\ai-stress-testing\reports
python -m banking_stress.fdic_data report --raw-dir ..\..\data\ai-stress-testing\raw\fdic --processed-file ..\..\data\ai-stress-testing\processed\fdic_financials_historical.csv --metadata-dir ..\..\data\ai-stress-testing\metadata --reports-dir ..\..\data\ai-stress-testing\reports
python -m unittest discover -s tests -p test_fdic_data.py -v
```

Le collecteur utilise l'API FDIC Financials, pagine jusqu'au total annoncé,
valide `CERT + REPDTE`, écrit les manifestes et refuse d'écraser un export
existant non vérifié. `prepare` privilégie explicitement les valeurs de
l'extraction API en cas de chevauchement avec un instantané fourni, complète
uniquement les champs absents de la requête API depuis l'instantané, et consigne
chaque résolution ainsi que les sources contributrices dans
`reports/fdic_duplicate_resolution.csv`.

Aucune cible future décalée et aucun modèle ne sont construits dans cette étape.

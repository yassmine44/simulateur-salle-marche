# CRISP-DM — Progression

- **Business Understanding :** module de stress testing bancaire défini; indicateur et horizon de prédiction non sélectionnés.
- **Data Understanding :** réalisé pour l'instantané FDIC transmis et le panel API effectivement collecté; voir `fdic_data_understanding.md`.
- **Data Preparation :** pipeline exécuté avec dates normalisées, contrôles de types, clés `CERT + REPDTE`, tri et audit de résolution des doublons.
- **Modeling :** non commencé. Aucun modèle ML/DL n'a été entraîné; aucune variable cible décalée n'a été créée.
- **Evaluation / Deployment :** non commencé.

État mesuré : 231,664 observations, 6,586 banques, 44/44 trimestres théoriques, dates 2015-03-31 – 2025-12-31.
Trimestres manquants : aucun selon les fichiers actuellement préparés.

## Candidats à discuter après validation du panel

- `NCLNLSR` (% (ratio FDIC)), 231,664 observations non manquantes et 225,078 disponibilités banque-trimestre consécutives : Ratio FDIC de prêts et contrats de location non courants sur prêts bruts.
- `NTLNLSR` (% (ratio FDIC)), 231,664 observations non manquantes et 225,078 disponibilités banque-trimestre consécutives : Ratio FDIC de pertes nettes sur prêts/contrats de location; proxy de pertes, pas coût du risque comptable.
- `LNATRESR` (% (ratio FDIC)), 231,664 observations non manquantes et 225,078 disponibilités banque-trimestre consécutives : Ratio FDIC de réserves pour pertes sur prêts sur prêts bruts.
- `IDT1RWAJR` (% (ratio FDIC)), 231,664 observations non manquantes et 225,078 disponibilités banque-trimestre consécutives : Ratio FDIC de capital Tier 1 fondé sur les actifs pondérés par le risque.
- `RBC1AAJ` (% (ratio FDIC)), 231,664 observations non manquantes et 225,078 disponibilités banque-trimestre consécutives : Ratio de levier FDIC sous Prompt Corrective Action.

Ces nombres décrivent la disponibilité, pas la validité prédictive. Les ratios ne sont pas fusionnés entre juridictions et ne sont pas déclarés cibles avant validation métier.

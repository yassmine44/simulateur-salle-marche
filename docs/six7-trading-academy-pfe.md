# SIX7 Trading Academy — guide technique et démonstration PFE

## 1. Présentation

SIX7 Trading Academy est l’espace Formation & Apprentissage de SIX7 Trading Arena. Il combine des cours et quiz, trois ateliers de calcul pédagogique, trois missions évaluées côté serveur, un profil de compétences issu des tentatives officielles et le Learning Coach IA.

Les exemples financiers et scénarios de simulation sont pédagogiques. La plateforme Academy n’envoie pas d’ordre réel et ne modifie pas les portefeuilles de l’utilisateur.

## Audit initial

| Domaine | État | Constat |
|---|---|---|
| Accueil et catalogue | EXISTANT | Recherche, filtres, recommandations, reprise fondée sur la progression et quatre cours présents dans le jeu de données constaté. |
| Cours, leçons et quiz | EXISTANT | Lecture, soumission de quiz et progression sont reliées aux contrats Formation existants. |
| Academy Admin Studio | EXISTANT | CRUD, ordre, aperçu, publication et contrôles de complétude; l’autorisation effective repose sur Spring Security (`ADMIN`). |
| Academy Lab | EXISTANT | Trois ateliers avec fonctions de calcul réutilisées et testées. |
| Missions / XP / badges | EXISTANT | Trois missions, tentatives officielles idempotentes, profil et récompenses calculés côté backend. |
| Learning Coach | EXISTANT | Coach serveur vers Ollama, contexte de leçon publiée et rendu Markdown sécurisé; aucune requête Ollama live n’a été faite durant cette passe. |
| Illustrations | EXISTANT | Dix SVG locaux valides; les nouveaux parcours ont chacun un thème distinct. |
| Accessibilité et responsive | PARTIEL | Garde-fous clavier/réduction de mouvement et styles adaptatifs présents; validation visuelle exhaustive sur chaque page et quatre largeurs non réalisée. |
| Enrichissement du catalogue | PARTIEL | Deux parcours structurés sont préparés mais leur import reste opt-in; aucune base n’a été modifiée pendant cette validation. |

## 2. Objectifs pédagogiques

- Construire des connaissances financières par des leçons ordonnées et des quiz.
- Expérimenter des formules de risque, de P&L et de drawdown avec des entrées contrôlées.
- Évaluer le raisonnement sur des scénarios déterministes et fictifs.
- Présenter la progression et les badges issus de données officielles.
- Donner accès à des explications IA éducatives, contextualisées uniquement avec les données autorisées.

## 3. Architecture

### Frontend Angular

Les pages Academy se trouvent dans `frontend/src/app/features/formation/`. Les routes étudiantes sont regroupées sous le shell Academy; l’administration reste sur sa route protégée indépendante. Les services `FormationService`, `AcademyMissionService` et `AcademyCoachService` appellent les contrats backend authentifiés. Les calculs réutilisables sont séparés dans `academy-lab.calculations.ts` et `trading-missions.calculations.ts`.

Le widget flottant F9.5 et la page complète partagent `AcademyCoachSessionService`, qui garde l’historique uniquement en mémoire de session. Le widget est chargé dans un bloc différé. Les réponses IA sont transformées en blocs de texte par `parseCoachMarkdown`; le contenu du modèle n’est jamais injecté en HTML.

### Backend Spring Boot

Les contrôleurs Formation exposent le catalogue, les leçons, la validation de progression et le quiz. `AdminFormationService` gère les écritures administratives. `AcademyMissionService` évalue les missions et calcule les résultats officiels depuis les tentatives persistées. `AcademyCoachService` appelle Ollama depuis le serveur.

## 4. Modèle des cours, leçons et quiz

- `Course` contient titre, description, niveau, catégorie, ordre et publication.
- `Lesson` est rattachée à un cours et conserve contenu texte, durée, ordre et URL vidéo facultative.
- `QuizQuestion` conserve question, options ordonnées, index correct et explication.
- Les quiz étudiants ne reçoivent pas l’index correct avant soumission; la correction est renvoyée par le backend après la tentative.
- L’éditeur utilise le contenu texte existant avec titres `##` et listes `-`; l’aperçu n’injecte pas de HTML arbitraire.

Le modèle accepte de nouveaux cours et de nouvelles leçons sans migration. Il n’a pas de champs dédiés aux ressources de cours, aux examens finaux versionnés ni aux documents téléversés.

## 5. Progression de cours

`lesson_progress` associe un utilisateur à une leçon terminée, avec le meilleur score de quiz lorsqu’il existe. Un quiz réussi à 60 % termine la leçon; la validation explicite reste disponible pour une leçon sans quiz. Les cours et leçons sont renvoyés avec cette progression authentifiée.

## 6. Academy Lab

Les formules principales sont couvertes par tests unitaires :

- Position sizing : budget = capital × pourcentage; quantité entière bornée à la fois par le budget de risque et le capital disponible.
- P&L : brut = (vente − achat) × quantité; net = brut − frais d’entrée − frais de sortie.
- Drawdown : valeur / plus haut historique glissant − 1; le maximum drawdown est le drawdown le plus négatif de la série.

Les trajectoires embarquées sont déterministes et fictives. Elles ne représentent pas les cours du marché.

## 7. Missions financières

Les missions stables sont `protect-capital`, `fee-trap` et `survive-crash`. Le frontend affiche la simulation et le débrief; l’évaluation officielle est recalculée par le backend à partir de réponses validées. Un UUID client rend la soumission idempotente. Les résultats sont stockés dans `academy_mission_attempts` avec scénario, score, critères et réponses.

## 8. XP, badges et compétences

Les règles Academy F5.2 sont indépendantes de la Gamification générale : 100 XP pour la première réussite officielle de chaque mission, maximum 300 XP; aucun XP pour les réussites répétées. Risk Guardian, Cost Analyst et Crash Survivor correspondent chacun à une mission réussie; Academy Mission Master exige les trois. Les compétences sont calculées à partir des meilleurs scores officiels. Une compétence sans tentative reste non évaluée.

La célébration F8.2 compare les profils officiels avant et après une tentative et n’annonce que les nouveaux badges et XP confirmés par le serveur.

## 9. Learning Coach et Ollama

Endpoint authentifié : `POST /api/academy/coach/chat`. Un `lessonId` facultatif demande au backend le contexte d’une leçon publiée, sans quiz, options ou bonnes réponses. Le profil de compétences est résolu depuis le compte authentifié, et non depuis une valeur envoyée par le navigateur.

La fonction est désactivée par défaut. Configuration documentée :

```text
APP_ACADEMY_AI_ENABLED=true
APP_ACADEMY_AI_OLLAMA_BASE_URL=http://127.0.0.1:11434
APP_ACADEMY_AI_OLLAMA_MODEL=llama3.2:latest
APP_ACADEMY_AI_CONNECT_TIMEOUT=2s
APP_ACADEMY_AI_READ_TIMEOUT=45s
```

Le service limite les questions, tours récents, contenu de leçon, réponses et appels concurrents. Les réponses restent des sorties IA éducatives et ne sont pas garanties exactes. Les conversations ne sont pas sauvegardées en base.

## 10. Sécurité et confidentialité

- `/api/admin/**` exige le rôle `ADMIN` côté Spring Security; `adminGuard` Angular ne constitue pas la protection backend.
- Les routes étudiantes exigent une session authentifiée.
- Les quiz ne renvoient pas les réponses correctes avant correction.
- Aucun token fournisseur n’est exposé au navigateur.
- L’HTML fourni par le modèle n’est pas exécuté; le Markdown pris en charge est rendu par des interpolations Angular.
- Les tentatives des missions et les compétences sont limitées au compte connecté.

## 11. Catalogue et données de démonstration

Le catalogue constaté dans l’environnement de démonstration avant activation du nouvel import comprend **4 formations et 11 leçons**. Deux parcours préparés ajoutent 14 leçons et 28 questions : Gestion de portefeuille et diversification; Psychologie et discipline du trader. Si l’import est activé et que les deux nouveaux cours sont absents, la cible devient **6 formations et 25 leçons**. Les deux nouveaux cours sont créés en brouillon.

Le fichier `backend/simulateur-backend/src/main/resources/academy-demo-catalog.json` contient les nouveaux cours. `academy-existing-lesson-addenda.json` apporte objectifs, application, erreurs fréquentes et synthèse aux onze leçons de départ en ajoutant des sections au texte existant, sans remplacer son contenu.

Le seeder `AcademyDemoCatalogSeeder` est limité au profil `dev`, désactivé par défaut et additif/idempotent. Il ne retire ni ne remplace les cours, leçons ou progressions. S'il est activé, il peut ajouter les sections pédagogiques préparées aux leçons existantes correspondantes; titres, état de publication et texte déjà présent restent conservés. Il crée les deux nouveaux cours en brouillon. Pour l’exécuter volontairement sur une base locale de développement :

```powershell
$env:APP_ACADEMY_DEMO_CATALOG_ENABLED = 'true'
cd backend/simulateur-backend
mvn spring-boot:run
```

Après l’exécution, arrêter le backend et supprimer la variable de la session PowerShell (`Remove-Item Env:APP_ACADEMY_DEMO_CATALOG_ENABLED`). Vérifier les deux brouillons dans Academy Admin Studio, leur contenu et leurs quiz avant publication. Ne pas activer cette option sur une base partagée ou de production.

## 12. Tests

Frontend, validation observée le 2 décembre 2026 : `npx ng build` réussit. La suite ciblée des tests Formation/Academy exécutée avec Chrome/Karma passe **84/84**. Le build signale les budgets existants : bundle initial 566,11 kB (limite 512 kB, dépassement 54,10 kB) et `formation.component.scss` 19,88 kB (limite 16,38 kB, dépassement 3,50 kB); aucun budget n’a été augmenté. Les tests couvrent les calculs, filtres du catalogue, Markdown, sessions de coach, missions et interface d’administration.

Backend : lancer depuis `backend/simulateur-backend` les tests ciblés `AdminFormationServiceTest`, `AcademyMissionServiceTest`, `AcademyFinancialExamplesTest`, `AcademyCoachServiceTest` et `AcademyDemoCatalogSeederTest`. Le parent Maven déclaré dans le projet est Spring Boot `4.1.1`; ne pas le remplacer par une version arbitraire en cas d’échec de résolution.

Backend, validation observée le 2 décembre 2026 : **27 tests ciblés réussis**, 0 échec/erreur/ignoré (`AdminFormationServiceTest`, `AcademyMissionServiceTest`, `AcademyFinancialExamplesTest`, `AcademyCoachServiceTest`, `AcademyDemoCatalogSeederTest`). Maven 3.9.16 du cache local a été utilisé pour résoudre le parent Maven déjà déclaré Spring Boot `4.1.1`; aucune version du projet n’a été changée. Avertissements non bloquants : API dépréciée et auto-attachement de l’agent Mockito.

Les tests automatisés ne remplacent pas la validation manuelle avec un compte étudiant et un compte administrateur. Le coach n’a pas été appelé à Ollama pendant cette passe; la disponibilité du modèle et le parcours réseau authentifié sont à revérifier le jour de la démonstration.

## 13. Limites et évolutions possibles

- L’éditeur de contenu reste un éditeur texte structuré; il n’y a pas de bibliothèque de documents ou d’examens certifiants.
- Les données de démonstration sont préparées mais ne sont pas ajoutées à la base tant que l’option de seeding n’est pas explicitement activée.
- Les temps de réponse et l’exactitude d’un modèle Ollama varient; les calculs pédagogiques vérifiables restent déterministes dans l’application.
- Les limites de débit du coach sont locales au processus; un déploiement multi-instance nécessiterait une limitation partagée.
- Les vérifications responsive et end-to-end doivent être répétées sur les résolutions demandées et un compte de démonstration dédié.

### F9.6 — contenus enrichis et badges de maîtrise

Le détail de l’implémentation, des endpoints, des règles de certification et de la migration PostgreSQL additive se trouve dans [le guide F9.6](academy-f9.6-certifications.md). F9.6 ne modifie ni XP F5.2 ni la Gamification générale. Les examens doivent être configurés dans Academy Admin Studio après migration; aucun examen n’a été ajouté en base pendant cette passe.

## 14. Scénario de démonstration (5 à 8 minutes)

1. **Accueil, 45 s** — présenter le hero, la progression réellement affichée, le Learning Journey et le catalogue.
2. **Cours et leçon, 60 s** — ouvrir une formation disponible, expliquer le contenu et la progression renvoyée par le backend.
3. **Quiz, 45 s** — répondre, soumettre et montrer correction/explication après retour serveur. Utiliser un compte de démonstration pour éviter de modifier le profil habituel.
4. **Academy Lab, 60 s** — montrer un calcul de taille de position, puis un P&L net ou un drawdown sur trajectoire simulée.
5. **Mission, 90 s** — compléter une mission fictive et expliquer les critères officiels après confirmation backend. Une tentative réussie peut mettre à jour la progression Academy; utiliser le compte de démonstration.
6. **Profil et badge, 45 s** — montrer les XP, badge et compétences renvoyés par `/api/academy/missions/profile`; ne pas annoncer un badge qui n’est pas affiché comme obtenu.
7. **Coach IA, 60 s** — poser une question sur la leçon et montrer la réponse réelle Ollama, le contexte et le disclaimer éducatif. N’effectuer aucun appel avant la démonstration.
8. **Administration, 45 s** — montrer la liste, un brouillon, l’éditeur/aperçu et les validations; ne pas supprimer de contenu devant le jury.

Adapter le choix du cours, le quiz, le statut du badge et les tentatives à l’état réel du compte le jour de la soutenance.

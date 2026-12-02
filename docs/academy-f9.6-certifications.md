# SIX7 Academy F9.6 — contenus interactifs et certifications

## Règles effectivement codées

- Le texte historique d’une leçon reste disponible et constitue le repli compatible. Le contenu structuré optionnel est stocké séparément.
- Les sections ont un type limité : objectifs, concept, vocabulaire, exemple ou synthèse. Les ressources acceptent HTTPS ou un PDF local sous `/academy/resources/`; aucun upload n’est activé.
- Les schémas stockent un modèle contrôlé et 2 à 8 étapes explicatives. L’interface fabrique un SVG Angular accessible; elle n’injecte pas le SVG fourni par l’administrateur.
- Les mini-quiz sont formatifs. Les questions et options publiques n’incluent ni index correct ni explication. La réponse est postée au serveur pour retour immédiat, sans modifier la progression, XP ou badges.
- La complétion manuelle reste réservée aux leçons sans quiz. Une leçon avec quiz doit passer par la correction existante (seuil courant 60 %).
- L’administrateur enregistre un examen de 5 à 50 questions, seuil de 50 à 100 % (80 % initial dans le formulaire) et définition d’un badge. Chaque sauvegarde crée une version immuable.
- L’étudiant ne reçoit les questions que si la formation est publiée et toutes ses leçons sont complétées. Les questions publiques ne contiennent pas les bonnes réponses. La correction, le score, les explications et le badge sont renvoyés après soumission.
- Les tentatives sont illimitées. Un identifiant UUID de demande rend le retry idempotent. Un résultat est associé à la version exacte de l’examen.
- Une réussite au seuil attribue le badge une seule fois par compte et formation, protégé par contrainte unique et verrouillage transactionnel de la formation. Le badge est indépendant des XP F5.2; aucune valeur XP n’est modifiée ou ajoutée.
- Le profil Academy lit les badges certifiés depuis un endpoint dédié. La fenêtre Achievement Unlocked existante ne s’affiche que si la réponse serveur déclare un nouveau badge.
- Le Learning Coach reçoit le texte existant et les sections structurées; les options, réponses et explications des mini-quiz ou examens sont exclues de son contexte.

## API ajoutées

Étudiant (session authentifiée) :

- `GET /api/formation/courses/{courseId}/exam`
- `GET /api/formation/courses/{courseId}/exam/attempts`
- `POST /api/formation/courses/{courseId}/exam/attempts`
- `POST /api/formation/lessons/{lessonId}/mini-quiz/{questionId}`
- `GET /api/formation/certifications/badges`

Administration (règle existante `/api/admin/**` → rôle `ADMIN`) :

- `GET|PUT /api/admin/formation/lessons/{lessonId}/learning-content`
- `GET|PUT /api/admin/formation/courses/{courseId}/exam`

Le PUT examen crée une nouvelle version; il ne remplace pas les questions nécessaires aux corrections historiques.

## PostgreSQL — migration additive

Le schéma ajoute uniquement `academy_lesson_learning_content`, `academy_course_exam_versions`, `academy_course_exam_attempts` et `academy_course_badge_awards`, avec contraintes d’unicité et index. Aucun SQL n’a été exécuté et aucune base n’a été démarrée ou modifiée durant l’implémentation.

La migration à relire est `database/add-academy-certification-f96.sql`. Avant une base partagée, faire une sauvegarde, vérifier le schéma ciblé, puis appliquer avec arrêt planifié du backend :

```powershell
psql "$env:ACADEMY_DATABASE_URL" -v ON_ERROR_STOP=1 -f database/add-academy-certification-f96.sql
```

Le projet a actuellement `spring.jpa.hibernate.ddl-auto=update`; le démarrage Spring tentera donc également de créer les nouvelles tables si elles manquent. La migration manuelle est fournie pour vérifier et contrôler l’évolution du schéma avant ce démarrage. Le SQL est idempotent et ne supprime aucune table ou donnée. Tester d’abord sur une copie de développement; ne pas appliquer en production sans validation DBA.

## Mise en service des examens

Les formations et leçons anciennes restent lisibles sans migration de contenu obligatoire. Les badges ne peuvent être attribués qu’après configuration d’un examen par un administrateur autorisé dans `/app/admin/formation/course/{id}/learning`. Vérifier les questions, réponses, explications et le badge avant de sauvegarder; utiliser au moins cinq questions. Une nouvelle version devient immédiatement la version courante pour les étudiants de la formation publiée.

Pour un PDF local, déposer le fichier validé sous `frontend/public/academy/resources/`, livrer cet asset avec le frontend puis l’associer en `/academy/resources/nom.pdf`. Les liens HTTPS externes sont validés sur leur protocole et leur hôte mais leur disponibilité éditoriale doit être vérifiée manuellement.

## Tests et limites de validation

Les tests unitaires couvrent la correction, le seuil, l’éligibilité, la non-divulgation avant soumission, les appels de persistance via les repositories mockés, le retry sans double badge, l’absence d’XP et la validation du contenu. Ils ne remplacent pas une migration sur une base réelle.

La vérification de reconnexion et de persistance après fermeture/ouverture de session exige une base migrée et une session authentifiée; elle doit être exécutée en environnement de développement après application du SQL. L’affichage responsive, les permissions ADMIN/USER HTTP et le parcours réel complet restent à valider manuellement avec les comptes de démonstration. L’intégration n’ajoute aucun endpoint de fichiers ni aucun XP de certification.

# Intégration future des ateliers

F3.2 expose les ateliers depuis la route Academy dédiée `/app/formation/lab`. Aucun cours n’est associé arbitrairement à un exercice et aucun identifiant de cours ou de leçon n’est utilisé comme clé d’atelier.

Pour relier un cours à un atelier dans une étape ultérieure, ajouter une référence explicite et stable, par exemple `labExerciseKey`, au contrat du cours et à son modèle TypeScript. Les clés proposées sont `position-sizing`, `profit-loss` et `drawdown`. L’interface pourra afficher le lien uniquement lorsque la clé est présente et reconnue, puis ouvrir `/app/formation/lab?exercise=<clé>` ou une route dédiée. Une absence ou une clé inconnue doit simplement laisser le cours sans lien de laboratoire.

Cette association devra être ajoutée aux données et contrats de formation par une évolution backend dédiée. Les résultats F3.2 restent locaux et formatifs : ils ne modifient ni complétion de leçon, ni score de quiz, ni XP.

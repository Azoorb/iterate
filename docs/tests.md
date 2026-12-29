# Tests

Chaque idée arrive avec ses tests, dans le même commit. Ils ne comptent pas dans les 100 lignes.

- **Scénario** (`demos/<id>.json`) : il sert à la vidéo et de test. Remplir `expect` avec ce qui doit être vrai à la fin, avec `k` et `save`, par exemple `"save.get('coins') === 3"` ou `"k.get('coin').length === 0"`. Sans `expect`, il vérifie seulement que rien ne plante.
- **Tests unitaires** (`tests/<sujet>.test.js`) : pour les calculs et les règles du jeu (score, dégâts, génération). Séparer ces calculs de l'affichage pour pouvoir les tester. `tests/load.js` charge un fichier du jeu sans navigateur.
- Écrire les tests à partir du commentaire de l'auteur, pas à partir du code.
- Une idée qui change ou supprime quelque chose met à jour les scénarios et les tests concernés. Ne jamais affaiblir un test juste pour le faire passer.

## Lancer

- `node tools/test.js` : tests unitaires, tous les scénarios et couverture. Il faut au moins 80 % des lignes du jeu. GitHub le relance et ne publie rien s'il échoue.
- `node tools/test.js --quick` : tests unitaires et scénario de l'idée en cours. Le hook le lance à chaque commit.

Une ligne couverte a été exécutée, pas forcément vérifiée : essayer aussi l'idée à la main.

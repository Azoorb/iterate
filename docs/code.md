# Code

- `game/game.js` reste haut niveau : il se lit comme un sommaire du jeu. Il crée les éléments et appelle des fonctions aux noms clairs, sans calcul ni détail.
- Les détails vont dans `game/parts/`, un fichier par sujet (`cube.js`, `controls.js`…). Une idée nouvelle a le plus souvent son propre fichier. Une idée qui change l'existant modifie le fichier concerné.
- Chaque nouveau fichier a sa ligne dans `game/index.html`, avant `game.js`. Il ne fait que déclarer des fonctions : `k` n'existe qu'à partir de `game.js`.
- `game/engine/` contient les outils communs, sans rien de propre au jeu : sauvegarde, son, langues.

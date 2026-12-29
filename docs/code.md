# Code

- `game/game.js` reste haut niveau : il se lit comme un sommaire du jeu. Il crée les éléments et appelle des fonctions aux noms clairs, sans calcul ni détail.
- Les détails vont dans `game/parts/`, un fichier par sujet (`cube.js`, `controls.js`…). Une idée nouvelle a le plus souvent son propre fichier. Une idée qui change l'existant modifie le fichier concerné.
- Ce sont des modules JavaScript : chaque fichier importe ce qu'il utilise et exporte ce qu'il partage. Ne rien ajouter à `game/index.html`. KAPLAY s'importe depuis `game/engine/k.js`.
- Donner un nom aux objets du jeu (`'cube'`), pour les retrouver dans les tests avec `k.get('cube')`.
- Jouer en local : `node tools/play.js`. Ouvrir `index.html` d'un double-clic ne marche pas avec les modules.
- `game/engine/` contient les outils communs, sans rien de propre au jeu : sauvegarde, son, langues.

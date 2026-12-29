# Vidéos

Chaque idée développée a son scénario, qui sert à la filmer pour Reddit. Il va dans le même commit que l'idée et ne compte pas dans les 100 lignes.

- Un fichier par idée : `demos/<id>.json`, avec l'`id` de l'idée dans `journal.json`. Le hook refuse une idée sans scénario valide. La vidéo affiche son titre et son auteur.
- Filmer : `node tools/record.js <id>`. La vidéo va dans `videos/`, qui n'est pas dans git.
- Format : `tools/demo.schema.json` décrit chaque action et ses champs. Commencer le fichier par `"$schema": "../tools/demo.schema.json"` pour avoir l'autocomplétion, et partir de `demos/start.json` comme exemple.
- La vidéo s'ouvre sur un écran de titre de 1,5 seconde. Montrer l'idée dans les 3 secondes qui suivent, et viser 5 à 15 secondes en tout.
- Si l'idée n'apparaît qu'après un moment de jeu, partir d'une sauvegarde avec `save`.
- Regarder la vidéo avant de la publier : l'outil signale les erreurs, pas une idée invisible à l'écran.
- Il n'y a pas de son. Pour une idée sonore, filmer l'écran à la main.

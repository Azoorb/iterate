# Vidéos

Chaque idée développée a son scénario, qui sert à la filmer pour Reddit. Il va dans le même commit que l'idée et ne compte pas dans les 100 lignes.

- Fichier : `demos/<id>.json`, avec l'`id` de l'idée dans `journal.json`. La vidéo affiche son titre et son auteur.
- Filmer : `node tools/record.js <id>`. La vidéo va dans `videos/`, qui n'est pas dans git. Les étapes possibles sont décrites en tête de `tools/record.js`.
- Montrer l'idée dans les 3 premières secondes, et viser 5 à 15 secondes en tout.
- Si l'idée n'apparaît qu'après un moment de jeu, partir d'une sauvegarde avec `save`.
- Regarder la vidéo avant de la publier : l'outil signale les erreurs, pas une idée invisible à l'écran.
- Il n'y a pas de son. Pour une idée sonore, filmer l'écran à la main.

# Sauvegardes

- Toujours passer par `game/engine/save.js` (mode d'emploi en tête du fichier), jamais par `localStorage` directement.
- Ce qui est sauvegardé se décide par les idées. La façon de sauvegarder est de la maintenance : `save.js` est protégé.
- Une nouvelle version part d'une copie de la sauvegarde précédente. Elle doit donc savoir lire les anciennes données : si leur forme change, garder l'ancien nom ou convertir.
- Toujours donner une valeur par défaut : `save.get('coins', 0)`.

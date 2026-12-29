# Journal et livraison

## Journal

- Chaque commit ajoute **une** entrée à la fin de `journal.json`, et une idée = un commit. Les anciennes entrées ne changent jamais : retirer une idée est une nouvelle entrée.
- Champs : `id` (numéro suivant), `date`, `type` (`idea`, `fix` ou `maintenance`), `title` (en anglais : il est publié dans la release). Pour une idée, en plus : `author` (pseudo Reddit), `votes`, `url` (lien du commentaire).
- Un hook refuse le commit sinon. À activer une fois par copie du dépôt : `git config core.hooksPath .githooks`.
- Ne pas contourner le hook. Seule exception : `git commit --amend`, qu'il refuse à tort ; utiliser alors `--no-verify`, puis lancer `node tools/check-journal.js --history`, qui contrôle tous les commits.

## Versions

Une version par livraison, jamais par commit. Numéros SemVer, `vX.Y.Z` :

- `Y` augmente à chaque livraison hebdomadaire (`v0.2.0`), et `Z` revient à 0.
- `Z` augmente pour une correction livrée entre deux tours (`v0.2.1`).
- `X` ne change que sur décision du créateur du jeu.

Avant de livrer, lancer `node tools/test.js` (`docs/tests.md`) et `node tools/smoke-test.js` : ce dernier joue au hasard sur ordinateur et sur téléphone, et signale les erreurs, les blocages et les requêtes externes. GitHub relance les deux et ne publie rien en cas d'échec. Il ne juge pas si le jeu est bon : essayer aussi chaque idée à la main.

Livrer : étiqueter le dernier commit du tour et envoyer les deux ensemble, `git push --atomic origin main vX.Y.Z`. Une étiquette publiée ne bouge plus. La release GitHub est créée toute seule, avec les idées et leurs auteurs tirés du journal (`tools/release-notes.js`).

Le site (https://azoorb.github.io/iterate/) affiche la dernière étiquette à la racine et chaque version dans `/vX.Y.Z/`. Un envoi sans étiquette ne change pas le jeu en ligne.

- Chemins toujours relatifs (`vendor/kaplay.js`), sinon les anciennes versions cassent.

## Bugs

Un bug apparu après une livraison se corrige sans vote et sans limite de lignes.

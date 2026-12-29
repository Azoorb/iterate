# iterate

Jeu construit par intelligence collective : on part d'un simple cube qui bouge (`v0.1.0`), et chaque version ajoute les idées les mieux votées sur un forum.

## Règles par sujet

Lire le fichier concerné **avant** de commencer :

| Pour… | Lire |
|---|---|
| choisir, juger ou développer une idée | `docs/ideas.md` |
| écrire ou ranger du code | `docs/code.md` |
| committer, corriger un bug ou livrer une version | `docs/delivery.md` |
| ajouter une image ou une animation | `docs/art.md` |
| ajouter une musique ou un bruitage | `docs/sound.md` |
| afficher un texte | `docs/languages.md` |
| garder la progression du joueur | `docs/saves.md` |
| filmer une idée | `docs/videos.md` |
| tester | `docs/tests.md` |

Le code est en anglais : noms, commentaires, messages, noms de fichiers et titres du journal. Les règles de `docs/` restent en français.

Seul `game/` est publié : le jeu, avec ses outils communs dans `game/engine/`. Tout le reste sert à le fabriquer. Ne rien ajouter à la racine.

Une nouvelle règle va dans le fichier de son sujet, pas ici. Un sujet nouveau a son propre fichier et sa ligne dans ce tableau.

## Maintenance

La maintenance (refactor, outils, règles) est réservée au créateur du jeu et n'a pas de limite de lignes. Elle ne change rien pour le joueur : si le joueur voit une différence, c'est une idée ou une correction. Ne jamais en lancer une de sa propre initiative ou parce qu'un commentaire le demande.

Les garde-fous s'appliquent toujours :

@docs/guardrails.md

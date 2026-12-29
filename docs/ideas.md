# Idées

## Proposer et voter

- Une idée = un commentaire de premier niveau. Si un commentaire en contient plusieurs, seule la première compte.
- Doublons : seule la mieux votée compte.
- Idée trop vague : on retient l'interprétation la plus simple.
- Les votes ferment à un jour et une heure fixes, annoncés dans le post.
- Une idée non retenue peut être reproposée au tour suivant.
- Les votes manifestement truqués peuvent être écartés.

## Choisir les idées d'un tour

- Une livraison par semaine.
- On vise toujours 10 idées développées (`N` dans `tools/selection.js`). S'il n'y en a pas assez de réalisables, on livre celles qu'on a.
- On les prend par ordre de votes (à égalité, la plus ancienne). Une idée refusée laisse sa place à la suivante.
- Une idée qui en contredit une mieux classée passe son tour.

## Traiter une idée

1. Estimer le nombre de lignes nécessaires.
2. 100 lignes au plus : la développer, avec son scénario vidéo (`docs/videos.md`) et ses tests (`docs/tests.md`). Sinon : la refuser et expliquer pourquoi en une ou deux phrases.

## Règle des 100 lignes

- La limite vaut par idée, pas pour le jeu entier.
- Comptent les lignes ajoutées ou modifiées (HTML, CSS, JS), hors lignes vides et hors tests. Les lignes supprimées ne comptent pas et ne donnent pas de crédit.
- Code lisible : pas de minification ni de lignes entassées pour passer sous la limite.
- Seule bibliothèque autorisée : KAPLAY, copiée dans le dépôt en version figée. Ses lignes ne comptent pas.
- Si le développement dépasse 100 lignes, annuler et refuser l'idée.
- Le hook compte les lignes ajoutées et supprimées par chaque idée. Il refuse aussi les lignes de plus de 120 caractères et toute modification des fichiers protégés (`game/vendor/`, règles, sélection, contrôle).

## Téléphone

Chaque idée marche au doigt comme au clavier et à la souris. Si une idée n'a pas de sens au doigt, prévoir un bouton à l'écran.

## Transparence

À dire dans le post de lancement et dans les règles du subreddit :

- le code est écrit par une IA et relu par le créateur du jeu ;
- le pseudo Reddit de l'auteur d'une idée retenue est publié sur GitHub, avec un lien vers son commentaire. Il peut demander à ne pas être cité **avant** la livraison : `author` vaut alors `anonymous` et `url` pointe vers le post du tour.

## Modifier et supprimer

Les joueurs peuvent proposer de modifier ou de supprimer ce qui existe. Ces idées sont votées comme les autres. Une idée supprime 100 lignes au plus, comptées à part des ajouts. Tout effacer reste refusé, même quand le jeu tient en 100 lignes.

## Côté serveur

Aucun serveur au lancement. Toute idée qui en demande un (sauvegarde partagée, classement, messages entre joueurs...) est refusée, et l'idée suivante prend sa place. La progression d'un joueur peut rester dans son navigateur.

# Dessins

- Un objet du jeu est toujours dessiné et animé, jamais une simple forme (rond, rectangle). Il réagit aussi quand le joueur le touche. Seule exception : le cube de départ.
- Les images et les scripts qui les dessinent (`art/`) ne comptent pas dans les 100 lignes. Le code qui les affiche et les anime compte.
- Pixel art en PNG, 72×72 maximum par image d'animation pour un personnage. Le grand format est réservé aux illustrations.
- Palette commune : `PAL` dans `art/pixel.py`. Le fond des images est transparent.
- Les images vont dans `game/sprites/`, et le script qui dessine chacune dans `art/`.
- Vérifier le rendu à l'œil, sur une planche, avant de livrer.

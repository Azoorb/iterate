# Sons

- Musiques et bruitages passent par `game/engine/synth.js` : des partitions en texte, pas de fichier audio. Le mode d'emploi est en tête du fichier.
- Une partition est du code : ses lignes comptent dans les 100.
- `synth.js` ne joue rien avant une action du joueur. Ne pas contourner cette protection.
- La première musique ou le premier bruitage arrive avec un bouton visible pour couper le son (`synth.muted`), et ce choix est sauvegardé.

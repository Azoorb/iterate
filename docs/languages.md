# Langues

- Aucun texte affiché n'est écrit en dur : toujours `t('cle')`, avec le texte dans `game/lang/` (mode d'emploi en tête de `game/engine/i18n.js`).
- L'anglais (`game/lang/en.js`) est la référence et doit être complet. Les autres langues sont facultatives : un texte absent s'affiche en anglais.
- Les traductions ne comptent pas dans les 100 lignes. Les textes anglais comptent.
- Une phrase = une clé. Ne pas assembler des morceaux de phrase, l'ordre des mots change selon la langue. Laisser de la place : une traduction est souvent plus longue.
- Ajouter une langue est une idée comme une autre : un fichier dans `game/lang/` et ses deux lignes dans `game/engine/i18n.js`.

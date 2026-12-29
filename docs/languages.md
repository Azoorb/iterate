# Langues

- Aucun texte affiché n'est écrit en dur : toujours `t('cle')`, avec le texte dans `lang/` (mode d'emploi en tête de `i18n.js`).
- L'anglais (`lang/en.js`) est la référence et doit être complet. Les autres langues sont facultatives : un texte absent s'affiche en anglais.
- Les traductions ne comptent pas dans les 100 lignes. Les textes anglais comptent.
- Une phrase = une clé. Ne pas assembler des morceaux de phrase, l'ordre des mots change selon la langue. Laisser de la place : une traduction est souvent plus longue.
- Ajouter une langue est une idée comme une autre : un fichier dans `lang/` et sa ligne dans `index.html`.

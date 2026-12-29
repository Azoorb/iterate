#!/bin/sh
# Assemble le site : chaque étiquette vX.Y.Z dans son dossier, la plus récente à la racine.
# Usage : sh outils/site.sh <dossier de sortie, vide>
set -eu
out=$1
latest=
for tag in $(git tag --list 'v[0-9]*.[0-9]*.[0-9]*' --sort=version:refname); do
  grep -qF "/iterate/$tag/" README.md || { echo "README.md : il manque le lien de $tag" >&2; exit 1; }
  mkdir -p "$out/$tag"
  git archive "$tag" | tar -x -C "$out/$tag"
  latest=$tag
done
[ -n "$latest" ] || { echo "aucune étiquette vX.Y.Z" >&2; exit 1; }
git archive "$latest" | tar -x -C "$out"
echo "racine : $latest"

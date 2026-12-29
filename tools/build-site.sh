#!/bin/sh
# Builds the site: each vX.Y.Z tag in its own folder, the latest one at the root.
# Usage: sh tools/build-site.sh <empty output folder>
set -eu
out=$1
latest=
for tag in $(git tag --list 'v[0-9]*.[0-9]*.[0-9]*' --sort=version:refname); do
  mkdir -p "$out/$tag"
  # Only the game is published. In v0.1.0, it was not in its own folder yet.
  if git cat-file -e "$tag:game/index.html" 2>/dev/null; then source="$tag:game"; else source=$tag; fi
  git archive "$source" | tar -x -C "$out/$tag"
  [ ! -f "$out/$tag/engine/version.js" ] || echo "export const VERSION = '$tag';" > "$out/$tag/engine/version.js"
  latest=$tag
done
[ -n "$latest" ] || { echo "no vX.Y.Z tag" >&2; exit 1; }
cp -R "$out/$latest/." "$out"
echo "root: $latest"

#!/bin/sh
# Builds the site: each vX.Y.Z tag in its own folder, the latest one at the root.
# Usage: sh tools/build-site.sh <empty output folder>
set -eu
out=$1
latest=
for tag in $(git tag --list 'v[0-9]*.[0-9]*.[0-9]*' --sort=version:refname); do
  mkdir -p "$out/$tag"
  git archive "$tag" | tar -x -C "$out/$tag"
  [ ! -f "$out/$tag/version.js" ] || echo "const VERSION = '$tag';" > "$out/$tag/version.js"
  latest=$tag
done
[ -n "$latest" ] || { echo "no vX.Y.Z tag" >&2; exit 1; }
cp -R "$out/$latest/." "$out"
echo "root: $latest"

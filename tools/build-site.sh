#!/bin/sh
# Builds the site: each vX.Y.Z tag in its own folder, the latest one at the root.
# Usage: sh tools/build-site.sh <empty output folder>
set -eu
out=$1
latest=
for tag in $(git tag --list 'v[0-9]*.[0-9]*.[0-9]*' --sort=version:refname); do
  mkdir -p "$out/$tag"
  git archive "$tag" | tar -x -C "$out/$tag"
  latest=$tag
done
[ -n "$latest" ] || { echo "no vX.Y.Z tag" >&2; exit 1; }
git archive "$latest" | tar -x -C "$out"
echo "root: $latest"

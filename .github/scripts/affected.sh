#!/usr/bin/env bash
# Usage: affected.sh <app-dir> <workflow-file> <base>
# Writes affected=true|false to $GITHUB_OUTPUT.
set -euo pipefail

app_dir=$1
workflow=$2
base=${3:-}

# On main, what changed since this workflow last succeeded, not only since the
# push before: a commit whose checks failed deployed nothing, and the one that
# mends them deploys both. GH_TOKEN reads the workflow's runs.
if [ "${GITHUB_EVENT_NAME:-}" = push ]; then
  succeeded=$(gh run list --workflow "$(basename "$workflow")" --branch main \
    --event push --status success --limit 20 --json headSha \
    --jq '.[].headSha') || succeeded=
  for sha in $succeeded; do
    if [ "$sha" != "$(git rev-parse HEAD)" ] &&
      git merge-base --is-ancestor "$sha" HEAD 2>/dev/null; then
      base=$sha
      break
    fi
  done
fi

affected() {
  echo "$1"
  echo "affected=$1" >> "${GITHUB_OUTPUT:-/dev/null}"
  exit 0
}

if [ -z "$base" ] || ! git cat-file -e "$base^{commit}" 2>/dev/null; then
  echo "Base '$base' unknown; deploying to be safe."
  affected true
fi

base=$(git merge-base "$base" HEAD)

forced=$(git diff --name-only "$base" HEAD | grep -xF \
  -e "$workflow" \
  -e .github/scripts/affected.sh \
  -e package.json \
  -e pnpm-lock.yaml \
  -e pnpm-workspace.yaml || true)
if [ -n "$forced" ]; then
  echo "Root files changed:"
  echo "$forced"
  affected true
fi

if pnpm ls -r --depth -1 --parseable --filter "...[$base]" | grep -q "/$app_dir\$"; then
  affected true
fi
affected false

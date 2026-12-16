#!/usr/bin/env bash
# Usage: connect-release-ready.sh
#
# Passes only when the ke-connect this commit names is on npm, is `latest`
# and installs, so a production Connect Cloud never goes out ahead of the
# launcher every Computer must be able to update to. The launcher runs the
# Runtime this deploy ships, so it is checked by parsing, not by running. Run from the
# repository root, after `pnpm install`.
set -euo pipefail

PACKAGE=@kestack/connect
MANIFEST=apps/connect/cli/package.json
WAIT_SECONDS=${WAIT_SECONDS:-600}
EVERY=30

fail() {
  echo "::error::Not deploying Connect: $1" >&2
  exit 1
}

if [ "$(node -p "require('./$MANIFEST').private === true")" = true ]; then
  fail "$PACKAGE is private, so no Computer can install the ke-connect this Connect Cloud expects. Publish it first."
fi

# `changeset status` compares HEAD with a local `main`, which a checkout of
# one commit does not make.
git rev-parse --verify --quiet refs/heads/main >/dev/null ||
  git branch main origin/main
status=$(mktemp)
pnpm changeset status --output="$status"
pending=$(node -e '
  const { releases } = require(process.argv[1]);
  const own = releases.find((r) => r.name === process.argv[2]);
  if (own) console.log(own.newVersion);
' "$status" "$PACKAGE")
if [ -n "$pending" ]; then
  fail "a release of $PACKAGE, $pending, is still pending. Merge the 'Deploy to production' pull request; Connect deploys once it is on npm."
fi

version=$(node -p "require('./$MANIFEST').version")
echo "Waiting for $PACKAGE@$version on npm as latest (up to ${WAIT_SECONDS}s)"

waited=0
until [ "$(npm view "$PACKAGE" dist-tags.latest 2>/dev/null)" = "$version" ] &&
  [ "$(npm view "$PACKAGE@$version" version 2>/dev/null)" = "$version" ]; do
  if [ "$waited" -ge "$WAIT_SECONDS" ]; then
    latest=$(npm view "$PACKAGE" dist-tags.latest 2>/dev/null || echo none)
    fail "$PACKAGE@$version is not on npm as latest after ${WAIT_SECONDS}s; latest is $latest."
  fi
  sleep "$EVERY"
  waited=$((waited + EVERY))
done

prefix=$(mktemp -d)
if ! npm install --prefix "$prefix" --no-audit --no-fund "$PACKAGE@$version"; then
  fail "$PACKAGE@$version is on npm but does not install."
fi
installed="$prefix/node_modules/$PACKAGE"
printed=$(node --check "$installed/bin/ke-connect.mjs" 2>&1 &&
  node --check "$installed/bin/launcher.mjs" 2>&1) ||
  fail "the installed ke-connect does not parse: $printed"
[ "$(node -p "require('$installed/package.json').version")" = "$version" ] ||
  fail "the installed ke-connect is not $version."

echo "$PACKAGE@$version is latest on npm and installs."

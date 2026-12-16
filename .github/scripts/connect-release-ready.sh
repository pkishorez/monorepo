#!/usr/bin/env bash
# Usage: connect-release-ready.sh
#
# Passes only when the ke-connect launcher this commit names is on npm, is
# `latest` and installs. It runs after the release publishes, which is after
# production Connect Cloud deployed: the launcher fetches the Runtime that
# Cloud serves, so Cloud ships first and the launcher after it. The launcher
# needs that Cloud to run, so it is checked by parsing, not by running. Run
# from the repository root.
set -euo pipefail

PACKAGE=@kestack/connect
MANIFEST=apps/connect/cli/package.json
WAIT_SECONDS=${WAIT_SECONDS:-600}
EVERY=30

fail() {
  echo "::error::ke-connect is not released: $1" >&2
  exit 1
}

if [ "$(node -p "require('./$MANIFEST').private === true")" = true ]; then
  fail "$PACKAGE is private, so no Computer can install it."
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
bin=$(node -p "require('$installed/package.json').bin['ke-connect']")
printed=$(node --check "$installed/$bin" 2>&1 &&
  node --check "$installed/src/launcher/index.mjs" 2>&1) ||
  fail "the installed ke-connect does not parse: $printed"
[ "$(node -p "require('$installed/package.json').version")" = "$version" ] ||
  fail "the installed ke-connect is not $version."

echo "$PACKAGE@$version is latest on npm and installs."

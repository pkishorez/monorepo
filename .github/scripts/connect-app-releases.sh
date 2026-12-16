#!/usr/bin/env bash
# Usage: connect-app-releases.sh <folder>
#
# Publishes each of Connect's own apps in <folder>/releases.json, written by
# `ke-connect releases --github`, as a GitHub Release tagged
# <app>@<first 12 of its hash> with its archive, unless that tag is there
# already, and ke-connect's Runtime in <folder>/cli.json the same way, as
# ke-connect@<first 12 of its sha256>. What did not change keeps its hash, so
# nothing is published for it. Run from the repository root with GH_TOKEN set.
set -euo pipefail

folder=${1:?the folder ke-connect releases wrote}

node -e '
  for (const { name, note, from } of require(process.argv[1]))
    console.log([name, from.hash.slice(0, 12), note].join("\t"));
  const { version, sha256 } = require(process.argv[2]);
  console.log(["ke-connect", sha256.slice(0, 12), `ke-connect ${version}`].join("\t"));
' "$(cd "$folder" && pwd)/releases.json" "$(cd "$folder" && pwd)/cli.json" |
  while IFS=$'\t' read -r name version note; do
    tag="$name@$version"
    asset="$folder/$name-$version.tgz"
    if gh release view "$tag" >/dev/null 2>&1; then
      echo "$tag is released already"
      continue
    fi
    [ -f "$asset" ] || { echo "::error::$asset was not built" >&2; exit 1; }
    gh release create "$tag" "$asset" \
      --target "${GITHUB_SHA:?}" \
      --title "$tag" \
      --notes "$note" \
      --latest=false
    echo "Released $tag"
  done

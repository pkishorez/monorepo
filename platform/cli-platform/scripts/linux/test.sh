#!/usr/bin/env bash
set -euo pipefail

source "$(dirname "$0")/computer.sh"

start_computer_with platform/cli-platform --filter '@kestack/cli-platform...'

echo '== The tests'
as_ada pnpm test
as_ada pnpm test:e2e

echo '== Running again by itself after the computer restarts'
script() {
  as_ada node_modules/.bin/tsx --conditions=@kestack/source scripts/linux/survives-a-restart.ts "$1"
}
has_started() {
  for _ in $(seq 30); do
    [ "$(as_ada grep -c pid /home/ada/.local/share/kestack/restart-test/test/seen.jsonl)" = "$1" ] && return
    sleep 1
  done
  echo "The program did not start $1 times" >&2
  return 1
}
script turn-on
has_started 1
docker restart "$computer" >/dev/null
booted
has_started 2
[ "$(script status)" = running ]
script turn-off
[ "$(script status)" = off ]

echo '== All good on Linux'

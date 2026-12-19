#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$here" rev-parse --show-toplevel)"
image=kestack-cli-platform-test
computer="$image-$$"

trap 'docker rm --force --volumes "$computer" >/dev/null 2>&1 || true' EXIT

booted() {
  for _ in $(seq 60); do
    docker exec "$computer" systemctl is-active --quiet multi-user.target && return
    sleep 1
  done
  echo 'The Linux computer did not start' >&2
  return 1
}

as_ada() {
  docker exec --user ada --workdir /home/ada/repo/platform/cli-platform \
    --env XDG_RUNTIME_DIR=/run/user/1001 --env CI=1 "$computer" "$@"
}

echo '== Starting a Linux computer'
docker build --quiet --tag "$image" "$here"
docker run --detach --privileged --cgroupns=private --tmpfs /run --name "$computer" "$image"
booted
docker exec "$computer" systemctl start user@1001.service

echo '== Copying the repo and installing'
docker exec --user ada "$computer" mkdir /home/ada/repo
(cd "$repo" && git ls-files --cached --others --exclude-standard -z |
  while IFS= read -r -d '' file; do [ -e "$file" ] && printf '%s\0' "$file"; done |
  COPYFILE_DISABLE=1 tar --null --files-from - --create --file -) |
  docker exec --interactive --user ada "$computer" tar -xf - -C /home/ada/repo
as_ada pnpm install --filter '@kestack/cli-platform...' --frozen-lockfile --ignore-scripts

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

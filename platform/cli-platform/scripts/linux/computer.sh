linux="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(git -C "$linux" rev-parse --show-toplevel)"
image=kestack-linux-computer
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
  docker exec --user ada --workdir "/home/ada/repo/$package" \
    --env XDG_RUNTIME_DIR=/run/user/1001 --env CI=1 "$computer" "$@"
}

start_computer_with() {
  package="$1"
  shift
  echo '== Starting a Linux computer'
  docker build --quiet --tag "$image" "$linux"
  docker run --detach --privileged --cgroupns=private --tmpfs /run --name "$computer" "$image"
  booted
  docker exec "$computer" systemctl start user@1001.service

  echo '== Copying the repo and installing'
  docker exec --user ada "$computer" mkdir /home/ada/repo
  (cd "$repo" && git ls-files --cached --others --exclude-standard -z |
    while IFS= read -r -d '' file; do [ -e "$file" ] && printf '%s\0' "$file"; done |
    COPYFILE_DISABLE=1 tar --null --files-from - --create --file -) |
    docker exec --interactive --user ada "$computer" tar -xf - -C /home/ada/repo
  as_ada pnpm install "$@" --frozen-lockfile --ignore-scripts
}

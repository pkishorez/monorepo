# A Runner starts a Plugin, as a process or in Docker, as the User picks

`ke-connect` starts each Instance through a Runner, and the User picks
which when adding the Instance in the App. Two Runners, one shape:

- **Process**: `node plugin.mjs`, on `PLUGIN_LISTEN=127.0.0.1:<port>`, with
  `PLUGIN_DATA` the Instance's data folder.
- **Docker**: `docker run --rm`, attached, in a stock `node` image with the
  Release mounted read-only. `PLUGIN_LISTEN=0.0.0.0:8080` inside, published
  only as `127.0.0.1:<port>`. The Instance's data folder is mounted at
  `/data`, which is `PLUGIN_DATA`. `CONNECT_URL` points at
  `host.docker.internal`. It runs as the User's own uid and gid.

Each answers whether it can run here, starts a Plugin, and gives back its
log lines, when it exited and a way to stop it. The Plugin is the same
`.mjs` under either and cannot tell which it is under
([ADR 0020](./0020-a-plugin-is-a-server-on-the-address-it-is-given.md)).

A container is thrown away when it stops. Nothing of an Instance lives in
it: its data is a folder of the Computer's, mounted in, so removing the
container, or Docker itself, loses nothing. Before starting, the Docker
Runner removes any container left by a crash under the Instance's name.

When Docker is missing or not running, an Instance on the Docker Runner is
Failed with "Docker is not available". It never falls back to a process.

## Considered Options

- **The Release picks its Runner**: rejected. Where a Plugin runs is the
  User's call, and every Plugin can run under either.
- **A named Docker volume for its data**: rejected. Faster on macOS, but it
  lives inside Docker's own disk, out of sight of the User and of
  `ke-connect`'s other folders. A mounted folder is slower there, and plain
  to find, back up and delete.
- **A Docker library (dockerode) or Docker's HTTP API**: rejected. Each
  has to find Docker's socket, which Docker Desktop, OrbStack and Colima
  each keep somewhere else. The `docker` CLI follows the User's own Docker
  setup, and five of its commands are all the Runner needs: `info`, `run`,
  `stop`, `rm`, `logs`.
- **`docker run -d`**: rejected. Attached, `docker run` gives the log and
  the exit through its pipes as a process does, so both Runners read alike.

## Consequences

- On Linux the Docker Runner adds
  `--add-host=host.docker.internal:host-gateway`, and the Host API listens
  where a container reaches it, behind the token.
- A Plugin needing tools the stock image lacks, such as ffmpeg, needs its
  own image. Not decided here.

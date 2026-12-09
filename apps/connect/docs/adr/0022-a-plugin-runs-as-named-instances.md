# A Plugin runs on a Computer as named Instances, added and deleted in the App

> **Status:** replaced by [ADR 0037](./0037-a-plugin-runs-once-on-a-computer.md).

A Plugin on a Computer runs as one or more Instances. An Instance is a
Plugin, a name, a Runner
([ADR 0021](./0021-a-runner-starts-a-plugin-as-a-process-or-in-docker.md))
and whether it runs or is stopped. Enabling a Plugin adds its Instance
`default`. The User adds another, stops, starts or deletes one, each in one
step, only in the App; Connect Cloud keeps them in Account Settings, where
which Plugins a Computer runs is kept today.

A name is lowercase letters, digits and dashes, and unique within its
Plugin on that Computer: `todos/work` and `bot/work` may both be.

An Instance holds nothing itself. Its data is its folder on the Computer
([ADR 0023](./0023-one-folder-per-computer.md)). Deleting an Instance stops
it and keeps the folder, so adding one of the same name again finds its
data as it was.

Each Instance is one actor in `ke-connect`, with its own key, token, port
and Status, so no two copies of one Instance run at once. Its route is
`/plugins/<plugin>/<instance>/<sha256>/`, and the Directory lists
Instances.

## Considered Options

- **One Plugin per Computer, as before**: rejected. Two of one Plugin on one
  Computer, such as two `bot`s with different settings, could not be run.
- **Instances added from `ke-connect` too**: rejected. Account Settings live
  in Connect Cloud, so the command would have to call it, a second way to
  change one thing.
- **Deleting an Instance deletes its data**: rejected. A slip would lose it
  for good.

## Consequences

- Connect Cloud's `choices`, a Plugin's name and `enabled`, become a list of
  Instances, and the Heartbeat carries them.
- A Plugin UI is handed Instances, not Computers, and picks among them as it
  picked a Computer.
- A deleted Instance's data stays until the User removes it. How is not
  decided here.

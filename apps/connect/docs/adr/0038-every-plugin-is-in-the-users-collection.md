# Every Plugin is in the User's Collection, kept by Cloud

> **Status:** replaced by [ADR 0044](./0044-plugins-are-published-as-github-releases.md).

> Replaces [ADR 0033](./0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md)
> in part: the two registries, the Registry API, Local Plugins and Trust.

There is one kind of Plugin, and one place for a User's: their
**Collection**, kept by Cloud in R2 and seen only by them. It holds the
Official Plugins, which Connect puts in everyone's, and the ones the User
**Uploads** with `ke-connect upload`. Their Computers run Plugins from it,
each Plugin on or off by default and turned on or off per Computer in the
Hub; and every Plugin UI loads from it, so a page opens even while its
Computer is away. Official Plugins and the User's own update everywhere as
soon as a new Version is in the Collection.

The Computer registry, `ke-connect plugin add`, the Registry API, Local
Plugins and Trust go. A Plugin is no longer told apart by where it came
from, only by who made it.

## Considered Options

- **Keep a registry on each Computer** for the User's own Plugins:
  rejected. It was a second way to ship, list and draw a Plugin, and a
  Plugin built on one Computer could not reach the others.
- **A public Marketplace now**: put off. Sharing with other Users is its own
  design. A Plugin someone else made will only ever run in Docker, and move
  to a new Version only when the User accepts it.
- **Restore points before each Version**, to roll back: rejected. A Plugin's
  data may hold large files, so a copy can cost as much as the data; a
  Plugin only moves forward, and the snapshot check keeps its tables from
  breaking.

## Consequences

- Developing a Plugin before Uploading it is not designed yet.
- Each Version carries its tables' snapshots, and Cloud refuses an Upload
  whose tables cannot read what any earlier Version, of every one ever
  Uploaded, stored: a Plugin's tables are the most precious thing Connect
  keeps, and this is the one place a breaking change can be stopped before
  any Computer runs it. `ke-connect upload --force` takes it anyway: that
  Version starts its tables afresh, and each Computer sets the old database
  aside beside it, never deleting it.

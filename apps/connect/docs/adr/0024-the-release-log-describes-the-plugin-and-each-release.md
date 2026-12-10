# The Release Log describes the Plugin and each of its Releases

> **Status:** partly replaced by [ADR 0044](./0044-plugins-are-published-as-github-releases.md). A Version is named by its Release tag, `<plugin>@<version>`, and Cloud keeps no copy of the Version Log.

> **Status:** partly replaced by [ADR 0033](./0033-a-plugin-ships-as-a-package-from-one-of-two-registries.md). A Release's `hash` is
> the sha256 of its Package's `plugin.json`, which names every other file
> by its own sha256, not of one `.mjs`. The rest of the Release Log stands.

A Plugin's `releases.json` is the one file that says what the Plugin is and
what each Release needs, in a shape one Schema, `ReleaseLog` in
`@kestack/connect`, defines. `release:plugin`, `check:plugins` and the
deploy all read it through that Schema, and refuse a file it does not
decode.

```json
{
  "name": "todos",
  "enabledByDefault": false,
  "releases": [
    {
      "hash": "6f2aa8a05e3803abdf24c828e553d420016f52fac412dbb5de1b77cb54dc6fb0",
      "line": "Rebuilt on the latest std-toolkit and Kabuki; it works as before",
      "minConnect": "0.12.0",
      "about": "A short list of to-dos kept on each Computer: list them, add one, mark one done or not, remove one.",
      "mcp": true
    }
  ]
}
```

The Plugin's own fields are its `name`, which is its folder's name, and
whether every Computer gets its `default` Instance without asking
([ADR 0022](./0022-a-plugin-runs-as-named-instances.md)). That moves here from
`package.json`'s `connect` field. Each Release, the latest last, has:

- `hash`: the sha256 of its one file.
- `line`: what changed, in one line.
- `minConnect`: the oldest `ke-connect` that can run it.
- `about`: what the Plugin does, read from the Plugin Contract in its build.
- `mcp`: whether it has a Plugin MCP, read from the same place.

`release:plugin <name> "<line>"` builds the Plugin, reads `about` and `mcp`
from it, and appends the Release. Its `minConnect` is the one before it
unless `--min-connect <version>` raises it; the first Release takes
`ke-connect`'s own version. A `minConnect` newer than `ke-connect`'s own
version is refused. Connect Cloud reads `about` and `mcp` from here, so it
no longer imports any Plugin's code to learn them.

Connect Cloud offers each Plugin at its latest Release only, as
[ADR 0014](./0014-a-plugin-server-ships-as-one-file-checked-by-ci.md) has it,
with its `minConnect` in the Heartbeat's answer. A Computer whose
`ke-connect` is older does not start it: each of its Instances is Failed,
naming the version it needs and how to update. This is apart from Minimum
Connect, the oldest `ke-connect` Connect Cloud answers at all, which stays
`ke-connect`'s own.

## Considered Options

- **An array of `{ hash, line }`, as before**: rejected. It said nothing of
  the Plugin itself, so Connect Cloud imported each Plugin Contract to learn
  what it is about, and `package.json` held the rest.
- **Minimum Connect alone decides**, as ADR 0014 had it: rejected. Raising
  it for one Plugin's needs shuts out every Computer that has not updated,
  for every Plugin and the Cloud API too.
- **Offer the newest Release a Computer can run**: rejected. The App's Plugin
  UI ships for the latest Release only, so an older one would run with no
  screen to match it.
- **`about` and `mcp` once for the Plugin**: rejected. A Release may add an
  MCP or change what the Plugin does, and the Directory should say what the
  running Release does.

## Consequences

- `check:plugins` also fails when a Release Log's `name` is not its folder,
  or its latest `about` and `mcp` are not what the build says.
- The Heartbeat's Release gains `minConnect`, and `ke-connect` checks it
  before starting an Instance.

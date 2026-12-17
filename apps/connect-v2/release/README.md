# @kestack/connect-v2-release

Works out, writes and checks the release.json of Cloud, Connect and each app

## Big picture

Cloud, Connect and each app keep a `release.json`: one entry per release,
newest last. Nobody types a version. `nextRelease` compares a layer's
contracts with the live ones and writes the entry, and `checkReleases` works
it out again and refuses one that differs.

A deploy joins every `release.json`, with each layer's contracts, into one
`releases.json` served as a plain file. That live file is what the next change
is compared with. The rules are in [AGENTS.md](../AGENTS.md).

The comparison itself is
[`@kestack/rpc-toolkit/snapshot`](../../../foundation/toolkits/rpc-toolkit/README.md).

## Install

Private to this monorepo: add `"@kestack/connect-v2-release": "workspace:*"`.

- `effect`: the format is an Effect Schema.

## Exports

### `@kestack/connect-v2-release`

| Export             | What it does                                                                        |
| ------------------ | ----------------------------------------------------------------------------------- |
| `Release`          | One entry of a `release.json`.                                                      |
| `ReleaseLog`       | A whole `release.json`.                                                             |
| `Contracts`        | A layer's contracts by name, each as its snapshot.                                  |
| `Layer`            | A layer's releases and contracts.                                                   |
| `Releases`         | The joined `releases.json`: every layer by name.                                    |
| `nextRelease`      | The entry a layer needs next, from what is live and what its contracts are now.     |
| `checkReleases`    | Every problem with the new entries, and every break that needs the user's approval. |
| `fits`             | Whether what depends on `2.4.x` runs on a given version.                            |
| `layerAbove`       | The layer a layer depends on, or nothing for Cloud.                                 |
| `CLOUD`, `CONNECT` | The names of the two layers that are not apps.                                      |

## Usage

### Release a change to Connect

```ts
const entry = nextRelease({
  live: live.connect,
  contracts: {
    server: captureContract(ServerHost),
    ui: captureContract(UiHost),
  },
  above: { name: 'cloud', version: '5.1.40' },
  why: 'Apps can ask for their data folder',
  date: '2026-12-18',
});

const { problems, breaks } = checkReleases(live, here);
```

- `live` is the `releases.json` being served, and `here` is the same made from
  this checkout.
- A break is a major, any other change to a contract a minor, and anything
  else a patch.
- `problems` fails CI. `breaks` is what waits for approval.

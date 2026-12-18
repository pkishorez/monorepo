# @kestack/connect-v2-release

Works out, writes and checks the releases of Connect V2, so CI refuses a careless one

## Big picture

Each file in `releases/` lists one part's releases, newest last. Nobody types a
version: the `release` command compares the part's contracts with the live ones
and writes the entry. A test in this package works every entry out again, so
CI fails when a contract changed without one, or when an entry is wrong.

Two contracts are stricter, as a change there would make every User install the
Launcher by hand: an existing call may never change at all.

What is live comes from the `releases.json` Cloud serves. Nothing is deployed
yet, so `LIVE` in `src/live.ts` is `null`: **set it with the first deploy**. A
live file that cannot be read fails the check. A break in what is live fails it
too: approving one is still to be built. The rules are in
[AGENTS.md](../AGENTS.md).

The comparison itself is
[`@kestack/rpc-toolkit/snapshot`](../../../foundation/toolkits/rpc-toolkit/README.md).

## Install

Private to this monorepo: add `"@kestack/connect-v2-release": "workspace:*"`.

- `effect`: the format is an Effect Schema.

## Exports

### `@kestack/connect-v2-release`

| Export          | What it does                                                                   |
| --------------- | ------------------------------------------------------------------------------ |
| `Release`       | One entry: the version, what it depends on, why, and every contract change.    |
| `Change`        | One contract change: `major` or `minor`, where, and what.                      |
| `ReleaseLog`    | All the entries of one part.                                                   |
| `Contracts`     | A part's contracts by name, each as its snapshot.                              |
| `Layer`         | A part's releases and contracts.                                               |
| `Releases`      | The joined `releases.json`: every part by name.                                |
| `nextRelease`   | The entry a part needs next, from what is live and what its contracts are now. |
| `checkReleases` | Every problem with the new entries, and every break that needs approval.       |
| `dependsOnIn`   | The versions a part depends on, from the newest release of each.               |
| `fits`          | Whether what depends on `2.4.x` runs on a given version.                       |

## Usage

### Release a change to a contract

```sh
pnpm -F @kestack/connect-v2-release release connect --why "Apps can ask for their data folder"
```

- It writes `releases/connect.json` and prints each change as a major or a
  minor.
- Running it again before a deploy replaces the entry, so there is only ever
  one new entry.

### Check this checkout

```ts
expect(checkReleases(await readLive(), readCheckout())).toEqual({
  problems: [],
  breaks: [],
});
```

- It runs with the package's tests, so in CI too.

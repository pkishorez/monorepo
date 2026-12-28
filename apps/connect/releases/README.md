# @kestack/connect-releases

What a Connect release is, the bucket that keeps every one, and publishing what was built

## Big picture

A release is one Connect, its server and its UI, and every official App, all
built from one commit. It has no version: it is named by the SHA-256 of what it
says, and so is each file in it. Cloud keeps, for each User,
which release Connect is from and which one each App is from, and **Update** moves
one of them to the latest.

Each stage has a bucket of its own, always laid out like this:

```
files/<sha256>.mjs       one built file
releases/<sha256>.json   which files make one release
latest.json              the release offered now
history.json             every release offered so far, and the commit it was built from
```

- **Nothing but `latest.json` and `history.json` is ever written twice or
  deleted**, so whoever is on an old release keeps it. A file two releases share
  is kept once.
- **`latest.json` is written last**, once Cloud itself is live, so a release half
  uploaded is never offered.
- **`history.json` only grows.** Each time a release is offered, it gains the
  release, its commit, whether anything uncommitted was built with it, and when.
  Two commits that build the same share one release, so a commit can't name it.
  Anyone can read it, at `/releases/history.json` of each stage.
- **Previews and staging hold only what they built.** Any other file or release
  is read from production's public address. That is how a preview can start a
  new account on what production runs, and offer its own build as an update.
- **Publishing refuses** an App built for another Connect number, a bad id, or
  one id twice. Then nothing is published.

```
src/
├── release/   what a release says, and what changes and restarts between two
├── bucket/    reads and writes the three kinds of file above
├── publish/   makes a release of what was built, and uploads it
└── built/     reads what was built from this disk
```

The words are in [CONTEXT.md](../CONTEXT.md).

## Install

Private to this monorepo: add `"@kestack/connect-releases": "workspace:*"`.

## Exports

### `@kestack/connect-releases`

| Export                               | What it does                                                                                               |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `releaseBuilt`                       | Makes the release, its hash and its files from what was built.                                             |
| `publish`                            | Uploads a release and its files, and answers its hash. It is not offered yet.                              |
| `writeLatest`, `readLatest`          | Offers a release, and reads which one is offered.                                                          |
| `writeHistory`, `readHistory`        | Adds an offered release and its commit to the history, and reads it, oldest first.                         |
| `readRelease`                        | Reads one release by its hash.                                                                             |
| `readReleasedAt`                     | When a build was released: the day the last of its files was uploaded, or `null` when nobody knows.        |
| `appsFor`                            | Every App a User has or can add, with the update that waits for each, and those that need a newer Connect. |
| `hasNewConnect`, `restartsOfConnect` | Whether a release has another Connect, and what updating to it restarts.                                   |
| `canRunAppsOf`                       | Whether a User's Connect can run the Apps of a release.                                                    |
| `publicBucket`                       | Reads another stage's bucket through its public address.                                                   |
| `withFilesFrom`                      | A bucket that reads what it lacks from another one, but never what that one offers.                        |
| `memoryBucket`                       | A bucket in memory, for tests and the fake world.                                                          |
| `fileKey`, `contentType`             | Where a file is kept, and what it is served as.                                                            |
| `isNamedByContent`, `isPublic`       | Whether a key names a file that never changes, and whether anyone may read it.                             |
| `CannotPublish`                      | Why nothing was published.                                                                                 |

### `@kestack/connect-releases/built`

| Export      | What it does                                                           |
| ----------- | ---------------------------------------------------------------------- |
| `readBuilt` | Reads the `dist/` of the Connect server, the Connect UI and every App. |

It reads files, so it needs Node. The rest runs anywhere, a browser included.

## Usage

### Publish what was built

```ts
const hash = yield * publish(bucket, yield * readBuilt);
yield * writeLatest(bucket, hash);
yield * writeHistory(bucket, { release: hash, commit, hasUncommitted });
```

- [`alchemy.run.ts`](../alchemy.run.ts) does the first line before it deploys
  Cloud, and the others after.
- What was already uploaded is left as it is, so publishing the same build again
  changes nothing.

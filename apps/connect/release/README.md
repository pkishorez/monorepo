# @kestack/connect-release

Gives each contract of Connect its version, writes why it changed, and checks both against production

## Big picture

A contract's version answers one question: can these two parts still talk? Each
file in `releases/` is one contract's history, newest last, named as in
[`contracts/`](../contracts/README.md). Nobody types a version: the `release`
command compares the contract with production and writes the entry.

A test in this package works every newest entry out again, so CI fails when a
contract changed without one, or when one is wrong. If production does not
answer it fails too, unless every contract is still at its first version.

[Cloud](../cloud/README.md) serves the newest version of each at
`/releases.json`, and production's copy is what the next change is compared
with. The rules are in [AGENTS.md](../AGENTS.md), and the comparison is
[`@kestack/rpc-toolkit/snapshot`](../../../foundation/toolkits/rpc-toolkit/README.md).

## Usage

### Release a change to a contract

```sh
pnpm -F @kestack/connect-release release cloud/for-launcher --why "The Launcher can ask for the latest build"
```

- It writes `releases/cloud/for-launcher.json` and prints what changed.
- A break is a major and an addition a minor. With no change since production
  it writes nothing new.
- Run it again whenever the contract changes before a deploy: it replaces the
  entry, so there is only ever one new one.

### Add a contract

- Write it in `contracts/`, put `[]` in its file in `releases/`, and list both
  in `src/contracts.ts`. Then release it. A test fails if one is missing.

### Check this checkout

```sh
pnpm -F @kestack/connect-release test
```

# Contracts are snapshots, and updates are asked for

Connect had three ways to say a version is too old, each typed by hand:
`minCli` in `cli/package.json`, `minCli` in each Plugin's `plugin.ts`, and
the rule "additive only" in `AGENTS.md`, which nothing checked. A wrong
guess locks Computers out, or lets an old one send a call the new side
cannot read.

**Every contract has a committed snapshot.** `@kestack/rpc-toolkit/snapshot`
captures an `RpcGroup` (or a Plugin's actions) as one JSON file, using
std-toolkit's `SnapshotType`, and diffs it against the committed one. The
four contracts are Cloud (`contracts/cloud`), Host RPC and the Host API
(`contracts/host`, `contracts/plugin`), and each Plugin's actions.

**A change is quiet or breaking, by rule, not by guess.** Old and new run
side by side for a while, so a change is quiet only when both old caller →
new server and new caller → old server still work: a new call, an optional
field, a tag in a union marked open. Everything else is breaking: a removed
or renamed call or field, a new required field, a changed type or check, a
tag in a closed union.

**A breaking change bumps a generation, on purpose.** Each snapshot carries
a `generation`. `vitest -u` writes a quiet change and keeps the
generation. It refuses a breaking one; `CONTRACT_BREAK=1 vitest -u` writes
it and adds one to the generation. So a break is always a decision someone
made, and shows in review.

**Minimum versions are worked out, not typed.** A Plugin's build stamps the
generations of the contracts it was built against into `plugin.json`. Cloud
stamps its own. A Computer compares them; nobody types `minCli`.

**An update is never a surprise.** Nothing guesses when a Computer is idle.

- Up to date: nothing shows.
- A quiet update: the Hub shows **Update** on that Computer. It runs when the
  User taps it, or the next time the CLI starts.
- A breaking update: that Computer, or just that Plugin when only its
  actions broke, shows **Update required** and refuses calls across the
  broken contract. Other Computers keep working. Tapping **Update** still
  works, over a small update call that never changes.

**The CLI is a thin launcher and a runtime.** `@kestack/connect` on npm
becomes a launcher with no dependencies: it asks Cloud for the newest CLI,
downloads it, checks its sha256, and runs it. The runtime ships in Cloud's
release list like an Official Plugin. When the runtime exits with code 75 the
launcher starts the newest one; if a new one dies before it is ready, the
launcher goes back to the one before.

**Real tests run on the developer's machine only.** `connect-dev` starts
Auth, Cloud, the Hub, a CLI and the Plugins locally, signs in as a test user
through a local-only door in auth-toolkit, and drives a real browser. No
test sign-in, key or door is ever deployed: lint fails if a deployed package
imports it. Pull requests run Stories, shots and the four test rings.

**The chat stays in each Plugin.** It keeps its replica, opens as a sheet
the User drags, and never covers the Plugin's own controls.

## Considered Options

- **Restart when idle**: rejected. There is no honest way to know a
  Computer is idle; a Plugin may be working with no chat open.
- **The chat in the Hub**: rejected. A Plugin owns its whole screen.
- **Real tests on staging**: rejected for now. A test sign-in there would be
  a door into a deployed system. Later, staging may ask the developer's
  machine to run them.

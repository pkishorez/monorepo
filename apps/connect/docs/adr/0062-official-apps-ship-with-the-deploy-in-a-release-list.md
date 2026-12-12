# Official apps ship with the deploy, in a release list each Cloud serves

> Replaces [ADR 0046](./0046-no-plugin-registry-yet-a-user-adds-every-plugin.md),
> and [ADR 0044](./0044-plugins-are-published-as-github-releases.md) in part:
> the GitHub address as the Source of Connect's own Plugins, Releases named
> by a version, and the CLI asking GitHub for tags. The Table check, Forced
> update and Setting aside stand.

Connect's own Plugins, `todos`, `library` and `bot`, were added by typing a
GitHub address, and none was ever released: each sat at version `0.0.0`,
which the release job skipped. A preview could not serve a pull request's
own Plugin code at all.

**Each Cloud serves a release list.** The deploy builds every folder in
`apps/connect/plugins/` with `ke-connect releases` and hands Cloud the list:
for each Official Plugin its name, title, about, note, build time, and where
it comes from. The Hub reads it with `Releases` to offer the apps a User can
add. Nobody writes the list by hand, and Cloud keeps it in the Worker, not in
its database: a deploy and its list are one thing, and going back is deploying
the older commit.

**A release is named by its hash.** There are no versions. The hash is a
sha256 over every file of the built Package, so it is the same for the same
build wherever the archive sits. A Plugin's Version on a Computer is the
first 12 characters. An unchanged Plugin builds to the same hash, so nothing
is published and no Computer updates.

**The archives sit where the stage puts them.** The list carries a full
address, so the CLI does not care. A preview ships them as its own static
files under `/releases/`; production publishes each as a GitHub Release
tagged `<plugin>@<version>`. On a dev machine the list names each Plugin's
folder instead, and the CLI builds it from source as it changes.

**A Plugin's `releases.json` is its release log.** Each entry is a hash, a
note saying what changed, and a date; `ke-connect release -m "<note>"` adds
one. A Plugin's lint fails when what it builds to is not the last entry, and
a production deploy refuses to go out. So a change anywhere under a Plugin,
its kit included, is released on purpose and with a reason.

**An app is added to one Computer.** `Install` puts the Official Plugin on
the User's Plugin list, on for that Computer and off for the others. Its
stored Source is `Official`; at each Heartbeat Cloud sends the Computer the
place its release list names. A Computer that registers starts with every
Plugin off. Turning a Plugin off on its last Computer takes it off the list;
its data stays on each Computer.

**A User's own Plugin is local.** `ke-connect add <folder>` adds a folder to
that Computer only, and its name must start with `local-`, so it can never
take an Official Plugin's name. A second Computer adding the same name is
refused.

**Only Cloud sets the oldest CLI.** A CLI older than Cloud's Minimum CLI is
told to update and stops, and the Hub shows that Computer as needing one,
with `npx @kestack/connect@latest` to run. A Computer older than this
decision cannot read a release in the Heartbeat answer, so this deploy needs
the CLI that carries it.

## Considered Options

- **A registry service of its own**: rejected. A list and a place for files
  is all a registry is, and Cloud already has both.
- **The list in Cloud's database, written after the deploy**: rejected. It
  needs a secret call only the deploy may make, and a window where the Worker
  and the list disagree.
- **GitHub Releases for previews too**: rejected. A pull request would
  publish a Release for every push.
- **Semver for Plugins, through changesets**: rejected. Nothing reads a
  Plugin's version but its own Release tag, and a version says nothing of
  what was built.
- **Publishing Plugins to npm**: rejected. A Computer needs only one archive
  over HTTP, and Connect's own repository already hosts files.
- **Built files beside the Plugin's data, in one folder per app**: put off.
  That folder is the Plugin's own, which only it reads, and the cache keeps
  the Version that ran last while a new one is checked.
- **A local Plugin may shadow an Official one of the same name**: rejected.
  Two Computers would then run different code under one name and one door.

## Consequences

- A Plugin changes in production only when its `releases.json` gains an
  entry, and every change to the kit needs one for each Plugin.
- Each Computer learns of a new release at its next Heartbeat, within five
  minutes, or at once when Cloud asks for one.
- The Plugins stay private packages at `0.0.0`. The release job no longer
  publishes them; the Connect deploy does.
- A release that crashes at start is not rolled back: the Plugin is Failed
  until a fix is deployed.
- An app's page says "Updating…" while a Computer it shows runs an older
  release than Cloud lists. It cannot tell a held update from one on its way,
  so it says so until that Computer takes the release.
- The per-Plugin `minCli` is still read by the CLI. It is no longer the way
  to require a newer CLI, and goes when nothing sets it.
- Adding a Plugin by its GitHub address still works from the CLI for a name
  that is neither Official nor `local-`. The Hub no longer offers it.
- The Hub's Computers tab opens a Computer's page in place. It has no route,
  so the browser's Back does not close it.

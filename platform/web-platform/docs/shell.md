# The shell

What `@kestack/web-platform/shell` and `/shell/config` know of the native
shell around the page. How shells are built is
[docs/plugins.md](../../../docs/plugins.md) at the repository's root.

## One config for every shell

An app describes its shells once, in its `shell.config.ts`. The same object
is read by the page, to sign in through the system and to say when an
installed app is out of date; by the mobile shell's `capacitor.config.ts`
and sync; and by the desktop shell's build. It is plain data, so it is safe
in a browser, in Node and in Electron. That is why `defineShell` has an
entry of its own, apart from the page's `shell`.

The app's `id` is also the scheme a shell is opened with when the system's
sign-in ends, which the Auth Worker lists in `nativeSchemes`.

## When the shell is behind the site

The live site can run ahead of the app it is loaded in: a deploy reaches
every installed shell at once, but native code changes only with a new
build. When the shell is older than the site's `minBuild`, `ShellUpdate`
says to update it. In a browser there is no shell, so nothing shows.

Raise `minBuild` once a shell with the native code the site relies on is
out, not before: a store review can take days, and until then nobody could
update.

## The installed build

On iOS and Android the build is read from Capacitor's App plugin,
`@capacitor/app`, which the app lists so `cap sync` adds its native half.
On desktop the shell says it on its bridge. A mobile shell that cannot say,
one made before it carried the App plugin, counts as build 0, so it is
older than any the site needs.

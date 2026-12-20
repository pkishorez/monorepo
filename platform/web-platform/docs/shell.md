# The shell

What `@kestack/web-platform/shell` and `/config` know of the native
shell around the page. How shells are built is
[docs/plugins.md](../../../docs/plugins.md) at the repository's root.

## One config for every platform

An app describes itself once, in its `app.config.ts`: `defineApp` gives its
id, name and url, and its `mobile` and `desktop` parts are made by
`defineMobile` and `defineDesktop` of their own platforms, which this
package never reads. The same object is read by the page, to sign in
through the system and to say when an installed app is out of date; by the
mobile platform's Capacitor config and sync; and by the desktop platform's
build. It is plain data, so it is safe in a browser, in Node and in
Electron. That is why `defineApp` has an entry of its own, apart from the
page's `shell`.

The app's `id` is also the scheme a shell is opened with when the system's
sign-in ends, which the Auth Worker lists in `nativeSchemes`.

## A mobile shell that starts from its own pages

A shell loads the live site. An app that downloads its pages and serves
them itself, such as Connect with `@kestack/plugin-local-pages`, cannot:
iOS frames a custom scheme only from a page on one, and its App-Bound
Domains stop custom schemes altogether. Such an app names a folder of its
own pages in `defineMobile({ pages })`. The mobile shells then start from its
`index.html`, with no `server.url` and no App-Bound Domains, and the site's
URL is in `shell.json` beside it for the page to fetch the app from. Their
origin is `capacitor://kestack-page.invalid` on iOS and
`https://kestack-page.invalid` on Android. Without
App-Bound Domains iOS runs no service worker, so the page must keep itself
offline. `allowNavigation` lists the other hosts the page may go to
inside the shell; anywhere else opens outside the app.

## When the shell is behind the site

The live site can run ahead of the app it is loaded in: a deploy reaches
every installed shell at once, but native code changes only with a new
build. When the shell is older than the `minBuild` of its platform's part,
`ShellUpdate`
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

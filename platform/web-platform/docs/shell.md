# The shell

What `@kestack/web-platform/shell` and `/config` know of the native
shell around the page. How shells are built is
[docs/plugins.md](../../../docs/plugins.md) at the repository's root.

## One config for every platform

An app describes itself once, in its `app.config.ts`: `defineApp` gives its
id, name and url, and its `mobile` and `desktop` parts are made by
`defineMobile` and `defineDesktop` of their own platforms, which this
package never reads. The same object is read by the page, to sign in
through the system; by the mobile platform's Capacitor config and sync; and by the desktop platform's
build. It is plain data, so it is safe in a browser, in Node and in
Electron. That is why `defineApp` has an entry of its own, apart from the
page's `shell`.

The app's `id` is also the scheme a shell is opened with when the system's
sign-in ends, which the Auth Worker lists as the `scheme` of an
`App.Native`.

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
build. Each website names the version of every native plugin it uses in its
manifest, and each app knows the plugins it was built with. An app asks
`AppUpdate` for a newer app in the store, asks `Updates` for a newer
website, and compares the two lists with `pluginsFit`, in the order it
chooses. How is in the README's `/updates` and `/app-update` sections.

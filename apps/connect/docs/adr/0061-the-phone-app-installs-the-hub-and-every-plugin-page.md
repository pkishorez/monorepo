# The phone app installs the Hub and every Plugin page

> **Status:** when the Hub switches is added to by [ADR 0070](./0070-the-phone-app-offers-to-restart-into-a-new-hub.md). Its addresses are replaced by the repo's [ADR 0023](../../../../docs/adr/0023-an-app-and-the-pages-it-serves-are-one-site.md).

> Replaces [ADR 0053](./0053-the-ios-app-keeps-app-pages-in-its-http-cache.md)
> and [ADR 0055](./0055-an-app-keeps-its-own-code-and-the-hub-has-it-kept-before-it-is-opened.md)
> in Connect's phone apps. ADR 0055 stands for the Browser. Builds on
> [ADR 0060](./0060-a-page-on-the-phone-reaches-its-computer-through-the-hub.md).

In the phone apps a page was kept by WebKit's HTTP cache, a service worker or
the Cache API, each with its own limit, and the Hub framed a page at its
door's `https` address and hoped one of them had it. Now the phone app keeps
every page as files it downloaded, and the Hub says when.

**The Hub is a Bundle too.** `GET https://connect.<zone>/connect/hub-bundle.json`
lists the Hub's built files, each with its sha256 and size, and its
`version`: the first 20 hex digits of a sha256 over every path and sha256.
Its entry is `index.html`, the App Shell, which boots from any origin. Each
path is relative to the list, and Cloud serves the same bytes there. The phone
app installs it as the Local page `connect` and serves it at
`capacitor://localhost` (iOS) or `https://localhost` (Android).

**The Hub on the phone calls Cloud with a token.** It signs in as a Device,
keeps the token in its own origin, and sends it as `Authorization: Bearer`.
Cloud answers the Hub API, the Live line, a door's `/c/…` and its
`/connect/…` from the phone's origins with CORS, never with credentials: a
cookie sent from there is dropped, so only the token counts.

**A page is installed before it is framed.** A Plugin tab on the phone first
asks the phone app to install the page its door lists in
`/connect/bundle.json`, with the token, then frames it as a Local page. A page
kept on the phone opens at once, offline too. The tab says "Downloading" while
it waits and why when it fails, with a way to try again. When a Computer takes
a Version the kept page is not, the Hub installs the new one and reloads the
frame by itself. Its About drawer shows the Version kept, when it was
installed, "Check for updates" and "Update now".

**The Hub updates itself the same way.** Every minute it compares
`hub-bundle.json`'s `version` with the one installed, installs a new one in
the background, and switches to it the next time the app is out of sight.

## Considered options

- **Keep framing the door's `https` address, with a better cache**: rejected.
  Every cache has a limit WebKit can change, and a page the Hub never framed
  still opened blank offline.
- **Ship the Hub inside the app's build**: rejected. Every Hub change would
  wait for an App Store review.
- **Let the phone app check for updates by itself**: rejected. The Hub
  already hears which Version each Computer runs, on its live line.

## Consequences

- At most three Plugin frames stay mounted on the phone; the one used least
  recently is dropped and opens again from its kept files.
- The Hub's Local page is named `connect`, a name no Plugin may take.
- The Hub's service worker does not register from `capacitor://localhost`; it
  is not needed there.
- A Version built with a kit older than ADR 0060 installs, but calls its door
  directly from its Local page and fails, until its next Version.

# The iOS app keeps app pages in its HTTP cache

Replaced by ADR 0055, and in Connect's phone apps by ADR 0061.

An app's page opens offline because its door's service worker keeps the page
and its UI files (ADR 0047). In a `WKWebView` that lists App-Bound Domains,
WebKit lets the whole app register only three service workers
(`defaultMaxRegistrationCount` in `SWServer.cpp`). A fourth is refused with
"Job rejected for non app-bound domain", which names the wrong reason. The
Hub takes one, so from the third app a User opened, a page with no Computer
online was blank, whatever it kept on the phone.

So inside the iOS app WebKit's own cache opens them offline: the door answers
`/ui/*` with `Cache-Control: private, max-age=31536000`, and its page with
`stale-while-revalidate`, which shows the kept page and fetches it again behind
it. The door tells the app by its User-Agent: a web view's has no
`Safari/`. Every other Browser keeps `no-cache` and its service worker.

A kept UI does not go stale. The page already asks the door every minute which
Version it serves (ADR 0048), fetches that UI past the cache and reloads once.
With no service worker it reads the Version it runs from the cached
`ui.mjs`.

## Considered options

- **`stale-while-revalidate` for `/ui/*` too**: rejected. The cached `ui.mjs`
  would change behind a page still running the old one, so the page could not
  tell which Version it runs.
- **Give a worker's place to the app in use**: rejected. Which apps open
  offline would depend on which were opened last.

## Consequences

- Signed out, the app's frame may show its kept page, which then says it is
  signed out. The page and its UI files hold nothing of the User's.
- WebKit may drop its cache when the phone is short of room. The page then
  needs the network once. What the app keeps in OPFS stays.

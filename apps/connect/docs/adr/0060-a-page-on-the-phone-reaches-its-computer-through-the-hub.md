# A page on the phone reaches its Computer through the Hub

> **Status:** partly replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). Host RPC is now the only channel for every Plugin UI on both web and native; direct Plugin-door calls and Plugin subdomains are removed.

> Changes [ADR 0041](./0041-three-boxes-three-lines-always-through-the-worker.md)
> (who sends the You line for a page on the phone),
> [ADR 0052](./0052-an-app-reaches-the-phone-through-the-hub.md) (the line
> between a frame and the Hub is now Host RPC, with `Fetch`), and
> [ADR 0055](./0055-an-app-keeps-its-own-code-and-the-hub-has-it-kept-before-it-is-opened.md)
> (on the phone the code is kept by the phone, not by the page). Those ADRs
> stand for the Browser.

On iOS a web view allows three service workers per app, and a page in the
Hub's frame loses its other storage on every launch, so keeping each app's
page offline on the phone took a stack of workarounds. Connect's apps now
download the Hub and each Plugin UI as files and serve them themselves, as
**Local pages** (`kestack-page://<plugin>/` on iOS,
`https://<plugin>.kestack-page.invalid/` on Android). A Local page keeps its
data in OPFS, as before (ADR 0050). But it is no longer on its Plugin door's
origin: it has no cookie, and its door would refuse it as another origin.

**The page asks the Hub, and the Hub calls the door.** The frame and the Hub
already speak one RPC group over a `MessagePort`. It is renamed `HostRpc`
and gains `Fetch`: the page sends a method, a path on its own door
(`/c/<computer>/…` or `/connect/…`, nothing else), headers and an optional
body; the Hub sends it to that Plugin's door with the User's sign-in and
streams back a `Head` (status, headers) and then `Bytes`. A page that stops
reading stops the call. The Hub knows which door from the frame it drew,
never from the page.

**One door-fetch in the kit.** Every call the kit makes to its door, its
RPC, its Live lines, Files, file links and its session, goes through its
`Host` service's `fetch`. A page opened on its own calls its door directly,
with the cookie, as before. A framed page relays when the Hub's state says
`calls: 'relay'`. A Local page always relays, and takes the Plugin, stage and
zone it is for from the Hub's state (`page`), since its host names none.

**The door lists a Bundle.** `GET /connect/bundle.json` on a Plugin door,
for one signed in, lists the files of the Version it serves now: a native
`index.html`, `ui.mjs`, `ui.css` and `ui/assets/icon.svg`, each with its
sha256 and size, and `version`, the Version. Each path is relative to the
list, and the door serves the same bytes there (`/connect/index.html`,
`/connect/ui.mjs`, …), so the phone fetches `new URL(path, list)`. The native
`index.html` loads `./ui.css` and `./ui.mjs` beside it: no service worker, no
Cache API, no `blob:` URL. It sends `FrameConnect` only to a Hub on the
phone's own origins (`capacitor://localhost`, `https://localhost`).

## Considered options

- **Give each Local page a token for its door**: rejected. Each page would
  hold a sign-in any script on it could read, and the door would need a
  second way in.
- **Serve Local pages at their door's https address from the phone**:
  rejected. iOS lets an app serve only its own schemes, and a page served
  from the phone under the real address could not reach the real door.
- **Relay through the Hub always, on the web too**: rejected. On the web the
  page is on its door's origin with the cookie, and one hop more buys
  nothing.

## Consequences

- No new box and no new line (ADR 0041): a relayed call is still the User on
  the You line, sent by the Hub on the phone, which signs in as a Device.
  The door accepts it from the Hub's origins on the phone, and `mayCall`
  decides as it does for any page.
- The Hub must implement `Fetch` and say `page` and `calls`. A Hub that does
  not (the web Hub today) answers `Fetch` with `HostRefused` and leaves
  `calls` out, which means direct.
- A Bundle lists only `icon.svg` from `ui/assets/`: the Computer serves no
  list of its assets, and the build writes no other.
- If the door's Version changes while the phone downloads a Bundle, a file's
  sha256 does not match and the phone keeps the Version it had.
- A Version already published bundles the kit it was built with: as a Local
  page it calls its door directly and fails, until its next Version.

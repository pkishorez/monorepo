# An app's page says when it has drawn, and the Hub keeps it open

> **Status:** partly replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). Cloud serves no shell page: the page posts `FrameConnect` or `FrameFailed` and says `Drawn` over Host RPC, and a page never opens on its own.

> **Prior status:** partly replaced by [ADR 0057](./0057-every-app-gets-one-page-from-the-kit.md). The Hub draws no line under a shown page: the page says what is wrong itself.

The Hub shows each app's page in a frame on another origin (ADR 0039), so it
can't look inside. It used the frame's `load`, which says nothing about the
app: in Chromium it fires before `ui.mjs` has arrived, and in WebKit before
the app has read its account. People saw the loader leave and a blank page
stay.

**The page says so.** Cloud's shell, in the frame, tells the Hub
`FrameOpening` as it starts, `FrameDrawn` once the app has put something on
the page, and `FrameFailed { why }` when `ui.mjs` can't be fetched or
mounted. The shell is Cloud's, so it works for every published Version. The
Hub keeps its loader until `FrameDrawn`. A page that never said
`FrameOpening`, an older shell kept offline, still shows on its `load`; one
that says nothing for 20 seconds has failed.

**Opened on its own, the page tells the person.** With no Hub around it, the
same shell shows "Opening …" when that takes a while, and the reason with Try
again when the app can't open.

**The Hub does not ask whether a page is kept offline.** It waits 100 ms. A
page that has drawn by then just fades in. Otherwise the loader shows, for
300 ms at least so it never blinks, and the page fades in as it leaves.

**A shown page stays.** Once drawn, a page stays in its tab while its Plugin
restarts, fails or is stopped, with a line under it saying so. Only turning
the app off everywhere, removing it, or signing out takes the page away. A
page that could not open tries again when its Plugin runs again.

**Panels keep their size.** A tab that isn't showing is `visibility: hidden`,
not `display: none`. A frame that opens behind another tab is then laid out
at its real size. Before, it measured zero, was told to keep clear of the
notch the Hub had already cleared, and stayed wrong once shown. The Hub
measures each frame again whenever its size changes.

**One place on each side.** Every message between the Hub and a page it
frames is in `@kestack/connect-protocol/frame`: what the page says of itself,
its space, the Phone line (ADR 0052) and the Tidy page's Plans (ADR 0047). The
Hub's `Frames` service is the one thing that listens to an app's frame and
posts to it; the kit's side is `ui/frame/`. Names are frozen and additive, as
everything a Plugin bundle holds.

## Considered options

- **Remember which apps are kept offline, and skip the loader for those**:
  rejected. The browser may drop a cache, so the memory would be wrong when
  it matters; how long the page takes is the truth.
- **Have the kit say it has drawn**: rejected. Only Versions built with a
  newer kit would.
- **Open every page again after its Plugin restarts**: rejected. It loses
  the User's place, though the page works from what it kept on the device.

## Consequences

- No new line and no new caller (ADR 0041, ADR 0043): the messages stay
  inside the Browser, and carry no data of the User's.
- A Plugin whose first screen is blank until its data arrives is shown
  blank: `FrameDrawn` means something was put on the page, not that it is
  full.

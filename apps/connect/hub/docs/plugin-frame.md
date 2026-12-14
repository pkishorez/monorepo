# A Plugin's frame

How a Plugin's page boots in the Hub, then the limits iOS 26 sets on a web
app added to the Home Screen, seen in the iOS Simulator and on a phone,
never in Safari or on a desktop.

## How a page boots

The Hub draws each Plugin tab as an `<iframe data-app-frame="<plugin>/<account>">`.

- **On the web** the frame has `sandbox="allow-scripts"` and loads a `blob:`
  URL of a document the Hub built. The Hub reads `GET /p/<plugin>/bundle.json`
  (a Bundle) from Cloud, then each file the entry needs from
  `GET /p/<plugin>/<path>`, with `<path>` relative to `bundle.json`, and
  refuses any whose size or sha256 differs. An `index.html` entry needs the
  stylesheets of its `<link rel="stylesheet">` and the scripts of its
  `<script type="module" src>`, inside the Bundle; a `.js` or `.mjs` entry
  needs itself and every `.css` in the Bundle. The document is a
  `<head>` with a CSP meta (`default-src 'none'`, inline and `blob:` scripts,
  inline styles, `data:` and `blob:` images and media, `data:` fonts, and as
  images and media only this Plugin's file links,
  `https://connect.<zone>/p/<plugin>/file/…`, which `FileLink` gives;
  `connect-src 'none'`, nothing else), the styles inlined as `<style data-file>`, and a `<body>` of
  `<div id="root">` then each script, in order, as a
  `<script type="module" data-file>` that holds the code as one JSON string,
  makes a `blob:` of it inside the frame and imports that.
  A script is never put in the page as code: no escape is safe in every
  place `</script` or `<!--` can stand in JavaScript, such as a regular
  expression with the `u` flag or a `String.raw`. A JSON string with every
  `<` written `\u003c` changes nothing and holds neither. The frame makes
  the `blob:` itself, since one made by the Hub belongs to the Hub's origin;
  a `data:` URL of a whole Plugin made Safari run out of memory. So a page's code must be one module
  with no imports, assets inlined, that starts itself; it can fetch nothing,
  and shows a File as an image, video or audio only by its link.
  Its storage lasts only as long as the frame, so it keeps no File for
  offline use: the kit's Files answer `keep` with `KeepFailed`, "This device
  can’t keep files for offline use", and start no worker. A frame may write
  to the clipboard and go full screen, but never read the clipboard. Opening
  a link on Connect's own origin, Cloud's or the Hub's, is refused.
  A built document is kept for the same account and the same files only.
- **In the phone app** the frame is the Installed page, served from the
  phone at its own origin with `?connect-version=<version>`, and no sandbox.
  Its storage lasts.

Once its code is listening, the page makes a `MessageChannel` and posts
`{ _tag: 'FrameConnect' }` to `parent`, with target origin `'*'`,
transferring one of its two ports. That one message is the whole handshake.
The Hub takes it only from the window of a frame it drew, and for an
unsandboxed frame only from that frame's origin, and serves the Host
contract's `HostRpc` on the port the page handed over; it posts nothing back.
A `FrameConnect` that hands over no port is reported as a failed page. A page
that posts `FrameConnect` again, after a reload, is served on its new port
and the old one is dropped. A page that cannot start posts
`{ _tag: 'FrameFailed', why }` instead, which the tab shows. The page then
calls `Drawn` once it has drawn, and follows `Page` for its insets, theme and
Version.

## The page sets itself up

Neither document a page boots in, the phone app's `index.html` nor the one
the Hub builds on the web, holds more than the viewport, `color-scheme`, the
page's styles, a `#root` and its code. The kit's `start` sets the rest up
before its first draw, the same in both:

- `<html data-framed>` in a frame, with every `--safe-*` at 0 until `Page`
  tells the room to keep.
- Web Platform's theme on `<html>`, `data-ui-theme` and `color-scheme`, which
  every token, the font and the text rules hang from: the theme the page
  showed last where it may keep anything (the phone app), else the system's.
  It then shows the Hub's: `Page` gives its `theme`, light or dark, and
  `themeName`, the Hub's own theme by name, such as `paper`, which the page
  shows when its kit has it. The Hub tells every frame again when its theme
  or the system's scheme changes. On the web the page shows the system's
  theme until the Host answers, a moment that may flash.
- The page's title, its Plugin's, when the document has none.

`pnpm -F connect-dev frame:look` checks all of it in Chrome and WebKit; see
[dev's README](../../dev/README.md).

## The blur under the status bar

iOS draws a soft blur over the top of the app that reaches about 8px
past `env(safe-area-inset-top)`, so every page title just under the status
bar looked out of focus, in Connect and in a Plugin's frame alike. iOS
skips that blur when a fixed, opaque box covers the top edge. So the
Device draws one, `env(safe-area-inset-top)` plus 8px tall, in the page's
background. `@media (display-mode: standalone)` does not match there, so
the box is always drawn; in a browser it is a strip of background.

## A frame's safe areas

iOS hands a frame the screen's safe areas, though the frame touches
neither edge: inside Connect a Plugin's page reads 34px of
`env(safe-area-inset-bottom)` and drew that room above Connect's tab bar,
whatever its viewport asks for. Connect keeps clear of the screen's edges
itself, so a Plugin's page must not add them again; added to the Home
Screen on its own, it must.

So the kit marks the page `data-framed` when it is in a frame, and sets
`--safe-top`, `--safe-right`, `--safe-bottom` and `--safe-left` to 0 there
until `Page` tells the room to keep. The Plugin kit's
`PageShell` pads with `var(--safe-*, env(safe-area-inset-*))`, so a page
alone falls back to the screen's safe areas. A Plugin's page pads with
these variables, never with `env()` directly, which is why the Todos
composer sits in `PageShell`'s dock instead of web-platform's `Dock`.

## The tab bar floats over an app

On a phone the Hub's tab bar floats over the foot of an app's frame
instead of sitting under it, so the frame keeps one size while the bar
slides away for an immersive view and back. A frame that grew or shrank
would move everything in the app while the view was coming in. The bar
marks itself `data-covers-frames`, and the room it takes, measured where it
rests, is part of the frame's `insets`; `screen` is the screen's own edges.

## The keyboard over a frame

A frame on iOS never sees the software keyboard: its own visual viewport
keeps its size. The Hub's does shrink, so the Hub counts the keyboard as
one more box over the frame's foot, in both `insets` and `screen`, and a
page's `--safe-bottom` lifts its Composer above it.

iOS also scrolls the Hub's document to bring a focused field into view.
The Hub's document has nothing to scroll, and a scrolled Hub moved every
frame up while the room was measured from there: after the keyboard went
down an app kept that scroll as room at its top. So while a frame is
watched the Hub scrolls straight back, and measures again on every scroll
and every change to its visual viewport.

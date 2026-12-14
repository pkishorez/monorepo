# An app reaches the phone through the Hub

> **Status:** partly replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). The Phone line is the `PhoneRpc` group of Host RPC over the frame's `MessagePort`, not `postMessage` shapes, and file links are `/p/<plugin>/file/<token>`.

Inside Connect's iOS and Android apps, an app's page runs in a frame on its
own site, and Capacitor's bridge is only in the Hub's window. The phone can
download in the background, tap, notify and take links other apps share, but
only the Hub can ask it to. This ADR sets how an app asks, how a file
downloaded by the phone reaches the app's own storage, and how a shared link
finds its app.

**The line.** The frame and the Hub speak by `postMessage`, in the shapes of
one Schema file, `protocol/forward/phone.ts`. A frame sends `PhoneAsked`
with an id; the Hub answers `PhoneAnswered` with that id, or tells
`PhoneTold` news. The kit sends only to `window.parent`, at the Hub's origin,
and trusts only what comes from there; the Hub answers only the frame it
drew for that app and Account, from that app's origin. Every ask has a time
limit. No answer, an older Hub, or a plain browser all mean "no phone", and
the app goes the web way. The Hub's `Phone` service does the asking, with a
fake for Stories, and keeps each app to its own downloads by prefixing their
ids with the app and the Account.

**Signed file links.** The phone's downloader runs outside the web view and
sends no cookie, so the Hub's door gives a signed link instead:
`POST /connect/link` from the app's own origin, signed in, for one path
among the app's Files on one Computer. The link is
`/connect/file/<token>`, an HMAC under a key only Cloud holds, over the
User, the app, the Computer, the path and when it ends, at most a day away.
It is good for `GET` and `HEAD` only, and the door still makes every check a
cookie request makes before it forwards it, Range included.

**Kept files.** `Files.at(computer)` keeps a file by key: in a browser it
streams it into OPFS; in the apps the phone downloads it and the kit moves
it into OPFS in 2 MB pieces from a Worker, flushing each, so a kill resumes
from the last piece. It checks the size, writes the record last, then tells
the Hub to drop the phone's copy. One page moves at a time, under a Web
Lock. The app never learns where a file is.

**Shared links.** Connect's iOS app has a share extension that saves the
link in an App Group and opens Connect; Android takes a `SEND` of text.
The link waits on the phone until an app takes it. An app says it takes
links with `takesLinks: true` in `Plugin.define`, carried like `title` to
the Hub's listing. The Hub asks "Open in…" with those apps, last used first,
or goes straight to the one there is, and hands the link to that app's
frame, which acknowledges it once kept.

## Considered Options

- **Capacitor in each frame**: rejected. The bridge belongs to the top
  window; injecting it into third-party-origin frames would hand every app
  the whole phone.
- **The phone downloads with the cookie**: rejected. iOS's background
  session keeps no web view cookies, and a cookie in native code is a
  sign-in outside the browser's care.
- **Keep the phone's copy where it lands**: rejected. The app would need a
  second way to read files, and clearing an app's data on the device would
  miss it.

## Consequences

- Cloud holds one key for links, made at its first deploy. It is not the
  Computer Key, which the CLI rotates every hour: a long download goes on
  with the same link all day. Turning the app off on that Computer, or
  removing the Computer, still ends the link at once.
- A download that finishes while Connect is closed is announced at once, by
  the phone's own code, and moved into the app the next time that app opens in Connect.
- Old apps keep working: an app that never asks sees "no phone".

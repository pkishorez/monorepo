# A page dials from an allowed origin, with its protocol

**Status:** accepted

With no token, `/kabuki/connect` took a dial from any origin, so any site
open in the owner's browser could dial the local DevTools and be driven,
and run code, by it. And a page whose package was older or newer than
DevTools dialed in, answered calls it did not know, and failed in ways
nobody could read.

- **With no token, only pages on this computer, or the ones DevTools is told
  of.** A page from `http(s)://localhost`, `127.0.0.1` or `[::1]` on any
  port may dial, and one from an origin given with `devtools --origin` or
  `DEVTOOLS_ORIGINS`, where `https://*.example.com` stands for any
  subdomain. A process sends no `Origin`; it may dial from this computer.
  Any other is refused with 403 before the upgrade, which a page cannot
  read, so it backs off as if DevTools were down.
- **With a token, the token decides.** ADR 0007 holds: the owner's own
  production pages dial from their own origins with the token.
- **A page dials with its protocol.** `protocol` in the dial's query is the
  package's `PROTOCOL`, raised when the page and DevTools no longer
  understand each other. DevTools takes the dial, tells the page
  `PageOlder` or `PageNewer`, and hangs up; the page's header says to
  reload, or update the package or DevTools, and dials again only when
  asked. A page from before the protocol sends none, and is older.
- **`refused` and its four reasons stay as they are.** A page reads why it
  was refused through them, so every later protocol keeps them, and a
  newer DevTools can still tell an older page why.
- **A ping is answered only by an answer.** A page that answers its ping
  with a defect has stopped answering, and loses its name to the next page.

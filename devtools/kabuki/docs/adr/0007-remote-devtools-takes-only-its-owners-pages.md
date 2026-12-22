# Remote DevTools takes only its owner's pages

**Status:** accepted. Where a page dials by default is replaced by
[ADR 0010](./0010-a-page-dials-devtools-through-its-own-site.md).

The owner wants to see their own production sessions in DevTools, and run
code in them, from a DevTools Server reached over a tunnel. Nobody else's
session may ever connect, and a production page must cost other users
nothing.

- **A production build dials nothing without the switch.** `connect` knows a
  build by `import.meta.env.PROD`, which the app's Vite writes into the
  package's code; the package reads no other env. In a build it dials only
  when the page was opened with `?devtools=<token>`. It keeps the token in
  `sessionStorage` for the tab and takes it out of the address bar, so it
  is not shared by copying the address.
- **The switch carries a token, never a URL.** A URL in the switch would let
  anyone send a user a link that points their page at the sender's DevTools,
  and drive it there. The URL comes from the app, from the Stage, or from
  what the owner kept with Change URL in their own browser.
- **In development the app dials `http://localhost:14400`.** The Overlay's
  header changes the URL and token for that app, kept in `localStorage`.
  The URL `connect` is given wins over the kept one, and the switch's token
  over the kept token, so a Stage's choice is never overridden by accident.
  The own-origin forward of `vite dev`, `/__devtools`, stays for a phone on
  a tunnel, chosen with `url: '/__devtools'`.
- **A token guards the dial.** A page cannot set WebSocket headers, so it
  sends the token as `?token=`; a process sends `authorization: Bearer`.
  The server refuses a dial without it before the upgrade, comparing in
  constant time.
- **Another Host serves only the dial.** `devtools --host` lets a tunnel's
  Host through, and refuses to start without `--token`. On that Host only
  `/kabuki/connect` answers: the DevTools page, the Kabuki Sessions and MCP
  stay on loopback, where the owner reads them. A token on the dial alone
  would otherwise let anyone with the tunnel's address drive every page
  through `/kabuki/session/:name`.
- **`evaluate` runs remotely by default.** `--no-evaluate` turns it off for
  anyone who wants a DevTools that only reads.

## Consequences

- Whoever has the token and reaches DevTools reads and drives the page, and
  runs code in it. A token must never be in a production bundle.
- A production app must be built by Vite, or another bundler that writes
  `import.meta.env.PROD`, for `connect` to know it is one. Anything else is
  taken as development.
- The token travels in the dial's address, where a tunnel may log it. Use a
  fresh token per session of work.

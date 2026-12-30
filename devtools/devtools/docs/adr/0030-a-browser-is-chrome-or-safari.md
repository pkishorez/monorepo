# A browser is Chrome or Safari

**Status:** accepted. Amends
[ADR 0024](./0024-the-workbench-opens-browsers-without-a-window.md).
Amended by [ADR 0031](./0031-scenarios-share-browsers-and-setups.md): Scenarios share
one Chrome.

Most people open these apps on an iPhone, and Safari has rules of its own for
storage, Service Workers, touch and what a page may connect to. Chrome at a
phone's size shows none of them.

- **A web app's browser has a kind**, Chrome or Safari. Chrome is a computer's,
  1280 by 800. Safari is an iPhone's, 393 by 659, with touch. No other size or
  kind is offered until something needs it.
- **Safari is Playwright's build of WebKit**, the engine Safari runs on. It is
  downloaded the first time one opens, checked and kept, as Chrome is.
- **Both are driven in one way.** DevTools opens the browser and makes it
  reachable at an address on this computer, with a secret in it. An agent's code
  and a Scenario join there from their own process. Nothing but **Open in
  Chrome** uses Chrome's own protocol.
- **Each kind keeps a sign-in of its own**, since neither can read the other's
  profile.

## Consequences

- It is Safari's engine on a Mac, not an iPhone. The keyboard, the bars that
  hide, the home screen and how a gesture feels are still tried on a real one.
- Safari blocks a plain `http://127.0.0.1` address from an `https` page, where
  Chrome lets it through. An app must be reached through its own DevTools
  address there.
- **Open in Chrome** is not offered for Safari, which has no such view.
- WebKit's phone has no mouse wheel, so DevTools scrolls what is under the
  pointer itself. It does not reach inside a frame.
- Safari needs macOS 15 or later. Playwright's version decides the WebKit build,
  and its checksums change with it.
- What an agent's code sets on the page stays once it ends, but for the size,
  which DevTools puts back.
- Playwright lists each open browser in its own cache folder, and clears the
  closed ones when something reads that list.

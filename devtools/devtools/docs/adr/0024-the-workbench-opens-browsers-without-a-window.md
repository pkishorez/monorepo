# The Workbench opens browsers without a window

**Status:** accepted. Amended by
[ADR 0030](./0030-a-browser-is-chrome-or-safari.md): a browser is Chrome or
Safari. Replaces the part of
[ADR 0022](./0022-devtools-only-hosts-kabuki-sessions.md) that says DevTools
ships no Playwright

An agent working on a web app needs a browser it can use, and the person
beside it needs to see what it does. Two people signed in at once need two.
A browser window that opens by itself takes the screen and the keyboard from
the person working there.

- **A web app has browsers.** Every static site is a web app, and so is a
  command with `serves: 'web-app'`. A running one has as many browsers as are
  opened, each with a sign-in of its own that stays after it closes.
- **A browser has no window.** DevTools shows its page as a live picture that
  takes clicks and keys. Closing the picture never closes the browser: only
  stopping it, stopping its app, or DevTools ending does. A restart of the app
  leaves it open.
- **Open in Chrome is Chrome's own remote view**, served by the browser itself
  on this computer's loopback, and reached from no other page.
- **Playwright drives it**, and an agent writes Playwright code. The one
  Chrome that version of Playwright was made for is downloaded the first time
  a browser opens, checked, and kept for every project.
- **An agent's code runs in a process of its own**, joined to the same browser
  and ended with its answer. A mistake in it never reaches DevTools.
- **A restarted app reloads its browsers** once it answers, so nobody looks at
  the old build.
- **A browser's name is its Kabuki Session's name**, such as
  `browser-1.ui.connect.main.shop`: where it runs, never the address. A static
  site passes `/__devtools` on to DevTools, so a built Kabuki app connects by
  itself.

## Consequences

- What Chrome draws outside a page is not in the picture: the list of a native
  `<select>`, a file picker. Nothing copies out of it.
- Browsers open on a Mac only, for now: Chrome's archive needs an unpacker
  Linux does not have by default.
- A real Google may refuse to sign in a browser that Playwright started.
- A command that is a web app passes `/__devtools` on itself, or has no Kabuki
  Session.

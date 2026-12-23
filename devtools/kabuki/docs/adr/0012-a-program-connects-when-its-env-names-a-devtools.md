# A program connects when its env names a DevTools

**Status:** accepted

DevTools saw only Kabuki apps in a browser. A Launcher and the server it
starts are Kabuki Runtimes in Node, and nothing could look inside them.

- **The same line.** `connectRuntime` serves a program's calls over the same
  socket and protocol as a page's, so agents and the Inspector need nothing
  new. A dial says `kind`; one that does not is a page.
- **Env turns it on.** The Workbench sets `KABUKI_DEVTOOLS_URL` and
  `KABUKI_DEVTOOLS_INSTANCE`, and a program passes them to what it starts. The
  code ships in the published programs and does nothing without them.
- **The name says where it runs.** Every Kabuki Session of one Instance ends
  with the Instance's name, as its browsers' already did. Lists find them by
  that ending; no one records which program started which.
- **Its own door.** `./program` imports no React and no Fakes, so a program's
  bundle grows by about 95 KB, unminified.

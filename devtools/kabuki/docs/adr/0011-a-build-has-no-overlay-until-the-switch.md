# A build has no Overlay until the switch

**Status:** accepted

In a production build `connect` dialed nothing until the page was opened
with `?devtools=<token>`, but the Overlay was there for anyone: Ctrl+/ or a
three-finger swipe showed every visitor the app's Actors, state, World and
Console.

- **The switch turns on the Overlay too.** In a build `KabukiDevtools` draws
  nothing, and loads nothing, until the page was opened with
  `?devtools=<token>` in this tab. In development it is always there.
- **One switch for both.** The owner enables DevTools on production with
  the same link that lets the page dial, and a visitor without it has
  neither.

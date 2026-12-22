# A page dials DevTools through its own site

**Status:** accepted

A page dialed `http://localhost:14400` by default. On a phone, or on any
page reached over a tunnel, that is the phone's own computer, so nothing
answered until the owner typed a tunnel's URL and a token into Change URL.

- **A page dials `/__devtools` on its own site by default.** Under
  `vite dev` the web-platform `devtools()` plugin forwards
  `/__devtools/kabuki/connect` to the DevTools on this computer, so a page
  connects wherever it is opened from, with nothing to set. Change URL
  still points it anywhere else, and Use default comes back here.
- **The forward takes only a page of its own site.** A browser lets any
  site open a WebSocket to any other, so the forward takes an upgrade only
  when its `Origin` names the host it came to, a host Vite would serve,
  and refuses any other, and one with no `Origin`, with 403. Checking the
  host keeps out a site that points its own name at this computer. A
  tunnel must keep the page's Host, as Vite asks of it anyway. It then dials DevTools as itself, with no
  `Origin`, so DevTools takes it as a process on this computer.
- **A build has no forward.** A production page dials `/__devtools` on its
  own site too, where nothing answers, so the owner sets the URL with
  Change URL, as they did for a tunnel before. One default is simpler than
  one for development and one for a build.

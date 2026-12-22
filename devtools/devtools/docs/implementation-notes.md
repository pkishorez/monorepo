# Implementation notes

What the code cannot say for itself: limits set by Vite, Node, git, the
browser or a library, and the reasons behind choices that look simpler done
another way. The code holds no comments; a note that explains our own code
belongs in a better name, a type or a test instead.

## Dev server and build

### `pnpm dev` is the same server on the same port

`pnpm dev` runs one process on `127.0.0.1:14400`, the published CLI's port,
so every agent and Kabuki app reaches DevTools at one address whichever way
it runs. `scripts/dev.mts` starts the DevTools Server with Vite in
middleware mode inside it: a request for a server path (`isServerPath`:
`/mcp`, `/kabuki`, `/__devtools`, `/health`) goes straight to the server; any other
request goes to Vite first, and to the server when Vite passes it on. A
WebSocket upgrade goes to Vite only when it asks for the `vite-hmr` or
`vite-ping` subprotocol, the second being how a page finds the server again
after a restart, so hot reload shares the port and the Kabuki sockets stay
the server's. The page and the server share one origin, so the server's own
origin check guards `/kabuki` in dev as in production, with no proxy, and a
tunnel's host is refused in both.

A Kabuki app dials `http://localhost:14400` by default, this server's own
address. The server still answers `/__devtools/kabuki/connect` as well, for
an app that dials `/__devtools` on its own origin through a proxy; so
`/__devtools` is a server path too, in dev as in production.

On the way out Vite closes first. A Node server does not finish closing while
a socket is open, and a DevTools tab holds Vite's hot reload socket open for as
long as it is.

Vite takes a path with no extension for a module unless the request says it
wants a page: a page path could resolve to a file of that name. A browser
says so with `Sec-Fetch-Dest: document`; `curl` and agents do not, so the
dev server marks each page path (`pagePaths`) as a document itself.

### How the CLI is packed

The CLI and its server ship as one minified file, `dist/cli/main.mjs`, with
every JavaScript dependency inlined. The server finds the UI at `../ui/` from its bundled file, not
its source file, hence `uiBesideBundledCli`.

## The server

### It stops without draining requests

`disablePreemptiveShutdown: true` is required. Without it,
`@effect/platform-node` waits up to 20 seconds on shutdown for open requests
to drain, and a Kabuki Session's socket stays open as long as its app runs, so
every stop would hang until the timeout.

# The story of DevTools

DevTools has three parts. `devtools` starts one server on this machine. The
server serves a browser app, the Kabuki Sessions and MCP. An agent uses MCP;
a person uses the browser app.

## The parts

```text
cli                     `devtools`: start the server
server                  the one process on loopback
  mcp                   the MCP server at /mcp, where Kabuki's tools register
  web                   the app's files, and the guard on every request
ui                      the browser app
  actor-app             the shell: a Sidebar with a section for each tool, and the page beside it
    session-inspector   one Kabuki Session's Inspector, by its name, for any tool to place
  kabuki-apps           the first tool: the Kabuki apps open now
    actor-kabuki-apps   its Sidebar section, apps and their Sessions as a tree
    page                its page, a Session's Inspector
  replica, services     the Kabuki Sessions, the choices kept on this device, and how the screens reach the server
```

## How they work together

`devtools` first asks its port who is there. When it is DevTools, it says
so and stops; otherwise it starts `server`. `server.ts` merges the server
half of [@kestack/devtools-kabuki](../../kabuki/README.md) and `web`, over
`mcp`: running Kabuki apps dial in, and its `kabuki_*` tools register on
`/mcp`. In development, `scripts/dev.mts` runs the same server with Vite in
front for the page.

The browser app is a shell and its tools. The shell, `actor-app`, draws
the Sidebar, places each tool's section in it, and shows the Route's page
beside it. A tool is a folder of its own beside the shell, with its
Sidebar section as its root Actor and a `page.tsx` for its Route. Kabuki
apps is the first; Workbench joins the same way, as one more section and
one more Route.

Kabuki apps watches the Kabuki Sessions through the server's
`/kabuki/sessions`, kept as one Replica Single, so its section lists each
new one by itself, under its app, folded or open as this device keeps it.
Its page places the Session Inspector, the one piece any tool places to
show a Session: it places the Inspector from `@kestack/devtools-kabuki` and
Provides it the `KabukiSession` of that name, so a press here goes through
the server to the app's own tab.

The guard in `web` refuses any request not addressed to `127.0.0.1` or
`localhost` on this port, so a website cannot point its own name at this
machine, and any request from another page's origin, so a site open in the
browser cannot call DevTools. Only `/kabuki/connect` lets every origin in,
since any running app dials it.

DevTools is a Kabuki app too: `ui/fake.tsx` starts the same screens on a
fake server, with Scenes. The Workbench's Tests page leads to the Scenes and
Moves of any app open on fakes: it reads the same list of Kabuki Sessions, and
opens the one Inspector on its Play tab.

What the code cannot say for itself is in
[implementation-notes.md](./implementation-notes.md).

## Where a change goes

| A change like this                  | goes here                                                       |
| ----------------------------------- | --------------------------------------------------------------- |
| A new flag on `devtools`            | `cli/main.ts`                                                   |
| What Kabuki Sessions can do, or MCP | `@kestack/devtools-kabuki`                                      |
| Who may call the server             | `server/web/guard.ts`                                           |
| What a screen shows                 | its tool's folder, such as `ui/kabuki-apps`, and a Scene for it |
| A new tool                          | a folder beside `ui/kabuki-apps`, placed by `ui/actor-app`      |

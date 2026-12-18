# The story of DevTools

DevTools has one job for now: show the running Kabuki apps. `devtools`
starts one server on this machine. It serves one browser app, which opens
on Kabuki, and the endpoints Kabuki apps and agents use. A new portal will
replace the app; until then it is Kabuki and nothing else.

## The parts

```text
cli                    the `devtools` command
  tools.ts             puts the Kabuki server in place
  shots.ts             the `devtools kabuki --shots` client
  serve                one HTTP server on loopback: the app's page, Kabuki, MCP
app                    the browser app: a header and the Kabuki page
  kabuki               the running Kabuki apps, and the Inspector on one
    server             Kabuki Sessions, and taking a picture of every Story
```

## How they work together

`devtools` reads its flags and hands `serve` the port and the Kabuki server.
`serve` adds what every server needs, the app's page, the MCP endpoint
Kabuki's tools register on, and the check that a request names this
machine's own host, and listens. In development, `scripts/dev.mts` hands the
same server to `serve`, with Vite in front for the page.

In the browser, `start.tsx` builds the app's Layer and draws a Router with
one page, Kabuki; `/` goes there.

- **Kabuki** is a thin page over
  [@kestack/devtools-kabuki](../../kabuki/README.md): its server keeps the
  Kabuki Sessions connected now, and its page lists them and opens the
  Inspector on one. An agent drives them through the `kabuki_*` MCP tools.
- **Shots** play every Story of a Kabuki app in hidden browser tabs and save
  a picture of each. `devtools kabuki --shots` asks the server for them over
  RPC at `/rpc/kabuki/shots`.

What the code cannot say for itself is in
[implementation-notes.md](./implementation-notes.md).

## Where a change goes

| A change like this                              | goes here                          |
| ----------------------------------------------- | ---------------------------------- |
| A new flag on `devtools`                        | `cli/main.ts`                      |
| Who may call the server                         | `cli/serve`                        |
| How a Story's picture is taken                  | `app/kabuki/server/services/shots` |
| The Kabuki page lists Kabuki Sessions otherwise | `app/kabuki/actor-kabuki`          |

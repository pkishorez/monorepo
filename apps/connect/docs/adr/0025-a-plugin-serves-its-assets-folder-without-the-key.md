# A Plugin serves its assets folder without the Key

> **Status:** replaced by [ADR 0041](./0041-three-boxes-three-lines-always-through-the-worker.md). A Plugin's Files are served at `/c/<computer>/files/…` behind the cookie.

Every Instance has an `assets` folder inside its data folder, and whatever
it puts there is served on its Computer's tunnel at

```
/plugin-assets/<computer id>/<plugin>/<instance>/<file>
```

to anyone who has the URL. The router passes a GET for that path to the
Instance's own server at `/assets/<file>`, adding its token as it does for
`/rpc` and `/mcp`, but asks for no Key and allows any origin, so an `<img>`
or `<video>` loads it from any page. The Plugin Server serves the folder
with Effect's `HttpStaticServer`: typed by the file's name, with byte ranges
so a video seeks, and nothing outside the folder. The path carries no
sha256, so a link outlives a Release; it carries the Computer's id, and a
path for another Computer gets 404. A WebSocket on it is refused.

A Plugin never builds a URL. It names a file by its Asset Ref, the path
above, which never names the tunnel, so its API, its MCP and anything saved
keep the ref as it is and it stays true across restarts. `ke-connect` hands
each Instance its prefix in a fifth variable, `PLUGIN_ASSETS`, beside
[ADR 0020](./0020-a-plugin-is-a-server-on-the-address-it-is-given.md)'s
four; `Plugin.assets` turns a file into its ref and lists the folder. The
App puts the tunnel URL in front only to draw a ref: every list
`instancesOf` gives a Plugin UI carries `origins`, each of the User's
Computers' tunnel URL now, or null while it cannot be reached, and
`resolveAsset(origins, ref)` joins the two. A new tunnel URL sends the list
again, so every asset is drawn from it.

This lifts part of [ADR 0002](./0002-only-the-user-and-connects-own-agents-reach-a-computer.md):
a Plugin Asset is reached by anyone with its URL, signed in or not. It is
public by design. Nothing sensitive goes in the folder; files that need a
sign-in will get their own way in, on top of this one.

## Considered Options

- **Signed links**, a token in the query that `ke-connect` checks: put off.
  It is the first hardening, not the first step.
- **`ke-connect` serves the folder itself**, from the data folder it already
  knows: rejected for now. A Plugin serves its own doors, as it does `/rpc`
  and `/mcp`, and `ke-connect` stays a broker. Assets go when the Instance
  is stopped.
- **A relative path, `./assets/<file>`**, resolved against the Instance:
  rejected. It says nothing of which Computer and Instance it belongs to, so
  it cannot be drawn outside its own Plugin UI, such as in a `bot` Chat.
- **A full URL in the API**: rejected. The tunnel URL changes on every
  restart, and an answer kept on the device would keep a dead link.
- **`/assets/` as the prefix**: rejected. The App's own files are at
  `/assets/` on Connect Cloud, which a later redirect of this path would
  collide with.

## Later

- Access: signed links, or a sign-in, for files that are not public.
- A stable link: Connect Cloud answers the same path with a redirect to the
  Computer's tunnel now, so a ref works outside the App too.
- `X-Content-Type-Options: nosniff`, and a sandbox for HTML and SVG, so a
  file there cannot run as a page on the tunnel's origin.
- A limit on how much a Computer serves, since every byte is the User's own
  upload.
- Fake mode: a Plugin in the tab has no folder, so its assets do not show.
- `bot` and MCP: draw refs inside a Chat with `resolveAssets`.

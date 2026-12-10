# Three boxes, three lines, always through the Worker

> Replaces [ADR 0011](./0011-the-tunnel-serves-the-computer-api-and-each-plugin.md),
> [ADR 0025](./0025-a-plugin-serves-its-assets-folder-without-the-key.md),
> and [ADR 0019](./0019-a-plugin-asks-ke-connect-through-the-host-api.md)
> in part: the Directory, the Key and calls between Plugins.

Connect is three boxes: the **Browser** (the Hub, each Plugin UI, and an MCP
client such as Claude), **Cloud** (one Cloudflare Worker and D1), and the
**Computer** (the CLI and the Plugin processes it runs). Three lines join
them, and nothing else talks:

1. **You → Cloud.** The Browser sends the sign-in cookie, set for the whole
   `<zone>` so every Plugin subdomain sends it. An MCP client sends an MCP
   token.
2. **Computer → Cloud.** The Heartbeat, proved by the Computer Key, reports
   the Tunnel URL and each Plugin's Status. The answer says what to run and
   carries each Plugin's Credential.
3. **Cloud → Computer.** A forward through the Tunnel, signed by Cloud. The
   CLI refuses anything unsigned.

The Browser never learns a Tunnel URL or a key. Every call to a Computer
goes through the Worker.

One Worker serves two routes. `connect.<zone>/*` is the Hub, its API, the
Heartbeat, `/mcp` (one MCP over every Plugin) and `/mcps`.
`<plugin>-plugin.<zone>/*` is the Plugin door: `/` serves the Plugin UI's
files, fetched from a Computer that runs the Plugin; `/c/<computer>/…` is
forwarded to `/plugins/<plugin>/…` on that Computer; `/mcp` is the Plugin's
MCP over every Computer. The second "pages" Worker goes, and the wildcard
DNS record moves into the main stack.

Before this, the Hub held each Computer's Key and called its Tunnel
directly, a Plugin UI asked Cloud for a Plugin key, and Plugin Servers
called each other with the Key. Every one of those was a line of its own,
with its own check. A key in the Browser could be read by any script on the
page, and a Tunnel URL in the Browser was a door Cloud could not close.

## Considered Options

- **Keep direct calls from the Browser to the Tunnel**, for speed: rejected.
  Each Computer then checks every caller itself, keys live in the Browser,
  and a stolen key opens the Computer until it rotates.
- **A second Worker for Plugin pages**: rejected. Two Workers share one
  cookie and one database but deploy apart, so they drift.

## Consequences

- The Key, the Plugin key, the Address, the Directory and the Computer API
  go. A Plugin UI reaches a Computer only at `/c/<computer>/…` on its own
  origin.
- A Plugin's Files are served at `/c/<computer>/files/…` behind the cookie,
  not to anyone with the URL.
- A new line, or a new caller on a line, needs an ADR and the User's OK.
- Every call pays one hop through the Worker.

## The Computer Key

Cloud signs each forward with a secret it shares with that one Computer,
and the CLI checks it (`signForward` and `verifyForward` in
`protocol/forward`). Two secrets were already shared. The Heartbeat's
Sign-in token is the User's, not the Computer's, and Cloud never holds it:
it asks the Auth Worker who the token names. The Tunnel's Key is the
Computer's own: the CLI makes 32 random bytes, sends them in every Report
over the signed-in Heartbeat, Cloud keeps the latest one in that Computer's
row, and the CLI rotates it on a timer while still accepting the one before
it for two minutes. So the Computer Key is the Tunnel's Key, renamed. Cloud
signs with the Key it last heard, and the CLI accepts a forward signed with
its current Key or, during the grace, the one before it.

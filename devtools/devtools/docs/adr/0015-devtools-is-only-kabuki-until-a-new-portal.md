# DevTools is only Kabuki until a new portal replaces it

**Status:** accepted; its Kabuki screen replaced by [ADR 0016](./0016-devtools-is-a-server-an-mcp-a-ui-and-a-cli.md); its shots replaced by [ADR 0022](./0022-devtools-only-hosts-kabuki-sessions.md)

Lotel, the Monoverse page and `@kestack/effect-tracer` are removed. Their
screens were too much to take in and did not help, and DevTools will be
rebuilt from scratch as a new portal with its own layout.

Until then DevTools serves Kabuki and nothing else: `/` opens `/kabuki`, the
Inspector and its MCP tools stay as they are, and `devtools kabuki --shots`
keeps taking a picture of every Story. Shots moved from the Monoverse server
to Kabuki's, with only the RPC the command calls. The `--db` flag and the
SQLite database went with the Tools that kept data in it.

Monoverse itself, the package and `monoverse lint`, stays and is rewritten on
its own.

## Considered Options

- **Keep Lotel and the Monoverse page working while the portal is built**:
  rejected. Nothing of them carries over, and keeping them up costs work on
  code that is going away.
- **Hide them behind a flag**: rejected, for the same reason.

## Consequences

- Replaces ADRs 0001, 0003 and 0009, and 0013 for the Tools it named.
- An app that sent traces with `@kestack/effect-tracer` has nowhere local to
  send them; none in this repository does.
- The published `@kestack/effect-tracer` stays on npm at its last version.

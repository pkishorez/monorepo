# Access: You, a Plugin, Bot

> **Status:** partly replaced by [ADR 0067](./0067-plugins-run-only-in-hub-frames-and-connect-splits-into-packages.md). The Hub now calls for every Plugin UI, as You; a Plugin caller is only a Plugin's server with its Credential, and `mayCall` lives in `contracts/cloud`.

> Replaces [ADR 0002](./0002-only-the-user-and-connects-own-agents-reach-a-computer.md)
> in part: an outside agent, such as Claude, may now call a Plugin's MCP
> with an MCP token.

Every call has one Caller, a tagged union of three:

- **You.** The User, through the Hub, a Plugin UI or an MCP client. You may
  call every Plugin on every Computer you own.
- **Plugin(p).** Plugin `p` calling itself on the User's other Computers:
  its UI with the cookie and its own Origin, or its server with the
  Credential the CLI hands it. Cloud signs the Credential, naming the User,
  the Computer and the Plugin. It may call only `p`.
- **Bot.** The official `bot` Plugin, through MCP only. It may call every
  Plugin. Cloud grants it only when `plugin.json` says `reach: 'all'` and
  the Plugin is the official `bot`. Any other Plugin that says `reach:
  'all'` is refused.

One function, `mayCall(caller, target)`, decides every call. It lives in
`protocol/forward` and has a test for every row.

No Plugin calls another Plugin. `uses`, `mayReach` and links go.

## Considered Options

- **Let a Plugin declare the Plugins it uses**, as `uses` did: rejected. It
  made a web of contracts between Plugins, each one additive forever, and a
  check in three places.
- **Let any Plugin ask for `reach: 'all'`**: rejected. A Plugin from any
  GitHub address could then read every other Plugin. Only Connect's own
  `bot` gets it.

## Consequences

- A new kind of Caller, or a new row in `mayCall`, needs an ADR and the
  User's OK.
- A Plugin that needs another's data asks the User, or the Bot does the
  work across them through MCP.

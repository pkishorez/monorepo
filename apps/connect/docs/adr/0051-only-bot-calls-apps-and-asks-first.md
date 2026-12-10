# Only Bot calls apps, and it asks first

> Replaces [ADR 0045](./0045-mcp-goes-through-the-worker-with-a-token.md) in
> part: the MCP tokens, each Plugin's own MCP and `/mcps`; and
> [ADR 0046](./0046-no-plugin-registry-yet-a-user-adds-every-plugin.md) in
> part: `official` is no longer always `false`.

Letting agents outside Connect call Plugins had grown three MCP addresses,
two kinds of key and a screen of its own, and the next step was an OAuth
sign-in, saved access lists and a picker in the Hub. Only Bot needs to call
other Plugins today, so only Bot can.

**One address.** `connect.<zone>/mcp` is the one MCP over every Plugin, and
it takes one kind of key: a Plugin's Credential. A Plugin sees its own tools
there; Bot sees every Plugin's. MCP tokens, `<plugin>-plugin.<zone>/mcp` and
`/mcps` go. `mayCall` does not change.

**Bot is Connect's own.** `official` is now worked out from a Plugin's Source,
never stored as a choice: it is `bot` from `github.com/pkishorez/monorepo`,
or from a folder on the User's own Computer, where its code already runs as
the User. A `bot` from any other repository is a Plugin like any other.

**Each bot's access is Bot's own data.** The User ticks, per bot, which
Plugins it may use and on which Computers. Bot keeps that with the bot and
shows its model only those tools. Cloud trusts Bot with every Plugin and
knows nothing of the choice.

**An action says when to ask.** `confirm: true` on an action marks one a
person should approve first, such as `remove_video`. It reaches an agent as
the standard MCP hint `destructiveHint`; `changes` alone now only means not
read-only. Bot stops at such a call and asks the User, and goes on once
answered. The User may turn the asking off for one Plugin of one bot.

**Reaching the one MCP from a Plugin server.** The CLI gives a Plugin the
Cloud's address, `CONNECT_CLOUD`, and the kit's `Plugin.apps` gives the
address with a fresh Credential each time it is asked.

## Considered Options

- **OAuth for outside agents, one Grant for them and for bots**: put off. It
  is the right way to let Claude in, and can be added later as a second kind
  of caller on the same address. It is not needed for Bot.
- **Access lists in Cloud, picked in an overlay the Hub draws**: rejected
  while Bot is the only caller. It guards Bot's bots from Bot, which is our
  own code, at the cost of a table, a screen and a message protocol.
- **A new field for `confirm` in MCP**: rejected. `destructiveHint` means
  just this, and a Plugin built before `confirm` marked every change with
  it, so Bot asks more than needed for an old Plugin, never less.

## Consequences

- An agent outside Connect, such as Claude, can no longer use a User's apps,
  and a token made before stops working. Its D1 entity stays defined.
- A Plugin whose action loses data should set `confirm`.

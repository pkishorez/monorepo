# Every app is agent-first: a Chat over its own actions, with a Door that holds risky calls

> Replaces [ADR 0051](./0051-only-bot-calls-apps-and-asks-first.md) in
> part: Bot is gone, and a Chat is what calls an app and asks first; and
> [ADR 0043](./0043-access-you-a-plugin-bot.md) in part: a fourth Caller,
> the Chat.

Bot was one more app the User had to open, set up per bot, and point at the
others. The agent belongs inside each app, where the User already is.

**A Chat in every app.** Pressing "+" in any app opens a **Chat**: one
conversation with an agent about that one Plugin. It knows the Plugin's
**Skill** (`skill.md` in its Package), this Computer's **Learnings** for the
Plugin, and the Plugin's own actions as tools. It never sees old Chats or
another Plugin.

**Where it runs, and what it is about.** A Chat runs on the Computer that
owns the chosen model, and is about the Plugin on the Computer the page
shows, its **Target**. Both are fixed for the Chat. The CLI keeps it in
`plugins/<plugin>/agent/chats.db` on the Chat's Computer.

**The Door.** For each Chat the CLI opens an MCP server on `127.0.0.1` with
a secret for that Chat only, and the agent sees nothing else: the Target's
tools, `read_learnings` and `save_learning`. A query or a `safe` mutation
goes straight through. A `warning` or `danger` call is held as an
**Approval**: the Door tells the agent it waits for the User and the turn
ends. The User sees a **Card** and approves or declines. Approve makes
exactly that call, once, with exactly that input, and gives the result to
the agent as its next turn. It is the same for every provider, since the
Door decides, not the provider, and it survives a restart.

**A Chat credential is a new Caller.** The Door reaches the Target through
`connect.<zone>/mcp` with a **Chat credential** Cloud mints into the
forwarded `Start` (and each `Send` and `Respond`): it names the User, the
Chat's Computer, the Plugin and the Target, is signed with the Chat
Computer's Key, and is good for 30 minutes. `mayCall` gains one row:
`Chat(plugin, computer)` may call only that Plugin's MCP, only on that
Computer. When the Target is the Chat's own Computer, the Door may call the
Plugin's server there directly.

**The Hub scopes every call.** A page asks for agents through `HostRpc`'s
`Agent*` calls. The Hub knows which Plugin owns the Frame, so a page can
never start a Chat about another Plugin, and forwards each call to the
chosen Computer's CLI as `ChatsApi`.

## Considered Options

- **Keep Bot, as one app over every app**: rejected. The User had to leave
  the app to ask about it, and Bot needed `reach: 'all'` and its own access
  lists.
- **Let each provider ask, with its own permission prompts**: rejected.
  Each provider asks differently or not at all, and a prompt in a terminal
  on another Computer is no use to the User on a phone.
- **Give the agent a Plugin's Credential**: rejected. It would reach every
  door of that Plugin on every Computer, and live as long as the Plugin.

## Consequences

- An agent outside Connect still cannot use the User's apps.
- A Chat whose Target is offline cannot make its calls; the Chat says so.
- `mayCall` keeps the Bot row while `credentialCaller` still makes one,
  until no Plugin can.

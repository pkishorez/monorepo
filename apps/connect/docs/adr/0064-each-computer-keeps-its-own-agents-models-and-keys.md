# Each Computer keeps its own Agents, Models and Keys

A Chat runs an agent on a Computer, signed in there, with that Computer's
API keys. So that is where the setup lives.

**Agents.** The providers ai-toolkit supports, `claude`, `codex`,
`opencode` and `antigravity`, each found or not on the Computer, with its
version, whether it is signed in, and its models. The User turns each on or
off. Signing in stays in the provider's own CLI for now.

**Models.** One ordered list per Computer of `{ provider, model, effort }`,
picked from the Agents that are on. It is the model picker everywhere. The
top of the first Computer, in the User's order, starts every new Chat; a
Chat may change its model and effort, never its provider or Computer once
it has begun. Nothing else is remembered. An OpenRouter model is OpenCode
with `openrouter/<model>` and the Computer's `openrouter` Key.

**Keys.** API keys such as `openrouter` and `gemini`, behind a `Secrets`
service. They are kept in `secrets.db` beside `ke-connect.db`, readable by
the User only, and never backed up. A Key's value never leaves the
Computer: it is set over `AgentsApi.SetKey` as a Redacted value, and listed
by name and last 4 only. A Plugin gets only the Keys it declares in
`Plugin.define`, as `CONNECT_KEY_<NAME>` in its server's environment.

**Cloud keeps only the order.** Cloud stores no Agent, Model or Key. It
keeps the order of the User's Computers, `Connection.rank`, which picks the
default model. The Hub reads and changes the rest live, over the forward,
through each CLI's `AgentsApi`.

## Considered Options

- **The setup in Cloud, one per User**: rejected. Cloud would hold API keys
  it never needs, and every Computer would have to agree on what it has
  installed.
- **A model per Plugin**: rejected for now. One list is one place to look;
  the chip changes one Chat.
- **Keys in the OS keychain now**: put off. Only `Secrets`' `real/` changes
  when they move.

## Consequences

- A Computer whose CLI is too old for `AgentsApi` shows "Update ke-connect
  on <Computer> to use agents".
- A backup of a Computer restores no Key; the User adds them again.

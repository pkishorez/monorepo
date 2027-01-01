# The story of ai-toolkit

ai-toolkit has one job: let an app drive a coding agent, Claude Code or
OpenCode, and show what it did. Each agent stays true to itself. The app can
still talk to both in one way.

## One question, followed through

An app asks Claude Code to fix a bug, in a folder, and shows the work in a
chat.

1. **The harness runs Claude.** The app makes the Claude Service with
   `makeClaude`. It starts Claude Code, and streams every record Claude
   writes, in Claude's own words.
2. **The Agent puts it in common words.** `makeAgent` wraps that Service.
   It runs the question and gives records every harness shares: `started`,
   `raw`, `text`, `asked`, `ended`. The app stores each as it comes.
3. **Claude asks to edit a file.** The Agent holds the request for the
   person. To say what the request is, it asks Claude's projector. The person
   answers, and the projector turns the answer into Claude's own reply.
4. **The chat draws the work.** The app reads the stored records, the
   projection turns each into one Message, and `view` makes the chat of them.
   The same chat draws Claude and OpenCode.

## The layers

```text
accounts       who the person is signed in as, and an Agent on each
agent          one interface over either harness
projection     records in, Messages and a chat out
harness        each coding agent as its own Service, in its own words
```

A layer uses only the layers below it:

- **harness** uses nothing. Each harness folder shares no code with the
  other, so a change to OpenCode never reaches Claude.
- **projection** reads each harness's records, typed by that harness's
  `contract/`.
- **agent** drives each harness through its Service, and asks the projection
  how to show a request and how to answer it.
- **accounts** picks the harness and the folder for each account, and opens an
  Agent on it.

## Inside each layer

```text
harness/<name>         one Service: claude or opencode
  contract             the Service, its errors, and its types
  shared               the router and live instance that real and fake run
  real                 the Service over the real harness
  fake                 the same Service over recorded Runs
projection
  shared               the record and Message schemas
  projectors           one projector per harness, and `project` over them
  view                 Messages in, a chat out
agent
  contract             the Agent Service, its errors, and its types
  adapters             one per harness: its Service as Steps the Agent runs
accounts
  contract             the Accounts Service, its errors, and its types
  real                 Claude accounts over `claude`, every other over OpenCode
```

The agent's own files run the question: `agent.ts` runs the sessions and joins
the text, `state.ts` holds what is live in each, `interrupted.ts` puts a stored
one at rest, and `make.ts` picks the adapter for the harness it is given.

What a harness must offer is in [docs/contract.md](./contract.md). How the
Agent is designed is in [docs/agent.md](./agent.md).

## The doors

A part uses only the parts below it. Two kinds of part are used from
beside, so each is a door, named in [monoverse.json](../monoverse.json):

- **harness/\*/contract**: the projection reads each harness's records, and
  the Agent drives each harness through its Service. A contract holds only
  the Service, its errors and its types. A restriction keeps one harness
  from importing another, so they still share nothing.
- **projection**: the Agent asks each harness's projector how to show a
  request, and how to turn a reply into the harness's answer. An app also
  projects stored records without an Agent.

There are no exceptions.

## Where a change goes

| A change like this                            | goes here                           |
| --------------------------------------------- | ----------------------------------- |
| Claude Code adds a new kind of record         | `harness/claude/contract`, `shared` |
| A new harness                                 | `harness/<name>`, then an adapter   |
| A Message shows a new part                    | `projection/shared`, each projector |
| The chat links parts another way              | `projection/view`                   |
| OpenCode's tool calls draw better             | `projection/projectors/opencode`    |
| A new way to sign in, or to install Claude    | `accounts/real`                     |
| The Agent joins text differently              | `agent/agent.ts`                    |
| The Agent learns a harness's new way to steer | `agent/adapters`                    |

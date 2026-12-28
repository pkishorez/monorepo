# @kestack/ai-toolkit/projection

From an agent's stored records to a chat ready to draw, the same shape for Claude, Codex, OpenCode and Antigravity.

## Big picture

The [Agent](../agent/README.md) gives records, which an app stores as they came. This subpath reads them, in two pure steps. `project` turns one record into at most one Message, looking at nothing else. `view` links Messages into a chat: text grown from its pieces, tools with their results, questions with their answers, a thread for each subagent, jobs and queued prompts. Any part of a session draws, so an app may load the last page first.

A record's shape is stored forever, so it only grows. A Message is a cache and may change: `PROJECTION`, a number inside `MessageSchema`, goes up when it does, and a device throws its Messages away and reads them again. The tests refuse a change that forgets this; how is in [docs/agent.md](../../docs/agent.md#staying-compatible).

Each harness has a projector, which alone knows how that harness's records and requests read. It imports only types, from that harness's `contract/`. A record it does not know, or cannot read, becomes an `unknown` part, never an error; a question or an end it cannot read stays a plain question or end. Tool output and file contents past 4000 characters are cut and marked `truncated`; `project` the record again with a larger `limit` for all of it.

## Install

See the [top README](../../README.md). Only `effect` is needed: the projectors import nothing from Node or any harness SDK at run time, so a browser may use them.

## Exports

### `@kestack/ai-toolkit/projection`

| Export          | What it does                                                                        |
| --------------- | ----------------------------------------------------------------------------------- |
| `project`       | Turns one stored record, with its id, into at most one Message.                     |
| `view`          | Turns Messages, in order, into a chat to draw.                                      |
| `PROJECTION`    | The version of the Messages, raised when they change.                               |
| `EventSchema`   | The Effect Schema of what `agent.events` gives: a record or a session.              |
| `RecordSchema`  | The Effect Schema of a stored record.                                               |
| `SessionSchema` | The Effect Schema of a session's present state.                                     |
| `MessageSchema` | The Effect Schema of a Message: its id, session, run, time, agent and parts.        |
| `ReplySchema`   | The Effect Schema of a person's reply: choices and typed words per item, or `null`. |
| `ChatSchema`    | The Effect Schema of the chat `view` gives.                                         |
| `claude`        | Claude Code's projector: `raw`, `steered`, `ended`, `question` and `answer`.        |
| `codex`         | Codex's projector, with the same functions.                                         |
| `opencode`      | OpenCode's projector, with the same functions.                                      |
| `antigravity`   | Antigravity's projector, with the same functions.                                   |

## Usage

### Draw a chat

```ts
import { project, view } from '@kestack/ai-toolkit/projection';

const messages = rows.flatMap(
  ({ id, record }) => project({ id, record }) ?? [],
);
const chat = view(messages);

for (const item of chat.items)
  if (item.type === 'text') drawText(item.text);
  else if (item.type === 'tool') drawTool(item.tool, item.status, item.result);
  else if (item.type === 'question') drawQuestion(item.question, item.status);
```

- `chat.agents[item.agent]` is the thread of the subagent a tool started, with its own `items`.
- `chat.jobs` are background commands and subagents, `chat.queued` the prompts that wait.
- An `end` item has `fork` where the harness can fork: give it to `agent.fork` as `at`.
- Call `view` again when a Message comes; it keeps nothing between calls.

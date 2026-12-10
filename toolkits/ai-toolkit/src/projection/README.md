# @kestack/ai-toolkit/projection

The Messages a UI draws from a harness's records, one Message schema for every harness, and one projector per harness that makes them a page at a time.

## Big picture

A Coding Harness gives its records in its own words (see the [harness contract](../../docs/contract.md)); a Plugin keeps them as they came and projects them on read. This subpath is that projection: `MessageSchema`, the same for Claude, Codex and Antigravity, read by server and UI alike, and a `Projector` per harness, which reads that harness's `Out` elements (`Record`, `Requested`, `Steered`, `Ended`; `Started` and `Queued` project to nothing). It lives outside the harness folders, which still share nothing; its projectors import only each harness's `contract/` types.

The page contract: `project(entries, { session })` takes a page of stored records, each `{ id, at, record }`, oldest first, and needs nothing else. `session` is the native id of the Session the records came from (a Codex record on another thread is a sub-agent's). Each record makes at most one Message with the record's id; one that says nothing to a person makes none. What links records is an id the parts carry, matched when drawing, never state carried between pages:

- A `result` names its `call`; a later result may complete its call's view (`agent`, `files`).
- A sub-agent's Messages carry `agent`; the call that started it has the same id in its `agent` field, or its result does (Codex learns the thread only when the spawn ends).
- A `question` names its `request` (answer it with `answer` and the harness's `respond`) and the `call` it is about. It is open while that request is in the harness's `Live.requests`.
- Streamed text: a `chunk` joins the chunk before it of the same agent, channel and `stream`; a whole `text` or `reasoning` drops the chunks it repeats. `project` does both inside a page; `join` does them across a page edge. Claude's and Codex's chunks are repeated whole later (`isDelta` says which records those are, so a Plugin may keep them only while a Run streams); Antigravity's chunks are its only text.

Stored Agent entries project one at a time through `agent.project`: each entry makes at most one Message, under the id the store gave it, and no later entry changes it. Text there comes only from `Text` entries (a `chunk` with its `stream` block and `offset`); a whole record's text is left out, since its batches already said it. `Answered` and `Expired` entries close a question, as `answered` and `expired` parts. An entry this version does not know is an `unknown` part holding it.

A call is older than its result, its sub-agent's work and its question, so when pages load from the end backwards, anything a loaded Message points to is loaded too. The main agent's own prompt is not projected (the Plugin shows its own record of it, as a `prompt` part); a steer is, from `Steered`, where the agent took it. No projector makes an `aside` part: it is for a Plugin's own record of a side question and its answer, asked of a throwaway fork the agent never sees. Tool output and file contents past `limit` characters (4000 by default) are cut and marked `truncated`; project the one record again with a larger `limit` for the whole of it.

## Install

See the [top README](../../README.md). Only `effect` is needed: the projectors import nothing from Node or any harness SDK at run time, so a browser may use them.

## Exports

### `@kestack/ai-toolkit/projection`

| Export             | What it does                                                                                         |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| `claude`           | The projector of Claude Code's records.                                                              |
| `codex`            | The projector of Codex's records.                                                                    |
| `antigravity`      | The projector of Antigravity's records.                                                              |
| `opencode`         | The projector of OpenCode's records.                                                                 |
| `agent.project`    | Projects one stored Agent entry to at most one Message that never changes, for any harness.          |
| `claude.one`       | Projects one record, as every projector's `one` does; `agent.project` uses it.                       |
| `claude.question`  | The question part a person answers for a harness request.                                            |
| `claude.project`   | Projects a page of records to Messages, as every projector's `project` does.                         |
| `claude.answer`    | Turns a person's `Reply` to a question into the harness's own answer for `respond`.                  |
| `claude.requestId` | The id a question part names for a harness request, to find it in `Live.requests`.                   |
| `claude.isDelta`   | Whether a record is a streamed piece of text that a later record repeats whole.                      |
| `join`             | Joins streamed chunks and drops the ones a whole block repeats, across the edge of two pages.        |
| `MessageSchema`    | The Effect Schema of a Message: its id, time, sub-agent, role and parts.                             |
| `ReplySchema`      | The Effect Schema of a person's answer to a question: choices and typed words per item, or declined. |

## Usage

### Project a page and answer a question

From `tests/codex.test.ts`: a Run on the fake Codex, its records projected, its approval answered through the projector.

```ts
import { Codex } from '@kestack/ai-toolkit/harness/codex';
import { codex } from '@kestack/ai-toolkit/projection';

const program = Effect.gen(function* () {
  const service = yield* Codex;
  let id = '';
  const outs = yield* service.create({ turn: turn('approval') }).pipe(
    Stream.tap((out) => {
      if (out._tag === 'Started') id = out.id;
      if (out._tag !== 'Requested') return Effect.void;
      const answer = codex.answer(out.request, {
        decision: { choices: ['accept'] },
      });
      return answer === undefined
        ? Effect.void
        : service.respond(id, out.request.id, answer);
    }),
    Stream.runCollect,
  );
  const entries = [...outs].map((record, index) => ({
    id: `r${index}`,
    at: index,
    record,
  }));
  return codex.project(entries, { session: id });
});
```

- The page reads: the reply text, a `command` tool, an `approval` question naming that tool, its `result`, the context used, and the `end`.
- A UI shows the question's `items` as choices (plus free words where `other` is set) and sends back a `Reply`; the server turns it into the native answer with `answer`.

### Load an older page

```ts
const older = claude.project(olderEntries, { session });
const messages = join([...older, ...loaded]);
```

- `join` only changes Messages at the joint: a reply cut by the page edge becomes one Message again, under the older one's id.

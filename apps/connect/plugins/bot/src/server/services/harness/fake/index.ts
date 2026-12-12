import { type Cause, Deferred, Effect, Layer, Queue, Stream } from 'effect';
import type { Called, Tool } from '../../upstream/contract/index.ts';
import {
  type Entry,
  type Turn,
  Harness,
  HarnessFailed,
  type HarnessStatus,
  type Request,
} from '../contract/index.ts';

const COMPUTER = 'computer';

type Event = Entry['event'];

interface Step {
  readonly tool: Tool;
  readonly args: Readonly<Record<string, unknown>> | null;
}

interface Waiting {
  readonly answer: Deferred.Deferred<{
    readonly allow: boolean;
    readonly message: string;
  }>;
}

const EXPLICIT = /([a-z][a-z0-9-]*__[a-z][a-z0-9_]*)\(([^)]*)\)/g;

const stem = (word: string) => word.toLowerCase().replace(/s$/, '');

const wordsOf = (text: string) =>
  new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
      .map(stem),
  );

const parsed = (json: string) => {
  try {
    const value: unknown = JSON.parse(json === '' ? '{}' : json);
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

const SAYS = /Then the person says:\n<person>\n([\s\S]*)\n<\/person>/;

const askedIn = (prompt: string) => {
  if (!prompt.includes('\nThe person ')) return prompt;
  return (SAYS.exec(prompt)?.[1] ?? '')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
};

export const planOf = (
  text: string,
  tools: ReadonlyArray<Tool>,
): ReadonlyArray<Step> => {
  const explicit = [...text.matchAll(EXPLICIT)].flatMap(([, name, json]) => {
    const tool = tools.find((each) => each.name === name);
    return tool === undefined ? [] : [{ tool, args: parsed(json ?? '') }];
  });
  if (explicit.length > 0) return explicit;
  const words = wordsOf(text);
  const named = tools.filter((tool) => {
    const action = tool.name.split('__')[1] ?? '';
    const parts = action.split('_').map(stem);
    return parts.length > 1 && parts.every((part) => words.has(part));
  });
  const reads = named.filter((tool) => tool.annotations?.readOnlyHint === true);
  const writes = named.filter(
    (tool) => tool.annotations?.readOnlyHint !== true,
  );
  const listing =
    writes.length > 0 && reads.length === 0
      ? tools.filter(
          (tool) =>
            tool.annotations?.readOnlyHint === true &&
            tool.name.split('__')[0] === writes[0]!.name.split('__')[0],
        )
      : [];
  return [...listing, ...reads, ...writes].map((tool) => ({
    tool,
    args: null,
  }));
};

const requiredOf = (tool: Tool): ReadonlyArray<string> => {
  const required = tool.inputSchema['required'];
  return Array.isArray(required)
    ? required.filter((key): key is string => typeof key === 'string')
    : [];
};

const firstWith = (value: unknown, key: string): unknown => {
  if (Array.isArray(value)) {
    for (const each of value) {
      const found = firstWith(each, key);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  if (key in record && typeof record[key] !== 'object') return record[key];
  for (const each of Object.values(record)) {
    const found = firstWith(each, key);
    if (found !== undefined) return found;
  }
  return undefined;
};

const quoted = (text: string) => /"([^"]+)"|“([^”]+)”/.exec(text);

const namedIn = (value: unknown, words: string, key: string): unknown => {
  if (Array.isArray(value)) {
    for (const each of value) {
      const found = namedIn(each, words, key);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (typeof value !== 'object' || value === null) return undefined;
  const record = value as Record<string, unknown>;
  const named = Object.values(record).some(
    (field) =>
      typeof field === 'string' && field.toLowerCase() === words.toLowerCase(),
  );
  if (named && key in record) return record[key];
  for (const each of Object.values(record)) {
    const found = namedIn(each, words, key);
    if (found !== undefined) return found;
  }
  return undefined;
};

const argsFor = (
  step: Step,
  text: string,
  last: unknown,
): Readonly<Record<string, unknown>> => {
  if (step.args !== null) return step.args;
  const args: Record<string, unknown> = {};
  for (const key of requiredOf(step.tool)) {
    if (key === COMPUTER) continue;
    const words = quoted(text);
    const said = words?.[1] ?? words?.[2];
    const named = said === undefined ? undefined : namedIn(last, said, key);
    args[key] = named ?? said ?? firstWith(last, key) ?? text.slice(0, 80);
  }
  return args;
};

const textOf = (called: Called) =>
  called.content.map((part) => part.text ?? '').join('\n');

const sayOf = (name: string) => {
  const words = (name.split('__')[1] ?? name).replaceAll('_', ' ');
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`;
};

const done = (
  calls: ReadonlyArray<{ readonly name: string; readonly ok: boolean }>,
) => {
  if (calls.length === 0)
    return 'All done. I had nothing to call for this one.';
  const lines = calls.map(
    ({ name, ok }) => `- ${sayOf(name)}${ok ? '' : ' (not done)'}`,
  );
  return `All done. Here is what I did:\n${lines.join('\n')}`;
};

export const STATUS: HarnessStatus = {
  state: 'ready',
  version: '2.1.0 (fake)',
  account: 'ada@example.com',
  problem: null,
  models: [
    { id: 'default', name: 'Default (recommended)' },
    { id: 'opus', name: 'Opus' },
    { id: 'sonnet', name: 'Sonnet' },
    { id: 'haiku', name: 'Haiku' },
  ],
};

const WAITING = 'Waiting for the person';

const waitingFor = (name: string) =>
  `I asked you first before I ${name.split('__')[1]?.replaceAll('_', ' ') ?? name}. I'll carry on once you answer.`;

const NOT_READY = 'Claude Code isn’t ready on this Computer.';

export const fakeHarness = (
  status: Effect.Effect<HarnessStatus> = Effect.succeed(STATUS),
  held: Stream.Stream<boolean> = Stream.make(false),
) =>
  Layer.effect(
    Harness,
    Effect.sync(() => {
      const waiting = new Map<string, Waiting>();
      const stopped = new Set<string>();
      const stops = new Map<string, Deferred.Deferred<void>>();
      const play = (
        turn: Turn,
        session: string,
        out: Queue.Queue<Entry, HarnessFailed | Cause.Done>,
      ) =>
        Effect.gen(function* () {
          let at = Date.now();
          const emit = (event: Event) =>
            Queue.offer(out, {
              v: 1,
              harness: 'claude',
              session,
              at: at++,
              event,
            });
          stopped.delete(session);
          const stop = yield* Deferred.make<void>();
          stops.set(session, stop);
          yield* emit({ _tag: 'Started', session });
          yield* emit({ _tag: 'Prompted', prompt: turn.prompt, images: [] });
          const tools = yield* turn.gate.tools;
          const asked = askedIn(turn.prompt);
          const text = `${turn.system}\n${asked}`;
          const plan =
            planOf(asked, tools).length > 0
              ? planOf(asked, tools)
              : turn.prompt === asked
                ? planOf(text, tools)
                : [];
          const calls: Array<{ readonly name: string; readonly ok: boolean }> =
            [];
          let last: unknown = null;
          let pausedAt: string | null = null;
          for (const step of plan) {
            if (stopped.has(session)) break;
            const args = argsFor(step, turn.prompt, last);
            const call = crypto.randomUUID();
            const name = `${Harness.PREFIX}${step.tool.name}`;
            yield* emit({
              _tag: 'Record',
              record: {
                type: 'assistant',
                session_id: session,
                parent_tool_use_id: null,
                message: {
                  id: `msg-${call}`,
                  role: 'assistant',
                  content: [{ type: 'tool_use', id: call, name, input: args }],
                },
              },
            });
            const id = crypto.randomUUID();
            const request: Request = {
              id,
              kind: 'approval',
              title: `Allow ${step.tool.name}?`,
              call,
              items: [],
              native: {
                toolName: name,
                input: args,
                options: { requestId: id, toolUseID: call },
              },
            };
            const answer = yield* Deferred.make<{
              readonly allow: boolean;
              readonly message: string;
            }>();
            waiting.set(id, { answer });
            yield* emit({ _tag: 'Requested', request });
            const given = yield* Deferred.await(answer);
            waiting.delete(id);
            yield* emit({
              _tag: 'Answered',
              request: id,
              reply: {
                decision: {
                  choices: [given.allow ? 'allow' : 'deny'],
                  text: given.message,
                },
              },
            });
            const called: Called = given.allow
              ? yield* turn.gate.call(step.tool.name, args)
              : {
                  content: [{ type: 'text', text: given.message }],
                  isError: true,
                };
            if (called.isError !== true)
              last = called.structuredContent ?? textOf(called);
            calls.push({ name: step.tool.name, ok: called.isError !== true });
            if (!given.allow && given.message.startsWith(WAITING)) {
              pausedAt = step.tool.name;
            }
            yield* emit({
              _tag: 'Record',
              record: {
                type: 'user',
                session_id: session,
                parent_tool_use_id: null,
                message: {
                  role: 'user',
                  content: [
                    {
                      type: 'tool_result',
                      tool_use_id: call,
                      content: textOf(called),
                      is_error: called.isError === true,
                    },
                  ],
                },
              },
            });
            if (pausedAt !== null) break;
          }
          if (!stopped.has(session))
            yield* Effect.raceFirst(
              Stream.runHead(Stream.filter(held, (now) => !now)),
              Deferred.await(stop),
            );
          stops.delete(session);
          const cancelled = stopped.has(session);
          const reply = cancelled
            ? ''
            : pausedAt !== null
              ? waitingFor(pausedAt)
              : done(calls);
          if (reply !== '')
            yield* emit({
              _tag: 'Text',
              block: `fake:${crypto.randomUUID()}`,
              channel: 'text',
              agent: null,
              offset: 0,
              text: reply,
            });
          yield* emit({
            _tag: 'Ended',
            status: cancelled ? 'cancelled' : 'completed',
            text: reply,
            native: { status: cancelled ? 'cancelled' : 'completed' },
          });
          yield* Queue.end(out);
        });
      return Harness.of({
        status,
        run: (turn) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const now = yield* status;
              if (now.state !== 'ready')
                return Stream.fail(
                  new HarnessFailed({ why: now.problem ?? NOT_READY }),
                );
              const out = yield* Queue.unbounded<
                Entry,
                HarnessFailed | Cause.Done
              >();
              const session = turn.native ?? crypto.randomUUID();
              yield* Effect.forkScoped(play(turn, session, out));
              return Stream.fromQueue(out);
            }),
          ),
        respond: (_, request, allow, message) =>
          Effect.suspend(() => {
            const found = waiting.get(request.id);
            return found === undefined
              ? Effect.void
              : Effect.asVoid(
                  Deferred.succeed(found.answer, { allow, message }),
                );
          }),
        cancel: (native) =>
          Effect.sync(() => {
            stopped.add(native);
            const stop = stops.get(native);
            if (stop !== undefined) Deferred.doneUnsafe(stop, Effect.void);
            for (const [, each] of waiting)
              Deferred.doneUnsafe(
                each.answer,
                Effect.succeed({ allow: false, message: 'Stopped.' }),
              );
          }),
      });
    }),
  );

import type { SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import { describe, expect, it } from '@effect/vitest';
import { Deferred, Effect, Fiber, Layer, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import type {
  ClaudeOptions,
  ClaudeService,
} from '../../harness/claude/contract/index.js';
import {
  makeClaude,
  recordings as claudeRecordings,
} from '../../harness/claude/fake/index.js';
import type {
  Recording,
  RecordingEntry,
} from '../../harness/claude/fake/index.js';
import {
  Agent,
  makeAgent,
  type Entry,
  type Event,
  type RunInput,
} from '../index.ts';

const cwd = '/tmp/agent-fake';

const recording = (name: string): Recording => {
  const found = claudeRecordings.find((one) => one.name === name);
  if (found === undefined) throw new Error(`No recording ${name}`);
  return found;
};

const MESSAGE = 'msg_stream';

const streamEvent = (event: object): RecordingEntry => ({
  message: {
    type: 'stream_event',
    event,
    parent_tool_use_id: null,
    uuid: crypto.randomUUID(),
    session_id: 'recorded',
  } as unknown as SDKMessage,
});

const streamed = (
  name: string,
  deltas: ReadonlyArray<string>,
  whole: string,
  waits: Readonly<Record<number, number>> = {},
): Recording => {
  const base = recording('create');
  return {
    name,
    entries: base.entries.flatMap((entry): ReadonlyArray<RecordingEntry> => {
      if (!('message' in entry) || entry.message.type !== 'assistant')
        return [entry];
      const assistant = entry.message;
      return [
        streamEvent({
          type: 'message_start',
          message: { ...assistant.message, id: MESSAGE, content: [] },
        }),
        ...deltas.flatMap((text, index): ReadonlyArray<RecordingEntry> => [
          ...(waits[index] === undefined ? [] : [{ wait: waits[index] }]),
          streamEvent({
            type: 'content_block_delta',
            index: 0,
            delta: { type: 'text_delta', text },
          }),
        ]),
        {
          message: {
            ...assistant,
            message: {
              ...assistant.message,
              id: MESSAGE,
              content: [{ type: 'text', text: whole, citations: null }],
            },
          },
        },
      ];
    }),
  };
};

const recordings: ReadonlyArray<Recording> = [
  ...claudeRecordings,
  streamed('streamed', ['ap', 'ple'], 'apple'),
  streamed(
    'many',
    ['one two ', 'three four ', 'five six ', 'seven'],
    'one two three four five six seven',
  ),
  streamed('drift', ['ab'], 'apple'),
  streamed('slow', ['first ', 'second'], 'first second', { 1: 300 }),
];

const agent = Effect.provide(
  Layer.effect(Agent, Effect.flatMap(makeClaude({ recordings }), makeAgent)),
);

const input = (
  prompt: string,
  extra: Partial<RunInput<'claude'>> = {},
): RunInput<'claude'> => ({
  cwd,
  prompt,
  ...extra,
});

const collect = <E>(stream: Stream.Stream<Entry, E>) =>
  Effect.map(Stream.runCollect(stream), (entries) => [...entries]);

const events = (entries: ReadonlyArray<Entry>): ReadonlyArray<Event> =>
  entries.map((entry) => entry.event);

const tags = (entries: ReadonlyArray<Entry>) =>
  events(entries)
    .map((event) => event._tag)
    .filter((tag) => tag !== 'Record');

const texts = (entries: ReadonlyArray<Entry>) =>
  events(entries).flatMap((event) =>
    event._tag === 'Text' ? [{ offset: event.offset, text: event.text }] : [],
  );

const ended = (entries: ReadonlyArray<Entry>) => {
  const last = entries.at(-1)?.event;
  if (last?._tag !== 'Ended') throw new Error('No Ended last');
  return last;
};

const records = (entries: ReadonlyArray<Entry>) =>
  events(entries).flatMap((event) =>
    event._tag === 'Record' ? [event.record as SDKMessage] : [],
  );

describe('the Agent over the fake Claude', () => {
  it.effect('a Run is Started, Prompted, its Text, then Ended', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(service.run(input('create')));
      expect(tags(entries)).toEqual(['Started', 'Prompted', 'Text', 'Ended']);
      expect(entries.every((entry) => entry.v === 1)).toBe(true);
      expect(entries.every((entry) => entry.harness === 'claude')).toBe(true);
      const session = entries[0]?.session;
      expect(entries.every((entry) => entry.session === session)).toBe(true);
      expect(texts(entries)).toEqual([{ offset: 0, text: 'apple' }]);
      expect(ended(entries).status).toBe('completed');
      expect(ended(entries).text).toBe('apple');
    }).pipe(agent),
  );

  it.effect('the text of a whole record comes before the record', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(service.run(input('create')));
      const kinds = events(entries).map((event) =>
        event._tag === 'Record'
          ? `Record:${(event.record as SDKMessage).type}`
          : event._tag,
      );
      expect(kinds.indexOf('Text')).toBeLessThan(
        kinds.indexOf('Record:assistant'),
      );
    }).pipe(agent),
  );

  it.effect('streamed pieces are one batch, never stored as records', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(service.run(input('streamed')));
      expect(texts(entries)).toEqual([{ offset: 0, text: 'apple' }]);
      expect(
        records(entries).some((record) => record.type === 'stream_event'),
      ).toBe(false);
      expect(ended(entries).text).toBe('apple');
    }).pipe(agent),
  );

  it.effect('a batch goes out when its words are reached', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('many', { stream: { words: 4, every: '1 minute' } })),
      );
      const batches = texts(entries);
      expect(batches).toEqual([
        { offset: 0, text: 'one two three four ' },
        { offset: 19, text: 'five six seven' },
      ]);
      expect(batches.map((batch) => batch.text).join('')).toBe(
        'one two three four five six seven',
      );
    }).pipe(agent),
  );

  it.live('a batch goes out when its time is up', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('slow', { stream: { words: 100, every: 50 } })),
      );
      expect(texts(entries)).toEqual([
        { offset: 0, text: 'first ' },
        { offset: 6, text: 'second' },
      ]);
    }).pipe(agent),
  );

  it.effect('raw keeps every piece as a record and adds no Text', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('streamed', { stream: 'raw' })),
      );
      expect(texts(entries)).toEqual([]);
      expect(
        records(entries).filter((record) => record.type === 'stream_event'),
      ).toHaveLength(3);
      expect(ended(entries).text).toBe('apple');
    }).pipe(agent),
  );

  it.effect('a whole text that does not start with its batches drifts', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(service.run(input('drift')));
      expect(tags(entries)).toContain('Drift');
      expect(texts(entries)).toEqual([{ offset: 0, text: 'ab' }]);
    }).pipe(agent),
  );

  it.effect('a permission waits for respond, then is Answered', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('permission')).pipe(
          Stream.tap((entry) =>
            entry.event._tag === 'Requested'
              ? service.respond(entry.session, entry.event.request.id, {
                  decision: { choices: ['allow'] },
                })
              : Effect.void,
          ),
        ),
      );
      const requested = events(entries).find(
        (event) => event._tag === 'Requested',
      );
      expect(requested?._tag === 'Requested' && requested.request.kind).toBe(
        'approval',
      );
      expect(tags(entries)).toContain('Answered');
      expect(tags(entries)).not.toContain('Expired');
      expect(ended(entries).status).toBe('completed');
    }).pipe(agent),
  );

  it.effect('an MCP elicitation is a question answered in its own words', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('elicitation')).pipe(
          Stream.tap((entry) =>
            entry.event._tag === 'Requested'
              ? service.respond(entry.session, entry.event.request.id, {
                  colour: { choices: ['blue'] },
                })
              : Effect.void,
          ),
        ),
      );
      const requested = events(entries).find(
        (event) => event._tag === 'Requested',
      );
      if (requested?._tag !== 'Requested') throw new Error('No request');
      expect(requested.request.kind).toBe('question');
      expect(requested.request.items[0]?.choices.map((one) => one.id)).toEqual([
        'red',
        'blue',
      ]);
      expect(tags(entries)).toContain('Answered');
      expect(ended(entries).status).toBe('completed');
    }).pipe(agent),
  );

  it.effect('a request still open when the Run is cancelled is Expired', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const fiber = yield* collect(
        service
          .run(input('permission'))
          .pipe(
            Stream.tap((entry) =>
              entry.event._tag === 'Requested'
                ? service.cancel(entry.session)
                : Effect.void,
            ),
          ),
      ).pipe(Effect.forkChild);
      const entries = yield* Fiber.join(fiber);
      const order = tags(entries);
      expect(order.indexOf('Expired')).toBeLessThan(order.indexOf('Ended'));
      expect(order).not.toContain('Answered');
    }).pipe(agent),
  );

  it.effect('ask answers every request through onRequest', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const asked: Array<string> = [];
      const answer = yield* service.ask({
        ...input('permission'),
        onRequest: (request) =>
          Effect.sync(() => {
            asked.push(request.title);
            return { decision: { choices: ['allow'] } };
          }),
      });
      expect(asked).toHaveLength(1);
      expect(answer.status).toBe('completed');
      expect(answer.text).not.toBe('');
    }).pipe(agent),
  );

  it.effect('watch shows the open requests of a live session', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const seen: Array<number> = [];
      yield* collect(
        service.run(input('permission')).pipe(
          Stream.tap((entry) =>
            entry.event._tag === 'Requested'
              ? service.watch(entry.session).pipe(
                  Stream.take(1),
                  Stream.runForEach((live) =>
                    Effect.sync(() => seen.push(live.requests.length)),
                  ),
                  Effect.andThen(
                    service.respond(entry.session, entry.event.request.id, {
                      decision: { choices: ['allow'] },
                    }),
                  ),
                )
              : Effect.void,
          ),
        ),
      );
      expect(seen).toEqual([1]);
    }).pipe(agent),
  );

  it.effect('respond to a request it does not hold fails NoRequest', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('permission')).pipe(
          Stream.tap((entry) =>
            entry.event._tag === 'Requested'
              ? service
                  .respond(entry.session, 'missing', {
                    decision: { choices: ['allow'] },
                  })
                  .pipe(
                    Effect.flip,
                    Effect.tap((error) =>
                      Effect.sync(() => expect(error._tag).toBe('NoRequest')),
                    ),
                    Effect.andThen(
                      service.respond(entry.session, entry.event.request.id, {
                        decision: { choices: ['allow'] },
                      }),
                    ),
                  )
              : Effect.void,
          ),
        ),
      );
      expect(ended(entries).status).toBe('completed');
    }).pipe(agent),
  );

  it.effect('respond or cancel on a session that is not live fails', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const responded = yield* service
        .respond('nobody', 'request', { decision: { choices: ['allow'] } })
        .pipe(Effect.flip);
      expect(responded).toMatchObject({ _tag: 'NoSession', session: 'nobody' });
      const cancelled = yield* service.cancel('nobody').pipe(Effect.flip);
      expect(cancelled).toMatchObject({ _tag: 'NoSession', session: 'nobody' });
    }).pipe(agent),
  );

  it.effect('the Agent names its harness and what it can do', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      expect(service.harness).toBe('claude');
      expect(service.capabilities.elicitation).toBe(true);
    }).pipe(agent),
  );

  it.effect('status shows Claude installed with its models', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const status = yield* service.status;
      expect(status).toMatchObject({
        installed: true,
        signedIn: true,
        account: 'user@example.com',
        plan: 'max',
      });
      if (!status.installed) return;
      expect(status.models.length).toBeGreaterThan(0);
      expect(status.models.filter((model) => model.default)).toHaveLength(1);
    }).pipe(agent),
  );

  it.effect('an Agent made straight from a harness needs no layer', () =>
    Effect.gen(function* () {
      const service = yield* makeAgent(yield* makeClaude());
      const answer = yield* service.ask({
        cwd,
        prompt: 'create',
        onRequest: () => Effect.succeed({}),
      });
      expect(answer).toMatchObject({ status: 'completed', text: 'apple' });
    }).pipe(Effect.scoped),
  );

  it.effect('an interrupted ask stops the agent', () =>
    Effect.gen(function* () {
      const claude = yield* makeClaude({ recordings });
      const service = yield* makeAgent(claude);
      const asked = yield* Deferred.make<void>();
      const asking = yield* service
        .ask({
          ...input('permission'),
          onRequest: () =>
            Deferred.succeed(asked, undefined).pipe(
              Effect.andThen(Effect.never),
            ),
        })
        .pipe(Effect.forkChild);
      yield* Deferred.await(asked);
      yield* Fiber.interrupt(asking);
      while ((yield* claude.live)[0]?.status !== 'ready')
        yield* Effect.yieldNow;
      expect((yield* claude.live)[0]?.requests).toEqual([]);
    }).pipe(Effect.scoped),
  );

  it.effect('an ask interrupted at its start leaves nothing running', () =>
    Effect.gen(function* () {
      const claude = yield* makeClaude({ recordings });
      const starting = yield* Deferred.make<void>();
      const slow: ClaudeService = {
        ...claude,
        run: (given) =>
          Stream.unwrap(
            Deferred.succeed(starting, undefined).pipe(
              Effect.andThen(Effect.sleep('1 second')),
              Effect.as(claude.run(given)),
            ),
          ),
      };
      const service = yield* makeAgent(slow);
      const asking = yield* service
        .ask({ ...input('permission'), onRequest: () => Effect.never })
        .pipe(Effect.forkChild);
      yield* Deferred.await(starting);
      yield* Fiber.interrupt(asking);
      yield* TestClock.adjust('1 second');
      while ((yield* claude.live)[0]?.status !== 'ready')
        yield* TestClock.adjust('10 seconds');
    }).pipe(Effect.scoped),
  );

  it.effect('native adds to setup, and wins by name', () =>
    Effect.gen(function* () {
      const claude = yield* makeClaude({ recordings });
      const options: Array<ClaudeOptions | undefined> = [];
      const watched: ClaudeService = {
        ...claude,
        run: (given) => {
          options.push(given.options);
          return claude.run(given);
        },
      };
      const service = yield* makeAgent(watched);
      yield* collect(
        service.run(
          input('create', {
            setup: {
              skills: ['/skills/root'],
              mcp: { kept: { command: 'kept' }, both: { command: 'setup' } },
            },
            native: {
              plugins: [{ type: 'local', path: '/native' }],
              mcpServers: { both: { command: 'native' } },
            },
          }),
        ),
      );
      expect(options[0]?.plugins?.map((plugin) => plugin.path)).toEqual([
        '/skills/root',
        '/native',
      ]);
      expect(options[0]?.mcpServers).toEqual({
        kept: { type: 'stdio', command: 'kept' },
        both: { command: 'native' },
      });
    }).pipe(Effect.scoped),
  );
});

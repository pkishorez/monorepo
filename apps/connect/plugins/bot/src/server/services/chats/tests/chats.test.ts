import { Context, Effect, Fiber, Layer, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Entity } from '@kestack/std-toolkit/core';
import type { StdTableService } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { type Message, WEB_ON, type WebTools } from '../../../../plugin.ts';
import { botTable } from '../../../db/index.ts';
import { forever } from '../../../tests/world.ts';
import { Agent, AgentFailed } from '../../agent/contract/index.ts';
import { AgentFake } from '../../agent/fake/index.ts';
import { followMcps } from '../../mcps/real/index.ts';
import type { ChatsService as Chats } from '../contract/index.ts';
import { openChats, titleOf } from '../real/index.ts';

type Table = StdTableService<'bot'>;

const NO_WEB = { search: false, fetch: false };

const failingAgent = Layer.succeed(
  Agent,
  Agent.of({
    run: () =>
      Stream.fail(new AgentFailed({ problem: 'Claude Code is not installed' })),
    cancel: () => Effect.void,
  }),
);

const opened = (agent: Layer.Layer<Agent>) =>
  Effect.gen(function* () {
    const mcps = yield* followMcps(forever(), 'bot');
    const reply = Context.get(yield* Layer.build(agent), Agent);
    return yield* openChats(reply, mcps);
  });

const run = <A, E>(
  test: (chats: Chats) => Effect.Effect<A, E, Table>,
  agent: Layer.Layer<Agent> = AgentFake,
  before: Effect.Effect<unknown, unknown, Table> = Effect.void,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      yield* before;
      return yield* test(yield* opened(agent));
    }).pipe(
      Effect.provide(Memory.bind(botTable).layer),
      Effect.scoped,
    ) as Effect.Effect<A, E>,
  );

const settled = (chats: Chats, chat: string) =>
  chats.messages(chat, null).pipe(
    Stream.scan(
      () => new Map<string, Entity<Message>>(),
      (seen, batch) =>
        new Map([...seen, ...batch.map((m) => [m.value.id, m] as const)]),
    ),
    Stream.takeUntil((seen) =>
      [...seen.values()].some(
        ({ value }) =>
          value.role === 'assistant' && value.state !== 'streaming',
      ),
    ),
    Stream.runLast,
    Effect.map((last) =>
      [...Option.getOrThrow(last).values()]
        .map(({ value }) => value)
        .sort((a, b) => a.createdAt - b.createdAt),
    ),
  );

const firstChats = (chats: Chats) =>
  Effect.map(
    Stream.runCollect(Stream.take(chats.chats(null), 1)),
    ([first]) => first!,
  );

describe('Chats', () => {
  it('answers with every Chat changed after the cursor, an empty batch when none, then each change', () =>
    run((chats) =>
      Effect.gen(function* () {
        yield* chats.create('one', [], WEB_ON);
        yield* chats.create('two', [], WEB_ON);
        const [first] = yield* Stream.runCollect(
          Stream.take(chats.chats(null), 1),
        );
        expect(first!.map(({ value }) => value.id)).toEqual(['one', 'two']);
        expect(first!.map(({ value }) => value.title)).toEqual([
          'New chat',
          'New chat',
        ]);
        const newest = first!.at(-1)!;
        const later = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(chats.chats(newest), 3)),
        );
        yield* Effect.sleep('10 millis');
        yield* chats.create('three', [], WEB_ON);
        yield* chats.setMcps('one', [
          { computer: 'ada', plugin: 'todos', instance: 'default' },
        ]);
        const batches = yield* Fiber.join(later);
        expect(
          batches.map((batch) => batch.map(({ value }) => value.id)),
        ).toEqual([[], ['three'], ['one']]);
        expect(batches[2]![0]!.value.mcps).toEqual([
          { computer: 'ada', plugin: 'todos', instance: 'default' },
        ]);
      }),
    ));

  it('makes a Chat once for its id', () =>
    run((chats) =>
      Effect.gen(function* () {
        const made = yield* chats.create('one', [], WEB_ON);
        const again = yield* chats.create(
          'one',
          [{ computer: 'ada', plugin: 'todos', instance: 'default' }],
          WEB_ON,
        );
        expect(again).toEqual(made);
        expect(made.value.state).toBe('idle');
      }),
    ));

  it('writes the user Message, streams the reply to done, and titles the Chat from the first one', () =>
    run((chats) =>
      Effect.gen(function* () {
        yield* chats.create('one', [], NO_WEB);
        const sent = yield* chats.send('one', 'm1', 'Hello there\nsecond line');
        expect(sent.value).toMatchObject({
          role: 'user',
          state: 'done',
          parts: [{ _tag: 'Text', text: 'Hello there\nsecond line' }],
        });
        const [running] = yield* Stream.runCollect(
          Stream.take(chats.chats(null), 1),
        );
        expect(running![0]!.value).toMatchObject({
          state: 'running',
          title: 'Hello there',
        });
        const streamed = yield* Stream.runCollect(
          chats.messages('one', null).pipe(
            Stream.flattenIterable,
            Stream.filter(({ value }) => value.role === 'assistant'),
            Stream.takeUntil(({ value }) => value.state !== 'streaming'),
          ),
        );
        expect(streamed.length).toBeGreaterThan(2);
        expect(streamed[0]!.value.state).toBe('streaming');
        const done = streamed.at(-1)!.value;
        expect(done.state).toBe('done');
        expect(done.parts).toEqual([
          {
            _tag: 'Text',
            text: expect.stringContaining('You said “Hello there'),
          },
        ]);
        const [after] = yield* Stream.runCollect(
          Stream.take(chats.chats(null), 1),
        );
        expect(after![0]!.value).toMatchObject({
          state: 'idle',
          problem: null,
        });
        yield* chats.send('one', 'm2', 'Another one');
        yield* Effect.sleep('10 millis');
        const [titled] = yield* Stream.runCollect(
          Stream.take(chats.chats(null), 1),
        );
        expect(titled![0]!.value.title).toBe('Hello there');
      }),
    ));

  it('shows a Tool part naming the first picked MCP, calling nothing', () =>
    run((chats) =>
      Effect.gen(function* () {
        yield* chats.create(
          'one',
          [{ computer: 'bob', plugin: 'todos', instance: 'default' }],
          NO_WEB,
        );
        yield* Effect.sleep('10 millis');
        yield* chats.send('one', 'm1', 'What is on my list?');
        const [, reply] = yield* settled(chats, 'one');
        expect(reply!.parts[0]).toMatchObject({
          _tag: 'Tool',
          computer: 'bob',
          plugin: 'todos',
          output: expect.stringContaining('calls nothing'),
        });
      }),
    ));

  it('keeps the web tools a Chat is made with, changes them, and runs the agent with them', () => {
    const asked: Array<WebTools> = [];
    const telling = Layer.succeed(
      Agent,
      Agent.of({
        run: (input) => {
          asked.push(input.web);
          return Stream.empty;
        },
        cancel: () => Effect.void,
      }),
    );
    return run(
      (chats) =>
        Effect.gen(function* () {
          const made = yield* chats.create('one', [], WEB_ON);
          expect(made.value.web).toEqual(WEB_ON);
          const changed = yield* chats.setWeb('one', {
            search: true,
            fetch: false,
          });
          expect(changed.value.web).toEqual({ search: true, fetch: false });
          yield* chats.send('one', 'm1', 'Look it up');
          yield* settled(chats, 'one');
          expect(asked).toEqual([{ search: true, fetch: false }]);
          const missing = yield* Effect.flip(chats.setWeb('nope', NO_WEB));
          expect(missing._tag).toBe('ChatNotFound');
        }),
      telling,
    );
  });

  it('shows a web search line first when the Chat may search the web', () =>
    run((chats) =>
      Effect.gen(function* () {
        yield* chats.create('one', [], WEB_ON);
        yield* chats.send('one', 'm1', 'Who won?');
        const [, reply] = yield* settled(chats, 'one');
        expect(reply!.parts[0]).toMatchObject({
          _tag: 'Tool',
          computer: '',
          tool: 'WebSearch',
          input: '{"query":"Who won?"}',
          output: expect.stringContaining('searches nothing'),
        });
        expect(reply!.parts.at(-1)).toMatchObject({
          _tag: 'Text',
          text: expect.stringContaining('**fake bot**'),
        });
      }),
    ));

  it('refuses a Send while the Chat runs, and one to a Chat it does not have', () =>
    run((chats) =>
      Effect.gen(function* () {
        yield* chats.create('one', [], WEB_ON);
        yield* chats.send('one', 'm1', 'Hello');
        const busy = yield* Effect.flip(chats.send('one', 'm2', 'Again'));
        expect(busy._tag).toBe('ChatBusy');
        const again = yield* chats.send('one', 'm1', 'Hello');
        expect(again.value.id).toBe('m1');
        const missing = yield* Effect.flip(chats.send('nope', 'm3', 'Hi'));
        expect(missing._tag).toBe('ChatNotFound');
      }),
    ));

  it('cancels a reply where it is, and the Chat takes the next Send', () =>
    run((chats) =>
      Effect.gen(function* () {
        yield* chats.create('one', [], NO_WEB);
        yield* chats.send('one', 'm1', 'Hello');
        yield* Effect.sleep('100 millis');
        yield* chats.cancel('one');
        const [, reply] = yield* settled(chats, 'one');
        expect(reply!.state).toBe('cancelled');
        expect(reply!.parts.length).toBe(1);
        const [now] = yield* Stream.runCollect(
          Stream.take(chats.chats(null), 1),
        );
        expect(now![0]!.value.state).toBe('idle');
        yield* chats.send('one', 'm2', 'Hello again');
      }),
    ));

  it('frees a Chat left running with no reply running, cancelling the reply it left', () =>
    run((chats) =>
      Effect.gen(function* () {
        yield* chats.create('one', [], WEB_ON);
        yield* botTable.chats.getAndUpdate({ id: 'one' }, { state: 'running' });
        yield* botTable.messages.insert({
          id: 'r1',
          chat: 'one',
          role: 'assistant',
          parts: [],
          state: 'streaming',
          createdAt: 1,
        });
        yield* chats.cancel('one');
        const [now] = yield* Stream.runCollect(
          Stream.take(chats.chats(null), 1),
        );
        expect(now![0]!.value.state).toBe('idle');
        const [reply] = yield* settled(chats, 'one');
        expect(reply!.state).toBe('cancelled');
        yield* chats.send('one', 'm1', 'Hello again');
      }),
    ));

  it('fails the Chat with the problem when the agent fails', () =>
    run(
      (chats) =>
        Effect.gen(function* () {
          yield* chats.create('one', [], WEB_ON);
          yield* chats.send('one', 'm1', 'Hello');
          const [, reply] = yield* settled(chats, 'one');
          expect(reply!.state).toBe('failed');
          const [now] = yield* Stream.runCollect(
            Stream.take(chats.chats(null), 1),
          );
          expect(now![0]!.value).toMatchObject({
            state: 'failed',
            problem: 'Claude Code is not installed',
          });
        }),
      failingAgent,
    ));

  it('renames a Chat, and its first message no longer titles it', () =>
    run((chats) =>
      Effect.gen(function* () {
        yield* chats.create('one', [], WEB_ON);
        const renamed = yield* chats.rename('one', 'Groceries');
        expect(renamed.value.title).toBe('Groceries');
        yield* chats.send('one', 'm1', 'Milk and eggs');
        const [chat] = yield* firstChats(chats);
        expect(chat!.value.title).toBe('Groceries');
        const missing = yield* Effect.flip(chats.rename('nope', 'Hi'));
        expect(missing._tag).toBe('ChatNotFound');
      }),
    ));

  it('moves a Chat’s last activity on each Send and reply, not on a rename', () =>
    run((chats) =>
      Effect.gen(function* () {
        const made = yield* chats.create('one', [], WEB_ON);
        expect(made.value.lastActivity).toBe(made.value.createdAt);
        yield* Effect.sleep('5 millis');
        yield* chats.send('one', 'm1', 'Hello');
        yield* settled(chats, 'one');
        yield* Effect.sleep('5 millis');
        const [replied] = yield* firstChats(chats);
        expect(replied!.value.lastActivity).toBeGreaterThan(
          made.value.createdAt,
        );
        const renamed = yield* chats.rename('one', 'Hi');
        expect(renamed.value.lastActivity).toBe(replied!.value.lastActivity);
      }),
    ));

  it('deletes a Chat and its Messages, stopping a reply that runs', () =>
    run((chats) =>
      Effect.gen(function* () {
        yield* chats.create('one', [], WEB_ON);
        yield* chats.create('two', [], WEB_ON);
        yield* chats.send('one', 'm1', 'Hello');
        yield* Effect.sleep('50 millis');
        yield* chats.remove('one');
        const listed = yield* firstChats(chats);
        expect(
          listed.map(({ value, meta }) => [value.id, meta._d === true]),
        ).toEqual([
          ['two', false],
          ['one', true],
        ]);
        const [messages] = yield* Stream.runCollect(
          Stream.take(chats.messages('one', null), 1),
        );
        expect(messages!.length).toBe(2);
        expect(messages!.every(({ meta }) => meta._d === true)).toBe(true);
        const gone = yield* Effect.flip(chats.send('one', 'm2', 'Hi'));
        expect(gone._tag).toBe('ChatNotFound');
        expect((yield* Effect.flip(chats.remove('one')))._tag).toBe(
          'ChatNotFound',
        );
      }),
    ));

  it('frees, when it opens, a Chat a stop left running', () =>
    run(
      (chats) =>
        Effect.gen(function* () {
          const [chat] = yield* firstChats(chats);
          expect(chat!.value.state).toBe('idle');
          const [reply] = yield* settled(chats, 'one');
          expect(reply!.state).toBe('cancelled');
        }),
      AgentFake,
      Effect.gen(function* () {
        yield* botTable.chats.insert({
          id: 'one',
          title: 'Left running',
          mcps: [],
          web: WEB_ON,
          state: 'running',
          problem: null,
          createdAt: 1,
          lastActivity: 1,
        });
        yield* botTable.messages.insert({
          id: 'r1',
          chat: 'one',
          role: 'assistant',
          parts: [{ _tag: 'Text', text: 'Half' }],
          state: 'streaming',
          createdAt: 1,
        });
      }),
    ));

  it('titles a Chat from the first line, cut near 60 characters', () => {
    expect(titleOf('  Plan the week  \nthen more')).toBe('Plan the week');
    const long = titleOf('a'.repeat(100));
    expect(long.length).toBe(60);
    expect(long.endsWith('…')).toBe(true);
  });
});

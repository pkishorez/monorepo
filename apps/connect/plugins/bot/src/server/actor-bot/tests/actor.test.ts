import {
  Effect,
  Fiber,
  Layer,
  Option,
  type Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { describe, expect, it } from 'vitest';
import type { Directory } from '@kestack/connect-plugin';
import { Runtime } from '@kestack/kabuki';
import { FakeWorld } from '@kestack/kabuki/fake';
import type { Entity } from '@kestack/std-toolkit/core';
import { StdTableService } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import {
  type Message,
  WEB_ON,
  type WebTools,
} from '../../../contract/index.ts';
import { type BotTable, botTable } from '../../db/index.ts';
import { Agent } from '../../services/agent/contract/index.ts';
import { agent, type AgentState } from '../../services/agent/fake/index.ts';
import {
  computerOf,
  DIRECTORY,
  forever,
  hostWith,
  instanceOf,
} from '../../tests/world.ts';
import { Bot } from '../index.ts';

const NO_WEB = { search: false, fetch: false };

interface Opening {
  readonly agent?: Partial<AgentState>;
  readonly agentLayer?: Layer.Layer<Agent>;
  readonly directory?: Stream.Stream<Directory>;
  readonly before?: Effect.Effect<unknown, unknown, BotTable>;
}

const unreadable = Layer.effect(
  StdTableService(botTable.logicalName),
  Effect.map(StdTableService(botTable.logicalName), (table) => {
    const gone = () => Effect.die(new Error('The disk is gone'));
    return {
      ...table,
      contract: {
        ...table.contract,
        getItem: gone,
        queryItems: gone,
        scanItems: gone,
      },
    };
  }),
).pipe(Layer.provide(Memory.bind(botTable).layer));

const opened = ({
  agent: knobs,
  agentLayer,
  directory,
  before,
}: Opening = {}) =>
  Effect.gen(function* () {
    const table = yield* Layer.build(Memory.bind(botTable).layer);
    if (before !== undefined)
      yield* Effect.orDie(Effect.provideContext(before, table));
    const world = FakeWorld.make([agent], {
      start: { 'bot.agent': { ...agent.initial, ...knobs } },
    });
    const agents = agentLayer ?? world.layer;
    const runtime = yield* Runtime.scoped(Bot, {
      layer: Layer.mergeAll(
        Layer.succeedContext(table),
        hostWith(directory ?? forever()),
        agents,
      ),
    });
    yield* runtime.root.until((bot) => bot._tag === 'Open');
    return {
      bot: runtime.root.operations,
      runtime,
      knob: (control: string, payload: unknown = {}) =>
        world.control('bot.agent', control, payload),
      table: <A, E>(effect: Effect.Effect<A, E, BotTable>) =>
        Effect.provideContext(effect, table),
    };
  });

type Opened = Effect.Success<ReturnType<typeof opened>>;
type Bot = Opened['bot'];

const run = <A, E>(
  test: (opened: Opened) => Effect.Effect<A, E, Scope.Scope>,
  opening?: Opening,
) =>
  Effect.runPromise(
    Effect.scoped(Effect.flatMap(opened(opening), test)) as Effect.Effect<A, E>,
  );

const settled = (bot: Bot, chat: string) =>
  bot.messages({ chat, after: null }).pipe(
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

const settledLast = (bot: Bot, chat: string) =>
  bot.messages({ chat, after: null }).pipe(
    Stream.scan(
      () => new Map<string, Entity<Message>>(),
      (seen, batch) =>
        new Map([...seen, ...batch.map((m) => [m.value.id, m] as const)]),
    ),
    Stream.map((seen) =>
      [...seen.values()]
        .map(({ value }) => value)
        .sort((a, b) => a.createdAt - b.createdAt),
    ),
    Stream.takeUntil(
      (messages) => messages.length === 4 && messages[3]!.state !== 'streaming',
    ),
    Stream.runLast,
    Effect.map(Option.getOrThrow),
  );

const firstChats = (bot: Bot) =>
  Effect.map(
    Stream.runCollect(Stream.take(bot.chats({ after: null }), 1)),
    ([first]) => first!,
  );

const firstMcps = (bot: Bot) =>
  Effect.map(Stream.runCollect(Stream.take(bot.mcps(), 1)), ([list]) => list!);

describe('the Bot, keeping every Chat', () => {
  it('answers with every Chat changed after the cursor, an empty batch when none, then each change', () =>
    run(({ bot }) =>
      Effect.gen(function* () {
        yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
        yield* bot.create({ id: 'two', mcps: [], web: WEB_ON });
        const first = yield* firstChats(bot);
        expect(first.map(({ value }) => value.id)).toEqual(['one', 'two']);
        expect(first.map(({ value }) => value.title)).toEqual([
          'New chat',
          'New chat',
        ]);
        const later = yield* Effect.forkChild(
          Stream.runCollect(
            Stream.take(bot.chats({ after: first.at(-1)! }), 3),
          ),
        );
        yield* Effect.sleep('10 millis');
        yield* bot.create({ id: 'three', mcps: [], web: WEB_ON });
        yield* bot.setMcps({
          chat: 'one',
          mcps: [{ computer: 'ada', plugin: 'todos', instance: 'default' }],
        });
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
    run(({ bot }) =>
      Effect.gen(function* () {
        const made = yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
        const again = yield* bot.create({
          id: 'one',
          mcps: [{ computer: 'ada', plugin: 'todos', instance: 'default' }],
          web: WEB_ON,
        });
        expect(again).toEqual(made);
        expect(made.value.state).toBe('idle');
      }),
    ));

  it('renames a Chat, and its first message no longer titles it', () =>
    run(({ bot }) =>
      Effect.gen(function* () {
        yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
        const renamed = yield* bot.rename({ chat: 'one', title: 'Groceries' });
        expect(renamed.value.title).toBe('Groceries');
        yield* bot.send({ chat: 'one', id: 'm1', text: 'Milk and eggs' });
        const [chat] = yield* firstChats(bot);
        expect(chat!.value.title).toBe('Groceries');
        const missing = yield* Effect.flip(
          bot.rename({ chat: 'nope', title: 'Hi' }),
        );
        expect(missing._tag).toBe('ChatNotFound');
      }),
    ));

  it('frees, when it opens, a Chat a stop left running, before it is Open', () =>
    run(
      ({ bot, runtime, table }) =>
        Effect.gen(function* () {
          expect(runtime.root._tag).toBe('Open');
          const chat = yield* table(botTable.chats.get({ id: 'one' }));
          expect(chat!.value.state).toBe('idle');
          const [reply] = yield* settled(bot, 'one');
          expect(reply!).toMatchObject({
            state: 'cancelled',
            parts: [{ _tag: 'Text', text: 'Half' }],
          });
        }),
      {
        before: Effect.gen(function* () {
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
      },
    ));

  it('deletes a Chat and its Messages, stopping a reply that runs', () =>
    run(({ bot }) =>
      Effect.gen(function* () {
        yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
        yield* bot.create({ id: 'two', mcps: [], web: WEB_ON });
        yield* bot.send({ chat: 'one', id: 'm1', text: 'Hello' });
        yield* Effect.sleep('50 millis');
        yield* bot.delete({ chat: 'one' });
        const listed = yield* firstChats(bot);
        expect(
          listed.map(({ value, meta }) => [value.id, meta._d === true]),
        ).toEqual([
          ['two', false],
          ['one', true],
        ]);
        const [messages] = yield* Stream.runCollect(
          Stream.take(bot.messages({ chat: 'one', after: null }), 1),
        );
        expect(messages!.length).toBe(2);
        expect(messages!.every(({ meta }) => meta._d === true)).toBe(true);
        const gone = yield* Effect.flip(
          bot.send({ chat: 'one', id: 'm2', text: 'Hi' }),
        );
        expect(gone._tag).toBe('ChatNotFound');
        expect((yield* Effect.flip(bot.delete({ chat: 'one' })))._tag).toBe(
          'ChatNotFound',
        );
      }),
    ));
});

describe('a Chat being answered', () => {
  it('writes the user Message, streams the reply to done, and titles the Chat from the first one', () =>
    run(({ bot }) =>
      Effect.gen(function* () {
        yield* bot.create({ id: 'one', mcps: [], web: NO_WEB });
        const sent = yield* bot.send({
          chat: 'one',
          id: 'm1',
          text: 'Hello there\nsecond line',
        });
        expect(sent.value).toMatchObject({
          role: 'user',
          state: 'done',
          parts: [{ _tag: 'Text', text: 'Hello there\nsecond line' }],
        });
        const [running] = yield* firstChats(bot);
        expect(running!.value).toMatchObject({
          state: 'running',
          title: 'Hello there',
        });
        const streamed = yield* Stream.runCollect(
          bot.messages({ chat: 'one', after: null }).pipe(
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
        yield* Effect.sleep('10 millis');
        const [after] = yield* firstChats(bot);
        expect(after!.value).toMatchObject({ state: 'idle', problem: null });
        yield* bot.send({ chat: 'one', id: 'm2', text: 'Another one' });
        yield* Effect.sleep('10 millis');
        const [titled] = yield* firstChats(bot);
        expect(titled!.value.title).toBe('Hello there');
      }),
    ));

  it('is one Chat child of the Open Bot while it is answered, and none once it is done', () =>
    run(({ bot, runtime }) =>
      Effect.gen(function* () {
        yield* bot.create({ id: 'one', mcps: [], web: NO_WEB });
        yield* bot.send({ chat: 'one', id: 'm1', text: 'Hi' });
        const during = runtime.root;
        expect(
          during._tag === 'Open' && during.children.chats.map(({ key }) => key),
        ).toEqual(['one']);
        yield* settled(bot, 'one');
        yield* runtime.root.until(({ model }) => model.replies.length === 0);
        const after = runtime.root;
        expect(after._tag === 'Open' && after.children.chats).toEqual([]);
      }),
    ));

  it('shows a Tool part naming the first picked MCP, calling nothing', () =>
    run(({ bot }) =>
      Effect.gen(function* () {
        yield* bot.create({
          id: 'one',
          mcps: [{ computer: 'bob', plugin: 'todos', instance: 'default' }],
          web: NO_WEB,
        });
        yield* bot.send({ chat: 'one', id: 'm1', text: 'What is on my list?' });
        const [, reply] = yield* settled(bot, 'one');
        expect(reply!.parts[0]).toMatchObject({
          _tag: 'Tool',
          computer: 'bob',
          plugin: 'todos',
          output: expect.stringContaining('calls nothing'),
        });
      }),
    ));

  it('waits for the first Directory before it reaches the picks', () =>
    run(
      ({ bot }) =>
        Effect.gen(function* () {
          yield* bot.create({
            id: 'one',
            mcps: [{ computer: 'bob', plugin: 'todos', instance: 'default' }],
            web: NO_WEB,
          });
          yield* bot.send({ chat: 'one', id: 'm1', text: 'Hi' });
          const [, reply] = yield* settled(bot, 'one');
          expect(reply!.parts[0]).toMatchObject({
            _tag: 'Tool',
            computer: 'bob',
          });
        }),
      {
        directory: Stream.concat(
          Stream.fromEffect(Effect.as(Effect.sleep('20 millis'), DIRECTORY)),
          Stream.never,
        ),
      },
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
      ({ bot }) =>
        Effect.gen(function* () {
          const made = yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
          expect(made.value.web).toEqual(WEB_ON);
          const changed = yield* bot.setWeb({
            chat: 'one',
            web: { search: true, fetch: false },
          });
          expect(changed.value.web).toEqual({ search: true, fetch: false });
          yield* bot.send({ chat: 'one', id: 'm1', text: 'Look it up' });
          yield* settled(bot, 'one');
          expect(asked).toEqual([{ search: true, fetch: false }]);
          const missing = yield* Effect.flip(
            bot.setWeb({ chat: 'nope', web: NO_WEB }),
          );
          expect(missing._tag).toBe('ChatNotFound');
        }),
      { agentLayer: telling },
    );
  });

  it('shows a web search line first when the Chat may search the web', () =>
    run(({ bot }) =>
      Effect.gen(function* () {
        yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
        yield* bot.send({ chat: 'one', id: 'm1', text: 'Who won?' });
        const [, reply] = yield* settled(bot, 'one');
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
    run(({ bot }) =>
      Effect.gen(function* () {
        yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
        yield* bot.send({ chat: 'one', id: 'm1', text: 'Hello' });
        const busy = yield* Effect.flip(
          bot.send({ chat: 'one', id: 'm2', text: 'Again' }),
        );
        expect(busy._tag).toBe('ChatBusy');
        const again = yield* bot.send({ chat: 'one', id: 'm1', text: 'Hello' });
        expect(again.value.id).toBe('m1');
        const missing = yield* Effect.flip(
          bot.send({ chat: 'nope', id: 'm3', text: 'Hi' }),
        );
        expect(missing._tag).toBe('ChatNotFound');
      }),
    ));

  it('takes one of two Sends asked at once, and refuses the other as busy', () =>
    run(({ bot }) =>
      Effect.gen(function* () {
        yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
        const both = yield* Effect.all(
          [
            Effect.exit(bot.send({ chat: 'one', id: 'm1', text: 'One' })),
            Effect.exit(bot.send({ chat: 'one', id: 'm2', text: 'Two' })),
          ],
          { concurrency: 'unbounded' },
        );
        expect(both.filter(({ _tag }) => _tag === 'Success')).toHaveLength(1);
        const messages = yield* settled(bot, 'one');
        expect(messages.filter(({ role }) => role === 'user')).toHaveLength(1);
      }),
    ));

  it('cancels a reply where it is, and the Chat takes the next Send', () =>
    run(({ bot }) =>
      Effect.gen(function* () {
        yield* bot.create({ id: 'one', mcps: [], web: NO_WEB });
        yield* bot.send({ chat: 'one', id: 'm1', text: 'Hello' });
        yield* Effect.sleep('100 millis');
        yield* bot.cancel({ chat: 'one' });
        const [, reply] = yield* settled(bot, 'one');
        expect(reply!.state).toBe('cancelled');
        expect(reply!.parts.length).toBe(1);
        const [now] = yield* firstChats(bot);
        expect(now!.value.state).toBe('idle');
        yield* bot.send({ chat: 'one', id: 'm2', text: 'Hello again' });
      }),
    ));

  it('frees a Chat left running with no reply running, cancelling the reply it left', () =>
    run(({ bot, table }) =>
      Effect.gen(function* () {
        yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
        yield* table(
          Effect.gen(function* () {
            yield* botTable.chats.getAndUpdate(
              { id: 'one' },
              { state: 'running' },
            );
            yield* botTable.messages.insert({
              id: 'r1',
              chat: 'one',
              role: 'assistant',
              parts: [],
              state: 'streaming',
              createdAt: 1,
            });
          }),
        );
        yield* bot.cancel({ chat: 'one' });
        const [now] = yield* firstChats(bot);
        expect(now!.value.state).toBe('idle');
        const [reply] = yield* settled(bot, 'one');
        expect(reply!.state).toBe('cancelled');
        yield* bot.send({ chat: 'one', id: 'm1', text: 'Hello again' });
      }),
    ));

  it('moves a Chat’s last activity on each Send and reply, not on a rename', () =>
    run(({ bot }) =>
      Effect.gen(function* () {
        const made = yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
        expect(made.value.lastActivity).toBe(made.value.createdAt);
        yield* Effect.sleep('5 millis');
        yield* bot.send({ chat: 'one', id: 'm1', text: 'Hello' });
        yield* settled(bot, 'one');
        yield* Effect.sleep('5 millis');
        const [replied] = yield* firstChats(bot);
        expect(replied!.value.lastActivity).toBeGreaterThan(
          made.value.createdAt,
        );
        const renamed = yield* bot.rename({ chat: 'one', title: 'Hi' });
        expect(renamed.value.lastActivity).toBe(replied!.value.lastActivity);
      }),
    ));
});

describe('the fake agent’s knobs', () => {
  it('Fail fails the Chat with the problem, and Recover lets the next Send answer', () =>
    run(
      ({ bot, knob }) =>
        Effect.gen(function* () {
          yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
          yield* bot.send({ chat: 'one', id: 'm1', text: 'Hello' });
          const [, reply] = yield* settled(bot, 'one');
          expect(reply!.state).toBe('failed');
          yield* Effect.sleep('10 millis');
          const [now] = yield* firstChats(bot);
          expect(now!.value).toMatchObject({
            state: 'failed',
            problem: 'Claude Code is not installed',
          });
          yield* knob('Recover');
          yield* bot.send({ chat: 'one', id: 'm2', text: 'Again' });
          yield* Effect.sleep('10 millis');
          const answered = yield* Stream.runCollect(
            bot.messages({ chat: 'one', after: null }).pipe(
              Stream.flattenIterable,
              Stream.filter(
                ({ value }) =>
                  value.role === 'assistant' && value.state === 'done',
              ),
              Stream.take(1),
            ),
          );
          expect(answered).toHaveLength(1);
        }),
      { agent: { problem: 'Claude Code is not installed' } },
    ));

  it(
    'ReplyLong searches five times then starts the long reply, whatever the prompt',
    () =>
      run(({ bot, knob }) =>
        Effect.gen(function* () {
          yield* knob('ReplyLong');
          yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
          yield* bot.send({ chat: 'one', id: 'm1', text: 'Hi' });
          const started = yield* Stream.runHead(
            bot.messages({ chat: 'one', after: null }).pipe(
              Stream.flattenIterable,
              Stream.map(({ value }) => value),
              Stream.filter(
                ({ role, parts }) =>
                  role === 'assistant' && parts.at(-1)?._tag === 'Text',
              ),
            ),
          );
          const { parts } = Option.getOrThrow(started);
          expect(parts.filter(({ _tag }) => _tag === 'Tool')).toHaveLength(5);
          expect(parts.at(-1)).toMatchObject({
            _tag: 'Text',
            text: 'Here',
          });
          yield* knob('ReplyShort');
          yield* bot.cancel({ chat: 'one' });
          yield* bot.send({ chat: 'one', id: 'm2', text: 'Hi again' });
          const [, , , reply] = yield* settledLast(bot, 'one');
          expect(reply!.parts.at(-1)).toMatchObject({
            _tag: 'Text',
            text: expect.stringContaining('**fake bot**'),
          });
        }),
      ),
    15_000,
  );

  it(
    'SlowDown holds a web search open long enough to stop it there, and SpeedUp answers the next Send at once',
    () =>
      run(
        ({ bot, knob }) =>
          Effect.gen(function* () {
            yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
            yield* bot.send({ chat: 'one', id: 'm1', text: 'Who won?' });
            yield* Effect.sleep('2500 millis');
            yield* bot.cancel({ chat: 'one' });
            const [, reply] = yield* settled(bot, 'one');
            expect(reply).toMatchObject({
              state: 'cancelled',
              parts: [{ _tag: 'Tool', tool: 'WebSearch', output: null }],
            });
            yield* knob('SpeedUp');
            yield* bot.setWeb({ chat: 'one', web: NO_WEB });
            yield* bot.send({ chat: 'one', id: 'm2', text: 'Again' });
            const [, , , answered] = yield* settledLast(bot, 'one').pipe(
              Effect.timeout('2 seconds'),
            );
            expect(answered!.state).toBe('done');
          }),
        { agent: { slow: true } },
      ),
    10_000,
  );
});

describe('the MCPs a Chat may use', () => {
  it('lists every Instance with an MCP on every Computer but the bot, saying why one cannot be used', () =>
    run(
      ({ bot }) =>
        Effect.gen(function* () {
          const list = yield* firstMcps(bot);
          expect(
            list.map(({ computerName, plugin, available, why }) => [
              computerName,
              plugin,
              available,
              why,
            ]),
          ).toEqual([
            ['Ada-MacBook', 'todos', true, null],
            ["Bob's Mini", 'todos', true, null],
            ["Bob's Mini", 'todos', true, null],
            ["Bob's Mini", 'notes', false, 'notes is starting'],
            ['Cy-Laptop', 'todos', false, 'Cy-Laptop is offline'],
            ['Di-Desk', 'todos', false, 'todos has not started'],
            ['Di-Desk', 'files', false, 'files failed to start'],
            ['Di-Desk', 'shell', false, 'shell cannot be reached'],
            ['Di-Desk', 'mail', false, 'mail is stopped'],
            ['Di-Desk', 'maps', false, 'maps is preparing'],
          ]);
          expect(list[0]).toMatchObject({
            computer: 'ada',
            about: 'A short list of to-dos.',
          });
        }),
      {
        directory: forever({
          computers: [
            ...DIRECTORY.computers,
            computerOf({
              id: 'cy',
              name: 'Cy-Laptop',
              isSelf: false,
              reachable: false,
              instances: [instanceOf()],
            }),
            computerOf({
              id: 'di',
              name: 'Di-Desk',
              isSelf: false,
              instances: [
                instanceOf({ status: null }),
                instanceOf({
                  plugin: 'files',
                  status: { _tag: 'Failed', why: 'no disk' },
                }),
                instanceOf({ plugin: 'shell', mcpUrl: null }),
                instanceOf({ plugin: 'clock', mcp: false }),
                instanceOf({ plugin: 'mail', status: { _tag: 'Stopped' } }),
                instanceOf({ plugin: 'maps', status: { _tag: 'Preparing' } }),
              ],
            }),
          ],
        }),
      },
    ));

  it('lists again when the Directory changes, and not when it stays the same', async () => {
    const directory = Effect.runSync(SubscriptionRef.make(DIRECTORY));
    await run(
      ({ bot }) =>
        Effect.gen(function* () {
          const seen = yield* Effect.forkChild(
            Stream.runCollect(Stream.take(bot.mcps(), 2)),
          );
          yield* Effect.sleep('10 millis');
          yield* SubscriptionRef.set(directory, { ...DIRECTORY });
          yield* bot.create({ id: 'one', mcps: [], web: WEB_ON });
          yield* SubscriptionRef.set(directory, {
            computers: [
              computerOf({ reachable: false }),
              ...DIRECTORY.computers.slice(1),
            ],
          });
          const lists = yield* Fiber.join(seen);
          expect(lists.map((list) => list[0]!.why)).toEqual([
            null,
            'Ada-MacBook is offline',
          ]);
        }),
      { directory: SubscriptionRef.changes(directory) },
    );
  });
});

describe('the Bot, opening on its table', () => {
  it('is Failed when its table cannot be read, and says why to whoever asks', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const world = FakeWorld.make([agent], {
            start: { 'bot.agent': agent.initial },
          });
          const runtime = yield* Runtime.scoped(Bot, {
            layer: Layer.mergeAll(unreadable, hostWith(forever()), world.layer),
          });
          const asked = yield* Effect.exit(
            runtime.root.operations.create({
              id: 'one',
              mcps: [],
              web: NO_WEB,
            }),
          );
          expect(runtime.root._tag).toBe('Failed');
          expect(String(asked)).toContain('The chats could not be read');
        }),
      ),
    ));
});

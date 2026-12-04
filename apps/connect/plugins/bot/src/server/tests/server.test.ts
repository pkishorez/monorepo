import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, type Scope, Stream } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { clientAt, serving } from '@kestack/connect-plugin/testing/node';
import { BotApi, WEB_ON } from '../../contract/index.ts';
import { fakeServer } from '../fake.ts';
import { forever } from './world.ts';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const dataFolder = () => {
  const data = mkdtempSync(join(tmpdir(), 'bot-'));
  folders.push(data);
  return data;
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const botAt = (data: string) =>
  Effect.gen(function* () {
    const { at, told } = yield* serving(fakeServer, data, forever());
    return { told, bot: yield* clientAt(BotApi, at) };
  });

type Bot = Effect.Success<ReturnType<typeof botAt>>['bot'];

const replied = (bot: Bot, chat: string) =>
  Stream.runLast(
    bot.Messages({ chat, '>': null }).pipe(
      Stream.flattenIterable,
      Stream.filter(({ value }) => value.role === 'assistant'),
      Stream.takeUntil(({ value }) => value.state !== 'streaming'),
    ),
  );

const firstOf = <A, E>(stream: Stream.Stream<A, E>) =>
  Effect.map(Stream.runHead(stream), (head) =>
    head._tag === 'Some' ? head.value : null,
  );

describe('the bot Plugin Server on its address, on the fake agent', () => {
  it('tells Connect it is starting, then ready', () =>
    live(
      Effect.gen(function* () {
        const { told } = yield* botAt(dataFolder());
        expect(told).toEqual([
          { _tag: 'Line', text: 'Opening its chats', kind: 'success' },
          { _tag: 'Ready' },
        ]);
      }),
    ));

  it('lists the MCPs, starts a Chat, and streams a reply over its Plugin API', () =>
    live(
      Effect.gen(function* () {
        const { bot } = yield* botAt(dataFolder());
        const mcps = yield* firstOf(bot.Mcps());
        expect(mcps!.filter(({ available }) => available)).toHaveLength(3);
        const made = yield* bot.Create({
          id: 'one',
          mcps: [{ computer: 'bob', plugin: 'todos', instance: 'work' }],
          web: WEB_ON,
        });
        expect(made.value.title).toBe('New chat');
        expect(made.value.web).toEqual(WEB_ON);
        const sent = yield* bot.Send({ chat: 'one', id: 'm1', text: 'Hi' });
        expect(sent.value.parts).toEqual([{ _tag: 'Text', text: 'Hi' }]);
        const reply = yield* replied(bot, 'one');
        expect(reply._tag === 'Some' && reply.value.value).toMatchObject({
          state: 'done',
          parts: [
            { _tag: 'Tool', computer: '', tool: 'WebSearch' },
            {
              _tag: 'Tool',
              computer: 'bob',
              plugin: 'todos',
              instance: 'work',
            },
            { _tag: 'Text' },
          ],
        });
        const missing = yield* Effect.flip(
          bot.SetMcps({ chat: 'nope', mcps: [] }),
        );
        expect(missing._tag).toBe('ChatNotFound');
      }),
    ));

  it('sets which web tools a Chat may use, and refuses a Chat it does not have', () =>
    live(
      Effect.gen(function* () {
        const { bot } = yield* botAt(dataFolder());
        yield* bot.Create({ id: 'one', mcps: [], web: WEB_ON });
        const set = yield* bot.SetWeb({
          chat: 'one',
          web: { search: false, fetch: false },
        });
        expect(set.value.web).toEqual({ search: false, fetch: false });
        const chats = yield* firstOf(bot.Chats({ '>': null }));
        expect(chats![0]!.value.web).toEqual({ search: false, fetch: false });
        const missing = yield* Effect.flip(
          bot.SetWeb({ chat: 'nope', web: WEB_ON }),
        );
        expect(missing._tag).toBe('ChatNotFound');
      }),
    ));

  it('renames and deletes a Chat', () =>
    live(
      Effect.gen(function* () {
        const { bot } = yield* botAt(dataFolder());
        yield* bot.Create({ id: 'one', mcps: [], web: WEB_ON });
        yield* bot.Create({ id: 'two', mcps: [], web: WEB_ON });
        const renamed = yield* bot.Rename({ chat: 'two', title: 'Plans' });
        expect(renamed.value.title).toBe('Plans');
        yield* bot.Delete({ chat: 'one' });
        const chats = yield* firstOf(bot.Chats({ '>': null }));
        expect(
          chats!
            .filter(({ meta }) => meta._d !== true)
            .map(({ value }) => value.title),
        ).toEqual(['Plans']);
        const gone = yield* Effect.flip(bot.Delete({ chat: 'one' }));
        expect(gone._tag).toBe('ChatNotFound');
      }),
    ));

  it('keeps its Chats and their Messages in PLUGIN_DATA across a restart', async () => {
    const data = dataFolder();
    await live(
      Effect.gen(function* () {
        const { bot } = yield* botAt(data);
        yield* bot.Create({
          id: 'one',
          mcps: [{ computer: 'bob', plugin: 'todos', instance: 'work' }],
          web: WEB_ON,
        });
        yield* bot.SetWeb({ chat: 'one', web: { search: false, fetch: true } });
        yield* bot.Send({ chat: 'one', id: 'm1', text: 'Plan my week' });
        yield* replied(bot, 'one');
      }),
    );
    const after = await live(
      Effect.gen(function* () {
        const { bot } = yield* botAt(data);
        return {
          chats: yield* firstOf(bot.Chats({ '>': null })),
          messages: yield* firstOf(bot.Messages({ chat: 'one', '>': null })),
        };
      }),
    );
    expect(after.chats!.map(({ value }) => value)).toMatchObject([
      {
        id: 'one',
        title: 'Plan my week',
        state: 'idle',
        web: { search: false, fetch: true },
      },
    ]);
    expect(
      after
        .messages!.map(({ value }) => value)
        .sort((a, b) => a.createdAt - b.createdAt),
    ).toMatchObject([
      {
        id: 'm1',
        role: 'user',
        parts: [{ _tag: 'Text', text: 'Plan my week' }],
      },
      { role: 'assistant', state: 'done' },
    ]);
  });

  it('keeps a reply a stop cut short as cancelled, and the Chat takes the next Send', async () => {
    const data = dataFolder();
    await live(
      Effect.gen(function* () {
        const { bot } = yield* botAt(data);
        yield* bot.Create({ id: 'one', mcps: [], web: WEB_ON });
        yield* bot.Send({ chat: 'one', id: 'm1', text: 'Tell me a story' });
      }),
    );
    await live(
      Effect.gen(function* () {
        const { bot } = yield* botAt(data);
        const chats = yield* firstOf(bot.Chats({ '>': null }));
        expect(chats![0]!.value.state).toBe('idle');
        const reply = yield* replied(bot, 'one');
        expect(reply._tag === 'Some' && reply.value.value.state).toBe(
          'cancelled',
        );
        yield* bot.Send({ chat: 'one', id: 'm2', text: 'Again' });
      }),
    );
  });
});
